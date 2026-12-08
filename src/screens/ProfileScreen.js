import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, ScrollView, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useI18n } from '../i18n';
import { getUid } from '../session';

const L = {
  vi: { title: 'Hồ sơ clinician', name: 'Họ tên', spec: 'Chuyên khoa', work: 'Cơ sở làm việc', save: 'Lưu', saved: 'Đã lưu hồ sơ.', back: 'Quay lại', hint: 'Thông tin này được in lên báo cáo PDF (riêng cho từng tài khoản).' },
  en: { title: 'Clinician profile', name: 'Full name', spec: 'Specialty', work: 'Workplace', save: 'Save', saved: 'Profile saved.', back: 'Back', hint: 'Printed on the PDF report (per account).' },
};

export default function ProfileScreen({ onBack }) {
  const { lang } = useI18n();
  const S = L[lang] || L.vi;
  const [name, setName] = useState('');
  const [spec, setSpec] = useState('');
  const [work, setWork] = useState('');
  const key = 'clinician:' + getUid();

  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (!raw) return;
        const p = JSON.parse(raw);
        setName(p.name || '');
        setSpec(p.spec || '');
        setWork(p.work || '');
      })
      .catch(() => {});
  }, []);

  const save = async () => {
    await AsyncStorage.setItem(key, JSON.stringify({ name: name.trim(), spec: spec.trim(), work: work.trim() }));
    Alert.alert('OK', S.saved);
  };

  return (
    <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{S.title}</Text>
      <Text style={styles.hint}>{S.hint}</Text>
      <TextInput style={styles.input} placeholder={S.name} value={name} onChangeText={setName} placeholderTextColor="#999" />
      <TextInput style={styles.input} placeholder={S.spec} value={spec} onChangeText={setSpec} placeholderTextColor="#999" />
      <TextInput style={styles.input} placeholder={S.work} value={work} onChangeText={setWork} placeholderTextColor="#999" />
      <TouchableOpacity style={styles.btn} onPress={save}><Text style={styles.btnText}>{S.save}</Text></TouchableOpacity>
      <TouchableOpacity onPress={onBack} style={styles.linkBtn}><Text style={styles.link}>{S.back}</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { flexGrow: 1, padding: 20, paddingTop: 60, backgroundColor: '#f5f5f5' },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', color: '#222' },
  hint: { textAlign: 'center', color: '#777', marginTop: 6, marginBottom: 20 },
  input: { backgroundColor: '#fff', padding: 14, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: '#ddd', fontSize: 17 },
  btn: { backgroundColor: '#34C759', padding: 15, borderRadius: 8, alignItems: 'center', marginBottom: 10 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 17 },
  linkBtn: { alignItems: 'center', paddingVertical: 12 },
  link: { color: '#007AFF', fontSize: 16 },
});