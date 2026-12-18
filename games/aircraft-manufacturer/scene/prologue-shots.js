
import { createShopScene, hasWebGL } from './scene-runtime.js';
import { sceneStats, emitPart, partFloats } from './geometry.js';
import { SHOP_SCENE, MATERIALS, AIRFRAME_PROFILE, buildAirframeParts, person as shopPerson } from './shop-scene.js';
export { hasWebGL };
export const SHOT_KINDS = ['yard', 'notebook', 'board', 'runway', 'gate'];
export const THEME_VARS = {
bg: ['--bg', '--panel2'],
panel2: ['--panel2', '--ink'],
ink: ['--ink', '--panel2'],
accent: ['--accent', '--amber'],
warn: ['--warn', '--amber']
};
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function scale(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function lum(a) { return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
function parseColor(str) {
const s = String(str || '').trim();
if (s.charAt(0) === '#') {
let h = s.slice(1);
if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
if (h.length === 6) return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255, 1];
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
if (raw) { const c = parseColor(raw); if (c) return c; }
}
}
return [0.5, 0.5, 0.5, 1];
}
function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
function themeOf(canvas) {
const doc = canvas && canvas.ownerDocument;
const de = doc && doc.documentElement;
return (de && de.getAttribute('data-theme')) || 'paper';
}
export function dayPalette(canvas) {
const el = (canvas && canvas.ownerDocument) ? canvas : (typeof document !== 'undefined' ? document.documentElement : null);
const bgLo = readVar(el, ['--bg-lo', '--bg']).slice(0, 3);
const accent = readVar(el, ['--accent']).slice(0, 3);
const accentSky = readVar(el, ['--accent-sky', '--accent']).slice(0, 3);
const ink = readVar(el, ['--ink']).slice(0, 3);
const warn = readVar(el, ['--warn']).slice(0, 3);
const ok = readVar(el, ['--ok']).slice(0, 3);
const skyTop = hex('#7CA5D5'), skyBottom = hex('#A9CAE0');
const haze = mix(bgLo, hex('#A6C9E1'), 0.45);
const light = [1.0, 0.97, 0.90], warm = [1.0, 0.86, 0.62], bright = [1, 1, 1];
const ground = hex('#9A948A'), groundDark = hex('#7E7971'), concrete = hex('#9A948A');
const metal = hex('#A3B3C0'), metalDark = hex('#758593'), wall = hex('#C6CAC8'), roof = hex('#B8BEBD');
return {
day: true,
bg: bgLo, panel2: bright, ink, accent, accentSky, warn, ok,
bright, dark: [0.20, 0.24, 0.28], warm, light,
ground, groundDark, metal, metalDark, wall, roof, concrete,
skyTop, skyBottom, haze, fog: hex('#8FB4CE'),
interior: hex('#D0DCE6'), paper: bright, hazard: hex('#E8B23A'),
belt: hex('#0B5FC0'), glowWarm: [1.0, 0.95, 0.80], glowWarn: warn
};
}
function buildPalette(canvas) {
const el = (canvas && canvas.ownerDocument) ? canvas : document.documentElement;
const theme = themeOf(canvas);
if (theme === 'sky') return dayPalette(canvas);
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
const warm = (accent[0] - accent[2] > warn[0] - warn[2]) ? accent : warn;
let light = [bright[0] * 0.93, bright[1] * 0.97, bright[2]];
const mx = Math.max(light[0], light[1], light[2], 0.001);
light = light.map((v) => Math.min(1, v / mx));
return {
bg, panel2, ink, accent, warn, bright, dark, warm, light,
ground: mix(dark, bright, 0.12),
groundDark: mix(dark, bright, 0.045),
metal: mix(dark, bright, 0.50),
metalDark: mix(dark, bright, 0.28),
wall: mix(dark, bright, 0.16),
concrete: mix(dark, bright, 0.21),
skyTop: mix(dark, bright, 0.10),
skyBottom: mix(dark, bright, 0.36),
haze: mix(dark, bright, 0.27),
fog: mix(dark, bright, 0.19),
interior: mix(dark, bright, 0.055),
paper: mix(light, panel2, 0.35),
hazard: warm,
glowWarm: [Math.min(1, warm[0] * 0.96 + 0.08), Math.min(1, warm[1] * 0.82 + 0.04), Math.min(1, warm[2] * 0.80 + 0.02)],
glowWarn: [Math.min(1, warn[0] * 1.10 + 0.06), warn[1] * 0.45 + 0.04, warn[2] * 0.40 + 0.02]
};
}
function mat(color, spec, shine, emissive, roughness) {
return { color: color.slice(0, 3), spec, shine, emissive: emissive || 0, roughness: roughness == null ? 0.6 : roughness };
}
function buildMaterials(p) {
const m = {};
const add = (name, c, spec, shine, em, rough) => { m[name] = mat(c, spec, shine, em, rough); };
const gs = p.day ? 0.94 : 1;
add('ground', scale(p.ground, gs), 0.08, 10, 0, 0.78);
add('groundDark', scale(p.groundDark, gs), 0.07, 9, 0, 0.82);
add('concrete', scale(p.concrete, gs), 0.09, 11, 0, 0.72);
add('metal', p.metal, 0.78, 58, 0, 0.35);
add('metalDark', p.metalDark, 0.55, 42, 0, 0.42);
add('wall', p.wall, 0.18, 16, 0, 0.68);
add('roof', p.metalDark, 0.42, 28, 0, 0.45);
add('roofFlat', p.day ? (p.roof || hex('#B8BEBD')) : p.metalDark, 0.18, 14, 0, 0.55);
add('accent', p.accent, 0.35, 30, 0, 0.5);
add('hazard', p.hazard, 0.18, 16, 0, 0.62);
add('dark', p.day ? [0.18, 0.22, 0.25] : p.groundDark, 0.22, 20, 0, 0.55);
add('light', p.light, 0.18, 20, 0.95, 0.4);
add('warmLight', p.warm, 0.18, 20, 0.9, 0.4);
add('paint', p.light, 0.10, 12, 0.04, 0.65);
add('paper', mix(p.light, p.panel2, 0.35), 0.08, 8, 0, 0.82);
add('line', scale(p.dark, 0.75), 0.10, 10, 0, 0.8);
add('glass', mix(p.dark, p.accent, 0.12), 0.88, 84, 0.05, 0.16);
add('glassGlow', mix(p.light, p.accent, 0.22), 0.32, 32, 0.42, 0.25);
add('cockpit', mix(p.dark, p.accent, 0.08), 0.92, 90, 0.08, 0.12);
add('skin', mix(p.metal, p.light, 0.30), 0.75, 62, 0, 0.32);
add('wing', mix(p.metal, p.light, 0.16), 0.45, 38, 0, 0.4);
add('rubber', scale(p.dark, 0.62), 0.15, 14, 0, 0.78);
add('runway', mix(p.ground, p.dark, 0.35), 0.16, 16, 0, 0.5);
add('runwayLight', mix(p.warm, p.light, 0.45), 0.20, 22, 1.05, 0.35);
add('screen', mix(p.dark, p.accent, 0.20), 0.35, 30, 0.28, 0.3);
add('screenGrid', mix(p.light, p.accent, 0.35), 0.20, 22, 0.55, 0.35);
add('screenCell', mix(p.light, p.accent, 0.55), 0.15, 18, 0.48, 0.4);
add('screenCell2', mix(p.warm, p.accent, 0.35), 0.15, 18, 0.45, 0.4);
add('screenBright', mix(p.light, p.accent, 0.08), 0.15, 16, 0.62, 0.4);
add('screenInk', mix(p.dark, p.accent, 0.25), 0.12, 12, 0.10, 0.6);
add('laptop', mix(p.metalDark, p.light, 0.10), 0.62, 48, 0, 0.35);
add('keycap', scale(p.dark, 0.9), 0.20, 18, 0, 0.5);
add('desk', mix(p.ground, p.light, 0.14), 0.22, 24, 0, 0.5);
add('table', mix(p.dark, p.light, 0.15), 0.55, 54, 0, 0.3);
add('mug', mix(p.metal, p.light, 0.10), 0.60, 44, 0, 0.35);
add('chair', mix(p.dark, p.light, 0.10), 0.22, 20, 0, 0.55);
add('obstLight', p.warn, 0.20, 20, 1.05, 0.35);
add('spinner', p.day ? [0.84, 0.87, 0.90] : p.light, 0.90, 56, 0.02, 0.20);
add('blueBelt', p.belt || p.accent, 0.55, 48, 0.04, 0.4);
return m;
}
function ensureShopMat(mats, name, p) {
const key = 'air_' + name;
if (!mats[key]) {
const src = MATERIALS[name] || {};
let color = (src.color || [0.7, 0.7, 0.7]).slice(0, 3);
if (p && p.day) {
const dayMap = {
radome: [0.92, 0.937, 0.953], forward: [0.94, 0.954, 0.968], skin: [0.949, 0.961, 0.973],
tailcone: [0.91, 0.93, 0.947], fairing: [0.90, 0.92, 0.94], wing: [0.90, 0.92, 0.94],
fin: [0.92, 0.94, 0.955], hstab: [0.91, 0.93, 0.947], nacelle: [0.72, 0.76, 0.80], spinner: [0.84, 0.87, 0.90],
gear: [0.48, 0.53, 0.58], rubber: [0.13, 0.16, 0.19], jig: [0.55, 0.61, 0.67],
steel: [0.78, 0.82, 0.86], glass: [0.13, 0.25, 0.35], seam: [0.42, 0.49, 0.55],
dark: [0.17, 0.21, 0.24], crew: [0.31, 0.42, 0.53], vest: [0.84, 0.52, 0.20],
helmet: [0.88, 0.78, 0.36], skinTone: [0.80, 0.67, 0.55], red: [0.68, 0.28, 0.22],
wood: [0.57, 0.44, 0.30], paper: [0.97, 0.96, 0.92]
};
if (p.primer) {
const greenMap = {
radome: [0.158, 0.43, 0.462], forward: [0.166, 0.445, 0.484], skin: [0.162, 0.44, 0.478],
tailcone: [0.135, 0.385, 0.423], fairing: [0.153, 0.412, 0.451], wing: [0.171, 0.451, 0.49],
fin: [0.166, 0.44, 0.478], hstab: [0.162, 0.435, 0.473], nacelle: [0.126, 0.363, 0.401],
gear: [0.34, 0.38, 0.41], rubber: [0.18, 0.20, 0.22], seam: [0.144, 0.363, 0.396]
};
color = (greenMap[name] || mix([0.067, 0.314, 0.353], color, 0.15)).slice();
} else color = (dayMap[name] || mix(color, [0.93, 0.95, 0.97], 0.35)).slice();
}
mats[key] = {
color,
spec: src.spec != null ? src.spec : 0.2,
shine: src.shine != null ? src.shine : 16,
emissive: src.emissive || 0,
roughness: 0.35
};
}
return key;
}
function tools(p) {
const parts = [], pools = [], shadows = [], shafts = [], glows = [];
return {
parts, pools, shadows, shafts, glows,
box: function (pos, size, matName, rot) { parts.push({ kind: 'box', pos, size, mat: matName, rot }); },
beam: function (a, b, w, matName, h) { parts.push({ kind: 'beam', a, b, w, mat: matName, h }); },
cyl: function (pos, radius, length, axis, matName, extra) {
parts.push(Object.assign({ kind: 'cyl', pos, radius, length, axis, mat: matName, sides: 14 }, extra || {}));
},
slab: function (corners, dir, thick, matName) { parts.push({ kind: 'slab', corners, dir, thick, mat: matName }); },
pool: function (pos, size, color, alpha) { pools.push({ pos, size, color, alpha: p.day ? alpha * 0.32 : alpha }); },
shadow: function (pos, size, alpha) { shadows.push({ pos, size, color: scale(p.groundDark, p.day ? 0.42 : 0.55), alpha }); },
shaft: function (top, topSize, bottom, bottomSize, color, alpha) {
shafts.push({ top, topSize, bottom, bottomSize, color, alpha: p.day ? alpha * 0.45 : alpha });
},
glow: function (pos, color, size, alpha) { glows.push({ pos, color, size, alpha }); }
};
}
function makeLights(p, keyDir, fillDir, rimDir, ki, fi, ri, hi, fogCol, near, far) {
const day = !!p.day;
const sunDir = [-0.55, 0.78, -0.30]; // 左上偏后硬光
const fillColor = day ? mix(p.skyBottom, p.accentSky, 0.35) : p.warm;
const rimColor = day ? mix(p.accentSky, p.light, 0.35) : p.light;
const keyCol = day ? mix(p.light, [1, 1, 1], 0.15) : p.light;
return {
key: { dir: day ? sunDir : keyDir, color: keyCol, intensity: day ? 1.15 : ki },
fill: { dir: fillDir, color: fillColor, intensity: fi * (day ? 0.28 : 1) },
rim: { dir: rimDir, color: rimColor, intensity: ri * (day ? 0.32 : 1) },
hemi: { sky: day ? mix(p.skyBottom, p.accentSky, 0.4) : mix(p.skyBottom, p.light, 0.35), ground: day ? p.ground : p.groundDark, intensity: day ? Math.max(0.30, hi * 1.25) : hi },
fog: { color: day ? p.fog : fogCol, near: day ? near * 1.25 : near, far: day ? far * 1.95 : far }
};
}
function makeDust(p, count, spread, size, alpha) {
return { dust: { count, spread, size, drift: 0.02, color: p.light, alpha } };
}
const AIRFRAME_INFO = {};
export function airframeMetrics(kind) {
const k = kind === 'p19' ? 'p19' : 'p7';
if (AIRFRAME_INFO[k]) return AIRFRAME_INFO[k];
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
const wmn = [1e9, 1e9, 1e9], wmx = [-1e9, -1e9, -1e9];
const tmn = [1e9, 1e9, 1e9], tmx = [-1e9, -1e9, -1e9];
const prof = AIRFRAME_PROFILE;
buildAirframeParts(k).forEach((part) => {
const n = partFloats(part), out = new Float32Array(n);
emitPart(out, 0, part, SHOP_SCENE.materials);
for (let i = 0; i < n; i += 12) {
const x = out[i], y = out[i + 1], z = out[i + 2];
mn[0] = Math.min(mn[0], x); mn[1] = Math.min(mn[1], y); mn[2] = Math.min(mn[2], z);
mx[0] = Math.max(mx[0], x); mx[1] = Math.max(mx[1], y); mx[2] = Math.max(mx[2], z);
if (part.id.indexOf('wing') === 0) { wmn[2] = Math.min(wmn[2], z); wmx[2] = Math.max(wmx[2], z); }
if (part.id.indexOf('hstab') === 0) { tmn[0] = Math.min(tmn[0], x); tmx[0] = Math.max(tmx[0], x); }
}
});
const fuselageLength = mx[0] - mn[0];
const wingspan = wmx[2] - wmn[2];
const wingspanLengthRatio = wingspan / fuselageLength;
const wingTipSymmetry = Math.abs((wmx[2] + wmn[2]) / 2) / (wingspan / 2);
const tailZoneMinX = mn[0], tailZoneMaxX = mn[0] + 0.15 * fuselageLength;
const hstabInTail15 = tmx[0] <= tailZoneMaxX + 0.001 && tmn[0] >= tailZoneMinX - 0.001;
const lengthDiameterRatio = prof.length / prof.maxDiameter;
const pass = wingspanLengthRatio >= 1.02 && wingspanLengthRatio <= 1.12 && wingTipSymmetry < 0.02 && hstabInTail15 && lengthDiameterRatio >= 7.6 && lengthDiameterRatio <= 8.2;
AIRFRAME_INFO[k] = { kind: k, fuselageLength: +fuselageLength.toFixed(3), maxDiameter: prof.maxDiameter, lengthDiameterRatio: +lengthDiameterRatio.toFixed(2), wingspan: +wingspan.toFixed(3), wingspanLengthRatio: +wingspanLengthRatio.toFixed(4), wingTipSymmetry: +wingTipSymmetry.toFixed(4), tailZoneMinX: +tailZoneMinX.toFixed(3), tailZoneMaxX: +tailZoneMaxX.toFixed(3), hstabMinX: +tmn[0].toFixed(3), hstabMaxX: +tmx[0].toFixed(3), hstabInTail15, pass };
return AIRFRAME_INFO[k];
}
function buildAirframe(T, mats, xf, p, kind) {
const k = kind === 'p19' ? 'p19' : 'p7';
buildAirframeParts(k).forEach((part) => {
const matName = ensureShopMat(mats, part.mat, p);
const np = Object.assign({}, part, { id: 'air-' + part.id, mat: matName, xf: xf });
delete np.anim; delete np.anims; delete np.tag;
T.parts.push(np);
});
if (p && p.day && p.primer) {
const R = AIRFRAME_PROFILE.radius, CY = AIRFRAME_PROFILE.centerY;
const wp = (id, pos, size, mat) => T.parts.push({ id: id, kind: 'box', pos: pos, size: size, mat: mat, xf: xf });
[-1, 1].forEach((side) => {
wp('air-mark-blk-' + side, [1.05, CY + 0.05, side * (R + 0.012)], [0.52, 0.20, 0.02], 'paper');
wp('air-mark-blk2-' + side, [-2.6, CY + 0.05, side * (R + 0.012)], [0.36, 0.16, 0.02], 'paper');
wp('air-chock-main-' + side, [0.35, 0.16, side * 1.46], [0.5, 0.26, 0.18], 'hazard');
wp('air-chock-nose-' + side, [3.75, 0.16, side * 0.48], [0.42, 0.26, 0.18], 'hazard');
});
wp('air-ladder-platform', [-0.2, 1.18, 3.15], [0.78, 0.08, 1.0], 'paper');
for (let i = 0; i < 3; i++) wp('air-ladder-step-' + i, [-0.2, 0.28 + i * 0.30, 3.25], [0.62, 0.07, 0.26], 'paper');
}
if (p && p.day && !p.primer) {
const P = AIRFRAME_PROFILE, R = P.radius, CY = P.centerY;
const rs = (x) => {
if (x >= 2.56) { const a = [[2.56, R], [3.30, 0.738], [4.05, 0.635], [4.68, 0.485], [5.14, 0.32], [5.34, 0.23]]; if (x <= 2.56) return R; if (x >= 5.34) return 0.23; for (let i = 0; i < a.length - 1; i++) { if (x <= a[i + 1][0] && x >= a[i][0]) { const t = (x - a[i][0]) / (a[i + 1][0] - a[i][0]); return a[i][1] + (a[i + 1][1] - a[i][1]) * t; } } return 0.23; }
if (x >= -2.45) return R;
const a = [[-2.45, R], [-2.85, 0.737], [-3.45, 0.67], [-4.30, 0.536], [-5.10, 0.371], [-5.75, 0.196]];
for (let i = 0; i < a.length - 1; i++) { if (x >= a[i + 1][0] && x <= a[i][0]) { const t = (a[i][0] - x) / (a[i][0] - a[i + 1][0]); return a[i][1] + (a[i + 1][1] - a[i][1]) * t; } }
return 0.196;
};
const x0 = P.noseX - (P.noseX - P.tailX) * 0.85, x1 = P.noseX - (P.noseX - P.tailX) * 0.30;
for (let i = 0; i < 10; i++) { const xa = x0 + (x1 - x0) * i / 10, xb = x0 + (x1 - x0) * (i + 1) / 10, xm = (xa + xb) / 2, rr = rs(xm) + 0.01; T.parts.push({ id: 'air-belt-r-' + i, kind: 'box', pos: [xm, CY, rr], size: [Math.abs(xb - xa) + 0.02, P.beltWidth, 0.024], mat: 'blueBelt', xf: xf }); T.parts.push({ id: 'air-belt-l-' + i, kind: 'box', pos: [xm, CY, -rr], size: [Math.abs(xb - xa) + 0.02, P.beltWidth, 0.024], mat: 'blueBelt', xf: xf }); }
}
}
function addChair(T, mats, x, z, p) {
const cm = ensureShopMat(mats, 'chair', p);
const dm = ensureShopMat(mats, 'dark', p);
T.box([x, 0.48, z + 0.02], [0.62, 0.10, 0.56], cm);
T.box([x, 0.80, z + 0.34], [0.62, 0.60, 0.10], cm);
T.box([x - 0.37, 0.72, z + 0.02], [0.08, 0.08, 0.48], cm);
T.box([x + 0.37, 0.72, z + 0.02], [0.08, 0.08, 0.48], cm);
T.box([x - 0.37, 0.58, z + 0.18], [0.06, 0.28, 0.06], dm);
T.box([x + 0.37, 0.58, z + 0.18], [0.06, 0.28, 0.06], dm);
[[-0.26, -0.2], [0.26, -0.2], [-0.26, 0.24], [0.26, 0.24]].forEach((q) => {
T.box([x + q[0], 0.22, z + q[1]], [0.07, 0.44, 0.07], dm);
});
}
function addPerson(T, mats, tag, x, z, accent, mode, p) {
const list = shopPerson(tag, x, z, accent || 'crew');
const bodyM = ensureShopMat(mats, accent || 'crew', p);
const darkM = ensureShopMat(mats, 'dark', p);
if (mode === 'seated') addChair(T, mats, x, z, p);
list.forEach((part) => {
const isHelmet = part.id.indexOf('helmet') >= 0;
if (mode === 'seated' && !/torso|arm|head|helmet/.test(part.id)) return;
const np = Object.assign({}, part, { id: 'board-' + part.id });
np.mat = ensureShopMat(mats, mode === 'seated' && isHelmet ? 'dark' : part.mat, p);
if (mode === 'seated') np.pos = [part.pos[0], part.pos[1] - 0.22, part.pos[2]];
T.parts.push(np);
});
if (mode === 'seated') {
const inward = x > 0 ? -1 : 1;
T.box([x, 0.56, z + 0.02], [0.40, 0.18, 0.34], bodyM);
T.box([x + inward * 0.34, 0.56, z + 0.02], [0.56, 0.16, 0.18], bodyM);
T.box([x + inward * 0.58, 0.29, z + 0.02], [0.16, 0.42, 0.16], bodyM);
T.box([x + inward * 0.58, 0.06, z - 0.05], [0.18, 0.12, 0.28], darkM);
}
}
export const YARD_PLANT = { wall: '#C9CCC9', roof: '#9BA0A0', seam: '#B7BBB9', lintel: '#3A464C', interior: '#9CA4A4', silhouette: '#3D4D53', truss: '#B8BFBD', length: 700, height: 28.82, depth: 46, doors: 5, doorWidth: 52.4, doorHeight: 24.5, lintelHeight: 2, parapet: 1, xMin: -350, xMax: 350, zFront: -80 };
function applyPlantMats(m) {
  const M = (h, spec, shine, r) => ({ color: hex(h), spec: spec, shine: shine, emissive: 0, roughness: r });
  m.wall = M('#C9CCC9', 0.14, 12, 0.7); m.roofFlat = M('#9BA0A0', 0.12, 10, 0.7); m.parapet = M('#8B9292', 0.12, 10, 0.7);
  m.wallSeam = M('#B5B9B7', 0.1, 8, 0.8); m.lintel = M('#3A464C', 0.2, 18, 0.6); m.plantInterior = M('#38464C', 0.1, 10, 0.85); m.plantTruss = M('#56666D', 0.25, 18, 0.5);
  m.ground = { color: [0.55, 0.52, 0.47], spec: 0.05, shine: 8, emissive: 0, roughness: 0.8 };
  m.groundDark = { color: [0.42, 0.40, 0.36], spec: 0.04, shine: 6, emissive: 0, roughness: 0.85 };
  m.concrete = { color: [0.60, 0.57, 0.52], spec: 0.05, shine: 8, emissive: 0, roughness: 0.78 };
  m.paint = { color: [0.86, 0.86, 0.84], spec: 0.08, shine: 10, emissive: 0, roughness: 0.7 };
  m.hazard = { color: [0.82, 0.64, 0.18], spec: 0.1, shine: 10, emissive: 0, roughness: 0.65 };
}
function applyYardMats(m) {
  const M = (h, spec, shine, r, em) => ({ color: hex(h), spec: spec, shine: shine, emissive: em || 0, roughness: r });
  m.wall = M('#C9CCC9', 0.08, 10, 0.75); m.roofFlat = M('#9BA0A0', 0.08, 10, 0.75); m.parapet = M('#8F9594', 0.08, 10, 0.75);
  m.wallSeam = M('#B7BBB9', 0.06, 8, 0.8); m.lintel = M('#3A464C', 0.15, 16, 0.6);
  m.plantInterior = M('#858D8D', 0.05, 8, 0.85); m.plantSilhouette = M('#3D4D53', 0.08, 10, 0.8); m.plantTruss = M('#B8BFBD', 0.12, 14, 0.6);
  m.lampStrip = { color: [1, 0.99, 0.96], spec: 0.1, shine: 12, emissive: 1.0, roughness: 0.2 };
  m.concrete = { color: [0.90, 0.87, 0.81], spec: 0.05, shine: 8, emissive: 0, roughness: 0.78 };
  m.ground = { color: [0.76, 0.72, 0.66], spec: 0.05, shine: 8, emissive: 0, roughness: 0.8 };
}
function addFlatPlant(T, p, opt) {
  const o = opt || {}, P = YARD_PLANT, cx = o.cx != null ? o.cx : 0, zFront = o.zFront != null ? o.zFront : P.zFront;
  const W = o.W || P.length, H = o.H || P.height, D = o.D || P.depth, doors = o.doors != null ? o.doors : P.doors;
  const dw = o.dw || P.doorWidth, dh = o.dh || P.doorHeight, pitch = doors > 1 ? 64 : 0, start = cx - (doors - 1) * pitch / 2;
  const add = (id, pos, size, mat) => T.parts.push({ id: id, kind: 'box', pos: pos, size: size, mat: mat });
  const bz = zFront - 30;
  add('plant-back', [cx, H / 2, bz - 0.5], [W, H, 1.0], 'plantInterior');
  add('plant-ceil', [cx, H - 0.2, zFront - D / 2], [W + 0.5, 0.35, D], 'plantInterior');
  add('plant-side-l', [cx - W / 2 + 0.5, H / 2, zFront - D / 2], [1.0, H, D], 'wall');
  add('plant-side-r', [cx + W / 2 - 0.5, H / 2, zFront - D / 2], [1.0, H, D], 'wall');
  add('flat-roof', [cx, H + 0.35, zFront - D / 2], [W + 6, 0.7, D + 4], 'roofFlat');
  add('parapet-front', [cx, H + 0.85, zFront + 1.4], [W + 6, 1.0, 0.5], 'parapet');
  add('parapet-back', [cx, H + 0.85, zFront - D - 1.4], [W + 6, 1.0, 0.5], 'parapet');
  add('plant-wall-top', [cx, (dh + H) / 2, zFront - 0.6], [W, H - dh, 1.2], 'wall');
  const leftEnd = start - dw / 2, rightStart = start + (doors - 1) * pitch + dw / 2;
  add('plant-wall-left', [(cx - W / 2 + leftEnd) / 2, H / 2, zFront - 0.6], [leftEnd - (cx - W / 2), H, 1.2], 'wall');
  add('plant-wall-right', [(rightStart + cx + W / 2) / 2, H / 2, zFront - 0.6], [cx + W / 2 - rightStart, H, 1.2], 'wall');
  for (let i = 0; i < doors - 1; i++) { const l = start + i * pitch + dw / 2, r = start + (i + 1) * pitch - dw / 2; add('plant-pier-' + i, [(l + r) / 2, dh / 2, zFront - 0.6], [r - l, dh, 1.2], 'wall'); }
  add('gate-lintel', [cx, dh + 1, zFront + 0.6], [W + 2, 2, 0.8], 'lintel');
  let si = 0;
  for (let x = -220; x < 220; x += 3.5) {
    const wx = cx + x; let inDoor = false;
    for (let i = 0; i < doors; i++) { const dx = start + i * pitch; if (wx > dx - dw / 2 && wx < dx + dw / 2) { inDoor = true; break; } }
    add('plant-seam-top-' + (si++), [wx, (dh + 2 + H) / 2, zFront + 0.03], [0.11, H - dh - 2, 0.12], 'wallSeam');
    if (!inDoor) add('plant-seam-' + (si++), [wx, dh / 2, zFront + 0.03], [0.11, dh - 0.4, 0.12], 'wallSeam');
  }
  for (let i = 0; i < doors; i++) {
    const dx = start + i * pitch, sz = zFront - 21;
    add('gate-jamb-l-' + i, [dx - dw / 2 + 0.35, dh / 2, zFront - 5.2], [0.7, dh, 10], 'plantInterior');
    add('gate-jamb-r-' + i, [dx + dw / 2 - 0.35, dh / 2, zFront - 5.2], [0.7, dh, 10], 'plantInterior');
    add('gate-soffit-' + i, [dx, dh - 0.3, zFront - 5.2], [dw, 0.6, 10], 'plantInterior');
    add('gate-door-' + i, [dx, 0.06, zFront - 4], [dw - 1.2, 0.08, 8], 'concrete');
    const tz = zFront - 6.5;
    add('gate-truss-h-' + i, [dx, dh * 0.73, tz], [dw * 0.86, 0.5, 0.45], 'plantTruss');
    add('gate-truss-h2-' + i, [dx, dh * 0.46, tz - 2.5], [dw * 0.86, 0.38, 0.4], 'plantTruss');
    add('gate-truss-v-' + i, [dx, dh * 0.5, tz - 0.5], [0.45, dh * 0.74, 0.45], 'plantTruss');
    add('gate-light-' + i + '-a', [dx, dh * 0.87, zFront - 3.4], [dw * 0.78, 0.55, 0.32], 'lampStrip');
    add('gate-light-' + i + '-b', [dx, dh * 0.87, zFront - 11], [dw * 0.68, 0.45, 0.3], 'lampStrip');
    add('gate-inner-body-' + i, [dx, 6.2, sz], [dw * 0.34, 1.8, 1.3], 'plantSilhouette');
    add('gate-inner-wing-' + i, [dx - dw * 0.06, 5.5, sz + 0.2], [dw * 0.48, 0.4, 1.5], 'plantSilhouette');
    add('gate-inner-tail-' + i, [dx - dw * 0.1, 7.8, sz + 0.1], [1.0, 2.4, 1.0], 'plantSilhouette');
  }
  for (let k = 0; k < 4; k++) add('roof-vent-' + k, [cx - 110 + k * 74, H + 1.25, zFront - D * 0.55], [7.5, 1.0, 4.5], 'metalDark');
}

