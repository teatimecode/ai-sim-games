/* 序章四屏 3D 静帧：复用 scene/geometry.js 与 scene/scene-runtime.js 渲染管线
   导出 renderShot(canvas, kind)，kind = yard | notebook | board | runway。
   只渲染一帧：固定机位、不启动 rAF、不绑定指针；进入该屏时才调用。 */
import { createShopScene, hasWebGL } from './scene-runtime.js';
import { sceneStats } from './geometry.js';

export { hasWebGL };
export const SHOT_KINDS = ['yard', 'notebook', 'board', 'runway'];

// 主题变量名映射表：将来换主题只改这张表（优先新语义变量，回退到现有的 --panel2 / --ink / --amber）
export const THEME_VARS = {
  bg: ['--bg', '--panel2'],
  panel2: ['--panel2', '--panel2'],
  ink: ['--ink', '--ink'],
  accent: ['--accent', '--amber'],
  warn: ['--warn', '--amber']
};

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function scale(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function lum(a) { return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }

function parseColor(str) {
  const s = String(str || '').trim();
  if (s.charAt(0) === '#') {
    let h = s.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length === 6) {
      return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255, 1];
    }
    return null;
  }
  const m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const parts = m[1].split(/[,\s/]+/).map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every((x) => !Number.isNaN(x))) {
      return [clamp01(parts[0] / 255), clamp01(parts[1] / 255), clamp01(parts[2] / 255),
        parts.length > 3 && !Number.isNaN(parts[3]) ? clamp01(parts[3]) : 1];
    }
  }
  return null;
}

function readVar(el, names) {
  if (el && typeof getComputedStyle === 'function') {
    const cs = getComputedStyle(el);
    for (let i = 0; i < names.length; i += 1) {
      const raw = cs.getPropertyValue(names[i]).trim();
      if (raw) {
        const c = parseColor(raw);
        if (c) return c;
      }
    }
  }
  return [0.5, 0.5, 0.5, 1];
}

function buildPalette(canvas) {
  const el = (canvas && canvas.ownerDocument) ? canvas : document.documentElement;
  const bg4 = readVar(el, THEME_VARS.bg);
  const p24 = readVar(el, THEME_VARS.panel2);
  const ink4 = readVar(el, THEME_VARS.ink);
  const acc4 = readVar(el, THEME_VARS.accent);
  const wrn4 = readVar(el, THEME_VARS.warn);
  const bg = bg4.slice(0, 3);
  const panel2 = p24[3] < 1 ? mix(bg, p24, p24[3]) : p24.slice(0, 3);
  const ink = ink4.slice(0, 3);
  const accent = acc4.slice(0, 3);
  const warn = wrn4.slice(0, 3);
  const bright = lum(panel2) > lum(ink) ? panel2 : ink;
  const dark = lum(panel2) > lum(ink) ? ink : panel2;
  const darkTheme = lum(bg) < 0.35;
  const warm = (accent[0] - accent[2] > warn[0] - warn[2]) ? accent : warn;
  let light = [bright[0] * 0.93, bright[1] * 0.97, bright[2]];
  const mx = Math.max(light[0], light[1], light[2], 0.001);
  light = light.map((v) => Math.min(1, v / mx));
  const sky = mix(dark, bright, 0.18);
  const interior = mix(dark, bright, 0.045);
  return {
    bg, panel2, ink, accent, warn, bright, dark, darkTheme, warm, light,
    ground: mix(dark, bright, 0.08),
    groundDark: mix(dark, bright, 0.02),
    metal: mix(dark, bright, 0.46),
    metalDark: mix(dark, bright, 0.26),
    wall: mix(dark, bright, 0.12),
    concrete: mix(dark, bright, 0.17),
    sky,
    fog: mix(dark, bright, 0.11),
    interior,
    paper: mix(light, panel2, 0.35),
    hazard: warm
  };
}

function mat(color, spec, shine, emissive, roughness) {
  return { color: color.slice(0, 3), spec, shine, emissive: emissive || 0, roughness: roughness == null ? 0.6 : roughness };
}

