// Bewegung: Federung mit Feder und Dämpfer je Rad, Knochengerüste mit Skinning auf der Grafikkarte, Streckenposten

// ---------- Federung ----------
// Aufbau mit drei Freiheitsgraden (Heben, Nicken, Wanken) auf zwei bzw. vier Federbeinen; alle Kräfte je Kilogramm.
const FED = {
  car:  { w2: 420, d: 15, px: 2, pr: .5, hp: .42, hr: .16, aero: .0011, x: [1.75, 1.75, -1.7, -1.7], z: [-.79, .79, -.77, .77], lo: -.055, hi: .07, y: [.36, .36, .36, .36] },
  bike: { w2: 210, d: 12, px: .5, pr: 1, hp: .3, hr: 0, aero: .0004, x: [.73, -.72], z: [0, 0], lo: -.09, hi: .09, y: [.3, .32] } };
const huegel = s => Math.sin(s * 1.7) * .5 + Math.sin(s * 4.3 + 1.1) * .3 + Math.sin(s * 9.1 + .4) * .2;
function federung(T, c, dt, F, rain) {
  const f = c.fs || (c.fs = { z: 0, vz: 0, p: 0, vp: 0, r: 0, vr: 0, g: [0, 0, 0, 0], h: [0, 0, 0, 0], v: c.v, stoss: 0, halt: 1, auf: 0 }), n = F.x.length, v = c.v, s = c.dist || 0, i = c.i;
  const ax = clamp((v - f.v) / dt, -55, 20); f.v = v; f.ax = (f.ax || 0) + (ax - (f.ax || 0)) * Math.min(1, dt * 14);
  const ay = c.w != null && c.player ? v * c.w : v * v * T.lk[i], kuppe = clamp(v * v * (T.sl[T.W(i + 2)] - T.sl[T.W(i - 2)]) / (4 * T.ds), -14, 24), k = F.w2 / n, d = F.d / n * 2;
  let az = -F.aero * v * v - kuppe, ap = clamp(f.ax, -48, 16) * F.hp / F.px, ar = -clamp(ay, -50, 50) * F.hr / F.pr, un = 0; const kerb = Math.abs(T.k[i]) > .0045;
  for (let q = 0; q < n; q++) { const m = Math.abs(c.n + F.z[q]) - T.hw, l = s + F.x[q]; let g = huegel(l * .55 + q) * .0035 * Math.min(1, v / 20);
    if (kerb && m > -.1 && m < 1.3) g += .035 + .016 * Math.sin(l * 6.3); else if (m > 0) g += (m > 1.3 ? .032 : .012) * huegel(l * 1.3 + q * 2) * Math.min(1, v / 9);
    const alt = f.g[q]; f.g[q] = g += (alt - g) * Math.exp(-dt * 90); const vg = clamp((g - alt) / dt, -2.2, 2.2), h = f.z + F.x[q] * f.p - F.z[q] * f.r - g, vh = f.vz + F.x[q] * f.vp - F.z[q] * f.vr - vg; f.h[q] = h;
    let a = -k * h - d * vh; if (h < F.lo) a += (F.lo - h) * k * 9; if (h > F.hi) a = Math.min(a, 0); /* Rad hängt frei */ a = clamp(a, -9.8 / n * 2.2, 60); az += a; ap += a * F.x[q] / F.px; ar -= a * F.z[q] / F.pr; un += Math.abs(vg); if (c.sch && c.sch.rad[q]) { az -= a; ap -= a * F.x[q] / F.px; ar += a * F.z[q] / F.pr; f.h[q] = 0; if (h < -.1) { const e = (-.1 - h) * k * 12; az += e; ap += e * F.x[q] / F.px; ar -= e * F.z[q] / F.pr; } } }
  f.vz += az * dt; f.vp += ap * dt; f.vr += ar * dt; f.z = clamp(f.z + f.vz * dt, -.12, .16); f.p = clamp(f.p + f.vp * dt, -.07, .07); f.r = clamp(f.r + f.vr * dt, -.08, .08);
  f.stoss += (Math.min(1, un / n / 1.1) - f.stoss) * Math.min(1, dt * 12); f.halt = 1 - .09 * f.stoss; f.auf = Math.min(...f.h.slice(0, n)) < F.lo * .92 && v > 40 ? 1 : 0;
}
// Aufbau verschieben und die Räder dagegen halten, damit sie auf der Straße bleiben
function federPose(c, m, F) { const f = c.fs; if (!f) return; m.position.y += f.z; m.rotation.z += f.p; if (F.hr) m.rotation.x = f.r; F.x.forEach((x, q) => { m.w[q].position.y = F.y[q] - clamp(f.h[q], -.075, .085); }); }

