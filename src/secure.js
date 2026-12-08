import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import aesjs from 'aes-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY_NAME = 'dataKeyV1';
const PREFIX = 'enc1:';

async function getKey() {
  let hex = await SecureStore.getItemAsync(KEY_NAME);
  if (!hex) {
    // Fix: Dùng getRandomValues thay vì getRandomBytes
    const randomBytes = Crypto.getRandomValues(new Uint8Array(32));
    hex = aesjs.utils.hex.fromBytes(randomBytes);
    await SecureStore.setItemAsync(KEY_NAME, hex);
  }
  return aesjs.utils.hex.toBytes(hex);
}

export async function encryptJson(obj) {
  const key = await getKey();
  // Fix: Dùng getRandomValues cho IV
  const iv = Crypto.getRandomValues(new Uint8Array(16)); 
  const ctr = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(iv));
  const enc = ctr.encrypt(aesjs.utils.utf8.toBytes(JSON.stringify(obj)));
  return PREFIX + aesjs.utils.hex.fromBytes(iv) + aesjs.utils.hex.fromBytes(enc);
}

export async function decryptJson(raw) {
  if (!raw) return null;
  if (!raw.startsWith(PREFIX)) {
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  try {
    const key = await getKey();
    const body = raw.slice(PREFIX.length);
    const iv = aesjs.utils.hex.toBytes(body.slice(0, 32));
    const data = aesjs.utils.hex.toBytes(body.slice(32));
    const ctr = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(iv));
    return JSON.parse(aesjs.utils.utf8.fromBytes(ctr.decrypt(data)));
  } catch (e) {
    return null;
  }
}

// FR-34: xóa toàn bộ dữ liệu local của một tài khoản
export async function wipeUserData(uid) {
  // Fix: Thêm audit:${uid} vào danh sách xóa
  await AsyncStorage.multiRemove([`patients:${uid}`, `tests:${uid}`, `audit:${uid}`, `clinician:${uid}`]);
}