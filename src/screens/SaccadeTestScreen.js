import React, { useMemo, useState } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView, TextInput, Alert, useWindowDimensions,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useI18n } from '../i18n';
import { SCFG, analyzeSaccade } from '../metrics';
import * as testStore from '../tests';
import { withKit } from '../webkit';
import { log as logAudit } from '../audit';
import { exportSaccadePdf } from '../pdf';

const MP = '0.10.14';

const L = {
  vi: {
    title: 'Saccade ngang', titleV: 'Saccade dọc',
    anon: 'Ẩn danh (kết quả không được lưu)', patient: 'Bệnh nhân',
    ins1: '• Giữ đầu yên, chỉ dùng mắt.',
    ins2: '• Đặt điện thoại cách mặt 30-40 cm, ngang tầm mắt, đủ sáng.',
    ins3: '• Bước 1: nhìn chấm đỏ ở mép trái rồi mép phải (hiệu chỉnh).\n• Bước 2: đếm ngược 3 giây.\n• Bước 3: chấm đỏ nhảy giữa trái, giữa, phải. Nhìn theo thật nhanh và chính xác (khoảng 25 giây).',
    ins3V: '• Bước 1: nhìn chấm đỏ ở mép trên rồi mép dưới (hiệu chỉnh).\n• Bước 2: đếm ngược 3 giây.\n• Bước 3: chấm đỏ nhảy giữa trên, giữa, dưới. Nhìn theo thật nhanh và chính xác (khoảng 25 giây). Mở mắt tự nhiên, hạn chế chớp.',
    start: 'Bắt đầu test', back: 'Quay lại', error: 'Lỗi',
    calibFail: 'Hiệu chỉnh thất bại. Hãy giữ đầu yên, đủ sáng và thử lại.',
    loadFail: 'Không khởi động được camera hoặc mô hình (cần mạng, cần cho phép camera).',
    analyzeFail: 'Dữ liệu quá ít để tính. Hãy thử lại ở nơi đủ sáng.',
    result: 'Kết quả Saccade ngang', resultV: 'Kết quả Saccade dọc',
    lat: 'Độ trễ trung bình', acc: 'Độ chính xác', vel: 'Tốc độ đỉnh (đơn vị tương đối/giây)',
    ou: 'Vượt quá / Hụt', valid: 'Lần nhảy phân tích được', quality: 'Chất lượng tín hiệu', trace: 'Vị trí mắt (xanh) so với chấm (xám)',
    notes: 'Ghi chú lâm sàng (tùy chọn)', save: 'Lưu vào hồ sơ', saved: 'Đã lưu vào lịch sử bệnh nhân.',
    repeat: 'Lặp lại test', next: 'Bài tiếp theo ›', lowQ: 'Chất lượng thấp, nên lặp lại test.',
    ref: 'Ngưỡng màu chỉ là giá trị tham chiếu minh họa; bác sĩ quyết định lâm sàng. Đây là công cụ hỗ trợ sàng lọc, không phải thiết bị chẩn đoán. Tốc độ tính theo đơn vị tương đối (chưa quy đổi ra độ/giây).',
    refV: ' Trục dọc đo bằng tỉ lệ mống mắt so với mi nên độ nhạy thấp hơn trục ngang.',
    green: 'Trong giới hạn', yellow: 'Cần theo dõi', red: 'Bất thường', good: 'Tốt', fair: 'Trung bình', poor: 'Kém',
    w_loading: 'Đang tải mô hình và mở camera...', w_look: 'Nhìn vào chấm đỏ', w_follow: 'Nhìn theo chấm đỏ, giữ đầu yên',
    w_pause: 'Tạm dừng', w_resume: 'Tiếp tục', w_cancel: 'Hủy', w_quality: 'Tín hiệu',
  },
  en: {
    title: 'Horizontal Saccades', titleV: 'Vertical Saccades',
    anon: 'Anonymous (result not saved)', patient: 'Patient',
    ins1: '• Keep your head still, use your eyes only.',
    ins2: '• Hold the phone 30-40 cm away at eye level, with good lighting.',
    ins3: '• Step 1: look at the red dot at the left edge, then the right edge (calibration).\n• Step 2: 3-second countdown.\n• Step 3: the red dot jumps between left, centre and right. Look at it as fast and accurately as you can (about 25 seconds).',
    ins3V: '• Step 1: look at the red dot at the top edge, then the bottom edge (calibration).\n• Step 2: 3-second countdown.\n• Step 3: the red dot jumps between top, centre and bottom. Look at it as fast and accurately as you can (about 25 seconds). Keep your eyes naturally open and avoid blinking.',
    start: 'Start test', back: 'Back', error: 'Error',
    calibFail: 'Calibration failed. Keep your head still, use good lighting and try again.',
    loadFail: 'Could not start the camera or model (internet and camera permission required).',
    analyzeFail: 'Too little data to analyse. Try again in better lighting.',
    result: 'Horizontal Saccades result', resultV: 'Vertical Saccades result',
    lat: 'Average latency', acc: 'Accuracy', vel: 'Peak velocity (relative units/s)',
    ou: 'Overshoot / Undershoot', valid: 'Jumps analysed', quality: 'Signal quality', trace: 'Eye position (blue) vs target (grey)',
    notes: 'Clinical notes (optional)', save: 'Save to record', saved: 'Saved to the patient history.',
    repeat: 'Repeat test', next: 'Next test ›', lowQ: 'Low quality, consider repeating the test.',
    ref: 'Colour thresholds are illustrative reference values; the clinician decides. This is a screening aid, not a diagnostic device. Velocity is in relative units (not converted to deg/s).',
    refV: ' The vertical axis is measured from iris position relative to the eyelids, so it is less sensitive than the horizontal axis.',
    green: 'Within range', yellow: 'Monitor', red: 'Abnormal', good: 'Good', fair: 'Fair', poor: 'Poor',
    w_loading: 'Loading model and opening camera...', w_look: 'Look at the red dot', w_follow: 'Follow the red dot, keep your head still',
    w_pause: 'Pause', w_resume: 'Resume', w_cancel: 'Cancel', w_quality: 'Signal',
  },
};

