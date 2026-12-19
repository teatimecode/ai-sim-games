/* Headless 多季工位/部件模拟：调用真实引擎 commit，不依赖浏览器。
   用法：node qa/sim-3seasons.mjs [seed] [seasons]（默认 seed 15、6 季） */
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
export function simulateThreeSeasons(seed, seasons) {
  const useSeed = seed == null ? 15 : seed;
  const total = seasons == null ? 6 : Math.max(1, seasons);
  const s = E.newGame({ seed: useSeed });
  E.setFinance(s, 'gov');
  const rows = [], curves = {};
  for (let t = 1; t <= total; t += 1) {
    fillAll(s);
    const beforeStop = s.lineStopCount || 0;
    const beforeOut = s.lineDelivered || 0;
    const beforeLog = s.eventLog.length;
    const r = E.commit(s);
    const bayRows = r.bays.map((b) => ({
      bay: b.bay, id: b.id, stage: b.stage, kitRate: b.kitRate, kitStatus: b.kitStatus, waitDays: b.waitDays,
      speed: b.speed, requiredHours: b.requiredHours, availableHours: b.availableHours, shortfallHours: b.shortfallHours,
      backlogBefore: b.backlogBefore, backlogAdded: b.backlogAdded, backlogPeak: b.backlogPeak, backlogAfter: b.backlogAfter,
      reworked: b.reworked, stopped: b.stopped, status: b.status, complete: b.complete
    }));
    rows.push({
      turn: t,
      bays: bayRows,
      pulseAdvanced: !!r.pulseAdvanced,
      blockedBays: (r.blockedBays || []).map((b) => ({ bay: b.bay, id: b.id, reason: b.reason, waitDays: b.waitDays })),
      stopCount: (s.lineStopCount || 0) - beforeStop,
      stopChoice: r.lineStop ? r.lineStop.choice : null,
      shortages: r.kitShortages ? r.kitShortages.length : 0,
      exitedThisQuarter: (s.lineDelivered || 0) - beforeOut,
      exitedTotal: s.lineDelivered || 0,
      deliveredTotal: s.delivered,
      eventLogAdded: s.eventLog.length - beforeLog,
      reworkedThisQuarter: r.bays.filter((b) => b.reworked).length,
      waitingBays: r.bays.filter((b) => b.kitStatus !== '齐套').map((b) => ({ bay: b.bay, id: b.id, status: b.kitStatus, waitDays: b.waitDays }))
    });
    bayRows.forEach((b) => {
      curves[b.id] = curves[b.id] || [];
      curves[b.id].push({ turn: t, bay: b.bay, kitRate: b.kitRate, kitStatus: b.kitStatus, waitDays: b.waitDays, backlogBefore: b.backlogBefore, backlogAdded: b.backlogAdded, backlogPeak: b.backlogPeak, backlogAfter: b.backlogAfter, reworked: b.reworked, stopped: b.stopped });
    });
  }
  return { seed: useSeed, seasons: total, rows, curves, state: s };
}
const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const seed = process.argv[2] != null ? Number(process.argv[2]) : 15;
  const seasons = process.argv[3] != null ? Number(process.argv[3]) : 6;
  const out = simulateThreeSeasons(seed, seasons);
  out.rows.forEach((r) => {
    const pulse = r.pulseAdvanced ? '前进' : '受阻[' + r.blockedBays.map((b) => 'BAY0' + b.bay + '未完工:' + b.reason + (b.waitDays ? '/等件' + b.waitDays + '天' : '')).join('；') + ']';
    const bays = r.bays.map((b) => `BAY0${b.bay}/${b.id} 齐套${Math.round(b.kitRate * 100)}% ${b.kitStatus}${b.waitDays ? '剩' + b.waitDays + '天' : ''} 可用${Math.round(b.availableHours)}/${b.requiredHours}h 遗留${b.backlogBefore}→+${b.backlogAdded}(峰值${b.backlogPeak})→${b.backlogAfter}h${b.reworked ? '/返工' : ''}`).join(' | ');
    console.log(`第 ${r.turn} 季 | 脉冲 ${pulse} | ${bays} | 停线抉择 ${r.stopCount} 次${r.stopChoice ? '(' + r.stopChoice + ')' : ''}${r.shortages ? ' | 本季缺件 ' + r.shortages : ''} | 出厂 ${r.exitedThisQuarter} 架（累计 ${r.exitedTotal}，游戏交付 ${r.deliveredTotal}） | 新增日志 ${r.eventLogAdded} 条`);
  });
  Object.keys(out.curves).forEach((id) => {
    const curve = out.curves[id].map((c) => `Q${c.turn}:${c.backlogBefore}+${c.backlogAdded}/峰值${c.backlogPeak}→${c.backlogAfter}${c.reworked ? '(返工)' : ''}`).join(' ');
    console.log(`遗留曲线 ${id}: ${curve}`);
  });
  console.log('SIM_JSON ' + JSON.stringify(out.rows));
}
