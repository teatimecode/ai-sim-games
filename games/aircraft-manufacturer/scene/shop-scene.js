/* prologue-shop：总装车间场景描述（纯数据 + 程序化部件生成，无外部图片/依赖）
   坐标：X 向右（机头 +X），Y 向上，Z 朝向观察者。单位约等于米。
   本文件只描述几何、材质、光源、氛围与标注，不读写任何游戏状态。 */

export const MATERIALS = {
  // 机体分件：同一色系里拉开约 8–12% 明度差
  radome: { color: [0.60, 0.62, 0.64], spec: 0.98, shine: 64 },
  forward: { color: [0.75, 0.77, 0.79], spec: 1.02, shine: 60 },
  skin: { color: [0.83, 0.85, 0.86], spec: 1.08, shine: 72 },
  tailcone: { color: [0.68, 0.70, 0.72], spec: 0.92, shine: 54 },
  fairing: { color: [0.75, 0.77, 0.80], spec: 0.38, shine: 26 },
  wing: { color: [0.89, 0.90, 0.88], spec: 0.22, shine: 16 },
  fin: { color: [0.79, 0.82, 0.85], spec: 0.26, shine: 18 },
  hstab: { color: [0.86, 0.87, 0.86], spec: 0.20, shine: 14 },
  nacelle: { color: [0.72, 0.76, 0.80], spec: 0.62, shine: 36, roughness: 0.35 },
  spinner: { color: [0.84, 0.87, 0.90], spec: 0.90, shine: 56, roughness: 0.20 },
  gear: { color: [0.47, 0.50, 0.53], spec: 0.72, shine: 48 },
  rubber: { color: [0.10, 0.11, 0.12], spec: 0.18, shine: 14 },
  // 工装、地面与厂房
  jig: { color: [0.42, 0.46, 0.50], spec: 0.42, shine: 26 },
  floor: { color: [0.29, 0.286, 0.268], spec: 0.05, shine: 6 },
  floorSeam: { color: [0.255, 0.25, 0.235], spec: 0.04, shine: 4 },
  marking: { color: [0.82, 0.64, 0.16], spec: 0.10, shine: 8 },
  hazard: { color: [0.07, 0.07, 0.07], spec: 0.08, shine: 6 },
  dark: { color: [0.09, 0.10, 0.11], spec: 0.30, shine: 24 },
  steel: { color: [0.54, 0.57, 0.60], spec: 0.58, shine: 42 },
  crane: { color: [0.72, 0.55, 0.16], spec: 0.34, shine: 24 },
  glass: { color: [0.035, 0.05, 0.065], spec: 1.00, shine: 96 },
  seam: { color: [0.22, 0.24, 0.26], spec: 0.25, shine: 16 },
  wall: { color: [0.34, 0.37, 0.40], spec: 0.08, shine: 6 },
  wallPanel: { color: [0.29, 0.32, 0.35], spec: 0.08, shine: 6 },
  wallPanel2: { color: [0.39, 0.42, 0.45], spec: 0.08, shine: 6 },
  ceiling: { color: [0.40, 0.43, 0.46], spec: 0.06, shine: 5 },
  roof: { color: [0.27, 0.30, 0.33], spec: 0.10, shine: 8 },
  wood: { color: [0.44, 0.32, 0.20], spec: 0.10, shine: 8 },
  paper: { color: [0.93, 0.92, 0.86], spec: 0.10, shine: 6 },
  // 人员与 AGV：压低饱和度的工业安全色，不与飞机抢视觉
  agv: { color: [0.62, 0.43, 0.24], spec: 0.34, shine: 24 },
  crew: { color: [0.30, 0.37, 0.44], spec: 0.24, shine: 18 },
  vest: { color: [0.66, 0.48, 0.26], spec: 0.24, shine: 18 },
  helmet: { color: [0.76, 0.65, 0.34], spec: 0.45, shine: 32 },
  skinTone: { color: [0.68, 0.55, 0.44], spec: 0.12, shine: 10 },
  red: { color: [0.50, 0.26, 0.21], spec: 0.34, shine: 22 },
  // 灯具：自发光
  lamp: { color: [1.00, 0.78, 0.42], spec: 0.70, shine: 48, emissive: 0.85 },
  coolLamp: { color: [0.90, 0.95, 1.00], spec: 0.50, shine: 60, emissive: 0.80 }
};

const parts = [];
let seq = 0;

function push(p) {
  if (!p.id) { seq += 1; p.id = 'p' + seq; }
  parts.push(p);
  return p;
}
function box(id, pos, size, mat, extra) {
  return push(Object.assign({ id: id, kind: 'box', pos: pos, size: size, mat: mat }, extra || {}));
}
function beam(id, a, b, w, mat, extra) {
  return push(Object.assign({ id: id, kind: 'beam', a: a, b: b, w: w, mat: mat }, extra || {}));
}
function cyl(id, pos, radius, length, axis, mat, extra) {
  return push(Object.assign({ id: id, kind: 'cyl', pos: pos, radius: radius, length: length, axis: axis, sides: 12, mat: mat }, extra || {}));
}
function loft(id, pos, sections, sides, mat, extra) {
  return push(Object.assign({ id: id, kind: 'loft', pos: pos, sections: sections, sides: sides, mat: mat }, extra || {}));
}
function slab(id, corners, dir, thick, mat, extra) {
  return push(Object.assign({ id: id, kind: 'slab', corners: corners, dir: dir, thick: thick, mat: mat }, extra || {}));
}

/* ---------------- 1. 地面、厂房结构、屋顶与灯具 ---------------- */
box('floor', [0, -0.06, 0], [28, 0.12, 20], 'floor');
for (let x = -12; x <= 12; x += 4) {
  box('floor-seam-' + x, [x, 0.007, 0], [0.055, 0.012, 19], 'floorSeam');
}
for (let z = -6; z <= 6; z += 3) {
  box('floor-joint-' + z, [0, 0.007, z], [23, 0.012, 0.045], 'floorSeam');
}

