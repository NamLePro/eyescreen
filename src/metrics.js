// Cấu hình bài Smooth Pursuit: biên độ chuẩn hóa, tần số (Hz), thời lượng (ms)
export const CFG = { amp: 0.8, freq: 0.2, dur: 20000 };

const target = (tMs) => CFG.amp * Math.sin((2 * Math.PI * CFG.freq * tMs) / 1000);

function fit(x, y) {
  const n = x.length;
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) { mx += x[i]; my += y[i]; }
  mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx, dy = y[i] - my;
    sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
  }
  const r = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  const slope = sxx > 0 ? sxy / sxx : 0;
  return { r, slope, icpt: my - slope * mx };
}

const r2 = (v) => Math.round(v * 100) / 100;

// Ngưỡng tham chiếu chỉ mang tính minh họa (FR-24), bác sĩ đánh giá lâm sàng
export const PROFILES = {
  adult: { gain: [0.8, 1.2, 0.6, 1.4], sacc: [4, 8], lat: [350, 500], acc: [80, 60] },
  senior: { gain: [0.7, 1.2, 0.5, 1.4], sacc: [6, 10], lat: [400, 550], acc: [75, 55] },
  child: { gain: [0.75, 1.2, 0.55, 1.4], sacc: [5, 9], lat: [380, 520], acc: [75, 55] },
};
let currentProfile = 'adult';
export function setProfile(p) { if (PROFILES[p]) currentProfile = p; }
export function getProfile() { return currentProfile; }
const P = () => PROFILES[currentProfile];
const flagGain = (g) => { const [a, b, c, d] = P().gain; return g >= a && g <= b ? 'green' : g >= c && g <= d ? 'yellow' : 'red'; };
const flagSacc = (s) => { const [a, b] = P().sacc; return s <= a ? 'green' : s <= b ? 'yellow' : 'red'; };export function analyze({ calib, samples, frames, det }) {
  const span = calib.hR - calib.hL;
  if (!span || !frames) return { ok: false };

  // chuẩn hóa: nhìn chấm mép trái = -1, mép phải = +1
  const pts = samples
    .filter((s) => s[1] !== null)
    .map((s) => [s[0], (2 * (s[1] - calib.hL)) / span - 1]);
  if (pts.length < 100) return { ok: false };

  const DT = 20; // lấy mẫu lại 50 Hz
  const tStart = pts[0][0];
  const tEnd = Math.min(CFG.dur, pts[pts.length - 1][0]);
  const n = Math.floor((tEnd - tStart) / DT);
  if (n < 100) return { ok: false };

  const raw = new Array(n);
  let j = 0;
  for (let k = 0; k < n; k++) {
    const t = tStart + k * DT;
    while (j < pts.length - 2 && pts[j + 1][0] < t) j++;
    const a = pts[j], b = pts[j + 1];
    const f = b[0] === a[0] ? 0 : Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
    raw[k] = a[1] + (b[1] - a[1]) * f;
  }

  // làm mượt 5 điểm (100 ms) để giảm nhiễu
  const e = raw.map((_, k) => {
    let s = 0, c = 0;
    for (let m = -2; m <= 2; m++) {
      const i = k + m;
      if (i >= 0 && i < n) { s += raw[i]; c++; }
    }
    return s / c;
  });
  const tg = Array.from({ length: n }, (_, k) => target(tStart + k * DT));

  // tìm độ trễ 0..400 ms cho tương quan tốt nhất, hệ số góc = pursuit gain
  let best = { r: -2, slope: 0, lag: 0 };
  for (let L = 0; L <= 20; L++) {
    const x = [], y = [];
    for (let k = L; k < n; k++) { x.push(tg[k - L]); y.push(e[k]); }
    const f = fit(x, y);
    if (f.r > best.r) best = { r: f.r, slope: f.slope, lag: L };
  }

  // quét sửa (ước lượng): nhảy nhanh của phần dư so với đường pursuit
  const L = best.lag;
  const res = e.map((v, k) => v - best.slope * (k >= L ? tg[k - L] : tg[0]));
  let sacc = 0, lastIdx = -100;
  for (let k = 4; k < n; k++) {
    if (Math.abs(res[k] - res[k - 4]) > 0.3 && k - lastIdx > 12) { sacc++; lastIdx = k; }
  }

  const detRatio = det / frames;
  const quality =
    detRatio >= 0.9 && best.r >= 0.6 ? 'good' : detRatio >= 0.7 && best.r >= 0.35 ? 'fair' : 'poor';

  const idx = (i) => Math.round((i * (n - 1)) / 99);
  const trace = {
    tg: Array.from({ length: 100 }, (_, i) => r2(tg[idx(i)])),
    e: Array.from({ length: 100 }, (_, i) => r2(e[idx(i)])),
  };

    // gain bền vững: loại 15% điểm lệch nhiều nhất rồi tính lại (2 lượt)
  const xs = [], ys = [];
  for (let k = best.lag; k < n; k++) { xs.push(tg[k - best.lag]); ys.push(e[k]); }
  let idxs = xs.map((_, i) => i);
  let rob = best;
  for (let pass = 0; pass < 3; pass++) {
    const f = fit(idxs.map((i) => xs[i]), idxs.map((i) => ys[i]));
    rob = f;
    if (pass < 2) {
      const ord = idxs
        .map((i) => ({ i, d: Math.abs(ys[i] - (f.slope * xs[i] + f.icpt)) }))
        .sort((a, b) => a.d - b.d);
      idxs = ord.slice(0, Math.floor(ord.length * 0.85)).map((o) => o.i);
    }
  }
  const gain = r2(rob.slope);
  return {
    ok: true,
    gain,
    lagMs: best.lag * DT,
    corr: r2(best.r),
    saccades: sacc,
    detRatio: r2(detRatio),
    quality,
    flags: { gain: flagGain(gain), sacc: flagSacc(sacc) },
    durationMs: tEnd - tStart,
    trace,
  };
}
// ===== Saccade ngang =====
export const SCFG = { amp: 0.8, jumps: 14, holdMin: 1300, holdMax: 2200 };

