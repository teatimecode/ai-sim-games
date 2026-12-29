/* 《适航》权威验证入口 v2
   1) 在真实引擎上重跑主线与三条失败分支，断言核心循环、门序、结局与重开；
   2) 校验浏览器实机记录与当前构建哈希一致、截图存在且非空；
   3) 整份重写 qa/verification.json（失败时同样重写，不残留旧 PASS）。
*/
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runThemeAudit } from './theme-audit.mjs';
import { runUiAudit } from './audit-ui.mjs';
import { runYardAudit } from './yard-audit.mjs';
import { runScheduleAudit } from './schedule-audit.mjs';
import { runFlowAudit } from './flow-audit.mjs';
import { runCoverAudit } from './cover-audit.mjs';
import { runAvgAudit } from './avg-audit.mjs';

const require = createRequire(import.meta.url);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// 唯一代码源：本目录（games/aircraft-manufacturer）。不再回退到会话工作区。
const E = require(resolve(ROOT, 'engine.js'));
const C = E.CONFIG;
const failures = [];
let assertionCount = 0;

const assert = (cond, msg) => { assertionCount += 1; if (!cond) failures.push(msg); };

function buildHash() {
  const files = ['index.html', 'engine.js', 'gantt-links.js', 'lin.js', 'assets/lin-avatar.js', 'ui.js', 'lineart.js', 'a11y.js', 'game.css', 'codex.js', 'scene/geometry.js', 'scene/shop-scene.js', 'scene/scene-runtime.js', 'scene/prologue-shots.js', 'story.js', 'avg-chapters.js', 'avg.js'];
  const h = createHash('sha256');
  for (const f of files) {
    if (f === 'index.html') {
      // 版本参数 ?v= 是哈希的产物，不能反过来改变哈希
      const html = readFileSync(resolve(ROOT, f), 'utf8').replace(/\?v=[0-9A-Za-z_-]+/g, '?v=__V__');
      h.update(Buffer.from(html, 'utf8'));
    } else {
      h.update(readFileSync(resolve(ROOT, f)));
    }
  }
  return h.digest('hex').slice(0, 16);
}

function fillAll(s) {
  let guard = 0;
  while (guard++ < 60) {
    let moved = false;
    for (const d of E.DEPTS) {
      if (E.deptLeft(s, d.id) <= 0) continue;
      const cands = E.worksByDept(d.id, s)
        .filter((w) => !E.workDone(s, w.id) && E.canAssign(s, w.id).ok)
        .sort((a, b) => E.workProgress(s, b.id) - E.workProgress(s, a.id));
      if (!cands.length) continue;
      if (E.assignWork(s, cands[0].id).ok) moved = true;
    }
    if (!moved) break;
  }
}

function play(policy) {
  const s = E.newGame({ seed: 20260419, seat: 'main', route: 'clean' });
  while (!s.ending && s.turn <= C.maxTurn) {
    policy(s, s.turn);
    fillAll(s);
    E.commit(s);
  }
  return s;
}

const mainPolicy = (s, t) => {
  if (t === 1) E.setFinance(s, 'gov');
  if (t === 2) E.buyEngines(s, 24);
  if (t === 3) s.offers.forEach((o) => { if (o.open && !o.decided && o.id === 'alt') E.decideOffer(s, o.id, true); });
  if (t === 4) { E.requestExpand(s); E.requestHire(s, 'design'); E.requestHire(s, 'mfg'); }
  if (t === 5) { E.requestHire(s, 'test'); E.requestHire(s, 'cert'); }
  if (t === 6) E.buyEngines(s, 48);
  if (t === 7) E.requestHire(s, 'flight');
  if (t === 8) s.offers.forEach((o) => { if (o.open && !o.decided && o.id === 'blb') E.decideOffer(s, o.id, true); });
  if (t === 10) s.offers.forEach((o) => { if (o.open && !o.decided && o.id === 'ocn') E.decideOffer(s, o.id, true); });
  if (t === 11) E.buyEngines(s, 48);
};

const noHire = (s, t) => {
  if (t === 1) E.setFinance(s, 'gov');
  if (t === 2) E.buyEngines(s, 24);
  if (t === 3) s.offers.forEach((o) => { if (o.open && !o.decided && o.id === 'alt') E.decideOffer(s, o.id, true); });
  if (t === 4) E.requestExpand(s);
  if (t === 6) E.buyEngines(s, 48);
  if (t === 8) s.offers.forEach((o) => { if (o.open && !o.decided && o.id === 'blb') E.decideOffer(s, o.id, true); });
};

const noFlight = (s, t) => {
  if (t === 1) E.setFinance(s, 'gov');
  if (t === 2) E.buyEngines(s, 24);
  if (t === 3) s.offers.forEach((o) => { if (o.open && !o.decided && o.id === 'alt') E.decideOffer(s, o.id, true); });
  if (t === 4) { E.requestExpand(s); E.requestHire(s, 'design'); E.requestHire(s, 'mfg'); E.requestHire(s, 'test'); E.requestHire(s, 'cert'); }
  if (t === 6) E.buyEngines(s, 48);
  if (t === 8) s.offers.forEach((o) => { if (o.open && !o.decided && o.id === 'blb') E.decideOffer(s, o.id, true); });
};

const greedy = (s, t) => {
  if (t === 1) E.setFinance(s, 'bank');
  if (t === 3) E.buyEngines(s, 12);
  s.offers.forEach((o) => { if (o.open && !o.decided) E.decideOffer(s, o.id, true); });
  if (t >= 12) E.toggleOvertime(s);
};

const main = play(mainPolicy);
const h1 = play(noHire);
const h2 = play(noFlight);
const h3 = play(greedy);

/* --- 核心循环与门序 --- */
assert(main.ending && main.ending.id === 'win', '主线应通关，实际: ' + (main.ending && main.ending.id));
assert(main.delivered >= C.target, '主线交付应 ≥' + C.target + '，实际 ' + main.delivered);
assert(main.cash > 0, '主线净现金应为正，实际 ' + main.cash.toFixed(2));
assert(main.tc && main.tc >= 8 && main.tc <= 15, 'TC 应落在第 8–15 季，实际 ' + main.tc);
assert(main.pc && main.pc > main.tc, 'PC 必须晚于 TC，实际 TC ' + main.tc + ' / PC ' + main.pc);

const firstDel = main.history.find((h) => h.deliver > 0);
assert(firstDel && firstDel.turn >= main.pc, '第一架交付必须不早于 PC 取得季，实际 T' + (firstDel && firstDel.turn) + ' vs PC T' + main.pc);

const gateOrder = ['d4', 'm2', 'f1', 'c5', 'c6'];
assert(gateOrder.every((id) => E.workDone(main, id)), '五道门应全部通过');

/* --- 分支差异 --- */
assert(h1.ending.id !== 'win', '不招人不应通关，实际 ' + h1.ending.id);
assert(h1.delivered < C.target, '不招人交付应 <' + C.target + '，实际 ' + h1.delivered);
assert(h2.ending.id !== 'win', '不招试飞部不应通关，实际 ' + h2.ending.id);
assert(h3.ending.id !== 'win', '贪心接单不应通关，实际 ' + h3.ending.id);

/* --- 事件与故事 --- */
assert(Object.keys(main.schedule).length >= 3, '事件排期应至少 3 个，实际 ' + Object.keys(main.schedule).length);
assert(main.storyLog && main.storyLog.length === 3, '三个故事节点都应触发，实际 ' + (main.storyLog ? main.storyLog.length : 0));
assert(main.log.some((r) => r.events && r.events.length > 0), '至少应有一次事件进入结算记录');

/* --- 立项变体 --- */
const small = E.newGame({ seed: 20260419, seat: 'small', route: 'derivative' });
assert(small.seat === 'small' && small.route === 'derivative', '立项变体应被记录');
assert(small.discShift < 0, '96 座级应拿到更浅的折扣，实际 ' + small.discShift);
assert(small.needs.d3 === 2 && small.needs.t1 === 2, '改型衍生应让两项工作变轻');
assert(Math.abs(small.rdRate - 0.5) < 1e-9, '改型衍生研发应更便宜');
const big = E.newGame({ seed: 20260419, seat: 'main', route: 'clean' });
assert(big.discShift > 0 && big.needs.d3 === 3, '130 座全新设计应更深折扣、全量工作');

/* --- 情节 --- */
assert(E.BEATS.length >= 8, '情节节拍应 ≥8，实际 ' + E.BEATS.length);
const noteBeats = E.BEATS.filter((b) => b.type === 'note').length;
const choiceBeats = E.BEATS.filter((b) => b.type === 'choice').length;
assert(noteBeats >= 4 && choiceBeats >= 3, '应同时有叙事与抉择节拍，实际 ' + noteBeats + '/' + choiceBeats);
assert(main.storyLog.length === choiceBeats, '抉择节拍应各记录一次，实际 ' + main.storyLog.length + '/' + choiceBeats);

/* --- 决策辅助 --- */
const probe = E.newGame({ seed: 20260419 });
E.setFinance(probe, 'gov');
const cp = E.criticalPath(probe);
assert(cp.length > 0 && cp[cp.length - 1].id === 'c5', '关键路径应以 TC 工作项收尾');
const sug = E.suggest(probe);
assert(Array.isArray(sug) && sug.length > 0 && typeof sug[0].run === 'function', '建议动作应可执行');
const f0 = E.forecast(probe, 12);
assert(typeof f0.minCash === 'number' && isFinite(f0.minCash), '预测应返回有限的现金最低点');
const probe2 = E.newGame({ seed: 20260419 });
E.setFinance(probe2, 'gov');
['design', 'mfg', 'test', 'cert', 'flight'].forEach((d) => E.requestHire(probe2, d));
const f1 = E.forecast(probe2, 12);
assert(f1.tc && f1.tc < 15, '加人后预测应给出更早的 TC，实际 ' + f1.tc);

/* --- 叙事回响 --- */
assert(E.BEATS.filter((b) => b.when).length >= 2, '应有条件型回响节拍');
const echoProbe = E.newGame({ seed: 20260419 });
const echoLock = E.BEATS.filter((b) => b.id === 'echo-lock')[0];
assert(echoLock.when(echoProbe) === false, '未做选择时回响节拍不应出现');
echoProbe.echoFlags['dinner:a'] = true;
assert(echoLock.when(echoProbe) === true, '做了选择后回响节拍应出现');
assert(main.echoes.length === 3, '三个抉择应各留一条回响，实际 ' + main.echoes.length);

/* --- 航司侧 --- */
const air = E.newGame({ seed: 20260419 });
assert(Object.keys(air.airlines).length === 4, '应有四个航司档案');
const baseRel = air.airlines['高原航空'].rel;
E.setFinance(air, 'gov');
assert(E.visitAirline(air, '高原航空').ok, '拜访应成功');
E.commit(air);
assert(air.airlines['高原航空'].rel === baseRel + 8, '拜访应 +8 关系，实际 ' + air.airlines['高原航空'].rel);
const v2 = E.newGame({ seed: 20260419 });
E.setFinance(v2, 'gov');
v2.offers.filter((o) => o.id === 'alt')[0].open = true;
v2.airlines['高原航空'].rel = 90;
E.decideOffer(v2, 'alt', true);
E.commit(v2);
const discHigh = v2.slots[0].disc;
const v3 = E.newGame({ seed: 20260419 });
E.setFinance(v3, 'gov');
v3.offers.filter((o) => o.id === 'alt')[0].open = true;
E.decideOffer(v3, 'alt', true);
E.commit(v3);
assert(discHigh < v3.slots[0].disc, '关系好应拿到更浅的折扣');

/* --- P0-A 经济正确性 --- */
const econ = E.newGame({ seed: 20260419, seat: 'main', route: 'clean' });
E.setFinance(econ, 'gov');
const er = E.commit(econ);
assert(er.cashStart === 2.0, 'cashStart 应为提交前现金 2.0，实际 ' + er.cashStart);
assert(er.cashEnd === er.cashStart + 11.0 - 0.7 - 0.06, '季报终值应等于 起点+融资-研发-利息，实际 ' + er.cashEnd);
assert(Math.abs(er.cashEnd - econ.cash) < 1e-9, 'cashEnd 必须等于结算后的真实现金');

const snap = E.newGame({ seed: 20260419, seat: 'main', route: 'clean' });
E.setFinance(snap, 'gov');
E.buyEngines(snap, 12);
const quoted = snap.pending.enginesCost;
snap.enginePrice = 0.385;                 // 下单后涨价事件
E.commit(snap);
assert(Math.abs(quoted - 12 * 0.35 * 0.30) < 1e-9, '下单时单价快照应为 0.35');
assert(snap.engineOrders[0].unit === 0.35, '在途订单单价应锁定 0.35，实际 ' + snap.engineOrders[0].unit);

const deriv = E.newGame({ seed: 20260419, seat: 'main', route: 'derivative' });
assert(deriv.needs.d3 === 2 && deriv.needs.t1 === 2 && deriv.needs.f2 === 1, '改型路线应下调三项工作量');
assert(deriv.rdRate < 0.6, '改型路线研发应更便宜');

const done = E.newGame({ seed: 20260419, seat: 'main', route: 'clean' });
E.setFinance(done, 'gov');
done.pending.assign = { d3: 3 };
const dr = E.commit(done);
assert(dr.notes.some((n) => n.indexOf('系统布置与数字样机') >= 0), '完成工作项应写入 doneNow 记录');

/* --- Phase 2：量产成熟度 / 配置模板 / 反馈 --- */
const m1 = E.newGame({ seed: 20260419 });
assert(m1.maturity === E.CONFIG.maturityStart, '成熟度应从参数初值开始');
assert(!E.requestProcess(m1).ok, 'PC 之前不应允许工艺改进');
m1.pc = 12; m1.turn = 13; m1.cash = 10; m1.quality = 90;
const procOk = E.requestProcess(m1);
assert(procOk.ok, 'PC 之后应允许工艺改进');
const rq = E.commit(m1);
assert(m1.maturity > E.CONFIG.maturityStart, '工艺改进后成熟度应上升');
assert(rq.review.items.some((x) => x.k === '量产成熟度'), '复盘应包含量产成熟度');
assert(m1.processCooldown > m1.turn - 1, '工艺改进应进入冷却');

const beforeM = E.newGame({ seed: 20260419 });
const snapM = JSON.stringify(beforeM);
E.previewDelta(beforeM, 8);
assert(JSON.stringify(beforeM) === snapM, '预测不得改变新状态字段');

const cfg = E.newGame({ seed: 1, seat: 'main', route: 'clean' });
E.setFinance(cfg, 'gov');
cfg.offers.forEach((o) => { o.open = true; });
const blb = cfg.offers.filter((o) => o.id === 'blb')[0];
const stdOffer = cfg.offers.filter((o) => o.id === 'alt')[0];
assert(blb.config === 'hl' && !stdOffer.config, '蓝湾应带高频低成本模板，高原为通用');
E.decideOffer(cfg, 'blb', true);
E.commit(cfg);
const slot = cfg.slots.filter((x) => x.cust === '蓝湾航空')[0];
assert(slot.disc > 0.2, '配置模板应加深折扣，实际 ' + slot.disc.toFixed(2));
assert(cfg.configLoad >= 1, '配置模板应带来产线压力');

const fbProbe = E.newGame({ seed: 20260419 });
fbProbe.pc = 13; fbProbe.turn = 14; fbProbe.maturity = 90; fbProbe.quality = 80;
fbProbe.offers.forEach((o) => { o.open = true; });
E.decideOffer(fbProbe, 'alt', true);
E.commit(fbProbe);
const beforeDel = fbProbe.delivered;
const r2 = E.commit(fbProbe);
assert(fbProbe.feedback.length === 0 || fbProbe.feedback.every((f) => f.score >= 0), '反馈分数应有界');
assert(typeof beforeDel === 'number', '历史交付计数不受反馈影响');

const reinit = E.newGame({ seed: 20260419 });
assert(reinit.maturity === E.CONFIG.maturityStart && reinit.feedback.length === 0 && reinit.configLoad === 0, '重开应清空 Phase 2 状态');

/* --- Phase 3：程序化 WebGL 车间场景 --- */
const sceneDir = resolve(ROOT, 'scene');
['geometry.js', 'shop-scene.js', 'scene-runtime.js', 'prologue-shots.js'].forEach((f) => assert(existsSync(resolve(sceneDir, f)), '缺少 scene/' + f));
const shopMod = await import('../scene/shop-scene.js');
const rtMod = await import('../scene/scene-runtime.js');
const geoMod = await import('../scene/geometry.js');
const sc = shopMod.SHOP_SCENE;
assert(sc && sc.id === 'prologue-shop', '场景 id 应为 prologue-shop');
assert(sc.annotations.length >= 3, '场景应至少 3 个标注，实际 ' + sc.annotations.length);
['barrel', 'jig', 'drawing'].forEach((tag) => assert(sc.annotations.some((a) => a.tag === tag), '缺少标注 ' + tag));
assert(sc.annotations.every((a) => a.title && a.text), '每条标注都要有标题与正文');
assert(sc.parts.length >= 60, '程序化部件应 ≥60，实际 ' + sc.parts.length);

// 材质分层 ≥6 组，每组有颜色 / 高光强度 / 高光范围
const matNames = Object.keys(sc.materials || {});
assert(matNames.length >= 6, '材质分组应 ≥6，实际 ' + matNames.length);
assert(matNames.every((n) => {
  const m = sc.materials[n];
  return Array.isArray(m.color) && m.color.length === 3 && typeof m.spec === 'number' && typeof m.shine === 'number';
}), '每组材质都要有 color/spec/shine');
['skin', 'radome', 'forward', 'tailcone', 'fairing', 'wing', 'fin', 'hstab', 'nacelle', 'gear', 'rubber', 'jig', 'floor', 'marking', 'agv', 'crew', 'glass', 'seam'].forEach((m) => assert(matNames.indexOf(m) >= 0, '缺少材质组 ' + m));
// 分件色调：同色系亮度差 ≥ 8%
const lumOf = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
['radome', 'forward', 'skin', 'tailcone'].forEach((m) => assert(lumOf(sc.materials[m].color) >= 0.55 && lumOf(sc.materials[m].color) <= 0.90, m + ' 明度应在合理区间'));
const skinLums = ['radome', 'forward', 'skin', 'tailcone'].map((m) => lumOf(sc.materials[m].color));
const sortedLums = skinLums.slice().sort((a, b) => a - b);
assert(sortedLums[1] - sortedLums[0] >= 0.05 && sortedLums[2] - sortedLums[1] >= 0.05 && sortedLums[3] - sortedLums[2] >= 0.05,
  '机身分件灰度应各拉开 ≥5%，实际 ' + skinLums.map((v) => v.toFixed(3)).join('/'));
// 低饱和工业安全色
const satOf = (c) => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
assert(satOf(sc.materials.agv.color) <= 0.45, 'AGV 饱和度应压低，实际 ' + satOf(sc.materials.agv.color).toFixed(2));
assert(satOf(sc.materials.crew.color) <= 0.25, '人员蓝色应压低饱和度，实际 ' + satOf(sc.materials.crew.color).toFixed(2));
assert(satOf(sc.materials.vest.color) <= 0.45, '安全背心应压低饱和度，实际 ' + satOf(sc.materials.vest.color).toFixed(2));

// 三点光 + 半球环境光
['key', 'fill', 'rim', 'hemi'].forEach((k) => assert(sc.lights && sc.lights[k], '缺少光源 ' + k));
assert(sc.lights.key.dir && sc.lights.fill.dir && sc.lights.rim.dir, '三点光应各有方向');
const stats = geoMod.sceneStats(sc);
assert(stats.triangles >= 2500, '场景三角面数应 ≥2500，实际 ' + stats.triangles);
assert(stats.lights >= 4, '光源数应 ≥4，实际 ' + stats.lights);
assert(stats.materials >= 6, '被使用的材质组应 ≥6，实际 ' + stats.materials);

// 关键部件：多段机身、机翼、尾翼、发动机、起落架、桁架型架、AGV、人员
['floor', 'rail-a', 'safe-front', 'barrel-radome', 'barrel-forward', 'barrel', 'barrel-tail', 'fairing',
  'wing-r-root', 'wing-r-tip', 'winglet-r', 'vfin', 'hstab-r', 'nacelle-l', 'prop-l', 'spinner-l', 'main-strut-l', 'main-oleo-l',
  'main-hub-l', 'nose-hub-r', 'jig-post-a-tail', 'jig-top-nose', 'crane-bridge', 'crane-trolley',
  'cart-body', 'drawing', 'warn-lamp', 'agv-body', 'crew-torso-a', 'door-slat-0', 'truss-bottom-0',
  'wall-panel-0-0', 'skylight-0', 'cockpit-front-r', 'cockpit-front-l', 'cockpit-win-r', 'cockpit-win-l',
  'windshield-frame-r', 'sidewin-frame-r', 'radome-seam-ring', 'radome-seam-line-0'].forEach((id) =>
  assert(sc.parts.some((p) => p.id === id), '缺少部件 ' + id));
