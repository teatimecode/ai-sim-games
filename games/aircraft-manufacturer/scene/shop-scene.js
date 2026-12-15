/* prologue-shop：总装车间场景描述（纯数据 + 程序化部件生成，无外部图片/依赖）
   坐标：X 向右（机头 +X），Y 向上，Z 朝向观察者。单位约等于米。
   本文件只描述几何、材质、光源、氛围与标注，不读写任何游戏状态。 */

export const MATERIALS = {
  // 机身蒙皮：浅铝，强而窄的高光
  skin: { color: [0.78, 0.80, 0.82], spec: 1.00, shine: 64 },
  // 机翼/尾翼：哑光白
  wing: { color: [0.86, 0.87, 0.85], spec: 0.16, shine: 12 },
  // 工装型架：钢灰，弱高光
  jig: { color: [0.33, 0.37, 0.40], spec: 0.42, shine: 26 },
  // 地面：混凝土，几乎无高光
  floor: { color: [0.42, 0.41, 0.38], spec: 0.04, shine: 4 },
  // 地面标线与警示带
  marking: { color: [0.86, 0.64, 0.10], spec: 0.10, shine: 8 },
  hazard: { color: [0.05, 0.05, 0.05], spec: 0.08, shine: 6 },
  dark: { color: [0.075, 0.085, 0.095], spec: 0.30, shine: 24 },
  steel: { color: [0.48, 0.51, 0.54], spec: 0.56, shine: 40 },
  crane: { color: [0.76, 0.56, 0.10], spec: 0.34, shine: 24 },
  glass: { color: [0.05, 0.08, 0.11], spec: 1.00, shine: 96 },
  wall: { color: [0.22, 0.24, 0.26], spec: 0.07, shine: 6 },
  wood: { color: [0.42, 0.30, 0.18], spec: 0.10, shine: 8 },
  paper: { color: [0.93, 0.92, 0.86], spec: 0.10, shine: 6 },
  // 人员与 AGV：小体量高饱和，作为尺度参照
  agv: { color: [0.90, 0.38, 0.07], spec: 0.46, shine: 30 },
  crew: { color: [0.09, 0.34, 0.54], spec: 0.28, shine: 20 },
  helmet: { color: [0.94, 0.74, 0.08], spec: 0.55, shine: 40 },
  skinTone: { color: [0.72, 0.55, 0.42], spec: 0.12, shine: 10 },
  red: { color: [0.78, 0.15, 0.09], spec: 0.40, shine: 26 },
  // 灯具：自发光
  lamp: { color: [1.00, 0.76, 0.38], spec: 0.70, shine: 48, emissive: 0.85 },
  coolLamp: { color: [0.88, 0.94, 1.00], spec: 0.50, shine: 60, emissive: 0.75 }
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

/* ---------------- 1. 地面、厂房、屋顶与灯光 ---------------- */
box('floor', [0, -0.06, 0], [26, 0.12, 18], 'floor');
for (let x = -12; x <= 12; x += 4) {
  box('floor-seam-' + x, [x, 0.006, 0], [0.05, 0.012, 17], 'floor', { color: [0.30, 0.29, 0.27] });
}

// 后墙 + 压型钢板竖条
box('back-wall', [0, 4.0, -8.0], [26, 8, 0.3], 'wall');
for (let x = -11; x <= 11; x += 1.6) {
  beam('wall-rib-' + x, [x, 0.1, -7.82], [x, 7.9, -7.82], 0.10, 'wall', { color: [0.17, 0.19, 0.21] });
}

// 厂房立柱：后侧五根，前侧两根
[-10, -5, 0, 5, 10].forEach((x) => {
  box('col-back-' + x, [x, 4.1, -4.6], [0.34, 8.2, 0.34], 'wall', { color: [0.30, 0.32, 0.34] });
  box('col-back-foot-' + x, [x, 0.12, -4.6], [0.55, 0.24, 0.55], 'steel');
});
[-10, 10].forEach((x) => {
  box('col-front-' + x, [x, 4.1, 6.2], [0.34, 8.2, 0.34], 'wall', { color: [0.30, 0.32, 0.34] });
});

// 屋顶横向桁架与纵向檩条
[-10, -5, 0, 5, 10].forEach((x) => {
  beam('roof-truss-' + x, [x, 7.7, -7.4], [x, 7.7, 6.2], 0.22, 'jig');
  beam('roof-diag-a-' + x, [x, 7.7, -4.6], [x, 6.9, -2.6], 0.10, 'jig');
  beam('roof-diag-b-' + x, [x, 7.7, -2.6], [x, 6.9, -0.6], 0.10, 'jig');
  beam('roof-diag-c-' + x, [x, 7.7, 1.4], [x, 6.9, 3.4], 0.10, 'jig');
});
[-7.4, -4.6, -1.8, 1.0, 3.8, 6.2].forEach((z) => {
  beam('purlin-' + z, [-12.5, 7.9, z], [12.5, 7.9, z], 0.14, 'jig');
});

// 天窗：冷白发光板 + 边框
[-4.2, 0, 4.2].forEach((x, i) => {
  box('skylight-' + i, [x, 7.86, -1.4], [2.6, 0.06, 1.5], 'coolLamp');
  box('skylight-frame-a-' + i, [x, 7.80, -2.22], [2.8, 0.08, 0.12], 'jig');
  box('skylight-frame-b-' + i, [x, 7.80, -0.58], [2.8, 0.08, 0.12], 'jig');
});

// 工业吊灯：暖白，锥形灯罩 + 发光灯泡 + 吊杆
[[-6.0, 2.2], [-1.6, 1.8], [2.8, 2.0], [6.2, 2.4]].forEach((p, i) => {
  const x = p[0], z = p[1];
  beam('lamp-rod-' + i, [x, 7.7, z], [x, 6.35, z], 0.04, 'dark');
  cyl('lamp-shade-' + i, [x, 6.28, z], 0.58, 0.34, 'y', 'jig', { radius2: 0.16, rot: [180, 0, 0] });
  cyl('lamp-bulb-' + i, [x, 6.12, z], 0.13, 0.10, 'y', 'lamp');
});

/* ---------------- 2. 地面轨道、安全线与警示带 ---------------- */
// 装配轨道：两根钢轨 + 轨枕
for (let x = -9; x <= 9; x += 1.2) {
  beam('sleeper-' + x.toFixed(1), [x, 0.02, -1.5], [x, 0.02, 1.5], 0.14, 'floor', { h: 0.045, color: [0.27, 0.26, 0.24] });
}
beam('rail-a', [-9.5, 0.07, 1.35], [9.5, 0.07, 1.35], 0.09, 'steel', { h: 0.12 });
beam('rail-b', [-9.5, 0.07, -1.35], [9.5, 0.07, -1.35], 0.09, 'steel', { h: 0.12 });

// 黄色安全线：作业区四边 + AGV 通道虚线
box('safe-front', [0, 0.012, 2.85], [17, 0.014, 0.12], 'marking');
box('safe-back', [0, 0.012, -2.85], [17, 0.014, 0.12], 'marking');
box('safe-left', [-6.9, 0.012, 0], [0.12, 0.014, 5.7], 'marking');
box('safe-right', [6.9, 0.012, 0], [0.12, 0.014, 5.7], 'marking');
for (let x = -7; x <= 7; x += 1.4) {
  box('agv-dash-' + x.toFixed(1), [x, 0.012, 5.35], [0.7, 0.014, 0.10], 'marking');
}

// 黄黑警示带：AGV 通道一侧
for (let i = 0; i < 18; i += 1) {
  const x = -4.25 + i * 0.5;
  box('hazard-' + i, [x, 0.013, 4.0], [0.48, 0.014, 0.34], i % 2 ? 'marking' : 'hazard');
}

/* ---------------- 3. 机身：多段放样 ---------------- */
loft('barrel', [0, 2.7, 0], [
  { x: -5.6, r: 0.40 },
  { x: -4.9, r: 0.78 },
  { x: -3.9, r: 1.16 },
  { x: -2.8, r: 1.40 },
  { x: -1.0, r: 1.50 },
  { x: 1.7, r: 1.50 },
  { x: 2.9, r: 1.42 },
  { x: 3.7, r: 1.14 },
  { x: 4.4, r: 0.76 },
  { x: 5.05, r: 0.34 }
], 20, 'skin', { tag: 'barrel' });

// 翼身整流罩：扁平椭球放样
loft('fairing', [0, 1.66, 0], [
  { x: -2.4, r: 0.42 },
  { x: -1.7, r: 0.92 },
  { x: -0.2, r: 1.12 },
  { x: 1.2, r: 0.98 },
  { x: 2.2, r: 0.5 }
], 16, 'wing', { sy: 0.36, sz: 0.92, tag: 'barrel' });

// 驾驶舱风挡（深色玻璃，贴在机头两侧与顶部）
slab('cockpit-win-r', [
  [3.72, 3.28, 0.68], [4.42, 3.12, 0.44], [4.42, 3.52, 0.42], [3.72, 3.72, 0.66]
], [0, 0, 1], 0.045, 'glass');
slab('cockpit-win-l', [
  [3.72, 3.28, -0.68], [3.72, 3.72, -0.66], [4.42, 3.52, -0.42], [4.42, 3.12, -0.44]
], [0, 0, -1], 0.045, 'glass');
slab('cockpit-roof', [
  [3.82, 3.86, -0.34], [4.46, 3.52, -0.28], [4.46, 3.52, 0.28], [3.82, 3.86, 0.34]
], [0, 1, 0], 0.04, 'glass');
// 空速管
beam('pitot', [5.05, 2.66, 0], [5.62, 2.66, 0], 0.035, 'steel');

// 机翼：后掠 + 上反，带翼梢小翼
slab('wing-r', [
  [1.92, 2.10, 1.15], [-1.28, 3.04, 6.30], [-2.86, 3.04, 6.30], [-1.52, 2.10, 1.15]
], [0, 1, 0], 0.22, 'wing', { tag: 'barrel' });
slab('wing-l', [
  [1.92, 2.10, -1.15], [-1.52, 2.10, -1.15], [-2.86, 3.04, -6.30], [-1.28, 3.04, -6.30]
], [0, 1, 0], 0.22, 'wing', { tag: 'barrel' });
slab('winglet-r', [
  [-1.28, 3.20, 6.30], [-1.86, 3.92, 6.28], [-2.62, 3.92, 6.24], [-2.86, 3.20, 6.24]
], [0, 0, 1], 0.05, 'wing', { tag: 'barrel' });
slab('winglet-l', [
  [-1.28, 3.20, -6.30], [-2.86, 3.20, -6.24], [-2.62, 3.92, -6.24], [-1.86, 3.92, -6.28]
], [0, 0, -1], 0.05, 'wing', { tag: 'barrel' });

// 平尾与垂尾
slab('hstab-r', [
  [-4.12, 3.36, 0.48], [-5.08, 3.54, 2.22], [-5.62, 3.54, 2.22], [-5.02, 3.36, 0.48]
], [0, 1, 0], 0.10, 'wing', { tag: 'barrel' });
slab('hstab-l', [
  [-4.12, 3.36, -0.48], [-5.02, 3.36, -0.48], [-5.62, 3.54, -2.22], [-5.08, 3.54, -2.22]
], [0, 1, 0], 0.10, 'wing', { tag: 'barrel' });
slab('vfin', [
  [-4.15, 3.82, 0], [-5.22, 6.02, 0], [-5.66, 6.02, 0], [-5.08, 3.72, 0]
], [0, 0, 1], 0.13, 'wing', { tag: 'barrel' });

/* ---------------- 4. 发动机短舱（含深色进气口） ---------------- */
[-3.0, 3.0].forEach((z, i) => {
  const tag = i === 0 ? 'r' : 'l';
  loft('nacelle-' + tag, [0, 1.78, z], [
    { x: -0.05, r: 0.44 },
    { x: 0.5, r: 0.62 },
    { x: 1.3, r: 0.72 },
    { x: 2.0, r: 0.70 },
    { x: 2.42, r: 0.62 }
  ], 14, 'wing', { tag: 'barrel' });
  cyl('intake-ring-' + tag, [2.46, 1.78, z], 0.60, 0.14, 'x', 'dark', { tag: 'barrel' });
  cyl('intake-fan-' + tag, [2.40, 1.78, z], 0.50, 0.06, 'x', 'dark', { capped: true });
  cyl('spinner-' + tag, [2.54, 1.78, z], 0.14, 0.20, 'x', 'steel', { radius2: 0.03 });
  box('pylon-' + tag, [1.15, 2.42, z], [1.0, 0.52, 0.16], 'jig');
});

/* ---------------- 5. 起落架 ---------------- */
// 前起落架
beam('nose-strut', [3.55, 1.62, 0], [3.55, 0.42, 0], 0.10, 'steel');
cyl('nose-wheel-r', [3.55, 0.34, 0.15], 0.32, 0.14, 'z', 'dark');
cyl('nose-wheel-l', [3.55, 0.34, -0.15], 0.32, 0.14, 'z', 'dark');
cyl('nose-hub', [3.55, 0.34, 0.24], 0.10, 0.06, 'z', 'steel');
// 主起落架
[-1.28, 1.28].forEach((z, i) => {
  const tag = i === 0 ? 'r' : 'l';
  beam('main-strut-' + tag, [0.25, 1.58, z], [0.25, 0.48, z * 1.06], 0.14, 'steel');
  cyl('main-wheel-a-' + tag, [0.25, 0.44, z * 1.10 - 0.13], 0.44, 0.22, 'z', 'dark');
  cyl('main-wheel-b-' + tag, [0.25, 0.44, z * 1.10 + 0.13], 0.44, 0.22, 'z', 'dark');
  cyl('main-hub-' + tag, [0.25, 0.44, z * 1.10 + 0.28], 0.14, 0.06, 'z', 'steel');
});

/* ---------------- 6. 装配型架：细杆桁架，不用整块板 ---------------- */
function jigStation(tag, x) {
  const postH = 4.55;
  // 两侧立柱
  beam('jig-post-a-' + tag, [x, 0.08, 2.18], [x, postH, 2.18], 0.15, 'jig', { tag: 'jig' });
  beam('jig-post-b-' + tag, [x, 0.08, -2.18], [x, postH, -2.18], 0.15, 'jig', { tag: 'jig' });
  // 顶部横梁
  beam('jig-top-' + tag, [x, postH, -2.5], [x, postH, 2.5], 0.17, 'jig', { tag: 'jig' });
  // 顶部斜撑
  beam('jig-br-a-' + tag, [x, 3.55, 2.18], [x, postH, 0.4], 0.10, 'jig', { tag: 'jig' });
  beam('jig-br-b-' + tag, [x, 3.55, -2.18], [x, postH, -0.4], 0.10, 'jig', { tag: 'jig' });
  // 侧向支撑（落地斜撑 + 底脚）
  beam('jig-out-a-' + tag, [x, 0.05, 3.5], [x, 2.9, 2.18], 0.11, 'jig', { tag: 'jig' });
  beam('jig-out-b-' + tag, [x, 0.05, -3.5], [x, 2.9, -2.18], 0.11, 'jig', { tag: 'jig' });
  box('jig-foot-a-' + tag, [x, 0.06, 3.5], [0.62, 0.12, 0.42], 'steel', { tag: 'jig' });
  box('jig-foot-b-' + tag, [x, 0.06, -3.5], [0.62, 0.12, 0.42], 'steel', { tag: 'jig' });
  // 抱臂（托住机身侧下方）
  beam('jig-arm-a-' + tag, [x, 2.62, 2.18], [x, 2.28, 1.32], 0.12, 'jig', { tag: 'jig' });
  beam('jig-arm-b-' + tag, [x, 2.62, -2.18], [x, 2.28, -1.32], 0.12, 'jig', { tag: 'jig' });
  box('jig-pad-a-' + tag, [x, 2.24, 1.28], [0.34, 0.22, 0.18], 'hazard', { tag: 'jig' });
  box('jig-pad-b-' + tag, [x, 2.24, -1.28], [0.34, 0.22, 0.18], 'hazard', { tag: 'jig' });
  // 竖向斜撑（桁架感）
  beam('jig-web-a-' + tag, [x, 0.5, 2.18], [x, 2.2, 3.2], 0.08, 'jig', { tag: 'jig' });
  beam('jig-web-b-' + tag, [x, 0.5, -2.18], [x, 2.2, -3.2], 0.08, 'jig', { tag: 'jig' });
}
jigStation('tail', -3.0);
jigStation('nose', 2.95);

// 中央托架（机翼下方，矮架）
beam('cradle-post-a', [0.2, 0.06, 1.95], [0.2, 1.05, 1.95], 0.14, 'jig');
beam('cradle-post-b', [0.2, 0.06, -1.95], [0.2, 1.05, -1.95], 0.14, 'jig');
beam('cradle-beam', [0.2, 1.02, -2.1], [0.2, 1.02, 2.1], 0.16, 'jig');
beam('cradle-arm-a', [0.2, 1.02, 1.95], [0.2, 1.32, 1.35], 0.12, 'jig');
beam('cradle-arm-b', [0.2, 1.02, -1.95], [0.2, 1.32, -1.35], 0.12, 'jig');
box('cradle-pad-a', [0.2, 1.32, 1.30], [0.34, 0.16, 0.20], 'hazard');
box('cradle-pad-b', [0.2, 1.32, -1.30], [0.34, 0.16, 0.20], 'hazard');

// 型架顶部警示灯（呼吸）
beam('warn-pole', [2.95, 4.55, 2.05], [2.95, 4.98, 2.05], 0.06, 'steel');
box('warn-lamp', [2.95, 5.08, 2.05], [0.24, 0.24, 0.24], 'lamp', { anim: 'lamp' });

/* ---------------- 7. 行车（桥式吊车） ---------------- */
beam('crane-rail-a', [-11, 6.55, 3.7], [11, 6.55, 3.7], 0.16, 'steel');
beam('crane-rail-b', [-11, 6.55, -3.7], [11, 6.55, -3.7], 0.16, 'steel');
// 桥架沿 X 平移，小车沿 Z 平移，缆绳跟小车
beam('crane-bridge', [0.9, 6.78, -3.75], [0.9, 6.78, 3.75], 0.32, 'crane', { h: 0.42, anim: 'crane' });
box('crane-end-a', [0.9, 6.72, 3.72], [0.9, 0.44, 0.42], 'jig', { anim: 'crane' });
box('crane-end-b', [0.9, 6.72, -3.72], [0.9, 0.44, 0.42], 'jig', { anim: 'crane' });
box('crane-trolley', [0.9, 6.36, 0.7], [0.78, 0.36, 0.62], 'crane', { anim: 'trolley' });
box('crane-cable', [0.9, 4.85, 0.7], [0.055, 2.7, 0.055], 'dark', { anim: 'cable' });
box('crane-hook', [0.9, 3.42, 0.7], [0.26, 0.3, 0.22], 'steel', { anim: 'cable' });
box('crane-beacon', [1.24, 6.98, 3.4], [0.18, 0.18, 0.18], 'lamp', { anims: ['crane', 'lamp'] });

/* ---------------- 8. 工作台、工程图纸与工具柜 ---------------- */
box('desk-top', [-4.6, 0.86, 3.4], [2.2, 0.09, 0.95], 'wood');
box('desk-leg-a', [-5.58, 0.42, 3.02], [0.09, 0.84, 0.09], 'steel');
box('desk-leg-b', [-3.62, 0.42, 3.02], [0.09, 0.84, 0.09], 'steel');
box('desk-leg-c', [-5.58, 0.42, 3.78], [0.09, 0.84, 0.09], 'steel');
box('desk-leg-d', [-3.62, 0.42, 3.78], [0.09, 0.84, 0.09], 'steel');
box('desk-drawer', [-3.9, 0.64, 3.4], [0.7, 0.34, 0.72], 'jig');
box('desk-drawer-handle', [-3.54, 0.64, 3.4], [0.05, 0.08, 0.34], 'steel');
// 图纸本体 + 图框与线条
box('drawing', [-4.55, 0.912, 3.42], [1.22, 0.012, 0.66], 'paper', { tag: 'drawing' });
box('drawing-line-1', [-4.72, 0.920, 3.42], [0.86, 0.004, 0.018], 'dark', { tag: 'drawing' });
box('drawing-line-2', [-4.68, 0.920, 3.30], [0.72, 0.004, 0.014], 'dark', { tag: 'drawing' });
box('drawing-line-3', [-4.74, 0.920, 3.54], [0.58, 0.004, 0.014], 'dark', { tag: 'drawing' });
box('drawing-titleblock', [-4.05, 0.920, 3.58], [0.32, 0.004, 0.2], 'dark', { tag: 'drawing' });
box('desk-scale', [-4.35, 0.925, 3.24], [0.72, 0.008, 0.05], 'steel');
// 台灯（暖光作业点）
beam('desk-lamp-arm', [-5.42, 0.95, 3.24], [-5.42, 1.52, 3.24], 0.05, 'steel');
cyl('desk-lamp-head', [-5.24, 1.56, 3.26], 0.22, 0.18, 'x', 'jig', { radius2: 0.09, rot: [0, 0, -60] });
cyl('desk-lamp-bulb', [-5.12, 1.48, 3.26], 0.08, 0.08, 'x', 'lamp');
// 圆凳
cyl('stool-seat', [-3.35, 0.62, 3.82], 0.24, 0.06, 'y', 'jig');
beam('stool-leg-a', [-3.35, 0.60, 3.82], [-3.5, 0.03, 3.96], 0.045, 'steel');
beam('stool-leg-b', [-3.35, 0.60, 3.82], [-3.2, 0.03, 3.68], 0.045, 'steel');
beam('stool-leg-c', [-3.35, 0.60, 3.82], [-3.2, 0.03, 3.96], 0.045, 'steel');

/* ---------------- 9. 工具车（微动）与备件 ---------------- */
// 移动工具车：贴地微摆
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
// 固定备件架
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
cableRun('cable-d', [[0.9, 6.34, 3.72], [0.9, 6.0, 3.3], [0.9, 5.2, 3.72]]);
cableRun('cable-e', [[6.9, 0.04, 2.0], [5.9, 0.04, 1.6], [5.2, 0.04, 0.4]]);
// 地面线圈
for (let i = 0; i < 6; i += 1) {
  const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2;
  beam('coil-' + i,
    [-6.6 + Math.cos(a0) * 0.42, 0.04, -4.4 + Math.sin(a0) * 0.42],
    [-6.6 + Math.cos(a1) * 0.42, 0.04, -4.4 + Math.sin(a1) * 0.42], 0.05, 'dark');
}

/* ---------------- 11. AGV（橙黄，往返） ---------------- */
box('agv-body', [0, 0.34, 4.55], [1.55, 0.26, 0.86], 'agv', { anim: 'agv' });
box('agv-deck', [0, 0.49, 4.55], [1.45, 0.06, 0.78], 'dark', { anim: 'agv' });
box('agv-load', [0, 0.72, 4.55], [0.95, 0.38, 0.62], 'wood', { anim: 'agv' });
box('agv-beacon', [-0.62, 0.56, 4.55], [0.12, 0.1, 0.12], 'lamp', { anims: ['agv', 'lamp'] });
[[-0.52, 4.16], [0.52, 4.16], [-0.52, 4.94], [0.52, 4.94]].forEach((p, i) => {
  cyl('agv-wheel-' + i, [p[0], 0.13, p[1]], 0.13, 0.09, 'z', 'dark', { anim: 'agv' });
});

/* ---------------- 12. 人员（尺度参照） ---------------- */
function person(tag, x, z, accent) {
  box('crew-torso-' + tag, [x, 1.12, z], [0.42, 0.62, 0.24], accent || 'crew');
  box('crew-hip-' + tag, [x, 0.78, z], [0.36, 0.16, 0.22], 'dark');
  box('crew-leg-a-' + tag, [x - 0.11, 0.38, z], [0.15, 0.76, 0.17], 'crew');
  box('crew-leg-b-' + tag, [x + 0.11, 0.38, z], [0.15, 0.76, 0.17], 'crew');
  box('crew-arm-a-' + tag, [x - 0.28, 1.10, z], [0.10, 0.52, 0.12], accent || 'crew');
  box('crew-arm-b-' + tag, [x + 0.28, 1.10, z], [0.10, 0.52, 0.12], accent || 'crew');
  box('crew-head-' + tag, [x, 1.60, z], [0.21, 0.24, 0.21], 'skinTone');
  box('crew-helmet-' + tag, [x, 1.76, z], [0.26, 0.11, 0.26], 'helmet');
  box('crew-boot-a-' + tag, [x - 0.11, 0.06, z + 0.03], [0.16, 0.12, 0.24], 'dark');
  box('crew-boot-b-' + tag, [x + 0.11, 0.06, z + 0.03], [0.16, 0.12, 0.24], 'dark');
}
person('a', 1.95, 1.75, 'crew');
person('b', -5.75, 2.55, 'crew');
person('c', 4.15, 2.45, 'red');

/* ---------------- 氛围：光柱、地面光斑/反光、接触阴影 ---------------- */

export const SHOP_SCENE = {
  id: 'prologue-shop',
  title: '总装车间 · 01 工位',
  camera: { pos: [11.8, 6.8, 14.8], target: [0, 3.0, 0.0], fov: 31, parallax: 0.03 },

  lights: {
    key: { dir: [-0.42, 0.84, 0.34], color: [1.0, 0.95, 0.86], intensity: 0.95 },
    fill: { dir: [0.78, 0.34, 0.52], color: [0.68, 0.80, 1.0], intensity: 0.30 },
    rim: { dir: [0.14, 0.52, -0.84], color: [0.84, 0.91, 1.0], intensity: 0.46 },
    hemi: { sky: [0.52, 0.60, 0.72], ground: [0.24, 0.21, 0.18], intensity: 0.30 },
    fog: { color: [0.075, 0.09, 0.11], near: 13, far: 36 }
  },

  materials: MATERIALS,
  parts: parts,

  shafts: [
    { id: 'shaft-0', top: [-4.2, 7.80, -1.4], topSize: [2.4, 1.4], bottom: [-3.9, 0.02, -0.9], bottomSize: [4.4, 2.9], color: [0.78, 0.88, 1.0], alpha: 0.13 },
    { id: 'shaft-1', top: [0, 7.80, -1.4], topSize: [2.4, 1.4], bottom: [0.1, 0.02, -0.9], bottomSize: [4.6, 3.0], color: [0.80, 0.89, 1.0], alpha: 0.12 },
    { id: 'shaft-2', top: [4.2, 7.80, -1.4], topSize: [2.4, 1.4], bottom: [4.0, 0.02, -0.9], bottomSize: [4.2, 2.8], color: [0.78, 0.88, 1.0], alpha: 0.12 }
  ],

  pools: [
    { pos: [-4.0, 0.021, -0.9], size: [4.6, 3.0], color: [0.74, 0.84, 1.0], alpha: 0.19 },
    { pos: [0.1, 0.021, -0.9], size: [4.8, 3.1], color: [0.76, 0.86, 1.0], alpha: 0.18 },
    { pos: [4.0, 0.021, -0.9], size: [4.4, 2.9], color: [0.74, 0.84, 1.0], alpha: 0.18 },
    { pos: [-6.0, 0.021, 2.2], size: [3.4, 2.6], color: [1.0, 0.70, 0.34], alpha: 0.16 },
    { pos: [-1.6, 0.021, 1.8], size: [3.2, 2.4], color: [1.0, 0.72, 0.38], alpha: 0.15 },
    { pos: [2.8, 0.021, 2.0], size: [3.2, 2.4], color: [1.0, 0.72, 0.38], alpha: 0.15 },
    { pos: [6.2, 0.021, 2.4], size: [3.2, 2.4], color: [1.0, 0.72, 0.38], alpha: 0.14 },
    { pos: [-4.55, 0.021, 3.42], size: [1.9, 1.4], color: [1.0, 0.74, 0.40], alpha: 0.24 },
    { pos: [-1.0, 0.019, 2.55], size: [15.5, 0.55], color: [0.82, 0.90, 1.0], alpha: 0.10 },
    { pos: [1.6, 0.019, -2.55], size: [13.5, 0.5], color: [0.82, 0.90, 1.0], alpha: 0.08 }
  ],

  shadows: [
    { pos: [0.1, 0.024, 0.0], size: [10.6, 3.4], color: [0.015, 0.018, 0.024], alpha: 0.46 },
    { pos: [-3.0, 0.024, 0.0], size: [1.1, 5.2], color: [0.015, 0.018, 0.024], alpha: 0.32 },
    { pos: [2.95, 0.024, 0.0], size: [1.0, 5.2], color: [0.015, 0.018, 0.024], alpha: 0.30 },
    { pos: [0.2, 0.024, 0.0], size: [1.0, 4.2], color: [0.015, 0.018, 0.024], alpha: 0.24 },
    { pos: [4.0, 0.024, 3.5], size: [1.7, 1.1], color: [0.015, 0.018, 0.024], alpha: 0.34 },
    { pos: [-4.6, 0.024, 3.4], size: [2.6, 1.35], color: [0.015, 0.018, 0.024], alpha: 0.30 },
    { pos: [-1.7, 0.024, 4.55], size: [1.7, 0.95], color: [0.015, 0.018, 0.024], alpha: 0.30 },
    { pos: [1.95, 0.024, 1.75], size: [0.8, 0.7], color: [0.015, 0.018, 0.024], alpha: 0.32 },
    { pos: [-5.75, 0.024, 2.55], size: [0.8, 0.7], color: [0.015, 0.018, 0.024], alpha: 0.30 },
    { pos: [4.15, 0.024, 2.45], size: [0.8, 0.7], color: [0.015, 0.018, 0.024], alpha: 0.30 }
  ],

  particles: {
    count: 80,
    dust: { count: 80, spread: [18, 7.2, 15], size: 2.6, drift: 0.12, color: [0.82, 0.80, 0.74], alpha: 0.42 },
    sparks: { count: 26, origin: [2.92, 3.35, 1.36], color: [1.0, 0.72, 0.28], size: 3.6, alpha: 0.95 },
    steam: { count: 14, origin: [-5.7, 0.25, -2.8], color: [0.80, 0.83, 0.86], size: 10.0, alpha: 0.15 }
  },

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