function buildMaterials(p) {
  const m = {};
  const add = (name, c, spec, shine, em, rough) => { m[name] = mat(c, spec, shine, em, rough); };
  add('ground', p.ground, 0.10, 12, 0, 0.75);
  add('groundDark', p.groundDark, 0.08, 10, 0, 0.82);
  add('concrete', p.concrete, 0.12, 14, 0, 0.68);
  add('metal', p.metal, 0.78, 58, 0, 0.35);
  add('metalDark', p.metalDark, 0.55, 42, 0, 0.42);
  add('wall', p.wall, 0.18, 16, 0, 0.68);
  add('roof', p.metalDark, 0.42, 28, 0, 0.45);
  add('accent', p.accent, 0.35, 30, 0, 0.5);
  add('hazard', p.hazard, 0.18, 16, 0, 0.62);
  add('dark', p.groundDark, 0.22, 20, 0, 0.55);
  add('light', p.light, 0.18, 20, 0.95, 0.4);
  add('warmLight', p.warm, 0.18, 20, 0.85, 0.4);
  add('paint', p.light, 0.10, 12, 0.04, 0.65);
  add('paper', mix(p.light, p.panel2, 0.35), 0.08, 8, 0, 0.82);
  add('line', scale(p.dark, 0.75), 0.10, 10, 0, 0.8);
  add('glass', mix(p.dark, p.accent, 0.12), 0.88, 84, 0.05, 0.16);
  add('glassGlow', mix(p.light, p.accent, 0.22), 0.32, 32, 0.42, 0.25);
  add('cockpit', mix(p.dark, p.accent, 0.08), 0.92, 90, 0.08, 0.12);
  add('skin', mix(p.metal, p.light, 0.30), 0.75, 62, 0, 0.32);
  add('wing', mix(p.metal, p.light, 0.16), 0.45, 38, 0, 0.4);
  add('rubber', scale(p.dark, 0.62), 0.15, 14, 0, 0.78);
  add('runway', mix(p.ground, p.dark, 0.55), 0.18, 18, 0, 0.45);
  add('runwayLight', mix(p.warm, p.light, 0.5), 0.20, 22, 1.1, 0.35);
  add('screen', mix(p.dark, p.accent, 0.20), 0.35, 30, 0.35, 0.3);
  add('screenGrid', p.light, 0.20, 22, 0.85, 0.35);
  add('screenCell', mix(p.light, p.accent, 0.55), 0.15, 18, 0.75, 0.4);
  add('screenCell2', mix(p.accent, p.warm, 0.4), 0.15, 18, 0.65, 0.4);
  add('screenBright', mix(p.light, p.accent, 0.10), 0.15, 16, 0.70, 0.4);
  add('screenInk', mix(p.dark, p.accent, 0.28), 0.12, 12, 0.12, 0.6);
  add('laptop', mix(p.metalDark, p.light, 0.10), 0.62, 48, 0, 0.35);
  add('keycap', scale(p.dark, 0.9), 0.20, 18, 0, 0.5);
  add('desk', mix(p.ground, p.light, 0.10), 0.22, 24, 0, 0.5);
  add('table', mix(p.dark, p.light, 0.12), 0.55, 54, 0, 0.3);
  add('silhouette', mix(p.dark, p.bright, 0.06), 0.10, 14, 0, 0.72);
  add('mug', mix(p.metal, p.light, 0.10), 0.60, 44, 0, 0.35);
  return m;
}

function tools(mats, p) {
  const parts = [], pools = [], shadows = [], shafts = [];
  return {
    parts, pools, shadows, shafts,
    box: function (pos, size, matName, rot) { parts.push({ kind: 'box', pos, size, mat: matName, rot }); },
    beam: function (a, b, w, matName, h) { parts.push({ kind: 'beam', a, b, w, mat: matName, h }); },
    cyl: function (pos, radius, length, axis, matName, extra) {
      parts.push(Object.assign({ kind: 'cyl', pos, radius, length, axis, mat: matName, sides: 14 }, extra || {}));
    },
    slab: function (corners, dir, thick, matName) { parts.push({ kind: 'slab', corners, dir, thick, mat: matName }); },
    pool: function (pos, size, color, alpha) { pools.push({ pos, size, color, alpha }); },
    shadow: function (pos, size, alpha) { shadows.push({ pos, size, color: scale(p.groundDark, 0.55), alpha }); },
    shaft: function (top, topSize, bottom, bottomSize, color, alpha) {
      shafts.push({ top, topSize, bottom, bottomSize, color, alpha });
    }
  };
}

function makeLights(p, keyDir, fillDir, rimDir, ki, fi, ri, hi, fogCol, near, far) {
  return {
    key: { dir: keyDir, color: p.light, intensity: ki },
    fill: { dir: fillDir, color: p.warm, intensity: fi },
    rim: { dir: rimDir, color: p.light, intensity: ri },
    hemi: { sky: mix(p.sky, p.light, 0.35), ground: p.groundDark, intensity: hi },
    fog: { color: fogCol, near, far }
  };
}

function makeDust(p, count, spread, size, alpha) {
  return { dust: { count, spread, size, drift: 0.02, color: p.light, alpha } };
}

