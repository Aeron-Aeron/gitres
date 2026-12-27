// One cloth, 996 threads. Each thread is a commit. The canvas sits behind the
// page and the threads move between the places marked with data-cloth.
import commits from './commits.js';

const KERNEL = 'https://github.com/RubyxLabs/android_kernel_xiaomi_mt6877/commit/';
const N = commits.length, PARTS = 7;
const canvas = document.querySelector('#cloth'), c = canvas.getContext('2d');
const tip = document.querySelector('#tip');
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const spots = Object.fromEntries([...document.querySelectorAll('[data-cloth]')].map((e) => [e.dataset.cloth, e]));
const bars = [...document.querySelectorAll('[data-bar]')];
const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const ease = (t) => t * t * (3 - 2 * t);

// ---------- colours, one per part of the phone ----------
const LIGHT = ['#c3123c', '#f0a012', '#0b7f6e', '#e4568f', '#6a3fa8', '#f0642a', '#2b1a2b'];
const DARK = ['#ef3b5e', '#ffb938', '#1fae96', '#ff7fb0', '#a47be8', '#ff8450', '#efe3e6'];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const L = LIGHT.map(rgb), D = DARK.map(rgb);
let dark = root.dataset.theme === 'dark' ? 1 : 0;

// ---------- patterns ----------
// Each returns how far a crossing is from the middle of its motif. Crossings
// are ranked by that, and parts take their places from the middle outwards, so
// the amount of each colour is always the true share of commits.
const tri = (x, p) => Math.abs(((x % p) + p) % p - p / 2);
const PATTERNS = [
  (x, y, h) => tri(x, 18) * -1 + 9 + Math.abs(y - h / 2) * 1.05,
  (x, y, h) => tri(y + tri(x, 14), 12) * 2 + (tri(x, 14) < 1 ? -3 : 0),
  (x, y, h) => Math.min(9 - tri(x, 20) + Math.abs(y - h / 2) * 0.9, 3.2 + tri(x, 10) * 0.9 + Math.min(y, h - y) * 1.9),
  (x, y, h) => Math.max(tri(x, 16), Math.abs(y - h / 2)) % 5 * 2 + tri(x, 16) * 0.35,
];
const RANK = [5, 4, 3, 2, 1, 0, 6]; // smallest part sits in the middle
const byPart = Array.from({ length: PARTS }, (_, p) => commits.flatMap((k, i) => (k[1] === p ? [i] : [])));

function weave(which, w, h) {
  const u = Math.sqrt(w * h / N);
  const cols = Math.max(1, Math.ceil(w / u)), size = w / cols, rows = Math.ceil(N / cols);
  const cells = [], loose = cols * rows - N;
  const gaps = new Set(Array.from({ length: loose }, (_, i) => Math.floor((i + 0.5) * cols / loose)));
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (y || !gaps.has(x)) cells.push([x, y]);
  const f = PATTERNS[which], mid = (cols - 1) / 2;
  const order = cells.map(([x, y], i) => [f(x - mid, y, rows - 1), Math.abs(x - mid) * 0.0001 + y * 0.01, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const at = new Array(N);
  let n = 0;
  for (const p of RANK) for (const i of byPart[p]) at[i] = cells[order[n++][2]];
  return { at, size, height: rows * size };
}

// ---------- layout ----------
// Every stage gives each thread an x, a y and a size, in page coordinates.
const S = ['hero', 'parts', 'table', 'end'].map(() => ({ x: new Float32Array(N), y: new Float32Array(N), s: new Float32Array(N) }));
let W = 0, H = 0, pattern = 0;
const from = { x: new Float32Array(N), y: new Float32Array(N), t: 1 };
const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; };

function put(stage, which, el) {
  const b = box(el), v = weave(which, b.w, b.h);
  const top = b.y + b.h - v.height;
  v.at.forEach(([x, y], i) => { stage.x[i] = b.x + (x + 0.5) * v.size; stage.y[i] = top + (y + 0.5) * v.size; stage.s[i] = v.size; });
}
function layout() {
  W = innerWidth; H = innerHeight;
  // Bars: one size of thread for all of them, so lengths can be compared.
  const bw = bars[0].clientWidth, unit = bw / Math.max(24, Math.round(bw / 15));
  const cols = Math.round(bw / unit);
  bars.forEach((e, p) => { e.style.height = `${Math.ceil(byPart[p].length / cols) * unit}px`; });
  // The database table: rows in the order they were written.
  const tb = spots.table, tw = tb.clientWidth, tc = Math.max(28, Math.round(tw / 19.5)), tu = tw / tc;
  tb.style.height = `${Math.ceil(N / tc) * tu}px`;

  put(S[0], pattern, spots.hero);
  bars.forEach((e, p) => {
    const b = box(e);
    byPart[p].forEach((i, n) => { S[1].x[i] = b.x + (n % cols + 0.5) * unit; S[1].y[i] = b.y + (Math.floor(n / cols) + 0.5) * unit; S[1].s[i] = unit; });
  });
  const b = box(tb);
  for (let i = 0; i < N; i++) { S[2].x[i] = b.x + (i % tc + 0.5) * tu; S[2].y[i] = b.y + (Math.floor(i / tc) + 0.5) * tu; S[2].s[i] = tu; }
  put(S[3], (pattern + 2) % PATTERNS.length, spots.end);

  const dpr = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  wake();
}

// ---------- the table's light, driven by the query demo ----------
const lit = new Float32Array(N).fill(1), litTo = new Float32Array(N).fill(1);
export function light(fn) { for (let i = 0; i < N; i++) litTo[i] = fn(i); wake(); }

// ---------- frame ----------
const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N);
const dx = new Float32Array(N), dy = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N);
const late = Float32Array.from({ length: N }, (_, i) => ((i * 7919) % 997) / 997);
const ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, over: false };
let hover = -1, raf = 0, last = 0, intro = calm.matches ? 1 : 0;

