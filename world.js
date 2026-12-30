// Strecke berechnen (Verlauf, Ideallinie, Tempo) und die 3D-Welt darum bauen
const GFX = { q: 2 }; let SKY = null;
let G0 = 20, GV = .0046, GMAX = 52;           // Querbeschleunigung: Grundhaftung, Abtrieb, Obergrenze
let BR0 = 16, BRV = .0038, BRMAX = 48;        // Bremsen
let PWR = 880, DRAG = .00115;                   // Motorleistung je Masse, Luftwiderstand
let ACC = 15, VMAX = 92;                        // Traktion beim Anfahren, Höchsttempo
// Fahrzeugklassen: Physik, Maße (Kontaktbox, Abstand zur Mauer), Gänge
const VEH = {
  car:  { p: [20, .0046, 52, 16, .0038, 48, 880, .00115, 15, 92], lift: [5, .08], len: 5.2, wid: 1.9, wall: 1.05, out: 1.1, aid: 26, turn: 11, tyre: .36, tone: 1.5, gears: [0, 23, 34, 45, 56, 67, 78, 88, 104] },
  bike: { p: [15.5, .0003, 17.5, 11.5, .0006, 15.5, 830, .00083, 10.5, 98], lift: [3.6, .045], len: 2.1, wid: .8, wall: .5, out: .4, aid: 12, whee: { bal: .85, x: -.72, r: .32, ab: 3, m: 20 }, /* Wheelie: Kipppunkt in rad, Hinterachse, Mindesttempo, ab wie viel Metern er gemeldet wird */ turn: 9.5, tyre: .31, tone: 2.5, gears: [0, 31, 46, 60, 74, 87, 103] } };
let VE = VEH.car;
function setVeh(k) { VE = VEH[k]; [G0, GV, GMAX, BR0, BRV, BRMAX, PWR, DRAG, ACC, VMAX] = VE.p; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const SCENES = {
  park:    { sky: ['#3f86cf', '#cfe4ee'], ground: '#64873f', verge: '#769849', gravel: '#cdb88f', trees: ['laub', 1000], city: 0 },
  wald:    { sky: ['#4a8bc9', '#d5e5ea'], ground: '#54753a', verge: '#6f9145', gravel: '#c4b08a', trees: ['tanne', 2200], city: 0 },
  trocken: { sky: ['#3b84d2', '#e6e6d8'], ground: '#9a9456', verge: '#8c9a50', gravel: '#d2b98a', trees: ['laub', 700], city: 0 },
  duene:   { sky: ['#5b97cb', '#dde8ea'], ground: '#b7ab72', verge: '#96a35c', gravel: '#d9c79b', trees: ['laub', 300], city: 0 },
  wueste:  { sky: ['#4a86bd', '#eadfc6'], ground: '#c9ab78', verge: '#d0b483', gravel: '#b99d6d', trees: ['palme', 220], city: 0 },
  tropen:  { sky: ['#4a93c9', '#dcebe8'], ground: '#3f7d3a', verge: '#5b9a47', gravel: '#c9b48b', trees: ['palme', 1300], city: 0 },
  kueste:  { sky: ['#3c8fd6', '#d9ecf0'], ground: '#8c9f64', verge: '#7f9f5c', gravel: '#8b8f93', trees: ['palme', 500], city: 90 },
  ricard:  { sky: ['#2f7fd0', '#e4e9e2'], ground: '#8f8f58', verge: '#8a8d90', gravel: '#2f64b5', trees: ['laub', 900], city: 0 },
  stadt:   { sky: ['#4189cc', '#dfe7e6'], ground: '#8d8b84', verge: '#77787a', gravel: '#77787a', trees: ['laub', 260], city: 420, street: 1 }
};

function buildPath(def) {
  // Punkte per Catmull-Rom verbinden, gleichmäßig abtasten, auf offizielle Länge bringen
  const n0 = def.P.length / 2, px = i => def.P[((i + n0) % n0) * 2], pz = i => def.P[((i + n0) % n0) * 2 + 1];
  let raw = [];
  for (let i = 0; i < n0; i++) {
    const p = [0, 1, 2, 3].map(k => [px(i - 1 + k), pz(i - 1 + k)]), t = [0];
    for (let k = 1; k < 4; k++) t[k] = t[k - 1] + Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])) + 1e-4;
    const m = Math.max(2, Math.ceil(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / 2));
    for (let j = 0; j < m; j++) {
      const u = lerp(t[1], t[2], j / m), q = c => {
        const L = (a, b, ta, tb) => a + (b - a) * (u - ta) / (tb - ta);
        const a1 = L(p[0][c], p[1][c], t[0], t[1]), a2 = L(p[1][c], p[2][c], t[1], t[2]), a3 = L(p[2][c], p[3][c], t[2], t[3]);
        return L(L(a1, a2, t[0], t[2]), L(a2, a3, t[1], t[3]), t[1], t[2]);
      };
      raw.push([q(0), q(1)]);
    }
  }
  const resample = (R, N) => {
    const S = [0]; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = S[R.length], o = []; let j = 0;
    for (let i = 0; i < N; i++) { const s = L * i / N; while (S[j + 1] < s) j++; const f = (s - S[j]) / (S[j + 1] - S[j] || 1), a = R[j], b = R[(j + 1) % R.length]; o.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f)]); }
    return [o, L];
  };
  const N = Math.round(def.len / 4); let [pts] = resample(raw, N);
  for (let r = 0; r < 5; r++) pts = pts.map((p, i) => { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N]; return [p[0] * .5 + (a[0] + b[0]) * .25, p[1] * .5 + (a[1] + b[1]) * .25]; });
  let L; [pts, L] = resample(pts, N); const sc = def.len / L;
  const T = { def, N, ds: def.len / N, len: def.len, hw: def.b / 2 };
  for (const k of ['x', 'y', 'z', 'dx', 'dz', 'rx', 'rz', 'k', 'sl', 'wl', 'wr', 'll', 'lr', 'ln', 'lk', 'lv', 'br']) T[k] = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    T.x[i] = pts[i][0] * sc; T.z[i] = pts[i][1] * sc;
    const e = i / N * 100, a = Math.floor(e), f = e - a; T.y[i] = lerp(def.E[a], def.E[(a + 1) % 100], f);
  }
  const W = i => (i % N + N) % N; T.W = W;
  const blur = (A, r, n = 1) => { while (n--) { const c = A.slice(); for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += c[W(i + j)]; A[i] = s / (2 * r + 1); } } };
  T.blur = blur; blur(T.y, 8, 2);
  // Überführung (Suzuka): später befahrener Teil läuft oben
  T.cross = null;
  if (def.bridge) {
    let best = 9;
    for (let i = 0; i < N; i++) for (let j = i + 80; j < N - 80; j++) { const d = Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j]); if (d < best) { best = d; T.cross = [i, j]; } }
    if (T.cross) { const [a, b] = T.cross, lift = Math.max(0, 7.5 - (T.y[b] - T.y[a])); for (let j = -55; j <= 55; j++) T.y[W(b + j)] += lift * smooth(1.25 * (1 - Math.abs(j) / 55)); }
  }
  for (let i = 0; i < N; i++) {
    const a = W(i - 1), b = W(i + 1), dx = T.x[b] - T.x[a], dz = T.z[b] - T.z[a], l = Math.hypot(dx, dz);
    T.dx[i] = dx / l; T.dz[i] = dz / l; T.rx[i] = -dz / l; T.rz[i] = dx / l; T.sl[i] = (T.y[b] - T.y[a]) / (2 * T.ds);
  }
  for (let i = 0; i < N; i++) { const a = W(i - 1), b = W(i + 1); T.k[i] = Math.asin(clamp(T.dx[a] * T.dz[b] - T.dz[a] * T.dx[b], -1, 1)) / (2 * T.ds); }
  blur(T.k, 1);
  // Raster für schnelle Abstandsabfragen
  const C = 40, H = new Map(), key = (a, b) => a * 4096 + b;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < N; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); }
  T.box = [x0, x1, z0, z1];
  for (let i = 0; i < N; i++) { const q = key(Math.floor((T.x[i] - x0) / C) + 50, Math.floor((T.z[i] - z0) / C) + 50); H.has(q) ? H.get(q).push(i) : H.set(q, [i]); }
  T.near = (x, z, fn) => { const a = Math.floor((x - x0) / C) + 50, b = Math.floor((z - z0) / C) + 50; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = H.get(key(a + i, b + j)); if (l) for (const k of l) fn(k, Math.hypot(T.x[k] - x, T.z[k] - z)); } };
  T.dist = (x, z) => { let m = 40; T.near(x, z, (k, d) => { if (d < m) m = d; }); return m; };
  // Platz neben der Strecke bis zur Mitte zum nächsten Streckenteil
  const street = !!SCENES[def.sz].street, hw = T.hw;
  if (T.cross) for (const c of T.cross) for (let j = -6; j <= 6; j++) T.br[W(c + j)] = c === T.cross[1] ? 2 : 1;
  for (let i = 0; i < N; i++) for (const sd of [-1, 1]) {
    let d = hw + .5;
    for (; d < 38; d += 1.5) { const x = T.x[i] + T.rx[i] * sd * d, z = T.z[i] + T.rz[i] * sd * d; let m = 99; T.near(x, z, (k, q) => { if (q < m && (!T.cross || Math.abs(T.y[k] - T.y[i]) < 4)) m = q; }); if (m < d - .8) break; }
    (sd < 0 ? T.ll : T.lr)[i] = d;
  }
  for (const [w, l, sd] of [[T.wl, T.ll, -1], [T.wr, T.lr, 1]]) {
    for (let i = 0; i < N; i++) {
      let c = 0; for (let j = -12; j <= 6; j++) c = Math.max(c, -sd * T.k[W(i + j)]);
      let want = street ? 1.4 + Math.min(4, c * 160) : 8 + Math.min(15, c * 900);
      if (T.br[i] === 2) want = 1; if (T.br[i] === 1) want = 2;
      if (def.tunnel && inTunnel(T, i)) want = 1;
      w[i] = Math.max(.7, Math.min(want, (l[i] - hw) * .8));
    }
    const c = w.slice(); for (let i = 0; i < N; i++) { let m = 99; for (let j = -4; j <= 4; j++) m = Math.min(m, c[W(i + j)]); w[i] = m; } blur(w, 4);
  }
  // Ideallinie: Biegung minimieren, von grob nach fein
  const o = T.ln, lim = hw - 1.35, X = i => T.x[i] + T.rx[i] * o[i], Z = i => T.z[i] + T.rz[i] * o[i];
  for (const [s, it] of [[24, 60], [12, 80], [6, 100], [3, 100], [2, 80], [1, 40]]) for (let r = 0; r < it; r++) for (let i = 0; i < N; i++) {
    const a = W(i - 2 * s), b = W(i - s), c = W(i + s), d = W(i + 2 * s);
    const g = (X(a) - 4 * X(b) + 6 * X(i) - 4 * X(c) + X(d)) * T.rx[i] + (Z(a) - 4 * Z(b) + 6 * Z(i) - 4 * Z(c) + Z(d)) * T.rz[i];
    o[i] = clamp(o[i] - g / 6, -lim, lim);
  }
  blur(o, 2);
  for (let i = 0; i < N; i++) { const s = 2, a = W(i - s), c = W(i + s), ax = X(i) - X(a), az = Z(i) - Z(a), bx = X(c) - X(i), bz = Z(c) - Z(i); T.lk[i] = Math.asin(clamp((ax * bz - az * bx) / (Math.hypot(ax, az) * Math.hypot(bx, bz)), -1, 1)) / (s * T.ds); }
  blur(T.lk, 1);
  profile(T, 1); return T;
}
const inTunnel = (T, i) => { const s = i * T.ds; return s > 1530 && s < 1900; };
const latMax = v => Math.min(GMAX, G0 + GV * v * v);
// Zieltempo je Streckenpunkt bei Haftung g
function profile(T, g) {
  const { N, W, ds } = T, v = T.lv;
  for (let i = 0; i < N; i++) { const k = Math.abs(T.lk[i]) + 1e-5, q = k / g - GV; v[i] = Math.min(VMAX, Math.sqrt(Math.min(q > 0 ? G0 / q : 1e6, GMAX * g / k))) * .97; }
  for (let i = 2 * N; i--;) { const a = W(i), b = W(i + 1), m = v[b]; v[a] = Math.min(v[a], Math.sqrt(m * m + 2 * ds * .82 * g * Math.min(BRMAX, BR0 + BRV * m * m))); }
  T.brakeV = v.slice();                          // nur Kurven + Bremspunkte (für Hilfen)
  for (let i = 0; i < 2 * N; i++) { const a = W(i), b = W(i + 1), m = v[a]; v[b] = Math.min(v[b], Math.sqrt(m * m + 2 * ds * Math.max(.2, Math.min(ACC * g, PWR / Math.max(m, 1)) - DRAG * m * m - (VE.roll || 0) - T.sl[a] * 9.8))); }
  // Langsame Fahrzeuge: kein Mindestantrieb, bergauf wird es zäh, bergab rollt es
  if (VE.lang) { v.set ? v.set(T.brakeV) : T.brakeV.forEach((q, i) => v[i] = q); for (let i = 0; i < N; i++) v[i] = Math.min(v[i], VE.ki); for (let i = 0; i < 2 * N; i++) { const a = W(i), b = W(i + 1), m = v[a]; v[b] = Math.min(v[b], Math.sqrt(Math.max(2.2, m * m + 2 * ds * (Math.min(ACC * g, PWR / Math.max(m, 1)) - DRAG * m * m - VE.roll - T.sl[a] * 9.8)))); } }
  let t = 0; for (let i = 0; i < N; i++) t += ds / v[i]; T.ideal = t;
}
// Punkt neben der Strecke: s in Metern, n seitlich (rechts positiv)
function at(T, s, n, o = {}) {
  const f = (s / T.ds % T.N + T.N) % T.N, i = Math.floor(f) % T.N, j = (i + 1) % T.N, t = f - Math.floor(f);
  const rx = lerp(T.rx[i], T.rx[j], t), rz = lerp(T.rz[i], T.rz[j], t);
  o.x = lerp(T.x[i], T.x[j], t) + rx * n; o.z = lerp(T.z[i], T.z[j], t) + rz * n; o.y = lerp(T.y[i], T.y[j], t);
  o.a = Math.atan2(-rx, rz); o.sl = lerp(T.sl[i], T.sl[j], t); o.i = i; return o;
}
function locate(T, x, z, hint, o = {}) {
  let b = 1e9, bi = hint; for (let j = -14; j <= 14; j++) { const i = T.W(hint + j), d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < b) { b = d; bi = i; } }
  const ex = x - T.x[bi], ez = z - T.z[bi], t = ex * T.dx[bi] + ez * T.dz[bi];
  o.i = bi; o.s = bi * T.ds + t; o.n = ex * T.rx[bi] + ez * T.rz[bi]; o.y = T.y[bi] + T.sl[bi] * t; return o;
}