function addTurboprop(T, p) {
  const cz = 4.35, cy = 1.78;
  T.shadow([-4.1, 0.04, cz], [9.8, 4.2], 0.55);
  T.cyl([-7.3, cy, cz], 0.12, 0.9, 'x', 'skin', { radius2: 0.78 });
  T.cyl([-3.6, cy, cz], 0.78, 6.5, 'x', 'skin');
  T.cyl([-0.05, cy, cz], 0.78, 0.9, 'x', 'skin', { radius2: 0.22 });
  T.cyl([-7.95, cy, cz], 0.24, 0.38, 'x', 'metalDark');
  T.box([-8.05, cy, cz], [0.08, 2.55, 0.24], 'dark');
  T.box([-8.05, cy, cz], [0.08, 0.24, 2.55], 'dark');
  T.box([-8.14, cy + 1.13, cz], [0.10, 0.28, 0.26], 'accent');
  T.box([-8.14, cy - 1.13, cz], [0.10, 0.28, 0.26], 'accent');
  T.box([-8.14, cy, cz + 1.13], [0.10, 0.26, 0.28], 'accent');
  T.box([-8.14, cy, cz - 1.13], [0.10, 0.26, 0.28], 'accent');
  T.slab([[-5.85, 2.58, cz - 0.72], [-4.95, 2.98, cz - 5.35], [-3.65, 2.98, cz - 5.35], [-2.95, 2.58, cz - 0.72]], [0, 1, 0], 0.22, 'wing');
  T.slab([[-5.85, 2.58, cz + 0.72], [-2.95, 2.58, cz + 0.72], [-3.65, 2.98, cz + 5.35], [-4.95, 2.98, cz + 5.35]], [0, 1, 0], 0.22, 'wing');
  T.box([-4.35, 2.66, cz], [2.9, 0.20, 1.9], 'wing');
  T.beam([-4.75, 2.55, cz - 3.8], [-4.2, 1.2, cz - 0.95], 0.09, 'metalDark');
  T.beam([-4.75, 2.55, cz + 3.8], [-4.2, 1.2, cz + 0.95], 0.09, 'metalDark');
  T.slab([[-0.95, 2.28, cz], [-0.25, 4.05, cz], [0.32, 4.05, cz], [0.38, 2.28, cz]], [0, 0, 1], 0.15, 'wing');
  T.slab([[-1.12, 2.30, cz - 0.35], [-0.9, 2.30, cz - 2.9], [0.02, 2.30, cz - 2.9], [0.26, 2.30, cz - 0.35]], [0, 1, 0], 0.11, 'wing');
  T.slab([[-1.12, 2.30, cz + 0.35], [-0.9, 2.30, cz + 2.9], [0.02, 2.30, cz + 2.9], [0.26, 2.30, cz + 0.35]], [0, 1, 0], 0.11, 'wing');
  for (let i = 0; i < 8; i += 1) T.box([-6.35 + i * 0.66, 2.06, cz + 0.755], [0.36, 0.25, 0.05], 'cockpit');
  T.box([-6.15, 2.28, cz + 0.60], [0.55, 0.32, 0.36], 'cockpit');
  T.box([-3.55, 1.58, cz + 0.77], [4.9, 0.14, 0.05], 'accent');
  [-1.2, 1.2].forEach((dz) => {
    T.beam([-4.0, 1.15, cz + dz * 0.9], [-4.0, 0.48, cz + dz], 0.14, 'metalDark');
    T.cyl([-4.0, 0.43, cz + dz * 1.02], 0.43, 0.24, 'z', 'rubber');
    T.cyl([-4.0, 0.43, cz + dz * 1.02], 0.17, 0.27, 'z', 'metal');
  });
  T.beam([-6.45, 1.10, cz], [-6.45, 0.35, cz], 0.10, 'metalDark');
  T.cyl([-6.45, 0.30, cz], 0.28, 0.16, 'z', 'rubber');
  T.cyl([-6.45, 0.30, cz], 0.10, 0.18, 'z', 'metal');
}