// ---------- Knochengerüst ----------
// Je Figur eine Zeile in einer Fließkommatextur: 16 Knochen mit je drei Texeln (3 x 4 Matrix). Der Vertex-Shader mischt zwei Knochen je Eckpunkt.
const KN = 24;
class Gerippe {
  constructor(rows) { this.tex = new THREE.DataTexture(new Float32Array(KN * 3 * rows * 4), KN * 3, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.shared = true; this.tex.needsUpdate = true; this.u = { value: this.tex }; }
  set(row, b) { this.tex.image.data.set(b, row * KN * 12); this.tex.needsUpdate = true; }
  mat(m) { const old = m.onBeforeCompile, key = m.customProgramCacheKey(), u = this.u; m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.uniforms.knochen = u;
      s.vertexShader = `uniform highp sampler2D knochen; attribute float aRow; attribute vec3 aKn;
        vec3 knoch(vec3 p, float w) { int y = int(aRow + .5) - 1; vec3 o = vec3(0.); for (int j = 0; j < 2; j++) { int b = int((j == 0 ? aKn.x : aKn.y) + .5) * 3; float g = j == 0 ? aKn.z : 1. - aKn.z; if (g > .004) { vec4 v = vec4(p, w); o += g * vec3(dot(texelFetch(knochen, ivec2(b, y), 0), v), dot(texelFetch(knochen, ivec2(b + 1, y), 0), v), dot(texelFetch(knochen, ivec2(b + 2, y), 0), v)); } } return o; }
        ` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (aRow > .5) transformed = knoch(transformed, 1.);').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  if (aRow > .5) objectNormal = normalize(knoch(objectNormal, 0.));'); };
    m.customProgramCacheKey = () => key + '|kn'; return m; }
}
const kV = (x, y, z) => new THREE.Vector3(x, y, z), kA = kV(), kB = kV(), kQ = new THREE.Quaternion(), kM = new THREE.Matrix4(), kN = new THREE.Matrix4(), kE = new THREE.Euler();
// Knochen von a0-b0 (Ruhelage) nach a1-b1 legen; dreh = zusätzliche Drehung vorweg
function knochen(o, i, M) { const e = M.elements, q = i * 12; for (let r = 0; r < 3; r++) for (let s = 0; s < 4; s++) o[q + r * 4 + s] = e[s * 4 + r]; }
function strecke(o, i, a0, b0, a1, b1) { kQ.setFromUnitVectors(kA.subVectors(b0, a0).normalize(), kB.subVectors(b1, a1).normalize()); kM.makeRotationFromQuaternion(kQ).setPosition(a1); kN.makeTranslation(-a0.x, -a0.y, -a0.z); knochen(o, i, kM.multiply(kN)); }
function drehen(o, i, um, nach, x, y, z) { kM.makeRotationFromEuler(kE.set(x, y, z, 'YZX')).setPosition(nach); kN.makeTranslation(-um.x, -um.y, -um.z); kM.multiply(kN); if (o) knochen(o, i, kM); return kM; }
// Zwei-Knochen-IK: Lage von Ellbogen oder Knie, damit Hand bzw. Fuß das Ziel erreicht
function beuge(a, c, l1, l2, pol) { const d = kV().subVectors(c, a), l = clamp(d.length(), Math.abs(l1 - l2) + .01, l1 + l2 - .002); d.normalize(); const x = (l * l + l1 * l1 - l2 * l2) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pol.clone().addScaledVector(d, -pol.dot(d)).normalize(); return a.clone().addScaledVector(d, x).addScaledVector(p, h); }

