/* 序章四屏程序化矢量插画（A · 石印海报风）
   导出 renderYard / renderNotebook / renderBoard / renderRunway。
   颜色只引用 game.css 的 --panel2 / --ink / --amber；固定种子；
   无文字、无 emoji、无位图、无外链、无字体、无动效。 */

const SEED = 20260419;
const W = 1000;
const H = 372;

function f(v) { return (Math.round(v * 10) / 10).toString(); }
function prng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CSS =
  '.pa-bg,.pa-pop,.pa-paper{fill:var(--panel2)}' +
  '.pa-ink{fill:var(--ink)}.pa-acc{fill:var(--amber)}' +
  '.pa-popline{fill:var(--panel2);stroke:var(--ink);stroke-width:1;vector-effect:non-scaling-stroke}' +
  '.pa-ring{fill:var(--panel2);stroke:var(--ink);stroke-width:1.6;vector-effect:non-scaling-stroke}' +
  '.pa-line{stroke:var(--ink);fill:none;stroke-width:1;vector-effect:non-scaling-stroke}' +
  '.pa-thin{stroke:var(--ink);fill:none;stroke-width:.65}' +
  '.pa-cut{stroke:var(--panel2);fill:none;stroke-width:.9}' +
  '.pa-over{fill:var(--amber);opacity:.72}';

function doc(inner) {
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%;display:block">' +
    '<defs><style>' + CSS + '</style>' +
    '<pattern id="pa-dot" width="9" height="9" patternUnits="userSpaceOnUse"><circle class="pa-acc" cx="4.5" cy="4.5" r="1.55"/></pattern></defs>' +
    inner + '</svg>';
}

/* 天空网点：从地平线向上渐疏，y < yTop 完全留白 */
function skyDots(rnd, x0, x1, yTop, yHorizon) {
  let s = '';
  for (let y = yTop; y <= yHorizon; y += 10) {
    const t = Math.max(0, Math.min(1, (y - yTop) / Math.max(1, yHorizon - yTop)));
    for (let x = x0; x <= x1; x += 14) {
      if (rnd() > 0.2 + t * 0.8) continue;
      const r = 0.4 + t * 2.1;
      const op = 0.12 + t * 0.5;
      s += '<circle cx="' + f(x + (rnd() - 0.5) * 7) + '" cy="' + f(y + (rnd() - 0.5) * 5) + '" r="' + f(r) + '" fill-opacity="' + op.toFixed(2) + '"/>';
    }
  }
  return '<g class="pa-ink" data-el="sky-halftone">' + s + '</g>';
}

