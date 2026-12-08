import React, { useMemo, useState } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView, TextInput, Alert, useWindowDimensions,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useI18n } from '../i18n';
import { SCFG, analyzeSaccade } from '../metrics';
import { OCFG, GCFG, analyzeOkn, analyzeGaze } from '../metrics2';
import * as testStore from '../tests';
import { exportExtraPdf } from '../pdf';
import { log as logAudit } from '../audit';
import { withKit } from '../webkit';

const MP = '0.10.14';

const C = {
  vi: {
    anon: 'Ẩn danh (kết quả không được lưu)', patient: 'Bệnh nhân', start: 'Bắt đầu test', back: 'Quay lại', error: 'Lỗi',
    calibFail: 'Hiệu chỉnh thất bại. Hãy giữ đầu yên, đủ sáng và thử lại.',
    loadFail: 'Không khởi động được camera hoặc mô hình (cần mạng, cần cho phép camera).',
    analyzeFail: 'Dữ liệu quá ít để tính. Hãy thử lại ở nơi đủ sáng.',
    result: 'Kết quả', quality: 'Chất lượng tín hiệu', trace: 'Vị trí mắt (xanh) so với kích thích (xám)',
    notes: 'Ghi chú lâm sàng (tùy chọn)', save: 'Lưu vào hồ sơ', saved: 'Đã lưu vào lịch sử bệnh nhân.',
    repeat: 'Lặp lại test', next: 'Bài tiếp theo ›', lowQ: 'Chất lượng thấp, nên lặp lại test.',
    ref: 'Ngưỡng màu chỉ là giá trị tham chiếu minh họa; bác sĩ quyết định lâm sàng. Đây là công cụ hỗ trợ sàng lọc, không phải thiết bị chẩn đoán. Bài này chỉ là ước lượng thô ở 60 fps.',
    green: 'Trong giới hạn', yellow: 'Cần theo dõi', red: 'Bất thường', good: 'Tốt', fair: 'Trung bình', poor: 'Kém',
    w_loading: 'Đang tải mô hình và mở camera...', w_look: 'Nhìn vào chấm đỏ', w_ready: 'Sẵn sàng, giữ đầu yên',
    w_pause: 'Tạm dừng', w_resume: 'Tiếp tục', w_cancel: 'Hủy', w_quality: 'Tín hiệu',
    lat: 'Độ trễ trung bình', acc: 'Độ chính xác', ou: 'Vượt quá / Hụt',
    gain: 'OKN gain (trung bình)', asym: 'Bất đối xứng hai chiều', beats: 'Số nhịp giật (phải / trái)',
    beat: 'Tần số nhịp giật', drift: 'Tốc độ trôi về tâm (đơn vị tương đối/giây)', hold: 'Giữ ánh nhìn lệch', sd: 'dao động',
  },
  en: {
    anon: 'Anonymous (result not saved)', patient: 'Patient', start: 'Start test', back: 'Back', error: 'Error',
    calibFail: 'Calibration failed. Keep your head still, use good lighting and try again.',
    loadFail: 'Could not start the camera or model (internet and camera permission required).',
    analyzeFail: 'Too little data to analyse. Try again in better lighting.',
    result: 'Result', quality: 'Signal quality', trace: 'Eye position (blue) vs stimulus (grey)',
    notes: 'Clinical notes (optional)', save: 'Save to record', saved: 'Saved to the patient history.',
    repeat: 'Repeat test', next: 'Next test ›', lowQ: 'Low quality, consider repeating the test.',
    ref: 'Colour thresholds are illustrative; the clinician decides. This is a screening aid, not a diagnostic device. This test is only a rough estimate at 60 fps.',
    green: 'Within range', yellow: 'Monitor', red: 'Abnormal', good: 'Good', fair: 'Fair', poor: 'Poor',
    w_loading: 'Loading model and opening camera...', w_look: 'Look at the red dot', w_ready: 'Get ready, keep your head still',
    w_pause: 'Pause', w_resume: 'Resume', w_cancel: 'Cancel', w_quality: 'Signal',
    lat: 'Average latency', acc: 'Accuracy', ou: 'Overshoot / Undershoot',
    gain: 'OKN gain (average)', asym: 'Directional asymmetry', beats: 'Beats (right / left)',
    beat: 'Beat frequency', drift: 'Drift toward centre (relative units/s)', hold: 'Eccentric gaze hold', sd: 'SD',
  },
};