// ---------- Motorradfahrer ----------
const FA = { P: kV(-.42, .9, 0), M: kV(-.2, .99, 0), S: kV(.03, 1.08, 0), N: kV(.1, 1.09, 0), K: kV(.24, 1.17, 0), a: {} };
for (const s of [-1, 1]) FA.a[s] = { sh: kV(.03, 1.08, s * .2), el: kV(.13, .9, s * .36), ha: kV(.4, .9, s * .29), hi: kV(-.42, .9, s * .13), kn: kV(.04, .7, s * .28), fu: kV(-.3, .44, s * .225) };
const FA_L = { oa: FA.a[1].sh.distanceTo(FA.a[1].el), ua: FA.a[1].el.distanceTo(FA.a[1].ha), os: FA.a[1].hi.distanceTo(FA.a[1].kn), us: FA.a[1].kn.distanceTo(FA.a[1].fu) };
// Knochen: 0 Becken, 1 Brust, 2 Kopf, dann je Seite Oberarm, Unterarm, Oberschenkel, Unterschenkel
const FA_SEG = [[FA.P, FA.M, .13], [FA.M, FA.S, .15], [FA.N, FA.K, .12]]; for (const s of [-1, 1]) { const q = FA.a[s]; FA_SEG.push([q.sh, q.el, .055], [q.el, q.ha, .045], [q.hi, q.kn, .08], [q.kn, q.fu, .055]); }
function gewichte(g, mat) { const p = g.attributes.position, o = new Float32Array(p.count * 3), v = kV(), t = kV(), L = new THREE.Line3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (/Helmet|Visor/.test(mat)) { o.set([2, 2, 1], i * 3); continue; } const D = FA_SEG.map(([a, b, r], k) => { L.set(a, b).closestPointToPoint(v, true, t); return [Math.max(.004, t.distanceTo(v) - r + (k === 2 ? .05 : 0)), k]; }).sort((a, b) => a[0] - b[0]), w0 = D[0][0] ** -2, w1 = D[1][0] ** -2; o.set([D[0][1], D[1][1], w0 / (w0 + w1)], i * 3); } g.setAttribute('aKn', new THREE.BufferAttribute(o, 3)); return g; }
const zeilen = (g, max, ab) => { g.setAttribute('aRow', new THREE.InstancedBufferAttribute(Float32Array.from({ length: max }, (_, i) => i + ab + 1), 1)); return g; };
// k = Schräglage -1..1, auf = Oberkörper aufgerichtet, fall = Zeit seit dem Sturz, jubel = Arm hoch
function fahrerPose(o, k, auf, lenk, fall, jubel, t, stoss) {
  const ak = Math.abs(k), P = kV(-.42 - .06 * auf, .9 + .025 * auf + stoss * .5, k * .17), S = kV(.03 - .13 * auf, 1.08 + .17 * auf - .05 * ak + stoss * .3 + Math.sin(t * 1.9) * .004, k * .27), roll = k * .22; if (fall > 0) { const f = Math.min(1, fall * 2); S.y += .12 * f; S.x -= .1 * f; }
  const nick = Math.atan2(S.y - P.y, S.x - P.x) - Math.atan2(FA.S.y - FA.P.y, FA.S.x - FA.P.x), gier = -Math.atan2(S.z - P.z, .5);
  const B = drehen(o, 0, FA.P, P, roll * .5, gier * .4, nick * .5).clone(), C = drehen(o, 1, FA.S, S, roll, gier, nick).clone(), N = FA.N.clone().applyMatrix4(C);
  drehen(o, 2, FA.N, N, -k * .42 + (fall > 0 ? Math.sin(t * 9) * .3 : 0), -k * .5, nick * .2 - ak * .06 + auf * .06);
  for (const s of [-1, 1]) { const q = FA.a[s], b = s < 0 ? 3 : 7, sh = q.sh.clone().applyMatrix4(C), hi = q.hi.clone().applyMatrix4(B), innen = Math.max(0, k * s); let ha = q.ha.clone(), fu = q.fu.clone(); ha.x -= s * lenk * .07;
    if (fall > 0) { const f = Math.min(1, fall * 3); ha.lerp(kV(.2 + Math.sin(t * 7 + s) * .2, 1.25 + Math.cos(t * 8 + s * 2) * .2, s * .55), f); fu.lerp(kV(-.75 + Math.sin(t * 6 + s * 2) * .2, .6 + Math.cos(t * 7 + s) * .15, s * .3), f); }
    else if (jubel > 0 && s < 0) ha.lerp(kV(.05 + Math.sin(t * 6) * .06, 1.62 + Math.sin(t * 12) * .05, s * .42), jubel);
    const el = beuge(sh, ha, FA_L.oa, FA_L.ua, kV(-.15, -.55 + jubel * .3, s * (1 + innen * .6))), kn = beuge(hi, fu, FA_L.os, FA_L.us, kV(.8 - innen * .45, .25 - innen * .5, s * (.35 + innen * 1.7)));
    strecke(o, b, q.sh, q.el, sh, el); strecke(o, b + 1, q.el, q.ha, el, ha); strecke(o, b + 2, q.hi, q.kn, hi, kn); strecke(o, b + 3, q.kn, q.fu, kn, fu); }
  return o; }

