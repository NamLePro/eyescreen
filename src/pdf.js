import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUid } from './session';

const T = {
  vi: {
    title: 'Báo cáo sàng lọc chuyển động mắt', pursuit: 'Bài test: Smooth Pursuit', saccade: 'Bài test: Saccade ngang',
    patient: 'Bệnh nhân', anon: 'Ẩn danh', dob: 'Ngày sinh', id: 'ID', date: 'Ngày giờ', clin: 'Người thực hiện',
    gain: 'Pursuit gain', sacc: 'Số lần quét sửa (ước lượng)', quality: 'Chất lượng tín hiệu', lag: 'Độ trễ',
    corr: 'Độ khớp với chấm', dur: 'Thời lượng', notes: 'Ghi chú lâm sàng',
    lat: 'Độ trễ trung bình', acc: 'Độ chính xác', vel: 'Tốc độ đỉnh (đơn vị tương đối/giây)', ou: 'Vượt quá / Hụt',
    valid: 'Lần nhảy phân tích được', trace: 'Vị trí mắt (xanh) so với chấm (xám)',
    ref: 'Ngưỡng màu chỉ là giá trị tham chiếu minh họa. Đây là công cụ hỗ trợ sàng lọc, không phải thiết bị chẩn đoán; bác sĩ quyết định lâm sàng.',
    green: 'Trong giới hạn', yellow: 'Cần theo dõi', red: 'Bất thường', good: 'Tốt', fair: 'Trung bình', poor: 'Kém',
  },
  en: {
    title: 'Eye Movement Screening Report', pursuit: 'Test: Smooth Pursuit', saccade: 'Test: Horizontal Saccades',
    patient: 'Patient', anon: 'Anonymous', dob: 'Date of birth', id: 'ID', date: 'Date/time', clin: 'Performed by',
    gain: 'Pursuit gain', sacc: 'Corrective saccades (estimate)', quality: 'Signal quality', lag: 'Latency',
    corr: 'Match with target', dur: 'Duration', notes: 'Clinical notes',
    lat: 'Average latency', acc: 'Accuracy', vel: 'Peak velocity (relative units/s)', ou: 'Overshoot / Undershoot',
    valid: 'Jumps analysed', trace: 'Eye position (blue) vs target (grey)',
    ref: 'Colour thresholds are illustrative reference values. This is a screening aid, not a diagnostic device; the clinician decides.',
    green: 'Within range', yellow: 'Monitor', red: 'Abnormal', good: 'Good', fair: 'Fair', poor: 'Poor',
  },
};