function buildYard(p) {
  const m = buildMaterials(p), T = tools(m, p);
  T.box([0, -0.15, -14], [90, 0.30, 78], 'ground');
  T.box([-1.5, 0.025, 4.0], [25, 0.05, 11], 'concrete');
  T.box([8.0, 0.02, -7.5], [6.6, 0.04, 44], 'groundDark');
  T.box([4.82, 0.055, -7.5], [0.13, 0.02, 44], 'paint');
  T.box([11.18, 0.055, -7.5], [0.13, 0.02, 44], 'paint');
  for (let i = 0; i < 11; i += 1) T.box([8.0, 0.055, 12 - i * 4.0], [0.22, 0.02, 1.7], 'hazard');
  T.box([21.5, 0.03, -10], [11, 0.05, 50], 'groundDark');
  T.box([16.4, 0.055, -10], [0.14, 0.02, 50], 'paint');
  T.box([26.6, 0.055, -10], [0.14, 0.02, 50], 'paint');
  T.box([-6.5, 3.1, -3], [20, 6.2, 10], 'wall');
  T.box([-6.5, 0.28, 2.06], [20.4, 0.56, 0.42], 'metalDark');
  T.box([-6.5, 5.42, 2.08], [20.2, 0.28, 0.34], 'metal');
  for (let i = 0; i < 7; i += 1) T.box([-16 + i * 3.15, 3.1, 2.06], [0.34, 6.1, 0.34], 'metalDark');
  for (let i = 0; i < 6; i += 1) {
    const x0 = -16.5 + i * 3.25, x1 = x0 + 3.25;
    T.slab([[x0, 6.25, -8], [x1, 8.55, -8], [x1, 8.55, 2], [x0, 6.25, 2]], [0, 1, 0], 0.20, 'roof');
    T.box([x1, 7.38, -3.0], [0.16, 2.28, 9.8], 'glassGlow');
    T.box([x1, 8.55, -3.0], [0.22, 0.16, 10.0], 'metalDark');
  }
  T.box([-6.5, 2.2, 0.15], [6.0, 4.2, 0.3], 'wall');
  T.box([-6.5, 0.04, 1.15], [6.0, 0.06, 2.0], 'concrete');
  T.box([-6.5, 4.28, 1.1], [6.0, 0.12, 2.0], 'metalDark');
  T.box([-9.55, 2.2, 1.1], [0.2, 4.2, 2.0], 'wall');
  T.box([-3.45, 2.2, 1.1], [0.2, 4.2, 2.0], 'wall');
  T.box([-8.2, 4.05, 1.2], [2.2, 0.09, 0.34], 'light');
  T.box([-5.1, 4.05, 1.2], [2.2, 0.09, 0.34], 'light');
  T.box([-6.5, 2.9, 0.35], [2.8, 1.4, 0.15], 'glassGlow');
  T.pool([-7.0, 0.06, 3.05], [6.8, 3.4], p.light, 0.30);
  T.pool([-8.2, 0.06, 2.4], [3.4, 2.4], p.warm, 0.20);
  T.shaft([-6.5, 4.1, 1.6], [4.8, 1.2], [-7.0, 0.06, 3.1], [7.2, 3.8], p.light, 0.08);
  T.box([-6.5, 4.54, 2.1], [6.9, 0.36, 0.46], 'metalDark');
  T.box([-9.95, 2.2, 2.1], [0.4, 4.5, 0.46], 'metalDark');
  T.box([-3.05, 2.2, 2.1], [0.4, 4.5, 0.46], 'metalDark');
  T.box([-4.78, 2.14, 2.23], [3.0, 4.28, 0.18], 'metal');
  for (let i = 0; i < 4; i += 1) T.box([-6.0 + i * 0.82, 2.14, 2.34], [0.07, 4.1, 0.06], 'metalDark');
  T.box([-6.5, 5.46, 2.62], [20.2, 0.16, 1.55], 'metalDark');
  [-13.2, -9.0, -4.8, -0.6].forEach((x) => {
    T.box([x, 5.29, 2.72], [2.9, 0.07, 0.30], 'light');
    T.pool([x, 0.05, 4.0], [3.9, 2.7], p.light, 0.26);
    T.shaft([x, 5.27, 2.78], [2.8, 0.5], [x - 0.3, 0.05, 4.4], [4.2, 3.0], p.light, 0.085);
  });
  for (let i = 0; i < 14; i += 1) T.box([-12.4 + i * 1.0, 0.055, 4.2], [0.52, 0.025, 0.42], i % 2 ? 'hazard' : 'dark');
  for (let i = 0; i < 10; i += 1) T.box([4.15, 0.055, 11.0 - i * 1.0], [0.34, 0.025, 0.52], i % 2 ? 'hazard' : 'dark');
  T.box([11.2, 4.1, -5.6], [1.55, 8.2, 1.55], 'metalDark');
  for (let i = 0; i < 4; i += 1) T.box([11.2, 2.0 + i * 1.8, -4.8], [1.0, 0.62, 0.05], 'glassGlow');
  T.box([11.2, 8.85, -5.6], [3.15, 2.15, 2.75], 'metal');
  T.box([11.2, 9.15, -4.18], [2.85, 0.68, 0.10], 'glassGlow');
  T.box([9.56, 9.15, -5.6], [0.10, 0.68, 2.45], 'glassGlow');
  T.box([12.84, 9.15, -5.6], [0.10, 0.68, 2.45], 'glassGlow');
  T.box([11.2, 10.12, -5.6], [3.45, 0.24, 3.05], 'roof');
  T.cyl([11.2, 11.35, -5.6], 0.09, 2.5, 'y', 'metal');
  T.box([11.2, 12.75, -5.6], [0.24, 0.24, 0.24], 'warmLight');
  T.box([-22, 2.2, -22], [12, 4.4, 8], 'wall');
  T.box([24, 1.8, -20], [10, 3.6, 7], 'wall');
  addTurboprop(T, p);
  const lights = makeLights(p, [-0.35, 0.82, 0.45], [0.78, 0.32, 0.50], [-0.15, 0.45, -0.88], 1.15, 0.55, 0.42, 0.16, p.sky, 16, 78);
  return { id: 'yard', title: '厂区', camera: { pos: [10.8, 2.6, 19.4], target: [-2.1, 3.9, -1.2], fov: 35, parallax: 0 }, lights, materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, particles: makeDust(p, 26, [34, 12, 26], 1.8, 0.18), annotations: [] };
}