const KT = {
  vsaccade: {
    vi: ['Saccade dọc', '• Giữ đầu yên, chỉ dùng mắt. Đặt điện thoại cách mặt 30-40 cm, đủ sáng.\n• Bước 1: nhìn chấm đỏ ở 5 vị trí dọc (hiệu chỉnh).\n• Bước 2: đếm ngược 3 giây.\n• Bước 3: chấm đỏ nhảy giữa trên, giữa, dưới. Nhìn theo thật nhanh và chính xác (khoảng 25 giây).\n• Lưu ý: chuyển động dọc kém chính xác hơn ngang vì mí mắt che mống mắt.'],
    en: ['Vertical Saccades', '• Keep your head still, use your eyes only. Hold the phone 30-40 cm away with good lighting.\n• Step 1: look at the red dot at 5 vertical positions (calibration).\n• Step 2: 3-second countdown.\n• Step 3: the dot jumps between top, centre and bottom. Follow it as fast and accurately as you can (about 25 seconds).\n• Note: vertical tracking is less accurate than horizontal because the eyelid covers the iris.'],
  },
  okn: {
    vi: ['OKN (nystagmus vận nhãn)', '• Giữ đầu yên. Đặt điện thoại cách mặt 30-40 cm, đủ sáng.\n• Bước 1: nhìn chấm đỏ ở 5 vị trí ngang (hiệu chỉnh).\n• Bước 2: đếm ngược 3 giây.\n• Bước 3: các sọc đen trắng chạy ngang màn hình (sang phải 10 giây, nghỉ, rồi sang trái 10 giây). Hãy NHÌN VÀO CÁC SỌC như đang nhìn cảnh qua cửa sổ tàu, không nhìn cố định một điểm (khoảng 25 giây).'],
    en: ['OKN (optokinetic nystagmus)', '• Keep your head still. Hold the phone 30-40 cm away with good lighting.\n• Step 1: look at the red dot at 5 horizontal positions (calibration).\n• Step 2: 3-second countdown.\n• Step 3: black and white stripes move across the screen (right for 10 s, pause, then left for 10 s). LOOK AT THE STRIPES as if watching scenery from a train window; do not fixate on one point (about 25 seconds).'],
  },
  gaze: {
    vi: ['Gaze-Evoked Nystagmus (nhìn lệch)', '• Giữ đầu yên. Đặt điện thoại cách mặt 30-40 cm, đủ sáng.\n• Bước 1: nhìn chấm đỏ ở 5 vị trí ngang (hiệu chỉnh).\n• Bước 2: đếm ngược 3 giây.\n• Bước 3: chấm đỏ ở giữa, rồi dịch sang phải 8 giây, về giữa, dịch sang trái 8 giây. Hãy GIỮ mắt nhìn vào chấm, hạn chế chớp mắt, đầu yên (khoảng 25 giây).'],
    en: ['Gaze-Evoked Nystagmus', '• Keep your head still. Hold the phone 30-40 cm away with good lighting.\n• Step 1: look at the red dot at 5 horizontal positions (calibration).\n• Step 2: 3-second countdown.\n• Step 3: the dot sits in the centre, moves right for 8 s, back to centre, then left for 8 s. HOLD your gaze on the dot, blink as little as you can, head still (about 25 seconds).'],
  },
};