/* ---------------- 1. 厂区 ---------------- */
export function renderYard() {
  const rnd = prng(SEED);
  let out = '<rect class="pa-bg" width="1000" height="372"/>';
  // 顶部三分之一 0..124 留白；网点只出现在 128..200，从地平线向上渐疏
  out += skyDots(rnd, 30, 970, 128, 200);
  out += '<g data-el="sun"><circle fill="url(#pa-dot)" cx="838" cy="160" r="31"/></g>';
  out += '<path class="pa-ink" fill-opacity=".14" data-el="far-skyline" d="M0 236 V210 H58 V202 H96 V214 H152 V198 H200 V208 H242 V194 H290 V212 H344 V200 H394 V214 H462 V192 H508 V208 H548 V204 H604 V216 H668 V200 H716 V216 H760 V190 H786 V216 H850 V204 H902 V216 H952 V202 H1000 V236 Z"/>';

  // 地面两层：远处滑行道 + 中线，细线分隔，近处停机坪色块（不用粗黑带）
  let dash = '';
  for (let i = 0; i < 9; i += 1) {
    const x = 42 + i * 108;
    dash += '<rect class="pa-over" x="' + x + '" y="314" width="56" height="4"/>';
  }
  out += '<g data-el="taxiway">' +
    '<path class="pa-ink" fill-opacity=".16" d="M0 304 H1000 V331 H0 Z"/>' +
    '<g class="pa-thin"><path d="M0 304 H1000 M0 331 H1000"/></g>' + dash + '</g>' +
    '<path class="pa-line" data-el="ground-divider" d="M0 333.5 H1000"/>' +
    '<g data-el="apron">' +
    '<path class="pa-ink" fill-opacity=".08" d="M0 336 H1000 V372 H0 Z"/>' +
    '<g class="pa-thin"><path d="M320 372 L408 342 H612 L700 372 M408 342 L392 300 M612 342 L628 300 M760 336 V372"/></g>' +
    '</g>';

  // 厂房：锯齿屋顶、稀疏橙点窗带
  let roofLines = '';
  for (let i = 0; i < 7; i += 1) roofLines += 'M' + (76 + i * 54) + ' 188 L' + (76 + i * 54) + ' 208 ';
  let doorRibs = '';
  for (let i = 1; i < 5; i += 1) doorRibs += 'M' + (196 + i * 25) + ' 210 V300 ';
  out += '<g data-el="factory">' +
    '<path class="pa-ink" d="M36 300 V212 L92 184 V212 L148 180 V212 L204 176 V212 L260 172 V212 L316 170 V212 L372 166 V212 L438 188 V212 V300 Z"/>' +
    '<path fill="url(#pa-dot)" d="M36 196 L92 172 L148 168 L204 164 L260 160 L316 158 L372 154 L438 176 L438 186 L372 164 L316 168 L260 170 L204 174 L148 178 L92 182 L36 206 Z"/>' +
    '<rect class="pa-pop" x="56" y="222" width="344" height="20"/>' +
    '<rect fill="url(#pa-dot)" x="56" y="222" width="344" height="20"/>' +
    '<g class="pa-line"><path d="M56 222 H400 M56 242 H400 M99 222 V242 M142 222 V242 M185 222 V242 M228 222 V242 M271 222 V242 M314 222 V242 M357 222 V242"/></g>' +
    '<g class="pa-thin" stroke="var(--panel2)"><path d="' + roofLines + '"/></g>' +
    '<g class="pa-thin"><path d="M36 212 H438 M36 300 H438"/></g>' +
    '</g>';

  // 机库大门：保留门洞，橙点压稀
  out += '<g data-el="hangar-door">' +
    '<rect class="pa-pop" x="196" y="210" width="126" height="90"/>' +
    '<rect fill="url(#pa-dot)" x="196" y="210" width="126" height="90"/>' +
    '<g class="pa-line"><path d="M196 210 H322 V300 H196 Z M258 210 V300 ' + doorRibs + '"/>' +
    '<path d="M206 224 H312 M206 240 H312 M206 256 H312 M206 272 H312 M206 288 H312"/></g>' +
    '<path class="pa-ink" fill-opacity=".85" d="M196 210 H322 V214 H196 Z"/>' +
    '</g>';

  // 塔台：格构塔身 + 窗格塔台 + 顶部平台与天线，不做整块黑柱
  out += '<g data-el="tower">' +
    '<rect class="pa-pop" x="717" y="236" width="20" height="66"/>' +
    '<path class="pa-ink" fill-opacity=".85" d="M732 236 H737 V302 H732 Z"/>' +
    '<path class="pa-line" d="M717 302 V236 M737 302 V236 M717 252 L737 236 M737 252 L717 236 M717 274 L737 254 M737 274 L717 254 M717 292 L737 274 M737 292 L717 274"/>' +
    '<path class="pa-ink" d="M694 236 V206 H760 V236 Z"/>' +
    '<rect class="pa-pop" x="700" y="212" width="54" height="15"/>' +
    '<rect fill="url(#pa-dot)" x="700" y="212" width="54" height="15"/>' +
    '<path class="pa-line" d="M700 212 H754 M711 212 V227 M722 212 V227 M733 212 V227 M744 212 V227"/>' +
    '<path class="pa-line" d="M686 204 H768 M690 204 V199 H764 V204"/>' +
    '<path class="pa-line" d="M727 204 V160 M716 176 H738 M712 166 H742"/>' +
    '<circle fill="url(#pa-dot)" cx="727" cy="157" r="5"/>' +
    '</g>';

  // 老式高单翼涡桨：停在机库门前，平直上单翼 + 撑杆 + 螺旋桨盘 + 尾翼 + 起落架
  out += '<g data-el="turboprop">' +
    '<ellipse class="pa-ink" fill-opacity=".14" cx="300" cy="357" rx="62" ry="5"/>' +
    '<path class="pa-ink" d="M256 336 L264 327 H318 L346 321 L362 315 L358 328 L340 340 H272 L258 343 Z"/>' +
    '<path class="pa-ink" d="M248 314 L256 304 H340 L352 314 Z"/>' +
    '<path class="pa-line" d="M264 314 L270 338 M338 314 L332 338"/>' +
    '<path class="pa-ink" d="M338 321 L346 302 L360 304 L364 315 L350 321 Z"/>' +
    '<path class="pa-ink" d="M348 317 L370 315 L368 321 L352 323 Z"/>' +
    '<path class="pa-paper" d="M270 331 L276 327 H288 L286 335 H272 Z"/>' +
    '<path class="pa-line" d="M270 331 L276 327 H288 L286 335 H272 Z"/>' +
    '<rect class="pa-pop" x="296" y="328" width="12" height="5"/>' +
    '<rect class="pa-pop" x="314" y="327" width="12" height="5"/>' +
    '<rect fill="url(#pa-dot)" x="286" y="336" width="48" height="3.2"/>' +
    '<circle class="pa-ring" cx="252" cy="334" r="14"/>' +
    '<path class="pa-line" d="M252 320 V348 M238 334 H266 M242 324 L262 344 M262 324 L242 344"/>' +
    '<circle class="pa-ink" cx="252" cy="334" r="3"/>' +
    '<g class="pa-line"><path d="M288 341 L284 351 M306 340 L302 351 M350 339 L352 345"/></g>' +
    '<circle class="pa-ring" cx="284" cy="353" r="5"/>' +
    '<circle class="pa-ring" cx="302" cy="353" r="5"/>' +
    '<circle class="pa-ink" cx="284" cy="353" r="1.8"/>' +
    '<circle class="pa-ink" cx="302" cy="353" r="1.8"/>' +
    '<circle class="pa-ring" cx="352" cy="348" r="3"/>' +
    '</g>';

  // 地面设备：牵引车 + 拖车
  out += '<g data-el="ground-equipment">' +
    '<path class="pa-ink" d="M470 350 V330 H500 L510 320 H542 V350 Z"/>' +
    '<rect class="pa-over" x="504" y="332" width="20" height="9"/>' +
    '<path class="pa-ink" d="M566 350 V332 H636 V350 Z"/>' +
    '<rect class="pa-over" x="566" y="340" width="70" height="5"/>' +
    '<path class="pa-line" d="M542 340 L566 340"/>' +
    '<circle class="pa-popline" cx="484" cy="351" r="7"/>' +
    '<circle class="pa-popline" cx="528" cy="351" r="7"/>' +
    '<circle class="pa-popline" cx="584" cy="351" r="7"/>' +
    '<circle class="pa-popline" cx="620" cy="351" r="7"/>' +
    '</g>';

  // 旗杆与网点旗
  out += '<g data-el="flagpole">' +
    '<path class="pa-line" d="M904 350 V196"/>' +
    '<path fill="url(#pa-dot)" d="M904 200 L958 210 L904 222 Z"/>' +
    '<path class="pa-line" d="M904 200 L958 210 L904 222"/>' +
    '<rect class="pa-ink" x="894" y="346" width="20" height="6"/>' +
    '</g>';

  out += '<g class="pa-thin" data-el="mech-lines"><path d="M36 304 V300 M438 300 V304 M0 236 H1000 M0 304 H1000 M0 340 H1000 M0 356 H1000"/></g>';
  return doc(out);
}

