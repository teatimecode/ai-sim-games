/* 主题文字对比度审计：在真实页面里按 alpha 合成文字色与有效背景，计算 WCAG 对比度。
   用法：node qa/theme-audit.mjs
   依赖：本机 Chromium、Node 22 内置 WebSocket；结果写入 qa/theme-audit.json。 */
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const QA_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(QA_DIR, '..');
const REPO = resolve(ROOT, '../..');
const OUT = resolve(QA_DIR, 'theme-audit.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json'
};

function buildHash() {
  const files = ['index.html', 'engine.js', 'gantt-links.js', 'lin.js', 'assets/lin-avatar.js', 'ui.js', 'lineart.js', 'a11y.js', 'game.css', 'codex.js', 'scene/geometry.js', 'scene/shop-scene.js', 'scene/scene-runtime.js', 'scene/prologue-shots.js', 'story.js', 'avg-chapters.js', 'avg.js'];
  const h = createHash('sha256');
  for (const f of files) {
    if (f === 'index.html') {
      const html = readFileSync(resolve(ROOT, f), 'utf8').replace(/\?v=[0-9A-Za-z_-]+/g, '?v=__V__');
      h.update(Buffer.from(html, 'utf8'));
    } else {
      h.update(readFileSync(resolve(ROOT, f)));
    }
  }
  return h.digest('hex').slice(0, 16);
}

function startServer() {
  return new Promise((res) => {
    const server = http.createServer(async (req, resp) => {
      try {
        const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        const file = join(REPO, normalize(p).replace(/^\/+/, ''));
        if (!file.startsWith(REPO)) { resp.writeHead(403); resp.end(); return; }
        const buf = await readFile(file);
        resp.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
        resp.end(buf);
      } catch (e) { resp.writeHead(404); resp.end('not found'); }
    });
    server.listen(0, '127.0.0.1', () => res(server));
  });
}

async function cdpJson(port, path) {
  const r = await fetch('http://127.0.0.1:' + port + path);
  return r.json();
}

