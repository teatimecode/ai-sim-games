/* 序章「厂区」程序化矢量插画样张
   导出 renderYard(kind)：kind = 'litho'（双色石印海报）| 'iso'（等距线稿 + 淡彩）。
   约束：颜色只引用 game.css 已有 CSS 变量；固定种子；纯代码；
   无文字、无位图、无外链、无字体、无动效（reduced-motion 自动静止）。 */

const SEED = 20260419;
const YARD_W = 1000;
const YARD_H = 372;

function prng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function n(v) { return (Math.round(v * 10) / 10).toString(); }

/* ---------------- A. 双色石印 / 工业海报风 ---------------- */
function renderLitho() {
  const rnd = prng(SEED);
  const css =
    '.pa-l-bg,.pa-l-pop{fill:var(--panel2)}' +
    '.pa-l-ink{fill:var(--ink)}.pa-l-acc{fill:var(--amber)}' +
    '.pa-l-popline{fill:var(--panel2);stroke:var(--ink);stroke-width:1}' +
    '.pa-l-line{stroke:var(--ink);fill:none;stroke-width:1;vector-effect:non-scaling-stroke}' +
    '.pa-l-thin{stroke:var(--ink);fill:none;stroke-width:.65}' +
    '.pa-l-cut{stroke:var(--panel2);fill:none;stroke-width:.9}';

  // 天空网点渐变：右上密、左下疏；只用 --ink 圆点，不靠模糊
  let dots = '';
  for (let row = 0; row < 10; row += 1) {
    const y = 22 + row * 14;
    for (let col = 0; col < 22; col += 1) {
      const x = 462 + col * 24 + (row % 2) * 12;
      if (x > 986) continue;
      const dx = (x - 806) / 340, dy = (y - 112) / 130;
      const d = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
      if (d < 0.16) continue;
      const rad = 0.6 + d * 3.6;
      const jx = (rnd() - 0.5) * 5, jy = (rnd() - 0.5) * 5;
      const op = 0.18 + d * 0.55;
      dots += '<circle cx="' + n(x + jx) + '" cy="' + n(y + jy) + '" r="' + n(rad) + '" fill-opacity="' + op.toFixed(2) + '"/>';
    }
  }

  let win = '';
  for (let i = 0; i < 8; i += 1) {
    const x = 62 + i * 46;
    win += '<rect x="' + x + '" y="222" width="26" height="9"/>';
    win += '<rect x="' + x + '" y="240" width="26" height="9"/>';
  }

  let roofLines = '';
  for (let i = 0; i < 7; i += 1) {
    const x = 76 + i * 54;
    roofLines += 'M' + x + ' 188 L' + x + ' 208 ';
  }

  let taxiDash = '';
  for (let i = 0; i < 6; i += 1) {
    const x = 326 + i * 118;
    const w = 70 - i * 6;
    const h = 5 + i * 0.7;
    taxiDash += '<path d="M' + x + ' ' + n(338 + i * 3.2) + ' h' + w + ' v' + n(h) + ' h-' + w + ' Z"/>';
  }

  let doorRibs = '';
  for (let i = 1; i < 5; i += 1) {
    const x = 196 + i * 25;
    doorRibs += 'M' + x + ' 218 V302 ';
  }

  const svg =
    '<svg viewBox="0 0 ' + YARD_W + ' ' + YARD_H + '" preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%;display:block">' +
    '<defs><style>' + css + '</style>' +
    '<pattern id="pa-l-dot" width="6" height="6" patternUnits="userSpaceOnUse"><circle class="pa-l-acc" cx="3" cy="3" r="1.8"/></pattern></defs>' +
    '<rect class="pa-l-bg" width="' + YARD_W + '" height="' + YARD_H + '"/>' +
    '<g data-el="sun"><circle fill="url(#pa-l-dot)" cx="806" cy="116" r="46"/></g>' +
    '<g class="pa-l-ink" data-el="sky-halftone">' + dots + '</g>' +

    // 远景地平线剪影
    '<path class="pa-l-ink" fill-opacity=".16" data-el="far-skyline" d="M0 236 V206 H54 V198 H92 V210 H148 V194 H196 V204 H238 V190 H286 V208 H340 V196 H390 V212 H462 V188 H508 V204 H548 V200 H604 V214 H668 V196 H716 V214 H760 V186 H786 V214 H850 V200 H902 V212 H952 V198 H1000 V236 Z"/>' +
    // 天空薄云/烟带（细线）
    '<g class="pa-l-thin" opacity=".45" data-el="mech-lines"><path d="M0 168 H318 M0 182 H236 M534 62 H742 M612 76 H862"/></g>' +

    // 厂房剪影：锯齿屋顶 + 窗带
    '<g data-el="factory">' +
    '<path class="pa-l-ink" d="M36 304 V212 L92 184 V212 L148 180 V212 L204 176 V212 L260 172 V212 L316 170 V212 L372 166 V212 L438 188 V212 V304 Z"/>' +
    '<path fill="url(#pa-l-dot)" d="M36 196 L92 172 L148 168 L204 164 L260 160 L316 158 L372 154 L438 176 L438 188 L372 166 L316 170 L260 172 L204 176 L148 180 L92 184 L36 212 Z"/>' +
    '<g class="pa-l-pop">' + win + '</g>' +
    '<path class="pa-l-thin" stroke="var(--panel2)" d="' + roofLines + '"/>' +
    '<g class="pa-l-thin"><path d="M36 212 H438 M36 304 H438"/></g>' +
    '</g>' +

    // 机库大门：暖橙开口与门肋
    '<g data-el="hangar-door">' +
    '<rect class="pa-l-pop" x="196" y="216" width="126" height="88"/>' +
    '<rect fill="url(#pa-l-dot)" x="196" y="216" width="126" height="88"/>' +
    '<g class="pa-l-line"><path d="M196 216 H322 V304 H196 Z M258 216 V304 ' + doorRibs + '"/>' +
    '<path d="M210 230 H308 M210 246 H308 M210 262 H308 M210 278 H308"/></g>' +
    '<path class="pa-l-ink" d="M232 304 V268 L246 254 H274 L286 268 V304 H272 V272 L264 264 H256 L248 272 V304 Z"/>' +
    '</g>' +

    // 滑行道：压低重心的深墨色块 + 暖橙中线
    '<g data-el="taxiway">' +
    '<path class="pa-l-ink" d="M0 372 V344 L310 320 H1000 V372 Z"/>' +
    '<g class="pa-l-over">' + taxiDash + '</g>' +
    '<g class="pa-l-cut"><path d="M0 358 H1000 M310 320 H1000"/></g>' +
    '</g>' +

    // 塔台
    '<g data-el="tower">' +
    '<path class="pa-l-ink" d="M704 304 V198 H748 V304 Z"/>' +
    '<path class="pa-l-ink" d="M688 198 V166 H764 V198 Z"/>' +
    '<rect fill="url(#pa-l-dot)" x="696" y="174" width="20" height="11"/>' +
    '<rect fill="url(#pa-l-dot)" x="722" y="174" width="20" height="11"/>' +
    '<g class="pa-l-thin" stroke="var(--panel2)"><path d="M704 222 H748 M704 244 H748 M704 266 H748"/></g>' +
    '<g class="pa-l-line"><path d="M726 166 V140 M712 140 H740 M712 148 H740"/></g>' +
    '</g>' +

    // 地面设备：牵引车 + 拖车 + 轮
    '<g data-el="ground-equipment">' +
    '<path class="pa-l-ink" d="M486 338 V316 H516 L526 306 H556 V338 Z"/>' +
    '<rect class="pa-l-over" x="520" y="318" width="18" height="10"/>' +
    '<path class="pa-l-ink" d="M578 338 V320 H642 V338 Z"/>' +
    '<rect class="pa-l-over" x="578" y="328" width="64" height="5"/>' +
    '<path class="pa-l-line" d="M556 330 L578 330"/>' +
    '<circle class="pa-l-popline" cx="500" cy="342" r="8"/>' +
    '<circle class="pa-l-popline" cx="542" cy="342" r="8"/>' +
    '<circle class="pa-l-popline" cx="596" cy="342" r="8"/>' +
    '<circle class="pa-l-popline" cx="630" cy="342" r="8"/>' +
    '</g>' +

    // 旗杆与暖橙旗
    '<g data-el="flagpole">' +
    '<path class="pa-l-line" d="M876 302 V154"/>' +
    '<path fill="url(#pa-l-dot)" d="M876 158 L934 168 L876 180 Z"/>' +
    '<path class="pa-l-line" d="M876 158 L934 168 L876 180"/>' +
    '<rect class="pa-l-ink" x="866" y="300" width="20" height="6"/>' +
    '</g>' +

    // 机械细线：地面分格与高光边
    '<g class="pa-l-thin" data-el="mech-lines"><path d="M0 320 H284 M0 332 H220 M360 344 H1000 M446 356 H1000 M438 304 V330 M620 304 V330"/></g>' +
    '</svg>';
  return svg;
}

