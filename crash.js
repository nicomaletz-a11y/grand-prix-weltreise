// Crash-Physik: Starrkörper mit Impulsen an Kontaktpunkten, Schäden an der Karosserie, abgerissene Teile und Räder
const cV = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cR = cV(), cP = cV(), cT = cV(), cF = cV(), cS = cV(), cN = cV(), cX = cV(), cQ = new THREE.Quaternion(), cH = {};
const BAU = {
  car: { cg: cV(0, .34, 0), I: cV(2.6, .55, .6), rad: [[1.75, -.34, -.79], [1.75, -.34, .79], [-1.7, -.34, -.77], [-1.7, -.34, .77]], pkt: [[2.75, -.2, -.5], [2.75, -.2, .5], [-.5, .7, 0], [-2.4, .6, -.42], [-2.4, .6, .42], [.1, .22, -.72], [.1, .22, .72], [1.2, -.28, 0], [-1.6, -.28, 0]], mu: .42 },
  bike: { cg: cV(0, .55, 0), I: cV(9, 3.2, 3.2), rad: [[.73, -.55, 0], [-.72, -.55, 0]], pkt: [[.45, .35, -.32], [.45, .35, .32], [-.1, -.2, -.28], [-.1, -.2, .28], [-.9, .36, 0], [.95, .25, 0]], mu: .4 },
  reiter: { cg: cV(-.15, .95, 0), I: cV(9, 5, 5), rad: [], pkt: [[.42, .22, 0], [.18, .13, -.2], [.18, .13, .2], [-.28, -.05, -.16], [-.28, -.05, .16], [-.12, -.5, -.22], [-.12, -.5, .22], [.5, -.05, -.3], [.5, -.05, .3]], mu: .62 } };
class Korper {
  constructor(b, p, q, v, w) { this.b = b; this.p = p; this.q = q; this.v = v; this.w = w; this.f = cQ.clone(); }
  // Drehwirkung: Trägheit im Körpersystem
  dreh(t) { return t.applyQuaternion(cQ.copy(this.q).invert()).multiply(this.b.I).applyQuaternion(this.q); }
  stoss(r, J) { this.v.add(J); this.w.add(this.dreh(cX.crossVectors(r, J))); }
  tempo(r, o) { return o.crossVectors(this.w, r).add(this.v); }
  traeg(r, n) { return 1 + this.dreh(cX.crossVectors(r, n)).cross(r).dot(n); }
  weiter(dt) { this.p.addScaledVector(this.v, dt); const w = this.w, l = w.length(); if (l > 14) w.multiplyScalar(14 / l); if (l > 1e-5) this.q.premultiply(cQ.setFromAxisAngle(cX.copy(w).divideScalar(l), Math.min(l, 14) * dt)).normalize(); }
  matrix(o) { return o.makeRotationFromQuaternion(this.q).setPosition(cX.copy(this.b.cg).negate().applyQuaternion(this.q).add(this.p)); }
}
// Ein Zeitschritt: Schwerkraft, Boden (Räder rollen längs und rutschen quer), Streckenbegrenzung. treffer(dv, r, wand) meldet harte Kontakte.
function korperSchritt(T, K, i, dt, rutsch, weg, treffer) {
  K.v.y -= 9.8 * dt; K.v.multiplyScalar(Math.exp(-.06 * dt)); K.w.multiplyScalar(Math.exp(-.7 * dt)); const L = locate(T, K.p.x, K.p.z, i, cH), j = L.i, gx = T.dx[j] * T.sl[j], gz = T.dz[j] * T.sl[j], rau = Math.abs(L.n) > T.hw + 1.3 ? 1 : 0;
  cF.set(1, 0, 0).applyQuaternion(K.q); cF.y = 0; cF.normalize(); let boden = 0;
  const punkt = (a, rad) => { cR.set(a[0], a[1], a[2]).applyQuaternion(K.q); const t = L.y + gx * cR.x + gz * cR.z + (rau ? .03 * Math.sin((K.p.x + cR.x) * 2.1) * Math.sin((K.p.z + cR.z) * 1.7) : 0) - (K.p.y + cR.y); if (t <= 0) return; boden++; K.tempo(cR, cP); const vn = cP.y, k = K.traeg(cR, cN.set(0, 1, 0)), ziel = (vn < -1.2 ? -vn * .22 : 0) + Math.min(t * 7, 1.4), J = Math.max(0, ziel - vn) / k; if (!J) return; if (!rad && vn < -2.5) treffer(-vn, a, 0);
    K.stoss(cR, cT.set(0, J, 0)); K.tempo(cR, cP); cP.y = 0; const mu = rad ? 1.05 * rutsch : K.b.mu + rau * .25; if (rad) { const l = cP.dot(cF); cS.copy(cP).addScaledVector(cF, -l); const ls = cS.length(); if (ls > .01) K.stoss(cR, cT.copy(cS).multiplyScalar(-Math.min(ls / 1.8, mu * J) / ls)); K.stoss(cR, cT.copy(cF).multiplyScalar(-clamp(l / 1.8, -.3 * J * rutsch - rau * .2 * J, .3 * J * rutsch + rau * .2 * J))); } else { const l = cP.length(); if (l > .01) K.stoss(cR, cT.copy(cP).multiplyScalar(-Math.min(l / 2, mu * J) / l)); } };
  K.b.rad.forEach((a, q) => punkt(weg && weg[q] ? [a[0], -.26, a[2] * .7] : a, !(weg && weg[q]))); for (const a of K.b.pkt) punkt(a, 0);
  let tief = 0, sd0 = 0; for (const l of [K.b.rad, K.b.pkt]) for (const a of l) { cR.set(a[0], a[1], a[2] * (l === K.b.rad ? 1.2 : 1)).applyQuaternion(K.q); const n = L.n + cR.x * T.rx[j] + cR.z * T.rz[j], sd = n < 0 ? -1 : 1, d = Math.abs(n) - T.hw - (sd < 0 ? T.wl : T.wr)[j]; if (d <= 0) continue; if (d > tief) { tief = d; sd0 = sd; } cN.set(-sd * T.rx[j], 0, -sd * T.rz[j]); const vn = K.tempo(cR, cP).dot(cN); if (vn >= 0) continue; const J = -vn * 1.2 / K.traeg(cR, cN); if (J > 1.5) treffer(J, a, 1); K.stoss(cR, cT.copy(cN).multiplyScalar(J)); cS.copy(cP).addScaledVector(cN, -vn); const l2 = cS.length(); if (l2 > .1) K.stoss(cR, cT.copy(cS).multiplyScalar(-Math.min(l2 / 2.2, .3 * J) / l2)); if (J > 6 && a[1] < 0) K.v.y += Math.min(1.3, J * .045); }
  if (tief > 0) { K.p.x -= sd0 * T.rx[j] * tief; K.p.z -= sd0 * T.rz[j] * tief; }
  K.weiter(dt); const u = L.y + .02; if (K.p.y < u) K.p.y = u; return L; }

