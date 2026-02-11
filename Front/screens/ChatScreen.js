import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import * as Haptics from 'expo-haptics';
import { useAuth, API_URL } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useCall } from '../context/CallContext';

function useDebounce(callback, delay) {
  const timeoutRef = useRef(null);

  return useCallback((...args) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      callback(...args);
    }, delay);
  }, [callback, delay]);
}

export default function ChatScreen({ route, navigation }) {
  const { chatId } = route.params;
  const [message, setMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [otherUserTyping, setOtherUserTyping] = useState(false);
  const flatListRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const { user } = useAuth();
  const { socket, joinChat, sendMessage, startTyping, stopTyping, markAsRead } = useSocket();
  const { initiateCall, callState } = useCall();
  const queryClient = useQueryClient();

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['messages', chatId],
    queryFn: async () => {
      const response = await axios.get(`${API_URL}/api/chats/${chatId}/messages`);
      return response.data;
    },
    refetchInterval: 5000,
    staleTime: 3000
  });

  const { data: chats = [] } = useQuery({
    queryKey: ['chats'],
    queryFn: async () => {
      const response = await axios.get(`${API_URL}/api/chats`);
      return response.data;
    },
    staleTime: 5000
  });

  const currentChat = chats.find(c => c.id === chatId);
  const otherUser = currentChat?.participant;

  useEffect(() => {
    if (socket) {
      joinChat(chatId);
      markAsRead(chatId);

      socket.on('new_message', (newMessage) => {
        if (newMessage.chatId === chatId) {
          queryClient.setQueryData(['messages', chatId], (oldData) => {
            if (!oldData) return [newMessage];
            if (oldData.some(msg => msg.id === newMessage.id)) return oldData;
            return [...oldData, newMessage];
          });

          queryClient.invalidateQueries(['messages', chatId]);
          markAsRead(chatId);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      });

      socket.on('user_typing', (data) => {
        if (data.chatId === chatId && data.userId !== user.id) {
          setOtherUserTyping(true);
        }
      });

      socket.on('user_stopped_typing', (data) => {
        if (data.chatId === chatId) {
          setOtherUserTyping(false);
        }
      });

      return () => {
        socket.off('new_message');
        socket.off('user_typing');
        socket.off('user_stopped_typing');
      };
    }
  }, [socket, chatId]);

  useEffect(() => {
    if (messages.length > 0 && flatListRef.current) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  const handleSendMessage = () => {
    if (message.trim()) {
      sendMessage(chatId, message.trim());
      setMessage('');
      stopTyping(chatId);
      setIsTyping(false);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleTyping = (text) => {
    setMessage(text);

    if (text.length > 0 && !isTyping) {
      setIsTyping(true);
      startTyping(chatId);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      stopTyping(chatId);
      setIsTyping(false);
    }, 2000);
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const handleCallPress = useCallback(() => {
    if (callState !== 'idle') {
      Alert.alert('Call in Progress', 'You are already in a call.');
      return;
    }
    if (!otherUser?.id) {
      Alert.alert('Error', 'Cannot initiate call. User not found.');
      return;
    }
    initiateCall(otherUser.id, otherUser.displayName);
  }, [callState, otherUser, initiateCall]);

  const renderMessage = ({ item, index }) => {
    const isOwnMessage = item.senderId === user.id;
    const showTimestamp = index === 0 ||
      new Date(messages[index - 1].timestamp).getMinutes() !== new Date(item.timestamp).getMinutes();

    return (
      <View
        style={[
          styles.messageContainer,
          isOwnMessage ? styles.ownMessageContainer : styles.otherMessageContainer
        ]}
      >
        {isOwnMessage ? (
          <LinearGradient
            colors={['#6C63FF', '#5048E5']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.messageBubble, styles.ownMessage]}
          >
            <Text style={styles.messageText}>{item.text}</Text>
          </LinearGradient>
        ) : (
          <View style={[styles.messageBubble, styles.otherMessage]}>
            <Text style={styles.messageText}>{item.text}</Text>
          </View>
        )}
        {showTimestamp && (
          <Text
            style={[
              styles.timestamp,
              isOwnMessage ? styles.ownTimestamp : styles.otherTimestamp
            ]}
          >
            {formatTime(item.timestamp)}
          </Text>
        )}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <LinearGradient
        colors={['#0A0A0F', '#16213E']}
        style={styles.gradient}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>

          <View style={styles.headerInfo}>
            <LinearGradient
              colors={['#6C63FF', '#00D9FF']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.headerAvatar}
            >
              <Text style={styles.avatarText}>{otherUser?.avatar}</Text>
              {otherUser?.online && <View style={styles.headerOnlineIndicator} />}
            </LinearGradient>

            <View style={styles.headerText}>
              <Text style={styles.headerName}>{otherUser?.displayName}</Text>
              <Text style={styles.headerStatus}>
                {otherUserTyping
                  ? 'typing...'
                  : otherUser?.online
                    ? 'Online'
                    : 'Offline'
                }
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.callButton}
            onPress={handleCallPress}
          >
            <LinearGradient
              colors={['#00E676', '#00C853']}
              style={styles.callButtonGradient}
            >
              <Text style={styles.callIcon}>📹</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={styles.moreButton}>
            <Text style={styles.moreIcon}>⋮</Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#6C63FF" />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.messagesContent}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No messages yet</Text>
                <Text style={styles.emptySubtext}>
                  Start the conversation!
                </Text>
              </View>
            }
            onContentSizeChange={() => {
              if (messages.length > 0) {
                flatListRef.current?.scrollToEnd({ animated: false });
              }
            }}
          />
        )}

        <View style={styles.inputContainer}>
          <TouchableOpacity style={styles.attachButton}>
            <View style={styles.attachButtonInner}>
              <Text style={styles.attachIcon}>+</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              placeholder="Type a message..."
              placeholderTextColor="#B4B4C8"
              value={message}
              onChangeText={handleTyping}
              multiline
              maxLength={1000}
            />
          </View>

          <TouchableOpacity
            style={styles.sendButton}
            onPress={handleSendMessage}
            disabled={!message.trim()}
          >
            <LinearGradient
              colors={message.trim() ? ['#6C63FF', '#5048E5'] : ['#2A2A4E', '#2A2A4E']}
              style={styles.sendButtonGradient}
            >
              <Text style={styles.sendIcon}>›</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  gradient: {
    flex: 1
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A4E'
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center'
  },
  backIcon: {
    fontSize: 28,
    color: '#FFFFFF'
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12
  },
  headerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative'
  },
  avatarText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF'
  },
  headerOnlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#00E676',
    borderWidth: 2,
    borderColor: '#0A0A0F'
  },
  headerText: {
    marginLeft: 12,
    flex: 1
  },
  headerName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 2
  },
  headerStatus: {
    fontSize: 13,
    color: '#B4B4C8'
  },
  moreButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center'
  },
  moreIcon: {
    fontSize: 24,
    color: '#FFFFFF'
  },
  callButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    marginRight: 8
  },
  callButtonGradient: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center'
  },
  callIcon: {
    fontSize: 20
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  messagesContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    flexGrow: 1
  },
  messageContainer: {
    marginBottom: 12,
    maxWidth: '75%'
  },
  ownMessageContainer: {
    alignSelf: 'flex-end'
  },
  otherMessageContainer: {
    alignSelf: 'flex-start'
  },
  messageBubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20
  },
  ownMessage: {
    borderBottomRightRadius: 4,
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4
  },
  otherMessage: {
    backgroundColor: '#1A1A2E',
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2
  },
  messageText: {
    fontSize: 15,
    color: '#FFFFFF',
    lineHeight: 21
  },
  timestamp: {
    fontSize: 11,
    color: '#B4B4C8',
    marginTop: 4
  },
  ownTimestamp: {
    textAlign: 'right'
  },
  otherTimestamp: {
    textAlign: 'left'
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100
  },
  emptyText: {
    fontSize: 18,
    color: '#B4B4C8',
    marginBottom: 8
  },
  emptySubtext: {
    fontSize: 14,
    color: '#B4B4C8'
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: '#16213E',
    borderTopWidth: 1,
    borderTopColor: '#2A2A4E',
    gap: 12
  },
  attachButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center'
  },
  attachButtonInner: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1A1A2E',
    justifyContent: 'center',
    alignItems: 'center'
  },
  attachIcon: {
    fontSize: 20,
    color: '#B4B4C8'
  },
  inputWrapper: {
    flex: 1,
    backgroundColor: '#1A1A2E',
    borderWidth: 1,
    borderColor: '#2A2A4E',
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 12,
    maxHeight: 100
  },
  input: {
    fontSize: 15,
    color: '#FFFFFF',
    minHeight: 20
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8
  },
  sendButtonGradient: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center'
  },
  sendIcon: {
    fontSize: 32,
    color: '#FFFFFF',
    fontWeight: 'bold'
  }
});