function buildNotebook(p) {
  const m = buildMaterials(p), T = tools(m, p);
  T.box([0, -0.18, 0], [30, 0.36, 22], 'desk');
  T.box([-0.5, 0.025, 0.6], [13.2, 0.05, 8.6], 'groundDark');
  T.shadow([-0.5, 0.065, 0.5], [11.6, 7.8], 0.32);
  T.box([-0.6, 0.07, 0.55], [10.8, 0.035, 7.0], 'paper');
  for (let i = 0; i < 7; i += 1) T.box([-5.4 + i * 1.55, 0.093, 0.5], [0.035, 0.012, 6.2], 'line');
  for (let i = 0; i < 5; i += 1) T.box([-0.6, 0.093, -2.4 + i * 1.5], [10.2, 0.012, 0.035], 'line');
  T.beam([1.7, 0.098, 1.0], [4.55, 0.098, 1.0], 0.045, 'line');
  T.beam([1.85, 0.098, 0.8], [4.4, 0.098, 0.8], 0.04, 'line');
  T.beam([2.3, 0.098, 0.15], [3.1, 0.098, 1.85], 0.04, 'line');
  T.beam([4.1, 0.098, 0.15], [3.3, 0.098, 1.85], 0.04, 'line');
  T.beam([3.0, 0.098, -0.6], [3.25, 0.098, 0.3], 0.04, 'line');
  const lx = -0.92, lz = 0.25;
  T.shadow([lx, 0.065, lz - 0.1], [5.4, 4.2], 0.48);
  T.box([lx, 0.20, lz], [4.5, 0.20, 3.0], 'laptop');
  T.box([lx, 0.315, lz], [4.2, 0.03, 2.7], 'metalDark');
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 10; c += 1) {
      T.box([lx - 1.82 + c * 0.39, 0.345, lz - 0.82 + r * 0.24], [0.30, 0.035, 0.17], 'keycap');
    }
  }
  T.box([lx, 0.345, lz + 0.95], [1.25, 0.025, 0.68], 'metal');
  T.cyl([lx, 0.32, lz - 1.20], 0.10, 4.1, 'x', 'metalDark');
  T.slab([[-3.12, 0.32, -1.22], [1.12, 0.32, -1.22], [1.12, 3.02, -2.02], [-3.12, 3.02, -2.02]], [0, 0, -1], 0.14, 'laptop');
  const sx0 = -2.88, sx1 = 0.88, sy0 = 0.50, sy1 = 2.82;
  const sz0 = -1.20 - ((sy0 - 0.32) / 2.7) * 0.8 + 0.055;
  const sz1 = -1.20 - ((sy1 - 0.32) / 2.7) * 0.8 + 0.055;
  const sp = (u, v) => [sx0 + (sx1 - sx0) * u, sy0 + (sy1 - sy0) * v, sz0 + (sz1 - sz0) * v];
  T.slab([sp(0, 0), sp(1, 0), sp(1, 1), sp(0, 1)], [0, 0, 1], 0.02, 'screen');
  for (let i = 0; i <= 7; i += 1) {
    const v = 0.14 + i * 0.105;
    T.beam(sp(0.03, v), sp(0.97, v), 0.022, 'screenGrid');
  }
  for (let i = 0; i <= 8; i += 1) {
    const u = 0.08 + i * 0.105;
    T.beam(sp(u, 0.05), sp(u, 0.95), 0.018, 'screenGrid');
  }
  T.beam(sp(0.03, 0.92), sp(0.97, 0.92), 0.045, 'screenGrid');
  const cells = [[0, 4], [2, 2], [4, 4], [5, 1], [6, 3], [8, 2], [3, 5], [7, 5], [1, 1], [4, 2], [6, 5], [8, 0], [0, 1], [5, 4], [2, 5], [7, 2]];
  cells.forEach((cell, idx) => {
    const u0 = 0.085 + cell[0] * 0.105 + 0.01, u1 = u0 + 0.082;
    const v0 = 0.14 + cell[1] * 0.105 + 0.012, v1 = v0 + 0.082;
    T.slab([sp(u0, v0), sp(u1, v0), sp(u1, v1), sp(u0, v1)], [0, 0, 1], 0.012, idx % 3 === 0 ? 'screenCell2' : 'screenCell');
  });
  T.pool([-0.9, 0.075, 1.15], [4.8, 2.7], mix(p.light, p.accent, 0.35), 0.16);
  const pdir = [Math.cos(0.9), 0, -Math.sin(0.9)];
  const pc = [3.05, 0.14, 1.55];
  T.cyl(pc, 0.075, 2.4, 'x', 'accent', { rot: [0, 0.9, 0] });
  T.cyl([pc[0] + pdir[0] * 1.36, 0.14, pc[2] + pdir[2] * 1.36], 0.075, 0.34, 'x', 'dark', { rot: [0, 0.9, 0], radius2: 0.006 });
  T.cyl([pc[0] - pdir[0] * 1.28, 0.14, pc[2] - pdir[2] * 1.28], 0.082, 0.16, 'x', 'rubber', { rot: [0, 0.9, 0] });
  T.box([3.4, 0.09, 2.7], [3.4, 0.03, 2.0], 'paper', [0, 12, 0]);
  T.box([2.35, 0.095, 3.05], [3.1, 0.025, 0.24], 'metalDark');
  T.box([-4.95, 0.09, -2.2], [2.2, 0.025, 1.5], 'paper', [0, 10, 0]);
  T.box([-4.92, 0.106, -2.15], [0.5, 0.012, 0.16], 'accent', [0, 10, 0]);
  T.cyl([4.55, 0.07, -1.55], 0.58, 0.14, 'y', 'metalDark');
  T.shadow([4.55, 0.065, -1.55], [2.0, 1.9], 0.4);
  T.beam([4.45, 0.14, -1.55], [4.32, 2.42, -1.38], 0.11, 'metal');
  T.cyl([4.32, 2.42, -1.38], 0.14, 0.42, 'z', 'metalDark');
  T.beam([4.32, 2.42, -1.38], [2.15, 2.7, -0.25], 0.09, 'metal');
  T.cyl([1.92, 2.56, -0.16], 0.62, 0.56, 'y', 'metalDark', { radius2: 0.2, rot: [0.22, 0, 0.42] });
  T.cyl([1.78, 2.32, -0.05], 0.18, 0.22, 'y', 'warmLight', { rot: [0.22, 0, 0.42] });
  T.pool([0.8, 0.075, 0.8], [8.6, 5.8], p.warm, 0.42);
  T.pool([0.9, 0.076, 1.0], [3.2, 2.4], p.warm, 0.24);
  T.shaft([1.78, 2.26, -0.05], [1.0, 0.6], [0.6, 0.07, 0.7], [7.0, 4.4], p.warm, 0.12);
  T.cyl([3.85, 0.38, 1.95], 0.27, 0.52, 'y', 'mug');
  T.box([4.05, 0.40, 1.95], [0.10, 0.26, 0.32], 'metalDark');
  const lights = makeLights(p, [-0.38, 0.80, 0.50], [0.82, 0.42, -0.30], [-0.10, 0.50, -0.90], 1.05, 0.65, 0.32, 0.15, p.interior, 10, 38);
  return { id: 'notebook', title: '老周的笔记本', camera: { pos: [3.6, 10.6, 9.2], target: [-0.2, 0.8, 0.3], fov: 35, parallax: 0 }, lights, materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, particles: makeDust(p, 16, [16, 4, 12], 1.2, 0.12), annotations: [] };
}

