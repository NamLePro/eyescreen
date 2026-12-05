const AL = { dMin: 0.18, dMax: 0.38, roll: 8, yaw: 0.14, c: 0.17, lumMin: 60, lumMax: 215 };

const T = {
  vi: {
    title: 'Căn chỉnh khuôn mặt', hold: 'Đạt! Giữ nguyên...', skip: 'Bỏ qua',
    face: 'Thấy khuôn mặt', noFace: 'Đưa mặt vào khung', size: 'Khoảng cách', closer: 'Đưa máy lại gần hơn', farther: 'Đưa máy ra xa hơn',
    center: 'Mặt ở giữa khung', centerHint: 'Căn mặt vào giữa oval', roll: 'Đầu thẳng', rollHint: 'Đừng nghiêng đầu',
    yaw: 'Nhìn thẳng vào máy', yawHint: 'Quay mặt thẳng vào máy', light: 'Ánh sáng', dark: 'Quá tối, cần thêm sáng', bright: 'Quá sáng hoặc ngược sáng',
  },
  en: {
    title: 'Align the face', hold: 'Good! Hold still...', skip: 'Skip',
    face: 'Face detected', noFace: 'Bring your face into view', size: 'Distance', closer: 'Move the phone closer', farther: 'Move the phone farther',
    center: 'Face centred', centerHint: 'Centre the face in the oval', roll: 'Head level', rollHint: 'Do not tilt the head',
    yaw: 'Facing the camera', yawHint: 'Face the camera straight on', light: 'Lighting', dark: 'Too dark, add light', bright: 'Too bright or backlit',
  },
};

export const KIT_CSS = `
#ov{position:fixed;transform:scaleX(-1);pointer-events:none}
#align{display:none;position:fixed;left:0;right:0;top:0;bottom:0;pointer-events:none}
#oval{position:fixed;border:3px dashed #fff;border-radius:50%}
#aTitle{position:fixed;top:7%;left:0;right:0;text-align:center;font-size:22px;font-weight:bold}
#aList{position:fixed;left:8vw;right:8vw;font-size:16px;line-height:1.7}
#aSkip{pointer-events:auto;position:fixed;left:50%;transform:translateX(-50%);bottom:84px;font-size:14px;padding:6px 14px}
#hud{position:fixed;left:10px;bottom:90px;font:12px/1.5 monospace;color:#9f9;background:rgba(0,0,0,.55);padding:6px 8px;border-radius:6px;white-space:pre}
body.al #hud{display:none}
`;

function kitHtml(html) {
  return (
    (html.includes('id="ov"') ? '' : '<canvas id="ov" width="320" height="240"></canvas>') +
    '<div id="align"><div id="aTitle"></div><div id="oval"></div><div id="aList"></div><button id="aSkip"></button></div><div id="hud"></div>'
  );
}

