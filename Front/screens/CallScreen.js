import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, Dimensions, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useCameraPermissions, PermissionStatus } from 'expo-camera';
import { useCall } from '../context/CallContext';
import { useSocket } from '../context/SocketContext';

const { width, height } = Dimensions.get('window');

const WebRTC_HTML = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    body { margin: 0; background-color: #000; height: 100vh; width: 100vw; overflow: hidden; display: flex; justify-content: center; align-items: center; }
    video { object-fit: cover; }
    #remoteVideo { width: 100%; height: 100%; position: absolute; top: 0; left: 0; }
    #localVideo { width: 100px; height: 150px; position: absolute; top: 20px; right: 20px; border-radius: 10px; border: 2px solid white; z-index: 10; transform: scaleX(-1); }
  </style>
</head>
<body>
  <video id="remoteVideo" autoplay playsinline></video>
  <video id="localVideo" autoplay playsinline muted></video>
  <script>
    let localStream;
    let peerConnection;
    const config = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' }
      ]
    };

    const localVideo = document.getElementById('localVideo');
    const remoteVideo = document.getElementById('remoteVideo');

    function sendMessage(type, data) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type, data }));
    }

    const originalLog = console.log;
    const originalError = console.error;
    
    console.log = function(...args) {
      sendMessage('LOG', args.join(' '));
      originalLog.apply(console, args);
    };

    console.error = function(...args) {
      sendMessage('ERROR', args.join(' '));
      originalError.apply(console, args);
    };

    async function startStream() {
      try {
        console.log('Requesting user media...');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('getUserMedia is not supported in this browser/webview');
        }
        
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: true, 
          video: { 
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 }
          } 
        });
        
        console.log('User media obtained');
        localStream = stream;
        localVideo.srcObject = stream;
        return stream;
      } catch (err) {
        console.error('StartStream Error:', err.message, err.name);
        return null;
      }
    }

    function createPeerConnection(otherUserId) {
      console.log('Creating PeerConnection');
      const pc = new RTCPeerConnection(config);

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          console.log('New ICE candidate');
          sendMessage('ICE_CANDIDATE', { candidate: event.candidate });
        }
      };

      pc.ontrack = (event) => {
        console.log('Track received');
        remoteVideo.srcObject = event.streams[0];
      };

      pc.oniceconnectionstatechange = () => {
        console.log('ICE Connection State:', pc.iceConnectionState);
      };

      if (localStream) {
        localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
      }
      
      peerConnection = pc;
      return pc;
    }

    async function startCall() {
      console.log('Starting call...');
      const stream = await startStream();
      if (!stream) return;
      
      const pc = createPeerConnection();
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      console.log('Offer created and set');
      sendMessage('OFFER', { signal: offer });
    }

    async function handleIncomingCall(offer) {
      console.log('Handling incoming call...');
      const stream = await startStream();
      if (!stream) return;

      const pc = createPeerConnection();
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      console.log('Answer created and set');
      sendMessage('ANSWER', { signal: answer });
    }

    async function handleAnswer(answer) {
      console.log('Handling answer...');
      if (peerConnection) {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
        console.log('Remote description set (Answer)');
      }
    }

    async function handleCandidate(candidate) {
      console.log('Handling ICE candidate...');
      if (peerConnection) {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
        console.log('ICE candidate added');
      }
    }

    function toggleMute() {
      if (localStream) {
        localStream.getAudioTracks().forEach(track => {
          track.enabled = !track.enabled;
          console.log('Audio track enabled:', track.enabled);
        });
      }
    }

    function toggleVideo() {
      if (localStream) {
        localStream.getVideoTracks().forEach(track => {
          track.enabled = !track.enabled;
          console.log('Video track enabled:', track.enabled);
        });
      }
    }

    document.addEventListener("message", function(event) {
      handleMessage(event.data);
    });
    
    window.addEventListener("message", function(event) {
      handleMessage(event.data);
    });

    function handleMessage(data) {
      try {
        const msg = JSON.parse(data);
        console.log('Received message from RN:', msg.type);
        switch (msg.type) {
          case 'START_CALL':
            startCall();
            break;
          case 'INCOMING_CALL':
            handleIncomingCall(msg.signal);
            break;
          case 'CALL_ACCEPTED':
            handleAnswer(msg.signal);
            break;
          case 'ICE_CANDIDATE':
            handleCandidate(msg.candidate);
            break;
          case 'TOGGLE_MUTE':
            toggleMute();
            break;
          case 'TOGGLE_VIDEO':
            toggleVideo();
            break;
        }
      } catch (e) {
        console.error('Error handling message from RN:', e);
      }
    }
  </script>
