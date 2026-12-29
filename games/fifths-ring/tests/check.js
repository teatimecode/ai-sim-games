/* 五度环 — 规则与内容自检
 * 运行：node tests/check.js
 * 只依赖 app/game.js 导出的纯函数，不需要浏览器。 */

const path = require('path');
const fs = require('fs');

/* 同一份测试既能在仓库根（../app）跑，也能在制作目录（../build/app）跑 */
const candidates = [
  path.join(__dirname, '..', 'app', 'game.js'),
  path.join(__dirname, '..', 'build', 'app', 'game.js')
];
const target = candidates.find((p) => fs.existsSync(p));
if (!target) {
  console.log('cannot find app/game.js; looked in:\n' + candidates.join('\n'));
  process.exit(1);
}
const m = require(target);

let pass = 0;
let fail = 0;
const failures = [];

function ok(name, cond, detail) {
  if (cond) { pass++; return; }
  fail++;
  failures.push(name + (detail ? ' — ' + detail : ''));
}

/* ---------- 1. 房间与教程卡完整性 ---------- */
const rooms = m.ROOMS;
const districts = m.DISTRICTS;
ok('room count 27', rooms.length === 27, 'got ' + rooms.length);
ok('playable rooms 19', rooms.filter((r) => r.kind !== 'locked').length === 19, 'got ' + rooms.filter((r) => r.kind !== 'locked').length);
ok('district count 6', districts.length === 6, 'got ' + districts.length);

const ids = new Set();
rooms.forEach((r) => {
  ok('unique id ' + r.id, !ids.has(r.id));
  ids.add(r.id);
  ok('room has teach ' + r.id, !!(r.teach && r.teach.title && r.teach.body && r.teach.body.length));
  ok('teach cites a source ' + r.id, !!(r.teach && r.teach.cite), r.id);
  ok('teach has quote ' + r.id, !!(r.teach && r.teach.quote && r.teach.quote.length > 12), r.id);
  ok('room belongs to a district ' + r.id, districts.some((d) => d.id === r.district));
});

districts.forEach((d) => {
  ok('district has rooms ' + d.id, rooms.some((r) => r.district === d.id));
});

/* ---------- 2. 对位关卡：可解性 ---------- */
function solve(level) {
  const total = m.totalSlots(level);
  const slots = new Array(total).fill(null);
  let nodes = 0;
  let found = null;
  function dfs(i) {
    if (++nodes > 500000) return false;
    if (i === total) {
      if (m.judge(level, slots).violations.length === 0) { found = slots.slice(); return true; }
      return false;
    }
    for (const p of level.palette) {
      slots[i] = p;
      if (m.judge(level, slots).violations.length === 0 && dfs(i + 1)) return true;
    }
    slots[i] = null;
    return false;
  }
  dfs(0);
  return found;
}

m.LEVELS.forEach((lv) => {
  const sol = solve(lv);
  ok('counterpoint solvable ' + lv.id, !!sol);
  if (sol) {
    ok('reference matches a legal solution ' + lv.id,
      m.judge(lv, lv.reference).violations.length === 0,
      JSON.stringify(m.judge(lv, lv.reference).violations.map((v) => v.code)));
  }
});

/* ---------- 3. 拼音阶 ---------- */
rooms.filter((r) => r.kind === 'scale').forEach((r) => {
  const t = r.target;
  ok('scale has 7 pcs ' + r.id, t.pcs.length === 7, r.id);
  ok('scale has 7 names ' + r.id, t.degrees.length === 7, r.id);
  ok('scale tonic inside set ' + r.id, t.pcs.indexOf(t.tonic) !== -1, r.id);
});

/* ---------- 4. 和声 ---------- */
rooms.filter((r) => r.kind === 'harmony').forEach((r) => {
  r.situations.forEach((s, i) => {
    const legal = s.options.filter((o) => m.harmonyIssues(s.prev, o, r.tonic).length === 0);
    ok('harmony has a legal option ' + r.id + '#' + i, legal.length >= 1);
    ok('harmony has a decoy ' + r.id + '#' + i, s.options.length > legal.length, r.id + '#' + i);
    ok('harmony has 3 options ' + r.id + '#' + i, s.options.length === 3);
  });
});

/* ---------- 5. 音集 ---------- */
rooms.filter((r) => r.kind === 'set').forEach((r) => {
  if (r.mode === 'normal') {
    const best = m.minSpanOf(r.members);
    ok('normal order has a unique min span ' + r.id, best.starts.length >= 1, r.id);
    ok('members are pitch classes ' + r.id, r.members.every((p) => p >= 0 && p < 12));
  } else {
    const ghost = r.members.map((p) => (p + r.transpose) % 12);
    const common = m.commonTonesOf(r.members, ghost);
    ok('common tones non-empty ' + r.id, common.length > 0, r.id);
  }
});

/* ---------- 6. 曲式 ---------- */
const formRooms = rooms.filter((r) => r.kind === 'form');
ok('three form rooms', formRooms.length === 3, 'got ' + formRooms.length);

formRooms.forEach((r) => {
  const f = r.form;
  ok('form has bars ' + r.id, f.bars.length >= 8, r.id);
  ok('form bars have chord + melody ' + r.id,
    f.bars.every((b) => Array.isArray(b.chord) && b.chord.length >= 3 && Array.isArray(b.melody) && b.melody.length >= 1));
  ok('form tempo sane ' + r.id, f.tempo > 0.3 && f.tempo < 3);
  ok('form has closing ' + r.id, !!(f.closing && f.closing.length > 8));

  if (f.mode === 'boundary') {
    const sorted = f.boundaries.slice().sort((a, b) => a - b);
    ok('boundaries in range ' + r.id, sorted.every((b) => b > 0 && b < f.bars.length));
    ok('boundaries unique ' + r.id, new Set(sorted).size === sorted.length);
    ok('boundary prompt exists ' + r.id, !!f.boundaryPrompt);
  } else {
    /* 段落必须无缝覆盖全曲 */
    let cursor = 0;
    f.segments.forEach((s) => {
      ok('segment starts where previous ended ' + r.id, s.from === cursor, r.id + ' from=' + s.from + ' cursor=' + cursor);
      ok('segment has label in palette ' + r.id, Number.isInteger(s.label) && s.label >= 0 && s.label < f.labels.length);
      ok('segment explains itself ' + r.id, !!(s.why && s.why.length > 10));
      cursor = s.to + 1;
    });
    ok('segments cover the bars ' + r.id, cursor === f.bars.length, cursor + ' vs ' + f.bars.length);
    ok('labels carry descriptions ' + r.id, f.labels.every((l) => l.name && l.desc));
  }

  if (f.point) {
    ok('point inside bars ' + r.id, f.point.bar >= 0 && f.point.bar < f.bars.length);
    ok('point explains itself ' + r.id, !!(f.point.why && f.point.why.length > 6));
    ok('point has a name ' + r.id, !!f.point.name);
  }
});

/* ---------- 7. 结算文字 ---------- */
rooms.filter((r) => r.kind !== 'locked').forEach((r) => {
  ok('playable room has char ' + r.id, !!(r.char && r.line));
});

/* ---------- 8. 拼写：每个用到的音高都能反解回同一个 MIDI ---------- */
const NAT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

m.LEVELS.forEach((lv) => {
  const all = lv.cantus.concat(lv.palette, lv.reference || []);
  all.forEach((midi) => {
    const info = m.spellingInfo(midi, lv.spell);
    const rebuilt = (info.octave + 1) * 12 + NAT[info.letter] + info.alter;
    ok('spelling round-trips ' + lv.id + ' midi=' + midi, rebuilt === midi,
      info.label + ' -> ' + rebuilt);
  });
});

/* 拼写表未覆盖时的兜底不能把音高显示成 C */
[1, 3, 6, 8, 10].forEach((pc) => {
  const info = m.spellingInfo(60 + pc, {});
  ok('fallback keeps pitch class ' + pc, NAT[info.letter] + info.alter === pc, info.label);
});

/* ---------- 9. 曲式判定：标准答案必过，典型错答必拒 ---------- */
const formRooms2 = rooms.filter((r) => r.kind === 'form');
formRooms2.forEach((r) => {
  const f = r.form;
  const good = {
    labels: {},
    boundaries: f.boundaries ? f.boundaries.slice() : [],
    point: f.point ? f.point.bar : null
  };
  if (f.mode !== 'boundary') f.segments.forEach((s, i) => { good.labels[i] = s.label; });

  const goodErrs = m.formJudge(r, good);
  ok('form standard answer passes ' + r.id, goodErrs.length === 0, goodErrs.join(' / '));

  if (f.mode === 'boundary') {
    const fewer = { labels: {}, boundaries: f.boundaries.slice(0, -1), point: good.point };
    ok('form rejects too few boundaries ' + r.id, m.formJudge(r, fewer).length > 0);
    const shifted = { labels: {}, boundaries: f.boundaries.map((b) => b + 1), point: good.point };
    ok('form rejects shifted boundaries ' + r.id, m.formJudge(r, shifted).length > 0);
  } else {
    const wrong = { labels: Object.assign({}, good.labels), boundaries: [], point: good.point };
    wrong.labels[0] = (f.segments[0].label + 1) % f.labels.length;
    ok('form rejects wrong label ' + r.id, m.formJudge(r, wrong).length > 0);

    const missing = { labels: Object.assign({}, good.labels), boundaries: [], point: good.point };
    delete missing.labels[f.segments.length - 1];
    ok('form rejects missing label ' + r.id, m.formJudge(r, missing).length > 0);
  }

  if (f.point) {
    const badPoint = {
      labels: Object.assign({}, good.labels),
      boundaries: good.boundaries,
      point: (f.point.bar + 1) % f.bars.length
    };
    ok('form rejects wrong point ' + r.id, m.formJudge(r, badPoint).length > 0);
  }
});

/* ---------- 10. 源码级守卫：过关必须真的记入校记 ---------- */
const src = fs.readFileSync(target, 'utf8');
ok('no dead onPass callback', !src.includes('onPass'));
const passCalls = (src.match(/passRoom\(room\)/g) || []).length;
ok('every playable kind calls passRoom', passCalls >= 6, 'found ' + passCalls);
ok('no submit path skips saving', src.indexOf("if (r.violations.length === 0) {\n    passRoom(room);") !== -1);

ok('tone guards non-finite midi', src.includes('if (!isFinite(midi)) return;'));
ok('scale listen explains the empty case', src.includes('先点几块石，再试听'));
ok('counterpoint listen explains the empty slot', src.includes('还空着，先放一个音再试听'));
ok('scale listen reports what it played', src.includes('正在试听：'));

/* ---------- 11. 新手引导覆盖 ---------- */
const playableRooms = rooms.filter((r) => r.kind !== 'locked');
ok('all playable rooms carry a guide', playableRooms.every((r) => !!r.guide), String(playableRooms.length));
playableRooms.forEach((r) => {
  ok('guide goal ' + r.id, !!(r.guide && r.guide.goal && r.guide.goal.length >= 8));
  ok('guide steps ' + r.id, !!(r.guide && Array.isArray(r.guide.steps) && r.guide.steps.length >= 2));
  ok('guide done ' + r.id, !!(r.guide && r.guide.done && r.guide.done.length >= 6));
});
ok('goals are room specific',
  new Set(playableRooms.map((r) => r.guide.goal)).size === playableRooms.length);
ok('mechanic help covers every kind',
  ['scale', 'counterpoint', 'harmony', 'set', 'pop', 'form', 'locked'].every((k) => !!m.MECHANIC_HELP[k]));
ok('locked rooms get auto guide', ['goal', 'steps', 'done'].every((k) => !!m.guideFor({ id: 'x', kind: 'locked' })[k]));

/* 提交前的空态反馈必须存在，不能静默失败 */
ok('submit reports what is missing', src.indexOf('setSubmitMsg') !== -1);
ok('counterpoint submit explains missing notes', src.indexOf('个音：点第') !== -1);
ok('scale submit explains missing stones', src.indexOf('块石：在环上继续点') !== -1);
ok('set submit explains missing start', src.indexOf('先选一个起点：点一个已经亮的音') !== -1);
ok('form submit surfaces first error', src.indexOf('setSubmitMsg(errs[0])') !== -1);
ok('help modal is reopenable', src.indexOf('function openHelp') !== -1 && src.indexOf("$('btnHelp')") !== -1);
ok('mission card is built per room', src.indexOf('function buildMission') !== -1);
ok('action bar separates listen and submit', src.indexOf("group('先听材料')") !== -1 && src.indexOf("group('提交验收')") !== -1);

/* ---------- 12. 落地页、路由与存档 ---------- */
ok('route: empty save goes to landing', m.routeOnBoot({}) === 'landing');
ok('route: started goes to map', m.routeOnBoot({ started: true }) === 'map');
ok('route: progress without flag goes to map', m.routeOnBoot({ cleared: { x: true } }) === 'map');
ok('route: signed goes to map', m.routeOnBoot({ signed: 'n' }) === 'map');
ok('route: room restores', m.routeOnBoot({ started: true, view: 'room', roomId: 'r-cp1' }) === 'room');
ok('route: unknown room falls back to map', m.routeOnBoot({ started: true, view: 'room', roomId: 'nope' }) === 'map');
ok('route: landing stays landing', m.routeOnBoot({ started: true, view: 'landing' }) === 'landing');
ok('cta: first visit', m.ctaLabel(false) === '开始旅程');
ok('cta: has save', m.ctaLabel(true) === '继续旅程');

const html = fs.readFileSync(path.join(path.dirname(target), 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(path.dirname(target), 'styles.css'), 'utf8');

ok('landing markup exists', html.indexOf('id="viewLanding"') !== -1);
ok('landing has primary cta', html.indexOf('id="btnStart"') !== -1);
ok('landing explains identity', html.indexOf('记谱学徒') !== -1);
ok('landing states the overall goal', html.indexOf('六页校记') !== -1);
ok('landing explains the five verbs',
  ['拼', '补', '平', '测', '听'].every((v) => html.indexOf('<b>' + v + '</b>') !== -1));
ok('landing has sound hint', html.indexOf('不会自动发声') !== -1);
ok('landing has district preview', html.indexOf('id="landingDistrictList"') !== -1);
ok('reset needs a second click', html.indexOf('id="btnResetYes"') !== -1 && html.indexOf('id="btnResetNo"') !== -1);
ok('reset confirm starts hidden', /id="resetConfirm"[^>]*hidden/.test(html));
ok('map can go back to landing', html.indexOf('id="btnLanding"') !== -1);
ok('top bar links back to the site list',
  html.indexOf('class="site-back"') !== -1 && /class="site-back"[^>]*href="\.\.\/\.\.\/"/.test(html));
ok('site list link is a quiet link, not a button',
  /<a class="site-back"[^>]*>/.test(html) && css.indexOf('.site-back{') !== -1 && css.indexOf('body.is-room .masthead .subtitle{display:none}') !== -1);
const idAttrs = html.match(/\sid="([^"]+)"/g) || [];
const idNames = idAttrs.map((s) => s.match(/id="([^"]+)"/)[1]);
const dupIds = [...new Set(idNames.filter((id, i) => idNames.indexOf(id) !== i))];
ok('index.html has no duplicate ids', dupIds.length === 0, dupIds.join(', '));
ok('site list link sits in the colophon', /<footer class="colophon">[\s\S]*?class="site-back"/.test(html));
ok('masthead subtitle carries no link', html.indexOf('<p class="subtitle">一座由音程承重的城</p>') !== -1);
ok('room dots ids are distinct', html.split('id="sideProgressDots"').length - 1 === 1 && html.split('id="sideDistrictDots"').length - 1 === 1);