function buildHtml(S, vertical) {
  const txt = {
    loading: S.w_loading, lookDot: S.w_look, follow: S.w_follow, pause: S.w_pause, resume: S.w_resume,
    cancel: S.w_cancel, quality: S.w_quality, good: S.good, fair: S.fair, poor: S.poor,
  };
  return `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>
html,body{margin:0;height:100%;background:#000;overflow:hidden;font-family:-apple-system,Helvetica,sans-serif;color:#fff}
#dot{position:fixed;top:50%;left:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:#ff3b30;display:none}
#msg{position:fixed;top:14%;left:0;right:0;text-align:center;font-size:21px;padding:0 20px}
#big{position:fixed;top:36%;left:0;right:0;text-align:center;font-size:90px;font-weight:bold}
#q{position:fixed;top:60px;left:12px;padding:6px 12px;border-radius:14px;font-size:15px;font-weight:bold;background:#444}
video{position:fixed;right:10px;bottom:90px;width:200px;height:150px;object-fit:cover;border-radius:8px;opacity:.9;transform:scaleX(-1)}
#ov{position:fixed;right:10px;bottom:90px;width:200px;height:150px;transform:scaleX(-1);pointer-events:none}
#bar{position:fixed;left:0;right:0;bottom:24px;display:flex;justify-content:center}
button{font-size:17px;padding:10px 22px;border:0;border-radius:10px;color:#fff;background:#3a3a3c;margin:0 8px}
</style></head>
<body>
<div id="msg"></div><div id="big"></div><div id="dot"></div><div id="q"></div>
<video id="v" playsinline muted autoplay></video>
<canvas id="ov" width="200" height="150"></canvas>
<div id="bar"><button id="pause"></button><button id="cancel"></button></div>
<script type="module">
const C = ${JSON.stringify(SCFG)};
const TXT = ${JSON.stringify(txt)};
const VERT = ${vertical ? 'true' : 'false'};
const $ = (id) => document.getElementById(id);
const post = (o) => window.ReactNativeWebView.postMessage(JSON.stringify(o));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const setDot = (p) => {
  if (VERT) { $('dot').style.top = ((0.5 + p * 0.36) * window.innerHeight) + 'px'; }
  else { $('dot').style.left = ((0.5 + p * 0.45) * window.innerWidth) + 'px'; }
};
const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
$('pause').textContent = TXT.pause;
$('cancel').textContent = TXT.cancel;
$('msg').textContent = TXT.loading;

let cancelled = false, paused = false, phase = 'init';
let curH = null, hL = 0, hR = 0, last = -1, runFrames = 0, runDet = 0, runStart = 0, pauseStart = 0;
let plan = [], endT = 0, idx = 0;
const jumpsLog = [[0, 0]];
const recent = [], samples = [];
let lm, v, stream;

function buildPlan() {
  plan = [{ t: 0, pos: 0 }];
  let t = 1500, cur = 0;
  for (let i = 0; i < C.jumps; i++) {
    const opts = [-C.amp, 0, C.amp].filter((x) => x !== cur);
    const pos = opts[Math.floor(Math.random() * opts.length)];
    plan.push({ t: t, pos: pos });
    cur = pos;
    t += C.holdMin + Math.random() * (C.holdMax - C.holdMin);
  }
  endT = t;
}

function stopCam() { if (stream) stream.getTracks().forEach((t) => t.stop()); }

$('cancel').onclick = () => { cancelled = true; stopCam(); post({ type: 'cancel' }); };
$('pause').onclick = () => {
  if (phase !== 'run') return;
  paused = !paused;
  if (paused) { pauseStart = performance.now(); $('pause').textContent = TXT.resume; }
  else { runStart += performance.now() - pauseStart; $('pause').textContent = TXT.pause; }
};

function updateQ() {
  if (!recent.length) return;
  const r = recent.reduce((a, b) => a + b, 0) / recent.length;
  const q = r >= 0.95 ? 'good' : r >= 0.7 ? 'fair' : 'poor';
  const el = $('q');
  el.textContent = TXT.quality + ': ' + TXT[q];
  el.style.background = q === 'good' ? '#1c8c3c' : q === 'fair' ? '#b58900' : '#c0392b';
}

function finish(dur) {
  if (phase === 'done') return;
  phase = 'done';
  stopCam();
  post({ type: 'result', calib: { hL: hL, hR: hR }, samples: samples, jumps: jumpsLog, dur: dur, frames: runFrames, det: runDet });
}

const ov = $('ov'), octx = ov.getContext('2d');
function drawOv(res) {
  octx.clearRect(0, 0, ov.width, ov.height);
  if (!res.faceLandmarks || !res.faceLandmarks.length) return;
  const l = res.faceLandmarks[0];
  octx.fillStyle = '#34c759';
  (VERT ? [159, 145, 386, 374] : [33, 133, 362, 263]).forEach((i) => { octx.beginPath(); octx.arc(l[i].x * ov.width, l[i].y * ov.height, 2, 0, 6.283); octx.fill(); });
  octx.fillStyle = '#ff3b30';
  [468, 473].forEach((i) => { octx.beginPath(); octx.arc(l[i].x * ov.width, l[i].y * ov.height, 3, 0, 6.283); octx.fill(); });
}

function step() {
  if (cancelled || phase === 'done') return;
  if (v.currentTime !== last) {
    last = v.currentTime;
    const res = lm.detectForVideo(v, performance.now());
    let h = null;
    if (res.faceLandmarks && res.faceLandmarks.length) {
      const l = res.faceLandmarks[0];
      if (l[468] && l[473]) {
        if (VERT) {
          const dl = l[145].y - l[159].y, dr = l[374].y - l[386].y;
          if (dl > 0.006 && dr > 0.006) {
            const a = (l[468].y - l[159].y) / dl;
            const b = (l[473].y - l[386].y) / dr;
            h = (a + b) / 2;
          }
        } else {
          const a = (l[468].x - l[33].x) / (l[133].x - l[33].x);
          const b = (l[473].x - l[362].x) / (l[263].x - l[362].x);
          h = (a + b) / 2;
        }
      }
    }
    curH = h;
    drawOv(res);
    recent.push(h === null ? 0 : 1);
    if (recent.length > 30) recent.shift();
    updateQ();
    if (phase === 'run' && !paused) {
      runFrames++;
      if (h !== null) runDet++;
      samples.push([Math.round(performance.now() - runStart), h === null ? null : Math.round(h * 10000) / 10000]);
    }
  }
  if (phase === 'run' && !paused) {
    const t = performance.now() - runStart;
    while (idx + 1 < plan.length && t >= plan[idx + 1].t) {
      idx++;
      setDot(plan[idx].pos);
      jumpsLog.push([Math.round(t), plan[idx].pos]);
    }
    if (t >= endT) { finish(Math.round(t)); return; }
  }
  requestAnimationFrame(step);
}

async function calibrate(p) {
  setDot(p);
  $('dot').style.display = 'block';
  $('msg').textContent = TXT.lookDot;
  await sleep(1000);
  const vals = [];
  const t0 = performance.now();
  while (performance.now() - t0 < 1200) {
    if (cancelled) return null;
    if (curH !== null) vals.push(curH);
    await sleep(20);
  }
  return vals.length >= 15 ? med(vals) : null;
}

(async () => {
  try {
    const mod = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP}/vision_bundle.mjs');
    const fileset = await mod.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP}/wasm');
    lm = await mod.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numFaces: 1,
    });
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 640, height: 480, frameRate: { ideal: 60 } },
    });
    v = $('v');
    v.srcObject = stream;
    await v.play();
    requestAnimationFrame(step);
    await sleep(800);

    const P = [-1, 1, 0, -0.5, 0.5];
    const xs = [], ys = [];
    for (let i = 0; i < P.length; i++) {
      const m = await calibrate(P[i]);
      if (cancelled) return;
      if (m === null) { post({ type: 'error', code: 'calib' }); return; }
      xs.push(P[i]); ys.push(m);
    }
    const n = xs.length;
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; }
    const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    const icpt = (sy - slope * sx) / n;
    if (Math.abs(slope) < 0.02) { post({ type: 'error', code: 'calib' }); return; }
    hL = icpt - slope; hR = icpt + slope;

    setDot(0);
    $('msg').textContent = TXT.follow;
    for (let i = 3; i > 0; i--) {
      if (cancelled) return;
      $('big').textContent = String(i);
      await sleep(1000);
    }
    $('big').textContent = '';
    $('msg').textContent = '';
    buildPlan();
    idx = 0;
    phase = 'run';
    runStart = performance.now();
  } catch (e) {
    post({ type: 'error', code: 'load', message: String(e && e.message ? e.message : e) });
  }
})();
</script></body></html>`;
}

