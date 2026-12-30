// Umgebung nach echten Streckenfotos (Wikimedia Commons, nur als Vorlage angesehen): Farben je Strecke, Bäume, Leitplanken, Fassaden, Zuschauer
// asp Asphalt, kerb Randsteine, run bemalter Streifen neben der Bahn, tyre Gurt der Reifenstapel, seat Sitzfarbe
const STYLE = {
  'be-1925': { asp: '#74737a', kerb: ['#c22f26', '#e3b92f'], tyre: ['#c22f26', '#e3b92f'], seat: '#5fa58a', slant: 1 },
  'es-1991': { asp: '#5d5f63', seat: '#c23a30' },
  'it-1922': { asp: '#817d78', kerb: ['#c22f26', '#ecebe4', '#2f7f4c', '#ecebe4'], seat: '#d9dadb' },
  'jp-1962': { asp: '#7d777b', seat: '#5a78a8' },
  'gb-1948': { asp: '#7c7c7e', tyre: ['#e8e8e4', '#d2542c'], seat: '#4a6fae' },
  'mc-1929': { asp: '#6f6f70', tyre: ['#c4392f', '#ecebe4'], seat: '#2f62c0' },
  'us-2012': { asp: '#69645f', run: '#a92c2b', seat: '#8f3a34' },
  'br-1940': { asp: '#58585c', run: '#2f9561', seat: '#4a78b8' },
  'bh-2002': { asp: '#837e76', run: '#9b3a34', seat: '#c9b592' },
  'ae-2009': { asp: '#5e5b57', run: '#2b8f98', seat: '#c4b596' },
  'sg-2008': { asp: '#5f6064', kerb: ['#c22f26', '#ecebe4', '#e3b92f', '#ecebe4'], tyre: ['#d2542c', '#ecebe4'], seat: '#4a6fae' },
  'nl-1948': { asp: '#66676a', tyre: ['#e07a26', '#ecebe4'], seat: '#e07a26' },
  'at-1969': { asp: '#6e6e72', seat: '#39557f' },
  'hu-1986': { asp: '#737272', run: '#b8963a', seat: '#b9bab8' },
  'fr-1969': { asp: '#7a7978', kerb: ['#3f7fc0', '#ecebe4', '#c22f26', '#ecebe4'], seat: '#3f7fc0' },
  'us-2022': { asp: '#5c5e62', run: '#2b9fb0', seat: '#e0739a' },
  'mx-1962': { asp: '#69676a', kerb: ['#c22f26', '#ecebe4', '#2f7f4c', '#ecebe4'], run: '#2f8757' },
  'sa-2021': { asp: '#5a5b5f', run: '#2f8757' },
  'ru-2014': { asp: '#626367', kerb: ['#c22f26', '#ecebe4', '#2f62b8', '#ecebe4'], run: '#3a6ca8' },
  'it-1953': { kerb: ['#c22f26', '#ecebe4', '#2f7f4c', '#ecebe4'] }, 'it-1914': { kerb: ['#c22f26', '#ecebe4', '#2f7f4c', '#ecebe4'] }
};
const styleOf = id => ({ asp: '#706f70', kerb: ['#c22f26', '#ecebe4'], tyre: ['#c22f26', '#ecebe4'], seat: '#5a78a8', ...STYLE[id] });

// ---------- Netze nach Kacheln zerlegen: was hinter der Kamera liegt, wird gar nicht erst gezeichnet ----------
function chunks(geo, size = 380) {
  const p = geo.attributes.position.array, n = p.length / 9, m = new Map();
  for (let i = 0; i < n; i++) { const o = i * 9, k = Math.floor((p[o] + p[o + 3] + p[o + 6]) / 3 / size) * 4096 + Math.floor((p[o + 2] + p[o + 5] + p[o + 8]) / 3 / size); const l = m.get(k); l ? l.push(i) : m.set(k, [i]); }
  if (m.size < 2) return [geo];
  const out = []; m.forEach(l => { const g = new THREE.BufferGeometry(); for (const k in geo.attributes) { const a = geo.attributes[k], s = a.itemSize * 3, d = new Float32Array(l.length * s); l.forEach((t, i) => d.set(a.array.subarray(t * s, t * s + s), i * s)); g.setAttribute(k, new THREE.BufferAttribute(d, a.itemSize)); }
    g.computeBoundingSphere(); const c = g.boundingSphere.center.clone(), q = g.attributes.position.array; for (let i = 0; i < q.length; i += 3) { q[i] -= c.x; q[i + 1] -= c.y; q[i + 2] -= c.z; } g.boundingSphere.center.set(0, 0, 0); g.boundingBox = null; g.at = c; out.push(g); });
  geo.dispose(); return out;
}