// 后墙基板
box('back-wall', [0, 4.05, -8.05], [26, 8.1, 0.28], 'wall');

// 后墙分格墙板：10 列 × 3 行，相邻面板灰度交替，避免整块深色
const panelMats = ['wallPanel', 'wallPanel2', 'wall'];
for (let ix = 0; ix < 10; ix += 1) {
  const x = -11.7 + ix * 2.6;
  for (let iy = 0; iy < 3; iy += 1) {
    const y = 1.35 + iy * 2.55;
    box('wall-panel-' + ix + '-' + iy, [x, y, -7.88], [2.46, 2.36, 0.08], panelMats[(ix + iy * 2) % 3]);
  }
}
// 墙面横向檩条与竖向立柱
[0.14, 2.48, 5.02, 7.56].forEach((y) => {
  beam('wall-girt-' + y.toFixed(2), [-12.6, y, -7.74], [12.6, y, -7.74], 0.15, 'steel');
});
for (let ix = 0; ix <= 10; ix += 1) {
  const x = -13.0 + ix * 2.6;
  if (x < -12.4 || x > 12.4) continue;
  beam('wall-post-' + ix, [x, 0.12, -7.72], [x, 7.9, -7.72], 0.13, 'jig');
}

// 卷帘门（后墙左侧）：横向门片 + 门框 + 警示柱
for (let i = 0; i < 10; i += 1) {
  box('door-slat-' + i, [-5.0, 0.34 + i * 0.47, -7.66], [3.9, 0.42, 0.07], i % 2 ? 'wallPanel2' : 'wallPanel');
}
beam('door-frame-l', [-7.05, 0.1, -7.6], [-7.05, 4.95, -7.6], 0.22, 'jig');
beam('door-frame-r', [-2.95, 0.1, -7.6], [-2.95, 4.95, -7.6], 0.22, 'jig');
beam('door-header', [-7.15, 5.02, -7.6], [-2.85, 5.02, -7.6], 0.24, 'jig');
box('door-post-guard-l', [-7.05, 0.55, -7.42], [0.26, 1.0, 0.18], 'marking');
box('door-post-guard-r', [-2.95, 0.55, -7.42], [0.26, 1.0, 0.18], 'marking');

// 侧墙与墙面分格
[-12.6, 12.6].forEach((x) => {
  box('side-wall-' + x, [x, 4.05, -0.5], [0.26, 8.1, 16.5], 'wall');
  [2.48, 5.02, 7.56].forEach((y) => {
    beam('side-girt-' + x + '-' + y.toFixed(2), [x - Math.sign(x) * 0.22, y, -8.2], [x - Math.sign(x) * 0.22, y, 7.2], 0.14, 'steel');
  });
  for (let z = -7.2; z <= 6.4; z += 2.7) {
    beam('side-rib-' + x + '-' + z.toFixed(1), [x - Math.sign(x) * 0.22, 0.15, z], [x - Math.sign(x) * 0.22, 7.85, z], 0.12, 'jig');
  }
});

// 厂房立柱
[-10, -5, 0, 5, 10].forEach((x) => {
  box('col-back-' + x, [x, 4.15, -4.8], [0.34, 8.3, 0.34], 'steel');
  box('col-back-foot-' + x, [x, 0.12, -4.8], [0.55, 0.24, 0.55], 'steel');
});
[-11.4, 11.4].forEach((x) => {
  box('col-front-' + x, [x, 4.15, 6.0], [0.34, 8.3, 0.34], 'steel');
});

// 顶棚：浅灰屋面板 + 檩条 + 两道可见桁架
box('ceiling-deck', [0, 8.22, -0.6], [26.5, 0.14, 17.0], 'ceiling');
[-7.4, -5.6, -3.8, -2.0, -0.2, 1.6, 3.4, 5.2].forEach((z) => {
  beam('purlin-' + z, [-12.6, 8.06, z], [12.6, 8.06, z], 0.15, 'roof');
});
[-2.2, 1.8].forEach((z, ti) => {
  beam('truss-bottom-' + ti, [-11.9, 6.95, z], [11.9, 6.95, z], 0.16, 'jig');
  for (let i = 0; i < 16; i += 1) {
    const x = -11.2 + i * 1.5;
    beam('truss-web-a-' + ti + '-' + i, [x, 6.95, z], [x + 0.75, 8.0, z], 0.075, 'jig');
    beam('truss-web-b-' + ti + '-' + i, [x + 0.75, 8.0, z], [x + 1.5, 6.95, z], 0.075, 'jig');
  }
});
// 吊车轨道梁与轨道
[-11, 11].forEach((x) => {
  beam('crane-rail-beam-' + x, [x, 6.68, -3.75], [x, 6.68, 3.75], 0.24, 'jig');
});

// 天窗：冷白发光板 + 金属边框
[-4.2, 0, 4.2].forEach((x, i) => {
  box('skylight-' + i, [x, 8.10, -1.4], [3.2, 0.06, 2.2], 'coolLamp');
  box('skylight-frame-a-' + i, [x, 8.05, -2.56], [3.4, 0.08, 0.13], 'jig');
  box('skylight-frame-b-' + i, [x, 8.05, -0.24], [3.4, 0.08, 0.13], 'jig');
  box('skylight-frame-c-' + i, [x - 1.66, 8.05, -1.4], [0.12, 0.08, 2.4], 'jig');
  box('skylight-frame-d-' + i, [x + 1.66, 8.05, -1.4], [0.12, 0.08, 2.4], 'jig');
});