function buildBoard(p) {
  const m = buildMaterials(p), T = tools(m, p);
  T.box([0, -0.12, -1], [26, 0.24, 24], 'ground');
  T.box([0, 3.0, -6.35], [26, 6.0, 0.4], 'wall');
  T.box([0, 5.95, -1.5], [26, 0.24, 20], 'groundDark');
  for (let i = 0; i < 9; i += 1) T.box([-12 + i * 3, 3.0, -6.10], [0.20, 5.85, 0.22], 'metalDark');
  T.box([0, 5.48, -6.12], [25.5, 0.18, 0.22], 'metalDark');
  for (let i = 0; i < 5; i += 1) T.box([-10 + i * 5, 0.025, -1.5], [0.05, 0.02, 19], 'dark');
  T.box([0, 3.35, -6.06], [9.6, 4.55, 0.22], 'metalDark');
  T.box([0, 3.35, -5.92], [9.05, 4.02, 0.06], 'screenBright');
  const sz = -5.875;
  T.box([0, 2.0, sz], [7.2, 0.05, 0.04], 'screenInk');
  T.box([-3.6, 3.42, sz], [0.05, 2.84, 0.04], 'screenInk');
  for (let i = 1; i < 4; i += 1) T.box([0, 2.0 + i * 0.72, sz], [7.0, 0.025, 0.03], 'screenInk');
  const curve = [[-3.35, 2.22], [-2.55, 2.28], [-1.75, 2.5], [-0.85, 2.88], [0.05, 3.35], [0.95, 3.82], [1.85, 4.22], [2.75, 4.43], [3.35, 4.5]];
  for (let i = 0; i < curve.length - 1; i += 1) {
    T.beam([curve[i][0], curve[i][1], sz + 0.02], [curve[i + 1][0], curve[i + 1][1], sz + 0.02], 0.12, 'screenInk');
  }
  curve.forEach((pt, i) => { if (i % 2 === 0) T.box([pt[0], pt[1], sz + 0.05], [0.16, 0.16, 0.05], 'accent'); });
  T.box([-2.9, 4.82, sz], [1.8, 0.12, 0.04], 'screenInk');
  T.box([2.2, 4.6, sz], [2.0, 0.12, 0.04], 'screenInk');
  T.box([0, 0.98, -0.9], [12.8, 0.24, 3.1], 'table');
  T.beam([-6.3, 1.12, 0.67], [6.3, 1.12, 0.67], 0.08, 'metal');
  T.beam([-6.3, 1.12, -2.47], [6.3, 1.12, -2.47], 0.08, 'metal');
  T.box([-5.2, 0.45, -0.9], [0.5, 0.9, 2.1], 'metalDark');
  T.box([5.2, 0.45, -0.9], [0.5, 0.9, 2.1], 'metalDark');
  T.shadow([0, 0.04, -0.9], [14.5, 4.4], 0.5);
  T.box([-3.2, 1.13, -1.55], [1.35, 0.025, 0.95], 'paper', [0, 0.15, 0]);
  T.box([-1.0, 1.13, -0.45], [1.25, 0.025, 0.9], 'paper', [0, -0.12, 0]);
  T.box([2.35, 1.13, -1.35], [1.45, 0.025, 0.95], 'paper', [0, 0.08, 0]);
  T.box([1.0, 1.14, -1.0], [1.1, 0.05, 0.75], 'metalDark', [0, 0.2, 0]);
  T.cyl([3.4, 1.27, -1.85], 0.15, 0.32, 'y', 'mug');
  T.cyl([-3.7, 1.27, -0.25], 0.15, 0.32, 'y', 'mug');
  const down = [];
  [-4.9, 0, 4.9].forEach((x) => { [-1.0, 1.5].forEach((z) => down.push([x, z])); });
  down.forEach((dq) => {
    T.cyl([dq[0], 5.74, dq[1]], 0.32, 0.20, 'y', 'light');
    T.cyl([dq[0], 5.82, dq[1]], 0.42, 0.06, 'y', 'metalDark');
    T.pool([dq[0], 1.115, Math.min(0.45, Math.max(-2.2, dq[1]))], [2.4, 1.7], p.light, 0.13);
    T.pool([dq[0], 0.05, dq[1]], [2.4, 1.8], p.light, 0.09);
    T.shaft([dq[0], 5.64, dq[1]], [0.55, 0.55], [dq[0], 0.06, dq[1]], [1.7, 1.7], p.light, 0.06);
  });
  T.pool([0, 1.12, -0.9], [9.0, 2.8], mix(p.light, p.accent, 0.25), 0.14);
  T.pool([0, 0.055, -2.0], [10.5, 5.5], mix(p.light, p.accent, 0.25), 0.08);
  const px = [-4.4, -2.2, 0, 2.2, 4.4];
  px.forEach((x, i) => {
    const z = 1.30 + (i % 2) * 0.10;
    T.box([x, 1.50, z], [0.95, 0.78, 0.46], 'silhouette');
    T.box([x - 0.56, 1.36, z], [0.22, 0.56, 0.28], 'silhouette');
    T.box([x + 0.56, 1.36, z], [0.22, 0.56, 0.28], 'silhouette');
    T.cyl([x, 2.04 + (i % 3) * 0.03, z + 0.02], 0.25, 0.48, 'y', 'silhouette', { sides: 10 });
  });
  const lights = makeLights(p, [0.15, 0.85, 0.42], [0.82, 0.30, 0.42], [-0.20, 0.52, -0.85], 0.95, 0.55, 0.42, 0.16, p.interior, 12, 46);
  return { id: 'board', title: '董事会', camera: { pos: [0.4, 4.15, 10.2], target: [0, 2.55, -1.8], fov: 36, parallax: 0 }, lights, materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, particles: makeDust(p, 16, [18, 6, 14], 1.2, 0.10), annotations: [] };
}

