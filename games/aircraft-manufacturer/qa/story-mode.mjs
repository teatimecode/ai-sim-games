import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STORY_BALANCE, STORY_CARDS, STORY_STAGES, runSimulation, runOne, createStory, drawCard, settle, mulberry32 } from '../story.js';

const QA_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(QA_DIR, '..');
const OUT = resolve(QA_DIR, 'story-mode.json');
const FILES = ['index.html', 'engine.js', 'gantt-links.js', 'lin.js', 'assets/lin-avatar.js', 'ui.js', 'lineart.js', 'a11y.js', 'game.css', 'codex.js', 'scene/geometry.js', 'scene/shop-scene.js', 'scene/scene-runtime.js', 'scene/prologue-shots.js', 'story.js', 'avg-chapters.js', 'avg.js'];
const buildHash = () => {
  const h = createHash('sha256');
  for (const f of FILES) {
    if (f === 'index.html') h.update(Buffer.from(readFileSync(resolve(ROOT, f), 'utf8').replace(/\?v=[0-9A-Za-z_-]+/g, '?v=__V__')));
    else h.update(readFileSync(resolve(ROOT, f)));
  }
  return h.digest('hex').slice(0, 16);
};

const SEED = 20260420;
const EARLY_MILD_IDS = ['money', 'hire', 'seat', 'craft'];
const pref = runSimulation({ games: 1000, strategy: 'preferred', seed: SEED });
const rand = runSimulation({ games: 1000, strategy: 'random', seed: SEED });
const allSeasons = [...pref.seasons, ...rand.seasons].sort((a, b) => a - b);
const q = (arr, p) => arr[Math.min(arr.length - 1, Math.floor((arr.length - 1) * p))];
const medianAll = q(allSeasons, 0.5);
const maxAll = allSeasons[allSeasons.length - 1];
const endingsAll = {};
for (const k of ['supplier', 'liquidation', 'pivot', 'buyout']) endingsAll[k] = (pref.endings[k] || 0) + (rand.endings[k] || 0);
const liqAll = +(((pref.liquidationRate * pref.games) + (rand.liquidationRate * rand.games)) / (pref.games + rand.games)).toFixed(4);
const totalBailouts = pref.bailouts + rand.bailouts;
const repZeroLiquidations = pref.repZeroLiquidation + rand.repZeroLiquidation;

const expectedTitles = ['钱怎么花','报哪个座级','加人还是省钱','怎么补钱','适航当局来查','客户要提前交付','航司找上门要 4 架','关键件缺货','市里批产业基金','竞争对手来挖人','试飞冲出跑道','对手降价','工位师傅摸出门道','工会要求涨薪'];
const cardNamesOk = expectedTitles.every(t => STORY_CARDS.some(c => c.title === t));
const mainCount = STORY_CARDS.filter(c => c.type === 'main').length;
const eventCount = STORY_CARDS.filter(c => c.type === 'event').length;
const cardIds = STORY_CARDS.map(c => c.id);
const minCardPreferred = Math.min(...cardIds.map(id => pref.cardDraws[id] || 0));
const minCardRandom = Math.min(...cardIds.map(id => rand.cardDraws[id] || 0));
const runway = STORY_CARDS.find(c => c.id === 'runway');
const gateOk = !!runway && runway.gate && runway.gate.risk === 2 && runway.gate.season === 8 && STORY_CARDS.every(c => c.options.length === 3 && c.options.every(o => o.label && o.label.length > 0));

// wo47: slot capacity effects are strictly +0.05..+0.30 架/季 and carry the unit in labels/chips.
const capacityFields = [];
let capacityOk = true;
let labelsOk = true;
let chipsOk = true;
for (const c of STORY_CARDS) {
  for (const o of c.options) {
    const f = o.fx || {};
    if (f.capBonus != null) {
      capacityFields.push({ cardId: c.id, option: o.text, value: +f.capBonus.toFixed(2) });
      if (!(f.capBonus >= 0.05 && f.capBonus <= 0.30) || Math.abs(f.capBonus) > 0.30) capacityOk = false;
      if (!/产能 \+\d\.\d{2} 架\/季/.test(o.label || '')) labelsOk = false;
      const capChips = (o.chips || []).filter(ch => /^产能 /.test(ch.text));
      if (!capChips.length || !capChips.every(ch => /产能 \+\d\.\d{2} 架\/季/.test(ch.text))) chipsOk = false;
    }
    if (f.halt && !(o.label || '').includes('停线 1 季')) labelsOk = false;
    if (!Array.isArray(o.chips) || !o.chips.length) chipsOk = false;
  }
}
const capacityCheck = capacityOk && labelsOk && chipsOk && capacityFields.length > 0 && capacityFields.every(x => x.value >= 0.05 && x.value <= 0.30);

