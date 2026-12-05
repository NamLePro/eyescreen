import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useI18n } from '../i18n';
import { setProfile, getProfile } from '../metrics';
import { loadAudit } from '../audit';

const L = {
  vi: {
    title: 'Cài đặt và nhật ký', group: 'Nhóm tham chiếu (ngưỡng màu)', adult: 'Người lớn', senior: 'Cao tuổi (65+)', child: 'Trẻ em',
    hint: 'Ngưỡng chỉ mang tính minh họa, thay đổi cách tô màu xanh/vàng/đỏ ở kết quả mới.',
    audit: 'Nhật ký hoạt động', empty: 'Chưa có hoạt động nào.', back: 'Quay lại',
    login: 'Đăng nhập', logout: 'Đăng xuất', patient_create: 'Tạo hồ sơ', patient_update: 'Sửa hồ sơ', patient_delete: 'Xóa hồ sơ (thùng rác)',
    patient_restore: 'Khôi phục hồ sơ', patient_purge: 'Xóa vĩnh viễn hồ sơ', test_saved: 'Lưu kết quả test', export_pdf: 'Xuất báo cáo PDF',
  },
  en: {
    title: 'Settings and audit log', group: 'Reference group (colour thresholds)', adult: 'Adult', senior: 'Senior (65+)', child: 'Child',
    hint: 'Thresholds are illustrative; they change the green/yellow/red colouring on new results.',
    audit: 'Activity log', empty: 'No activity yet.', back: 'Back',
    login: 'Log in', logout: 'Log out', patient_create: 'Created record', patient_update: 'Edited record', patient_delete: 'Deleted record (trash)',
    patient_restore: 'Restored record', patient_purge: 'Permanently deleted record', test_saved: 'Saved test result', export_pdf: 'Exported PDF report',
  },
};

export default function SettingsScreen({ user, onBack }) {
  const { lang } = useI18n();
  const S = L[lang] || L.vi;
  const [profile, setProf] = useState(getProfile());
  const [items, setItems] = useState([]);

  useEffect(() => {
    loadAudit(user && user.id).then(setItems);
  }, []);

  const pick = async (p) => {
    setProfile(p);
    setProf(p);
    await AsyncStorage.setItem('normProfile', p);
  };

  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Text style={styles.title}>{S.title}</Text>

      <Text style={styles.section}>{S.group}</Text>
      <View style={styles.row}>
        {['adult', 'senior', 'child'].map((p) => (
          <TouchableOpacity key={p} style={[styles.chip, profile === p && styles.chipOn]} onPress={() => pick(p)}>
            <Text style={[styles.chipText, profile === p && { color: '#fff' }]}>{S[p]}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.hint}>{S.hint}</Text>

      <Text style={styles.section}>{S.audit}</Text>
      {items.length === 0 ? (
        <Text style={styles.hint}>{S.empty}</Text>
      ) : (
        items.slice(0, 100).map((it, i) => (
          <View key={i} style={styles.card}>
            <Text style={styles.cardName}>{S[it.action] || it.action}</Text>
            <Text style={styles.cardMeta}>{new Date(it.t).toLocaleString()}{it.detail ? ' • ' + it.detail : ''}</Text>
          </View>
        ))
      )}

      <TouchableOpacity onPress={onBack} style={styles.linkBtn}><Text style={styles.link}>{S.back}</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { flexGrow: 1, padding: 20, paddingTop: 60, backgroundColor: '#f5f5f5' },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', color: '#222', marginBottom: 16 },
  section: { fontSize: 17, fontWeight: 'bold', color: '#333', marginTop: 14, marginBottom: 8 },
  row: { flexDirection: 'row' },
  chip: { paddingVertical: 9, paddingHorizontal: 16, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', marginRight: 8 },
  chipOn: { backgroundColor: '#007AFF', borderColor: '#007AFF' },
  chipText: { fontSize: 15, color: '#333' },
  hint: { color: '#777', fontSize: 13, marginTop: 8 },
  card: { backgroundColor: '#fff', borderRadius: 8, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#eee' },
  cardName: { fontSize: 15, fontWeight: 'bold', color: '#222' },
  cardMeta: { fontSize: 12, color: '#888', marginTop: 2 },
  linkBtn: { alignItems: 'center', paddingVertical: 14 },
  link: { color: '#007AFF', fontSize: 16 },
});