// ---------- 3D ----------
function canvasTex(w, h, fn, rx, ry) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry || rx); } t.anisotropy = 8; t.encoding = THREE.sRGBEncoding; return t; }
class Geo {                                      // sammelt Flächen mit Farbe zu einem Netz
  constructor() { this.p = []; this.c = []; this.u = []; }
  lin(c) { const f = v => v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; this.c.push(f(c.r), f(c.g), f(c.b)); }
  tri(a, b, c, col, ua = [0, 0], ub = [1, 0], uc = [1, 1]) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.lin(col); this.u.push(...ua, ...ub, ...uc); }
  quad(a, b, c, d, col, U = [[0, 0], [1, 0], [1, 1], [0, 1]]) { this.tri(a, b, c, col, U[0], U[1], U[2]); this.tri(a, c, d, col, U[0], U[2], U[3]); }
  box(x, y, z, w, h, d, col) { const a = x - w / 2, b = x + w / 2, e = y - h / 2, f = y + h / 2, g = z - d / 2, k = z + d / 2;
    this.quad([a, e, k], [b, e, k], [b, f, k], [a, f, k], col); this.quad([b, e, g], [a, e, g], [a, f, g], [b, f, g], col); this.quad([b, e, k], [b, e, g], [b, f, g], [b, f, k], col);
    this.quad([a, e, g], [a, e, k], [a, f, k], [a, f, g], col); this.quad([a, f, k], [b, f, k], [b, f, g], [a, f, g], col); this.quad([a, e, g], [b, e, g], [b, e, k], [a, e, k], col); }
  add(geo, m, col) { const g = (geo.index ? geo.toNonIndexed() : geo.clone()); if (m) g.applyMatrix4(m); const p = g.attributes.position.array, n = g.attributes.normal.array; this.n = this.n || []; const need = this.p.length - this.n.length; for (let i = 0; i < need; i++) this.n.push(NaN); for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); } for (let i = 0; i < p.length / 3; i++) { this.lin(col); this.u.push(0, 0); } }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals(); if (this.n) { const a = g.attributes.normal.array; for (let i = 0; i < this.n.length; i++) if (!isNaN(this.n[i])) a[i] = this.n[i]; } return g; }
}
const col = h => new THREE.Color(h);

