/* 剧情模式：独立数值、牌库与开放结局（不与经典 balance 共用） */
export const STORY_BALANCE = {
  fixedBase: 0.20,
  revenue: 0.72,
  material: 0.46,
  net: 0.26,
  target: 25,
  maxSeason: 45,
  bailoutCash: 0.6,
  bailoutRep: 1,
  startCash: 0.7,
  startRep: 3,
  startRisk: 0,
  stages: [
    { id: 'concept', name: '概念设计', cap: 0.22, need: 0 },
    { id: 'detail', name: '详细设计', cap: 0.32, need: 0 },
    { id: 'assembly', name: '首架总装', cap: 0.48, need: 1 },
    { id: 'flight', name: '首飞', cap: 0.66, need: 2 },
    { id: 'tc', name: '取证 TC', cap: 1.00, need: 4 },
    { id: 'pc', name: '批产 PC', cap: 1.45, need: 8 }
  ]
};
export const STORY_STAGES = STORY_BALANCE.stages;
export const CARD_RARITY_LABEL = { common: '常见', uncommon: '少见', blackswan: '黑天鹅' };

export const STORY_CARDS = [
  { id: 'money', title: '钱怎么花', type: 'main', weight: 1.3, cooldown: 5, text: '账上这点钱，只够先动一件事。',
    options: [
      { text: '扩产', fx: { cash: -0.42, capBonus: 0.14 }, lin: '产能先垫上，交付才转得动。' },
      { text: '冻图纸', fx: { cash: 0.05, capBonus: -0.80, risk: -1, fixedAdd: -0.01 }, lin: '图纸冻结一晚，少犯一次错。' },
      { text: '攒现金', fx: { cash: 0.10 }, lin: '手里有现金，下一步才不慌。' }
    ] },
  { id: 'seat', title: '报哪个座级', type: 'main', weight: 1.3, cooldown: 5, text: '市场部催着定座级，报多了分散，报少了怕没人买。',
    options: [
      { text: '只报 96 座', fx: { cash: -0.12 }, lin: '先做熟一个座级，口碑最值钱。' },
      { text: '主推 130 座', fx: { cash: -0.20, capBonus: 0.06 }, lin: '大座级单价高，装配也更费工。' },
      { text: '两个都报', fx: { cash: 0.10, capBonus: -0.90, risk: 1, fixedAdd: -0.015 }, lin: '两套构型并行，图纸会打架。' }
    ] },
  { id: 'hire', title: '加人还是省钱', type: 'main', weight: 1.3, cooldown: 5, text: '总装线上缺人，财务盯着工资表。',
    options: [
      { text: '招 20 人', fx: { cash: -0.30, capBonus: 0.12 }, lin: '熟手到位，节拍马上顺起来。' },
      { text: '外包工装', fx: { cash: -0.08, fixedAdd: 0.04 }, lin: '工装外包，省人但每季都要付租金。' },
      { text: '不招', fx: { cash: 0.12, capBonus: -0.85, risk: 1, fixedAdd: -0.02 }, lin: '人不够硬顶，质量迟早出问题。' }
    ] },
  { id: 'fund', title: '怎么补钱', type: 'main', weight: 1.2, cooldown: 5, text: '下季固定开支在即，得选一条补钱的路。',
    options: [
      { text: '银行贷款', fx: { cash: 0.25, fixedAdd: 0.04 }, lin: '银行给钱，也每季来收利息。' },
      { text: '股权融资', fx: { cash: 0.42 }, lin: '钱到账了，董事会席位也分出去了。' },
      { text: '压成本', fx: { cash: 0.16, capBonus: -0.90, risk: 1, fixedAdd: -0.04 }, lin: '省下来的每一分，都压在现场。' }
    ] },
  { id: 'audit', title: '适航当局来查', type: 'main', weight: 1.2, cooldown: 5, text: '审查组已经进了资料室，留给你半天时间。',
    options: [
      { text: '全查', fx: { cash: -0.25, rep: 1 }, lin: '把底牌全摊开，信誉最稳。' },
      { text: '只交必需', fx: { cash: 0.10, capBonus: -0.90, rep: -1, risk: 1, fixedAdd: -0.02 }, lin: '藏起来的问题，以后会自己跳出来。' },
      { text: '请顾问', fx: { cash: -0.22, risk: -1 }, lin: '顾问贵，但能把漏洞先补齐。' }
    ] },
  { id: 'rush', title: '客户要提前交付', type: 'main', weight: 1.3, cooldown: 5, text: '客户电话打来，想把交付节点再往前挪。',
    options: [
      { text: '三班倒', fx: { capBonus: 0.12, risk: 1 }, lin: '灯火通明赶进度，安全余量也在变薄。' },
      { text: '加价按计划', fx: { cash: 0.10 }, lin: '拿了加急费，客户心里会记账。' },
      { text: '拒绝', fx: { cash: 0.08, rep: 1, capBonus: -0.80, fixedAdd: -0.01 }, lin: '守住节拍，比许空头承诺强。' }
    ] },
  { id: 'airline4', title: '航司找上门要 4 架', type: 'event', rarity: 'uncommon', weight: 1.0, cooldown: 5, text: '一家区域航司想插队要 4 架，条件可以谈。',
    options: [
      { text: '接单', fx: { cash: 0.15, capBonus: -0.50, risk: 1 }, lin: '定金先收，排产表又要挤一挤。' },
      { text: '谈条件', fx: { cash: 0.06 }, lin: '把话说清楚，客户反而更信你。' },
      { text: '婉拒', fx: { cash: 0.0, capBonus: -0.90, rep: -1, fixedAdd: -0.015 }, lin: '错过一单，销售脸色不好看。' }
    ] },
  { id: 'shortage', title: '关键件缺货', type: 'event', rarity: 'common', weight: 1.8, cooldown: 4, text: '一批关键件卡在供应商仓库，产线等米下锅。',
    options: [
      { text: '加急采购', fx: { cash: -0.20, capBonus: -0.35 }, lin: '加钱插队，至少不断线。' },
      { text: '等货', fx: { cash: 0.05, capBonus: -1.0, risk: 1, fixedAdd: -0.03 }, lin: '干等两天，现场开始拆东墙补西墙。' },
      { text: '换供应商', fx: { cash: 0.08, capBonus: -0.75, rep: -1, risk: 1, fixedAdd: -0.04 }, lin: '便宜件能用，但客户会记住这次变更。' }
    ] },
  { id: 'fundCity', title: '市里批产业基金', type: 'event', rarity: 'uncommon', weight: 1.0, cooldown: 6, text: '市里的产业基金下来了，申报材料还剩最后三页。',
    options: [
      { text: '申请', fx: { cash: 0.30 }, lin: '把材料交齐，政府的钱也是信任票。' },
      { text: '少拿一点', fx: { cash: 0.16 }, lin: '少拿一点，少背一点附加条件。' },
      { text: '不拿', fx: { cash: 0.06, risk: -1 }, lin: '不欠人情，按自己的节奏走。' }
    ] },
  { id: 'poach', title: '竞争对手来挖人', type: 'event', rarity: 'uncommon', weight: 1.0, cooldown: 5, text: '对手开出高薪，盯上了你总装线的几个师傅。',
    options: [
      { text: '涨薪留人', fx: { cash: -0.20, rep: 1 }, lin: '老师傅留下，良率就稳得住。' },
      { text: '放走', fx: { cash: 0.0, capBonus: -1.0, risk: 1, fixedAdd: -0.04 }, lin: '人走了，手艺也跟着走了。' },
      { text: '打官司', fx: { cash: -0.08, risk: -1, capBonus: -0.80 }, lin: '律师函发出去，至少稳住军心。' }
    ] },
  { id: 'runway', title: '试飞冲出跑道', type: 'event', rarity: 'blackswan', weight: 2.2, cooldown: 4, gate: { risk: 2, season: 8 }, text: '试飞机落地时冲出跑道，幸好没人受伤，调查组已经在路上。',
    options: [
      { text: '停飞排查', fx: { cash: -0.15, capBonus: -2.0, risk: -2, fixedAdd: -0.03 }, lin: '先停下来，把问题查透再飞。' },
      { text: '压消息', fx: { cash: 0.0, rep: -2, capBonus: -1.6, risk: 1, fixedAdd: -0.04 }, lin: '消息压得住一时，压不住下一次。' },
      { text: '快速复飞', fx: { cash: 0.05, capBonus: -1.4, risk: 1, fixedAdd: -0.05 }, lin: '复飞快一点，但风险还在账上。' }
    ] },
  { id: 'priceCut', title: '对手降价', type: 'event', rarity: 'common', weight: 1.8, cooldown: 4, text: '竞争对手突然降价，销售部问你跟不跟。',
    options: [
      { text: '跟降', fx: { cash: -0.18, rep: 1, capBonus: -0.35 }, lin: '客户留住了，利润薄了一层。' },
      { text: '保价', fx: { cash: 0.0, capBonus: -0.95, risk: 1, fixedAdd: -0.04 }, lin: '价格不降，只能拿交付去硬扛。' },
      { text: '推新配置', fx: { cash: -0.22, capBonus: 0.08 }, lin: '换个卖法，把产线也顺带练一遍。' }
    ] },
  { id: 'craft', title: '工位师傅摸出门道', type: 'event', rarity: 'common', weight: 1.8, cooldown: 5, text: '总装工位的一位师傅找到了更顺手的装配顺序。',
    options: [
      { text: '推广工法', fx: { capBonus: 0.12 }, lin: '好办法写进工艺卡，全班组受益。' },
      { text: '奖励师傅', fx: { cash: -0.12, rep: 1 }, lin: '奖金发下去，大家更愿意动脑子。' },
      { text: '记下来', fx: { cash: 0.04, risk: -1, fixedAdd: -0.01 }, lin: '先把经验记下来，下次少踩坑。' }
    ] },
  { id: 'union', title: '工会要求涨薪', type: 'event', rarity: 'uncommon', weight: 2.4, cooldown: 3, text: '工会代表拿着联名信，要求给一线涨薪。',
    options: [
      { text: '涨薪', fx: { fixedAdd: 0.06 }, lin: '工资涨了，队伍更稳，固定开支也上去了。' },
      { text: '谈绩效', fx: { cash: 0.0, capBonus: -1.3, risk: 1, fixedAdd: -0.08 }, lin: '先稳住，绩效方案还得慢慢谈。' },
      { text: '拒绝', fx: { cash: 0.05, rep: -1, capBonus: -1.6, risk: 1, fixedAdd: -0.10 }, lin: '硬拒回去，怨气会留在车间里。' }
    ] }
];
function fxLabel(fx){
  const f=fx||{}, arr=[];
  if(f.cash){const v=Math.abs(f.cash).toFixed(2);arr.push((f.cash<0?'−':'+')+v+' 亿');}
  if(f.capBonus)arr.push('产能 '+(f.capBonus>0?'+':'−')+Math.abs(f.capBonus).toFixed(2));
  if(f.fixedAdd)arr.push('固定成本 '+(f.fixedAdd>0?'+':'−')+Math.abs(f.fixedAdd).toFixed(2)+'/季');
  if(f.rep)arr.push('声望 '+(f.rep>0?'+':'−')+Math.abs(f.rep));
  if(f.risk)arr.push('风险 '+(f.risk>0?'+':'−')+Math.abs(f.risk));
  return arr.length?arr.join(' · '):'无变化';
}
STORY_CARDS.forEach(function(c){c.options.forEach(function(o){o.label=fxLabel(o.fx);});});
export { fxLabel };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStory(opts) {
  opts = opts || {};
  return {
    cash: STORY_BALANCE.startCash,
    wip: 0,
    dlv: 0,
    rep: STORY_BALANCE.startRep,
    risk: STORY_BALANCE.startRisk,
    fixedAdd: 0,
    capBonus: 0,
    season: 0,
    stage: 0,
    deckUsed: {},
    history: [STORY_BALANCE.startCash],
    seed: opts.seed != null ? opts.seed : 20260420,
    rng: opts.rng || 0,
    bailouts: 0,
    repZeroLiquidation: false,
    ending: null,
    pending: null,
    card: null
  };
}