function frame(now) {
  raf = 0;
  const dt = Math.min((now - last) / 16.7 || 1, 3); last = now;
  let busy = false;
  if (intro < 1) { intro = Math.min(1, intro + dt / 85); busy = true; }
  if (from.t < 1) { from.t = calm.matches ? 1 : Math.min(1, from.t + dt / 70); busy = true; }
  const want = root.dataset.theme === 'dark' ? 1 : 0;
  if (dark !== want) { dark = calm.matches ? want : clamp(dark + Math.sign(want - dark) * dt / 27); busy = true; }
  const dk = ease(dark), sy = scrollY, left = root.scrollHeight - H - sy;
  const col = L.map((a, p) => a.map((v, j) => Math.round(v + (D[p][j] - v) * dk)).join());
  c.clearRect(0, 0, W, H);

  hover = -1;
  let best = 1e9;
  for (let i = 0; i < N; i++) {
    let x = S[0].x[i], y = S[0].y[i] - sy, s = S[0].s[i], turn = 0, inTable = 0, air = 0;
    if (from.t < 1) {
      const t = ease(clamp(from.t * 1.5 - late[i] * 0.5));
      x = from.x[i] + (x - from.x[i]) * t; y = from.y[i] - sy + (S[0].y[i] - from.y[i]) * t;
      turn += Math.sin(t * Math.PI) * 0.8;
    }
    // A thread leaves for its next place as that place scrolls into view.
    for (let k = 1; k < 4; k++) {
      const ty = S[k].y[i] - sy;
      // The last weave has nothing below it, so it goes by the scroll that is left.
      const t0 = k < 3 ? clamp((H * (1.02 + late[i] * 0.16) - ty) / (H * 0.36)) : clamp((1 - left / (H * 0.55)) * 1.45 - late[i] * 0.4);
      if (!t0) break;
      const t = calm.matches ? 1 : ease(t0), yy = Math.max(y, -H * 0.25);
      x += (S[k].x[i] - x) * t + Math.sin(t * Math.PI) * (late[i] - 0.5) * W * 0.12;
      y = t === 1 ? ty : yy + (ty - yy) * t;
      s += (S[k].s[i] - s) * t;
      turn += Math.sin(t * Math.PI) * (late[i] - 0.5) * 5;
      // Faint while in the air, so the words underneath stay readable.
      air = Math.sqrt(Math.sin(t * Math.PI)) * (k === 1 ? 0.62 : 0.8);
      inTable = k === 2 ? t : k === 3 ? inTable * (1 - t) : 0;
    }
    if (intro < 1) {
      const t = ease(clamp(intro * 1.9 - 0.9 * (S[0].x[i] / W * 0.7 + late[i] * 0.3)));
      y -= (1 - t) * H * 0.5 * (0.4 + late[i]); s *= t;
    }
    // Brushing the cloth drags nearby threads, which then spring back.
    if (!calm.matches) {
      const ax = x - ptr.x, ay = y - ptr.y, q = ax * ax + ay * ay, R = 95;
      if (q < R * R && (ptr.vx || ptr.vy)) { const f = (1 - Math.sqrt(q) / R) * 0.16 * dt; vx[i] += ptr.vx * f; vy[i] += ptr.vy * f; }
      if (dx[i] || dy[i] || vx[i] || vy[i]) {
        vx[i] = (vx[i] - dx[i] * 0.06 * dt) * Math.pow(0.86, dt); vy[i] = (vy[i] - dy[i] * 0.06 * dt) * Math.pow(0.86, dt);
        dx[i] += vx[i] * dt; dy[i] += vy[i] * dt;
        if (Math.abs(dx[i]) + Math.abs(dy[i]) + Math.abs(vx[i]) + Math.abs(vy[i]) < 0.05) dx[i] = dy[i] = vx[i] = vy[i] = 0; else busy = true;
      }
    }
    X[i] = x; Y[i] = y; Z[i] = s;
    if (ptr.over && Math.abs(x - ptr.x) < s / 2 && Math.abs(y - ptr.y) < s / 2) { const q = Math.abs(x - ptr.x) + Math.abs(y - ptr.y); if (q < best) { best = q; hover = i; } }

    const gap = lit[i] + (litTo[i] - lit[i]) * (calm.matches ? 1 : Math.min(1, 0.22 * dt));
    if (Math.abs(gap - litTo[i]) > 0.004) { lit[i] = gap; busy = true; } else lit[i] = litTo[i];
    if (y < -s * 2 || y > H + s * 2) continue;
    draw(i, x + dx[i], y + dy[i], s, turn + (dx[i] + dy[i]) * 0.012, col[commits[i][1]], (1 + (lit[i] - 1) * inTable) * (1 - air));
  }
  ptr.vx *= 0.7; ptr.vy *= 0.7;
  if (Math.abs(ptr.vx) + Math.abs(ptr.vy) < 0.1) ptr.vx = ptr.vy = 0; else busy = true;
  if (hover >= 0) draw(hover, X[hover] + dx[hover], Y[hover] + dy[hover], Z[hover] * 1.7, 0, col[commits[hover][1]], 1);
  showTip();
  if (busy) wake();
}
// Threads cross over and under, so neighbours run in different directions.
function draw(i, x, y, s, turn, color, alpha) {
  if (s < 0.5) return;
  c.globalAlpha = alpha;
  c.fillStyle = `rgb(${color})`;
  const cs = Math.cos(turn), sn = Math.sin(turn), dpr = canvas.width / W;
  c.setTransform(dpr * cs, dpr * sn, -dpr * sn, dpr * cs, dpr * x, dpr * y);
  const g = Math.max(0.8, s * 0.09), a = s - g;
  if (s < 11) c.fillRect(-a / 2, -a / 2, a, a);
  else {
    const n = 3, w = (a - g * 0.7 * (n - 1)) / n;
    for (let k = 0; k < n; k++) {
      const o = -a / 2 + k * (w + g * 0.7);
      if (weft(i)) c.fillRect(-a / 2, o, a, w); else c.fillRect(o, -a / 2, w, a);
    }
  }
  c.globalAlpha = 1;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
}
const weft = (i) => commits[i][1] % 2 === 0;
export const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

