import AsyncStorage from '@react-native-async-storage/async-storage';

const DAY = 24 * 60 * 60 * 1000;
export const TRASH_DAYS = 30;
const key = (uid) => `patients:${uid}`;

async function save(uid, list) {
  await AsyncStorage.setItem(key(uid), JSON.stringify(list));
}

// Đọc danh sách, tự xóa cứng hồ sơ đã nằm thùng rác quá 30 ngày (FR-11)
export async function loadPatients(uid) {
  try {
    const raw = await AsyncStorage.getItem(key(uid));
    const list = raw ? JSON.parse(raw) : [];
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
  return p;
}

export async function updatePatient(uid, id, data) {
  const list = await loadPatients(uid);
  await save(uid, list.map((p) => (p.id === id ? { ...p, ...data, updatedAt: Date.now() } : p)));
}

export async function softDelete(uid, id) {
  const list = await loadPatients(uid);
  await save(uid, list.map((p) => (p.id === id ? { ...p, deletedAt: Date.now() } : p)));
}

export async function restorePatient(uid, id) {
  const list = await loadPatients(uid);
  await save(uid, list.map((p) => (p.id === id ? { ...p, deletedAt: null } : p)));
}

export async function hardDelete(uid, id) {
  const list = await loadPatients(uid);
  await save(uid, list.filter((p) => p.id !== id));
}