import React, { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { I18nProvider } from './src/i18n';
import AuthFlow from './src/screens/AuthFlow';
import LockScreen from './src/screens/LockScreen';
import TutorialScreen from './src/screens/TutorialScreen';
import HomeScreen from './src/screens/HomeScreen';
import PatientsScreen from './src/screens/PatientsScreen';
import CameraTestScreen from './src/screens/CameraTestScreen';
import PursuitTestScreen from './src/screens/PursuitTestScreen';
import { SESSION_TIMEOUT_MS } from './src/config';

export default function App() {
  const [phase, setPhase] = useState('loading'); // loading | auth | locked | tutorial | home
  const [screen, setScreen] = useState('home'); // home | patients | camera
  const [testTarget, setTestTarget] = useState(null); // { patient: obj | null }
  const [user, setUser] = useState(null);
  const lastActive = useRef(Date.now());

  useEffect(() => {
    (async () => {
      try {
        const raw = await SecureStore.getItemAsync('session');
        if (raw) {
          const s = JSON.parse(raw);
          setUser(s.user);
          setPhase('locked');
          return;
        }
      } catch (e) {}
      setPhase('auth');
    })();
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      if (Date.now() - lastActive.current > SESSION_TIMEOUT_MS) {
        setPhase((p) => (p === 'home' ? 'locked' : p));
      }
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const enterApp = async () => {
    lastActive.current = Date.now();
    const done = await AsyncStorage.getItem('tutorialDone');
    setPhase(done ? 'home' : 'tutorial');
  };

  const handleLoggedIn = async (token, u) => {
    await SecureStore.setItemAsync('session', JSON.stringify({ token, user: u }));
    setUser(u);
    setScreen('home');
    setTestTarget(null);
    enterApp();
  };

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync('session').catch(() => {});
    setUser(null);
    setScreen('home');
    setTestTarget(null);
    setPhase('auth');
  };

  const finishTutorial = async () => {
    await AsyncStorage.setItem('tutorialDone', '1');
    lastActive.current = Date.now();
    setPhase('home');
  };

  let content;
  if (phase === 'loading') content = <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator /></View>;
  else if (phase === 'auth') content = <AuthFlow onLoggedIn={handleLoggedIn} />;
  else if (phase === 'locked') content = <LockScreen onUnlock={enterApp} onUsePassword={handleLogout} />;
  else if (phase === 'tutorial') content = <TutorialScreen onDone={finishTutorial} />;
  else if (testTarget)
    content = (
      <PursuitTestScreen
        user={user}
        patient={testTarget.patient}
        onBack={() => setTestTarget(null)}
      />
    );
  else if (screen === 'patients')
    content = (
      <PatientsScreen
        user={user}
        onBack={() => setScreen('home')}
        onStartTest={(p) => setTestTarget({ patient: p })}
      />
    );
  else if (screen === 'camera') content = <CameraTestScreen onBack={() => setScreen('home')} />;
  else
    content = (
      <HomeScreen
        user={user}
        onLogout={handleLogout}
        onTutorial={() => setPhase('tutorial')}
        onPatients={() => setScreen('patients')}
        onCamera={() => setScreen('camera')}
      />
    );

  return (
    <I18nProvider>
      <View
        style={{ flex: 1 }}
        onStartShouldSetResponderCapture={() => { lastActive.current = Date.now(); return false; }}
      >
        {content}
      </View>
    </I18nProvider>
  );
}