// wo47: first 3 seasons draw only mild cards; uncommon >=4 seasons; blackswan >=8 seasons & risk>=2.
const earlyGames = 200;
const earlySamples = [];
const first3Unique = new Set();
let earlyBad = 0, rareBad = 0, blackswanBad = 0, first3Bad = 0;
for (let g = 0; g < earlyGames; g += 1) {
  const st = runOne(SEED + g * 7919, 'random');
  const log = st.drawLog || [];
  const first3 = log.slice(0, 3);
  if (g < 12) earlySamples.push({ game: g + 1, cards: first3.map(d => ({ season: d.uiSeason, id: d.id, rarity: d.rarity })) });
  first3.forEach(d => first3Unique.add(d.id));
  if (first3.length !== 3 || !first3.every(d => EARLY_MILD_IDS.includes(d.id))) first3Bad += 1;
  for (const d of log) {
    if (d.uiSeason <= 3 && !EARLY_MILD_IDS.includes(d.id)) earlyBad += 1;
    if (d.season <= 3 && !EARLY_MILD_IDS.includes(d.id)) earlyBad += 1;
    if (d.rarity === 'uncommon' && (d.season < 4 || d.uiSeason < 4)) rareBad += 1;
    if (d.rarity === 'blackswan' && (d.season < 8 || d.uiSeason < 8 || d.risk < 2)) blackswanBad += 1;
  }
}
const earlyMild = {
  games: earlyGames,
  whitelist: EARLY_MILD_IDS,
  first3Unique: [...first3Unique].sort(),
  samples: earlySamples,
  first3Bad,
  earlyBad,
  rareBad,
  blackswanBad,
  pass: first3Bad === 0 && earlyBad === 0 && rareBad === 0 && blackswanBad === 0
};

// wo48: first-season options must not trigger a board bailout at startCash=1.10.
const firstSeasonChecks = [];
let firstSeasonSafe = true;
for (const id of EARLY_MILD_IDS) {
  const card = STORY_CARDS.find(c => c.id === id);
  if (!card) { firstSeasonSafe = false; continue; }
  for (let i = 0; i < card.options.length; i += 1) {
    const st = createStory({ seed: SEED });
    const out = settle(st, card, i, mulberry32(SEED + i));
    const bad = !!out.settlement.bailout || out.state.bailouts !== 0;
    if (bad) firstSeasonSafe = false;
    firstSeasonChecks.push({ cardId: id, option: card.options[i].text, bailout: !!out.settlement.bailout, bailouts: out.state.bailouts, cashAfter: +out.state.cash.toFixed(2) });
  }
}
const seedFirstState = createStory({ seed: SEED });
const seedFirstCard = drawCard(seedFirstState, mulberry32(SEED));
const seedFirstOptions = seedFirstCard.options.map((o, i) => {
  const st = createStory({ seed: SEED });
  const out = settle(st, seedFirstCard, i, mulberry32(SEED + i));
  return { option: o.text, bailout: !!out.settlement.bailout, bailouts: out.state.bailouts, cashAfter: +out.state.cash.toFixed(2) };
});
const seedFirstSafe = seedFirstOptions.every(x => !x.bailout && x.bailouts === 0);
const firstSeason = { startCash: STORY_BALANCE.startCash, whitelistOptionsChecked: firstSeasonChecks.length, allNoBailout: firstSeasonSafe, seedCard: { id: seedFirstCard.id, title: seedFirstCard.title, options: seedFirstOptions, allNoBailout: seedFirstSafe }, checks: firstSeasonChecks };

let noCardSafe = false;
let noCardError = '';
try {
  const st = createStory({ seed: 1 }); st.season = 1; st.risk = 0;
  STORY_CARDS.forEach(c => { st.deckUsed[c.id] = 1; });
  const card = drawCard(st, mulberry32(1));
  noCardSafe = !!card && card.options.length === 3;
} catch (e) { noCardError = String(e && e.message || e); }

