import AsyncStorage from '@react-native-async-storage/async-storage';
import { encryptJson, decryptJson } from './secure';

const key = (uid) => `audit:${uid}`;

export async function loadAudit(uid) {
  try {
    const raw = await AsyncStorage.getItem(key(uid));
    return (await decryptJson(raw)) || [];
  } catch (e) {
    return [];
  }
}

export async function log(uid, action, detail) {
  try {
    if (!uid) return;
    const list = await loadAudit(uid);
    const next = [{ t: Date.now(), action, detail: detail || '' }, ...list].slice(0, 300);
    await AsyncStorage.setItem(key(uid), await encryptJson(next));
  } catch (e) {}
}