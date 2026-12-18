/* Headless 三季工位/部件模拟：只调用真实引擎 commit，不依赖浏览器。
   用法：node qa/sim-3seasons.mjs [seed] */
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const E = require(resolve(ROOT, 'engine.js'));

function fillAll(s) {
  let guard = 0;
  while (guard++ < 40) {
    let moved = false;
    for (const d of E.DEPTS) {
      if (E.deptLeft(s, d.id) <= 0) continue;
      const c = E.worksByDept(d.id, s).filter((w) => !E.workDone(s, w.id) && E.canAssign(s, w.id).ok);
      if (!c.length) continue;
      if (E.assignWork(s, c[0].id).ok) moved = true;
    }
    if (!moved) break;
  }
}
export function simulateThreeSeasons(seed) {
  const s = E.newGame({ seed: seed == null ? 15 : seed });
  E.setFinance(s, 'gov');
  const rows = [];
  for (let t = 1; t <= 3; t += 1) {
    fillAll(s);
    const beforeStop = s.lineStopCount || 0;
    const beforeOut = s.lineDelivered || 0;
    const beforeLog = s.eventLog.length;
    const r = E.commit(s); // 自动推演：默认带缺件继续，并写入事件日志
    rows.push({
      turn: t,
      bays: s.bays.map((b) => {
        const st = E.bayKitStats(b);
        return { bay: b.bay, id: b.id, stage: b.stage, kitRate: +st.rate.toFixed(2), backlogHours: +((b.backlogHours || 0)).toFixed(1) };
      }),
      stopCount: (s.lineStopCount || 0) - beforeStop,
      stopChoice: r.lineStop ? r.lineStop.choice : null,
      exitedThisQuarter: (s.lineDelivered || 0) - beforeOut,
      exitedTotal: s.lineDelivered || 0,
      deliveredTotal: s.delivered,
      eventLogAdded: s.eventLog.length - beforeLog
    });
  }
  return { seed: seed == null ? 15 : seed, rows, state: s };
}
const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const seed = process.argv[2] != null ? Number(process.argv[2]) : 15;
  const out = simulateThreeSeasons(seed);
  out.rows.forEach((r) => {
    const bayText = r.bays.map((b) => `BAY0${b.bay}/${b.id.replace('P-19-', '')} 齐套${Math.round(b.kitRate * 100)}% 遗留${b.backlogHours}h`).join(' | ');
    console.log(`第 ${r.turn} 季 | ${bayText} | 停线抉择 ${r.stopCount} 次${r.stopChoice ? '(' + r.stopChoice + ')' : ''} | 出厂 ${r.exitedThisQuarter} 架（累计 ${r.exitedTotal}，游戏交付 ${r.deliveredTotal}） | 新增日志 ${r.eventLogAdded} 条`);
  });
  console.log('SIM_JSON ' + JSON.stringify(out.rows));
}