// ---------- Bäume: gemalte Kronen aus tausenden Blättern, je Baum zwei Dreiecke ----------
const TREE = {
  laub:  { h: [9, 17], asp: .86, draw: (c, w, h, R, v) => crown(c, w, h, R, { hue: 84 + v * 5, sat: 34, lit: [11, 40], asp: .86, rx: .42, ry: .34, cy: .4, n: 34 }) },
  dry:   { h: [6, 12], asp: 1.1, draw: (c, w, h, R, v) => crown(c, w, h, R, { hue: 74 + v * 4, sat: 25, lit: [13, 41], asp: 1.1, rx: .44, ry: .25, cy: .36, n: 26 }) },
  tanne: { h: [13, 25], asp: .56, draw: fir },
  palme: { h: [8, 14], asp: .8, draw: palm }
};
function crown(c, w, h, R, o) {
  const X = x => w * (.5 + x), G = () => (R() + R() + R() - 1.5) / 1.5; c.lineCap = 'round';
  const limb = (x, y, a, l, t) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; c.strokeStyle = `hsl(32 14% ${14 + R() * 12}%)`; c.lineWidth = t; c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y1); c.stroke(); if (t > 3) for (let i = 0; i < 3; i++) limb(x1, y1, a + G() * .9, l * .62, t * .55); };
  const V = o.asp * h; limb(w / 2, h, -1.57 + G() * .05, h * .24, w * .045);
  const L = []; for (let i = 0; i < o.n; i++) { const a = R() * 6.28, r = Math.sqrt(R()); L.push([Math.cos(a) * r * o.rx * .8, o.cy + Math.sin(a) * r * o.ry * .82, .11 + R() * .09, R()]); } L.sort((a, b) => a[3] - b[3]);
  for (const [x, y, r, z] of L) { const n = 620 * (r / .12) ** 2 | 0; for (let i = 0; i < n; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * (.82 + R() * .34), dx = Math.cos(a) * q, dy = Math.sin(a) * q, up = (1 - dy) / 2, li = lerp(o.lit[0], o.lit[1], clamp(up * .72 + z * .3 - (y - o.cy) / o.ry * .16 + (R() - .5) * .3, 0, 1)); c.fillStyle = `hsl(${o.hue + (R() - .5) * 22 + up * -8} ${o.sat + R() * 14}% ${li}%)`; c.beginPath(); c.ellipse(X(x + dx * r), h * y + dy * r * V * .92, 1.4 + R() * 2.6, 1.6 + R() * 3.2, R() * 3.14, 0, 6.3); c.fill(); } }
}
function fir(c, w, h, R, v) {
  c.fillStyle = '#2b231c'; c.fillRect(w / 2 - 5, h * .1, 10, h * .9);
  for (let pass = 0; pass < 3; pass++) for (let y = h * .015; y < h * .94; y += h * .0085) { const t = y / h, r = w * (.03 + .45 * t ** .8) * (.86 + .14 * Math.sin(t * 46 + v * 2)) * (.62 + R() * .42) * (1 - pass * .27); for (const s of [-1, 1]) { const l = r * (.65 + R() * .45); for (let i = 0; i < 26; i++) { const k = R() ** .8, x = w / 2 + s * l * k, yy = y + l * k * .34 + (R() - .5) * 9, li = 7 + 13 * k * (.4 + R() * .8) + pass * 3; c.strokeStyle = `hsl(${132 + R() * 26} ${17 + R() * 13}% ${li}%)`; c.lineWidth = 1.2 + R() * 1.6; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + s * (4 + R() * 9), yy + 3 + R() * 9); c.stroke(); } } }
}
function palm(c, w, h, R, v) {
  const b = (v - 1.5) * w * .06, tx = w / 2 + b, ty = h * .33; for (let i = 0; i < 90; i++) { const t = i / 90, x = lerp(w / 2, tx, t * t), y = lerp(h, ty, t), r = lerp(12, 7, t); c.fillStyle = `hsl(33 ${14 + R() * 8}% ${25 + R() * 16}%)`; c.fillRect(x - r, y - 6, r * 2, 6.6); c.fillStyle = 'rgba(20,14,8,.45)'; c.fillRect(x + r * .2, y - 6, r * .8, 6.6); }
  for (let f = 0; f < 34; f++) { const a = -3.5 + 3.9 * R(), l = h * (.27 + R() * .1), dr = .55 + R() * .5, back = f < 14; let x = tx, y = ty, d = a; for (let i = 0; i < 34; i++) { const t = i / 34, sx = Math.cos(d) * l / 34, sy = Math.sin(d) * l / 34; d += (Math.cos(a) >= 0 ? 1 : -1) * dr * .075; for (const s of [-1, 1]) { const q = Math.sin(Math.PI * Math.min(1, t + .16)) * h * .062, e = d + s * (1.05 - t * .4); c.strokeStyle = `hsl(${78 + R() * 22} ${27 + R() * 12}% ${(back ? 13 : 21) + R() * 15 - (y > ty ? 3 : 0)}%)`; c.lineWidth = 2.1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(e) * q, y + Math.sin(e) * q + q * .28); c.stroke(); } x += sx; y += sy; } }
}
// ---------- Gescannte Objekte: ersetzen die gemalten Bäume, dazu Netze für Felsen und Betonsperren ----------
TREE.busch = { h: [.9, 2.1], asp: 1.05, draw: () => {} };
const Scan = { da: false, bild: {}, tex: {}, netz: {},
  async laden() {
    const lade = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; }), k = Object.keys(SCAN), im = await Promise.all(k.map(q => lade(SCAN[q]))), I = Object.fromEntries(k.map((q, i) => [q, im[i]]));
    // Helligkeit an die Beleuchtung im Spiel angleichen; dem Laubbaum etwas Gelb zurückgeben
    for (const [q, asp, g] of [['tanne', .6, [1.3, 1.32, 1.3]], ['laub', .92, [1.2, 1.4, 1.08]], ['dry', 1.2, [1.35, 1.35, 1.25]], ['busch', 1.05, [1.2, 1.35, 1]]]) { const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(I[q], 0, 0); const D = x.getImageData(0, 0, 2048, 1024), d = D.data; for (let i = 0; i < d.length; i += 4) { d[i] *= g[0]; d[i + 1] *= g[1]; d[i + 2] *= g[2]; } x.putImageData(D, 0, 0); TREE[q].asp = asp; TREE[q].draw = (z, w, h, R, v) => z.drawImage(c, v * 512, 0, 512, 1024, 0, 0, w, h); }
    { const c = this.bild.reifen = document.createElement('canvas'); c.width = 2048; c.height = 146; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(I.reifen, 0, 0); const D = x.getImageData(0, 0, 2048, 146), d = D.data; for (let i = 0; i < d.length; i += 4) { const l = d[i + 1], f = l > 120 ? 8 / l : 1; for (let j = 0; j < 3; j++) d[i + j] *= f; } x.putImageData(D, 0, 0); }
    for (const q of ['fels', 'wfels', 'sperre']) for (const t of ['d', 'n']) { const x = this.tex[q + t] = new THREE.Texture(I[q + '_' + t]); if (t === 'd') x.encoding = THREE.sRGBEncoding; x.anisotropy = 4; x.shared = true; x.needsUpdate = true; }
    const roh = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
    for (const [q, n] of Object.entries(SCAN_NETZ)) this.netz[q] = { p: new THREE.BufferAttribute(Float32Array.from(roh(n.p, Int16Array), v => v / 32767 * n.s), 3), r: new THREE.BufferAttribute(roh(n.r, Int8Array), 3, true), u: new THREE.BufferAttribute(roh(n.u, Uint16Array), 2, true) };
    this.da = true;
  },
  geo(q, kugel) { const n = this.netz[q], g = new THREE.BufferGeometry(); g.setAttribute('position', n.p); g.setAttribute('normal', n.r); g.setAttribute('uv', n.u); g.boundingSphere = kugel; return g; } };