function buildHtml(kind, S) {
  const txt = {
    loading: S.w_loading, lookDot: S.w_look, ready: S.w_ready, pause: S.w_pause, resume: S.w_resume,
    cancel: S.w_cancel, quality: S.w_quality, good: S.good, fair: S.fair, poor: S.poor,
  };
  const cfg = kind === 'vsaccade' ? SCFG : kind === 'okn' ? OCFG : GCFG;
  return `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>
html,body{margin:0;height:100%;background:#000;overflow:hidden;font-family:-apple-system,Helvetica,sans-serif;color:#fff}
#stripes{position:fixed;left:0;right:0;top:0;bottom:0;display:none;background-image:repeating-linear-gradient(90deg,#fff 0,#fff 40px,#000 40px,#000 80px);background-size:80px 100%}
#dot{position:fixed;top:50%;left:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:#ff3b30;display:none}
#msg{position:fixed;top:14%;left:0;right:0;text-align:center;font-size:21px;padding:0 20px}
#big{position:fixed;top:36%;left:0;right:0;text-align:center;font-size:90px;font-weight:bold}
#q{position:fixed;top:60px;left:12px;padding:6px 12px;border-radius:14px;font-size:15px;font-weight:bold;background:#444}
video{position:fixed;right:10px;bottom:90px;width:120px;height:90px;border-radius:8px;opacity:.85;transform:scaleX(-1)}
#bar{position:fixed;left:0;right:0;bottom:24px;display:flex;justify-content:center}
button{font-size:17px;padding:10px 22px;border:0;border-radius:10px;color:#fff;background:#3a3a3c;margin:0 8px}
</style></head>
<body>
<div id="stripes"></div><div id="msg"></div><div id="big"></div><div id="dot"></div><div id="q"></div>
<video id="v" playsinline muted autoplay></video>
<div id="bar"><button id="pause"></button><button id="cancel"></button></div>
<script type="module">
const C = ${JSON.stringify(cfg)};
const TXT = ${JSON.stringify(txt)};
const KIND = '${kind}';
const AXIS = KIND === 'vsaccade' ? 'v' : 'h';
const $ = (id) => document.getElementById(id);
const post = (o) => window.ReactNativeWebView.postMessage(JSON.stringify(o));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const setDot = (p) => {
  const d = $('dot');
  if (AXIS === 'v') { d.style.left = '50%'; d.style.top = ((0.5 + p * 0.34) * window.innerHeight) + 'px'; }
  else { d.style.top = '50%'; d.style.left = ((0.5 + p * 0.45) * window.innerWidth) + 'px'; }
};
const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
$('pause').textContent = TXT.pause;
$('cancel').textContent = TXT.cancel;
$('msg').textContent = TXT.loading;

let cancelled = false, paused = false, phase = 'init';
let curH = null, hL = 0, hR = 0, last = -1, runFrames = 0, runDet = 0, runStart = 0, pauseStart = 0;
let plan = [], endT = 0, idx = 0, OP = [], HOLDS = [];
const jumpsLog = [[0, 0]];
const recent = [], samples = [];
let lm, v, stream;

function buildPlan() {
  if (KIND === 'vsaccade') {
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
  } else if (KIND === 'gaze') {
    const a = C.amp, c = C.centerMs, h = C.holdMs;
    plan = [{ t: 0, pos: 0 }, { t: c, pos: a }, { t: c + h, pos: 0 }, { t: 2 * c + h, pos: -a }, { t: 2 * c + 2 * h, pos: 0 }];
    HOLDS = [{ t0: c, t1: c + h, pos: a }, { t0: 2 * c + h, t1: 2 * c + 2 * h, pos: -a }];
    endT = 3 * c + 2 * h;
  } else {
    const p = C.prepMs, d = C.phaseMs, g = C.gapMs;
    OP = [{ t0: p, t1: p + d, dir: 1 }, { t0: p + d + g, t1: p + 2 * d + g, dir: -1 }];
    endT = p + 2 * d + g + 500;
  }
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
  post({
    type: 'result', calib: { hL: hL, hR: hR }, samples: samples, jumps: jumpsLog, phases: OP, holds: HOLDS,
    speed: C.speedPx ? C.speedPx / (0.45 * window.innerWidth) : 0, dur: dur, frames: runFrames, det: runDet,
  });
}

function runTick(t) {
  if (KIND === 'okn') {
    let act = null;
    for (let i = 0; i < OP.length; i++) if (t >= OP[i].t0 && t < OP[i].t1) act = OP[i];
    const st = $('stripes');
    if (act) {
      st.style.display = 'block';
      st.style.backgroundPositionX = (act.dir * C.speedPx * (t - act.t0) / 1000) + 'px';
      $('dot').style.display = 'none';
    } else {
      st.style.display = 'none';
      setDot(0);
      $('dot').style.display = 'block';
    }
  } else {
    while (idx + 1 < plan.length && t >= plan[idx + 1].t) {
      idx++;
      setDot(plan[idx].pos);
      if (KIND === 'vsaccade') jumpsLog.push([Math.round(t), plan[idx].pos]);
    }
  }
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
        if (AXIS === 'v') {
          const va = (l[468].y - l[159].y) / (l[145].y - l[159].y);
          const vb = (l[473].y - l[386].y) / (l[374].y - l[386].y);
          h = (va + vb) / 2;
        } else {
          const a = (l[468].x - l[33].x) / (l[133].x - l[33].x);
          const b = (l[473].x - l[362].x) / (l[263].x - l[362].x);
          h = (a + b) / 2;
        }
      }
    }
    curH = h;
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
    runTick(t);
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
    $('dot').style.display = 'block';
    $('msg').textContent = TXT.ready;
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

function cardsOf(kind, r, S) {
  if (kind === 'vsaccade') {
    return [
      { label: S.lat, value: r.avgLatency + ' ms', flag: r.flags.lat },
      { label: S.acc, value: r.accuracy + '%', flag: r.flags.acc, sub: S.ou + ': ' + r.overshoot + ' / ' + r.undershoot },
    ];
  }
  if (kind === 'okn') {
    return [
      { label: S.gain, value: r.avgGain.toFixed(2), flag: r.flags.gain, sub: '→ ' + r.gainR + '  •  ← ' + r.gainL },
      { label: S.asym, value: r.asymmetry + '%', flag: r.flags.asym, sub: S.beats + ': ' + r.beatsR + ' / ' + r.beatsL + ' (' + r.beatRate + '/s)' },
    ];
  }
  return [
    { label: S.beat, value: r.beatRate + '/s', flag: r.flags.beat, sub: r.beats + ' beats' },
    { label: S.drift, value: r.drift.toFixed(2), flag: r.flags.drift },
    { label: S.hold, value: r.holdAcc + '%', sub: S.sd + ' ' + r.sd },
  ];
}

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

export default function ExtraTestScreen({ kind, user, patient, onBack, onNext }) {
  const { lang } = useI18n();
  const S = C[lang] || C.vi;
  const T = (KT[kind] && (KT[kind][lang] || KT[kind].vi)) || ['', ''];
  const { width } = useWindowDimensions();
  const uid = user && user.id ? user.id : 'unknown';

  const [phase, setPhase] = useState('intro'); // intro | running | result
  const [runId, setRunId] = useState(0);
  const [result, setResult] = useState(null);
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(false);

  const html = useMemo(() => withKit(buildHtml(kind, S), lang), [lang, kind]);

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
      let r;
      try {
        r = kind === 'vsaccade' ? analyzeSaccade(m) : kind === 'okn' ? analyzeOkn(m) : analyzeGaze(m);
      } catch (err) {
        r = { ok: false };
      }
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
    await testStore.addTest(uid, { patientId: patient.id, patientName: patient.name, type: kind, notes: notes.trim(), ...result });
    setSaved(true);
    Alert.alert('OK', S.saved);
  };

  const exportPdf = async () => {
    try {
      await exportExtraPdf({ kind, patient, result, notes, lang });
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
        <Text style={styles.title}>{S.result}: {T[0]}</Text>
        <Text style={styles.sub}>{patient ? `${S.patient}: ${patient.name}` : S.anon}</Text>

        {cardsOf(kind, result, S).map((c, i) => (
          <View key={i} style={styles.card}>
            <Text style={styles.label}>{c.label}</Text>
            <Text style={[styles.big, { color: c.flag ? COLORS[c.flag] : '#333' }]}>{c.value}</Text>
            {c.flag ? <Text style={{ color: COLORS[c.flag], fontWeight: 'bold' }}>{S[c.flag]}</Text> : null}
            {c.sub ? <Text style={styles.small}>{c.sub}</Text> : null}
          </View>
        ))}

        <View style={styles.card}>
          <Text style={styles.label}>{S.quality}</Text>
          <Text style={[styles.mid, { color: QCOLOR[result.quality] }]}>{S[result.quality]}</Text>
          <Text style={styles.small}>{Math.round(result.detRatio * 100)}%</Text>
          {result.quality === 'poor' ? <Text style={styles.warn}>{S.lowQ}</Text> : null}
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
        {onNext ? (
          <TouchableOpacity style={[styles.btn, { backgroundColor: '#5856D6' }]} onPress={onNext}>
            <Text style={styles.btnText}>{S.next}</Text>
          </TouchableOpacity>
        ) : null}
        <Text style={styles.ref}>{S.ref}</Text>
        <TouchableOpacity onPress={onBack} style={styles.linkBtn}><Text style={styles.link}>{S.back}</Text></TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Text style={styles.title}>{T[0]}</Text>
      <Text style={styles.sub}>{patient ? `${S.patient}: ${patient.name}` : S.anon}</Text>
      <View style={styles.card}>
        <Text style={styles.ins}>{T[1]}</Text>
      </View>
      <TouchableOpacity style={styles.btn} onPress={start}><Text style={styles.btnText}>{S.start}</Text></TouchableOpacity>
      <TouchableOpacity onPress={onBack} style={styles.linkBtn}><Text style={styles.link}>{S.back}</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { flexGrow: 1, padding: 20, paddingTop: 60, backgroundColor: '#f5f5f5' },
  title: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', color: '#222' },
  sub: { textAlign: 'center', color: '#666', marginTop: 6, marginBottom: 16, fontSize: 15 },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#eee', alignItems: 'center' },
  ins: { fontSize: 16, lineHeight: 24, color: '#333', alignSelf: 'stretch' },
  label: { fontSize: 14, color: '#555', marginBottom: 4, textAlign: 'center' },
  big: { fontSize: 38, fontWeight: 'bold' },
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