</body>
</html>
`;

export default function CallScreen() {
  const webViewRef = useRef(null);
  const [permission, requestPermission] = useCameraPermissions();
  const {
    callState,
    callerInfo,
    otherUserId,
    otherUserName,
    answerCall,
    endCall,
    registerWebView,
    user
  } = useCall();

  const { socket } = useSocket();

  useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }

    registerWebView((data) => {
      if (webViewRef.current) {
        const script = `handleMessage(${JSON.stringify(JSON.stringify(data))}); true;`;
        webViewRef.current.injectJavaScript(script);
      }
    });
  }, [permission]);

  const onWebViewLoad = () => {
    if (callState === 'calling') {
      sendMessageToWebView({ type: 'START_CALL' });
    } else if (callState === 'connected' && callerInfo) {
      sendMessageToWebView({ type: 'INCOMING_CALL', signal: callerInfo.signal });
    }
  };

  const sendMessageToWebView = (data) => {
    if (webViewRef.current) {
      const script = `handleMessage(${JSON.stringify(JSON.stringify(data))}); true;`;
      webViewRef.current.injectJavaScript(script);
    }
  };

  const handleWebViewMessage = (event) => {
    try {
      const { type, data } = JSON.parse(event.nativeEvent.data);

      switch (type) {
        case 'OFFER':
          socket.emit('call_user', {
            userToCall: otherUserId,
            signalData: data.signal,
            from: user.id,
            name: user.displayName
          });
          break;
        case 'ANSWER':
          socket.emit('answer_call', {
            signal: data.signal,
            to: callerInfo.from
          });
          break;
        case 'ICE_CANDIDATE':
          socket.emit('ice_candidate', {
            to: otherUserId || callerInfo?.from,
            candidate: data.candidate
          });
          break;
        case 'ERROR':
          console.error('WebView Error:', data);
          break;
      }
    } catch (e) {
      console.error('Error parsing WebView message:', e);
    }
  };

  if (callState === 'incoming') {
    return (
      <View style={styles.container}>
        <View style={styles.incomingContainer}>
          <Text style={styles.incomingText}>{otherUserName || 'Someone'} is calling...</Text>
          <View style={styles.incomingControls}>
            <TouchableOpacity
              style={[styles.button, styles.declineButton]}
              onPress={() => endCall(true)}
            >
              <Text style={styles.buttonText}>Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.acceptButton]}
              onPress={answerCall}
            >
              <Text style={styles.buttonText}>Accept</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        source={{ html: WebRTC_HTML, baseUrl: 'https://localhost' }}
        style={styles.webview}
        onMessage={handleWebViewMessage}
        onLoadEnd={onWebViewLoad}
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback={true}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        originWhitelist={['*']}
        mediaCapturePermissionGrantType="grant"
        userAgent={Platform.OS === 'android' ? "Mozilla/5.0 (Linux; Android 10; Android SDK built for x86) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.120 Mobile Safari/537.36" : undefined}
      />

      <SafeAreaView style={styles.controls} edges={['bottom']}>
        <TouchableOpacity
          style={styles.controlButton}
          onPress={() => sendMessageToWebView({ type: 'TOGGLE_VIDEO' })}
        >
          <Text style={styles.controlIcon}>📹</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.controlButton, styles.endButton]}
          onPress={() => endCall(true)}
        >
          <Text style={styles.controlIcon}>📞</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.controlButton}
          onPress={() => sendMessageToWebView({ type: 'TOGGLE_MUTE' })}
        >
          <Text style={styles.controlIcon}>🎤</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999
  },
  webview: {
    flex: 1,
    backgroundColor: '#000'
  },
  incomingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#16213E'
  },
  incomingText: {
    color: '#FFF',
    fontSize: 24,
    marginBottom: 50,
    fontWeight: 'bold'
  },
  incomingControls: {
    flexDirection: 'row',
    gap: 40
  },
  button: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center'
  },
  acceptButton: {
    backgroundColor: '#00E676'
  },
  declineButton: {
    backgroundColor: '#FF4444'
  },
  buttonText: {
    color: '#FFF',
    fontWeight: 'bold'
  },
  controls: {
    position: 'absolute',
    bottom: 40,
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-evenly',
    alignItems: 'center'
  },
  controlButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  endButton: {
    backgroundColor: '#FF4444',
    width: 60,
    height: 60,
    borderRadius: 30
  },
  controlIcon: {
    fontSize: 24
  }
});
