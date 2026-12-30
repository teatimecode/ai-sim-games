/* 剧情模式 AVG 章节引擎（14 章）+ 两模式共用事件牌组件 */
import { STORY_BALANCE, STORY_CARDS, fxChips } from './story.js';
import { AVG_CHAPTERS, AVG_EVENTS } from './avg-chapters.js';
import { renderShot } from './scene/prologue-shots.js';

const RARITY_LABEL = { common: '常见', uncommon: '少见', blackswan: '黑天鹅' };
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MULBERRY = (seed) => { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const clone = (o) => JSON.parse(JSON.stringify(o || {}));

/* wo55：章节层覆盖表（短名 / 蓝图热区坐标 / 在制装配件），不依赖 avg-chapters 的字段扩展 */
const RAIL_SHORT = { c1: '图纸', c2: '烧钱', c3: '在制', c4: '座级', c5: '首架交付', c6: '首飞', c7: '断供', c8: '董事会', c9: '工位', c10: '长周期', c11: '改配置', c12: '质检', c13: '现金', c14: '三张证' };
const HOT_XY = { wing: [55, 27], nacelle: [55, 74], gear: [45, 50], door: [25, 45] };
const ASM_DEFAULT = [
  { id: 'fuse', label: '前机身段', desc: '先上机位', chips: [{ tone: 'neutral', text: '机位 1' }] },
  { id: 'wing', label: '中央翼盒', desc: '与机身对接', chips: [{ tone: 'neutral', text: '机位 2' }] },
  { id: 'tail', label: '尾段', desc: '最后合拢', chips: [{ tone: 'neutral', text: '机位 3' }] }
];
function asmCards(it) { return (it.cards && it.cards.length) ? it.cards : ASM_DEFAULT; }

export function createAvgState() {
  return { chapter: 1, beat: 0, avg: {}, cleared: false, seenEventCard: false, ending: false };
}
function normalizeState(input) {
  const src = input && typeof input === 'object' ? input : {};
  let chapter = Number(src.chapter != null ? src.chapter : (src.storyChapter != null ? src.storyChapter : 1)) || 1;
  chapter = Math.max(1, Math.min(AVG_CHAPTERS.length, chapter));
  const avg = {};
  const rawAvg = src.avg && typeof src.avg === 'object' ? src.avg : {};
  Object.keys(rawAvg).forEach(function (k) {
    const v = rawAvg[k];
    avg[k] = v && typeof v === 'object' ? clone(v) : v;
  });
  return {
    chapter: chapter,
    beat: Number(src.beat != null ? src.beat : (src.storyBeat != null ? src.storyBeat : chapter - 1)) || 0,
    avg: avg,
    cleared: !!(src.cleared || src.storyCleared),
    seenEventCard: !!src.seenEventCard,
    ending: !!(src.ending || src.cleared || src.storyCleared)
  };
}

export function drawClassicCard(turn) {
  const pool = STORY_CARDS.filter(function (c) { return c.type === 'event'; });
  const t = Math.max(1, Number(turn) || 1);
  const r = MULBERRY(20260420 + (t - 1) * 7919)();
  let idx = Math.floor(r * pool.length) % pool.length;
  if (t === 1) {
    const want = pool.findIndex(function (c) { return c.id === 'shortage'; });
    if (want >= 0) idx = want;
  }
  return pool[idx];
}

export function eventCardHtml(card, opts) {
  opts = opts || {};
  const rarity = card.rarity || 'common';
  const rarityLabel = RARITY_LABEL[rarity] || '常见';
  const mode = opts.mode === 'classic' ? 'classic' : 'story';
  const foot = mode === 'classic' ? '经典模式：每季开工前的第一件事' : '剧情模式：这张牌是林工递到你手上的';
  const optsHtml = card.options.map(function (o, i) {
    const chips = (o.chips || fxChips(o.fx)).map(function (c) { return '<span class="chip ' + esc(c.tone || 'neutral') + '">' + esc(c.text) + '</span>'; }).join('');
    return '<button type="button" class="ev-opt" data-ev-opt="' + i + '">' +
      '<b>' + esc(o.text) + '</b>' +
      (o.desc ? '<span class="ev-opt-desc">' + esc(o.desc) + '</span>' : '') +
      '<span class="ev-chips">' + chips + '</span>' +
      '</button>';
  }).join('');
  return '<div class="ev-mask" data-ev-mode="' + mode + '" role="dialog" aria-modal="true" aria-label="事件牌">' +
    '<div class="ev-card" data-card-id="' + esc(card.id) + '" data-ev-rarity="' + esc(rarity) + '">' +
    '<header class="ev-head"><span>事件牌 · ' + esc(rarityLabel) + '</span><em>' + (mode === 'classic' ? 'CLASSIC' : 'STORY') + '</em></header>' +
    '<p class="ev-lead">' + esc(card.title) + '</p>' +
    '<p class="ev-desc">' + esc(card.text) + '</p>' +
    (opts.showHint ? '<p class="ev-hint">每季开工前先处理一张牌</p>' : '') +
    '<div class="ev-opts">' + optsHtml + '</div>' +
    '<footer class="ev-foot">' + esc(foot) + '</footer>' +
    '</div></div>';
}

export function openEventCard(card, opts) {
  opts = opts || {};
  return new Promise(function (resolve) {
    const old = document.getElementById('evHost'); if (old) old.remove();
    const host = document.createElement('div'); host.id = 'evHost';
    host.innerHTML = eventCardHtml(card, { mode: opts.mode, showHint: !!opts.showHint });
    document.body.appendChild(host);
    if (opts.showHint && typeof opts.onSeen === 'function') opts.onSeen();
    const mask = host.querySelector('.ev-mask');
    const btns = Array.from(host.querySelectorAll('.ev-opt'));
    function onKey(e) {
      if (e.key === 'Tab') {
        e.preventDefault();
        if (!btns.length) return;
        const i = btns.indexOf(document.activeElement);
        const ni = (i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length;
        btns[ni].focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
      }
    }
    document.addEventListener('keydown', onKey, true);
    function onFocus(e) {
      if (!host.contains(e.target)) {
        const t = btns[0]; if (t) t.focus();
      }
    }
    document.addEventListener('focusin', onFocus, true);
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        const idx = Number(b.dataset.evOpt) || 0;
        const opt = card.options[idx] || card.options[0];
        document.removeEventListener('keydown', onKey, true);
        document.removeEventListener('focusin', onFocus, true);
        host.remove();
        if (typeof opts.onPick === 'function') opts.onPick(opt, idx, card);
        resolve({ opt: opt, idx: idx, card: card });
      });
    });
    setTimeout(function () { if (btns[0]) btns[0].focus(); }, 0);
    if (opts._maskGuard) opts._maskGuard(mask);
  });
}

export function applyClassicFx(S, card, opt, C) {
  const fx = (opt && opt.fx) || {};
  if (fx.cash) S.cash = +(S.cash + fx.cash).toFixed(4);
  if (fx.fixedAdd) {
    if (S._baseRd === undefined) S._baseRd = (S.rdRate != null ? S.rdRate : null);
    const base = (S._baseRd != null ? S._baseRd : C.rdPerTurn);
    S.rdRate = +(base + fx.fixedAdd).toFixed(4);
    S.eventFixedAdd = (S.eventFixedAdd || 0) + fx.fixedAdd;
  }
  if (fx.capBonus) S.capBonus = (S.capBonus || 0) + fx.capBonus;
  if (fx.risk) S.risk = (S.risk || 0) + fx.risk;
  S.seasonEvent = { turn: S.turn, cardId: card.id, option: opt.text, fx: fx };
}
export function openClassic(card, showHint, onSeen, onPick) {
  window.__evPending = true;
  return openEventCard(card, { mode: 'classic', showHint: showHint, onSeen: onSeen, onPick: function (opt) { window.__evPending = false; onPick(opt); } });
}

