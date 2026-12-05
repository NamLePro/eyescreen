import AsyncStorage from '@react-native-async-storage/async-storage';
import { encryptJson, decryptJson } from './secure';
import { log } from './audit';

const DAY = 24 * 60 * 60 * 1000;
export const TRASH_DAYS = 30;
const key = (uid) => `patients:${uid}`;

async function save(uid, list) {
  await AsyncStorage.setItem(key(uid), await encryptJson(list));
}

export async function loadPatients(uid) {
  try {
    const raw = await AsyncStorage.getItem(key(uid));
    const list = (await decryptJson(raw)) || [];
    const now = Date.now();
    const kept = list.filter((p) => !(p.deletedAt && now - p.deletedAt > TRASH_DAYS * DAY));
    if (kept.length !== list.length) await save(uid, kept);
    return kept;
  } catch (e) {
    return [];
  }
}

export async function addPatient(uid, data) {
  const list = await loadPatients(uid);
  const now = Date.now();
  const p = { id: `p_${now}_${Math.floor(Math.random() * 1e6)}`, ...data, createdAt: now, updatedAt: now, deletedAt: null };
  await save(uid, [p, ...list]);
  await log(uid, 'patient_create', data.name);
  return p;
}

export async function updatePatient(uid, id, data) {
  const list = await loadPatients(uid);
  await save(uid, list.map((p) => (p.id === id ? { ...p, ...data, updatedAt: Date.now() } : p)));
  await log(uid, 'patient_update', data.name || '');
}

export async function softDelete(uid, id) {
  const list = await loadPatients(uid);
  const p = list.find((x) => x.id === id);
  await save(uid, list.map((x) => (x.id === id ? { ...x, deletedAt: Date.now() } : x)));
  await log(uid, 'patient_delete', p ? p.name : '');
}

export async function restorePatient(uid, id) {
  const list = await loadPatients(uid);
  const p = list.find((x) => x.id === id);
  await save(uid, list.map((x) => (x.id === id ? { ...x, deletedAt: null } : x)));
  await log(uid, 'patient_restore', p ? p.name : '');
}

export async function hardDelete(uid, id) {
  const list = await loadPatients(uid);
  const p = list.find((x) => x.id === id);
  await save(uid, list.filter((x) => x.id !== id));
  await log(uid, 'patient_purge', p ? p.name : '');
}