export function buildYard(p) {
  const T = tools(p), m = buildMaterials(p);
  applyYardMats(m);
  T.box([0, -0.5, -70], [620, 1.0, 520], 'ground');
  T.box([-4, 0.02, -20], [380, 0.04, 280], 'concrete');
  addFlatPlant(T, p, { cx: 0, zFront: YARD_PLANT.zFront });
  for (let i = 0; i < 9; i += 1) T.box([-42 + i * 5.2, 0.052, 30], [0.09, 0.02, 28], 'groundDark');
  for (let i = 0; i < 7; i += 1) T.box([-22, 0.052, 18 + i * 4.2], [52, 0.02, 0.09], 'groundDark');
  T.box([-10, 0.055, 37], [34, 0.03, 1.0], 'hazard');
  for (let i = 0; i < 7; i += 1) T.box([-33 + i * 1.7, 0.056, 22 + i * 1.4], [1.0, 0.025, 0.32], 'paint', [0, -0.42, 0]);
  const afXf = p.day ? { scale: 2.0, rot: [0, -45, 0], pos: [-12, 0.04, 12] } : { scale: 0.44, rot: [0, -25, 0], pos: [-5.9, 0.02, 5.2] };
  const py = p.day ? Object.assign({}, p, { primer: true }) : p;
  buildAirframe(T, m, afXf, py, 'p7');
  const soft = (pos, size, a) => T.shadows.push({ pos: pos, size: size, color: [0.22, 0.21, 0.19], alpha: a });
  soft([-14, 0.07, 15], [29, 9.5], 0.24); soft([-16, 0.065, 10], [23, 8.5], 0.22); soft([-7, 0.06, 13], [10, 5.0], 0.18);
  T.box([-3, 0.55, 30], [2.1, 0.8, 1.4], 'hazard');
  T.box([-3, 0.95, 30], [1.0, 0.35, 1.0], 'paint');
  T.box([1.4, 0.38, 30], [3.0, 0.62, 1.4], 'paint');
  T.box([1.4, 0.72, 30], [2.0, 0.25, 1.0], 'hazard');
  [[-3.8, 29.5], [-2.2, 29.5], [-0.2, 29.6], [1.4, 29.6], [-3.6, 30.6], [1.2, 30.6]].forEach((pt, i) => T.cyl('yard-wheel-' + i, [pt[0], 0.25, pt[1]], 0.25, 0.16, 'z', 'rubber'));
  soft([-0.8, 0.06, 31.5], [7.0, 2.6], 0.20);
  const sky = { top: p.skyTop, bottom: p.skyBottom, haze: p.haze, horizon: 0.44 };
  const fogCol = p.day ? p.fog : mix(p.skyBottom, p.haze, 0.55);
  const lights = makeLights(p, [-0.55, 0.78, -0.30], [0.78, 0.28, 0.50], [-0.15, 0.45, -0.88], 1.0, 0.26, 0.22, 0.16, fogCol, 60, 400);
  lights.key.dir = [-0.18, 0.52, 0.84]; lights.key.color = [1.0, 0.99, 0.97]; lights.key.intensity = 0.48;
  lights.fill.dir = [0.58, 0.26, 0.77]; lights.fill.color = [0.86, 0.90, 0.94]; lights.fill.intensity = 0.24;
  lights.rim.dir = [-0.50, 0.35, 0.79]; lights.rim.color = [0.92, 0.95, 0.98]; lights.rim.intensity = 0.18;
  lights.hemi.sky = [0.86, 0.88, 0.90]; lights.hemi.ground = [0.62, 0.60, 0.56]; lights.hemi.intensity = 0.40;
  lights.fog.color = [0.82, 0.85, 0.87]; lights.fog.near = 60; lights.fog.far = 400;
  return { id: 'yard', title: '厂区', camera: { pos: [-24, 12, 46], target: [30, 12.5, -35], fov: 44, parallax: 0 }, lights, sky, airframe: airframeMetrics('p7'), subjectBoxes: [{ name: 'aircraft', min: [-18, 2, 6], max: [-7, 8, 16] }], materials: m, parts: T.parts, shafts: [], pools: T.pools, shadows: T.shadows, glows: T.glows, particles: makeDust(p, 14, [30, 10, 24], 1.5, 0.08), annotations: [], minChannel: 0.165 };
}