// 工业吊灯：暖白，锥形灯罩 + 发光灯泡 + 吊杆
[[-6.0, 2.3], [-1.6, 1.9], [2.8, 2.1], [6.2, 2.5]].forEach((p, i) => {
  const x = p[0], z = p[1];
  beam('lamp-rod-' + i, [x, 8.0, z], [x, 6.35, z], 0.04, 'dark');
  cyl('lamp-shade-' + i, [x, 6.28, z], 0.58, 0.34, 'y', 'jig', { radius2: 0.16, rot: [180, 0, 0] });
  cyl('lamp-bulb-' + i, [x, 6.12, z], 0.13, 0.10, 'y', 'lamp');
});

/* ---------------- 2. 地面轨道、安全线与警示带 ---------------- */
for (let x = -9; x <= 9; x += 1.2) {
  beam('sleeper-' + x.toFixed(1), [x, 0.02, -1.5], [x, 0.02, 1.5], 0.14, 'floorSeam', { h: 0.045 });
}
beam('rail-a', [-9.5, 0.07, 1.35], [9.5, 0.07, 1.35], 0.09, 'steel', { h: 0.12 });
beam('rail-b', [-9.5, 0.07, -1.35], [9.5, 0.07, -1.35], 0.09, 'steel', { h: 0.12 });

box('safe-front', [0, 0.012, 2.85], [17, 0.014, 0.12], 'marking');
box('safe-back', [0, 0.012, -2.85], [17, 0.014, 0.12], 'marking');
box('safe-left', [-6.9, 0.012, 0], [0.12, 0.014, 5.7], 'marking');
box('safe-right', [6.9, 0.012, 0], [0.12, 0.014, 5.7], 'marking');
for (let x = -7; x <= 7; x += 1.4) {
  box('agv-dash-' + x.toFixed(1), [x, 0.012, 5.35], [0.7, 0.014, 0.10], 'marking');
}
for (let i = 0; i < 18; i += 1) {
  const x = -4.25 + i * 0.5;
  box('hazard-' + i, [x, 0.013, 4.0], [0.48, 0.014, 0.34], i % 2 ? 'marking' : 'hazard');
}

/* ---------------- 3. 机身：分件放样（雷达罩 / 前机身 / 等直段 / 尾锥） ---------------- */
// 雷达罩：曲率更大、更尖
loft('barrel-radome', [0, 2.7, 0], [
  { x: 5.26, r: 0.47 },
  { x: 5.50, r: 0.32 },
  { x: 5.72, r: 0.18 },
  { x: 5.90, r: 0.05 }
], 18, 'radome', { tag: 'barrel' });
// 前机身：拉长，从等直段平滑收到雷达罩
loft('barrel-forward', [0, 2.7, 0], [
  { x: 2.56, r: 1.50 },
  { x: 3.30, r: 1.43 },
  { x: 4.05, r: 1.23 },
  { x: 4.68, r: 0.94 },
  { x: 5.14, r: 0.62 },
  { x: 5.34, r: 0.45 }
], 20, 'forward', { tag: 'barrel' });
// 等直段
loft('barrel', [0, 2.7, 0], [
  { x: -2.45, r: 1.50 },
  { x: -1.95, r: 1.505 },
  { x: -1.45, r: 1.505 },
  { x: -0.95, r: 1.505 },
  { x: -0.40, r: 1.505 },
  { x: 0.20, r: 1.505 },
  { x: 0.80, r: 1.505 },
  { x: 1.40, r: 1.505 },
  { x: 2.00, r: 1.505 },
  { x: 2.62, r: 1.50 }
], 20, 'skin', { tag: 'barrel' });
// 尾锥
loft('barrel-tail', [0, 2.7, 0], [
  { x: -5.75, r: 0.38 },
  { x: -5.10, r: 0.72 },
  { x: -4.30, r: 1.04 },
  { x: -3.45, r: 1.30 },
  { x: -2.85, r: 1.43 },
  { x: -2.40, r: 1.50 }
], 20, 'tailcone', { tag: 'barrel' });

// 翼身整流罩
loft('fairing', [0, 1.68, 0], [
  { x: -2.7, r: 0.42 },
  { x: -1.9, r: 0.92 },
  { x: -0.3, r: 1.14 },
  { x: 1.1, r: 1.02 },
  { x: 2.0, r: 0.64 },
  { x: 2.6, r: 0.36 }
], 16, 'fairing', { sy: 0.34, sz: 0.95, tag: 'barrel' });

// 驾驶舱风挡（深色玻璃，贴在加长后的前机身两侧与顶部）
slab('cockpit-win-r', [
  [3.78, 3.20, 0.82], [4.50, 3.02, 0.52], [4.50, 3.50, 0.50], [3.78, 3.72, 0.80]
], [0, 0, 1], 0.05, 'glass');
slab('cockpit-win-l', [
  [3.78, 3.20, -0.82], [3.78, 3.72, -0.80], [4.50, 3.50, -0.50], [4.50, 3.02, -0.52]
], [0, 0, -1], 0.05, 'glass');
slab('cockpit-roof', [
  [3.88, 3.88, -0.36], [4.54, 3.50, -0.28], [4.54, 3.50, 0.28], [3.88, 3.88, 0.36]
], [0, 1, 0], 0.04, 'glass');
// 前风挡：左右两块深色玻璃，沿机头曲面倾斜，带下缘与中央框线
slab('cockpit-front-r', [
  [4.45, 3.71, 0.21], [5.05, 3.365, 0.14], [5.05, 3.14, 0.52], [4.45, 3.36, 0.79]
], [0.15, 0.86, 0.5], 0.05, 'glass');
slab('cockpit-front-l', [
  [4.45, 3.71, -0.21], [4.45, 3.36, -0.79], [5.05, 3.14, -0.52], [5.05, 3.365, -0.14]
], [0.15, 0.86, -0.5], 0.05, 'glass');
beam('windshield-frame-r', [4.45, 3.35, 0.80], [5.05, 3.12, 0.53], 0.045, 'seam');
beam('windshield-frame-l', [4.45, 3.35, -0.80], [5.05, 3.12, -0.53], 0.045, 'seam');
beam('windshield-post', [4.47, 3.73, 0], [5.07, 3.38, 0], 0.04, 'seam');
// 侧窗下缘框线，明确玻璃与机身分界
beam('sidewin-frame-r', [3.78, 3.18, 0.83], [4.50, 3.00, 0.53], 0.04, 'seam');
beam('sidewin-frame-l', [3.78, 3.18, -0.83], [4.50, 3.00, -0.53], 0.04, 'seam');
// 雷达罩分缝线：对接环 + 机头下方纵缝
cyl('radome-seam-ring', [5.26, 2.7, 0], 0.492, 0.055, 'x', 'seam', { sides: 20, capped: false });
beam('radome-seam-line-0', [5.26, 2.225, 0], [5.52, 2.372, 0], 0.04, 'seam');
beam('radome-seam-line-1', [5.52, 2.372, 0], [5.74, 2.515, 0], 0.035, 'seam');
beam('pitot', [5.92, 2.66, 0], [6.40, 2.66, 0], 0.035, 'steel');

