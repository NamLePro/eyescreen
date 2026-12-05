import React from 'react';
import { StyleSheet, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useI18n } from '../i18n';

const L = {
  vi: {
    title: 'Chọn bài test', patient: 'Bệnh nhân', anon: 'Ẩn danh (kết quả không được lưu)',
    pursuit: 'Smooth Pursuit (~20 giây)', saccade: 'Saccade ngang (~25 giây)', anti: 'Anti-Saccade (~35 giây)',
    battery: 'Chạy cả bộ (3 bài liên tiếp)', back: 'Quay lại',
  },
  en: {
    title: 'Choose a test', patient: 'Patient', anon: 'Anonymous (result not saved)',
    pursuit: 'Smooth Pursuit (~20 s)', saccade: 'Horizontal Saccades (~25 s)', anti: 'Anti-Saccade (~35 s)',
    battery: 'Run full battery (3 tests in a row)', back: 'Back',
  },
};

export default function TestMenuScreen({ patient, onPick, onBattery, onBack }) {
  const { lang } = useI18n();
  const S = L[lang] || L.vi;
  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Text style={styles.title}>{S.title}</Text>
      <Text style={styles.sub}>{patient ? `${S.patient}: ${patient.name}` : S.anon}</Text>
      <TouchableOpacity style={styles.btn} onPress={() => onPick('pursuit')}>
        <Text style={styles.btnText}>👁 {S.pursuit}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.btn} onPress={() => onPick('saccade')}>
        <Text style={styles.btnText}>⚡ {S.saccade}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.btn} onPress={() => onPick('anti')}>
        <Text style={styles.btnText}>↔️ {S.anti}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { backgroundColor: '#5856D6' }]} onPress={onBattery}>
        <Text style={styles.btnText}>▶▶ {S.battery}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onBack} style={styles.linkBtn}><Text style={styles.link}>{S.back}</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { flexGrow: 1, padding: 20, paddingTop: 60, backgroundColor: '#f5f5f5' },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', color: '#222' },
  sub: { textAlign: 'center', color: '#666', marginTop: 6, marginBottom: 24, fontSize: 15 },
  btn: { backgroundColor: '#007AFF', padding: 16, borderRadius: 8, alignItems: 'center', marginBottom: 12 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 17 },
  linkBtn: { alignItems: 'center', paddingVertical: 12 },
  link: { color: '#007AFF', fontSize: 16 },
});