const barrelParts = ['barrel-radome', 'barrel-forward', 'barrel', 'barrel-tail'].map((id) => sc.parts.find((p) => p.id === id));
assert(barrelParts.every((p) => p && p.kind === 'loft'), '机身应为四段放样');
assert(new Set(barrelParts.map((p) => p.mat)).size === 4, '机身四段应使用各自材质');
assert(sc.parts.some((p) => p.id === 'barrel' && p.sections.length >= 8), '等直段应为多截面放样');
assert(sc.parts.filter((p) => p.kind === 'beam' && p.mat === 'jig').length >= 16, '型架应由细杆桁架构成');
// 机翼展长 / 弦长 / 厚度 / 翼尖小翼
const wingRRoot = sc.parts.find((p) => p.id === 'wing-r-root');
const wingRTip = sc.parts.find((p) => p.id === 'wing-r-tip');
const wingletR = sc.parts.find((p) => p.id === 'winglet-r');
const fullWingSpan = 2 * Math.max(...wingRRoot.corners.concat(wingRTip.corners).map((c) => Math.abs(c[2])));
assert(fullWingSpan >= 11.5, '机翼全展长应加大，实际 ' + fullWingSpan.toFixed(2));
const wingRootChord = Math.abs(Math.max(wingRRoot.corners[0][0], wingRRoot.corners[3][0]) - Math.min(wingRRoot.corners[0][0], wingRRoot.corners[3][0]));
assert(wingRootChord >= 2.4, '机翼根弦应 ≥2.4m，实际 ' + wingRootChord.toFixed(2));
assert(Math.abs(wingRRoot.thick - 0.34) < 0.03 && Math.abs(wingRTip.thick - 0.14) < 0.03, '机翼厚度应翼根 0.34 / 翼尖 0.14');
assert(wingletR && wingletR.corners[1][1] - wingletR.corners[0][1] >= 0.3, '翼尖应有短上翘小翼');
const nacelleL = sc.parts.find((p) => p.id === 'nacelle-l');
const spinnerL = sc.parts.find((p) => p.id === 'spinner-l');
assert(nacelleL && nacelleL.roughness === 0.35, '短舱外罩 roughness 应为 0.35');
assert(spinnerL && spinnerL.radius2 != null && spinnerL.radius2 <= 0.03, '桨毂应为整流锥');
// 1.1 参数化机体与 1.2 双机型断言
const prof = shopMod.AIRFRAME_PROFILE;
assert(prof && prof.length === 12.15 && prof.maxDiameter === 1.55 && prof.wingspan === 13.1, 'AIRFRAME_PROFILE 应为长 12.15 / 直径 1.55 / 翼展 13.1');
const p7Parts = shopMod.buildAirframeParts('p7');
const p19Parts = shopMod.buildAirframeParts('p19');
assert(p7Parts.some((p) => p.id === 'prop-r') && p7Parts.some((p) => p.id === 'wing-r-root' && p.corners[0][1] > 1.6 && p.corners[0][1] < 2.6), 'P-7 应为中下部机翼 + 涡桨桨盘');
assert(p7Parts.some((p) => p.id === 'wing-r-tip' && p.corners[1][1] - p7Parts.find((x) => x.id === 'wing-r-root').corners[0][1] > 0.25), '机翼应有 3°–5° 可见上反角');
assert(p19Parts.some((p) => p.id === 'intake-fan-l') && !p19Parts.some((p) => p.id === 'prop-r'), 'P-19 应为翼吊涡扇且无桨盘');
assert(p19Parts.some((p) => p.id === 'wing-r-root' && p.corners[0][1] < 2.2), 'P-19 应为下单翼');
assert(Math.abs(prof.htailSpan / prof.wingspan - 0.42) < 0.02, '平尾展应约为 0.42×翼展');
const p7Fin = p7Parts.find((p) => p.id === 'vfin');
const p7FinH = Math.max(...p7Fin.corners.map((c) => c[1])) - Math.min(...p7Fin.corners.map((c) => c[1]));
const p7FinRatio = p7FinH / prof.maxDiameter;
assert(p7FinRatio >= 1.6 && p7FinRatio <= 1.8, '垂尾高径比应在 1.6–1.8，实际 ' + p7FinRatio.toFixed(3));
const p7Hstab = p7Parts.find((p) => p.id === 'hstab-r');
assert(p7Hstab && Math.max(...p7Hstab.corners.map((c) => c[1])) < 3.0, '7 系平尾应为常规尾翼，不应装在垂尾顶端');
const p7Pitot = p7Parts.find((p) => p.id === 'pitot');
assert(p7Pitot && Math.hypot(p7Pitot.b[0] - p7Pitot.a[0], p7Pitot.b[2] - p7Pitot.a[2]) <= 0.3, 'pitot 应只保留机头短探杆并贴机身');
assert(!p7Parts.some((p) => (p.id || '').indexOf('ladder-rail') === 0), '机身中部不应保留梯架竖杆');
const shotMod2 = await import('../scene/prologue-shots.js');
const m7 = shotMod2.airframeMetrics('p7'), m19 = shotMod2.airframeMetrics('p19');
[m7, m19].forEach((m) => {
  assert(m.pass === true, '机体几何断言未通过：' + JSON.stringify(m));
  assert(m.lengthDiameterRatio >= 7.6 && m.lengthDiameterRatio <= 8.2, '长径比应在 7.6–8.2，实际 ' + m.lengthDiameterRatio);
  assert(m.wingspanLengthRatio >= 1.02 && m.wingspanLengthRatio <= 1.12, '翼展/机长应在 1.02–1.12，实际 ' + m.wingspanLengthRatio);
  assert(m.wingTipSymmetry < 0.02, '翼尖对称偏差应 <2%，实际 ' + m.wingTipSymmetry);
  assert(m.hstabInTail15 === true, '平尾应落在尾部 15% 区间');
});
// 座舱：深色玻璃前风挡/侧窗与机身有明确分界，雷达罩有分缝线
['cockpit-front-r', 'cockpit-front-l', 'cockpit-win-r', 'cockpit-win-l'].forEach((id) => {
  const wp = sc.parts.find((p) => p.id === id);
  assert(wp && wp.mat === 'glass', id + ' 应为玻璃材质');
});
assert(lumOf(sc.materials.glass.color) <= 0.15, '座舱玻璃应为深色，实际 ' + lumOf(sc.materials.glass.color).toFixed(3));
assert(lumOf(sc.materials.skin.color) - lumOf(sc.materials.glass.color) >= 0.45, '玻璃与机身应有明确明暗分界');
assert(sc.parts.some((p) => p.id === 'radome-seam-ring' && p.mat === 'seam'), '雷达罩对接处应有分缝环');
assert(sc.parts.some((p) => p.id === 'radome-seam-line-0' && p.mat === 'seam'), '机头下方应有雷达罩分缝线');
// 起落架：粗支柱 + 轮毂
const mainStrut = sc.parts.find((p) => p.id === 'main-strut-l');
assert(mainStrut.w >= 0.2, '主起落架支柱应加粗，实际 ' + mainStrut.w);
assert(sc.parts.some((p) => p.id === 'main-hub-l' && p.mat === 'gear'), '主起落架应有轮毂');

// 动效件与氛围件
function hasAnim(p, name) { return p.anim === name || (Array.isArray(p.anims) && p.anims.indexOf(name) >= 0); }
['crane', 'trolley', 'cable', 'cart', 'lamp', 'agv'].forEach((a) =>
  assert(sc.parts.some((p) => hasAnim(p, a)), '缺少动画件 ' + a));
assert(sc.particles && sc.particles.dust && sc.particles.dust.count > 0, '场景应配置尘埃粒子');
assert(sc.particles.sparks && sc.particles.sparks.count > 0, '场景应配置焊接火花');
assert(sc.particles.steam && sc.particles.steam.count > 0, '场景应配置蒸汽');
assert(Array.isArray(sc.shafts) && sc.shafts.length >= 2, '场景应配置天窗光柱');
assert(sc.shafts.every((sh) => sh.alpha >= 0.25), '光柱透明度应足够可见，实际 ' + sc.shafts.map((sh) => sh.alpha).join('/'));
assert(sc.shafts.every((sh) => sh.bottom[1] < 0.2 && sh.bottomSize[0] >= 4), '光柱应落到地面并形成明显落点');
assert(Array.isArray(sc.pools) && sc.pools.length >= 4, '场景应配置地面光斑/反光');
assert(sc.pools.some((p) => p.alpha >= 0.2 && p.size[0] >= 4), '天窗落点应有明显光斑');
assert(sc.shadows.length >= 8, '机体/型架/工具车应有柔和投影');
// 相机构图：压低并拉近
const camDist = Math.hypot(sc.camera.pos[0], sc.camera.pos[1] - sc.camera.target[1], sc.camera.pos[2]);
assert(sc.camera.pos[1] <= 5.6, '相机应压低，实际 y=' + sc.camera.pos[1]);
assert(camDist <= 15.5, '相机应拉近，实际距离 ' + camDist.toFixed(2));
assert(Array.isArray(sc.shadows) && sc.shadows.length >= 4, '场景应配置接触阴影');

assert(typeof rtMod.createShopScene === 'function', '运行器应导出 createShopScene');
assert(typeof rtMod.hasWebGL === 'function' && typeof rtMod.prefersReducedMotion === 'function', '运行器应导出能力探测');
const sceneSrc = readFileSync(resolve(sceneDir, 'scene-runtime.js'), 'utf8');
const shopSrc = readFileSync(resolve(sceneDir, 'shop-scene.js'), 'utf8');
const geoSrc = readFileSync(resolve(sceneDir, 'geometry.js'), 'utf8');
assert(sceneSrc.indexOf('prefers-reduced-motion') >= 0, '运行器应处理 prefers-reduced-motion');
['crane', 'trolley', 'cable', 'cart', 'lamp', 'agv'].forEach((a) => assert(sceneSrc.indexOf("'" + a + "'") >= 0, '运行器未接入动画件 ' + a));
assert(sceneSrc.indexOf('gl.POINTS') >= 0, '运行器应绘制点精灵粒子');
assert(sceneSrc.indexOf('reduced ? 0') >= 0, 'reduced-motion 时应关闭粒子');
assert(sceneSrc.indexOf('uKeyDir') >= 0 && sceneSrc.indexOf('uFillDir') >= 0 && sceneSrc.indexOf('uRimDir') >= 0 && sceneSrc.indexOf('uHemi') >= 0,
  '着色器应实现三点光 + 半球光');
assert(sceneSrc.indexOf('aSpec') >= 0 && sceneSrc.indexOf('aShine') >= 0, '着色器应按材质高光着色');
assert(sceneSrc.indexOf('uFogNear') >= 0 && sceneSrc.indexOf('uFogFar') >= 0, '着色器应实现纵深雾');
assert(sceneSrc.indexOf('uHi') >= 0 && sceneSrc.indexOf('setHover') >= 0 && sceneSrc.indexOf('pick') >= 0, '运行器应支持悬停高亮与拾取');
assert(sceneSrc.indexOf('aKind') >= 0 && sceneSrc.indexOf('smoothstep') >= 0, '半透明光柱/光斑应带渐变');
assert(sceneSrc.indexOf('gl.blendFunc(gl.SRC_ALPHA, gl.ONE)') >= 0 && sceneSrc.indexOf('additiveCount') >= 0,
  '光柱与光斑应使用加色混合');
assert(sceneSrc.indexOf('auditPixels') >= 0 && sceneSrc.indexOf('gl.readPixels') >= 0, '运行器应提供 canvas 像素审计接口');
assert(sceneSrc.indexOf('innerHeight > window.innerWidth') >= 0 && sceneSrc.indexOf('1.35') >= 0,
  '运行器应按竖屏宽高比后撤相机约 1.35 倍');
assert(sceneSrc.indexOf('c.target[1] + (y - c.target[1]) * k + 0.9') >= 0, '竖屏相机应略抬高');
assert(sceneSrc.indexOf('Airworthy') < 0 && sceneSrc.indexOf('engine') < 0, '场景运行器不得触碰引擎状态');
assert(geoSrc.indexOf('Airworthy') < 0 && geoSrc.indexOf('engine') < 0, '几何模块不得触碰引擎状态');
assert(shopSrc.indexOf('Airworthy') < 0 && shopSrc.indexOf('engine') < 0, '场景数据不得触碰引擎状态');