// 机翼：展长与弦长各加大，后掠 + 上反，带翼梢小翼
// 机翼：两段式厚度（翼根 0.28m → 翼尖 0.12m），后缘略下弯
slab('wing-r-root', [
  [2.15, 2.02, 1.15], [0.42, 2.66, 3.55], [-2.39, 2.58, 3.55], [-1.75, 1.94, 1.15]
], [0, 1, 0], 0.28, 'wing', { tag: 'barrel' });
slab('wing-r-tip', [
  [0.42, 2.82, 3.55], [-1.35, 3.05, 6.0], [-3.05, 2.95, 6.0], [-2.39, 2.74, 3.55]
], [0, 1, 0], 0.12, 'wing', { tag: 'barrel' });
slab('wing-l-root', [
  [2.15, 2.02, -1.15], [-1.75, 1.94, -1.15], [-2.39, 2.58, -3.55], [0.42, 2.66, -3.55]
], [0, 1, 0], 0.28, 'wing', { tag: 'barrel' });
slab('wing-l-tip', [
  [0.42, 2.82, -3.55], [-2.39, 2.74, -3.55], [-3.05, 2.95, -6.0], [-1.35, 3.05, -6.0]
], [0, 1, 0], 0.12, 'wing', { tag: 'barrel' });
slab('winglet-r', [
  [-1.35, 3.12, 6.0], [-1.85, 3.58, 5.97], [-2.70, 3.58, 5.93], [-3.05, 3.02, 5.93]
], [0, 0, 1], 0.06, 'fin', { tag: 'barrel' });
slab('winglet-l', [
  [-1.35, 3.12, -6.0], [-3.05, 3.02, -5.93], [-2.70, 3.58, -5.93], [-1.85, 3.58, -5.97]
], [0, 0, -1], 0.06, 'fin', { tag: 'barrel' });

// 平尾与垂尾（独立色调）
slab('hstab-r', [
  [-4.12, 3.40, 0.48], [-5.08, 3.60, 2.32], [-5.66, 3.60, 2.32], [-5.02, 3.40, 0.48]
], [0, 1, 0], 0.11, 'hstab', { tag: 'barrel' });
slab('hstab-l', [
  [-4.12, 3.40, -0.48], [-5.02, 3.40, -0.48], [-5.66, 3.60, -2.32], [-5.08, 3.60, -2.32]
], [0, 1, 0], 0.11, 'hstab', { tag: 'barrel' });
slab('vfin', [
  [-4.15, 3.78, 0], [-5.22, 6.12, 0], [-5.70, 6.12, 0], [-5.08, 3.68, 0]
], [0, 0, 1], 0.14, 'fin', { tag: 'barrel' });

/* ---------------- 4. 发动机短舱（位置略高） ---------------- */
[-3.15, 3.15].forEach((z, i) => {
  const tag = i === 0 ? 'r' : 'l';
  loft('nacelle-' + tag, [0, 1.95, z], [
    { x: -0.05, r: 0.46 },
    { x: 0.5, r: 0.64 },
    { x: 1.3, r: 0.75 },
    { x: 2.0, r: 0.74 },
    { x: 2.45, r: 0.66 }
  ], 18, 'nacelle', { tag: 'barrel', roughness: 0.35 });
  // 进气口：深色内壁环 + 内缩风扇盘 + 浅灰唇口，不再用实心黑圆柱
  cyl('intake-lip-' + tag, [2.54, 1.95, z], 0.665, 0.10, 'x', 'nacelle', { sides: 18, capped: false, tag: 'barrel' });
  cyl('intake-ring-' + tag, [2.49, 1.95, z], 0.60, 0.16, 'x', 'dark', { sides: 18, capped: false, tag: 'barrel' });
  cyl('intake-fan-' + tag, [2.47, 1.95, z], 0.54, 0.05, 'x', 'steel', { sides: 18, capped: true, tag: 'barrel' });
  // 整流锥（尖锥，不是黑圆盘）
  cyl('spinner-' + tag, [2.68, 1.95, z], 0.17, 0.32, 'x', 'spinner', { sides: 18, radius2: 0.015, capped: true, tag: 'barrel' });
  // 尾喷口：外罩收口 + 向内缩进的深色喷管内壁
  cyl('exhaust-lip-' + tag, [-0.12, 1.95, z], 0.46, 0.24, 'x', 'metalDark', { sides: 18, capped: false, tag: 'barrel' });
  cyl('exhaust-' + tag, [-0.22, 1.95, z], 0.35, 0.30, 'x', 'dark', { sides: 18, capped: false, tag: 'barrel' });
  cyl('exhaust-core-' + tag, [-0.32, 1.95, z], 0.23, 0.10, 'x', 'seam', { sides: 14, capped: true, tag: 'barrel' });
  box('pylon-' + tag, [0.55, 2.56, z], [1.1, 0.5, 0.2], 'jig');
});

