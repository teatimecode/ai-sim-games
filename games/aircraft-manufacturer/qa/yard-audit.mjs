import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildYard, dayPalette, YARD_PLANT } from '../scene/prologue-shots.js';
const QA_DIR = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(QA_DIR, '..'), REPO = resolve(ROOT, '../..'), OUT = resolve(QA_DIR, 'yard-audit.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };
function rgbToLab(c){const f=(v)=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);};const r=f(c[0]),g=f(c[1]),b=f(c[2]);const x=(r*0.4124+g*0.3576+b*0.1805)/0.95047,y=r*0.2126+g*0.7152+b*0.0722,z=(r*0.0193+g*0.1192+b*0.9505)/1.08883;const k=(t)=>t>0.008856?Math.cbrt(t):7.787*t+16/116;const fx=k(x),fy=k(y),fz=k(z);return [116*fy-16,500*(fx-fy),200*(fy-fz)];}
function deltaE76(a,b){const A=rgbToLab(a),B=rgbToLab(b);return Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]);}
function buildHash() { const files = ['index.html', 'engine.js', 'ui.js', 'game.css', 'codex.js', 'scene/geometry.js', 'scene/shop-scene.js', 'scene/scene-runtime.js', 'scene/prologue-shots.js']; const h = createHash('sha256'); for (const f of files) { if (f === 'index.html') h.update(Buffer.from(readFileSync(resolve(ROOT, f), 'utf8').replace(/\?v=[0-9A-Za-z_-]+/g, '?v=__V__'))); else h.update(readFileSync(resolve(ROOT, f))); } return h.digest('hex').slice(0, 16); }
function staticMetrics() {
  const sc = buildYard(dayPalette(null));
  const doorCount = sc.parts.filter((p) => /^gate-door-\d+$/.test(p.id || '')).length;
  const cam = sc.camera, pos = cam.pos, tgt = cam.target;
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const norm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const f = norm(sub(tgt, pos)), right = norm(cross(f, [0, 1, 0])), aspect = 1000 / 560, tan = Math.tan(cam.fov * Math.PI / 360);
  const up = cross(right, f);
  const project = (pt, w, h) => { const rel = sub(pt, pos), z = dot(rel, f); return [Math.round(((dot(rel, right) / (z * tan * (w / h))) + 1) / 2 * w), Math.round((1 - (dot(rel, up) / (z * tan))) / 2 * h)]; };
  let minS = 1e9, maxS = -1e9;
  for (let x = YARD_PLANT.xMin; x <= YARD_PLANT.xMax; x += 5) { const rel = sub([x, 10, YARD_PLANT.zFront], pos), z = dot(rel, f); if (z <= 0.2) continue; const sx = (dot(rel, right) / (z * tan * aspect) + 1) / 2; if (sx < minS) minS = sx; if (sx > maxS) maxS = sx; }
  const spanRatio = minS > maxS ? 0 : Math.min(1, maxS) - Math.max(0, minS);
  const wallPx = project([32.4, 22, YARD_PLANT.zFront], 1000, 560);
  const doorPx = project([10, 22, YARD_PLANT.zFront + 0.5], 1000, 560);
  const lintelPx = project([32.4, YARD_PLANT.doorHeight + 1, YARD_PLANT.zFront + 0.95], 1000, 560);
  const groundPx = [700, 420];
  let visibleFullDoors = 0;
  const dw = YARD_PLANT.doorWidth, pitch = 64, start = -(YARD_PLANT.doors - 1) * pitch / 2;
  for (let i = 0; i < YARD_PLANT.doors; i += 1) { const dx = start + i * pitch; const a = project([dx - dw / 2, 1, YARD_PLANT.zFront], 1000, 560), b = project([dx + dw / 2, 1, YARD_PLANT.zFront], 1000, 560), t = project([dx, YARD_PLANT.doorHeight, YARD_PLANT.zFront], 1000, 560); const l = Math.min(a[0], b[0]), rr = Math.max(a[0], b[0]); if (l >= 0 && rr <= 1000 && t[1] >= 0 && a[1] <= 560) visibleFullDoors += 1; }
  return { doorCount, spanRatio: +spanRatio.toFixed(3), visibleFullDoors, wall: YARD_PLANT.wall, roof: YARD_PLANT.roof, plantHeight: YARD_PLANT.height, doorHeight: YARD_PLANT.doorHeight, doorWidth: YARD_PLANT.doorWidth, wallPx, doorPx, lintelPx, groundPx };
}
async function pixelMetrics(st) {
  const pts = st || staticMetrics();
  const srv = await new Promise((res) => { const s = http.createServer(async (req, resp) => { try { const p = decodeURIComponent(new URL(req.url, 'http://x').pathname); const f = join(REPO, normalize(p).replace(/^\/+/, '')); const b = await readFile(f); resp.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); resp.end(b); } catch (e) { resp.writeHead(404); resp.end('nf'); } }); s.listen(0, '127.0.0.1', () => res(s)); });
  const wp = srv.address().port, dp = 9500 + Math.floor(Math.random() * 200), profile = '/tmp/yard-audit-' + process.pid;
  const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--user-data-dir=' + profile, '--remote-debugging-port=' + dp, 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  try {
    let target = null; for (let i = 0; i < 60 && !target; i++) { await sleep(200); try { const l = await (await fetch('http://127.0.0.1:' + dp + '/json/list')).json(); target = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl); } catch (e) {} }
    if (!target) throw new Error('chromium target not found');
    ws = new WebSocket(target.webSocketDebuggerUrl); let id = 0; const pending = new Map();
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
    await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
    const send = (method, params) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    await send('Runtime.enable'); await send('Page.enable');
    await send('Page.navigate', { url: 'http://127.0.0.1:' + wp + '/games/aircraft-manufacturer/index.html?skipIntro=1&theme=sky' }); await sleep(1000);
    const expr = `(async()=>{const PS=window.PrologueShots;document.documentElement.setAttribute('data-theme','sky');const c=document.createElement('canvas');c.width=1000;c.height=560;c.style.cssText='position:fixed;left:0;top:0;z-index:9999;width:1000px;height:560px';document.body.appendChild(c);const api=PS.renderShot(c,'yard');if(!api)return {error:'null'};const out=document.createElement('canvas');out.width=1000;out.height=560;const x=out.getContext('2d');x.drawImage(c,0,0);const url=out.toDataURL('image/png');const d=x.getImageData(0,0,1000,560).data;let minChannel=255;const lum=(r,g,b)=>(0.2126*r+0.7152*g+0.0722*b)/255;for(let i=0;i<d.length;i+=4)minChannel=Math.min(minChannel,d[i],d[i+1],d[i+2]);let sky=0,sn=0,gr=0,gn=0;for(let y=0;y<70;y++)for(let xx=0;xx<1000;xx+=4){const o=(y*1000+xx)*4;sky+=lum(d[o],d[o+1],d[o+2]);sn++;}for(let y=520;y<560;y++)for(let xx=0;xx<1000;xx+=4){const o=(y*1000+xx)*4;gr+=lum(d[o],d[o+1],d[o+2]);gn++;}const gs=[];for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(r<105&&g<150&&b<165&&(g-r)>=28&&(b-g)<30&&(b-r)>20&&g>45)gs.push([r,g,b,lum(r,g,b)]);}gs.sort((a,b)=>a[3]-b[3]);const avg=(a,b)=>{let R=0,G=0,B=0,n=0;for(let i=Math.floor(gs.length*a);i<Math.floor(gs.length*b);i++){R+=gs[i][0];G+=gs[i][1];B+=gs[i][2];n++;}return [Math.round(R/(n||1)),Math.round(G/(n||1)),Math.round(B/(n||1)),(gs[Math.min(gs.length-1,Math.max(0,Math.floor(gs.length*b)-1))]||[0,0,0,0])[3]];};const hex=c=>'#'+c.slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');const bright=avg(.9,1),mid=avg(.45,.55),dark=avg(0,.1);const sat=c=>{const mx=Math.max(...c.slice(0,3)),mn=Math.min(...c.slice(0,3));return (mx-mn)/(mx||1);};const avgPatch=(px,py,r)=>{let R=0,G=0,B=0,n=0;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const o=((py+dy)*1000+(px+dx))*4;R+=d[o];G+=d[o+1];B+=d[o+2];n++;}return [Math.round(R/n),Math.round(G/n),Math.round(B/n)];};const wallRgb=avgPatch(${pts.wallPx[0]},${pts.wallPx[1]},3),doorRgb=avgPatch(${pts.doorPx[0]},${pts.doorPx[1]},2),skyRgb=avgPatch(850,100,6),groundRgb=avgPatch(${pts.groundPx[0]},${pts.groundPx[1]},4),lintelRgb=avgPatch(${pts.lintelPx[0]},${pts.lintelPx[1]},2);const lum255=c=>0.2126*c[0]+0.7152*c[1]+0.0722*c[2];const res={url,minChannel,groundSkyRatio:+((gr/gn)/(sky/sn)).toFixed(3),brightHex:hex(bright),midHex:hex(mid),darkHex:hex(dark),litBackRatio:+(bright[3]/Math.max(.01,dark[3])).toFixed(2),satMid:+sat(mid).toFixed(3),wallRgb,doorRgb,skyRgb,groundRgb,lintelRgb,wallHex:hex(wallRgb),doorHex:hex(doorRgb),skyHex:hex(skyRgb),groundHex:hex(groundRgb),lintelHex:hex(lintelRgb),doorWallLumDiff:+Math.abs(lum255(wallRgb)-lum255(doorRgb)).toFixed(1)};api.dispose();c.remove();const c2=document.createElement('canvas');c2.width=1000;c2.height=560;c2.style.cssText='position:fixed;left:0;top:0;z-index:9999;width:1000px;height:560px';document.body.appendChild(c2);const api2=PS.renderShot(c2,'gate');if(api2){const o2=document.createElement('canvas');o2.width=1000;o2.height=560;const x2=o2.getContext('2d');x2.drawImage(c2,0,0);const d2=x2.getImageData(0,0,1000,560).data;let gm=255;const lm=[];for(let i=0;i<d2.length;i+=4){const r=d2[i],g=d2[i+1],b=d2[i+2];gm=Math.min(gm,r,g,b);lm.push(0.2126*r+0.7152*g+0.0722*b);}lm.sort((a,b)=>a-b);const k5=Math.max(1,Math.floor(lm.length*0.05));let s5=0;for(let i=0;i<k5;i++)s5+=lm[i];res.gateDarkAvg=+(s5/k5).toFixed(1);res.gateMinChannel=gm;api2.dispose();}c2.remove();return res;})()`;
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
    return r.result.result.value;
  } finally { if (ws) try { ws.close(); } catch (e) {} try { chrome.kill('SIGKILL'); } catch (e) {} if (chrome.exitCode === null) await Promise.race([new Promise((r) => chrome.once('exit', r)), sleep(1200)]); for (let i = 0; i < 4; i++) { try { await rm(profile, { recursive: true, force: true }); break; } catch (e) { await sleep(120); } } srv.close(); }
}
export async function runYardAudit(opts) {
  const o = opts || {}; const st = staticMetrics(); const px = await pixelMetrics(st);
  if (px && px.url) { const buf = Buffer.from(px.url.split(',')[1], 'base64'); if (o.savePath) await writeFile(o.savePath, buf); delete px.url; }
  const satOld = 0.684, satDropPct = +(((satOld - px.satMid) / Math.max(0.001, satOld)) * 100).toFixed(1);
  const lumOf = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const wallSkyDeltaE = +deltaE76(px.wallRgb, px.skyRgb).toFixed(2);
  const wallGroundRatio = +(lumOf(px.wallRgb) / Math.max(1, lumOf(px.groundRgb))).toFixed(2);
  const lintelWallLumDiff = +(lumOf(px.wallRgb) - lumOf(px.lintelRgb)).toFixed(1);
  const wallSat = +((Math.max(px.wallRgb[0], px.wallRgb[1], px.wallRgb[2]) - Math.min(px.wallRgb[0], px.wallRgb[1], px.wallRgb[2])) / Math.max(1, Math.max(px.wallRgb[0], px.wallRgb[1], px.wallRgb[2]))).toFixed(3);
  delete px.wallRgb; delete px.doorRgb; delete px.skyRgb; delete px.groundRgb; delete px.lintelRgb;
  const pass = px.minChannel >= 40 && px.litBackRatio <= 3 && st.doorCount >= 4 && st.spanRatio >= 0.9 && st.visibleFullDoors >= 3 && wallSkyDeltaE >= 6 && px.doorWallLumDiff >= 25 && px.doorWallLumDiff <= 45 && wallGroundRatio >= 1.08 && wallSat <= 0.08 && lintelWallLumDiff >= 20 && px.gateDarkAvg >= 60;
  const out = { schemaVersion: 1, generatedAt: new Date().toISOString(), buildHash: buildHash(), pass, ...st, ...px, wallSkyDeltaE, wallGroundRatio, wallSat, lintelWallLumDiff, satDropPct };
  await writeFile(OUT, JSON.stringify(out, null, 2) + '\n');
  return out;
}
const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) { const out = await runYardAudit(); console.log('yard-audit', out.pass ? 'PASS' : 'FAIL', JSON.stringify({ ratio: out.litBackRatio, min: out.minChannel, groundSky: out.groundSkyRatio, doors: out.doorCount, fullDoors: out.visibleFullDoors, span: out.spanRatio, wallSkyDeltaE: out.wallSkyDeltaE, wallGround: out.wallGroundRatio, wallSat: out.wallSat, doorWallLumDiff: out.doorWallLumDiff, lintelDiff: out.lintelWallLumDiff, gateDarkAvg: out.gateDarkAvg, wall: out.wallHex, door: out.doorHex, ground: out.groundHex, satDropPct: out.satDropPct })); process.exitCode = out.pass ? 0 : 1; }