/* ---------------- 2. 老周的笔记本（桌面俯视） ---------------- */
export function renderNotebook() {
  const rnd = prng(SEED + 11);
  let out = '<rect class="pa-bg" width="1000" height="372"/>';
  out += '<g data-el="desk">' +
    '<rect class="pa-line" x="26" y="20" width="948" height="336"/>' +
    '<path class="pa-ink" fill-opacity=".07" d="M26 20 H170 V356 H26 Z"/>' +
    '<path class="pa-thin" d="M420 20 V34 M588 356 V342 M962 140 H948"/>' +
    '</g>';

  // 散页草图与投影
  out += '<g data-el="loose-sheet">' +
    '<path class="pa-ink" fill-opacity=".12" d="M674 122 L839 138 L823 264 L657 248 Z"/>' +
    '<path class="pa-popline" d="M664 114 L829 130 L813 254 L648 238 Z"/>' +
    '<g class="pa-thin"><path d="M690 146 L788 156 M692 162 L770 170 M696 184 L798 194 M686 204 L744 210 M700 222 L760 229"/></g>' +
    '<path class="pa-line" d="M716 166 L748 174 L734 196 Z M748 174 L776 184"/>' +
    '</g>';

  // 半开的抽屉
  out += '<g data-el="drawer">' +
    '<path class="pa-ink" fill-opacity=".16" d="M74 258 L336 250 L344 352 L82 360 Z"/>' +
    '<path class="pa-ink" d="M62 236 H318 V266 H62 Z"/>' +
    '<path class="pa-popline" d="M62 250 L82 258 H334 V342 H98 L62 332 Z"/>' +
    '<path class="pa-line" d="M82 258 V342 M180 258 V342 M276 258 V342 M82 300 H334"/>' +
    '<path class="pa-pop" d="M98 270 H170 V294 H98 Z M190 266 H268 V302 H190 Z"/>' +
    '<path class="pa-line" d="M98 270 H170 V294 H98 Z M190 266 H268 V302 H190 Z"/>' +
    '<rect fill="url(#pa-dot)" x="198" y="272" width="54" height="22"/>' +
    '<path class="pa-line" d="M198 272 H252 V294 H198 Z M198 283 H252"/>' +
    '<path class="pa-line" d="M152 242 H228 M176 236 V248"/>' +
    '</g>';

  // 摊开的笔记本：封皮、双页、字迹横线意象、便签
  out += '<g data-el="notebook">' +
    '<path class="pa-ink" fill-opacity=".15" d="M346 124 L724 112 L732 300 L354 312 Z"/>' +
    '<path class="pa-ink" d="M328 106 L706 94 L714 286 L336 298 Z"/>' +
    '<path class="pa-pop" d="M338 114 L512 110 L516 280 L342 284 Z"/>' +
    '<path class="pa-pop" d="M512 110 L698 104 L702 274 L516 280 Z"/>' +
    '<path class="pa-line" d="M338 114 L512 110 L516 280 L342 284 Z M512 110 L698 104 L702 274 L516 280 Z M514 110 L518 280"/>' +
    '<path fill="url(#pa-dot)" d="M662 100 L702 98 L702 122 L662 124 Z"/>' +
    '<g class="pa-thin">' +
    (() => {
      let s = '';
      for (let i = 0; i < 7; i += 1) {
        const y = 134 + i * 20;
        const w = 78 + rnd() * 80;
        s += 'M358 ' + y + ' H' + Math.round(358 + w) + ' ';
        if (rnd() > 0.4) s += 'M' + Math.round(346 + w) + ' ' + y + ' H' + Math.round(420 + rnd() * 56) + ' ';
      }
      for (let i = 0; i < 8; i += 1) {
        const y = 130 + i * 18;
        const w = 70 + rnd() * 90;
        s += 'M532 ' + y + ' H' + Math.round(532 + w) + ' M' + Math.round(532 + w + 8) + ' ' + y + ' H' + Math.round(Math.min(688, 532 + w + 26 + rnd() * 40)) + ' ';
      }
      return s;
    })() +
    '</g>' +
    '<path class="pa-line" d="M376 232 L410 246 L438 228 L468 238 M410 246 V258"/>' +
    '</g>';

  // 铅笔斜压在右页上
  out += '<g data-el="pencil" transform="rotate(-18 640 244)">' +
    '<path class="pa-ink" fill-opacity=".14" d="M556 250 H716 L736 256 L716 262 H556 Z"/>' +
    '<rect class="pa-ink" x="560" y="236" width="152" height="10"/>' +
    '<rect fill="url(#pa-dot)" x="592" y="237" width="56" height="8"/>' +
    '<path class="pa-ink" d="M712 236 L734 241 L712 246 Z"/>' +
    '<rect class="pa-popline" x="546" y="236" width="14" height="10"/>' +
    '</g>';

  // 台灯一角：灯罩、支臂、光斑网点
  out += '<g data-el="lamp">' +
    '<path fill="url(#pa-dot)" opacity=".5" d="M760 126 L884 106 L966 278 L674 278 Z"/>' +
    '<path class="pa-line" d="M972 56 L852 82 L812 104"/>' +
    '<path class="pa-ink" d="M760 108 L844 82 L876 142 L794 166 Z"/>' +
    '<path class="pa-popline" d="M794 130 L860 112"/>' +
    '<circle class="pa-ink" cx="974" cy="54" r="22"/>' +
    '<path class="pa-cut" d="M958 46 A22 22 0 0 1 988 62"/>' +
    '</g>';

  // 纸堆、杯子水渍、橡皮屑：有人在用的痕迹
  out += '<g data-el="desk-traces">' +
    '<path class="pa-ink" fill-opacity=".1" d="M748 292 L928 282 L938 354 L758 366 Z"/>' +
    '<path class="pa-popline" d="M736 282 L916 272 L926 344 L746 356 Z M742 298 L922 288 M746 318 L926 308"/>' +
    '<circle class="pa-line" cx="742" cy="246" r="22" opacity=".5"/>' +
    '<circle class="pa-line" cx="742" cy="246" r="17" opacity=".3"/>' +
    '<g class="pa-thin"><path d="M880 156 L904 164 M892 146 L908 170 M278 306 L292 318 M300 302 L312 314"/></g>' +
    '</g>';
  return doc(out);
}