// ---------- Streckenposten ----------
// Stehende Figur aus einfachen Körpern mit demselben Skinning; die Flagge hängt an vier weiteren Knochen
const PO = { P: kV(0, .95, 0), S: kV(0, 1.42, 0), N: kV(0, 1.52, 0), a: {} }; for (const s of [-1, 1]) PO.a[s] = { sh: kV(0, 1.42, s * .19), el: kV(-.02, 1.14, s * .25), ha: kV(.04, .88, s * .27), hi: kV(0, .93, s * .1), kn: kV(.02, .5, s * .11), fu: kV(0, .08, s * .12) };
const PO_L = { oa: PO.a[1].sh.distanceTo(PO.a[1].el), ua: PO.a[1].el.distanceTo(PO.a[1].ha), os: PO.a[1].hi.distanceTo(PO.a[1].kn), us: PO.a[1].kn.distanceTo(PO.a[1].fu) };
function postenNetz() { const P = [], N = [], C = [], K = [], dazu = (g, c, b) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, f = LIN(new THREE.Color(c)); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(f.r, f.g, f.b); K.push(b, b, 1); } };
  const rohr = (a, b, r0, r1, c, k) => { const l = a.distanceTo(b), g = new THREE.CylinderGeometry(r1, r0, l, 8, 1, true); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(kV(0, 1, 0), kV().subVectors(b, a).normalize())); g.translate(a.x, a.y, a.z); dazu(g, c, k); }, kugel = (p, r, c, k, sx = 1, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 10, 7); g.scale(sx, sy, sz); g.translate(p.x, p.y, p.z); dazu(g, c, k); };
  const or = '#e8641b', gr = '#d9dbd2', dk = '#20242c', ha = '#c99a7c'; kugel(kV(0, .98, 0), .15, or, 0, .8, .85, 1.1); rohr(kV(0, .95, 0), kV(0, 1.2, 0), .145, .15, or, 0); rohr(kV(0, 1.17, 0), kV(0, 1.21, 0), .156, .156, gr, 1); rohr(kV(0, 1.2, 0), kV(0, 1.45, 0), .15, .17, or, 1); kugel(kV(0, 1.43, 0), .17, or, 1, .75, .5, 1.12); rohr(kV(0, 1.45, 0), kV(0, 1.58, 0), .055, .055, ha, 2); kugel(kV(.01, 1.66, 0), .105, ha, 2, 1, 1.18, .9); kugel(kV(-.005, 1.71, 0), .118, '#f2f2ee', 2, 1.05, .82, 1); kugel(kV(.1, 1.69, 0), .07, '#f2f2ee', 2, 1.1, .2, 1);
  for (const s of [-1, 1]) { const q = PO.a[s], b = s < 0 ? 3 : 7; rohr(q.sh, q.el, .062, .05, or, b); kugel(q.el, .05, or, b + 1); rohr(q.el, q.ha, .05, .038, or, b + 1); kugel(q.ha, .046, '#efefe8', b + 1); rohr(q.hi, q.kn, .092, .066, or, b + 2); kugel(q.kn, .066, or, b + 3); rohr(q.kn, q.fu, .066, .05, or, b + 3); rohr(kV(q.fu.x, .24, q.fu.z), kV(q.fu.x, .28, q.fu.z), .064, .064, gr, b + 3); kugel(kV(.05, .06, q.fu.z), .065, dk, b + 3, 1.9, .8, .9); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aKn', new THREE.Float32BufferAttribute(K, 3)); return g; }
function flaggenNetz() { const h = PO.a[1].ha, g = new THREE.PlaneGeometry(.95, .68, 12, 5), p = g.attributes.position, k = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + .475, u = x / .95 * 3, b = Math.min(2, u | 0), f = u - b; k.push(12 + b, Math.min(15, 13 + b), 1 - f); p.setXYZ(i, h.x + x, h.y + p.getY(i) + .78, h.z); } g.setAttribute('aKn', new THREE.Float32BufferAttribute(k, 3)); return g; }
function stabNetz() { const h = PO.a[1].ha, g = new THREE.CylinderGeometry(.013, .013, 1.25, 6); g.translate(h.x, h.y + .52, h.z); g.setAttribute('aKn', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [12, 12, 1]).flat(), 3)); return g; }
// jubel/wink: 0 = steht und schaut den Wagen nach, 1 = schwenkt die Flagge
function postenPose(o, wink, kopf, t, ph) { const sw = Math.sin(t * .9 + ph) * .02, P = kV(sw * .4, .95, sw), S = kV(sw, 1.42 + Math.sin(t * 1.7 + ph) * .004, sw * 1.6 + wink * Math.sin(t * 5.2 + ph) * .035), B = drehen(o, 0, PO.P, P, 0, kopf * .12, 0).clone(), C = drehen(o, 1, PO.S, S, wink * Math.sin(t * 5.2 + ph) * .1, kopf * .3, 0).clone(); drehen(o, 2, PO.N, PO.N.clone().applyMatrix4(C), 0, kopf, -.05);
  for (const s of [-1, 1]) { const q = PO.a[s], b = s < 0 ? 3 : 7, sh = q.sh.clone().applyMatrix4(C), hi = q.hi.clone().applyMatrix4(B), fu = q.fu, a = Math.sin(t * 5.2 + ph), ha = s > 0 ? kV(.06, .9, .27).lerp(kV(.3, 1.72 + .12 * Math.cos(t * 10.4 + ph * 2), .22 + a * .34), wink) : kV(.08, .96, -.2 - .1 * wink), el = beuge(sh, ha, PO_L.oa, PO_L.ua, kV(-.4, -.4, s)), kn = beuge(hi, fu, PO_L.os, PO_L.us, kV(1, 0, s * .1)); strecke(o, b, q.sh, q.el, sh, el); strecke(o, b + 1, q.el, q.ha, el, ha); strecke(o, b + 2, q.hi, q.kn, hi, kn); strecke(o, b + 3, q.kn, q.fu, kn, fu);
    if (s > 0) { const M = drehen(null, 0, q.ha, ha, a * .95 * wink, .15, -.35).clone(), v = Math.cos(t * 5.2 + ph); let L = M; for (let i = 0; i < 4; i++) { if (i) { const x = q.ha.x + i * .317, w = -v * .5 * wink + Math.sin(t * 9 - i * 1.5 + ph) * .38; L = L.clone().multiply(kN.makeTranslation(x, 0, q.ha.z)).multiply(kM.makeRotationY(w)).multiply(kN.makeTranslation(-x, 0, -q.ha.z)); } knochen(o, 12 + i, L); } } }
  return o; }
