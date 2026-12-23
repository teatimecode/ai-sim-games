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
  const nav=async q=>{await send('Page.navigate',{url:'http://127.0.0.1:'+wp+'/games/aircraft-manufacturer/index.html'+q});for(let i=0;i<70;i++){await sleep(120);const ok=await ev("document.readyState==='complete' && !!window.__game && !!document.querySelector('#cover')");if(ok)break;}await sleep(350);};
  const waitFor=async(expr,tries=80,ms=100)=>{for(let i=0;i<tries;i++){if(await ev(expr))return true;await sleep(ms);}return false;};
  const shot=async name=>{const s=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(ART,name),Buffer.from(s.result.data,'base64'));return name;};
  const evMeta=async()=>JSON.parse(await ev(`(()=>{const card=document.querySelector('.ev-card');if(!card)return JSON.stringify({exists:false});const head=card.querySelector('.ev-head');const foot=card.querySelector('.ev-foot');const hint=card.querySelector('.ev-hint');const need=['ev-mask','ev-card','ev-head','ev-lead','ev-desc','ev-opts','ev-opt','ev-chips','ev-foot'];const set=[...new Set([...document.querySelectorAll('.ev-mask,.ev-card,.ev-head,.ev-lead,.ev-desc,.ev-opts,.ev-opt,.ev-chips,.ev-foot')].flatMap(e=>[...e.classList]))].filter(c=>c.indexOf('ev-')===0).sort();const sig=el=>el.tagName.toLowerCase()+(el.classList.length?'.'+[...el.classList].filter(c=>c.indexOf('ev-')===0).sort().join('.'):'')+'('+[...el.children].filter(c=>!c.classList.contains('ev-hint')&&!c.classList.contains('chip')).map(sig).join(',')+')';return JSON.stringify({exists:true,cardId:card.dataset.cardId||'',rarity:card.dataset.evRarity||'',headBg:head?getComputedStyle(head).backgroundColor:'',headText:head?head.textContent.replace(/\\s+/g,' ').trim():'',foot:foot?foot.textContent.trim():'',hint:!!hint,hintText:hint?hint.textContent.trim():'',classes:set,required:need.every(c=>!!document.querySelector('.'+c)),shape:sig(card),hit:document.querySelectorAll('.ev-card').length,maskZ:getComputedStyle(document.querySelector('.ev-mask')).zIndex,z:getComputedStyle(card).zIndex,focusIn:card.contains(document.activeElement)});})()`));
  await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  // 1) fresh state: lock + bypass classic event card
  await nav('');await ev("localStorage.clear()");await nav('');
  const lock=JSON.parse(await ev(`(()=>{const c=document.querySelector('.cover-mode[data-mode=classic]');const lock=document.querySelector('#coverClassicLock');const skip=document.querySelector('#coverClassicSkip');const foot=document.querySelector('.cover-foot-link');const sc=skip?getComputedStyle(skip):null;const lr=lock?lock.getBoundingClientRect():null;const sr=skip?skip.getBoundingClientRect():null;const href=foot?foot.getAttribute('href'):'';return JSON.stringify({mode:window.__game.mode(),classicDisabled:!!c&&c.disabled,classicAria:c?c.getAttribute('aria-disabled'):'',lockDisplay:lock?getComputedStyle(lock).display:'',lockVisible:!!lock&&getComputedStyle(lock).display!=='none'&&!!lr&&lr.height>0,lockText:lock?lock.textContent.trim():'',skipVisible:!!skip&&sc.display!=='none'&&!!sr&&sr.width>0&&sr.height>0,skipText:skip?skip.textContent.trim():'',skipFont:sc?+parseFloat(sc.fontSize).toFixed(1):0,skipTag:skip?skip.tagName:'',skipDisabled:!!skip&&skip.disabled,coverFootLink:{href,endsIndex:href.endsWith('index.html'),twoDots:href.split('..').length-1>=2,exists:!!foot}});})()`));
  await shot('cover-locked.png');
  await ev("document.querySelector('#coverClassicSkip').click()");
  let classicReady=await waitFor("!!document.querySelector('.ev-card')",100,100);await sleep(300);
  const bypass=JSON.parse(await ev(`(()=>{const save=(()=>{try{return JSON.parse(localStorage.getItem('airworthy.save.v1')||'null');}catch(e){return null;}})();return JSON.stringify({mode:window.__game.mode(),evExists:!!document.querySelector('.ev-card'),pending:window.__game.classicEventPending(),flowView:document.body.classList.contains('flow-view')||!!document.querySelector('[data-flow-next]'),turn:window.__game.state?window.__game.state.turn:null,saveMode:save?save.mode:null});})()`));
  const classicMeta=await evMeta();
  await shot('classic-ev.png');
  // six steps must not advance while event pending
  if(!await ev("!!document.querySelector('[data-flow-next]')")){await ev("window.__game.openFlow(0)");await sleep(250);}
  const flowBefore=await ev("window.__game.flowState().current");
  await ev("(()=>{const b=document.querySelector('[data-flow-next]');if(b)b.click();return !!b;})()");await sleep(250);
  const flowAfter=await ev("window.__game.flowState().current");
  const blockRaw=JSON.parse(await ev(`JSON.stringify({pendingBefore:window.__game.classicEventPending(),evStill:!!document.querySelector('.ev-card'),tabTrapped:(()=>{const card=document.querySelector('.ev-card');if(!card)return false;const btns=[...document.querySelectorAll('.ev-opt')];btns[btns.length-1].focus();document.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true}));return card.contains(document.activeElement);})()})`));
  const block=Object.assign({},blockRaw,{flowBefore,flowAfter,blocked:flowBefore===flowAfter});
  const before=JSON.parse(await ev(`(()=>{const s=window.__game.state;return JSON.stringify({cash:s.cash,rdRate:typeof s.rdRate==='number'?s.rdRate:null,capBonus:s.capBonus||0,risk:s.risk||0,turn:s.turn});})()`));
  await ev("document.querySelector('[data-ev-opt=\"1\"]').click()");
  await waitFor("!document.querySelector('.ev-card')",50,100);await sleep(300);
  const after=JSON.parse(await ev(`(()=>{const s=window.__game.state;const save=(()=>{try{return JSON.parse(localStorage.getItem('airworthy.save.v1')||'null');}catch(e){return null;}})();return JSON.stringify({cash:s.cash,rdRate:typeof s.rdRate==='number'?s.rdRate:null,capBonus:s.capBonus||0,risk:s.risk||0,turn:s.turn,eventFixedAdd:s.eventFixedAdd||null,seasonEvent:s.seasonEvent||null,pending:window.__game.classicEventPending(),evGone:!document.querySelector('.ev-card'),savedSeen:!!(save&&save.seenEventCard),saveMode:save?save.mode:null});})()`));
  const fx={before,after,deltaCash:+(after.cash-before.cash).toFixed(4),deltaRd:(typeof after.rdRate==='number'&&typeof before.rdRate==='number')?+(after.rdRate-before.rdRate).toFixed(4):null,deltaRisk:+(after.risk-before.risk).toFixed(4),eventFixedAdd:after.eventFixedAdd};
  const classicW=JSON.parse(await ev(`(()=>{const d=document.documentElement;const a=document.querySelector('.back-games');const r=a?a.getBoundingClientRect():null;const cs=a?getComputedStyle(a):null;const href=a?a.getAttribute('href'):'';return JSON.stringify({scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,noHScroll:d.scrollWidth<=d.clientWidth+1,bodyScroll:document.body.scrollWidth,innerWidth,backGames:{exists:!!a,visible:!!a&&cs.display!=='none'&&!!r&&r.width>0&&r.height>0,text:a?a.textContent.trim():'',href,endsIndex:href.endsWith('index.html'),twoDots:href.split('..').length-1>=2,fontSize:cs?+parseFloat(cs.fontSize).toFixed(1):0}});})()`));
  // legacy save (missing new fields) must load with defaults without error
  await ev(`(()=>{const raw=JSON.parse(localStorage.getItem('airworthy.save.v1')||'{}');delete raw.storyCleared;delete raw.storyChapter;delete raw.storyBeat;delete raw.avg;delete raw.seenEventCard;raw.phase='game';raw.mode='classic';localStorage.setItem('airworthy.save.v1',JSON.stringify(raw));return true;})()`);
  await nav('?noClassicEvent=1');await ev("window.__game.showCover()");await sleep(200);
  const legacySave=JSON.parse(await ev(`(()=>{const p=window.__game.progress();const c=document.querySelector('.cover-mode[data-mode=classic]');return JSON.stringify({ok:true,storyCleared:p.storyCleared,avgObj:!!p.avg&&typeof p.avg==='object',chapter:p.storyChapter,beat:p.storyBeat,classicDisabled:!!c&&c.disabled});})()`));
  // 2) story AVG full run (1440)
  await ev("localStorage.clear()");await nav('');
  await ev("document.querySelector('.cover-mode[data-mode=story]').click()");await ev("document.querySelector('#coverNew').click()");
  await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c1\"]')",100,100);await sleep(600);
  const storyEntry=JSON.parse(await ev(`(()=>{const ch=document.querySelector('.avg-chapter');const rail=document.querySelectorAll('.avg-rail .avg-rail-node');const next=document.querySelector('[data-avg-next]');const cv=document.querySelector('.avg-canvas');const dl=document.querySelector('.avg-dialog');const d=document.documentElement;const back=document.querySelector('.story-back');const href=back?back.getAttribute('href'):'';const br=back?back.getBoundingClientRect():null;const bcs=back?getComputedStyle(back):null;const av=document.querySelector('.avg-avatar img,.avg-avatar .lin-avatar-img');return JSON.stringify({mode:window.__game.mode(),chapterId:ch?ch.dataset.chapter:'',railCount:rail.length,railIds:[...rail].map(x=>x.dataset.chapter),coverHidden:document.querySelector('#cover').classList.contains('hidden'),noPrologue:!document.querySelector('#mask .modal'),nextDisabled:!!next&&next.disabled,canvasW:cv?cv.width:0,canvasH:cv?cv.height:0,dialogH:dl?+dl.getBoundingClientRect().height.toFixed(1):0,vh:innerHeight,dialogMaxOk:dl?!(dl.getBoundingClientRect().height>innerHeight*0.32+1):false,scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,noHScroll:d.scrollWidth<=d.clientWidth+1,concept:document.querySelector('.avg-concept h3')?document.querySelector('.avg-concept h3').textContent.trim():'',storyBack:{exists:!!back,visible:!!back&&bcs.display!=='none'&&!!br&&br.width>0&&br.height>0,text:back?back.textContent.trim():'',href,endsIndex:href.endsWith('index.html'),twoDots:href.split('..').length-1>=2,fontSize:bcs?+parseFloat(bcs.fontSize).toFixed(1):0},avatar:!!av});})()`));
  await shot('avg-c1.png');
  // c1 interaction
  const c1Before=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,zones:document.querySelectorAll('[data-avg-zone]').length})`));
  for(const z of ['wing','nacelle','gear','door']){await ev(`document.querySelector('[data-avg-zone="${z}"]').click()`);await sleep(90);}
  const c1After=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,text:document.querySelector('[data-avg-next]').textContent.trim(),done:document.querySelectorAll('.avg-hotspot.is-done').length})`));
  await ev("document.querySelector('[data-avg-next]').click()");await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c2\"]')",60,100);
  // c2 slider
  await ev(`(()=>{const s=document.querySelector('[data-avg-slider]');s.value='3';s.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);await sleep(150);
  const c2=JSON.parse(await ev(`JSON.stringify({cash:document.querySelector('.avg-cash')?.textContent,fixed:document.querySelector('.avg-fixed')?.textContent,dlv:document.querySelector('.avg-delivered')?.textContent,nextDisabled:document.querySelector('[data-avg-next]').disabled})`));
  await ev("document.querySelector('[data-avg-next]').click()");await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c3\"]')",60,100);await sleep(400);
  // c3 assembly
  const c3Before=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,wip:document.querySelector('.avg-wip')?.textContent,offlineDisabled:document.querySelector('[data-avg-offline]')?.disabled})`));
  for(let i=0;i<3;i++){await ev("document.querySelector('[data-avg-assemble]').click()");await sleep(90);}
  const c3Mid=JSON.parse(await ev(`JSON.stringify({wip:document.querySelector('.avg-wip')?.textContent,disabled:document.querySelector('[data-avg-next]').disabled,offlineDisabled:document.querySelector('[data-avg-offline]')?.disabled})`));
  await ev("document.querySelector('[data-avg-offline]').click()");await sleep(150);
  const c3After=JSON.parse(await ev(`JSON.stringify({wip:document.querySelector('.avg-wip')?.textContent,dlv:document.querySelector('.avg-dlv')?.textContent,disabled:document.querySelector('[data-avg-next]').disabled})`));
  await shot('avg-c3.png');
  await ev("document.querySelector('[data-avg-next]').click()");
  await waitFor("!!document.querySelector('.ev-card')",80,100);await sleep(250);
  const c3Event=await evMeta();
  const c3Hint=JSON.parse(await ev(`JSON.stringify({hint:!!document.querySelector('.ev-hint'),text:document.querySelector('.ev-hint')?.textContent.trim()||'',zIndex:getComputedStyle(document.querySelector('.ev-mask')).zIndex})`));
  await ev("document.querySelector('[data-ev-opt=\"0\"]').click()");
  await waitFor("!document.querySelector('.ev-card')",50,100);await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c4\"]')",60,100);await sleep(250);
  // c4 seats
  const c4Before=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,seats:document.querySelectorAll('[data-avg-seat]').length})`));
  await ev("document.querySelector('[data-avg-seat=\"120\"]').click()");await sleep(150);
  const c4After=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,result:document.querySelector('.avg-seat-result')?.textContent.replace(/\\s+/g,' ').trim()||''})`));
  await ev("document.querySelector('[data-avg-next]').click()");
  await waitFor("!!document.querySelector('.ev-card')",80,100);await sleep(250);
  const c4Event=await evMeta();
  await ev("document.querySelector('[data-ev-opt=\"0\"]').click()");
  await waitFor("!document.querySelector('.ev-card')",50,100);await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c5\"]')",60,100);await sleep(250);
  // c5 order
  const c5Before=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,steps:document.querySelectorAll('[data-avg-order]').length})`));
  await ev("document.querySelector('[data-avg-order=\"取证\"]').click()");await sleep(120);
  const c5Wrong=JSON.parse(await ev(`JSON.stringify({feedback:document.querySelector('.avg-feedback')?.textContent.trim()||'',disabled:document.querySelector('[data-avg-next]').disabled})`));
  for(const s of ['设计冻结','工艺准备','总装','试飞','取证']){await ev(`document.querySelector('[data-avg-order="${s}"]').click()`);await sleep(80);}
  const c5After=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,done:document.querySelectorAll('.avg-order-step.is-done').length})`));
  await ev("document.querySelector('[data-avg-next]').click()");await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c6\"]')",60,100);await sleep(250);
  // c6 clues
  const c6Before=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,clues:document.querySelectorAll('[data-avg-clue]').length})`));
  await ev("document.querySelector('[data-avg-clue=\"gear\"]').click()");await sleep(120);
  const c6Wrong=JSON.parse(await ev(`JSON.stringify({feedback:document.querySelector('.avg-feedback')?.textContent.trim()||'',disabled:document.querySelector('[data-avg-next]').disabled})`));
  await ev("document.querySelector('[data-avg-clue=\"hydraulic\"]').click()");await sleep(120);
  const c6After=JSON.parse(await ev(`JSON.stringify({feedback:document.querySelector('.avg-feedback')?.textContent.trim()||'',disabled:document.querySelector('[data-avg-next]').disabled,text:document.querySelector('[data-avg-next]').textContent.trim()})`));
  await ev("document.querySelector('[data-avg-next]').click()");await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c7\"]')",60,100);
  await waitFor("!!document.querySelector('.ev-card')",80,100);await sleep(250);
  const c7Event=await evMeta();
  await shot('avg-c7-event.png');
  await ev("document.querySelector('[data-ev-opt=\"1\"]').click()");
  await waitFor("!document.querySelector('.ev-card')",50,100);await sleep(180);
  const c7After=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,eventDone:/已选择/.test(document.querySelector('.avg-interaction')?.textContent||''),feedback:document.querySelector('.avg-feedback')?.textContent.trim()||''})`));
  await ev("document.querySelector('[data-avg-next]').click()");await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c8\"]')",60,100);await sleep(250);
  // c8 board + ending
  const c8Before=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,choices:document.querySelectorAll('[data-avg-choice]').length})`));
  await ev("document.querySelector('[data-avg-choice=\"inject\"]').click()");await sleep(150);
  const c8After=JSON.parse(await ev(`JSON.stringify({disabled:document.querySelector('[data-avg-next]').disabled,text:document.querySelector('.avg-interaction')?.textContent.replace(/\\s+/g,' ').trim()||''})`));
  await ev("document.querySelector('[data-avg-next]').click()");
  await waitFor("!!document.querySelector('.avg-ending')",60,100);await sleep(250);
  const ending=JSON.parse(await ev(`(()=>{const el=document.querySelector('.avg-ending');const btn=document.querySelector('#avgGoClassic');const save=(()=>{try{return JSON.parse(localStorage.getItem('airworthy.save.v1')||'null');}catch(e){return null;}})();const p=window.__game.progress();return JSON.stringify({open:!!el,btnText:btn?btn.textContent.trim():'',btnId:btn?btn.id:'',mode:window.__game.mode(),progressCleared:!!p.storyCleared,savedCleared:!!(save&&save.storyCleared),savePhase:save?save.phase:null,saveChapter:save?save.storyChapter:null,saveBeat:save?save.storyBeat:null,avgKeys:save&&save.avg?Object.keys(save.avg).sort():[],storyCleared:!!(save&&save.story&&save.story.cleared)});})()`));
  // reload from disk & cover unlocked
  await nav('');await ev("window.__game.showCover()");await sleep(250);
  const coverUnlocked=JSON.parse(await ev(`(()=>{const c=document.querySelector('.cover-mode[data-mode=classic]');const lock=document.querySelector('#coverClassicLock');const skip=document.querySelector('#coverClassicSkip');return JSON.stringify({classicDisabled:!!c&&c.disabled,classicAria:c?c.getAttribute('aria-disabled'):'',lockDisplay:lock?getComputedStyle(lock).display:'none',skipDisplay:skip?getComputedStyle(skip).display:'none',mode:window.__game.mode()});})()`));
  const eventCompare={hit:(classicMeta.exists?1:0)+(c3Event.exists?1:0)+(c4Event.exists?1:0)+(c7Event.exists?1:0),classesEqual:classicMeta.classes.join(',')===c3Event.classes.join(',')&&c3Event.classes.join(',')===c7Event.classes.join(','),shapeEqual:classicMeta.shape===c3Event.shape&&c3Event.shape===c7Event.shape,requiredAll:classicMeta.required&&c3Event.required&&c4Event.required&&c7Event.required,classicClasses:classicMeta.classes,storyClasses:c3Event.classes,classicShape:classicMeta.shape,storyShape:c3Event.shape};
  // 3) mobile 390
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await ev("localStorage.clear()");await nav('?mode=story&skipCover=1&skipIntro=1');
  await waitFor("!!document.querySelector('.avg-chapter[data-chapter=\"c1\"]')",100,100);await sleep(600);
  const mobileStory=JSON.parse(await ev(`(()=>{const d=document.documentElement;const dl=document.querySelector('.avg-dialog');const root=document.querySelector('.avg-root');return JSON.stringify({scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,rootScrollWidth:root?root.scrollWidth:0,noHScroll:d.scrollWidth<=d.clientWidth+1&&(!root||root.scrollWidth<=d.clientWidth+1),dialogH:dl?+dl.getBoundingClientRect().height.toFixed(1):0,vh:innerHeight,dialogMaxOk:dl?!(dl.getBoundingClientRect().height>innerHeight*0.40+1):false,railCount:document.querySelectorAll('.avg-rail-node').length});})()`));
  await shot('390-avg.png');
  await ev("localStorage.clear()");await nav('?mode=classic&skipCover=1&skipIntro=1&noClassicEvent=1');await sleep(700);
  const mobileClassic=JSON.parse(await ev(`(()=>{const d=document.documentElement;return JSON.stringify({scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,noHScroll:d.scrollWidth<=d.clientWidth+1,innerWidth});})()`));
  const backLinks={cover:lock.coverFootLink,classic:classicW.backGames,story:storyEntry.storyBack};
  const shots={};for(const f of ['avg-c1.png','avg-c3.png','avg-c7-event.png','classic-ev.png','cover-locked.png','390-avg.png']){try{shots[f]=statSync(join(ART,f)).size;}catch(e){shots[f]=0;}}
  const buildPagesSha=createHash('sha256').update(readFileSync(resolve(REPO,'scripts/build-pages.sh'))).digest('hex');
  const buildPagesOk=buildPagesSha==='9241015a490ecaebab4453253fbacf78a28c81f8695a9f6f68c0c579b5d5abeb';
  const interactions={c1Disabled:c1Before.disabled,c1Enabled:!c1After.disabled,c1Text:c1After.text,c3Disabled:c3Before.disabled,c3Enabled:!c3After.disabled,c3Wip:c3After.wip,c3Dlv:c3After.dlv,c5Disabled:c5Before.disabled,c5Enabled:!c5After.disabled,c5Wrong:c5Wrong.feedback,c5Done:c5After.done,c6Disabled:c6Before.disabled,c6Enabled:!c6After.disabled,c7Enabled:!c7After.disabled,c8Disabled:c8Before.disabled,c8Enabled:!c8After.disabled};
  const storyEvents={c3:c3Event,c4:c4Event,c7:c7Event,c3Hint,hintText:c3Hint.text};
  const classicEvent={exists:classicMeta.exists,meta:classicMeta,foot:classicMeta.foot,headBg:classicMeta.headBg,hint:classicMeta.hint};
  const responsive={desktop:{storyNoHScroll:storyEntry.noHScroll,classicNoHScroll:classicW.noHScroll,dialogH:storyEntry.dialogH,vh:storyEntry.vh,dialogMaxOk:storyEntry.dialogMaxOk},mobile:{storyNoHScroll:mobileStory.noHScroll,classicNoHScroll:mobileClassic.noHScroll,dialogH:mobileStory.dialogH,vh:mobileStory.vh,dialogMaxOk:mobileStory.dialogMaxOk}};
  const pass=!!(lock.classicDisabled&&lock.lockVisible&&lock.lockText.includes('先走完剧情模式')&&lock.skipVisible&&lock.skipText.includes('我是老手')&&lock.skipFont<=11&&bypass.mode==='classic'&&bypass.evExists&&classicReady
   &&block.pendingBefore&&block.evStill&&block.blocked&&block.tabTrapped
   &&fx.deltaCash===0.05&&(fx.deltaRd===-0.03||fx.eventFixedAdd===-0.03)&&after.pending===false&&after.evGone&&after.savedSeen
   &&legacySave.storyCleared===false&&legacySave.classicDisabled===true
   &&storyEntry.mode==='story'&&storyEntry.chapterId==='c1'&&storyEntry.railCount===8&&storyEntry.noPrologue
   &&interactions.c1Disabled&&interactions.c1Enabled&&interactions.c3Disabled&&interactions.c3Enabled&&interactions.c5Disabled&&interactions.c5Enabled&&interactions.c6Disabled&&interactions.c6Enabled&&interactions.c7Enabled&&interactions.c8Disabled&&interactions.c8Enabled
   &&c2.cash==='0.50'&&c2.fixed==='0.60'&&c2.dlv==='0'&&!c2.nextDisabled
   &&storyEvents.c3.exists&&storyEvents.c3.headBg==='rgb(176, 112, 28)'&&storyEvents.c4.exists&&storyEvents.c4.headBg==='rgb(176, 112, 28)'&&storyEvents.c7.exists&&storyEvents.c7.headBg==='rgb(176, 112, 28)'
   &&classicEvent.exists&&classicEvent.headBg==='rgb(176, 112, 28)'&&classicEvent.foot==='经典模式：每季开工前的第一件事'&&storyEvents.c3.foot==='剧情模式：这张牌是林工递到你手上的'
   &&eventCompare.hit>=2&&eventCompare.classesEqual&&eventCompare.shapeEqual&&eventCompare.requiredAll
   &&ending.open&&ending.btnText==='去经典模式'&&ending.savedCleared&&ending.progressCleared&&ending.saveChapter===8&&ending.saveBeat===7&&ending.avgKeys.length===8
   &&coverUnlocked.classicDisabled===false&&coverUnlocked.lockDisplay==='none'&&coverUnlocked.skipDisplay==='none'
   &&responsive.desktop.storyNoHScroll&&responsive.desktop.classicNoHScroll&&responsive.desktop.dialogMaxOk&&responsive.mobile.storyNoHScroll&&responsive.mobile.classicNoHScroll&&responsive.mobile.dialogMaxOk
   &&backLinks.cover.endsIndex&&backLinks.cover.twoDots&&backLinks.classic.visible&&backLinks.classic.endsIndex&&backLinks.classic.twoDots&&backLinks.story.visible&&backLinks.story.endsIndex&&backLinks.story.twoDots
   &&buildPagesOk&&Object.values(shots).every(n=>n>10000));
  const out={schemaVersion:1,generatedAt:new Date().toISOString(),buildHash:buildHash(),buildPagesSha,buildPagesOk,pass,lock,bypass,classicEv:classicMeta,block,fx,classicW,legacySave,storyEntry,interactions,c2,c3Mid,c3Event,storyEvents,c4After,c5Wrong,c6Wrong,c8After,ending,coverUnlocked,eventCompare,responsive,mobileStory,mobileClassic,backLinks,shots,screenshots:shots};
  await writeFile(OUT,JSON.stringify(out,null,2)+'\n');return out;
 }finally{if(ws)try{ws.close();}catch(e){}try{ch.kill('SIGKILL');}catch(e){}for(let i=0;i<3;i++){try{await rm(profile,{recursive:true,force:true});break;}catch(e){await sleep(100);}}srv.close();}
}
const isCli=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isCli){const o=await runAvgAudit();console.log('avg-audit',o.pass?'PASS':'FAIL',JSON.stringify({pass:o.pass,lock:o.lock,bypass:o.bypass,fx:o.fx,block:o.block,ending:o.ending,eventCompare:{hit:o.eventCompare.hit,classesEqual:o.eventCompare.classesEqual,shapeEqual:o.eventCompare.shapeEqual},responsive:o.responsive,legacySave:o.legacySave,shots:o.shots}));process.exitCode=o.pass?0:1;}