/* ---------------- 3. 董事会 ---------------- */
export function renderBoard() {
  let out = '<rect class="pa-bg" width="1000" height="372"/>';

  // 顶灯与光束网点
  out += '<g data-el="ceiling-lights">';
  [130, 430, 730].forEach((x, i) => {
    out += '<rect class="pa-ink" x="' + x + '" y="18" width="118" height="8"/>' +
      '<rect class="pa-pop" x="' + (x + 8) + '" y="26" width="102" height="3"/>' +
      '<path fill="url(#pa-dot)" opacity=".35" d="M' + (x + 18) + ' 30 L' + (x + 100) + ' 30 L' + (x + 150 - i * 14) + ' 214 L' + (x - 30 + i * 8) + ' 214 Z"/>';
  });
  out += '</g>';

  // 投影幕：产能曲线
  let nodes = '';
  const pts = [[352, 156], [404, 152], [452, 140], [506, 122], [558, 108], [612, 99], [666, 95], [716, 91]];
  pts.forEach((p) => { nodes += '<circle class="pa-over" cx="' + p[0] + '" cy="' + p[1] + '" r="4"/>'; });
  out += '<g data-el="screen">' +
    '<rect class="pa-ink" x="292" y="40" width="476" height="9"/>' +
    '<rect class="pa-popline" x="306" y="54" width="448" height="130"/>' +
    '<path class="pa-thin" d="M306 54 V184 M306 184 H754"/>' +
    '<g class="pa-thin"><path d="M332 164 V76 M332 164 H728 M332 108 H728 M332 136 H728 M388 164 V158 M444 164 V158 M500 164 V158 M556 164 V158 M612 164 V158 M668 164 V158"/></g>' +
    '<path class="pa-line" stroke-width="2.2" d="M340 160 L392 156 L430 146 L472 132 L520 112 L566 100 L618 94 L668 91 L716 88"/>' +
    '<path class="pa-thin" stroke-dasharray="5 5" d="M340 132 L716 132"/>' +
    nodes +
    '</g>';

  // 墙面与地脚线
  out += '<path class="pa-thin" d="M0 204 H1000 M306 204 V220 M754 204 V220"/>';

  // 长会议桌（透视梯形）
  out += '<g data-el="table">' +
    '<path class="pa-ink" d="M276 214 H724 L886 300 H114 Z"/>' +
    '<path class="pa-ink" d="M114 300 H886 V314 H114 Z"/>' +
    '<path fill="url(#pa-dot)" opacity=".5" d="M396 224 H612 L704 276 H304 Z"/>' +
    '<path class="pa-thin" stroke="var(--panel2)"><path d="M304 230 H696 M246 252 H756 M190 276 H812 M146 296 H854"/></g>' +
    '<path class="pa-pop" d="M378 238 L456 234 L464 252 L386 256 Z M620 238 L698 242 L690 260 L612 256 Z"/>' +
    '<path class="pa-popline" d="M520 240 L560 238 L564 250 L524 252 Z"/>' +
    '<circle class="pa-popline" cx="720" cy="264" r="9"/>' +
    '<circle class="pa-popline" cx="262" cy="266" r="8"/>' +
    '<path class="pa-thin" stroke="var(--panel2)" d="M600 270 L690 274 M237 274 L288 276"/>' +
    '</g>';

  // 人物剪影：背对镜头（近景头部 + 肩部，裁到画框下沿）
  const people = [
    { x: 126, y: 292, r: 24, w: 78 },
    { x: 356, y: 308, r: 21, w: 66 },
    { x: 656, y: 302, r: 23, w: 72 },
    { x: 884, y: 288, r: 25, w: 82 }
  ];
  out += '<g data-el="people">';
  people.forEach((p) => {
    out += '<circle class="pa-ink" cx="' + p.x + '" cy="' + p.y + '" r="' + p.r + '"/>' +
      '<path class="pa-ink" d="M' + (p.x - p.w) + ' 372 L' + (p.x - p.w + 8) + ' ' + (p.y + 38) + ' Q' + p.x + ' ' + (p.y + 16) + ' ' + (p.x + p.w - 8) + ' ' + (p.y + 38) + ' L' + (p.x + p.w) + ' 372 Z"/>';
  });
  out += '</g>';
  return doc(out);
}

