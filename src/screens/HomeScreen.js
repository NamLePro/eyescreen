import React from 'react';
import { StyleSheet, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useI18n } from '../i18n';

export default function HomeScreen({ user, onLogout, onTutorial, onPatients, onCamera }) {
  const { t, lang, setLang } = useI18n();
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