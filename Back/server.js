require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(helmet());
app.use(cors());
app.use(express.json());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

const users = new Map();
const chats = new Map();
const messages = new Map();
const userSockets = new Map();

const JWT_SECRET = process.env.JWT_SECRET;

const generateToken = (userId) => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '30d' });
};

const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
};

app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password, displayName } = req.body;

    if (!username || !password || !displayName) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (Array.from(users.values()).some(u => u.username === username)) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = uuidv4();

    const user = {
      id: userId,
      username,
      password: hashedPassword,
      displayName,
      avatar: displayName[0].toUpperCase(),
      createdAt: new Date().toISOString(),
      online: false
    };

    users.set(userId, user);
    const token = generateToken(userId);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatar: user.avatar
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    const user = Array.from(users.values()).find(u => u.username === username);

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(user.id);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatar: user.avatar
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/chats', (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userChats = Array.from(chats.values())
      .filter(chat => chat.participants.includes(decoded.userId))
      .map(chat => {
        const chatMessages = messages.get(chat.id) || [];
        const lastMessage = chatMessages[chatMessages.length - 1];
        const otherUserId = chat.participants.find(id => id !== decoded.userId);
        const otherUser = users.get(otherUserId);

        return {
          id: chat.id,
          participant: {
            id: otherUser?.id,
            displayName: otherUser?.displayName,
            avatar: otherUser?.avatar,
            online: otherUser?.online
          },
          lastMessage: lastMessage ? {
            text: lastMessage.text,
            timestamp: lastMessage.timestamp
          } : null,
          unreadCount: chatMessages.filter(m =>
            !m.read && m.senderId !== decoded.userId
          ).length,
          updatedAt: chat.updatedAt
        };
      })
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    res.json(userChats);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/chats', (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { participantId } = req.body;

    if (!participantId) {
      return res.status(400).json({ error: 'Participant ID required' });
    }

    const existingChat = Array.from(chats.values()).find(chat =>
      chat.participants.includes(decoded.userId) &&
      chat.participants.includes(participantId)
    );

    if (existingChat) {
      return res.json({ chatId: existingChat.id });
    }

    const chatId = uuidv4();
    const chat = {
      id: chatId,
      participants: [decoded.userId, participantId],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    chats.set(chatId, chat);
    messages.set(chatId, []);

    res.json({ chatId });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/chats/:chatId/messages', (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { chatId } = req.params;
    const chat = chats.get(chatId);

    if (!chat || !chat.participants.includes(decoded.userId)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const chatMessages = messages.get(chatId) || [];
    res.json(chatMessages);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/users/search', (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { query } = req.query;

    const results = Array.from(users.values())
      .filter(u =>
        u.id !== decoded.userId &&
        query &&
        ((u.username || '').toLowerCase().includes(query.toLowerCase()) ||
          (u.displayName || '').toLowerCase().includes(query.toLowerCase()))
      )
      .map(u => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        avatar: u.avatar,
        online: u.online
      }));

    res.json(results);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/users/online', (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const onlineUsers = Array.from(users.values())
      .filter(u => u.id !== decoded.userId && u.online)
      .map(u => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        avatar: u.avatar,
        online: u.online
      }));

    res.json(onlineUsers);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/users', (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const allUsers = Array.from(users.values())
      .filter(u => u.id !== decoded.userId)
      .map(u => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        avatar: u.avatar,
        online: u.online
      }));

    res.json(allUsers);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);

  socket.on('authenticate', (token) => {
    const decoded = verifyToken(token);
    if (decoded) {
      socket.userId = decoded.userId;
      userSockets.set(decoded.userId, socket.id);

      const user = users.get(decoded.userId);
      if (user) {
        user.online = true;
        users.set(decoded.userId, user);

        const userChats = Array.from(chats.values())
          .filter(chat => chat.participants.includes(decoded.userId));

        userChats.forEach(chat => {
          const otherUserId = chat.participants.find(id => id !== decoded.userId);
          const otherSocketId = userSockets.get(otherUserId);
          if (otherSocketId) {
            io.to(otherSocketId).emit('user_status', {
              userId: decoded.userId,
              online: true
            });
          }
        });
      }

      socket.emit('authenticated', { userId: decoded.userId });
    } else {
      socket.emit('auth_error', { error: 'Invalid token' });
    }
  });

  socket.on('join_chat', (chatId) => {
    const chat = chats.get(chatId);
    if (chat && chat.participants.includes(socket.userId)) {
      socket.join(chatId);
      socket.emit('joined_chat', { chatId });
    }
  });

  socket.on('send_message', (data) => {
    const { chatId, text } = data;
    const chat = chats.get(chatId);

    if (chat && chat.participants.includes(socket.userId)) {
      const message = {
        id: uuidv4(),
        chatId,
        senderId: socket.userId,
        text,
        timestamp: new Date().toISOString(),
        read: false
      };

      const chatMessages = messages.get(chatId) || [];
      chatMessages.push(message);
      messages.set(chatId, chatMessages);

      chat.updatedAt = new Date().toISOString();
      chats.set(chatId, chat);

      io.to(chatId).emit('new_message', message);

      chat.participants.forEach(participantId => {
        if (participantId !== socket.userId) {
          const participantSocketId = userSockets.get(participantId);
          if (participantSocketId) {
            io.to(participantSocketId).emit('chat_updated', { chatId });
          }
        }
      });
    }
  });

  socket.on('typing_start', (data) => {
    const { chatId } = data;
    socket.to(chatId).emit('user_typing', {
      userId: socket.userId,
      chatId
    });
  });

  socket.on('typing_stop', (data) => {
    const { chatId } = data;
    socket.to(chatId).emit('user_stopped_typing', {
      userId: socket.userId,
      chatId
    });
  });

  socket.on('mark_read', (data) => {
    const { chatId } = data;
    const chatMessages = messages.get(chatId) || [];

    chatMessages.forEach(msg => {
      if (msg.senderId !== socket.userId) {
        msg.read = true;
      }
    });

    messages.set(chatId, chatMessages);

    socket.to(chatId).emit('messages_read', {
      chatId,
      userId: socket.userId
    });
  });

  socket.on('call_user', (data) => {
    const { userToCall, signalData, from, name } = data;
    const socketId = userSockets.get(userToCall);
    if (socketId) {
      io.to(socketId).emit('call_user', { signal: signalData, from, name });
    }
  });

  socket.on('answer_call', (data) => {
    const { to, signal } = data;
    const socketId = userSockets.get(to);
    if (socketId) {
      io.to(socketId).emit('call_accepted', signal);
    }
  });

  socket.on('ice_candidate', (data) => {
    const { to, candidate } = data;
    const socketId = userSockets.get(to);
    if (socketId) {
      io.to(socketId).emit('ice_candidate', { candidate, from: socket.userId });
    }
  });

  socket.on('end_call', (data) => {
    const { to } = data;
    const socketId = userSockets.get(to);
    if (socketId) {
      io.to(socketId).emit('end_call');
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);

    if (socket.userId) {
      userSockets.delete(socket.userId);
      const user = users.get(socket.userId);

      if (user) {
        user.online = false;
        user.lastSeen = new Date().toISOString();
        users.set(socket.userId, user);

        const userChats = Array.from(chats.values())
          .filter(chat => chat.participants.includes(socket.userId));

        userChats.forEach(chat => {
          const otherUserId = chat.participants.find(id => id !== socket.userId);
          const otherSocketId = userSockets.get(otherUserId);
          if (otherSocketId) {
            io.to(otherSocketId).emit('user_status', {
              userId: socket.userId,
              online: false,
              lastSeen: user.lastSeen
            });
          }
        });
      }
    }
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);

  const demoUsers = [
    { username: 'mohamed', password: '123123', displayName: 'mohamed hamdon' },
    { username: 'bob', password: '123123', displayName: 'bob' },
    { username: 'ahmed', password: '123123', displayName: 'ahmed' },
    { username: 'youssef', password: '123123', displayName: 'Youssef' }
  ];

  demoUsers.forEach(async (demo) => {
    const userId = uuidv4();
    const hashedPassword = await bcrypt.hash(demo.password, 10);
    users.set(userId, {
      id: userId,
      username: demo.username,
      password: hashedPassword,
      displayName: demo.displayName,
      avatar: demo.displayName[0].toUpperCase(),
      createdAt: new Date().toISOString(),
      online: false
    });
  });

  console.log('Demo users created (username: mohamed/bob/ahmed/youssef, password: 123123)');
});