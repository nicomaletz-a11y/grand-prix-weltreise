// Effekte: Kaskadenschatten, Flockenlack, Echtzeit-Spiegelung, Parallax-Relief, Laub, Gras, Regenringe
const FXU = { time: { value: 0 }, vol: { value: null }, ripple: { value: null }, cube: { value: null }, cubeOn: { value: 0 }, wake: { value: new THREE.Vector4(0, -99, 0, 0) } };

// ---------- Kaskadenschatten ----------
// Alle gerichteten Lichter sind dieselbe Sonne; jedes liefert nur eine Schattenkarte für seinen Entfernungsbereich.
{ const a = THREE.ShaderChunk.lights_fragment_begin, i = a.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), j = a.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  const pick = k => `${k ? 'csFast' : 'csSoft'}(directionalShadowMap[${k}], directionalLightShadows[${k}].shadowMapSize, vDirectionalShadowCoord[${k}].xyz + vec3(0., 0., directionalLightShadows[${k}].shadowBias))`, far = k => `abs(vDirectionalShadowCoord[${k}].xy - .5)`;
  THREE.ShaderChunk.lights_fragment_begin = a.slice(0, i) + `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  { DirectionalLight directionalLight = directionalLights[0]; getDirectionalLightInfo(directionalLight, geometry, directLight);
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if (receiveShadow && dot(geometry.normal, directLight.direction) > -.15) { float csD = .4 + .08 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837)))), csS = 1.; vec2 csP = ${far(0)};
    if (max(csP.x, csP.y) < csD) csS = ${pick(0)};
    #if NUM_DIR_LIGHT_SHADOWS > 1
    else { csP = ${far(1)}; if (max(csP.x, csP.y) < csD) csS = ${pick(1)};
      #if NUM_DIR_LIGHT_SHADOWS > 2
      else csS = mix(${pick(2)}, 1., smoothstep(.36, .48, max(${far(2)}.x, ${far(2)}.y)));
      #endif
    }
    #endif
    directLight.color *= csS; }
  #endif
  RE_Direct(directLight, geometry, material, reflectedLight); }
#endif
` + a.slice(j);
  // Weiche Kante mit 9 (nah) bzw. 4 (fern) statt gut 20 Zugriffen; die Gewichte folgen der Lage im Texel, darum rauscht nichts
  THREE.ShaderChunk.shadowmap_pars_fragment += `
#ifdef USE_SHADOWMAP
  float csTap(sampler2D m, vec2 u, float z) { return step(z, unpackRGBAToDepth(textureLod(m, u, 0.))); }
  float csFast(sampler2D m, vec2 s, vec3 c) { if (c.z > 1.) return 1.; vec2 q = c.xy * s - .5, f = fract(q), b = (floor(q) + .5) / s, e = 1. / s; return mix(mix(csTap(m, b, c.z), csTap(m, b + vec2(e.x, 0.), c.z), f.x), mix(csTap(m, b + vec2(0., e.y), c.z), csTap(m, b + e, c.z), f.x), f.y); }
  float csSoft(sampler2D m, vec2 s, vec3 c) { if (c.z > 1.) return 1.; vec2 q = c.xy * s, f = fract(q), b = (floor(q) + .5) / s, e = 1. / s; vec3 x = vec3(1. - f.x, 1., f.x), y = vec3(1. - f.y, 1., f.y); float r = 0.; for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) r += x[i] * y[j] * csTap(m, b + vec2(float(i) - 1., float(j) - 1.) * e, c.z); return r * .25; }
#endif
`;
  // MATT: raue Flächen (Gras, Beton, Laub) spiegeln den Himmel nicht sichtbar, dort entfällt der teure Glanzanteil
  const mf = THREE.ShaderChunk.lights_fragment_maps, key = 'defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )'; if (!mf.includes(key)) console.error('Shader-Anker fehlt: MATT'); THREE.ShaderChunk.lights_fragment_maps = mf.replace(key, key + ' && ! defined( MATT )'); }