const medianOf = (a) => {
  const s = a.slice().sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
const meanOf = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const rr = (v) => Math.round(v * 100) / 100;

// Ngưỡng minh họa (FR-24)
const flagLat = (ms) => { const [a, b] = P().lat; return ms <= a ? 'green' : ms <= b ? 'yellow' : 'red'; };
const flagAcc = (p) => { const [a, b] = P().acc; return p >= a ? 'green' : p >= b ? 'yellow' : 'red'; };

export function analyzeSaccade({ calib, samples, jumps, dur, frames, det }) {
  const span = calib.hR - calib.hL;
  if (!span || !frames || !jumps || jumps.length < 5) return { ok: false };

  const pts = samples
    .filter((s) => s[1] !== null)
    .map((s) => [s[0], (2 * (s[1] - calib.hL)) / span - 1]);
  if (pts.length < 100) return { ok: false };

  const win = (a, b) => pts.filter((p) => p[0] >= a && p[0] <= b);
  const lats = [], vels = [], accs = [];
  let over = 0, under = 0;

  for (let i = 1; i < jumps.length; i++) {
    const tj = jumps[i][0], p = jumps[i][1];
    const nextT = i + 1 < jumps.length ? jumps[i + 1][0] : dur;

    const pre = win(tj - 250, tj - 30);
    if (pre.length < 3) continue;
    const base = medianOf(pre.map((q) => q[1]));
    const A = p - base;
    if (Math.abs(A) < 0.3) continue;

    // độ trễ: lần đầu mắt đi được 30% quãng đường
    const resp = win(tj + 80, Math.min(tj + 700, nextT - 100));
    const hit = resp.find((q) => (q[1] - base) / A >= 0.3);
    if (!hit) continue;
    const latency = hit[0] - tj;

    // tốc độ đỉnh (đơn vị chuẩn hóa / giây)
    const seg = win(tj, tj + latency + 400);
    let vmax = 0;
    for (let k = 0; k + 2 < seg.length; k++) {
      const dt = seg[k + 2][0] - seg[k][0];
      if (dt >= 20) vmax = Math.max(vmax, Math.abs(seg[k + 2][1] - seg[k][1]) / (dt / 1000));
    }

    // vị trí cuối: độ chính xác, vượt quá, hụt
    const fin = win(Math.min(tj + 650, nextT - 250), nextT - 30);
    if (fin.length < 3) continue;
    const fv = medianOf(fin.map((q) => q[1]));
    const g = (fv - base) / A;

    lats.push(latency);
    vels.push(vmax);
    accs.push(Math.max(0, 1 - Math.abs(fv - p) / Math.abs(A)));
    if (g > 1.15) over++;
    else if (g < 0.85) under++;
  }

  const total = jumps.length - 1;
  if (lats.length < 3) return { ok: false };

  const avgLatency = Math.round(meanOf(lats));
  const accuracy = Math.round(meanOf(accs) * 100);
  const detRatio = det / frames;
  const quality =
    detRatio >= 0.9 && lats.length >= Math.ceil(total * 0.6)
      ? 'good'
      : detRatio >= 0.7 && lats.length >= Math.ceil(total * 0.35)
      ? 'fair'
      : 'poor';

  // đồ thị: mắt vs vị trí chấm (bậc thang)
  const tgAt = (t) => {
    let v = 0;
    for (const j of jumps) {
      if (j[0] <= t) v = j[1];
      else break;
    }
    return v;
  };
  const trace = { tg: [], e: [] };
  let k = 0;
  for (let i = 0; i < 100; i++) {
    const t = (i * dur) / 99;
    while (k < pts.length - 1 && pts[k + 1][0] <= t) k++;
    trace.tg.push(rr(tgAt(t)));
    trace.e.push(rr(pts[k][1]));
  }

  return {
    ok: true,
    avgLatency,
    avgVelocity: rr(medianOf(vels)),
    accuracy,
    overshoot: over,
    undershoot: under,
    valid: lats.length,
    total,
    detRatio: rr(detRatio),
    quality,
    flags: { lat: flagLat(avgLatency), acc: flagAcc(accuracy) },
    durationMs: dur,
    trace,
  };
}
// ===== Anti-Saccade =====
export const ACFG = { amp: 0.8, trials: 12, centerMin: 1200, centerMax: 1800, cueDur: 1000 };

// Ngưỡng minh họa (FR-24), theo nhóm tham chiếu đang chọn
const ERR = { adult: [25, 45], senior: [35, 55], child: [35, 55] };
const flagErr = (e) => {
  const [a, b] = ERR[currentProfile] || ERR.adult;
  return e <= a ? 'green' : e <= b ? 'yellow' : 'red';
};
const flagALat = (ms) => (ms <= 450 ? 'green' : ms <= 600 ? 'yellow' : 'red');

export function analyzeAnti({ calib, samples, cues, cueDur, dur, frames, det }) {
  const span = calib.hR - calib.hL;
  if (!span || !frames || !cues || cues.length < 5) return { ok: false };

  const pts = samples
    .filter((s) => s[1] !== null)
    .map((s) => [s[0], (2 * (s[1] - calib.hL)) / span - 1]);
  if (pts.length < 100) return { ok: false };

  const win = (a, b) => pts.filter((p) => p[0] >= a && p[0] <= b);
  const TH = 0.25;
  let correct = 0, errors = 0, none = 0;
  const lats = [], clats = [];

  cues.forEach((c, i) => {
    const tc = c[0];
    const s = c[1] > 0 ? 1 : -1;
    const next = i + 1 < cues.length ? cues[i + 1][0] : dur;
    const pre = win(tc - 250, tc - 30);
    if (pre.length < 3) { none++; return; }
    const base = medianOf(pre.map((q) => q[1]));
    const resp = win(tc + 80, Math.min(tc + cueDur + 400, next - 100));
    const first = resp.find((q) => Math.abs(q[1] - base) >= TH);
    if (!first) { none++; return; }
    const dir = Math.sign(first[1] - base);
    if (dir === -s) {
      correct++;
      lats.push(first[0] - tc);
    } else {
      errors++;
      const fix = resp.find((q) => q[0] > first[0] && (q[1] - base) * -s >= TH);
      if (fix) clats.push(fix[0] - first[0]);
    }
  });

  const valid = correct + errors;
  const total = cues.length;
  if (valid < 3) return { ok: false };

  const correctPct = Math.round((correct / valid) * 100);
  const errorRate = 100 - correctPct;
  const avgLatency = lats.length ? Math.round(meanOf(lats)) : null;
  const avgCorrection = clats.length ? Math.round(meanOf(clats)) : null;
  const detRatio = det / frames;
  const quality =
    detRatio >= 0.9 && valid >= Math.ceil(total * 0.6)
      ? 'good'
      : detRatio >= 0.7 && valid >= Math.ceil(total * 0.35)
      ? 'fair'
      : 'poor';

  // đồ thị: mắt vs hướng ĐÚNG (đối diện chấm đỏ)
  const tgAt = (t) => {
    for (const c of cues) if (t >= c[0] && t < c[0] + cueDur) return -c[1];
    return 0;
  };
  const trace = { tg: [], e: [] };
  let k = 0;
  for (let i = 0; i < 100; i++) {
    const t = (i * dur) / 99;
    while (k < pts.length - 1 && pts[k + 1][0] <= t) k++;
    trace.tg.push(rr(tgAt(t)));
    trace.e.push(rr(pts[k][1]));
  }

  return {
    ok: true,
    correctPct,
    errorRate,
    correct,
    errors,
    noResponse: none,
    avgLatency,
    avgCorrection,
    valid,
    total,
    detRatio: rr(detRatio),
    quality,
    flags: { err: flagErr(errorRate), lat: avgLatency === null ? null : flagALat(avgLatency) },
    durationMs: dur,
    trace,
  };
}