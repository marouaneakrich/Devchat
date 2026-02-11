import React, { createContext, useState, useEffect, useContext, useRef } from 'react';
import { Alert } from 'react-native';
import { useSocket } from './SocketContext';
import { useAuth } from './AuthContext';

const CallContext = createContext();

export const useCall = () => useContext(CallContext);

export const CallProvider = ({ children }) => {
    const [callState, setCallState] = useState('idle');
    const [callerInfo, setCallerInfo] = useState(null);
    const [otherUserId, setOtherUserId] = useState(null);
    const [otherUserName, setOtherUserName] = useState(null);

    const { socket } = useSocket();
    const { user } = useAuth();

    const sendToWebViewRef = useRef(null);

    useEffect(() => {
        if (!socket) return;

        socket.on('call_user', (data) => {
            console.log('Incoming call from:', data.from);
            setCallerInfo(data);
            setOtherUserId(data.from);
            setOtherUserName(data.name);
            setCallState('incoming');
        });

        socket.on('call_accepted', (signal) => {
            console.log('Call accepted');
            setCallState('connected');
            if (sendToWebViewRef.current) {
                sendToWebViewRef.current({ type: 'CALL_ACCEPTED', signal });
            }
        });

        socket.on('ice_candidate', (data) => {
            if (sendToWebViewRef.current) {
                sendToWebViewRef.current({ type: 'ICE_CANDIDATE', candidate: data.candidate });
            }
        });

        socket.on('end_call', () => {
            endCall(false);
        });

        return () => {
            socket.off('call_user');
            socket.off('call_accepted');
            socket.off('ice_candidate');
            socket.off('end_call');
        };
    }, [socket]);

    const initiateCall = (userId, userName) => {
        setOtherUserId(userId);
        setOtherUserName(userName);
        setCallState('calling');
    };

    const answerCall = () => {
        setCallState('connected');
    };

    const endCall = (emit = true) => {
        if (emit && otherUserId) {
            socket.emit('end_call', { to: otherUserId });
        }

        setCallState('idle');
        setCallerInfo(null);
        setOtherUserId(null);
        setOtherUserName(null);
        sendToWebViewRef.current = null;
    };

    const registerWebView = (sendFunction) => {
        sendToWebViewRef.current = sendFunction;
    };

    return (
        <CallContext.Provider value={{
            callState,
            callerInfo,
            otherUserId,
            otherUserName,
            initiateCall,
            answerCall,
            endCall,
            registerWebView,
            user
        }}>
            {children}
        </CallContext.Provider>
    );
};
