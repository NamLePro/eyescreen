import AsyncStorage from '@react-native-async-storage/async-storage';
import { encryptJson, decryptJson } from './secure';
import { log } from './audit';

const key = (uid) => `tests:${uid}`;

export async function loadTests(uid) {
  try {
    const raw = await AsyncStorage.getItem(key(uid));
    return (await decryptJson(raw)) || [];
  } catch (e) {
    return [];
  }
}

export async function addTest(uid, test) {
  const list = await loadTests(uid);
  const t = { id: `t_${Date.now()}`, createdAt: Date.now(), ...test };
  await AsyncStorage.setItem(key(uid), await encryptJson([t, ...list])); // mới nhất ở đầu
  await log(uid, 'test_saved', `${test.type} - ${test.patientName || ''}`);
  return t;
}