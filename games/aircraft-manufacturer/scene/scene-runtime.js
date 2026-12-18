/* 程序化 WebGL 车间场景运行器（零第三方依赖、无外部资源）
   不是 Three.js：自研最小渲染器，按 scene 数据生成几何与材质，
   实现三点光 + 半球环境光、Blinn-Phong 高光、纵深雾、半透明光柱、
   地面光斑/接触阴影、点精灵粒子与屏幕空间拾取。 */

import { emitPart, partFloats, sceneStats, VERTEX_FLOATS } from './geometry.js';

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (e) { return false; }
}

export function prefersReducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  catch (e) { return false; }
}

function mat4() { return new Float32Array(16); }
function perspective(out, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf; out[11] = -1; out[14] = 2 * far * near * nf;
  return out;
}
function lookAt(out, eye, center, up) {
  let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}
function mul(out, a, b) {
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      out[i * 4 + j] = a[0 * 4 + j] * b[i * 4 + 0] + a[1 * 4 + j] * b[i * 4 + 1] +
        a[2 * 4 + j] * b[i * 4 + 2] + a[3 * 4 + j] * b[i * 4 + 3];
    }
  }
  return out;
}
function mulberry(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function animsOf(p) {
  const list = [];
  if (p.anim) list.push(p.anim);
  if (Array.isArray(p.anims)) p.anims.forEach((a) => { if (list.indexOf(a) < 0) list.push(a); });
  return list;
}

const OPAQUE_VS =
  'attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;' +
  'attribute float aSpec;attribute float aShine;attribute float aEmissive;' +
  'uniform mat4 uVP;varying vec3 vN;varying vec3 vC;varying vec3 vP;varying vec3 vM;' +
  'void main(){vN=aNormal;vC=aColor;vP=aPos;vM=vec3(aSpec,aShine,aEmissive);' +
  'gl_Position=uVP*vec4(aPos,1.0);}';

const OPAQUE_FS =
  'precision highp float;' +
  'varying vec3 vN;varying vec3 vC;varying vec3 vP;varying vec3 vM;' +
  'uniform vec3 uKeyDir;uniform vec3 uKeyCol;uniform float uKeyInt;' +
  'uniform vec3 uFillDir;uniform vec3 uFillCol;uniform float uFillInt;' +
  'uniform vec3 uRimDir;uniform vec3 uRimCol;uniform float uRimInt;' +
  'uniform vec3 uSky;uniform vec3 uGround;uniform float uHemi;' +
  'uniform vec3 uFogCol;uniform float uFogNear;uniform float uFogFar;' +
  'uniform vec3 uCam;uniform float uHi;uniform vec3 uHiCol;' +
  'vec3 lightTerm(vec3 n,vec3 v,vec3 dir,vec3 col,float inten,float spec,float shine,vec3 base){' +
  '  vec3 L=normalize(dir);float diff=max(dot(n,L),0.0);' +
  '  vec3 H=normalize(L+v);float sp=pow(max(dot(n,H),0.0),max(shine,1.0))*spec;' +
  '  return col*inten*(base*diff+vec3(sp));' +
  '}' +
  'void main(){' +
  '  vec3 n=normalize(vN);vec3 v=normalize(uCam-vP);float spec=vM.x;float shine=vM.y;' +
  '  vec3 base=vC;' +
  '  vec3 col=base*(uHemi*mix(uGround,uSky,n.y*0.5+0.5));' +
  '  col+=lightTerm(n,v,uKeyDir,uKeyCol,uKeyInt,spec,shine,base);' +
  '  col+=lightTerm(n,v,uFillDir,uFillCol,uFillInt,spec*0.55,shine,base);' +
  '  col+=lightTerm(n,v,uRimDir,uRimCol,uRimInt,spec,shine*0.8,base);' +
  '  float edge=pow(1.0-max(dot(n,v),0.0),3.0);' +
  '  col+=uRimCol*edge*uRimInt*0.20;' +
  '  float floorFade=mix(0.80,1.0,clamp(1.0-length(vP.xz)/15.0,0.0,1.0));' +
  '  col*=floorFade;' +
  '  col+=base*vM.z*1.15;' +
  '  col+=(base*0.38+uHiCol*0.5)*uHi;' +
  '  float fog=smoothstep(uFogNear,uFogFar,length(uCam-vP));' +
  '  col=mix(col,uFogCol,fog);' +
  '  gl_FragColor=vec4(col,1.0);' +
  '}';

const TRANS_VS =
  'attribute vec3 aPos;attribute vec3 aColor;attribute float aAlpha;' +
  'attribute vec2 aUv;attribute float aKind;uniform mat4 uVP;' +
  'varying vec3 vC;varying float vA;varying vec2 vUv;varying float vKind;' +
  'void main(){vC=aColor;vA=aAlpha;vUv=aUv;vKind=aKind;gl_Position=uVP*vec4(aPos,1.0);}';

const TRANS_FS =
  'precision mediump float;' +
  'varying vec3 vC;varying float vA;varying vec2 vUv;varying float vKind;' +
  'void main(){float a=vA;' +
  '  if(vKind<0.5){float side=smoothstep(0.0,0.30,vUv.x)*smoothstep(1.0,0.70,vUv.x);a*=side;}' +
  '  else{float d=length(vUv-vec2(0.5))*2.0;a*=smoothstep(1.0,0.15,d);}' +
  '  if(a<=0.002) discard;gl_FragColor=vec4(vC,a);}';

const POINT_VS =
  'attribute vec3 aPos;attribute vec3 aColor;attribute float aSize;attribute float aAlpha;' +
  'uniform mat4 uVP;uniform float uScale;varying vec3 vC;varying float vA;' +
  'void main(){vC=aColor;vA=aAlpha;gl_Position=uVP*vec4(aPos,1.0);gl_PointSize=aSize*uScale;}';

const POINT_FS =
  'precision mediump float;varying vec3 vC;varying float vA;' +
  'void main(){float d=length(gl_PointCoord-vec2(0.5));if(d>0.5) discard;' +
  'float a=smoothstep(0.5,0.05,d)*vA;gl_FragColor=vec4(vC,a);}';

const SKY_VS = 'attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}';
const SKY_FS = 'precision mediump float;varying vec2 vUv;uniform vec3 uTop;uniform vec3 uBottom;uniform vec3 uHaze;uniform float uHorizon;' +
  'void main(){float t=clamp(vUv.y,0.0,1.0);vec3 c=mix(uBottom,uTop,smoothstep(uHorizon*0.25,1.0,t));' +
  'float h=exp(-pow((t-uHorizon)*8.0,2.0));c=mix(c,uHaze,h*0.55);gl_FragColor=vec4(c,1.0);}';

function buildTransparent(scene) {
  const out = [];
  function quadT(corners, uvs, color, alphas, kind) {
    const order = [0, 1, 2, 0, 2, 3];
    for (let k = 0; k < order.length; k += 1) {
      const i = order[k];
      out.push(corners[i][0], corners[i][1], corners[i][2],
        color[0], color[1], color[2], alphas[i], uvs[i][0], uvs[i][1], kind);
    }
  }
  (scene.shadows || []).forEach((s) => {
    const x = s.pos[0], y = s.pos[1], z = s.pos[2], sx = s.size[0], sz = s.size[1];
    quadT([[x - sx / 2, y, z - sz / 2], [x + sx / 2, y, z - sz / 2], [x + sx / 2, y, z + sz / 2], [x - sx / 2, y, z + sz / 2]],
      [[0, 0], [1, 0], [1, 1], [0, 1]], s.color || [0.02, 0.02, 0.03],
      [s.alpha, s.alpha, s.alpha, s.alpha], 1);
  });
  (scene.pools || []).forEach((p) => {
    const x = p.pos[0], y = p.pos[1], z = p.pos[2], sx = p.size[0], sz = p.size[1];
    quadT([[x - sx / 2, y, z - sz / 2], [x + sx / 2, y, z - sz / 2], [x + sx / 2, y, z + sz / 2], [x - sx / 2, y, z + sz / 2]],
      [[0, 0], [1, 0], [1, 1], [0, 1]], p.color,
      [p.alpha, p.alpha, p.alpha, p.alpha], 1);
  });
  (scene.shafts || []).forEach((sh) => {
    const t = sh.top, ts = sh.topSize, b = sh.bottom, bs = sh.bottomSize;
    const T = [
      [t[0] - ts[0] / 2, t[1], t[2] - ts[1] / 2], [t[0] + ts[0] / 2, t[1], t[2] - ts[1] / 2],
      [t[0] + ts[0] / 2, t[1], t[2] + ts[1] / 2], [t[0] - ts[0] / 2, t[1], t[2] + ts[1] / 2]
    ];
    const B = [
      [b[0] - bs[0] / 2, b[1], b[2] - bs[1] / 2], [b[0] + bs[0] / 2, b[1], b[2] - bs[1] / 2],
      [b[0] + bs[0] / 2, b[1], b[2] + bs[1] / 2], [b[0] - bs[0] / 2, b[1], b[2] + bs[1] / 2]
    ];
    const aT = sh.alpha, aB = sh.alpha * 0.22;
    [[0, 1], [1, 2], [2, 3], [3, 0]].forEach((e) => {
      quadT([T[e[0]], T[e[1]], B[e[1]], B[e[0]]], [[0, 0], [1, 0], [1, 1], [0, 1]],
        sh.color, [aT, aT, aB, aB], 0);
    });
  });
  const floatsPerVert = 10;
  const shadowVert = (scene.shadows || []).length * 6;
  const poolVert = (scene.pools || []).length * 6;
  const shaftVert = (scene.shafts || []).length * 24;
  return {
    data: new Float32Array(out),
    shadowCount: shadowVert,
    poolCount: poolVert,
    shaftCount: shaftVert,
    allCount: out.length / floatsPerVert
  };
}

/* 主题取色：paper 保持原参数；industrial 时把雾/背景/地面/高光映射到冷色 */
function parseCssRgb(raw) {
  const str = String(raw || '').trim();
  if (!str) return null;
  if (str[0] === '#') {
    let h = str.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length === 6) return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
    return null;
  }
  const m = /^rgba?\(([^)]+)\)$/i.exec(str);
  if (!m) return null;
  const a = m[1].split(/[,\s/]+/).map(Number);
  return a.length >= 3 && a.slice(0, 3).every((v) => !Number.isNaN(v))
    ? [Math.max(0, Math.min(1, a[0] / 255)), Math.max(0, Math.min(1, a[1] / 255)), Math.max(0, Math.min(1, a[2] / 255))]
    : null;
}
function cssColorVar(cs, name, fallback) {
  return parseCssRgb(cs.getPropertyValue(name)) || fallback;
}
function mixCss(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
function lumCss(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function applyDaySceneTheme(canvas, scene) {
  const el = (canvas && canvas.ownerDocument) ? canvas : (typeof document !== 'undefined' ? document.documentElement : null);
  const cs = el && typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
  const accent = cs ? cssColorVar(cs, '--accent', [0.043, 0.341, 0.643]) : [0.043, 0.341, 0.643];
  const accentSky = cs ? cssColorVar(cs, '--accent-sky', [0.435, 0.718, 0.91]) : [0.435, 0.718, 0.91];
  const warn = cs ? cssColorVar(cs, '--warn', [0.769, 0.384, 0.176]) : [0.769, 0.384, 0.176];
  const white = [1, 1, 1];
  const skyTop = [0.914, 0.945, 0.969], skyBottom = [0.612, 0.776, 0.894];
  const dayMap = {
    floor: [0.78, 0.812, 0.839], floorSeam: [0.69, 0.73, 0.765],
    wall: [0.87, 0.90, 0.925], wallPanel: [0.81, 0.85, 0.88], wallPanel2: [0.84, 0.87, 0.90],
    ceiling: [0.88, 0.91, 0.94], roof: [0.79, 0.83, 0.87],
    steel: [0.70, 0.75, 0.79], jig: [0.56, 0.62, 0.68], crane: [0.86, 0.68, 0.24],
    wood: [0.62, 0.47, 0.32], paper: [0.97, 0.96, 0.92], marking: [0.86, 0.68, 0.20],
    hazard: [0.16, 0.18, 0.20], dark: [0.16, 0.19, 0.22], seam: [0.46, 0.53, 0.59],
    skin: [0.97, 0.98, 0.99], forward: [0.96, 0.975, 0.985], radome: [0.94, 0.96, 0.975],
    tailcone: [0.93, 0.95, 0.965], fairing: [0.91, 0.93, 0.95], wing: [0.92, 0.94, 0.96],
    fin: [0.93, 0.95, 0.97], hstab: [0.92, 0.94, 0.95], nacelle: [0.90, 0.93, 0.95],
    gear: [0.48, 0.53, 0.58], rubber: [0.13, 0.16, 0.19], glass: [0.14, 0.27, 0.38],
    agv: [0.86, 0.57, 0.22], vest: [0.84, 0.52, 0.20], helmet: [0.88, 0.78, 0.36],
    crew: [0.31, 0.42, 0.53], red: [0.68, 0.28, 0.22], skinTone: [0.80, 0.67, 0.55],
    lamp: [1.0, 0.96, 0.87], coolLamp: [0.94, 0.98, 1.0], blueBelt: accent
  };
  const materials = {};
  Object.keys(scene.materials || {}).forEach((name) => {
    const src = scene.materials[name] || {};
    const c = Array.isArray(src.color) ? src.color : [0.7, 0.7, 0.7];
    const nc = dayMap[name] || mixCss(c, [0.93, 0.95, 0.97], 0.42);
    materials[name] = Object.assign({}, src, { color: nc.map((v) => Math.max(0, Math.min(1, v))) });
  });
  materials.blueBelt = { color: accent, spec: 0.55, shine: 48, emissive: 0.02, roughness: 0.4 };
  const L = scene.lights || {};
  const lights = Object.assign({}, L, {
    key: Object.assign({}, L.key, { color: [1.0, 0.98, 0.93], intensity: 1.12 }),
    fill: Object.assign({}, L.fill, { color: mixCss(skyBottom, white, 0.42), intensity: 0.44 }),
    rim: Object.assign({}, L.rim, { color: mixCss(skyBottom, white, 0.28), intensity: 0.42 }),
    hemi: Object.assign({}, L.hemi, { sky: mixCss(skyTop, skyBottom, 0.35), ground: [0.70, 0.74, 0.77], intensity: 0.68 }),
    fog: Object.assign({}, L.fog, { color: [0.73, 0.84, 0.92], near: 22, far: 64 })
  });
  const parts = (scene.parts || []).map((part) => Object.assign({}, part));
  parts.push({ id: 'sky-blue-belt', kind: 'cyl', pos: [0.35, 2.7, 0], radius: 1.512, length: 0.42, axis: 'x', sides: 20, mat: 'blueBelt' });
  const shafts = (scene.shafts || []).map((sh) => Object.assign({}, sh, {
    color: mixCss(mixCss(white, accentSky, 0.16), sh.color || white, 0.25),
    alpha: (sh.alpha || 0.2) * 0.85
  }));
  const pools = (scene.pools || []).map((pl) => Object.assign({}, pl, {
    color: mixCss(mixCss(white, accentSky, 0.18), pl.color || white, 0.45),
    alpha: (pl.alpha || 0.15) * 0.85
  }));
  const shadows = (scene.shadows || []).map((sh) => Object.assign({}, sh, {
    color: [0.40, 0.47, 0.54],
    alpha: Math.min(0.32, (sh.alpha || 0.2) * 0.52)
  }));
  let particles = scene.particles;
  if (particles) {
    const pp = Object.assign({}, particles);
    if (pp.dust) pp.dust = Object.assign({}, pp.dust, { color: [1.0, 0.99, 0.95] });
    if (pp.sparks) pp.sparks = Object.assign({}, pp.sparks, { color: mixCss(warn, white, 0.18) });
    if (pp.steam) pp.steam = Object.assign({}, pp.steam, { color: mixCss(white, accentSky, 0.25) });
    particles = pp;
  }
  return Object.assign({}, scene, { materials, lights, parts, shafts, pools, shadows, particles });
}

function applySceneTheme(canvas, scene) {
  if (!scene || scene.cssThemed) return scene;
  const el = (canvas && canvas.ownerDocument) ? canvas : (typeof document !== 'undefined' ? document.documentElement : null);
  if (!el || typeof getComputedStyle !== 'function') return scene;
  const themeAttr = (el.ownerDocument && el.ownerDocument.documentElement) ? (el.ownerDocument.documentElement.getAttribute('data-theme') || '') : '';
  if (themeAttr === 'sky' || themeAttr === 'sky2') return applyDaySceneTheme(canvas, scene);
  const cs = getComputedStyle(el);
  const bg = cssColorVar(cs, '--bg', null);
  const ink = cssColorVar(cs, '--ink', null);
  if (!bg || !ink || lumCss(bg) > 0.35) return scene;
  const accent = cssColorVar(cs, '--accent', [0.373, 0.827, 0.910]);
  const warn = cssColorVar(cs, '--warn', [0.949, 0.639, 0.361]);
  const white = [1, 1, 1];
  const coolBeam = mixCss(accent, ink, 0.45);
  const materials = {};
  Object.keys(scene.materials || {}).forEach((name) => {
    const src = scene.materials[name];
    const c = src && Array.isArray(src.color) ? src.color : [0.5, 0.5, 0.5];
    const l = Math.max(0, Math.min(1, lumCss(c)));
    let nc;
    if (name === 'lamp') nc = mixCss(ink, accent, 0.35);
    else if (name === 'coolLamp') nc = mixCss(accent, white, 0.35);
    else if (/marking|crane|agv|vest|helmet|wood|red/.test(name)) nc = mixCss(warn, mixCss(bg, ink, l * 0.45), 0.55);
    else {
      nc = mixCss(bg, ink, Math.pow(Math.max(0, l - 0.02) / 0.98, 0.86));
      nc = mixCss(nc, mixCss(ink, accent, 0.35), 0.08);
    }
    materials[name] = Object.assign({}, src, { color: nc.map((v) => Math.max(0, Math.min(1, v))) });
  });
  const L = scene.lights || {};
  const lights = Object.assign({}, L, {
    key: Object.assign({}, L.key, { color: mixCss(ink, white, 0.12), intensity: Math.max(1.0, (L.key && L.key.intensity) || 1.0) }),
    fill: Object.assign({}, L.fill, { color: mixCss(accent, ink, 0.5) }),
    rim: Object.assign({}, L.rim, { color: mixCss(accent, white, 0.18), intensity: Math.max(0.5, (L.rim && L.rim.intensity) || 0.5) }),
    hemi: Object.assign({}, L.hemi, { sky: mixCss(bg, ink, 0.28), ground: mixCss(bg, ink, 0.05) }),
    fog: Object.assign({}, L.fog, { color: mixCss(bg, ink, 0.09) })
  });
  function themeBeam(item) {
    if (!item || !Array.isArray(item.color)) return item;
    const c = item.color;
    const nc = mixCss(coolBeam, c, 0.20);
    return Object.assign({}, item, { color: nc.map((v) => Math.max(0, Math.min(1, v))) });
  }
  const pools = (scene.pools || []).map(themeBeam);
  const shafts = (scene.shafts || []).map(themeBeam);
  const shadows = (scene.shadows || []).map((sh) => Object.assign({}, sh, {
    color: mixCss(bg, [0, 0, 0], 0.35)
  }));
  let particles = scene.particles;
  if (particles) {
    const pp = Object.assign({}, particles);
    if (pp.dust) pp.dust = Object.assign({}, pp.dust, { color: mixCss(ink, bg, 0.45) });
    if (pp.sparks) pp.sparks = Object.assign({}, pp.sparks, { color: mixCss(warn, bg, 0.40) });
    if (pp.steam) pp.steam = Object.assign({}, pp.steam, { color: mixCss(accent, ink, 0.45) });
    particles = pp;
  }
  return Object.assign({}, scene, { materials, lights, pools, shafts, shadows, particles });
}
export function createShopScene(canvas, scene, opts) {
  scene = applySceneTheme(canvas, scene);
  const o = opts || {};
  const onPick = o.onPick || function () {};
  const onFallback = o.onFallback || function () {};
  const reduced = o.forceReduced != null ? !!o.forceReduced : prefersReducedMotion();
  const quality = o.quality || (window.innerWidth < 720 ? 'low' : 'high');

  let gl = null;
  const attempts = [
    { antialias: quality === 'high', alpha: false, powerPreference: 'low-power' },
    { antialias: false, alpha: false },
    {}
  ];
  for (let i = 0; i < attempts.length && !gl; i += 1) {
    try { gl = canvas.getContext('webgl', attempts[i]) || canvas.getContext('experimental-webgl', attempts[i]); }
    catch (e) { gl = null; }
  }
  if (!gl) { onFallback('no-webgl'); return null; }

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
    return s;
  }
  function program(vsSrc, fsSrc) {
    const vs = compile(gl.VERTEX_SHADER, vsSrc), fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    return p;
  }

  const opaqueProg = program(OPAQUE_VS, OPAQUE_FS);
  const transProg = program(TRANS_VS, TRANS_FS);
  const pointProg = program(POINT_VS, POINT_FS);
  if (!opaqueProg || !transProg || !pointProg) { onFallback('shader'); return null; }
  const skyProg = scene.sky ? program(SKY_VS, SKY_FS) : null;
  let skyBuf = null, skyLoc = null;
  if (skyProg) {
    skyLoc = {
      aPos: gl.getAttribLocation(skyProg, 'aPos'),
      uTop: gl.getUniformLocation(skyProg, 'uTop'),
      uBottom: gl.getUniformLocation(skyProg, 'uBottom'),
      uHaze: gl.getUniformLocation(skyProg, 'uHaze'),
      uHorizon: gl.getUniformLocation(skyProg, 'uHorizon')
    };
    skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,-1,1,1,-1,1]), gl.STATIC_DRAW);
  }

  // 顶点批量上传工具
  function makeBuffer(data) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  }
  function bindOpaque(prog, buffer) {
    const stride = VERTEX_FLOATS * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    const aN = gl.getAttribLocation(prog, 'aNormal');
    const aC = gl.getAttribLocation(prog, 'aColor');
    const aS = gl.getAttribLocation(prog, 'aSpec');
    const aSh = gl.getAttribLocation(prog, 'aShine');
    const aE = gl.getAttribLocation(prog, 'aEmissive');
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aN); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(aC); gl.vertexAttribPointer(aC, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(aS); gl.vertexAttribPointer(aS, 1, gl.FLOAT, false, stride, 36);
    gl.enableVertexAttribArray(aSh); gl.vertexAttribPointer(aSh, 1, gl.FLOAT, false, stride, 40);
    gl.enableVertexAttribArray(aE); gl.vertexAttribPointer(aE, 1, gl.FLOAT, false, stride, 44);
  }

  // 静态几何按标注分组（用于悬停/选中提亮）
  const groupMap = new Map();
  const dynParts = [];
  for (const p of scene.parts) {
    if (animsOf(p).length) dynParts.push(p);
    else {
      const tag = p.tag || 'none';
      if (!groupMap.has(tag)) groupMap.set(tag, []);
      groupMap.get(tag).push(p);
    }
  }
  const groups = [];
  groupMap.forEach((parts, tag) => {
    let floats = 0;
    for (const p of parts) floats += partFloats(p);
    const data = new Float32Array(floats);
    let off = 0;
    for (const p of parts) off = emitPart(data, off, p, scene.materials);
    groups.push({ tag, data, buffer: makeBuffer(data), count: data.length / VERTEX_FLOATS });
  });

  let dynFloats = 0;
  for (const p of dynParts) dynFloats += partFloats(p);
  const dynData = new Float32Array(dynFloats);
  const dynBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
  gl.bufferData(gl.ARRAY_BUFFER, dynData.byteLength, gl.DYNAMIC_DRAW);

  const transBuilt = buildTransparent(scene);
  const transData = transBuilt.data;
  const transBuf = makeBuffer(transData);
  const transCount = transData.length / 10;

  // 粒子：尘埃 / 焊接火花 / 蒸汽
  const pCfg = scene.particles || {};
  const low = quality === 'low';
  const dustCfg = pCfg.dust || { count: 0 };
  const sparkCfg = pCfg.sparks || { count: 0 };
  const steamCfg = pCfg.steam || { count: 0 };
  const dustCount = reduced ? 0 : Math.max(0, Math.round(dustCfg.count * (low ? 0.45 : 1)));
  const sparkCount = reduced ? 0 : Math.max(0, Math.round(sparkCfg.count * (low ? 0.5 : 1)));
  const steamCount = reduced ? 0 : Math.max(0, Math.round(steamCfg.count * (low ? 0.4 : 1)));

  const rndA = mulberry(20260419), rndB = mulberry(77123), rndC = mulberry(9015);
  const dustSeeds = [];
  const dsp = dustCfg.spread || [14, 6, 10];
  for (let i = 0; i < dustCount; i += 1) {
    dustSeeds.push({
      x: rndA() * dsp[0] - dsp[0] / 2, y: rndA() * dsp[1] + 0.3, z: rndA() * dsp[2] - dsp[2] / 2,
      ph: rndA() * 6.28, sp: 0.5 + rndA() * 0.9
    });
  }
  const sparkSeeds = [];
  for (let i = 0; i < sparkCount; i += 1) {
    sparkSeeds.push({
      a: rndB() * Math.PI * 2, sp: 0.7 + rndB() * 1.2, up: 0.5 + rndB() * 1.1,
      ph: rndB() * 4.0, dx: (rndB() - 0.5) * 0.4
    });
  }
  const steamSeeds = [];
  for (let i = 0; i < steamCount; i += 1) {
    steamSeeds.push({
      ph: rndC() * 4.0, dx: (rndC() - 0.5) * 0.9, dz: (rndC() - 0.5) * 0.9, sp: 0.7 + rndC() * 0.6
    });
  }
  function pointArray(n) { return new Float32Array(Math.max(1, n) * 8); }
  const dustData = pointArray(dustCount), sparkData = pointArray(sparkCount), steamData = pointArray(steamCount);
  const dustBuf = makeBuffer(dustData), sparkBuf = makeBuffer(sparkData), steamBuf = makeBuffer(steamData);
  const glowCfg = Array.isArray(scene.glows) ? scene.glows : [];
  const glowCount = glowCfg.length;
  const glowData = new Float32Array(Math.max(1, glowCount) * 8);
  for (let i = 0; i < glowCount; i += 1) {
    const g0 = glowCfg[i], o0 = i * 8;
    glowData[o0] = g0.pos[0]; glowData[o0 + 1] = g0.pos[1]; glowData[o0 + 2] = g0.pos[2];
    glowData[o0 + 3] = g0.color[0]; glowData[o0 + 4] = g0.color[1]; glowData[o0 + 5] = g0.color[2];
    glowData[o0 + 6] = g0.size || 18; glowData[o0 + 7] = g0.alpha != null ? g0.alpha : 0.6;
  }
  const glowBuf = makeBuffer(glowData);

  const loc = {
    opaque: {
      uVP: gl.getUniformLocation(opaqueProg, 'uVP'),
      uKeyDir: gl.getUniformLocation(opaqueProg, 'uKeyDir'),
      uKeyCol: gl.getUniformLocation(opaqueProg, 'uKeyCol'),
      uKeyInt: gl.getUniformLocation(opaqueProg, 'uKeyInt'),
      uFillDir: gl.getUniformLocation(opaqueProg, 'uFillDir'),
      uFillCol: gl.getUniformLocation(opaqueProg, 'uFillCol'),
      uFillInt: gl.getUniformLocation(opaqueProg, 'uFillInt'),
      uRimDir: gl.getUniformLocation(opaqueProg, 'uRimDir'),
      uRimCol: gl.getUniformLocation(opaqueProg, 'uRimCol'),
      uRimInt: gl.getUniformLocation(opaqueProg, 'uRimInt'),
      uSky: gl.getUniformLocation(opaqueProg, 'uSky'),
      uGround: gl.getUniformLocation(opaqueProg, 'uGround'),
      uHemi: gl.getUniformLocation(opaqueProg, 'uHemi'),
      uFogCol: gl.getUniformLocation(opaqueProg, 'uFogCol'),
      uFogNear: gl.getUniformLocation(opaqueProg, 'uFogNear'),
      uFogFar: gl.getUniformLocation(opaqueProg, 'uFogFar'),
      uCam: gl.getUniformLocation(opaqueProg, 'uCam'),
      uHi: gl.getUniformLocation(opaqueProg, 'uHi'),
      uHiCol: gl.getUniformLocation(opaqueProg, 'uHiCol')
    },
    trans: {
      uVP: gl.getUniformLocation(transProg, 'uVP'),
      aPos: gl.getAttribLocation(transProg, 'aPos'),
      aColor: gl.getAttribLocation(transProg, 'aColor'),
      aAlpha: gl.getAttribLocation(transProg, 'aAlpha'),
      aUv: gl.getAttribLocation(transProg, 'aUv'),
      aKind: gl.getAttribLocation(transProg, 'aKind')
    },
    point: {
      uVP: gl.getUniformLocation(pointProg, 'uVP'),
      uScale: gl.getUniformLocation(pointProg, 'uScale'),
      aPos: gl.getAttribLocation(pointProg, 'aPos'),
      aColor: gl.getAttribLocation(pointProg, 'aColor'),
      aSize: gl.getAttribLocation(pointProg, 'aSize'),
      aAlpha: gl.getAttribLocation(pointProg, 'aAlpha')
    }
  };

  const L = scene.lights || {};
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.CULL_FACE);
  gl.clearColor(L.fog ? L.fog.color[0] : 0.07, L.fog ? L.fog.color[1] : 0.09, L.fog ? L.fog.color[2] : 0.11, 1);

  const proj = mat4(), view = mat4(), vp = mat4();
  let px = 0, py = 0, raf = 0, t0 = 0, running = true, lastNow = 0;
  const hiTarget = {}, hiCur = {};

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.25);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }
  function camEye() {
    const c = scene.camera;
    const ox = reduced ? 0 : px * c.parallax * 8;
    const oy = reduced ? 0 : py * c.parallax * 6;
    let x = c.pos[0], y = c.pos[1], z = c.pos[2];
    // 竖屏（如 390×844）后撤 1.35 倍并略抬高，保证整机入画；横屏不变
    if (!o.still && window.innerHeight > window.innerWidth) {
      const k = 1.35;
      x = c.target[0] + (x - c.target[0]) * k;
      y = c.target[1] + (y - c.target[1]) * k + 0.9;
      z = c.target[2] + (z - c.target[2]) * k;
    }
    return [x + ox, y + oy, z - oy * 0.8];
  }
  function computeView(time) {
    const aspect = canvas.width / canvas.height;
    perspective(proj, (scene.camera.fov * Math.PI) / 180, aspect, 0.1, 80);
    lookAt(view, camEye(time), scene.camera.target, [0, 1, 0]);
    mul(vp, proj, view);
    return vp;
  }

  function dynOffset(names, t) {
    let dx = 0, dz = 0;
    const craneX = Math.sin(t * 0.22) * 2.2;
    if (names.indexOf('crane') >= 0) dx += craneX;
    if (names.indexOf('trolley') >= 0 || names.indexOf('cable') >= 0) {
      dx += craneX;
      dz += Math.sin(t * 0.5 + 0.6) * 1.15;
    }
    if (names.indexOf('cable') >= 0) dx += Math.sin(t * 1.7) * 0.035;
    if (names.indexOf('cart') >= 0) dx += Math.sin(t * 1.3) * 0.05;
    if (names.indexOf('agv') >= 0) dx += Math.sin(t * 0.30) * 3.0;
    return [dx, dz];
  }

  function updateDynamic(t) {
    if (!dynParts.length) return;
    let off = 0;
    for (const base of dynParts) {
      const names = animsOf(base);
      const d = dynOffset(names, t);
      const p = Object.assign({}, base);
      if (base.kind === 'beam') {
        p.a = [base.a[0] + d[0], base.a[1], base.a[2] + d[1]];
        p.b = [base.b[0] + d[0], base.b[1], base.b[2] + d[1]];
      } else {
        p.pos = [base.pos[0] + d[0], base.pos[1], base.pos[2] + d[1]];
      }
      if (names.indexOf('lamp') >= 0) {
        const mat = (scene.materials && scene.materials[base.mat]) || {};
        const bc = base.color || mat.color || [1, 0.8, 0.5];
        const k = reduced ? 0.86 : 0.58 + 0.42 * (0.5 + 0.5 * Math.sin(t * 2.4));
        p.color = [bc[0] * k + 0.10 * k, bc[1] * k + 0.04 * k, bc[2] * k];
        p.emissive = (base.emissive != null ? base.emissive : (mat.emissive != null ? mat.emissive : 0.8)) * (0.45 + 0.8 * k);
      }
      off = emitPart(dynData, off, p, scene.materials);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, dynData);
  }

  function updatePoints(t) {
    if (dustCount) {
      const cfg = dustCfg, spread = cfg.spread || [14, 6, 10];
      for (let i = 0; i < dustCount; i += 1) {
        const s = dustSeeds[i];
        const y = ((s.y + t * (cfg.drift || 0.1) * s.sp) % spread[1]) + 0.25;
        const o = i * 8;
        dustData[o] = s.x + Math.sin(t * 0.22 + i) * 0.35;
        dustData[o + 1] = y;
        dustData[o + 2] = s.z + Math.cos(t * 0.18 + i * 1.3) * 0.35;
        dustData[o + 3] = cfg.color[0]; dustData[o + 4] = cfg.color[1]; dustData[o + 5] = cfg.color[2];
        dustData[o + 6] = cfg.size;
        dustData[o + 7] = (cfg.alpha || 0.4) * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.7 + s.ph)));
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dustData);
    }
    if (sparkCount) {
      const cfg = sparkCfg, o0 = cfg.origin || [0, 2, 0];
      for (let i = 0; i < sparkCount; i += 1) {
        const s = sparkSeeds[i];
        const p = ((t * (0.85 + s.sp * 0.6) + s.ph) % 1);
        const rad = p * s.sp * 1.35;
        const x = o0[0] + Math.cos(s.a) * rad * 1.1 + s.dx * p;
        let y = o0[1] + Math.sin(s.a * 0.7) * 0.15 + (0.7 + s.up) * p - 3.2 * p * p;
        if (y < 0.03) y = 0.03;
        const z = o0[2] + Math.sin(s.a) * rad * 0.9;
        const o = i * 8;
        sparkData[o] = x; sparkData[o + 1] = y; sparkData[o + 2] = z;
        sparkData[o + 3] = cfg.color[0]; sparkData[o + 4] = cfg.color[1]; sparkData[o + 5] = cfg.color[2];
        sparkData[o + 6] = cfg.size * (0.5 + 0.8 * (1 - p));
        sparkData[o + 7] = (cfg.alpha || 0.9) * Math.pow(1 - p, 1.35);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparkData);
    }
    if (steamCount) {
      const cfg = steamCfg, o0 = cfg.origin || [0, 0, 0];
      for (let i = 0; i < steamCount; i += 1) {
        const s = steamSeeds[i];
        const p = ((t * 0.15 * s.sp + s.ph) % 1);
        const o = i * 8;
        steamData[o] = o0[0] + Math.sin(t * 0.5 + i) * 0.3 + s.dx * p;
        steamData[o + 1] = o0[1] + p * 2.7;
        steamData[o + 2] = o0[2] + Math.cos(t * 0.4 + i) * 0.3 + s.dz * p;
        steamData[o + 3] = cfg.color[0]; steamData[o + 4] = cfg.color[1]; steamData[o + 5] = cfg.color[2];
        steamData[o + 6] = cfg.size * (0.55 + p * 1.5);
        steamData[o + 7] = (cfg.alpha || 0.15) * Math.sin(Math.PI * Math.min(1, p * 1.12));
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, steamBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, steamData);
    }
  }

  const opq = loc.opaque;
  function setupOpaqueUniforms(time) {
    gl.useProgram(opaqueProg);
    gl.uniformMatrix4fv(opq.uVP, false, vp);
    gl.uniform3fv(opq.uKeyDir, new Float32Array(L.key.dir));
    gl.uniform3fv(opq.uKeyCol, new Float32Array(L.key.color));
    gl.uniform1f(opq.uKeyInt, L.key.intensity);
    gl.uniform3fv(opq.uFillDir, new Float32Array(L.fill.dir));
    gl.uniform3fv(opq.uFillCol, new Float32Array(L.fill.color));
    gl.uniform1f(opq.uFillInt, L.fill.intensity);
    gl.uniform3fv(opq.uRimDir, new Float32Array(L.rim.dir));
    gl.uniform3fv(opq.uRimCol, new Float32Array(L.rim.color));
    gl.uniform1f(opq.uRimInt, L.rim.intensity);
    gl.uniform3fv(opq.uSky, new Float32Array(L.hemi.sky));
    gl.uniform3fv(opq.uGround, new Float32Array(L.hemi.ground));
    gl.uniform1f(opq.uHemi, L.hemi.intensity);
    gl.uniform3fv(opq.uFogCol, new Float32Array(L.fog.color));
    gl.uniform1f(opq.uFogNear, L.fog.near);
    gl.uniform1f(opq.uFogFar, L.fog.far);
    gl.uniform3fv(opq.uCam, new Float32Array(camEye(time)));
    gl.uniform3fv(opq.uHiCol, new Float32Array([0.42, 0.78, 0.86]));
  }

  function drawPoints(buffer, data, count, additive) {
    if (!count) return;
    gl.useProgram(pointProg);
    gl.uniformMatrix4fv(loc.point.uVP, false, vp);
    gl.uniform1f(loc.point.uScale, Math.max(0.75, canvas.height / 900));
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(loc.point.aPos); gl.vertexAttribPointer(loc.point.aPos, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(loc.point.aColor); gl.vertexAttribPointer(loc.point.aColor, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(loc.point.aSize); gl.vertexAttribPointer(loc.point.aSize, 1, gl.FLOAT, false, 32, 24);
    gl.enableVertexAttribArray(loc.point.aAlpha); gl.vertexAttribPointer(loc.point.aAlpha, 1, gl.FLOAT, false, 32, 28);
    gl.enable(gl.BLEND);
    if (additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.disable(gl.BLEND);
  }

  function renderFrame(now) {
    resize();
    const time = reduced ? 0 : (now - t0) / 1000;
    const dt = Math.min(0.1, Math.max(0.001, (now - lastNow) / 1000 || 0.016));
    lastNow = now;

    computeView(time);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    if (skyProg) {
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(skyProg);
      gl.uniform3fv(skyLoc.uTop, new Float32Array(scene.sky.top));
      gl.uniform3fv(skyLoc.uBottom, new Float32Array(scene.sky.bottom));
      gl.uniform3fv(skyLoc.uHaze, new Float32Array(scene.sky.haze || scene.sky.bottom));
      gl.uniform1f(skyLoc.uHorizon, scene.sky.horizon != null ? scene.sky.horizon : 0.5);
      gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
      gl.enableVertexAttribArray(skyLoc.aPos);
      gl.vertexAttribPointer(skyLoc.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.enable(gl.DEPTH_TEST);
    }
    setupOpaqueUniforms(time);

    // 静态分组，逐组传高亮系数
    for (const g of groups) {
      const tgt = hiTarget[g.tag] ? 1 : 0;
      const cur = hiCur[g.tag] || 0;
      const next = reduced ? tgt : cur + (tgt - cur) * Math.min(1, dt * 10);
      hiCur[g.tag] = next;
      gl.uniform1f(opq.uHi, next);
      bindOpaque(opaqueProg, g.buffer);
      gl.drawArrays(gl.TRIANGLES, 0, g.count);
    }

    // 动态部件
    updateDynamic(time);
    if (dynParts.length) {
      gl.uniform1f(opq.uHi, 0);
      bindOpaque(opaqueProg, dynBuf);
      gl.drawArrays(gl.TRIANGLES, 0, dynData.length / VERTEX_FLOATS);
    }

    // 半透明：接触阴影 → 地面光斑/反光 → 天窗光柱
    if (transCount) {
      gl.useProgram(transProg);
      gl.uniformMatrix4fv(loc.trans.uVP, false, vp);
      gl.bindBuffer(gl.ARRAY_BUFFER, transBuf);
      const stride = 10 * 4;
      gl.enableVertexAttribArray(loc.trans.aPos); gl.vertexAttribPointer(loc.trans.aPos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(loc.trans.aColor); gl.vertexAttribPointer(loc.trans.aColor, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(loc.trans.aAlpha); gl.vertexAttribPointer(loc.trans.aAlpha, 1, gl.FLOAT, false, stride, 24);
      gl.enableVertexAttribArray(loc.trans.aUv); gl.vertexAttribPointer(loc.trans.aUv, 2, gl.FLOAT, false, stride, 28);
      gl.enableVertexAttribArray(loc.trans.aKind); gl.vertexAttribPointer(loc.trans.aKind, 1, gl.FLOAT, false, stride, 36);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      if (transBuilt.shadowCount) {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.TRIANGLES, 0, transBuilt.shadowCount);
      }
      const additiveCount = transBuilt.poolCount + transBuilt.shaftCount;
      if (additiveCount) {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.drawArrays(gl.TRIANGLES, transBuilt.shadowCount, additiveCount);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 粒子：尘埃、火花（加色）、蒸汽
    updatePoints(time);
    drawPoints(dustBuf, dustData, dustCount, false);
    drawPoints(sparkBuf, sparkData, sparkCount, true);
    drawPoints(steamBuf, steamData, steamCount, false);
    drawPoints(glowBuf, glowData, glowCount, true);
  }

  function draw(now) {
    if (!running) return;
    renderFrame(now);
    raf = requestAnimationFrame(draw);
  }

  function project(p) {
    const out = [0, 0, 0, 1];
    for (let i = 0; i < 4; i += 1) {
      out[i] = vp[i] * p[0] + vp[4 + i] * p[1] + vp[8 + i] * p[2] + vp[12 + i];
    }
    if (out[3] <= 0.0001) return null;
    const ndcX = out[0] / out[3], ndcY = out[1] / out[3];
    return [((ndcX + 1) / 2) * canvas.clientWidth, ((1 - ndcY) / 2) * canvas.clientHeight];
  }

  const sStats = sceneStats(scene);
  const api = {
    annotations: scene.annotations,
    reduced: reduced,
    quality: quality,
    stats: Object.assign({}, sStats, {
      dynamicParts: dynParts.length,
      groups: groups.length,
      particles: { dust: dustCount, sparks: sparkCount, steam: steamCount }
    }),
    project: project,
    pick: function (x, y) {
      let best = null, bestD = 58;
      scene.annotations.forEach((a) => {
        const p = project(a.anchor);
        if (!p) return;
        const d = Math.hypot(p[0] - x, p[1] - y);
        if (d < bestD) { bestD = d; best = a; }
      });
      return best;
    },
    auditPixels: function (probes) {
      resize();
      renderFrame(performance.now());
      const w = canvas.width, h = canvas.height;
      const pixels = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let sum = 0, near = 0;
      const total = w * h;
      const lumOf = function (o) {
        return (pixels[o] * 0.2126 + pixels[o + 1] * 0.7152 + pixels[o + 2] * 0.0722) / 255;
      };
      for (let i = 0; i < total; i += 1) {
        const lum = lumOf(i * 4);
        sum += lum;
        if (lum < 0.06) near += 1;
      }
      const cw = canvas.clientWidth || 1, ch = canvas.clientHeight || 1;
      const sx = w / cw, sy = h / ch;
      const outProbes = {};
      (probes || []).forEach(function (pr) {
        const sp = project(pr.point);
        if (!sp) { outProbes[pr.name] = { lum: null, x: null, y: null }; return; }
        const cx = Math.round(sp[0] * sx);
        const cy = Math.round(h - 1 - sp[1] * sy);
        let ps = 0, n = 0;
        for (let dy = -3; dy <= 3; dy += 1) {
          for (let dx = -3; dx <= 3; dx += 1) {
            const x = cx + dx, y = cy + dy;
            if (x < 0 || y < 0 || x >= w || y >= h) continue;
            ps += lumOf((y * w + x) * 4);
            n += 1;
          }
        }
        outProbes[pr.name] = { lum: n ? ps / n : null, x: sp[0], y: sp[1] };
      });
      return {
        width: w, height: h,
        mean: sum / total,
        nearBlack: near / total,
        probes: outProbes
      };
    },
    auditShot: function (opts) {
      const oo = opts || {};
      resize();
      renderFrame(performance.now());
      const w = canvas.width, h = canvas.height;
      const pxBuf = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pxBuf);
      const cw = Math.max(8, Math.round(w * 0.05)), ch = Math.max(6, Math.round(h * 0.08));
      const step = Math.max(2, Math.round(Math.min(w, h) / 55));
      const pal = [], seen = new Set();
      function addSample(x, y) {
        const o = (y * w + x) * 4;
        const cr = pxBuf[o] / 255, cg = pxBuf[o + 1] / 255, cb = pxBuf[o + 2] / 255;
        const key = Math.round(cr * 24) + ',' + Math.round(cg * 24) + ',' + Math.round(cb * 24);
        if (seen.has(key)) return;
        seen.add(key); pal.push([cr, cg, cb]);
      }
      const corners = [[0, 0], [w - cw, 0]];
      corners.forEach((c0) => {
        for (let yy = c0[1]; yy < c0[1] + ch; yy += step) {
          for (let xx = c0[0]; xx < c0[0] + cw; xx += step) addSample(xx, yy);
        }
      });
      const tol = oo.tol != null ? oo.tol : 0.075;
      const tol2 = tol * tol;
      const subTol = oo.subjectTol != null ? oo.subjectTol : 0.20;
      const subTol2 = subTol * subTol;
      let nonBg = 0, sum = 0, warm = 0, near = 0;
      let minX = w, maxX = -1, minY = h, maxY = -1;
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const o = (y * w + x) * 4;
          const r = pxBuf[o] / 255, g = pxBuf[o + 1] / 255, b = pxBuf[o + 2] / 255;
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          sum += lum;
          if (lum < 0.06) near += 1;
          if (r > g && g > b && r > 0.7) warm += 1;
          let best = 999;
          for (let k = 0; k < pal.length; k += 1) {
            const dr = r - pal[k][0], dg = g - pal[k][1], db = b - pal[k][2];
            const d = dr * dr + dg * dg + db * db;
            if (d < best) best = d;
          }
          if (best > tol2) nonBg += 1;
          if (best > subTol2) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
      }
      const total = w * h;
      let margins = { left: 1, right: 1, bottom: 1, top: 1 };
      if (maxX >= 0) {
        margins = { left: minX / w, right: (w - 1 - maxX) / w, bottom: minY / h, top: (h - 1 - maxY) / h };
      }
      const subjects = [];
      if (Array.isArray(scene.subjectBoxes) && scene.subjectBoxes.length) {
        scene.subjectBoxes.forEach((sb) => {
          const mn = sb.min, mx = sb.max;
          let l = 1, rr = 1, bm = 1, tm = 1, ok = true;
          for (let cx = 0; cx < 8; cx += 1) {
            const p = [cx & 1 ? mx[0] : mn[0], cx & 2 ? mx[1] : mn[1], cx & 4 ? mx[2] : mn[2], 1];
            const o = [0, 0, 0, 0];
            for (let i = 0; i < 4; i += 1) o[i] = vp[i] * p[0] + vp[4 + i] * p[1] + vp[8 + i] * p[2] + vp[12 + i];
            if (o[3] <= 0.0001) { ok = false; continue; }
            const nx = o[0] / o[3], ny = o[1] / o[3];
            l = Math.min(l, (nx + 1) / 2); rr = Math.min(rr, (1 - nx) / 2);
            bm = Math.min(bm, (ny + 1) / 2); tm = Math.min(tm, (1 - ny) / 2);
          }
          const mm = Math.min(l, rr, bm, tm);
          subjects.push({ name: sb.name, margins: { left: l, right: rr, bottom: bm, top: tm }, minMargin: mm, pass: ok && mm >= 0.04 });
        });
        if (subjects.length) {
          margins = {
            left: Math.min.apply(null, subjects.map((s0) => s0.margins.left)),
            right: Math.min.apply(null, subjects.map((s0) => s0.margins.right)),
            bottom: Math.min.apply(null, subjects.map((s0) => s0.margins.bottom)),
            top: Math.min.apply(null, subjects.map((s0) => s0.margins.top))
          };
        }
      }
      return { width: w, height: h, meanLum: sum / total, nearBlackRatio: near / total, nonBgRatio: nonBg / total, warmRatio: warm / total, margins, subjects, airframe: scene.airframe || null };
    },
    setParallax: function (nx, ny) { px = nx; py = ny; },
    setHover: function (tag) { hiTarget.hover = tag || null; },
    setSelected: function (tag) {
      hiTarget.selected = tag || null;
    },
    dispose: function () {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      try {
        groups.forEach((g) => gl.deleteBuffer(g.buffer));
        gl.deleteBuffer(dynBuf); gl.deleteBuffer(transBuf);
        gl.deleteBuffer(dustBuf); gl.deleteBuffer(sparkBuf); gl.deleteBuffer(steamBuf);
        gl.deleteBuffer(glowBuf); if (skyBuf) gl.deleteBuffer(skyBuf);
        gl.deleteProgram(opaqueProg); gl.deleteProgram(transProg); gl.deleteProgram(pointProg);
        if (skyProg) gl.deleteProgram(skyProg);
      } catch (e) { /* ignore */ }
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
  };

  function syncHoverTargets() {
    Object.keys(hiTarget).forEach((k) => { if (k !== 'hover' && k !== 'selected') delete hiTarget[k]; });
    if (hiTarget.hover) hiTarget[hiTarget.hover] = true;
    if (hiTarget.selected) hiTarget[hiTarget.selected] = true;
  }
  const rawSetHover = api.setHover, rawSetSelected = api.setSelected;
  api.setHover = function (tag) { rawSetHover(tag); syncHoverTargets(); };
  api.setSelected = function (tag) { rawSetSelected(tag); syncHoverTargets(); };

  try {
    resize();
    t0 = performance.now();
    lastNow = t0;
    computeView(0);
    if (o.still) {
      // 单帧静帧：只渲染一次，不启动 rAF，不监听指针
      renderFrame(t0);
      running = false;
    } else {
      window.addEventListener('resize', resize);
      raf = requestAnimationFrame(draw);
    }
  } catch (e) {
    onFallback('render');
    return null;
  }
  return api;
}
