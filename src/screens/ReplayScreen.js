import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, useWindowDimensions } from 'react-native';
import { useI18n } from '../i18n';

const L = {
  vi: { title: 'Phát lại chuyển động mắt', note: 'Phát lại từ đường vị trí mắt đã lưu (không lưu video để bảo vệ riêng tư).', target: 'Chấm kích thích', eye: 'Mắt', play: '▶ Phát', pause: '⏸ Dừng', restart: '↺ Lại', back: 'Quay lại' },
  en: { title: 'Eye movement replay', note: 'Replayed from the saved eye-position trace (no video is stored, for privacy).', target: 'Stimulus', eye: 'Eye', play: '▶ Play', pause: '⏸ Pause', restart: '↺ Restart', back: 'Back' },
};

export default function ReplayScreen({ test, onBack }) {
  const { lang } = useI18n();
  const S = L[lang] || L.vi;
  const { width } = useWindowDimensions();
  const tr = test.trace;
  const N = tr.e.length;
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(0.5);

  useEffect(() => {
    if (!playing) return undefined;
    const base = Math.max(30, (test.durationMs || 20000) / N);
    const id = setInterval(() => setIdx((i) => (i < N - 1 ? i + 1 : i)), base / speed);
    return () => clearInterval(id);
  }, [playing, speed]);

  useEffect(() => {
    if (idx >= N - 1) setPlaying(false);
  }, [idx]);

  const W = width - 40;
  const pos = (v) => ((Math.max(-1.3, Math.min(1.3, v)) + 1.3) / 2.6) * (W - 26);
  const cw = W - 4;
  const ch = 110;
  const cx = (i) => (i / (N - 1)) * (cw - 4);
  const cy = (v) => (1 - (Math.max(-1.3, Math.min(1.3, v)) + 1.3) / 2.6) * (ch - 4);

  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Text style={styles.title}>{S.title}</Text>
      <Text style={styles.sub}>{test.patientName || ''} • {({ anti: 'Anti-Saccade', saccade: 'Saccade', vsaccade: 'Saccade dọc', okn: 'OKN', gaze: 'Gaze-Evoked' })[test.type] || 'Smooth Pursuit'}</Text>

      <View style={[styles.track, { width: W }]}>
        <View style={[styles.dot, { left: pos(tr.tg[idx]), backgroundColor: '#FF3B30' }]} />
        <View style={[styles.dotSmall, { left: pos(tr.e[idx]) + 5, backgroundColor: '#007AFF' }]} />
      </View>
      <Text style={styles.legend}>● {S.target} (đỏ/red)   ● {S.eye} (xanh/blue)</Text>

      <View style={{ height: ch, width: cw, backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, marginTop: 14 }}>
        {tr.tg.map((v, i) => i <= idx && (
          <View key={'t' + i} style={{ position: 'absolute', left: cx(i), top: cy(v), width: 3, height: 3, borderRadius: 2, backgroundColor: '#bbb' }} />
        ))}
        {tr.e.map((v, i) => i <= idx && (
          <View key={'e' + i} style={{ position: 'absolute', left: cx(i), top: cy(v), width: 4, height: 4, borderRadius: 2, backgroundColor: '#007AFF' }} />
        ))}
      </View>

      <View style={styles.row}>
        <TouchableOpacity style={styles.btn} onPress={() => { if (idx >= N - 1) setIdx(0); setPlaying(!playing); }}>
          <Text style={styles.btnText}>{playing ? S.pause : S.play}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, { backgroundColor: '#8E8E93' }]} onPress={() => { setIdx(0); setPlaying(true); }}>
          <Text style={styles.btnText}>{S.restart}</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.row}>
        {[0.25, 0.5, 1].map((s) => (
          <TouchableOpacity key={s} style={[styles.chip, speed === s && styles.chipOn]} onPress={() => setSpeed(s)}>
            <Text style={[styles.chipText, speed === s && { color: '#fff' }]}>{s}x</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.note}>{S.note}</Text>
      <TouchableOpacity onPress={onBack} style={styles.linkBtn}><Text style={styles.link}>{S.back}</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { flexGrow: 1, padding: 20, paddingTop: 60, backgroundColor: '#f5f5f5' },
  title: { fontSize: 22, fontWeight: 'bold', textAlign: 'center', color: '#222' },
  sub: { textAlign: 'center', color: '#666', marginTop: 6, marginBottom: 16 },
  track: { height: 50, backgroundColor: '#fff', borderRadius: 25, borderWidth: 1, borderColor: '#ddd', justifyContent: 'center' },
  dot: { position: 'absolute', top: 11, width: 26, height: 26, borderRadius: 13 },
  dotSmall: { position: 'absolute', top: 17, width: 14, height: 14, borderRadius: 7 },
  legend: { textAlign: 'center', color: '#777', fontSize: 12, marginTop: 6 },
  row: { flexDirection: 'row', justifyContent: 'center', marginTop: 14 },
  btn: { backgroundColor: '#007AFF', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8, marginHorizontal: 6 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  chip: { paddingVertical: 8, paddingHorizontal: 18, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', marginHorizontal: 6 },
  chipOn: { backgroundColor: '#007AFF', borderColor: '#007AFF' },
  chipText: { fontSize: 15, color: '#333' },
  note: { fontSize: 12, color: '#888', textAlign: 'center', marginTop: 16 },
  linkBtn: { alignItems: 'center', paddingVertical: 14 },
  link: { color: '#007AFF', fontSize: 16 },
});