function addAircraft(T, p, cx, cy, cz, th) {
  const c = Math.cos(th), s = Math.sin(th), td = th * 180 / Math.PI;
  const P = (x, y, z) => [cx + x * c - y * s, cy + x * s + y * c, cz + z];
  const D = (x, y, z) => [x * c - y * s, x * s + y * c, z];
  T.shadow([0.8, 0.035, 0], [11.6, 5.2], 0.35);
  T.cyl(P(-4.85, 0, 0), 0.12, 1.1, 'x', 'skin', { radius2: 0.78, rot: [0, 0, td] });
  T.cyl(P(-1.45, 0, 0), 0.78, 5.7, 'x', 'skin', { rot: [0, 0, td] });
  T.cyl(P(3.25, 0, 0), 0.78, 3.6, 'x', 'skin', { radius2: 0.34, rot: [0, 0, td] });
  T.cyl(P(5.35, 0, 0), 0.34, 0.7, 'x', 'skin', { radius2: 0.08, rot: [0, 0, td] });
  T.box(P(-4.45, 0.34, 0.66), [0.9, 0.22, 0.06], 'cockpit', [0, 0, td]);
  T.box(P(-4.45, 0.34, -0.66), [0.9, 0.22, 0.06], 'cockpit', [0, 0, td]);
  for (let i = 0; i < 9; i += 1) {
    const wx = -3.1 + i * 0.62;
    T.box(P(wx, 0.30, 0.775), [0.32, 0.16, 0.05], 'cockpit', [0, 0, td]);
    T.box(P(wx, 0.30, -0.775), [0.32, 0.16, 0.05], 'cockpit', [0, 0, td]);
  }
  T.box(P(-0.8, -0.28, 0.79), [5.2, 0.12, 0.04], 'accent', [0, 0, td]);
  T.box(P(-0.8, -0.28, -0.79), [5.2, 0.12, 0.04], 'accent', [0, 0, td]);
  const wdir = D(0, 1, 0);
  T.slab([P(-1.15, 0.28, 0.72), P(0.65, 0.72, 7.0), P(2.65, 0.72, 7.0), P(1.75, 0.28, 0.72)], wdir, 0.22, 'wing');
  T.slab([P(-1.15, 0.28, -0.72), P(1.75, 0.28, -0.72), P(2.65, 0.72, -7.0), P(0.65, 0.72, -7.0)], wdir, 0.22, 'wing');
  [-2.8, 2.8].forEach((ez) => {
    T.cyl(P(0.9, -0.28, ez), 0.58, 2.4, 'x', 'metal', { rot: [0, 0, td] });
    T.cyl(P(-0.43, -0.28, ez), 0.47, 0.22, 'x', 'dark', { rot: [0, 0, td] });
    T.box(P(0.95, 0.24, ez), [1.35, 0.36, 0.16], 'metalDark', [0, 0, td]);
  });
  T.slab([P(3.25, 0.55, 0), P(4.8, 2.65, 0), P(5.2, 2.65, 0), P(5.12, 0.82, 0)], D(0, 0, 1), 0.16, 'wing');
  const hdir = D(0, 1, 0);
  T.slab([P(3.9, 0.52, 0.4), P(4.72, 0.66, 2.55), P(5.30, 0.66, 2.55), P(5.05, 0.52, 0.4)], hdir, 0.12, 'wing');
  T.slab([P(3.9, 0.52, -0.4), P(5.05, 0.52, -0.4), P(5.30, 0.66, -2.55), P(4.72, 0.66, -2.55)], hdir, 0.12, 'wing');
  [-1.35, 1.35].forEach((gz) => {
    T.beam(P(0.35, -0.5, gz), P(0.35, -1.52, gz * 1.05), 0.15, 'metalDark');
    T.cyl(P(0.35, -1.78, gz * 1.05), 0.44, 0.28, 'z', 'rubber');
    T.cyl(P(0.35, -1.78, gz * 1.05), 0.16, 0.31, 'z', 'metal');
  });
  T.beam(P(-3.15, -0.42, 0), P(-3.15, -1.28, 0), 0.12, 'metalDark');
  T.cyl(P(-3.15, -1.52, 0), 0.30, 0.20, 'z', 'rubber');
}