/* ---------------- 5. 起落架：加粗支柱 + 轮毂 ---------------- */
// 前起落架
beam('nose-strut', [3.75, 1.72, 0], [3.75, 0.46, 0], 0.19, 'gear');
cyl('nose-oleo', [3.75, 1.05, 0], 0.13, 0.55, 'y', 'steel');
cyl('nose-wheel-r', [3.75, 0.35, 0.18], 0.35, 0.16, 'z', 'rubber');
cyl('nose-wheel-l', [3.75, 0.35, -0.18], 0.35, 0.16, 'z', 'rubber');
cyl('nose-hub-r', [3.75, 0.35, 0.27], 0.15, 0.06, 'z', 'gear');
cyl('nose-hub-l', [3.75, 0.35, -0.27], 0.15, 0.06, 'z', 'gear');
// 主起落架
[-1.30, 1.30].forEach((z, i) => {
  const tag = i === 0 ? 'r' : 'l';
  const zz = z * 1.14;
  beam('main-strut-' + tag, [0.35, 1.68, z], [0.35, 0.52, zz], 0.24, 'gear');
  cyl('main-oleo-' + tag, [0.35, 1.05, z * 1.07], 0.16, 0.62, 'y', 'steel');
  beam('main-torque-' + tag, [0.54, 1.05, z * 1.07], [0.54, 0.62, z * 1.11], 0.07, 'gear');
  cyl('main-wheel-a-' + tag, [0.35, 0.47, zz - 0.15], 0.47, 0.26, 'z', 'rubber');
  cyl('main-wheel-b-' + tag, [0.35, 0.47, zz + 0.15], 0.47, 0.26, 'z', 'rubber');
  cyl('main-hub-' + tag, [0.35, 0.47, zz + 0.31], 0.18, 0.08, 'z', 'gear');
});

/* ---------------- 6. 装配型架：细杆桁架，不用整块板 ---------------- */
function jigStation(tag, x) {
  const postH = 4.55;
  beam('jig-post-a-' + tag, [x, 0.08, 2.18], [x, postH, 2.18], 0.15, 'jig', { tag: 'jig' });
  beam('jig-post-b-' + tag, [x, 0.08, -2.18], [x, postH, -2.18], 0.15, 'jig', { tag: 'jig' });
  beam('jig-top-' + tag, [x, postH, -2.5], [x, postH, 2.5], 0.17, 'jig', { tag: 'jig' });
  beam('jig-br-a-' + tag, [x, 3.55, 2.18], [x, postH, 0.4], 0.10, 'jig', { tag: 'jig' });
  beam('jig-br-b-' + tag, [x, 3.55, -2.18], [x, postH, -0.4], 0.10, 'jig', { tag: 'jig' });
  beam('jig-out-a-' + tag, [x, 0.05, 3.5], [x, 2.9, 2.18], 0.11, 'jig', { tag: 'jig' });
  beam('jig-out-b-' + tag, [x, 0.05, -3.5], [x, 2.9, -2.18], 0.11, 'jig', { tag: 'jig' });
  box('jig-foot-a-' + tag, [x, 0.06, 3.5], [0.62, 0.12, 0.42], 'steel', { tag: 'jig' });
  box('jig-foot-b-' + tag, [x, 0.06, -3.5], [0.62, 0.12, 0.42], 'steel', { tag: 'jig' });
  beam('jig-arm-a-' + tag, [x, 2.62, 2.18], [x, 2.28, 1.32], 0.12, 'jig', { tag: 'jig' });
  beam('jig-arm-b-' + tag, [x, 2.62, -2.18], [x, 2.28, -1.32], 0.12, 'jig', { tag: 'jig' });
  box('jig-pad-a-' + tag, [x, 2.24, 1.28], [0.34, 0.22, 0.18], 'hazard', { tag: 'jig' });
  box('jig-pad-b-' + tag, [x, 2.24, -1.28], [0.34, 0.22, 0.18], 'hazard', { tag: 'jig' });
  beam('jig-web-a-' + tag, [x, 0.5, 2.18], [x, 2.2, 3.2], 0.08, 'jig', { tag: 'jig' });
  beam('jig-web-b-' + tag, [x, 0.5, -2.18], [x, 2.2, -3.2], 0.08, 'jig', { tag: 'jig' });
}
jigStation('tail', -3.0);
jigStation('nose', 2.95);

beam('cradle-post-a', [0.2, 0.06, 1.95], [0.2, 1.05, 1.95], 0.14, 'jig');
beam('cradle-post-b', [0.2, 0.06, -1.95], [0.2, 1.05, -1.95], 0.14, 'jig');
beam('cradle-beam', [0.2, 1.02, -2.1], [0.2, 1.02, 2.1], 0.16, 'jig');
beam('cradle-arm-a', [0.2, 1.02, 1.95], [0.2, 1.32, 1.35], 0.12, 'jig');
beam('cradle-arm-b', [0.2, 1.02, -1.95], [0.2, 1.32, -1.35], 0.12, 'jig');
box('cradle-pad-a', [0.2, 1.32, 1.30], [0.34, 0.16, 0.20], 'hazard');
box('cradle-pad-b', [0.2, 1.32, -1.30], [0.34, 0.16, 0.20], 'hazard');

beam('warn-pole', [2.95, 4.55, 2.05], [2.95, 4.98, 2.05], 0.06, 'steel');
box('warn-lamp', [2.95, 5.08, 2.05], [0.24, 0.24, 0.24], 'lamp', { anim: 'lamp' });

