import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { useI18n } from '../i18n';

export default function TutorialScreen({ onDone }) {
  const { t } = useI18n();
  const [i, setI] = useState(0);
  const slides = [
    { icon: '📱', title: t('tut1t'), body: t('tut1') },
    { icon: '💡', title: t('tut2t'), body: t('tut2') },
    { icon: '👁', title: t('tut3t'), body: t('tut3') },
  ];
  const s = slides[i];
  const last = i === slides.length - 1;
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>{s.icon}</Text>
      <Text style={styles.title}>{s.title}</Text>
      <Text style={styles.body}>{s.body}</Text>
      <Text style={styles.dots}>{slides.map((_, k) => (k === i ? '● ' : '○ '))}</Text>
      <TouchableOpacity style={styles.btn} onPress={() => (last ? onDone() : setI(i + 1))}>
        <Text style={styles.btnText}>{last ? t('start') : t('next')}</Text>
      </TouchableOpacity>
      {!last && (
        <TouchableOpacity onPress={onDone} style={{ marginTop: 16 }}>
          <Text style={styles.link}>{t('skip')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, backgroundColor: '#fff' },
  icon: { fontSize: 72, marginBottom: 16 },
  title: { fontSize: 26, fontWeight: 'bold', marginBottom: 12 },
  body: { fontSize: 18, lineHeight: 26, textAlign: 'center', color: '#444', marginBottom: 24 },
  dots: { fontSize: 18, color: '#007AFF', marginBottom: 24 },
  btn: { backgroundColor: '#007AFF', paddingVertical: 15, paddingHorizontal: 50, borderRadius: 8 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 18 },
  link: { color: '#007AFF', fontSize: 16 },
});