const treeTex = {};
function treeAtlas(kind) {
  if (treeTex[kind]) return treeTex[kind]; const W = 2048, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true });
  for (let v = 0; v < 4; v++) { c.save(); c.beginPath(); c.rect(v * 512 + 4, 0, 504, H); c.clip(); c.translate(v * 512, 0); TREE[kind].draw(c, 512, H, rng(v * 77 + kind.length * 5), v); c.restore(); }
  // durchsichtige Stellen mit der mittleren Laubfarbe füllen, sonst bekommen die Ränder in der Ferne dunkle Säume
  const d = c.getImageData(0, 0, W, H).data, s = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 64) if (d[i + 3] > 200) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; } const o = new Uint8Array(d.length), Z = W * 4; for (let y = 0; y < H; y++) for (let i = 0, a = y * Z, b = (H - 1 - y) * Z; i < Z; i += 4) { const k = d[a + i + 3]; for (let j = 0; j < 3; j++) o[b + i + j] = k > 100 ? d[a + i + j] : s[j] / n; o[b + i + 3] = k; }
  const t = new THREE.DataTexture(o, W, H, THREE.RGBAFormat); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.shared = true; t.needsUpdate = true; return treeTex[kind] = t;
}
// Tafeln drehen sich zur Kamera (im Schattenbild zur Sonne); die Normale wölbt sich wie eine Krone
const CARD = (depth) => `#include <begin_vertex>
  { vec3 tc = instanceMatrix[3].xyz + modelMatrix[3].xyz; float tv = floor(fract(sin(dot(floor(tc.xz * 3.), vec2(12.99, 78.23))) * 437.5) * 8.), fl = step(4., tv); tv = mod(tv, 4.);
    ${depth ? 'vec2 tr = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0]));' : 'vec2 tq = cameraPosition.xz - tc.xz; vec2 tr = normalize(vec2(tq.y, -tq.x));'}
    transformed = vec3(tr.x * position.x, position.y, tr.y * position.x); vUv = vec2((mix(uv.x, 1. - uv.x, fl) + tv) * .25, uv.y);
    ${depth ? '' : `transformed.xz += tr * sin(time * 1.4 + tc.x * .3) * uv.y * uv.y * .012; vec3 tn = vec3(tr.x, 0., tr.y) * (uv.x - .5) * 2.2 + vec3(0., uv.y * 1.5 - .3, 0.) + vec3(-tr.y, 0., tr.x) * .55; tn += vec3(${CARD.sun}) * .3; vNormal = normalize((viewMatrix * vec4(tn, 0.)).xyz);`} }`;
