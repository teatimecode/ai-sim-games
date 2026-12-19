(function(){
'use strict';
function draw(inner,schedDept){
if(!inner)return;
const old=inner.querySelector('.task-links');if(old)old.remove();
const rows=Array.from(inner.querySelectorAll('.g-task-row'));if(!rows.length)return;
const ns='http://www.w3.org/2000/svg';
const svg=document.createElementNS(ns,'svg');svg.setAttribute('class','task-links');svg.setAttribute('width',inner.scrollWidth);svg.setAttribute('height',inner.scrollHeight);
const base=inner.getBoundingClientRect(),targets={};
inner.querySelectorAll('.ms-plan[data-ms],.ms-actual[data-ms]').forEach(function(el){const id=el.dataset.ms,r=el.getBoundingClientRect();if(!targets[id]||el.classList.contains('ms-actual'))targets[id]={x:r.left+r.width/2-base.left,y:r.top+r.height/2-base.top};});
const paths={};
function add(row,isDefault){
const id=row.dataset.taskId;if(paths[id])return paths[id];
const ms=row.dataset.milestone,bar=row.querySelector('.g-task-bar'),tg=targets[ms];if(!bar||!tg)return null;
const r=bar.getBoundingClientRect(),x1=r.right-base.left,y1=r.top+r.height/2-base.top;
const d='M '+x1.toFixed(1)+' '+y1.toFixed(1)+' C '+x1.toFixed(1)+' '+(y1-16).toFixed(1)+', '+tg.x.toFixed(1)+' '+(tg.y+20).toFixed(1)+', '+tg.x.toFixed(1)+' '+tg.y.toFixed(1);
const p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.setAttribute('data-task-id',id);p.setAttribute('data-ms',ms||'');
let cls=isDefault?'active':'reveal';if(schedDept&&row.dataset.dept===schedDept)cls+=' hl';p.setAttribute('class',cls);svg.appendChild(p);paths[id]=p;return p;
}
function drop(row){const p=paths[row.dataset.taskId];if(p&&!p.classList.contains('active')&&!p.classList.contains('hl')){p.remove();delete paths[row.dataset.taskId];}}
rows.forEach(function(row){
const isAircraft=!!row.querySelector('.g-task-bar[data-bay]');
const isDefault=row.dataset.active==='1'&&!isAircraft;
if(isDefault||(schedDept&&row.dataset.dept===schedDept))add(row,isDefault);
row.addEventListener('mouseenter',function(){const p=add(row,false);if(p)p.classList.add('hover');});
row.addEventListener('mouseleave',function(){const p=paths[row.dataset.taskId];if(p){p.classList.remove('hover');if(!p.classList.contains('active')&&!p.classList.contains('hl')){p.remove();delete paths[row.dataset.taskId];}}});
});
inner.querySelectorAll('.g-ms-row [data-ms]').forEach(function(el){
const ms=el.dataset.ms;
el.addEventListener('mouseenter',function(){rows.forEach(function(row){if(row.dataset.milestone===ms){const p=add(row,false);if(p)p.classList.add('hover');}});});
el.addEventListener('mouseleave',function(){rows.forEach(function(row){if(row.dataset.milestone===ms){const p=paths[row.dataset.taskId];if(p){p.classList.remove('hover');if(!p.classList.contains('active')&&!p.classList.contains('hl')){p.remove();delete paths[row.dataset.taskId];}}} });});
});
inner.appendChild(svg);
}
window.GanttLinks={draw:draw};
})();