function eligible(card, state) {
  if (card.gate) {
    if (card.gate.risk != null && state.risk < card.gate.risk) return false;
    if (card.gate.season != null && state.season < card.gate.season) return false;
  }
  return true;
}
export function drawCard(state, rng) {
  const last = state.deckUsed || {};
  function pick(pool) {
    let total = 0;
    const ws = pool.map(function (c) { const w = c.weight || 1; total += w; return w; });
    let r = (rng || Math.random)() * total;
    for (let i = 0; i < pool.length; i += 1) { r -= ws[i]; if (r <= 0) return pool[i]; }
    return pool[pool.length - 1];
  }
  let pool = STORY_CARDS.filter(function (c) {
    const cd = c.cooldown || 0;
    const used = last[c.id];
    return eligible(c, state) && (used == null || state.season - used >= cd);
  });
  if (!pool.length) pool = STORY_CARDS.filter(function (c) { return eligible(c, state); });
  if (!pool.length) pool = STORY_CARDS.slice();
  const card = pick(pool);
  state.deckUsed = state.deckUsed || {};
  state.deckUsed[card.id] = state.season;
  state.drawCounts = state.drawCounts || {};
  state.drawCounts[card.id] = (state.drawCounts[card.id] || 0) + 1;
  return card;
}
export function applyOption(state, option) {
  const fx = option.fx || {};
  if (fx.cash) state.cash += fx.cash;
  if (fx.wip) state.wip += fx.wip;
  if (fx.rep) state.rep = Math.max(0, Math.min(5, state.rep + fx.rep));
  if (fx.risk) state.risk = Math.max(0, Math.min(8, state.risk + fx.risk));
  if (fx.fixedAdd) state.fixedAdd = Math.max(-0.15, state.fixedAdd + fx.fixedAdd);
  if (fx.capBonus) state.capBonus += fx.capBonus;
}
export function currentStage(state) { return STORY_STAGES[state.stage] || STORY_STAGES[0]; }
export function stageForDlv(dlv) {
  let idx = 0;
  for (let i = 0; i < STORY_STAGES.length; i += 1) if (dlv >= STORY_STAGES[i].need) idx = i;
  return idx;
}
export function settle(state, card, optionIndex, rng) {
  const option = card.options[optionIndex] || card.options[0];
  const openingCash = state.cash;
  const fixed = STORY_BALANCE.fixedBase + state.fixedAdd;
  const prevStage = state.stage;
  applyOption(state, option);
  const cap = Math.max(0, currentStage(state).cap + state.capBonus);
  const totalWip = state.wip + cap;
  const made = Math.floor(totalWip + 1e-9);
  state.wip = Math.max(0, totalWip - made);
  state.dlv += made;
  state.cash += made * STORY_BALANCE.net - fixed;
  state.season += 1;
  state.capBonus = 0;
  state.stage = Math.max(state.stage, stageForDlv(state.dlv));
  if (state.season >= 40 || state.dlv >= STORY_BALANCE.target || state.season >= STORY_BALANCE.maxSeason) {
    state.stage = Math.max(state.stage, stageForDlv(state.dlv));
  }
  let bailout = false;
  let note = '';
  if (state.cash < 0) {
    if (state.rep > 0) {
      state.cash += STORY_BALANCE.bailoutCash;
      state.rep = Math.max(0, state.rep - STORY_BALANCE.bailoutRep);
      state.bailouts += 1;
      bailout = true;
      note = '董事会注资 +0.60 亿，声望 −1';
    } else {
      state.repZeroLiquidation = true;
      state.ending = {
        type: 'liquidation', kicker: 'THE END', title: '清算',
        desc: '现金见底，董事会也不愿再注资。厂区的灯一盏盏熄了。'
      };
    }
  }
  if (!state.ending && state.dlv >= STORY_BALANCE.target) {
    state.ending = {
      type: 'supplier', kicker: 'THE SUPPLIER', title: '一级供应商',
      desc: '第 25 架稳稳落地，你们从追飞机的人，变成了供应链上不可替代的一环。'
    };
  } else if (!state.ending && state.season >= 40 && state.dlv >= 12) {
    state.ending = {
      type: 'pivot', kicker: 'THE PIVOT', title: '转型维修',
      desc: '整机竞赛告一段落，维修与改装成了新的现金流。'
    };
  } else if (!state.ending && state.season >= STORY_BALANCE.maxSeason) {
    state.ending = {
      type: 'buyout', kicker: 'THE BUYOUT', title: '被收购',
      desc: '四十五季过去，巨头递来收购协议，工厂换了招牌。'
    };
  }
  state.history.push(state.cash);
  if (state.history.length > 40) state.history = state.history.slice(-40);
  state.stage = Math.max(state.stage, stageForDlv(state.dlv));
  const settlement = {
    season: state.season,
    cardTitle: card.title,
    optionText: option.text,
    optionLabel: option.label,
    lin: option.lin,
    cashBefore: openingCash,
    cashAfter: state.cash,
    cashDelta: state.cash - openingCash,
    fixed: fixed,
    made: made,
    dlv: state.dlv,
    wip: state.wip,
    stageBefore: prevStage,
    stageAfter: state.stage,
    stageText: prevStage === state.stage ? '无变化' : (STORY_STAGES[prevStage].name + ' → ' + STORY_STAGES[state.stage].name),
    bailout: bailout,
    note: note,
    ending: state.ending
  };
  return { state: state, settlement: settlement };
}
function optionScore(option) {
  const fx = option.fx || {};
  return (fx.cash || 0) * 1.0 + (fx.capBonus || 0) * 4.2 + (fx.rep || 0) * 0.18 - (fx.risk || 0) * 0.03 - (fx.fixedAdd || 0) * 3.0;
}
export function choosePreferred(card, state) {
  let best = 0, score = -Infinity;
  card.options.forEach(function (o, i) { const s = optionScore(o); if (s > score) { score = s; best = i; } });
  return best;
}
export function runOne(seed, strategy) {
  const rng = mulberry32(seed);
  const state = createStory({ seed: seed });
  while (!state.ending && state.season < 100) {
    const card = drawCard(state, rng);
    let idx;
    if (strategy === 'random') idx = Math.min(2, Math.floor(rng() * 3));
    else idx = choosePreferred(card, state);
    const out = settle(state, card, idx, rng);
    out.settlement.cardId = card.id;
    state.lastSettlement = out.settlement;
    if (!state.ending) state.pending = out.settlement;
  }
  return state;
}
export function runSimulation(opts) {
  opts = opts || {};
  const games = opts.games || 1000;
  const seed = opts.seed || 20260420;
  const strategy = opts.strategy || 'preferred';
  const endings = { supplier: 0, liquidation: 0, pivot: 0, buyout: 0 };
  const cardDraws = {};
  STORY_CARDS.forEach(function (c) { cardDraws[c.id] = 0; });
  let seasons = [], bailouts = 0, repZeroLiquidation = 0, wins = 0, totalSeasons = 0;
  for (let i = 0; i < games; i += 1) {
    const st = runOne(seed + i * 7919, strategy);
    seasons.push(st.season);
    totalSeasons += st.season;
    endings[st.ending ? st.ending.type : 'none'] = (endings[st.ending ? st.ending.type : 'none'] || 0) + 1;
    if (st.ending && st.ending.type === 'supplier') wins += 1;
    bailouts += st.bailouts || 0;
    if (st.repZeroLiquidation) repZeroLiquidation += 1;
    Object.keys(st.drawCounts || {}).forEach(function (id) { cardDraws[id] = (cardDraws[id] || 0) + st.drawCounts[id]; });
  }
  seasons.sort(function (a, b) { return a - b; });
  function quantile(q) { return seasons[Math.min(seasons.length - 1, Math.floor((seasons.length - 1) * q))]; }
  return {
    strategy: strategy, games: games, seed: seed,
    wins: wins, winRate: +(wins / games).toFixed(4),
    endings: endings,
    liquidationRate: +((endings.liquidation || 0) / games).toFixed(4),
    bailouts: bailouts, repZeroLiquidation: repZeroLiquidation,
    medianSeasons: quantile(0.5), p25Seasons: quantile(0.25), p75Seasons: quantile(0.75), p90Seasons: quantile(0.9), maxSeasons: seasons[seasons.length - 1], seasons: seasons,
    avgSeasons: +(totalSeasons / games).toFixed(2),
    cardDraws: cardDraws
  };
}