function buildRunway(p) {
  const m = buildMaterials(p), T = tools(m, p);
  T.box([-15, -0.15, -18], [130, 0.3, 100], 'ground');
  T.box([-18, 0.02, 0], [92, 0.06, 12], 'runway');
  T.box([-18, 0.055, 5.5], [92, 0.025, 0.28], 'paint');
  T.box([-18, 0.055, -5.5], [92, 0.025, 0.28], 'paint');
  for (let i = 0; i < 18; i += 1) T.box([-60 + i * 4.3, 0.06, 0], [1.9, 0.025, 0.26], 'paint');
  for (let i = 0; i < 5; i += 1) T.box([-48.5, 0.06, -3.6 + i * 1.8], [2.6, 0.025, 0.55], 'paint');
  for (let i = 0; i < 19; i += 1) {
    const lx = -62 + i * 4.1;
    T.box([lx, 0.20, 5.85], [0.20, 0.30, 0.20], 'runwayLight');
    T.box([lx, 0.20, -5.85], [0.20, 0.30, 0.20], 'runwayLight');
  }
  T.pool([-22, 0.045, 5.85], [76, 1.6], mix(p.warm, p.light, 0.55), 0.34);
  T.pool([-22, 0.045, -5.85], [76, 1.6], mix(p.warm, p.light, 0.55), 0.34);
  T.box([-24, 4.4, -15], [2.4, 8.8, 2.4], 'metalDark');
  T.box([-24, 9.25, -15], [3.8, 2.3, 3.4], 'metalDark');
  T.box([-24, 9.55, -13.25], [3.5, 0.58, 0.10], 'glassGlow');
  T.cyl([-24, 11.6, -15], 0.12, 2.7, 'y', 'metal');
  T.box([-24, 13.1, -15], [0.26, 0.26, 0.26], 'warmLight');
  T.box([-38, 1.9, -25], [13, 3.8, 8], 'wall');
  T.box([-55, 2.6, -30], [16, 5.2, 9], 'wall');
  T.box([18, 1.5, -24], [12, 3.0, 7], 'wall');
  addAircraft(T, p, 1.0, 2.55, 0.0, -10 * Math.PI / 180);
  const lights = makeLights(p, [-0.32, 0.75, 0.52], [0.80, 0.25, 0.35], [-0.15, 0.48, -0.86], 1.20, 0.50, 0.48, 0.17, p.sky, 15, 90);
  return { id: 'runway', title: '首飞', camera: { pos: [10.8, 3.3, 12.8], target: [-5.5, 4.2, -2.5], fov: 35, parallax: 0 }, lights, materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, particles: makeDust(p, 18, [60, 12, 50], 1.5, 0.12), annotations: [] };
}

const BUILDERS = { yard: buildYard, notebook: buildNotebook, board: buildBoard, runway: buildRunway };

export function renderShot(canvas, kind) {
  if (!canvas || !BUILDERS[kind]) return null;
  const p = buildPalette(canvas);
  const scene = BUILDERS[kind](p);
  const stats = sceneStats(scene);
  const api = createShopScene(canvas, scene, {
    still: true,
    quality: (typeof window !== 'undefined' && window.innerWidth < 720) ? 'low' : 'high',
    onFallback: function () {}
  });
  if (!api) return null;
  api.shot = { kind, triangles: stats.triangles, parts: stats.parts, materials: stats.materials };
  return api;
}