function cardMat(tex, sun) {
  CARD.sun = sun.toArray().map(v => v.toFixed(3)).join(','); const m = matt(new THREE.MeshStandardMaterial({ map: tex, alphaTest: .42, roughness: 1 })); m.defines.NOSSR = 1;
  patch(m, 'card' + CARD.sun, { u: ['time'], vpre: 'uniform float time;\n', v: [['#include <begin_vertex>', CARD(false)]], f: [['#include <map_fragment>', 'vec4 tt = texture2D(map, vUv); vec2 tg = fwidth(vUv) * vec2(2048., 1024.); tt.a *= 1. + max(0., log2(max(tg.x, tg.y))) * .24; tt.rgb *= tt.rgb * .5 + .42; diffuseColor *= tt;'], ['#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * .05;']] });
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .42 }); patch(d, 'cardD', { v: [['#include <begin_vertex>', CARD(true)]] }); return [m, d];
}
const cardGeo = (kind, sphere) => { const g = new THREE.PlaneGeometry(TREE[kind].asp, 1); g.translate(0, .5, 0); g.boundingSphere = sphere; return g; };

// Ferner Waldsaum: Reihe kleiner Baumumrisse
function forestTex(kind, R) { return canvasTex(2048, 256, (c, w, h) => { const src = document.createElement('canvas'); src.width = 512; src.height = 1024; TREE[kind].draw(src.getContext('2d'), 512, 1024, rng(9), 1); for (let r = 0; r < 3; r++) for (let i = 0; i < 64; i++) { const H = h * (.96 - r * .2) * (.66 + R() * .34), W = H * TREE[kind].asp * (kind === 'tanne' ? 1 : 1.1), x = i / 64 * w + R() * 30; for (const e of [0, -w]) c.drawImage(src, x + e, h - H, W, H); } c.globalCompositeOperation = 'destination-over'; c.fillStyle = kind === 'tanne' ? '#1b2a22' : '#33422a'; c.fillRect(0, h * .62, w, h); }, 1); }