const COLORS = { green: '#34C759', yellow: '#FF9500', red: '#FF3B30' };
const QCOLOR = { good: '#34C759', fair: '#FF9500', poor: '#FF3B30' };

function Chart({ tg, e, width }) {
  const H = 140;
  const W = width - 42;
  const px = (i) => (i / (tg.length - 1)) * (W - 4);
  const py = (val) => {
    const c = Math.max(-1.3, Math.min(1.3, val));
    return (1 - (c + 1.3) / 2.6) * (H - 4);
  };
  return (
    <View style={{ height: H, width: W, backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8 }}>
      {tg.map((val, i) => (
        <View key={'t' + i} style={{ position: 'absolute', left: px(i), top: py(val), width: 3, height: 3, borderRadius: 2, backgroundColor: '#bbb' }} />
      ))}
      {e.map((val, i) => (
        <View key={'e' + i} style={{ position: 'absolute', left: px(i), top: py(val), width: 4, height: 4, borderRadius: 2, backgroundColor: '#007AFF' }} />
      ))}
    </View>
  );
}

export default function SaccadeTestScreen({ user, patient, onBack, onNext, vertical = false }) {
  const { lang } = useI18n();
  const S = L[lang] || L.vi;
  const { width } = useWindowDimensions();
  const uid = user && user.id ? user.id : 'unknown';
  const T = vertical ? S.titleV : S.title;

  const [phase, setPhase] = useState('intro'); // intro | running | result
  const [runId, setRunId] = useState(0);
  const [result, setResult] = useState(null);
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(false);

  const html = useMemo(() => withKit(buildHtml(S, vertical), lang), [lang, vertical]);
  const start = () => {
    setRunId((r) => r + 1);
    setResult(null);
    setNotes('');
    setSaved(false);
    setPhase('running');
  };

  const onMessage = (ev) => {
    let m;
    try { m = JSON.parse(ev.nativeEvent.data); } catch (err) { return; }
    if (m.type === 'result') {
      const r = analyzeSaccade(m);
      if (!r.ok) { Alert.alert(S.error, S.analyzeFail); setPhase('intro'); return; }
      setResult(r);
      setPhase('result');
    } else if (m.type === 'cancel') {
      setPhase('intro');
    } else if (m.type === 'error') {
      Alert.alert(S.error, m.code === 'calib' ? S.calibFail : S.loadFail + (m.message ? '\n' + m.message : ''));
      setPhase('intro');
    }
  };

  const save = async () => {
    if (!patient || !result || saved) return;
    await testStore.addTest(uid, {
      patientId: patient.id,
      patientName: patient.name,
      type: vertical ? 'saccadeV' : 'saccade',
      notes: notes.trim(),
      ...result,
    });
    setSaved(true);
    Alert.alert('OK', S.saved);
  };

  const exportPdf = async () => {
    try {
      await exportSaccadePdf({ patient, result, notes, lang, vertical });
      logAudit(uid, 'export_pdf', patient ? patient.name : 'anonymous');
    } catch (e) {
      Alert.alert(S.error, String(e && e.message ? e.message : e));
    }
  };

  if (phase === 'running') {
    return (
      <WebView
        key={runId}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://example.com' }}
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grant"
        onMessage={onMessage}
        style={{ flex: 1, backgroundColor: '#000' }}
      />
    );
  }

  if (phase === 'result' && result) {
    return (
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{vertical ? S.resultV : S.result}</Text>
        <Text style={styles.sub}>{patient ? `${S.patient}: ${patient.name}` : S.anon}</Text>

        <View style={styles.card}>
          <Text style={styles.label}>{S.lat}</Text>
          <Text style={[styles.big, { color: COLORS[result.flags.lat] }]}>{result.avgLatency} ms</Text>
          <Text style={{ color: COLORS[result.flags.lat], fontWeight: 'bold' }}>{S[result.flags.lat]}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>{S.acc}</Text>
          <Text style={[styles.big, { color: COLORS[result.flags.acc] }]}>{result.accuracy}%</Text>
          <Text style={{ color: COLORS[result.flags.acc], fontWeight: 'bold' }}>{S[result.flags.acc]}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>{S.vel}</Text>
          <Text style={styles.mid}>{result.avgVelocity.toFixed(2)}</Text>
          <Text style={styles.small}>{S.ou}: {result.overshoot} / {result.undershoot}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>{S.quality}</Text>
          <Text style={[styles.mid, { color: QCOLOR[result.quality] }]}>{S[result.quality]}</Text>
          <Text style={styles.small}>
            {S.valid}: {result.valid}/{result.total} • {Math.round(result.detRatio * 100)}%
          </Text>
          {result.quality === 'poor' && <Text style={styles.warn}>{S.lowQ}</Text>}
        </View>

        <Text style={styles.label}>{S.trace}</Text>
        <Chart tg={result.trace.tg} e={result.trace.e} width={width} />

        <Text style={[styles.label, { marginTop: 16 }]}>{S.notes}</Text>
        <TextInput style={styles.input} value={notes} onChangeText={setNotes} multiline placeholder="..." placeholderTextColor="#999" />

        {patient ? (
          <TouchableOpacity style={[styles.btn, { backgroundColor: saved ? '#8E8E93' : '#34C759' }]} onPress={save} disabled={saved}>
            <Text style={styles.btnText}>{saved ? S.saved : S.save}</Text>
          </TouchableOpacity>
        ) : (
          <Text style={styles.small}>{S.anon}</Text>
        )}
        <TouchableOpacity style={[styles.btn, { backgroundColor: '#AF52DE' }]} onPress={exportPdf}>
          <Text style={styles.btnText}>📄 PDF</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btn} onPress={start}><Text style={styles.btnText}>{S.repeat}</Text></TouchableOpacity>
        {onNext && (
          <TouchableOpacity style={[styles.btn, { backgroundColor: '#5856D6' }]} onPress={onNext}>
            <Text style={styles.btnText}>{S.next}</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.ref}>{S.ref}{vertical ? S.refV : ''}</Text>
        <TouchableOpacity onPress={onBack} style={styles.linkBtn}><Text style={styles.link}>{S.back}</Text></TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Text style={styles.title}>{T}</Text>
      <Text style={styles.sub}>{patient ? `${S.patient}: ${patient.name}` : S.anon}</Text>
      <View style={styles.card}>
        <Text style={styles.ins}>{S.ins1}</Text>
        <Text style={styles.ins}>{S.ins2}</Text>
        <Text style={styles.ins}>{vertical ? S.ins3V : S.ins3}</Text>
      </View>
      <TouchableOpacity style={styles.btn} onPress={start}><Text style={styles.btnText}>{S.start}</Text></TouchableOpacity>
      <TouchableOpacity onPress={onBack} style={styles.linkBtn}><Text style={styles.link}>{S.back}</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { flexGrow: 1, padding: 20, paddingTop: 60, backgroundColor: '#f5f5f5' },
  title: { fontSize: 22, fontWeight: 'bold', textAlign: 'center', color: '#222' },
  sub: { textAlign: 'center', color: '#666', marginTop: 6, marginBottom: 16, fontSize: 15 },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#eee', alignItems: 'center' },
  ins: { fontSize: 17, lineHeight: 25, color: '#333', alignSelf: 'stretch', marginBottom: 8 },
  label: { fontSize: 14, color: '#555', marginBottom: 4 },
  big: { fontSize: 40, fontWeight: 'bold' },
  mid: { fontSize: 26, fontWeight: 'bold' },
  small: { fontSize: 13, color: '#777', marginTop: 4, textAlign: 'center' },
  warn: { color: '#FF3B30', marginTop: 6, fontWeight: 'bold' },
  input: { backgroundColor: '#fff', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#ddd', fontSize: 16, minHeight: 70, marginBottom: 12 },
  btn: { backgroundColor: '#007AFF', padding: 15, borderRadius: 8, alignItems: 'center', marginBottom: 10 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 17 },
  linkBtn: { alignItems: 'center', paddingVertical: 12 },
  link: { color: '#007AFF', fontSize: 16 },
  ref: { fontSize: 12, color: '#888', marginTop: 8, textAlign: 'center' },
});