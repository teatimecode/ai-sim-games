/* 序章四屏 3D 静帧像素审计：gl.readPixels 统计非背景占比/亮度均值/暖高光占比/主体边距。
   用法：node qa/shot-audit.mjs  结果写入 qa/shot-audit.json */
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const QA_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(QA_DIR, '..');
const REPO = resolve(ROOT, '../..');
const OUT = resolve(QA_DIR, 'shot-audit.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const KINDS = ['yard', 'notebook', 'board', 'runway'];
const THRESH = { nonBgMin: 0.35, meanMin: 0.265, meanMax: 0.52, warmMin: 0, marginMin: 0.04 };

function buildHash() {
  const files = ['index.html', 'engine.js', 'gantt-links.js', 'lin.js', 'assets/lin-avatar.js', 'ui.js', 'lineart.js', 'a11y.js', 'game.css', 'codex.js', 'scene/geometry.js', 'scene/shop-scene.js', 'scene/scene-runtime.js', 'scene/prologue-shots.js', 'story.js', 'avg-chapters.js', 'avg.js'];
  const h = createHash('sha256');
  for (const f of files) {
    if (f === 'index.html') {
      const html = readFileSync(resolve(ROOT, f), 'utf8').replace(/\?v=[0-9A-Za-z_-]+/g, '?v=__V__');
      h.update(Buffer.from(html, 'utf8'));
    } else h.update(readFileSync(resolve(ROOT, f)));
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
async function cdpJson(port, path) { const r = await fetch('http://127.0.0.1:' + port + path); return r.json(); }

async function main() {
  const server = await startServer();
  const webPort = server.address().port;
  const debugPort = 9520 + Math.floor(Math.random() * 200);
  const args = ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-device-scale-factor=1', '--window-size=1440,900', '--user-data-dir=/tmp/shot-audit-' + process.pid, '--remote-debugging-port=' + debugPort, 'http://127.0.0.1:' + webPort + '/games/aircraft-manufacturer/index.html'];
  const chrome = spawn('chromium', args, { stdio: 'ignore' });
  let ws = null;
  try {
    let target = null;
    for (let i = 0; i < 60 && !target; i += 1) {
      await sleep(250);
      try { const list = await cdpJson(debugPort, '/json/list'); target = list.find((t) => t.type === 'page' && /aircraft-manufacturer/.test(t.url || '')); } catch (e) {}
    }
    if (!target) throw new Error('chromium page target not found');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    let id = 0; const pending = new Map(); const errors = [];
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error');
    };
    await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
    const send = (method, params) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    await send('Runtime.enable'); await send('Page.enable');
    const evaluate = async (expr) => {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result && r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.text || 'evaluate failed');
      return r.result && r.result.result ? r.result.result.value : null;
    };
    for (let i = 0; i < 40; i += 1) {
      const ok = await evaluate(`!!(window.PrologueShots && document.querySelector('[data-shot]'))`);
      if (ok) break;
      await sleep(250);
    }
    const results = { desktop: {}, mobile: {} };
    for (const vp of [{ key: 'desktop', w: 1440, h: 900 }, { key: 'mobile', w: 390, h: 844 }]) {
      await send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.w < 600 });
      await send('Page.navigate', { url: 'http://127.0.0.1:' + webPort + '/games/aircraft-manufacturer/index.html' });
      for (let i = 0; i < 40; i += 1) {
        const ok = await evaluate(`!!(window.PrologueShots && document.querySelector('.proart'))`);
        if (ok) break;
        await sleep(200);
      }
      await sleep(400);
      for (const kind of KINDS) {
        const st = await evaluate(`(() => {
          const pro = document.querySelector('.proart');
          const r = pro.getBoundingClientRect();
          const w = Math.round(r.width), h = Math.round(r.height);
          const host = document.createElement('div');
          host.style.cssText = 'position:fixed;left:0;top:0;z-index:-1;width:' + w + 'px;height:' + h + 'px;';
          const c = document.createElement('canvas');
          c.style.cssText = 'display:block;width:100%;height:100%';
          host.appendChild(c); document.body.appendChild(host);
          const api = window.PrologueShots.renderShot(c, '${kind}');
          const out = api ? api.auditShot() : { error: true };
          if (api) api.dispose();
          host.remove();
          return out;
        })()`);
        results[vp.key][kind] = st;
      }
    }
    const table = { desktop: {}, mobile: {} };
    let pass = true;
    for (const vpKey of ['desktop', 'mobile']) {
      for (const kind of KINDS) {
        const s = results[vpKey][kind];
        const margins = s.margins || {};
        const minMargin = Math.min(margins.left, margins.right, margins.top, margins.bottom);
        const afOk = !s.airframe || s.airframe.pass;
        const ok = !s.error && s.nonBgRatio >= THRESH.nonBgMin && s.meanLum >= THRESH.meanMin && s.meanLum <= THRESH.meanMax && s.warmRatio >= THRESH.warmMin && minMargin >= THRESH.marginMin && afOk;
        if (!ok) pass = false;
        table[vpKey][kind] = { ...s, minMargin, pass: ok };
      }
    }
    const out = { schemaVersion: 1, generatedAt: new Date().toISOString(), buildHash: buildHash(), thresholds: THRESH, canvasNote: 'canvas size = 序章弹窗插画槽位实际尺寸 CSS 像素', results: table, pass, consoleErrors: errors };
    await writeFile(OUT, JSON.stringify(out, null, 2) + '\n');
    for (const vpKey of ['desktop', 'mobile']) {
      for (const kind of KINDS) {
        const s = table[vpKey][kind];
        console.log(vpKey, kind, s.error ? 'ERROR' : ('pass=' + s.pass + ' nonBg=' + s.nonBgRatio.toFixed(3) + ' mean=' + s.meanLum.toFixed(3) + ' warm=' + (s.warmRatio * 100).toFixed(2) + '% minMargin=' + (s.minMargin * 100).toFixed(1) + '% canvas=' + s.width + 'x' + s.height));
      }
    }
    console.log('shot-audit', pass ? 'PASS' : 'FAIL', 'errors=' + errors.length);
    if (!pass) process.exitCode = 1;
  } finally {
    try { if (ws) ws.close(); } catch (e) {}
    try { chrome.kill('SIGKILL'); } catch (e) {}
    server.close();
  }
}
main().catch((e) => { console.error('shot-audit ERROR:', e.message); process.exitCode = 1; });