// ---------- reading a commit ----------
let shown = -1, pinned = -1;
function showTip() {
  const i = hover >= 0 ? hover : pinned;
  document.body.style.cursor = hover >= 0 ? 'pointer' : '';
  if (i < 0) { if (shown >= 0) { tip.classList.remove('on'); shown = -1; } return; }
  if (i !== shown) { shown = i; tip.href = KERNEL + commits[i][0]; tip.textContent = commits[i][2]; }
  const w = tip.offsetWidth, h = tip.offsetHeight, up = Y[i] - h - Z[i] * 1.2;
  tip.style.transform = `translate(${clamp(X[i] - w / 2, 12, W - w - 12)}px,${up > 8 ? up : Y[i] + Z[i] * 1.2}px)`;
  tip.classList.add('on');
}
const busyEl = (e) => e.target.closest?.('a, button, input, label, summary, pre');
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && ptr.x > -999) { ptr.vx = clamp(e.clientX - ptr.x, -60, 60); ptr.vy = clamp(e.clientY - ptr.y, -60, 60); }
  ptr.x = e.clientX; ptr.y = e.clientY; ptr.over = e.pointerType === 'mouse' && !busyEl(e); wake();
}, { passive: true });
document.addEventListener('pointerleave', () => { ptr.over = false; ptr.x = ptr.y = -1e4; wake(); });
addEventListener('click', (e) => {
  if (busyEl(e)) return;
  let hit = -1;
  for (let i = 0; i < N; i++) if (Math.abs(X[i] - e.clientX) < Z[i] / 2 + 1 && Math.abs(Y[i] - e.clientY) < Z[i] / 2 + 1) hit = i;
  if (hit < 0) { pinned = -1; wake(); return; }
  if (ptr.over) { hover = hit; showTip(); tip.click(); return; }
  // On touch, the first tap reads the commit and the label itself is the link.
  pinned = hit;
  if (!calm.matches) for (let i = 0; i < N; i++) {
    const ax = X[i] - e.clientX, ay = Y[i] - e.clientY, q = Math.hypot(ax, ay) || 1;
    if (q < 130) { vx[i] += ax / q * (1 - q / 130) * 7; vy[i] += ay / q * (1 - q / 130) * 7; }
  }
  wake();
});

document.querySelector('#reweave').addEventListener('click', () => {
  from.x.set(S[0].x); from.y.set(S[0].y); from.t = 0;
  pattern = (pattern + 1) % PATTERNS.length;
  layout();
});

addEventListener('scroll', () => { pinned = -1; ptr.over = false; wake(); }, { passive: true });
new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
new ResizeObserver(layout).observe(document.body);
addEventListener('resize', layout);
document.fonts.ready.then(layout);
layout();
root.classList.add('woven');