/* ---------------- 4. 首飞 ---------------- */
export function renderRunway() {
  const rnd = prng(SEED + 37);
  let out = '<rect class="pa-bg" width="1000" height="372"/>';
  out += skyDots(rnd, 20, 980, 124, 204);
  out += '<g data-el="sun"><circle fill="url(#pa-dot)" cx="816" cy="150" r="26"/></g>';

  // 远处机库剪影与小塔台
  out += '<g data-el="tower">' +
    '<path class="pa-ink" fill-opacity=".2" d="M0 220 V206 H84 V198 H152 V210 H244 V200 H330 V220 Z"/>' +
    '<path class="pa-ink" d="M858 220 V182 H868 V220 Z M852 182 V170 H874 V170 H874 182 Z M859 170 V150 M851 158 H867"/>' +
    '<path class="pa-line" d="M842 182 H884"/>' +
    '</g>';

  // 跑道：透视线、中线、跑道灯
  let mid = '';
  let lights = '';
  for (let i = 0; i < 8; i += 1) {
    const t = (i + 0.45) / 8;
    const y = 214 + t * 158;
    const w = 3 + t * 18;
    mid += '<rect class="pa-over" x="' + f(510 - w / 2) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(4 + t * 10) + '"/>';
  }
  for (let i = 0; i < 8; i += 1) {
    const t = (i + 0.55) / 8;
    const y = 214 + t * 158;
    const lx = 470 + (128 - 470) * t;
    const rx = 552 + (882 - 552) * t;
    const r = 1.3 + t * 2.6;
    lights += '<circle cx="' + f(lx) + '" cy="' + f(y) + '" r="' + f(r) + '"/><circle cx="' + f(rx) + '" cy="' + f(y) + '" r="' + f(r) + '"/>';
  }
  out += '<g data-el="runway">' +
    '<path class="pa-ink" fill-opacity=".14" d="M470 214 H552 L882 372 H128 Z"/>' +
    '<g class="pa-line"><path d="M470 214 L128 372 M552 214 L882 372"/></g>' +
    '<g class="pa-over">' + mid + '</g>' +
    '<g class="pa-over" data-el="runway-lights">' + lights + '</g>' +
    '</g>';

  // 起飞中的飞机：机头抬起、起落架刚离地
  out += '<g data-el="shadow"><ellipse class="pa-ink" fill-opacity=".16" cx="644" cy="270" rx="112" ry="13"/></g>';
  out += '<g data-el="aircraft">' +
    '<path class="pa-ink" d="M812 160 L804 172 L610 216 L520 236 L500 232 L512 214 L640 188 L804 152 Z"/>' +
    '<path class="pa-paper" d="M770 166 L800 158 L798 166 L768 173 Z"/>' +
    '<path class="pa-line" d="M770 166 L800 158 L798 166 L768 173 Z"/>' +
    '<path fill="url(#pa-dot)" d="M560 226 L696 190 L710 194 L572 231 Z"/>' +
    '<path class="pa-ink" d="M668 200 L612 244 L548 256 L632 208 Z"/>' +
    '<path class="pa-ink" d="M604 226 L640 217 L648 228 L612 238 Z"/>' +
    '<path class="pa-line" d="M610 228 L642 220"/>' +
    '<path class="pa-ink" d="M512 214 L524 164 L552 162 L560 202 Z"/>' +
    '<path class="pa-ink" d="M500 232 L462 232 L490 226 Z"/>' +
    '<g class="pa-line"><path d="M620 214 L632 232 M748 180 L756 198 M540 190 L560 180"/></g>' +
    '<circle class="pa-popline" cx="632" cy="236" r="6"/>' +
    '<circle class="pa-popline" cx="756" cy="202" r="5"/>' +
    '</g>';

  // 尾流/速度线
  out += '<g class="pa-thin" data-el="air-flow"><path d="M424 246 H506 M442 258 H500 M520 268 H570 M820 150 L862 146"/></g>';
  return doc(out);
}