function buildNotebook(p) {
const m = buildMaterials(p), T = tools(p);
T.box([0, -0.9, 0], [130, 0.2, 130], 'ground');
T.box([0, 2.8, -7.0], [60, 7.2, 0.4], 'wall');
T.box([0, -0.64, -6.74], [60, 0.32, 0.16], 'metalDark');
T.box([-0.2, -0.16, 2.8], [28, 0.32, 17.2], 'desk');
T.box([-0.2, -0.48, 2.8], [26.4, 0.60, 16.0], 'groundDark');
T.shadow([-0.2, -0.78, 2.4], [42, 26], 0.42);
T.box([-0.5, 0.025, 0.6], [13.2, 0.05, 8.6], 'groundDark');
T.shadow([-0.5, 0.06, 0.55], [10.8, 7.1], 0.32);
T.box([-0.5, 0.07, 0.55], [10.0, 0.035, 6.4], 'paper');
for (let i = 0; i < 7; i += 1) T.box([-4.8 + i * 1.45, 0.092, 0.55], [0.03, 0.01, 5.7], 'line');
for (let i = 0; i < 5; i += 1) T.box([-0.5, 0.092, -2.1 + i * 1.35], [9.5, 0.01, 0.03], 'line');
T.beam([1.25, 0.098, 0.60], [4.55, 0.098, 0.60], 0.04, 'line');
T.beam([1.45, 0.098, 0.42], [4.35, 0.098, 0.42], 0.025, 'line');
T.beam([1.45, 0.098, 0.78], [4.35, 0.098, 0.78], 0.025, 'line');
T.beam([3.15, 0.098, 0.42], [2.65, 0.098, -0.55], 0.03, 'line');
T.beam([2.80, 0.098, 0.42], [2.35, 0.098, -0.55], 0.03, 'line');
T.beam([3.15, 0.098, 0.78], [2.65, 0.098, 1.75], 0.03, 'line');
T.beam([2.80, 0.098, 0.78], [2.35, 0.098, 1.75], 0.03, 'line');
T.beam([1.55, 0.098, 0.60], [1.10, 0.098, 0.05], 0.028, 'line');
T.beam([1.55, 0.098, 0.60], [1.10, 0.098, 1.15], 0.028, 'line');
const lx = -1.45, lz = 0.35;
T.shadow([lx, 0.065, lz - 0.1], [4.0, 3.0], 0.46);
T.box([lx, 0.20, lz], [3.3, 0.20, 2.2], 'laptop');
T.box([lx, 0.315, lz], [3.08, 0.03, 1.96], 'metalDark');
for (let r = 0; r < 5; r += 1) {
for (let c = 0; c < 8; c += 1) T.box([lx - 1.28 + c * 0.35, 0.345, lz - 0.66 + r * 0.21], [0.26, 0.035, 0.15], 'keycap');
}
T.box([lx, 0.345, lz + 0.74], [0.95, 0.025, 0.5], 'metal');
T.cyl([lx, 0.32, lz - 0.88], 0.09, 2.95, 'x', 'metalDark');
T.slab([[lx - 1.38, 0.32, lz - 0.90], [lx + 1.38, 0.32, lz - 0.90], [lx + 1.38, 2.32, lz - 1.50], [lx - 1.38, 0.32 + 2.0, lz - 1.50]], [0, 0, -1], 0.12, 'laptop');
const sx0 = lx - 1.25, sx1 = lx + 1.25, sy0 = 0.48, sy1 = 2.16;
const zOf = (y) => lz - 0.90 - ((y - 0.32) / 2.0) * 0.60 + 0.05;
const sp = (u, v) => [sx0 + (sx1 - sx0) * u, sy0 + (sy1 - sy0) * v, zOf(sy0 + (sy1 - sy0) * v)];
T.slab([sp(0, 0), sp(1, 0), sp(1, 1), sp(0, 1)], [0, 0, 1], 0.02, 'screen');
for (let i = 0; i <= 6; i += 1) T.beam(sp(0.04, 0.12 + i * 0.12), sp(0.96, 0.12 + i * 0.12), 0.02, 'screenGrid');
for (let i = 0; i <= 7; i += 1) T.beam(sp(0.08 + i * 0.12, 0.05), sp(0.08 + i * 0.12, 0.95), 0.018, 'screenGrid');
T.beam(sp(0.04, 0.92), sp(0.96, 0.92), 0.04, 'screenGrid');
const cells = [[0, 4], [2, 2], [4, 4], [5, 1], [6, 3], [7, 2], [3, 5], [6, 5], [1, 1], [4, 2], [5, 4], [2, 5]];
cells.forEach((cell, idx) => {
const u0 = 0.085 + cell[0] * 0.12 + 0.01, u1 = u0 + 0.09;
const v0 = 0.12 + cell[1] * 0.12 + 0.014, v1 = v0 + 0.09;
T.slab([sp(u0, v0), sp(u1, v0), sp(u1, v1), sp(u0, v1)], [0, 0, 1], 0.012, idx % 3 === 0 ? 'screenCell2' : 'screenCell');
});
T.pool([lx, 0.095, lz + 0.95], [3.8, 2.4], mix(p.light, p.accent, 0.35), 0.13);
const pdir = [Math.cos(0.85), 0, -Math.sin(0.85)];
const pc = [3.0, 0.14, 2.05];
T.cyl(pc, 0.075, 2.35, 'x', 'accent', { rot: [0, 0.85, 0] });
T.cyl([pc[0] + pdir[0] * 1.33, 0.14, pc[2] + pdir[2] * 1.33], 0.075, 0.34, 'x', 'dark', { rot: [0, 0.85, 0], radius2: 0.006 });
T.cyl([pc[0] - pdir[0] * 1.25, 0.14, pc[2] - pdir[2] * 1.25], 0.082, 0.16, 'x', 'rubber', { rot: [0, 0.85, 0] });
T.box([3.3, 0.09, 3.15], [2.8, 0.03, 1.7], 'paper', [0, 12, 0]);
T.box([2.2, 0.095, 3.4], [2.7, 0.025, 0.22], 'metalDark');
T.box([-4.45, 0.09, -1.95], [1.8, 0.025, 1.25], 'paper', [0, 10, 0]);
T.box([-4.4, 0.106, -1.9], [0.42, 0.012, 0.15], 'accent', [0, 10, 0]);
T.cyl([-4.0, 0.38, 2.6], 0.24, 0.48, 'y', 'mug');
T.cyl([3.95, 0.09, -1.55], 0.46, 0.16, 'y', 'metalDark');
T.cyl([3.95, 0.02, -1.55], 0.56, 0.05, 'y', 'metalDark');
T.shadow([3.95, 0.065, -1.55], [1.8, 1.7], 0.4);
T.beam([3.88, 0.16, -1.52], [3.78, 1.74, -1.25], 0.10, 'metal');
T.cyl([3.78, 1.74, -1.25], 0.13, 0.34, 'z', 'metalDark');
T.beam([3.78, 1.74, -1.25], [2.35, 2.16, -0.15], 0.085, 'metal');
T.cyl([2.35, 2.16, -0.15], 0.11, 0.28, 'z', 'metalDark');
T.cyl([2.05, 1.94, 0.0], 0.66, 0.50, 'y', 'metalDark', { radius2: 0.16, rot: [0.28, 0, 0.38] });
T.cyl([1.94, 1.70, 0.08], 0.16, 0.20, 'y', 'warmLight', { rot: [0.28, 0, 0.38] });
T.glow([1.94, 1.66, 0.08], p.glowWarm, 24, 0.58);
T.pool([1.55, 0.095, 0.65], [5.2, 4.0], p.warm, 0.45);
T.pool([1.65, 0.098, 0.68], [2.6, 2.0], p.warm, 0.32);
T.shaft([1.94, 1.64, 0.08], [1.1, 0.8], [1.55, 0.095, 0.65], [4.4, 3.2], p.warm, 0.12);
const lights = makeLights(p, [-0.38, 0.80, 0.50], [0.82, 0.42, -0.30], [-0.10, 0.50, -0.90], 1.05, 0.68, 0.32, 0.14, p.interior, 10, 42);
return { id: 'notebook', title: '老周的笔记本', camera: { pos: [3.78, 12.7, 11.2], target: [-0.25, 0.7, 0.35], fov: 36, parallax: 0 }, lights, subjectBoxes: [{ name: 'laptop', min: [-3.1, 0.05, -1.15], max: [0.2, 2.35, 1.45] }, { name: 'blueprint', min: [-5.5, 0.04, -2.65], max: [4.5, 0.12, 3.75] }, { name: 'lampShade', min: [1.35, 1.65, -0.75], max: [2.75, 2.35, 0.75] }], materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, glows: T.glows, particles: makeDust(p, 14, [16, 4, 12], 1.2, 0.10), annotations: [] };
}
function buildBoard(p) {
const m = buildMaterials(p), T = tools(p);
T.box([0, -0.12, -0.5], [26, 0.24, 26], 'ground');
T.box([-12.75, 3.0, -0.5], [0.5, 6.0, 26], 'wall');
T.box([12.75, 3.0, -0.5], [0.5, 6.0, 26], 'wall');
T.box([-12.5, 0.06, -0.5], [0.16, 0.36, 25], 'metalDark');
T.box([12.5, 0.06, -0.5], [0.16, 0.36, 25], 'metalDark');
T.box([0, 3.0, -6.35], [25.2, 6.0, 0.4], 'wall');
T.box([0, 5.95, -1.5], [26, 0.24, 22], 'groundDark');
for (let i = 0; i < 9; i += 1) T.box([-12 + i * 3, 3.0, -6.10], [0.20, 5.85, 0.22], 'metalDark');
T.box([0, 5.48, -6.12], [25.5, 0.18, 0.22], 'metalDark');
for (let i = 0; i < 5; i += 1) T.box([-10 + i * 5, 0.025, -1.5], [0.05, 0.02, 19], 'dark');
T.box([0, 3.35, -6.06], [8.4, 3.95, 0.22], 'metalDark');
T.box([0, 3.35, -5.92], [7.9, 3.45, 0.06], 'screenBright');
const sz = -5.875;
T.box([0, 2.0, sz], [7.2, 0.05, 0.04], 'screenInk');
T.box([-3.6, 3.42, sz], [0.05, 2.84, 0.04], 'screenInk');
for (let i = 1; i < 4; i += 1) T.box([0, 2.0 + i * 0.72, sz], [7.0, 0.025, 0.03], 'screenInk');
const curve = [[-3.35, 2.22], [-2.55, 2.28], [-1.75, 2.5], [-0.85, 2.88], [0.05, 3.35], [0.95, 3.82], [1.85, 4.22], [2.75, 4.43], [3.35, 4.5]];
for (let i = 0; i < curve.length - 1; i += 1) T.beam([curve[i][0], curve[i][1], sz + 0.02], [curve[i + 1][0], curve[i + 1][1], sz + 0.02], 0.12, 'screenInk');
curve.forEach((pt, i) => { if (i % 2 === 0) T.box([pt[0], pt[1], sz + 0.05], [0.24, 0.24, 0.05], i % 4 === 0 ? 'warmLight' : 'accent'); });
T.box([-2.9, 4.82, sz], [1.8, 0.12, 0.04], 'screenInk');
T.box([2.2, 4.6, sz], [2.0, 0.12, 0.04], 'screenInk');
T.box([0, 0.98, 0.15], [3.4, 0.24, 6.4], 'table');
T.beam([-1.63, 1.12, -3.0], [-1.63, 1.12, 3.3], 0.07, 'metal');
T.beam([1.63, 1.12, -3.0], [1.63, 1.12, 3.3], 0.07, 'metal');
T.beam([-1.63, 1.12, 3.3], [1.63, 1.12, 3.3], 0.07, 'metal');
T.beam([-1.63, 1.12, -3.0], [1.63, 1.12, -3.0], 0.07, 'metal');
[[-1.35, -2.7], [1.35, -2.7], [-1.35, 3.0], [1.35, 3.0]].forEach((lg) => T.box([lg[0], 0.43, lg[1]], [0.16, 0.86, 0.16], 'metalDark'));
T.box([-1.5, 0.81, 0.15], [0.12, 0.24, 6.1], 'metalDark');
T.box([1.5, 0.81, 0.15], [0.12, 0.24, 6.1], 'metalDark');
T.box([0, 0.81, -2.88], [3.0, 0.24, 12], 'metalDark');
T.box([0, 0.81, 3.18], [3.0, 0.24, 0.12], 'metalDark');
T.shadow([0, 0.04, 0.15], [4.8, 7.8], 0.46);
T.box([-0.45, 1.13, -1.7], [1.35, 0.025, 0.95], 'paper', [0, 0.1, 0]);
T.box([0.45, 1.13, -0.2], [1.25, 0.025, 0.9], 'paper', [0, -0.08, 0]);
T.box([-0.35, 1.13, 1.3], [1.35, 0.025, 0.95], 'paper', [0, 0.06, 0]);
T.box([0.35, 1.14, -2.55], [1.1, 0.05, 0.75], 'metalDark', [0, 0.15, 0]);
T.cyl([0.95, 1.28, -1.25], 0.15, 0.32, 'y', 'mug');
T.cyl([-0.9, 1.28, 0.55], 0.15, 0.32, 'y', 'mug');
const dl = [[-1.05, -1.8], [1.05, -1.8], [-1.05, 0.2], [1.05, 0.2], [-1.05, 2.2], [1.05, 2.2]];
dl.forEach((dq, idx) => {
const warm = idx === 1 || idx === 2 || idx === 3 || idx === 4;
const matName = warm ? 'warmLight' : 'light';
const col = warm ? p.warm : p.light;
T.cyl([dq[0], 5.74, dq[1]], 0.32, 0.20, 'y', matName);
T.cyl([dq[0], 5.82, dq[1]], 0.42, 0.06, 'y', 'metalDark');
T.glow([dq[0], 5.68, dq[1]], warm ? p.glowWarm : p.light, 18, 0.42);
T.pool([dq[0], 1.135, dq[1]], [2.6, 2.0], col, warm ? 0.48 : 0.16);
T.pool([dq[0], 0.05, dq[1]], [2.6, 2.0], col, warm ? 0.28 : 0.09);
T.shaft([dq[0], 5.64, dq[1]], [0.55, 0.55], [dq[0], 0.06, dq[1]], [1.7, 1.7], col, warm ? 0.075 : 0.055);
});
T.pool([0, 1.13, 0.2], [3.0, 5.8], mix(p.light, p.accent, 0.25), 0.13);
T.pool([0, 0.055, -1.0], [8.5, 7.0], mix(p.light, p.accent, 0.25), 0.09);
const seats = [[-2.15, -1.9, 'crew'], [-2.15, -0.1, 'vest'], [-2.15, 1.7, 'crew'], [2.15, -1.0, 'crew'], [2.15, 0.8, 'crew']];
seats.forEach((s, i) => addPerson(T, m, 's' + i, s[0], s[1], s[2], 'seated', p));
addPerson(T, m, 'stand', 4.95, -4.75, 'vest', 'standing', p);
const lights = makeLights(p, [0.22, 0.80, 0.46], [0.82, 0.28, 0.42], [-0.22, 0.50, -0.86], 1.28, 0.78, 0.50, 0.24, p.interior, 12, 46);
return { id: 'board', title: '董事会', camera: { pos: [0.0, 5.75, 13.6], target: [0, 2.0, -0.6], fov: 37, parallax: 0 }, lights, subjectBoxes: [{ name: 'table', min: [-1.75, 0.82, -3.1], max: [1.75, 1.16, 3.4] }, { name: 'person1', min: [-2.65, 0.98, -2.25], max: [-1.65, 2.1, -1.55] }, { name: 'person2', min: [-2.65, 0.98, -0.45], max: [-1.65, 2.1, 0.25] }, { name: 'person3', min: [-2.65, 0.98, 1.35], max: [-1.65, 2.1, 2.05] }, { name: 'person4', min: [1.65, 0.98, -1.35], max: [2.65, 2.1, -0.65] }, { name: 'person5', min: [1.65, 0.98, 0.45], max: [2.65, 2.1, 1.15] }, { name: 'standing', min: [4.35, 0, -5.25], max: [5.55, 2.05, -4.25] }], materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, glows: T.glows, particles: makeDust(p, 16, [18, 6, 14], 1.2, 0.10), annotations: [] };
}
function buildRunway(p) {
const m = buildMaterials(p), T = tools(p);
applyPlantMats(m);
T.box([-20, -0.5, -120], [520, 1.0, 420], 'ground');
T.box([-25, 0.02, 0], [140, 0.06, 16], 'runway');
T.box([-25, 0.055, 7.0], [140, 0.025, 0.26], 'paint');
T.box([-25, 0.055, -7.0], [140, 0.025, 0.26], 'paint');
for (let i = 0; i < 18; i += 1) T.box([-60 + i * 4.0, 0.06, 0], [1.8, 0.025, 0.24], 'paint');
for (let i = 0; i < 6; i += 1) T.box([-58.0, 0.06, -3.75 + i * 1.5], [2.4, 0.025, 0.5], 'paint');
for (let i = 0; i < 19; i += 1) {
const lx = -60 + i * 4.0;
const t = i / 18;
const sz = 10 + t * 15;
[6.2, -6.2].forEach((lz) => {
T.cyl([lx, 0.20, lz], 0.10, 0.30, 'y', 'runwayLight');
T.glow([lx, 0.26, lz], p.glowWarm, sz, 0.78);
});
}
T.pool([-24, 0.045, 6.2], [78, 1.8], mix(p.warm, p.light, 0.55), 0.28);
T.pool([-24, 0.045, -6.2], [78, 1.8], mix(p.warm, p.light, 0.55), 0.28);
T.pool([-18, 0.048, 0], [18, 5.2], p.warm, 0.10);
T.box([-22, 1.1, -16], [5.0, 2.2, 4.0], 'wall');
T.box([-22, 4.5, -16], [1.4, 4.6, 1.4], p.day ? 'wall' : 'metalDark');
T.box([-22, 7.35, -16], [3.8, 1.35, 3.1], p.day ? 'wall' : 'metalDark');
T.box([-22, 7.40, -14.48], [3.4, 0.6, 0.08], p.day ? 'glass' : 'glassGlow');
if (p.day) {
T.box([-23.72, 7.40, -16], [0.08, 0.6, 2.8], 'glass');
T.box([-20.28, 7.40, -16], [0.08, 0.6, 2.8], 'glass');
}
T.box([-22, 8.10, -16], [4.1, 0.2, 3.4], p.day ? 'metal' : 'roof');
T.cyl([-22, 8.85, -16], 0.1, 1.4, 'y', 'metal');
T.box([-22, 9.60, -16], [0.24, 0.24, 0.24], 'obstLight');
T.glow([-22, 9.60, -16], p.glowWarn, 20, 0.5);
[[-23.8, -14.55], [-20.2, -14.55], [-23.8, -17.45], [-20.2, -17.45]].forEach((pt) => {
T.box([pt[0], 8.20, pt[1]], [0.22, 0.22, 0.22], 'obstLight');
T.glow([pt[0], 8.20, pt[1]], p.glowWarn, 16, 0.45);
});
T.box([-36, 1.9, -24], [13, 3.8, 8], 'wall');
T.box([-52, 2.6, -30], [16, 5.2, 9], 'wall');
T.box([15, 1.5, -22], [12, 3.0, 7], 'wall');
const xf = { scale: 0.68, rot: [0, -18, 10], pos: [-1.6, 0.03, 0.6], pivot: [0.35, 0, 0] };
buildAirframe(T, m, xf, p, 'p19');
T.shadow([-0.8, 0.04, 0.6], [10.5, 6.0], 0.34);
T.shadow([-1.2, 0.055, 1.4], [1.8, 0.8], 0.35);
T.shadow([-1.2, 0.055, -0.2], [1.8, 0.8], 0.35);
T.shadow([0.9, 0.055, 0.6], [1.4, 0.7], 0.30);
const sky = { top: p.skyTop, bottom: p.skyBottom, haze: p.haze, horizon: 0.50 };
const fogCol = p.day ? p.fog : mix(p.skyBottom, p.haze, 0.55);
const lights = makeLights(p, [-0.55, 0.78, -0.30], [0.78, 0.22, 0.40], [-0.15, 0.45, -0.86], 1.0, 0.26, 0.22, 0.16, fogCol, 20, 76);
lights.key.intensity = 0.74; lights.fill.intensity = 0.28; lights.rim.intensity = 0.22; lights.hemi.intensity = 0.37; lights.hemi.sky = mix(p.skyTop, p.skyBottom, 0.5); lights.hemi.ground = [0.58, 0.66, 0.70]; lights.fog.color = mix(p.fog, p.skyBottom, 0.2);
return { id: 'runway', title: '首飞', camera: { pos: [8.0, 3.4, 14.8], target: [-3.0, 3.1, -1.5], fov: 36, parallax: 0 }, lights, sky, airframe: airframeMetrics('p19'), subjectBoxes: [{ name: 'aircraft', min: [-5.4, 0.3, -4.5], max: [2.8, 4.3, 5.4] }], materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, glows: T.glows, particles: makeDust(p, 16, [60, 12, 50], 1.5, 0.10), annotations: [], minChannel: 0.165 };
}
function buildGate(p) {
  const T = tools(p), m = buildMaterials(p);
  applyPlantMats(m);
  const M = (h, spec, shine, r, em) => ({ color: hex(h), spec: spec, shine: shine, emissive: em || 0, roughness: r });
  m.wall = M('#B9BEBC', 0.06, 10, 0.75, 0.22);
  m.roof = M('#C7CBC9', 0.06, 10, 0.75, 0.18);
  m.gateTruss = M('#E3E7E5', 0.10, 12, 0.6, 0.24);
  m.gateColumn = M('#C3C8C6', 0.06, 10, 0.7, 0.18);
  m.gateFloor = { color: [0.72, 0.70, 0.66], spec: 0.14, shine: 28, emissive: 0, roughness: 0.42 };
  m.lampWhite = { color: [1, 0.99, 0.96], spec: 0.1, shine: 12, emissive: 1.0, roughness: 0.2 };
  m.exitSky = { color: [0.84, 0.93, 1.0], spec: 0, shine: 1, emissive: 1.0, roughness: 0.15 };
  T.box([0, -0.4, -30], [160, 0.8, 180], 'groundDark');
  T.box([0, -0.05, -30], [51.6, 0.3, 120], 'gateFloor');
  T.box([-24.4, 9, -30], [0.8, 18, 120], 'wall');
  T.box([24.4, 9, -30], [0.8, 18, 120], 'wall');
  T.box([0, 9, -86], [49.6, 18, 1.0], 'wall');
  T.box([0, 18.3, -30], [49.6, 0.6, 120], 'roof');
  for (let z = 14; z >= -76; z -= 12) { T.box([-23.4, 9, z], [1.0, 18, 0.9], 'gateColumn'); T.box([23.4, 9, z], [1.0, 18, 0.9], 'gateColumn'); }
  for (let z = -76; z <= 16; z += 9.5) { T.beam([-23.2, 16.5, z], [23.2, 16.5, z], 0.48, 'gateTruss'); T.beam([-23.2, 16.7, z], [-7.5, 17.5, z], 0.3, 'gateTruss'); T.beam([23.2, 16.7, z], [7.5, 17.5, z], 0.3, 'gateTruss'); }
  [-12, 0, 12].forEach((x) => T.beam([x, 17.2, -82], [x, 17.2, 18], 0.34, 'gateTruss'));
  [-8, 8].forEach((x) => {
    for (let z = -70; z <= 10; z += 10) T.box([x, 15.7, z], [6.6, 0.30, 0.9], 'lampWhite');
  });
  T.box([-7, 6.0, -85.2], [16, 10.5, 0.4], 'exitSky');
  T.box([-15.4, 6.0, -84.9], [0.7, 11.2, 0.7], 'gateColumn');
  T.box([1.4, 6.0, -84.9], [0.7, 11.2, 0.7], 'gateColumn');
  T.box([-7, 11.5, -84.9], [17.2, 0.7, 0.7], 'gateColumn');
  T.pool([-7, 0.03, -76], [22, 14], [0.90, 0.95, 1.0], 0.42);
  T.pool([-8, 0.03, -18], [12, 76], [1.0, 0.98, 0.93], 0.15);
  T.pool([8, 0.03, -18], [12, 76], [1.0, 0.98, 0.93], 0.12);
  T.pool([0, 0.03, -25], [44, 96], [0.85, 0.86, 0.84], 0.10);
  const xf = { scale: 1.15, rot: [0, -115, 0], pos: [10, 0.04, -8] };
  buildAirframe(T, m, xf, p, 'p19');
  T.shadow([8.5, 0.055, -6], [22, 12], 0.26);
  T.shadow([10.5, 0.06, -2.5], [5.0, 2.2], 0.28);
  T.shadow([6.0, 0.06, -10.5], [4.5, 2.0], 0.24);
  T.box([13.5, 0.55, 2], [1.7, 0.8, 1.1], 'hazard');
  T.box([13.5, 0.95, 2], [0.9, 0.35, 0.8], 'paper');
  T.cyl([12.7, 0.25, 2.4], 0.22, 0.14, 'z', 'rubber');
  T.cyl([14.2, 0.25, 2.4], 0.22, 0.14, 'z', 'rubber');
  T.shadow([13.5, 0.06, 2.6], [4.5, 2.0], 0.20);
  const sky = { top: p.skyTop, bottom: p.skyBottom, haze: p.haze, horizon: 0.50 };
  const fogCol = p.day ? p.fog : mix(p.skyBottom, p.haze, 0.55);
  const lights = makeLights(p, [-0.55, 0.78, -0.30], [0.78, 0.28, 0.50], [-0.15, 0.45, -0.88], 1.0, 0.26, 0.22, 0.16, fogCol, 90, 430);
  lights.key.dir = [0.12, 0.86, 0.50]; lights.key.color = [1.0, 0.99, 0.97]; lights.key.intensity = 0.58;
  lights.fill.dir = [0.62, 0.30, 0.72]; lights.fill.color = [0.90, 0.94, 0.98]; lights.fill.intensity = 0.34;
  lights.rim.dir = [-0.60, 0.38, 0.70]; lights.rim.color = [0.94, 0.97, 1.0]; lights.rim.intensity = 0.24;
  lights.hemi.sky = [0.95, 0.96, 0.97]; lights.hemi.ground = [0.74, 0.72, 0.68]; lights.hemi.intensity = 0.58;
  lights.fog.color = [0.82, 0.84, 0.84]; lights.fog.near = 90; lights.fog.far = 430;
  return { id: 'gate', title: '出厂门', camera: { pos: [11, 8.4, 34], target: [-7, 7.2, -30], fov: 46, parallax: 0 }, lights, sky, subjectBoxes: [], materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, glows: T.glows, particles: makeDust(p, 16, [30, 10, 24], 1.5, 0.10), annotations: [], minChannel: 0.25 };
}
const BUILDERS = { yard: buildYard, notebook: buildNotebook, board: buildBoard, runway: buildRunway, gate: buildGate };
export function renderShot(canvas, kind) {
if (!canvas || !BUILDERS[kind]) return null;
const af = kind === 'yard' ? airframeMetrics('p7') : (kind === 'runway' || kind === 'gate') ? airframeMetrics('p19') : null;
if (af && !af.pass) return null;
const p = buildPalette(canvas);
const scene = BUILDERS[kind](p);
scene.cssThemed = true;
const stats = sceneStats(scene);
const api = createShopScene(canvas, scene, {
still: true,
quality: (typeof window !== 'undefined' && window.innerWidth < 720) ? 'low' : 'high',
onFallback: function () {}
});
if (!api) return null;
api.shot = { kind, triangles: stats.triangles, parts: stats.parts, materials: stats.materials, airframe: af };
return api;
}