function buildWorld(T, scene, rain, gold) {
  gold = !!gold && !rain; // Goldene Stunde: tiefe, warme Sonne; bei Regen verdecken Wolken sie
  const def = T.def, S = SCENES[def.sz], night = !!def.night && !gold, street = !!S.street, R = rng(def.len), { N, W, hw } = T, g = new THREE.Group(); g.cull = [];
  const lam = o => { if (o.color != null) o.color = LIN(new THREE.Color(o.color)); return new THREE.MeshStandardMaterial({ roughness: .85, ...o }); }, pbr = (kind, o = {}, ns = 1) => lam({ ...Surf(kind), normalScale: new THREE.Vector2(ns, ns), roughness: 1, ...o }), add = (geo, mat, sh, cast) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = !!sh; m.castShadow = !!cast; g.add(m); return m; }, addC = (geo, mat, sh, cast, ord = 0) => { for (const q of chunks(geo)) { const m = add(q, mat, sh, cast); if (q.at) m.position.copy(q.at); m.renderOrder = ord; g.cull.push([m, m.position, ord < 0 ? 1100 : 750]); } }, ST = styleOf(def.id);
  const P = (i, n, dy = 0) => { i = W(i); return [T.x[i] + T.rx[i] * n, T.y[i] + dy, T.z[i] + T.rz[i] * n]; };
  // Himmel, Licht, Nebel
  let top = col(S.sky[0]), hor = col(S.sky[1]); if (night) { top = col('#070b18'); hor = col('#2a2c40'); } if (rain) { top.lerp(col(night ? '#0b0d14' : '#6d7a85'), .85); hor.lerp(col(night ? '#23262e' : '#aab3b8'), .85); }
  if (gold) { top.lerp(col('#4c7dbd'), .9); hor.lerp(col('#f5c596'), .88); } else if (!night && !rain) { top.lerp(col('#5f8fca'), .72); hor.lerp(col('#efe8dc'), .78); }
  const lh = LIN(hor), lt = LIN(top), dir = night ? new THREE.Vector3(.25, 1, .35).normalize() : (() => { const fx = T.x[2] - T.x[0], fz = T.z[2] - T.z[0], l = Math.hypot(fx, fz); return new THREE.Vector3(fx / l * .75 + T.rx[0] * .62, gold ? .19 : .58, fz / l * .75 + T.rz[0] * .62).normalize(); })() /* Sonne vorn rechts der Startgeraden wie im Vorbild */, sunC = gold ? new THREE.Color(4.7, 2.85, 1.42) : night ? new THREE.Color(.62, .6, .54) : rain ? new THREE.Color(.5, .52, .55) : new THREE.Color(2.9, 2.5, 1.95);
  scene.fog = new THREE.Fog(0, rain ? 60 : 300, rain ? 1100 : 5200); g.luft = { k: gold ? .00085 : rain ? .0004 : night ? .00042 : { wueste: .00062, kueste: .0005, tropen: .0006 }[def.sz] || .00044, s: gold ? .2 : night ? .04 : rain ? .05 : .16, hor: night ? new THREE.Color(.05, .055, .085) : lh.clone().multiplyScalar(.92) }; scene.fog.color.copy(lh); scene.background = null;
  const dry = { wueste: .3, trocken: .5, ricard: .4, kueste: .46 }[def.sz] || .52;
  scene.environment = SKY.setup({ dir, night, rain, hor: lh, top: lt, cov: rain ? 1.05 : night ? .45 : dry, sunC: night ? new THREE.Color(.1, .1, .13) : sunC.clone().multiplyScalar(rain ? .55 : gold ? .3 : .5), amb: night ? new THREE.Color(.035, .035, .05) : lt.clone().lerp(lh, gold ? .4 : .6).multiplyScalar(rain ? .8 : 1), ground: LIN(col(S.ground)).lerp(new THREE.Color(.14, .14, .145), .65).multiplyScalar(night ? .3 : rain ? .6 : 1.3) });
  scene.add(SKY.dome); g.exposure = night ? 1.12 : rain ? .82 : .56; g.wet = rain; g.night = night; g.gold = gold; g.particleLight = night ? new THREE.Color(.42, .42, .46) : rain ? new THREE.Color(.62, .65, .68) : gold ? new THREE.Color(1.7, 1.2, .8) : new THREE.Color(1.5, 1.45, 1.35);
  if (def.tunnel) g.add(g.lamp = new THREE.HemisphereLight(0xffe0b0, 0x6a5a48, 0));
  if (gold) g.add(new THREE.HemisphereLight(0xb9cdf0, 0xb08a62, .3)); // Himmelslicht hellt die langen Schatten kühl auf
  if (night) g.add(new THREE.HemisphereLight(0xc9d2ee, 0x55555c, .34));
  g.suns = makeSuns(g, sunC, dir); g.sunDir = dir; g.sunC = sunC;

  // Gelände
  const [x0, x1, z0, z1] = T.box, M = 420, n = 190, gx = x0 - M, gz = z0 - M, cw = (x1 - x0 + 2 * M) / n, ch = (z1 - z0 + 2 * M) / n, H = new Float32Array((n + 1) ** 2), D = new Float32Array((n + 1) ** 2), reach = 40;
  const wave = (x, z) => Math.sin(x * .011 + 1) * Math.cos(z * .013) + .5 * Math.sin(x * .027 + z * .021);
  const water = def.water, wat = new Uint8Array(H.length), rough = street || def.sz === 'kueste' ? .3 : def.hills ? 5 : 1.8;
  const sideWater = (x, z, d) => { for (let i = 0; i < N; i += 6) { const ex = T.x[i] - x, ez = T.z[i] - z, q = ex * d[0] + ez * d[1]; if (q > -30 && Math.abs(ex * d[1] - ez * d[0]) < 90) return false; } return true; };
  const inside = (x, z) => { let c = false; for (let i = 0, j = N - 4; i < N; j = i, i += 4) if (T.z[i] > z !== T.z[j] > z && x < (T.x[j] - T.x[i]) * (z - T.z[i]) / (T.z[j] - T.z[i]) + T.x[i]) c = !c; return c; };
  const DIR = { W: [-1, 0], E: [1, 0], S: [0, 1], N: [0, -1] };
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
    const x = gx + a * cw, z = gz + b * ch, q = b * (n + 1) + a; let lo = 1e9, dm = 99;
    T.near(x, z, (k, d) => { if (d < dm) dm = d; if (d < reach && T.y[k] < lo) lo = T.y[k]; });
    let sw = 0, sy = 0; for (let i = 0; i < N; i += 9) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2 + 40, w = 1 / (d * d); sw += w; sy += w * T.y[i]; }
    let h = sy / sw - .6; if (lo < 1e8) h = Math.min(h, lo - .6); else h += Math.max(0, wave(x, z) + .3) * rough;
    D[q] = dm;
    if (water && dm > 38 && (water === 'in' ? inside(x, z) : [...water].some(c => sideWater(x, z, DIR[c])))) { wat[q] = 1; h = -7; }
    H[q] = h;
  }
  const ter = (x, z) => { const a = clamp((x - gx) / cw, 0, n - .001), b = clamp((z - gz) / ch, 0, n - .001), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * (n + 1) + i; return lerp(lerp(H[q], H[q + 1], u), lerp(H[q + n + 1], H[q + n + 2], u), v); };
  const isWater = (x, z) => { const a = Math.round((x - gx) / cw), b = Math.round((z - gz) / ch); return a >= 0 && b >= 0 && a <= n && b <= n && wat[b * (n + 1) + a]; };
  const wetD = rain ? .78 : 1, cg = col(S.ground).multiplyScalar(wetD), cv = col(S.verge).multiplyScalar(wetD), cgr = col(S.gravel).multiplyScalar(wetD), sand = col('#d8c79a'), dryC = col({ wueste: '#d9c39a', duene: '#c9bd8c', trocken: '#a89a62', ricard: '#a39a6a' }[def.sz] || '#7f8a4c').multiplyScalar(wetD);
  { const geo = new THREE.BufferGeometry(), p = [], c = [], u = [], ix = [];
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const q = b * (n + 1) + a, x = gx + a * cw, z = gz + b * ch, k = cg.clone().multiplyScalar(.9 + .1 * wave(x * 1.7, z * 1.7) + R() * .09); if (!street) k.lerp(dryC, clamp(.22 + .3 * wave(x * .9 + 40, z * .9) + .2 * Math.sin(x * .061 + z * .043), 0, .6)); if (wat[q]) k.lerp(sand, .6); p.push(x, H[q], z); c.push(k.r, k.g, k.b); u.push(x / 14, z / 14); if (a < n && b < n) (ix[(b / 19 | 0) * 10 + (a / 19 | 0)] ||= []).push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setIndex(ix.flat()); geo.computeVertexNormals(); const gk = street ? 'concrete' : /wueste|duene/.test(def.sz) ? 'sand' : def.sz === 'wald' ? 'wald' : 'grass'; { const q = geo.attributes.color.array; for (let i = 0; i < q.length; i++) q[i] = q[i] ** 2.2 * 1.35; } const gm = matt(detail(pbr(gk, { vertexColors: true }, .8), Surf.foto ? 1 : 3, undefined, 0, -(Surf.mittel[gk] || 1))); for (const l of ix) { const q = new THREE.BufferGeometry(); q.attributes = geo.attributes; q.setIndex(l); const b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < l.length; i += 5) b.expandByPoint(v.fromArray(p, l[i] * 3)); b.expandByScalar(16); q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); add(q, gm, 1).renderOrder = 2; }
    const far = new THREE.Mesh(new THREE.CircleGeometry(9000, 40), lam({ color: water && water !== 'in' ? (night ? 0x10243a : 0x2f7fa8) : cg.getHex() })); far.rotation.x = -Math.PI / 2; far.position.y = -9; far.renderOrder = 3; matt(far.material); g.add(far);
    if (water) { const s = new THREE.Mesh(new THREE.PlaneGeometry(cw * n, ch * n), waterMat(lam({ color: night ? 0x0a1826 : 0x14506e, roughness: .09, metalness: .1, normalMap: Surf.proc('concrete').normalMap, normalScale: new THREE.Vector2(.35, .35) }))); s.rotation.x = -Math.PI / 2; s.position.set(gx + cw * n / 2, -2.6, gz + ch * n / 2); s.renderOrder = 3; g.add(s); } }
  // Bergkette am Horizont
  if (def.hills) { const G = new Geo(), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r0 = Math.max(x1 - x0, z1 - z0) / 2 + 1300; for (const [r, m, f] of [[r0 + 1500, 1.5, .62], [r0, 1, .4]]) { const c = cg.clone().multiplyScalar(.75).lerp(hor, f), K = 90, h = i => { i = i % K; const a = i / K * 6.283; return m * def.hills * (70 + 45 * Math.sin(a * 5 + r) + 38 * Math.sin(a * 11 + 2) + 22 * Math.sin(a * 23)); }, q = (i, y) => [cx + Math.cos(i / K * 6.283) * r, y, cz + Math.sin(i / K * 6.283) * r]; for (let i = 0; i < K; i++) G.quad(q(i, -20), q(i + 1, -20), q(i + 1, h(i + 1)), q(i, h(i)), c, [[i * .5, 0], [i * .5 + .5, 0], [i * .5 + .5, h(i + 1) / 190], [i * .5, h(i) / 190]]); } const woods = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#c9ccc9'; c.fillRect(0, 0, w, h); if (/wald|park|tropen|trocken|ricard/.test(def.sz)) for (let y = 0; y < h; y += 5) for (let i = 0; i < 90; i++) { const v = 120 + R() * 120 | 0; c.fillStyle = `rgba(${v},${v + 6},${v},.75)`; c.beginPath(); const x = R() * w, d = 3 + R() * 4; c.moveTo(x, y - d * 1.6); c.lineTo(x + d, y + d); c.lineTo(x - d, y + d); c.fill(); } }, 1);
    add(G.done(), new THREE.MeshBasicMaterial({ map: woods, vertexColors: true, side: 2, fog: false, color: night ? 0x999999 : 0xffffff })).renderOrder = 4; }
  if (!street && def.sz !== 'wueste' && def.sz !== 'duene' && !(water && water !== 'in')) { const G = new Geo(), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, K = 64, wx = (x1 - x0) / 2 + M - 25, wz = (z1 - z0) / 2 + M - 25, kd = def.sz === 'wald' ? 'tanne' : def.sz === 'park' || def.sz === 'tropen' ? 'laub' : 'dry'; let len = 0; const pt = i => { const a = i / K * 6.2832, c = Math.cos(a), q = Math.sin(a), e = 1 / Math.max(Math.abs(c), Math.abs(q)) * .5 + .5; return [cx + c * wx * e, cz + q * wz * e]; };
    for (let i = 0; i < K; i++) { const a = pt(i), b = pt(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ya = ter(a[0], a[1]) - 3, yb = ter(b[0], b[1]) - 3, H = kd === 'tanne' ? 30 : 21; G.quad([a[0], ya, a[1]], [b[0], yb, b[1]], [b[0], yb + H, b[1]], [a[0], ya + H, a[1]], col('#ffffff'), [[len / 260, 0], [(len + l) / 260, 0], [(len + l) / 260, .99], [len / 260, .99]]); len += l; }
    add(G.done(), new THREE.MeshBasicMaterial({ map: forestTex(kd, R), alphaTest: .5, side: 2, color: new THREE.Color(1, 1, 1).multiplyScalar(night ? .05 : rain ? .55 : 1.1) })).renderOrder = 1; }

  // Asphalt
  const road = new Geo(), white = col('#ffffff'), roadTex = canvasTex(1024, 2048, (c, w, h) => {
    c.fillStyle = rain ? '#3a3d42' : ST.asp; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${R() < .5 ? '20,20,22' : '210,205,196'},${.02 + R() * .035})`; c.fillRect(R() * w, R() * h, w * (.08 + R() * .3), h * (.05 + R() * .3)); }
    for (let i = 0; i < 90000; i++) { const v = 60 + R() * 70 | 0; c.fillStyle = `rgba(${v},${v},${v + 3},.28)`; c.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 4); }
    c.fillStyle = 'rgba(18,18,20,.5)'; for (const x of [.335, .668]) for (let y = 0; y < h; y += 6) c.fillRect(w * x + Math.sin(y * .02) * 1.5, y, 2, 6); for (const y of [.31, .84]) c.fillRect(0, h * y, w, 3);
    c.strokeStyle = 'rgba(24,24,26,.3)'; c.lineWidth = 2; for (let k = 0; k < (Surf.foto ? 2 : 4); k++) { let x = w * (.1 + R() * .8), y = R() * h; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 16; i++) { x += (R() - .5) * 34; y += 10 + R() * 18; c.lineTo(x, y); } c.stroke(); }
    for (let i = 0; i < 34; i++) { c.strokeStyle = `rgba(12,12,14,${.05 + R() * .13})`; c.lineWidth = 5 + R() * 9; const x = w * (.2 + R() * .6), y = R() * h, l = h * (.08 + R() * .22), d = (R() - .5) * 60; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + d * .3, y + l / 2, x + d, y + l); c.stroke(); }
    for (const x of [.36, .64]) { const q = c.createLinearGradient(w * (x - .14), 0, w * (x + .14), 0); q.addColorStop(0, 'rgba(20,20,22,0)'); q.addColorStop(.5, 'rgba(20,20,22,.22)'); q.addColorStop(1, 'rgba(20,20,22,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h); }
    c.fillStyle = '#f2f2ee'; c.fillRect(12, 0, 18, h); c.fillRect(w - 30, 0, 18, h); c.fillStyle = 'rgba(70,70,74,.35)'; for (let i = 0; i < 900; i++) c.fillRect(R() < .5 ? 12 + R() * 18 : w - 30 + R() * 18, R() * h, 1 + R() * 3, 1 + R() * 5);
  }, 1);
  // Gummi auf der Ideallinie: in Kurven und Bremszonen deutlich dunkler
  const rub = (i, n) => { i = W(i); const d = Math.abs(n - T.ln[i]), load = clamp(.3 + Math.abs(T.lk[i]) * 45 + (T.lv[i] - T.lv[W(i + 6)]) * .07, .3, 1); return new THREE.Color().setScalar((1 - .34 * load * Math.exp(-d * d / 3.2)) * (night ? .78 : 1)); }, RC = 7;
  for (let i = 0; i < N; i++) { const a = i * T.ds / 24, b = (i + 1) * T.ds / 24; for (let k = 0; k < RC; k++) { const u = k / RC, v = (k + 1) / RC, n0 = lerp(-hw, hw, u), n1 = lerp(-hw, hw, v), c = [rub(i, n0), rub(i, n1), rub(i + 1, n1), rub(i + 1, n0)]; road.quad(P(i, n0), P(i, n1), P(i + 1, n1), P(i + 1, n0), white, [[u, a], [v, a], [v, b], [u, b]]); const A = road.c, o = A.length - 18; [0, 1, 2, 0, 2, 3].forEach((q, j) => { A[o + j * 3] = A[o + j * 3 + 1] = A[o + j * 3 + 2] = c[q].r; }); } }
  addC(road.done(), rain ? wetRoad(pbr('asphalt', { map: roadTex, vertexColors: true, roughnessMap: Surf.proc('asphalt').roughnessMap }, Surf.foto ? .45 : .9)) : Surf.foto ? detail(pbr('asphalt', { map: roadTex, vertexColors: true, color: 0xfff6ea }, .36), hw * 2 / 2.4, 10, .007, 1.1) : detail(pbr('asphalt', { map: roadTex, vertexColors: true, color: 0xfff6ea }, .22), 15, 30, .007), 1, 0, -1);
  // Seitenstreifen, Böschung, Randsteine, Mauern
  const vg = new Geo(), vgR = new Geo(), vgA = new Geo(), hard = street || def.sz === 'ricard', kb = new Geo(), wall = new Geo(), wallP = new Geo(), arm = new Geo(), tyr = new Geo(), spr = { p: [] }, fence = new Geo(), runC = ST.run && col(ST.run).multiplyScalar(wetD), wh = col('#f4f3ee'), blue = col('#2f64b5');
  for (let i = 0; i < N; i++) for (const sd of [-1, 1]) {
    const w = sd < 0 ? T.wl : T.wr, L = sd < 0 ? T.ll : T.lr, j = W(i + 1), e0 = hw + w[i], e1 = hw + w[j], turn = -sd * T.k[i], k2 = Math.abs(T.k[i]);
    const Q = (a, b, c, d, cc, G = vg, U) => sd > 0 ? G.quad(a, b, c, d, cc, U) : G.quad(b, a, d, c, cc, U && [U[1], U[0], U[3], U[2]]);
    const s0 = i * T.ds / 6, s1 = (i + 1) * T.ds / 6, f = (n, x) => sd * n;
    let c1 = cv.clone(), c2 = cv.clone(); if (turn > .004) c2 = cgr.clone(); if (def.sz === 'ricard') { c1 = (i >> 1) % 2 ? cv.clone() : cgr.clone(); c2 = (i >> 1) % 2 ? col('#c8483c') : cv.clone(); if (k2 < .003) c1 = c2 = col(S.ground); }
    const flat = !street && (i * T.ds < 260 || i * T.ds > T.len - 300); if (flat) c1 = c2 = col('#949289').multiplyScalar(wetD * ((i >> 3) % 2 ? .97 : 1));
    else if (!street && (i >> 2) % 2) c1.multiplyScalar(.93);
    const m0 = lerp(hw, e0, .3), m1 = lerp(hw, e1, .3), U = (a, b, c, d) => [[a / 6, s0], [b / 6, s0], [c / 6, s1], [d / 6, s1]];
    const run = runC && !street && w[i] > 3 || runC && street; if (run) c1 = runC.clone().multiplyScalar(.94 + .06 * ((i >> 2) % 2));
    Q(P(i, f(hw), -.02), P(i, f(m0), -.05), P(j, f(m1), -.05), P(j, f(hw), -.02), c1, hard || flat || run ? vgA : vg, U(hw, m0, m1, hw));
    Q(P(i, f(m0), -.05), P(i, f(e0), -.15), P(j, f(e1), -.15), P(j, f(m1), -.05), c2, hard || flat ? vgA : turn > .004 || def.sz === 'wueste' ? vgR : vg, U(m0, e0, e1, m1));
    if (!T.br[i]) { const o0 = Math.max(e0 + .3, Math.min(L[i], e0 + 11)), o1 = Math.max(e1 + .3, Math.min(L[j], e1 + 11)), a = P(j, f(o1)), b = P(i, f(o0)); a[1] = Math.min(ter(a[0], a[2]) - .3, a[1] - .4); b[1] = Math.min(ter(b[0], b[2]) - .3, b[1] - .4); Q(P(i, f(e0), -.15), b, a, P(j, f(e1), -.15), cg, street ? vgA : def.sz === 'wueste' ? vgR : vg, U(e0, o0, o1, e1)); }
    let kn = 0; for (let q = -5; q <= 5; q++) kn = Math.max(kn, Math.abs(T.k[W(i + q)]));
    if (kn > .0045) { const kw = Math.min(1.25, w[i] + .1), k0 = i * T.ds / 8, k1 = (i + 1) * T.ds / 8; Q(P(i, f(hw - .15), .015), P(i, f(hw + kw), .075), P(j, f(hw + kw), .075), P(j, f(hw - .15), .015), white, kb, [[0, k0], [1, k0], [1, k1], [0, k1]]); }
    // Begrenzung wie auf den Fotos: Reifenstapel außen in Kurven, Werbewand stellenweise, sonst Leitplanke
    const wy = street || T.br[i] ? 1.05 : .95, len32 = 32, blk = (i / 10 | 0) * 7919 + (sd > 0 ? 31 : 0), h01 = (Math.sin(blk) * 43758.5 % 1 + 1) % 1, kind = flat ? (sd < 0 ? wallP : wall) : turn > .0075 && !T.br[i] && !(def.tunnel && inTunnel(T, i)) ? tyr : T.br[i] || h01 < (street ? .42 : .26) ? wall : Scan.da && h01 > .86 ? spr : arm, per = kind === arm ? 8 : kind === tyr ? 14 : len32, u0 = i * T.ds / per, u1 = (i + 1) * T.ds / per;
    if (kind === spr) { spr.p.push([i, sd]); } else if (sd < 0) kind.quad(P(i, f(e0), -.4), P(j, f(e1), -.4), P(j, f(e1), wy), P(i, f(e0), wy), white, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]); else kind.quad(P(j, f(e1), -.4), P(i, f(e0), -.4), P(i, f(e0), wy), P(j, f(e1), wy), white, [[-u1, 0], [-u0, 0], [-u0, 1], [-u1, 1]]);
    if (kind === tyr) { const t = [P(i, f(e0), wy), P(j, f(e1), wy), P(j, f(e1 + .55), wy), P(i, f(e0 + .55), wy)]; kind.quad(...(sd > 0 ? t : [t[1], t[0], t[3], t[2]]), white, [[u0, .82], [u1, .82], [u1, .98], [u0, .98]]); }
    if (street || T.br[i] || turn > .006) fence.quad(P(i, f(e0 + .1), .9), P(j, f(e1 + .1), .9), P(j, f(e1 + .1), 3.7), P(i, f(e0 + .1), 3.7), white, [[i * T.ds / 3, 0], [(i + 1) * T.ds / 3, 0], [(i + 1) * T.ds / 3, 1], [i * T.ds / 3, 1]]);
  }
  for (const [q, k, n, d, pd] of [[vg, 'grass', 1, 2, .045], [vgR, def.sz === 'wueste' ? 'sand' : 'gravel', 1.1, 2, .05], [vgA, 'asphalt', .25, 8, .007]]) if (q.p.length) { const F = Surf.foto, m = detail(pbr(k, { vertexColors: true, side: 2, color: 0xffffff }, F && q === vgA ? .5 : n), F ? (q === vgA ? 2 : 1) : d, undefined, F && q !== vgA ? pd / 2 : pd, -(Surf.mittel[k] || 1)); if (!rain || q !== vgA) matt(m); addC(q.done(), m, 1); } if (kb.p.length) addC(kb.done(), lam({ map: kerbTex(R, ST.kerb, rain, ST.slant), side: 2, roughness: rain ? .25 : .6 }), 1, 0, -1);
  if (arm.p.length) addC(arm.done(), lam({ map: armcoTex(R), side: 2, metalness: .35, roughness: .5 }), 1, 1); if (tyr.p.length) addC(tyr.done(), matt(lam({ map: tyreTex(R, ST.tyre, street), side: 2, roughness: .8 })), 1, 1);
  const wallTex = canvasTex(1024, 64, (c, w, h) => { c.fillStyle = street ? '#d9d9d4' : '#b9bdc0'; c.fillRect(0, 0, w, h); betonAuf(c, w, h, 8, .5); c.font = '700 38px "Saira Condensed",Arial Narrow,sans-serif'; c.textBaseline = 'middle'; [['#d0201a', '#fff', def.o], ['#f5f4ef', '#15161a', def.n], ['#15161a', '#fff', 'Grand Prix ' + def.l], ['#f5f4ef', '#d0201a', def.o]].forEach(([b, f, t], i) => { c.fillStyle = b; c.fillRect(i * 256 + 2, 4, 252, h - 14); c.fillStyle = f; const m = c.measureText(t).width, s = Math.min(1, 236 / m); c.save(); c.translate(i * 256 + 128 - m * s / 2, h / 2 - 2); c.scale(s, 1); c.fillText(t, 0, 0); c.restore(); }); }, 1);
  if (wallP.p.length) { const t = canvasTex(1024, 128, (c, w, h) => { c.fillStyle = '#e4e2da'; c.fillRect(0, 0, w, h); c.fillStyle = '#9b978a'; c.fillRect(0, h * .72, w, h); betonAuf(c, w, h, 8, 1); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(70,66,55,${R() * .1})`; c.fillRect(R() * w, R() * h, 2 + R() * 30, 1 + R() * 5); } c.fillStyle = 'rgba(60,58,50,.5)'; for (let i = 0; i < 8; i++) c.fillRect(i * w / 8, 0, 2, h); c.fillStyle = '#2b2a27'; for (let i = 0; i < 4; i++) c.fillRect(i * w / 4 + 90, h * .86, 70, 9); }, 1), q = wallP.done(); addC(q, matt(detail(lam({ side: 2, map: t, normalMap: Surf('concrete').normalMap, normalScale: new THREE.Vector2(.5, .5), roughness: .7 }), 8, .6, 0, .5)), 1, 1); }
  { const w = wall.done(), nm = Surf('concrete').normalMap, k = { normalMap: nm, normalScale: new THREE.Vector2(.5, .5), roughness: rain ? .4 : .62 }; addC(w, matt(detail(lam({ side: 2, map: wallTex, ...k }), 8, .3, 0, .6)), 1, 1); }
  // Aufblasbarer Startbogen mit eigenem Emblem
  const arch = (m, r) => { const K = 56, Q = 14, H = Math.min(9.5, r * .82), G = new Geo(), pt = i => { const a = Math.PI * i / K, e = v => Math.sign(v) * Math.abs(v) ** .8; return new THREE.Vector3(0, H * e(Math.sin(a)) - .2, -r * e(Math.cos(a))); }, ringAt = i => { const p = pt(i), t = pt(Math.min(K, i + 1)).sub(pt(Math.max(0, i - 1))).normalize(), u = new THREE.Vector3(1, 0, 0), v = t.clone().cross(u), R0 = 1 - .06 * (i % 4 === 0); return j => { const b = j / Q * 6.283; return p.clone().addScaledVector(u, Math.cos(b) * R0).addScaledVector(v, Math.sin(b) * R0).applyMatrix4(m).toArray(); }; };
    for (let i = 0; i < K; i++) { const a = ringAt(i), b = ringAt(i + 1); for (let j = 0; j < Q; j++) G.quad(a(j), b(j), b(j + 1), a(j + 1), white, [[1 - i / K, j / Q], [1 - (i + 1) / K, j / Q], [1 - (i + 1) / K, (j + 1) / Q], [1 - i / K, (j + 1) / Q]]); }
    const F = 'px "Saira Condensed","Arial Narrow",sans-serif', t = canvasTex(2048, 512, (c, w, h) => { c.fillStyle = '#1b2f86'; c.fillRect(0, 0, w, h); for (let i = 0; i < 28; i++) { c.fillStyle = 'rgba(0,0,20,.16)'; c.fillRect(i * w / 28, 0, 4, h); } c.fillStyle = '#d0201a'; c.fillRect(0, 0, w * .07, h); c.fillRect(w * .93, 0, w * .07, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 120' + F; for (const x of [.24, .76]) for (const y of [0, .5, 1]) { c.save(); c.translate(w * x, h * y); if (y === .5) c.rotate(Math.PI); c.fillStyle = '#f4f3ee'; c.fillText('GRAND PRIX', 0, 0, w * .3); c.restore(); } }, 1); t.anisotropy = 8;
    add(G.done(), lam({ map: t, roughness: .45, side: 2 }), 1, 1); const em = canvasTex(512, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#f6c21c'; c.beginPath(); c.arc(w / 2, h / 2, 112, 0, 7); c.fill(); for (const s of [-1, 1]) { c.save(); c.translate(w / 2, h / 2 + 26); c.scale(s, 1); c.fillStyle = '#d0201a'; c.beginPath(); c.moveTo(12, 8); c.lineTo(60, -6); c.lineTo(104, -44); c.lineTo(132, -46); c.lineTo(150, -14); c.lineTo(214, -20); c.lineTo(214, -62); c.lineTo(244, -62); c.lineTo(244, 22); c.lineTo(12, 26); c.fill(); for (const x of [62, 196]) { c.fillStyle = '#15161a'; c.beginPath(); c.arc(x, 20, 32, 0, 7); c.fill(); c.fillStyle = '#f4f3ee'; c.beginPath(); c.arc(x, 20, 12, 0, 7); c.fill(); } c.restore(); } });
    const e = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), lam({ map: em, alphaTest: .5, side: 2, roughness: .5 })); e.applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(-1.15, H + .5, 0))); e.castShadow = true; g.add(e); };
  // Startlinie, Startplätze, Startbrücke
  const deco = new Geo(), dark = col('#1b1d21'), O = {};
  for (let a = 0; a < 16; a++) for (let b = 0; b < 3; b++) { const n0 = -hw + a * hw / 8, q = (s, m) => { const o = at(T, s, m); return [o.x, o.y + .02, o.z]; }; deco.quad(q(b * .6, n0), q(b * .6, n0 + hw / 8), q(b * .6 + .6, n0 + hw / 8), q(b * .6 + .6, n0), (a + b) % 2 ? wh : dark); }
  for (let i = 0; i < 20; i++) { const s = gridS(i), m = gridN(T, i), q = (a, b) => { const o = at(T, s + a, m + b); return [o.x, o.y + .02, o.z]; }; deco.quad(q(3, -1.4), q(3, 1.4), q(3.2, 1.4), q(3.2, -1.4), wh); for (const e of [-1.4, 1.28]) deco.quad(q(1.4, e), q(1.4, e + .12), q(3, e + .12), q(3, e), wh); }
  const place = (s, m, y = 0) => { const o = at(T, s, m); return new THREE.Matrix4().makeRotationY(-o.a).setPosition(o.x, o.y + y, o.z); };
  const boxAt = (m4, x, y, z, w, h, d, c) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); deco.add(b, m4, c); };
  { const m = place(8, 0), e = hw + Math.min(T.wl[2], T.wr[2]) - .3; for (const z of [-e, e]) boxAt(m, 0, 3.4, z, .5, 7, .5, dark); boxAt(m, 0, 7.2, 0, .35, .35, 2 * e + .5, dark); boxAt(m, -.3, 5.6, 0, .3, .7, 6, dark); for (const z of [-2.6, 2.6]) boxAt(m, 0, 6.5, z, .12, 1.4, .12, dark); arch(place(26, (T.wr[6] - T.wl[6]) / 2), hw + Math.min(T.wl[6], T.wr[6]) * .5 + .9); }
  g.lods = []; g.lights = []; for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(.27, 16), new THREE.MeshBasicMaterial({ color: 0x2a0606 })); const o = at(T, 7.3, (i - 2) * 1.15); l.position.set(o.x, o.y + 5.6, o.z); l.rotation.y = -o.a - Math.PI / 2; g.add(l); g.lights.push(l); }
  // Bemalte Flächen, Streckenposten, Handläufe und schräge Zaunpfosten
  { const strip = (s0, s1, n0, n1, c, y = .012) => { for (let s = s0; s < s1; s += 2) { const q = (a, b) => { const o = at(T, a, b); return [o.x, o.y + y, o.z]; }, e = Math.min(s1, s + 2); deco.quad(q(s, n0), q(s, n1), q(e, n1), q(e, n0), c); } }, L = rain ? .55 : 1, bl = col('#2f62b8').multiplyScalar(L), rd = col('#c4342c').multiplyScalar(L), w0 = wh.clone().multiplyScalar(L * .95);
    for (const [a, b] of [[34, 92], [-150, -100]]) { strip(a, b, hw - 2.1, hw - .5, w0); strip(a + .3, b - .3, hw - 1.9, hw - .7, bl, .016); strip(a, b, -hw + .5, -hw + 1.5, w0); for (let s = a + 1; s < b - 3; s += 6) strip(s, s + 3, -hw + .6, -hw + 1.4, rd, .016); }
    const suit = [col('#f07a1c'), col('#e8e8e4'), col('#22314f')], skin = col('#c99a78'); for (const [s, sd, k] of [[27, 1, 0], [28.4, 1, 1], [24, -1, 0], [60, -1, 2], [61.2, -1, 0], [-20, 1, 1]]) { const i = at(T, s, 0, O).i, w = (sd < 0 ? T.wl : T.wr)[i], n = sd * (hw + Math.max(1.4, w - .8)); const m = place(s, n, -.1); for (const e of [-.1, .1]) boxAt(m, 0, .42, e, .16, .85, .15, dark); boxAt(m, 0, 1.15, 0, .24, .62, .42, suit[k]); for (const e of [-.27, .27]) boxAt(m, .03, 1.1, e, .13, .6, .12, suit[k]); m.multiply(new THREE.Matrix4().makeTranslation(0, 1.62, 0)); deco.add(new THREE.SphereGeometry(.125, 8, 6), m, skin); }
    const rail = new Geo(), st = col('#c3c8cb'), bar = (a, b, h) => { for (const [dy, dz] of [[0, h], [h, 0]]) rail.quad([a[0], a[1] - dy, a[2]], [b[0], b[1] - dy, b[2]], [b[0], b[1] + dy + dz * .01, b[2]], [a[0], a[1] + dy + h, a[2]], st); };
    for (let i = 0; i < N; i++) for (const sd of [-1, 1]) { const w = sd < 0 ? T.wl : T.wr, j = W(i + 1), e0 = sd * (hw + w[i] + .06), e1 = sd * (hw + w[j] + .06), s = i * T.ds, near = s < 420 || s > T.len - 420, top = street || T.br[i] ? 1.05 : .95; if (near || street) { for (const h of [.14, .34]) bar(P(i, e0, top + h), P(j, e1, top + h), .025); const a = P(i, e0, top - .1), b = P(i, e0, top + .36); rail.quad([a[0] - .03, a[1], a[2]], [a[0] + .03, a[1], a[2]], [b[0] + .03, b[1], b[2]], [b[0] - .03, b[1], b[2]], st); rail.quad([a[0], a[1], a[2] - .03], [a[0], a[1], a[2] + .03], [b[0], b[1], b[2] + .03], [b[0], b[1], b[2] - .03], st); }
      if (street || T.br[i] || -sd * T.k[i] > .006 || near) { const m = place(s, sd * (hw + w[i] + .16)); if (near && !(street || T.br[i] || -sd * T.k[i] > .006)) fence.quad(P(i, e0 + sd * .1, .9), P(j, e1 + sd * .1, .9), P(j, e1 + sd * .1, 3.7), P(i, e0 + sd * .1, 3.7), white, [[s / 3, 0], [(s + T.ds) / 3, 0], [(s + T.ds) / 3, 1], [s / 3, 1]]); boxAt(m, 0, 2.2, 0, .1, 3.1, .1, col('#8b9196')); m.multiply(new THREE.Matrix4().makeRotationX(-sd * .6).setPosition(0, 3.7, 0)); boxAt(m, 0, .4, 0, .09, .9, .09, col('#8b9196')); } }
    addC(rail.done(), matt(lam({ vertexColors: true, side: 2, roughness: .6 })), 1); }
  if (fence.p.length) addC(fence.done(), keepAlpha(lam({ side: 2, transparent: true, depthWrite: false, metalness: .4, map: canvasTex(128, 128, (c, w, h) => { c.strokeStyle = 'rgba(190,196,200,.55)'; c.lineWidth = 1.5; for (let i = 0; i <= w; i += 12) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } c.fillStyle = '#7d848a'; c.fillRect(0, 0, 5, h); }, 1) })));
  // Tribünen und Boxengebäude
  const free = (x, z, r) => T.dist(x, z) > r && !isWater(x, z), slots = [], crowd = crowdTex(R, ST.seat);
  const stand = (s, sd, len = 36) => { const i = at(T, s, 0, O).i, w = (sd < 0 ? T.wl : T.wr)[i] + hw + 3, o = at(T, s, sd * (w + 7)); if (slots.some(q => Math.hypot(q[0] - o.x, q[1] - o.z) < len + 6)) return; for (const e of [-len / 2, 0, len / 2]) { const p = at(T, s + e, sd * (w + 7)); if (!free(p.x, p.z, w + 5)) return; } slots.push([o.x, o.z]); const m = place(s, sd * w); if (sd > 0) m.multiply(new THREE.Matrix4().makeScale(1, 1, 1)); else m.multiply(new THREE.Matrix4().makeRotationY(Math.PI)); return [m, len]; };
  const ct = new Geo(), ct2 = new Geo(), stands = [];
  for (let s = -170; s < 220; s += 42) for (const sd of [-1, 1]) if (!(sd > 0 && s < 60)) stands.push(stand(s, sd));
  for (let i = 0; i < N; i += 6) if (Math.abs(T.k[i]) > .012 && R() < .5) stands.push(stand(i * T.ds, -Math.sign(T.k[i])));
  const tv = (m, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray();
  for (const q of stands) if (q) { const [m, l] = q, h = l / 2; ct.quad(tv(m, -h, 1.4, 0), tv(m, h, 1.4, 0), tv(m, h, 9, 13), tv(m, -h, 9, 13), white, [[0, 0], [2, 0], [2, 1], [0, 1]]); boxAt(m, 0, -1.3, .1, l, 5.4, .3, wh); boxAt(m, 0, 4, 13.2, l, 14, .4, wh); boxAt(m, 0, 11.6, 8, l + 1, .35, 12, col('#e9eaea')); for (let x = -h; x <= h + .1; x += l / 4) { boxAt(m, x, 5, 12.6, .35, 13, .35, dark); boxAt(m, x, 11.15, 7.4, .18, .5, 10.4, col('#6f757a')); } boxAt(m, 0, 11.75, 2.1, l + 1.2, .75, .3, col('#c9cccd')); for (const x of [-h - .1, h + .1]) ct2.quad(tv(m, x, -4, 0), tv(m, x, -4, 13.2), tv(m, x, 9, 13.2), tv(m, x, 1.3, 0), col('#a3a5a4')); }
  if (ct.p.length) { addC(ct.done(), matt(lam({ map: crowd, side: 2 })), 1); addC(ct2.done(), matt(lam({ vertexColors: true, side: 2 })), 1); }
  { let ok = true; const w = T.wr[0] + hw + 5; for (const s of [-140, -100, -60, -20, 20]) { const p = at(T, s, w + 6); if (!free(p.x, p.z, w + 3)) ok = false; } if (ok) for (let s = -140; s <= 20; s += 20) { const m = place(s, w); boxAt(m, 0, 3, 6, 20.6, 10, 11, wh); boxAt(m, 0, 2, .4, 15, 3.6, .3, dark); boxAt(m, 0, 6.3, .4, 20.6, 1.7, .3, col('#38424d')); boxAt(m, 0, 8.4, 5, 20.6, .5, 14, col('#d0201a')); } }
  // Tunnel
  if (def.tunnel) for (let i = 0; i < N; i++) if (inTunnel(T, i)) { const j = i + 1, a = -hw - T.wl[i] - .2, b = hw + T.wr[i] + .2, a2 = -hw - T.wl[W(j)] - .2, b2 = hw + T.wr[W(j)] + .2, c = col('#c9b892'); deco.quad(P(i, a, -1), P(j, a2, -1), P(j, a2, 6), P(i, a, 6), c); deco.quad(P(j, b2, -1), P(i, b, -1), P(i, b, 6), P(j, b2, 6), c); deco.quad(P(i, a, 6), P(j, a2, 6), P(j, b2, 6), P(i, b, 6), col('#77705f')); deco.quad(P(i, a, 7.5), P(i, b, 7.5), P(j, b2, 7.5), P(j, a2, 7.5), col('#8f9a72')); if (i % 3 == 0) for (const n of [-3, 3]) { const m = place(i * T.ds, n, 5.9); const l = new THREE.Mesh(new THREE.BoxGeometry(3, .12, .3), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4, 2.4) })); l.applyMatrix4(m); g.add(l); } }
  if (T.cross) { const c = T.cross[1]; for (let j = -7; j < 7; j++) deco.quad(P(c + j, -hw - 1.6, -.9), P(c + j, hw + 1.6, -.9), P(c + j + 1, hw + 1.6, -.9), P(c + j + 1, -hw - 1.6, -.9), col('#8f9296')); }
  // Bremstafeln
  const bt = {}; for (const m of [150, 100, 50]) bt[m] = lam({ side: 2, map: canvasTex(128, 96, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#15161a'; c.font = '800 66px "Saira Condensed",Arial Narrow,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m, w / 2, h / 2 + 3); }) });
  for (let i = 0, last = -99; i < N; i++) { const v = T.lv[i], b = T.lv[W(i + 25)], a = T.lv[W(i - 1)]; if (i - last > 45 && v >= a && v - b > 17) { let j = i; while (T.lv[W(j + 1)] < T.lv[W(j)] && j < i + 60) j++; last = j; const sd = -Math.sign(T.lk[W(j)]) || 1; for (const m of [150, 100, 50]) { const s = j * T.ds - m - 12, o = at(T, s, 0), w = (sd < 0 ? T.wl : T.wr)[o.i]; at(T, s, sd * (hw + w + .5), o); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.25), bt[m]); p.position.set(o.x, o.y + 1.9, o.z); p.rotation.y = -o.a - Math.PI / 2; g.add(p); } } }
  // Flutlicht
  if (night) { const pts = []; for (let s = 0; s < T.len; s += 75) { const sd = (s / 75 | 0) % 2 ? 1 : -1, o = at(T, s, 0), w = (sd < 0 ? T.wl : T.wr)[o.i] + hw + 1.5; if (def.tunnel) continue; const m = place(s, sd * w); boxAt(m, 0, 7, 0, .3, 16, .3, col('#6b7076')); boxAt(m, 0, 15, -sd * .8, 2.4, .7, .4, white); const p = at(T, s, sd * (w - 1)); pts.push(p.x, p.y + 15, p.z); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.Points(pg, keepAdd(new THREE.PointsMaterial({ size: 3.2, color: new THREE.Color(9, 8.4, 7), transparent: true, depthWrite: false, fog: false, map: glow('255,244,214') })))); }
  { const q = Surf('concrete'); addC(deco.done(), matt(lam({ vertexColors: true, side: 2, roughness: .7 })), 1, 1); }
  // Bäume
  const [kind, cnt] = S.trees, spots = [], area = (i, r) => { const s = R() * T.len, sd = R() < .5 ? -1 : 1, o = at(T, s, 0), w = (sd < 0 ? T.wl : T.wr)[o.i] + hw; return at(T, s, sd * (w + i + R() ** 2 * r)); };
  // Instanzen je Kachel, damit nur sichtbare Bäume und Häuser gezeichnet werden
  const tiles = (list, size, fn) => { const m = new Map(); for (const t of list) { const k = Math.floor(t[0] / size) + '|' + Math.floor(t[2] / size); m.has(k) ? m.get(k).push(t) : m.set(k, [t]); } m.forEach(l => { const b = new THREE.Box3(); l.forEach(t => b.expandByPoint(new THREE.Vector3(t[0], t[1], t[2]))); b.expandByScalar(fn.pad || 18); fn(l, b.getBoundingSphere(new THREE.Sphere())); }); };
  const view = (geo, sphere) => { const q = new THREE.BufferGeometry(); q.attributes = geo.attributes; q.index = geo.index; q.boundingSphere = sphere; return q; };
  const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const trees = (kd, c, off, min = Math.min(38, hw + (street ? 5 : 16)), weit = 1500) => { const l = [], [h0, h1] = TREE[kd].h; for (let i = 0; i < c * 2 && l.length < c; i++) { const o = area(off, street ? 30 : 230); if (!free(o.x, o.z, min) || slots.some(q => Math.hypot(q[0] - o.x, q[1] - o.z) < 27)) continue; if (T.dist(o.x, o.z) < 38 && o.i < 30) continue; l.push([o.x, Math.min(ter(o.x, o.z), o.y + 6) - .25, o.z, (h0 + R() * (h1 - h0)) * (street ? .75 : 1), .85 + R() * .35, R()]); }
    const [mat, dep] = cardMat(treeAtlas(kd), dir), k = new THREE.Color(); mat.color.setScalar(night ? .5 : 1);
    tiles(l, 330, (q, sp) => { const c = sp.center.clone(), m = new THREE.InstancedMesh(cardGeo(kd, new THREE.Sphere(new THREE.Vector3(), sp.radius)), mat, q.length); m.position.copy(c); q.forEach((t, i) => { M4.makeScale(t[3] * t[4], t[3], t[3] * t[4]).setPosition(t[0] - c.x, t[1] - c.y, t[2] - c.z); m.setMatrixAt(i, M4); const v = .82 + t[5] * .42; m.setColorAt(i, k.setRGB(v * (.92 + t[5] * 7 % 1 * .2), v, v * .94)); }); m.customDepthMaterial = dep; m.castShadow = weit > 500; m.renderOrder = 1; g.add(m); g.cull.push([m, m.position, weit]); }); };
  { const kd = def.palm ? 'palme' : /trocken|ricard|duene/.test(def.sz) ? 'dry' : kind, off = street ? 2.5 : 9, n = street ? cnt : cnt * (kind === 'tanne' ? 3 : 2) | 0; if (kd === 'tanne') { trees('tanne', n * .72 | 0, off); trees('laub', n * .28 | 0, off); } else if (Scan.da && kd === 'laub') { trees('laub', n * .66 | 0, off); trees('dry', n * .34 | 0, off); } else trees(kd, n, off); if (kd === 'palme' && !street && def.sz !== 'wueste') trees('laub', n * .5 | 0, off + 14); }
  // Gescannte Felsen, Büsche und Betonsperren
  if (Scan.da) {
    const wuest = /wueste|duene|trocken|ricard/.test(def.sz), fern = matt(lam({ color: rain ? 0x5f5c55 : 0x99948a, roughness: .95 })), setz = (l, q, tx, size, weit, col3) => { if (!l.length) return; const mat = matt(lam({ map: Scan.tex[tx + 'd'], normalMap: Scan.tex[tx + 'n'], roughness: .92 })); mat.color.multiplyScalar(col3 * (rain ? .7 : 1)); const fn = (z, sp) => { const c = sp.center.clone(), m = new THREE.InstancedMesh(Scan.geo(q, new THREE.Sphere(new THREE.Vector3(), sp.radius)), mat, z.length); m.position.copy(c); z.forEach((t, i) => { M4.compose(new THREE.Vector3(t[0] - c.x, t[1] - c.y, t[2] - c.z), QQ.setFromAxisAngle(UP, t[3]), new THREE.Vector3(t[4], t[4] * t[5], t[4])); m.setMatrixAt(i, M4); }); m.castShadow = q !== 'sperre'; m.receiveShadow = true; g.add(m); g.cull.push([m, m.position, weit]);
      if (q === 'sperre') { const G0 = Scan.geo(q, null); G0.computeBoundingBox(); const b = G0.boundingBox, e = b.getSize(new THREE.Vector3()), o = b.getCenter(new THREE.Vector3()), bx = new THREE.BoxGeometry(e.x * .97, e.y * .93, e.z * .55); bx.translate(o.x, o.y - e.y * .02, o.z); bx.boundingSphere = m.geometry.boundingSphere; const f = new THREE.InstancedMesh(bx, fern, z.length); f.instanceMatrix = m.instanceMatrix; f.position.copy(c); f.castShadow = f.receiveShadow = true; g.add(f); } /* schlichter Kern: wirft den Schatten und bleibt in der Ferne stehen */ }; fn.pad = 4; tiles(l, size, fn); };
    if (!street) { const L = {}; for (let i = 0, k = 0; i < 260 && k < (wuest ? 90 : 60); i++) { const o = area(3, 110); if (!free(o.x, o.z, hw + 9) || slots.some(q => Math.hypot(q[0] - o.x, q[1] - o.z) < 27)) continue; k++; const q = wuest ? 'wfels0' : 'fels' + [0, 1, 3, 5][R() * 4 | 0], s = .5 + R() ** 2 * 1.5; (L[q] ||= []).push([o.x, Math.min(ter(o.x, o.z), o.y + 6) - .12 * s, o.z, R() * 6.28, s, .8 + R() * .4]); } for (const q in L) setz(L[q], q, wuest ? 'wfels' : 'fels', 160, 200, wuest ? 1 : 1.25);
      if (def.sz !== 'wueste') trees('busch', 420, 1.2, hw + 5, 190); }
    { const l = [], on = new Set(spr.p.map(q => q[0] * q[1] + (q[1] > 0 ? 1e6 : 0))), LB = 1.575; for (const sd of [-1, 1]) for (let s = LB / 2; s < T.len; s += LB) { const i = W(Math.floor(s / T.ds)); if (!on.has(i * sd + (sd > 0 ? 1e6 : 0))) continue; const j = W(i + 1), w = sd < 0 ? T.wl : T.wr, f = s / T.ds - Math.floor(s / T.ds), a = P(i, sd * (hw + w[i]), -.17), b = P(j, sd * (hw + w[j]), -.17); l.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f), -Math.atan2(b[2] - a[2], b[0] - a[0]) + (l.length % 2 ? 3.14159 : 0), 1, 1]); } setz(l, 'sperre', 'sperre', 45, 75, 1.15); }
  }
  // Häuser
  if (S.city) { const G = [[], [], []], hh = def.hills === 2 ? 24 : 38; for (let i = 0; i < S.city * 5 && G[0].length + G[1].length + G[2].length < S.city; i++) { const w = 12 + R() * 16, d = 12 + R() * 16, o = area(street ? 14 : 55, street ? 170 : 260); if (!free(o.x, o.z, Math.min(39, Math.hypot(w, d) / 2 + hw + 6)) || slots.some(q => Math.hypot(q[0] - o.x, q[1] - o.z) < 34)) continue; const t = Math.min(ter(o.x, o.z), o.y + 8), dd = T.dist(o.x, o.z), h = (10 + R() ** 2.2 * hh * (dd > 38 ? 2.4 : 1)); const hq = 4 * Math.max(3, Math.round(h / 4)) - .6, k = R() * 3 | 0; G[k].push([o.x, t, o.z, w, hq, d, o.a]); if (R() < .6) G[k].push([o.x, t, o.z, w * .55, hq + 3.4, d * .55, o.a]); }
    const warm = def.hills === 2 || def.o === 'Baku', pal = warm ? ['#e6cfa6', '#d9b48c', '#efe3cc'] : ['#aeb6bd', '#8fa3b3', '#d4d2ca'];
    const box = new THREE.BoxGeometry(1, 1, 1), fk = warm ? [0, 1, 1] : [2, 1, 2]; if (warm) pal.splice(0, 3, '#dcc09a', '#ddd3c0', '#e2c7a8'); box.translate(0, .5, 0); G.forEach((l, t) => { if (!l.length) return; const seed = 1 + (R() * 1e6 | 0), glass = fk[t] === 2, mat = houseMat(lam({ ...(Surf.foto && !glass ? { normalMap: Surf('putz').normalMap, normalScale: new THREE.Vector2(.8, .8) } : {}), map: facade(fk[t], pal[t], night, seed), roughness: glass ? .22 : .85, metalness: glass ? .3 : 0, ...(night ? { emissiveMap: facade(fk[t], pal[t], night, seed, true), emissive: 0xffffff, emissiveIntensity: .85 } : {}) })); if (!glass) matt(mat); mat.defines.NOSSR = 1;
      const fn = (q, sp) => { const c = sp.center.clone(), m = new THREE.InstancedMesh(view(box, new THREE.Sphere(new THREE.Vector3(), sp.radius)), mat, q.length); m.position.copy(c); q.forEach((b, i) => { M4.compose(new THREE.Vector3(b[0] - c.x, b[1] - 4 - c.y, b[2] - c.z), QQ.setFromAxisAngle(UP, -b[6]), new THREE.Vector3(b[3], b[4] + 4, b[5])); m.setMatrixAt(i, M4); }); m.castShadow = m.receiveShadow = true; m.renderOrder = 1; g.add(m); }; fn.pad = 110; tiles(l, 300, fn); }); }
  g.grass = new Grass(T, S, def, g, LIN(cv.clone()));
  g.posten = new Posten(T, g, night, rain); g.mitte = night ? -3.1 : rain ? -2.45 : -1.25;
  scene.add(g); return g;
}
const glow = rgb => canvasTex(64, 64, c => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(.25, `rgba(${rgb},.45)`); q.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = q; c.fillRect(0, 0, 64, 64); });
const gridS = i => -6 - i * 8, gridN = (T, i) => (i % 2 ? 1 : -1) * T.hw * .45;
function keepAdd(m) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; }
function disposeWorld(g) { g.posten && g.posten.weg(); g.lods.forEach(m => m.lod.forEach(q => q.dispose())); g.parent && g.parent.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.customDepthMaterial) o.customDepthMaterial.dispose(); if (o.material) { for (const k of ['map', 'emissiveMap', 'roughnessMap', 'normalMap']) { const t = o.material[k]; if (t && !t.shared) t.dispose(); } o.material.dispose(); } }); g.suns.forEach(l => l.shadow.map && l.shadow.map.dispose()); }
