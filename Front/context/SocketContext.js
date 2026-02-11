import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth, API_URL } from './AuthContext';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const { token } = useAuth();
  const socketRef = useRef(null);

  useEffect(() => {
    if (token && !socketRef.current) {
      const newSocket = io(API_URL, {
        transports: ['websocket'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5
      });

      newSocket.on('connect', () => {
        console.log('Socket connected:', newSocket.id);
        setConnected(true);
        newSocket.emit('authenticate', token);
      });

      newSocket.on('authenticated', (data) => {
        console.log('Socket authenticated:', data);
      });

      newSocket.on('auth_error', (error) => {
        console.error('Socket auth error:', error);
      });

      newSocket.on('connect_error', (error) => {
        console.error('Socket connection error:', error);
      });

      newSocket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', reason);
        setConnected(false);
      });

      socketRef.current = newSocket;
      setSocket(newSocket);

      return () => {
        if (socketRef.current) {
          socketRef.current.disconnect();
          socketRef.current = null;
        }
      };
    }
  }, [token]);

  const joinChat = (chatId) => {
    if (socket && connected) {
      socket.emit('join_chat', chatId);
    }
  };

  const sendMessage = (chatId, text) => {
    if (socket && connected) {
      socket.emit('send_message', { chatId, text });
    }
  };

  const startTyping = (chatId) => {
    if (socket && connected) {
      socket.emit('typing_start', { chatId });
    }
  };

  const stopTyping = (chatId) => {
    if (socket && connected) {
      socket.emit('typing_stop', { chatId });
    }
  };

  const markAsRead = (chatId) => {
    if (socket && connected) {
      socket.emit('mark_read', { chatId });
    }
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        joinChat,
        sendMessage,
        startTyping,
        stopTyping,
        markAsRead
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};