/* 浏览器端剧情界面（仅在挂载时访问 DOM） */
export function mountStory(opts) {
  if (typeof document === 'undefined' || !window) return null;
  opts = opts || {};
  let state = opts.state || createStory({ seed: Date.now() & 0x7fffffff });
  let rng = function () { return Math.random(); };
  let root = document.getElementById('storyRoot');
  if (!root) { root = document.createElement('div'); root.id = 'storyRoot'; document.body.appendChild(root); }
  document.body.classList.add('story-on');
  document.body.classList.remove('prologue-mode');
  const mask = function () { const m = document.getElementById('storyMask'); if (m) m.remove(); };

  function save() { if (opts.onSave) opts.onSave(state); }
  function fmt(n, digits) { return (n >= 0 ? '' : '−') + Math.abs(n).toFixed(digits == null ? 2 : digits); }
  function repDots() {
    let out = '';
    for (let i = 0; i < 5; i += 1) out += i < state.rep ? '●' : '○';
    return out;
  }
  function cardForSeason() {
    if (state.ending) return null;
    if (state.pending) return null;
    if (!state.card) { const r = mulberry32((state.seed || 1) + (state.season || 0) * 7919); state.card = drawCard(state, r).id; save(); }
    return STORY_CARDS.find(function (c) { return c.id === state.card; });
  }
  function render() {
    const card = cardForSeason();
    const stage = currentStage(state);
    const stageName = function (i) { return STORY_STAGES[i].name; };
    const track = STORY_STAGES.map(function (s, i) {
      const cur = i === state.stage;
      const done = i < state.stage;
      return '<div class="story-stop' + (cur ? ' cur' : '') + (done ? ' done' : '') + '">' +
        '<div class="story-stop-main"><span>' + (i + 1) + '</span><b>' + s.name + '</b><em>' + s.cap.toFixed(2) + ' 架/季</em></div>' +
        (cur ? '<div class="story-progress"><i style="width:' + Math.min(100, Math.round((state.wip / s.cap) * 100)) + '%"></i></div><small>本阶段进度 ' + Math.round((state.wip / s.cap) * 100) + '%</small>' : '') +
        '</div>';
    }).join('');
    const hist = (state.history || []).slice(-21);
    const points = hist.map(function (v, i) {
      const x = hist.length > 1 ? 8 + i * (284 / (hist.length - 1)) : 150;
      const y = Math.max(12, Math.min(108, 60 - v * 18));
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    const minV = Math.min.apply(null, hist.concat([0])), maxV = Math.max.apply(null, hist.concat([0.5]));
    const zeroY = Math.max(12, Math.min(108, 60 - 0 * 18));
    const curve = '<section class="story-panel story-curve"><div class="story-panel-head"><h3>现金曲线</h3><span>近 20 季</span></div>' +
      '<svg viewBox="0 0 300 120" role="img" aria-label="近 20 季现金曲线">' +
      '<line x1="8" y1="' + zeroY + '" x2="292" y2="' + zeroY + '" class="story-zero"/>' +
      (points ? '<polyline points="' + points + '" class="story-line"/>' : '') +
      (points ? '<circle cx="' + (hist.length > 1 ? 292 : 150) + '" cy="' + Math.max(12, Math.min(108, 60 - hist[hist.length - 1] * 18)) + '" r="2.6" class="story-dot"/>' : '') +
      '</svg><div class="story-curve-foot"><span>0 线</span><b>' + fmt(state.cash) + ' 亿</b></div></section>';
    const headType = card ? (card.type === 'main' ? '<span class="story-kind main">主线</span>' : '<span class="story-kind event">事件牌 · ' + CARD_RARITY_LABEL[card.rarity] + '</span>') : '';
    const cardHtml = card ? '<section class="story-card-wrap"><article class="story-card ' + card.type + '">' +
      '<header class="story-card-head ' + card.type + '"><span class="story-card-kicker">第 ' + (state.season + 1) + ' 季 · 抽到一张牌</span>' + headType + '</header>' +
      '<div class="story-card-body"><h2>' + card.title + '</h2><p>' + card.text + '</p>' +
      '<div class="story-options">' + card.options.map(function (o, i) {
        return '<button type="button" class="story-option" data-story-opt="' + i + '"><b>' + o.text + '</b><span class="story-fx">' + o.label + '</span></button>';
      }).join('') + '</div></div>' +
      '<footer class="story-card-foot"><span>牌库 ' + STORY_CARDS.length + ' 张 · 冷却与门槛生效中</span><button type="button" class="story-help-btn" data-story-help>怎么玩？</button></footer>' +
      '</article></section>' : '<section class="story-card-wrap"><article class="story-card"><div class="story-card-body"><h2>本季已结算</h2><p>点击「下一季」继续抽牌。</p></div></article></section>';
    root.innerHTML = '<div class="story-top"><div class="story-brand"><b>适航</b><span>剧情模式</span></div>' +
      '<div class="story-stats">' +
      '<div><small>季数</small><b>第 ' + (state.season + 1) + ' 季</b><em>无回合上限</em></div>' +
      '<div><small>现金</small><b class="' + (state.cash < 0 ? 'neg' : '') + '">' + fmt(state.cash) + ' 亿</b></div>' +
      '<div><small>在制</small><b>' + state.wip.toFixed(2) + '</b></div>' +
      '<div><small>已交付</small><b>' + state.dlv + ' / ' + STORY_BALANCE.target + '</b></div>' +
      '<div><small>声望</small><b class="story-rep" aria-label="声望 ' + state.rep + ' / 5">' + repDots() + '</b></div>' +
      '</div></div>' +
      '<div class="story-grid"><section class="story-panel story-track"><div class="story-panel-head"><h3>走到哪了</h3><span>当前 ' + stage.name + '</span></div>' + track + '</section>' +
      cardHtml + curve + '</div>' +
      '<footer class="story-foot"><span>每季：抽牌 → 选择 → 固定成本 → 生产 → 交付 → 阶段推进</span><span>独立剧情数值 · 存档已开启</span></footer>';
    root.querySelectorAll('[data-story-opt]').forEach(function (b) {
      b.onclick = function () { chooseOption(Number(b.dataset.storyOpt)); };
    });
    const help = root.querySelector('[data-story-help]');
    if (help) help.onclick = showHelp;
    if (state.pending) showSettlement(state.pending);
    else if (state.ending) showEnding();
  }
  function chooseOption(i) {
    if (state.ending || !state.card) return;
    const card = STORY_CARDS.find(function (c) { return c.id === state.card; });
    if (!card) { state.card = null; render(); return; }
    const out = settle(state, card, i, rng);
    state.card = null;
    state.pending = out.settlement;
    save();
    render();
  }
  function showSettlement(s) {
    mask();
    const wrap = document.createElement('div'); wrap.id = 'storyMask'; wrap.className = 'story-mask';
    wrap.innerHTML = '<div class="story-modal" role="dialog" aria-modal="true" aria-label="季度结算">' +
      '<header class="story-modal-head"><span>' + s.cardTitle + '</span><em>第 ' + s.season + ' 季结算</em></header>' +
      '<div class="story-modal-body">' +
      (s.bailout ? '<p class="story-bailout">董事会注资 +0.60 亿，声望 −1（现金见底，继续经营）</p>' : '') +
      '<div class="story-kv"><span>现金变化</span><b class="' + (s.cashDelta < 0 ? 'neg' : 'pos') + '">' + (s.cashDelta >= 0 ? '+' : '') + s.cashDelta.toFixed(2) + ' 亿</b></div>' +
      '<div class="story-kv"><span>本季下线</span><b>' + s.made + ' 架</b></div>' +
      '<div class="story-kv"><span>累计交付</span><b>' + s.dlv + ' / ' + STORY_BALANCE.target + '</b></div>' +
      '<div class="story-kv"><span>固定开支</span><b>−' + s.fixed.toFixed(2) + ' 亿</b></div>' +
      '<div class="story-kv"><span>阶段变化</span><b>' + s.stageText + '</b></div>' +
      '<p class="story-lin"><b>林工</b>' + s.lin + '</p>' +
      '</div><footer class="story-modal-foot"><button type="button" class="story-next" data-story-next>下一季</button></footer></div>';
    document.body.appendChild(wrap);
    wrap.querySelector('[data-story-next]').onclick = function () {
      mask();
      state.pending = null;
      save();
      render();
    };
  }
  function showEnding() {
    const e = state.ending; if (!e) return;
    mask();
    const wrap = document.createElement('div'); wrap.id = 'storyMask'; wrap.className = 'story-mask';
    wrap.innerHTML = '<div class="story-modal story-ending" role="dialog" aria-modal="true" aria-label="结局">' +
      '<header class="story-modal-head"><span>' + e.kicker + '</span><em>剧情模式结局</em></header>' +
      '<div class="story-modal-body"><h2>' + e.title + '</h2><p>' + e.desc + '</p>' +
      '<div class="story-ending-kpis"><div><small>季数</small><b>' + state.season + '</b></div><div><small>交付</small><b>' + state.dlv + '</b></div><div><small>现金</small><b>' + fmt(state.cash) + ' 亿</b></div></div>' +
      '</div><footer class="story-modal-foot"><button type="button" class="story-next" data-story-again>再来一局</button></footer></div>';
    document.body.appendChild(wrap);
    wrap.querySelector('[data-story-again]').onclick = function () { mask(); restartStory(); };
  }
  function showHelp() {
    mask();
    const wrap = document.createElement('div'); wrap.id = 'storyMask'; wrap.className = 'story-mask';
    wrap.innerHTML = '<div class="story-modal" role="dialog" aria-modal="true" aria-label="怎么玩"><header class="story-modal-head"><span>怎么玩？</span><em>剧情模式</em></header>' +
      '<div class="story-modal-body"><p>每季抽 1 张牌，从 3 个选项里选 1 个。每个选项下直接写明后果，选完自动结算固定成本、生产、交付和阶段推进。</p>' +
      '<p>固定成本每季 0.20 亿；交付 1 架净得 0.26 亿。已交付 25 架即达成「一级供应商」。</p>' +
      '<p>现金为负且声望大于 0 时，董事会注资 0.60 亿并扣 1 点声望；声望归零且现金为负则「清算」。</p>' +
      '<p>40 季后交付达到 12 架可「转型维修」，45 季仍未达成 25 架则「被收购」。没有回合上限，按自己的节奏走。</p></div>' +
      '<footer class="story-modal-foot"><button type="button" class="story-next" data-story-close>知道了</button></footer></div>';
    document.body.appendChild(wrap);
    wrap.querySelector('[data-story-close]').onclick = mask;
  }
  function restartStory() {
    state = createStory({ seed: (Date.now() & 0x7fffffff) });
    save();
    render();
  }
  root.addEventListener('click', function (ev) {
    if (ev.target.closest('[data-story-next],[data-story-again],[data-story-close]')) return;
  });
  render();
  return { state: function () { return state; }, render: render, restart: restartStory, cleanup: function () { mask(); root.remove(); document.body.classList.remove('story-on'); } };
}

if (typeof window !== 'undefined') {
  window.StoryMode = { mount: mountStory, createStory: createStory, cards: STORY_CARDS, balance: STORY_BALANCE };
}