/* ---------------- 7. 行车（桥式吊车） ---------------- */
beam('crane-rail-a', [-11, 6.55, 3.7], [11, 6.55, 3.7], 0.16, 'steel');
beam('crane-rail-b', [-11, 6.55, -3.7], [11, 6.55, -3.7], 0.16, 'steel');
beam('crane-bridge', [0.9, 6.86, -3.75], [0.9, 6.86, 3.75], 0.32, 'crane', { h: 0.44, anim: 'crane' });
box('crane-end-a', [0.9, 6.80, 3.72], [0.92, 0.44, 0.44], 'jig', { anim: 'crane' });
box('crane-end-b', [0.9, 6.80, -3.72], [0.92, 0.44, 0.44], 'jig', { anim: 'crane' });
box('crane-trolley', [0.9, 6.42, 0.7], [0.82, 0.38, 0.64], 'crane', { anim: 'trolley' });
box('crane-cable', [0.9, 4.90, 0.7], [0.055, 2.7, 0.055], 'dark', { anim: 'cable' });
box('crane-hook', [0.9, 3.46, 0.7], [0.28, 0.32, 0.24], 'steel', { anim: 'cable' });
box('crane-beacon', [1.26, 7.08, 3.4], [0.18, 0.18, 0.18], 'lamp', { anims: ['crane', 'lamp'] });

/* ---------------- 8. 工作台、工程图纸与工具柜 ---------------- */
box('desk-top', [-4.6, 0.86, 3.4], [2.2, 0.09, 0.95], 'wood');
box('desk-leg-a', [-5.58, 0.42, 3.02], [0.09, 0.84, 0.09], 'steel');
box('desk-leg-b', [-3.62, 0.42, 3.02], [0.09, 0.84, 0.09], 'steel');
box('desk-leg-c', [-5.58, 0.42, 3.78], [0.09, 0.84, 0.09], 'steel');
box('desk-leg-d', [-3.62, 0.42, 3.78], [0.09, 0.84, 0.09], 'steel');
box('desk-drawer', [-3.9, 0.64, 3.4], [0.7, 0.34, 0.72], 'jig');
box('desk-drawer-handle', [-3.54, 0.64, 3.4], [0.05, 0.08, 0.34], 'steel');
box('drawing', [-4.55, 0.912, 3.42], [1.22, 0.012, 0.66], 'paper', { tag: 'drawing' });
box('drawing-line-1', [-4.72, 0.920, 3.42], [0.86, 0.004, 0.018], 'dark', { tag: 'drawing' });
box('drawing-line-2', [-4.68, 0.920, 3.30], [0.72, 0.004, 0.014], 'dark', { tag: 'drawing' });
box('drawing-line-3', [-4.74, 0.920, 3.54], [0.58, 0.004, 0.014], 'dark', { tag: 'drawing' });
box('drawing-titleblock', [-4.05, 0.920, 3.58], [0.32, 0.004, 0.2], 'dark', { tag: 'drawing' });
box('desk-scale', [-4.35, 0.925, 3.24], [0.72, 0.008, 0.05], 'steel');
beam('desk-lamp-arm', [-5.42, 0.95, 3.24], [-5.42, 1.52, 3.24], 0.05, 'steel');
cyl('desk-lamp-head', [-5.24, 1.56, 3.26], 0.22, 0.18, 'x', 'jig', { radius2: 0.09, rot: [0, 0, -60] });
cyl('desk-lamp-bulb', [-5.12, 1.48, 3.26], 0.08, 0.08, 'x', 'lamp');
cyl('stool-seat', [-3.35, 0.62, 3.82], 0.24, 0.06, 'y', 'jig');
beam('stool-leg-a', [-3.35, 0.60, 3.82], [-3.5, 0.03, 3.96], 0.045, 'steel');
beam('stool-leg-b', [-3.35, 0.60, 3.82], [-3.2, 0.03, 3.68], 0.045, 'steel');
beam('stool-leg-c', [-3.35, 0.60, 3.82], [-3.2, 0.03, 3.96], 0.045, 'steel');

/* ---------------- 9. 工具车（微动）与备件 ---------------- */
box('cart-body', [4.0, 0.56, 3.5], [1.16, 0.58, 0.68], 'crew', { anim: 'cart' });
box('cart-top', [4.0, 0.88, 3.5], [1.18, 0.05, 0.70], 'steel', { anim: 'cart' });
box('cart-drawer-a', [4.0, 0.70, 3.84], [0.92, 0.14, 0.03], 'jig', { anim: 'cart' });
box('cart-drawer-b', [4.0, 0.50, 3.84], [0.92, 0.14, 0.03], 'jig', { anim: 'cart' });
box('cart-toolbox', [3.72, 1.05, 3.5], [0.5, 0.28, 0.36], 'red', { anim: 'cart' });
beam('cart-handle', [4.58, 0.82, 3.2], [4.58, 1.06, 3.2], 0.05, 'steel', { anim: 'cart' });
beam('cart-handle-top', [4.44, 1.06, 3.2], [4.72, 1.06, 3.2], 0.05, 'steel', { anim: 'cart' });
[[3.52, 3.2], [4.48, 3.2], [3.52, 3.8], [4.48, 3.8]].forEach((p, i) => {
  cyl('cart-wheel-' + i, [p[0], 0.11, p[1]], 0.11, 0.09, 'z', 'dark', { anim: 'cart' });
});
box('parts-rack', [-1.7, 0.5, 4.55], [1.3, 1.0, 0.6], 'jig');
box('parts-bin-a', [-2.05, 1.08, 4.5], [0.42, 0.2, 0.44], 'marking');
box('parts-bin-b', [-1.55, 1.08, 4.5], [0.42, 0.2, 0.44], 'crew');
box('parts-bin-c', [-1.15, 1.08, 4.5], [0.42, 0.2, 0.44], 'red');