// ---------- Bilder für Leitplanke, Reifenstapel, Randstein, Zuschauer, Fassaden ----------
const armcoTex = R => canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#4c5046'; c.fillRect(0, 0, w, h); c.fillStyle = '#6a6f70'; for (let i = 0; i < 4; i++) c.fillRect(i * w / 4 + 56, 0, 12, h); for (let k = 0; k < 3; k++) { const y = 2 + k * 34, H = 31; for (let j = 0; j < H; j++) { const t = j / H, v = 128 + 46 * Math.sin(t * 12.56 + .6) - 14 * t; c.fillStyle = `rgb(${v | 0},${v + 4 | 0},${v + 6 | 0})`; c.fillRect(0, y + j, w, 1); } } for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${R() < .3 ? '110,74,46' : '60,62,60'},${R() * .16})`; c.fillRect(R() * w, R() * 104, 1 + R() * 26, 1 + R() * 3); } c.fillStyle = '#3f4446'; for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(i * w / 4 + 62, 17 + k * 34, 3, 0, 7); c.fill(); } }, 1);
const tyreTex = (R, [a, b], block) => canvasTex(Scan.da ? 2048 : 1024, Scan.da ? 256 : 128, (c, w, h) => { if (block) { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(i * w / 8, 0, w / 8, h); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(i * w / 8, h * .5 - 2, w / 8, 4); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(i * w / 8, 0, 4, h); c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(i * w / 8 + 5, 3, w / 8 - 10, 7); } } else { c.fillStyle = '#0c0c0d'; c.fillRect(0, 0, w, h); if (Scan.da) c.drawImage(Scan.bild.reifen, 0, 0, w, h); else for (let y = 0; y < 4; y++) for (let x = 0; x < 24; x++) { const X = (x + .5) * w / 24, Y = y * 32, q = c.createLinearGradient(X - 21, 0, X + 21, 0); q.addColorStop(0, '#0a0a0b'); q.addColorStop(.45, `rgb(${44 + R() * 12 | 0},${44 + R() * 10 | 0},46)`); q.addColorStop(1, '#0a0a0b'); c.fillStyle = q; c.fillRect(X - 20, Y + 2, 40, 28); c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(X - 20, Y + 15, 40, 2); } for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(i * w / 8, h * .05, w / 8, h * .4); } c.fillStyle = 'rgba(0,0,0,.2)'; for (let x = 0; x < 23; x++) { const q = c.createLinearGradient(x * w / 23, 0, (x + 1) * w / 23, 0); q.addColorStop(0, 'rgba(0,0,0,.42)'); q.addColorStop(.35, 'rgba(0,0,0,.05)'); q.addColorStop(.65, 'rgba(0,0,0,.05)'); q.addColorStop(1, 'rgba(0,0,0,.42)'); c.fillStyle = q; c.fillRect(x * w / 23, h * .05, w / 23 + 1, h * .4); } } for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(20,18,16,${R() * .2})`; c.fillRect(R() * w, R() * h, 2 + R() * 34, 1 + R() * 4); } }, 1);
const kerbTex = (R, K, wet, slant) => canvasTex(256, 1024, (c, w, h) => { const n = Math.max(4, K.length), H = h / n; c.fillStyle = '#ecebe4'; c.fillRect(0, 0, w, h); for (let i = -1; i <= n; i++) { c.fillStyle = K[(i + K.length * 2) % K.length]; c.beginPath(); const s = slant ? H * .7 : 0; c.moveTo(0, i * H); c.lineTo(w * .88, i * H + s); c.lineTo(w * .88, i * H + H + s); c.lineTo(0, i * H + H); c.fill(); } for (let y = 0; y < h; y += 16) { c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(0, y, w * .88, 4); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, y + 5, w * .88, 3); } for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(22,20,20,${R() * .2})`; c.fillRect(R() * w * .8, R() * h, 4 + R() * 26, 40 + R() * 260); } for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(90,86,80,${R() * .5})`; c.fillRect(R() * w, R() * h, 1 + R() * 4, 1 + R() * 4); } if (wet) { c.fillStyle = 'rgba(20,24,30,.42)'; c.fillRect(0, 0, w, h); } }, 1);
const crowdTex = (R, seat) => canvasTex(1024, 512, (c, w, h) => { const K = ['#d8d4cc', '#8e1f1c', '#c9c6bf', '#2b3a5c', '#23252b', '#e2ded6', '#5a6b80', '#b9782f', '#8f9aa6', '#3b3f47', '#a33a30', '#50606a'], n = 17, H = h / n; for (let y = 0; y < n; y++) { c.fillStyle = '#6d6e70'; c.fillRect(0, y * H, w, H); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, y * H + H * .78, w, H * .22); for (let x = 0; x < w; x += 11) { if (x % 256 < 14) { c.fillStyle = '#8b8c8c'; c.fillRect(x, y * H, 14, H * .8); continue; } c.fillStyle = seat; c.fillRect(x + 1, y * H + H * .3, 9, H * .5); const full = .62 + .3 * Math.sin(x * .013 + y * .5); if (R() < full) { const e = (R() - .5) * 3; c.fillStyle = K[R() * K.length | 0]; c.beginPath(); c.ellipse(x + 5.5 + e, y * H + H * .62, 4.8, H * .33, 0, 0, 7); c.fill(); c.fillStyle = ['#c39572', '#a87a58', '#d3a888', '#6e4a34', '#2e2a28', '#d8d4cc'][R() * 6 | 0]; c.beginPath(); c.ellipse(x + 5.5 + e, y * H + H * .23, 2.7, 3.6, 0, 0, 7); c.fill(); } } } }, 1);
// Verwitterung vom Betonfoto auf gemalte Flächen legen, nx = Kacheln über die Breite
function betonAuf(c, w, h, nx, ny) { if (!Surf.beton) return; c.save(); c.globalCompositeOperation = 'multiply'; for (let i = 0; i < nx; i++) for (let j = 0; j < Math.max(1, ny); j++) { const s = w / nx; c.drawImage(Surf.beton, 0, 0, 1024, 1024 * Math.min(1, h / s), i * s, j * s, s, Math.min(h, s)); } c.restore(); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, 0, w, h); }
// 16 × 16 m Fassade: 0 Altbau mit Läden, 1 Apartmenthaus mit durchgehenden Balkonen, 2 Glasfront
function facade(kind, wall, night, seed, emit) { return canvasTex(512, 512, (c, w, h) => { const R = rng(seed); c.fillStyle = emit ? '#000' : night ? '#3f424b' : wall; c.fillRect(0, 0, w, h); const lit = (x, y, a, b) => { const on = R() < .42, q = R(), r = R(); if (!emit || !on) return; const f = q < .4 ? '255,205,130' : q < .8 ? '255,228,188' : '205,222,255', z = .5 + r * .5, g = c.createLinearGradient(0, y, 0, y + b); /* Deckenlicht oben, Boden dunkel, Rollo unterschiedlich weit */ g.addColorStop(0, `rgba(${f},${z})`); g.addColorStop(.35, `rgba(${f},${z * .7})`); g.addColorStop(1, `rgba(${f},${z * .22})`); c.fillStyle = g; const t = r < .3 ? b * .45 * q : 0; c.fillRect(x, y + t, a, b - t);
    c.fillStyle = '#000'; c.fillRect(x + a * .5 - 1.5, y, 3, b); c.fillRect(x, y + b * .33, a, 3); if (q > .3) { c.fillStyle = `rgba(0,0,0,${.35 + r * .4})`; c.fillRect(x + a * (.08 + r * .5), y + b * .62, a * .3, b * .38); } };
    if (!emit && kind < 2) betonAuf(c, w, h, 2, 1); if (!emit && kind < 2) for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${R() < .5 ? '60,48,36' : '255,250,240'},${R() * .05})`; c.fillRect(R() * w, R() * h, 4 + R() * 40, 10 + R() * 60); }
    for (let f = 0; f < 4; f++) { const y = f * 128; if (kind === 2) { for (let i = 0; i < 8; i++) { const x = i * 64, v = R(); if (!emit) { const q = c.createLinearGradient(0, y, 0, y + 128); const s = night ? .25 : 1; q.addColorStop(0, `rgb(${(92 + v * 30) * s | 0},${(116 + v * 30) * s | 0},${(136 + v * 30) * s | 0})`); q.addColorStop(1, `rgb(${(48 + v * 20) * s | 0},${(64 + v * 20) * s | 0},${(80 + v * 20) * s | 0})`); c.fillStyle = q; c.fillRect(x + 2, y + 14, 60, 112); } lit(x + 2, y + 20, 60, 90); } if (!emit) { c.fillStyle = night ? '#2a2d33' : '#a9b0b4'; c.fillRect(0, y, w, 14); } continue; }
      if (kind === 1) { for (let i = 0; i < 4; i++) { const x = i * 128; if (!emit) { c.fillStyle = 'rgba(30,26,24,.55)'; c.fillRect(x + 6, y + 14, 116, 82); c.fillStyle = night ? '#14171d' : '#39444c'; c.fillRect(x + 14, y + 24, 44, 72); c.fillRect(x + 68, y + 24, 44, 72); if (!night && R() < .35) { c.fillStyle = R() < .5 ? '#c98a4a' : '#e6e0d0'; c.fillRect(x + 6, y + 14, 116, 24); } } lit(x + 14, y + 26, 44, 60); lit(x + 68, y + 26, 44, 60); } if (!emit) { c.fillStyle = night ? '#565962' : '#f0ebe0'; c.fillRect(0, y + 78, w, 32); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, y + 110, w, 9); c.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < w; i += 8) c.fillRect(i, y + 80, 2, 28); } continue; }
      for (let i = 0; i < 4; i++) { const x = i * 128 + 36; if (!emit) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - 6, y + 20, 68, 88); c.fillStyle = night ? '#14171d' : '#3b444a'; c.fillRect(x, y + 26, 56, 78); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + 26, y + 26, 4, 78); c.fillRect(x, y + 52, 56, 3); if (!night) { c.fillStyle = ['#5f7d6c', '#7d8c96', '#8a6a4c'][seed % 3]; if (R() < .8) { c.fillRect(x - 28, y + 24, 25, 82); c.fillRect(x + 59, y + 24, 25, 82); } } c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x - 8, y + 108, 72, 5); if (f % 2) { c.strokeStyle = 'rgba(25,25,28,.8)'; c.lineWidth = 2; for (let k = 0; k < 13; k++) { c.beginPath(); c.moveTo(x - 10 + k * 6.3, y + 74); c.lineTo(x - 10 + k * 6.3, y + 108); c.stroke(); } c.strokeRect(x - 10, y + 74, 76, 34); } } lit(x, y + 28, 56, 74); } if (!emit) { c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(0, y + 122, w, 4); } } }, 1); }
// Fassade wiederholt sich in echter Größe statt mit dem Haus gestreckt zu werden; das Dach bleibt glatt
const houseMat = m => patch(m, m.normalMap ? 'hausF' : 'haus', { f: m.normalMap ? [['#include <normal_fragment_maps>', swap('normal_fragment_maps', 'texture2D( normalMap, vUv )', 'texture2D( normalMap, vUv * 7. )')]] : [], v: [['#include <begin_vertex>', `#include <begin_vertex>
  { vec3 hs = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vUv = abs(normal.y) > .5 ? vec2(.004, .996) : vec2(uv.x * floor((abs(normal.x) > .5 ? hs.z : hs.x) / 4. + .5) * .25, uv.y * hs.y / 16.); }`]] });
