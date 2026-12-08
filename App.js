import React, { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, Alert } from 'react-native';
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
import SaccadeTestScreen from './src/screens/SaccadeTestScreen';
import AntiSaccadeTestScreen from './src/screens/AntiSaccadeTestScreen';
import ExtraTestScreen from './src/screens/ExtraTestScreen';
import TestMenuScreen from './src/screens/TestMenuScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { SESSION_TIMEOUT_MS } from './src/config';
import { wipeUserData } from './src/secure';
import { setProfile } from './src/metrics';
import { log as logAudit } from './src/audit';
import { setUid } from './src/session';

const EXTRA = ['vsaccade', 'okn', 'gaze'];

export default function App() {
  const [phase, setPhase] = useState('loading'); // loading | auth | locked | tutorial | home
  const [screen, setScreen] = useState('home'); // home | patients | camera | profile | settings
  const [testTarget, setTestTarget] = useState(null);
  const [user, setUser] = useState(null);
  const lastActive = useRef(Date.now());

  useEffect(() => {
    AsyncStorage.getItem('normProfile').then((v) => v && setProfile(v)).catch(() => {});
    (async () => {
      try {
        const raw = await SecureStore.getItemAsync('session');
        if (raw) {
          const s = JSON.parse(raw);
          setUser(s.user);
          setUid(s.user && s.user.id);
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
    setUid(u && u.id);
    setUser(u);
    setScreen('home');
    setTestTarget(null);
    logAudit(u && u.id, 'login', u && u.email);
    enterApp();
  };

  const doLogout = async (wipe) => {
    if (user && user.id) await logAudit(user.id, 'logout', '');
    if (wipe && user && user.id) await wipeUserData(user.id).catch(() => {});
    await SecureStore.deleteItemAsync('session').catch(() => {});
    setUid(null);
    setUser(null);
    setScreen('home');
    setTestTarget(null);
    setPhase('auth');
  };

  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Chọn cách đăng xuất:', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đăng xuất (giữ dữ liệu)', onPress: () => doLogout(false) },
      { text: 'Đăng xuất và XÓA dữ liệu', style: 'destructive', onPress: () => doLogout(true) },
    ]);
  };

  const finishTutorial = async () => {
    await AsyncStorage.setItem('tutorialDone', '1');
    lastActive.current = Date.now();
    setPhase('home');
  };

  let content;
  if (phase === 'loading') content = <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator /></View>;
  else if (phase === 'auth') content = <AuthFlow onLoggedIn={handleLoggedIn} />;
  else if (phase === 'locked') content = <LockScreen onUnlock={enterApp} onUsePassword={() => doLogout(false)} />;
  else if (phase === 'tutorial') content = <TutorialScreen onDone={finishTutorial} />;
  else if (testTarget) {
    const { patient, kind, queue } = testTarget;
    const goMenu = () => setTestTarget({ patient, kind: 'menu', queue: [] });
    const onNext =
      queue && queue.length
        ? () => setTestTarget({ patient, kind: queue[0], queue: queue.slice(1) })
        : undefined;
    if (kind === 'menu') {
      content = (
        <TestMenuScreen
          patient={patient}
          onPick={(k) => setTestTarget({ patient, kind: k, queue: [] })}
          onBattery={() =>
            setTestTarget({ patient, kind: 'pursuit', queue: ['saccade', 'vsaccade', 'anti', 'okn', 'gaze'] })
          }
          onBack={() => setTestTarget(null)}
        />
      );
    } else if (EXTRA.includes(kind)) {
      content = <ExtraTestScreen key={kind} kind={kind} user={user} patient={patient} onBack={goMenu} onNext={onNext} />;
    } else if (kind === 'anti') {
      content = <AntiSaccadeTestScreen key="anti" user={user} patient={patient} onBack={goMenu} onNext={onNext} />;
    } else if (kind === 'saccade') {
      content = <SaccadeTestScreen key="saccade" user={user} patient={patient} onBack={goMenu} onNext={onNext} />;
    } else {
      content = <PursuitTestScreen key="pursuit" user={user} patient={patient} onBack={goMenu} onNext={onNext} />;
    }
  } else if (screen === 'patients')
    content = (
      <PatientsScreen
        user={user}
        onBack={() => setScreen('home')}
        onStartTest={(p) => setTestTarget({ patient: p, kind: 'menu', queue: [] })}
      />
    );
  else if (screen === 'camera') content = <CameraTestScreen onBack={() => setScreen('home')} />;
  else if (screen === 'profile') content = <ProfileScreen onBack={() => setScreen('home')} />;
  else if (screen === 'settings') content = <SettingsScreen user={user} onBack={() => setScreen('home')} />;
  else
    content = (
      <HomeScreen
        user={user}
        onLogout={handleLogout}
        onTutorial={() => setPhase('tutorial')}
        onPatients={() => setScreen('patients')}
        onCamera={() => setScreen('camera')}
        onProfile={() => setScreen('profile')}
        onSettings={() => setScreen('settings')}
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