// Schaden merken: Beulen (Ort, Tiefe, Richtung), Flügel, Räder
const heil = () => ({ b: [0, 0, 0, 0, 0, 0, 0, 0], fl: 0, fr: 0, hr: 0, rad: [0, 0, 0, 0], summe: 0 });
function beule(s, x, z, tief) { const a = Math.atan2(-z * .8, -x * .35), o = s.b[2] <= s.b[6] ? 0 : 4, nah = [0, 4].find(q => s.b[q + 2] > 0 && Math.hypot(s.b[q] - x, s.b[q + 1] - z) < .7), q = nah ?? o; if (nah == null && s.b[q + 2] > tief) return; s.b[q] = x; s.b[q + 1] = z; s.b[q + 2] = Math.min(.42, (nah != null ? s.b[q + 2] : 0) + tief); s.b[q + 3] = a; }
// Vertex-Shader: Blech eindrücken und zerknittern, abgerissene Flügel bis auf den Stumpf einklappen
function beulMat(m) { const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.vertexShader = `attribute vec4 aBeA, aBeB; attribute vec3 aBruch;
  void beul(inout vec3 p, vec4 b) { if (b.z < .01) return; float d = distance(p.xz, b.xy), k = exp(-d * d * 2.2) * b.z; vec3 n = vec3(sin(p.x * 23. + p.y * 17.), sin(p.y * 29. + p.z * 13.), sin(p.z * 31. + p.x * 11.)); p.xz += vec2(cos(b.w), sin(b.w)) * k; p += n * k * .16; p.y = mix(p.y, p.y * .82 + .04, min(k * 2., 1.)); }
  ` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  beul(transformed, aBeA); beul(transformed, aBeB);
  { float s = sign(transformed.z), r = .19 + .05 * sin(position.x * 37.); if (position.x > 2.06 && position.y < .42 && abs(position.z) > r && (s < 0. ? aBruch.x : aBruch.y) > .5) { transformed.z = s * r; transformed.y *= .9; } if (aBruch.z > .5 && position.x < -2.02 && position.y > .5) { transformed.y = .47 + .04 * sin(position.z * 31.); transformed.x = max(transformed.x, -2.3); transformed.z *= .5; } }`); }; m.customProgramCacheKey = () => key + '|be'; return m; }

// Trümmer: Splitter, Flügelteile und Räder mit eigener Flugbahn
class Truemmer {
  constructor(scene) { this.l = []; this.n = 110; const g = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + .16 * Math.sin(p.getZ(i) * 9 + 1), p.getY(i) + .5 * Math.sin(p.getX(i) * 5 + p.getZ(i) * 3), p.getZ(i) + .14 * Math.sin(p.getX(i) * 11)); g.computeVertexNormals(); const mat = new THREE.MeshStandardMaterial({ roughness: .45, metalness: .1, side: 2 }); mat.defines.NOSSR = 1; const m = this.m = new THREE.InstancedMesh(g, mat, this.n); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 3), 3); scene.add(m); }
  wirf(p, v, s, col, i, rad = null, rr = .36) { if (this.l.length >= this.n) { const k = this.l.findIndex(q => !q.rad); if (k >= 0) this.l.splice(k, 1); } const z = () => Math.random() - .5; this.l.push({ p: p.clone(), v: v.clone(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(z() * 6, z() * 6, z() * 6)), w: cV(z() * 22, z() * 22, z() * 22), s, col, i, t: 0, rad, r: rr, a: Math.atan2(v.z, v.x), roll: 0, kipp: 0 }); }
  leer() { for (const q of this.l) if (q.rad) q.rad.abM = null; this.l = []; this.m.count = 0; }
  tick(T, dt) { let n = 0; for (let k = this.l.length - 1; k >= 0; k--) { const q = this.l[k]; q.t += dt; if (!q.rad && q.t > 26) this.l.splice(k, 1); }
    for (const q of this.l) { const ruht = q.t > 1 && q.v.lengthSq() < .04; if (!ruht && dt > 0) { q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt); const L = locate(T, q.p.x, q.p.z, q.i, cH), j = q.i = L.i, sd = L.n < 0 ? -1 : 1, d = Math.abs(L.n) - T.hw - (sd < 0 ? T.wl : T.wr)[j], h = q.rad ? lerp(q.r, .19, q.kipp) : Math.max(.02, q.s[1]); if (d > 0 && q.p.y < L.y + 1.1) { const e = sd * T.rx[j], f = sd * T.rz[j], vn = q.v.x * e + q.v.z * f; q.p.x -= e * d; q.p.z -= f * d; if (vn > 0) { q.v.x -= e * vn * 1.4; q.v.z -= f * vn * 1.4; } }
        if (q.p.y < L.y + h) { q.p.y = L.y + h; if (q.v.y < 0) q.v.y = q.v.y < -.8 ? -q.v.y * (q.rad ? .48 : .28) : 0; const b = Math.exp(-dt * (q.rad ? .35 + q.kipp * 5 : 3.4)); q.v.x *= b; q.v.z *= b; q.w.multiplyScalar(Math.exp(-dt * 6)); if (!q.rad && q.v.lengthSq() < 2) { cX.set(0, 1, 0).applyQuaternion(q.q); cQ.setFromUnitVectors(cX, cT.set(0, Math.sign(cX.y) || 1, 0)); q.q.slerp(cQ.multiply(q.q), Math.min(1, dt * 9)); } }
        if (q.rad) { const v = Math.hypot(q.v.x, q.v.z); if (v > .5) q.a = Math.atan2(q.v.z, q.v.x); q.roll -= v / q.r * dt; if (v < 2.4) q.kipp = Math.min(1, q.kipp + dt * 1.4 * (.2 + q.kipp * 3)); } else { const l = q.w.length(); if (l > .01) q.q.premultiply(cQ.setFromAxisAngle(cX.copy(q.w).divideScalar(l), l * dt)); } }
      if (q.rad) { kM.makeRotationFromEuler(kE.set(q.kipp * 1.5, -q.a, 0, 'YXZ')).multiply(kN.makeRotationZ(q.roll)).setPosition(q.p); (q.rad.abM || (q.rad.abM = new THREE.Matrix4())).copy(kM); } else { const s = Math.min(1, (26 - q.t) * .5); this.m.setMatrixAt(n, kM.compose(q.p, q.q, cS.set(q.s[0] * s, q.s[1] * s, q.s[2] * s))); this.m.instanceColor.setXYZ(n, ...q.col); n++; } }
    this.m.count = n; this.m.visible = n > 0; if (n) { this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; } }
}
