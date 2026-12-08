export const OCFG = { speedPx: 240, prepMs: 1000, phaseMs: 10000, gapMs: 2000 };
export const GCFG = { amp: 0.85, centerMs: 3000, holdMs: 8000 };

const DT = 20;
const r2 = (v) => Math.round(v * 100) / 100;
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const median = (a) => {
  if (!a.length) return 0;
  const s = a.slice().sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};

// Chuẩn hóa tín hiệu về -1..1, lấy mẫu 50 Hz, làm mượt 3 điểm
function series(calib, samples, dur) {
  const span = calib.hR - calib.hL;
  if (!span) return null;
  const pts = samples.filter((s) => s[1] !== null).map((s) => [s[0], (2 * (s[1] - calib.hL)) / span - 1]);
  if (pts.length < 100) return null;
  const n = Math.floor(dur / DT);
  if (n < 100) return null;
  const raw = new Array(n);
  let j = 0;
  for (let k = 0; k < n; k++) {
    const t = k * DT;
    while (j < pts.length - 2 && pts[j + 1][0] < t) j++;
    const a = pts[j], b = pts[j + 1];
    const f = b[0] === a[0] ? 0 : Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
    raw[k] = a[1] + (b[1] - a[1]) * f;
  }
  return raw.map((_, k) => {
    let s = 0, c = 0;
    for (let m = -1; m <= 1; m++) {
      const i = k + m;
      if (i >= 0 && i < n) { s += raw[i]; c++; }
    }
    return s / c;
  });
}

function slope(e, a, b) {
  const n = b - a + 1;
  if (n < 3) return 0;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let k = a; k <= b; k++) {
    const x = ((k - a) * DT) / 1000, y = e[k];
    sx += x; sy += y; sxx += x * x; sxy += x * y;
  }
  const den = n * sxx - sx * sx;
  return den ? (n * sxy - sx * sy) / den : 0;
}

// nhịp giật = bước nhảy nhanh theo hướng dir
function findBeats(e, a, b, dir) {
  const out = [];
  let last = -100;
  for (let k = a + 4; k <= b; k++) {
    if (dir * (e[k] - e[k - 4]) > 0.15 && k - last > 8) { out.push(k); last = k; }
  }
  return out;
}

// độ dốc các đoạn chậm nằm giữa hai nhịp giật
function slowSlopes(e, a, b, beats) {
  const res = [];
  for (let i = 0; i <= beats.length; i++) {
    const s = i === 0 ? a : beats[i - 1] + 3;
    const en = i < beats.length ? beats[i] - 5 : b;
    if (en - s >= 6) res.push(slope(e, s, en));
  }
  return res;
}

const quality = (det) => (det >= 0.9 ? 'good' : det >= 0.7 ? 'fair' : 'poor');

export function analyzeOkn({ calib, samples, phases, speed, dur, frames, det }) {
  if (!frames || !phases || !speed) return { ok: false };
  const e = series(calib, samples, dur);
  if (!e) return { ok: false };
  const out = {};
  for (const ph of phases) {
    const a = Math.floor(ph.t0 / DT) + 10;
    const b = Math.min(e.length - 1, Math.floor(ph.t1 / DT));
    if (b - a < 60) return { ok: false };
    const beats = findBeats(e, a, b, -ph.dir);
    const sps = slowSlopes(e, a, b, beats).map((s) => ph.dir * s);
    const gain = Math.max(0, Math.min(2, median(sps) / speed));
    out[ph.dir > 0 ? 'R' : 'L'] = { gain, beats: beats.length, secs: ((b - a) * DT) / 1000 };
  }
  if (!out.R || !out.L) return { ok: false };
  const sum = out.R.gain + out.L.gain;
  const asymmetry = sum > 0.01 ? Math.round((Math.abs(out.R.gain - out.L.gain) / sum) * 100) : 0;
  const avgGain = r2((out.R.gain + out.L.gain) / 2);
  const beatRate = r2((out.R.beats + out.L.beats) / (out.R.secs + out.L.secs));
  const trace = { tg: [], e: [] };
  for (let i = 0; i < 100; i++) {
    const t = (i * dur) / 99;
    let tg = 0;
    for (const ph of phases) if (t >= ph.t0 && t < ph.t1) tg = ph.dir * 0.6;
    trace.tg.push(tg);
    trace.e.push(r2(e[Math.min(e.length - 1, Math.floor(t / DT))]));
  }
  return {
    ok: true,
    avgGain,
    gainR: r2(out.R.gain),
    gainL: r2(out.L.gain),
    asymmetry,
    beatsR: out.R.beats,
    beatsL: out.L.beats,
    beatRate,
    detRatio: r2(det / frames),
    quality: quality(det / frames),
    flags: {
      gain: avgGain >= 0.6 ? 'green' : avgGain >= 0.4 ? 'yellow' : 'red',
      asym: asymmetry <= 20 ? 'green' : asymmetry <= 35 ? 'yellow' : 'red',
    },
    durationMs: dur,
    trace,
  };
}

export function analyzeGaze({ calib, samples, holds, dur, frames, det }) {
  if (!frames || !holds) return { ok: false };
  const e = series(calib, samples, dur);
  if (!e) return { ok: false };
  let beats = 0, secs = 0;
  const drifts = [], accs = [], sds = [];
  for (const h of holds) {
    const s = Math.sign(h.pos);
    const a = Math.floor((h.t0 + 1500) / DT);
    const b = Math.min(e.length - 1, Math.floor(h.t1 / DT));
    if (b - a < 60) return { ok: false };
    const bt = findBeats(e, a, b, s);
    beats += bt.length;
    secs += ((b - a) * DT) / 1000;
    drifts.push(Math.max(0, median(slowSlopes(e, a, b, bt).map((x) => -s * x))));
    const seg = e.slice(a, b + 1);
    const m = mean(seg);
    accs.push(Math.max(0, Math.min(150, ((s * m) / Math.abs(h.pos)) * 100)));
    sds.push(Math.sqrt(mean(seg.map((v) => (v - m) * (v - m)))));
  }
  const beatRate = r2(beats / secs);
  const drift = r2(mean(drifts));
  const trace = { tg: [], e: [] };
  for (let i = 0; i < 100; i++) {
    const t = (i * dur) / 99;
    let tg = 0;
    for (const h of holds) if (t >= h.t0 && t < h.t1) tg = h.pos;
    trace.tg.push(r2(tg));
    trace.e.push(r2(e[Math.min(e.length - 1, Math.floor(t / DT))]));
  }
  return {
    ok: true,
    beats,
    beatRate,
    drift,
    holdAcc: Math.round(mean(accs)),
    sd: r2(mean(sds)),
    detRatio: r2(det / frames),
    quality: quality(det / frames),
    flags: {
      beat: beatRate <= 0.5 ? 'green' : beatRate <= 1.0 ? 'yellow' : 'red',
      drift: drift <= 0.1 ? 'green' : drift <= 0.3 ? 'yellow' : 'red',
    },
    durationMs: dur,
    trace,
  };
}