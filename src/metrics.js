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
const flagGain = (g) => (g >= 0.8 && g <= 1.2 ? 'green' : g >= 0.6 && g <= 1.4 ? 'yellow' : 'red');
const flagSacc = (s) => (s <= 4 ? 'green' : s <= 8 ? 'yellow' : 'red');

export function analyze({ calib, samples, frames, det }) {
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