const checks = [
  ['preferred-win 60%-80%', pref.winRate >= 0.60 && pref.winRate <= 0.80],
  ['random-win 30%-50%', rand.winRate >= 0.30 && rand.winRate <= 0.50],
  ['liquidation 10%-25% (all)', liqAll >= 0.10 && liqAll <= 0.25],
  ['liquidation preferred/random 10%-25%', pref.liquidationRate >= 0.10 && pref.liquidationRate <= 0.25 && rand.liquidationRate >= 0.10 && rand.liquidationRate <= 0.25],
  ['median seasons 20-30', medianAll >= 20 && medianAll <= 30],
  ['max seasons <=45', maxAll <= 45 && pref.maxSeasons <= 45 && rand.maxSeasons <= 45],
  ['four endings all hit', endingsAll.supplier >= 1 && endingsAll.liquidation >= 1 && endingsAll.pivot >= 1 && endingsAll.buyout >= 1],
  ['bailout path >=50', totalBailouts >= 50],
  ['rep-zero liquidation path >=1', repZeroLiquidations >= 1],
  ['all cards drawn >=20 (both runs)', minCardPreferred >= 20 && minCardRandom >= 20],
  ['card library expands with all listed cards', cardNamesOk && STORY_CARDS.length >= 12 && mainCount === 6 && eventCount >= 6],
  ['blackswan gate risk>=2 && season>=8', gateOk],
  ['capacity fx abs<=0.30 and labels use 架/季', capacityCheck],
  ['first season options no bailout (startCash 1.00-1.20)', STORY_BALANCE.startCash >= 1.00 && STORY_BALANCE.startCash <= 1.20 && firstSeasonSafe && seedFirstSafe],
  ['first 3 seasons on mild whitelist (200 games)', earlyMild.pass],
  ['no-card fallback does not throw', noCardSafe]
];

const out = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  buildHash: buildHash(),
  seed: SEED,
  pass: checks.every(c => c[1]),
  checks: checks.map(c => ({ name: c[0], pass: !!c[1] })),
  cards: {
    total: STORY_CARDS.length, main: mainCount, event: eventCount,
    names: STORY_CARDS.map(c => c.title),
    minDrawPreferred: minCardPreferred, minDrawRandom: minCardRandom,
    drawsPreferred: pref.cardDraws, drawsRandom: rand.cardDraws,
    capacityFields, capacityFieldsOk: capacityOk, capacityLabelsOk: labelsOk, capacityChipsOk: chipsOk,
    haltOptions: STORY_CARDS.flatMap(c => c.options.filter(o => o.fx && o.fx.halt).map(o => ({ cardId: c.id, option: o.text, label: o.label })))
  },
  earlyMild,
  firstSeason,
  balance: {
    fixedBase: STORY_BALANCE.fixedBase, revenue: STORY_BALANCE.revenue, material: STORY_BALANCE.material,
    netPerPlane: STORY_BALANCE.net, target: STORY_BALANCE.target, maxSeason: STORY_BALANCE.maxSeason,
    startCash: STORY_BALANCE.startCash, startRep: STORY_BALANCE.startRep, startRisk: STORY_BALANCE.startRisk,
    bailoutCash: STORY_BALANCE.bailoutCash, bailoutRep: STORY_BALANCE.bailoutRep,
    stages: STORY_STAGES.map(s => ({ name: s.name, cap: s.cap, need: s.need })),
    cardWeights: STORY_CARDS.map(c => ({ id: c.id, type: c.type, rarity: c.rarity || null, weight: c.weight, cooldown: c.cooldown, gate: c.gate || null }))
  },
  preferred: pref,
  random: rand,
  overall: {
    games: pref.games + rand.games,
    winRate: +((pref.wins + rand.wins) / (pref.games + rand.games)).toFixed(4),
    liquidationRate: liqAll,
    endings: endingsAll,
    medianSeasons: medianAll,
    p25Seasons: q(allSeasons, 0.25),
    p75Seasons: q(allSeasons, 0.75),
    p90Seasons: q(allSeasons, 0.90),
    maxSeasons: maxAll,
    bailouts: totalBailouts,
    repZeroLiquidations
  },
  noCardFallback: { safe: noCardSafe, error: noCardError }
};
writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
if (!out.pass) {
  console.error('story-mode FAIL', checks.filter(c => !c[1]));
  process.exitCode = 1;
} else {
  console.log('story-mode PASS build=' + out.buildHash + ' preferred=' + JSON.stringify({ win: pref.winRate, liq: pref.liquidationRate, median: pref.medianSeasons, max: pref.maxSeasons }) + ' random=' + JSON.stringify({ win: rand.winRate, liq: rand.liquidationRate, endings: rand.endings, median: rand.medianSeasons, max: rand.maxSeasons }) + ' overall=' + JSON.stringify(out.overall) + ' early3=' + JSON.stringify(earlyMild.first3Unique) + ' capacityFields=' + capacityFields.length + ' firstSeasonNoBailout=' + seedFirstSafe);
}