/* ---------------- 10. 地面线缆 ---------------- */
function cableRun(id, pts, w) {
  for (let i = 0; i < pts.length - 1; i += 1) {
    beam(id + '-' + i, pts[i], pts[i + 1], w || 0.05, 'dark');
  }
}
cableRun('cable-a', [[-8.4, 0.04, -3.9], [-7.0, 0.04, -3.0], [-6.2, 0.04, -1.2], [-5.2, 0.04, -0.4]]);
cableRun('cable-b', [[2.95, 0.04, 3.5], [3.6, 0.04, 2.4], [3.3, 0.04, 0.6], [2.95, 0.04, -0.4]]);
cableRun('cable-c', [[-4.9, 0.04, 4.0], [-4.2, 0.04, 4.5], [-2.4, 0.04, 4.3]]);
cableRun('cable-d', [[0.9, 6.42, 3.72], [0.9, 6.0, 3.3], [0.9, 5.2, 3.72]]);
cableRun('cable-e', [[7.2, 0.04, 2.0], [6.0, 0.04, 1.6], [5.2, 0.04, 0.4]]);
for (let i = 0; i < 6; i += 1) {
  const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2;
  beam('coil-' + i,
    [-6.6 + Math.cos(a0) * 0.42, 0.04, -4.4 + Math.sin(a0) * 0.42],
    [-6.6 + Math.cos(a1) * 0.42, 0.04, -4.4 + Math.sin(a1) * 0.42], 0.05, 'dark');
}

/* ---------------- 11. AGV（低饱和工业橙，往返） ---------------- */
box('agv-body', [0, 0.34, 4.55], [1.55, 0.26, 0.86], 'agv', { anim: 'agv' });
box('agv-deck', [0, 0.49, 4.55], [1.45, 0.06, 0.78], 'dark', { anim: 'agv' });
box('agv-load', [0, 0.72, 4.55], [0.95, 0.38, 0.62], 'wood', { anim: 'agv' });
box('agv-beacon', [-0.62, 0.56, 4.55], [0.12, 0.1, 0.12], 'lamp', { anims: ['agv', 'lamp'] });
[[-0.52, 4.16], [0.52, 4.16], [-0.52, 4.94], [0.52, 4.94]].forEach((p, i) => {
  cyl('agv-wheel-' + i, [p[0], 0.13, p[1]], 0.13, 0.09, 'z', 'dark', { anim: 'agv' });
});

/* ---------------- 12. 人员（尺度参照，压低饱和度） ---------------- */
export function person(tag, x, z, accent) {
  const b = (id, pos, size, mat) => ({ id: id, kind: 'box', pos: pos, size: size, mat: mat });
  return [
    b('crew-torso-' + tag, [x, 1.12, z], [0.42, 0.62, 0.24], accent || 'crew'),
    b('crew-hip-' + tag, [x, 0.78, z], [0.36, 0.16, 0.22], 'dark'),
    b('crew-leg-a-' + tag, [x - 0.11, 0.38, z], [0.15, 0.76, 0.17], 'crew'),
    b('crew-leg-b-' + tag, [x + 0.11, 0.38, z], [0.15, 0.76, 0.17], 'crew'),
    b('crew-arm-a-' + tag, [x - 0.28, 1.10, z], [0.10, 0.52, 0.12], accent || 'crew'),
    b('crew-arm-b-' + tag, [x + 0.28, 1.10, z], [0.10, 0.52, 0.12], accent || 'crew'),
    b('crew-head-' + tag, [x, 1.60, z], [0.21, 0.24, 0.21], 'skinTone'),
    b('crew-helmet-' + tag, [x, 1.76, z], [0.26, 0.11, 0.26], 'helmet'),
    b('crew-boot-a-' + tag, [x - 0.11, 0.06, z + 0.03], [0.16, 0.12, 0.24], 'dark'),
    b('crew-boot-b-' + tag, [x + 0.11, 0.06, z + 0.03], [0.16, 0.12, 0.24], 'dark')
  ];
}
person('a', 1.95, 1.75, 'crew').forEach(push);
person('b', -5.75, 2.55, 'crew').forEach(push);
person('c', 4.15, 2.45, 'vest').forEach(push);

// 机体部件统一 tag：供序章 3D 静帧按 tag 抽取复用
export const AIRFRAME_TAG = 'barrel';
const AIR_ID_PREFIX = ['barrel', 'fairing', 'wing', 'winglet', 'hstab', 'vfin', 'cockpit', 'windshield', 'sidewin', 'radome-seam', 'pitot', 'nacelle-', 'intake-', 'spinner-', 'pylon-', 'nose-', 'main-'];
parts.forEach((p) => {
  if (AIR_ID_PREFIX.some((k) => p.id === k || p.id.indexOf(k) === 0)) p.tag = AIRFRAME_TAG;
});

/* ---------------- 氛围：光柱、地面光斑/反光、接触阴影 ---------------- */