function kitJs(lang) {
  const K = T[lang] || T.vi;
  return `
const KIT = ${JSON.stringify(K)};
const AL = ${JSON.stringify(AL)};
const ovc = document.getElementById('ov');
const octx2 = ovc.getContext('2d');
let lastRes = null, fpsCount = 0, fpsT0 = performance.now(), fpsVal = 0, lum = 0, lumT = 0, hudT = 0, layKey = '';
const lc = document.createElement('canvas'); lc.width = 32; lc.height = 24;
const lctx = lc.getContext('2d', { willReadFrequently: true });
const RE = [33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246];
const LE = [362,382,381,380,374,373,390,249,263,466,388,387,386,385,384,398];

function measureLum() {
  const now = performance.now();
  if (now - lumT < 400 || !v || !v.videoWidth) return;
  lumT = now;
  lctx.drawImage(v, 0, 0, 32, 24);
  const d = lctx.getImageData(0, 0, 32, 24).data;
  let s = 0;
  for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  lum = s / (d.length / 4);
}

function faceStats() {
  if (!lastRes || !lastRes.faceLandmarks || !lastRes.faceLandmarks.length || !v || !v.videoWidth) return null;
  const l = lastRes.faceLandmarks[0];
  const W = v.videoWidth, H = v.videoHeight;
  const ex = (l[263].x - l[33].x) * W, ey = (l[263].y - l[33].y) * H;
  const dist = Math.sqrt(ex * ex + ey * ey) / W;
  const roll = Math.atan2(ey, ex) * 180 / Math.PI;
  const mx = (l[33].x + l[263].x) / 2;
  const yaw = (l[1].x - mx) / (Math.abs(l[263].x - l[33].x) || 1);
  return { dist: dist, roll: roll, yaw: yaw, cx: l[1].x, cy: l[1].y };
}

function kitLayout() {
  if (!v || !v.videoWidth) return;
  const big = document.body.classList.contains('al');
  const key = big + '|' + v.videoWidth + 'x' + v.videoHeight + '|' + window.innerWidth + 'x' + window.innerHeight;
  if (key === layKey) return;
  layKey = key;
  const ar = v.videoHeight / v.videoWidth;
  const iw = window.innerWidth, ih = window.innerHeight;
  const w = big ? Math.min(iw * 0.62, (ih * 0.46) / ar) : 150;
  const h = w * ar;
  [v, ovc].forEach(function (el) {
    el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.objectFit = 'fill'; el.style.opacity = '1';
    if (big) { el.style.left = ((iw - w) / 2) + 'px'; el.style.right = 'auto'; el.style.top = (ih * 0.14) + 'px'; el.style.bottom = 'auto'; }
    else { el.style.left = 'auto'; el.style.right = '10px'; el.style.top = 'auto'; el.style.bottom = '90px'; }
  });
  ovc.width = Math.round(w * 2); ovc.height = Math.round(h * 2);
  if (big) {
    const ow = w * 0.6, oh = h * 0.7;
    const o = document.getElementById('oval');
    o.style.width = ow + 'px'; o.style.height = oh + 'px';
    o.style.left = ((iw - ow) / 2) + 'px'; o.style.top = (ih * 0.14 + (h - oh) / 2) + 'px';
    document.getElementById('aList').style.top = (ih * 0.14 + h + 12) + 'px';
  }
}

function poly(l, idxs, col) {
  octx2.strokeStyle = col; octx2.lineWidth = 2; octx2.beginPath();
  idxs.forEach(function (i, k) {
    const x = l[i].x * ovc.width, y = l[i].y * ovc.height;
    if (k) octx2.lineTo(x, y); else octx2.moveTo(x, y);
  });
  octx2.closePath(); octx2.stroke();
}

function drawEyes(res) {
  octx2.clearRect(0, 0, ovc.width, ovc.height);
  if (!res || !res.faceLandmarks || !res.faceLandmarks.length) return;
  const l = res.faceLandmarks[0];
  poly(l, RE, '#34c759'); poly(l, LE, '#34c759');
  [[468, [469, 470, 471, 472]], [473, [474, 475, 476, 477]]].forEach(function (a) {
    const c = l[a[0]];
    let r = 0;
    a[1].forEach(function (i) {
      const dx = (l[i].x - c.x) * ovc.width, dy = (l[i].y - c.y) * ovc.height;
      r = Math.max(r, Math.sqrt(dx * dx + dy * dy));
    });
    octx2.strokeStyle = '#00e5ff'; octx2.lineWidth = 2;
    octx2.beginPath(); octx2.arc(c.x * ovc.width, c.y * ovc.height, r || 5, 0, 6.283); octx2.stroke();
    octx2.fillStyle = '#ff3b30';
    octx2.beginPath(); octx2.arc(c.x * ovc.width, c.y * ovc.height, 3, 0, 6.283); octx2.fill();
  });
}

function renderHud(h) {
  const s = faceStats();
  const det = recent.length ? Math.round(100 * recent.reduce(function (a, b) { return a + b; }, 0) / recent.length) : 0;
  let pos = '--';
  if (h !== null && hR !== hL) pos = (2 * (h - hL) / (hR - hL) - 1).toFixed(2);
  const t = phase === 'run' && runStart ? ((performance.now() - runStart) / 1000).toFixed(1) + 's' : '-';
  document.getElementById('hud').textContent =
    'fps ' + fpsVal.toFixed(0) + '  detect ' + det + '%\\n' +
    'eye H ' + pos + '  light ' + lum.toFixed(0) + '\\n' +
    'roll ' + (s ? s.roll.toFixed(0) : '--') + '  yaw ' + (s ? s.yaw.toFixed(2) : '--') + '\\n' +
    't ' + t;
}

function kitFrame(res, h) {
  lastRes = res;
  fpsCount++;
  const now = performance.now();
  if (now - fpsT0 >= 1000) { fpsVal = fpsCount * 1000 / (now - fpsT0); fpsCount = 0; fpsT0 = now; }
  measureLum();
  kitLayout();
  drawEyes(res);
  if (now - hudT > 250) { hudT = now; renderHud(h); }
}

async function alignFace() {
  const al = document.getElementById('align');
  document.body.classList.add('al');
  al.style.display = 'block';
  layKey = '';
  kitLayout();
  $('dot').style.display = 'none';
  $('msg').textContent = '';
  $('aTitle').textContent = KIT.title;
  $('aSkip').textContent = KIT.skip;
  let skip = false;
  $('aSkip').onclick = function () { skip = true; };
  let okSince = 0;
  while (!cancelled && !skip) {
    const s = faceStats();
    const rows = [[KIT.face, !!s, KIT.noFace]];
    if (s) {
      rows.push([KIT.size, s.dist >= AL.dMin && s.dist <= AL.dMax, s.dist < AL.dMin ? KIT.closer : KIT.farther]);
      rows.push([KIT.center, Math.abs(s.cx - 0.5) <= AL.c && Math.abs(s.cy - 0.5) <= AL.c, KIT.centerHint]);
      rows.push([KIT.roll, Math.abs(s.roll) <= AL.roll, KIT.rollHint]);
      rows.push([KIT.yaw, Math.abs(s.yaw) <= AL.yaw, KIT.yawHint]);
    }
    rows.push([KIT.light, lum >= AL.lumMin && lum <= AL.lumMax, lum < AL.lumMin ? KIT.dark : KIT.bright]);
    const ok = rows.every(function (r) { return r[1]; });
    $('aList').innerHTML = rows.map(function (r) {
      return (r[1] ? '✅ ' : '❌ ') + r[0] + (r[1] ? '' : ' — <span style="color:#ffcc00">' + r[2] + '</span>');
    }).join('<br>');
    $('aTitle').textContent = ok ? KIT.hold : KIT.title;
    document.getElementById('oval').style.borderColor = ok ? '#34c759' : '#ffffff';
    if (ok) {
      if (!okSince) okSince = performance.now();
      if (performance.now() - okSince > 1500) break;
    } else okSince = 0;
    await sleep(100);
  }
  al.style.display = 'none';
  document.body.classList.remove('al');
  $('dot').style.display = 'block';
  layKey = '';
  kitLayout();
}
`;
}

// Gắn bộ căn mặt + overlay + bảng thông số vào HTML của bài test
export function withKit(html, lang) {
  const rep = (src, needle, text) => (src.includes(needle) ? src.replace(needle, () => text) : src);
  let out = html;
  out = rep(out, '</style></head>', KIT_CSS + '</style></head>');
  out = rep(out, '<div id="bar">', kitHtml(out) + '<div id="bar">');
  out = rep(out, 'function step() {', kitJs(lang) + '\nfunction step() {');
  out = rep(out, 'recent.push(h === null ? 0 : 1);', 'kitFrame(res, h);\n    recent.push(h === null ? 0 : 1);');
  const marker = 'const P = [-1, 1, 0, -0.5, 0.5];';
  if (out.includes(marker)) {
    out = rep(out, marker, 'await alignFace();\n    if (cancelled) return;\n    ' + marker);
  } else {
    out = rep(out, 'const a = await calibrate(-1);', 'await alignFace();\n    if (cancelled) return;\n    const a = await calibrate(-1);');
  }
  return out;
}