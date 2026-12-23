import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { readFileSync, statSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const QA_DIR=dirname(fileURLToPath(import.meta.url)),ROOT=resolve(QA_DIR,'..'),REPO=resolve(ROOT,'../..'),OUT=resolve(QA_DIR,'avg-audit.json'),ART=resolve(ROOT,'../../../artifacts'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.json':'application/json'};
const buildHash=()=>{const files=['index.html','engine.js','gantt-links.js','lin.js','assets/lin-avatar.js','ui.js','lineart.js','a11y.js','game.css','codex.js','scene/geometry.js','scene/shop-scene.js','scene/scene-runtime.js','scene/prologue-shots.js','story.js','avg-chapters.js','avg.js'];const h=createHash('sha256');for(const f of files){if(f==='index.html')h.update(Buffer.from(readFileSync(resolve(ROOT,f),'utf8').replace(/\?v=[0-9A-Za-z_-]+/g,'?v=__V__')));else h.update(readFileSync(resolve(ROOT,f)));}return h.digest('hex').slice(0,16);};
export async function runAvgAudit(){
 const srv=await new Promise(res=>{const s=http.createServer(async(req,resp)=>{try{const p=decodeURIComponent(new URL(req.url,'http://x').pathname);const f=join(REPO,normalize(p).replace(/^\/+/,''));const b=await readFile(f);resp.writeHead(200,{'Content-Type':TYPES[extname(f)]||'application/octet-stream'});resp.end(b);}catch(e){resp.writeHead(404);resp.end('nf');}});s.listen(0,'127.0.0.1',()=>res(s));});
 const wp=srv.address().port,dp=9700+Math.floor(Math.random()*100),profile='/tmp/avg-audit-'+process.pid;
 const ch=spawn('chromium',['--headless=new','--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--user-data-dir='+profile,'--remote-debugging-port='+dp,'about:blank'],{stdio:'ignore'});let ws=null;
 try{
  await mkdir(ART,{recursive:true});
  let target=null;for(let i=0;i<60&&!target;i++){await sleep(150);try{const l=await(await fetch('http://127.0.0.1:'+dp+'/json/list')).json();target=l.find(t=>t.type==='page');}catch(e){}}
  if(!target)throw Error('chromium target not found');
  ws=new WebSocket(target.webSocketDebuggerUrl);let id=0;const pend=new Map();ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
  await new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j);});
  const send=(m,p)=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});
  const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});if(r.result&&r.result.exceptionDetails)throw Error(JSON.stringify(r.result.exceptionDetails));return r.result&&r.result.result?r.result.result.value:null;};
  const nav=async q=>{await send('Page.navigate',{url:'http://127.0.0.1:'+wp+'/games/aircraft-manufacturer/index.html'+q});for(let i=0;i<80;i++){await sleep(120);const ok=await ev("document.readyState==='complete' && !!window.__game && !!document.querySelector('#cover')");if(ok)break;}await sleep(350);};
  const waitFor=async(expr,tries=90,ms=100)=>{for(let i=0;i<tries;i++){if(await ev(expr))return true;await sleep(ms);}return false;};
  const shot=async name=>{const s=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(ART,name),Buffer.from(s.result.data,'base64'));return name;};
  const click=async sel=>{const ok=await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e||e.disabled)return false;e.click();return true;})()`);await sleep(120);return ok;};
  const scrollInter=async()=>{await ev("(()=>{const d=document.querySelector('.avg-dock'),i=document.querySelector('.avg-interaction');if(d&&i){const dr=d.getBoundingClientRect(),ir=i.getBoundingClientRect();d.scrollTop+=ir.top-dr.top-6;}return true;})()");await sleep(70);};
  const getRect=async sel=>JSON.parse(await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return JSON.stringify({ok:false});const r=e.getBoundingClientRect();return JSON.stringify({ok:true,x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,top:r.top,bottom:r.bottom,left:r.left,right:r.right});})()`));
  const dragMouse=async(fromSel,toSel,probe=false)=>{
    await scrollInter();
    const a=await getRect(fromSel),b=await getRect(toSel);
    if(!a.ok||!b.ok)throw Error('drag target missing '+fromSel+' -> '+toSel+' '+JSON.stringify({a,b}));
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:a.x,y:a.y});
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:a.x,y:a.y,button:'left',buttons:1,clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:a.x+(b.x-a.x)*0.2,y:a.y+(b.y-a.y)*0.2,button:'left',buttons:1});
    await sleep(25);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:b.x,y:b.y,button:'left',buttons:1});
    await sleep(70);
    let pr=null;
    if(probe){pr=JSON.parse(await ev(`JSON.stringify({ghost:!!document.querySelector('.drag-ghost'),over:!!document.querySelector(${JSON.stringify(toSel+'.drop-over')})})`));}
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:b.x,y:b.y,button:'left',buttons:0,clickCount:1});
    await sleep(230);
    return pr;
  };
  const dragTouch=async(fromSel,toSel)=>{
    await scrollInter();
    const a=await getRect(fromSel),b=await getRect(toSel);
    if(!a.ok||!b.ok)throw Error('touch drag missing '+fromSel+' -> '+toSel);
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a.x,y:a.y,id:1,radiusX:5,radiusY:5,force:1}]});
    await sleep(30);
    await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+6,y:a.y+6,id:1,radiusX:5,radiusY:5,force:1}]});
    await sleep(30);
    await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:b.x,y:b.y,id:1,radiusX:5,radiusY:5,force:1}]});
    await sleep(90);
    const mid=JSON.parse(await ev(`JSON.stringify({ghost:!!document.querySelector('.drag-ghost'),over:!!document.querySelector(${JSON.stringify(toSel+'.drop-over')}),touchAction:(()=>{const e=document.querySelector(${JSON.stringify(fromSel)});return e?getComputedStyle(e).touchAction:'';})()})`));
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await sleep(320);
    return mid;
  };
  const evMeta=async()=>JSON.parse(await ev(`(()=>{const card=document.querySelector('.ev-card');if(!card)return JSON.stringify({exists:false});const head=card.querySelector('.ev-head');const foot=card.querySelector('.ev-foot');const hint=card.querySelector('.ev-hint');const need=['ev-mask','ev-card','ev-head','ev-lead','ev-desc','ev-opts','ev-opt','ev-chips','ev-foot'];const set=[...new Set([...document.querySelectorAll('.ev-mask,.ev-card,.ev-head,.ev-lead,.ev-desc,.ev-opts,.ev-opt,.ev-chips,.ev-foot')].flatMap(e=>[...e.classList]))].filter(c=>c.indexOf('ev-')===0).sort();const sig=el=>el.tagName.toLowerCase()+(el.classList.length?'.'+[...el.classList].filter(c=>c.indexOf('ev-')===0).sort().join('.'):'')+'('+[...el.children].filter(c=>!c.classList.contains('ev-hint')&&!c.classList.contains('chip')).map(sig).join(',')+')';return JSON.stringify({exists:true,cardId:card.dataset.cardId||'',rarity:card.dataset.evRarity||'',headBg:head?getComputedStyle(head).backgroundColor:'',headText:head?head.textContent.replace(/\\s+/g,' ').trim():'',foot:foot?foot.textContent.trim():'',hint:!!hint,hintText:hint?hint.textContent.trim():'',classes:set,required:need.every(c=>!!document.querySelector('.'+c)),shape:sig(card),hit:document.querySelectorAll('.ev-card').length,maskZ:getComputedStyle(document.querySelector('.ev-mask')).zIndex,focusIn:card.contains(document.activeElement)});})()`));
  const goalRecord=async()=>JSON.parse(await ev(`(()=>{const el=document.querySelector('.avg-chapter .avg-goal');const ch=document.querySelector('.avg-chapter');const t=el?el.textContent.trim():'';return JSON.stringify({id:ch?ch.dataset.chapter:'',text:t,len:t.length,hasDigit:/[0-9]/.test(t),exists:!!el});})()`));
  const interactStat=async()=>JSON.parse(await ev(`JSON.stringify({disabled:!!document.querySelector('[data-avg-next]')&&document.querySelector('[data-avg-next]').disabled,text:document.querySelector('[data-avg-next]')?document.querySelector('[data-avg-next]').textContent.trim():''})`));

  await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  // 1) cover lock + classic event card
  await nav('');await ev("localStorage.clear()");await nav('');
  const lock=JSON.parse(await ev(`(()=>{const c=document.querySelector('.cover-mode[data-mode=classic]');const lock=document.querySelector('#coverClassicLock');const skip=document.querySelector('#coverClassicSkip');const foot=document.querySelector('.cover-foot-link');const sc=skip?getComputedStyle(skip):null;const lr=lock?lock.getBoundingClientRect():null;const sr=skip?skip.getBoundingClientRect():null;const href=foot?foot.getAttribute('href'):'';return JSON.stringify({mode:window.__game.mode(),classicDisabled:!!c&&c.disabled,classicAria:c?c.getAttribute('aria-disabled'):'',lockDisplay:lock?getComputedStyle(lock).display:'',lockVisible:!!lock&&getComputedStyle(lock).display!=='none'&&!!lr&&lr.height>0,lockText:lock?lock.textContent.trim():'',skipVisible:!!skip&&sc.display!=='none'&&!!sr&&sr.width>0&&sr.height>0,skipText:skip?skip.textContent.trim():'',skipFont:sc?+parseFloat(sc.fontSize).toFixed(1):0,skipTag:skip?skip.tagName:'',skipDisabled:!!skip&&skip.disabled,coverFootLink:{href,endsIndex:href.endsWith('index.html'),twoDots:href.split('..').length-1>=2,exists:!!foot}});})()`));
  await click('#coverClassicSkip');await waitFor("!!document.querySelector('.ev-card')",100,100);await sleep(250);
  const bypass=JSON.parse(await ev(`(()=>{const save=(()=>{try{return JSON.parse(localStorage.getItem('airworthy.save.v1')||'null');}catch(e){return null;}})();return JSON.stringify({mode:window.__game.mode(),evExists:!!document.querySelector('.ev-card'),pending:window.__game.classicEventPending(),flowView:document.body.classList.contains('flow-view')||!!document.querySelector('[data-flow-next]'),turn:window.__game.state?window.__game.state.turn:null,saveMode:save?save.mode:null});})()`));
  const classicMeta=await evMeta();
  if(!await ev("!!document.querySelector('[data-flow-next]')")){await ev("window.__game.openFlow(0)");await sleep(220);}
  const flowBefore=await ev("window.__game.flowState().current");
  await ev("(()=>{const b=document.querySelector('[data-flow-next]');if(b)b.click();return !!b;})()");await sleep(220);
  const flowAfter=await ev("window.__game.flowState().current");
  const blockRaw=JSON.parse(await ev(`JSON.stringify({pendingBefore:window.__game.classicEventPending(),evStill:!!document.querySelector('.ev-card'),tabTrapped:(()=>{const card=document.querySelector('.ev-card');if(!card)return false;const btns=[...document.querySelectorAll('.ev-opt')];btns[btns.length-1].focus();document.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true}));return card.contains(document.activeElement);})()})`));
  const block=Object.assign({},blockRaw,{flowBefore,flowAfter,blocked:flowBefore===flowAfter});
  const before=JSON.parse(await ev(`(()=>{const s=window.__game.state;return JSON.stringify({cash:s.cash,rdRate:typeof s.rdRate==='number'?s.rdRate:null,risk:s.risk||0,turn:s.turn});})()`));
  await click('[data-ev-opt="1"]');await waitFor("!document.querySelector('.ev-card')",50,100);await sleep(250);
  const after=JSON.parse(await ev(`(()=>{const s=window.__game.state;const save=(()=>{try{return JSON.parse(localStorage.getItem('airworthy.save.v1')||'null');}catch(e){return null;}})();return JSON.stringify({cash:s.cash,rdRate:typeof s.rdRate==='number'?s.rdRate:null,risk:s.risk||0,turn:s.turn,eventFixedAdd:s.eventFixedAdd||null,seasonEvent:s.seasonEvent||null,pending:window.__game.classicEventPending(),evGone:!document.querySelector('.ev-card'),savedSeen:!!(save&&save.seenEventCard),saveMode:save?save.mode:null});})()`));
  const fx={before,after,deltaCash:+(after.cash-before.cash).toFixed(4),deltaRd:(typeof after.rdRate==='number'&&typeof before.rdRate==='number')?+(after.rdRate-before.rdRate).toFixed(4):null,deltaRisk:+(after.risk-before.risk).toFixed(4),eventFixedAdd:after.eventFixedAdd};
  const classicW=JSON.parse(await ev(`(()=>{const d=document.documentElement;const a=document.querySelector('.back-games');const r=a?a.getBoundingClientRect():null;const cs=a?getComputedStyle(a):null;const href=a?a.getAttribute('href'):'';return JSON.stringify({scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,noHScroll:d.scrollWidth<=d.clientWidth+1,innerWidth,backGames:{exists:!!a,visible:!!a&&cs.display!=='none'&&!!r&&r.width>0&&r.height>0,text:a?a.textContent.trim():'',href,endsIndex:href.endsWith('index.html'),twoDots:href.split('..').length-1>=2,fontSize:cs?+parseFloat(cs.fontSize).toFixed(1):0}});})()`));
  await ev(`(()=>{const raw=JSON.parse(localStorage.getItem('airworthy.save.v1')||'{}');delete raw.storyCleared;delete raw.storyChapter;delete raw.storyBeat;delete raw.avg;delete raw.seenEventCard;raw.phase='game';raw.mode='classic';localStorage.setItem('airworthy.save.v1',JSON.stringify(raw));return true;})()`);
  await nav('?noClassicEvent=1');await ev("window.__game.showCover()");await sleep(200);
  const legacySave=JSON.parse(await ev(`(()=>{const p=window.__game.progress();const c=document.querySelector('.cover-mode[data-mode=classic]');return JSON.stringify({ok:true,storyCleared:p.storyCleared,avgObj:!!p.avg&&typeof p.avg==='object',chapter:p.storyChapter,beat:p.storyBeat,classicDisabled:!!c&&c.disabled});})()`));

  // 2) story full 14 chapters desktop
  await ev("localStorage.clear()");await nav('');
  await click('.cover-mode[data-mode="story"]');await click('#coverNew');
  await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c1\"]')",100,100);await sleep(600);
  const goals=[];goals.push(await goalRecord());
  const storyEntry=JSON.parse(await ev(`(()=>{const ch=document.querySelector('.avg-chapter');const railEl=document.querySelector('.avg-rail');const rail=[...document.querySelectorAll('.avg-rail .avg-rail-node')];const tops=[...new Set(rail.map(x=>Math.round(x.getBoundingClientRect().top)))];const next=document.querySelector('[data-avg-next]');const cv=document.querySelector('.avg-canvas');const dl=document.querySelector('.avg-dialog');const d=document.documentElement;const back=document.querySelector('.story-back');const href=back?back.getAttribute('href'):'';const br=back?back.getBoundingClientRect():null;const bcs=back?getComputedStyle(back):null;const goal=document.querySelector('.avg-goal');const g=goal?goal.textContent.trim():'';return JSON.stringify({mode:window.__game.mode(),chapterId:ch?ch.dataset.chapter:'',railCount:rail.length,railIds:rail.map(x=>x.dataset.avgRail),railFlexWrap:railEl?getComputedStyle(railEl).flexWrap:'',railSingleRow:tops.length===1,nodeFont:rail[0]?parseFloat(getComputedStyle(rail[0]).fontSize):0,lockedC9Disabled:!!document.querySelector('[data-avg-rail="c9"]')&&document.querySelector('[data-avg-rail="c9"]').disabled,coverHidden:document.querySelector('#cover').classList.contains('hidden'),noPrologue:!document.querySelector('#mask .modal'),nextDisabled:!!next&&next.disabled,canvasW:cv?cv.width:0,canvasH:cv?cv.height:0,dialogH:dl?+dl.getBoundingClientRect().height.toFixed(1):0,vh:innerHeight,dialogMaxOk:dl?!(dl.getBoundingClientRect().height>innerHeight*0.32+1):false,scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,noHScroll:d.scrollWidth<=d.clientWidth+1,concept:document.querySelector('.avg-concept h3')?document.querySelector('.avg-concept h3').textContent.trim():'',goalText:g,goalLen:g.length,goalHasDigit:/[0-9]/.test(g),storyBack:{exists:!!back,visible:!!back&&bcs.display!=='none'&&!!br&&br.width>0&&br.height>0,text:back?back.textContent.trim():'',href,endsIndex:href.endsWith('index.html'),twoDots:href.split('..').length-1>=2,fontSize:bcs?+parseFloat(bcs.fontSize).toFixed(1):0},avatar:!!document.querySelector('.avg-avatar img,.avg-avatar .lin-avatar-img')});})()`));
  await shot('avg14-rail.png');
  const railDesktop=JSON.parse(await ev(`(()=>{const r=document.querySelector('.avg-rail');const nodes=[...r.querySelectorAll('.avg-rail-node')];const tops=[...new Set(nodes.map(x=>Math.round(x.getBoundingClientRect().top)))];return JSON.stringify({count:nodes.length,flexWrap:getComputedStyle(r).flexWrap,singleRow:tops.length===1,nodeFont:+parseFloat(getComputedStyle(nodes[0]).fontSize).toFixed(1),scrollWidth:r.scrollWidth,clientWidth:r.clientWidth});})()`));
  // c1
  const c1Before=await interactStat();
  for(const z of ['wing','nacelle','gear','door']){await click('[data-avg-zone="'+z+'"]');}
  const c1After=await interactStat();
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c2\"]')",60,100);await sleep(250);
  goals.push(await goalRecord());
  // c2
  const c2Before=await interactStat();
  const pGhost=await dragMouse('[data-avg-card="presale"]','[data-drop="q4"]',true);
  await dragMouse('[data-avg-card="material"]','[data-drop="q1"]');
  await dragMouse('[data-avg-card="hire"]','[data-drop="q2"]');
  await dragMouse('[data-avg-card="expand"]','[data-drop="q3"]');
  const c2Wrong=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const qs=[...document.querySelectorAll('.avg-q')];const slot4=document.querySelector('[data-avg-card="presale"]');const placed=[...document.querySelectorAll('.avg-q .avg-placed')].map(x=>x.textContent.trim());return JSON.stringify({feedback:f?f.textContent.trim():'',tone:f?f.className:'',hasSeeBottom:!!f&&/见底/.test(f.textContent),placedCount:placed.length,qCash:qs.map(x=>x.dataset.cash),presaleStillPool:!!slot4});})()`));
  for(let i=0;i<4;i++){await click('[data-avg-undo]');await sleep(80);}
  const c2UndoCleared=JSON.parse(await ev(`JSON.stringify({placed:document.querySelectorAll('.avg-q .avg-placed').length,pool:document.querySelectorAll('.avg-pool .avg-card').length,undoDisabled:document.querySelector('[data-avg-undo]').disabled})`));
  await dragMouse('[data-avg-card="presale"]','[data-drop="q1"]');
  await dragMouse('[data-avg-card="material"]','[data-drop="q2"]');
  await dragMouse('[data-avg-card="hire"]','[data-drop="q3"]');
  const c2Good=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const q4=document.querySelector('[data-drop="q4"]');const nx=document.querySelector('[data-avg-next]');return JSON.stringify({feedback:f?f.textContent.trim():'',tone:f?f.className:'',hasPass:!!f&&/过/.test(f.textContent),q4Cash:q4?q4.dataset.cash:'',nextDisabled:nx.disabled,poolCards:[...document.querySelectorAll('.avg-pool .avg-card')].map(x=>x.dataset.avgCard)});})()`));
  const c2budget={beforeDisabled:c2Before.disabled,ghost:pGhost?pGhost.ghost:false,dropOver:pGhost?pGhost.over:false,wrong:c2Wrong,undoCleared:c2UndoCleared,good:c2Good};
  await scrollInter();await shot('avg14-c2.png');
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c3\"]')",60,100);await sleep(300);
  goals.push(await goalRecord());
  // c3
  const c3Before=await interactStat();
  for(let i=0;i<3;i++){await click('[data-avg-assemble]');}
  const c3Mid=JSON.parse(await ev(`JSON.stringify({wip:document.querySelector('.avg-wip')?.textContent,offlineDisabled:document.querySelector('[data-avg-offline]')?.disabled})`));
  await click('[data-avg-offline]');await sleep(100);
  const c3After=JSON.parse(await ev(`JSON.stringify({wip:document.querySelector('.avg-wip')?.textContent,dlv:document.querySelector('.avg-dlv')?.textContent,nextDisabled:document.querySelector('[data-avg-next]').disabled})`));
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.ev-card')",80,100);await sleep(200);
  const c3Event=await evMeta();
  const c3Hint=JSON.parse(await ev(`JSON.stringify({hint:!!document.querySelector('.ev-hint'),text:document.querySelector('.ev-hint')?.textContent.trim()||'',zIndex:getComputedStyle(document.querySelector('.ev-mask')).zIndex})`));
  await click('[data-ev-opt="0"]');await waitFor("!document.querySelector('.ev-card')",50,100);await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c4\"]')",60,100);await sleep(220);
  goals.push(await goalRecord());
  // c4
  await click('[data-avg-seat="120"]');
  const c4After=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,result:document.querySelector('.avg-seat-result')?.textContent.replace(/\\s+/g,' ').trim()||''})`));
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.ev-card')",80,100);await sleep(200);
  const c4Event=await evMeta();
  await click('[data-ev-opt="0"]');await waitFor("!document.querySelector('.ev-card')",50,100);await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c5\"]')",60,100);await sleep(220);
  goals.push(await goalRecord());
  // c5
  const c5Before=await interactStat();
  await dragMouse('[data-avg-card="cert"]','[data-drop="s1"]',false);
  const c5Wrong=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const s1=document.querySelector('[data-drop="s1"]');return JSON.stringify({feedback:f?f.textContent.trim():'',tone:f?f.className:'',hasCertPhrase:!!f&&/取证不能跳到总装前面/.test(f.textContent),hasZheng:!!f&&/证/.test(f.textContent),cardBack:!!document.querySelector('.avg-pool [data-avg-card="cert"]'),slotEmpty:s1?s1.dataset.filled==='0'&&!s1.querySelector('.avg-placed'):false,shake:s1?s1.classList.contains('shake'):false,nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await dragMouse('[data-avg-card="design"]','[data-drop="s1"]');
  await dragMouse('[data-avg-card="prep"]','[data-drop="s2"]');
  const c5Two=JSON.parse(await ev(`JSON.stringify({placed:document.querySelectorAll('.avg-order-grid .avg-placed').length,undoDisabled:document.querySelector('[data-avg-undo]').disabled})`));
  await click('[data-avg-undo]');await sleep(120);
  const c5Undo=JSON.parse(await ev(`JSON.stringify({placed:document.querySelectorAll('.avg-order-grid .avg-placed').length,s2Empty:document.querySelector('[data-drop="s2"]').dataset.filled==='0'})`));
  await click('[data-avg-undo]');await sleep(100);
  await dragMouse('[data-avg-card="design"]','[data-drop="s1"]');
  await dragMouse('[data-avg-card="prep"]','[data-drop="s2"]');
  await dragMouse('[data-avg-card="assembly"]','[data-drop="s3"]');
  await dragMouse('[data-avg-card="flight"]','[data-drop="s4"]');
  await dragMouse('[data-avg-card="cert"]','[data-drop="s5"]');
  const c5Good=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const nx=document.querySelector('[data-avg-next]');return JSON.stringify({placed:document.querySelectorAll('.avg-order-grid .avg-placed').length,feedback:f?f.textContent.trim():'',tone:f?f.className:'',nextDisabled:nx.disabled});})()`));
  await scrollInter();await shot('avg14-c5.png');
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c6\"]')",60,100);await sleep(220);
  goals.push(await goalRecord());
  // c6
  const c6Before=await interactStat();
  await dragMouse('[data-avg-card="hydraulic"]','[data-drop="conclusion"]');
  const c6Wrong=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const c=document.querySelector('[data-drop="conclusion"]');return JSON.stringify({feedback:f?f.textContent.trim():'',hasPhrase:!!f&&/压力数据是地面测试的，首飞全程正常/.test(f.textContent),count:c?c.dataset.count:'',nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await dragMouse('[data-avg-card="gear"]','[data-drop="conclusion"]');
  const c6One=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const c=document.querySelector('[data-drop="conclusion"]');return JSON.stringify({count:c?c.dataset.count:'',feedback:f?f.textContent.trim():'',hasFail:!!f&&/不成立/.test(f.textContent),hasConclusion:/结论成立/.test(c?c.textContent:''),nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await dragMouse('[data-avg-card="trim"]','[data-drop="conclusion"]');
  const c6Two=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const c=document.querySelector('[data-drop="conclusion"]');const nx=document.querySelector('[data-avg-next]');return JSON.stringify({count:c?c.dataset.count:'',feedback:f?f.textContent.trim():'',hasConclusion:/结论成立/.test(c?c.textContent:''),okEl:!!document.querySelector('.avg-conclusion-ok'),nextDisabled:nx.disabled});})()`));
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c7\"]')",60,100);
  goals.push(await goalRecord());
  await waitFor("!!document.querySelector('.ev-card')",80,100);await sleep(220);
  const c7Event=await evMeta();
  await click('[data-ev-opt="1"]');await waitFor("!document.querySelector('.ev-card')",50,100);await sleep(180);
  const c7After=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,eventDone:/已选择/.test(document.querySelector('.avg-interaction')?.textContent||''),feedback:document.querySelector('.avg-feedback')?.textContent.trim()||''})`));
  await click('[data-avg-next]');const saw8=await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c8\"]')",60,100);await sleep(200)
  goals.push(await goalRecord());
  // c8
  const c8Before=await interactStat();
  await click('[data-avg-choice="inject"]');
  const c8After=await interactStat();
  await click('[data-avg-next]');const saw9=await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c9\"]')",60,100);await sleep(220)
  goals.push(await goalRecord());
  // review + locked rail at c9
  const reviewBefore=JSON.parse(await ev(`(()=>{const s=JSON.parse(localStorage.getItem('airworthy.save.v1')||'null');return JSON.stringify({chapter:window.__game.progress().storyChapter,avgChapter:window.__game.avgState?null:null});})()`));
  const reviewClick=await click('[data-avg-rail="c1"]');await sleep(180);
  const reviewState=JSON.parse(await ev(`(()=>{const ch=document.querySelector('.avg-chapter');const banner=document.querySelector('.avg-review-banner');const p=window.__game.progress();const save=(()=>{try{return JSON.parse(localStorage.getItem('airworthy.save.v1')||'null');}catch(e){return null;}})();return JSON.stringify({chapterShown:ch?ch.dataset.chapter:'',isReview:!!ch&&ch.classList.contains('is-review'),banner:!!banner,dialogue:/三十七年的老厂/.test(document.querySelector('.avg-dialog')?.textContent||''),concept:/一张图纸上有四只手/.test(document.querySelector('.avg-concept')?.textContent||''),progressChapter:p.storyChapter,saveChapter:save?save.storyChapter:null});})()`));
  await click('[data-avg-review-back]');await sleep(160);
  const reviewBack=JSON.parse(await ev(`JSON.stringify({chapterShown:document.querySelector('.avg-chapter')?.dataset.chapter||'',review:!!document.querySelector('.avg-review-banner')})`));
  const review={clicked:reviewClick,before:reviewBefore,state:reviewState,back:reviewBack};
  // c9 stations
  const c9Before=await interactStat();
  await dragMouse('[data-avg-card="frame"]','[data-drop="st1"]');
  await dragMouse('[data-avg-card="system"]','[data-drop="st1"]');
  await dragMouse('[data-avg-card="harness"]','[data-drop="st2"]');
  await dragMouse('[data-avg-card="interior"]','[data-drop="st2"]');
  await dragMouse('[data-avg-card="test"]','[data-drop="st3"]');
  const c9After=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');return JSON.stringify({feedback:f?f.textContent.trim():'',tone:f?f.className:'',loads:[...document.querySelectorAll('.avg-station')].map(x=>x.dataset.load),loadbars:document.querySelectorAll('.avg-loadbar i').length,nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c10\"]')",60,100);await sleep(200);
  goals.push(await goalRecord());
  // c10 longlead
  const c10Before=await interactStat();
  await dragMouse('[data-avg-card="forge"]','[data-drop="t2"]');
  const c10Late=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const t2=document.querySelector('[data-drop="t2"]');return JSON.stringify({feedback:f?f.textContent.trim():'',hasWait:!!f&&/这件来不及，线要等/.test(f.textContent),bounce:!!document.querySelector('.avg-pool [data-avg-card="forge"]')&&(!t2||t2.dataset.filled==='0'),nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await dragMouse('[data-avg-card="forge"]','[data-drop="t6"]');
  await dragMouse('[data-avg-card="avionics"]','[data-drop="t4"]');
  await dragMouse('[data-avg-card="seat"]','[data-drop="t2"]');
  const c10After=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');return JSON.stringify({feedback:f?f.textContent.trim():'',nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c11\"]')",60,100);await sleep(200);
  goals.push(await goalRecord());
  // c11 config
  const c11Before=await interactStat();
  await click('[data-avg-choice="accept"]');
  const c11After=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const rows=[...document.querySelectorAll('.avg-compare tbody tr')].map(x=>x.textContent.replace(/\\s+/g,' ').trim());return JSON.stringify({feedback:f?f.textContent.trim():'',rows,rowCount:rows.length,money:document.querySelector('[data-compare="钱"]')?.textContent||'',delivery:document.querySelector('[data-compare="交期"]')?.textContent||'',rep:document.querySelector('[data-compare="声望"]')?.textContent||'',nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c12\"]')",60,100);await sleep(200);
  goals.push(await goalRecord());
  // c12 triage
  const c12Before=await interactStat();
  await dragMouse('[data-avg-card="scratch"]','[data-drop="scrap"]');
  const c12Wrong=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const b=document.querySelector('[data-drop="scrap"]');return JSON.stringify({feedback:f?f.textContent.trim():'',hasScrapCost:!!f&&/报废=钱和工期都赔/.test(f.textContent),bounce:!!document.querySelector('.avg-pool [data-avg-card="scratch"]'),nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await dragMouse('[data-avg-card="scratch"]','[data-drop="concession"]');
  await dragMouse('[data-avg-card="clamp"]','[data-drop="rework"]');
  await dragMouse('[data-avg-card="leak"]','[data-drop="rework"]');
  const c12After=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');return JSON.stringify({feedback:f?f.textContent.trim():'',hasSummary:/总结论/.test(f?f.textContent:'')||!!document.querySelector('.avg-triage-ok'),summaryEl:!!document.querySelector('.avg-triage-ok'),nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await scrollInter();await shot('avg14-c12.png');
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c13\"]')",60,100);await sleep(200);
  goals.push(await goalRecord());
  // c13 cash
  const c13Before=await interactStat();
  await click('[data-avg-card="bank"]');
  const c13Bank=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const m=document.querySelector('.avg-cash-meter');return JSON.stringify({cash:m?m.dataset.cash:'',risk:m?m.dataset.risk:'',feedback:f?f.textContent.trim():'',hasFail:!!f&&/没过/.test(f.textContent),nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await click('[data-avg-card="delay"]');
  const c13Pass=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const m=document.querySelector('.avg-cash-meter');return JSON.stringify({cash:m?m.dataset.cash:'',risk:m?m.dataset.risk:'',feedback:f?f.textContent.trim():'',hasPass:!!f&&/过/.test(f.textContent),nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c14\"]')",60,100);await sleep(200);
  goals.push(await goalRecord());
  // c14 certs
  const c14Before=await interactStat();
  await dragMouse('[data-avg-card="ac"]','[data-drop="design"]');
  const c14Wrong=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');return JSON.stringify({feedback:f?f.textContent.trim():'',hasReason:!!f&&/AC 是单机适航证/.test(f.textContent)&&/每架交付前/.test(f.textContent),bounce:!!document.querySelector('.avg-pool [data-avg-card="ac"]'),nextDisabled:document.querySelector('[data-avg-next]').disabled});})()`));
  await dragMouse('[data-avg-card="tc"]','[data-drop="design"]');
  await dragMouse('[data-avg-card="pc"]','[data-drop="batch"]');
  await dragMouse('[data-avg-card="ac"]','[data-drop="delivery"]');
  const c14After=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');return JSON.stringify({feedback:f?f.textContent.trim():'',hasPass:!!f&&/过/.test(f.textContent),nextDisabled:document.querySelector('[data-avg-next]').disabled,nextText:(document.querySelector('[data-avg-next]')?document.querySelector('[data-avg-next]').textContent.trim():'')});})()`));
  await scrollInter();await shot('avg14-c14.png');
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-ending')",60,100);await sleep(250);
  const ending=JSON.parse(await ev(`(()=>{const el=document.querySelector('.avg-ending');const btn=document.querySelector('#avgGoClassic');const save=(()=>{try{return JSON.parse(localStorage.getItem('airworthy.save.v1')||'null');}catch(e){return null;}})();const p=window.__game.progress();const keys=save&&save.avg?Object.keys(save.avg).sort():[];return JSON.stringify({open:!!el,btnText:btn?btn.textContent.trim():'',btnId:btn?btn.id:'',mode:window.__game.mode(),progressCleared:!!p.storyCleared,savedCleared:!!(save&&save.storyCleared),savePhase:save?save.phase:null,saveChapter:save?save.storyChapter:null,saveBeat:save?save.storyBeat:null,avgKeys:keys,allDone:keys.length===14&&keys.every(k=>save.avg[k]&&save.avg[k].done===true),storyCleared:!!(save&&save.story&&save.story.cleared)});})()`));
  await nav('');await ev("window.__game.showCover()");await sleep(220);
  const coverUnlocked=JSON.parse(await ev(`(()=>{const c=document.querySelector('.cover-mode[data-mode=classic]');const lock=document.querySelector('#coverClassicLock');const skip=document.querySelector('#coverClassicSkip');return JSON.stringify({classicDisabled:!!c&&c.disabled,classicAria:c?c.getAttribute('aria-disabled'):'',lockDisplay:lock?getComputedStyle(lock).display:'none',skipDisplay:skip?getComputedStyle(skip).display:'none',mode:window.__game.mode()});})()`));
  const eventCompare={hit:(classicMeta.exists?1:0)+(c3Event.exists?1:0)+(c4Event.exists?1:0)+(c7Event.exists?1:0),classesEqual:classicMeta.classes.join(',')===c3Event.classes.join(',')&&c3Event.classes.join(',')===c7Event.classes.join(','),shapeEqual:classicMeta.shape===c3Event.shape&&c3Event.shape===c7Event.shape,requiredAll:classicMeta.required&&c3Event.required&&c4Event.required&&c7Event.required,classicClasses:classicMeta.classes,storyClasses:c3Event.classes,classicShape:classicMeta.shape,storyShape:c3Event.shape};
  // forbidden words in all chapter data
  const forbiddenCount=await ev(`(()=>{const s=JSON.stringify(window.AVGMode.chapters)+JSON.stringify(window.AVGMode.events);return (s.match(/系数|人天|百分比|KPI/g)||[]).length;})()`);
  // 3) mobile 390
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await ev("localStorage.clear()");await nav('?mode=story&skipCover=1&skipIntro=1');
  await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c1\"]')",100,100);await sleep(600);
  const mobileRail=JSON.parse(await ev(`(()=>{const r=document.querySelector('.avg-rail');const nodes=[...r.querySelectorAll('.avg-rail-node')];const d=document.documentElement;const dl=document.querySelector('.avg-dialog');const cs=getComputedStyle(r);return JSON.stringify({count:nodes.length,scrollWidth:r.scrollWidth,clientWidth:r.clientWidth,overflowX:cs.overflowX,flexWrap:cs.flexWrap,scrollable:r.scrollWidth>r.clientWidth+1&&(cs.overflowX==='auto'||cs.overflowX==='scroll'),nodeFont:+parseFloat(getComputedStyle(nodes[0]).fontSize).toFixed(1),singleRow:new Set(nodes.map(x=>Math.round(x.getBoundingClientRect().top))).size===1,docNoHScroll:d.scrollWidth<=d.clientWidth+1,dialogH:dl?+dl.getBoundingClientRect().height.toFixed(1):0,vh:innerHeight,dialogMaxOk:dl?!(dl.getBoundingClientRect().height>innerHeight*0.40+1):false});})()`));
  await shot('390-rail.png');
  for(const z of ['wing','nacelle','gear','door']){await click('[data-avg-zone="'+z+'"]');}
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c2\"]')",60,100);await sleep(250);
  await scrollInter();
  const mobileC2Start=JSON.parse(await ev(`(()=>{const d=document.documentElement;const card=document.querySelector('.avg-card');return JSON.stringify({docNoHScroll:d.scrollWidth<=d.clientWidth+1,cardTouch:card?getComputedStyle(card).touchAction:'',goal:document.querySelector('.avg-goal')?.textContent.trim()||''});})()`));
  await click('[data-avg-card="presale"]');await click('[data-drop="q1"]');
  await click('[data-avg-card="material"]');await click('[data-drop="q2"]');
  await click('[data-avg-card="hire"]');await click('[data-drop="q3"]');
  await scrollInter();await shot('390-c2.png');
  const mobileC2=JSON.parse(await ev(`(()=>{const f=document.querySelector('.avg-feedback');const d=document.documentElement;return JSON.stringify({fallbackPass:!!f&&/过/.test(f.textContent),nextDisabled:document.querySelector('[data-avg-next]').disabled,docNoHScroll:d.scrollWidth<=d.clientWidth+1});})()`));
  await click('[data-avg-next]');await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c3\"]')",60,100);await sleep(220);
  for(let i=0;i<3;i++){await click('[data-avg-assemble]');}
  await click('[data-avg-offline]');await click('[data-avg-next]');
  await waitFor("!!document.querySelector('.ev-card')",80,100);await sleep(180);await click('[data-ev-opt="0"]');
  await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c4\"]')",60,100);await click('[data-avg-seat="120"]');await click('[data-avg-next]');
  await waitFor("!!document.querySelector('.ev-card')",80,100);await sleep(180);await click('[data-ev-opt="0"]');
  await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c5\"]')",60,100);await sleep(250);
  const touchMid=await dragTouch('[data-avg-card="design"]','[data-drop="s1"]');
  const mobileC5=JSON.parse(await ev(`(()=>{const s1=document.querySelector('[data-drop="s1"]');const d=document.documentElement;const dl=document.querySelector('.avg-dialog');const undo=document.querySelector('[data-avg-undo]');return JSON.stringify({placed:s1&&s1.dataset.filled==='1',placedText:s1?s1.querySelector('.avg-placed')?.textContent.trim():'',cardGone:!document.querySelector('.avg-pool [data-avg-card="design"]'),undoEnabled:!!undo&&!undo.disabled,docNoHScroll:d.scrollWidth<=d.clientWidth+1,dialogH:dl?+dl.getBoundingClientRect().height.toFixed(1):0,vh:innerHeight,dialogMaxOk:dl?!(dl.getBoundingClientRect().height>innerHeight*0.40+1):false});})()`));
  await scrollInter();await shot('390-c5.png');
  const touchC5=Object.assign({},touchMid,mobileC5);
  await ev("localStorage.clear()");await nav('?mode=classic&skipCover=1&skipIntro=1&noClassicEvent=1');await sleep(650);
  const mobileClassic=JSON.parse(await ev(`(()=>{const d=document.documentElement;return JSON.stringify({scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,noHScroll:d.scrollWidth<=d.clientWidth+1,innerWidth});})()`));
  const backLinks={cover:lock.coverFootLink,classic:classicW.backGames,story:storyEntry.storyBack};
  const shotNames=['avg14-c2.png','avg14-c5.png','avg14-c12.png','avg14-c14.png','avg14-rail.png','390-c2.png','390-c5.png','390-rail.png'];
  const shots={};for(const f of shotNames){try{shots[f]=statSync(join(ART,f)).size;}catch(e){shots[f]=0;}}
  const buildPagesSha=createHash('sha256').update(readFileSync(resolve(REPO,'scripts/build-pages.sh'))).digest('hex');
  const buildPagesOk=buildPagesSha==='9241015a490ecaebab4453253fbacf78a28c81f8695a9f6f68c0c579b5d5abeb';
  const interactions={c1Disabled:c1Before.disabled,c1Enabled:!c1After.disabled,c1Text:c1After.text,c3Disabled:c3Before.disabled,c3Enabled:!c3After.nextDisabled,c3Wip:c3After.wip,c3Dlv:c3After.dlv,c5Disabled:c5Before.disabled,c5Enabled:!c5Good.nextDisabled,c5Wrong:c5Wrong.feedback,c5Done:c5Good.placed,c6Disabled:c6Before.disabled,c6Enabled:!c6Two.nextDisabled,c7Enabled:!c7After.disabled,c8Disabled:c8Before.disabled,c8Enabled:!c8After.disabled,c9Disabled:c9Before.disabled,c9Enabled:!c9After.nextDisabled,c10Disabled:c10Before.disabled,c10Enabled:!c10After.nextDisabled,c11Disabled:c11Before.disabled,c11Enabled:!c11After.nextDisabled,c12Disabled:c12Before.disabled,c12Enabled:!c12After.nextDisabled,c13Disabled:c13Before.disabled,c13Enabled:!c13Pass.nextDisabled,c14Disabled:c14Before.disabled,c14Enabled:!c14After.nextDisabled};
  const c5={before:c5Before,wrong:c5Wrong,two:c5Two,undo:c5Undo,good:c5Good};
  const c6={before:c6Before,wrong:c6Wrong,one:c6One,two:c6Two};
  const c9={before:c9Before,after:c9After};
  const c10={before:c10Before,late:c10Late,after:c10After};
  const c11={before:c11Before,after:c11After};
  const c12={before:c12Before,wrong:c12Wrong,after:c12After};
  const c13={before:c13Before,bank:c13Bank,pass:c13Pass};
  const c14={before:c14Before,wrong:c14Wrong,after:c14After};
  const storyEvents={c3:c3Event,c4:c4Event,c7:c7Event,c3Hint,hintText:c3Hint.text};
  const classicEvent={exists:classicMeta.exists,meta:classicMeta,foot:classicMeta.foot,headBg:classicMeta.headBg,hint:classicMeta.hint};
  const responsive={desktop:{storyNoHScroll:storyEntry.noHScroll,classicNoHScroll:classicW.noHScroll,dialogH:storyEntry.dialogH,vh:storyEntry.vh,dialogMaxOk:storyEntry.dialogMaxOk},mobile:{storyNoHScroll:mobileRail.docNoHScroll&&mobileC2.docNoHScroll&&mobileC5.docNoHScroll,classicNoHScroll:mobileClassic.noHScroll,dialogH:mobileRail.dialogH,vh:mobileRail.vh,dialogMaxOk:mobileRail.dialogMaxOk&&mobileC5.dialogMaxOk}};
  const goalOk=goals.length===14&&goals.every((g,i)=>g.exists&&g.id===('c'+(i+1))&&g.len>0&&g.len<=40&&g.hasDigit);
  const pass=!!(lock.classicDisabled&&lock.lockVisible&&lock.skipVisible&&bypass.mode==='classic'&&bypass.evExists
   &&block.pendingBefore&&block.blocked&&block.tabTrapped
   &&fx.deltaCash===0.05&&(fx.deltaRd===-0.03||fx.eventFixedAdd===-0.03)&&after.pending===false&&after.evGone&&after.savedSeen
   &&legacySave.storyCleared===false&&legacySave.classicDisabled===true
   &&storyEntry.mode==='story'&&storyEntry.chapterId==='c1'&&storyEntry.railCount===14&&storyEntry.railIds.length===14&&storyEntry.railSingleRow&&storyEntry.nodeFont===11&&storyEntry.lockedC9Disabled&&storyEntry.noPrologue&&storyEntry.avatar
   &&railDesktop.count===14&&railDesktop.singleRow&&railDesktop.flexWrap==='nowrap'&&railDesktop.nodeFont===11
   &&mobileRail.count===14&&mobileRail.scrollable&&mobileRail.docNoHScroll&&mobileRail.nodeFont===11&&mobileRail.dialogMaxOk
   &&goalOk&&forbiddenCount===0
   &&interactions.c1Disabled&&interactions.c1Enabled&&interactions.c3Disabled&&interactions.c3Enabled&&interactions.c5Disabled&&interactions.c5Enabled&&interactions.c6Disabled&&interactions.c6Enabled&&interactions.c7Enabled&&interactions.c8Disabled&&interactions.c8Enabled&&interactions.c9Disabled&&interactions.c9Enabled&&interactions.c10Disabled&&interactions.c10Enabled&&interactions.c11Disabled&&interactions.c11Enabled&&interactions.c12Disabled&&interactions.c12Enabled&&interactions.c13Disabled&&interactions.c13Enabled&&interactions.c14Disabled&&interactions.c14Enabled
   &&c2budget.ghost&&c2budget.dropOver&&c2budget.wrong.hasSeeBottom&&c2budget.wrong.tone.includes('bad')&&c2budget.undoCleared.placed===0&&c2budget.undoCleared.pool===4&&c2budget.good.hasPass&&c2budget.good.q4Cash==='0.25'&&+c2budget.good.q4Cash>=0.10
   &&c5.wrong.hasCertPhrase&&c5.wrong.hasZheng&&c5.wrong.cardBack&&c5.wrong.slotEmpty&&c5.wrong.nextDisabled&&c5.two.placed===2&&!c5.two.undoDisabled&&c5.undo.placed===1&&c5.undo.s2Empty&&c5.good.placed===5&&c5.good.nextDisabled===false
   &&c6.wrong.hasPhrase&&c6.wrong.count==='0'&&c6.wrong.nextDisabled&&c6.one.count==='1'&&c6.one.hasFail&&!c6.one.hasConclusion&&c6.one.nextDisabled&&c6.two.count==='2'&&c6.two.hasConclusion&&c6.two.nextDisabled===false
   &&c9.after.loads.join(',')==='2,2,1'&&c9.after.loadbars===3&&c9.after.nextDisabled===false&&/过/.test(c9.after.feedback)
   &&c10.late.hasWait&&c10.late.bounce&&c10.late.nextDisabled&&/过/.test(c10.after.feedback)&&c10.after.nextDisabled===false
   &&c11.after.rowCount===3&&c11.after.money&&c11.after.delivery&&c11.after.rep&&c11.after.nextDisabled===false
   &&c12.wrong.hasScrapCost&&c12.wrong.bounce&&c12.wrong.nextDisabled&&c12.after.hasSummary&&c12.after.nextDisabled===false
   &&c13.bank.cash==='0.30'&&c13.bank.risk==='3'&&c13.bank.hasFail&&c13.bank.nextDisabled&&c13.pass.cash==='0.50'&&c13.pass.risk==='2'&&c13.pass.hasPass&&c13.pass.nextDisabled===false
   &&c14.wrong.hasReason&&c14.wrong.bounce&&c14.wrong.nextDisabled&&c14.after.hasPass&&c14.after.nextDisabled===false
   &&ending.open&&ending.btnText==='去经典模式'&&ending.savedCleared&&ending.progressCleared&&ending.saveChapter===14&&ending.saveBeat===13&&ending.avgKeys.length===14&&ending.allDone
   &&coverUnlocked.classicDisabled===false&&coverUnlocked.lockDisplay==='none'&&coverUnlocked.skipDisplay==='none'
   &&storyEvents.c3.exists&&storyEvents.c3.headBg==='rgb(176, 112, 28)'&&storyEvents.c4.exists&&storyEvents.c4.headBg==='rgb(176, 112, 28)'&&storyEvents.c7.exists&&storyEvents.c7.headBg==='rgb(176, 112, 28)'&&storyEvents.c3.foot==='剧情模式：这张牌是林工递到你手上的'&&storyEvents.c3Hint.hint
   &&classicEvent.exists&&classicEvent.headBg==='rgb(176, 112, 28)'&&classicEvent.foot==='经典模式：每季开工前的第一件事'
   &&eventCompare.hit>=2&&eventCompare.classesEqual&&eventCompare.shapeEqual&&eventCompare.requiredAll
   &&review.state.chapterShown==='c1'&&review.state.isReview&&review.state.banner&&review.state.dialogue&&review.state.concept&&review.state.progressChapter===9&&review.state.saveChapter===9&&review.back.chapterShown==='c9'&&!review.back.review
   &&touchC5.touchAction==='none'&&touchC5.ghost&&touchC5.over&&touchC5.placed&&touchC5.placedText==='设计冻结'&&touchC5.cardGone&&touchC5.undoEnabled&&touchC5.docNoHScroll&&touchC5.dialogMaxOk
   &&mobileC2Start.cardTouch==='none'&&mobileC2.fallbackPass&&mobileC2.nextDisabled===false&&mobileC2.docNoHScroll
   &&responsive.desktop.storyNoHScroll&&responsive.desktop.classicNoHScroll&&responsive.desktop.dialogMaxOk&&responsive.mobile.storyNoHScroll&&responsive.mobile.classicNoHScroll&&responsive.mobile.dialogMaxOk
   &&backLinks.cover.endsIndex&&backLinks.cover.twoDots&&backLinks.classic.visible&&backLinks.classic.endsIndex&&backLinks.classic.twoDots&&backLinks.story.visible&&backLinks.story.endsIndex&&backLinks.story.twoDots
   &&buildPagesOk&&shotNames.every(n=>shots[n]>10000));
  const out={schemaVersion:2,generatedAt:new Date().toISOString(),buildHash:buildHash(),buildPagesSha,buildPagesOk,pass,lock,bypass,classicEv:classicMeta,block,fx,classicW,legacySave,storyEntry,railDesktop,mobileRail,goals,goalOk,forbiddenCount,interactions,c2budget,c2before:c2Before,c3Mid,c3Event,storyEvents,c4After,c5,c6,c7Event,c7After,c8Before,c8After,review,c9,c10,c11,c12,c13,c14,ending,coverUnlocked,eventCompare,touchC5,mobileC2Start,mobileC2,mobileC5,responsive,mobileStory:{dialogH:mobileRail.dialogH,vh:mobileRail.vh,dialogMaxOk:mobileRail.dialogMaxOk,railCount:mobileRail.count},mobileClassic,backLinks,shots,screenshots:shots};
  await writeFile(OUT,JSON.stringify(out,null,2)+'\n');return out;
 }finally{if(ws)try{ws.close();}catch(e){}try{ch.kill('SIGKILL');}catch(e){}for(let i=0;i<3;i++){try{await rm(profile,{recursive:true,force:true});break;}catch(e){await sleep(100);}}srv.close();}
}
const isCli=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isCli){const o=await runAvgAudit();console.log('avg-audit',o.pass?'PASS':'FAIL',JSON.stringify({pass:o.pass,rails:{d:o.railDesktop,m:o.mobileRail},c2:o.c2budget,c5:o.c5&&{wrong:o.c5.wrong,two:o.c5.two,undo:o.c5.undo,good:o.c5.good},c6:o.c6,c12:o.c12,c13:o.c13,c14:o.c14,ending:o.ending,shots:o.shots}));process.exitCode=o.pass?0:1;}