const AUDIT_IN_PAGE = `(() => {
  function parseColor(str) {
    const s = String(str || '').trim();
    if (!s) return null;
    if (s[0] === '#') {
      let h = s.slice(1);
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      if (h.length === 6 || h.length === 8) {
        return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
      }
      return null;
    }
    const m = /^rgba?\\(([^)]+)\\)$/.exec(s);
    if (!m) return null;
    const p = m[1].split(/[,\\s/]+/).map(Number);
    if (p.length < 3 || p.slice(0, 3).some((v) => Number.isNaN(v))) return null;
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 && !Number.isNaN(p[3]) ? p[3] : 1 };
  }
  function over(fg, bg) {
    const a = fg.a;
    return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
  }
  function channel(v) { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function lum(c) { return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b); }
  function contrast(a, b) {
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function effectiveBg(el) {
    const layers = [];
    let n = el;
    while (n && n.nodeType === 1) {
      const cs = getComputedStyle(n);
      const c = parseColor(cs.backgroundColor);
      if (c && c.a > 0) {
        layers.push(c);
        if (c.a >= 0.999) break;
      }
      n = n.parentElement;
    }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    if (layers.length && layers[layers.length - 1].a >= 0.999) bg = layers.pop();
    for (let i = layers.length - 1; i >= 0; i -= 1) bg = over(layers[i], bg);
    return bg;
  }
  function effectiveColor(el) {
    const cs = getComputedStyle(el);
    const c = parseColor(cs.color);
    if (!c) return { r: 0, g: 0, b: 0, a: 1 };
    let op = 1;
    let n = el;
    while (n && n.nodeType === 1) {
      const o = parseFloat(getComputedStyle(n).opacity);
      if (!Number.isNaN(o)) op *= o;
      n = n.parentElement;
    }
    c.a = Math.max(0, Math.min(1, c.a * op));
    return c;
  }
  function selectorOf(el) {
    const parts = [];
    let n = el;
    while (n && n.nodeType === 1 && parts.length < 5) {
      const tag = n.tagName.toLowerCase();
      if (tag === 'html' || tag === 'body') { parts.unshift(tag); break; }
      let p = tag;
      if (n.id) p += '#' + n.id;
      else if (n.classList && n.classList.length) p += '.' + Array.from(n.classList).slice(0, 2).join('.');
      parts.unshift(p);
      n = n.parentElement;
    }
    return parts.join(' > ');
  }
  function decorativeText(text) {
    return /^[\\s·•—–\\-_/|:：.,，。;；、()（）\\[\\]{}<>+×÷=~*#№]+$/.test(text);
  }
  function decorativeSelector(el) {
    return !!el.closest('.corner, .stamp, .q, .brand .code, .gi, .pace .pb em, .src');
  }
  const seen = new Set();
  const failures = [];
  let checked = 0;
  let decorative = 0;
  let skippedDisabled = 0;
  let skippedTransparent = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
  let node;
  while ((node = walker.nextNode())) {
    const text = (node.nodeValue || '').replace(/\\s+/g, ' ').trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el) continue;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = Array.from(range.getClientRects());
    const visible = rects.some((r) => r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight);
    if (!visible) continue;
    const cs = getComputedStyle(el);
    const baseColor = parseColor(cs.color);
    if (!baseColor || baseColor.a <= 0.01) { skippedTransparent += 1; continue; }
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') continue;
    if (parseFloat(cs.opacity) <= 0.01) continue;
    if (el.closest('button:disabled, input:disabled, select:disabled, textarea:disabled, [aria-disabled="true"]')) { skippedDisabled += 1; continue; }
    const isDeco = decorativeSelector(el) || decorativeText(text);
    if (isDeco) { decorative += 1; continue; }
    const size = parseFloat(cs.fontSize) || 12;
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const large = size >= 18 || (weight >= 700 && size >= 14);
    const required = large ? 3.0 : 4.5;
    const bg = effectiveBg(el);
    const fgRaw = effectiveColor(el);
    const fg = over(fgRaw, bg);
    const ratio = contrast(fg, bg);
    checked += 1;
    if (ratio + 0.005 < required) {
      const selector = selectorOf(el);
      const key = selector + '|' + required + '|' + ratio.toFixed(2) + '|' + text.slice(0, 18);
      if (seen.has(key)) continue;
      seen.add(key);
      failures.push({
        selector,
        text: text.length > 42 ? text.slice(0, 41) + '…' : text,
        fontSize: +size.toFixed(2),
        fontWeight: weight,
        required,
        contrast: +ratio.toFixed(2),
        color: 'rgba(' + [fgRaw.r, fgRaw.g, fgRaw.b].map((v) => Math.round(v)).join(',') + ',' + fgRaw.a.toFixed(2) + ')',
        background: 'rgb(' + [bg.r, bg.g, bg.b].map((v) => Math.round(v)).join(',') + ')'
      });
    }
  }
  failures.sort((a, b) => a.contrast - b.contrast);
  const focus = {};
  ['.dept .dn', '.dept .dc', '.dept .ds', '.dept.on .dn', '.dept.on .dc', '.dept.on .ds'].forEach((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const cs2 = getComputedStyle(el);
    const bg2 = effectiveBg(el);
    const fgRaw2 = effectiveColor(el);
    const fg2 = over(fgRaw2, bg2);
    const size2 = parseFloat(cs2.fontSize) || 12;
    const weight2 = parseInt(cs2.fontWeight, 10) || 400;
    const required2 = (size2 >= 18 || (weight2 >= 700 && size2 >= 14)) ? 3.0 : 4.5;
    focus[sel] = {
      text: (el.textContent || '').trim().slice(0, 32),
      contrast: +contrast(fg2, bg2).toFixed(2),
      required: required2,
      pass: contrast(fg2, bg2) + 0.005 >= required2,
      color: 'rgba(' + [fgRaw2.r, fgRaw2.g, fgRaw2.b].map((v) => Math.round(v)).join(',') + ',' + fgRaw2.a.toFixed(2) + ')',
      background: 'rgb(' + [bg2.r, bg2.g, bg2.b].map((v) => Math.round(v)).join(',') + ')'
    };
  });
  return {
    checked,
    focus,
    decorativeSkipped: decorative,
    disabledSkipped: skippedDisabled,
    transparentSkipped: skippedTransparent,
    failureCount: failures.length,
    failures: failures.slice(0, 120),
    minContrast: failures.length ? failures[0].contrast : null
  };
})()`;