export function mountAVG(opts) {
  if (typeof document === 'undefined' || !window) return null;
  opts = opts || {};
  let state = normalizeState(opts.state);
  let root = document.getElementById('avgRoot');
  if (!root) { root = document.createElement('div'); root.id = 'avgRoot'; document.body.appendChild(root); }
  root.className = 'avg-root story';
  document.body.classList.add('avg-on');
  document.body.classList.remove('story-on', 'prologue-mode');
  let currentShot = null;
  let c7Opening = false;
  let destroyed = false;
  let reviewId = null;
  let selectedCard = null;
  let drag = null;
  let ghostEl = null;
  let hoverDrop = null;
  let suppressClickUntil = 0;
  const undoStacks = {};

  function save() { if (opts.onSave) opts.onSave(snapshot()); }
  function snapshot() { return { chapter: state.chapter, beat: state.beat, avg: state.avg, cleared: state.cleared, seenEventCard: state.seenEventCard, ending: state.ending }; }
  function prog(id) { if (!state.avg[id] || typeof state.avg[id] !== 'object') state.avg[id] = {}; return state.avg[id]; }
  function idx() { return Math.max(0, Math.min(AVG_CHAPTERS.length - 1, state.chapter - 1)); }
  function currentChapter() { return AVG_CHAPTERS[idx()]; }
  function chapterById(id) { return AVG_CHAPTERS.find(function (c) { return c.id === id; }) || null; }
  function displayChapter() { return (reviewId && chapterById(reviewId)) || currentChapter(); }
  function isDone(c, i) {
    if (state.cleared) return true;
    if (i + 1 < state.chapter) return true;
    const p = state.avg[c.id];
    return !!(p && p.done);
  }
  function avatar(size) {
    if (window.LinAvatar && typeof window.LinAvatar.html === 'function') return window.LinAvatar.html(size || 30, 'avg-avatar');
    return '<span class="avg-avatar-fb" aria-hidden="true">林</span>';
  }
  function cardById(it, id) { const list = (it.cards && it.cards.length) ? it.cards : (it && it.type === 'assembly' ? ASM_DEFAULT : []); return list.find(function (c) { return c.id === id; }) || null; }
  function itemById(it, id) { return (it.items || []).find(function (c) { return c.id === id; }) || null; }
  function allItems(it) { return it.cards || it.items || []; }

  function evalBudget(it, p) {
    const slots = p.slots || {};
    const cards = {};
    (it.cards || []).forEach(function (c) { cards[c.id] = c; });
    let cash = Number(it.startCash != null ? it.startCash : STORY_BALANCE.startCash);
    let cap = 0, placed = 0, neg = 0;
    const rows = [];
    (it.quarters || ['q1', 'q2', 'q3', 'q4']).forEach(function (q, i) {
      const card = cards[slots[q]];
      if (card) { cash += card.cash || 0; cap += card.cap || 0; placed += 1; }
      cash -= Number(it.fixed != null ? it.fixed : STORY_BALANCE.fixedBase);
      if (cash < 0 && !neg) neg = i + 1;
      rows.push({ id: q, cash: +cash.toFixed(2), card: card ? card.id : '' });
    });
    const finalCash = +cash.toFixed(2);
    const capRound = +cap.toFixed(2);
    let res;
    if (placed === 0) res = { pass: false, tone: 'neutral', text: '还差 4 季未排。先想清楚哪一季要先进账。' };
    else if (neg) res = { pass: false, tone: 'bad', text: '第 ' + neg + ' 季见底，董事会注资、声望 −1。' };
    else if (finalCash >= 0.10 && capRound >= 0.20) res = { pass: true, tone: 'good', text: '过：四季都没有见底，季末现金 ' + finalCash.toFixed(2) + ' 亿，产能 ' + capRound.toFixed(2) + ' 架当量。' };
    else if (finalCash >= 0.10 && capRound < 0.20) res = { pass: false, tone: 'bad', text: '产能还差 ' + (0.20 - capRound).toFixed(2) + ' 架当量（要到 0.20）；季末现金 ' + finalCash.toFixed(2) + ' 亿暂时够。' };
    else res = { pass: false, tone: 'bad', text: '季末现金 ' + finalCash.toFixed(2) + ' 亿，低于 0.10 亿的底线；还差 ' + (it.quarters || ['q1', 'q2', 'q3', 'q4']).length - placed + ' 季未排。' };
    res.rows = rows; res.finalCash = finalCash; res.cap = capRound; res.placed = placed;
    return res;
  }
  function evalOrder(it, p) {
    const slots = p.slots || {}, order = it.order || [];
    let count = 0;
    while (count < order.length && slots['s' + (count + 1)] === order[count]) count += 1;
    if (count === 0) return { pass: false, tone: 'neutral', text: '下一步：把「设计冻结」拖进第 1 格。', count: count };
    if (count >= order.length) return { pass: true, tone: 'good', text: '过：5 步顺序正确，设计冻结 → 工艺准备 → 总装 → 试飞 → 取证。', count: count };
    const next = cardById(it, order[count]);
    return { pass: false, tone: 'neutral', text: '还差 ' + (order.length - count) + ' 步。下一步：把「' + (next ? next.label : order[count]) + '」拖进第 ' + (count + 1) + ' 格。', count: count };
  }
  function evalEvidence(it, p) {
    const list = Array.isArray(p.evidence) ? p.evidence : [];
    const correct = it.correct || [];
    const wrong = list.find(function (id) { return correct.indexOf(id) < 0; });
    if (wrong) {
      const msg = wrong === 'hydraulic'
        ? '压力数据是地面测试的，首飞全程正常，不能当首飞结论证据。下一步：撤掉这条，改用首飞观察到的起落架收放迟滞和配平异常。'
        : '这条证据对不上首飞结论。下一步：撤掉它，改用起落架收放迟滞和配平异常。';
      return { pass: false, tone: 'bad', text: msg };
    }
    if (!list.length) return { pass: false, tone: 'neutral', text: '下一步：把 2 条首飞观察到的证据拖进结论区。' };
    if (list.length < 2) return { pass: false, tone: 'bad', text: '1 条证据不成立，结论还缺 1 条。下一步：再拖 1 条首飞观察到的证据进结论区。' };
    if (correct.every(function (id) { return list.indexOf(id) >= 0; })) return { pass: true, tone: 'good', text: '结论成立：起落架收放迟滞 + 配平异常两条证据闭合，指向同一套液压操纵回路。下一步：重新排故再飞。' };
    return { pass: false, tone: 'bad', text: '证据组合对不上。下一步：保留起落架收放迟滞和配平异常，撤掉无关证据。' };
  }
  function evalStations(it, p) {
    const cap = Number(it.capacity || 2);
    const stations = p.stations || {};
    let total = 0, over = null;
    (it.stations || []).forEach(function (s) {
      const arr = Array.isArray(stations[s.id]) ? stations[s.id] : [];
      total += arr.length;
      if (arr.length > cap && !over) over = s;
    });
    if (over) return { pass: false, tone: 'bad', text: '工位 ' + over.label + ' 超过 ' + cap + ' 道，瓶颈超标。下一步：撤回到未满的工位。' };
    if (!total) return { pass: false, tone: 'neutral', text: '下一步：把 5 道工序分到 3 个工位，每格最多 ' + cap + ' 道。' };
    if (total >= (it.items || []).length) return { pass: true, tone: 'good', text: '过：5 道工序分到 3 个工位，瓶颈 2 道，总节拍不超过 3 工位。' };
    return { pass: false, tone: 'neutral', text: '还差 ' + ((it.items || []).length - total) + ' 道工序。下一步：继续拖进未满的工位，每格最多 ' + cap + ' 道。' };
  }
  function evalLongLead(it, p) {
    const orders = p.orders || {};
    const slots = {};
    (it.slots || []).forEach(function (s) { slots[s.id] = s; });
    let filled = 0, bad = null;
    Object.keys(orders).forEach(function (sid) {
      const item = itemById(it, orders[sid]), slot = slots[sid];
      if (!item || !slot) return;
      filled += 1;
      if (item.lead > slot.lead && !bad) bad = { item: item, slot: slot };
    });
    if (bad) return { pass: false, tone: 'bad', text: '这件来不及，线要等：' + bad.item.label + '要提前 ' + bad.item.lead + ' 个月，' + bad.slot.label + ' 只剩 ' + bad.slot.lead + ' 个月。下一步：把它放到更早的下单点。' };
    if (!filled) return { pass: false, tone: 'neutral', text: '下一步：把锻件放 T−6、航电放 T−4、座椅放 T−2。' };
    if (filled < (it.items || []).length) return { pass: false, tone: 'neutral', text: '还差 ' + ((it.items || []).length - filled) + ' 件。下一步：按提前量把剩下的长周期件放进去。' };
    return { pass: true, tone: 'good', text: '过：3 件都在提前量之前下单，锻件 T−6、航电 T−4、座椅 T−2。' };
  }
  function evalTriage(it, p) {
    const bins = p.bins || {};
    const items = it.items || [];
    let correct = 0, wrong = null;
    items.forEach(function (item) {
      (it.bins || []).forEach(function (bin) {
        const arr = Array.isArray(bins[bin.id]) ? bins[bin.id] : [];
        if (arr.indexOf(item.id) >= 0) {
          if (bin.id === item.correct) correct += 1;
          else wrong = { item: item, bin: bin };
        }
      });
    });
    if (wrong) return { pass: false, tone: 'bad', text: '处置不对：' + wrong.item.label + '不能放' + wrong.bin.label + '。下一步：撤回后改放正确处置栏。' };
    if (correct === items.length && items.length) return { pass: true, tone: 'good', text: '总结论：三张缺陷全部处置正确：返工2项、让步接收1项、报废0项，取证前闭环。' };
    return { pass: false, tone: 'neutral', text: '已放对 ' + correct + ' / ' + items.length + ' 张。下一步：把剩下的缺陷卡拖进正确处置栏。' };
  }
  function evalCash(it, p) {
    const picks = Array.isArray(p.picks) ? p.picks : [];
    const cards = {};
    (it.cards || []).forEach(function (c) { cards[c.id] = c; });
    let cash = 0, risk = 0;
    picks.forEach(function (id) { const c = cards[id]; if (c) { cash += c.cash || 0; risk += c.risk || 0; } });
    const target = Number(it.targetCash || 0.25), maxRisk = Number(it.maxRisk || 2);
    if (!picks.length) return { pass: false, tone: 'neutral', text: '下一步：选 1–2 张牌，凑出 ≥ ' + target.toFixed(2) + ' 亿且风险 ≤ ' + maxRisk + '。' };
    if (cash >= target && risk <= maxRisk) return { pass: true, tone: 'good', text: '过：凑出现金 +' + cash.toFixed(2) + ' 亿，风险 ' + risk + '（≤' + maxRisk + '）。' };
    const why = risk > maxRisk ? '风险 ' + risk + ' 超过 ' + maxRisk + '（银行贷款风险太高）' : '现金 +' + cash.toFixed(2) + ' 亿还不够 ' + target.toFixed(2) + ' 亿';
    return { pass: false, tone: 'bad', text: '没过：' + why + '。下一步：撤回一张，改试「银行贷款 + 延期交付」凑现金并压风险。' };
  }
  function evalCerts(it, p) {
    const certs = p.certs || {};
    const items = it.items || [];
    let correct = 0, wrong = null;
    items.forEach(function (item) {
      const sid = Object.keys(certs).find(function (k) { return certs[k] === item.id; });
      if (sid) {
        if (sid === item.correct) correct += 1;
        else wrong = { item: item, slot: sid };
      }
    });
    if (wrong) return { pass: false, tone: 'bad', text: wrong.item.label + ' 挂错了节点。下一步：撤回后挂到对应节点。' };
    if (correct === items.length && items.length) return { pass: true, tone: 'good', text: '过：TC 在设计冻结后、PC 在批产前、AC 在每架交付前，三张证都挂对了。' };
    return { pass: false, tone: 'neutral', text: '已挂对 ' + correct + ' / ' + items.length + ' 张。下一步：把剩下的证挂到正确节点。' };
  }
  function evalConfig(it, p) {
    const c = (it.choices || []).find(function (x) { return x.id === p.choice; });
    if (!c) return { pass: false, tone: 'neutral', text: '下一步：选择接受或拒绝，核对 3 项代价。' };
    return { pass: true, tone: 'good', text: c.feedback || ('已选择：' + c.label) };
  }
  function evalHotspots(it, p) {
    const zones = p.zones || {};
    const n = (it.zones || []).filter(function (z) { return zones[z.id]; }).length;
    if (n >= (it.zones || []).length) return { pass: true, tone: 'good', text: '图纸看完了：4 处责任方都认全了。下一步：进入预算排布。' };
    return { pass: false, tone: 'neutral', text: '还差 ' + ((it.zones || []).length - n) + ' 处热区。下一步：把机翼、短舱、起落架、客舱门都点开。' };
  }
  function evalAssembly(it, p) {
    if (p.pushed) return { pass: true, tone: 'good', text: '已推下线：交付 +1、在制 −0.66。下一步：继续。' };
    const n = Math.min(it.partsTarget, Object.keys(p.slots || {}).length);
    if (n >= it.partsTarget) return { pass: false, tone: 'neutral', text: '三节都上了机位，在制 ' + (n * it.partValue).toFixed(2) + ' 架当量。下一步：推下线。' };
    return { pass: false, tone: 'neutral', text: '在制 ' + (n * it.partValue).toFixed(2) + ' 架当量，机位还空 ' + (it.partsTarget - n) + ' 处。下一步：把部件拖上机位。' };
  }
  function evalSeats(it, p) {
    if (p.seat) return { pass: true, tone: 'good', text: '已选 ' + p.seat + ' 座：收入 ' + STORY_BALANCE.revenue.toFixed(2) + ' 亿、材料 ' + STORY_BALANCE.material.toFixed(2) + ' 亿、目标 ' + STORY_BALANCE.target + ' 架。下一步：继续。' };
    return { pass: false, tone: 'neutral', text: '下一步：在 90/120/150 座中选 1 个。' };
  }
  function evalEvent(it, p) {
    if (p.eventDone) return { pass: true, tone: 'good', text: (p.feedback || ('已选择：' + (p.eventOption || ''))) + ' 下一步：继续。' };
    return { pass: false, tone: 'neutral', text: '下一步：处理事件牌并选择 1 个应对方式。' };
  }
  function evalBoard(it, p) {
    const c = (it.choices || []).find(function (x) { return x.id === p.choice; });
    if (c) return { pass: true, tone: 'good', text: c.cost + ' ' + c.ending + ' 下一步：继续。' };
    return { pass: false, tone: 'neutral', text: '下一步：从 3 条路里选 1 条并确认代价。' };
  }
  function evaluate(ch, p) {
    const it = ch.interaction;
    switch (it.type) {
      case 'hotspots': return evalHotspots(it, p);
      case 'budget': return evalBudget(it, p);
      case 'assembly': return evalAssembly(it, p);
      case 'seats': return evalSeats(it, p);
      case 'order': return evalOrder(it, p);
      case 'evidence': return evalEvidence(it, p);
      case 'event': return evalEvent(it, p);
      case 'board': return evalBoard(it, p);
      case 'stations': return evalStations(it, p);
      case 'longlead': return evalLongLead(it, p);
      case 'config': return evalConfig(it, p);
      case 'triage': return evalTriage(it, p);
      case 'cash': return evalCash(it, p);
      case 'certs': return evalCerts(it, p);
      default: return { pass: false, tone: 'neutral', text: '下一步：完成本题。' };
    }
  }
  function canContinue(ch) { return !!evaluate(ch, prog(ch.id)).pass; }
  function applyEvalFeedback(ch, p) { const ev = evaluate(ch, p); p.feedback = ev.text; p.feedbackTone = ev.tone; return ev; }
  function pushUndo(ch) { const id = ch.id; if (!undoStacks[id]) undoStacks[id] = []; undoStacks[id].push(clone(prog(id))); if (undoStacks[id].length > 30) undoStacks[id].shift(); }

  function chipHtml(arr) {
    if (!arr || !arr.length) return '';
    return '<span class="avg-chips">' + arr.map(function (c) { return '<span class="chip ' + esc(c.tone || 'neutral') + '">' + esc(c.text) + '</span>'; }).join('') + '</span>';
  }
  function goalHtml(ch) { return '<p class="avg-goal">' + esc(ch.goal || '') + '</p>'; }
  function feedbackHtml(ch, p) {
    const ev = evaluate(ch, p);
    const text = p.feedback != null && p.feedback !== '' ? p.feedback : ev.text;
    const tone = p.feedbackTone || ev.tone || 'neutral';
    return '<p class="avg-feedback ' + esc(tone) + '">' + esc(text) + '</p>';
  }
  function undoHtml(ch) {
    const n = (undoStacks[ch.id] || []).length;
    return '<button type="button" class="avg-undo" data-avg-undo' + (n ? '' : ' disabled') + '>撤销一步</button>';
  }
  function cardBtn(card) {
    const sel = selectedCard === card.id;
    return '<button type="button" class="avg-card' + (sel ? ' is-selected' : '') + '" data-avg-card="' + esc(card.id) + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' +
      '<b>' + esc(card.label) + '</b>' +
      (card.desc ? '<small>' + esc(card.desc) + '</small>' : '') +
      chipHtml(card.chips) +
      '</button>';
  }

  function renderInteraction(ch) {
    const p = prog(ch.id);
    const it = ch.interaction;
    const head = goalHtml(ch) + '<div class="avg-int-top"><div class="avg-int-head"><h4>' + esc(it.prompt || '动手完成本步') + '</h4></div>' + undoHtml(ch) + '</div>';
    let body = '';
    if (it.type === 'hotspots') {
      body = '<p class="avg-rule">四处热区都画在图上了：点圆环，责任人会记下来。</p>';
    } else if (it.type === 'budget') {
      const ev = evalBudget(it, p);
      const slots = p.slots || {};
      const placedIds = Object.keys(slots).map(function (k) { return slots[k]; });
      body = '<div class="avg-q-grid">' + ev.rows.map(function (row, i) {
        const card = cardById(it, row.card);
        return '<div class="avg-q avg-drop" role="button" tabindex="0" data-drop="' + row.id + '" data-cash="' + row.cash.toFixed(2) + '" data-filled="' + (card ? 1 : 0) + '" aria-label="Q' + (i + 1) + ' 季度格">' +
          '<div class="avg-q-head"><b>Q' + (i + 1) + '</b><span>季末现金 <b class="avg-q-cash">' + row.cash.toFixed(2) + '</b> 亿</span></div>' +
          '<div class="avg-q-body">' + (card ? '<span class="avg-placed">' + esc(card.label) + '</span>' : '拖入预算牌') + '</div></div>';
      }).join('') + '</div>' +
        '<div class="avg-budget-stats"><span>起始现金 ' + Number(it.startCash).toFixed(2) + ' 亿</span><span>每季固定 −' + Number(it.fixed).toFixed(2) + ' 亿</span><span>产能 ' + ev.cap.toFixed(2) + ' 架当量</span></div>' +
        '<p class="avg-rule">规则：每格一件；每季先扣固定开支 ' + Number(it.fixed).toFixed(2) + ' 亿；产能要到 0.20 架当量才够排产。</p>' +
        '<div class="avg-pool" aria-label="预算牌池">' + (it.cards.filter(function (c) { return placedIds.indexOf(c.id) < 0; }).map(cardBtn).join('') || '<span class="avg-empty">牌池已空</span>') + '</div>';
    } else if (it.type === 'assembly') {
      const cards = asmCards(it);
      const slots = p.slots || {};
      const parts = Math.min(it.partsTarget, Object.keys(slots).length);
      const pushed = !!p.pushed;
      const wip = pushed ? 0 : parts * it.partValue;
      const dlv = pushed ? 1 : 0;
      const placedIds = Object.keys(slots).map(function (k) { return slots[k]; });
      body = '<div class="avg-asm">' +
        '<div class="avg-asm-bay" aria-label="总装机位">' + cards.map(function (c, i) {
          const got = slots['a' + (i + 1)];
          const oc = got ? cardById(it, got) : null;
          return '<div class="avg-asm-slot avg-drop' + (got ? ' is-filled' : '') + '" data-drop="a' + (i + 1) + '" data-filled="' + (got ? 1 : 0) + '" tabindex="0" role="button" aria-label="机位 ' + (i + 1) + '">' +
            '<span class="avg-asm-no">机位 ' + (i + 1) + '</span>' +
            '<span class="avg-asm-body">' + (oc ? esc(oc.label) : '拖一节部件过来') + '</span></div>';
        }).join('') + '</div>' +
        '<div class="avg-assembly-row">' +
        '<button type="button" class="avg-assemble is-offscreen" data-avg-assemble tabindex="-1" aria-hidden="true">装一节（兜底）</button>' +
        '<button type="button" class="avg-offline" data-avg-offline' + (!(parts >= it.partsTarget) || pushed ? ' disabled' : '') + '>推下线</button>' +
        '<div class="avg-assembly-stats"><span>在制 <b class="avg-wip">' + wip.toFixed(2) + '</b> 架当量</span><span>已交付 <b class="avg-dlv">' + dlv + '</b> 架</span></div></div>' +
        '<p class="avg-rule">规则：装配有前后次序（机身 → 翼盒 → 尾段）；每进一节 在制 +' + Number(it.partValue).toFixed(2) + '，凑齐 ' + Number(it.pushValue).toFixed(2) + ' 才能推下线。</p>' +
        (pushed || placedIds.length >= cards.length ? '' : '<div class="avg-pool" aria-label="待装部件">' + cards.filter(function (c) { return placedIds.indexOf(c.id) < 0; }).map(cardBtn).join('') + '</div>') +
        '</div>';
    } else if (it.type === 'seats') {
      const buttons = it.seats.map(function (n) {
        return '<button type="button" class="avg-seat' + (Number(p.seat) === n ? ' is-on' : '') + '" data-avg-seat="' + n + '">' + n + ' 座</button>';
      }).join('');
      let result = '';
      if (p.seat) {
        result = '<div class="avg-seat-result">' +
          '<span class="chip good">单架收入 ' + STORY_BALANCE.revenue.toFixed(2) + ' 亿</span>' +
          '<span class="chip bad">材料 ' + STORY_BALANCE.material.toFixed(2) + ' 亿</span>' +
          '<span class="chip good">净额 ' + STORY_BALANCE.net.toFixed(2) + ' 亿</span>' +
          '<span class="chip neutral">目标 ' + STORY_BALANCE.target + ' 架</span></div>';
      }
      body = '<div class="avg-seats">' + buttons + '</div>' + result;
    } else if (it.type === 'order') {
      const slots = p.slots || {};
      const placedIds = Object.keys(slots).map(function (k) { return slots[k]; });
      body = '<div class="avg-order-grid">' + (it.order || []).map(function (_, i) {
        const sid = 's' + (i + 1), card = cardById(it, slots[sid]);
        return '<div class="avg-slot avg-drop" role="button" tabindex="0" data-drop="' + sid + '" data-filled="' + (card ? 1 : 0) + '" aria-label="第 ' + (i + 1) + ' 格">' +
          '<b>第 ' + (i + 1) + ' 格</b><span class="avg-slot-body">' + (card ? '<span class="avg-placed">' + esc(card.label) + '</span>' : '<span class="avg-empty">空槽</span>') + '</span></div>';
      }).join('') + '</div>' +
        '<div class="avg-pool" aria-label="交付步骤卡池">' + it.cards.filter(function (c) { return placedIds.indexOf(c.id) < 0; }).map(cardBtn).join('') + '</div>';
    } else if (it.type === 'evidence') {
      const list = Array.isArray(p.evidence) ? p.evidence : [];
      const ev = evalEvidence(it, p);
      const placed = list.map(function (id) { const c = cardById(it, id); return '<span class="avg-placed">' + esc(c ? c.label : id) + '</span>'; }).join('');
      body = '<div class="avg-conclusion avg-drop" role="button" tabindex="0" data-drop="conclusion" data-count="' + list.length + '" aria-label="结论区">' +
        '<b>结论槽（可多选）</b><div class="avg-conclusion-items">' + (placed || '<span class="avg-empty">把相关证据拖到这里</span>') + '</div>' +
        (ev.pass ? '<p class="avg-conclusion-ok">结论成立：起落架收放迟滞 + 配平异常</p>' : '') + '</div>' +
        '<div class="avg-pool" aria-label="证据卡池">' + it.cards.filter(function (c) { return list.indexOf(c.id) < 0; }).map(cardBtn).join('') + '</div>';
    } else if (it.type === 'event') {
      body = '<p class="avg-feedback">' + (p.eventDone ? '已选择应对方式：' + esc(p.eventOption || '') : '事件牌正在等你处理……') + '</p>' +
        '<div class="avg-chips"><span class="chip bad">事件牌 · 少见</span><span class="chip neutral">影响当季参数</span></div>';
    } else if (it.type === 'board') {
      const buttons = it.choices.map(function (c) {
        const on = p.choice === c.id;
        return '<button type="button" class="avg-choice' + (on ? ' is-on' : '') + '" data-avg-choice="' + esc(c.id) + '">' +
          '<b>' + esc(c.label) + '</b><span>' + esc(c.cost) + '</span></button>';
      }).join('');
      const picked = it.choices.find(function (c) { return c.id === p.choice; });
      const outcome = picked ? '<p class="avg-feedback">' + esc(picked.ending) + '</p>' : '';
      body = '<div class="avg-choices">' + buttons + '</div>' + outcome;
    } else if (it.type === 'stations') {
      const assignments = p.stations || {};
      const placedAll = [];
      it.stations.forEach(function (s) { if (Array.isArray(assignments[s.id])) assignments[s.id].forEach(function (id) { placedAll.push(id); }); });
      body = '<div class="avg-stations">' + it.stations.map(function (s) {
        const arr = Array.isArray(assignments[s.id]) ? assignments[s.id] : [];
        const pct = Math.min(100, Math.round(arr.length / Number(it.capacity || 2) * 100));
        const placed = arr.map(function (id) { const c = itemById(it, id); return '<span class="avg-placed">' + esc(c ? c.label : id) + '</span>'; }).join('');
        return '<div class="avg-station avg-drop" role="button" tabindex="0" data-drop="' + s.id + '" data-load="' + arr.length + '" aria-label="' + esc(s.label) + '">' +
          '<div class="avg-station-head"><b>' + esc(s.label) + '</b><span>' + arr.length + ' / ' + it.capacity + ' 道</span></div>' +
          '<span class="avg-loadbar"><i style="width:' + pct + '%"></i></span>' +
          '<div class="avg-station-items">' + (placed || '<span class="avg-empty">拖工序到此</span>') + '</div></div>';
      }).join('') + '</div>' +
        '<div class="avg-pool" aria-label="工序卡池">' + it.items.filter(function (i) { return placedAll.indexOf(i.id) < 0; }).map(cardBtn).join('') + '</div>';
    } else if (it.type === 'longlead') {
      const orders = p.orders || {};
      const placedIds = Object.keys(orders).map(function (k) { return orders[k]; });
      body = '<div class="avg-lead-grid">' + it.slots.map(function (s) {
        const item = itemById(it, orders[s.id]);
        return '<div class="avg-slot avg-slot--lead avg-drop" role="button" tabindex="0" data-drop="' + s.id + '" data-filled="' + (item ? 1 : 0) + '" aria-label="' + esc(s.label) + ' 下单点">' +
          '<b>' + esc(s.label) + '</b><span>提前 ' + s.lead + ' 个月</span>' +
          '<div class="avg-slot-body">' + (item ? '<span class="avg-placed">' + esc(item.label) + '</span>' : '<span class="avg-empty">拖长周期件到此</span>') + '</div></div>';
      }).join('') + '</div>' +
        '<div class="avg-pool" aria-label="长周期件卡池">' + it.items.filter(function (i) { return placedIds.indexOf(i.id) < 0; }).map(cardBtn).join('') + '</div>';
    } else if (it.type === 'config') {
      const buttons = it.choices.map(function (c) {
        return '<button type="button" class="avg-choice' + (p.choice === c.id ? ' is-on' : '') + '" data-avg-choice="' + esc(c.id) + '">' +
          '<b>' + esc(c.label) + '</b><span>' + esc(c.cost) + '</span></button>';
      }).join('');
      let table = '';
      const chosen = it.choices.find(function (c) { return c.id === p.choice; });
      if (chosen) {
        const fx = chosen.fx || { cash: 0, delivery: 0, rep: 0 };
        const rows = [['钱', fx.cash, ' 亿'], ['交期', fx.delivery, ' 季'], ['声望', fx.rep, '']];
        table = '<table class="avg-compare"><thead><tr><th>项目</th><th>选择' + esc(chosen.label) + '后</th></tr></thead><tbody>' +
          rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td data-compare="' + r[0] + '">' + (r[1] > 0 ? '+' : '') + r[1] + r[2] + '</td></tr>'; }).join('') + '</tbody></table>';
      }
      body = '<div class="avg-choices">' + buttons + '</div>' + table;
    } else if (it.type === 'triage') {
      const bins = p.bins || {};
      const placedAll = [];
      it.bins.forEach(function (b) { if (Array.isArray(bins[b.id])) bins[b.id].forEach(function (id) { placedAll.push(id); }); });
      const ev = evalTriage(it, p);
      body = '<div class="avg-bin-grid">' + it.bins.map(function (b) {
        const arr = Array.isArray(bins[b.id]) ? bins[b.id] : [];
        const placed = arr.map(function (id) { const c = itemById(it, id); return '<span class="avg-placed">' + esc(c ? c.label : id) + '</span>'; }).join('');
        return '<div class="avg-bin avg-drop" role="button" tabindex="0" data-drop="' + b.id + '" data-count="' + arr.length + '" aria-label="' + esc(b.label) + '">' +
          '<b>' + esc(b.label) + '</b><div class="avg-bin-items">' + (placed || '<span class="avg-empty">拖缺陷卡到此</span>') + '</div></div>';
      }).join('') + '</div>' +
        '<div class="avg-pool" aria-label="缺陷卡池">' + it.items.filter(function (i) { return placedAll.indexOf(i.id) < 0; }).map(cardBtn).join('') + '</div>' +
        (ev.pass ? '<p class="avg-triage-ok">总结论：返工2项、让步接收1项、报废0项，取证前闭环。</p>' : '');
    } else if (it.type === 'cash') {
      const picks = Array.isArray(p.picks) ? p.picks : [];
      let cash = 0, risk = 0;
      picks.forEach(function (id) { const c = cardById(it, id); if (c) { cash += c.cash || 0; risk += c.risk || 0; } });
      body = '<div class="avg-pool">' + it.cards.map(function (c) {
        const sel = picks.indexOf(c.id) >= 0;
        return '<button type="button" class="avg-card' + (sel ? ' is-selected' : '') + '" data-avg-card="' + c.id + '" data-avg-pick="' + c.id + '" aria-pressed="' + (sel ? 'true' : 'false') + '"><b>' + esc(c.label) + '</b><small>' + esc(c.desc || '') + '</small>' + chipHtml(c.chips) + '</button>';
      }).join('') + '</div>' +
        '<div class="avg-cash-meter" data-cash="' + cash.toFixed(2) + '" data-risk="' + risk + '">现金 ' + (cash >= 0 ? '+' : '') + cash.toFixed(2) + ' 亿 · 风险 ' + risk + ' / ' + it.maxRisk + '</div>';
    } else if (it.type === 'certs') {
      const certs = p.certs || {};
      const placedIds = Object.keys(certs).map(function (k) { return certs[k]; });
      body = '<div class="avg-cert-grid">' + it.slots.map(function (s) {
        const item = itemById(it, certs[s.id]);
        return '<div class="avg-slot avg-slot--cert avg-drop" role="button" tabindex="0" data-drop="' + s.id + '" data-filled="' + (item ? 1 : 0) + '" aria-label="' + esc(s.label) + '">' +
          '<b>' + esc(s.label) + '</b><div class="avg-slot-body">' + (item ? '<span class="avg-placed">' + esc(item.label) + '</span>' : '<span class="avg-empty">拖证到此</span>') + '</div></div>';
      }).join('') + '</div>' +
        '<div class="avg-pool" aria-label="三张证卡池">' + it.items.filter(function (i) { return placedIds.indexOf(i.id) < 0; }).map(cardBtn).join('') + '</div>';
    }
    return head + body + feedbackHtml(ch, p);
  }

  function renderRail() {
    return '<div class="avg-rail" role="list" aria-label="章节轨">' + AVG_CHAPTERS.map(function (c, i) {
      const done = isDone(c, i), cur = !state.cleared && !reviewId && i === idx(), reviewing = reviewId === c.id;
      const disabled = !done && !cur;
      return '<button type="button" class="avg-rail-node' + (done ? ' is-done' : '') + (cur ? ' is-current' : '') + (reviewing ? ' is-review' : '') + '" role="listitem" data-avg-rail="' + c.id + '" title="' + esc(c.num + ' ' + c.title) + '"' + (disabled ? ' disabled' : '') + ' aria-current="' + (cur ? 'step' : 'false') + '"><span>' + c.num + '</span><em>' + esc(RAIL_SHORT[c.id] || c.short || c.title) + '</em></button>';
    }).join('') + '</div>';
  }
  function renderEnding() {
    return '<div class="avg-ending"><article class="avg-ending-card">' +
      '<p class="avg-ending-kicker">STORY COMPLETE</p>' +
      '<h2>剧情模式通关</h2>' +
      '<p>你已经走完十四章。经典模式已经解锁——现在，轮到你亲自坐进项目总师的椅子。</p>' +
      '<div class="avg-actions"><button type="button" class="avg-next" id="avgGoClassic" data-avg-go-classic>去经典模式</button></div>' +
      '</article></div>';
  }
  function dialogLinesHtml(ch, line) {
    const lines = ch.dialogue || [];
    const maxLine = Math.max(0, lines.length - 1);
    const cur = Math.min(line, maxLine);
    const shown = lines.slice(0, cur + 1);
    const more = cur < maxLine;
    return shown.map(function (text, i) {
      return '<p class="avg-line">' + (i === 0 ? '<b>林工</b>' : '') + esc(text) + '</p>';
    }).join('') + (more ? '<button type="button" class="avg-line-more" data-avg-line-next title="下一句（' + (cur + 1) + '/' + lines.length + '）" aria-label="听下一句，第 ' + (cur + 1) + ' 句，共 ' + lines.length + ' 句"><span aria-hidden="true">▾</span><em aria-hidden="true">' + (cur + 1) + '/' + lines.length + '</em></button>' : '');
  }
  function paintLines(ch, line) {
    const art = root.querySelector('.avg-chapter');
    if (!art) return;
    const host = art.querySelector('.avg-dialog .avg-lines');
    if (host) host.innerHTML = dialogLinesHtml(ch, line);
    art.dataset.line = String(line);
  }
  function blueprintSvg(hotHtml) {
    return '<div class="bp">' +
      '<div class="bp-grid" aria-hidden="true"></div>' +
      '<svg class="bp-svg" viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<g fill="none" stroke="#8FC0EA" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" opacity="0.95">' +
      '<path d="M90 230 C112 217 142 200 176 195 L818 196 C860 200 898 216 918 230 C898 244 860 260 818 264 L176 265 C142 260 112 243 90 230 Z"/>' +
      '<path d="M176 195 L176 265" stroke-dasharray="4 6" opacity="0.55"/>' +
      '<path d="M410 196 L612 62 L654 62 L520 196 Z"/>' +
      '<path d="M410 264 L612 398 L654 398 L520 264 Z"/>' +
      '<path d="M470 196 L640 96 M470 264 L640 364" opacity="0.28" stroke-dasharray="6 8"/>' +
      '<path d="M560 196 L556 100 M560 264 L556 360" opacity="0.5"/>' +
      '<ellipse cx="560" cy="104" rx="30" ry="13"/><ellipse cx="560" cy="356" rx="30" ry="13"/>' +
      '<path d="M534 196 L534 265" opacity="0.35" stroke-dasharray="3 5"/>' +
      '<path d="M780 196 L896 170 L912 175 L836 196 Z"/><path d="M780 264 L896 290 L912 285 L836 264 Z"/>' +
      '<path d="M150 212 L196 206 M150 248 L196 254" opacity="0.6"/>' +
      '<path d="M448 196 L448 178 L486 178 M448 264 L448 282 L486 282" opacity="0.75"/>' +
      '<path d="M700 196 L700 214 M700 264 L700 246" opacity="0.5"/>' +
      '<circle cx="214" cy="208" r="4.5"/><circle cx="252" cy="208" r="4.5"/><circle cx="290" cy="208" r="4.5"/>' +
      '<circle cx="214" cy="252" r="4.5"/><circle cx="252" cy="252" r="4.5"/><circle cx="290" cy="252" r="4.5"/>' +
      '<path d="M330 230 L470 230" stroke-dasharray="3 7" opacity="0.55"/>' +
      '<path d="M700 230 L790 230" stroke-dasharray="3 7" opacity="0.55"/>' +
      '</g>' +
      '<g fill="#8FC0EA" font-size="13" font-family="inherit" opacity="0.7">' +
      '<text x="70" y="40">P-19 三面图 · 第三十七年修订</text>' +
      '<text x="70" y="62">比例 1:200 · 单位 m</text>' +
      '</g>' +
      '</svg>' +
      '<span class="bp-tag">方案图 · 设计冻结前</span>' +
      (hotHtml || '') +
      '</div>';
  }
  function hotspotsHtml(ch, p) {
    const it = ch.interaction;
    return '<div class="avg-hots">' + it.zones.map(function (z, zi) {
      const done = !!(p.zones && p.zones[z.id]);
      const xy = (z.x != null && z.y != null) ? [Number(z.x), Number(z.y)] : (HOT_XY[z.id] || [50, 50]);
      const x = xy[0], y = xy[1];
      return '<button type="button" class="avg-hot' + (done ? ' is-done' : '') + '" data-avg-zone="' + esc(z.id) + '" style="left:' + x + '%;top:' + y + '%" aria-label="' + esc(z.label + ' · ' + z.owner) + '" aria-pressed="' + (done ? 'true' : 'false') + '">' +
        '<i aria-hidden="true">' + (done ? '✓' : String(zi + 1)) + '</i><b>' + esc(z.label) + '</b></button>';
    }).join('') + '</div>';
  }
  function legendHtml(ch, p) {
    const it = ch.interaction;
    return '<div class="avg-hot-legend" aria-label="责任方图例，可点选">' + it.zones.map(function (z, zi) {
        const done = !!(p.zones && p.zones[z.id]);
        return '<button type="button" class="avg-hot-chip' + (done ? ' is-done' : '') + '" data-avg-zone="' + esc(z.id) + '" aria-label="' + esc(z.label + ' · ' + z.owner) + '" aria-pressed="' + (done ? 'true' : 'false') + '"><i aria-hidden="true">' + (done ? '✓' : String(zi + 1)) + '</i>' + esc(z.label) + ' · ' + esc(z.owner) + '</button>';
      }).join('') + '</div>';
  }
  function renderChapter(ch) {
    const review = !!reviewId;
    const p = prog(ch.id);
    const lines = ch.dialogue || [];
    const maxLine = Math.max(0, lines.length - 1);
    const line = review ? maxLine : Math.min(Number(p.line) || 0, maxLine);
    const lineHtml = review
      ? lines.map(function (text, i) { return '<p class="avg-line">' + (i === 0 ? '<b>林工</b>' : '') + esc(text) + '</p>'; }).join('')
      : dialogLinesHtml(ch, line);
    const bp = ch.id === 'c1' || ch.shot === 'blueprint';
    const shotName = bp ? 'blueprint' : ch.shot;
    return '<article class="avg-chapter' + (review ? ' is-review' : '') + '" data-chapter="' + ch.id + '" data-chapter-index="' + ch.num + '"' + (review ? ' data-review="1"' : '') + ' data-line="' + line + '" data-lines="' + lines.length + '">' +
      '<div class="avg-shot shotwrap' + (bp ? ' is-blueprint' : '') + '" data-shot="' + shotName + '" data-shot-mode="' + (ch.band ? 'band' : 'still') + '">' +
      (bp
        ? blueprintSvg(hotspotsHtml(ch, p)) + legendHtml(ch, p) + '<canvas class="avg-canvas shotcanvas is-offscreen" width="320" height="180" data-avg-canvas aria-hidden="true"></canvas>'
        : '<canvas class="avg-canvas shotcanvas" data-avg-canvas></canvas>') + '</div>' +
      '<div class="avg-dock">' +
      '<section class="avg-dialog" aria-label="林工对话"><div class="avg-avatar">' + avatar(30) + '</div><div class="avg-lines">' + lineHtml + '</div></section>' +
      (review ? '<div class="avg-review-banner">正在回看第 ' + ch.num + ' 章，不会改动当前进度。</div>' : '') +
      '<section class="avg-interaction">' + renderInteraction(ch) + '</section>' +
      '<section class="avg-concept"><h3>概念卡 · ' + esc(ch.concept.title) + '</h3><p>' + esc(ch.concept.text) + '</p></section>' +
      '<footer class="avg-actions">' +
      (review
        ? '<button type="button" class="avg-next" data-avg-review-back>' + (state.cleared ? '回到结局' : '回到第 ' + state.chapter + ' 章') + '</button>'
        : '<button type="button" class="avg-next" data-avg-next' + (canContinue(ch) ? '' : ' disabled') + '>' + esc(ch.interaction.nextLabel || '继续') + '</button>') +
      '</footer></div></article>';
  }
  function render() {
    const ending = state.cleared && !reviewId;
    if (state.cleared) state.ending = true;
    const shown = displayChapter() || AVG_CHAPTERS[AVG_CHAPTERS.length - 1];
    root.innerHTML = '<div class="avg-shell">' +
      '<header class="avg-top"><div class="avg-brand"><b>适航</b><span> · 剧情模式 · ' + (reviewId ? '回看' : '第 ' + shown.num) + ' / ' + AVG_CHAPTERS.length + ' 章</span></div>' +
      '<span class="avg-top-note">' + (ending ? '剧情通关' : reviewId ? '回看已通关章节' : '一季一张牌 · 十四道关') + '</span></header>' +
      '<p class="avg-now">' + (ending ? '' : '第 ' + shown.num + ' 章 · ' + esc(shown.title)) + '</p>' +
      renderRail() +
      '<main class="avg-stage">' + (ending ? renderEnding() : renderChapter(shown)) + '</main>' +
      '<footer class="avg-foot"><span>独立章节教学 · 剧情模式</span><a class="story-back" data-back="games" href="../../index.html">全部游戏</a></footer>' +
      '</div>';
    if (ending) return;
    const cv = root.querySelector('.avg-canvas');
    if (cv && !(shown.id === 'c1' || shown.shot === 'blueprint')) {
      setTimeout(function () {
        if (destroyed || !document.body.contains(cv)) return;
        if (currentShot && currentShot.dispose) { try { currentShot.dispose(); } catch (e) {} currentShot = null; }
        try { currentShot = renderShot(cv, shown.shot, { band: !!shown.band }); } catch (e) { currentShot = null; }
      }, 30);
    }
    if (!reviewId && shown.interaction.type === 'event' && !prog(shown.id).eventDone && !c7Opening) {
      c7Opening = true;
      setTimeout(function () { if (!destroyed) openChapterEvent(shown, false); }, 60);
    }
  }
  function openChapterEvent(ch, atEnd) {
    const it = ch.interaction;
    const card = AVG_EVENTS[it.type === 'event' ? it.eventId : (ch.eventAtEnd || 'caa')];
    if (!card) { c7Opening = false; return; }
    const showHint = !state.seenEventCard;
    return openEventCard(card, {
      mode: 'story', showHint: showHint,
      onSeen: function () { if (!state.seenEventCard) { state.seenEventCard = true; save(); } },
      onPick: function (opt) {
        pushUndo(ch);
        const p = prog(ch.id);
        p.eventDone = true; p.eventOption = opt.text;
        p.feedback = (opt.lin || ('已选择：' + opt.text)) + ' 下一步：继续。';
        p.feedbackTone = 'good';
        c7Opening = false;
        if (!state.seenEventCard) state.seenEventCard = true;
        save();
        if (atEnd) advance(); else render();
      }
    });
  }
  function advance() {
    const ch = currentChapter();
    prog(ch.id).done = true;
    if (state.chapter >= AVG_CHAPTERS.length) { finishStory(); return; }
    state.chapter += 1;
    state.beat = state.chapter - 1;
    reviewId = null; selectedCard = null;
    save();
    render();
  }
  function finishStory() {
    prog(currentChapter().id).done = true;
    state.cleared = true;
    state.ending = true;
    reviewId = null;
    save();
    if (opts.onCleared) opts.onCleared(snapshot());
    render();
  }
  function undoLast() {
    if (reviewId) return;
    const ch = currentChapter();
    const stack = undoStacks[ch.id];
    if (!stack || !stack.length) return;
    const prev = stack.pop();
    state.avg[ch.id] = prev;
    const p = prog(ch.id);
    delete p.feedback; delete p.feedbackTone;
    applyEvalFeedback(ch, p);
    selectedCard = null;
    save();
    render();
  }
  function setReject(ch, dropId, msg) {
    const p = prog(ch.id);
    p.feedback = msg; p.feedbackTone = 'bad';
    save();
    render();
    const el = root.querySelector('[data-drop="' + dropId + '"]');
    if (el) { el.classList.add('shake'); setTimeout(function () { if (el && el.classList) el.classList.remove('shake'); }, 450); }
  }
  function attemptDrop(cardId, dropId) {
    if (!cardId || !dropId || reviewId) return;
    const ch = currentChapter(), it = ch.interaction, p = prog(ch.id);
    let rejectMsg = '';
    if (it.type === 'budget') {
      if ((it.quarters || []).indexOf(dropId) < 0) return;
      const slots = p.slots || {};
      if (slots[dropId] && slots[dropId] !== cardId) rejectMsg = '这个季度格已经有牌了。下一步：先撤销，或换一个空格。';
      else { pushUndo(ch); p.slots = Object.assign({}, slots); p.slots[dropId] = cardId; applyEvalFeedback(ch, p); }
    } else if (it.type === 'order') {
      const slots = p.slots || {}, order = it.order || [];
      let filled = 0;
      while (filled < order.length && slots['s' + (filled + 1)]) filled += 1;
      const expected = order[filled];
      const slotIdx = Number(String(dropId).replace('s', '')) || 0;
      const card = cardById(it, cardId);
      if (cardId !== expected) rejectMsg = (it.reasons && it.reasons[cardId]) || ((card ? card.label : cardId) + '现在还不能放这里。下一步：先按顺序完成前面的步骤。');
      else if (slotIdx !== filled + 1) rejectMsg = '请把「' + (card ? card.label : cardId) + '」放进第 ' + (filled + 1) + ' 格。下一步：从最前面的空槽开始。';
      else { pushUndo(ch); p.slots = Object.assign({}, slots); p.slots[dropId] = cardId; applyEvalFeedback(ch, p); }
    } else if (it.type === 'assembly') {
      const cards = asmCards(it), slots = p.slots || {};
      let filled = 0;
      while (filled < cards.length && slots['a' + (filled + 1)]) filled += 1;
      const expected = cards[filled] ? cards[filled].id : null;
      const card = cardById(it, cardId);
      const slotIdx = Number(String(dropId).replace('a', '')) || 0;
      if (p.pushed) rejectMsg = '这架已经推下线了。下一步：进入下一章。';
      else if (!card) return;
      else if (slotIdx !== filled + 1) rejectMsg = '装配从左往右走。下一步：把「' + card.label + '」放到第 ' + (filled + 1) + ' 个机位。';
      else if (cardId !== expected) rejectMsg = '次序不对：这一位要「' + (cardById(it, expected) || { label: '前一节部件' }).label + '」。';
      else { pushUndo(ch); p.slots = Object.assign({}, slots); p.slots['a' + (filled + 1)] = cardId; applyEvalFeedback(ch, p); }
    } else if (it.type === 'evidence') {
      const list = Array.isArray(p.evidence) ? p.evidence.slice() : [];
      const card = cardById(it, cardId);
      if (!card || (it.correct || []).indexOf(cardId) < 0) {
        rejectMsg = cardId === 'hydraulic'
          ? '压力数据是地面测试的，首飞全程正常，不能当首飞结论证据。下一步：改用首飞观察到的起落架收放迟滞和配平异常。'
          : '这条证据对不上首飞结论。下一步：改用起落架收放迟滞和配平异常。';
      } else if (list.indexOf(cardId) >= 0) rejectMsg = '这条证据已经在结论区了。下一步：换一条相关证据。';
      else if (list.length >= 2) rejectMsg = '结论区最多保留 2 条正确证据。下一步：先撤销一条再换。';
      else { pushUndo(ch); p.evidence = list.concat(cardId); applyEvalFeedback(ch, p); }
    } else if (it.type === 'stations') {
      const st = (it.stations || []).find(function (s) { return s.id === dropId; });
      if (!st) return;
      const assignments = p.stations || {};
      const arr = Array.isArray(assignments[dropId]) ? assignments[dropId].slice() : [];
      if (arr.length >= Number(it.capacity || 2)) rejectMsg = '工位 ' + st.label + ' 已经 ' + it.capacity + ' 道，瓶颈超过 ' + it.capacity + ' 道。下一步：换到未满的工位或先撤销。';
      else { pushUndo(ch); p.stations = Object.assign({}, assignments); p.stations[dropId] = arr.concat(cardId); applyEvalFeedback(ch, p); }
    } else if (it.type === 'longlead') {
      const slot = (it.slots || []).find(function (s) { return s.id === dropId; });
      if (!slot) return;
      const orders = p.orders || {};
      const item = itemById(it, cardId);
      if (orders[dropId]) rejectMsg = '这个下单点已经有件了。下一步：先撤销，或换一个下单点。';
      else if (item && item.lead > slot.lead) rejectMsg = '这件来不及，线要等：' + item.label + '要提前 ' + item.lead + ' 个月，' + slot.label + ' 只剩 ' + slot.lead + ' 个月。下一步：把它放到更早的下单点。';
      else if (item) { pushUndo(ch); p.orders = Object.assign({}, orders); p.orders[dropId] = cardId; applyEvalFeedback(ch, p); }
    } else if (it.type === 'triage') {
      const bin = (it.bins || []).find(function (b) { return b.id === dropId; });
      const item = itemById(it, cardId);
      if (!bin || !item) return;
      if (item.correct !== bin.id) {
        const correctBin = (it.bins || []).find(function (b) { return b.id === item.correct; });
        if (bin.id === 'scrap') rejectMsg = '报废=钱和工期都赔：' + item.label + '不该报废。下一步：撤回，把它放到' + (correctBin ? correctBin.label : '正确处置栏') + '。';
        else if (bin.id === 'concession') rejectMsg = '让步接收没批准，取证时会被翻出来：' + item.label + '不能放让步接收。下一步：撤回，把它放到' + (correctBin ? correctBin.label : '正确处置栏') + '。';
        else rejectMsg = item.label + '不该返工。下一步：撤回，把它放到' + (correctBin ? correctBin.label : '正确处置栏') + '。';
      } else {
        pushUndo(ch);
        const bins = p.bins || {};
        const arr = Array.isArray(bins[dropId]) ? bins[dropId].slice() : [];
        p.bins = Object.assign({}, bins);
        p.bins[dropId] = arr.concat(cardId);
        applyEvalFeedback(ch, p);
      }
    } else if (it.type === 'certs') {
      const slot = (it.slots || []).find(function (s) { return s.id === dropId; });
      const item = itemById(it, cardId);
      if (!slot || !item) return;
      const certs = p.certs || {};
      if (certs[dropId]) rejectMsg = '这个节点已经挂了一张证。下一步：先撤销，或换一个节点。';
      else if (item.correct !== dropId) {
        const target = (it.slots || []).find(function (s) { return s.id === item.correct; });
        const labels = { tc: 'TC 是型号合格证', pc: 'PC 是生产许可证', ac: 'AC 是单机适航证' };
        rejectMsg = (labels[item.id] || item.label) + '，要挂到' + (target ? target.label : '正确节点') + '。下一步：撤回后改挂' + (target ? target.label : '正确节点') + '。';
      } else {
        pushUndo(ch);
        p.certs = Object.assign({}, certs);
        p.certs[dropId] = cardId;
        applyEvalFeedback(ch, p);
      }
    }
    if (rejectMsg) { setReject(ch, dropId, rejectMsg); return; }
    selectedCard = null;
    save();
    render();
  }
  function toggleCash(ch, p, id) {
    const picks = Array.isArray(p.picks) ? p.picks.slice() : [];
    const at = picks.indexOf(id);
    if (at >= 0) {
      pushUndo(ch); picks.splice(at, 1); p.picks = picks; applyEvalFeedback(ch, p); save(); render(); return;
    }
    if (picks.length >= Number(ch.interaction.maxPick || 2)) {
      p.feedback = '最多组合 ' + (ch.interaction.maxPick || 2) + ' 张牌。下一步：先取下一张再选。'; p.feedbackTone = 'bad'; save(); render(); return;
    }
    pushUndo(ch); picks.push(id); p.picks = picks; applyEvalFeedback(ch, p); save(); render();
  }
  function startDrag(e, cardEl) {
    if (reviewId) return;
    const ch = currentChapter();
    if (ch.interaction.type === 'cash' || ch.interaction.type === 'config' || ch.interaction.type === 'event' || ch.interaction.type === 'board' || ch.interaction.type === 'hotspots' || ch.interaction.type === 'seats') return;
    drag = { cardId: cardEl.dataset.avgCard, el: cardEl, pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false };
    try { cardEl.setPointerCapture(e.pointerId); } catch (err) {}
  }
  function makeGhost(cardId, x, y) {
    const ch = currentChapter(), card = cardById(ch.interaction, cardId) || itemById(ch.interaction, cardId);
    if (ghostEl) ghostEl.remove();
    ghostEl = document.createElement('div');
    ghostEl.className = 'drag-ghost';
    ghostEl.textContent = card ? card.label : cardId;
    document.body.appendChild(ghostEl);
    moveGhost(x, y);
  }
  function moveGhost(x, y) {
    if (!ghostEl) return;
    ghostEl.style.left = (x + 10) + 'px';
    ghostEl.style.top = (y + 10) + 'px';
  }
  function setHoverDrop(x, y) {
    const el = document.elementFromPoint(x, y);
    const drop = el && el.closest ? el.closest('.avg-drop') : null;
    if (hoverDrop && hoverDrop !== drop) hoverDrop.classList.remove('drop-over');
    hoverDrop = drop;
    if (hoverDrop) hoverDrop.classList.add('drop-over');
  }
  function clearDragDom() {
    if (ghostEl) { ghostEl.remove(); ghostEl = null; }
    if (hoverDrop) { hoverDrop.classList.remove('drop-over'); hoverDrop = null; }
  }
  function onPointerDown(e) {
    if (e.button != null && e.button !== 0) return;
    const card = e.target.closest && e.target.closest('.avg-card[data-avg-card]');
    if (!card || card.disabled) return;
    startDrag(e, card);
  }
  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.sqrt(dx * dx + dy * dy) > 5) {
      drag.moved = true;
      makeGhost(drag.cardId, e.clientX, e.clientY);
    }
    if (drag.moved) {
      if (e.cancelable) e.preventDefault();
      moveGhost(e.clientX, e.clientY);
      setHoverDrop(e.clientX, e.clientY);
    }
  }
  function onPointerUp(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const d = drag; drag = null;
    const moved = d.moved;
    try { if (d.el && d.el.hasPointerCapture && d.el.hasPointerCapture(d.pointerId)) d.el.releasePointerCapture(d.pointerId); } catch (err) {}
    if (!moved) { clearDragDom(); return; }
    e.preventDefault();
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const drop = el && el.closest ? el.closest('.avg-drop') : null;
    clearDragDom();
    suppressClickUntil = Date.now() + 280;
    if (drop) attemptDrop(d.cardId, drop.dataset.drop);
  }
  function onPointerCancel() { drag = null; clearDragDom(); }

  function onRootClick(ev) {
    if (Date.now() < suppressClickUntil && ev.target.closest && ev.target.closest('.avg-card,.avg-drop')) return;
    const rail = ev.target.closest && ev.target.closest('[data-avg-rail]');
    if (rail) {
      if (rail.disabled) return;
      const id = rail.dataset.avgRail;
      if (id === state.chapter && !state.cleared && !reviewId) reviewId = null;
      else {
        const i = AVG_CHAPTERS.findIndex(function (c) { return c.id === id; });
        if (i >= 0 && isDone(AVG_CHAPTERS[i], i)) { reviewId = id; selectedCard = null; }
        else if (i === idx() && !state.cleared) reviewId = null;
      }
      render(); return;
    }
    if (ev.target.closest('[data-avg-review-back]')) { reviewId = null; selectedCard = null; render(); return; }
    if (ev.target.closest('[data-avg-undo]')) { undoLast(); return; }
    if (ev.target.closest('#avgGoClassic,[data-avg-go-classic]')) {
      if (opts.onGoClassic) opts.onGoClassic(); else if (opts.onExit) opts.onExit();
      return;
    }
    if (reviewId) return;
    if (ev.target.closest && !ev.target.closest('[data-avg-zone]') && (ev.target.closest('[data-avg-line-next]') || ev.target.closest('.avg-shot') || ev.target.closest('.avg-dialog'))) {
      const cc = currentChapter(), lns = cc.dialogue || [];
      const maxL = Math.max(0, lns.length - 1), pp = prog(cc.id);
      const curL = Math.min(Number(pp.line) || 0, maxL);
      if (curL < maxL) { pp.line = curL + 1; save(); paintLines(cc, curL + 1); return; }
    }
    const ch = currentChapter(), it = ch.interaction, p = prog(ch.id);
    const cardEl = ev.target.closest && ev.target.closest('.avg-card[data-avg-card]');
    if (cardEl && !cardEl.disabled) {
      const id = cardEl.dataset.avgCard;
      if (it.type === 'cash') { toggleCash(ch, p, id); return; }
      selectedCard = selectedCard === id ? null : id;
      render(); return;
    }
    const dropEl = ev.target.closest && ev.target.closest('.avg-drop');
    if (dropEl && selectedCard) { attemptDrop(selectedCard, dropEl.dataset.drop); return; }
    if (ev.target.closest('[data-avg-zone]')) {
      const t = ev.target.closest('[data-avg-zone]');
      pushUndo(ch); p.zones = Object.assign({}, p.zones || {}); p.zones[t.dataset.avgZone] = true; applyEvalFeedback(ch, p); save(); render(); return;
    }
    if (ev.target.closest('[data-avg-seat]')) {
      const t = ev.target.closest('[data-avg-seat]');
      pushUndo(ch); p.seat = Number(t.dataset.avgSeat) || 0; applyEvalFeedback(ch, p); save(); render(); return;
    }
    if (ev.target.closest('[data-avg-assemble]')) {
      if (p.pushed) return;
      const cards = asmCards(it), slots = p.slots || {};
      let filled = 0;
      while (filled < cards.length && slots['a' + (filled + 1)]) filled += 1;
      if (filled >= cards.length) return;
      attemptDrop(cards[filled].id, 'a' + (filled + 1));
      return;
    }
    if (ev.target.closest('[data-avg-offline]')) {
      if (Object.keys(p.slots || {}).length >= it.partsTarget && !p.pushed) { pushUndo(ch); p.pushed = true; applyEvalFeedback(ch, p); save(); render(); }
      return;
    }
    if (ev.target.closest('[data-avg-choice]')) {
      const t = ev.target.closest('[data-avg-choice]');
      pushUndo(ch); p.choice = t.dataset.avgChoice; applyEvalFeedback(ch, p); save(); render(); return;
    }
    if (ev.target.closest('[data-avg-next]')) {
      const next = ev.target.closest('[data-avg-next]');
      if (next.disabled || !canContinue(ch)) return;
      if (ch.id === 'c14' || state.chapter >= AVG_CHAPTERS.length) { finishStory(); return; }
      if (ch.eventAtEnd && !prog(ch.id).eventDone) { openChapterEvent(ch, true); return; }
      advance(); return;
    }
  }
  function onRootKey(ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const drop = ev.target.closest && ev.target.closest('.avg-drop');
    if (!drop || drop.tagName === 'BUTTON') return;
    if (reviewId) return;
    ev.preventDefault();
    if (selectedCard) attemptDrop(selectedCard, drop.dataset.drop);
  }
  root.addEventListener('click', onRootClick);
  root.addEventListener('keydown', onRootKey);
  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointermove', onPointerMove);
  root.addEventListener('pointerup', onPointerUp);
  root.addEventListener('pointercancel', onPointerCancel);
  render();
  return {
    state: function () { return state; },
    snapshot: snapshot,
    render: render,
    cleanup: function () {
      destroyed = true;
      root.removeEventListener('click', onRootClick);
      root.removeEventListener('keydown', onRootKey);
      root.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerup', onPointerUp);
      root.removeEventListener('pointercancel', onPointerCancel);
      clearDragDom();
      if (currentShot && currentShot.dispose) { try { currentShot.dispose(); } catch (e) {} currentShot = null; }
      const host = document.getElementById('evHost'); if (host) host.remove();
      if (root && root.parentElement) root.remove();
      document.body.classList.remove('avg-on', 'story-on');
    }
  };
}

if (typeof window !== 'undefined') {
  window.AVGMode = { mount: mountAVG, createState: createAvgState, drawClassicCard: drawClassicCard, openEventCard: openEventCard, eventCardHtml: eventCardHtml, applyClassicFx: applyClassicFx, openClassic: openClassic, chapters: AVG_CHAPTERS, events: AVG_EVENTS };
  window.EvCard = { open: openEventCard, html: eventCardHtml };
}