export const SHOP_SCENE = {
  id: 'prologue-shop',
  title: '总装车间 · 01 工位',
  camera: { pos: [8.4, 5.0, 10.9], target: [0.1, 2.95, -0.1], fov: 34, parallax: 0.022 },

  lights: {
    key: { dir: [-0.42, 0.84, 0.34], color: [1.0, 0.95, 0.88], intensity: 1.08 },
    fill: { dir: [0.78, 0.34, 0.52], color: [0.74, 0.83, 1.0], intensity: 0.38 },
    rim: { dir: [0.14, 0.52, -0.84], color: [0.86, 0.92, 1.0], intensity: 0.50 },
    hemi: { sky: [0.62, 0.68, 0.78], ground: [0.34, 0.32, 0.29], intensity: 0.46 },
    fog: { color: [0.14, 0.16, 0.19], near: 14, far: 40 }
  },

  materials: MATERIALS,
  parts: parts,

  shafts: [
    { id: 'shaft-0', top: [-4.2, 8.02, -1.4], topSize: [2.7, 1.9], bottom: [-3.9, 0.03, -0.8], bottomSize: [5.0, 3.6], color: [0.80, 0.90, 1.0], alpha: 0.33 },
    { id: 'shaft-1', top: [0, 8.02, -1.4], topSize: [2.7, 1.9], bottom: [0.1, 0.03, -0.8], bottomSize: [5.2, 3.8], color: [0.82, 0.91, 1.0], alpha: 0.32 },
    { id: 'shaft-2', top: [4.2, 8.02, -1.4], topSize: [2.7, 1.9], bottom: [4.0, 0.03, -0.8], bottomSize: [4.8, 3.5], color: [0.80, 0.90, 1.0], alpha: 0.31 }
  ],

  pools: [
    { pos: [-4.0, 0.022, -0.7], size: [5.2, 3.8], color: [0.74, 0.85, 1.0], alpha: 0.24 },
    { pos: [0.1, 0.022, -0.7], size: [5.4, 3.9], color: [0.76, 0.86, 1.0], alpha: 0.24 },
    { pos: [4.0, 0.022, -0.7], size: [5.0, 3.7], color: [0.74, 0.85, 1.0], alpha: 0.23 },
    { pos: [-6.0, 0.022, 2.3], size: [3.8, 2.8], color: [1.0, 0.72, 0.40], alpha: 0.14 },
    { pos: [-1.6, 0.022, 1.9], size: [3.6, 2.6], color: [1.0, 0.74, 0.42], alpha: 0.14 },
    { pos: [2.8, 0.022, 2.1], size: [3.6, 2.6], color: [1.0, 0.74, 0.42], alpha: 0.14 },
    { pos: [6.2, 0.022, 2.5], size: [3.6, 2.6], color: [1.0, 0.74, 0.42], alpha: 0.13 },
    { pos: [-4.55, 0.022, 3.42], size: [2.1, 1.6], color: [1.0, 0.74, 0.42], alpha: 0.16 },
    { pos: [-1.0, 0.020, 2.6], size: [16.5, 0.6], color: [0.82, 0.90, 1.0], alpha: 0.07 },
    { pos: [1.8, 0.020, -2.6], size: [14.5, 0.55], color: [0.82, 0.90, 1.0], alpha: 0.06 }
  ],

  shadows: [
    { pos: [0.1, 0.026, 0.0], size: [12.0, 4.2], color: [0.015, 0.018, 0.024], alpha: 0.58 },
    { pos: [0.5, 0.026, 3.9], size: [4.4, 4.6], color: [0.015, 0.018, 0.024], alpha: 0.26 },
    { pos: [0.5, 0.026, -3.9], size: [4.4, 4.6], color: [0.015, 0.018, 0.024], alpha: 0.22 },
    { pos: [-3.0, 0.026, 0.0], size: [1.3, 6.2], color: [0.015, 0.018, 0.024], alpha: 0.34 },
    { pos: [2.95, 0.026, 0.0], size: [1.3, 6.2], color: [0.015, 0.018, 0.024], alpha: 0.34 },
    { pos: [0.2, 0.026, 0.0], size: [1.2, 4.4], color: [0.015, 0.018, 0.024], alpha: 0.30 },
    { pos: [4.0, 0.026, 3.5], size: [1.9, 1.3], color: [0.015, 0.018, 0.024], alpha: 0.46 },
    { pos: [-4.6, 0.026, 3.4], size: [2.8, 1.5], color: [0.015, 0.018, 0.024], alpha: 0.40 },
    { pos: [-1.7, 0.026, 4.55], size: [1.8, 1.0], color: [0.015, 0.018, 0.024], alpha: 0.38 },
    { pos: [1.95, 0.026, 1.75], size: [0.9, 0.8], color: [0.015, 0.018, 0.024], alpha: 0.38 },
    { pos: [-5.75, 0.026, 2.55], size: [0.9, 0.8], color: [0.015, 0.018, 0.024], alpha: 0.36 },
    { pos: [4.15, 0.026, 2.45], size: [0.9, 0.8], color: [0.015, 0.018, 0.024], alpha: 0.36 },
    { pos: [0.0, 0.026, 4.55], size: [4.2, 1.5], color: [0.015, 0.018, 0.024], alpha: 0.30 }
  ],

  particles: {
    count: 80,
    dust: { count: 80, spread: [18, 7.2, 15], size: 2.6, drift: 0.12, color: [0.84, 0.82, 0.76], alpha: 0.42 },
    sparks: { count: 26, origin: [2.92, 3.35, 1.36], color: [1.0, 0.72, 0.28], size: 3.6, alpha: 0.95 },
    steam: { count: 14, origin: [-5.7, 0.25, -2.8], color: [0.84, 0.86, 0.88], size: 10.0, alpha: 0.15 }
  },

  // 像素审计取样点（世界坐标）：上表面 / 侧面 / 地面
  auditProbes: [
    { name: 'fuselageTop', point: [0.4, 4.205, 0.0] },
    { name: 'fuselageSide', point: [0.4, 2.72, 1.50] },
    { name: 'ground', point: [1.0, 0.03, 2.2] },
    { name: 'wingTop', point: [0.0, 3.10, 3.4] }
  ],

  annotations: [
    {
      tag: 'barrel', anchor: [1.15, 3.62, 1.18], title: '机身筒段',
      text: '蒙皮 + 长桁 + 框。段与段对接要控制在半毫米级，否则后面装舱门、装系统全要返工。'
    },
    {
      tag: 'jig', anchor: [2.95, 4.56, 2.1], title: '装配型架',
      text: '型架决定对接精度，也决定产能：一套型架一次只架一段，想提产能就得再做一套，而做一套要几个月。'
    },
    {
      tag: 'drawing', anchor: [-4.55, 0.95, 3.42], title: '工程图纸',
      text: '设计冻结前的图纸只是草案。CDR 之前改一处，工装就要重做一遍——这是老周笔记本上那句话的由来。'
    }
  ]
};
