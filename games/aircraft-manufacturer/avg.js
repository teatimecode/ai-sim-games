/* 剧情模式 AVG 章节引擎 + 两模式共用事件牌组件 */
import { STORY_BALANCE, STORY_CARDS, fxChips } from './story.js';
import { AVG_CHAPTERS, AVG_EVENTS } from './avg-chapters.js';
import { renderShot } from './scene/prologue-shots.js';

const RARITY_LABEL = { common: '常见', uncommon: '少见', blackswan: '黑天鹅' };
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MULBERRY = (seed) => { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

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
    avg[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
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
  // keep the seeded order reproducible while making turn 1 land on a card with cash + fixedAdd options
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
  let feedback = '';
  let c7Opening = false;
  let destroyed = false;

  function save() { if (opts.onSave) opts.onSave(snapshot()); }
  function snapshot() { return { chapter: state.chapter, beat: state.beat, avg: state.avg, cleared: state.cleared, seenEventCard: state.seenEventCard, ending: state.ending }; }
  function prog(id) { if (!state.avg[id] || typeof state.avg[id] !== 'object') state.avg[id] = {}; return state.avg[id]; }
  function idx() { return Math.max(0, Math.min(AVG_CHAPTERS.length - 1, state.chapter - 1)); }
  function chapter() { return AVG_CHAPTERS[idx()]; }
  function avatar(size) {
    if (window.LinAvatar && typeof window.LinAvatar.html === 'function') return window.LinAvatar.html(size || 30, 'avg-avatar');
    return '<span class="avg-avatar-fb" aria-hidden="true">林</span>';
  }
  function canContinue(ch) {
    const p = prog(ch.id);
    switch (ch.interaction.type) {
      case 'hotspots': return Object.keys(p.zones || {}).filter(function (k) { return p.zones[k]; }).length >= ch.interaction.zones.length;
      case 'slider': return (Number(p.seasons) || 0) >= ch.interaction.minUnlock;
      case 'assembly': return !!p.pushed;
      case 'seats': return !!p.seat;
      case 'order': return Array.isArray(p.steps) && p.steps.length >= ch.interaction.steps.length;
      case 'clues': return !!p.solved;
      case 'event': return !!p.eventDone;
      case 'board': return !!p.choice;
      default: return false;
    }
  }
  function chipList(arr) { return '<span class="avg-chips">' + arr.map(function (x) { return '<span class="chip ' + esc(x.tone || 'neutral') + '">' + esc(x.text) + '</span>'; }).join('') + '</span>'; }
  function renderInteraction(ch) {
    const p = prog(ch.id);
    const it = ch.interaction;
    let head = '<div class="avg-int-head"><h4>' + esc(it.prompt || '动手完成本步') + '</h4></div>';
    if (it.type === 'hotspots') {
      const zones = it.zones.map(function (z) {
        const done = !!(p.zones && p.zones[z.id]);
        return '<button type="button" class="avg-hotspot' + (done ? ' is-done' : '') + '" data-avg-zone="' + esc(z.id) + '">' +
          '<b>' + esc(z.label) + '</b><small>' + esc(z.owner) + '</small>' +
          '<span class="avg-chips"><span class="chip neutral">' + esc(z.owner) + '</span></span></button>';
      }).join('');
      return head + '<div class="avg-hotzones">' + zones + '</div>' + '<p class="avg-feedback">' + esc(feedback) + '</p>';
    }
    if (it.type === 'slider') {
      const seasons = Math.max(it.min, Math.min(it.max, Number(p.seasons) || 0));
      const cash = STORY_BALANCE.startCash - STORY_BALANCE.fixedBase * seasons;
      const fixedTotal = STORY_BALANCE.fixedBase * seasons;
      return head + '<div class="avg-slider-row"><input type="range" class="avg-slider" data-avg-slider min="' + it.min + '" max="' + it.max + '" step="1" value="' + seasons + '" aria-label="等待季数">' +
        '<div class="avg-slider-stats"><span>现金 <b class="avg-cash">' + cash.toFixed(2) + '</b> 亿</span><span>固定开支累计 <b class="avg-fixed">' + fixedTotal.toFixed(2) + '</b> 亿</span><span>交付 <b class="avg-delivered">0</b> 架</span></div></div>' +
        '<div class="avg-chips"><span class="chip bad">固定开支 −0.20 亿/季</span><span class="chip neutral">交付 0 架</span><span class="chip neutral">等待也要付出代价</span></div>';
    }
    if (it.type === 'assembly') {
      const parts = Math.min(it.partsTarget, Number(p.parts) || 0);
      const pushed = !!p.pushed;
      const wip = pushed ? 0 : parts * it.partValue;
      const dlv = pushed ? 1 : 0;
      return head + '<div class="avg-assembly-row">' +
        '<button type="button" class="avg-assemble" data-avg-assemble' + (pushed || parts >= it.partsTarget ? ' disabled' : '') + '>装一个部件</button>' +
        '<button type="button" class="avg-offline" data-avg-offline' + (!(parts >= it.partsTarget) || pushed ? ' disabled' : '') + '>推下线</button>' +
        '<div class="avg-assembly-stats"><span>在制 <b class="avg-wip">' + wip.toFixed(2) + '</b> 架当量</span><span>已交付 <b class="avg-dlv">' + dlv + '</b> 架</span></div></div>' +
        '<div class="avg-chips"><span class="chip good">在制 +0.22</span><span class="chip neutral">推下线 交付 +1 · 在制 −0.66</span></div>';
    }
    if (it.type === 'seats') {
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
      return head + '<div class="avg-seats">' + buttons + '</div>' + result;
    }
    if (it.type === 'order') {
      const done = Array.isArray(p.steps) ? p.steps : [];
      const buttons = it.display.map(function (label) {
        const isDone = done.indexOf(label) >= 0;
        return '<button type="button" class="avg-order-step' + (isDone ? ' is-done' : '') + '" data-avg-order="' + esc(label) + '"' + (isDone ? ' disabled' : '') + '>' + esc(label) + '</button>';
      }).join('');
      return head + '<div class="avg-order">' + buttons + '</div><p class="avg-feedback">' + esc(p.feedback || feedback || '') + '</p>' +
        '<div class="avg-chips"><span class="chip neutral">设计冻结 → 工艺准备 → 总装 → 试飞 → 取证</span></div>';
    }
    if (it.type === 'clues') {
      const buttons = it.clues.map(function (c) {
        return '<button type="button" class="avg-clue" data-avg-clue="' + esc(c.id) + '">' + esc(c.text) + '</button>';
      }).join('');
      return head + '<div class="avg-clues">' + buttons + '</div><p class="avg-feedback">' + esc(p.feedback || '') + '</p>' +
        '<div class="avg-chips"><span class="chip neutral">按证据链判断真因</span></div>';
    }
    if (it.type === 'event') {
      return head + '<p class="avg-feedback">' + (p.eventDone ? '已选择应对方式：' + esc(p.eventOption || '') : '事件牌正在等你处理……') + '</p>' +
        '<div class="avg-chips"><span class="chip bad">事件牌 · 少见</span><span class="chip neutral">影响当季参数</span></div>';
    }
    if (it.type === 'board') {
      const buttons = it.choices.map(function (c) {
        const on = p.choice === c.id;
        return '<button type="button" class="avg-choice' + (on ? ' is-on' : '') + '" data-avg-choice="' + esc(c.id) + '">' +
          '<b>' + esc(c.label) + '</b><span>' + esc(c.cost) + '</span></button>';
      }).join('');
      let outcome = '';
      if (p.choice) {
        const picked = it.choices.find(function (c) { return c.id === p.choice; });
        outcome = picked ? '<p class="avg-feedback">' + esc(picked.ending) + '</p>' : '';
      }
      return head + '<div class="avg-choices">' + buttons + '</div>' + outcome;
    }
    return head;
  }
  function renderRail() {
    return '<div class="avg-rail" role="list" aria-label="章节轨">' + AVG_CHAPTERS.map(function (c, i) {
      const done = state.cleared || i + 1 < state.chapter;
      const cur = !state.cleared && i === idx();
      return '<div class="avg-rail-node' + (done ? ' is-done' : '') + (cur ? ' is-current' : '') + '" role="listitem" data-chapter="' + c.id + '"><span>' + c.num + '</span><em>' + esc(c.title) + '</em></div>';
    }).join('') + '</div>';
  }
  function renderEnding() {
    return '<div class="avg-ending"><article class="avg-ending-card">' +
      '<p class="avg-ending-kicker">STORY COMPLETE</p>' +
      '<h2>剧情模式通关</h2>' +
      '<p>你已经走完八章。经典模式已经解锁——现在，轮到你亲自坐进项目总师的椅子。</p>' +
      '<div class="avg-actions"><button type="button" class="avg-next" id="avgGoClassic" data-avg-go-classic>去经典模式</button></div>' +
      '</article></div>';
  }
  function render() {
    const ch = chapter();
    const ending = state.cleared;
    if (ending) state.ending = true;
    root.innerHTML = '<div class="avg-shell">' +
      '<header class="avg-top"><div class="avg-brand"><b>适航</b><span> · 剧情模式 · 第 ' + (ending ? 8 : ch.num) + ' / 8 章</span></div>' +
      '<span class="avg-top-note">' + (ending ? '剧情通关' : '一季一张牌 · 不过现在是八章') + '</span></header>' +
      renderRail() +
      '<main class="avg-stage">' + (ending ? renderEnding() :
        '<article class="avg-chapter" data-chapter="' + ch.id + '" data-chapter-index="' + ch.num + '">' +
        '<div class="avg-shot shotwrap" data-shot="' + ch.shot + '" data-shot-mode="' + (ch.band ? 'band' : 'still') + '"><canvas class="avg-canvas shotcanvas" data-avg-canvas></canvas></div>' +
        '<div class="avg-dock">' +
        '<section class="avg-dialog" aria-label="林工对话"><div class="avg-avatar">' + avatar(30) + '</div><div class="avg-lines">' + ch.dialogue.map(function (line) { return '<p class="avg-line"><b>林工</b>' + esc(line) + '</p>'; }).join('') + '</div></section>' +
        '<section class="avg-interaction">' + renderInteraction(ch) + '</section>' +
        '<section class="avg-concept"><h3>概念卡 · ' + esc(ch.concept.title) + '</h3><p>' + esc(ch.concept.text) + '</p></section>' +
        '<footer class="avg-actions"><button type="button" class="avg-next" data-avg-next' + (canContinue(ch) ? '' : ' disabled') + '>' + esc(ch.interaction.nextLabel || '继续') + '</button></footer>' +
        '</div></article>') +
      '</main>' +
      '<footer class="avg-foot"><span>独立章节教学 · 剧情模式</span><a class="story-back" data-back="games" href="../../index.html">全部游戏</a></footer>' +
      '</div>';
    if (ending) return;
    const cv = root.querySelector('.avg-canvas');
    if (cv) {
      setTimeout(function () {
        if (destroyed || !document.body.contains(cv)) return;
        if (currentShot && currentShot.dispose) { try { currentShot.dispose(); } catch (e) {} currentShot = null; }
        try { currentShot = renderShot(cv, ch.shot, { band: !!ch.band }); } catch (e) { currentShot = null; }
      }, 30);
    }
    if (ch.interaction.type === 'event' && !prog(ch.id).eventDone && !c7Opening) {
      c7Opening = true;
      setTimeout(function () { if (!destroyed) openChapterEvent(ch, false); }, 60);
    }
  }
  function openChapterEvent(ch, atEnd) {
    const card = AVG_EVENTS[ch.interaction.type === 'event' ? ch.interaction.eventId : (ch.eventAtEnd || 'caa')];
    if (!card) { c7Opening = false; return; }
    const showHint = !state.seenEventCard;
    return openEventCard(card, {
      mode: 'story', showHint: showHint,
      onSeen: function () { if (!state.seenEventCard) { state.seenEventCard = true; save(); } },
      onPick: function (opt) {
        const p = prog(ch.id);
        p.eventDone = true; p.eventOption = opt.text;
        c7Opening = false;
        if (!state.seenEventCard) state.seenEventCard = true;
        save();
        if (atEnd) advance(); else render();
      }
    });
  }
  function advance() {
    if (state.chapter >= AVG_CHAPTERS.length) { finishStory(); return; }
    state.chapter += 1;
    state.beat = state.chapter - 1;
    feedback = '';
    save();
    render();
  }
  function finishStory() {
    state.cleared = true;
    state.ending = true;
    save();
    if (opts.onCleared) opts.onCleared(snapshot());
    render();
  }
  function onRootClick(ev) {
    const t = ev.target.closest('[data-avg-zone],[data-avg-seat],[data-avg-assemble],[data-avg-offline],[data-avg-order],[data-avg-clue],[data-avg-choice],[data-avg-next],[data-avg-go-classic]');
    if (!t) return;
    const ch = chapter();
    const p = prog(ch.id);
    if (t.matches('[data-avg-zone]')) {
      p.zones = p.zones || {};
      p.zones[t.dataset.avgZone] = true;
      save(); render(); return;
    }
    if (t.matches('[data-avg-seat]')) { p.seat = Number(t.dataset.avgSeat) || 0; save(); render(); return; }
    if (t.matches('[data-avg-assemble]')) {
      if (p.pushed) return;
      p.parts = Math.min(ch.interaction.partsTarget, Number(p.parts) || 0) + 1;
      save(); render(); return;
    }
    if (t.matches('[data-avg-offline]')) {
      if ((Number(p.parts) || 0) >= ch.interaction.partsTarget) { p.pushed = true; save(); render(); }
      return;
    }
    if (t.matches('[data-avg-order]')) {
      if (t.disabled) return;
      const label = t.dataset.avgOrder;
      const done = Array.isArray(p.steps) ? p.steps.slice() : [];
      const expected = ch.interaction.steps[done.length];
      if (label === expected) { done.push(label); p.steps = done; p.feedback = '顺序正确：' + label; }
      else {
        p.feedback = (label === '取证' && done.indexOf('总装') < 0 && done.indexOf('试飞') < 0)
          ? '取证不能跳到总装前面：先完成「' + expected + '」。'
          : '顺序不对：先完成「' + expected + '」，再点「' + label + '」。';
      }
      save(); render(); return;
    }
    if (t.matches('[data-avg-clue]')) {
      const id = t.dataset.avgClue;
      if (id === ch.interaction.correct) { p.solved = true; p.feedback = '证据链闭合：液压压力偏低导致起落架收放迟滞，也解释了配平异常。'; }
      else { p.solved = false; p.feedback = '证据链还接不上：' + (ch.interaction.clues.find(function (c) { return c.id === id; }) || {}).text + ' 只是现象，请按证据链重选。'; }
      save(); render(); return;
    }
    if (t.matches('[data-avg-choice]')) { p.choice = t.dataset.avgChoice; save(); render(); return; }
    if (t.matches('#avgGoClassic,[data-avg-go-classic]')) {
      if (opts.onGoClassic) opts.onGoClassic(); else if (opts.onExit) opts.onExit();
      return;
    }
    if (t.matches('[data-avg-next]')) {
      if (t.disabled || !canContinue(ch)) return;
      if (ch.id === 'c8' || state.chapter >= AVG_CHAPTERS.length) { finishStory(); return; }
      if (ch.eventAtEnd && !prog(ch.id).eventDone) { openChapterEvent(ch, true); return; }
      advance(); return;
    }
  }
  function onRootInput(ev) {
    const t = ev.target.closest('[data-avg-slider]');
    if (!t) return;
    const ch = chapter(), p = prog(ch.id);
    const seasons = Math.max(ch.interaction.min, Math.min(ch.interaction.max, Number(t.value) || 0));
    p.seasons = seasons;
    const cash = STORY_BALANCE.startCash - STORY_BALANCE.fixedBase * seasons;
    const fixedTotal = STORY_BALANCE.fixedBase * seasons;
    const q = function (s) { return root.querySelector(s); };
    if (q('.avg-cash')) q('.avg-cash').textContent = cash.toFixed(2);
    if (q('.avg-fixed')) q('.avg-fixed').textContent = fixedTotal.toFixed(2);
    if (q('.avg-delivered')) q('.avg-delivered').textContent = '0';
    const next = q('[data-avg-next]');
    if (next) next.disabled = seasons < ch.interaction.minUnlock;
    save();
  }
  root.addEventListener('click', onRootClick);
  root.addEventListener('input', onRootInput);
  render();
  return {
    state: function () { return state; },
    snapshot: snapshot,
    render: render,
    cleanup: function () {
      destroyed = true;
      root.removeEventListener('click', onRootClick);
      root.removeEventListener('input', onRootInput);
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