class Posten {
  constructor(T, g, night, rain) { this.g = g; this.l = []; const n = Math.min(26, Math.max(10, Math.round(T.len / 260))); for (let k = 0; k < n; k++) { const s = 24 + k * T.len / n, i = T.W(Math.round(s / T.ds)), sd = k === 0 ? 1 : T.k[i] > 0 ? -1 : T.k[i] < 0 ? 1 : k % 2 ? 1 : -1; if (inTunnel(T, i) && T.def.tunnel || T.br[i]) continue; const e = sd * (T.hw + (sd < 0 ? T.wl : T.wr)[i] + 1.15), p = kV(T.x[i] + T.rx[i] * e, T.y[i] + .3, T.z[i] + T.rz[i] * e), a = Math.atan2(-T.rz[i] * sd, -T.rx[i] * sd); this.l.push({ i, p, a, ph: k * 2.4, w: 0, b: new Float32Array(KN * 12), k: 0 }); }
    const m = this.l.length; this.r = new Gerippe(Math.max(1, m)); const S = o => { const q = new THREE.MeshStandardMaterial(o); q.defines.NOSSR = 1; return this.r.mat(q); }, dep = this.r.mat(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: 2 })), mach = (geo, mat, max = m, ab = 0) => { const q = new THREE.InstancedMesh(zeilen(geo, max, ab), mat, max); q.count = 0; q.frustumCulled = false; q.castShadow = true; q.receiveShadow = true; q.customDepthMaterial = dep; g.add(q); return q; };
    const karo = canvasTex(128, 96, (c, w, h) => { for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * 16, y * 16, 16, 16); } });
    this.leib = mach(postenNetz(), S({ vertexColors: true, roughness: .8 })); this.fl = mach(flaggenNetz(), S({ side: 2, roughness: .7 })); this.fl.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m * 3).fill(1), 3); this.ka = mach(flaggenNetz(), S({ side: 2, roughness: .7, map: karo })); this.st = mach(stabNetz(), S({ color: 0x8a6a45 }));
    const box = new THREE.BoxGeometry(1.3, .9, 1.3); box.translate(0, -.45, 0); this.so = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0x55585a, roughness: .9 }), m); this.so.receiveShadow = true; this.so.frustumCulled = false; this.l.forEach((q, i) => this.so.setMatrixAt(i, kM.makeRotationY(-q.a).setPosition(q.p))); g.add(this.so); }
  tick(T, cars, me, state, cam, t, dt) { let n = 0, f = 0, z = 0; for (const q of this.l) { if (q.p.distanceToSquared(cam.position) > 200 ** 2) continue; let not = 0, nah = null, nd = 1e9; for (const c of cars) { const d = (c.x - q.p.x) ** 2 + (c.z - q.p.z) ** 2; if (d < nd) { nd = d; nah = c; } const v = ((c.i - q.i) % T.N + T.N) % T.N; if (state === 'race' && c.dist > 60 && (v < 90 || v > T.N - 12) && !c.weg && (c.los || c.v < 7 || c === me && c.surf < 1)) not = 1; }
      const ziel = state === 'done'; q.w += ((not || ziel ? 1 : 0) - q.w) * Math.min(1, dt * 5); let y = nah ? Math.atan2(nah.z - q.p.z, nah.x - q.p.x) - q.a : 0; y = clamp(-Math.atan2(Math.sin(y), Math.cos(y)), -1.25, 1.25); q.k += (y - q.k) * Math.min(1, dt * 7); postenPose(q.b, q.w, q.k, t, q.ph); this.r.set(n, q.b); kM.makeRotationY(-q.a).setPosition(q.p); this.leib.setMatrixAt(n, kM);
      if (q.w > .03) { const m = ziel ? this.ka : this.fl, j = ziel ? z++ : f++; m.setMatrixAt(j, kM); m.geometry.attributes.aRow.setX(j, n + 1); if (!ziel) this.fl.instanceColor.setXYZ(j, .95, .62, .01); this.st.setMatrixAt(z + f - 1, kM); this.st.geometry.attributes.aRow.setX(z + f - 1, n + 1); } n++; }
    for (const [m, c] of [[this.leib, n], [this.fl, f], [this.ka, z], [this.st, f + z]]) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aRow.needsUpdate = true; } this.fl.instanceColor.needsUpdate = true; }
  weg() { this.r.tex.dispose(); }
}