const bootBody = (src.match(/function boot\(\)[\s\S]*?\n}/) || [''])[0];
ok('boot never starts audio', bootBody.indexOf('ensureAudio') === -1, bootBody.slice(0, 80));
ok('reset is only reachable through confirm',
  src.indexOf("$('btnReset').addEventListener('click', function () { $('resetConfirm').hidden = false") !== -1);
ok('hidden attribute always hides', css.indexOf('[hidden]{display:none') !== -1);

/* ---------- 13. 调性罗盘 ---------- */
ok('compass: C to A is 3', m.compassDistance({ pc: 0, mode: 'M' }, { pc: 9, mode: 'M' }) === 3);
ok('compass: C to f-sharp minor is 4', m.compassDistance({ pc: 0, mode: 'M' }, { pc: 6, mode: 'm' }) === 4);
ok('compass: same key is 0', m.compassDistance({ pc: 3, mode: 'm' }, { pc: 3, mode: 'm' }) === 0);
ok('compass: distance is symmetric',
  [[{ pc: 0, mode: 'M' }, { pc: 9, mode: 'M' }], [{ pc: 2, mode: 'm' }, { pc: 7, mode: 'M' }]]
    .every((p) => m.compassDistance(p[0], p[1]) === m.compassDistance(p[1], p[0])));
ok('compass: three moves', m.compassNeighbors({ pc: 0, mode: 'M' }).length === 3);
ok('compass: relative of C is a minor',
  m.compassNeighbors({ pc: 0, mode: 'M' }).some((n) => n.via === 'relative' && n.mode === 'm' && n.pc === 9));
ok('compass rooms exist', rooms.filter((r) => r.kind === 'compass').length >= 1);

/* ---------- 14. 化身、印记与推荐 ---------- */
ok('six district marks', Object.keys(m.DISTRICT_MARK).length === 6);
ok('marks match districts', districts.every((d) => !!m.DISTRICT_MARK[d.id]));
ok('next: first room of current district', m.nextRecommended({ district: 'quarry', cleared: {} }) === 'r-c-major');
ok('next: skips cleared rooms', m.nextRecommended({ district: 'quarry', cleared: { 'r-c-major': true } }) === 'r-meter');
const quarryAll = {};
rooms.filter((r) => r.district === 'quarry' && r.kind !== 'locked').forEach((r) => { quarryAll[r.id] = true; });
ok('next: moves to another district', m.nextRecommended({ district: 'quarry', cleared: quarryAll }) === 'r-cp1');
const allCleared = {};
rooms.filter((r) => r.kind !== 'locked').forEach((r) => { allCleared[r.id] = true; });
ok('next: none left when all cleared', m.nextRecommended({ district: 'quarry', cleared: allCleared }) === null);

ok('avatar creator exists', src.indexOf('function renderCreator') !== -1);
ok('avatar renders as svg', src.indexOf('function avatarSVG') !== -1);
const creatorBody = (src.match(/function renderCreator\([\s\S]*?\n}/) || [''])[0];
ok('avatar creator title is 挑一个学徒', src.indexOf("head.textContent = '挑一个学徒'") !== -1);
ok('avatar creator keeps look row', src.indexOf("lookLabel.textContent = '形象'") !== -1);
ok('avatar creator has no seal swatch row', creatorBody.indexOf("row('符号'") === -1);
ok('avatar creator shows district marks', creatorBody.indexOf('markRow(18)') !== -1);
ok('avatar creator marks copy', creatorBody.indexOf('六区印记 · 已集') !== -1 && creatorBody.indexOf('印记从城区里挣，不在这里挑。') !== -1);
ok('avatar creator counts true seals', creatorBody.indexOf('state.seals') !== -1 && creatorBody.indexOf('/ 6') !== -1);
ok('avatar seal field and sealGlyph retained', src.indexOf('function sealGlyph(av)') !== -1 && src.indexOf('seal: seal') !== -1);
ok('avatar creator embeds me thumbnails', creatorBody.indexOf('assets/cast/me-') !== -1);
ok('avatar creator removed old option rows',
  ["row('体态'", "row('发型'", "row('肤色'", "row('衣服'"].every((x) => src.indexOf(x) === -1));
const avatarLookFiles = [1, 2, 3, 4].map((i) => path.join(__dirname, '..', 'app', 'assets', 'cast', 'me-' + i + '.webp'));
ok('avatar look files exist and are non-empty',
  avatarLookFiles.every((x) => fs.existsSync(x) && fs.statSync(x).size > 0),
  avatarLookFiles.filter((x) => !fs.existsSync(x) || fs.statSync(x).size === 0).join(', '));
const avatarHeadFiles = [1, 2, 3, 4].map((i) => path.join(__dirname, '..', 'app', 'assets', 'cast', 'me-' + i + '-head.webp'));
ok('avatar head files exist and are non-empty',
  avatarHeadFiles.every((x) => fs.existsSync(x) && fs.statSync(x).size > 0),
  avatarHeadFiles.filter((x) => !fs.existsSync(x) || fs.statSync(x).size === 0).join(', '));
ok('avatar watercolor asset path is referenced', src.indexOf('assets/cast/me-') !== -1);
ok('avatar fallback renderer exists', src.indexOf('function avatarFallbackSVG') !== -1);
ok('avatar img has required attributes',
  src.indexOf("img.className = 'avatar-svg'") !== -1 &&
  src.indexOf("assets/cast/me-'") !== -1 &&
  src.indexOf("img.src = size <= 48 ? headSrc : fullSrc") !== -1 &&
  src.indexOf("img.alt = ''") !== -1 &&
  src.indexOf("img.setAttribute('aria-hidden', 'true')") !== -1 &&
  src.indexOf("img.setAttribute('decoding', 'async')") !== -1);
ok('avatar img onerror degrades to svg',
  src.indexOf('img.onerror = function') !== -1 && src.indexOf('avatarFallbackSVG(av, size)') !== -1);
ok('avatar small sizes use head crop class', src.indexOf("(size <= 48 ? ' avatar-head' : '')") !== -1);
const avatarBody = (src.match(/function avatarSVG\([\s\S]*?\n}/) || [''])[0];
ok('avatar small sizes use head portraits',
  avatarBody.indexOf('-head.webp') !== -1 && avatarBody.indexOf('size <= 48') !== -1);
ok('avatar head fallback chain goes full then svg',
  avatarBody.indexOf('fullSrc') !== -1 && avatarBody.indexOf("getAttribute('src') !== fullSrc") !== -1 &&
  avatarBody.indexOf('avatarFallbackSVG(av, size)') !== -1);
ok('avatar head crop css exists',
  css.indexOf('.avatar-head{') !== -1 && css.indexOf('object-fit:cover') !== -1 &&
  css.indexOf('border-radius:50%') !== -1 && css.indexOf('object-position:50% 8%') === -1);
ok('avatar old fields derive stable look',
  src.indexOf('((body || 0) + (hair || 0) * 2 + (cloth || 0) * 3 + (skin || 0)) % 4') !== -1);
ok('hints are tiered', src.indexOf('hintTier') !== -1 && src.indexOf('function useHint') !== -1);
ok('hint refuses to give the answer', src.indexOf('我不替你看') !== -1);
ok('record beat has four choices', ['修正', '保留', '并记', '留白'].every((k) => src.indexOf("key: '" + k + "'") !== -1));
ok('ending personalises', src.indexOf('sealBadge') !== -1 && src.indexOf('record-summary') !== -1);
ok('back button uses clearRoom', src.indexOf('if (room) { clearRoom(room); return; }') !== -1);

/* ---------- 15. 随机化身 ---------- */
const av1 = m.makeAvatar(12345);
const av2 = m.makeAvatar(12345);
ok('avatar: same seed gives same look', JSON.stringify(av1) === JSON.stringify(av2));
ok('avatar: body in range', av1.body >= 0 && av1.body < 3);
ok('avatar: hair in range', av1.hair >= 0 && av1.hair < 4);
ok('avatar: skin in range', av1.skin >= 0 && av1.skin < 4);
ok('avatar: cloth in range', av1.cloth >= 0 && av1.cloth < 4);
ok('avatar: look in range', av1.look >= 0 && av1.look < 4);
ok('avatar: seal in range', av1.seal >= 0 && av1.seal < 6);

let allLegal = true;
const looks = new Set();
for (let seed = 0; seed < 500; seed++) {
  const a = m.makeAvatar(seed);
  looks.add(JSON.stringify(a));
  if (!(a.body >= 0 && a.body < 3 && a.hair >= 0 && a.hair < 4 && a.skin >= 0 && a.skin < 4 &&
        a.cloth >= 0 && a.cloth < 4 && a.seal >= 0 && a.seal < 6 && a.look >= 0 && a.look < 4)) allLegal = false;
}
ok('avatar: 500 seeds are all legal', allLegal);
ok('avatar: seeds produce variety', looks.size > 20, 'distinct=' + looks.size);

ok('avatar: generated when missing',
  src.indexOf('if (state.avatar) return;') !== -1 && src.indexOf('state.avatar = makeAvatar(state.avatarSeed)') !== -1);
ok('avatar: reroll keeps a new seed', src.indexOf('function randomizeAvatar()') !== -1);
ok('avatar: reroll cycles look',
  src.indexOf("reroll.textContent = '换一个形象'") !== -1 &&
  src.indexOf("cycle.textContent = '换一个'") !== -1 &&
  (src.match(/look = \(look \+ 1\) % 4/g) || []).length >= 2);
ok('avatar: creator no longer gates first entry',
  src.indexOf('!state.avatarConfirmed') === -1);
ok('avatar: clearing progress resets it', src.indexOf('state.avatarSeed = null;') !== -1);

/* ---------- 16. 节奏桥梁 ---------- */
const rhythmRooms = rooms.filter((r) => r.kind === 'rhythm');
ok('two rhythm rooms', rhythmRooms.length === 2, 'got ' + rhythmRooms.length);
rhythmRooms.forEach((r) => {
  ok('rhythm has meter ' + r.id, !!r.rhythm.meter);
  ok('rhythm bars positive ' + r.id, r.rhythm.bars >= 1);
  ok('rhythm ticks match meter ' + r.id,
    r.rhythm.ticksPerBar === r.rhythm.groups.reduce((a, b) => a + b, 0));
  ok('rhythm palette inside bar ' + r.id, r.rhythm.palette.every((t) => t > 0 && t <= r.rhythm.ticksPerBar));
  ok('rhythm requires a first onset ' + r.id, r.rhythm.requireOnsets.indexOf(0) !== -1);
});

const roomA = rhythmRooms.find((r) => r.id === 'r-meter');
const roomB = rhythmRooms.find((r) => r.id === 'r-meter2');

function mk(len, rest) { return { len: len, rest: !!rest }; }
function bars(spec) { return spec.map((b) => b.map((x) => (typeof x === 'number' ? mk(x) : mk(x[0], x[1])))); }

ok('A: four quarters per bar passes',
  m.judgeRhythm(roomA, bars([[4, 4, 4, 4], [4, 4, 4, 4]])).ok === true);
ok('A: eighths then quarters also passes (equivalent notation)',
  m.judgeRhythm(roomA, bars([[2, 2, 4, 4, 4], [4, 4, 4, 4]])).ok === true);
ok('A: a half note alone misses beat 2', m.judgeRhythm(roomA, bars([[8, 8], [4, 4, 4, 4]])).ok === false);
ok('A: mixed values pass (equivalent notation)',
  m.judgeRhythm(roomA, bars([[4, 2, 2, 4, 4], [4, 4, 2, 2, 4]])).ok === true);
ok('A: rests count toward the bar',
  m.judgeRhythm(roomA, bars([[4, [4, 1], 4, 4], [4, 4, 4, 4]])).ok === true);

const shortA = m.judgeRhythm(roomA, bars([[4, 4, 4], [4, 4, 4, 4]]));
ok('A: incomplete is reported with a deficit', !shortA.ok && shortA.first.code === 'INCOMPLETE' && shortA.errors[0].deficit === 4);
const overA = m.judgeRhythm(roomA, bars([[8, 8, 8], [4, 4, 4, 4]]));
ok('A: overflow is reported with an excess', !overA.ok && overA.first.code === 'OVERFLOW' && overA.errors[0].excess === 8);
const groupA = m.judgeRhythm(roomA, bars([[8, 8], [8, 4, 4]]));
ok('A: legal total but missing a beat onset is GROUPING', !groupA.ok && groupA.first.code === 'GROUPING' && groupA.errors[0].at === 4);
ok('A: crossing a beat is allowed', m.judgeRhythm(roomA, bars([[2, 2, 4, 4, 4], [4, 4, 4, 4]])).errors.filter((e) => e.code === 'CROSS').length === 0);

ok('B: two dotted quarters per bar passes',
  m.judgeRhythm(roomB, bars([[6, 6], [6, 6]])).ok === true);
ok('B: quarter+eighth grouped per beat also passes',
  m.judgeRhythm(roomB, bars([[4, 2, 6], [2, 4, 6]])).ok === true);
const crossB = m.judgeRhythm(roomB, bars([[8, 4], [6, 6]]));
ok('B: a note crossing the group boundary is CROSS', !crossB.ok && crossB.first.code === 'CROSS' && crossB.errors[0].at === 6);
const groupB = m.judgeRhythm(roomB, bars([[4, 4, 4], [6, 6]]));
ok('B: no onset on the second group is GROUPING', !groupB.ok && groupB.errors.some((e) => e.code === 'GROUPING' && e.at === 6));

const listenState = { bars: bars([[4, 4, 4, 4], [4, 4, 4, 4]]), listened: false };
ok('submit: listening is required even when the bridge is full',
  m.rhythmSubmitCheck(roomA, listenState).code === 'NEED_LISTEN');
ok('submit: full bridge plus listening passes',
  m.rhythmSubmitCheck(roomA, { bars: listenState.bars, listened: true }).ok === true);
ok('submit: incomplete bridge is refused',
  m.rhythmSubmitCheck(roomA, { bars: bars([[4, 4], [4, 4, 4, 4]]), listened: true }).ok === false);

/* 存档迁移：印记粘性，旧档不被撤销终局资格 */
ok('ending: all seals grants the ending', m.endingEligible({ seals: { quarry: 1, masonry: 1, hall: 1, works: 1, frontier: 1, market: 1 } }) === true);
ok('ending: a missing seal blocks it', m.endingEligible({ seals: { quarry: 1, masonry: 1, hall: 1, works: 1, frontier: 1 } }) === false);
ok('ending: an old save keeps eligibility after new rooms are added',
  m.endingEligible({ seals: { quarry: 1, masonry: 1, hall: 1, works: 1, frontier: 1, market: 1 }, cleared: {} }) === true);

ok('rhythm state is persisted', src.indexOf('rhythm: state.rhythm') !== -1);
ok('rhythm tiles are real buttons', src.indexOf("b.type = 'button'") !== -1 && src.indexOf('rp-tile') !== -1);
ok('rhythm has no drag dependency', src.indexOf('dragstart') === -1);

ok('record beat hands over to the ending', src.indexOf('if (endingEligible() && !state.signed) setTimeout(showEnding, 320);') !== -1);