const matt = m => { (m.defines = m.defines || {}).MATT = 1; return m; };
// r: halbe Kantenlänge in Metern, every: nur jedes n-te Bild neu (Fernbereich, ohne Fahrzeuge)
const CASCADES = q => q === 0 ? [{ r: 32, map: 1024, every: 1 }] : q === 1 ? [{ r: 24, map: 1280, every: 1 }, { r: 80, map: 1024, every: 1 }] : [{ r: 22, map: 2048, every: 1 }, { r: 85, map: q > 2 ? 3072 : 1536, every: 1 }, { r: 320, map: 2048, every: 8 }];
function makeSuns(g, colour, dir) { return CASCADES(GFX.q).map((c, i) => { const l = new THREE.DirectionalLight(0xffffff, 1), s = l.shadow, d = Math.max(210, c.r * 1.6), t = 2 * c.r / c.map; l.color.copy(colour); l.castShadow = true; s.mapSize.set(c.map, c.map); Object.assign(s.camera, { left: -c.r, right: c.r, top: c.r, bottom: -c.r, near: 10, far: d * 2 }); s.bias = -(.0003 + t * .0012); s.normalBias = .012 + t * .9; s.radius = 1.6; s.autoUpdate = c.every === 1; Object.assign(l, { r: c.r, every: c.every, dist: d, snap: t * 8 }); g.add(l, l.target); return l; }); }
let shadowFrame = 0;
function moveSuns(world, cam, y) { const v = cam.getWorldDirection(new THREE.Vector3()); v.y = 0; v.normalize(); for (const l of world.suns) { if (l.every > 1) { if (shadowFrame % l.every && l.shadow.map) continue; l.shadow.needsUpdate = true; } const k = l.r * .62; l.target.position.set(Math.round((cam.position.x + v.x * k) / l.snap) * l.snap, Math.round(y), Math.round((cam.position.z + v.z * k) / l.snap) * l.snap); l.position.copy(l.target.position).addScaledVector(world.sunDir, l.dist); } shadowFrame++; }
// Fahrzeuge fehlen in der selten erneuerten Fernkarte, sonst hinkte ihr Schatten hinterher
function carDepth() { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  if (projectionMatrix[0][0] < .005) gl_Position = vec4(2., 2., 2., 1.);'); }; m.customProgramCacheKey = () => 'cardepth'; return m; }

// ---------- Shader-Zusätze ----------
function patch(m, key, { v = [], f = [], u = [], pre = '', vpre = '' }) { m.onBeforeCompile = s => { for (const k of u) s.uniforms[k] = FXU[k]; const rep = (src, L) => { for (const [a, b] of L) { if (!src.includes(a)) console.error('Shader-Anker fehlt', key, a); src = src.replace(a, () => b); } return src; }; s.vertexShader = vpre + rep(s.vertexShader, v); s.fragmentShader = pre + rep(s.fragmentShader, f); }; m.customProgramCacheKey = () => key; return m; }
const WP = ['#include <project_vertex>', `#include <project_vertex>
  vec4 wq = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    wq = instanceMatrix * wq;
  #endif
  vWp = (modelMatrix * wq).xyz;`];
const CH = THREE.ShaderChunk, swap = (c, a, b) => CH[c].split(a).join(b);

// Parallax-Relief: Blickstrahl durch das Höhenfeld (Alphakanal der Normal Map), k = Kachelung, depth = Tiefe in Metern
const POM = (k, depth) => `vec2 pUv = vUv;
  { vec3 dp1 = -dFdx(vViewPosition), dp2 = -dFdy(vViewPosition), pN = normalize(vNormal); vec2 d1 = dFdx(vUv), d2 = dFdy(vUv); float pD = length(vViewPosition); vec3 pV = vViewPosition / pD; if (dot(pN, pV) < 0.) pN = -pN;
    if (pD < 16.) { vec3 r1 = cross(dp2, pN), r2 = cross(pN, dp1); float det = dot(dp1, r1), vn = max(dot(pV, pN), .12), fade = smoothstep(16., 8., pD); vec3 gu = (r1 * d1.x + r2 * d2.x) / det, gv = (r1 * d1.y + r2 * d2.y) / det;
      vec2 dir = -vec2(dot(pV, gu), dot(pV, gv)) / vn * ${depth.toFixed(4)} * fade, K = vec2(${k.toFixed(2)}); d1 *= K; d2 *= K; float n = mix(${GFX.q > 2 ? '22., 9.' : '10., 5.'}, vn), cur = 0., last = 1., h = 1.; for (int i = 0; i < 24; i++) { h = textureGrad(normalMap, (vUv + dir * cur) * K, d1, d2).a; if (1. - h <= cur || cur >= 1.) break; last = h; cur += 1. / n; }
      float a = cur - (1. - h), b = (1. - last) - (cur - 1. / n); if (cur > 0.) cur -= a / max(a + b, 1e-4) / n; pUv = vUv + dir * cur; diffuseColor.rgb *= mix(1., .62 + .5 * h, fade); } }
`;
// Normal Map feiner kacheln als die Farbe; depth > 0 schaltet das Relief zu
// foto > 0: Körnung des Fotos auf eine gemalte Farbe legen; foto < 0: zweite, größere Kachelung gegen sichtbare Wiederholung (-foto = mittlere Helligkeit)
function detail(m, kx, ky = kx, depth = 0, foto = 0) { if (!Surf.foto) foto = 0; const pom = depth > 0 && GFX.q > (depth < .02 ? 2 : 1), uv = pom ? 'pUv' : 'vUv';
  return patch(m, `d${kx}_${ky}_${pom ? depth + '_' + GFX.q : 0}_${foto.toFixed(3)}`, { f: [...(foto > 0 ? [['#include <color_fragment>', `#include <color_fragment>
  { vec2 fu = ${uv} * vec2(${kx.toFixed(2)}, ${ky.toFixed(2)}); float fa = texture2D(normalMap, fu).a - .5, fb = texture2D(normalMap, fu * .19 + .37).a - .5; diffuseColor.rgb *= 1. + (fa + fb * .6) * ${foto.toFixed(2)}; }`]] : foto < 0 ? [['#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= mix(vec3(1.), texture2D(map, vUv * .173 + .37).rgb * ${(-1 / foto).toFixed(3)}, .55);`]] : []), ...(pom ? [['#include <map_fragment>', POM(kx, depth) + swap('map_fragment', 'vUv', 'pUv')], ['#include <roughnessmap_fragment>', swap('roughnessmap_fragment', 'vUv', 'pUv')]] : []), ['#include <normal_fragment_maps>', swap('normal_fragment_maps', 'texture2D( normalMap, vUv )', `texture2D( normalMap, ${uv} * vec2(${kx.toFixed(2)}, ${ky.toFixed(2)}) )`)]] }); }
// Nasse Fahrbahn: Pfützen glätten, die simulierten Regenringe kräuseln sie
function wetRoad(m) { return patch(m, 'wet', { u: ['ripple'], pre: 'uniform sampler2D ripple; varying vec3 vWp;\n', vpre: 'varying vec3 vWp;\n', v: [WP], f: [['#include <map_fragment>', `#include <map_fragment>
  float pud = smoothstep(.832, .862, texture2D(roughnessMap, vUv * vec2(.31, .17)).g * .5 + texture2D(roughnessMap, vUv * vec2(.13, .071) + .3).g * .5 + (abs(vUv.x - .5) - .25) * .05); diffuseColor.rgb *= mix(.62, .4, pud);`],
  ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.34, .03, pud);'], ['#include <normal_fragment_maps>', `vec3 flatN = normal;
${swap('normal_fragment_maps', 'texture2D( normalMap, vUv )', 'texture2D( normalMap, vUv * 14. )')}
  vec2 rip = texture2D(ripple, vWp.xz / 3.1).ba + texture2D(ripple, vWp.zx / 2.3 + .37).ba; normal = normalize(mix(normal, flatN, .86 + .13 * pud) - (viewMatrix * vec4(rip.x, 0., rip.y, 0.)).xyz * (.35 + 1.1 * pud));`]] }); }
// Wasser: zwei gegenläufige Wellenmuster
function waterMat(m) { return patch(m, 'water', { u: ['time'], pre: 'uniform float time;\n', f: [['#include <normal_fragment_maps>', swap('normal_fragment_maps', 'texture2D( normalMap, vUv ).xyz * 2.0 - 1.0', 'texture2D(normalMap, vUv * 160. + time * vec2(.05, .03)).xyz + texture2D(normalMap, vUv.yx * 97. - time * vec2(.025, .04)).xyz - 1.')]] }); }

// Metallflocken unter Klarlack; der Klarlack spiegelt die Echtzeit-Umgebung
function flakes(m) { const old = 'clearcoatRadiance += getIBLRadiance( geometry.viewDir, geometry.clearcoatNormal, material.clearcoatRoughness );';
  return patch(m, 'flake', { u: ['cube', 'cubeOn'], vpre: 'varying vec3 vObj;\n', v: [['#include <begin_vertex>', '#include <begin_vertex>\n  vObj = position;']],
    pre: `uniform samplerCube cube; uniform float cubeOn; varying vec3 vObj; vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }\n`,
    f: [['#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 fp = vObj * 260.; float fw = max(length(dFdx(fp)), length(dFdy(fp))), oct = exp2(clamp(floor(log2(1.5 / max(fw, 1e-4))), 0., 4.)); fp *= oct; fw *= oct; float vis = smoothstep(2.2, .5, fw); vec3 r = h33(floor(fp) + 71.), s = h33(floor(vObj * 90.) + 13.); float on = step(.74, r.z) * vis * (1. - .88 * smoothstep(.3, .65, dot(diffuseColor.rgb, vec3(.3, .6, .1)))); normal = normalize(normal + (vec3(r.xy, s.z) - .5) * mix(.02, .3, on)); metalnessFactor = mix(max(metalnessFactor, .2), .7, on); roughnessFactor = mix(roughnessFactor, .24, on); diffuseColor.rgb *= 1. + .35 * on * r.x; }`],
    ['#include <lights_fragment_maps>', swap('lights_fragment_maps', old, `{ vec3 cOld = getIBLRadiance(geometry.viewDir, geometry.clearcoatNormal, material.clearcoatRoughness); vec3 cr = inverseTransformDirection(reflect(-geometry.viewDir, geometry.clearcoatNormal), viewMatrix); clearcoatRadiance += cubeOn > .5 ? textureLod(cube, cr, .6).rgb : cOld; }`)]] }); }

// Fahrerkleidung: weiße, handgezeichnet wirkende Linien und rote Flächen auf dunklem Stoff; k = Musterdichte je Meter
function suitMat(m, k, wd = .07) { return patch(m, 'suit' + k, { vpre: 'varying vec3 vObj;\n', v: [['#include <begin_vertex>', '#include <begin_vertex>\n  vObj = position;']], pre: 'varying vec3 vObj;\n',
  f: [['#include <color_fragment>', `#include <color_fragment>
  { vec3 q = vObj * ${k.toFixed(1)}; q += .9 * sin(q.yzx * 1.3 + vec3(0., 1.7, 3.1)); q += .45 * sin(q.zxy * 2.1 + 1.); float f = sin(q.x) + sin(q.y * 1.1) + sin(q.z * .9), w = fwidth(f), far = 1. - smoothstep(.4, 1.3, w), g = sin(q.y * .5 + q.z * .7 + 1.);
    float ln = (1. - smoothstep(${wd.toFixed(3)}, ${wd.toFixed(3)} + w, abs(f - .55))) * smoothstep(-.75, -.45, g) * far, rd = smoothstep(1.6, 1.62 + w, f) * (1. - smoothstep(-.1, .1, g));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .02, .018), rd); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .74, .8), ln); }`]] }); }

// Durchscheinendes Laub: Gegenlicht dringt durch die Blätter, gelbgrün gefiltert
const TRANS = k => `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  { vec3 tl = directionalLights[0].direction; float tb = max(-dot(normal, tl), 0.) * .55 + pow(max(dot(geometry.viewDir, -tl), 0.), 5.) * .75 + .06; reflectedLight.directDiffuse += directionalLights[0].color * material.diffuseColor * vec3(1.15, 1.2, .42) * tb * ${k}; }
  #endif`;
// Baumkronen: Blattbüschel aus dem 3D-Rauschen, ausgefranster Umriss, Wind
function leafMat(m, frayed) { return patch(m, 'leaf' + (frayed ? 1 : 0), { u: ['vol', 'time'], vpre: 'varying vec3 vWp; uniform float time;\n', v: [['#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { float hh = max(position.y - 1.5, 0.); vec2 ip = instanceMatrix[3].xz; transformed.xz += vec2(sin(time * 1.3 + ip.x * .3), cos(time * 1.1 + ip.y * .3)) * hh * .012 + sin(time * 4. + position.yx * 2.) * min(hh, 1.) * .02; }
  #endif`], WP], pre: `precision highp sampler3D; uniform sampler3D vol; varying vec3 vWp;\n`,
  f: [['#include <normal_fragment_maps>', `float leafy = smoothstep(-.02, .05, vColor.g - vColor.r), lD = length(vViewPosition);
  if (lD < 70. && leafy > 0.) { vec3 q = vWp * .34; float n0 = texture(vol, q).g, fd = smoothstep(70., 40., lD) * leafy; vec3 gr = vec3(texture(vol, q + vec3(.012, 0., 0.)).g, texture(vol, q + vec3(0., .012, 0.)).g, texture(vol, q + vec3(0., 0., .012)).g) - n0; ${frayed ? 'if (dot(normal, normalize(vViewPosition)) < .42 && n0 < .42 * fd) discard;' : ''} normal = normalize(normal - (viewMatrix * vec4(gr, 0.)).xyz * 5.5 * fd); diffuseColor.rgb *= mix(1., .45 + 1.15 * n0, fd); }`], ['#include <lights_fragment_end>', TRANS('leafy * .26')]] }); }

// ---------- Prozedurales Gras am Streckenrand ----------
// Büschel werden je Streckenstück aus einem Zufallsgenerator gesät, immer nur rund um den Wagen
class Grass {
  constructor(T, S, def, scene, colour) {
    this.T = T; this.def = def; const dens = S.street || def.sz === 'ricard' || !GFX.q ? 0 : def.sz === 'wueste' ? .12 : def.sz === 'duene' ? .6 : 1; this.per = Math.round([0, 420, 1000, 2400][GFX.q] * dens); this.ring = Math.ceil(95 / T.ds); if (!this.per) return;
    const n = this.n = this.per * this.ring, g = new THREE.InstancedBufferGeometry(), p = [], nn = [], h = [], R = rng(5); for (let b = 0; b < (GFX.q > 1 ? 6 : 4); b++) { const a = b * (GFX.q > 1 ? 1.05 : 1.57) + R(), w = .05 + R() * .04, H = .6 + R() * .5, x = (R() - .5) * .22, z = (R() - .5) * .22, l = .12 + R() * .22, c = Math.cos(a), s = Math.sin(a); p.push(x - s * w, 0, z + c * w, x + s * w, 0, z - c * w, x + c * l, H, z + s * l); h.push(0, 0, 1); nn.push(0, 1, 0, 0, 1, 0, c * .3, 1, s * .3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(h, 1)); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', this.a); g.setAttribute('kind', this.b); g.instanceCount = n;
    const m = patch(new THREE.MeshStandardMaterial({ color: colour, roughness: .8, side: 2 }), 'grass', { u: ['time', 'wake'], vpre: 'attribute vec4 at; attribute vec3 kind; attribute float tip; uniform float time; uniform vec4 wake; varying vec2 vTip;\n', pre: 'varying vec2 vTip;\n',
      v: [['#include <begin_vertex>', `float gd = distance(at.xyz, cameraPosition), gs = kind.x * smoothstep(92., 55., gd), gc = cos(at.w), gn = sin(at.w); vec3 transformed = vec3(position.x * gc - position.z * gn, position.y, position.x * gn + position.z * gc) * vec3(1. + gd * .02, 1., 1. + gd * .02) * gs + at.xyz;
  { float hh = tip * gs; vec2 away = at.xz - wake.xy; float wk = exp(-dot(away, away) * .06) * wake.w; transformed.xz += hh * (vec2(sin(time * 2.1 + at.x * .35 + at.z * .2), cos(time * 1.7 + at.z * .4)) * .16 + normalize(away + .01) * wk * (.7 + .3 * sin(time * 40. + at.x * 9.))); transformed.y -= hh * wk * .35; vTip = vec2(tip, kind.y); }`]],
      f: [['#include <map_fragment>', 'diffuseColor.rgb *= mix(.45, 1.2, vTip.x) * (.7 + .5 * vTip.y); diffuseColor.r *= .75 + .45 * vTip.y;'], ['#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  normal = normalize(vNormal);`], ['#include <lights_fragment_end>', TRANS('vTip.x * .55')]] });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.layers.set(1); scene.add(this.mesh); this.slot = new Array(this.ring).fill(-1); this.lite = def.sz === 'wueste' ? .7 : 1;
  }
  sow(k, i) { const { T, per } = this, R = rng(i * 7919 + 11), A = this.a.array, B = this.b.array; this.slot[k] = i; const j = T.W(i + 1); let kn = 0; for (let q = -5; q <= 5; q++) kn = Math.max(kn, Math.abs(T.k[T.W(i + q)]));
    for (let q = 0; q < per; q++) { const o = (k * per + q), sd = q & 1 ? 1 : -1, w = (sd < 0 ? T.wl : T.wr)[i], sand = -sd * T.k[i] > .004, a = Math.max(kn > .0045 ? 1.35 : .12, STYLE[this.def.id]?.run && w > 3 ? w * .3 + .1 : 0), b = sand ? w * .3 : w - .1, u = R(), n = T.hw + a + R() ** 1.4 * (b - a); let s = .09 + R() ** 2 * .2; if (b <= a + .1 || i * T.ds < 260 || i * T.ds > T.len - 300) s = 0; if (n > T.hw + w - .8) s *= 1.7; const f = (n - T.hw) / Math.max(w, 1); A[o * 4] = lerp(T.x[i], T.x[j], u) + lerp(T.rx[i], T.rx[j], u) * n * sd; A[o * 4 + 1] = lerp(T.y[i], T.y[j], u) - .03 - .12 * f; A[o * 4 + 2] = lerp(T.z[i], T.z[j], u) + lerp(T.rz[i], T.rz[j], u) * n * sd; A[o * 4 + 3] = R() * 6.28; B[o * 3] = s; B[o * 3 + 1] = R(); B[o * 3 + 2] = 0; } }
  update(i) { if (!this.per) return; const { T, ring } = this, want = new Set(); for (let q = -4; q < ring - 4; q++) want.add(T.W(i + q)); const free = []; this.slot.forEach((s, k) => want.has(s) ? want.delete(s) : free.push(k)); if (!free.length) return; const some = free.length < 4; let lo = 1e9, hi = -1; for (const s of want) { const k = free.pop(); this.sow(k, s); lo = Math.min(lo, k); hi = Math.max(hi, k); if (some) break; }
    if (hi < 0) return; for (const [t, z] of [[this.a, 4], [this.b, 3]]) { t.updateRange.offset = lo * this.per * z; t.updateRange.count = (hi - lo + 1) * this.per * z; t.needsUpdate = true; } }
}

// ---------- Regenringe: Wellengleichung auf einer kachelnden Textur ----------
class Ripples {
  constructor() { const mk = () => new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }); this.a = mk(); this.b = mk(); this.D = Array.from({ length: 10 }, () => new THREE.Vector4());
    this.p = new Pass(`uniform sampler2D t; uniform vec4 D[10]; varying vec2 vUv; void main() { vec2 e = vec2(1. / 256., 0.); vec2 c = textureLod(t, vUv, 0.).xy; float l = textureLod(t, vUv - e.xy, 0.).x, r = textureLod(t, vUv + e.xy, 0.).x, d = textureLod(t, vUv - e.yx, 0.).x, u = textureLod(t, vUv + e.yx, 0.).x, h = ((l + r + d + u) * .5 - c.y) * .965; for (int i = 0; i < 10; i++) { vec2 q = abs(vUv - D[i].xy); q = min(q, 1. - q); h -= D[i].w * smoothstep(D[i].z, 0., length(q)); } gl_FragColor = vec4(h, c.x, (r - l) * .5, (u - d) * .5); }`, { t: { value: null }, D: { value: this.D } }); }
  tick(R) { for (const d of this.D) d.set(Math.random(), Math.random(), .008 + Math.random() * .012, Math.random() < .8 ? .5 + Math.random() * .9 : 0); [this.a, this.b] = [this.b, this.a]; this.p.u.t.value = this.b.texture; FXU.ripple.value = null; this.p.render(R, this.a); FXU.ripple.value = this.a.texture; }
}

// ---------- Echtzeit-Spiegelung: Würfelbild um den eigenen Wagen, je Bild eine Seite ----------
class Mirror {
  constructor() { this.rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.CubeCamera(2.9, 12000, this.rt); this.k = 0; this.n = 0; this.bg = new THREE.Color(); }
  reset() { this.n = 0; FXU.cubeOn.value = 0; }
  tick(R, scene, m, ground) { const c = this.cam, all = this.n < 6; c.position.set(m.position.x, m.position.y + 1, m.position.z); c.updateMatrixWorld(); FXU.cube.value = null; const on = FXU.cubeOn.value; FXU.cubeOn.value = 0; const a = R.shadowMap.autoUpdate, col = R.getClearColor(new THREE.Color()), al = R.getClearAlpha(); R.shadowMap.autoUpdate = false; R.setClearColor(ground, 0);
    for (let q = 0; q < (all ? 6 : 1); q++) { if (this.k === 3 && !all) this.k = 4; R.setRenderTarget(this.rt, this.k); R.clear(); R.render(scene, c.children[this.k]); this.k = (this.k + 1) % 6; this.n++; }
    R.shadowMap.autoUpdate = a; R.setClearColor(col, al); R.setRenderTarget(null); FXU.cube.value = this.rt.texture; FXU.cubeOn.value = 1; }
}
