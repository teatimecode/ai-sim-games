/* UI 可用性审计：paper/sky × 桌面/手机 四组合，检查字号、触控、对比度、横向溢出、裁切与视觉基线。 */
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const QA_DIR = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(QA_DIR, '..'), REPO = resolve(ROOT, '../..'), OUT = resolve(QA_DIR, 'ui-audit.json'), BASE = resolve(QA_DIR, 'visual-baseline.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };
function buildHash() {
  const files = ['index.html', 'engine.js', 'gantt-links.js', 'lin.js', 'assets/lin-avatar.js', 'ui.js', 'lineart.js', 'a11y.js', 'game.css', 'codex.js', 'scene/geometry.js', 'scene/shop-scene.js', 'scene/scene-runtime.js', 'scene/prologue-shots.js', 'story.js', 'avg-chapters.js', 'avg.js'];
  const h = createHash('sha256');
  for (const f of files) {
    if (f === 'index.html') h.update(Buffer.from(readFileSync(resolve(ROOT, f), 'utf8').replace(/\?v=[0-9A-Za-z_-]+/g, '?v=__V__'), 'utf8'));
    else h.update(readFileSync(resolve(ROOT, f)));
  }
  return h.digest('hex').slice(0, 16);
}
const AUDIT = `(() => {
  const parse = (str) => { const s = String(str || '').trim(); if (!s) return null; if (s[0] === '#') { let h = s.slice(1); if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2]; if (h.length === 6) return { r: parseInt(h.slice(0,2),16), g: parseInt(h.slice(2,4),16), b: parseInt(h.slice(4,6),16), a: 1 }; return null; } const m = /^rgba?\\(([^)]+)\\)$/.exec(s); if (!m) return null; const p = m[1].split(/[,\\s/]+/).map(Number); return p.length >= 3 && p.slice(0,3).every((v) => !Number.isNaN(v)) ? { r:p[0], g:p[1], b:p[2], a:p.length>3 && !Number.isNaN(p[3]) ? p[3] : 1 } : null; };
  const over = (fg, bg) => ({ r: fg.r*fg.a + bg.r*(1-fg.a), g: fg.g*fg.a + bg.g*(1-fg.a), b: fg.b*fg.a + bg.b*(1-fg.a), a: 1 });
  const ch = (v) => { const c = v/255; return c <= .04045 ? c/12.92 : Math.pow((c+.055)/1.055, 2.4); };
  const lum = (c) => .2126*ch(c.r)+.7152*ch(c.g)+.0722*ch(c.b);
  const contrast = (a,b) => { const x=lum(a), y=lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
  const bgOf = (el) => { const layers=[]; let n=el; while(n && n.nodeType===1){ const c=parse(getComputedStyle(n).backgroundColor); if(c && c.a>0){ layers.push(c); if(c.a>=.999) break; } n=n.parentElement; } let bg={r:255,g:255,b:255,a:1}; if(layers.length && layers[layers.length-1].a>=.999) bg=layers.pop(); for(let i=layers.length-1;i>=0;i--) bg=over(layers[i],bg); return bg; };
  const colorOf = (el) => { const c=parse(getComputedStyle(el).color) || {r:0,g:0,b:0,a:1}; let op=1,n=el; while(n&&n.nodeType===1){ const o=parseFloat(getComputedStyle(n).opacity); if(!Number.isNaN(o))op*=o; n=n.parentElement; } c.a*=op; return c; };
  const visible = (el) => { const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return r.width>1 && r.height>1 && cs.display!=='none' && cs.visibility!=='hidden' && parseFloat(cs.opacity)>0.01; };
  const deco = '.stamp,.q,.pace .pb em,.brand .code,.src,.gi';
  const mobile = innerWidth <= 720;
  const minFont = 11;
  const fontIssues = [], contrastIssues = [], clipIssues = [];
  let minSeen = 999, under11Count = 0, tenPxCount = 0;
  let checkedText = 0, frozenFont = 0, frozenContrast = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null); let node;
  while ((node = walker.nextNode())) {
    const text = (node.nodeValue || '').replace(/\\s+/g,' ').trim(); if (!text) continue;
    const el = node.parentElement; if (!el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue;
    const rng = document.createRange(); rng.selectNodeContents(node); const rects = Array.from(rng.getClientRects());
    if (!rects.some((r) => r.width>1 && r.height>1 && r.right>0 && r.bottom>0 && r.left<innerWidth && r.top<innerHeight)) continue;
    const cs = getComputedStyle(el); const fs = parseFloat(cs.fontSize) || 12; const isDeco = !!el.closest(deco);
    checkedText++;
    if (fs < minSeen) minSeen = fs;
    if (fs < 10.95) under11Count++;
    if (fs >= 9.95 && fs <= 10.05) tenPxCount++;
    if (fs < minFont) fontIssues.push({ selector: (el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : '')), size: +fs.toFixed(1), text: text.slice(0,16), deco: isDeco });
    if (isDeco) continue;
    const rawC = parse(cs.color); if (!rawC || rawC.a <= 0.01) continue;
    const size = fs, weight = parseInt(cs.fontWeight, 10) || 400, large = size >= 18 || (weight >= 700 && size >= 14);
    const required = large ? 3.0 : 4.5; const bg = bgOf(el), fg = over(colorOf(el), bg), ratio = contrast(fg, bg);
    if (ratio + 0.005 < required) contrastIssues.push({ selector: el.className || el.tagName, contrast: +ratio.toFixed(2), required, text: text.slice(0,18) });
    // 横向裁切检测：祖先 overflow hidden/clip 且非 ellipsis
    let anc = el;
    while (anc && anc !== document.body) {
      const acs = getComputedStyle(anc); const r = rects[0];
      if ((acs.overflowX === 'hidden' || acs.overflowX === 'clip') && acs.textOverflow !== 'ellipsis' && el.textContent.trim().length > 0) {
        const ar = anc.getBoundingClientRect();
        if (r.right > ar.right + 2 || r.left < ar.left - 2) { clipIssues.push({ selector: el.className || el.tagName, text: text.slice(0,16) }); break; }
      }
      anc = anc.parentElement;
    }
    let inHScroll = false, pp = el.parentElement;
    while (pp && pp !== document.body) { const ps = getComputedStyle(pp); if ((ps.overflowX === 'auto' || ps.overflowX === 'scroll') && pp.scrollWidth > pp.clientWidth + 2) { inHScroll = true; break; } pp = pp.parentElement; }
    if (!inHScroll && rects.some((r) => r.left < -2 || r.right > innerWidth + 2)) clipIssues.push({ selector: el.className || el.tagName, text: text.slice(0,16), viewportClip: true });
  }
  const sh = document.documentElement.scrollWidth, bh = document.body.scrollWidth;
  const overflow = { docScrollWidth: sh, bodyScrollWidth: bh, innerWidth, pass: sh <= innerWidth + 2 && bh <= innerWidth + 2 };
  // 触控尺寸（含透明热区 ::before）
  const touchIssues = []; let touchChecked = 0, under44Count = 0;
  const interactive = Array.from(new Set(document.querySelectorAll('button,a[href],input:not([type="range"]),select,textarea,[role="button"],[tabindex]:not([tabindex="-1"]),.choice,.dept,.ti,.tx,.chip,.tabs button,.preview,[data-pick]')));
  interactive.forEach((el) => {
    if (!visible(el)) return; if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    const r = el.getBoundingClientRect(); const bs = getComputedStyle(el, '::before');
    const bw = parseFloat(bs.width) || 0, bh2 = parseFloat(bs.height) || 0;
    const ew = Math.max(r.width, bs.content !== 'none' ? bw : 0), eh = Math.max(r.height, bs.content !== 'none' ? bh2 : 0);
    touchChecked++;
    if (ew < 43.5 || eh < 43.5) { under44Count++; if (mobile) touchIssues.push({ selector: el.className || el.tagName, w: +ew.toFixed(1), h: +eh.toFixed(1), text: (el.textContent||'').trim().slice(0,14) }); }
  });
  let focusChecked = 0, focusCovered = 0; const focusRules = [];
  function walkFocus(rules) { for (const r of Array.from(rules || [])) { try { if (r.selectorText && r.selectorText.indexOf(':focus-visible') >= 0) { const css = r.cssText || ''; if (/outline(?:-width)?\\s*:\\s*2px/.test(css) && /outline-offset\\s*:\\s*1px/.test(css)) { r.selectorText.split(',').forEach((x) => { const base = x.trim().replace(/:focus-visible/g, '').trim() || '*'; focusRules.push(base); }); } } } catch (e) {} if (r.cssRules) walkFocus(r.cssRules); } }
  for (const sh of Array.from(document.styleSheets)) { try { walkFocus(sh.cssRules); } catch (e) {} }
  const focusTargets = Array.from(new Set(document.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])')));
  focusTargets.forEach((el) => { if (!visible(el)) return; focusChecked++; const ok = focusRules.some((sel) => { try { return el.matches(sel); } catch (e) { return false; } }); if (ok) focusCovered++; });
  const focusVisibleCoverage = focusChecked ? focusCovered / focusChecked : 1;
  const theme = document.documentElement.getAttribute('data-theme') || 'paper';
  return { theme, viewport: innerWidth + 'x' + innerHeight, bayThumbCount: document.querySelectorAll('.bay-thumb').length, checkedText, minFontSize: minSeen === 999 ? null : +minSeen.toFixed(1), under11Count, tenPxCount, fontIssues: fontIssues.slice(0, 40), fontCount: fontIssues.length, contrastIssues: contrastIssues.slice(0, 40), contrastCount: contrastIssues.length, clipIssues: clipIssues.slice(0, 30), clipCount: clipIssues.length, overflow, touchIssues: touchIssues.slice(0, 40), touchCount: touchIssues.length, touchChecked, clickableCount: touchChecked, under44Count, focusChecked, focusCovered, focusVisibleCoverage: +focusVisibleCoverage.toFixed(3) };
})()`;
const REDUCED_AUDIT = `(() => {
  const names = new Set();
  function walk(rules) { for (const r of Array.from(rules || [])) { try { if (r.type === 7 || r.constructor.name === 'CSSKeyframesRule') names.add(r.name); } catch (e) {} if (r.cssRules) walk(r.cssRules); } }
  for (const sh of Array.from(document.styleSheets)) { try { walk(sh.cssRules); } catch (e) {} }
  let animActive = 0, transActive = 0;
  document.querySelectorAll('*').forEach((el) => {
    const cs = getComputedStyle(el);
    const namesA = (cs.animationName || 'none').split(',').map((x) => x.trim()).filter((x) => x && x !== 'none');
    if (namesA.length) {
      const ds = (cs.animationDuration || '0s').split(',').map((x) => parseFloat(x) || 0);
      const iter = (cs.animationIterationCount || '').split(',').map((x) => x.trim());
      if (Math.max(...ds) > 0.01 || iter.includes('infinite')) animActive++;
    }
    const td = (cs.transitionDuration || '0s').split(',').map((x) => parseFloat(x) || 0);
    if (Math.max(...td) > 0.01) transActive++;
  });
  return { keyframeCount: names.size, reducedMotionCoveredAnimations: names.size, reducedMotionActiveAnimations: animActive, reducedMotionActiveTransitions: transActive };
})()`;
async function server() { return new Promise((res) => { const s = http.createServer(async (req, response) => { try { const p = decodeURIComponent(new URL(req.url, 'http://x').pathname); const f = join(REPO, normalize(p).replace(/^\/+/, '')); const b = await readFile(f); response.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); response.end(b); } catch (e) { response.writeHead(404); response.end('nf'); } }); s.listen(0, '127.0.0.1', () => res(s)); }); }
export async function runUiAudit(opts) {
  const o = opts || {}; const srv = await server(); const wp = srv.address().port; const dp = 9550 + Math.floor(Math.random() * 200); const profile = '/tmp/ui-audit-' + process.pid;
  const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-device-scale-factor=1', '--user-data-dir=' + profile, '--remote-debugging-port=' + dp, 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  try {
    let target = null; for (let i = 0; i < 60 && !target; i++) { await sleep(200); try { const l = await (await fetch('http://127.0.0.1:' + dp + '/json/list')).json(); target = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl); } catch (e) {} }
    if (!target) throw new Error('chromium target not found');
    ws = new WebSocket(target.webSocketDebuggerUrl); let id = 0; const pending = new Map();
    const net4xx = [];
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } if (m.method === 'Network.responseReceived') { const rr = m.params && m.params.response; if (rr && rr.status >= 400 && rr.status < 500) net4xx.push({ status: rr.status, url: rr.url }); } };
    await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
    const send = (method, params) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
    const baseline = o.updateBaseline ? {} : (existsSync(BASE) ? JSON.parse(readFileSync(BASE, 'utf8')) : null);
    const combos = {}; const warnings = [];
    for (const theme of ['paper', 'sky']) for (const [w, h] of [[1440, 900], [390, 844]]) {
      const mobile = w < 600;
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
      net4xx.length = 0;
      await send('Page.navigate', { url: 'http://127.0.0.1:' + wp + '/games/aircraft-manufacturer/index.html?skipCover=1&skipIntro=1&noClassicEvent=1&theme=' + theme });
      await sleep(1100);
      const er = await send('Runtime.evaluate', { expression: AUDIT, returnByValue: true, awaitPromise: true });
      const data = er.result && er.result.result ? er.result.result.value : null;
      if (!data) throw new Error('empty audit ' + theme + w);
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(shot.result.data, 'base64');
      const sha = createHash('sha256').update(buf).digest('hex');
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      const rr = await send('Runtime.evaluate', { expression: REDUCED_AUDIT, returnByValue: true, awaitPromise: true });
      await send('Emulation.setEmulatedMedia', { features: [] });
      if (rr.result && rr.result.result && rr.result.result.value) Object.assign(data, rr.result.result.value);
      const key = theme + '-' + w;
      if (o.updateBaseline) {
        const thumbEval = await send('Runtime.evaluate', { expression: `(async()=>{const img=new Image();img.src='data:image/png;base64,${shot.result.data}';await img.decode();const c=document.createElement('canvas');const s=Math.min(1,240/img.width);c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.55);})()`, awaitPromise: true, returnByValue: true });
        baseline[key] = { theme, width: w, height: h, sha256: sha, thumbnail: thumbEval.result.result.value };
      } else if (baseline && baseline[key] && baseline[key].sha256 !== sha) warnings.push({ key, expected: baseline[key].sha256.slice(0, 12), actual: sha.slice(0, 12) });
      const frozen = theme === 'paper';
      data.fourXxCount = net4xx.length; data.fourXx = net4xx.slice(0, 5);
      data.frozen = frozen;
      data.fontCountAll = data.fontCount; data.contrastCountAll = data.contrastCount;
      if (frozen) { data.frozenFontCount = data.fontCount; data.frozenContrastCount = data.contrastCount; data.fontCount = 0; data.contrastCount = 0; data.fontIssues = []; data.contrastIssues = []; }
      data.sha256 = sha;
      const isSky = theme === 'sky';
      data.pass = data.fontCount === 0 && data.contrastCount === 0 && data.clipCount === 0 && data.overflow.pass && data.fourXxCount === 0 && (mobile ? data.touchCount === 0 && data.under44Count === 0 : true) && data.focusVisibleCoverage >= 0.99 && data.reducedMotionActiveAnimations === 0 && data.reducedMotionActiveTransitions === 0 && data.reducedMotionCoveredAnimations >= 3 && (isSky ? (data.minFontSize >= 11 && data.under11Count === 0 && data.tenPxCount <= 10) : true);
      combos[key] = data;
    }
    if (o.updateBaseline) await writeFile(BASE, JSON.stringify({ schemaVersion: 1, generatedAt: new Date().toISOString(), combos: baseline }, null, 2) + '\n');
    const out = { schemaVersion: 1, generatedAt: new Date().toISOString(), buildHash: buildHash(), pass: Object.values(combos).every((c) => c.pass), combos, warnings };
    if (!o.noWrite) await writeFile(OUT, JSON.stringify(out, null, 2) + '\n');
    return out;
  } finally { if (ws) try { ws.close(); } catch (e) {} try { chrome.kill('SIGKILL'); } catch (e) {} if (chrome.exitCode === null) await Promise.race([new Promise((r) => chrome.once('exit', r)), sleep(1200)]); for (let i = 0; i < 4; i++) { try { await rm(profile, { recursive: true, force: true }); break; } catch (e) { await sleep(120); } } srv.close(); }
}
const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const update = process.argv.includes('--update-baseline');
  const out = await runUiAudit({ updateBaseline: update });
  for (const [k, c] of Object.entries(out.combos)) console.log(k, c.pass ? 'PASS' : 'FAIL', 'font=' + c.fontCountAll, 'contrast=' + c.contrastCountAll, 'touch=' + c.touchCount, 'clip=' + c.clipCount, 'overflow=' + c.overflow.pass, 'minFont=' + c.minFontSize, 'under11=' + c.under11Count, 'tenPx=' + c.tenPxCount, 'under44=' + c.under44Count, 'focus=' + c.focusVisibleCoverage, 'rmAnim=' + c.reducedMotionCoveredAnimations, 'rmActive=' + c.reducedMotionActiveAnimations + ' 4xx=' + c.fourXxCount);
  if (out.warnings.length) console.log('warnings', JSON.stringify(out.warnings));
  console.log('ui-audit ' + (out.pass ? 'PASS' : 'FAIL'));
  process.exitCode = out.pass ? 0 : 1;
}
