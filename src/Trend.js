import React from 'react';
import { Text, View, useWindowDimensions } from 'react-native';

export default function Trend({ values, label, color, unit }) {
  const { width } = useWindowDimensions();
  if (!values || values.length < 2) return null;
  const W = width - 72;
  const H = 90;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const px = (i) => (i / (values.length - 1)) * (W - 10);
  const py = (v) => 6 + (1 - (v - min) / span) * (H - 18);
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#eee' }}>
      <Text style={{ fontWeight: 'bold', color: '#333', marginBottom: 6 }}>{label}</Text>
      <View style={{ height: H, width: W }}>
        {values.map((v, i) => (
          <View key={i} style={{ position: 'absolute', left: px(i), top: py(v), width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
        ))}
      </View>
      <Text style={{ color: '#777', fontSize: 12, marginTop: 4 }}>
        {values.map((v) => Math.round(v * 100) / 100).join('  →  ')} {unit || ''}
      </Text>
    </View>
  );
}