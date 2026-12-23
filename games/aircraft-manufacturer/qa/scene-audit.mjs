/* 场景像素审计：在真实页面里直接读 WebGL canvas 像素，统计亮度与取样点。
   用法：node qa/scene-audit.mjs
   依赖：本机 Chromium（SwiftShader 可跑 WebGL）、Node 22 内置 WebSocket；
   不引入任何 npm 依赖。结果写入 qa/scene-audit.json。 */
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const QA_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(QA_DIR, '..');
const REPO = resolve(ROOT, '../..');
const OUT = resolve(QA_DIR, 'scene-audit.json');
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

async function main() {
  const server = await startServer();
  const webPort = server.address().port;
  const debugPort = 9400 + Math.floor(Math.random() * 400);
  const profile = '/tmp/aircraft-scene-audit-' + process.pid;
  const args = [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist', '--force-device-scale-factor=1',
    '--window-size=1440,900', '--user-data-dir=' + profile,
    '--remote-debugging-port=' + debugPort,
    'http://127.0.0.1:' + webPort + '/games/aircraft-manufacturer/index.html?qa=shop'
  ];
  const chrome = spawn('chromium', args, { stdio: 'ignore' });
  let ws = null;
  try {
    let target = null;
    for (let i = 0; i < 60 && !target; i += 1) {
      await sleep(250);
      try {
        const list = await cdpJson(debugPort, '/json/list');
        target = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl && /aircraft-manufacturer/.test(t.url || ''));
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
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error');
    };
    await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
    const send = (method, params) => new Promise((res) => {
      const i = ++id;
      pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params: params || {} }));
    });
    await send('Runtime.enable');
    await send('Page.enable');
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.result && r.result.exceptionDetails) {
        throw new Error(r.result.exceptionDetails.text || 'evaluate failed');
      }
      return r.result && r.result.result ? r.result.result.value : null;
    };
    let ready = false;
    for (let i = 0; i < 40 && !ready; i += 1) {
      await sleep(250);
      ready = await evaluate(`!!(window.__shopApi && window.ShopScene && window.ShopScene.SHOP_SCENE && window.ShopScene.SHOP_SCENE.auditProbes && document.querySelectorAll('.shopspot').length >= 3)`);
    }
    if (!ready) {
      const diag = await evaluate(`JSON.stringify({api:!!window.__shopApi, shop:!!window.ShopScene, probes:!!(window.ShopScene && window.ShopScene.SHOP_SCENE && window.ShopScene.SHOP_SCENE.auditProbes), spots:document.querySelectorAll('.shopspot').length})`);
      throw new Error('scene did not become ready: ' + diag + ' errors=' + JSON.stringify(errors));
    }
    await sleep(500);
    const raw = await evaluate(`(() => {
      const probes = window.ShopScene.SHOP_SCENE.auditProbes || [];
      var r = window.__shopApi.auditPixels(probes);
      r.reduced = window.__shopApi.reduced;
      r.quality = window.__shopApi.quality;
      return r;
    })()`);
    const p = raw.probes || {};
    const lum = (k) => (p[k] && typeof p[k].lum === 'number') ? p[k].lum : null;
    const top = lum('fuselageTop'), side = lum('fuselageSide'), ground = lum('ground');
    const topSideDiff = (top != null && side != null) ? Math.abs(top - side) : null;
    const groundDiff = (ground != null && top != null && side != null)
      ? Math.abs(ground - (top + side) / 2) : null;
    const thresholds = {
      meanRange: [0.55, 0.78],
      meanInRange: raw.mean >= 0.55 && raw.mean <= 0.78,
      nearBlackMax: 0.05,
      nearBlackOk: raw.nearBlack <= 0.05,
      topSideDiffMin: 0.10,
      topSideOk: topSideDiff != null && topSideDiff >= 0.10,
      groundDiffMin: 0.03,
      groundOk: groundDiff != null && groundDiff >= 0.03
    };
    const pass = thresholds.meanInRange && thresholds.nearBlackOk && thresholds.topSideOk && thresholds.groundOk;
    const out = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      buildHash: buildHash(),
      method: '页面内 gl.readPixels 读取 canvas 像素，7×7 取样点均值为亮度；sRGB 相对亮度 0.2126R+0.7152G+0.0722B',
      canvas: { width: raw.width, height: raw.height, reduced: raw.reduced, quality: raw.quality },
      stats: {
        meanBrightness: raw.mean,
        nearBlackRatio: raw.nearBlack,
        probes: p,
        topSideDiff,
        groundDiff
      },
      thresholds,
      pass,
      consoleErrors: errors
    };
    await writeFile(OUT, JSON.stringify(out, null, 2) + '\n');
    console.log('scene-audit', pass ? 'PASS' : 'FAIL', 'mean=' + raw.mean.toFixed(3),
      'nearBlack=' + raw.nearBlack.toFixed(3),
      'topSide=' + (topSideDiff != null ? topSideDiff.toFixed(3) : 'n/a'),
      'ground=' + (groundDiff != null ? groundDiff.toFixed(3) : 'n/a'),
      'errors=' + errors.length);
    if (!pass) process.exitCode = 1;
  } finally {
    try { if (ws) ws.close(); } catch (e) { /* ignore */ }
    try { chrome.kill('SIGKILL'); } catch (e) { /* ignore */ }
    server.close();
  }
}

main().catch((e) => {
  console.error('scene-audit ERROR:', e.message);
  process.exitCode = 1;
});
