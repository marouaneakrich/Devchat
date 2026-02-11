# Devchat - Real-time Chat Application

A modern, feature-rich chat application built with React Native (frontend) and Node.js (backend), supporting real-time messaging, voice/video calls, and a beautiful user interface.

**Author:** Marouane Akrich

## Features

### Core Features
- **Real-time Messaging** - Instant message delivery with Socket.IO
- **User Authentication** - Secure login/registration with JWT tokens
- **Voice & Video Calls** - WebRTC-based peer-to-peer calling
- **Online Status** - See when users are online/offline
- **Typing Indicators** - Real-time typing notifications
- **Message Read Status** - Track when messages are read
- **User Search** - Find and connect with other users

### UI/UX Features
- **Modern Design** - Beautiful gradient-based UI with smooth animations
- **Dark Theme** - Easy on the eyes dark color scheme
- **Responsive Layout** - Works on all screen sizes
- **Splash Screen** - Animated loading screen with gyroscope effects
- **Haptic Feedback** - Tactile responses for better user experience

## Tech Stack

### Backend (Node.js)
- **Express.js** - Web framework
- **Socket.IO** - Real-time communication
- **JWT** - Authentication tokens
- **bcrypt** - Password hashing
- **Helmet** - Security middleware
- **CORS** - Cross-origin resource sharing
- **Rate Limiting** - API protection

### Frontend (React Native)
- **React Native** - Mobile app framework
- **Expo** - Development platform
- **React Navigation** - Navigation and routing
- **React Query** - Data fetching and caching
- **Socket.IO Client** - Real-time client
- **Linear Gradient** - Beautiful gradients
- **Haptics** - Touch feedback
- **Gyroscope** - Motion sensors
- **Camera** - Video calling permissions

## Project Structure

```
dev-chat/
├── Back/                    # Backend server
│   ├── server.js            # Main server file
│   ├── package.json         # Dependencies
│   └── .env                 # Environment variables
└── Front/                   # Frontend mobile app
    ├── app/                 # App navigation
    ├── screens/             # Screen components
    │   ├── LoginScreen.js
    │   ├── HomeScreen.js
    │   ├── ChatScreen.js
    │   ├── CallScreen.js
    │   └── SplashScreen.js
    ├── context/             # React contexts
    │   ├── AuthContext.js
    │   ├── SocketContext.js
    │   └── CallContext.js
    ├── package.json         # Dependencies
    └── app.json            # Expo configuration
```

## Installation & Setup

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn
- Expo CLI
- Android Studio / Xcode (for mobile testing)

### Backend Setup

1. Navigate to the backend directory:
```bash
cd Back
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp .env.example .env
```

4. Edit `.env` file with your configuration:
```
JWT_SECRET=your-secret-key-here
PORT=3000
```

5. Start the server:
```bash
npm start
```

The backend will be running on `http://localhost:3000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd Front
```

2. Install dependencies:
```bash
npm install
```

3. Update API URL in `context/AuthContext.js`:
```javascript
export const API_URL = 'http://localhost:3000'; // or your server URL
```

4. Start the Expo development server:
```bash
npx expo start
```

5. Run the app:
- Scan QR code with Expo Go app (iOS/Android)
- Press `a` for Android emulator
- Press `i` for iOS simulator

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login

### Chats
- `GET /api/chats` - Get user's chats
- `POST /api/chats` - Create new chat
- `GET /api/chats/:chatId/messages` - Get chat messages

### Users
- `GET /api/users/search` - Search users
- `GET /api/users/online` - Get online users
- `GET /api/users` - Get all users

### Health
- `GET /health` - Server health check

## Socket.IO Events

### Client to Server
- `authenticate` - Authenticate socket connection
- `join_chat` - Join a chat room
- `send_message` - Send a message
- `typing_start` - Start typing indicator
- `typing_stop` - Stop typing indicator
- `mark_read` - Mark messages as read
- `call_user` - Initiate voice/video call
- `answer_call` - Answer incoming call
- `ice_candidate` - WebRTC ICE candidate
- `end_call` - End call

### Server to Client
- `authenticated` - Authentication successful
- `auth_error` - Authentication failed
- `new_message` - New message received
- `user_typing` - User is typing
- `user_stopped_typing` - User stopped typing
- `messages_read` - Messages marked as read
- `user_status` - User online/offline status
- `call_user` - Incoming call
- `call_accepted` - Call accepted
- `ice_candidate` - WebRTC ICE candidate
- `end_call` - Call ended

## Demo Users

The server automatically creates demo users on startup:

- **Username:** mohamed | **Password:** 123123
- **Username:** bob | **Password:** 123123  
- **Username:** ahmed | **Password:** 123123
- **Username:** youssef | **Password:** 123123

## Configuration

### Environment Variables

#### Backend (.env)
```
JWT_SECRET=your-jwt-secret-key
PORT=3000
```

#### Frontend
Update `API_URL` in `context/AuthContext.js` to point to your server.

## Development

### Running Tests
```bash
# Backend
npm test

# Frontend  
npm test
```

### Building for Production

#### Backend
```bash
npm run build
npm start
```

#### Frontend
```bash
# Build for Android
npx expo build:android

# Build for iOS
npx expo build:ios
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Security Considerations

- JWT tokens are used for authentication
- Passwords are hashed with bcrypt
- Rate limiting prevents API abuse
- Helmet.js provides security headers
- CORS is properly configured

## Performance Features

- **React Query** - Intelligent data caching and background updates
- **Socket.IO** - Efficient real-time communication
- **FlatList** - Optimized list rendering for large chat histories
- **Debouncing** - Prevents excessive API calls during typing
- **Lazy Loading** - Components load only when needed

## Troubleshooting

### Common Issues

1. **Socket connection issues**
   - Ensure backend is running
   - Check firewall settings
   - Verify CORS configuration

2. **Authentication errors**
   - Check JWT_SECRET in .env
   - Verify token expiration
   - Check API URL configuration

3. **Call connection issues**
   - Ensure camera permissions are granted
   - Check WebRTC support in browser/webview
   - Verify STUN server configuration

4. **Build issues**
   - Clear Expo cache: `npx expo start -c`
   - Update dependencies: `npm update`
   - Check Node.js version compatibility

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support and questions:
- Create an issue on GitHub
- Check the troubleshooting section above
- Review the API documentation

---

**Built with ❤️ by Marouane Akrich using React Native and Node.js**