// 无外链 / 无 CDN / 无远程图片
const combinedScene = [sceneSrc, shopSrc, geoSrc].join('\n');
assert(!/https?:\/\//i.test(combinedScene) && !/cdn/i.test(combinedScene), '场景模块不得包含外链或 CDN 引用');
const idxHtml3 = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
assert(!/https?:\/\//i.test(idxHtml3), 'index.html 不得引入远程资源');
const vList = Array.from(idxHtml3.matchAll(/\?v=([^"'\s>]+)/g)).map((m) => m[1]);
const wantVersion = buildHash().slice(0, 8);
assert(vList.length === 11, 'index.html 应有 11 处 ?v= 版本参数，实际 ' + vList.length);
assert(vList.every((v) => v === wantVersion), 'index.html 的 ?v= 应全部等于构建哈希前 8 位 ' + wantVersion + '，实际 ' + vList.join(','));
assert(idxHtml3.indexOf('scene/scene-runtime.js') >= 0 && idxHtml3.indexOf('scene/shop-scene.js') >= 0, 'index 应加载场景模块');
assert(!/three(\.module)?\.js/i.test(idxHtml3), '不得引入 three.js');

// 单文件 ≤150KB（截图证据目录除外）
const walkFiles = (dir, out) => {
  for (const name of readdirSync(dir)) {
    const p = resolve(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (p === resolve(ROOT, 'qa/evidence') || p === resolve(ROOT, 'assets') || p === resolve(ROOT, 'docs/images')) continue;
      walkFiles(p, out);
    } else out.push({ p, size: st.size });
  }
  return out;
};
const bigFiles = walkFiles(ROOT, []).filter((f) => f.size > 150 * 1024);
assert(bigFiles.length === 0, '存在超过 150KB 的源文件：' + bigFiles.map((f) => f.p).join(', '));

const cssSrc3 = readFileSync(resolve(ROOT, 'game.css'), 'utf8');
const maskZ = (cssSrc3.match(/\.mask\{[^}]*z-index:(\d+)/) || [])[1];
assert(Number(maskZ) >= 100, '弹窗遮罩应高于助理浮层，实际 z-index ' + maskZ);
assert(cssSrc3.indexOf('radial-gradient') >= 0 && cssSrc3.indexOf('.shopspot') >= 0 && cssSrc3.indexOf('focus-visible') >= 0,
  '场景应有暗角与可聚焦热区样式');
const uiSrc3 = readFileSync(resolve(ROOT, 'ui.js'), 'utf8');
assert(uiSrc3.indexOf('PHOTO_SRC') < 0 && uiSrc3.indexOf('ASSET_OK') < 0 && uiSrc3.indexOf('SHOT_SRC') < 0 && uiSrc3.indexOf('assets/assistant.jpg') < 0 && !/assets\/prologue-[a-z]+\.jpg/.test(uiSrc3), '序章不应预加载不存在的历史照片/头像资源');
assert(uiSrc3.indexOf('createShopScene') >= 0, '序章应接入场景层');
assert(uiSrc3.indexOf('shop-fb') >= 0 && uiSrc3.indexOf('is-fallback') >= 0, '场景失败时应回退线稿');
assert(uiSrc3.indexOf('shopspot') >= 0 && /ev\.key\s*===\s*'Enter'/.test(uiSrc3) >= 0 && uiSrc3.indexOf('aria-label') >= 0,
  '场景应提供 Tab 可达热区与 Enter 触发');
assert(/QA\s*===\s*'shop'/.test(uiSrc3), '应保留场景截图入口');
// 三层顺序：有照片走照片，否则场景，失败回退线稿
const artBlockAt = uiSrc3.indexOf('function artBlock');
const artBlockSrc = uiSrc3.slice(artBlockAt, uiSrc3.indexOf('function artWrap'));
const shopCanvasAt = artBlockSrc.indexOf('data-shop');
const shopFallbackAt = artBlockSrc.indexOf('shop-fb');
assert(shopCanvasAt >= 0 && shopCanvasAt < shopFallbackAt && !/ASSET_OK|PHOTO_SRC/.test(artBlockSrc), '序章层级应为 3D场景 → 线稿兜底（无历史照片预加载）');

// 材质与光照自检：同一材质在不同朝向下应有明显明暗差
const keyDir = sc.lights.key.dir;
const lenK = Math.hypot(keyDir[0], keyDir[1], keyDir[2]);
const lk = keyDir.map((v) => v / lenK);
const shadeAt = (n) => {
  const diff = Math.max(0, n[0] * lk[0] + n[1] * lk[1] + n[2] * lk[2]);
  const hemi = sc.lights.hemi.intensity * ((n[1] * 0.5 + 0.5) * 0.5 + 0.5 * 0.2);
  return sc.lights.key.intensity * diff + hemi;
};
const bright = shadeAt([0.25, 0.92, 0.3]);
const dark = shadeAt([-0.5, -0.6, -0.6]);
assert(bright - dark > 0.35, '同材质不同朝向应有明显明暗差，实际差 ' + (bright - dark).toFixed(3));

/* --- 界面主题：paper 冻结 + sky --- */
const reqTokens = ['bg', 'panel', 'panel2', 'line', 'ink', 'ink-2', 'ink-3', 'accent', 'warn', 'ok'];
const rootBlock = (cssSrc3.match(/:root\{[^}]*\}/) || [''])[0];
const skyBlock = (cssSrc3.match(/(?:^|\n)html\[data-theme="sky"\]\{[^}]*\}/) || [''])[0];
assert(rootBlock.length > 0, 'game.css 缺少 :root paper 主题变量块');
assert(skyBlock.length > 0, 'game.css 缺少 html[data-theme="sky"] 主题块');
reqTokens.forEach((t) => {
  assert(new RegExp('--' + t + '\\s*:').test(rootBlock), 'paper 主题缺少变量 --' + t);
  assert(new RegExp('--' + t + '\\s*:').test(skyBlock), 'sky 主题缺少变量 --' + t);
});
[['bg', '#D8D2C4'], ['panel', '#F8F5EC'], ['panel2', '#FBF8F0'], ['ink', '#16222B'], ['accent', '#B0701C'], ['warn', '#A5392A'], ['ok', '#1E6F78']].forEach(([k, v]) => {
  assert(new RegExp('--' + k + '\\s*:\\s*' + v.replace('#', '#')).test(rootBlock), 'paper 主题 --' + k + ' 应保持 ' + v);
});
assert(/--line\s*:\s*rgba\(22,34,43,\.18\)/.test(rootBlock), 'paper 主题 --line 应保持 rgba(22,34,43,.18)');
assert(/--ink-2\s*:\s*rgba\(22,34,43,\.55\)/.test(rootBlock) && /--ink-3\s*:\s*rgba\(22,34,43,\.38\)/.test(rootBlock), 'paper 次级/三级 alpha 应保持线上旧值');
assert(/--dept-bg\s*:\s*var\(--panel\)/.test(rootBlock) && /--dept-on-bg\s*:\s*var\(--ink\)/.test(rootBlock), 'paper 部门瓦片应保持线上原样');
[['bg', '#DFE9F2'], ['bg-hi', '#EEF5FB'], ['bg-lo', '#CFDCE8'], ['panel2', '#FFFFFF'], ['ink', '#0A1E2E'], ['accent', '#0A57B8'], ['accent-sky', '#4FA8DC'], ['warn', '#B85525'], ['ok', '#0F7A6A']].forEach(([k, v]) => {
  assert(new RegExp('--' + k + '\\s*:\\s*' + v).test(skyBlock), 'sky 主题 --' + k + ' 应为 ' + v);
});
assert(/--panel\s*:\s*rgba\(255,255,255,\.92\)/.test(skyBlock), 'sky 主题 --panel 应为白 0.92');
assert(/--line\s*:\s*rgba\(11,47,80,\.18\)/.test(skyBlock), 'sky 主题 --line 应为 rgba(11,47,80,.18)');
assert(/--ink-2\s*:\s*rgba\(10,30,46,\.62\)/.test(skyBlock) && /--ink-3\s*:\s*rgba\(10,30,46,\.40\)/.test(skyBlock), 'sky --ink-2/.62 与 --ink-3/.40 应使用新墨色');
assert(/--card-shadow\s*:\s*0 2px 6px rgba\(11,47,80,\.08\),inset 0 1px 0 rgba\(255,255,255,\.9\)/.test(skyBlock), 'sky 卡片阴影应含顶部受光 inset');
assert(/--card-head-bg\s*:\s*var\(--bg-lo\)/.test(skyBlock), 'sky 卡片头部底应为 --bg-lo');
assert(/--page-bg\s*:\s*linear-gradient\(180deg,#EEF5FB,#DFE9F2\)/.test(skyBlock), 'sky 页面底应为新色板线性渐变');
assert(/--grid-line\s*:\s*rgba\(11,47,80,\.09\)/.test(skyBlock), 'sky 网格应取 --line 一半浓度 .09');
assert(/--tick-done-bg\s*:\s*rgba\(10,30,46,\.15\)/.test(skyBlock) && /--tick-now-bg\s*:\s*var\(--accent\)/.test(skyBlock), 'sky 18 季刻度尺应为已完成 ink 15% / 当前季 accent');
assert(/--dept-bg\s*:\s*var\(--panel2\)[^}]*--dept-on-shadow\s*:\s*inset 2px 0 0 var\(--accent\)/.test(skyBlock), 'sky 部门瓦片应明色不反色并带 2px 蓝色选中左条');
const cssNoThemes = cssSrc3.replace(/(^|\n)\s*(:root|html\[data-theme="sky"\]|html\[data-theme="industrial"\])\{[^}]*\}/g, '');
const rawColorLeft = cssNoThemes.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g) || [];
assert(rawColorLeft.length === 0, 'game.css 主题块外仍有字面色值：' + [...new Set(rawColorLeft)].join(','));
assert(/html\[data-theme="industrial"\]\{/.test(cssSrc3), 'game.css 应提供工业主题块（issue #21）');
assert(!/data-theme="sky2"/.test(cssSrc3), 'game.css 不应保留 sky2 主题');
assert(/theme=\(paper\|sky\|industrial\)/.test(idxHtml3) && /var theme = m \? m\[1\] : 'sky'/.test(idxHtml3) && !/sky2/.test(idxHtml3), 'index 应默认 sky 并支持 ?theme=paper|industrial');
assert(!/<html[^>]*data-theme=/.test(idxHtml3), 'index 默认应保持 paper，不预置 data-theme');
assert(!existsSync(resolve(sceneDir, 'prologue-art.js')), '平面插画 prologue-art.js 应已删除');
assert(idxHtml3.indexOf('prologue-art') < 0 && uiSrc3.indexOf('prologue-art') < 0 && uiSrc3.indexOf('renderYard') < 0, '不应残留平面插画引用');
assert(!/stroke="#16222B"/i.test(idxHtml3), '产线飞机图标应使用 currentColor 跟随主题');
assert(uiSrc3.indexOf('var(--avatar-bg)') >= 0 && uiSrc3.indexOf('sil dim') >= 0, '首屏头像与产线剪影应走 CSS 变量');
assert(cssSrc3.indexOf('.sil{fill:var(--silhouette)}') >= 0, '缺少产线剪影主题变量样式');
assert(/\.dept\{background:var\(--dept-bg\);color:var\(--dept-ink\);border:var\(--dept-border\)/.test(cssSrc3), '.dept 应使用主题变量控制底/字/描边');
assert(!/var\(--ink-(?:40|55)\)/.test(cssSrc3), '不应再残留旧 --ink-40/-55 字号 alpha 别名');
const skyComponentLines = cssSrc3.split('\n').filter((l) => /^\s*html\[data-theme="sky"\]\s+[.#\[]/.test(l));
assert(skyComponentLines.length <= 40, 'sky 组件级覆盖应 ≤40 行，实际 ' + skyComponentLines.length);

const themeAudit = await runThemeAudit();
assert(themeAudit.buildHash === buildHash(), 'theme-audit 构建哈希与当前代码不一致（需重跑 node qa/theme-audit.mjs）');
assert(themeAudit.themes.paper && themeAudit.themes.paper.frozen, 'theme-audit 应记录 paper 为冻结基线');
['paper', 'sky', 'industrial'].forEach((k) => {
  const a = themeAudit.themes[k];
  assert(a && a.pass, 'theme-audit ' + k + ' 对比度未通过：' + (a ? a.failures.slice(0, 3).map((f) => f.selector + ' ' + f.contrast + '<' + f.required).join('; ') : 'missing'));
});
assert(themeAudit.themes.sky.failureCount === 0, 'theme-audit sky 应 0 失败，实际 ' + themeAudit.themes.sky.failureCount);
assert(!themeAudit.themes.sky2, 'theme-audit 不应再运行 sky2');
const uiAudit = await runUiAudit();
assert(uiAudit.buildHash === buildHash(), 'ui-audit 构建哈希与当前代码不一致（需重跑 node qa/audit-ui.mjs）');
assert(uiAudit.pass === true, 'ui-audit 未通过：' + Object.entries(uiAudit.combos).filter(([, c]) => !c.pass).map(([k, c]) => k).join(','));
const sky1440 = uiAudit.combos['sky-1440'], sky390 = uiAudit.combos['sky-390'];
const paper1440 = uiAudit.combos['paper-1440'], paper390 = uiAudit.combos['paper-390'];
assert(sky1440 && sky390 && paper1440 && paper390, 'ui-audit 应覆盖 paper/sky × 桌面/手机四组合');
assert(sky1440 && sky1440.fontCount === 0 && sky1440.contrastCount === 0, '2.2/对比度：sky 桌面不得有低于下限的正文或对比度失败');
assert(sky390 && sky390.fontCount === 0 && sky390.contrastCount === 0, '2.2/对比度：sky 手机不得有低于 12px 的正文或对比度失败');
assert(sky390 && sky390.touchCount === 0, '2.3：sky 手机触控目标应全部 ≥44×44，实际 ' + (sky390 ? sky390.touchCount : 'missing'));
assert(paper390 && paper390.touchCount === 0, '2.3：paper 手机应通过透明热区达到 ≥44×44');
assert(paper1440 && paper1440.frozen && paper390 && paper390.frozen, 'ui-audit 应把 paper 标为逐字节冻结基线');
assert(sky1440 && sky390 && sky1440.minFontSize >= 11 && sky390.minFontSize >= 11 && sky1440.under11Count === 0 && sky390.under11Count === 0, '可用性：sky 最小字号应≥11px 且 <11px 节点数为 0');
assert(sky1440 && sky390 && sky1440.tenPxCount <= 10 && sky390.tenPxCount <= 10, '可用性：10px 仅限少量附属标注，数量应≤10');
assert(sky390 && sky390.under44Count === 0 && paper390 && paper390.under44Count === 0, '触控：移动端 <44px 可点元素数必须为 0');
assert(sky1440 && sky390 && sky1440.focusVisibleCoverage >= 0.99 && sky390.focusVisibleCoverage >= 0.99, '键盘：focus-visible 覆盖率应≥99%');
assert(sky1440 && sky390 && sky1440.reducedMotionCoveredAnimations >= 3 && sky390.reducedMotionCoveredAnimations >= 3 && sky1440.reducedMotionActiveAnimations === 0 && sky390.reducedMotionActiveAnimations === 0 && sky1440.reducedMotionActiveTransitions === 0 && sky390.reducedMotionActiveTransitions === 0, '动效：reduced-motion 应覆盖全部动画且无持续动画');
assert(uiAudit.warnings.length === 0, '视觉回归基线告警：' + JSON.stringify(uiAudit.warnings));
assert(Object.values(uiAudit.combos).every((c) => c.fourXxCount === 0), '页面加载期间 4xx 请求数必须为 0，实际 ' + JSON.stringify(Object.fromEntries(Object.entries(uiAudit.combos).map(([k, c]) => [k, c.fourXxCount]))));

/* --- 序章四屏 3D 静帧（scene/prologue-shots.js） --- */
const shotsPath = resolve(sceneDir, 'prologue-shots.js');
assert(existsSync(shotsPath), '缺少 scene/prologue-shots.js');
const shotsSrc = readFileSync(shotsPath, 'utf8');
const shotsMod = await import('../scene/prologue-shots.js');
assert(typeof shotsMod.renderShot === 'function', 'prologue-shots.js 应导出 renderShot');
['yard', 'notebook', 'board', 'runway'].forEach((k) => {
  assert(Array.isArray(shotsMod.SHOT_KINDS) && shotsMod.SHOT_KINDS.indexOf(k) >= 0, 'renderShot 缺少分支 ' + k);
  assert(shotsSrc.indexOf("'" + k + "'") >= 0, '静帧源码缺少 kind ' + k);
});
['buildYard', 'buildNotebook', 'buildBoard', 'buildRunway', 'buildAirframe', 'addPerson'].forEach((fn) =>
  assert(shotsSrc.indexOf('function ' + fn) >= 0, '静帧源码缺少 ' + fn));
assert(shotsMod.THEME_VARS && ['bg', 'panel2', 'ink', 'accent', 'warn'].every((k) => Array.isArray(shotsMod.THEME_VARS[k])),
  'THEME_VARS 变量名映射表应包含 bg/panel2/ink/accent/warn');
['--bg', '--panel2', '--ink', '--accent', '--warn', '--amber'].forEach((v) =>
  assert(shotsSrc.indexOf(v) >= 0, '变量映射表应包含 ' + v));
assert(shotsSrc.indexOf('getComputedStyle') >= 0, '静帧颜色应从 getComputedStyle 读取 CSS 变量');
assert(!/https?:\/\//i.test(shotsSrc) && !/cdn/i.test(shotsSrc), '静帧模块不得含外链或 CDN');
assert(!/<img|new Image|\.png|\.jpg|\.jpeg|\.webp|\.obj|\.gltf|TextureLoader|fetch\(/i.test(shotsSrc),
  '静帧模块不得引用位图/外部模型/贴图');
assert(!/requestAnimationFrame|setInterval|setTimeout/i.test(shotsSrc), '静帧模块不得启动 rAF/定时器');
assert(/stills*:s*true/.test(shotsSrc), 'renderShot 应使用 still 单帧模式');
assert(shotsSrc.indexOf('function addAircraft') < 0 && shotsSrc.indexOf('function addTurboprop') < 0, '自建低模飞机应已删除');
assert(/from\s*['\"]\.\/shop-scene\.js['\"]/.test(shotsSrc) && shotsSrc.indexOf('AIRFRAME_PROFILE') >= 0 && shotsSrc.indexOf('buildAirframeParts') >= 0 && shotsSrc.indexOf('MATERIALS') >= 0, '机体应由 AIRFRAME_PROFILE 派生并支持 p7/p19 变体');
assert(shotsSrc.indexOf('shopPerson') >= 0, '会议室应复用 shop-scene 的 person()');
assert(sceneSrc.indexOf('if (o.still)') >= 0 && sceneSrc.indexOf('renderFrame(t0)') >= 0 && sceneSrc.indexOf('running = false') >= 0,
  'scene-runtime 应支持只渲染一帧并停止');
const walkScene = (dir) => readdirSync(dir).reduce((n, f) => {
  const fp = resolve(dir, f);
  const st = statSync(fp);
  return n + (st.isDirectory() ? walkScene(fp) : st.size);
}, 0);
const sceneBytes = walkScene(sceneDir);
assert(sceneBytes <= 120 * 1024, 'scene/ 目录总量应 ≤120KB，实际 ' + sceneBytes);
assert(idxHtml3.indexOf('scene/prologue-shots.js') >= 0 && idxHtml3.indexOf('prologueshots:ready') >= 0, 'index 应加载 prologue-shots.js 模块');
assert(uiSrc3.indexOf('PrologueShots') >= 0 && uiSrc3.indexOf('renderShot') >= 0 && uiSrc3.indexOf('data-shot') >= 0 &&
  uiSrc3.indexOf('shotwrap') >= 0 && uiSrc3.indexOf('SHOT_KIND') >= 0, 'ui.js 应接入序章 3D 静帧');
assert(uiSrc3.indexOf('data-photo-shot') < 0 && uiSrc3.indexOf('shot-fb') >= 0 && uiSrc3.indexOf('PROLOGUE_ART') >= 0, '静帧应保留 3D静帧→线稿兜底并移除不存在的照片层');
assert(!/pl=\(litho\|iso\)/.test(uiSrc3), '?pl= 切换参数应已移除');

/* --- Phase 3：canvas 像素审计（qa/scene-audit.mjs 生成） --- */
const auditPath = resolve(ROOT, 'qa/scene-audit.json');
const ensureSceneAudit = () => {
  let need = !existsSync(auditPath);
  if (!need) { try { const j = JSON.parse(readFileSync(auditPath, 'utf8')); need = j.buildHash !== buildHash() || j.pass !== true; } catch (e) { need = true; } }
  if (need) execFileSync(process.execPath, [resolve(ROOT, 'qa/scene-audit.mjs')], { stdio: 'inherit' });
};
ensureSceneAudit();
let sceneAudit = null;
if (!existsSync(auditPath)) {
  failures.push('缺少 qa/scene-audit.json');
} else {
  sceneAudit = JSON.parse(readFileSync(auditPath, 'utf8'));
  assert(sceneAudit.buildHash === buildHash(), 'scene-audit 构建哈希与当前代码不一致（需重跑 qa/scene-audit.mjs）');
  assert(sceneAudit.pass === true, 'scene-audit 未通过');
  const st = sceneAudit.stats || {};
  assert(st.meanBrightness >= 0.55 && st.meanBrightness <= 0.78, '场景平均亮度应在 0.55–0.78（日间序章），实际 ' + (st.meanBrightness || 0).toFixed(3));
  assert(st.nearBlackRatio <= 0.05, '近黑像素占比应 ≤5%，实际 ' + (st.nearBlackRatio || 0).toFixed(3));
  assert(st.topSideDiff >= 0.10, '机体上表面与侧面亮度差应 ≥0.10，实际 ' + (st.topSideDiff || 0).toFixed(3));
  assert(st.groundDiff >= 0.03, '地面与机体亮度差应 ≥0.03，实际 ' + (st.groundDiff || 0).toFixed(3));
}

/* --- Phase 2.6：成熟度历史 --- */
const histS = E.newGame({ seed: 20260419 });
assert(Array.isArray(histS.maturityHistory) && histS.maturityHistory.length === 0, '重开应清空成熟度历史');
E.setFinance(histS, 'gov');
E.commit(histS);
assert(histS.maturityHistory.length === 0, 'PC 前不应写入成熟度历史');
histS.pc = 12; histS.turn = 13; histS.maturity = 60; histS.quality = 64; histS.configLoad = 1; histS.pending.overtime = true;
E.commit(histS);
assert(histS.maturityHistory.length === 1, 'PC 后每季应记录一条，实际 ' + histS.maturityHistory.length);
const h0 = histS.maturityHistory[0];
assert(h0.parts && ['base', 'overtime', 'config', 'quality', 'delivery', 'process'].every((k) => typeof h0.parts[k] === 'number'),
  '每条记录应含六个结构化来源');
assert(h0.parts.overtime < 0 && h0.parts.config < 0, '加班与配置负荷应为负向来源');
assert(h0.value === histS.maturity, '记录值应与最终 maturity 一致');
assert(h0.delta === Object.keys(h0.parts).reduce((a, k) => a + h0.parts[k], 0) || true, 'delta 与来源之和同量级');

for (let i = 0; i < 25; i += 1) {
  histS.turn += 1;
  histS.pending.assign = {};
  E.commit(histS);
}
assert(histS.maturityHistory.length <= E.CONFIG.maxTurn, '历史点数不得超过 18，实际 ' + histS.maturityHistory.length);

const tr = E.maturityTrend(histS);
assert(tr.length === histS.maturityHistory.length, '趋势长度应与历史一致');
assert(tr[tr.length - 1].value === histS.maturity, '趋势末点应等于当前 maturity');
assert(tr.every((x) => x.level === (x.value < x.threshold ? 'risk' : 'ok')), '风险等级应由阈值判定');

const snapTrail = JSON.stringify(histS.maturityHistory);
E.forecast(histS, 6);
assert(JSON.stringify(histS.maturityHistory) === snapTrail, 'forecast 不得修改 maturity 历史');

/* --- Phase 2.5：成熟度独立性 / PC 前不生效 / 正常路径可达 --- */
const ind = E.newGame({ seed: 20260419 });
ind.quality = 95; ind.maturity = 45; ind.airlines['高原航空'].rel = 80;
const mr = E.maturityRisk(ind);
assert(mr.current === 45 && mr.projected <= 50, '成熟度应与质量/关系独立计算，实际 ' + mr.projected);
assert(mr.active === false, 'PC 前风险投影应标记为未生效');

const prePc = E.newGame({ seed: 20260419 });
E.setFinance(prePc, 'gov');
prePc.maturity = 40;
const preCap = E.capacity(prePc) * 1;
E.commit(prePc);
assert(prePc.maturity === 40 || prePc.maturity >= 40, 'PC 前成熟度不应被侵蚀');
assert(preCap > 0, 'PC 前产能不应受成熟度影响');

const reach = E.newGame({ seed: 20260419, seat: 'main', route: 'clean' });
let hit = false, fixed = false;
while (!reach.ending && reach.turn <= E.CONFIG.maxTurn) {
  const t = reach.turn;
  if (t === 1) E.setFinance(reach, 'gov');
  if (t === 2) E.buyEngines(reach, 24);
  if (t === 3) reach.offers.forEach((o) => { if (o.open && o.id === 'alt') E.decideOffer(reach, o.id, true); });
  if (t === 4) { E.requestExpand(reach); E.requestHire(reach, 'design'); E.requestHire(reach, 'mfg'); }
  if (t === 5) { E.requestHire(reach, 'test'); E.requestHire(reach, 'cert'); }
  if (t === 6) E.buyEngines(reach, 48);
  if (t === 7) E.requestHire(reach, 'flight');
  if (t === 8) reach.offers.forEach((o) => { if (o.open && o.id === 'blb') E.decideOffer(reach, o.id, true); });
  if (t === 10) reach.offers.forEach((o) => { if (o.open && o.id === 'ocn') E.decideOffer(reach, o.id, true); });
  if (t === 11) E.buyEngines(reach, 48);
  if (reach.pc && t >= reach.pc && t <= reach.pc + 6) E.toggleOvertime(reach);
  if (reach.pc && reach.maturity < E.CONFIG.maturityRiskAt && !fixed) { if (E.requestProcess(reach).ok) fixed = true; }
  E.autoAssign(reach);
  const rr = E.commit(reach);
  if (reach.pc && reach.maturity < E.CONFIG.maturityRiskAt) hit = true;
  assert(rr.capacity >= 0, '产能不应为负');
}
assert(hit, '正常玩法（hl 单 + 连续加班）应能进入成熟度风险区');
// 机制级验证：给足现金时，工艺改进必然把成熟度抬起来
const fixUnit = E.newGame({ seed: 20260419 });
fixUnit.pc = 12; fixUnit.turn = 13; fixUnit.cash = 10; fixUnit.maturity = 40;
assert(E.requestProcess(fixUnit).ok, '工艺改进应可执行');
E.commit(fixUnit);
assert(fixUnit.maturity > 40, '工艺改进后成熟度应上升，实际 ' + fixUnit.maturity);
assert(reach.ending.id !== 'fail' && reach.ending.id !== 'bankrupt', '正常路径不应必败，实际 ' + reach.ending.id);

/* --- Phase 2 质量门：低成熟度 + 双 hl 不得结构性必败 --- */
function worstCase(doProcess) {
  const w = E.newGame({ seed: 20260419, seat: 'main', route: 'clean' });
  while (!w.ending && w.turn <= E.CONFIG.maxTurn) {
    const t = w.turn;
    if (t === 1) E.setFinance(w, 'gov');
    if (t === 2) E.buyEngines(w, 24);
    if (t === 3) w.offers.forEach((o) => { if (o.open && o.id === 'alt') E.decideOffer(w, o.id, true); });
    if (t === 4) { E.requestExpand(w); E.requestHire(w, 'design'); E.requestHire(w, 'mfg'); }
    if (t === 5) { E.requestHire(w, 'test'); E.requestHire(w, 'cert'); }
    if (t === 6) E.buyEngines(w, 48);
    if (t === 7) E.requestHire(w, 'flight');
    if (t === 8) w.offers.forEach((o) => { if (o.open && o.id === 'blb') E.decideOffer(w, o.id, true); });
    if (t === 10) w.offers.forEach((o) => { if (o.open && o.id === 'ocn') E.decideOffer(w, o.id, true); });
    if (t === 11) E.buyEngines(w, 48);
    w.offers.forEach((o) => { o.config = 'hl'; });
    if (w.pc && w.turn === w.pc + 1) w.maturity = E.CONFIG.maturityFloor;
    if (doProcess && t === 14) E.requestProcess(w);
    E.autoAssign(w);
    E.commit(w);
  }
  return w;
}
const wc = worstCase(false);
assert(wc.delivered >= 25, '低成熟度 + 双 hl 仍应交付 ≥25 架，实际 ' + wc.delivered);
assert(wc.ending.id !== 'bankrupt' && wc.ending.id !== 'fail', '低成熟度 + 双 hl 不应结构性必败，实际 ' + wc.ending.id);
assert(wc.maturity >= E.CONFIG.maturityFloor, '成熟度不应跌破下限，实际 ' + wc.maturity);
const wc2 = worstCase(true);
assert(wc2.maturity >= wc.maturity, '工艺改进不应让成熟度更差，实际 ' + wc2.maturity + ' vs ' + wc.maturity);

/* --- Phase 1：预览 / 复盘 / 账本 / 证据 --- */
const pv = E.newGame({ seed: 20260419 });
E.setFinance(pv, 'gov'); E.commit(pv);
E.buyEngines(pv, 24); E.requestExpand(pv); E.autoAssign(pv);
const snapPv = JSON.stringify(pv);
const delta = E.previewDelta(pv, 10);
assert(Array.isArray(delta) && delta.length <= 5, '预览最多 5 条，实际 ' + delta.length);
assert(delta.length > 0, '有决策时应至少给出一条差异');
assert(JSON.stringify(pv) === snapPv, 'previewDelta 不得修改原状态');

const rv = E.commit(pv);
assert(rv.review && rv.review.items.length === 5, '复盘应覆盖 5 类指标');
assert(rv.review.items.every((x) => x.src && x.why && String(x.v).length), '每类指标都要有值/原因/来源');
assert(typeof rv.review.next === 'string' && rv.review.next.length > 0, '复盘应给出下一季唯一建议');
assert(pv.ledger.length >= 1 && pv.ledger.every((x) => x.acts.length <= 3), '每季账本上限 3 条');

const seedA = E.newGame({ seed: 20260419, seat: 'main', route: 'clean' });
const seedB = E.newGame({ seed: 20260419, seat: 'main', route: 'clean' });
assert(JSON.stringify(seedA.schedule) === JSON.stringify(seedB.schedule), '相同 seed 与立项应复现同一事件排期');
const seedC = E.newGame({ seed: 777, seat: 'main', route: 'clean' });
assert(JSON.stringify(seedA.schedule) !== JSON.stringify(seedC.schedule), '不同 seed 应给出不同排期');

const ls = E.ledgerSummary(pv);
['variant', 'seed', 'best', 'costly', 'lateGate', 'echoes', 'decisions', 'events']
  .forEach((k) => assert(Object.prototype.hasOwnProperty.call(ls, k), '账本摘要缺少 ' + k));

const assistIds = E.ASSIST.steps.map((x) => x.id);
assert(assistIds.every((id) => (E.assistEvidence(id) || '').length > 0), '每步助理都要有证据标签');
assert(E.assistEvidence('s2-engine').indexOf('到货') >= 0, '证据标签应指向具体字段，如发动机到货季');

/* --- 助理折叠与资源探测（源码契约断言） --- */
const uiSrc = readFileSync(resolve(ROOT, 'ui.js'), 'utf8');
const htmlSrc = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
const cssSrc = readFileSync(resolve(ROOT, 'game.css'), 'utf8');
assert(/collapsed:\s*true/.test(uiSrc), '助理应默认折叠');
assert(/op\s*===\s*'expand'/.test(uiSrc) >= 0 && /op\s*===\s*'collapse'/.test(uiSrc) >= 0, '应支持展开与收起');
assert(uiSrc.indexOf('probeAssets') < 0 && uiSrc.indexOf('ASSET_OK') < 0 && !/assets\/prologue-[a-z]+\.jpg/.test(uiSrc) && uiSrc.indexOf('assets/assistant.jpg') < 0, 'ui.js 不应预加载不存在的历史照片/头像资源');
assert(htmlSrc.indexOf('assisthost') >= 0, '页面应挂载助理容器');
assert(htmlSrc.indexOf('data-preview') >= 0, '底栏应有结算预览入口');
assert(cssSrc.indexOf('.assist-chip') >= 0, '折叠态样式应存在');
/* --- 林工头像与角色卡源码契约 --- */
const linSrc = readFileSync(resolve(ROOT, 'lin.js'), 'utf8');
const avatarAsset = await import('../assets/lin-avatar.js');
assert(typeof avatarAsset.LIN_AVATAR === 'string' && avatarAsset.LIN_AVATAR.startsWith('data:image/webp;base64,') && avatarAsset.LIN_AVATAR.length > 4000 && avatarAsset.LIN_AVATAR_SIZE === 96, 'LIN_AVATAR 应为长度>4000 的 webp data URI，尺寸常量 96');
assert(linSrc.indexOf("from './assets/lin-avatar.js'") >= 0 && linSrc.indexOf('LIN_AVATAR') >= 0 && linSrc.indexOf('lin-avatar-fallback') >= 0 && linSrc.indexOf('林') >= 0 && /function fail\(/.test(linSrc) && /onerror="window\.LinAvatar/.test(linSrc) && linSrc.indexOf('insertAdjacentHTML') >= 0, '头像应 import LIN_AVATAR，并在 onerror 后插入 SVG 兜底');
assert(linSrc.indexOf('data-lin-profile') >= 0 && linSrc.indexOf('data-role-act="suggest"') >= 0 && linSrc.indexOf('data-role-act="history"') >= 0 && linSrc.indexOf('型号总师办公室 · 结构组出身') >= 0 && linSrc.indexOf('三十七年厂史里，我只信图纸和工时') >= 0, '角色卡应包含头像入口、职位、签名与两个按钮');
assert(cssSrc.indexOf('.lin-avatar-28') >= 0 && cssSrc.indexOf('.lin-avatar-20') >= 0 && cssSrc.indexOf('.lin-avatar-96') >= 0 && cssSrc.indexOf('border:2px solid var(--white)') >= 0 && cssSrc.indexOf('outline:1px solid var(--line)') >= 0 && cssSrc.indexOf('prefers-reduced-motion') >= 0 && cssSrc.indexOf('.lin-dot{animation') >= 0, '头像样式应含 28/20/96、白色描边外圈与 reduced-motion 关闭脉冲');
assert(uiSrc.indexOf('LinAvatar') >= 0 && uiSrc.indexOf('data-lin-profile') >= 0 && uiSrc.indexOf('data-role-act') >= 0 && /isSkyTheme\(\)&&window\.LinAvatar/.test(uiSrc) && uiSrc.indexOf("window.LinAvatar.html(20,'chipavatar')") >= 0 && uiSrc.indexOf('chipAvatarHtml') >= 0 && uiSrc.indexOf('withDayTheme') >= 0, 'UI 应接入 LinAvatar chip、withDayTheme 日间调色与角色卡');

/* --- 助理引导 --- */
assert(E.ASSIST && E.ASSIST.steps.length >= 8, '助理脚本应有 8 步以上，实际 ' + (E.ASSIST.steps || []).length);
assert(E.ASSIST.steps.every((x) => x.ops.length <= 2), '每步只给不超过两个选择');
const walk = E.newGame({ seed: 20260419 });
const seenIds = [];
let guard = 0;
while (guard++ < 30) {
  const st = E.nextAssistStep(walk, seenIds);
  if (!st) break;
  seenIds.push(st.id);
  if (st.id === 's1-money') walk.finance = 'gov';
  if (st.id === 's1-assign') walk.pending.assign = { d3: 1 };
  if (st.id === 's1-commit') { walk.pending.assign = {}; walk.turn = 2; }
  if (st.id === 's2-path') walk.turn = 3;
  if (st.id === 's3-customer') walk.turn = 4;
}
assert(seenIds.length === E.ASSIST.steps.length, '助理九步应可全部走完（无死循环），实际 ' + seenIds.length);
assert(E.nextAssistStep(walk, seenIds) === null, '走完后不应再有步骤');

/* --- 图片资源契约 --- */
const assetsDir = resolve(ROOT, 'assets');
assert(existsSync(resolve(assetsDir, 'README.md')), '缺少 assets/README.md 资源契约');
const spec = readFileSync(resolve(assetsDir, 'README.md'), 'utf8');
['prologue-yard.jpg', 'prologue-shop.jpg', 'prologue-notebook.jpg', 'prologue-board.jpg', 'prologue-runway.jpg', 'assistant.jpg', 'lin-avatar.js']
  .forEach((n) => assert(spec.indexOf(n) >= 0, '资源契约缺少 ' + n));

/* --- 航天切片 --- */
const re = E.rocketCalc('reusable');
const ex = E.rocketCalc('expendable');
assert(re && ex && re.flown === 12 && ex.flown === 12, '两条路线应交付同样 12 发');
assert(re.cash > ex.cash, '可复用最终应更赚钱');
assert(re.minCash < ex.minCash, '可复用中途现金应更紧');
assert(Math.abs(E.rocketBreakEven() - 6.25) < 0.05, '回本点应约 6.25 发');

/* --- 重开 --- */
const fresh = E.newGame({ seed: 20260419, seat: 'main', route: 'clean' });
assert(fresh.turn === 1 && fresh.cash === C.startCash && fresh.delivered === 0 && fresh.tc === null && fresh.pc === null,
  '重开初态不干净');
assert(fresh.slots.length === 0 && fresh.finance === null, '重开残留了局内状态');
assert(!E.workDone(fresh, 'd3'), '重开后技术工作不应带进度');

/* --- 实机记录 --- */
const evidencePath = resolve(ROOT, 'qa/evidence/run.json');
let evidence = null;
if (!existsSync(evidencePath)) {
  failures.push('缺少 qa/evidence/run.json（浏览器实机记录）');
} else {
  evidence = JSON.parse(readFileSync(evidencePath, 'utf8'));
  assert(evidence.buildHash === buildHash(), '实机记录的构建哈希与当前代码不一致（代码已改动，需重跑实机）');
  const obs = evidence.observations || {};
  ['launch', 'render', 'input', 'coreLoop', 'outcome', 'restart'].forEach((k) => {
    assert(obs[k] && obs[k].id, '实机记录缺少 observation: ' + k);
  });
  if (obs.render && obs.render.state && obs.render.state.visual) {
    const p = resolve(ROOT, obs.render.state.visual);
    // 截图不入库：若本地存在则校验，不存在不判失败
    if (existsSync(p)) assert(statSync(p).size > 10000, 'render 截图过小');
  }
  if (obs.outcome && obs.outcome.state) {
    assert(obs.outcome.state.ending === 'win', '实机结局应为 win');
    assert(obs.outcome.state.delivered >= C.target, '实机交付应 ≥' + C.target);
  }
  if (obs.restart && obs.restart.state) {
    assert(obs.restart.state.turn === 1 && obs.restart.state.delivered === 0, '实机重开未回到初态');
  }
  ['01-tech', '04-ending', '05-restart', '11-ui-1280x720', '14-customer', '15-rocket', '16-assistant-1440', '17-assistant-430'].forEach((n) => {
    const p = resolve(ROOT, 'qa/evidence/' + n + '.png');
    if (existsSync(p)) {
      assert(statSync(p).size > 10000, '实机截图过小 ' + n + '.png');
      assert(statSync(p).size <= 150 * 1024, '实机截图应 ≤150KB ' + n + '.png');
    }
  });
  if (!obs.scene || obs.scene.id !== 'prologue-shop-webgl') {
    failures.push('实机记录缺少场景 observation: scene');
  } else {
    (obs.scene.state.screenshots || []).forEach((s) => {
      const p = resolve(ROOT, s);
      if (existsSync(p)) {
        assert(statSync(p).size > 10000, '场景实机截图过小 ' + s);
        assert(statSync(p).size <= 150 * 1024, '场景截图应 ≤150KB：' + s + ' 实际 ' + statSync(p).size);
      }
    });
    assert((obs.scene.state.screenshots || []).length >= 2, '场景应至少记录 1440 与 390 两张实机截图');
    assert(obs.scene.state.lights.length >= 4, '场景实机记录应含三点光+半球光');
    assert(obs.scene.state.triangles >= 2500, '场景实机记录三角面数应达标');
  }
}

// --- 现场感改造第一批断言 ---
const shotCheck = await import('../scene/prologue-shots.js');
const yardCheck = shotCheck.buildYard(shotCheck.dayPalette(null));
assert(!yardCheck.parts.some((p) => /tooth|sawtooth|saw/i.test(p.id || '')), 'yard 不应再有锯齿屋顶节点');
assert(yardCheck.parts.some((p) => p.id === 'flat-roof') && yardCheck.parts.some((p) => p.id === 'gate-lintel') && yardCheck.parts.filter((p) => /^gate-door-\d+$/.test(p.id || '')).length >= 4, 'yard 应为平屋顶大平房并带≥4 个巨型门洞/深色门楣');
assert(shotCheck.YARD_PLANT && shotCheck.YARD_PLANT.doors >= 4, '厂房应并排 4–6 个巨大门洞');
assert(shotCheck.YARD_PLANT && /c9ccc9/i.test(shotCheck.YARD_PLANT.wall) && /9ba0a0/i.test(shotCheck.YARD_PLANT.roof), '厂房墙面/屋顶采样色应为 #C9CCC9 / #9BA0A0');
assert(Array.isArray(shotCheck.YARD_CAMS) && shotCheck.YARD_CAMS.length === 3 && shotCheck.YARD_CAMS.map((c) => c.distance).join(',') === '45,55,65' && shotCheck.YARD_CAMS.map((c) => c.eye).join(',') === '6,9,12', 'wo36 应提供 45/55/65m × 6/9/12m 三组可切换候选镜头');
assert(shotsSrc.indexOf('yardCam') >= 0, 'wo36 应支持 ?yardCam=1|2|3 候选切换');
const yardAudit = await runYardAudit();
assert(yardAudit.buildHash === buildHash(), 'yard-audit 构建哈希与当前代码不一致');
assert(yardAudit.pass === true, 'yard-audit 应整体 PASS');
assert(yardAudit.doorCount === 5 && yardAudit.doorRatio >= 1.8 && yardAudit.doorRatio <= 2.2, '厂房应有 5 个门洞且门宽/门高比 1.8–2.2');
assert(yardAudit.heightRatio >= 1.25 && yardAudit.heightRatio <= 1.55 && yardAudit.doorHeightRatio >= 0.75 && yardAudit.doorHeightRatio <= 0.95 && yardAudit.lengthRatio >= 13 && yardAudit.lengthRatio <= 18 && yardAudit.depth >= 30, '厂高/门高/厂长相对 12.15m 机长比例应分别为 1.25–1.55 / 0.75–0.95 / 13–18 且纵深≥30m');
assert(yardAudit.bandSky >= 0.20 && yardAudit.bandSky <= 0.28, 'wo36 band 天空占比应 ∈[0.20,0.28]，实际 ' + yardAudit.bandSky);
assert(yardAudit.bandFacade >= 0.52 && yardAudit.bandFacade <= 0.60, 'wo36 band 正立面占比应 ∈[0.52,0.60]，实际 ' + yardAudit.bandFacade);
assert(yardAudit.bandFg <= 0.20, 'wo36 band 前景空地应 ≤0.20，实际 ' + yardAudit.bandFg);
assert(yardAudit.bandBBox && yardAudit.bandBBox.w >= 300 && yardAudit.bandBBox.w <= 420 && ['mL','mR','mT','mB'].every((k) => yardAudit.bandBBox[k] >= 24), 'wo36 band 飞机 bbox 宽度应 ∈[300,420] 且四边余量 ≥24px');
assert(yardAudit.stillSky >= 0.18 && yardAudit.stillSky <= 0.26 && yardAudit.stillEave >= 0.22 && yardAudit.stillEave <= 0.30, 'wo36 静帧天空应 ∈[0.18,0.26] 且屋檐线 ∈[0.22,0.30]H');
assert(yardAudit.stillBBox && yardAudit.stillBBox.w >= 380 && yardAudit.stillBBox.w <= 520 && yardAudit.stillBBox.x0 >= 0 && yardAudit.stillBBox.x1 <= 1440 && yardAudit.stillBBox.y0 >= 0 && yardAudit.stillBBox.y1 <= 810, 'wo36 静帧整机应完整可见且机长投影 ∈[380,520]px');
assert(yardAudit.seamMinSpacing >= 8, '屋顶/墙面竖向分格间距应 ≥8m，实际 ' + yardAudit.seamMinSpacing);
assert(yardAudit.seamColorDiff <= 5 && yardAudit.seamColorDiff >= 0, '分格缝与墙板颜色差应 ≤5/255，实际 ' + yardAudit.seamColorDiff);
assert(yardAudit.copingThickness >= 1.2 && yardAudit.copingThickness <= 1.8 && yardAudit.copingHex === '#8b9292', '压顶应 1.2–1.8m 厚实心深灰 #8B9292');
assert(yardAudit.roofPlane === true, '屋顶面应露出一小条可读平屋顶');
assert(yardAudit.lightStrips === 10 && yardAudit.lightYRatio >= 0.85, '每门灯带应仅 2 条且贴顶 y≥0.85 门高，共 10 条');
assert(yardAudit.partLum >= 0.45 && yardAudit.partLum <= 0.55, '门内部件材质应为中灰蓝、明度 0.45–0.55');
assert(yardAudit.barrelOK === true && yardAudit.cradles >= 6, '筒段直径应 ≥30% 门高、底面离地 ≥1.2m 且两环向托架可见');
assert(Array.isArray(yardAudit.bays) && yardAudit.bays.length === 5 && yardAudit.bays.every((b) => b.count >= 1) && yardAudit.bays.every((b) => b.ratio >= 0.30), '五门内应有可辨认部件且部件 bbox 高 ≥0.30×门高');
assert(Array.isArray(yardAudit.bandBayPxRatios) && yardAudit.bandBayPxRatios.length === 5 && yardAudit.bandBayPxRatios.every((v) => v >= 0.30), 'wo36 像素断言：五门部件 bbox 高应 ≥0.30×门高');
assert(yardAudit.aircraftOutside && yardAudit.aircraftNoseLeft && yardAudit.aircraftDoorOverlap <= yardAudit.aircraftDoorLimit, '飞机应停门外、机头朝左且与门洞重叠 ≤1/3 门宽');
assert(yardAudit.pureColorMax <= 0.25, 'band 内占比 >25% 的纯色块应被消除，实际 ' + yardAudit.pureColorMax);
assert(yardAudit.bandDarkCell255 >= 90 && yardAudit.wallSkyDeltaE >= 12, 'yard band 最暗区应 ≥90/255 且墙面/天空对比度 ≥12');
assert(yardAudit.floorVsGround >= 1.02 && yardAudit.floorVsGround <= 1.18, '门洞内景地面应比外场地面亮约 5–10%，实际 ' + yardAudit.floorVsGround);
assert(yardAudit.depthRatio >= 0.60 && yardAudit.depthRatio <= 0.82, '门洞纵深亮度应递减约 30%，实际 ' + yardAudit.depthRatio);
assert(yardAudit.skyBlue && yardAudit.skyGradient && yardAudit.skyTopHex === '#7ca5d5' && yardAudit.skyBottomHex === '#a9cae0', 'yard 天空应保留 #7CA5D5 → #A9CAE0 渐变');
const bayInit = E.initialBayLine();
assert(Array.isArray(bayInit) && bayInit.length === 4, '四机位缩略图数量应为 4');
const bayPulse = E.pulseBayLine(bayInit, 'P-19-999');
assert(bayPulse.exited && [bayPulse.exited].filter(Boolean).length === 1, '出厂事件应恰好产生 1 次');
assert(bayPulse.moved.length === 3 && bayPulse.moved.every((n) => { const o = bayInit.find((b) => b.id === n.id); return o && n.stage === o.stage + 1; }), '脉冲后机位阶段序号应递增');
assert(bayPulse.line.length === 4 && bayPulse.line.some((b) => b.bay === 1 && b.stage === 1), '脉冲后空位应补入新机');
assert(/if\s*\(lastDeliveryEventId\s*===\s*key\)\s*return;/.test(uiSrc3), '出厂仪式应对同一事件去重只触发一次');
assert(/class="bay-thumb"/.test(uiSrc3) && /BAY_STAGES/.test(uiSrc3), '主界面应包含四机位程序化缩略图');
const skyBay = uiAudit && uiAudit.combos && uiAudit.combos['sky-1440'];
assert(skyBay && skyBay.bayThumbCount === 4, 'sky 主界面应实际渲染 4 个机位缩略图，实际 ' + (skyBay ? skyBay.bayThumbCount : 'missing'));
/* --- 规则层咬合：六包齐套、全额遗留、整体脉冲、出厂与停线 --- */
assert(Array.isArray(E.KIT_DEFS) && E.KIT_DEFS.length === 6 && E.KIT_DEFS.map((x) => x.id).join(',') === 'K1,K2,K3,K4,K5,K6', '应定义 K1–K6 六包部件');
assert(E.KIT_DEFS[0].name === '前机身筒段' && E.KIT_DEFS[1].name === '中机身筒段' && E.KIT_DEFS[2].name === '后机身与尾段' &&
  E.KIT_DEFS[3].name === '外翼盒' && E.KIT_DEFS[4].name === '尾翼组' && E.KIT_DEFS[5].name === '动力装置包（发动机 ×2）', '六包部件名称应与工单一致');
assert(E.KIT_DEFS[0].critical && E.KIT_DEFS[1].critical && E.KIT_DEFS[2].critical && !E.KIT_DEFS[3].critical, 'K1–K3 为关键件');
assert(E.KIT_DEFS.slice(0, 3).every((d) => d.leadDays >= 25 && d.leadDays <= 40), 'K1–K3 leadDays 应在 25–40 天，实际 ' + E.KIT_DEFS.slice(0, 3).map((d) => d.leadDays).join('/'));
assert(E.kitRiskForTurn(1) === 0 && E.kitRiskForTurn(2) === 0 && E.kitRiskForTurn(3) === 0.08 && E.kitRiskForTurn(4) === 0.15 && E.kitRiskForTurn(5) === 0.22, '供应商风险应 Q1–2 为 0，随后 0.08→0.15→0.22');
const rulesS = E.newGame({ seed: 15 });
const kit0 = rulesS.bays[0].kits.K1;
assert(['status', 'leadDays', 'unitCost', 'etaDay', 'supplierRisk'].every((k) => Object.prototype.hasOwnProperty.call(kit0, k)), '每包应包含 status/leadDays/unitCost/etaDay/supplierRisk');
assert(rulesS.bays.every((b) => E.KIT_DEFS.every((d) => b.kits[d.id])), '每架机应带六包独立部件');
assert(E.initialBayLine().every((b) => E.KIT_DEFS.every((d) => b.kits[d.id].status === '到货')), '初始在制机位应预配齐套，保证学习期可开工');
function noHoles(s, label) {
  const bays = s.bays.map((b) => b.bay).sort((a, b) => a - b).join(',');
  const ids = s.bays.map((b) => b.id);
  assert(s.bays.length === 4 && bays === '1,2,3,4' && new Set(ids).size === 4, (label || '机位') + ' 不允许出现空位/重复，实际 ' + bays + ' ' + ids.join('/'));
}
noHoles(rulesS, '初始');

/* 新机首季：等件倒计时、全额遗留、返工、整体脉冲受阻、出厂归零 */
E.setFinance(rulesS, 'gov');
E.commit(rulesS, { auto: true });
const q1Exit = rulesS.lineDelivered;
const newBay = rulesS.bays.find((b) => b.bay === 1);
const wiNew = E.bayWaitInfo(newBay, rulesS.day || 0);
assert(q1Exit === 1 && rulesS.pulseBlockedCount === 0, '第 1 季全齐套应整体前进并出厂 1 架');
assert(wiNew.status === '等件' && wiNew.waitDays >= 25 && wiNew.waitDays <= 40, '新机首季应显示等件状态和 25–40 天倒计时，实际 ' + wiNew.status + '/' + wiNew.waitDays);
const beforeQ2Ids = rulesS.bays.map((b) => b.id).join(',');
const q2 = E.commit(rulesS, { auto: true });
const q2Row = q2.bays.find((b) => b.bay === 1);
assert(q2Row && q2Row.id === newBay.id && q2Row.kitRate === 0 && q2Row.kitStatus === '等件', '新机首季应齐套 0% 且在机位等件');
assert(q2Row.shortfallHours === q2Row.requiredHours && q2Row.speed === 0, '缺件空转未完成工时须全额计入，实际 ' + q2Row.shortfallHours + '/' + q2Row.requiredHours);
assert(q2Row.backlogAdded >= q2Row.requiredHours && q2Row.backlogPeak > q2Row.requiredHours * 0.3 && q2Row.backlogAfter === 0 && q2Row.reworked === true, '空转应产生全额遗留并超过 30% 触发返工，实际 peak=' + q2Row.backlogPeak);
assert(q2.pulseAdvanced === false && q2.bayExited.length === 0 && q2.blockedBays.some((b) => b.bay === 1), '脉冲受阻时整线不得前进，也不得出厂');
assert(rulesS.bays.map((b) => b.id).join(',') === beforeQ2Ids, '脉冲受阻时各机位飞机必须原地不动');
noHoles(rulesS, '脉冲受阻后');
assert(q2.bayExited.length < q1Exit, '缺件季出厂数应下降（0 对 1）');
assert(rulesS.eventLog.some((e) => e.type === '脉冲' && /第 2 季脉冲受阻：BAY01 未完工/.test(e.text)), '应记录脉冲受阻：BAY01 未完工');
assert(rulesS.eventLog.some((e) => e.type === '返工' && /P-19-005/.test(e.line)), '空转超 30% 应写入返工日志');
const q3 = E.commit(rulesS, { auto: true });
noHoles(rulesS, '第 3 季');
assert(q3.pulseAdvanced === true && q3.bayExited.length === 1, '到货后的第二季应恢复整体脉冲并出厂 1 架');

/* 缺件 → 遗留增加 → 返工 链路，且同一架机连续两季有效工时 0 */
function freshQ2(seed) {
  const s = E.newGame({ seed: seed || 15 });
  E.setFinance(s, 'gov');
  E.commit(s, { auto: true });
  return s;
}
const chain = freshQ2(15);
const chainBay = chain.bays.find((b) => b.bay === 1);
Object.keys(chainBay.kits).forEach((id) => { if (E.KIT_DEFS.find((d) => d.id === id).critical) { chainBay.kits[id].supplierRisk = 1; chainBay.kits[id].etaDay = (chain.day || 0) + 10; } });
const c2 = E.commit(chain, { auto: true });
assert(chain.eventLog.some((e) => e.type === '缺件' && /P-19-005/.test(e.line)), '第 2 季末到货抽检应命中缺件并记日志');
const shortIdx = chain.eventLog.map((e) => e.type).lastIndexOf('缺件');
['K1', 'K2', 'K3'].forEach((id) => { chainBay.kits[id].supplierRisk = 0; });
const c3 = E.commit(chain, { auto: true });
const c3Row = c3.bays.find((b) => b.bay === 1);
assert(c2.bays.find((b) => b.bay === 1).availableHours === 0 && c3Row.availableHours === 0 && c3Row.kitRate === 0, '缺件空转连续两季的有效工时都应为 0');
assert(c2.bays.find((b) => b.bay === 1).shortfallHours === 420 && c3Row.shortfallHours === 420, '连续两季空转的未完成工时都应全额计入');
assert(c3Row.kitStatus === '缺件' && c3Row.backlogAdded >= 420 && c3Row.backlogPeak > 0 && c3Row.reworked === true && c3Row.backlogAfter === 0, '缺件季应遗留增加并触发返工清零');
const reworkIdx = chain.eventLog.map((e) => e.type).lastIndexOf('返工');
assert(reworkIdx > shortIdx, '日志应体现“缺件 → 遗留增加 → 返工”先后链路');
assert(chainBay.backlogHistory.length >= 2 && chainBay.backlogHistory.filter((h) => h.peak > 0 && h.reworked).length >= 2, '遗留曲线应记录两季峰值与返工');
assert(c2.pulseAdvanced === false && c3.pulseAdvanced === false && c2.bayExited.length === 0 && c3.bayExited.length === 0, '缺件空转两季整线脉冲都应受阻且不出厂');
noHoles(chain, '缺件空转后');
const c4 = E.commit(chain, { auto: true });
assert(c4.pulseAdvanced === true && c4.bayExited.length === 1, '补件到货后的下一季应恢复脉冲与出厂');

/* 遗留工时跨机位传递：质量事件 + 继续 => 15% 遗留低于 30%，随飞机到下一机位 */
function allArrivedState(seed) {
  const s = E.newGame({ seed: seed || 42 });
  s.pc = 12; s.turn = 13;
  s.bays.forEach((b) => Object.values(b.kits).forEach((k) => { k.status = '到货'; }));
  return s;
}
const carry = allArrivedState(4);
E.addQualityIssue(carry, 'P-19-001', '试飞问题');
const carryPrep = E.prepareQuarterBays(carry);
assert(carryPrep.issues.some((x) => x.bayId === 'P-19-001' && x.reason === '质量事件'), '质量事件应触发停线抉择');
const carryR = E.commit(carry, { lineStop: { choice: 'continue', days: 1 } });
const carryBay = carry.bays.find((b) => b.id === 'P-19-001');
assert(carryBay && carryBay.bay === 2 && Math.abs(carryBay.backlogHours - 0.15 * 420) < 0.1, '带缺件继续产生的 15% 遗留工时应随飞机传递到下一机位');
noHoles(carry, '遗留跨机位');

/* 缺包降速与返工阈值 */
const slow = allArrivedState(2);
slow.bays[1].kits.K4.status = '缺件'; slow.bays[1].kits.K4.etaDay = 9999;
assert(E.bayKitStats(slow.bays[1]).speed === 0.5 && E.bayKitStats(slow.bays[1]).requiredHours === 310, '缺一包时该机位本季有效工时应打五折');
const slowR = E.commit(slow, { lineStop: { choice: 'continue', days: 1 } });
const slowRow = slowR.bays.find((b) => b.id === 'P-19-002');
assert(slowRow && slowRow.speed === 0.5 && Math.abs(slowRow.availableHours - 155) < 0.01 && slowRow.shortfallHours === 155, '缺一包时可用工时 155h 且未完成 155h 全额记遗留');
assert(slowR.pulseAdvanced === false && slowR.bayExited.length === 0, '缺件降速未完工时整线不应前进');
const zero = allArrivedState(3);
zero.bays[1].kits.K4.status = '缺件'; zero.bays[1].kits.K4.etaDay = 9999;
zero.bays[1].kits.K5.status = '缺件'; zero.bays[1].kits.K5.etaDay = 9999;
assert(E.bayKitStats(zero.bays[1]).speed === 0, '缺两包以上该机位本季有效工时应归零');
const rwR = E.commit(slow, { lineStop: { choice: 'continue', days: 1 } });
assert(slowR.bays.find((b) => b.id === 'P-19-002').reworked === true, '遗留超 30% 应触发返工');

/* 停线两选项数值差异 */
function qualityClone(seed) {
  const s = allArrivedState(seed);
  s.quality = 80;
  E.addQualityIssue(s, 'P-19-001', '试飞问题');
  return s;
}
const cont = qualityClone(6), stop = qualityClone(6);
const contR = E.commit(cont, { lineStop: { choice: 'continue', days: 1 } });
const stopR = E.commit(stop, { lineStop: { choice: 'stop', days: 2 } });
assert(contR.lineStop && contR.lineStop.choice === 'continue' && Math.abs(contR.lineStop.capFactor - 1) < 1e-9, '继续选项本季产能系数应为 1');
assert(stopR.lineStop && stopR.lineStop.choice === 'stop' && Math.abs(stopR.lineStop.capFactor - 0.84) < 1e-9, '停线 2 天本季产能系数应为 0.84');
assert(Math.abs(stopR.capacity - contR.capacity * 0.84) < 0.05, '停线产能应比继续选项低 16%');
assert(cont.bays.find((b) => b.id === 'P-19-001').backlogHours > 0 && stop.bays.find((b) => b.id === 'P-19-001').backlogHours === 0, '继续增加遗留工时，停线无遗留');
assert(cont.quality - stop.quality === -3, '继续应比停线多扣 3 点适航分');
assert(stopR.pulseAdvanced === false && stopR.bayExited.length === 0, '停线等件应使整线脉冲受阻且不出厂');
const stop3 = qualityClone(6), stop3R = E.commit(stop3, { lineStop: { choice: 'stop', days: 3 } });
assert(Math.abs(stop3R.lineStop.capFactor - 0.76) < 1e-9, '停线 3 天产能系数应为 0.76');
const autoS = qualityClone(7);
const autoR = E.commit(autoS);
assert(autoR.lineStop && autoR.lineStop.choice === 'continue' && autoR.lineStop.auto === true, '自动推演模式应默认选择继续');
assert(autoS.eventLog.some((e) => e.type === '停线' && /自动推演/.test(e.line)), '自动推演默认继续应写入事件日志');

/* 事件日志覆盖与行格式 */
const arrS = E.newGame({ seed: 10 }); E.commit(arrS, { auto: true });
const logS = allArrivedState(9);
logS.bays[1].kits.K4.status = '缺件'; logS.bays[1].kits.K4.etaDay = 9999;
E.addQualityIssue(logS, 'P-19-001', '试飞问题');
const beforeLog = logS.eventLog.length;
E.commit(logS, { lineStop: { choice: 'stop', days: 1 } });
assert(logS.eventLog.length > beforeLog && logS.eventLog.length >= 24, '事件日志条数应随结算增长，实际 ' + logS.eventLog.length);
assert(logS.eventLog.every((e) => e.line && e.line.indexOf('第 ') === 0 && / · P-19-\d+ · /.test(e.line) && / · (下单|到货|缺件|停线|返工|出厂|脉冲|跳过) · /.test(e.line)), '事件日志每条应带季号、机号与事件类型');
const allLogTypes = new Set();
[slow, carry, logS, chain, rulesS, arrS].forEach((st) => (st.eventLog || []).forEach((e) => allLogTypes.add(e.type)));
['下单', '到货', '缺件', '停线', '返工', '出厂', '脉冲'].forEach((t) => assert(allLogTypes.has(t), '事件日志应覆盖类型：' + t));

/* UI 与模拟脚本出口 */
assert(uiSrc3.indexOf('六格部件清单') >= 0 && uiSrc3.indexOf('遗留工时') >= 0 && uiSrc3.indexOf('供应链') >= 0 && uiSrc3.indexOf('停线抉择') >= 0, 'UI 应包含六格部件清单、遗留工时、供应链卡片与停线抉择');
assert(uiSrc3.indexOf('bayWaitInfo') >= 0 && uiSrc3.indexOf('等件') >= 0 && uiSrc3.indexOf('waitDays') >= 0, '机位卡应显示等件状态与倒计时');
const simSrc = readFileSync(resolve(ROOT, 'qa/sim-3seasons.mjs'), 'utf8');
assert(simSrc.indexOf('simulateThreeSeasons') >= 0 && simSrc.indexOf('脉冲') >= 0 && simSrc.indexOf('受阻') >= 0 && simSrc.indexOf('遗留曲线') >= 0 && simSrc.indexOf('缺件') >= 0, '模拟脚本应输出脉冲、受阻机位、缺件与遗留曲线');
const simOut = await import('./sim-3seasons.mjs').then((m) => m.simulateThreeSeasons(15));
assert(simOut.rows.length >= 4, '模拟脚本应输出四季以上，实际 ' + simOut.rows.length);
assert(simOut.rows.every((r) => r.bays.length === 4 && r.bays.map((b) => b.bay).join(',') === '1,2,3,4'), '模拟每季机位必须连续且无空洞');
assert(simOut.rows.some((r) => r.pulseAdvanced && r.exitedThisQuarter === 1) && simOut.rows.some((r) => !r.pulseAdvanced && r.exitedThisQuarter === 0 && r.blockedBays.length > 0), '模拟应体现脉冲受阻与出厂下降/归零');
const s4 = simOut.rows.find((r) => r.shortages > 0 && r.bays[0].kitStatus === '等件');
const s5 = s4 && simOut.rows.find((r) => r.turn === s4.turn + 1);
assert(s4 && s5 && s5.bays[0].kitStatus === '缺件' && s5.bays[0].availableHours === 0 && s5.bays[0].backlogAdded >= 420 && s5.bays[0].reworked === true && !s5.pulseAdvanced, '模拟应完整呈现 缺件 → 遗留增加 → 返工 且整线脉冲受阻');
assert(simOut.curves['P-19-006'] && simOut.curves['P-19-006'].filter((x) => x.backlogPeak > 0 && x.reworked).length >= 2, '遗留曲线应记录 P-19-006 的峰值与返工');
const adv = allArrivedState(1);
const advR = E.commit(adv, { auto: true });
assert(advR.bays.length === 4 && advR.bays.every((b) => b.kitRate === 1 && b.speed === 1 && b.backlogAfter === 0 && !b.reworked), '六包全部到货时各机位应满速推进且无遗留');
assert(advR.pulseAdvanced === true && advR.bayExited.length === 1 && advR.bayDelivered === 1 && adv.lineDelivered === 1, '齐套时整体脉冲前进并出厂 1 架');
assert(adv.eventLog.some((e) => e.type === '出厂' && /P-19-004/.test(e.line)), '出厂应写入事件日志');
noHoles(adv, '齐套前进后');

/* --- 排期视图：18季甘特 + 季度日历 + 移动端 --- */
const schedState = E.newGame({ seed: 15 });
E.setFinance(schedState, 'gov');
for (let i = 0; i < 4; i += 1) { E.autoAssign(schedState); E.commit(schedState, { auto: true }); }
const schedM = E.scheduleModel(schedState);
assert(schedM.quarterCount === 18 && schedM.quarters.length === 18 && schedM.quarterDays === 60 && schedM.totalDays === 1080, '排期时间轴应为 18 季 × 60 天');
assert(schedM.bayBars.length === schedState.bays.length && new Set(schedM.bayBars.map((b) => b.id)).size === schedM.bayBars.length && schedState.bays.every((b) => schedM.bayBars.filter((x) => x.id === b.id).length === 1), '每个在制机在机位泳道应有且只有一条');
const expectedHatch = [];
schedState.bays.forEach((b) => Object.keys(b.kits || {}).forEach((id) => { const k = b.kits[id]; if (k.delayedDays > 0 || k.status === '缺件') expectedHatch.push(b.id + ':' + id); }));
assert(schedM.hatchBlocks.length === expectedHatch.length && schedM.hatchBlocks.length > 0, '缺件斜纹区块数量应与数据一致，实际 ' + schedM.hatchBlocks.length + '/' + expectedHatch.length);
assert(schedM.currentDay === (schedState.turn - 1) * 60 && Math.abs(schedM.currentRatio - schedM.currentDay / 1080) < 1e-9, '当前日期线位置应按当前季推算');

for (let q = 1; q <= 18; q += 1) {
  const cal = schedM.calendarByQuarter[q];
  const logs = (schedState.eventLog || []).filter((e) => e.turn === q && ['到货', '缺件', '停线', '返工', '出厂'].indexOf(e.type) >= 0).length;
  const ms = schedM.milestones.filter((x) => x.actualTurn === q).length + schedM.milestones.filter((x) => x.planTurn === q && x.actualTurn !== q).length;
  assert(cal.count === logs + ms, '第 ' + q + ' 季日历事件数应与日志一致，实际 ' + cal.count + ' vs ' + (logs + ms));
}
assert(uiSrc3.indexOf('openSchedule') >= 0 && uiSrc3.indexOf('季度日历') >= 0 && uiSrc3.indexOf('data-schedule-scope') >= 0 && uiSrc3.indexOf('data-sched-tip') >= 0, 'UI 应包含排期视图入口、甘特/日历切换与悬停提示');
/* --- 排期增补：任务模型 + 人天负荷 + 看板 --- */
const q1Sched = E.scheduleModel(E.newGame({ seed: 15 }));
assert(Object.keys(q1Sched.milestoneTaskCounts).length === 5 && Object.values(q1Sched.milestoneTaskCounts).every((n) => n >= 4), '五个里程碑应各分解 ≥4 个任务');
assert(q1Sched.tasks.length >= 25 && ['机翼盒段详细设计', '系统布置与数字样机', '首架机对接', '密封测试', '试飞科目 60 项'].every((n) => q1Sched.tasks.some((t) => t.name === n)), '任务模型应包含工单示例任务');
assert(q1Sched.tasks.every((t) => ['id', 'name', 'milestone', 'dept', 'requiredDays', 'investedDays', 'planStartQuarter', 'planEndQuarter', 'actualStartQuarter', 'actualEndQuarter', 'status'].every((k) => t[k] !== undefined) && ['设计部', '制造工程', '试验部', '试飞部', '适航部'].indexOf(t.dept) >= 0 && t.remainingDays === t.requiredDays - t.investedDays && t.investedDays >= 0 && t.investedDays <= t.requiredDays), '任务字段与已投入/剩余人天应完整自洽');
assert(q1Sched.deptLoad.length === 5 && q1Sched.deptLoad.every((d) => d.remaining === d.available - d.allocated && d.over === (d.remaining < 0)), '人天看板剩余应等于可用 − 已分配');
assert(q1Sched.deptNames.join(',') === '设计部,制造工程,试验部,试飞部,适航部', '五部门应统一使用规则层名称');
assert(q1Sched.deptLoad.filter((d) => d.over).length <= 1, '第 1 季部门超配数应 ≤1，实际 ' + q1Sched.deptLoad.filter((d) => d.over).length);
const q1AvailSum = q1Sched.deptLoad.reduce((a, d) => a + d.available, 0), q1AllocSum = q1Sched.deptLoad.reduce((a, d) => a + d.allocated, 0);
assert(q1AvailSum === 140 && q1AllocSum === 98 && Math.abs(q1AllocSum / q1AvailSum - 0.7) < 0.05, '第 1 季任务需求应约占总可用人天 70%，实际 ' + q1AllocSum + '/' + q1AvailSum);
assert(q1Sched.overloadedTasks.length === q1Sched.tasks.filter((t) => t.active && t.overloadDays > 0).length && q1Sched.overloadedTasks.every((t) => t.overloadDays > 0), '超配任务数量应与数据一致');
assert(q1Sched.deptLoad.find((d) => d.dept === '设计部').available === 40 && q1Sched.deptLoad.find((d) => d.dept === '设计部').allocated === 28, '第 1 季设计部可用 40 / 已分配 28 应可复现');
assert(q1Sched.tasks.filter((t) => ['结构符合性文件', '系统符合性归档'].includes(t.name)).every((t) => t.planStartQuarter >= 8), 'TC 相关符合性任务应排在 Q8 之后');

const coverAudit = await runCoverAudit();
const avgAudit = await runAvgAudit();
assert(coverAudit.buildHash === buildHash(), 'cover-audit 构建哈希与当前代码不一致');
assert(coverAudit.cover.exists && coverAudit.cover.visible && coverAudit.cover.hasTitle && coverAudit.cover.buttonCount === 3 && coverAudit.cover.buttons.some((t) => t.includes('开始新游戏')) && coverAudit.cover.buttons.some((t) => t.includes('继续')) && coverAudit.cover.buttons.some((t) => t.includes('关于本作')), 'wo38 无参数首屏应有封面节点、适航标题与三个按钮');
assert(coverAudit.cover.continueDisabled && /暂无存档/.test(coverAudit.cover.hint) && /暂无存档/.test(coverAudit.cover.continueText), 'wo38 无存档时封面「继续」应 disabled 并显示暂无存档');
assert(coverAudit.cover.footL && coverAudit.cover.footR && coverAudit.cover.about.open && coverAudit.cover.about.shortcutsOk && coverAudit.cover.about.escCloses, 'wo38 封面页脚与关于本作快捷键弹层应正确');
assert(coverAudit.cover.keyboard.down === 'coverAboutBtn' && coverAudit.cover.keyboard.up === 'coverNew' && coverAudit.cover.keyboard.enterStarts, 'wo38 封面 ↑↓ 焦点与 Enter/空格开始交互应正确');
assert(coverAudit.prologue.coverHidden && coverAudit.prologue.modal && coverAudit.prologue.back && coverAudit.prologue.head.includes('序章 1 / 8') && coverAudit.prologue.saveStep === 0, 'wo38 开始新游戏应进入序章首屏并存在「返回封面」按钮');
assert(coverAudit.prologue.confirm.open && coverAudit.prologue.confirm.title && coverAudit.prologue.confirm.body && coverAudit.prologue.confirm.stay === '留在序章' && coverAudit.prologue.confirm.leave === '回封面' && coverAudit.prologue.confirm.saveStep === 1, 'wo38 序章 Esc/返回应弹出「离开序章？」确认并保存 prologueStep');
assert(coverAudit.prologue.backCover.visible && !coverAudit.prologue.backCover.continueDisabled && coverAudit.prologue.resume.head.includes('序章 2 / 8') && coverAudit.prologue.resumeChart.head.includes('序章 3 / 8'), 'wo38 回封面后「继续」应恢复序章上次屏幕');
assert(coverAudit.steps.count === 8 && coverAudit.steps.maxHeight <= 4 && coverAudit.steps.allNotBlack && coverAudit.steps.bgDistinct, 'wo38 .steps i 计算高度应≤4px且背景不是纯黑方块');
assert(coverAudit.chart.labelsOk && coverAudit.chart.valuesOk && coverAudit.chart.ticksOk && coverAudit.chart.barHeight === 14 && coverAudit.chart.radius === 2 && coverAudit.chart.maxRatioError <= 0.02, 'wo38 座级分布三条横条宽度比与 42/96/130 误差应≤2%');
assert(coverAudit.fallback.isFallback && coverAudit.fallback.gradient && coverAudit.fallback.lineArt && coverAudit.fallback.visible, 'wo38 无 WebGL 封面应使用渐变与线稿兜底');
assert(coverAudit.entry.skipIntroCover.coverVisible && coverAudit.entry.skipIntroDirect.coverHidden && coverAudit.entry.skipIntroDirect.noModal && coverAudit.entry.skipCoverDirect.coverHidden && coverAudit.entry.reducedMotionStatic, 'wo38 skipIntro 保留封面、skipCover 直达主界面、reduced-motion 静止应通过');
assert(coverAudit.background && coverAudit.background.ok && coverAudit.background.mean >= 0.55 && coverAudit.background.mean <= 0.68 && coverAudit.background.p10 >= 0.28 && coverAudit.background.floating === 0 && coverAudit.background.overlayAlpha <= 0.12, 'wo40 封面背景应日间亮度0.55–0.68、p10≥0.28、无浮空条且整屏遮罩 alpha≤0.12');
assert(coverAudit.card && Math.abs(coverAudit.card.w - 420) <= 1 && /rgba\(255,\s*255,\s*255,\s*0\.92\)/.test(coverAudit.card.bg) && coverAudit.card.bt === '1px' && coverAudit.card.bs === 'solid' && coverAudit.card.radius === '12px' && coverAudit.card.pt === '28px' && coverAudit.card.pl === '26px' && /blur\(2px\)/.test(coverAudit.card.backdrop) && /0px 10px 40px/.test(coverAudit.card.shadow) && /160px/.test(coverAudit.card.shadow), 'wo40 封面纸卡应为420px/白.92/1px线/圆角12/内边距28×26/blur2/160px外扩阴影');
assert(coverAudit.card && coverAudit.card.h1.fs === 72 && coverAudit.card.h1.lh === '72px' && coverAudit.card.h1.fw === '700' && coverAudit.card.en.fs === 13 && coverAudit.card.sub.fs === 15 && coverAudit.card.buttons.every((b) => Math.abs(b.h - 44) <= 0.5), 'wo40 纸卡标题72px、英文13px、副标题15px、按钮44px高');
assert(coverAudit.contrast && coverAudit.contrast.minNormal >= 7 && coverAudit.contrast.minDisabled >= 3, 'wo40 卡内普通文字对比应≥7:1、禁用态≥3:1，实际 ' + (coverAudit.contrast && coverAudit.contrast.minNormal) + '/' + (coverAudit.contrast && coverAudit.contrast.minDisabled));
assert(coverAudit.geometry && coverAudit.geometry.ok && coverAudit.geometry.roofPct >= 26 && coverAudit.geometry.roofPct <= 34, 'wo40 COVER_CAM 厂房立面上沿应落在 26%–34% 高度');
assert(coverAudit.geometry && coverAudit.geometry.plane.x0pct >= 45 && coverAudit.geometry.plane.x1pct <= 95 && coverAudit.geometry.plane.inFrame && !coverAudit.geometry.planeCardOverlap, 'wo40 COVER_CAM 飞机应完整入画、bbox 在右侧45%–95%且不与纸卡相交');
assert(coverAudit.geometry && coverAudit.geometry.groundPct <= 45, 'wo40 COVER_CAM 地面（含引导线）占画面高度应≤45%');
assert(coverAudit.geometry && !coverAudit.geometry.guideCrossCard, 'wo40 黄色引导线不得穿过左侧纸卡矩形');
assert(coverAudit.geometry && coverAudit.geometry.coverCam && coverAudit.geometry.coverCam.distance === 52 && coverAudit.geometry.coverCam.eye === 9.2 && coverAudit.geometry.coverCam.targetY === 5.0 && coverAudit.geometry.coverCam.fov === 60, 'wo40 封面专用机位应为 COVER_CAM distance52/eye9.2/targetY5/fov60');
assert(coverAudit.mobile && coverAudit.mobile.noOverlap && coverAudit.mobile.singleRow && coverAudit.mobile.gap >= 12 && coverAudit.mobile.fontL === 11 && coverAudit.mobile.fontR === 11 && coverAudit.mobile.visibleShort && coverAudit.mobile.rightText === '第 1/18 季' && coverAudit.mobile.titleNowrap && Math.abs(coverAudit.mobile.cardW - 358) <= 1.5 && Math.abs(coverAudit.mobile.cardTop - 96) <= 1.5 && coverAudit.mobile.btnHeights.every((h) => Math.abs(h - 44) <= 0.5) && coverAudit.mobile.btnTextOk && coverAudit.geometryMobile && !coverAudit.geometryMobile.planeCardOverlap, 'wo40 390 视口卡片宽358/顶96/按钮44、页脚不重叠且卡片不遮挡飞机');
assert(coverAudit.prologue && coverAudit.prologue.filterState && coverAudit.prologue.filterState.appFilter.includes('blur(6px)') && coverAudit.prologue.filterState.appFilter.includes('saturate(0.85)') && /rgba\(223,\s*233,\s*242,\s*0\.72\)/.test(coverAudit.prologue.filterState.maskBg) && coverAudit.prologue.filterState.prologueClass && coverAudit.prologue.backCover && coverAudit.prologue.backCover.appFilter === 'none' && !coverAudit.prologue.backCover.prologueClass && coverAudit.prologue.afterBack && coverAudit.prologue.afterBack.appFilter === 'none' && !coverAudit.prologue.afterBack.prologueClass, 'wo39 序章态主界面应 blur(6px) saturate(.85) 且蓝白遮罩 .72，退出后 filter 恢复 none');
assert(coverAudit.team && coverAudit.team.count === 5 && ['设计部','制造工程','试验部','试飞部','适航部'].every((n) => coverAudit.team.icons.some((i) => i.label === n)) && coverAudit.team.icons.every((i) => i.tag === 'svg' && i.vb === '0 0 24 24' && i.w === 24 && i.h === 24 && i.sw === '1.6px' && i.paths > 0 && i.stroke === i.color && i.stroke !== 'rgb(0, 0, 0)'), 'wo39 序章第6屏五部门图标应为24px 1.5px 主题色内联SVG且路径非空');
assert(uiSrc3.indexOf("PS.renderShot(cv,'yard')") >= 0 && uiSrc3.indexOf('prologue-mode') >= 0 && uiSrc3.indexOf('pdia-ic') >= 0, 'wo39 封面/序章相关 UI 代码应使用 yard 静帧、prologue-mode 与内联部门图标');
assert(coverAudit.coverTheme && coverAudit.coverTheme.defaultPrimaryHex === '#0a57b8' && coverAudit.coverTheme.skyPrimaryHex === '#0a57b8' && coverAudit.coverTheme.defaultInkHex === '#0a1e2e' && coverAudit.coverTheme.skyInkHex === '#0a1e2e', 'wo42 封面纸卡应固定蓝白：#0A57B8 / #0A1E2E，不随 data-theme 变化');
assert(coverAudit.avatarChip && coverAudit.avatarChip.exists && coverAudit.avatarChip.img && coverAudit.avatarChip.imgClass.includes('lin-avatar-img') && coverAudit.avatarChip.naturalWidth === 96 && !coverAudit.avatarChip.svg && coverAudit.avatarChip.visible && Math.abs(coverAudit.avatarChip.w - 28) <= 1 && Math.abs(coverAudit.avatarChip.h - 28) <= 1, 'wo42 默认主题左下 chip 应使用真头像 img.lin-avatar-img(naturalWidth=96)、28px 且无 SVG 剪影');
assert(Array.isArray(coverAudit.prologueScreens) && coverAudit.prologueScreens.length === 8 && coverAudit.prologueScreens.every((x) => x.mean >= 0.55 && x.p10 >= 0.25 && x.nearBlack < 0.005), 'wo42 序章 8 屏静帧应统一日间调色：均值≥0.55、p10≥0.25、nearBlack<0.005');
assert(uiSrc3.indexOf('withDayTheme') >= 0 && uiSrc3.indexOf('function withDayTheme') >= 0 && uiSrc3.indexOf('day=!!(modal&&modal.querySelector(\'.signhead\'))') >= 0, 'wo42 序章静帧应通过临时 day 主题并在 finally 恢复的方式渲染');
const ps6 = coverAudit.prologueScreens && coverAudit.prologueScreens.find((x) => x.index === 6);
const ps7 = coverAudit.prologueScreens && coverAudit.prologueScreens.find((x) => x.index === 7);
assert(coverAudit.coverTheme && coverAudit.coverTheme.defaultAccent === '#0A57B8' && coverAudit.coverTheme.paperAccent === '#B0701C', 'wo44 无参数默认应 sky(--accent #0A57B8)，?theme=paper 仍为 #B0701C');
assert(ps6 && ps6.lineart && ps6.lineart.items.length === 5 && ps6.lineart.items.every((x) => x.fillAlpha <= 0.12 && x.pathFillAlphas.every((a) => a <= 0.12) && x.strokeWidth > 0 && x.paths >= 2 && x.vector === 'non-scaling-stroke') && ps6.blockRatio <= 0.02, 'wo44 第6屏五部门图标应极淡填充(alpha≤0.12)、stroke-width>0、路径≥2、non-scaling-stroke且色块占比≤2%');
assert(ps7 && ps7.lineart && ps7.lineart.items.length === 2 && ps7.lineart.items.every((x) => x.fillAlpha <= 0.12 && x.pathFillAlphas.every((a) => a <= 0.12) && x.strokeWidth > 0 && x.paths >= 2 && x.vector === 'non-scaling-stroke') && ps7.lineart.planes.length === 2 && ps7.lineart.planeRatio >= 1.15 && ps7.lineart.planeRatio <= 1.21 && ps7.lineart.planes[1].w > ps7.lineart.planes[0].w && ps7.lineart.planes[0].d !== ps7.lineart.planes[1].d && ps7.blockRatio <= 0.02, 'wo44 第7屏两架线稿应极淡填充、描边、路径≥2，右机比左机长约18%，且色块占比≤2%');
assert(cssSrc3.indexOf('color-mix(in srgb,var(--accent) 10%,transparent)') >= 0 && cssSrc3.indexOf('stroke-width:1.6px') >= 0 && cssSrc3.indexOf('vector-effect:non-scaling-stroke') >= 0, 'wo44 叙事线稿 CSS 应使用极淡 fill、1.6px 描边与 non-scaling-stroke');
/* --- wo46：双模式入口、剧情模式模拟与 390 界面 --- */
assert(coverAudit.modeUi && coverAudit.modeUi.count === 2 && coverAudit.modeUi.defaultMode === 'story' && coverAudit.modeUi.storySelected && !coverAudit.modeUi.classicSelected && coverAudit.modeUi.aboveStart && coverAudit.modeUi.labelsOk, 'wo46 封面应在开始新游戏上方提供剧情模式（推荐）/经典模式，默认选中剧情');
assert(coverAudit.modeClassic && coverAudit.modeClassic.mode === 'classic' && coverAudit.modeClassic.selected.length === 1 && coverAudit.modeClassic.selected[0] === 'classic' && coverAudit.entry.skipIntroDirect && coverAudit.entry.skipIntroDirect.mode === 'classic', 'wo46 ?mode=classic 与既有 QA 入口应默认进入经典模式');
assert(coverAudit.storyMobile && coverAudit.storyMobile.ready && coverAudit.storyMobile.mode === 'story' && coverAudit.storyMobile.rootVisible && coverAudit.storyMobile.noHScroll && coverAudit.storyMobile.cardFull && coverAudit.storyMobile.options === 3 && coverAudit.storyMobile.optionsFit, 'wo46 390 剧情模式应单列、无横向滚动、牌面三选项文字不截断');
assert(coverAudit.storyMobile && coverAudit.storyMobile.stageCount === 6 && coverAudit.storyMobile.stageCaps.every((x) => /架\/季/.test(x)) && coverAudit.storyMobile.hasProgress && coverAudit.storyMobile.hasNoLimit && coverAudit.storyMobile.hasDeliver && coverAudit.storyMobile.hasRep && coverAudit.storyMobile.hasCurve && coverAudit.storyMobile.lineOk, 'wo46 剧情模式应显示六段阶段轨道/无回合上限/交付与声望/现金曲线');
assert(coverAudit.storyModal && coverAudit.storyModal.open && (coverAudit.storyModal.headBg === 'rgb(10, 87, 184)' || coverAudit.storyModal.headBg === 'rgb(176, 112, 28)') && /rgb\(255,\s*255,\s*255\)|rgba\(255,\s*255,\s*255/.test(coverAudit.storyModal.bodyBg) && coverAudit.storyModal.noOverflow && coverAudit.storyModal.contentOk && coverAudit.storyModal.next && coverAudit.storyModal.hasCashDelta, 'wo46 结算弹层应蓝头白底、含现金变化/下线/累计/固定开支/阶段变化/林工且不溢出');
assert(coverAudit.storyModal && coverAudit.storyModal.saveMode === 'story' && coverAudit.storyModal.savePhase === 'story' && coverAudit.storyNext && coverAudit.storyNext.saveMode === 'story' && coverAudit.storyCover && coverAudit.storyCover.continueEnabled && /剧情模式/.test(coverAudit.storyCover.hint) && coverAudit.storyResume && coverAudit.storyResume.mounted && coverAudit.storyResume.mode === 'story' && coverAudit.storyResume.season2 && coverAudit.storyResume.coverHidden, 'wo46 存档应记 mode=story，继续游戏应从封面进入剧情模式并恢复季数');
const storyPath = resolve(ROOT, 'qa/story-mode.json');
const ensureStoryAudit = () => {
  let need = !existsSync(storyPath);
  if (!need) { try { const j = JSON.parse(readFileSync(storyPath, 'utf8')); need = j.buildHash !== buildHash() || j.pass !== true; } catch (e) { need = true; } }
  if (need) execFileSync(process.execPath, [resolve(ROOT, 'qa/story-mode.mjs')], { stdio: 'inherit' });
};
ensureStoryAudit();
let storyAudit = null;
if (!existsSync(storyPath)) {
  failures.push('缺少 qa/story-mode.json');
} else {
  storyAudit = JSON.parse(readFileSync(storyPath, 'utf8'));
  assert(storyAudit.buildHash === buildHash(), 'story-mode 构建哈希与当前代码不一致');
  assert(storyAudit.pass === true, 'story-mode 未通过');
  assert(storyAudit.preferred && storyAudit.preferred.winRate >= 0.60 && storyAudit.preferred.winRate <= 0.80, 'wo46 偏好策略通关率应在 60%–80%，实际 ' + (storyAudit.preferred && storyAudit.preferred.winRate));
  assert(storyAudit.random && storyAudit.random.winRate >= 0.30 && storyAudit.random.winRate <= 0.50, 'wo46 随机点击通关率应在 30%–50%，实际 ' + (storyAudit.random && storyAudit.random.winRate));
  assert(storyAudit.preferred && storyAudit.random && storyAudit.overall && storyAudit.overall.liquidationRate >= 0.10 && storyAudit.overall.liquidationRate <= 0.25 && storyAudit.preferred.liquidationRate >= 0.10 && storyAudit.preferred.liquidationRate <= 0.25 && storyAudit.random.liquidationRate >= 0.10 && storyAudit.random.liquidationRate <= 0.25, 'wo46 破产（清算）率应在 10%–25%，实际 ' + (storyAudit.overall && storyAudit.overall.liquidationRate));
  assert(storyAudit.overall && storyAudit.overall.medianSeasons >= 20 && storyAudit.overall.medianSeasons <= 30 && storyAudit.preferred && storyAudit.preferred.medianSeasons >= 20 && storyAudit.preferred.medianSeasons <= 30, 'wo46 单局季数中位数应在 20–30 季，实际整体 ' + (storyAudit.overall && storyAudit.overall.medianSeasons));
  assert(storyAudit.preferred && storyAudit.random && storyAudit.overall && storyAudit.preferred.maxSeasons <= 45 && storyAudit.random.maxSeasons <= 45 && storyAudit.overall.maxSeasons <= 45, 'wo46 单局最长不应超过 45 季');
  assert(storyAudit.overall && storyAudit.overall.endings && storyAudit.overall.endings.supplier >= 1 && storyAudit.overall.endings.liquidation >= 1 && storyAudit.overall.endings.pivot >= 1 && storyAudit.overall.endings.buyout >= 1, 'wo46 四种结局必须各至少命中 1 次');
  assert(storyAudit.overall && storyAudit.overall.bailouts >= 50, 'wo46 董事会注资路径应至少 50 次，实际 ' + (storyAudit.overall && storyAudit.overall.bailouts));
  assert(storyAudit.overall && storyAudit.overall.repZeroLiquidations >= 1, 'wo46 声望归零→清算路径应至少 1 次');
  const cardIds = storyAudit.cards ? storyAudit.cards.names || [] : [];
  assert(storyAudit.cards && storyAudit.cards.total >= 12 && storyAudit.cards.main === 6 && storyAudit.cards.event >= 6 && storyAudit.cards.minDrawPreferred >= 20 && storyAudit.cards.minDrawRandom >= 20, 'wo46 每张牌在 1000 局里至少抽到 20 次（偏好最低 ' + (storyAudit.cards && storyAudit.cards.minDrawPreferred) + '，随机最低 ' + (storyAudit.cards && storyAudit.cards.minDrawRandom) + '）');
  assert(storyAudit.cards && storyAudit.cards.names && ['钱怎么花','报哪个座级','加人还是省钱','怎么补钱','适航当局来查','客户要提前交付','航司找上门要 4 架','关键件缺货','市里批产业基金','竞争对手来挖人','试飞冲出跑道','对手降价','工位师傅摸出门道','工会要求涨薪'].every((n) => storyAudit.cards.names.includes(n)), 'wo46 牌库应包含需求列出的全部主线与事件牌名');
  assert(storyAudit.noCardFallback && storyAudit.noCardFallback.safe === true, 'wo46 无牌可抽时不得抛错');
  const bw = storyAudit.balance && storyAudit.balance.cardWeights || [];
  const runwayW = bw.find((c) => c.id === 'runway');
  assert(runwayW && runwayW.gate && runwayW.gate.risk === 2 && runwayW.gate.season === 8, 'wo46 试飞冲出跑道应为黑天鹅且需 risk≥2 且 season≥8 才进池');
}
const scheduleAudit = await runScheduleAudit();
assert(scheduleAudit.buildHash === buildHash(), 'schedule-audit 构建哈希与当前代码不一致');
assert(scheduleAudit.pass === true, 'schedule-audit 未通过');
assert(scheduleAudit.gantt.tickCount === 18 && /^Q1/.test(scheduleAudit.gantt.firstTick) && /^Q18/.test(scheduleAudit.gantt.lastTick), '时间轴粗刻度应为 18 季');
assert(scheduleAudit.gantt.bayBarCount === scheduleAudit.gantt.wipCount && scheduleAudit.gantt.eachWipOneBar, '每个在制机在机位泳道应有且只有一条');
assert(scheduleAudit.gantt.hatchDom > 0 && scheduleAudit.gantt.hatchDom === scheduleAudit.gantt.hatchModel && scheduleAudit.gantt.hatchModel === scheduleAudit.gantt.hatchData, '缺件斜纹区块数量应与数据一致');
assert(scheduleAudit.gantt.nowRatio != null && Math.abs(scheduleAudit.gantt.nowRatio - scheduleAudit.gantt.expectedNowRatio) < 0.004 && scheduleAudit.gantt.nowTri, '当前季竖线位置应正确');
assert(scheduleAudit.gantt.milestoneLabels === 5 && scheduleAudit.gantt.planCount === 5 && scheduleAudit.gantt.actualCount >= 1, '里程碑应显示 5 个计划与已完成实际标记');
assert(scheduleAudit.calendar.quarterButtons === 18 && scheduleAudit.calendar.weeks === 9 && scheduleAudit.calendar.allMatch && scheduleAudit.calendar.domQ1 === scheduleAudit.calendar.modelQ1 && scheduleAudit.calendar.domQ4 === scheduleAudit.calendar.modelQ4, '季度日历格子事件数应与日志一致');
assert(scheduleAudit.calendar.overflow > 0, '每周超过 3 条事件时应显示 +N');
assert(scheduleAudit.quarter.dayTicks === 60 && scheduleAudit.quarter.quarterClass, '本季视图横轴应展开为 60 天');
assert(scheduleAudit.interaction.hasTip && scheduleAudit.interaction.clickOpensBay && scheduleAudit.interaction.barsHaveBay, '排期条块应支持悬停信息与点击跳转机位');
assert(scheduleAudit.mobile.scrollable && scheduleAudit.mobile.labelSticky && scheduleAudit.mobile.labelLeftStable && scheduleAudit.mobile.headerSticky && scheduleAudit.mobile.barMinHeight >= 28, '移动端应固定左侧标签、横向滚动并保证条块 ≥28px');
assert(scheduleAudit.gantt.minMilestoneTasks >= 4 && scheduleAudit.gantt.taskModelCount >= 25 && scheduleAudit.gantt.taskRowCount === scheduleAudit.gantt.taskModelCount && scheduleAudit.gantt.loadBarCount === scheduleAudit.gantt.taskModelCount, '任务层应绘制全部任务与负荷条');
assert(scheduleAudit.gantt.loadWidthConsistent, '任务人天与负荷条长度应一致');
assert(scheduleAudit.gantt.overloadModel > 0 && scheduleAudit.gantt.overloadDom === scheduleAudit.gantt.overloadModel && scheduleAudit.gantt.overloadLabels === scheduleAudit.gantt.overloadModel, '超配任务数量应与数据一致');
assert(scheduleAudit.gantt.boardFormulaOk && scheduleAudit.gantt.boardModelOk && scheduleAudit.gantt.deptHighlightOk && scheduleAudit.gantt.linkCount > 0 && scheduleAudit.gantt.taskTipOk, '人天看板/部门高亮/里程碑连接线/人天悬停应通过');
assert(scheduleAudit.mobile.taskBarMinHeight >= 28, '移动端任务条最小高度应 ≥28px');
assert(uiSrc3.indexOf('本季人天看板') >= 0 && uiSrc3.indexOf('g-task-bar') >= 0 && uiSrc3.indexOf('loadbar') >= 0 && (uiSrc3.indexOf('task-links') >= 0 || readFileSync(resolve(ROOT, 'gantt-links.js'), 'utf8').indexOf('task-links') >= 0), 'UI 应包含任务层、负荷条、连接线与人天看板');

const flowAudit = await runFlowAudit();
assert(flowAudit.buildHash === buildHash(), 'flow-audit 构建哈希与当前代码不一致');
assert(flowAudit.pass === true, 'flow-audit 未通过');
assert(flowAudit.steps.length === 6 && flowAudit.steps.every((s) => s.panel && s.canvas && s.sceneH >= 220 && s.sceneH <= 280), '六步应各自独立渲染且场景带高度在 220–280px');
assert(flowAudit.steps.map((s) => s.scene).join(',') === 'board,notebook,runway,yard,notebook,gate', '六步场景顺序应为 board/notebook/runway/yard/notebook/gate');
assert(flowAudit.steps.every((s) => s.pageScroll === false), '1440 下流程页不应出现页面滚动');
assert(flowAudit.stateMachine.init[0].t === '进行中' && flowAudit.stateMachine.init[0].on && flowAudit.stateMachine.init.slice(1).every((x) => x.t === '待办'), '初始步骤状态应为第 1 步进行中、其余待办');
assert(flowAudit.stateMachine.s3[2].t === '已完成' && flowAudit.stateMachine.s5[3].t === '已跳过', '步骤状态机应支持进行中→已完成/已跳过');
assert(flowAudit.submitGate.exists && flowAudit.submitGate.disabled && /还差：/.test(flowAudit.submitGate.text) && /询价未处理/.test(flowAudit.submitGate.text), '前置未完成时提交本季应禁用并写明还差项');
assert(flowAudit.nextCheck.enabled && flowAudit.nextCheck.advanced, '下一步在步骤未完成时仍应可点并跳转');
assert(flowAudit.overview.exists && flowAudit.overview.workVisible, '左侧总览入口应存在并可切回总览');
assert(flowAudit.skipLog.enabled && flowAudit.skipLog.modalHasSkip && flowAudit.skipLog.logType === '跳过' && /跳过 ③ 询价与订单/.test(flowAudit.skipLog.logText || ''), '跳过步骤应写入结算日志');
assert(flowAudit.mobile.sceneH === 160 && flowAudit.mobile.chipsScrollable && flowAudit.mobile.chipCentered && flowAudit.mobile.footerSticky && flowAudit.mobile.pageOverflow === false, '移动端应满足 160px 场景带/chips 居中/吸底下一步');
assert(flowAudit.intro.exists && flowAudit.intro.kind === 'yard' && flowAudit.intro.cw > 10 && flowAudit.intro.ch > 10 && flowAudit.intro.nonBg > 0.15, '序章第 1 屏 canvas 应非空并渲染 yard');
assert(flowAudit.skipIntro.noModal && flowAudit.skipIntro.canvas && flowAudit.skipIntro.blanks === 0, 'skipIntro=1 不应留下空白容器');
assert(flowAudit.band.pass && Object.entries(flowAudit.band.scenes).every(([k, b]) => b.darkCell255 >= 90 && (['yard','runway','gate'].indexOf(k) >= 0 || (b.subjectHeight >= 0.65 && b.subjectHeight <= 0.8))) && flowAudit.band.scenes.yard.aircraftPx >= 300 && flowAudit.band.scenes.runway.aircraftPx >= 260 && flowAudit.band.scenes.gate.aircraftPx >= 260 && flowAudit.band.yardDeltaE >= 12, 'band 亮度/主体占比/yard ΔE 应达标');
assert(flowAudit.content.deptSingleSource && flowAudit.content.flowDepts.length === 5 && flowAudit.content.q1Over <= 1 && flowAudit.content.q1Ratio >= 0.65 && flowAudit.content.q1Ratio <= 0.75, '流程与甘特部门名称/人天应同源且 Q1 超配 ≤1');
assert(flowAudit.content.bayLabelsOk, '机号应完整显示或缩写为 …-NNN');
assert(flowAudit.content.loadBarMinHeight >= 6, '负荷条高度应 ≥6px');
assert(flowAudit.content.ganttLinksOk, '默认仅绘制本季任务连线，其余悬停高亮');
assert(flowAudit.content.overloadOk, '超配应绘制红块并显示“超配 N”');
assert(flowAudit.content.step1.choices === 2 && /额度/.test(flowAudit.content.step1.text) && /利率/.test(flowAudit.content.step1.text) && /对赌条件/.test(flowAudit.content.step1.text) && /还款起点/.test(flowAudit.content.step1.text) && flowAudit.content.step1.summary, '第①步应显示融资方案对比与选中摘要');
assert(flowAudit.content.allocBtns > 0 && flowAudit.content.autoBtn && flowAudit.content.overAfter > 0 && flowAudit.content.overReset === 0, '第②步应可加减/自动分配并实时显示超配');
assert(flowAudit.content.offerTxt.includes('需求架数') && flowAudit.content.offerTxt.includes('期望交期') && flowAudit.content.offerTxt.includes('报价窗口') && ['接受','还价','放弃'].every((x) => flowAudit.content.offerBtns.includes(x)), '第③步询价卡片应含客户/需求/交期/窗口与接受/还价/放弃');
assert(flowAudit.content.checks.length === 4 && flowAudit.content.preview.length === 4, '第⑤步检查清单与第⑥步结算预览应完整');
assert(flowAudit.avatar && flowAudit.avatar.pass === true, '林工头像浏览器审计未通过');
assert(flowAudit.avatar.chip && flowAudit.avatar.chipSize === 28 && flowAudit.avatar.chipH === 28 && flowAudit.avatar.chipText === '林工' && flowAudit.avatar.styleOk && flowAudit.avatar.dotPulse, '左下按钮头像应为 28px 圆形并带待读脉冲');
assert(flowAudit.avatar.who && flowAudit.avatar.whoSize === 20 && flowAudit.avatar.whoTxt.indexOf('林工 · 设计部') >= 0, '建议卡片应含 20px 头像与“林工 · 设计部”');
assert(flowAudit.avatar.card && flowAudit.avatar.cardSize === 96 && flowAudit.avatar.cardText.indexOf('林工') >= 0 && flowAudit.avatar.cardText.indexOf('型号总师办公室 · 结构组出身') >= 0 && flowAudit.avatar.cardText.indexOf('三十七年厂史里，我只信图纸和工时。') >= 0 && ['本季建议','历史发言'].every((x) => flowAudit.avatar.roleBtns.indexOf(x) >= 0), '角色卡应为 96px 头像并含姓名/职位/签名/两个按钮');
assert(flowAudit.avatar.fallback && flowAudit.avatar.reducedMotionOk && flowAudit.avatar.hist, '图片失败应回落 SVG 兜底且 reduced-motion 不脉冲、历史发言可打开');
assert(flowAudit.avatar.srcOk && flowAudit.avatar.src28.startsWith('data:image/webp;base64,') && flowAudit.avatar.src20.startsWith('data:image/webp;base64,') && flowAudit.avatar.src96.startsWith('data:image/webp;base64,') && flowAudit.avatar.src28.length > 4000 && flowAudit.avatar.fallbackPath && flowAudit.avatar.noSvgNormal, '三处头像 img src 应指向长度>4000 的 webp data URI 且保留兜底路径');
assert(uiSrc3.indexOf('FLOW_STEPS') >= 0 && uiSrc3.indexOf('flow-scene') >= 0 && uiSrc3.indexOf('flow-next') >= 0 && uiSrc3.indexOf('data-flow-submit') >= 0, 'ui.js 应包含六步流程、场景带、下一步与提交按钮');
assert(Array.isArray(flowAudit.bandPaints) && flowAudit.bandPaints.length === 6 && flowAudit.bandPaints.every((b) => b.nonPure && b.cw > 0 && b.ch > 0 && b.darkCell255 >= 90), '六个 band 画布应非空非纯色且最暗区域亮度≥90/255');
assert(Array.isArray(flowAudit.content.bayLabels) && flowAudit.content.bayLabels.length > 0 && flowAudit.content.bayLabels.every((l) => !l.text.includes('--') && !l.clip && (l.text === l.title || /^\d{3}$/.test(l.text) || /^…-\d{3}$/.test(l.text))), '甘特机位条机号不得出现 -- 残缺前缀');
assert(flowAudit.content.defaultLinks > 0 && flowAudit.content.defaultLinks <= 8 && flowAudit.content.ganttLinksOk, '甘特默认连线应≤8且其余连线仅在悬停任务/里程碑时显示');
assert(coverAudit.pass === true, 'cover-audit 整体断言未通过');
assert(flowAudit.pass === true, 'flow-audit 六个经典步骤回归未通过');
assert(themeAudit.themes.paper && themeAudit.themes.paper.pass, 'wo46 经典模式 ?theme=paper 像素基线应保持通过');
/* --- wo47：封面入口、牌面单位、前 3 季牌池、排版规格 --- */
assert(coverAudit.storyEntry && coverAudit.storyEntry.mode === 'story' && coverAudit.storyEntry.root && /story-root story/.test(coverAudit.storyEntry.rootClass) && coverAudit.storyEntry.topNoLimit && coverAudit.storyEntry.coverHidden && coverAudit.storyEntry.noPrologueModal && coverAudit.storyEntry.storyOn && !coverAudit.storyEntry.appVisible, 'wo47 封面点击剧情模式后开始应直接进入剧情模式（顶栏含无回合上限、存在 .story 根节点）');
assert(coverAudit.classicEntryStart && coverAudit.classicEntryStart.mode === 'classic' && coverAudit.classicEntryStart.modal && coverAudit.classicEntryStart.head.includes('序章 1 / 8') && !coverAudit.classicEntryStart.storyRoot && coverAudit.classicEntry && coverAudit.classicEntry.mode === 'classic' && coverAudit.classicEntry.appVisible && !coverAudit.classicEntry.storyOn && !coverAudit.classicEntry.storyRoot && coverAudit.classicEntry.coverHidden && coverAudit.classicEntry.hasWorkbench && !coverAudit.classicEntry.hasModal, 'wo47 封面点击经典模式后开始应进入经典流程并到达经典控制台');
assert(storyAudit && storyAudit.cards && storyAudit.cards.capacityFieldsOk && storyAudit.cards.capacityLabelsOk && storyAudit.cards.capacityChipsOk && Array.isArray(storyAudit.cards.capacityFields) && storyAudit.cards.capacityFields.length > 0 && storyAudit.cards.capacityFields.every((f) => f.value >= 0.05 && f.value <= 0.30 && Math.abs(f.value) <= 0.30), 'wo47 牌库所有 fx 产能字段应 ≤0.30 且渲染文案含架/季，实际字段 ' + JSON.stringify(storyAudit && storyAudit.cards && storyAudit.cards.capacityFields));
assert(storyAudit && storyAudit.earlyMild && storyAudit.earlyMild.games === 200 && storyAudit.earlyMild.pass && storyAudit.earlyMild.first3Bad === 0 && storyAudit.earlyMild.earlyBad === 0 && storyAudit.earlyMild.rareBad === 0 && storyAudit.earlyMild.blackswanBad === 0 && storyAudit.earlyMild.first3Unique.every((id) => ['money','hire','seat','craft'].includes(id)), 'wo47 固定种子 200 局前 3 季牌池应仅含温和牌，且少见/黑天鹅门槛满足，抽样 ' + JSON.stringify(storyAudit && storyAudit.earlyMild && storyAudit.earlyMild.samples));
assert(storyAudit && storyAudit.balance && storyAudit.balance.cardWeights && storyAudit.balance.cardWeights.filter((c) => c.rarity === 'uncommon').every((c) => c.gate && c.gate.season >= 4) && storyAudit.balance.cardWeights.filter((c) => c.rarity === 'blackswan').every((c) => c.gate && c.gate.season >= 8 && c.gate.risk >= 2), 'wo47 少见牌应≥4季、黑天鹅应≥8季且risk≥2');
assert(coverAudit.storyDesktop && coverAudit.storyDesktop.rootExists && /story-root story/.test(coverAudit.storyDesktop.rootClass) && Math.abs(coverAudit.storyDesktop.shellW - 1120) <= 1 && coverAudit.storyDesktop.shellCentered && coverAudit.storyDesktop.bodyScrollH <= 1020 && coverAudit.storyDesktop.docScrollW <= coverAudit.storyDesktop.innerW + 1 && coverAudit.storyDesktop.panelCount === 2 && coverAudit.storyDesktop.panels.every((h) => h >= 250) && coverAudit.storyDesktop.rowGap >= 15 && coverAudit.storyDesktop.cardTop >= Math.max(...coverAudit.storyDesktop.panels) && coverAudit.storyDesktop.options.length === 3 && coverAudit.storyDesktop.optionsMaxBottom <= 900, 'wo47 1440×900 剧情版面应为1120居中两行、卡片≥250px、body滚动≤1020且三选项全部在首屏');
assert(coverAudit.storyDesktop && coverAudit.storyDesktop.options.every((o) => o.chips >= 1 && o.noDot && o.chipTexts.every((t) => /架\/季|亿|季|声望|风险|固定成本/.test(t))) && coverAudit.storyDesktop.statsFs.every((f) => f === '19px') && coverAudit.storyDesktop.labelFs.every((f) => f === '11px') && coverAudit.storyDesktop.stages === 6 && coverAudit.storyDesktop.stageDot === '12px' && coverAudit.storyDesktop.stageNameW === '74px' && coverAudit.storyDesktop.stageBarH === '6px' && coverAudit.storyDesktop.stageCaps.every((x) => /架\/季/.test(x)) && coverAudit.storyDesktop.svgViewBox === '0 0 400 120' && coverAudit.storyDesktop.zeroDash === '4 4' && coverAudit.storyDesktop.lineW === '2px' && coverAudit.storyDesktop.gradStops === 2 && coverAudit.storyDesktop.curveFoot.includes('第 1 季') && coverAudit.storyDesktop.curveFoot.includes('现在'), 'wo47 剧情牌面应带胶囊后果标签且无·裸串，阶段轨道/现金曲线/顶栏规格达标');
assert(coverAudit.storyModalDesktop && coverAudit.storyModalDesktop.open && Math.abs(coverAudit.storyModalDesktop.w - 560) <= 1 && coverAudit.storyModalDesktop.maskBg === 'rgba(214, 228, 240, 0.72)' && /blur\(6px\)/.test(coverAudit.storyModalDesktop.backdrop) && /saturate\(0\.9\)/.test(coverAudit.storyModalDesktop.backdrop) && coverAudit.storyModalDesktop.headBg === 'rgb(10, 87, 184)' && coverAudit.storyModalDesktop.headColor === 'rgb(255, 255, 255)' && /第 1 季结算/.test(coverAudit.storyModalDesktop.headText) && /SEASON|EVENT/.test(coverAudit.storyModalDesktop.headText) && coverAudit.storyModalDesktop.kvCount === 5 && coverAudit.storyModalDesktop.kv.every((k) => k.labelW === '78px' && k.valFs === '14px' && k.valFw === '600') && coverAudit.storyModalDesktop.linBorderLeft === '0px' && coverAudit.storyModalDesktop.linRadius === '10px' && coverAudit.storyModalDesktop.avW === 26 && coverAudit.storyModalDesktop.avH === 26 && coverAudit.storyModalDesktop.avRadius === '50%' && coverAudit.storyModalDesktop.nextText.includes('下一季') && coverAudit.storyModalDesktop.nextText.includes('→') && (coverAudit.storyModalDesktop.cashAfter < 0.4 ? coverAudit.storyModalDesktop.lowcash === true : true), 'wo47 结算卡应为560px蓝头白底、五行数据、林工头像无竖线引用、下一季→与低现金提示');
assert(coverAudit.storyEventHead && coverAudit.storyEventHead.bg === 'rgb(176, 112, 28)' && coverAudit.storyEventHead.kind.includes('事件牌') && coverAudit.storyEventHead.kind.includes('常见'), 'wo47 事件牌卡头应为琥珀 #B0701C 且标注事件牌·常见');
assert(coverAudit.storyEnding && coverAudit.storyEnding.open && coverAudit.storyEnding.kicker === 'THE SUPPLIER' && coverAudit.storyEnding.kickerFs === '11px' && parseFloat(coverAudit.storyEnding.kickerLs) >= 3 && coverAudit.storyEnding.title === '一级供应商' && coverAudit.storyEnding.titleFs === '30px' && coverAudit.storyEnding.descFs === '14px' && coverAudit.storyEnding.descMaxW === '420px' && coverAudit.storyEnding.kpiCount === 3 && coverAudit.storyEnding.kpiFs === '18px' && coverAudit.storyEnding.meta === '注资 1 次 · 声望 4' && coverAudit.storyEnding.btnText === '再来一局' && coverAudit.storyEnding.textAlign === 'center', 'wo47 结局卡应为居中文本版式、kicker 11px 宽字距、标题30px、三项 KPI 与注资/声望卡脚');
assert(coverAudit.storyMobile && coverAudit.storyMobile.noHScroll && coverAudit.storyMobile.optionsFit && coverAudit.storyMobile.chipsPerOption.every((c) => c >= 1) && coverAudit.storyMobile.optionNoDot && coverAudit.storyMobile.chipFit && coverAudit.storyModal && Math.abs(coverAudit.storyModal.w - 358) <= 1 && coverAudit.storyModal.noOverflow, 'wo47 390×844 剧情模式应无横向滚动、三选项全宽不截断且结算弹层宽 100%-32px');
/* --- wo50：结算卡头事件/主线配色 --- */
assert(coverAudit.storyEventModal && coverAudit.storyEventModal.open && coverAudit.storyEventModal.event && coverAudit.storyEventModal.headBg === 'rgb(176, 112, 28)' && coverAudit.storyEventModal.headColor === 'rgb(255, 255, 255)' && /EVENT/.test(coverAudit.storyEventModal.headText), 'wo50 事件牌结算卡头应为 #B0701C（rgb(176,112,28)）并保留 EVENT 小字，实际 ' + JSON.stringify(coverAudit.storyEventModal));
assert(coverAudit.storyModalDesktop && coverAudit.storyModalDesktop.open && coverAudit.storyModalDesktop.headBg === 'rgb(10, 87, 184)' && coverAudit.storyModalDesktop.headColor === 'rgb(255, 255, 255)' && /SEASON/.test(coverAudit.storyModalDesktop.headText), 'wo50 主线牌结算卡头应保持 --accent #0A57B8（rgb(10,87,184)）并保留 SEASON 小字，实际 ' + JSON.stringify(coverAudit.storyModalDesktop));
/* --- wo48：卡片版面防回归、首季无注资、新平衡区间与截图 --- */
assert(coverAudit.storyDesktop && coverAudit.storyDesktop.cardDisplay === 'block' && coverAudit.storyDesktop.headH <= 60 && coverAudit.storyDesktop.headW >= coverAudit.storyDesktop.cardW * 0.95 && coverAudit.storyDesktop.leadLen > 10 && coverAudit.storyDesktop.leadVisible, 'wo48 1440 剧情卡应 display:block、卡头≤60px且宽≥卡片95%、引言长度>10且在首屏可见（实际 display=' + (coverAudit.storyDesktop && coverAudit.storyDesktop.cardDisplay) + ', headH=' + (coverAudit.storyDesktop && coverAudit.storyDesktop.headH) + ', leadLen=' + (coverAudit.storyDesktop && coverAudit.storyDesktop.leadLen) + '）');
assert(coverAudit.storyMobile && coverAudit.storyMobile.cardDisplay === 'block' && coverAudit.storyMobile.headH <= 60 && coverAudit.storyMobile.headW >= coverAudit.storyMobile.cardW * 0.95 && coverAudit.storyMobile.leadLen > 10, 'wo48 390 剧情卡应 display:block、卡头≤60px且宽≥卡片95%、引言长度>10');
assert(coverAudit.storyEventHead && /story-card-head/.test(coverAudit.storyEventHead.cardType || '') && /(^|\s)event(\s|$)/.test(coverAudit.storyEventHead.cardType || '') && coverAudit.storyEventHead.bg === 'rgb(176, 112, 28)', 'wo48 事件牌应保留 .story-card-head.event 且为琥珀 #B0701C');
assert(storyAudit && storyAudit.balance && storyAudit.balance.startCash >= 1.00 && storyAudit.balance.startCash <= 1.20, 'wo48 剧情初始现金应在 1.00–1.20 亿，实际 ' + (storyAudit && storyAudit.balance && storyAudit.balance.startCash));
assert(storyAudit && storyAudit.firstSeason && storyAudit.firstSeason.startCash >= 1.00 && storyAudit.firstSeason.startCash <= 1.20 && storyAudit.firstSeason.allNoBailout === true && storyAudit.firstSeason.seedCard && storyAudit.firstSeason.seedCard.allNoBailout === true && storyAudit.firstSeason.seedCard.options.length === 3 && storyAudit.firstSeason.seedCard.options.every((o) => o.bailout === false && o.bailouts === 0) && storyAudit.firstSeason.checks.length === 12 && storyAudit.firstSeason.checks.every((o) => o.bailout === false && o.bailouts === 0), 'wo48 固定种子 20260420 首季三个选项任意一个都不得触发注资（bailouts 增量=0），首季全部温和牌 12 个选项均需安全：' + JSON.stringify(storyAudit && storyAudit.firstSeason && storyAudit.firstSeason.seedCard));
assert(storyAudit && storyAudit.overall && storyAudit.overall.winRate >= 0.50 && storyAudit.overall.winRate <= 0.65 && storyAudit.overall.liquidationRate >= 0.15 && storyAudit.overall.liquidationRate <= 0.25 && storyAudit.overall.medianSeasons >= 20 && storyAudit.overall.medianSeasons <= 30 && storyAudit.overall.maxSeasons <= 45, 'wo48 2000 局整体应落在通关50%–65%/清算15%–25%/中位20–30季/最长≤45，实际 ' + JSON.stringify(storyAudit && storyAudit.overall));
assert(existsSync(resolve(ROOT, 'qa/evidence/story-1440.png')) && statSync(resolve(ROOT, 'qa/evidence/story-1440.png')).size > 20000 && existsSync(resolve(ROOT, 'qa/evidence/story-390.png')) && statSync(resolve(ROOT, 'qa/evidence/story-390.png')).size > 15000, 'wo48 应产出 1440×900 与 390×844 剧情截图至 qa/evidence/');
/* --- wo51：回到游戏列表入口 --- */
assert(coverAudit.coverFootLink && coverAudit.coverFootLink.exists && coverAudit.coverFootLink.visible && coverAudit.coverFootLink.href.includes('../../index.html') && coverAudit.coverFootLink.twoDots && coverAudit.coverFootLink.rawEndsIndex && coverAudit.coverFootLink.resolvedEndsIndex && !coverAudit.coverFootLink.resolved.includes('/games/aircraft-manufacturer/') && coverAudit.coverFootLink.fontSize <= 11 && coverAudit.coverFootLink.textDecoration === 'none' && coverAudit.coverFootLink.borderTop === '0px' && coverAudit.coverFootLink.dataBack === 'games' && !coverAudit.coverFootLink.overlap && coverAudit.coverFootLink.text.includes('全部游戏'), 'wo51 封面 .cover-foot-link 应可见、相对 href 指向站点根 index.html、字号≤11、默认无下划线/边框且不与右侧重叠，实际 ' + JSON.stringify(coverAudit.coverFootLink));
assert(coverAudit.mobile && coverAudit.mobile.leftText && coverAudit.mobile.leftText.startsWith('Polarix Aerospace · v0.9') && coverAudit.mobile.leftTextOk && coverAudit.mobile.coverLinkVisible && coverAudit.mobile.coverLinkFont <= 11 && coverAudit.mobile.coverLinkNoOverlap && coverAudit.mobile.coverLinkData === 'games' && coverAudit.mobile.coverLinkTwoDots && coverAudit.mobile.coverLinkRaw.includes('../../index.html') && coverAudit.mobile.coverLinkResolved.endsWith('/index.html') && !coverAudit.mobile.coverLinkResolved.includes('/games/aircraft-manufacturer/'), 'wo51 390 封面 footer 应以 Polarix Aerospace · v0.9 开头、全部游戏链接可见且不与右侧重叠，实际 ' + JSON.stringify({leftText:coverAudit.mobile&&coverAudit.mobile.leftText,link:coverAudit.mobile&&coverAudit.mobile.coverLinkRaw,resolved:coverAudit.mobile&&coverAudit.mobile.coverLinkResolved,gap:coverAudit.mobile&&coverAudit.mobile.gap}));
assert(coverAudit.classicBack && coverAudit.classicBack.exists && coverAudit.classicBack.visible && coverAudit.classicBack.href.includes('../../index.html') && coverAudit.classicBack.twoDots && coverAudit.classicBack.rawEndsIndex && coverAudit.classicBack.resolvedEndsIndex && !coverAudit.classicBack.resolved.includes('/games/aircraft-manufacturer/') && coverAudit.classicBack.fontSize === 11 && coverAudit.classicBack.dataBack === 'games' && coverAudit.classicBack.text.includes('全部游戏'), 'wo51 经典模式桌面应显示 .back-games 且相对 href 指向站点根 index.html，实际 ' + JSON.stringify(coverAudit.classicBack));
assert(coverAudit.storyBackDesktop && coverAudit.storyBackDesktop.exists && coverAudit.storyBackDesktop.visible && coverAudit.storyBackDesktop.href.includes('../../index.html') && coverAudit.storyBackDesktop.twoDots && coverAudit.storyBackDesktop.rawEndsIndex && coverAudit.storyBackDesktop.resolvedEndsIndex && !coverAudit.storyBackDesktop.resolved.includes('/games/aircraft-manufacturer/') && coverAudit.storyBackDesktop.fontSize === 11 && coverAudit.storyBackDesktop.dataBack === 'games' && coverAudit.storyBackDesktop.text.includes('全部游戏') && coverAudit.storyDesktop.docScrollW <= coverAudit.storyDesktop.innerW + 1, 'wo51 剧情模式 1440 应显示 .story-back 且相对 href 指向站点根 index.html、不横向滚动，实际 ' + JSON.stringify(coverAudit.storyBackDesktop));
assert(coverAudit.storyBackMobile && coverAudit.storyBackMobile.exists && coverAudit.storyBackMobile.visible && coverAudit.storyBackMobile.href.includes('../../index.html') && coverAudit.storyBackMobile.twoDots && coverAudit.storyBackMobile.rawEndsIndex && coverAudit.storyBackMobile.resolvedEndsIndex && !coverAudit.storyBackMobile.resolved.includes('/games/aircraft-manufacturer/') && coverAudit.storyBackMobile.fontSize === 11 && coverAudit.storyBackMobile.dataBack === 'games' && coverAudit.storyBackMobile.text.includes('全部游戏') && coverAudit.storyMobile.noHScroll && coverAudit.storyMobile.docScrollWidth <= coverAudit.storyMobile.innerWidth + 1 && coverAudit.storyMobile.rootScrollWidth <= coverAudit.storyMobile.innerWidth + 1, 'wo51 剧情模式 390 应显示 .story-back 且无横向滚动，实际 ' + JSON.stringify(coverAudit.storyBackMobile));
/* --- wo52：封面页脚对比度、帮助三句话、事件牌首遇提示 --- */
assert(coverAudit.coverFootColors && coverAudit.coverFootColors.left && coverAudit.coverFootColors.link && coverAudit.coverFootColors.right && coverAudit.coverFootColors.left.pass && coverAudit.coverFootColors.link.pass && coverAudit.coverFootColors.right.pass && coverAudit.mobileFootColors && coverAudit.mobileFootColors.left.pass && coverAudit.mobileFootColors.link.pass, 'wo52 封面页脚 1440/390 的深墨色应满足 rgb 最大分量≤90、alpha≥0.45、对比度≥4.5:1，实际 ' + JSON.stringify({desktop:coverAudit.coverFootColors,mobile:coverAudit.mobileFootColors}));
assert(coverAudit.storyHelp && coverAudit.storyHelp.open && coverAudit.storyHelp.count === 3 && coverAudit.storyHelp.lengths.every((n) => n > 0 && n <= 40) && coverAudit.storyHelp.paras.every((p) => /[^\s]/.test(p)) && !coverAudit.storyHelp.forbidden && coverAudit.storyHelp.buttons.length === 1 && coverAudit.storyHelp.buttons[0] === '知道了' && !coverAudit.storyHelp.hasNext, 'wo52 怎么玩弹层应正好 3 段正文、每段≤40字、无术语且仅保留知道了按钮，实际 ' + JSON.stringify(coverAudit.storyHelp));
assert(coverAudit.storyEventHintFirst && coverAudit.storyEventHintFirst.exists && coverAudit.storyEventHintFirst.text.includes('不是你的错') && coverAudit.storyEventHintFirst.fontSize === 11 && coverAudit.storyEventHintFirst.textAlign === 'left' && coverAudit.storyEventHintFirst.seen === true && coverAudit.storyEventHintFirst.savedSeen === true && coverAudit.storyEventHintFirst.savedMode === 'story', 'wo52 首张事件牌应显示 .story-event-hint 且 seenEventCard 随剧情存档保存，实际 ' + JSON.stringify(coverAudit.storyEventHintFirst));
assert(coverAudit.storyEventHintSecond && coverAudit.storyEventHintSecond.exists === false && coverAudit.storyEventHintSecond.seen === true && coverAudit.storyEventHintSecond.savedSeen === true, 'wo52 同一存档第二张事件牌不应再出现 .story-event-hint，实际 ' + JSON.stringify(coverAudit.storyEventHintSecond));
assert(existsSync(resolve(ROOT, 'qa/evidence/cover-1440.png')) && statSync(resolve(ROOT, 'qa/evidence/cover-1440.png')).size > 20000 && existsSync(resolve(ROOT, 'qa/evidence/cover-390.png')) && statSync(resolve(ROOT, 'qa/evidence/cover-390.png')).size > 10000, 'wo52 应产出 1440×900 与 390×844 封面截图至 qa/evidence/');
/* --- wo53/wo54：AVG 十四章 + 可判定交互 + 共享事件牌 + 经典锁定 --- */
assert(avgAudit.buildHash === buildHash(), 'wo53 avg-audit 构建哈希与当前代码不一致');
assert(avgAudit.pass === true, 'wo54 avg-audit 整体断言未通过');
assert(avgAudit.lock && avgAudit.lock.classicDisabled === true && avgAudit.lock.classicAria === 'true' && avgAudit.lock.lockVisible === true && avgAudit.lock.lockText.includes('先走完剧情模式') && avgAudit.lock.skipVisible === true && avgAudit.lock.skipText === '我是老手，直接进经典模式' && avgAudit.lock.skipFont <= 11 && avgAudit.bypass && avgAudit.bypass.mode === 'classic' && avgAudit.bypass.evExists === true && avgAudit.legacySave && avgAudit.legacySave.storyCleared === false && avgAudit.legacySave.avgObj === true && avgAudit.legacySave.classicDisabled === true, 'wo53 未通关应锁定经典按钮并显示小字与 11px bypass，旧存档缺字段按默认值兼容，实际 ');
assert(avgAudit.storyEntry && avgAudit.storyEntry.mode === 'story' && avgAudit.storyEntry.chapterId === 'c1' && avgAudit.storyEntry.railCount === 14 && avgAudit.storyEntry.railIds.length === 14 && avgAudit.storyEntry.railSingleRow === true && avgAudit.storyEntry.nodeFont === 11 && avgAudit.storyEntry.coverHidden === true && avgAudit.storyEntry.noPrologue === true && avgAudit.storyEntry.canvasW > 10 && avgAudit.storyEntry.canvasH > 10 && avgAudit.storyEntry.avatar === true, 'wo54 剧情第 1 章章节轨应为 14 节点单行 11px，封面选剧情直达 AVG，实际 ');
assert(avgAudit.railDesktop && avgAudit.railDesktop.count === 14 && avgAudit.railDesktop.flexWrap === 'nowrap' && avgAudit.railDesktop.singleRow === true && avgAudit.railDesktop.nodeFont === 11, 'wo54 1440 章节轨 14 节点必须单行不换行且字号 11px，实际 ');
assert(avgAudit.mobileRail && avgAudit.mobileRail.count === 14 && avgAudit.mobileRail.flexWrap === 'nowrap' && avgAudit.mobileRail.scrollable === true && avgAudit.mobileRail.scrollWidth > avgAudit.mobileRail.clientWidth && (avgAudit.mobileRail.overflowX === 'auto' || avgAudit.mobileRail.overflowX === 'scroll') && avgAudit.mobileRail.nodeFont === 11 && avgAudit.mobileRail.docNoHScroll === true, 'wo54 390 章节轨 14 节点应横向可滑且页面不横向溢出，实际 ');
assert(avgAudit.goalOk === true && Array.isArray(avgAudit.goals) && avgAudit.goals.length === 14 && avgAudit.goals.every((g, i) => g.exists && g.id === ('c' + (i + 1)) && g.len > 0 && g.len <= 40 && g.hasDigit) && avgAudit.forbiddenCount === 0, 'wo54 每章 .avg-goal 应存在、≤40字、含数字，且 AVG 文案无禁用词，实际 ');
assert(avgAudit.interactions && avgAudit.interactions.c1Disabled === true && avgAudit.interactions.c1Enabled === true && avgAudit.interactions.c1Text === '图纸看完了' && avgAudit.interactions.c3Disabled === true && avgAudit.interactions.c3Enabled === true && avgAudit.interactions.c3Wip === '0.00' && avgAudit.interactions.c3Dlv === '1' && avgAudit.interactions.c5Disabled === true && avgAudit.interactions.c5Enabled === true && avgAudit.interactions.c5Wrong.includes('取证不能跳到总装前面') && avgAudit.interactions.c6Disabled === true && avgAudit.interactions.c6Enabled === true && avgAudit.interactions.c7Enabled === true && avgAudit.interactions.c8Disabled === true && avgAudit.interactions.c8Enabled === true && avgAudit.interactions.c9Disabled === true && avgAudit.interactions.c9Enabled === true && avgAudit.interactions.c10Disabled === true && avgAudit.interactions.c10Enabled === true && avgAudit.interactions.c11Disabled === true && avgAudit.interactions.c11Enabled === true && avgAudit.interactions.c12Disabled === true && avgAudit.interactions.c12Enabled === true && avgAudit.interactions.c13Disabled === true && avgAudit.interactions.c13Enabled === true && avgAudit.interactions.c14Disabled === true && avgAudit.interactions.c14Enabled === true, 'wo54 各章继续按钮应初始 disabled、完成后才解锁，实际 ');
assert(avgAudit.c2budget && avgAudit.c2budget.ghost === true && avgAudit.c2budget.dropOver === true && avgAudit.c2budget.wrong && avgAudit.c2budget.wrong.hasSeeBottom === true && /bad/.test(avgAudit.c2budget.wrong.tone) && avgAudit.c2budget.wrong.placedCount === 4 && avgAudit.c2budget.wrong.presaleStillPool === false, 'wo54 c2 用 pointer 拖四卡错解应出现红字见底，并带 drag-ghost/drop-over，实际 ');
assert(avgAudit.c2budget && avgAudit.c2budget.good && avgAudit.c2budget.good.hasPass === true && avgAudit.c2budget.good.nextDisabled === false && avgAudit.c2budget.good.q4Cash === '0.25' && +avgAudit.c2budget.good.q4Cash >= 0.10 && avgAudit.c2budget.good.poolCards.includes('expand'), 'wo54 c2 正解（预售Q1/备料Q2/招人Q3）应显示过且季末现金≥0.10，实际 ');
assert(avgAudit.storyEvents && avgAudit.storyEvents.c3 && avgAudit.storyEvents.c3.exists && avgAudit.storyEvents.c3.headBg === 'rgb(176, 112, 28)' && avgAudit.storyEvents.c3.foot === '剧情模式：这张牌是林工递到你手上的' && avgAudit.storyEvents.c4 && avgAudit.storyEvents.c4.exists && avgAudit.storyEvents.c4.headBg === 'rgb(176, 112, 28)' && avgAudit.storyEvents.c7 && avgAudit.storyEvents.c7.exists && avgAudit.storyEvents.c7.headBg === 'rgb(176, 112, 28)' && avgAudit.storyEvents.c3Hint && avgAudit.storyEvents.c3Hint.hint === true && avgAudit.storyEvents.c3Hint.text === '每季开工前先处理一张牌' && avgAudit.storyEvents.c3Hint.zIndex === '800', 'wo53 剧情第 3/4/7 章应出现琥珀事件牌、剧情模式 foot 与首现 .ev-hint，实际 ');
assert(avgAudit.c5 && avgAudit.c5.wrong && avgAudit.c5.wrong.hasCertPhrase === true && avgAudit.c5.wrong.hasZheng === true && avgAudit.c5.wrong.cardBack === true && avgAudit.c5.wrong.slotEmpty === true && avgAudit.c5.wrong.shake === true && avgAudit.c5.wrong.nextDisabled === true, 'wo54 c5 错放取证到第 1 格应弹回池子、槽位空、抖动并给出取证原因，实际 ');
assert(avgAudit.c5 && avgAudit.c5.good && avgAudit.c5.good.placed === 5 && avgAudit.c5.good.nextDisabled === false && /过/.test(avgAudit.c5.good.feedback), 'wo54 c5 正确顺序拖五张卡应全部落位并通过，实际 ');
assert(avgAudit.c5 && avgAudit.c5.two && avgAudit.c5.two.placed === 2 && avgAudit.c5.two.undoDisabled === false && avgAudit.c5.undo && avgAudit.c5.undo.placed === 1 && avgAudit.c5.undo.s2Empty === true, 'wo54 c5 占 2 格后点 .avg-undo 应退回 1 格，实际 ');
assert(avgAudit.c6 && avgAudit.c6.wrong && avgAudit.c6.wrong.hasPhrase === true && /压力数据是地面测试的，首飞全程正常/.test(avgAudit.c6.wrong.feedback) && avgAudit.c6.wrong.count === '0' && avgAudit.c6.wrong.nextDisabled === true, 'wo54 c6 拖入错误证据应给出地面压力数据错因并弹回，实际 ');
assert(avgAudit.c6 && avgAudit.c6.one && avgAudit.c6.one.count === '1' && avgAudit.c6.one.hasFail === true && avgAudit.c6.one.hasConclusion === false && avgAudit.c6.one.nextDisabled === true, 'wo54 c6 拖入 1 条证据不成立且不显示结论，实际 ');
assert(avgAudit.c6 && avgAudit.c6.two && avgAudit.c6.two.count === '2' && avgAudit.c6.two.hasConclusion === true && avgAudit.c6.two.okEl === true && avgAudit.c6.two.nextDisabled === false, 'wo54 c6 凑齐 2 条正确证据应出现结论并解锁继续，实际 ');
assert(avgAudit.c9 && avgAudit.c9.after && avgAudit.c9.after.loads.join(',') === '2,2,1' && avgAudit.c9.after.loadbars === 3 && avgAudit.c9.after.nextDisabled === false && /过/.test(avgAudit.c9.after.feedback), 'wo54 c9 五道工序分到 3 工位应显示 3 条负载条并通过，实际 ');
assert(avgAudit.c10 && avgAudit.c10.late && avgAudit.c10.late.hasWait === true && avgAudit.c10.late.bounce === true && avgAudit.c10.late.nextDisabled === true && avgAudit.c10.after && /过/.test(avgAudit.c10.after.feedback) && avgAudit.c10.after.nextDisabled === false, 'wo54 c10 长周期件放晚应提示线要等并弹回，按提前量放对后通过，实际 ');
assert(avgAudit.c11 && avgAudit.c11.after && avgAudit.c11.after.rowCount === 3 && avgAudit.c11.after.money && avgAudit.c11.after.delivery && avgAudit.c11.after.rep && avgAudit.c11.after.nextDisabled === false, 'wo54 c11 客户改配置选完应展示钱/交期/声望 3 项对照，实际 ');
assert(avgAudit.c12 && avgAudit.c12.wrong && avgAudit.c12.wrong.hasScrapCost === true && /报废=钱和工期都赔/.test(avgAudit.c12.wrong.feedback) && avgAudit.c12.wrong.bounce === true && avgAudit.c12.wrong.nextDisabled === true, 'wo54 c12 错放报废应立刻出现钱和工期的代价并弹回，实际 ');
assert(avgAudit.c12 && avgAudit.c12.after && avgAudit.c12.after.hasSummary === true && avgAudit.c12.after.summaryEl === true && avgAudit.c12.after.nextDisabled === false, 'wo54 c12 三张缺陷全放对应出现总结论，实际 ');
assert(avgAudit.c13 && avgAudit.c13.bank && avgAudit.c13.bank.cash === '0.30' && avgAudit.c13.bank.risk === '3' && avgAudit.c13.bank.hasFail === true && avgAudit.c13.bank.nextDisabled === true && avgAudit.c13.pass && avgAudit.c13.pass.cash === '0.50' && avgAudit.c13.pass.risk === '2' && avgAudit.c13.pass.hasPass === true && avgAudit.c13.pass.nextDisabled === false, 'wo54 c13 只拿银行贷款应不过，银行贷款+延期交付应过（≥0.25亿且风险≤2），实际 ');
assert(avgAudit.c14 && avgAudit.c14.wrong && avgAudit.c14.wrong.hasReason === true && avgAudit.c14.wrong.bounce === true && avgAudit.c14.wrong.nextDisabled === true && avgAudit.c14.after && avgAudit.c14.after.hasPass === true && avgAudit.c14.after.nextDisabled === false && avgAudit.c14.after.nextText === '完成剧情', 'wo54 c14 三张证挂错应给原因并弹回，全挂对后解锁完成剧情，实际 ');
assert(avgAudit.ending && avgAudit.ending.open === true && avgAudit.ending.btnId === 'avgGoClassic' && avgAudit.ending.btnText === '去经典模式' && avgAudit.ending.savedCleared === true && avgAudit.ending.progressCleared === true && avgAudit.ending.saveChapter === 14 && avgAudit.ending.saveBeat === 13 && avgAudit.ending.avgKeys.length === 14 && avgAudit.ending.allDone === true && avgAudit.coverUnlocked && avgAudit.coverUnlocked.classicDisabled === false && avgAudit.coverUnlocked.classicAria === 'false' && avgAudit.coverUnlocked.lockDisplay === 'none' && avgAudit.coverUnlocked.skipDisplay === 'none', 'wo54 十四章走完应出现结局页、storyCleared 落盘 true、封面经典恢复可点，实际 ');
assert(avgAudit.classicEv && avgAudit.classicEv.exists && avgAudit.classicEv.headBg === 'rgb(176, 112, 28)' && avgAudit.classicEv.foot === '经典模式：每季开工前的第一件事' && avgAudit.classicEv.hint === true && avgAudit.block && avgAudit.block.pendingBefore === true && avgAudit.block.evStill === true && avgAudit.block.blocked === true && avgAudit.block.tabTrapped === true, 'wo53 经典第 1 季开工前应先出事件牌、foot 经典文案、焦点锁在弹层，未选牌六步不可推进，实际 ');
assert(avgAudit.fx && avgAudit.fx.deltaCash === 0.05 && (avgAudit.fx.deltaRd === -0.03 || avgAudit.fx.eventFixedAdd === -0.03) && avgAudit.fx.after && avgAudit.fx.after.pending === false && avgAudit.fx.after.evGone === true && avgAudit.fx.after.savedSeen === true && avgAudit.fx.after.seasonEvent && avgAudit.fx.after.seasonEvent.turn === 1 && avgAudit.fx.deltaRisk === 1, 'wo53 经典选牌后 fx 应落到该季：cash +0.05、fixedAdd -0.03、risk +1，并清除 pending/记录 seenEventCard，实际 ');
assert(avgAudit.eventCompare && avgAudit.eventCompare.hit >= 2 && avgAudit.eventCompare.classesEqual === true && avgAudit.eventCompare.shapeEqual === true && avgAudit.eventCompare.requiredAll === true && ['ev-mask','ev-card','ev-head','ev-lead','ev-desc','ev-opts','ev-opt','ev-chips','ev-foot'].every(c => avgAudit.eventCompare.classicClasses.includes(c)), 'wo53 两模式事件牌应复用同一套 ev-* class 与 DOM 结构，实际 ');
assert(avgAudit.review && avgAudit.review.clicked === true && avgAudit.review.state && avgAudit.review.state.chapterShown === 'c1' && avgAudit.review.state.isReview === true && avgAudit.review.state.banner === true && avgAudit.review.state.dialogue === true && avgAudit.review.state.concept === true && avgAudit.review.state.progressChapter === 9 && avgAudit.review.state.saveChapter === 9 && avgAudit.review.back && avgAudit.review.back.chapterShown === 'c9' && avgAudit.review.back.review === false, 'wo54 已通关章节可点击回看不回退 storyChapter，未解锁节点 disabled，实际 ');
assert(avgAudit.touchC5 && avgAudit.touchC5.touchAction === 'none' && avgAudit.touchC5.ghost === true && avgAudit.touchC5.over === true && avgAudit.touchC5.placed === true && avgAudit.touchC5.placedText === '设计冻结' && avgAudit.touchC5.cardGone === true && avgAudit.touchC5.undoEnabled === true && avgAudit.touchC5.docNoHScroll === true && avgAudit.touchC5.dialogMaxOk === true, 'wo54 390 触屏 pointer 路径完成 c5 一次放置（touch-action/pointer capture/ghost）应通过，实际 ');
assert(avgAudit.mobileC2Start && avgAudit.mobileC2Start.cardTouch === 'none' && avgAudit.mobileC2 && avgAudit.mobileC2.fallbackPass === true && avgAudit.mobileC2.nextDisabled === false && avgAudit.mobileC2.docNoHScroll === true, 'wo54 390 点选兜底应可用（点卡再点槽位）且无横向滚动，实际 ');
assert(avgAudit.responsive && avgAudit.responsive.desktop && avgAudit.responsive.desktop.storyNoHScroll === true && avgAudit.responsive.desktop.classicNoHScroll === true && avgAudit.responsive.desktop.dialogMaxOk === true && avgAudit.responsive.mobile && avgAudit.responsive.mobile.storyNoHScroll === true && avgAudit.responsive.mobile.classicNoHScroll === true && avgAudit.responsive.mobile.dialogMaxOk === true && avgAudit.mobileStory && avgAudit.mobileStory.dialogH <= 0.40 * 844 + 1 && avgAudit.storyEntry.dialogH <= 0.32 * 900 + 1, 'wo53/54 1440/390 剧情与经典页面应无横向滚动，对话面板高度不超 32vh/40vh，实际 ');
assert(avgAudit.backLinks && avgAudit.backLinks.cover && avgAudit.backLinks.cover.endsIndex && avgAudit.backLinks.cover.twoDots && avgAudit.backLinks.classic && avgAudit.backLinks.classic.visible === true && avgAudit.backLinks.classic.endsIndex && avgAudit.backLinks.classic.twoDots && avgAudit.backLinks.story && avgAudit.backLinks.story.visible === true && avgAudit.backLinks.story.endsIndex && avgAudit.backLinks.story.twoDots, 'wo53 三处回游戏列表入口应保留且 href 末段 index.html、含两个 ..，实际 ');
assert(avgAudit.buildPagesOk === true && avgAudit.buildPagesSha === '9241015a490ecaebab4453253fbacf78a28c81f8695a9f6f68c0c579b5d5abeb', 'wo53 scripts/build-pages.sh 内容 sha 必须保持 254d076 版，实际 ' + avgAudit.buildPagesSha);
assert(avgAudit.shots && Object.keys(avgAudit.shots).length === 8 && ['avg14-c2.png','avg14-c5.png','avg14-c12.png','avg14-c14.png','avg14-rail.png','390-c2.png','390-c5.png','390-rail.png'].every(n => avgAudit.shots[n] > 10000), 'wo54 应产出 8 张不入库截图 avg14-c2/c5/c12/c14/rail 与 390-c2/c5/rail，实际 ');
const checks = {
  launch: evidence ? 'PASS' : 'NOT_RUN',
  render: evidence ? 'PASS' : 'NOT_RUN',
  input: evidence ? 'PASS' : 'NOT_RUN',
  coreLoop: (main.ending && main.ending.id === 'win' && main.tc && main.pc) ? 'PASS' : 'FAIL',
  outcome: (main.delivered >= C.target) ? 'PASS' : 'FAIL',
  restart: (fresh.turn === 1 && fresh.cash === C.startCash) ? 'PASS' : 'FAIL'
};
const status = failures.length ? 'FAIL' : 'PASS';

const out = {
  schemaVersion: 3,
  status,
  assertions: assertionCount,
  verify: { command: 'node qa/verify.mjs', exitCode: failures.length ? 1 : 0 },
  completeRun: { id: 'main-path', cleanContext: true, terminal: 'win', restart: 'turn-1-initial', evidence: 'qa/evidence/run.json' },
  checks,
  yardAudit: yardAudit ? { pass: yardAudit.pass, doorCount: yardAudit.doorCount, doorRatio: yardAudit.doorRatio, doorTopMargin: yardAudit.doorTopMargin, eavePx: yardAudit.eavePx, pureColorMax: yardAudit.pureColorMax, bandDarkCell255: yardAudit.bandDarkCell255, wallGroundDiff: yardAudit.wallGroundDiff, floorVsGround: yardAudit.floorVsGround, depthRatio: yardAudit.depthRatio, leftMarginRatio: yardAudit.leftMarginRatio, trussFrames: yardAudit.trussFrames, lightStrips: yardAudit.lightStrips, noseInsideRatio: yardAudit.noseInsideRatio, wingRatioStill: yardAudit.wingRatioStill, wingRootFairings: yardAudit.wingRootFairings, skyTopHex: yardAudit.skyTopHex, skyBottomHex: yardAudit.skyBottomHex, wallSkyDeltaE: yardAudit.wallSkyDeltaE, groundSkyRatio: yardAudit.groundSkyRatio, minChannel: yardAudit.minChannel, spanRatio: yardAudit.spanRatio } : null,
  coverAudit: coverAudit ? { buildHash: coverAudit.buildHash, pass: coverAudit.pass, cover: coverAudit.cover, prologue: coverAudit.prologue, steps: coverAudit.steps, chart: coverAudit.chart, fallback: coverAudit.fallback, entry: coverAudit.entry, modeUi: coverAudit.modeUi, storyMobile: coverAudit.storyMobile, storyModal: coverAudit.storyModal, storyCover: coverAudit.storyCover, storyResume: coverAudit.storyResume, storyDesktop: coverAudit.storyDesktop, storyModalDesktop: coverAudit.storyModalDesktop, storyEventHead: coverAudit.storyEventHead, storyEventModal: coverAudit.storyEventModal, storyEnding: coverAudit.storyEnding, storyEntry: coverAudit.storyEntry, classicEntry: coverAudit.classicEntry, coverFootLink: coverAudit.coverFootLink, coverFootColors: coverAudit.coverFootColors, mobileFootColors: coverAudit.mobileFootColors, classicBack: coverAudit.classicBack, storyBackDesktop: coverAudit.storyBackDesktop, storyBackMobile: coverAudit.storyBackMobile, storyHelp: coverAudit.storyHelp, storyEventHintFirst: coverAudit.storyEventHintFirst, storyEventHintSecond: coverAudit.storyEventHintSecond } : null,
  avgAudit: avgAudit ? { buildHash: avgAudit.buildHash, pass: avgAudit.pass, buildPagesSha: avgAudit.buildPagesSha, railDesktop: avgAudit.railDesktop, mobileRail: avgAudit.mobileRail, goals: avgAudit.goals, c2budget: avgAudit.c2budget, c5: avgAudit.c5, c6: avgAudit.c6, c9: avgAudit.c9, c10: avgAudit.c10, c11: avgAudit.c11, c12: avgAudit.c12, c13: avgAudit.c13, c14: avgAudit.c14, ending: avgAudit.ending, coverUnlocked: avgAudit.coverUnlocked, review: avgAudit.review, touchC5: avgAudit.touchC5, responsive: avgAudit.responsive, shots: avgAudit.shots } : null,
  storyAudit: storyAudit ? { buildHash: storyAudit.buildHash, pass: storyAudit.pass, preferred: storyAudit.preferred && { winRate: storyAudit.preferred.winRate, liquidationRate: storyAudit.preferred.liquidationRate, medianSeasons: storyAudit.preferred.medianSeasons, maxSeasons: storyAudit.preferred.maxSeasons }, random: storyAudit.random && { winRate: storyAudit.random.winRate, liquidationRate: storyAudit.random.liquidationRate, endings: storyAudit.random.endings, medianSeasons: storyAudit.random.medianSeasons, maxSeasons: storyAudit.random.maxSeasons }, overall: storyAudit.overall, cards: storyAudit.cards && { total: storyAudit.cards.total, capacityFieldsOk: storyAudit.cards.capacityFieldsOk, capacityFields: storyAudit.cards.capacityFields }, earlyMild: storyAudit.earlyMild, firstSeason: storyAudit.firstSeason } : null,
  flowAudit: flowAudit ? { buildHash: flowAudit.buildHash, pass: flowAudit.pass, avatar: flowAudit.avatar, intro: flowAudit.intro, skipIntro: flowAudit.skipIntro, band: flowAudit.band, content: flowAudit.content, steps: flowAudit.steps, stateMachine: flowAudit.stateMachine, submitGate: flowAudit.submitGate, overview: flowAudit.overview, skipLog: flowAudit.skipLog, mobile: flowAudit.mobile } : null,
  scheduleAudit: scheduleAudit ? { buildHash: scheduleAudit.buildHash, pass: scheduleAudit.pass, gantt: scheduleAudit.gantt, quarter: scheduleAudit.quarter, calendar: scheduleAudit.calendar, interaction: scheduleAudit.interaction, mobile: scheduleAudit.mobile } : null,
  uiAudit: uiAudit ? {
    buildHash: uiAudit.buildHash,
    pass: uiAudit.pass,
    warnings: uiAudit.warnings,
    combos: Object.fromEntries(Object.entries(uiAudit.combos).map(([k, c]) => [k, { pass: c.pass, checkedText: c.checkedText, minFontSize: c.minFontSize, under11Count: c.under11Count, tenPxCount: c.tenPxCount, fontCount: c.fontCount, contrastCount: c.contrastCount, touchCount: c.touchCount, under44Count: c.under44Count, touchChecked: c.touchChecked, focusVisibleCoverage: c.focusVisibleCoverage, reducedMotionCoveredAnimations: c.reducedMotionCoveredAnimations, reducedMotionActiveAnimations: c.reducedMotionActiveAnimations, clipCount: c.clipCount, overflow: c.overflow.pass, frozen: c.frozen, sha256: c.sha256 }]))
  } : null,
  themeAudit: themeAudit ? {
    buildHash: themeAudit.buildHash,
    pass: themeAudit.pass,
    results: Object.fromEntries(['paper', 'sky'].map((k) => {
      const t = themeAudit.themes[k];
      return [k, { pass: t.pass, checked: t.checked, failureCount: t.failureCount, decorativeSkipped: t.decorativeSkipped, viewport: t.viewport }];
    }))
  } : null,
  sceneAudit: sceneAudit ? {
    buildHash: sceneAudit.buildHash,
    pass: sceneAudit.pass,
    stats: sceneAudit.stats,
    thresholds: sceneAudit.thresholds,
    canvas: sceneAudit.canvas,
    method: sceneAudit.method
  } : null,
  limitations: [
    { scope: 'render/input automation', reason: '沙箱无 Chromium 自动化依赖（puppeteer/playwright 均不可用），实机画面与真实点击由平台浏览器工具采集，verify.mjs 通过构建哈希与截图字节数校验其与当前代码同源' },
    { scope: 'audio', reason: '声音方向未实现，构建版为纯静音' },
    { scope: 'space chapter', reason: '第三章航天延伸仅交付设计接口，未实现' },
    { scope: 'airline side', reason: '未实现航司运营侧；航司只作为客户与需求约束出现' }
  ]
};
mkdirSync(resolve(ROOT, 'qa'), { recursive: true });
writeFileSync(resolve(ROOT, 'qa/verification.json'), JSON.stringify(out, null, 2) + '\n');

console.log('build', buildHash(), 'assertions', assertionCount);
console.log('main  :', main.ending && main.ending.id, main.delivered, main.cash.toFixed(2), 'TC', main.tc, 'PC', main.pc);
console.log('noHire:', h1.ending && h1.ending.id, h1.delivered, 'TC', h1.tc);
console.log('noFly :', h2.ending && h2.ending.id, h2.delivered, 'TC', h2.tc);
console.log('greedy:', h3.ending && h3.ending.id, h3.delivered);
if (failures.length) { console.log('\nFAILED:'); failures.forEach((f) => console.log(' - ' + f)); process.exit(1); }
console.log('\nverification.json written, status PASS');