const COLORS = { green: '#1c8c3c', yellow: '#d98200', red: '#d92d20' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function svg(trace) {
  const W = 600, H = 200;
  const pt = (arr) =>
    arr
      .map((v, i) => {
        const c = Math.max(-1.3, Math.min(1.3, v));
        return ((i / (arr.length - 1)) * W).toFixed(1) + ',' + ((1 - (c + 1.3) / 2.6) * H).toFixed(1);
      })
      .join(' ');
  return `<svg width="100%" viewBox="0 0 ${W} ${H}" style="border:1px solid #ccc;border-radius:6px">
    <polyline fill="none" stroke="#aaa" stroke-width="2" points="${pt(trace.tg)}"/>
    <polyline fill="none" stroke="#007AFF" stroke-width="2" points="${pt(trace.e)}"/></svg>`;
}

async function loadClinician() {
  try {
    const raw = await AsyncStorage.getItem('clinician:' + getUid());
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function page(S, testTitle, patient, createdAt, clin, body, notes, trace) {
  const when = new Date(createdAt || Date.now()).toLocaleString();
  const clinLine = clin && (clin.name || clin.spec || clin.work)
    ? `<tr><td>${esc(S.clin)}</td><td>${esc([clin.name, clin.spec, clin.work].filter(Boolean).join(' • '))}</td></tr>` : '';
  return `<html><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,Helvetica,sans-serif;padding:28px;color:#222}
    h1{font-size:22px;margin:0 0 4px} h2{font-size:16px;margin:18px 0 6px}
    table{border-collapse:collapse;width:100%} td{padding:6px 8px;border-bottom:1px solid #eee;font-size:14px}
    td:first-child{color:#666;width:48%} .small{font-size:11px;color:#777;margin-top:18px}
  </style></head><body>
    <h1>${esc(S.title)}</h1><div>${esc(testTitle)}</div>
    <h2>${esc(S.patient)}</h2>
    <table>
      <tr><td>${esc(S.patient)}</td><td>${esc(patient ? patient.name : S.anon)}</td></tr>
      ${patient ? `<tr><td>${esc(S.dob)}</td><td>${esc(patient.dob || '—')}</td></tr>
      <tr><td>${esc(S.id)}</td><td>${esc(patient.patientCode || '—')}</td></tr>` : ''}
      <tr><td>${esc(S.date)}</td><td>${esc(when)}</td></tr>
      ${clinLine}
    </table>
    <h2>${esc(testTitle)}</h2>
    <table>${body}</table>
    <h2>${esc(S.trace)}</h2>${svg(trace)}
    ${notes ? `<h2>${esc(S.notes)}</h2><div>${esc(notes)}</div>` : ''}
    <div class="small">${esc(S.ref)}</div>
  </body></html>`;
}

async function share(html) {
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
  }
  return uri;
}

export async function exportPursuitPdf({ patient, result, notes, lang, createdAt }) {
  const S = T[lang] || T.vi;
  const clin = await loadClinician();
  const body = `
      <tr><td>${esc(S.gain)}</td><td><b style="color:${COLORS[result.flags.gain]}">${result.gain.toFixed(2)}</b> (${esc(S[result.flags.gain])})</td></tr>
      <tr><td>${esc(S.sacc)}</td><td><b style="color:${COLORS[result.flags.sacc]}">${result.saccades}</b> (${esc(S[result.flags.sacc])})</td></tr>
      <tr><td>${esc(S.quality)}</td><td>${esc(S[result.quality])} (${Math.round(result.detRatio * 100)}%)</td></tr>
      <tr><td>${esc(S.lag)}</td><td>${result.lagMs} ms</td></tr>
      <tr><td>${esc(S.corr)}</td><td>${result.corr}</td></tr>
      <tr><td>${esc(S.dur)}</td><td>${Math.round(result.durationMs / 1000)} s</td></tr>`;
  return share(page(S, S.pursuit, patient, createdAt, clin, body, notes, result.trace));
}

export async function exportSaccadePdf({ patient, result, notes, lang, createdAt }) {
  const S = T[lang] || T.vi;
  const clin = await loadClinician();
  const body = `
      <tr><td>${esc(S.lat)}</td><td><b style="color:${COLORS[result.flags.lat]}">${result.avgLatency} ms</b> (${esc(S[result.flags.lat])})</td></tr>
      <tr><td>${esc(S.acc)}</td><td><b style="color:${COLORS[result.flags.acc]}">${result.accuracy}%</b> (${esc(S[result.flags.acc])})</td></tr>
      <tr><td>${esc(S.vel)}</td><td>${result.avgVelocity.toFixed(2)}</td></tr>
      <tr><td>${esc(S.ou)}</td><td>${result.overshoot} / ${result.undershoot}</td></tr>
      <tr><td>${esc(S.valid)}</td><td>${result.valid}/${result.total}</td></tr>
      <tr><td>${esc(S.quality)}</td><td>${esc(S[result.quality])} (${Math.round(result.detRatio * 100)}%)</td></tr>
      <tr><td>${esc(S.dur)}</td><td>${Math.round(result.durationMs / 1000)} s</td></tr>`;
  return share(page(S, S.saccade, patient, createdAt, clin, body, notes, result.trace));
}

const TA = {
  vi: { anti: 'Bài test: Anti-Saccade', correct: 'Tỉ lệ nhìn đúng hướng', err: 'Tỉ lệ nhìn nhầm', alat: 'Độ trễ (nhìn đúng)', clat: 'Độ trễ sửa lỗi', valid: 'Lần phân tích được', trace: 'Vị trí mắt (xanh) so với hướng đúng (xám)' },
  en: { anti: 'Test: Anti-Saccade', correct: 'Correct direction', err: 'Error rate', alat: 'Latency (correct)', clat: 'Correction latency', valid: 'Trials analysed', trace: 'Eye position (blue) vs correct direction (grey)' },
};

export async function exportAntiPdf({ patient, result, notes, lang, createdAt }) {
  const S = { ...(T[lang] || T.vi), ...(TA[lang] || TA.vi) };
  const clin = await loadClinician();
  const body = `
      <tr><td>${esc(S.correct)}</td><td><b style="color:${COLORS[result.flags.err]}">${result.correctPct}%</b> (${esc(S[result.flags.err])})</td></tr>
      <tr><td>${esc(S.err)}</td><td>${result.errorRate}% (${result.errors}/${result.valid})</td></tr>
      <tr><td>${esc(S.alat)}</td><td>${result.avgLatency === null ? '—' : result.avgLatency + ' ms'}</td></tr>
      <tr><td>${esc(S.clat)}</td><td>${result.avgCorrection === null ? '—' : result.avgCorrection + ' ms'}</td></tr>
      <tr><td>${esc(S.valid)}</td><td>${result.valid}/${result.total}</td></tr>
      <tr><td>${esc(S.quality)}</td><td>${esc(S[result.quality])} (${Math.round(result.detRatio * 100)}%)</td></tr>
      <tr><td>${esc(S.dur)}</td><td>${Math.round(result.durationMs / 1000)} s</td></tr>`;
  return share(page(S, S.anti, patient, createdAt, clin, body, notes, result.trace));
}

const TX = {
  vi: {
    vsaccade: 'Bài test: Saccade dọc', okn: 'Bài test: OKN (nystagmus vận nhãn)', gaze: 'Bài test: Gaze-Evoked Nystagmus',
    gainAvg: 'OKN gain trung bình', gainLR: 'Gain phải / trái', asym: 'Bất đối xứng hai chiều', beatsLR: 'Số nhịp giật phải / trái',
    beatRate: 'Tần số nhịp giật', beats: 'Số nhịp giật', drift: 'Tốc độ trôi về tâm (đơn vị tương đối/giây)',
    hold: 'Giữ ánh nhìn lệch', sd: 'dao động', rough: 'Bài này chỉ là ước lượng thô ở 60 fps, không dùng để kết luận.',
  },
  en: {
    vsaccade: 'Test: Vertical Saccades', okn: 'Test: OKN (optokinetic nystagmus)', gaze: 'Test: Gaze-Evoked Nystagmus',
    gainAvg: 'Average OKN gain', gainLR: 'Gain right / left', asym: 'Directional asymmetry', beatsLR: 'Beats right / left',
    beatRate: 'Beat frequency', beats: 'Beats', drift: 'Drift toward centre (relative units/s)',
    hold: 'Eccentric gaze hold', sd: 'SD', rough: 'This test is only a rough estimate at 60 fps and must not be used for conclusions.',
  },
};

export async function exportExtraPdf({ kind, patient, result, notes, lang, createdAt }) {
  const S = { ...(T[lang] || T.vi), ...(TX[lang] || TX.vi) };
  S.ref = S.ref + ' ' + S.rough;
  const clin = await loadClinician();
  const row = (k, val) => '<tr><td>' + esc(k) + '</td><td>' + val + '</td></tr>';
  const col = (flag, text) => '<b style="color:' + COLORS[flag] + '">' + esc(text) + '</b> (' + esc(S[flag]) + ')';
  let rows = '';
  if (kind === 'vsaccade') {
    rows =
      row(S.lat, col(result.flags.lat, result.avgLatency + ' ms')) +
      row(S.acc, col(result.flags.acc, result.accuracy + '%')) +
      row(S.vel, result.avgVelocity.toFixed(2)) +
      row(S.ou, result.overshoot + ' / ' + result.undershoot) +
      row(S.valid, result.valid + '/' + result.total);
  } else if (kind === 'okn') {
    rows =
      row(S.gainAvg, col(result.flags.gain, result.avgGain.toFixed(2))) +
      row(S.gainLR, result.gainR + ' / ' + result.gainL) +
      row(S.asym, col(result.flags.asym, result.asymmetry + '%')) +
      row(S.beatsLR, result.beatsR + ' / ' + result.beatsL + ' (' + result.beatRate + '/s)');
  } else {
    rows =
      row(S.beatRate, col(result.flags.beat, result.beatRate + '/s')) +
      row(S.beats, result.beats) +
      row(S.drift, col(result.flags.drift, result.drift.toFixed(2))) +
      row(S.hold, result.holdAcc + '% (' + S.sd + ' ' + result.sd + ')');
  }
  rows += row(S.quality, esc(S[result.quality]) + ' (' + Math.round(result.detRatio * 100) + '%)');
  rows += row(S.dur, Math.round(result.durationMs / 1000) + ' s');
  return share(page(S, S[kind], patient, createdAt, clin, rows, notes, result.trace));
}