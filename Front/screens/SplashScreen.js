import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
  Platform
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Gyroscope } from 'expo-sensors';
import { Camera } from 'expo-camera';

const { width, height } = Dimensions.get('window');

export default function SplashScreen() {
  const [gyroData, setGyroData] = useState({ x: 0, y: 0, z: 0 });
  const [hasPermission, setHasPermission] = useState(null);
  const [scrollY] = useState(new Animated.Value(0));
  
  const logoTranslateX = useRef(new Animated.Value(0)).current;
  const logoTranslateY = useRef(new Animated.Value(0)).current;
  const logoRotate = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    (async () => {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasPermission(status === 'granted');
    })();

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 20,
        friction: 7,
        useNativeDriver: true
      })
    ]).start();

    Gyroscope.setUpdateInterval(16);
    const subscription = Gyroscope.addListener(data => {
      setGyroData(data);
    });

    return () => {
      subscription && subscription.remove();
    };
  }, []);

  useEffect(() => {
    const maxTranslate = 30;
    const sensitivity = 20;

    Animated.parallel([
      Animated.spring(logoTranslateX, {
        toValue: Math.max(-maxTranslate, Math.min(maxTranslate, gyroData.y * sensitivity)),
        tension: 10,
        friction: 5,
        useNativeDriver: true
      }),
      Animated.spring(logoTranslateY, {
        toValue: Math.max(-maxTranslate, Math.min(maxTranslate, -gyroData.x * sensitivity)),
        tension: 10,
        friction: 5,
        useNativeDriver: true
      }),
      Animated.timing(logoRotate, {
        toValue: gyroData.z * 5,
        duration: 100,
        useNativeDriver: true
      })
    ]).start();
  }, [gyroData]);

  const rotateInterpolate = logoRotate.interpolate({
    inputRange: [-10, 10],
    outputRange: ['-10deg', '10deg']
  });

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#0A0A0F', '#16213E']}
        style={styles.background}
      >
        <View style={styles.particlesContainer}>
          {[...Array(20)].map((_, i) => (
            <Animated.View
              key={i}
              style={[
                styles.particle,
                {
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  opacity: fadeAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.random() * 0.5 + 0.3]
                  })
                }
              ]}
            />
          ))}
        </View>

        <Animated.View
          style={[
            styles.logoContainer,
            {
              opacity: fadeAnim,
              transform: [
                { scale: scaleAnim },
                { translateX: logoTranslateX },
                { translateY: logoTranslateY },
                { rotate: rotateInterpolate }
              ]
            }
          ]}
        >
          <LinearGradient
            colors={['#6C63FF', '#00D9FF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logo}
          >
            <View style={styles.logoInner}>
              <View style={[styles.dot, { left: 40 }]} />
              <View style={[styles.dot, { left: 70 }]} />
              <View style={[styles.dot, { left: 100 }]} />
            </View>
          </LinearGradient>
          <View style={styles.glow} />
        </Animated.View>

        <Animated.Text
          style={[
            styles.appName,
            {
              opacity: fadeAnim,
              transform: [
                {
                  translateY: fadeAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [20, 0]
                  })
                }
              ]
            }
          ]}
        >
          Devchat
        </Animated.Text>

        <Animated.View
          style={[
            styles.loadingContainer,
            { opacity: fadeAnim }
          ]}
        >
          <View style={styles.loadingDots}>
            {[0, 1, 2].map((i) => (
              <Animated.View
                key={i}
                style={[
                  styles.loadingDot,
                  {
                    opacity: fadeAnim.interpolate({
                      inputRange: [0, 0.5, 1],
                      outputRange: [0.3, 1, 0.3]
                    }),
                    transform: [
                      {
                        scale: fadeAnim.interpolate({
                          inputRange: [0, 0.5, 1],
                          outputRange: [0.8, 1.2, 0.8]
                        })
                      }
                    ]
                  }
                ]}
              />
            ))}
          </View>
        </Animated.View>

        {hasPermission && Platform.OS !== 'web' && (
          <View style={styles.cameraContainer}>
            <Text style={styles.gestureHint}>
              Move hand up to scroll
            </Text>
          </View>
        )}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  background: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  particlesContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden'
  },
  particle: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#6C63FF'
  },
  logoContainer: {
    position: 'relative',
    marginBottom: 40
  },
  logo: {
    width: 200,
    height: 200,
    borderRadius: 100,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 30,
    elevation: 10
  },
  logoInner: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: 140,
    position: 'relative'
  },
  dot: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF'
  },
  glow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#6C63FF',
    opacity: 0.3,
    transform: [{ scale: 1.2 }]
  },
  appName: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#FFFFFF',
    letterSpacing: 2,
    marginTop: 20
  },
  loadingContainer: {
    marginTop: 40
  },
  loadingDots: {
    flexDirection: 'row',
    gap: 8
  },
  loadingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#6C63FF'
  },
  cameraContainer: {
    position: 'absolute',
    bottom: 100,
    alignItems: 'center'
  },
  gestureHint: {
    color: '#B4B4C8',
    fontSize: 14,
    fontStyle: 'italic'
  }
});