async function withPage(run) {
  const server = await startServer();
  const webPort = server.address().port;
  const debugPort = 9500 + Math.floor(Math.random() * 300);
  const profile = '/tmp/aircraft-theme-audit-' + process.pid;
  const args = [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--window-size=1440,900',
    '--user-data-dir=' + profile, '--remote-debugging-port=' + debugPort,
    'about:blank'
  ];
  const chrome = spawn('chromium', args, { stdio: 'ignore' });
  let ws = null;
  try {
    let target = null;
    for (let i = 0; i < 60 && !target; i += 1) {
      await sleep(200);
      try {
        const list = await cdpJson(debugPort, '/json/list');
        target = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      } catch (e) { /* wait */ }
    }
    if (!target) throw new Error('chromium CDP target not found');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    let id = 0;
    const pending = new Map();
    const errors = [];
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text || 'exception');
    };
    await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
    const send = (method, params) => new Promise((res) => {
      const i = ++id;
      pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params: params || {} }));
    });
    await send('Runtime.enable');
    await send('Page.enable');
    const result = await run({ send, webPort, errors });
    return result;
  } finally {
    if (ws) { try { ws.close(); } catch (e) { /* ignore */ } }
    try { chrome.kill('SIGKILL'); } catch (e) { /* ignore */ }
    if (chrome.exitCode === null) {
      await new Promise((res) => {
        const t = setTimeout(res, 1500);
        chrome.once('exit', () => { clearTimeout(t); res(); });
      });
    }
    for (let i = 0; i < 6; i += 1) {
      try { await rm(profile, { recursive: true, force: true }); break; }
      catch (e) { await sleep(150); }
    }
    server.close();
  }
}

export async function runThemeAudit(opts) {
  const o = opts || {};
  const result = await withPage(async ({ send, webPort }) => {
    const themes = {};
    for (const theme of ['paper', 'sky', 'industrial']) {
      await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
      await send('Page.navigate', { url: 'http://127.0.0.1:' + webPort + '/games/aircraft-manufacturer/index.html?skipCover=1&skipIntro=1&noClassicEvent=1&theme=' + theme });
      await sleep(900);
      const evalRes = await send('Runtime.evaluate', { expression: AUDIT_IN_PAGE, returnByValue: true, awaitPromise: true });
      if (evalRes.result && evalRes.result.exceptionDetails) {
        throw new Error('theme audit evaluate failed: ' + JSON.stringify(evalRes.result.exceptionDetails));
      }
      const data = evalRes.result && evalRes.result.result ? evalRes.result.result.value : null;
      if (!data) throw new Error('theme audit returned empty result for ' + theme);
      const frozen = theme === 'paper';
      themes[theme] = {
        theme,
        viewport: '1440x900',
        frozen,
        enforced: !frozen,
        pass: frozen ? true : data.failureCount === 0,
        ...data,
        legacyLowContrast: frozen ? data.failureCount : 0
      };
    }
    return themes;
  });
  const out = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    buildHash: buildHash(),
    method: 'Chromium 可见文本节点遍历：文字 alpha 与祖先透明度合成后，按 WCAG sRGB 相对亮度对最近不透明祖先背景（含半透明背景叠层）计算对比度；正文 ≥4.5:1，≥18px 或 bold ≥14px ≥3:1。paper 为逐字节锁定的线上基线不设门槛，sky 与 industrial 为强制审计主题。',
    pass: result.paper.pass && result.sky.pass && result.industrial.pass,
    themes: result
  };
  if (!o.noWrite) await writeFile(OUT, JSON.stringify(out, null, 2) + '\n');
  return out;
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const out = await runThemeAudit();
  for (const k of ['paper', 'sky', 'industrial']) {
    const t = out.themes[k];
    console.log(k + ': ' + (t.frozen ? 'FROZEN baseline' : (t.pass ? 'PASS' : 'FAIL')) + ' checked=' + t.checked + ' failures=' + t.failureCount + ' decorative=' + t.decorativeSkipped + (t.frozen ? ' legacyLowContrast=' + t.legacyLowContrast : ''));
    t.failures.slice(0, 12).forEach((f) => console.log('  ' + f.contrast + '<' + f.required + ' ' + f.selector + ' "' + f.text + '" ' + f.color + ' on ' + f.background));
  }
  console.log('theme-audit ' + (out.pass ? 'PASS' : 'FAIL') + ' build=' + out.buildHash);
  process.exitCode = out.pass ? 0 : 1;
}
