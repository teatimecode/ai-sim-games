import { createShopScene, hasWebGL } from './scene-runtime.js';
import { sceneStats, emitPart, partFloats } from './geometry.js';
import { SHOP_SCENE, MATERIALS, AIRFRAME_PROFILE, buildAirframeParts, person as shopPerson } from './shop-scene.js';
export{hasWebGL};
export const SHOT_KINDS = ['yard', 'notebook', 'board', 'runway', 'gate'];
export const THEME_VARS={
bg: ['--bg', '--panel2'],
panel2: ['--panel2', '--ink'],
ink: ['--ink', '--panel2'],
accent: ['--accent', '--amber'],
warn: ['--warn', '--amber']
};
function clamp01(v){return v<0?0:v>1?1:v;}
function mix(a,b,t){return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
function scale(a,k){return[a[0]*k,a[1]*k,a[2]*k];}
function lum(a){return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2];}
function parseColor(str){
const s = String(str || '').trim();
if (s.charAt(0) === '#') {
let h=s.slice(1);
if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
if(h.length===6)return[parseInt(h.slice(0,2),16) / 255,parseInt(h.slice(2,4),16) / 255,parseInt(h.slice(4,6),16) / 255,1];
return null;
}
const m= /^rgba?\(([^)]+)\)$/i.exec(s);
if(m){
const parts=m[1].split(/[,\s/]+/).map(Number);
if(parts.length>=3&&parts.slice(0,3).every((x)=>!Number.isNaN(x))){
return[clamp01(parts[0] / 255),clamp01(parts[1] / 255),clamp01(parts[2] / 255),
parts.length>3&&!Number.isNaN(parts[3])?clamp01(parts[3]):1];
}
}
return null;
}
function readVar(el,names){
if (el && typeof getComputedStyle === 'function') {
const cs=getComputedStyle(el);
for(let i=0;i<names.length;i+=1){
const raw=cs.getPropertyValue(names[i]).trim();
if(raw){const c=parseColor(raw);if(c)return c;}
}
}
return[0.5,0.5,0.5,1];
}
function hex(h){return[parseInt(h.slice(1,3),16) / 255,parseInt(h.slice(3,5),16) / 255,parseInt(h.slice(5,7),16) / 255];}
function themeOf(canvas){
const doc=canvas&&canvas.ownerDocument;
const de=doc&&doc.documentElement;
return (de && de.getAttribute('data-theme')) || 'paper';
}
export function dayPalette(canvas){
const el = (canvas && canvas.ownerDocument) ? canvas : (typeof document !== 'undefined' ? document.documentElement : null);
const bgLo = readVar(el, ['--bg-lo', '--bg']).slice(0, 3);
const accent = readVar(el, ['--accent']).slice(0, 3);
const accentSky = readVar(el, ['--accent-sky', '--accent']).slice(0, 3);
const ink = readVar(el, ['--ink']).slice(0, 3);
const warn = readVar(el, ['--warn']).slice(0, 3);
const ok = readVar(el, ['--ok']).slice(0, 3);
const skyTop = hex('#7CA5D5'), skyBottom = hex('#A9CAE0');
const haze = mix(bgLo, hex('#A6C9E1'), 0.45);
const light=[1.0,0.97,0.90],warm=[1.0,0.86,0.62],bright=[1,1,1];
const ground = hex('#9A948A'), groundDark = hex('#7E7971'), concrete = hex('#9A948A');
const metal = hex('#A3B3C0'), metalDark = hex('#758593'), wall = hex('#C6CAC8'), roof = hex('#B8BEBD');
return{
day:true,
bg:bgLo,panel2:bright,ink,accent,accentSky,warn,ok,
bright,dark:[0.20,0.24,0.28],warm,light,
ground,groundDark,metal,metalDark,wall,roof,concrete,
skyTop, skyBottom, haze, fog: hex('#8FB4CE'),
interior: hex('#D0DCE6'), paper: bright, hazard: hex('#E8B23A'),
belt: hex('#0B5FC0'), glowWarm: [1.0, 0.95, 0.80], glowWarn: warn
};
}
function buildPalette(canvas){
const el=(canvas&&canvas.ownerDocument)?canvas:document.documentElement;
const theme=themeOf(canvas);
if (theme === 'sky') return dayPalette(canvas);
const bg4=readVar(el,THEME_VARS.bg);
const p24=readVar(el,THEME_VARS.panel2);
const ink4=readVar(el,THEME_VARS.ink);
const acc4=readVar(el,THEME_VARS.accent);
const wrn4=readVar(el,THEME_VARS.warn);
const bg=bg4.slice(0,3);
const panel2=p24[3]<1?mix(bg,p24,p24[3]):p24.slice(0,3);
const ink=ink4.slice(0,3);
const accent=acc4.slice(0,3);
const warn=wrn4.slice(0,3);
const bright=lum(panel2)>lum(ink)?panel2:ink;
const dark=lum(panel2)>lum(ink)?ink:panel2;
const warm=(accent[0]-accent[2]>warn[0]-warn[2])?accent:warn;
let light=[bright[0]*0.93,bright[1]*0.97,bright[2]];
const mx=Math.max(light[0],light[1],light[2],0.001);
light=light.map((v)=>Math.min(1,v / mx));
return{
bg,panel2,ink,accent,warn,bright,dark,warm,light,
ground:mix(dark,bright,0.12),
groundDark:mix(dark,bright,0.045),
metal:mix(dark,bright,0.50),
metalDark:mix(dark,bright,0.28),
wall:mix(dark,bright,0.16),
concrete:mix(dark,bright,0.21),
skyTop:mix(dark,bright,0.10),
skyBottom:mix(dark,bright,0.36),
haze:mix(dark,bright,0.27),
fog:mix(dark,bright,0.19),
interior:mix(dark,bright,0.055),
paper:mix(light,panel2,0.35),
hazard:warm,
glowWarm:[Math.min(1,warm[0]*0.96+0.08),Math.min(1,warm[1]*0.82+0.04),Math.min(1,warm[2]*0.80+0.02)],
glowWarn:[Math.min(1,warn[0]*1.10+0.06),warn[1]*0.45+0.04,warn[2]*0.40+0.02]
};
}
function mat(color,spec,shine,emissive,roughness){
return{color:color.slice(0,3),spec,shine,emissive:emissive||0,roughness:roughness==null?0.6:roughness};
}
function buildMaterials(p){
const m={};
const add=(name,c,spec,shine,em,rough)=>{m[name]=mat(c,spec,shine,em,rough);};
const gs=p.day?0.94:1;
add('ground', scale(p.ground, gs), 0.08, 10, 0, 0.78);
add('groundDark', scale(p.groundDark, gs), 0.07, 9, 0, 0.82);
add('concrete', scale(p.concrete, gs), 0.09, 11, 0, 0.72);
add('metal', p.metal, 0.78, 58, 0, 0.35);
add('metalDark', p.metalDark, 0.55, 42, 0, 0.42);
add('wall', p.wall, 0.18, 16, 0, 0.68);
add('roof', p.metalDark, 0.42, 28, 0, 0.45);
add('roofFlat', p.day ? (p.roof || hex('#B8BEBD')) : p.metalDark, 0.18, 14, 0, 0.55);
add('accent', p.accent, 0.35, 30, 0, 0.5);
add('hazard', p.hazard, 0.18, 16, 0, 0.62);
add('dark', p.day ? [0.18, 0.22, 0.25] : p.groundDark, 0.22, 20, 0, 0.55);
add('light', p.light, 0.18, 20, 0.95, 0.4);
add('warmLight', p.warm, 0.18, 20, 0.9, 0.4);
add('paint', p.light, 0.10, 12, 0.04, 0.65);
add('paper', mix(p.light, p.panel2, 0.35), 0.08, 8, 0, 0.82);
add('line', scale(p.dark, 0.75), 0.10, 10, 0, 0.8);
add('glass', mix(p.dark, p.accent, 0.12), 0.88, 84, 0.05, 0.16);
add('glassGlow', mix(p.light, p.accent, 0.22), 0.32, 32, 0.42, 0.25);
add('cockpit', mix(p.dark, p.accent, 0.08), 0.92, 90, 0.08, 0.12);
add('skin', mix(p.metal, p.light, 0.30), 0.75, 62, 0, 0.32);
add('wing', mix(p.metal, p.light, 0.16), 0.45, 38, 0, 0.4);
add('rubber', scale(p.dark, 0.62), 0.15, 14, 0, 0.78);
add('runway', mix(p.ground, p.dark, 0.35), 0.16, 16, 0, 0.5);
add('runwayLight', mix(p.warm, p.light, 0.45), 0.20, 22, 1.05, 0.35);
add('screen', mix(p.dark, p.accent, 0.20), 0.35, 30, 0.28, 0.3);
add('screenGrid', mix(p.light, p.accent, 0.35), 0.20, 22, 0.55, 0.35);
add('screenCell', mix(p.light, p.accent, 0.55), 0.15, 18, 0.48, 0.4);
add('screenCell2', mix(p.warm, p.accent, 0.35), 0.15, 18, 0.45, 0.4);
add('screenBright', mix(p.light, p.accent, 0.08), 0.15, 16, 0.62, 0.4);
add('screenInk', mix(p.dark, p.accent, 0.25), 0.12, 12, 0.10, 0.6);
add('laptop', mix(p.metalDark, p.light, 0.10), 0.62, 48, 0, 0.35);
add('keycap', scale(p.dark, 0.9), 0.20, 18, 0, 0.5);
add('desk', mix(p.ground, p.light, 0.14), 0.22, 24, 0, 0.5);
add('table', mix(p.dark, p.light, 0.15), 0.55, 54, 0, 0.3);
add('mug', mix(p.metal, p.light, 0.10), 0.60, 44, 0, 0.35);
add('chair', mix(p.dark, p.light, 0.10), 0.22, 20, 0, 0.55);
add('obstLight', p.warn, 0.20, 20, 1.05, 0.35);
add('spinner', p.day ? [0.84, 0.87, 0.90] : p.light, 0.90, 56, 0.02, 0.20);
add('blueBelt', p.belt || p.accent, 0.55, 48, 0.04, 0.4);
return m;
}
function ensureShopMat(mats,name,p){
const key = 'air_' + name;
if(!mats[key]){
const src=MATERIALS[name]||{};
let color=(src.color||[0.7,0.7,0.7]).slice(0,3);
if(p&&p.day){
const dayMap={
radome:[0.92,0.937,0.953],forward:[0.94,0.954,0.968],skin:[0.949,0.961,0.973],
tailcone:[0.91,0.93,0.947],fairing:[0.90,0.92,0.94],wing:[0.90,0.92,0.94],
fin:[0.92,0.94,0.955],hstab:[0.91,0.93,0.947],nacelle:[0.72,0.76,0.80],spinner:[0.84,0.87,0.90],
gear:[0.48,0.53,0.58],rubber:[0.13,0.16,0.19],jig:[0.55,0.61,0.67],
steel:[0.78,0.82,0.86],glass:[0.13,0.25,0.35],seam:[0.42,0.49,0.55],
dark:[0.17,0.21,0.24],crew:[0.31,0.42,0.53],vest:[0.84,0.52,0.20],
helmet:[0.88,0.78,0.36],skinTone:[0.80,0.67,0.55],red:[0.68,0.28,0.22],
wood:[0.57,0.44,0.30],paper:[0.97,0.96,0.92]
};
if(p.primer){
const greenMap={
radome:[0.158,0.43,0.462],forward:[0.166,0.445,0.484],skin:[0.162,0.44,0.478],
tailcone:[0.135,0.385,0.423],fairing:[0.153,0.412,0.451],wing:[0.171,0.451,0.49],
fin:[0.166,0.44,0.478],hstab:[0.162,0.435,0.473],nacelle:[0.126,0.363,0.401],
gear:[0.34,0.38,0.41],rubber:[0.18,0.20,0.22],seam:[0.144,0.363,0.396]
};
color=(greenMap[name]||mix([0.067,0.314,0.353],color,0.15)).slice();
}else color=(dayMap[name]||mix(color,[0.93,0.95,0.97],0.35)).slice();
}
mats[key]={
color,
spec:src.spec!=null?src.spec:0.2,
shine:src.shine!=null?src.shine:16,
emissive:src.emissive||0,
roughness:0.35
};
}
return key;
}
function tools(p){
const parts=[],pools=[],shadows=[],shafts=[],glows=[];
return{
parts,pools,shadows,shafts,glows,
box: function (pos, size, matName, rot) { parts.push({ kind: 'box', pos, size, mat: matName, rot }); },
beam: function (a, b, w, matName, h) { parts.push({ kind: 'beam', a, b, w, mat: matName, h }); },
cyl:function(pos,radius,length,axis,matName,extra){
parts.push(Object.assign({ kind: 'cyl', pos, radius, length, axis, mat: matName, sides: 14 }, extra || {}));
},
slab: function (corners, dir, thick, matName) { parts.push({ kind: 'slab', corners, dir, thick, mat: matName }); },
pool:function(pos,size,color,alpha){pools.push({pos,size,color,alpha:p.day?alpha*0.32:alpha});},
shadow:function(pos,size,alpha){shadows.push({pos,size,color:scale(p.groundDark,p.day?0.42:0.55),alpha});},
shaft:function(top,topSize,bottom,bottomSize,color,alpha){
shafts.push({top,topSize,bottom,bottomSize,color,alpha:p.day?alpha*0.45:alpha});
},
glow:function(pos,color,size,alpha){glows.push({pos,color,size,alpha});}
};
}
function makeLights(p,keyDir,fillDir,rimDir,ki,fi,ri,hi,fogCol,near,far){
const day=!!p.day;
const sunDir=[-0.55,0.78,-0.30]; // 左上偏后硬光
const fillColor=day?mix(p.skyBottom,p.accentSky,0.35):p.warm;
const rimColor=day?mix(p.accentSky,p.light,0.35):p.light;
const keyCol=day?mix(p.light,[1,1,1],0.15):p.light;
return{
key:{dir:day?sunDir:keyDir,color:keyCol,intensity:day?1.15:ki},
fill:{dir:fillDir,color:fillColor,intensity:fi*(day?0.28:1)},
rim:{dir:rimDir,color:rimColor,intensity:ri*(day?0.32:1)},
hemi:{sky:day?mix(p.skyBottom,p.accentSky,0.4):mix(p.skyBottom,p.light,0.35),ground:day?p.ground:p.groundDark,intensity:day?Math.max(0.30,hi*1.25):hi},
fog:{color:day?p.fog:fogCol,near:day?near*1.25:near,far:day?far*1.95:far}
};
}
function makeDust(p,count,spread,size,alpha){
return{dust:{count,spread,size,drift:0.02,color:p.light,alpha}};
}
const AIRFRAME_INFO={};
export function airframeMetrics(kind){
const k = kind === 'p19' ? 'p19' : 'p7';
if(AIRFRAME_INFO[k])return AIRFRAME_INFO[k];
const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
const wmn=[1e9,1e9,1e9],wmx=[-1e9,-1e9,-1e9];
const tmn=[1e9,1e9,1e9],tmx=[-1e9,-1e9,-1e9];
const prof=AIRFRAME_PROFILE;
buildAirframeParts(k).forEach((part)=>{
const n=partFloats(part),out=new Float32Array(n);
emitPart(out,0,part,SHOP_SCENE.materials);
for(let i=0;i<n;i+=12){
const x=out[i],y=out[i+1],z=out[i+2];
mn[0]=Math.min(mn[0],x);mn[1]=Math.min(mn[1],y);mn[2]=Math.min(mn[2],z);
mx[0]=Math.max(mx[0],x);mx[1]=Math.max(mx[1],y);mx[2]=Math.max(mx[2],z);
if (part.id.indexOf('wing') === 0) { wmn[2] = Math.min(wmn[2], z); wmx[2] = Math.max(wmx[2], z); }
if (part.id.indexOf('hstab') === 0) { tmn[0] = Math.min(tmn[0], x); tmx[0] = Math.max(tmx[0], x); }
}
});
const fuselageLength=mx[0]-mn[0];
const wingspan=wmx[2]-wmn[2];
const wingspanLengthRatio=wingspan / fuselageLength;
const wingTipSymmetry=Math.abs((wmx[2]+wmn[2]) / 2) / (wingspan / 2);
const tailZoneMinX=mn[0],tailZoneMaxX=mn[0]+0.15*fuselageLength;
const hstabInTail15=tmx[0]<=tailZoneMaxX+0.001&&tmn[0]>=tailZoneMinX-0.001;
const lengthDiameterRatio=prof.length / prof.maxDiameter;
const pass=wingspanLengthRatio>=1.02&&wingspanLengthRatio<=1.12&&wingTipSymmetry<0.02&&hstabInTail15&&lengthDiameterRatio>=7.6&&lengthDiameterRatio<=8.2;
AIRFRAME_INFO[k]={kind:k,fuselageLength:+fuselageLength.toFixed(3),maxDiameter:prof.maxDiameter,lengthDiameterRatio:+lengthDiameterRatio.toFixed(2),wingspan:+wingspan.toFixed(3),wingspanLengthRatio:+wingspanLengthRatio.toFixed(4),wingTipSymmetry:+wingTipSymmetry.toFixed(4),tailZoneMinX:+tailZoneMinX.toFixed(3),tailZoneMaxX:+tailZoneMaxX.toFixed(3),hstabMinX:+tmn[0].toFixed(3),hstabMaxX:+tmx[0].toFixed(3),hstabInTail15,pass};
return AIRFRAME_INFO[k];
}
function buildAirframe(T,mats,xf,p,kind){
const k = kind === 'p19' ? 'p19' : 'p7';
buildAirframeParts(k).forEach((part)=>{
const matName=ensureShopMat(mats,part.mat,p);
const np = Object.assign({}, part, { id: 'air-' + part.id, mat: matName, xf: xf });
delete np.anim;delete np.anims;delete np.tag;
T.parts.push(np);
});
if(p&&p.day&&p.primer){
const R=AIRFRAME_PROFILE.radius,CY=AIRFRAME_PROFILE.centerY;
const wp = (id, pos, size, mat) => T.parts.push({ id: id, kind: 'box', pos: pos, size: size, mat: mat, xf: xf });
[-1,1].forEach((side)=>{
wp('air-mark-blk-' + side, [1.05, CY + 0.05, side * (R + 0.012)], [0.52, 0.20, 0.02], 'paper');
wp('air-mark-blk2-' + side, [-2.6, CY + 0.05, side * (R + 0.012)], [0.36, 0.16, 0.02], 'paper');
wp('air-chock-main-' + side, [0.35, 0.16, side * 1.46], [0.5, 0.26, 0.18], 'hazard');
wp('air-chock-nose-' + side, [3.75, 0.16, side * 0.48], [0.42, 0.26, 0.18], 'hazard');
});
wp('air-ladder-platform', [-0.2, 1.18, 3.15], [0.78, 0.08, 1.0], 'paper');
for (let i = 0; i < 3; i++) wp('air-ladder-step-' + i, [-0.2, 0.28 + i * 0.30, 3.25], [0.62, 0.07, 0.26], 'paper');
}
if(p&&p.day&&!p.primer){
const P=AIRFRAME_PROFILE,R=P.radius,CY=P.centerY;
const rs=(x)=>{
if(x>=2.56){const a=[[2.56,R],[3.30,0.738],[4.05,0.635],[4.68,0.485],[5.14,0.32],[5.34,0.23]];if(x<=2.56)return R;if(x>=5.34)return 0.23;for(let i=0;i<a.length-1;i++){if(x<=a[i+1][0]&&x>=a[i][0]){const t=(x-a[i][0]) / (a[i+1][0]-a[i][0]);return a[i][1]+(a[i+1][1]-a[i][1])*t;}}return 0.23;}
if(x>=-2.45)return R;
const a=[[-2.45,R],[-2.85,0.737],[-3.45,0.67],[-4.30,0.536],[-5.10,0.371],[-5.75,0.196]];
for(let i=0;i<a.length-1;i++){if(x>=a[i+1][0]&&x<=a[i][0]){const t=(a[i][0]-x) / (a[i][0]-a[i+1][0]);return a[i][1]+(a[i+1][1]-a[i][1])*t;}}
return 0.196;
};
const x0=P.noseX-(P.noseX-P.tailX)*0.85,x1=P.noseX-(P.noseX-P.tailX)*0.30;
for (let i = 0; i < 10; i++) { const xa = x0 + (x1 - x0) * i / 10, xb = x0 + (x1 - x0) * (i + 1) / 10, xm = (xa + xb) / 2, rr = rs(xm) + 0.01; T.parts.push({ id: 'air-belt-r-' + i, kind: 'box', pos: [xm, CY, rr], size: [Math.abs(xb - xa) + 0.02, P.beltWidth, 0.024], mat: 'blueBelt', xf: xf }); T.parts.push({ id: 'air-belt-l-' + i, kind: 'box', pos: [xm, CY, -rr], size: [Math.abs(xb - xa) + 0.02, P.beltWidth, 0.024], mat: 'blueBelt', xf: xf }); }
}
}
function addChair(T,mats,x,z,p){
const cm = ensureShopMat(mats, 'chair', p);
const dm = ensureShopMat(mats, 'dark', p);
T.box([x,0.48,z+0.02],[0.62,0.10,0.56],cm);
T.box([x,0.80,z+0.34],[0.62,0.60,0.10],cm);
T.box([x-0.37,0.72,z+0.02],[0.08,0.08,0.48],cm);
T.box([x+0.37,0.72,z+0.02],[0.08,0.08,0.48],cm);
T.box([x-0.37,0.58,z+0.18],[0.06,0.28,0.06],dm);
T.box([x+0.37,0.58,z+0.18],[0.06,0.28,0.06],dm);
[[-0.26,-0.2],[0.26,-0.2],[-0.26,0.24],[0.26,0.24]].forEach((q)=>{
T.box([x+q[0],0.22,z+q[1]],[0.07,0.44,0.07],dm);
});
}
function addPerson(T,mats,tag,x,z,accent,mode,p){
const list = shopPerson(tag, x, z, accent || 'crew');
const bodyM = ensureShopMat(mats, accent || 'crew', p);
const darkM = ensureShopMat(mats, 'dark', p);
if (mode === 'seated') addChair(T, mats, x, z, p);
list.forEach((part)=>{
const isHelmet = part.id.indexOf('helmet') >= 0;
if (mode === 'seated' && !/torso|arm|head|helmet/.test(part.id)) return;
const np = Object.assign({}, part, { id: 'board-' + part.id });
np.mat = ensureShopMat(mats, mode === 'seated' && isHelmet ? 'dark' : part.mat, p);
if (mode === 'seated') np.pos = [part.pos[0], part.pos[1] - 0.22, part.pos[2]];
T.parts.push(np);
});
if (mode === 'seated') {
const inward=x>0?-1:1;
T.box([x,0.56,z+0.02],[0.40,0.18,0.34],bodyM);
T.box([x+inward*0.34,0.56,z+0.02],[0.56,0.16,0.18],bodyM);
T.box([x+inward*0.58,0.29,z+0.02],[0.16,0.42,0.16],bodyM);
T.box([x+inward*0.58,0.06,z-0.05],[0.18,0.12,0.28],darkM);
}
}
export const YARD_PLANT = { wall: '#C9CCC9', roof: '#9BA0A0', seam: '#B5B9B7', lintel: '#3A464C', interior: '#38464C', truss: '#55656C', length: 700, height: 32, depth: 56, doors: 5, doorWidth: 62, doorHeight: 22.6, doorPitch: 72, doorStart: -144, lintelHeight: 2.8, beltHeight: 1.8, roofThickness: 4.2, parapet: 1.2, xMin: -350, xMax: 350, zFront: -110, eaveOverhang: 6, interiorDepth: 0.78, trussFrames: 3, lightStrips: 4 };
function applyPlantMats(m){
const M=(h,spec,shine,r)=>({color:hex(h),spec:spec,shine:shine,emissive:0,roughness:r});
m.wall = M('#C9CCC9', 0.14, 12, 0.7); m.roofFlat = M('#9BA0A0', 0.12, 10, 0.7); m.parapet = M('#8B9292', 0.12, 10, 0.7);
m.wallSeam = M('#B5B9B7', 0.1, 8, 0.8); m.lintel = M('#3A464C', 0.2, 18, 0.6); m.plantInterior = M('#38464C', 0.1, 10, 0.85); m.plantTruss = M('#56666D', 0.25, 18, 0.5);
m.ground={color:[0.55,0.52,0.47],spec:0.05,shine:8,emissive:0,roughness:0.8};
m.groundDark={color:[0.42,0.40,0.36],spec:0.04,shine:6,emissive:0,roughness:0.85};
m.concrete={color:[0.60,0.57,0.52],spec:0.05,shine:8,emissive:0,roughness:0.78};
m.paint={color:[0.86,0.86,0.84],spec:0.08,shine:10,emissive:0,roughness:0.7};
m.hazard={color:[0.82,0.64,0.18],spec:0.1,shine:10,emissive:0,roughness:0.65};
m.yardWallLower = M('#7F8D90', 0.12, 10, 0.75);
m.yardBack = M('#4A585D', 0.08, 8, 0.85);
m.yardSide = M('#6B787C', 0.12, 10, 0.78);
m.yardTruss = M('#333F44', 0.22, 16, 0.55);
m.yardFloor={color:[0.705,0.675,0.625],spec:0.06,shine:8,emissive:0,roughness:0.8};
m.yardFloorDeep={color:[0.24,0.23,0.21],spec:0.04,shine:6,emissive:0,roughness:0.85};
m.yardLight={color:[1.0,0.97,0.88],spec:0.18,shine:20,emissive:1.05,roughness:0.35};
}
function addFlatPlant(T,p,opt){
const o=opt||{},P=YARD_PLANT,cx=o.cx!=null?o.cx:0,zFront=o.zFront!=null?o.zFront:P.zFront;
const W=o.W||P.length,H=o.H||P.height,D=o.D||P.depth,doors=o.doors!=null?o.doors:P.doors;
const dw=o.dw||P.doorWidth,dh=o.dh||P.doorHeight,zc=zFront-D / 2;
const add = (id, pos, size, mat) => T.parts.push({ id: id, kind: 'box', pos: pos, size: size, mat: mat });
add('plant-wall', [cx, H / 2, zc], [W, H, D], 'wall');
add('flat-roof', [cx, H + 0.35, zc], [W + 6, 0.7, D + 4], 'roofFlat');
add('parapet-front', [cx, H + 0.85, zFront + 1.4], [W + 6, 1.0, 0.5], 'parapet');
add('parapet-back', [cx, H + 0.85, zFront - D - 1.4], [W + 6, 1.0, 0.5], 'parapet');
let si=0;
for (let x = -W / 2 + 3; x < W / 2; x += 3.5) add('plant-seam-' + (si++), [cx + x, H / 2, zFront + 0.03], [0.11, H - 0.6, 0.12], 'wallSeam');
add('gate-lintel', [cx, dh + 1.0, zFront + 0.62], [W + 2, 2.0, 1.0], 'lintel');
const pitch=doors>1?64:0,start=cx-(doors-1)*pitch / 2;
for(let i=0;i<doors;i+=1){
const dx=start+i*pitch;
add('gate-door-' + i, [dx, dh / 2, zFront + 0.22], [dw, dh, 0.35], 'plantInterior');
add('gate-jamb-l-' + i, [dx - dw / 2 - 0.35, dh / 2, zFront + 0.45], [0.7, dh, 0.6], 'lintel');
add('gate-jamb-r-' + i, [dx + dw / 2 + 0.35, dh / 2, zFront + 0.45], [0.7, dh, 0.6], 'lintel');
add('gate-truss-h-' + i, [dx, dh * 0.72, zFront + 0.48], [dw * 0.86, 0.35, 0.12], 'plantTruss');
add('gate-truss-v-' + i, [dx, dh * 0.48, zFront + 0.48], [0.35, dh * 0.7, 0.12], 'plantTruss');
for (let k = -2; k <= 2; k += 1) add('gate-light-' + i + '-' + k, [dx + k * dw * 0.17, dh * 0.82, zFront + 0.53], [3.0, 0.5, 0.2], 'light');
add('gate-inner-body-' + i, [dx, 5.2, zFront + 0.55], [dw * 0.46, 1.7, 0.22], 'plantTruss');
add('gate-inner-wing-' + i, [dx, 4.9, zFront + 0.58], [dw * 0.16, 0.35, 1.4], 'plantTruss');
}
for (let k = 0; k < 4; k += 1) add('roof-vent-' + k, [cx - 110 + k * 74, H + 1.25, zFront - D * 0.55], [7.5, 1.0, 4.5], 'metalDark');
}
function addYardFactory(T,p,opt){
const o=opt||{},P=YARD_PLANT,cx=o.cx||0,zFront=o.zFront!=null?o.zFront:P.zFront;
const W=P.length,H=P.height,D=P.depth,doors=P.doors,dw=P.doorWidth,dh=P.doorHeight,pitch=P.doorPitch,start=P.doorStart;
const splitY=dh+1.8,zc=zFront-D/2;
const add=(id,pos,size,mat)=>T.parts.push({id:id,kind:'box',pos:pos,size:size,mat:mat});
add('plant-wall',[cx,(splitY+H)/2,zc],[W,H-splitY,D],'wall');
add('flat-roof',[cx,H+P.roofThickness/2,zc],[W+12,P.roofThickness,D+12],'roofFlat');
add('roof-upper',[cx,H+P.roofThickness+0.7,zc-D*0.12],[W*0.84,1.4,D*0.5],'roofFlat');
add('parapet-front',[cx,H+P.roofThickness+1.45,zFront+2.8],[W+12,1.2,1.4],'parapet');
add('parapet-back',[cx,H+P.roofThickness+1.45,zFront-D-2.8],[W+12,1.2,1.4],'parapet');
let si=0;
for(let x=-W/2+4;x<W/2;x+=7)add('plant-seam-'+(si++),[cx+x,(splitY+H)/2,zFront+0.04],[0.18,H-splitY-0.5,0.14],'wallSeam');
add('plant-upper-line',[cx,splitY+(H-splitY)*0.52,zFront+0.05],[W,0.24,0.12],'wallSeam');
add('gate-lintel',[cx,splitY,zFront+0.4],[W+6,P.beltHeight,1.5],'lintel');
add('plant-belt-lip',[cx,splitY-P.beltHeight/2-0.28,zFront+0.45],[W+6,0.55,1.2],'lintel');
const dLeft=start-dw/2,dRight=start+(doors-1)*pitch+dw/2;
const ml=Math.max(1,dLeft-(cx-W/2)),mr=Math.max(1,(cx+W/2)-dRight);
add('plant-lower-left',[cx-W/2+ml/2,splitY/2,zFront-D*0.5],[ml,splitY,D],'yardWallLower');
add('plant-lower-right',[dRight+mr/2,splitY/2,zFront-D*0.5],[mr,splitY,D],'yardWallLower');
for(let i=0;i<doors-1;i+=1){const L=start+i*pitch+dw/2,R=start+(i+1)*pitch-dw/2;add('plant-pier-'+i,[(L+R)/2,splitY/2,zFront-D*0.5],[R-L,splitY,D],'yardWallLower');}
for(let i=0;i<doors;i+=1){
const dx=start+i*pitch,zBack=zFront-D*P.interiorDepth;
add('gate-transom-'+i,[dx,(dh+splitY)/2,zFront+0.35],[dw,splitY-dh,1.0],'lintel');
add('gate-jamb-l-'+i,[dx-dw/2-0.55,dh/2,zFront+0.55],[1.0,dh,1.1],'lintel');
add('gate-jamb-r-'+i,[dx+dw/2+0.55,dh/2,zFront+0.55],[1.0,dh,1.1],'lintel');
add('gate-door-'+i,[dx,dh/2,zBack],[dw-4,dh-1.2,0.45],'yardBack');
add('gate-inner-side-l-'+i,[dx-dw/2+1.4,dh/2,(zFront-1+zBack)/2],[0.9,dh,Math.abs(zFront-1-zBack)],'yardSide');
add('gate-inner-side-r-'+i,[dx+dw/2-1.4,dh/2,(zFront-1+zBack)/2],[0.9,dh,Math.abs(zFront-1-zBack)],'yardSide');
const innerDepth=(zFront-0.6)-zBack,frontLen=innerDepth*0.55,backLen=innerDepth-frontLen;
add('gate-floor-front-'+i,[dx,0.08,zFront-0.6-frontLen/2],[dw-3.4,0.16,frontLen],'yardFloor');
add('gate-floor-deep-'+i,[dx,0.08,zFront-0.6-frontLen-backLen/2],[dw-3.4,0.16,backLen],'yardFloorDeep');
for(let j=0;j<P.trussFrames;j+=1){
const zt=zFront-8-j*13;
add('gate-truss-col-l-'+i+'-'+j,[dx-dw*0.31,dh*0.5-0.4,zt],[0.75,dh-2.2,0.65],'yardTruss');
add('gate-truss-col-r-'+i+'-'+j,[dx+dw*0.31,dh*0.5-0.4,zt],[0.75,dh-2.2,0.65],'yardTruss');
add('gate-truss-beam-'+i+'-'+j,[dx,dh-1.75,zt],[dw*0.64,0.55,0.65],'yardTruss');
}
for(let k=0;k<P.lightStrips;k+=1){
const zl=zFront-5-k*10;
add('gate-light-strip-'+i+'-'+k,[dx,dh-1.35,zl],[dw*0.64,0.24,0.4],'yardLight');
}
}
for(let k=0;k<4;k+=1)add('roof-vent-'+k,[cx-180+k*120,H+P.roofThickness+1.95,zFront-D*0.45],[10,1.3,5],'metalDark');
}
function P_doors(){return YARD_PLANT.doors;}
export function buildYard(p){
const T=tools(p),m=buildMaterials(p);
applyPlantMats(m);
m.concrete={color:[0.635,0.607,0.559],spec:0.05,shine:8,emissive:0,roughness:0.78};
T.box([0, -0.5, -70], [520, 1.0, 420], 'ground');
T.box([0, 0.02, -40], [360, 0.04, 260], 'concrete');
addYardFactory(T,p,{cx:0,zFront:YARD_PLANT.zFront});
for (let i = 0; i < 11; i += 1) T.box([-225 + i * 42, 0.052, -86], [0.22, 0.025, 24], 'groundDark');
T.box([-17, 0.055, -77], [420, 0.03, 1.1], 'hazard');
T.box([-17, 0.055, -73], [420, 0.03, 0.35], 'paint');
const afXf=p.day?{scale:2.3,rot:[0,82,0],pos:[-145.9,0.04,-105.8]}:{scale:0.44,rot:[0,-25,0],pos:[-5.9,0.02,5.2]};
const py=p.day?Object.assign({},p,{primer:true}):p;
buildAirframe(T, m, afXf, py, 'p19');
if(p.day&&m.air_wing){
[1,-1].forEach(function(side){
const tag = side === 1 ? 'r' : 'l';
const R=AIRFRAME_PROFILE.radius,CY=AIRFRAME_PROFILE.centerY;
T.parts.push({ id: 'wing-root-fairing-' + tag, kind: 'box', pos: [0.45, CY - 0.10, side * (R + 0.42)], size: [2.9, 0.52, 1.15], mat: 'air_wing', xf: afXf });
T.parts.push({ id: 'wing-root-fillet-' + tag, kind: 'box', pos: [0.95, CY + 0.02, side * (R + 0.78)], size: [1.5, 0.30, 0.78], mat: 'air_wing', xf: afXf });
});
}
const soft=(pos,size,a)=>T.shadows.push({pos:pos,size:size,color:[0.22,0.21,0.19],alpha:a});
soft([-145.9,0.07,-99],[42,32],0.32);
soft([-145.9,0.065,-116],[18,10],0.22);
const sky={top:p.skyTop,bottom:p.skyBottom,haze:p.haze,horizon:0.44};
const fogCol=p.day?p.fog:mix(p.skyBottom,p.haze,0.55);
const lights=makeLights(p,[-0.55,0.78,-0.30],[0.78,0.28,0.50],[-0.15,0.45,-0.88],1.0,0.26,0.22,0.16,fogCol,60,320);
lights.key.intensity=0.82;lights.fill.intensity=0.34;lights.rim.intensity=0.24;lights.hemi.intensity=0.44;
lights.hemi.sky=mix(p.skyTop,p.skyBottom,0.5);lights.hemi.ground=[0.58,0.66,0.70];
lights.fog.color=mix(p.fog,p.skyBottom,0.2);lights.fog.near=60;lights.fog.far=900;
return { id: 'yard', title: '厂区', camera: { pos: [-22, 14, 135], target: [-22, 11, -110], fov: 36, parallax: 0 }, lights, sky, airframe: airframeMetrics('p19'), subjectBoxes: [{ name: 'aircraft', min: [-162.6, 0, -122.6], max: [-128.9, 12.6, -90.6] }],
yardInfo:{doorCount:P_doors(),doorWidth:YARD_PLANT.doorWidth,doorHeight:YARD_PLANT.doorHeight,height:YARD_PLANT.height,roofThickness:YARD_PLANT.roofThickness,doorStart:YARD_PLANT.doorStart,doorPitch:YARD_PLANT.doorPitch,trussFrames:YARD_PLANT.trussFrames,lightStrips:YARD_PLANT.lightStrips,wingRootFairings:p.day?2:0,aircraftXf:afXf,wingRootLocal:[1.55,2.15,0.8],wingTipLocal:[0.2,2.6,6.55],noseLocal:[5.9,2.15,0],tailLocal:[-5.75,2.15,0],doorPlaneZ:YARD_PLANT.zFront},materials:m,parts:T.parts,shafts:[],pools:T.pools,shadows:T.shadows,glows:T.glows,particles:makeDust(p,14,[30,10,24],1.5,0.08),annotations:[],minChannel:0.165};
}
function buildNotebook(p){
const m=buildMaterials(p),T=tools(p);
T.box([0, -0.9, 0], [130, 0.2, 130], 'ground');
T.box([0, 2.8, -7.0], [60, 7.2, 0.4], 'wall');
T.box([0, -0.64, -6.74], [60, 0.32, 0.16], 'metalDark');
T.box([-0.2, -0.16, 2.8], [28, 0.32, 17.2], 'desk');
T.box([-0.2, -0.48, 2.8], [26.4, 0.60, 16.0], 'groundDark');
T.shadow([-0.2,-0.78,2.4],[42,26],0.42);
T.box([-0.5, 0.025, 0.6], [13.2, 0.05, 8.6], 'groundDark');
T.shadow([-0.5,0.06,0.55],[10.8,7.1],0.32);
T.box([-0.5, 0.07, 0.55], [10.0, 0.035, 6.4], 'paper');
for (let i = 0; i < 7; i += 1) T.box([-4.8 + i * 1.45, 0.092, 0.55], [0.03, 0.01, 5.7], 'line');
for (let i = 0; i < 5; i += 1) T.box([-0.5, 0.092, -2.1 + i * 1.35], [9.5, 0.01, 0.03], 'line');
T.beam([1.25, 0.098, 0.60], [4.55, 0.098, 0.60], 0.04, 'line');
T.beam([1.45, 0.098, 0.42], [4.35, 0.098, 0.42], 0.025, 'line');
T.beam([1.45, 0.098, 0.78], [4.35, 0.098, 0.78], 0.025, 'line');
T.beam([3.15, 0.098, 0.42], [2.65, 0.098, -0.55], 0.03, 'line');
T.beam([2.80, 0.098, 0.42], [2.35, 0.098, -0.55], 0.03, 'line');
T.beam([3.15, 0.098, 0.78], [2.65, 0.098, 1.75], 0.03, 'line');
T.beam([2.80, 0.098, 0.78], [2.35, 0.098, 1.75], 0.03, 'line');
T.beam([1.55, 0.098, 0.60], [1.10, 0.098, 0.05], 0.028, 'line');
T.beam([1.55, 0.098, 0.60], [1.10, 0.098, 1.15], 0.028, 'line');
const lx=-1.45,lz=0.35;
T.shadow([lx,0.065,lz-0.1],[4.0,3.0],0.46);
T.box([lx, 0.20, lz], [3.3, 0.20, 2.2], 'laptop');
T.box([lx, 0.315, lz], [3.08, 0.03, 1.96], 'metalDark');
for(let r=0;r<5;r+=1){
for (let c = 0; c < 8; c += 1) T.box([lx - 1.28 + c * 0.35, 0.345, lz - 0.66 + r * 0.21], [0.26, 0.035, 0.15], 'keycap');
}
T.box([lx, 0.345, lz + 0.74], [0.95, 0.025, 0.5], 'metal');
T.cyl([lx, 0.32, lz - 0.88], 0.09, 2.95, 'x', 'metalDark');
T.slab([[lx - 1.38, 0.32, lz - 0.90], [lx + 1.38, 0.32, lz - 0.90], [lx + 1.38, 2.32, lz - 1.50], [lx - 1.38, 0.32 + 2.0, lz - 1.50]], [0, 0, -1], 0.12, 'laptop');
const sx0=lx-1.25,sx1=lx+1.25,sy0=0.48,sy1=2.16;
const zOf=(y)=>lz-0.90-((y-0.32) / 2.0)*0.60+0.05;
const sp=(u,v)=>[sx0+(sx1-sx0)*u,sy0+(sy1-sy0)*v,zOf(sy0+(sy1-sy0)*v)];
T.slab([sp(0, 0), sp(1, 0), sp(1, 1), sp(0, 1)], [0, 0, 1], 0.02, 'screen');
for (let i = 0; i <= 6; i += 1) T.beam(sp(0.04, 0.12 + i * 0.12), sp(0.96, 0.12 + i * 0.12), 0.02, 'screenGrid');
for (let i = 0; i <= 7; i += 1) T.beam(sp(0.08 + i * 0.12, 0.05), sp(0.08 + i * 0.12, 0.95), 0.018, 'screenGrid');
T.beam(sp(0.04, 0.92), sp(0.96, 0.92), 0.04, 'screenGrid');
const cells=[[0,4],[2,2],[4,4],[5,1],[6,3],[7,2],[3,5],[6,5],[1,1],[4,2],[5,4],[2,5]];
cells.forEach((cell,idx)=>{
const u0=0.085+cell[0]*0.12+0.01,u1=u0+0.09;
const v0=0.12+cell[1]*0.12+0.014,v1=v0+0.09;
T.slab([sp(u0, v0), sp(u1, v0), sp(u1, v1), sp(u0, v1)], [0, 0, 1], 0.012, idx % 3 === 0 ? 'screenCell2' : 'screenCell');
});
T.pool([lx,0.095,lz+0.95],[3.8,2.4],mix(p.light,p.accent,0.35),0.13);
const pdir=[Math.cos(0.85),0,-Math.sin(0.85)];
const pc=[3.0,0.14,2.05];
T.cyl(pc, 0.075, 2.35, 'x', 'accent', { rot: [0, 0.85, 0] });
T.cyl([pc[0] + pdir[0] * 1.33, 0.14, pc[2] + pdir[2] * 1.33], 0.075, 0.34, 'x', 'dark', { rot: [0, 0.85, 0], radius2: 0.006 });
T.cyl([pc[0] - pdir[0] * 1.25, 0.14, pc[2] - pdir[2] * 1.25], 0.082, 0.16, 'x', 'rubber', { rot: [0, 0.85, 0] });
T.box([3.3, 0.09, 3.15], [2.8, 0.03, 1.7], 'paper', [0, 12, 0]);
T.box([2.2, 0.095, 3.4], [2.7, 0.025, 0.22], 'metalDark');
T.box([-4.45, 0.09, -1.95], [1.8, 0.025, 1.25], 'paper', [0, 10, 0]);
T.box([-4.4, 0.106, -1.9], [0.42, 0.012, 0.15], 'accent', [0, 10, 0]);
T.cyl([-4.0, 0.38, 2.6], 0.24, 0.48, 'y', 'mug');
T.cyl([3.95, 0.09, -1.55], 0.46, 0.16, 'y', 'metalDark');
T.cyl([3.95, 0.02, -1.55], 0.56, 0.05, 'y', 'metalDark');
T.shadow([3.95,0.065,-1.55],[1.8,1.7],0.4);
T.beam([3.88, 0.16, -1.52], [3.78, 1.74, -1.25], 0.10, 'metal');
T.cyl([3.78, 1.74, -1.25], 0.13, 0.34, 'z', 'metalDark');
T.beam([3.78, 1.74, -1.25], [2.35, 2.16, -0.15], 0.085, 'metal');
T.cyl([2.35, 2.16, -0.15], 0.11, 0.28, 'z', 'metalDark');
T.cyl([2.05, 1.94, 0.0], 0.66, 0.50, 'y', 'metalDark', { radius2: 0.16, rot: [0.28, 0, 0.38] });
T.cyl([1.94, 1.70, 0.08], 0.16, 0.20, 'y', 'warmLight', { rot: [0.28, 0, 0.38] });
T.glow([1.94,1.66,0.08],p.glowWarm,24,0.58);
T.pool([1.55,0.095,0.65],[5.2,4.0],p.warm,0.45);
T.pool([1.65,0.098,0.68],[2.6,2.0],p.warm,0.32);
T.shaft([1.94,1.64,0.08],[1.1,0.8],[1.55,0.095,0.65],[4.4,3.2],p.warm,0.12);
const lights=makeLights(p,[-0.38,0.80,0.50],[0.82,0.42,-0.30],[-0.10,0.50,-0.90],1.05,0.68,0.32,0.14,p.interior,10,42);
return { id: 'notebook', title: '老周的笔记本', camera: { pos: [3.78, 12.7, 11.2], target: [-0.25, 0.7, 0.35], fov: 36, parallax: 0 }, lights, subjectBoxes: [{ name: 'laptop', min: [-3.1, 0.05, -1.15], max: [0.2, 2.35, 1.45] }, { name: 'blueprint', min: [-5.5, 0.04, -2.65], max: [4.5, 0.12, 3.75] }, { name: 'lampShade', min: [1.35, 1.65, -0.75], max: [2.75, 2.35, 0.75] }], materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, glows: T.glows, particles: makeDust(p, 14, [16, 4, 12], 1.2, 0.10), annotations: [] };
}
function buildBoard(p){
const m=buildMaterials(p),T=tools(p);
T.box([0, -0.12, -0.5], [26, 0.24, 26], 'ground');
T.box([-12.75, 3.0, -0.5], [0.5, 6.0, 26], 'wall');
T.box([12.75, 3.0, -0.5], [0.5, 6.0, 26], 'wall');
T.box([-12.5, 0.06, -0.5], [0.16, 0.36, 25], 'metalDark');
T.box([12.5, 0.06, -0.5], [0.16, 0.36, 25], 'metalDark');
T.box([0, 3.0, -6.35], [25.2, 6.0, 0.4], 'wall');
T.box([0, 5.95, -1.5], [26, 0.24, 22], 'groundDark');
for (let i = 0; i < 9; i += 1) T.box([-12 + i * 3, 3.0, -6.10], [0.20, 5.85, 0.22], 'metalDark');
T.box([0, 5.48, -6.12], [25.5, 0.18, 0.22], 'metalDark');
for (let i = 0; i < 5; i += 1) T.box([-10 + i * 5, 0.025, -1.5], [0.05, 0.02, 19], 'dark');
T.box([0, 3.35, -6.06], [8.4, 3.95, 0.22], 'metalDark');
T.box([0, 3.35, -5.92], [7.9, 3.45, 0.06], 'screenBright');
const sz=-5.875;
T.box([0, 2.0, sz], [7.2, 0.05, 0.04], 'screenInk');
T.box([-3.6, 3.42, sz], [0.05, 2.84, 0.04], 'screenInk');
for (let i = 1; i < 4; i += 1) T.box([0, 2.0 + i * 0.72, sz], [7.0, 0.025, 0.03], 'screenInk');
const curve=[[-3.35,2.22],[-2.55,2.28],[-1.75,2.5],[-0.85,2.88],[0.05,3.35],[0.95,3.82],[1.85,4.22],[2.75,4.43],[3.35,4.5]];
for (let i = 0; i < curve.length - 1; i += 1) T.beam([curve[i][0], curve[i][1], sz + 0.02], [curve[i + 1][0], curve[i + 1][1], sz + 0.02], 0.12, 'screenInk');
curve.forEach((pt, i) => { if (i % 2 === 0) T.box([pt[0], pt[1], sz + 0.05], [0.24, 0.24, 0.05], i % 4 === 0 ? 'warmLight' : 'accent'); });
T.box([-2.9, 4.82, sz], [1.8, 0.12, 0.04], 'screenInk');
T.box([2.2, 4.6, sz], [2.0, 0.12, 0.04], 'screenInk');
T.box([0, 0.98, 0.15], [3.4, 0.24, 6.4], 'table');
T.beam([-1.63, 1.12, -3.0], [-1.63, 1.12, 3.3], 0.07, 'metal');
T.beam([1.63, 1.12, -3.0], [1.63, 1.12, 3.3], 0.07, 'metal');
T.beam([-1.63, 1.12, 3.3], [1.63, 1.12, 3.3], 0.07, 'metal');
T.beam([-1.63, 1.12, -3.0], [1.63, 1.12, -3.0], 0.07, 'metal');
[[-1.35, -2.7], [1.35, -2.7], [-1.35, 3.0], [1.35, 3.0]].forEach((lg) => T.box([lg[0], 0.43, lg[1]], [0.16, 0.86, 0.16], 'metalDark'));
T.box([-1.5, 0.81, 0.15], [0.12, 0.24, 6.1], 'metalDark');
T.box([1.5, 0.81, 0.15], [0.12, 0.24, 6.1], 'metalDark');
T.box([0, 0.81, -2.88], [3.0, 0.24, 12], 'metalDark');
T.box([0, 0.81, 3.18], [3.0, 0.24, 0.12], 'metalDark');
T.shadow([0,0.04,0.15],[4.8,7.8],0.46);
T.box([-0.45, 1.13, -1.7], [1.35, 0.025, 0.95], 'paper', [0, 0.1, 0]);
T.box([0.45, 1.13, -0.2], [1.25, 0.025, 0.9], 'paper', [0, -0.08, 0]);
T.box([-0.35, 1.13, 1.3], [1.35, 0.025, 0.95], 'paper', [0, 0.06, 0]);
T.box([0.35, 1.14, -2.55], [1.1, 0.05, 0.75], 'metalDark', [0, 0.15, 0]);
T.cyl([0.95, 1.28, -1.25], 0.15, 0.32, 'y', 'mug');
T.cyl([-0.9, 1.28, 0.55], 0.15, 0.32, 'y', 'mug');
const dl=[[-1.05,-1.8],[1.05,-1.8],[-1.05,0.2],[1.05,0.2],[-1.05,2.2],[1.05,2.2]];
dl.forEach((dq,idx)=>{
const warm=idx===1||idx===2||idx===3||idx===4;
const matName = warm ? 'warmLight' : 'light';
const col=warm?p.warm:p.light;
T.cyl([dq[0], 5.74, dq[1]], 0.32, 0.20, 'y', matName);
T.cyl([dq[0], 5.82, dq[1]], 0.42, 0.06, 'y', 'metalDark');
T.glow([dq[0],5.68,dq[1]],warm?p.glowWarm:p.light,18,0.42);
T.pool([dq[0],1.135,dq[1]],[2.6,2.0],col,warm?0.48:0.16);
T.pool([dq[0],0.05,dq[1]],[2.6,2.0],col,warm?0.28:0.09);
T.shaft([dq[0],5.64,dq[1]],[0.55,0.55],[dq[0],0.06,dq[1]],[1.7,1.7],col,warm?0.075:0.055);
});
T.pool([0,1.13,0.2],[3.0,5.8],mix(p.light,p.accent,0.25),0.13);
T.pool([0,0.055,-1.0],[8.5,7.0],mix(p.light,p.accent,0.25),0.09);
const seats = [[-2.15, -1.9, 'crew'], [-2.15, -0.1, 'vest'], [-2.15, 1.7, 'crew'], [2.15, -1.0, 'crew'], [2.15, 0.8, 'crew']];
seats.forEach((s, i) => addPerson(T, m, 's' + i, s[0], s[1], s[2], 'seated', p));
addPerson(T, m, 'stand', 4.95, -4.75, 'vest', 'standing', p);
const lights=makeLights(p,[0.22,0.80,0.46],[0.82,0.28,0.42],[-0.22,0.50,-0.86],1.28,0.78,0.50,0.24,p.interior,12,46);
return { id: 'board', title: '董事会', camera: { pos: [0.0, 5.75, 13.6], target: [0, 2.0, -0.6], fov: 37, parallax: 0 }, lights, subjectBoxes: [{ name: 'table', min: [-1.75, 0.82, -3.1], max: [1.75, 1.16, 3.4] }, { name: 'person1', min: [-2.65, 0.98, -2.25], max: [-1.65, 2.1, -1.55] }, { name: 'person2', min: [-2.65, 0.98, -0.45], max: [-1.65, 2.1, 0.25] }, { name: 'person3', min: [-2.65, 0.98, 1.35], max: [-1.65, 2.1, 2.05] }, { name: 'person4', min: [1.65, 0.98, -1.35], max: [2.65, 2.1, -0.65] }, { name: 'person5', min: [1.65, 0.98, 0.45], max: [2.65, 2.1, 1.15] }, { name: 'standing', min: [4.35, 0, -5.25], max: [5.55, 2.05, -4.25] }], materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, glows: T.glows, particles: makeDust(p, 16, [18, 6, 14], 1.2, 0.10), annotations: [] };
}
function buildRunway(p){
const m=buildMaterials(p),T=tools(p);
applyPlantMats(m);
T.box([-20, -0.5, -120], [520, 1.0, 420], 'ground');
T.box([-25, 0.02, 0], [140, 0.06, 16], 'runway');
T.box([-25, 0.055, 7.0], [140, 0.025, 0.26], 'paint');
T.box([-25, 0.055, -7.0], [140, 0.025, 0.26], 'paint');
for (let i = 0; i < 18; i += 1) T.box([-60 + i * 4.0, 0.06, 0], [1.8, 0.025, 0.24], 'paint');
for (let i = 0; i < 6; i += 1) T.box([-58.0, 0.06, -3.75 + i * 1.5], [2.4, 0.025, 0.5], 'paint');
for(let i=0;i<19;i+=1){
const lx=-60+i*4.0;
const t=i / 18;
const sz=10+t*15;
[6.2,-6.2].forEach((lz)=>{
T.cyl([lx, 0.20, lz], 0.10, 0.30, 'y', 'runwayLight');
T.glow([lx,0.26,lz],p.glowWarm,sz,0.78);
});
}
T.pool([-24,0.045,6.2],[78,1.8],mix(p.warm,p.light,0.55),0.28);
T.pool([-24,0.045,-6.2],[78,1.8],mix(p.warm,p.light,0.55),0.28);
T.pool([-18,0.048,0],[18,5.2],p.warm,0.10);
T.box([-22, 1.1, -16], [5.0, 2.2, 4.0], 'wall');
T.box([-22, 4.5, -16], [1.4, 4.6, 1.4], p.day ? 'wall' : 'metalDark');
T.box([-22, 7.35, -16], [3.8, 1.35, 3.1], p.day ? 'wall' : 'metalDark');
T.box([-22, 7.40, -14.48], [3.4, 0.6, 0.08], p.day ? 'glass' : 'glassGlow');
if(p.day){
T.box([-23.72, 7.40, -16], [0.08, 0.6, 2.8], 'glass');
T.box([-20.28, 7.40, -16], [0.08, 0.6, 2.8], 'glass');
}
T.box([-22, 8.10, -16], [4.1, 0.2, 3.4], p.day ? 'metal' : 'roof');
T.cyl([-22, 8.85, -16], 0.1, 1.4, 'y', 'metal');
T.box([-22, 9.60, -16], [0.24, 0.24, 0.24], 'obstLight');
T.glow([-22,9.60,-16],p.glowWarn,20,0.5);
[[-23.8,-14.55],[-20.2,-14.55],[-23.8,-17.45],[-20.2,-17.45]].forEach((pt)=>{
T.box([pt[0], 8.20, pt[1]], [0.22, 0.22, 0.22], 'obstLight');
T.glow([pt[0],8.20,pt[1]],p.glowWarn,16,0.45);
});
T.box([-36, 1.9, -24], [13, 3.8, 8], 'wall');
T.box([-52, 2.6, -30], [16, 5.2, 9], 'wall');
T.box([15, 1.5, -22], [12, 3.0, 7], 'wall');
const xf={scale:0.68,rot:[0,-18,10],pos:[-1.6,0.03,0.6],pivot:[0.35,0,0]};
buildAirframe(T, m, xf, p, 'p19');
T.shadow([-0.8,0.04,0.6],[10.5,6.0],0.34);
T.shadow([-1.2,0.055,1.4],[1.8,0.8],0.35);
T.shadow([-1.2,0.055,-0.2],[1.8,0.8],0.35);
T.shadow([0.9,0.055,0.6],[1.4,0.7],0.30);
const sky={top:p.skyTop,bottom:p.skyBottom,haze:p.haze,horizon:0.50};
const fogCol=p.day?p.fog:mix(p.skyBottom,p.haze,0.55);
const lights=makeLights(p,[-0.55,0.78,-0.30],[0.78,0.22,0.40],[-0.15,0.45,-0.86],1.0,0.26,0.22,0.16,fogCol,20,76);
lights.key.intensity=0.74;lights.fill.intensity=0.28;lights.rim.intensity=0.22;lights.hemi.intensity=0.37;lights.hemi.sky=mix(p.skyTop,p.skyBottom,0.5);lights.hemi.ground=[0.58,0.66,0.70];lights.fog.color=mix(p.fog,p.skyBottom,0.2);
return { id: 'runway', title: '首飞', camera: { pos: [8.0, 3.4, 14.8], target: [-3.0, 3.1, -1.5], fov: 36, parallax: 0 }, lights, sky, airframe: airframeMetrics('p19'), subjectBoxes: [{ name: 'aircraft', min: [-5.4, 0.3, -4.5], max: [2.8, 4.3, 5.4] }], materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, glows: T.glows, particles: makeDust(p, 16, [60, 12, 50], 1.5, 0.10), annotations: [], minChannel: 0.165 };
}
function buildGate(p){
const m=buildMaterials(p),T=tools(p);
applyPlantMats(m);
T.box([0, -0.5, -60], [320, 1.0, 300], 'ground');
T.box([-2, 0.02, -2], [150, 0.04, 160], 'concrete');
addFlatPlant(T,p,{cx:-4,zFront:-12,W:130,H:31,D:40,doors:1,dm:1,dw:54,dh:24});
const xf={scale:1.05,rot:[0,-155,0],pos:[-1,0.04,8]};
buildAirframe(T, m, xf, p, 'p19');
T.box([3.2, 0.55, 7.5], [1.7, 0.8, 1.1], 'hazard');
T.box([3.2, 0.95, 7.5], [0.9, 0.35, 0.8], 'paper');
T.cyl([2.5, 0.25, 7.9], 0.22, 0.14, 'z', 'rubber');
T.cyl([3.9, 0.25, 7.9], 0.22, 0.14, 'z', 'rubber');
T.beam([1.85, 0.5, 7.5], [2.45, 0.5, 7.5], 0.12, 'steel');
T.shadow([1.5,0.07,9.0],[16,4.8],0.36);
T.shadow([-1.0,0.065,8.0],[13,4.8],0.25);
const sky={top:p.skyTop,bottom:p.skyBottom,haze:p.haze,horizon:0.42};
const fogCol=p.day?p.fog:mix(p.skyBottom,p.haze,0.55);
const lights=makeLights(p,[-0.55,0.78,-0.30],[0.78,0.28,0.50],[-0.15,0.45,-0.88],1.15,0.62,0.45,0.16,fogCol,18,78);
return { id: 'gate', title: '出厂门', camera: { pos: [9, 7, 32], target: [-2, 6, -6], fov: 36, parallax: 0 }, lights, sky, subjectBoxes: [], materials: m, parts: T.parts, shafts: T.shafts, pools: T.pools, shadows: T.shadows, glows: T.glows, particles: makeDust(p, 16, [30, 10, 24], 1.5, 0.10), annotations: [], minChannel: 0.165 };
}
const BUILDERS={yard:buildYard,notebook:buildNotebook,board:buildBoard,runway:buildRunway,gate:buildGate};
/*横条band专用取景：wide画幅下重新构图，不改变默认静帧相机与哈希*/
const BAND_CFG={
yard:{
camera:{pos:[7,12,42],target:[7,10,-110],fov:30},
dirs:{key:[0.28,0.52,0.80],fill:[-0.65,0.25,0.50],rim:[-0.15,0.35,-0.88]},
lights:{key:0.98,fill:0.42,rim:0.30,hemi:0.58},fog:[200,760],minChannel:0.24,
probes: [{ name: 'wall', point: [90, 29, -109.8] }, { name: 'sky', point: [0, 55, -200] }]
},
notebook:{
camera:{pos:[2.8,4.0,10.6],target:[-0.5,0.62,0.4],fov:34},
lights:{key:1.25,fill:0.82,rim:0.46,hemi:1.02},fog:[28,120],minChannel:0.26
},
board:{
camera:{pos:[0.4,2.25,6.72],target:[0.2,1.12,0.2],fov:34},
lights:{key:1.12,fill:0.64,rim:0.42,hemi:0.72},fog:[32,130],minChannel:0.27
},
runway:{
camera:{pos:[5.2,2.7,15.0],target:[-1.8,2.3,0.5],fov:34},
lights:{key:1.22,fill:0.56,rim:0.40,hemi:0.62},fog:[60,280],minChannel:0.20
},
gate:{
camera:{pos:[9,5.6,31],target:[-1.5,4.1,8],fov:34},
lights:{key:1.30,fill:0.72,rim:0.50,hemi:0.78},fog:[100,360],minChannel:0.20,
mats:{plantInterior:{color:[0.62,0.68,0.72],emissive:0.20},plantTruss:{color:[0.48,0.54,0.58]}},
subjectBoxes: [{ name: 'aircraft', min: [-7, 0, 1], max: [5, 6.8, 15] }]
}
};
export function renderShot(canvas,kind,opts){
if(!canvas||!BUILDERS[kind])return null;
const af = (kind === 'yard' || kind === 'runway' || kind === 'gate') ? airframeMetrics('p19') : null;
if(af&&!af.pass)return null;
const p=buildPalette(canvas);
const scene=BUILDERS[kind](p);
scene.cssThemed=true;
const band=!!(opts&&opts.band);
if(band&&BAND_CFG[kind]){
const cfg=BAND_CFG[kind];
if(cfg.camera)scene.camera=Object.assign({},scene.camera,cfg.camera);
if(cfg.dirs){if(cfg.dirs.key)scene.lights.key.dir=cfg.dirs.key;if(cfg.dirs.fill)scene.lights.fill.dir=cfg.dirs.fill;if(cfg.dirs.rim)scene.lights.rim.dir=cfg.dirs.rim;}
if(cfg.lights){scene.lights.key.intensity=cfg.lights.key;scene.lights.fill.intensity=cfg.lights.fill;scene.lights.rim.intensity=cfg.lights.rim;scene.lights.hemi.intensity=cfg.lights.hemi;}
if(cfg.fog){scene.lights.fog.near=cfg.fog[0];scene.lights.fog.far=cfg.fog[1];}
if(cfg.minChannel!=null)scene.minChannel=cfg.minChannel;
if(cfg.mats)Object.keys(cfg.mats).forEach(function(k){if(scene.materials&&scene.materials[k])Object.assign(scene.materials[k],cfg.mats[k]);});
if(cfg.subjectBoxes)scene.subjectBoxes=cfg.subjectBoxes;
if(cfg.probes)scene.colorProbes=cfg.probes;
scene.band=true;
}
const stats=sceneStats(scene);
const api=createShopScene(canvas,scene,{
still:true,
quality: (typeof window !== 'undefined' && window.innerWidth < 720) ? 'low' : 'high',
onFallback:function(){}
});
if(!api)return null;
api.shot={kind:kind,band:band,camera:scene.camera,subjectBoxes:scene.subjectBoxes,yardInfo:scene.yardInfo||null,triangles:stats.triangles,parts:stats.parts,materials:stats.materials,airframe:af};
return api;
}
