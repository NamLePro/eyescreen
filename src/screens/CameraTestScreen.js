import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { WebView } from 'react-native-webview';
import { useI18n } from '../i18n';

const V = '0.10.14';
const HTML = `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body{margin:0;background:#000;color:#0f0;font-family:monospace;font-size:15px}
  video{width:100vw;transform:scaleX(-1)}
  #info{padding:10px;white-space:pre-wrap}
</style></head>
<body>
<video id="v" playsinline muted autoplay></video>
<div id="info">Đang khởi động...</div>
<script type="module">
const info = document.getElementById('info');
const log = (s) => { info.textContent = s; };
try {
  const { FaceLandmarker, FilesetResolver } =
    await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}/vision_bundle.mjs');
  log('Đang tải mô hình...');
  const fileset = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}/wasm');
  const lm = await FaceLandmarker.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
      delegate: 'GPU',
    },
    runningMode: 'VIDEO',
    numFaces: 1,
  });
  log('Đang mở camera trước...');
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: 640, height: 480, frameRate: { ideal: 60 } },
  });
  const v = document.getElementById('v');
  v.srcObject = stream;
  await v.play();
  const camFps = stream.getVideoTracks()[0].getSettings().frameRate;

  let last = -1, count = 0, t0 = performance.now(), fps = 0, text = '';
  const ratio = (l, iris, a, b) => (l[iris].x - l[a].x) / (l[b].x - l[a].x);
  function loop() {
    if (v.currentTime !== last) {
      last = v.currentTime;
      const res = lm.detectForVideo(v, performance.now());
      count++;
      const now = performance.now();
      if (now - t0 >= 1000) { fps = (count * 1000) / (now - t0); count = 0; t0 = now; }
      if (res.faceLandmarks && res.faceLandmarks.length) {
        const l = res.faceLandmarks[0];
        const a = ratio(l, 468, 33, 133).toFixed(2);
        const b = ratio(l, 473, 362, 263).toFixed(2);
        text = 'Phát hiện mặt: CÓ\\nMống mắt A: ' + a + '\\nMống mắt B: ' + b;
      } else {
        text = 'Phát hiện mặt: KHÔNG';
      }
      log(text + '\\nTốc độ xử lý: ' + fps.toFixed(1) + ' fps\\nCamera báo: ' + camFps + ' fps');
    }
    requestAnimationFrame(loop);
  }
  loop();
} catch (e) {
  log('LỖI: ' + (e && e.message ? e.message : e));
}
</script></body></html>`;

export default function CameraTestScreen({ onBack }) {
  const { t } = useI18n();
  return (
    <View style={styles.container}>
      <View style={styles.bar}>
        <TouchableOpacity onPress={onBack}><Text style={styles.back}>‹ {t('back')}</Text></TouchableOpacity>
        <Text style={styles.hint}>{t('cameraHint')}</Text>
      </View>
      <WebView
        originWhitelist={['*']}
        source={{ html: HTML, baseUrl: 'https://example.com' }}
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grant"
        style={{ flex: 1, backgroundColor: '#000' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  bar: { paddingTop: 56, paddingHorizontal: 16, paddingBottom: 10, backgroundColor: '#111' },
  back: { color: '#4da3ff', fontSize: 17, marginBottom: 6 },
  hint: { color: '#ccc', fontSize: 13 },
});