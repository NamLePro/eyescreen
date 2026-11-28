import React, { useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useI18n } from '../i18n';

export default function LockScreen({ onUnlock, onUsePassword }) {
  const { t } = useI18n();

  const tryUnlock = useCallback(async () => {
    try {
      const hw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hw || !enrolled) { onUsePassword(); return; }
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: t('unlock') });
      if (r.success) onUnlock();
    } catch (e) {
      // lỗi sinh trắc học: để người dùng bấm lại hoặc đăng nhập bằng mật khẩu
    }
  }, []);

  useEffect(() => { tryUnlock(); }, [tryUnlock]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🔒 {t('locked')}</Text>
      <Text style={styles.hint}>{t('lockedHint')}</Text>
      <TouchableOpacity style={styles.btn} onPress={tryUnlock}>
        <Text style={styles.btnText}>{t('unlock')}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onUsePassword} style={{ marginTop: 18 }}>
        <Text style={styles.link}>{t('usePassword')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#f5f5f5' },
  title: { fontSize: 26, fontWeight: 'bold', marginBottom: 8 },
  hint: { color: '#666', marginBottom: 24, fontSize: 16 },
  btn: { backgroundColor: '#007AFF', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 8 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 17 },
  link: { color: '#007AFF', fontSize: 16 },
});