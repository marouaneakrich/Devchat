import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import SplashScreen from '../screens/SplashScreen';
import HomeScreen from '../screens/HomeScreen';
import ChatScreen from '../screens/ChatScreen';
import LoginScreen from '../screens/LoginScreen';
import { SocketProvider } from '../context/SocketContext';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { CallProvider, useCall } from '../context/CallContext';
import CallScreen from '../screens/CallScreen';

const Stack = createStackNavigator();
const queryClient = new QueryClient();

function AppNavigator() {
  const { token, loading } = useAuth();
  const [showSplash, setShowSplash] = React.useState(true);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  if (loading || showSplash) {
    return <SplashScreen />;
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: '#0A0A0F' }
      }}
    >
      {token ? (
        <>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen
            name="Chat"
            component={ChatScreen}
            options={{
              gestureEnabled: true,
              gestureDirection: 'horizontal'
            }}
          />
        </>
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
    </Stack.Navigator>
  );
}

function AppContent() {
  const { callState } = useCall();
  return (
    <>
      <AppNavigator />
      {callState !== 'idle' && <CallScreen />}
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SocketProvider>
          <CallProvider>
            <StatusBar style="light" />
            <AppContent />
          </CallProvider>
        </SocketProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}