/* ---------------- B. 等距线稿 + 淡彩 ---------------- */
function renderIso() {
  const U = 0.8660254;
  const u = 21;
  const ox = 498, oy = 62;
  function iso(x, y, z) {
    return [ox + (x - z) * U * u, oy + (x + z) * 0.5 * u - y * u];
  }
  function pts(list) { return list.map((p) => n(p[0]) + ',' + n(p[1])).join(' '); }
  function poly(list, cls, attrs) {
    return '<polygon class="' + cls + '" points="' + pts(list) + '"' + (attrs ? ' ' + attrs : '') + '/>';
  }
  function ln(a, b, attrs) {
    return '<line class="pa-i-ln" x1="' + n(a[0]) + '" y1="' + n(a[1]) + '" x2="' + n(b[0]) + '" y2="' + n(b[1]) + '"' + (attrs ? ' ' + attrs : '') + '/>';
  }
  function box(x, y0, z, w, h, d, attrs) {
    const A = iso(x, y0 + h, z), B = iso(x + w, y0 + h, z), C = iso(x + w, y0 + h, z + d), D = iso(x, y0 + h, z + d);
    const B0 = iso(x + w, y0, z), C0 = iso(x + w, y0, z + d), D0 = iso(x, y0, z + d);
    return '<g' + (attrs ? ' ' + attrs : '') + '>' +
      poly([A, B, C, D], 'pa-i-t') +
      poly([B, B0, C0, C], 'pa-i-c') +
      poly([D, C, C0, D0], 'pa-i-w') +
      '</g>';
  }
  function rectOnZface(x, z, y0, wy, wx, h, attrs) {
    // 位于 z 面的矩形（x 方向宽 wx，y 方向高 h）
    return poly([iso(x, y0, z), iso(x + wx, y0, z), iso(x + wx, y0 + h, z), iso(x, y0 + h, z)], 'pa-i-ln', attrs);
  }

  const css =
    '.pa-i-bg{fill:var(--panel2)}' +
    '.pa-i-ln,.pa-i-t,.pa-i-c,.pa-i-w{stroke:var(--ink);stroke-width:1;fill:none;vector-effect:non-scaling-stroke}' +
    '.pa-i-t{fill:var(--panel2)}.pa-i-c{fill:var(--ink-10)}.pa-i-w{fill:var(--desk)}';

  let html = '';
  html += '<rect class="pa-i-bg" width="' + YARD_W + '" height="' + YARD_H + '"/>';

  // 停机场坪：大块等距平板 + 分格虚线
  html += '<g data-el="apron">' +
    poly([iso(-1, 0, 4.2), iso(22.5, 0, 4.2), iso(22.5, 0, 7.6), iso(-1, 0, 7.6)], 'pa-i-w') +
    '<path class="pa-i-ln" stroke-dasharray="7 5" d="M' + pts([iso(0.5, 0, 6.2)]) + ' L' + pts([iso(21, 0, 6.2)]) + ' M' + pts([iso(6, 0, 4.7)]) + ' L' + pts([iso(6, 0, 7.1)]) + ' M' + pts([iso(16.4, 0, 4.7)]) + ' L' + pts([iso(16.4, 0, 7.1)]) + '"/>' +
    '</g>';

  // 厂房：长条体块 + 锯齿天窗带 + 窗格
  html += '<g data-el="factory">' +
    box(1.6, 0, 1.4, 10.2, 2.1, 3.4) +
    // 屋顶天窗带
    poly([iso(2.6, 2.1, 2.0), iso(4.4, 2.1, 2.0), iso(4.4, 2.1, 4.2), iso(2.6, 2.1, 4.2)], 'pa-i-c') +
    poly([iso(5.4, 2.1, 2.0), iso(7.2, 2.1, 2.0), iso(7.2, 2.1, 4.2), iso(5.4, 2.1, 4.2)], 'pa-i-c') +
    poly([iso(8.2, 2.1, 2.0), iso(10.0, 2.1, 2.0), iso(10.0, 2.1, 4.2), iso(8.2, 2.1, 4.2)], 'pa-i-c') +
    // 正面窗格
    rectOnZface(2.6, 4.8, 0.75, 0, 1.5, 0.55) +
    rectOnZface(4.8, 4.8, 0.75, 0, 1.5, 0.55) +
    rectOnZface(7.0, 4.8, 0.75, 0, 1.5, 0.55) +
    rectOnZface(9.2, 4.8, 0.75, 0, 1.5, 0.55) +
    ln(iso(1.6, 2.1, 4.8), iso(11.8, 2.1, 4.8)) +
    ln(iso(5.2, 0, 4.8), iso(5.2, 2.1, 4.8)) +
    ln(iso(8.4, 0, 4.8), iso(8.4, 2.1, 4.8)) +
    '</g>';

  // 机库：大体块 + 大门 + 屋顶脊线
  html += '<g data-el="hangar">' +
    box(13.2, 0, 1.2, 6.0, 2.9, 4.5) +
    poly([iso(14.4, 0, 5.7), iso(18.0, 0, 5.7), iso(18.0, 2.2, 5.7), iso(14.4, 2.2, 5.7)], 'pa-i-c') +
    ln(iso(14.4, 0.55, 5.7), iso(18.0, 0.55, 5.7)) +
    ln(iso(14.4, 1.1, 5.7), iso(18.0, 1.1, 5.7)) +
    ln(iso(14.4, 1.65, 5.7), iso(18.0, 1.65, 5.7)) +
    ln(iso(16.2, 0, 5.7), iso(16.2, 2.2, 5.7)) +
    ln(iso(13.2, 2.9, 3.45), iso(19.2, 2.9, 3.45)) +
    rectOnZface(14.7, 1.2, 0.35, 0, 1.2, 0.5) +
    rectOnZface(16.7, 1.2, 0.35, 0, 1.2, 0.5) +
    '</g>';

  // 停场小型飞机轮廓（辅助尺度）
  html += '<g data-el="parked-aircraft">' +
    poly([iso(3.2, 0.05, 6.4), iso(5.8, 0.05, 6.4), iso(7.0, 0.05, 5.4), iso(7.0, 0.05, 7.4), iso(5.8, 0.05, 6.4)], 'pa-i-c', 'opacity=".85"') +
    poly([iso(4.9, 0.05, 6.2), iso(5.6, 0.05, 5.5), iso(5.6, 0.05, 7.3), iso(4.9, 0.05, 6.2)], 'pa-i-ln') +
    ln(iso(3.2, 0.05, 6.4), iso(4.5, 0.05, 6.4)) +
    '</g>';

  // 牵引车 + 拖车
  const tugX = 12.4, tugZ = 5.8;
  html += '<g data-el="tug">' +
    box(tugX, 0, tugZ, 1.5, 0.55, 0.85) +
    box(tugX - 0.15, 0.55, tugZ + 0.12, 0.85, 0.45, 0.6) +
    ln(iso(tugX + 1.5, 0.25, tugZ + 0.4), iso(tugX + 2.5, 0.25, tugZ + 0.4)) +
    box(tugX + 2.5, 0, tugZ, 1.1, 0.5, 0.75) +
    '<circle class="pa-i-ln" cx="' + n(iso(tugX + 0.35, 0, tugZ + 0.85)[0]) + '" cy="' + n(iso(tugX + 0.35, 0, tugZ + 0.85)[1]) + '" r="4.5"/>' +
    '<circle class="pa-i-ln" cx="' + n(iso(tugX + 1.15, 0, tugZ + 0.85)[0]) + '" cy="' + n(iso(tugX + 1.15, 0, tugZ + 0.85)[1]) + '" r="4.5"/>' +
    '</g>';

  // 风向袋：立杆 + 三段袋体
  const wb = iso(0.6, 0, 6.5);
  const wt = iso(0.6, 2.8, 6.5);
  html += '<g data-el="windsock">' +
    ln([wb[0], wb[1]], [wt[0], wt[1]]) +
    '<path class="pa-i-w" d="M' + n(wt[0]) + ' ' + n(wt[1]) + ' L' + n(wt[0] + 52) + ' ' + n(wt[1] + 10) + ' L' + n(wt[0] + 50) + ' ' + n(wt[1] + 22) + ' L' + n(wt[0]) + ' ' + n(wt[1] + 12) + ' Z"/>' +
    '<path class="pa-i-ln" d="M' + n(wt[0]) + ' ' + n(wt[1]) + ' L' + n(wt[0] + 52) + ' ' + n(wt[1] + 10) + ' L' + n(wt[0] + 50) + ' ' + n(wt[1] + 22) + ' L' + n(wt[0]) + ' ' + n(wt[1] + 12) + ' Z"/>' +
    '<path class="pa-i-ln" d="M' + n(wt[0] + 17) + ' ' + n(wt[1] + 3) + ' L' + n(wt[0] + 19) + ' ' + n(wt[1] + 17) + ' M' + n(wt[0] + 34) + ' ' + n(wt[1] + 7) + ' L' + n(wt[0] + 35) + ' ' + n(wt[1] + 20) + '"/>' +
    '</g>';

  // 场地边界线与标注线（工程图式细线）
  html += '<g data-el="site-lines">' +
    ln(iso(-1, 0, 4.2), iso(22.5, 0, 4.2)) +
    ln(iso(22.5, 0, 4.2), iso(22.5, 0, 7.6)) +
    ln(iso(22.5, 0, 7.6), iso(-1, 0, 7.6)) +
    ln(iso(-1, 0, 7.6), iso(-1, 0, 4.2)) +
    ln(iso(1.6, 0, 0.8), iso(1.6, 0, 1.4)) +
    ln(iso(11.8, 0, 0.8), iso(11.8, 0, 1.4)) +
    ln(iso(13.2, 0, 0.6), iso(13.2, 0, 1.2)) +
    ln(iso(19.2, 0, 0.6), iso(19.2, 0, 1.2)) +
    '</g>';

  return '<svg viewBox="0 0 ' + YARD_W + ' ' + YARD_H + '" preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%;display:block">' +
    '<defs><style>' + css + '</style></defs>' + html + '</svg>';
}

export function renderYard(kind) {
  return kind === 'iso' ? renderIso() : renderLitho();
}