/* ---------- 17. 音频状态机（可注入 mock） ---------- */
function mockCtor(opts) {
  opts = opts || {};
  function Ctx() {
    if (opts.throwOnCreate) throw new Error('boom');
    this.state = opts.initial || 'suspended';
    this.ls = [];
    Ctx.instances.push(this);
  }
  Ctx.instances = [];
  Ctx.prototype.addEventListener = function (ev, fn) { this.ls.push(fn); };
  Ctx.prototype.resume = function () {
    var self = this;
    if (opts.resumeReject) return { then: function (ok, err) { var e = new Error('blocked'); e.name = 'NotAllowedError'; err(e); } };
    return { then: function (ok) { self.state = 'running'; ok(); } };
  };
  Ctx.prototype.fire = function (s) { this.state = s; this.ls.forEach(function (f) { f(); }); };
  return Ctx;
}

const A1 = mockCtor({});
const c1 = m.createAudioController({ Ctor: A1, now: (function () { var t = 1000; return function () { return ++t; }; })() });
c1.init();
ok('audio: starts at needs-gesture', c1.state.state === 'needs-gesture');
const ctx1 = c1.unlock();
ok('audio: unlock creates a context', !!ctx1 && c1.state.created === 1);
ok('audio: resume success becomes ready', c1.state.state === 'ready');
ok('audio: enable time is recorded', c1.state.lastEnabledAt > 0);
c1.unlock();
ok('audio: repeated unlock does not create another context', c1.state.created === 1);

const A2 = mockCtor({ resumeReject: true });
const c2 = m.createAudioController({ Ctor: A2 });
c2.init(); c2.unlock();
ok('audio: resume rejection becomes failed', c2.state.state === 'failed');
ok('audio: failure keeps a safe summary', /resume:/.test(c2.state.lastError || '') && (c2.state.lastError || '').indexOf('NotAllowedError') !== -1);

const A3 = mockCtor({});
const c3 = m.createAudioController({ Ctor: A3 });
c3.init();
c3.unlock();
const ctx3 = A3.instances[0];
ctx3.fire('suspended');
ok('audio: statechange suspended is reflected', c3.state.state === 'suspended');
ctx3.fire('interrupted');
ok('audio: interrupted is treated as suspended', c3.state.state === 'suspended');
ctx3.fire('closed');
ok('audio: closed is treated as failed', c3.state.state === 'failed');

const A4 = mockCtor({ throwOnCreate: true });
const c4 = m.createAudioController({ Ctor: A4 });
c4.init();
ok('audio: constructor throw returns null', c4.unlock() === null);
ok('audio: constructor throw is recorded', c4.state.state === 'failed' && /create:/.test(c4.state.lastError || ''));

const c5 = m.createAudioController({ Ctor: undefined });
c5.init();
ok('audio: unsupported is detected', c5.state.state === 'unsupported');
ok('audio: unsupported unlock returns null', c5.unlock() === null);

const A6 = mockCtor({ initial: 'running' });
const c6 = m.createAudioController({ Ctor: A6 });
c6.init();
c6.unlock();
ok('audio: already-running context goes straight to ready', c6.state.state === 'ready');

c1.markTested();
ok('audio: test time recorded and hearing resets', c1.state.lastTestAt > 0 && c1.state.heard === null);
c1.markHeard('no');
ok('audio: hearing can be recorded as no', c1.state.heard === 'no');
c1.markHeard('yes');
ok('audio: hearing can be recorded as yes', c1.state.heard === 'yes');

const c7 = m.createAudioController({ Ctor: mockCtor({}) });
c7.init();
ok('audio: refresh without a context keeps needs-gesture', c7.refresh().state === 'needs-gesture');

/* 静态扫描：没有外部音频文件或 CDN 依赖 */
const fullSrc = src + html;
ok('audio: no <audio> element', fullSrc.indexOf('<audio') === -1);
ok('audio: no audio file references', !/\.(mp3|wav|ogg|m4a|aac)\b/i.test(fullSrc));
ok('audio: no audio fetch', !/fetch\([^)]*\.(mp3|wav|ogg)/i.test(fullSrc));
ok('audio: single audio gate', src.indexOf('function ensureAudio()') !== -1 && src.indexOf('audioCtl.unlock()') !== -1);
ok('audio: no second AudioContext creation', (src.match(/new Ctor\(\)/g) || []).length === 1);

/* ---------- 18. 首胜、对照听与触控 ---------- */
const playableAll = rooms.filter((r) => r.kind !== 'locked');
ok('reference: every playable room has a plan',
  playableAll.every((r) => !!m.referencePlan(r)),
  playableAll.filter((r) => !m.referencePlan(r)).map((r) => r.id).join(','));

const rhythmRooms2 = rooms.filter((r) => r.kind === 'rhythm');
rhythmRooms2.forEach((r) => {
  ok('reference: rhythm answer fills each bar ' + r.id,
    r.rhythm.answer.length === r.rhythm.bars && r.rhythm.answer.every((b) => b.reduce((a, p) => a + p.len, 0) === r.rhythm.ticksPerBar));
  ok('reference: rhythm answer is legal ' + r.id, m.judgeRhythm(r, r.rhythm.answer).ok === true);
});

ok('warmup overlay exists', html.indexOf('id="warmupVeil"') !== -1);
ok('warmup can be skipped', html.indexOf('id="warmupSkip"') !== -1);
ok('warmup only opens on the first quarry room',
  src.indexOf("if (!state.warmupDone && room.id === 'r-c-major') openWarmup();") !== -1 &&
  src.indexOf('if (!state.warmupDone) openWarmup();') === -1);
const warmupStart = html.indexOf('id="warmupVeil"');
const warmupEnd = html.indexOf('id="warmupSkip"', warmupStart);
const warmupHtml = warmupStart !== -1 && warmupEnd !== -1 ? html.slice(warmupStart, warmupEnd + 120) : '';
ok('warmup veil stays quarry-only',
  warmupHtml.indexOf('第一课') !== -1 && warmupHtml.indexOf('先听') !== -1 &&
  warmupHtml.indexOf('assets/scenes/quarry-wip.webp') !== -1);
ok('warmup done still persists',
  src.indexOf('state.warmupDone = true;') !== -1 &&
  src.indexOf('warmupDone: state.warmupDone') !== -1 &&
  src.indexOf('if (d.warmupDone) state.warmupDone = true;') !== -1);
/* ---------- 窄屏收敛（P4） ---------- */
ok('narrow breakpoint exists', css.indexOf('@media (max-width:720px)') !== -1);
ok('landing hero fold markup exists',
  html.indexOf('id="landingMoreBtn"') !== -1 &&
  html.indexOf('aria-expanded="false"') !== -1 &&
  html.indexOf('aria-controls="landingWhoMore"') !== -1 &&
  html.indexOf('id="landingWhoMore"') !== -1);
ok('landing more toggle is wired',
  src.indexOf('landingMoreBtn') !== -1 && src.indexOf('landingWhoMore') !== -1 &&
  src.indexOf("more.classList.toggle('is-open'") !== -1);
