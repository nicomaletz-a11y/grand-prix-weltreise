// ---------- Bemalung der Fahrzeuge ----------
// Alles liegt im Raum des Fahrzeugs (Meter), nicht auf den UVs: von oben und von beiden Seiten projiziert. Beulen nehmen die Bemalung mit.
// Rot = Schrift und Linien (hell oder dunkel, je nach Lack), Blau = Zierstreifen, Grün = Schmutz, Fugen und Schlitze
document.fonts && document.fonts.load('700 60px "Saira Condensed"').catch(() => {});
const NUMMERN = [7, 23, 11, 48, 31, 4, 62, 19, 88, 27, 55, 14, 36, 9, 72, 41, 18, 66, 25, 93, 1, 77, 52];
const Lack = (() => {
  const coarse = matchMedia('(pointer: coarse)').matches, F = '"Saira Condensed","Arial Narrow",sans-serif', cache = {};
  const tex = c => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; };
  const leer = (w, h) => { const c = document.createElement('canvas'), s = coarse && GFX.q < 3 ? .5 : 1; c.width = w * s; c.height = h * s; const x = c.getContext('2d'); x.scale(s, s); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter'; x.textAlign = 'center'; x.textBaseline = 'middle'; return [c, x]; };
  // Teamnamen (2 x 6), Startnummern (6 x 4) und Schriftband der Reifen
  const namen = () => { if (cache.n) return cache.n; const [c, x] = leer(2048, 576); x.fillStyle = '#f00'; Lack.teams.forEach((t, i) => { x.font = `italic 800 74px ${F}`; x.fillText(t.toUpperCase(), (i % 2) * 600 + 300, (i >> 1) * 82 + 45, 570); });
    NUMMERN.forEach((n, i) => { x.font = `italic 800 126px ${F}`; x.fillText(n, 1200 + (i % 6) * 141 + 68, (i / 6 | 0) * 123 + 68, 128); });
    x.save(); x.translate(0, 544); x.scale(1, 1.9); x.font = `800 29px ${F}`; for (let i = 0; i < 2; i++) { x.fillText('W E L T R E I S E', 220 + i * 1024, 1); x.fillText('GRAND PRIX  305/720-18', 700 + i * 1024, 1); } x.restore(); return cache.n = tex(c); };
  // Maße der Projektion: X0 und LX längs, H Höhe der Seiten, B halbe Breite von oben, px Bildpunkte je Meter
  const MASS = { car: { X0: -2.85, LX: 5.8, H: 1.2, B: 1, px: 2048 / 5.8 }, bike: { X0: -1.1, LX: 2.2, H: 1.2, B: .4, px: 1024 / 2.2 } };
  const bild = kind => { if (cache[kind]) return cache[kind]; const { X0, LX, H, B, px } = MASS[kind], R = rng(41), W = LX * px, [c, x] = leer(Math.round(W), Math.round((2 * B + 2 * H) * px)), car = kind === 'car';
    const seite = (f) => { for (const l of [0, 1]) { x.save(); x.translate(-X0 * px, (2 * B + H * (l + 1)) * px); x.scale(px, -px); x.beginPath(); x.rect(X0, 0, LX, H); x.clip(); f(l); x.restore(); } };
    const oben = f => { x.save(); x.translate(-X0 * px, B * px); x.scale(px, px); x.beginPath(); x.rect(X0, -B, LX, 2 * B); x.clip(); f(); x.restore(); };
    const wort = (t, a, b, h, l, o = {}) => { x.save(); x.translate(a, b); x.scale(l ? -1 : 1, -1); if (o.dreh) x.rotate(o.dreh); x.font = `${o.kursiv ? 'italic ' : ''}800 100px ${F}`; x.scale(h / 72, h / 72); x.fillStyle = `rgba(255,0,0,${o.a || 1})`; x.fillText(t, 0, 4); x.restore(); };
    const vorn = (t, a, h) => { x.save(); x.translate(a, 0); x.rotate(-Math.PI / 2); x.font = `800 100px ${F}`; x.scale(h / 72, h / 72); x.fillStyle = '#f00'; x.fillText(t, 0, 4); x.restore(); };
    const viel = (f, p) => { x.fillStyle = f; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.closePath(); x.fill(); };
    const schmutz = (n, x0, x1, y0, y1, a, l = .16) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(0,255,0,${a * R()})`; x.fillRect(x0 + R() * (x1 - x0), y0 + R() * R() * (y1 - y0), .01 + R() * l, .002 + R() * .006); } }, spritzer = (n, x0, x1, y0, y1, a) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(0,255,0,${a * (.3 + .7 * R())})`; x.beginPath(); x.arc(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), .0015 + R() * R() * .006, 0, 7); x.fill(); } };
    if (car) {
      seite(l => { for (let i = 0; i < 4; i++) { const a = -1.02 - i * .13; viel(`rgba(0,0,255,${1 - i * .18})`, [[a, .2], [a - .075, .2], [a + .12, .62], [a + .195, .62]]); viel(`rgba(0,0,255,${1 - i * .18})`, [[a + .3, .62], [a + .225, .62], [a + .4, 1.02], [a + .475, 1.02]]); }
        viel('rgba(0,0,255,1)', [[2.75, .235], [1.0, .33], [.7, .42], [1.0, .36], [2.75, .25]]); viel('rgba(255,0,0,.9)', [[2.7, .262], [1.05, .385], [.62, .5], [1.05, .397], [2.7, .268]]);
        wort('WELTREISE', 1.04, .475, .07, l, { kursiv: 1 }); wort('RENNSPRIT', 2.2, .32, .045, l); wort('BOXENGASSE   ·   RENNSPRIT   ·   40 STRECKEN', -.42, .315, .034, l); wort('KURBELWERK', 2.42, .14, .05, l); wort('GP', -.8, .8, .1, l, { kursiv: 1 });
        viel('rgba(255,0,0,1)', [[.78, .575], [.83, .575], [.805, .617]]); x.fillStyle = '#0f0'; x.fillRect(.803, .585, .005, .02); // Warndreieck am Cockpit
        for (const q of [1.62, .82, -.68, -1.32, -1.95]) { x.fillStyle = 'rgba(0,255,0,.45)'; x.fillRect(q - .002, .1, .004, 1); }
        schmutz(420, -2.4, -.5, .1, .7, .3); schmutz(260, .2, 2.9, .1, .4, .24); spritzer(420, -2.4, 2.9, .08, .6, .5); });
      oben(() => { vorn('WELTREISE', 2.52, .034); vorn('RENNSPRIT', 1.72, .045); vorn('GP', 1.5, .09); for (const s of [-1, 1]) { viel('rgba(0,0,255,1)', [[2.7, s * .05], [1.4, s * .13], [.95, s * .2], [.95, s * .155], [1.4, s * .1], [2.7, s * .035]]); for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(0,255,0,.95)'; x.fillRect(-.86 + i * .059, s * .6 - .095, .02, .19); } }
        for (const q of [1.62, .82, -.68, -1.32, -1.95]) { x.fillStyle = 'rgba(0,255,0,.45)'; x.fillRect(q - .002, -1, .004, 2); }
        schmutz(300, -2.4, -.3, -.8, .8, .22); spritzer(500, 1.6, 2.95, -1, 1, .55); });
    } else {
      seite(l => { for (let i = 0; i < 3; i++) { const a = .3 - i * .085; viel(`rgba(0,0,255,${1 - i * .15})`, [[a, .46], [a - .045, .46], [a + .06, .7], [a + .105, .7]]); viel(`rgba(0,0,255,${1 - i * .15})`, [[a - .9, .8], [a - .935, .8], [a - .87, 1.04], [a - .835, 1.04]]); }
        viel('rgba(255,0,0,.9)', [[.98, .8], [.55, .755], [.05, .72], [.55, .747], [.98, .79]]); wort('RENNSPRIT', .13, .4, .05, l); wort('KURBELWERK', .1, .325, .042, l); wort('WELTREISE', .16, .575, .05, l, { kursiv: 1 }); wort('GP', .7, .56, .05, l, { kursiv: 1 }); wort('40 STRECKEN', .08, .275, .026, l);
        for (const q of [.52, .02, -.6]) { x.fillStyle = 'rgba(0,255,0,.4)'; x.fillRect(q, .2, .002, .9); } schmutz(260, -1, .4, .14, .6, .34, .07); spritzer(420, -.6, 1, .14, .9, .5); });
      oben(() => { viel('rgba(0,0,255,1)', [[1, -.03], [-.3, -.05], [-.3, .05], [1, .03]]); spritzer(260, .3, 1.05, -.4, .4, .5); });
    }
    return cache[kind] = tex(c); };
  const f = v => v.toFixed(4);
  // hängt sich hinter vorhandene Umbauten des Materials
  const dazu = (m, key, uni, vpre, v, pre, F_) => { const old = m.onBeforeCompile, k = m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { old.call(m, s, r); for (const q in uni) s.uniforms[q] = { value: uni[q] }; const er = (src, L) => { for (const [a, b] of L) { if (!src.includes(a)) console.error('Shader-Anker fehlt', key, a); src = src.replace(a, () => a + '\n' + b); } return src; }; s.vertexShader = vpre + er(s.vertexShader, v); s.fragmentShader = pre + er(s.fragmentShader, F_); }; m.customProgramCacheKey = () => k + '|' + key; return m; };
  const VP = nr => `varying vec3 vLp, vLn;${nr ? ' attribute float aNr; varying float vNr;' : ''}\n`, VV = nr => [['#include <begin_vertex>', `vLp = position; vLn = normal;${nr ? ' vNr = aNr;' : ''}`]];
  // Köperbindung aus Kohlefaser: gibt Helligkeit und Glanz zurück, löst sich in der Ferne in Grau auf
  const WEB = k => `vec2 gewebe(vec3 p, vec3 n) { vec3 a = abs(n); vec2 c = (a.y > max(a.x, a.z) ? p.xz : a.z > a.x ? p.xy : p.zy) * ${f(k)}, i = floor(c), q = c - i, w = fwidth(c); float o = step(mod(i.x + i.y, 4.), 1.5), b = .55 + .6 * (o > .5 ? sin(q.y * 3.1416) : sin(q.x * 3.1416)), fd = smoothstep(.75, .25, max(w.x, w.y)); return vec2(mix(.02, mix(.007, .05, o) * b, fd), mix(.42, mix(.5, .27, o), fd)); }\n`;
  const FP = `varying vec3 vLp, vLn; float lkR = 0., lkG = 0.;\n`, NR = `uniform sampler2D tNr; varying float vNr;
    float zeichen(vec2 q, vec2 gx, vec2 gy, bool nummer) { if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 0.; float t = floor(vNr / 32. + .001), c = floor(mod(vNr, 32.) + .5); vec2 g = nummer ? vec2(141., 123.) : vec2(600., 82.), o = nummer ? vec2(1200. + mod(c, 6.) * 141., floor(c / 6. + .001) * 123.) : vec2(mod(t, 2.) * 600., floor(t * .5 + .001) * 82.), s = vec2(2048., 576.); return textureGrad(tNr, (o + q * g) / s, gx * g / s, gy * g / s).r; }\n`;
  const ende = [['#include <roughnessmap_fragment>', 'roughnessFactor = mix(roughnessFactor, .82, lkG); roughnessFactor = mix(roughnessFactor, lkR, step(.001, lkR));']];
  // Schriftfelder: Bedingung, Lage im Feld (u nach rechts, v nach unten) als Achsen und Versatz
  const FELD = { car: `if (p.x < -2.3 && p.y > .88) { if (a.y > .4) feld(vec3(0., 0., 1.19), n.y > 0. ? vec3(-9.5, 0., 0.) : vec3(9.5, 0., 0.), vec2(.5, n.y > 0. ? -23.87 : 24.87), false); }
      else if (n.y > .5 && p.x > 1.88 && p.x < 2.14) feld(vec3(0., 0., -3.85), vec3(4.1, 0., 0.), vec2(.5, -7.75), true);
      else if (a.z > .4 && p.x < -1.45 && p.x > -2.02 && p.y > .62) feld(vec3(3.1 * sz, 0., 0.), vec3(0., -3.55, 0.), vec2(sz > 0. ? 5.86 : -4.86, 3.32), true);
      else if (a.z > .4 && abs(p.z) > .38 && p.x < .3 && p.x > -1.2) feld(vec3(.87 * sz, 0., 0.), vec3(0., -6.37, 0.), vec2(sz > 0. ? .87 : .13, 3.31), false);`,
    bike: `if (p.x > .76 && p.y > .78) feld(vec3(0., 0., -6.6), vec3(0., -7.6, 0.), vec2(.5, 7.05), true);
      else if (p.x < -.55 && n.y > .7) feld(vec3(0., 0., 6.6), vec3(-7.6, 0., 0.), vec2(.5, -4.6), true);
      else if (a.z > .35 && p.x < -.6 && p.y > .8) feld(vec3(5.7 * sz, 0., 0.), vec3(0., -6.5, 0.), vec2(sz > 0. ? 5.0 : -4.0, 6.45), true);
      else if (a.z > .35 && p.y > .7 && p.x > -.1) feld(vec3(1.62 * sz, 0., 0.), vec3(0., -11.8, 0.), vec2(sz > 0. ? -.04 : 1.04, 9.95), false);` };
  const UNTEN = { car: 'p.x < 1.9 ? .2 + .075 * smoothstep(.3, -1.5, p.x) : 0.', bike: '.215 + .05 * smoothstep(.1, -.35, p.x)' };
  return {
    namen, bild,
    farbe(m, kind, fern) { const { X0, LX, H, B } = MASS[kind], ges = 2 * B + 2 * H, ht = 2 * B / ges, hs = H / ges; return dazu(m, 'lack-' + kind + (fern ? 'L' : ''), { tNr: namen(), tLk: bild(kind) }, VP(1), VV(1), FP + NR + 'uniform sampler2D tLk;\n' + (fern ? 'vec2 gewebe(vec3 p, vec3 n) { return vec2(.02, .42); }\n' : WEB(150)), [['#include <color_fragment>', `
  { vec3 p = vLp, n = normalize(vLn), a = abs(n), dx = dFdx(p), dy = dFdy(p); float sz = p.z < 0. ? -1. : 1., tl = dot(diffuseColor.rgb, vec3(.3, .6, .1)), z = 0.; vec3 ton = tl > .16 ? vec3(.011, .012, .016) : vec3(.8, .81, .83); bool ob = n.y > .62;
    vec2 g = vec2(${f(1 / LX)}, ob ? ${f(ht / 2 / B)} : ${f(-hs / H)}), o = vec2(${f(-X0 / LX)}, ob ? ${f(ht / 2)} : ${f(ht + hs)} + (sz < 0. ? ${f(hs)} : 0.)); vec3 l = textureGrad(tLk, (ob ? p.xz : p.xy) * g + o, (ob ? dx.xz : dx.xy) * g, (ob ? dy.xz : dy.xy) * g).rgb * smoothstep(.3, .5, max(n.y, a.z));
    #define feld(U, V, O, N) z = zeichen(vec2(dot(U, p), dot(V, p)) + O, vec2(dot(U, dx), dot(V, dx)), vec2(dot(U, dy), dot(V, dy)), N)
    ${FELD[kind]}
    float r = max(l.r * (1. - step(.02, z)), z); diffuseColor.rgb = mix(diffuseColor.rgb, ton, l.b * ${kind === 'car' ? '.3' : '.55'}); diffuseColor.rgb = mix(diffuseColor.rgb, ton, r);
    float un = ${UNTEN[kind]}, k = smoothstep(un + .003, un - .003, p.y); vec2 w = gewebe(p, n); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(w.x), k); lkR = k > .5 ? w.y : 0.;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .027, .024), l.g * .85); lkG = l.g; }`], ...ende]); },
    karbon(m, k = 85, name = 0) { return dazu(m, 'web' + k + name, name ? { tNr: namen() } : {}, VP(name), VV(name), FP + (name ? NR : '') + WEB(k), [['#include <color_fragment>', `
  { vec3 p = vLp, n = normalize(vLn); vec2 w = gewebe(p, n); diffuseColor.rgb = vec3(w.x) * vec3(.97, .99, 1.04); lkR = w.y;
    ${name ? `if (abs(p.z) > .47 && p.x < -2.1 && abs(n.z) > .7) { float sz = n.z < 0. ? -1. : 1.; vec3 U = vec3(2.12 * sz, 0., 0.), V = vec3(0., -15.6, 0.), dx = dFdx(p), dy = dFdy(p); float z = zeichen(vec2(dot(U, p), dot(V, p)) + vec2(sz > 0. ? 5.68 : -4.68, 13.4), vec2(dot(U, dx), dot(V, dx)), vec2(dot(U, dy), dot(V, dy)), false); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78), z); }` : ''} }`], ...ende]); },
    // Reifen: umlaufende Schrift auf der Flanke, abgefahrene Lauffläche mit Körnung und Gummiresten
    reifen(m, r0, r1) { return dazu(m, 'reif' + r0, { tNr: namen() }, VP(0), VV(0), FP + `uniform sampler2D tNr; float hs(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); } float vn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + 1.), f.x), f.y); }\n`, [['#include <color_fragment>', `
  { vec3 p = vLp, n = normalize(vLn); float r = length(p.xy), an = atan(p.y, p.x), sz = p.z < 0. ? -1. : 1.; vec3 dx = dFdx(p), dy = dFdy(p); vec2 da = vec2(p.x * dx.y - p.y * dx.x, p.x * dy.y - p.y * dy.x) / max(r * r, .001), dr = vec2(dot(p.xy, dx.xy), dot(p.xy, dy.xy)) / max(r, .01);
    if (abs(n.z) > .45) { float v = (${f(r1)} - r) / ${f(r1 - r0)}; float t = v > 0. && v < 1. ? textureGrad(tNr, vec2(-an * sz / 6.28318, (516. + v * 56.) / 576.), vec2(-da.x * sz / 6.28318, -dr.x * ${f(56 / 576 / (r1 - r0))}), vec2(-da.y * sz / 6.28318, -dr.y * ${f(56 / 576 / (r1 - r0))})).r : 0.; float ri = .5 + .5 * sin(r * 900.), fd = smoothstep(.004, .001, fwidth(r)); diffuseColor.rgb = mix(vec3(.011) * (1. - .25 * ri * fd), vec3(.62, .6, .55), t * .85); lkR = .62; }
    else { float fd = smoothstep(.02, .004, max(length(dx), length(dy))); vec2 q = vec2(an * 14., p.z * 60.); float w = vn(q * vec2(.35, 1.)) * .6 + vn(q * 3.7) * .4, kl = smoothstep(.72, .8, vn(vec2(an * 40., p.z * 95.) + 7.)); float c = mix(.021, .012 + .026 * w, fd); diffuseColor.rgb = vec3(c * 1.04, c, c * .97) * (1. - .55 * kl * fd); lkR = mix(.86, .72 + .22 * w, fd); } }`], ...ende]); },
    // Gewebe von Anzug und Handschuhen
    stoff(m, k = 420) { return dazu(m, 'stoff' + k, {}, VP(0), VV(0), FP, [['#include <color_fragment>', `
  { vec3 a = abs(vLn), p = vLp * ${f(k)}; vec2 c = a.y > max(a.x, a.z) ? p.xz : a.z > a.x ? p.xy : p.zy, w = fwidth(c); float fd = smoothstep(1.6, .5, max(w.x, w.y)); diffuseColor.rgb *= mix(1., .72 + .5 * abs(sin(c.x * 1.5708) * sin(c.y * 1.5708)), fd); }`]]); }
  };
})();
