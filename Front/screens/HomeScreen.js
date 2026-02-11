import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import * as Haptics from 'expo-haptics';
import { useAuth, API_URL } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function HomeScreen({ navigation }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [showOnlineUsersModal, setShowOnlineUsersModal] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [onlineUsersLoading, setOnlineUsersLoading] = useState(false);

  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const queryClient = useQueryClient();

  const { data: chats = [], isLoading, refetch } = useQuery({
    queryKey: ['chats'],
    queryFn: async () => {
      const response = await axios.get(`${API_URL}/api/chats`);
      return response.data;
    },
    refetchInterval: 5000,
    staleTime: 3000
  });

  useEffect(() => {
    if (socket) {
      socket.on('new_message', () => {
        queryClient.invalidateQueries(['chats']);
      });

      socket.on('chat_updated', () => {
        queryClient.invalidateQueries(['chats']);
      });

      socket.on('user_status', () => {
        queryClient.invalidateQueries(['chats']);
      });

      return () => {
        socket.off('new_message');
        socket.off('chat_updated');
        socket.off('user_status');
      };
    }
  }, [socket]);

  const handleSearch = async (query) => {
    setSearchQuery(query);
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    setSearchLoading(true);
    try {
      const response = await axios.get(`${API_URL}/api/users/search`, {
        params: { query }
      });
      setSearchResults(response.data);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setSearchLoading(false);
    }
  };

  const fetchOnlineUsers = async () => {
    setOnlineUsersLoading(true);
    try {
      const response = await axios.get(`${API_URL}/api/users`);
      setOnlineUsers(response.data);
    } catch (error) {
      console.error('Fetch users error:', error);
      Alert.alert('Error', 'Failed to fetch users');
    } finally {
      setOnlineUsersLoading(false);
    }
  };

  const handleShowOnlineUsers = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowOnlineUsersModal(true);
    fetchOnlineUsers();
  };

  const handleCreateChat = async (participantId) => {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const response = await axios.post(`${API_URL}/api/chats`, {
        participantId
      });

      setShowNewChatModal(false);
      setShowOnlineUsersModal(false);
      setSearchQuery('');
      setSearchResults([]);
      queryClient.invalidateQueries(['chats']);

      navigation.navigate('Chat', { chatId: response.data.chatId });
    } catch (error) {
      Alert.alert('Error', 'Failed to create chat');
    }
  };

  const handleChatPress = (chatId) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('Chat', { chatId });
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m`;
    if (hours < 24) return `${hours}h`;
    if (days === 1) return 'Yesterday';
    if (days < 7) return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];
    return date.toLocaleDateString();
  };

  const renderChatItem = ({ item }) => (
    <TouchableOpacity
      style={styles.chatCard}
      onPress={() => handleChatPress(item.id)}
      activeOpacity={0.7}
    >
      <View style={styles.chatContent}>
        <View style={styles.avatarContainer}>
          <LinearGradient
            colors={['#6C63FF', '#00D9FF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>{item.participant?.avatar}</Text>
          </LinearGradient>
          {item.participant?.online && <View style={styles.onlineIndicator} />}
        </View>

        <View style={styles.chatInfo}>
          <View style={styles.chatHeader}>
            <Text style={styles.contactName} numberOfLines={1}>
              {item.participant?.displayName}
            </Text>
            {item.lastMessage && (
              <Text style={styles.time}>
                {formatTime(item.lastMessage.timestamp)}
              </Text>
            )}
          </View>

          {item.lastMessage && (
            <Text style={styles.lastMessage} numberOfLines={1}>
              {item.lastMessage.text}
            </Text>
          )}
        </View>

        {item.unreadCount > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadText}>{item.unreadCount}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  const renderUserItem = ({ item }) => (
    <TouchableOpacity
      style={styles.userItem}
      onPress={() => handleCreateChat(item.id)}
      activeOpacity={0.7}
    >
      <LinearGradient
        colors={['#6C63FF', '#00D9FF']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.userAvatar}
      >
        <Text style={styles.avatarText}>{item.avatar}</Text>
      </LinearGradient>

      <View style={styles.userInfo}>
        <Text style={styles.userDisplayName}>{item.displayName}</Text>
        <Text style={styles.username}>@{item.username}</Text>
      </View>

      {item.online && <View style={styles.userOnlineIndicator} />}
    </TouchableOpacity>
  );

  const filteredChats = chats.filter(chat =>
    (chat.participant?.displayName || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#0A0A0F', '#16213E']}
        style={styles.gradient}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={logout}>
            <Text style={styles.menuIcon}>☰</Text>
          </TouchableOpacity>

          <Text style={styles.title}>ChatFlow</Text>

          <View style={styles.headerButtons}>
            {/* Show Users Button */}
            <TouchableOpacity
              style={styles.usersButton}
              onPress={handleShowOnlineUsers}
            >
              <Text style={styles.usersButtonText}>👥</Text>
            </TouchableOpacity>

            {/* Add Chat Button */}
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setShowNewChatModal(true);
              }}
            >
              <LinearGradient
                colors={['#6C63FF', '#5048E5']}
                style={styles.addButtonGradient}
              >
                <Text style={styles.addButtonText}>+</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search chats..."
            placeholderTextColor="#B4B4C8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Chat List */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#6C63FF" />
          </View>
        ) : (
          <FlatList
            data={filteredChats}
            renderItem={renderChatItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={false}
                onRefresh={refetch}
                tintColor="#6C63FF"
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No chats yet</Text>
                <Text style={styles.emptySubtext}>
                  Tap + to start a conversation
                </Text>
              </View>
            }
          />
        )}

        {/* New Chat Modal */}
        <Modal
          visible={showNewChatModal}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowNewChatModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>New Chat</Text>
                <TouchableOpacity
                  onPress={() => setShowNewChatModal(false)}
                  style={styles.closeButton}
                >
                  <Text style={styles.closeButtonText}>✕</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.modalSearchContainer}>
                <Text style={styles.searchIcon}>🔍</Text>
                <TextInput
                  style={styles.modalSearchInput}
                  placeholder="Search users..."
                  placeholderTextColor="#B4B4C8"
                  value={searchQuery}
                  onChangeText={handleSearch}
                  autoFocus
                />
              </View>

              {searchLoading ? (
                <View style={styles.modalLoading}>
                  <ActivityIndicator size="large" color="#6C63FF" />
                </View>
              ) : (
                <FlatList
                  data={searchResults}
                  renderItem={renderUserItem}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.modalListContent}
                  ListEmptyComponent={
                    searchQuery.length >= 2 && (
                      <View style={styles.modalEmpty}>
                        <Text style={styles.emptyText}>No users found</Text>
                      </View>
                    )
                  }
                />
              )}
            </View>
          </View>
        </Modal>

        {/* Online Users Modal */}
        <Modal
          visible={showOnlineUsersModal}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowOnlineUsersModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>All Users</Text>
                <TouchableOpacity
                  onPress={() => setShowOnlineUsersModal(false)}
                  style={styles.closeButton}
                >
                  <Text style={styles.closeButtonText}>✕</Text>
                </TouchableOpacity>
              </View>

              {onlineUsersLoading ? (
                <View style={styles.modalLoading}>
                  <ActivityIndicator size="large" color="#6C63FF" />
                </View>
              ) : (
                <FlatList
                  data={onlineUsers}
                  renderItem={renderUserItem}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.modalListContent}
                  ListEmptyComponent={
                    <View style={styles.modalEmpty}>
                      <Text style={styles.emptyText}>No users available</Text>
                    </View>
                  }
                />
              )}
            </View>
          </View>
        </Modal>
      </LinearGradient>
    </View>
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
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20
  },
  menuIcon: {
    fontSize: 24,
    color: '#FFFFFF'
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF'
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  usersButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1A1A2E',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A4E'
  },
  usersButtonText: {
    fontSize: 20
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8
  },
  addButtonGradient: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center'
  },
  addButtonText: {
    fontSize: 24,
    color: '#FFFFFF',
    fontWeight: 'bold'
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A2E',
    borderWidth: 1,
    borderColor: '#2A2A4E',
    borderRadius: 24,
    marginHorizontal: 20,
    marginBottom: 20,
    paddingHorizontal: 20,
    height: 48
  },
  searchIcon: {
    fontSize: 20,
    marginRight: 12
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#FFFFFF'
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20
  },
  chatCard: {
    backgroundColor: '#16213E',
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden'
  },
  chatContent: {
    flexDirection: 'row',
    padding: 16,
    alignItems: 'center'
  },
  avatarContainer: {
    position: 'relative'
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center'
  },
  avatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF'
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#00E676',
    borderWidth: 2,
    borderColor: '#16213E'
  },
  chatInfo: {
    flex: 1,
    marginLeft: 16
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  contactName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    flex: 1
  },
  time: {
    fontSize: 12,
    color: '#B4B4C8',
    marginLeft: 8
  },
  lastMessage: {
    fontSize: 14,
    color: '#B4B4C8'
  },
  unreadBadge: {
    backgroundColor: '#6C63FF',
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8
  },
  unreadText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFFFFF'
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end'
  },
  modalContent: {
    backgroundColor: '#16213E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '80%',
    paddingTop: 20
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF'
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2A2A4E',
    justifyContent: 'center',
    alignItems: 'center'
  },
  closeButtonText: {
    fontSize: 16,
    color: '#FFFFFF'
  },
  modalSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A2E',
    borderWidth: 1,
    borderColor: '#2A2A4E',
    borderRadius: 24,
    marginHorizontal: 20,
    marginBottom: 20,
    paddingHorizontal: 20,
    height: 48
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 15,
    color: '#FFFFFF'
  },
  modalListContent: {
    paddingHorizontal: 20
  },
  modalLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  modalEmpty: {
    alignItems: 'center',
    paddingTop: 40
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#1A1A2E',
    borderRadius: 12,
    marginBottom: 12
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center'
  },
  userInfo: {
    flex: 1,
    marginLeft: 16
  },
  userDisplayName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 2
  },
  username: {
    fontSize: 14,
    color: '#B4B4C8'
  },
  userOnlineIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#00E676'
  }
});