import React from 'react';
import { StyleSheet, Text, ScrollView, TouchableOpacity, Linking, Alert } from 'react-native';
import { useI18n } from '../i18n';

// Đổi thành email của bạn để nhận phản hồi
const FEEDBACK_EMAIL = 'your-email@example.com';

export default function HomeScreen({ user, onLogout, onTutorial, onPatients, onCamera, onProfile, onSettings }) {
  const { t, lang, setLang } = useI18n();
  const vi = lang !== 'en';

  const feedback = async () => {
    const subject = encodeURIComponent(vi ? 'Phản hồi / báo lỗi - Sàng lọc tiền đình' : 'Feedback / bug report - Vestibular Screening');
    const body = encodeURIComponent(vi ? 'Mô tả vấn đề hoặc góp ý:\n\n' : 'Describe the issue or suggestion:\n\n');
    try {
      await Linking.openURL(`mailto:${FEEDBACK_EMAIL}?subject=${subject}&body=${body}`);
    } catch (e) {
      Alert.alert(t('error'), vi ? 'Không mở được ứng dụng Mail.' : 'Could not open the Mail app.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{t('welcome')}, {user && user.fullName}</Text>
      <Text style={styles.hint}>{t('comingSoon')}</Text>

      <TouchableOpacity style={styles.btn} onPress={onPatients}>
        <Text style={styles.btnText}>🧑‍⚕️ {t('patients')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { backgroundColor: '#AF52DE' }]} onPress={onCamera}>
        <Text style={styles.btnText}>👁 {t('cameraTest')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { backgroundColor: '#34C759' }]} onPress={onProfile}>
        <Text style={styles.btnText}>👤 {vi ? 'Hồ sơ clinician' : 'Clinician profile'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { backgroundColor: '#FF9500' }]} onPress={feedback}>
        <Text style={styles.btnText}>✉️ {vi ? 'Phản hồi / báo lỗi' : 'Feedback / bug report'}</Text>
      </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, { backgroundColor: '#8E8E93' }]} onPress={onSettings}>
        <Text style={styles.btnText}>⚙️ {vi ? 'Cài đặt và nhật ký' : 'Settings and audit log'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { backgroundColor: '#5856D6' }]} onPress={() => setLang(lang === 'vi' ? 'en' : 'vi')}>
        <Text style={styles.btnText}>{t('language')}: {lang === 'vi' ? 'Tiếng Việt' : 'English'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { backgroundColor: '#5856D6' }]} onPress={onTutorial}>
        <Text style={styles.btnText}>{t('tutorial')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { backgroundColor: '#FF3B30' }]} onPress={onLogout}>
        <Text style={styles.btnText}>{t('logout')}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingVertical: 60, backgroundColor: '#f5f5f5' },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 8 },
  hint: { textAlign: 'center', color: '#666', marginBottom: 28, fontSize: 16 },
  btn: { backgroundColor: '#007AFF', padding: 15, borderRadius: 8, alignItems: 'center', marginBottom: 12 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 17 },
});