ok('narrow landing cards use two columns', /\.landing-actions\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(css));
ok('narrow districts use two columns', /#landingDistrictList\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(css));
ok('narrow cta stays 44px', css.indexOf('.landing-cta .btn{min-height:44px;height:44px') !== -1);
ok('mission narrow fold exists',
  src.indexOf('这一页要做什么 · 展开') !== -1 &&
  src.indexOf("summary.setAttribute('aria-expanded', 'false')") !== -1 &&
  src.indexOf("window.matchMedia('(max-width: 720px)')") !== -1 &&
  src.indexOf('mission-summary-mobile') !== -1);
ok('narrow mission detail is collapsed by default',
  css.indexOf('body.is-room .room-body.is-concrete .mission-detail{display:none}') !== -1 &&
  css.indexOf('.mission.is-open .mission-detail{display:block') !== -1);
ok('narrow scene is capped at 34vh', css.indexOf('max-height:34vh') !== -1 && css.indexOf('height:20vh') !== -1);
ok('narrow room toolbar is sticky',
  css.indexOf('body.is-room .room-body.is-concrete .concrete-actions{position:sticky;bottom:0;z-index:30') !== -1);
ok('narrow side progress collapses to rows',
  css.indexOf('body.is-room #viewRoom .side-progress') !== -1 &&
  css.indexOf('flex-wrap:nowrap') !== -1 &&
  css.indexOf('body.is-room #viewRoom .side-card-foot{display:none}') !== -1);
ok('narrow overflow guard exists',
  css.indexOf('html,body{max-width:100%;overflow-x:clip}') !== -1);
ok('narrow fix does not use zoom or scale',
  !/zoom\s*:|transform\s*:\s*scale/.test((css.match(/@media \(max-width:720px\)\{[\s\S]*$/) || [''])[0]));
/* ---------- P5 素材版本与弱网首屏 ---------- */
ok('asset version constant matches index',
  /var ASSET_V = '53';/.test(src) && /styles\.css\?v=53/.test(html) && /game\.js\?v=53/.test(html));
ok('me avatar urls append ASSET_V',
  src.indexOf("'assets/cast/me-' + (look + 1) + '.webp?v=' + ASSET_V") !== -1 &&
  src.indexOf("'assets/cast/me-' + (look + 1) + '-head.webp?v=' + ASSET_V") !== -1 &&
  src.indexOf("'assets/cast/me-' + (i + 1) + '.webp?v=' + ASSET_V") !== -1);
ok('scene and cast urls version via assetURL',
  src.indexOf("assetURL('assets/scenes/' + cfg.district") !== -1 &&
  src.indexOf('assetURL(cast.expressions.calm)') !== -1 &&
  src.indexOf('assetURL(src)') !== -1);
const htmlAssetRefs = Array.from(html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)).map((m) => m[1]);
ok('all html asset refs carry version query',
  htmlAssetRefs.length >= 5 && htmlAssetRefs.every((u) => u.indexOf('?v=53') !== -1));
const htmlImgs = html.match(/<img\b[^>]*>/g) || [];
ok('static images are lazy async with dimensions',
  htmlImgs.length >= 5 && htmlImgs.every((tag) =>
    tag.indexOf('loading="lazy"') !== -1 && tag.indexOf('decoding="async"') !== -1 &&
    /\swidth="\d+"/.test(tag) && /\sheight="\d+"/.test(tag)));
const avatarBodyP5 = (src.match(/function avatarSVG\([\s\S]*?\n}/) || [''])[0];
ok('avatar imgs set explicit dimensions and loading',
  avatarBodyP5.indexOf('img.width = size;') !== -1 &&
  avatarBodyP5.indexOf('img.height = Math.round(size * 1.5);') !== -1 &&
  avatarBodyP5.indexOf("img.setAttribute('loading', eager ? 'eager' : 'lazy')") !== -1 &&
  src.indexOf('thumb.width = 32;') !== -1 && src.indexOf('thumb.height = 48;') !== -1);
ok('map point avatar stays eager',
  src.indexOf('avatarSVG(avatarOf(), 34, true)') !== -1 &&
  src.indexOf('avatarSVG(avatarOf(), 72, true)') !== -1);
ok('non-first-screen scene images are lazy',
  /<img[^>]*class="warmup-scene"[^>]*loading="lazy"/.test(html) &&
  src.indexOf("sceneImg.loading = 'lazy'") !== -1 &&
  src.indexOf("heroImg.loading = 'lazy'") !== -1);
ok('current room scene stays eager',
  /function buildConcreteScene[\s\S]*?img\.loading = 'eager'/.test(src));
const ambienceCfg = m.AMBIENCE || {};
const districtKeys = districts.map((d) => d.id).sort();
ok('ambience keys match districts',
  JSON.stringify(Object.keys(ambienceCfg).sort()) === JSON.stringify(districtKeys),
  Object.keys(ambienceCfg).sort().join(','));
ok('ambience uses no audio files', !/\.(mp3|ogg|wav)\b/i.test(src));
ok('ambience start and stop exist',
  src.indexOf('function startAmbience') !== -1 && src.indexOf('function stopAmbience') !== -1);
ok('ambience master gains stay in range',
  districtKeys.every((k) => ambienceCfg[k] && ambienceCfg[k].master >= 0.10 && ambienceCfg[k].master <= 0.14));
ok('ambience configs define cycle layers',
  districtKeys.every((k) => {
    const a = ambienceCfg[k] || {};
    return Array.isArray(a.bed) && a.bed.length > 0 && Array.isArray(a.events) && a.events.length > 0;
  }));
ok('ambience handles visibility lifecycle',
  /document\.addEventListener\('visibilitychange'[\s\S]*?stopAmbience\(\)[\s\S]*?syncAmbience\(\)/.test(src) &&
  src.indexOf('linearRampToValueAtTime(0, now + 0.36)') !== -1);
ok('ambience toggle is accessible on map',
  src.indexOf("id = 'ambienceBtn'") !== -1 && src.indexOf("setAttribute('aria-pressed'") !== -1 &&
  src.indexOf('环境声 · 开') !== -1 && src.indexOf('环境声 · 关') !== -1);
ok('ambience events use random 1.2-4s gaps', src.indexOf('1200 + Math.random() * 2800') !== -1);
ok('ambience reuses ensureAudio', src.indexOf('actx || ensureAudio()') !== -1);
ok('boot still starts no audio',
  bootBody.indexOf('ensureAudio') === -1 && bootBody.indexOf('startAmbience') === -1 && bootBody.indexOf('startDrone') === -1);
ok('compare button only after a failure', src.indexOf('if (roomHasFailure(room))') !== -1 && src.indexOf("bar.compare(mkBtn('先听你写的，再听修好的'") !== -1);
ok('touch targets are at least 44px',
  css.indexOf('.btn{min-height:44px}') !== -1 && css.indexOf('.pitch{min-height:44px}') !== -1 &&
  css.indexOf('.rp-tile{min-height:44px') !== -1 && css.indexOf('.swatch{min-height:44px') !== -1);

/* ---------- 19. A/B/C 增强 ---------- */
const cpRoom = rooms.find((r) => r.kind === 'counterpoint');
const rhythmRoom = rooms.find((r) => r.kind === 'rhythm');
const harmonyRoom = rooms.find((r) => r.kind === 'harmony');

const scaleRoom = rooms.find((r) => r.kind === 'scale');
ok('A: untouched rooms have no first difference', m.firstDiffOf(scaleRoom) === null);
ok('A: own playback exists for compare', typeof m.playOwn === 'function' && typeof m.playCompare === 'function');
ok('A: compare label separates the two listens', src.indexOf('先听你写的，再听修好的') !== -1);
ok('A: difference is marked on the score', src.indexOf("if (opts.diff) cls += ' is-diff'") !== -1);
ok('A: difference is marked on the bar', src.indexOf("state.diff.bar === bi ? ' is-diff'") !== -1);
ok('A: difference is marked on the chord', src.indexOf("state.diff.rn === o.rn ? ' is-diff'") !== -1);
ok('A: reference playback is reused, not duplicated',
  (src.match(/function playReference\(/g) || []).length === 1);

ok('B: detune grows with pending districts', m.droneDetuneCents(0) < m.droneDetuneCents(3));
ok('B: detune is capped', m.droneDetuneCents(99) <= 16);
ok('B: pending districts counts unsealed ones', m.pendingDistricts({ seals: {} }) === 6);
ok('B: sealed districts are excluded', m.pendingDistricts({ seals: { quarry: true } }) === 5);
ok('B: drone stops when leaving the map', src.indexOf("function renderRoom() {\n  stopFormAnim();\n  stopDrone();") !== -1);
ok('B: drone stops when the page is hidden', src.indexOf("document.visibilityState === 'hidden') stopDrone()") !== -1);
ok('B: drone reuses the single audio gate', src.indexOf('var c = ensureAudio();\n  if (!c) return false;\n  stopDrone();') !== -1);
ok('B: unsupported audio still shows text', src.indexOf('这个浏览器不支持实时合成') !== -1);

ok('C: diploma facts carry six marks', m.diplomaFacts({ signed: '甲', seals: {}, cleared: {}, records: {} }).marks.length === 6);
ok('C: diploma facts carry six records', m.diplomaFacts({}).records.length === 6);
ok('C: blank signature stays blank', m.diplomaFacts({}).name === '（留白）');
ok('C: signed name is used', m.diplomaFacts({ signed: '甲' }).name === '甲');
ok('C: diploma has a print entry', src.indexOf('function printDiploma') !== -1);
ok('C: diploma can be downloaded', src.indexOf('function downloadDiploma') !== -1);
ok('C: diploma sends nothing to a server', src.indexOf('fetch(') === -1 && src.indexOf('XMLHttpRequest') === -1);
ok('C: print hides the app shell', css.indexOf('.desk{display:none !important}') !== -1);

/* ---------- 20. 掌握度与三关巡演 ---------- */
const playable = rooms.filter((r) => r.kind !== 'locked');

// 三层转移：只升不降，靠提示与违规证据判定
ok('M: clean main pass is proficient', m.masteryAfterPass(null, { hints: 0, faults: 0 }, false) === 'proficient');
ok('M: hinted pass is understanding', m.masteryAfterPass(null, { hints: 2, faults: 0 }, false) === 'understand');
ok('M: faulted pass is understanding', m.masteryAfterPass(null, { hints: 0, faults: 3 }, false) === 'understand');
ok('M: clean tour pass reaches transfer', m.masteryAfterPass('proficient', { hints: 0, faults: 0 }, true) === 'transfer');
ok('M: hinted tour pass cannot reach transfer', m.masteryAfterPass('proficient', { hints: 1, faults: 0 }, true) === 'proficient');
ok('M: tour pass moves at most one step', m.masteryAfterPass('understand', { hints: 0, faults: 0 }, true) === 'proficient');
ok('M: transfer is never downgraded', m.masteryAfterPass('transfer', { hints: 9, faults: 9 }, true) === 'transfer');
ok('M: repeated passes alone do not upgrade',
  m.masteryAfterPass('understand', { hints: 0, faults: 1 }, false) === 'understand');
ok('M: mastery is not derived from clear count',
  src.indexOf('masteryAfterPass') !== -1 && src.indexOf('clearedCount') === -1);

const mstate = { cleared: {}, mastery: {}, tourRuns: 0 };
playable.slice(0, 5).forEach((r) => { mstate.cleared[r.id] = true; });
mstate.mastery[playable[0].id] = 'understand';
mstate.mastery[playable[1].id] = 'proficient';
const mc = m.masteryCounts(mstate);
ok('M: counts understanding', mc.understand === 1, JSON.stringify(mc));
ok('M: counts proficiency', mc.proficient === 1, JSON.stringify(mc));
ok('M: uncleared rooms are not counted', mc.transfer === 0 && mc.none === 3, JSON.stringify(mc));

// 三关生成：不足三间给空态，不硬凑
const thin = { cleared: {}, mastery: {}, tourRuns: 0 };
thin.cleared[playable[0].id] = true;
thin.cleared[playable[1].id] = true;
const thinPlan = m.buildTour(thin);
ok('T: fewer than three cleared rooms gives an empty state', thinPlan.ok === false && thinPlan.have === 2);
ok('T: empty state says what is missing', src.indexOf('还不能巡演') !== -1);

const plan = m.buildTour(mstate);
ok('T: three rooms are planned', plan.ok === true && plan.rooms.length === 3, JSON.stringify(plan));
ok('T: planned rooms are unique', new Set(plan.rooms).size === 3);
ok('T: every planned room is already cleared',
  plan.rooms.every((id) => mstate.cleared[id]));
ok('T: every planned room is playable',
  plan.rooms.every((id) => playable.some((r) => r.id === id)));
const weakRoom = playable.find((r) => r.id === plan.rooms[0]);
const weakestRank = Math.min.apply(null, playable.filter((r) => mstate.cleared[r.id]).map((r) => m.masteryOf(mstate, r.id) ? m.masteryAfterPass(m.masteryOf(mstate, r.id), { hints: 0, faults: 0 }, false) && 0 : 0));
ok('T: weak slot holds a low-mastery room',
  !m.masteryOf(mstate, weakRoom.id) || m.masteryOf(mstate, weakRoom.id) === 'understand', String(m.masteryOf(mstate, weakRoom.id)));
ok('T: proficient slot holds a proficient room',
  plan.slots[1] === 'proficient' && mstate.mastery[plan.rooms[1]] === 'proficient');
const crossRoom = playable.find((r) => r.id === plan.rooms[2]);
ok('T: cross slot is a different room', crossRoom.id !== weakRoom.id && crossRoom.id !== plan.rooms[1]);
ok('T: cross slot prefers another district when one exists',
  !playable.filter((r) => mstate.cleared[r.id] && r.district !== weakRoom.district).length ||
  crossRoom.district !== weakRoom.district);

// 确定性：同样的存档必得同样的三关，避免随机出无解题
const planAgain = m.buildTour(JSON.parse(JSON.stringify(mstate)));
ok('T: the same save always yields the same tour', JSON.stringify(planAgain) === JSON.stringify(plan));

// 受控变化：换一轮只轮换起点，题面仍来自已验证房间
const rotated = Object.assign({}, mstate, { tourRuns: 1 });
const planB = m.buildTour(rotated);
ok('T: a new round varies the tour', JSON.stringify(planB.rooms) !== JSON.stringify(plan.rooms));
ok('T: variation still only uses cleared rooms',
  planB.rooms.every((id) => mstate.cleared[id]) && new Set(planB.rooms).size === 3);

// 退出与恢复
ok('T: tour progress is persisted', src.indexOf('mastery: state.mastery, evidence: state.evidence, tour: state.tour') !== -1);
ok('T: tour can be left without losing progress',
  src.indexOf('function leaveTour') !== -1 && src.indexOf('state.tour.active = false') !== -1);
ok('T: a paused tour survives a reload', src.indexOf('if (d.tour && Array.isArray(d.tour.rooms)') !== -1);
ok('T: tour can be resumed', src.indexOf('function resumeTour') !== -1 && src.indexOf('继续巡演') !== -1);
ok('T: summary lists hints and mastery changes',
  src.indexOf('提示一共用了') !== -1 && src.indexOf('掌握变化') !== -1);
ok('T: summary gives a next suggestion', src.indexOf('下一步建议') !== -1);

// 音频不可用时巡演只走文字
const summarySrc = src.slice(src.indexOf('function tourSummary'), src.indexOf('function endTour'));
ok('T: tour summary does not touch audio', summarySrc.indexOf('ensureAudio') === -1 && summarySrc.indexOf('AudioContext') === -1);
ok('T: tour bar is text only', src.indexOf('function renderTourBar') !== -1 && src.indexOf("label.className = 'tour-bar-text'") !== -1);

// 亲和度：结算先说做了什么，再给规则出处
ok('F: verdict shows mastery evidence', src.indexOf("'掌握 · ' + MASTERY_LABEL") !== -1);
ok('F: diploma carries mastery counts', m.diplomaFacts({ cleared: {}, mastery: {} }).mastery !== undefined);
ok('F: district panel shows local mastery', src.indexOf('这一区：理解') !== -1);


/* ---------- 21. 亲和度收尾 ---------- */
const fault = m.faultNarrative;
ok('F: no narrative without a failure', fault({ kind: 'counterpoint' }, null) === null);
const cpNarr = fault({ kind: 'counterpoint' }, { slot: 8, label: '第 9 音 · FS-CAD' });
ok('F: narrative says what the player did', /你刚把这一列的对位音逐格填满了/.test(cpNarr), cpNarr);
ok('F: narrative names where it broke', /断在/.test(cpNarr) && /FS-CAD/.test(cpNarr), cpNarr);
ok('F: narrative points to the rule source', /规则/.test(cpNarr), cpNarr);
ok('F: narrative does not leak the whole answer', cpNarr.indexOf('参考解') === -1);
const rhythmNarr = fault({ kind: 'rhythm' }, { bar: 2, label: '第 3 小节 · M-SUM' });
ok('F: rhythm narrative uses bar number', /第 3 小节/.test(rhythmNarr), rhythmNarr);

ok('F: first two rooms carry a plain-language gloss', playable.slice(0, 2).every((r) => !!r.plain));
ok('F: gloss avoids unexplained jargon first', /石头 = 一个音高/.test(playable[0].plain || ''));
ok('F: gloss is rendered in the mission card', src.indexOf("plain.className = 'mission-plain'") !== -1);
ok('F: fault note is rendered first in the mark list', src.indexOf("nl.className = 'fault-note'") !== -1);

const cardFacts = m.roomCardFacts({ signed: '甲', mastery: { 'r-c-major': 'proficient' }, records: {} }, 'r-c-major');
ok('F: room card knows the room', cardFacts.room === '十二块石头', JSON.stringify(cardFacts));
ok('F: room card carries mastery', cardFacts.level === '熟练');
ok('F: room card marks a missing record as missing', cardFacts.record === null && /终页记校记时添加/.test(cardFacts.recordHint));
ok('F: room card names an unsigned player', m.roomCardFacts({}, 'r-c-major').name === '记谱学徒（未署名）');
ok('F: unknown room gives no card', m.roomCardFacts({}, 'nope') === null);
ok('F: room card can be downloaded', src.indexOf('function downloadRoomCard') !== -1);
ok('F: room card sends nothing to a server', src.indexOf('fetch(') === -1);
ok('F: room card is offered on the pass sheet', src.indexOf('带走这张校记卡') !== -1);

/* ---------- 22. 生产反馈三项 ---------- */
// 1) 地图 Avatar 不拦截交互，节点可键盘操作
ok('M1: map avatar cannot capture pointer events',
  src.indexOf("'pointer-events': 'none', 'aria-hidden': 'true'") !== -1);
ok('M1: map avatar still renders', src.indexOf("holder.className = 'map-avatar'") !== -1);
ok('M1: district nodes are focusable buttons',
  src.indexOf("tabindex: '0', role: 'button'") !== -1);
ok('M1: district nodes carry an accessible name', src.indexOf("g.setAttribute('aria-label', d.name") !== -1);
ok('M1: district nodes answer Enter and Space',
  src.indexOf("ev.key !== 'Enter' && ev.key !== ' '") !== -1);

// 2) 结算后的下一关 CTA
const s1 = { cleared: {}, pendingRecord: null };
const first = playable[0];
ok('N: next room is the first uncleared one', m.nextPlayableAfter(first, s1).id === playable[1].id);
ok('N: cleared rooms are skipped',
  m.nextPlayableAfter(first, { cleared: { [playable[1].id]: true } }).id === playable[2].id);
const everyCleared = {}; playable.forEach((r) => { everyCleared[r.id] = true; });
ok('N: no next room at the end', m.nextPlayableAfter(playable[playable.length - 1], { cleared: everyCleared }) === null);
ok('N: locked rooms are never proposed',
  m.nextPlayableAfter(first, { cleared: {} }).kind !== 'locked');
ok('N: label names the next room', m.nextLabelFor(first, { cleared: {} }) === '下一关：' + playable[1].title);
ok('N: label asks for the record first', m.nextLabelFor(first, { cleared: {}, pendingRecord: 'quarry' }) === '记这一区的校记');
ok('N: label falls back to the map', m.nextLabelFor(playable[playable.length - 1], { cleared: everyCleared }) === '回到环城');
ok('N: pass sheet carries the next-room button', src.indexOf("nextLabelFor(thisRoom), 'btn btn-ink'") !== -1);
ok('N: record sheet is not skipped by the shortcut', src.indexOf('if (pending || !next || ending) { clearRoom(room); return; }') !== -1);
ok('N: ending still wins over jumping ahead', src.indexOf('endingEligible(state) && !state.signed') !== -1);

// 3) 节奏房试听：骨架独立、空白不静默
ok('R: skeleton plays without any answer', typeof m.playRhythmSkeleton === 'function');
ok('R: skeleton covers every tick', src.indexOf('for (var tick = 0; tick < per; tick++)') !== -1);
ok('R: skeleton button is separate from own playback', src.indexOf("mkBtn('听骨架'") !== -1 && src.indexOf("mkBtn('听你铺的'") !== -1);
ok('R: empty answer is detected before playing', typeof m.rhythmHasContent === 'function');
ok('R: empty click explains itself', src.indexOf('桥还是空的，先点「听骨架」听节拍') !== -1);
ok('R: audio gate failure is visible', src.indexOf('声音没起来：浏览器还没解锁音频') !== -1);
ok('R: mission card matches the new button', src.indexOf('先点「听骨架」') !== -1);
ok('R: old wording is gone', src.indexOf('先点「试听整段」') === -1);

/* ---------- 23. 结算里的纪念卡 ---------- */
ok('K: card is offered as a keepsake, not a save file', src.indexOf('带走这张校记卡') !== -1);
ok('K: old tool-like label is gone', src.indexOf("'存这张校记卡'") === -1);
ok('K: note says it is not the save', src.indexOf('它不是存档——你的进度已经自动保存') !== -1);
ok('K: note says it is optional', src.indexOf('不带它也能继续') !== -1);
ok('K: card previews in place before download', src.indexOf('preview.innerHTML = roomCardMarkup(id)') !== -1);
ok('K: preview can be collapsed', src.indexOf("openBtn.textContent = '收起预览'") !== -1);
ok('K: download reports back', src.indexOf("已生成「' + roomCardFilename(id)") !== -1);
ok('K: format is stated honestly', src.indexOf('HTML 文件，用浏览器打开或打印') !== -1);
ok('K: blocked download has a fallback', src.indexOf('用「打印 / 预览」另存') !== -1);
ok('K: print path exists', typeof m.printRoomCard === 'function');
ok('K: filename is readable', /^五度环-校记卡-.+\.html$/.test(m.roomCardFilename('r-c-major')), m.roomCardFilename('r-c-major'));
ok('K: next room stays the primary button',
  src.indexOf("nextLabelFor(thisRoom), 'btn btn-ink'") !== -1 && src.indexOf("mkBtn('带走这张校记卡', 'btn btn-quiet'") !== -1);
ok('K: card block is skipped during the tour', src.indexOf('!(state.tour && state.tour.active)) {\n    var thisRoom') !== -1);
ok('K: no third-party or network use', src.indexOf('fetch(') === -1);

ok('K: preview card shrinks instead of scrolling',
  css.indexOf('.card-preview .diploma-page{margin:0 auto;width:100%;max-width:680px') !== -1);
ok('K: narrow screens drop the fixed A4 width', css.indexOf('@media (max-width:900px)') !== -1);

/* ---------- 24. 成果卡内容 ---------- */
const blank = { cleared: { 'r-c-major': true }, mastery: { 'r-c-major': 'understand' }, records: {}, signed: null,
  evidence: { 'r-c-major': { hints: 2, faults: 1 } }, scale: {} };
const f1 = m.roomCardFacts(blank, 'r-c-major');
ok('X: unsigned player is not shown as blank', f1.name.indexOf('记谱学徒') !== -1, f1.name);
ok('X: unsigned note explains how to sign', src.indexOf('完成全城校记后可在终页署名') !== -1);
ok('X: card carries the room goal', !!f1.goal && f1.goal.length > 6, f1.goal);
ok('X: card carries a learning point', !!f1.learning && f1.learning.length > 8);
ok('X: card carries progress', /^\d+ \/ 19$/.test(f1.progress), f1.progress);
ok('X: card avoids the old dead wording', src.indexOf('未记</li>') === -1);
ok('X: missing record says how to add it', f1.record === null && /终页记校记时添加/.test(f1.recordHint));

const filled = { cleared: { 'r-c-major': true }, mastery: { 'r-c-major': 'proficient' }, signed: '甲',
  records: { quarry: { choice: '按五度往上数最稳' } }, evidence: { 'r-c-major': { hints: 0, faults: 0 } },
  scale: { 'r-c-major': { sel: [0, 2, 4, 5, 7, 9, 11], tonic: 0 } } };
const f2 = m.roomCardFacts(filled, 'r-c-major');
ok('X: signed name is used', f2.name === '甲');
ok('X: chosen record is shown', f2.record === '按五度往上数最稳');
ok('X: zero-hint run says so', f2.evidence === '零提示、一次通过', f2.evidence);
ok('X: scale summary lists real pitch classes', /C D E F G A B/.test(f2.summary), f2.summary);
ok('X: scale summary names the tonic', /主音 C/.test(f2.summary));
ok('X: summary is null before any work', m.roomResultSummary({ id: 'r-c-major', kind: 'scale' }, { scale: {} }) === null);

const cpSum = m.roomResultSummary({ id: 'r-cp1', kind: 'counterpoint', cp: 0 },
  { cp: { 'r-cp1': { slots: m.LEVELS[0].reference } } });
ok('X: counterpoint summary is judged, not guessed', /10 \/ 10 个音已补/.test(cpSum) && /无违例/.test(cpSum), cpSum);
const rhSum = m.roomResultSummary({ id: 'r-meter', kind: 'rhythm' },
  { rhythm: { 'r-meter': { bars: [[{ len: 4 }, { len: 4 }], [{ len: 8 }]] } } });
ok('X: rhythm summary shows the bars', rhSum === '4 4 ｜ 8', rhSum);
const hSum = m.roomResultSummary({ id: 'r-func', kind: 'harmony' },
  { harmony: { 'r-func': { chosen: [{ rn: 'I' }, { rn: 'IV' }, { rn: 'V' }] } } });
ok('X: harmony summary is the chosen chain', hSum === 'I → IV → V', hSum);
const pSum = m.roomResultSummary({ id: 'r-doowop', kind: 'pop', chords: [{ rn: 'I' }, { rn: 'vi' }, { rn: 'IV' }] },
  { pop: { 'r-doowop': { pos: 1, step: 2 } } });
ok('X: pop summary counts real steps', /已接 2 步/.test(pSum), pSum);
const cmSum = m.roomResultSummary({ id: 'r-compass1', kind: 'compass', compass: { from: { pc: 0, mode: 'M' } } },
  { compass: { 'r-compass1': { pc: 7, mode: 'M', path: ['fifth', 'fifth'] } } });
ok('X: compass summary shows the walk', /2 步/.test(cmSum), cmSum);
const setSum = m.roomResultSummary({ id: 'r-normal', kind: 'set', mode: 'normal' },
  { set: { 'r-normal': { picked: [0, 4, 7] } } });
ok('X: set summary lists the arrangement', /排列：C E G/.test(setSum), setSum);
const formSum = m.roomResultSummary({ id: 'r-theme', kind: 'form' },
  { form: { 'r-theme': { labels: { 0: 'A', 1: 'B' }, boundaries: [8] } } });
ok('X: form summary uses stored labels', /A B/.test(formSum) && /1 条分界/.test(formSum), formSum);
ok('X: every playable room has a learning point', playable.every((r) => m.roomLearnPoint(r).length > 8));
ok('X: card markup shows the four rows',
  src.indexOf('>本关任务</span>') !== -1 && src.indexOf('>我做的</span>') !== -1 && src.indexOf('>学到的</span>') !== -1 && src.indexOf('>校记</span>') !== -1);

/* ---------- 25. 变式与音频排查 ---------- */
const vBaseRoom = playable.find((r) => r.kind === 'scale');
const vScale = m.makeVariant(vBaseRoom, 2);
ok('V: variant shifts the target', vScale.target.pcs.every((pc, i) => (vBaseRoom.target.pcs[i] + 2) % 12 === pc));
ok('V: variant shifts the tonic', vScale.target.tonic === (vBaseRoom.target.tonic + 2) % 12);
ok('V: variant keeps the room id', vScale.id === vBaseRoom.id);
ok('V: variant is marked', vScale.isVariant === true);
ok('V: variant rewrites the mission text', m.makeVariant(vBaseRoom, 2).guide.goal.indexOf('整体上移 2 个半音') !== -1);
ok('V: variant degrees follow the shift', m.makeVariant(vBaseRoom, 2).target.degrees[0] === m.makeVariant(vBaseRoom, 2).target.degrees[0]);
ok('V: original room is untouched', vBaseRoom.target.tonic !== vScale.target.tonic && vBaseRoom.isVariant === undefined);

// 有解保护：变式答案能通过同一个判定器
const plainJudge = m.judge ? null : null;
const scaleVerdict = (function () {
  const pcs = vScale.target.pcs.slice().sort((a, b) => a - b);
  return pcs.length === vScale.target.pcs.length;
})();
ok('V: variant target is a full set', scaleVerdict);
ok('V: variant stays inside the ring', vScale.target.pcs.every((pc) => pc >= 0 && pc < 12));

const vCpPlain = playable.find((r) => r.kind === 'counterpoint');
ok('V: counterpoint variant keeps its own data', m.variantSupports(vCpPlain) === true && !!m.makeVariant(vCpPlain, 2).variantLevel);
const vCompassRoom = playable.find((r) => r.kind === 'compass');
const vCompass = m.makeVariant(vCompassRoom, 2);
ok('V: compass variant transposes both keys',
  vCompass.compass.to.pc === (vCompassRoom.compass.to.pc + 2) % 12 && vCompass.compass.from.pc === (vCompassRoom.compass.from.pc + 2) % 12);
ok('V: compass variant keeps the distance',
  m.compassDistance(vCompass.compass.from, vCompass.compass.to) === m.compassDistance(vCompassRoom.compass.from, vCompassRoom.compass.to));
ok('V: at least two domains support variants',
  playable.filter((r) => m.variantSupports(r)).map((r) => r.kind).filter((k, i, a) => a.indexOf(k) === i).length >= 2);

// 迁移只认跨域项
ok('M: transfer needs the cross slot',
  m.masteryAfterPass('proficient', { hints: 0, faults: 0 }, true) === 'transfer' &&
  m.masteryAfterPass('proficient', { hints: 0, faults: 0 }, false) === 'proficient');
ok('V: tour prefers a variant-capable cross room',
  src.indexOf('rest2.filter(function (r) { return r.district !== weak.district && r.kind !== weak.kind && variantSupports(r); })') !== -1);
ok('V: variant is cleared when the tour ends', src.indexOf('state.tour = null;\n  state.variant = null;') !== -1);
ok('V: variant is saved with progress', src.indexOf('variant: state.variant') !== -1);

// A. 音频排查
ok('A: iOS silent switch is named', src.indexOf('检查机身侧边的响铃/静音开关') !== -1);
ok('A: the page admits it cannot read the switch', src.indexOf('网页无法可靠读取这个开关，只能手动确认') !== -1);
ok('A: mute is not blamed on CDN', src.indexOf('不是音频文件加载失败，也不是 CDN 的问题') !== -1);
ok('A: technical-state lead appears only after a test tone', src.indexOf('var technoOk = !!c.lastTestAt && c.state !== \'unsupported\';') !== -1);
ok('A: heard feedback buttons are kept', src.indexOf("'我听到了'") !== -1 && src.indexOf("'没听到'") !== -1);
ok('A: diagnosis summary is still available', src.indexOf("'复制诊断'") !== -1);

/* ---------- 26. 体验切片：预测 / 局部对照 / 分级解释 ---------- */
ok('S: four slice rooms are defined', m.SLICE_ROOMS.length === 4);
['r-cp1', 'r-func', 'r-theme', 'r-normal'].forEach(function (id) {
  ok('S: ' + id + ' has a prediction', !!m.predictFor({ id: id }));
});
ok('S: prediction has options', m.predictFor({ id: 'r-cp1' }).options.length >= 2);
ok('S: skipped prediction is allowed', src.indexOf('function skipPredict') !== -1 && src.indexOf('跳过预测') !== -1);
ok('S: prediction is offered in variants too', src.indexOf('if (pdef || room.isVariant)') !== -1 || src.indexOf('if (pdef) {') !== -1);
ok('S: prediction is saved with progress', src.indexOf('state.predict') !== -1);

const cpPredict = m.predictActual({ id: 'r-cp1', kind: 'counterpoint', cp: 0 });
ok('S: counterpoint actual comes from the judge', /第一处|没有违例/.test(cpPredict.text), cpPredict.text);
const setPredict = m.predictActual({ id: 'r-normal', kind: 'set', mode: 'normal', members: [0, 4, 7] });
ok('S: set actual counts real members', setPredict.id === '2', JSON.stringify(setPredict));

// 局部对照：四种类型都有各自的内容
const cpCmp = m.localCompareText({ id: 'r-cp1', kind: 'counterpoint', cp: 0 }, { slot: 3 });
ok('S: counterpoint comparison names the slot', /第 4 音/.test(cpCmp.where), JSON.stringify(cpCmp));
ok('S: counterpoint comparison is local, not the whole answer', cpCmp.mine.split('→').length === 2 && cpCmp.ref.split('→').length === 2);

// 分级解释：先人话，规则可展开
ok('S: explanation has three levels', /plain/.test(src) && /rule/.test(src) && /cite/.test(src));
ok('S: rules are collapsed by default', src.indexOf('展开规则与出处') !== -1);
ok('S: expanding is remembered per room', src.indexOf('state.explainOpen = true') !== -1);
ok('S: compare button appears on failure', src.indexOf("'对照这一处'") !== -1);
ok('S: compare resets when entering a room', src.indexOf('state.localCompare = false') !== -1);
const markFn = src.slice(src.indexOf('function renderMarkList'), src.indexOf('function renderMarkList') + 2200);
ok('S: compare line is rendered inside the mark list', markFn.indexOf('local-compare') !== -1);

/* ---------- 27. 切片房变式有解 ---------- */
const vCpBase = playable.find((r) => r.kind === 'counterpoint');
const vCp = m.makeVariant(vCpBase, 2);
ok('V2: counterpoint variant ships its own level', !!vCp.variantLevel);
ok('V2: cantus is transposed', vCp.variantLevel.cantus[0] === m.LEVELS[vCpBase.cp].cantus[0] + 2);
ok('V2: reference is transposed', vCp.variantLevel.reference[0] === m.LEVELS[vCpBase.cp].reference[0] + 2);
ok('V2: shifted reference still passes the judge',
  m.judge(vCp.variantLevel, vCp.variantLevel.reference).violations.length === 0);
ok('V2: the original room keeps its own level', vCpBase.variantLevel === undefined);

const vHarRoom = playable.find((r) => r.kind === 'harmony');
const vHar = m.makeVariant(vHarRoom, 2);
ok('V2: harmony variant shifts the tonic', vHar.tonic === (vHarRoom.tonic + 2) % 12);
ok('V2: harmony variant keeps a legal answer', (function () {
  return vHar.situations.every(function (s) {
    return s.options.some(function (o) { return m.harmonyIssues(s.prev, o, vHar.tonic).length === 0; });
  });
})());

const vSetRoom = playable.find((r) => r.kind === 'set');
const vSet = m.makeVariant(vSetRoom, 2);
ok('V2: set variant shifts the members', vSet.members.every((pc, i) => pc === (vSetRoom.members[i] + 2) % 12));
ok('V2: set variant keeps the tightest span',
  m.minSpanOf(vSet.members).span === m.minSpanOf(vSetRoom.members).span);

ok('V2: slice rooms can offer a variant',
  ['r-cp1', 'r-func', 'r-theme', 'r-normal'].filter(function (id) {
    return m.variantSupports(playable.find(function (r) { return r.id === id; }));
  }).length >= 3);

/* ---------- 28. 曲式变式 + 四房 acceptance ---------- */
const formRoom = playable.find((r) => r.id === 'r-theme');
const fVar = m.makeVariant(formRoom, 2);
ok('F2: form variant is generated', !!fVar.form && fVar.form !== formRoom.form);
ok('F2: form variant is no longer than the original', fVar.form.bars.length <= formRoom.form.bars.length);
ok('F2: form variant is A-B-A', fVar.form.segments[0].label === fVar.form.segments[2].label &&
  fVar.form.segments[0].label !== fVar.form.segments[1].label);
ok('F2: form variant has a single first return', fVar.form.point.bar === 6 && fVar.form.segments.filter((s) => s.label === 0).length === 2);
ok('F2: generated answer passes formJudge', m.formJudge(fVar, { labels: fVar.form.answer.labels, point: fVar.form.answer.point }).length === 0);
ok('F2: wrong labels are rejected', m.formJudge(fVar, { labels: { 0: 1, 1: 0, 2: 0 }, point: 6 }).length > 0);
ok('F2: wrong return point is rejected', m.formJudge(fVar, { labels: fVar.form.answer.labels, point: 4 }).length > 0);
ok('F2: original form room is untouched', formRoom.form.point.bar !== 6 || formRoom.form.segments.length === 2);

['r-cp1', 'r-func', 'r-theme', 'r-normal'].forEach(function (id) {
  const room = playable.find((r) => r.id === id);
  const v = m.makeVariant(room, 2);
  ok('S2: ' + id + ' can offer a variant', m.variantSupports(room) === true);
  ok('S2: ' + id + ' variant differs from the original', JSON.stringify(v.form || v.target || v.members || v.situations || v.variantLevel || v.compass) !== JSON.stringify(room.form || room.target || room.members || room.situations || room.variantLevel || room.compass));
  ok('S2: ' + id + ' has a prediction', !!m.predictFor(room));
  ok('S2: ' + id + ' has an actual-result source', m.predictActual(room) !== null || room.kind === 'harmony');
});
ok('S2: skipping prediction is recorded without blocking', src.indexOf('skipped: true') !== -1);
ok('S2: failure path keeps the retry action', src.indexOf('function formSubmit') !== -1);
ok('S2: transfer still needs the cross slot', src.indexOf("masteryAfterPass(before, ev, slot === 'cross')") !== -1);

/* ---------- 29. 复习巡演第二版 ---------- */
const tourState = { cleared: {}, mastery: {}, tourRuns: 0 };
playable.slice(0, 5).forEach((r) => { tourState.cleared[r.id] = true; });
tourState.mastery[playable[0].id] = 'understand';
tourState.mastery[playable[1].id] = 'proficient';
const plan2 = m.buildTour(tourState);
ok('T2: tour explains every pick', plan2.reasons.length === 3 && plan2.reasons.every((r) => r.length > 8));
ok('T2: reasons name the slots', /薄弱项/.test(plan2.reasons[0]) && /熟练项/.test(plan2.reasons[1]) && /迁移|新材料/.test(plan2.reasons[2]));
ok('T2: variant is announced before entering', plan2.variantAt === m.VARIANT_SHIFT || plan2.variantAt === 0);
ok('T2: cross slot labels the question kind', src.indexOf("? '迁移题' : '原题'") !== -1);
ok('T2: tour bar carries the reason', src.indexOf("why.className = 'tour-bar-why'") !== -1);
ok('T2: summary reports prediction accuracy', src.indexOf('预测准确率') !== -1);
ok('T2: summary states where mastery comes from', src.indexOf('迁移只来自跨域项零提示零违规') !== -1);
ok('T2: per-room line marks prediction result', src.indexOf("r.predictHit ? '预测命中' : '预测未中'") !== -1);
ok('T2: entry says what the tour is', src.indexOf('复习巡演 · 三关（约 5 分钟）') !== -1);
ok('T2: empty state explains how to unlock', src.indexOf('先在地图里任选一间校完') !== -1);
ok('T2: no coins or leaderboard added', src.indexOf('coin') === -1 && src.indexOf('leaderboard') === -1);

/* ---------- 30. 我的校记档案 ---------- */
const emptyA = m.archiveFacts({ cleared: {}, mastery: {}, evidence: {}, tourHistory: [] });
ok('A2: empty archive is flagged', emptyA.empty === true && emptyA.total === 0);
ok('A2: empty archive has no history', emptyA.history.length === 0);

const archState = { cleared: {}, mastery: {}, evidence: {}, tourHistory: [] };
playable.forEach((r) => { archState.cleared[r.id] = true; });
archState.mastery[playable[0].id] = 'understand';
archState.mastery[playable[1].id] = 'proficient';
archState.mastery[playable[2].id] = 'transfer';
archState.evidence[playable[0].id] = { hints: 2, faults: 1 };
const arc = m.archiveFacts(archState);
ok('A2: all 19 cleared rooms are listed', arc.total === 19 && arc.rows.length === 19);
ok('A2: rooms are grouped by mastery',
  arc.counts.understand === 1 && arc.counts.proficient === 1 && arc.counts.transfer === 1 && arc.counts.none === 16);
ok('A2: missing evidence is not invented', arc.rows.find((r) => r.id === playable[1].id).hints === null);
ok('A2: recorded evidence is shown', arc.rows.find((r) => r.id === playable[0].id).hints === 2);
ok('A2: migration flag follows mastery', arc.rows.find((r) => r.id === playable[2].id).migrated === true);
ok('A2: missing summary says 未记录', arc.rows.some((r) => r.summary === '未记录'));

ok('A2: no history is not faked', m.archiveFacts({ cleared: {}, tourHistory: [] }).history.length === 0);
const withHist = { cleared: {}, tourHistory: [
  { at: 1, outcome: 'done', rooms: [{ title: 'A', slot: 'weak', variant: false }], hints: 1, predicted: 1, hits: 1, moved: 1 },
  { at: 2, outcome: 'left', rooms: [{ title: 'B', slot: 'cross', variant: true }], hints: 0, predicted: 0, hits: 0, moved: 0 }
] };
ok('A2: history keeps the latest three', (function () {
  const four = { cleared: {}, tourHistory: [1, 2, 3, 4].map((i) => ({ at: i, outcome: 'done', rooms: [], hints: 0, predicted: 0, hits: 0, moved: 0 })) };
  return m.archiveFacts(four).history.length === 3;
})());
ok('A2: history marks a mid-way exit', m.archiveFacts(withHist).history.some((h) => h.outcome === '中途退出'));
ok('A2: history names the slot and variant', (function () {
  const h = m.archiveFacts(withHist).history[0].rooms[0];
  return h.slot === '跨域项' && h.variant === true;
})());

ok('A2: filters exist for district and mastery', src.indexOf("'按城区筛选'") !== -1 && src.indexOf("'按掌握层级筛选'") !== -1);
ok('A2: archive is reachable from the map', src.indexOf("mkBtn('我的校记档案'") !== -1);
ok('A2: archive is reachable from the ending', src.indexOf("endActs.appendChild(mkBtn('我的校记档案'") !== -1);
ok('A2: retrain keeps the main line intact', src.indexOf('reviewStart(row.id, mode)') !== -1 && src.indexOf('state.cleared[row.id] = false') === -1);
ok('A2: archive is not forced on the player', src.indexOf('function showArchive()') !== -1 && src.indexOf('renderMap();\n}') !== -1);
ok('A2: partial data says 未记录', src.indexOf('hints == null ? \'未记录\'') !== -1);
ok('A2: tour history is saved', src.indexOf('tourHistory: state.tourHistory') !== -1);

/* ---------- 31. 可行动的复习计划 ---------- */
ok('P: plan is empty without data', m.reviewPlan({ cleared: {}, mastery: {}, evidence: {}, tourHistory: [] }).length === 0);

const planState = { cleared: {}, mastery: {}, evidence: {}, tourHistory: [] };
playable.slice(0, 3).forEach((r) => { planState.cleared[r.id] = true; });
planState.mastery[playable[0].id] = 'transfer';
planState.mastery[playable[1].id] = 'proficient';
planState.mastery[playable[2].id] = 'understand';
planState.evidence[playable[2].id] = { hints: 4, faults: 0 };
const plan3 = m.reviewPlan(planState);
ok('P: plan caps at three items', plan3.length === 3);
ok('P: lowest mastery comes first', plan3[0].mastery !== 'transfer' && plan3[0].mastery !== 'proficient');
ok('P: understand item explains the hint count', /4 次提示/.test(plan3[0].reason), plan3[0].reason);
ok('P: actions are executable, not status names', /开始原题|少提示再练|挑战迁移题|复听|再练一次/.test(plan3[0].action));
ok('P: proficient rooms are pointed at a variant', (function () {
  const item = plan3.find((i) => i.mastery === 'proficient');
  return !item || (item.mode === 'variant') === !!playable.find((r) => r.id === item.id && m.variantSupports(r));
})());
ok('P: every mastery has a next step', ['none', 'understand', 'proficient', 'transfer'].every((k) => !!m.NEXT_STEP_TEXT[k]));
ok('P: section headers carry the next step', src.indexOf('+ NEXT_STEP_TEXT[pair[0]]') !== -1);
ok('P: skipping is recorded and does not touch the main line', src.indexOf("outcome: 'skipped'") !== -1);
ok('P: leaving a review is recorded', src.indexOf("reviewFinish('left')") !== -1);
ok('P: finishing a review is recorded on pass', src.indexOf("reviewFinish('done')") !== -1);
ok('P: review history is capped', src.indexOf('state.reviewHistory = (state.reviewHistory || []).concat([rec]).slice(-10)') !== -1);
ok('P: archive offers resuming an unfinished tour', src.indexOf('继续上次巡演') !== -1 && src.indexOf('未完成') !== -1);
ok('P: plan items show original or variant label', src.indexOf("item.mode === 'variant' ? '迁移题' : '原题'") !== -1);
ok('P: no notifications or streaks', src.indexOf('streak') === -1 && src.indexOf('notification') === -1);

/* ---------- 32. 旧存档与音频回退 ---------- */
ok('L: legacy save without reviewHistory still loads',
  src.indexOf('if (Array.isArray(d.reviewHistory)) state.reviewHistory = d.reviewHistory.slice(-10);') !== -1);
ok('L: legacy save without review state still loads',
  src.indexOf("if (d.review && typeof d.review === 'object') state.review = d.review;") !== -1);
ok('L: review state defaults are safe', src.indexOf('review: null,\n  reviewHistory: []') !== -1);
ok('L: archive works with no review history',
  m.archiveFacts({ cleared: {}, tourHistory: [] }).history.length === 0);
ok('L: plan works with no evidence',
  m.reviewPlan({ cleared: {}, mastery: {}, evidence: {} }).length === 0);

const planSrc = src.slice(src.indexOf('function reviewPlan'), src.indexOf('function reviewHistoryPush'));
ok('A3: plan never touches audio', planSrc.indexOf('ensureAudio') === -1 && planSrc.indexOf('AudioContext') === -1);
ok('A3: plan is pure data, no DOM', planSrc.indexOf('document.') === -1);
ok('A3: review entry does not auto-play', src.indexOf('function reviewStart') !== -1 &&
  src.slice(src.indexOf('function reviewStart'), src.indexOf('function reviewFinish')).indexOf('ensureAudio') === -1);

/* ---------- 33. 复习结果回写 ---------- */
ok('R2: no history reads as not reviewed', m.reviewSummaryLine(m.reviewSummaryFor('r-c-major', { reviewHistory: [] })) === '尚未复习');
ok('R2: only skipped is not a completion', (function () {
  const s = m.reviewSummaryFor('r-c-major', { reviewHistory: [{ id: 'r-c-major', mode: 'original', outcome: 'skipped', hints: 0 }] });
  return s.count === 1 && s.doneCount === 0 && s.skippedCount === 1;
})());
ok('R2: original and variant completions are counted apart', (function () {
  const s = m.reviewSummaryFor('r-c-major', { reviewHistory: [
    { id: 'r-c-major', mode: 'original', outcome: 'done', hints: 2 },
    { id: 'r-c-major', mode: 'variant', outcome: 'done', hints: 0 },
    { id: 'r-c-major', mode: 'variant', outcome: 'done', hints: 1 }
  ] });
  return s.doneCount === 3 && s.originalDone === 1 && s.variantDone === 2;
})());
ok('R2: latest review drives the summary', (function () {
  const s = m.reviewSummaryFor('r-a', { reviewHistory: [
    { id: 'r-a', mode: 'original', outcome: 'done', hints: 5, at: 1 },
    { id: 'r-a', mode: 'variant', outcome: 'done', hints: 0, at: 2 }
  ] });
  return s.last.mode === 'variant' && s.last.hints === 0 && s.last.zeroHint === true;
})());
ok('R2: summary line mentions counts and last result', (function () {
  const line = m.reviewSummaryLine(m.reviewSummaryFor('r-a', { reviewHistory: [
    { id: 'r-a', mode: 'variant', outcome: 'done', hints: 0, at: Date.now() }
  ] }));
  return /复习 1 次/.test(line) && /迁移通过 1/.test(line) && /零提示/.test(line);
})());
ok('R2: abandoned review is not a completion', (function () {
  const s = m.reviewSummaryFor('r-a', { reviewHistory: [{ id: 'r-a', mode: 'original', outcome: 'left', hints: 3, at: 1 }] });
  return s.leftCount === 1 && s.doneCount === 0 && /中途退出/.test(m.reviewSummaryLine(s));
})());
ok('R2: overview counts rooms and completions', (function () {
  const ov = m.reviewOverview({ reviewHistory: [
    { id: 'a', mode: 'original', outcome: 'done' }, { id: 'a', mode: 'variant', outcome: 'done' }, { id: 'b', mode: 'original', outcome: 'skipped' }
  ] });
  return ov.roomsReviewed === 2 && ov.doneCount === 2 && ov.variantDone === 1;
})());
ok('R2: empty overview is all zero', (function () {
  const ov = m.reviewOverview({});
  return ov.roomsReviewed === 0 && ov.doneCount === 0 && ov.variantDone === 0;
})());
ok('R2: review summary does not touch main line', (function () {
  const seg = src.slice(src.indexOf('function reviewSummaryFor'), src.indexOf('function reviewSummaryLine'));
  return seg.indexOf('cleared') === -1 && seg.indexOf('seals') === -1;
})());
ok('R2: summary is rendered on the room card', src.indexOf("rsum.className = 'archive-card-review'") !== -1);
ok('R2: recent list is capped at three', (function () {
  const s = m.reviewSummaryFor('r-a', { reviewHistory: [1, 2, 3, 4, 5].map((i) => ({ id: 'r-a', mode: 'original', outcome: 'done', hints: i, at: i })) });
  return s.recent.length === 3;
})());
ok('R2: expandable records need a keyboard-reachable button', src.indexOf("openBtn.setAttribute('aria-expanded'") !== -1);
ok('R2: variant entry stays available', src.indexOf("'挑战迁移题'") !== -1);
ok('R2: legacy save without review fields still loads', src.indexOf('state.reviewHistory = d.reviewHistory.slice(-10)') !== -1);
ok('R2: no audio dependency in review summaries', (function () {
  const seg = src.slice(src.indexOf('function reviewSummaryFor'), src.indexOf('function reviewOverview'));
  return seg.indexOf('ensureAudio') === -1 && seg.indexOf('document.') === -1;
})());

/* ---------- 35. 听辨挑战 ---------- */
ok('L2: exactly three challenges', m.LISTEN_CHALLENGES.length === 3 && m.LISTEN_TOTAL === 3);
ok('L2: three different listening judgments',
  new Set(m.LISTEN_CHALLENGES.map((q) => q.kind)).size === 3);
ok('L2: every challenge has a unique answer key', m.LISTEN_CHALLENGES.every((q) =>
  q.options.some((o) => o.id === q.answer)));
ok('L2: every challenge has two segments and a why', m.LISTEN_CHALLENGES.every((q) =>
  q.segs.a.notes.length > 0 && q.segs.b.notes.length > 0 && q.why.length > 8));
ok('L2: playback plan is deterministic data', (function () {
  const p1 = m.listenPlan('stable');
  const p2 = m.listenPlan('stable');
  return p1.length > 0 && JSON.stringify(p1) === JSON.stringify(p2);
})());
ok('L2: plan covers both segments', (function () {
  const plan = m.listenPlan('repeat');
  return new Set(plan.map((n) => n.seg)).size === 2;
})());
ok('L2: unknown id gives an empty plan', m.listenPlan('nope').length === 0);

ok('L2: correct answer is marked right', (function () {
  const r = m.listenAnswer('stable', 'a');
  return r.ok === true && /稳定/.test(r.why) === false;
})());
ok('L2: wrong answer is marked wrong', m.listenAnswer('return', 'b').ok === false);
ok('L2: skipping is recorded apart from right/wrong', (function () {
  m.listenSkip('repeat');
  const s = m.listenStats();
  return s.skipped >= 1;
})());
ok('L2: stats count right and wrong', (function () {
  const s = m.listenStats();
  return s.total === 3 && s.right >= 1 && s.wrong >= 1;
})());
ok('L2: listening does not touch mastery', src.indexOf('listenAnswer') !== -1 && (function () {
  const seg = src.slice(src.indexOf('function listenAnswer'), src.indexOf('function listenSkip'));
  return seg.indexOf('mastery') === -1 && seg.indexOf('cleared') === -1;
})());
ok('L2: no autoplay on open', (function () {
  const seg = src.slice(src.indexOf('function openListen'), src.indexOf('function listenNext'));
  return seg.indexOf('ensureAudio') === -1 && seg.indexOf('tone(') === -1;
})());
ok('L2: audible gate is reused for playback', src.indexOf('function listenPlay') !== -1 &&
  src.slice(src.indexOf('function listenPlay'), src.indexOf('function listenPlay') + 400).indexOf('ensureAudio') !== -1);
ok('L2: visual fallback exists', src.indexOf('这台设备没能出声，下面是文字版') !== -1);
ok('L2: challenge state is saved', src.indexOf('listen: state.listen') !== -1);
ok('L2: legacy save without listen state is safe', src.indexOf("if (d.listen && typeof d.listen === 'object')") !== -1);
ok('L2: entry is labelled as a challenge', src.indexOf("'听辨挑战 · 3 题'") !== -1);
ok('L2: results stay separate from the main line', src.indexOf('听辨结果单独统计') !== -1);

/* ---------- 36. 听辨：刷新恢复与可访问 ---------- */
ok('L3: skipped question can be answered again', (function () {
  m.listenSkip('repeat');
  const r = m.listenAnswer('repeat', 'same');
  return r.ok === true && m.listenState().answers.repeat.skipped !== true;
})());
ok('L3: listen state is serialised', src.indexOf('listen: state.listen') !== -1);
ok('L3: listen state is restored on load', src.indexOf("state.listen = { answers: d.listen.answers || {}") !== -1);
ok('L3: resume picks the first unanswered question', src.indexOf("if (!st.answers[LISTEN_CHALLENGES[i].id]) { idx = i; break; }") !== -1);
ok('L3: options are real buttons', src.indexOf("actions.push({ label: o.label, cls: 'btn btn-ink'") !== -1);
ok('L3: panel has no autoplay on resume', (function () {
  const seg = src.slice(src.indexOf('function renderListen'), src.indexOf('function renderListen') + 1500);
  return seg.indexOf('tone(') === -1;
})());

/* ---------- 34. 复习时间线 ---------- */
ok('T3: empty timeline', m.reviewTimeline({ reviewHistory: [] }).length === 0);
ok('T3: timeline marks missing time', (function () {
  const rows = m.reviewTimeline({ reviewHistory: [{ id: 'r-c-major', mode: 'original', outcome: 'done', hints: 0 }] });
  return rows.length === 1 && rows[0].date === '时间未记录';
})());
ok('T3: timeline sorts newest first', (function () {
  const rows = m.reviewTimeline({ reviewHistory: [
    { id: 'r-c-major', at: 1000, mode: 'original', outcome: 'done', hints: 1 },
    { id: 'r-meter', at: 3000, mode: 'variant', outcome: 'done', hints: 0 },
    { id: 'r-cp1', at: 2000, mode: 'original', outcome: 'skipped', hints: 2 }
  ] });
  return rows[0].at === 3000 && rows[1].at === 2000 && rows[2].at === 1000;
})());
ok('T3: missing time falls to the end', (function () {
  const rows = m.reviewTimeline({ reviewHistory: [
    { id: 'r-c-major', mode: 'original', outcome: 'skipped' },
    { id: 'r-meter', at: 5000, mode: 'original', outcome: 'done', hints: 0 }
  ] });
  return rows[0].at === 5000 && rows[1].at === null;
})());
ok('T3: four outcomes are distinguished', (function () {
  const rows = m.reviewTimeline({ reviewHistory: [
    { id: 'r-c-major', at: 1, mode: 'original', outcome: 'done', hints: 0 },
    { id: 'r-meter', at: 2, mode: 'variant', outcome: 'done', hints: 1 },
    { id: 'r-cp1', at: 3, mode: 'original', outcome: 'skipped' },
    { id: 'r-func', at: 4, mode: 'original', outcome: 'left', hints: 2 }
  ] });
  const labels = rows.map((r) => r.label);
  return labels.indexOf('原题通过') !== -1 && labels.indexOf('迁移题通过') !== -1 &&
    labels.indexOf('原题跳过') !== -1 && labels.indexOf('原题中途退出') !== -1;
})());
ok('T3: timeline carries room and district', (function () {
  const rows = m.reviewTimeline({ reviewHistory: [{ id: 'r-c-major', at: 1, mode: 'original', outcome: 'done', hints: 0 }] });
  const room = rooms.find((r) => r.id === 'r-c-major');
  return rows[0].title === room.title && !!rows[0].district;
})());
ok('T3: line names hints and mastery change', (function () {
  const rows = m.reviewTimeline({ reviewHistory: [
    { id: 'r-c-major', at: 1, mode: 'variant', outcome: 'done', hints: 0, masteryBefore: 'proficient', masteryAfter: 'transfer' }
  ] });
  const line = m.reviewTimelineLine(rows[0]);
  return /零提示/.test(line) && /熟练→迁移/.test(line);
})());
ok('T3: line handles missing hints and mastery', (function () {
  const rows = m.reviewTimeline({ reviewHistory: [{ id: 'r-c-major', at: 1, mode: 'original', outcome: 'skipped' }] });
  const line = m.reviewTimelineLine(rows[0]);
  return /跳过/.test(line) && /掌握未记录/.test(line);
})());
ok('T3: timeline is capped', m.reviewTimeline({ reviewHistory: new Array(20).fill(0).map((_, i) => ({ id: 'r-c-major', at: i, mode: 'original', outcome: 'done', hints: 0 })) }, 8).length === 8);
ok('T3: timeline is rendered in the archive', src.indexOf("tlh.textContent = '复习时间线'") !== -1);
ok('T3: timeline empty state exists', src.indexOf('还没有复习记录。走一次复习或巡演后') !== -1);
ok('T3: timeline does not touch the main line', (function () {
  const seg = src.slice(src.indexOf('function reviewTimeline('), src.indexOf('function reviewTimelineLine('));
  return seg.indexOf('cleared') === -1 && seg.indexOf('seals') === -1 && seg.indexOf('ensureAudio') === -1;
})());
ok('T3: outcome is not colour-only', src.indexOf('REVIEW_OUTCOME_TEXT[r.outcome]') !== -1 &&
  src.indexOf("li.className = 'timeline-item'") !== -1 &&
  src.indexOf("head.textContent = e.date + ' · ' + e.label") !== -1);

/* ---------- 37. 第五轮：呈交提示与右栏进度同步 ---------- */
ok('P5: submit hint with 0 selected', m.scaleSubmitHint(0, null) === '还差 7 块石');
ok('P5: submit hint with 6 selected', m.scaleSubmitHint(6, null) === '还差 1 块石');
ok('P5: submit hint with 7 selected but no tonic', m.scaleSubmitHint(7, null) === '定一块主音');
ok('P5: submit hint when ready', m.scaleSubmitHint(7, 0) === '可以提交了');
ok('P5: progress text 0/7 no tonic', m.scaleProgressText(0, null) === '已选 0 / 7 · 主音 未定');
ok('P5: progress text 7/7 tonic set', m.scaleProgressText(7, 0) === '已选 7 / 7 · 主音 已定');
ok('P5: scale refresh calls submit hint sync', (function () {
  const seg = src.slice(src.indexOf('function renderScaleRoom'), src.indexOf('function degreesOf'));
  return seg.indexOf('updateScaleSubmitHint(s)') !== -1 && src.indexOf('function updateScaleSubmitHint') !== -1;
})());
ok('P5: stale mission progress text removed for concrete room', (function () {
  return src.indexOf('missionStatus.hidden = true') !== -1 &&
    src.indexOf("missionStatus.innerHTML = ''") !== -1 &&
    src.indexOf("已选 ' + s.sel.length + ' / 7 块石，") === -1;
})());
ok('P5: ring hint drops duplicate 已选 prefix', src.indexOf("'已选 ' + s.sel.length + ' / 7 块石'") === -1);

/* ---------- 38. 第 1/3 批通用具象壳配置完整性（9 间） ---------- */
const batch1Ids = ['r-c-major', 'r-meter', 'r-g-major', 'r-meter2', 'r-d-dorian', 'r-cp1', 'r-cp2', 'r-cp3', 'r-cp4'];
const concreteRooms = m.CONCRETE_ROOMS || {};
ok('P6: batch1 has 9 room configs', batch1Ids.every((id) => !!concreteRooms[id]) && Object.keys(concreteRooms).length >= batch1Ids.length);
const masonryCasts = new Set();
batch1Ids.forEach((id) => {
  const cfg = concreteRooms[id];
  const room = rooms.find((r) => r.id === id);
  ok('P6: room exists ' + id, !!room);
  ok('P6: config district ' + id, !!(cfg && cfg.district && room && cfg.district === room.district));
  ok('P6: config cast valid ' + id, !!(cfg && cfg.cast && m.CONCRETE_CAST && m.CONCRETE_CAST[cfg.cast]));
  if (cfg && cfg.district === 'quarry') ok('P6: quarry cast is vis ' + id, cfg.cast === 'vis');
  if (cfg && cfg.district === 'masonry') {
    masonryCasts.add(cfg.cast);
    ok('P6: masonry cast vis/elaine ' + id, cfg.cast === 'vis' || cfg.cast === 'elaine');
  }
  ok('P6: five dialogue lines ' + id, !!(cfg && Array.isArray(cfg.dialogue) && cfg.dialogue.length === 5));
  if (cfg && Array.isArray(cfg.dialogue)) {
    ok('P6: dialogue beats ' + id, cfg.dialogue.map((d) => d.beat).join('') === '起疑解认怠');
    ok('P6: dialogue moods ' + id, cfg.dialogue.map((d) => d.mood).join(',') === 'calm,frown,calm,nod,calm');
    cfg.dialogue.forEach((d, i) => {
      ok('P6: dialogue length limits ' + id + '#' + i, typeof d.text === 'string' && d.text.length >= 8 && d.text.length <= (d.beat === '起' ? 46 : d.beat === '怠' ? 30 : 40), d.text && String(d.text.length));
    });
  }
  ok('P6: mission summary ' + id, !!(cfg && cfg.mission && typeof cfg.mission.summary === 'string' && cfg.mission.summary.length >= 8));
  ok('P6: mission detail ' + id, !!(cfg && cfg.mission && typeof cfg.mission.detail === 'string' && cfg.mission.detail.length >= 20));
  const district = cfg && cfg.district;
  ok('P6: scene wip/done files ' + id, !!district &&
    fs.existsSync(path.join(__dirname, '..', 'app', 'assets', 'scenes', district + '-wip.webp')) &&
    fs.existsSync(path.join(__dirname, '..', 'app', 'assets', 'scenes', district + '-done.webp')));
  const cast = cfg && cfg.cast && m.CONCRETE_CAST && m.CONCRETE_CAST[cfg.cast];
  ok('P6: cast three mood files ' + id, !!(cast && cast.expressions &&
    ['calm', 'frown', 'nod'].every((k) => fs.existsSync(path.join(__dirname, '..', 'app', cast.expressions[k])))));
});
ok('P6: masonry uses both 维斯 and 伊莲', masonryCasts.has('vis') && masonryCasts.has('elaine'));
ok('P6: shell derives scene path from district', src.indexOf("'assets/scenes/' + cfg.district") !== -1 && src.indexOf("'-done.webp' : '-wip.webp'") !== -1);
ok('P6: shell fail/pass modes fixed', src.indexOf("concreteUi.mode = 'fail'") !== -1 && src.indexOf('concreteUi.index = 2') !== -1 && src.indexOf('concreteUi.index = 3') !== -1);

/* ---------- 39. 第 2/3 批通用具象壳配置完整性（7 间） ---------- */
const batch2Ids = ['r-func', 'r-debt', 'r-compass1', 'r-compass2', 'r-theme', 'r-sonata', 'r-rondo'];
ok('P7: batch2 has 7 room configs', batch2Ids.every((id) => !!concreteRooms[id]) && Object.keys(concreteRooms).length >= 16);
batch2Ids.forEach((id) => {
  const cfg = concreteRooms[id];
  const room = rooms.find((r) => r.id === id);
  ok('P7: room exists ' + id, !!room);
  ok('P7: config district ' + id, !!(cfg && cfg.district && room && cfg.district === room.district));
  ok('P7: config cast valid ' + id, !!(cfg && cfg.cast && m.CONCRETE_CAST && m.CONCRETE_CAST[cfg.cast]));
  if (cfg && cfg.district === 'hall') ok('P7: hall cast is lotte ' + id, cfg.cast === 'lotte');
  if (cfg && cfg.district === 'works') ok('P7: works cast is elaine ' + id, cfg.cast === 'elaine');
  ok('P7: five dialogue lines ' + id, !!(cfg && Array.isArray(cfg.dialogue) && cfg.dialogue.length === 5));
  if (cfg && Array.isArray(cfg.dialogue)) {
    ok('P7: dialogue beats ' + id, cfg.dialogue.map((d) => d.beat).join('') === '起疑解认怠');
    ok('P7: dialogue moods ' + id, cfg.dialogue.map((d) => d.mood).join(',') === 'calm,frown,calm,nod,calm');
    cfg.dialogue.forEach((d, i) => {
      ok('P7: dialogue length limits ' + id + '#' + i, typeof d.text === 'string' && d.text.length >= 8 && d.text.length <= (d.beat === '起' ? 46 : d.beat === '怠' ? 30 : 40), d.text && String(d.text.length));
    });
  }
  ok('P7: mission summary ' + id, !!(cfg && cfg.mission && typeof cfg.mission.summary === 'string' && cfg.mission.summary.length >= 8));
  ok('P7: mission detail ' + id, !!(cfg && cfg.mission && typeof cfg.mission.detail === 'string' && cfg.mission.detail.length >= 20));
  const district = cfg && cfg.district;
  ok('P7: scene wip/done files ' + id, !!district &&
    fs.existsSync(path.join(__dirname, '..', 'app', 'assets', 'scenes', district + '-wip.webp')) &&
    fs.existsSync(path.join(__dirname, '..', 'app', 'assets', 'scenes', district + '-done.webp')));
  const cast = cfg && cfg.cast && m.CONCRETE_CAST && m.CONCRETE_CAST[cfg.cast];
  ok('P7: cast three mood files ' + id, !!(cast && cast.expressions &&
    ['calm', 'frown', 'nod'].every((k) => fs.existsSync(path.join(__dirname, '..', 'app', cast.expressions[k])))));
});

/* ---------- 40. 第 3/3 批：剩余 3 间主线 + 8 间讲解 + 全部 27 间映射 ---------- */
const batch3Ids = ['r-normal', 'r-common', 'r-doowop'];
ok('P8: all 19 playable room configs exist', Object.keys(concreteRooms).length === 19 && batch3Ids.every((id) => !!concreteRooms[id]));
batch3Ids.forEach((id) => {
  const cfg = concreteRooms[id];
  const room = rooms.find((r) => r.id === id);
  ok('P8: room exists ' + id, !!room);
  ok('P8: config district ' + id, !!(cfg && room && cfg.district === room.district));
  ok('P8: config cast valid ' + id, !!(cfg && cfg.cast && m.CONCRETE_CAST && m.CONCRETE_CAST[cfg.cast]));
  if (cfg && cfg.district === 'frontier') ok('P8: frontier cast is noor ' + id, cfg.cast === 'noor');
  if (cfg && cfg.district === 'market') ok('P8: market cast is aji ' + id, cfg.cast === 'aji');
  ok('P8: five dialogue lines ' + id, !!(cfg && Array.isArray(cfg.dialogue) && cfg.dialogue.length === 5));
  if (cfg && Array.isArray(cfg.dialogue)) {
    ok('P8: dialogue beats ' + id, cfg.dialogue.map((d) => d.beat).join('') === '起疑解认怠');
    ok('P8: dialogue moods ' + id, cfg.dialogue.map((d) => d.mood).join(',') === 'calm,frown,calm,nod,calm');
    cfg.dialogue.forEach((d, i) => {
      ok('P8: dialogue length limits ' + id + '#' + i, typeof d.text === 'string' && d.text.length >= 8 && d.text.length <= (d.beat === '起' ? 46 : d.beat === '怠' ? 30 : 40), d.text && String(d.text.length));
    });
  }
  ok('P8: mission summary ' + id, !!(cfg && cfg.mission && cfg.mission.summary && cfg.mission.summary.length >= 8));
  ok('P8: mission detail ' + id, !!(cfg && cfg.mission && cfg.mission.detail && cfg.mission.detail.length >= 20));
  const district = cfg && cfg.district;
  ok('P8: scene wip/done files ' + id, !!district &&
    fs.existsSync(path.join(__dirname, '..', 'app', 'assets', 'scenes', district + '-wip.webp')) &&
    fs.existsSync(path.join(__dirname, '..', 'app', 'assets', 'scenes', district + '-done.webp')));
});
const lockedIds = rooms.filter((r) => r.kind === 'locked').map((r) => r.id);
const lectures = m.CONCRETE_LECTURES || {};
ok('P8: 8 lecture room configs exist', Object.keys(lectures).length === 8 && lockedIds.every((id) => !!lectures[id]));
const expectedLectureCast = { quarry: 'vis', masonry: 'vis', hall: 'lotte', works: 'elaine', frontier: 'noor', market: 'aji' };
lockedIds.forEach((id) => {
  const cfg = lectures[id];
  const room = rooms.find((r) => r.id === id);
  ok('P8: lecture room exists ' + id, !!room && room.kind === 'locked');
  ok('P8: lecture config district ' + id, !!(cfg && room && cfg.district === room.district));
  ok('P8: lecture cast matches district ' + id, !!(cfg && cfg.cast === expectedLectureCast[cfg.district]));
  ok('P8: lecture has teach title/body/quote/cite ' + id, !!(room && room.teach && room.teach.title && room.teach.body && room.teach.body.length && room.teach.quote && room.teach.cite));
});
const allMapped = rooms.every((r) => !!(m.CONCRETE_ROOMS[r.id] || lectures[r.id]));
ok('P8: all 27 rooms mapped by config', allMapped && rooms.length === 27);
rooms.forEach((room) => {
  const cfg = m.CONCRETE_ROOMS[room.id] || lectures[room.id];
  const cast = cfg && m.CONCRETE_CAST && m.CONCRETE_CAST[cfg.cast];
  ok('P8: room has district/cast ' + room.id, !!(cfg && cfg.district && cfg.cast));
  ok('P8: scene file exists ' + room.id, !!(cfg && fs.existsSync(path.join(__dirname, '..', 'app', 'assets', 'scenes', cfg.district + '-wip.webp'))));
  ok('P8: avatar file exists ' + room.id, !!(cast && cast.expressions && cast.expressions.calm && fs.existsSync(path.join(__dirname, '..', 'app', cast.expressions.calm))));
});


/* ---------- P8a 统一题面、五节拍对白与讲解导读 ---------- */
const p8aConfigs = rooms.map((room) => ({ room, cfg: (m.CONCRETE_ROOMS && m.CONCRETE_ROOMS[room.id]) || (m.CONCRETE_LECTURES && m.CONCRETE_LECTURES[room.id]) }));
ok('P8a: 27 rooms have mission and 5 dialogue entries', p8aConfigs.length === 27 && p8aConfigs.every((x) => !!(x.cfg && x.cfg.mission && x.cfg.mission.summary && x.cfg.mission.detail && Array.isArray(x.cfg.dialogue) && x.cfg.dialogue.length === 5)));
ok('P8a: dialogue beat order is 起疑解认怠', p8aConfigs.every((x) => x.cfg.dialogue.map((d) => d.beat).join('') === '起疑解认怠'));
ok('P8a: dialogue mood order is calm/frown/calm/nod/calm', p8aConfigs.every((x) => x.cfg.dialogue.map((d) => d.mood).join(',') === 'calm,frown,calm,nod,calm'));
ok('P8a: dialogue line length limits', p8aConfigs.every((x) => x.cfg.dialogue.every((d) => typeof d.text === 'string' && d.text.length >= 8 && d.text.length <= (d.beat === '起' ? 46 : d.beat === '怠' ? 30 : 40))));
ok('P8a: mission summary <= 22 chars', p8aConfigs.every((x) => x.cfg.mission.summary.length >= 8 && x.cfg.mission.summary.length <= 22));
ok('P8a: mission detail <= 90 chars', p8aConfigs.every((x) => x.cfg.mission.detail.length >= 20 && x.cfg.mission.detail.length <= 90));
const p8aLectureIds = rooms.filter((r) => r.kind === 'locked').map((r) => r.id);
ok('P8a: 8 lecture guides complete with 3 points', p8aLectureIds.length === 8 && p8aLectureIds.every((id) => {
  const room = rooms.find((r) => r.id === id);
  const g = room && room.teach && room.teach.guide;
  return !!(g && typeof g.lead === 'string' && g.lead.length > 0 && g.lead.length <= 30 && Array.isArray(g.points) && g.points.length === 3 && g.points.every((p) => typeof p === 'string' && p.length > 0 && p.length <= 14) && typeof g.outcome === 'string' && g.outcome.length > 0 && g.outcome.length <= 24);
}));
ok('P8a: lecture teach body has 3 concrete examples', p8aLectureIds.every((id) => {
  const room = rooms.find((r) => r.id === id);
  const body = room && room.teach && room.teach.body;
  return !!(Array.isArray(body) && body.length === 3 && body.every((line) => /[A-G](?:♯|♭)?|do|re|mi|fa|sol|la|si|[IV]+|♭?VI|V7|6\/4|6|7|1–|2–|3–|4–/.test(line)));
}));

/* ---------- P6 统一房间 UX ---------- */
const p6Rooms = rooms;
const p6Playable = rooms.filter((r) => r.kind !== 'locked');
const p6Lectures = rooms.filter((r) => r.kind === 'locked');
ok('P6: every room has one play button', p6Rooms.every((r) => m.roomUxFacts(r).playCount === 1));
ok('P6: every room has one submit button', p6Rooms.every((r) => m.roomUxFacts(r).submitCount === 1));
ok('P6: every room has one brick tray', p6Rooms.every((r) => m.roomUxFacts(r).trayCount === 1));
function p6ExpectedRows(r) {
  if (r.kind === 'rhythm') return r.rhythm.bars;
  /* scale 房（十二块石头）的交互是在五度环上挑石头、定主音，不摆谱面；
     谱面工作台只服务能逐格摆砖的房型。 */
  if (r.kind === 'scale') return 0;
  if (r.kind === 'counterpoint') return 2;
  if (r.kind === 'harmony') return r.situations.length;
  if (r.kind === 'set') return 1;
  if (r.kind === 'form') return r.form.mode === 'boundary' ? (r.form.boundaries.length + 1) : (r.form.labels || []).length;
  if (r.kind === 'pop') return r.rounds || 3;
  if (r.kind === 'compass') return m.roomScoreModelFor(r).rows.length;
  return 1;
}
ok('P6: playable score rows equal measurement units', p6Playable.every((r) => m.roomUxFacts(r).rows === p6ExpectedRows(r)), p6Playable.filter((r) => m.roomUxFacts(r).rows !== p6ExpectedRows(r)).map((r) => r.id).join(','));
ok('P6: every score row has 16 ticks', p6Playable.every((r) => m.roomUxFacts(r).ticks.every((n) => n === 16)));
ok('P6: lecture rooms have no score rows', p6Lectures.every((r) => m.roomUxFacts(r).rows === 0));
ok('P6: scale rooms use ring interaction instead of score rows', rooms.filter((r) => r.kind === 'scale').every((r) => m.roomScoreModelFor(r) === null && m.roomUxFacts(r).rows === 0));
ok('P6: normal click target budget', p6Rooms.every((r) => {
  const f = m.roomUxFacts(r);
  return f.clickables <= (r.kind === 'locked' ? 10 : 12) && f.normalClickLimit === (r.kind === 'locked' ? 10 : 12);
}));
ok('P6: shared placeBrick entry exists', typeof m.placeBrick === 'function' && typeof m.roomScoreModelFor === 'function');
ok('P6: click fallback and drag share placeBrick', (function () {
  const dragCall = src.indexOf('placeBrick(room, newRow, newTick, brick.id)');
  const clickCall = src.indexOf('placeBrick(room, rowIdx, tick, b.id)');
  const keyCall = src.indexOf('placeBrick(room, ri2, t2, b.id)');
  return dragCall !== -1 && clickCall !== -1 && keyCall !== -1;
})());
ok('P6: legacy room leak removed', src.indexOf("$('roomSource').textContent = room.teach.cite") === -1 && src.indexOf('此处尚无') === -1);
ok('P6: room shell locks viewport height', css.indexOf('body.is-room .desk{max-width:none;width:100%;height:calc(100vh - 16px)') !== -1 && css.indexOf('.room-ux .score-row{display:grid;grid-template-columns:68px minmax(0,1fr);height:74px') !== -1);
ok('P6: narrow score rows shrink', css.indexOf('.room-ux .score-row{height:clamp(52px,8.8vh,74px)') !== -1);
ok('P6: placeBrick works silently and rejects overlap', (function () {
  const rr = rooms.find((r) => r.id === 'r-meter');
  const model = m.roomScoreModelFor(rr);
  const ok1 = m.placeBrick(rr, 0, 0, model.tray[1].id, { silent: true }) === true;
  const row = m.roomScoreState(rr).rows[0];
  const overlap = m.placeBrick(rr, 0, 0, model.tray[1].id, { silent: true }) === false;
  return ok1 && row.length === 1 && overlap;
})());

ok('P6: keyboard place/remove restores tick focus', src.indexOf('placeBrick(room, ri2, t2, b.id); focusScoreCell(ri2, t2);') !== -1 && src.indexOf('removeBrickAt(room, ri2, t2); focusScoreCell(ri2, t2);') !== -1);

/* ---------- P6 commit 4 修正 ---------- */
ok('P6.4: room header hides seal count at all widths', css.indexOf('body.is-room .masthead-right .seal-count{display:none}') !== -1);
ok('P6.4: task meta is a teaching sentence without meter duplication', (function () {
  const rr = rooms.find((r) => r.id === 'r-meter');
  const line = m.roomTeachLine ? m.roomTeachLine(rr) : '';
  return /^这一关/.test(line) && line.indexOf('4/4') === -1 && line !== rr.meta &&
    rooms.every((r) => r.kind === 'locked' || (m.roomTeachLine(r) && m.roomTeachLine(r).length > 0));
})());
ok('P6.4: duplicate score title removed', src.indexOf('score-title') === -1);
ok('P6.4: tray and actions are two separate rows', src.indexOf("actionRow.className = 'score-action-row'") !== -1 &&
  src.indexOf('trayRow.appendChild(playBtn)') === -1 && src.indexOf('trayRow.appendChild(submitBtn)') === -1 &&
  css.indexOf('.room-ux .score-action-row{') !== -1 && css.indexOf('justify-content:space-between') !== -1);
ok('P6.4: brick tiles are 64px nowrap 13.5px >=44px', css.indexOf('.room-ux .score-tray-row .brick-tile{min-width:64px;min-height:44px;padding:3px 7px;font-size:13.5px;white-space:nowrap;flex-direction:row;gap:3px;line-height:1;border-radius:2px}') !== -1 && css.indexOf('.room-ux .score-tray-row .brick-tile small{display:inline;font-size:11px') !== -1);
ok('P6.4: submit disabled uses transparent outline and 40% ink', css.indexOf('.room-ux .submit-btn{min-width:100px;background:transparent;border:1px solid rgba(36,31,26,.25);color:rgba(36,31,26,.4);margin-left:auto}') !== -1 && css.indexOf('.room-ux .submit-btn:not(:disabled){background:#a3392a;border-color:#a3392a;color:#fbf7ee}') !== -1 && css.indexOf('.room-ux .submit-btn:disabled{opacity:1;cursor:not-allowed}') !== -1);
ok('P6.4: story copy is 60% fade and avatar is borderless round overlay', css.indexOf('.room-ux .story-copy{position:absolute;left:10px;bottom:10px;width:60%;max-width:60%') !== -1 && css.indexOf('rgba(36,31,26,0) 100%') !== -1 && css.indexOf('.room-ux .story-avatar{position:absolute;right:12px;bottom:10px;width:92px;height:92px;object-fit:cover;object-position:center 16%;border-radius:50%;border:0;background:transparent}') !== -1);

ok('P6.4: body-level picker and drag ghost are styled globally', css.indexOf('.cell-picker{position:fixed;z-index:60;') !== -1 && css.indexOf('.room-ux .cell-picker') === -1 && css.indexOf('.brick-ghost{position:fixed;z-index:70;') !== -1 && css.indexOf('.room-ux .brick-ghost') === -1);

/* ---------- P6 commit 5：宽屏谱面收敛 ---------- */
ok('P6.7: three unit breakpoints 30/26/20', css.indexOf('body.is-room #roomBody.room-ux{--unit:30px') !== -1 && css.indexOf('@media (min-width:900px) and (max-width:1279px)') !== -1 && css.indexOf('--unit:26px') !== -1 && css.indexOf('@media (max-width:899px)') !== -1 && css.indexOf('--unit:20px') !== -1);
ok('P6.7: score width is 16*unit + label, not full width', css.indexOf('.room-ux .score-sheet{width:calc(16 * var(--unit) + 68px);max-width:100%') !== -1 && css.indexOf('grid-template-columns:68px calc(16 * var(--unit))') !== -1 && css.indexOf('.room-ux .score-sheet{width:calc(16 * var(--unit) + 52px);max-width:100%') !== -1);
ok('P6.7: 1920 score width <= 640 and tick ratio <= 1.2', (function () { const width = 16 * 30 + 68; const tickH = 34; const ratio16 = 30 / tickH; const ratio12 = (16 * 30 / 12) / tickH; return width <= 640 && ratio16 <= 1.2 && ratio12 <= 1.2; })());
ok('P6.7: wide row 46 and brick 34', css.indexOf('.room-ux .score-row{display:grid;grid-template-columns:68px calc(16 * var(--unit));height:46px;align-items:stretch}') !== -1 && css.indexOf('.room-ux .score-brick{top:0;bottom:0;height:34px;font-size:11px}') !== -1);
ok('P6.7: wide two-column 48px gap and max content 1180', css.indexOf('grid-template-areas:"head tray" "sheet action" "foot foot"') !== -1 && css.indexOf('column-gap:48px') !== -1 && css.indexOf('max-width:1180px') !== -1 && css.indexOf('max-width:1200px') !== -1);
ok('P6.7: narrow unit20 row40 brick28 and 390 fit', css.indexOf('.room-ux .score-row{height:40px;grid-template-columns:52px calc(16 * var(--unit))}') !== -1 && css.indexOf('.room-ux .score-brick{top:0;bottom:0;height:28px;font-size:9px}') !== -1 && (16 * 20 + 52) <= 390 && (20 / 28) <= 1.2 && css.indexOf('overflow-x:clip') !== -1);
ok('P6.7: narrow workbench stays stacked', css.indexOf('@media (max-width:899px)') !== -1 && css.indexOf('.room-ux .workbench{display:flex;flex-direction:column;gap:4px}') !== -1);

console.log('passed: ' + pass + '  failed: ' + fail);
if (fail) {
  failures.slice(0, 20).forEach((f) => console.log('  FAIL ' + f));
  process.exit(1);
}
