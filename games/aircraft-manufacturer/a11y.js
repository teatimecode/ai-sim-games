(function(){
'use strict';
let lastTrigger=null, wasOpen=false;
const mask=()=>document.getElementById('mask');
const isOpen=()=>{const m=mask();return !!(m&&!m.classList.contains('hidden')&&m.querySelector('.modal'));};
function focusables(modal){return Array.from(modal.querySelectorAll('button:not(:disabled),[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])')).filter(function(el){return el.offsetParent!==null||el===document.activeElement;});}
function closeModal(){
 if(window.__game&&typeof window.__game.closeModal==='function'){window.__game.closeModal();return;}
 const m=mask();if(m){m.classList.add('hidden');m.innerHTML='';}
}
function prepare(){
 const modal=document.querySelector('#mask .modal');if(!modal)return;
 modal.querySelectorAll('[data-pick]').forEach(function(el){if(!el.hasAttribute('tabindex'))el.setAttribute('tabindex','0');if(!el.hasAttribute('role'))el.setAttribute('role','button');});
 if(!modal.contains(document.activeElement)){const pref=modal.querySelector('#proNext,#obNext,#proPrev,#obPrev,#settleNext,#confirmRestart,#resumeContinue,footer button:not(:disabled),[data-close]');if(pref&&pref.offsetParent!==null){pref.focus({preventScroll:true});}else{const f=focusables(modal);if(f.length)f[0].focus({preventScroll:true});else{modal.setAttribute('tabindex','-1');modal.focus({preventScroll:true});}}}
}
function restore(){
 const el=lastTrigger;
 if(el&&el.isConnected&&el.offsetParent!==null){try{el.focus({preventScroll:true});}catch(e){}return;}
 if(el&&el.getAttribute){const attr=Array.from(el.attributes).find(function(a){return /^data-/.test(a.name);});if(attr){const again=document.querySelector('['+attr.name+'="'+String(attr.value).replace(/"/g,'\\"')+'"]');if(again&&again.offsetParent!==null){try{again.focus({preventScroll:true});}catch(e){return;}}}}
}
document.addEventListener('focusin',function(ev){const t=ev.target;if(t&&t.nodeType===1&&!t.closest('#mask')&&t!==document.body)lastTrigger=t;},true);
document.addEventListener('click',function(ev){const t=ev.target&&ev.target.closest&&ev.target.closest('button,a[href],[role="button"],[tabindex]');if(t&&!t.closest('#mask')&&!t.disabled)lastTrigger=t;},true);
const obs=new MutationObserver(function(){
 const open=isOpen();
 if(open){wasOpen=true;prepare();}
 else if(wasOpen){wasOpen=false;setTimeout(restore,0);}
});
const m=mask();if(m)obs.observe(m,{attributes:true,attributeFilter:['class'],childList:true,subtree:true});if(isOpen()){wasOpen=true;prepare();}
document.addEventListener('keydown',function(ev){
 const modal=document.querySelector('#mask .modal');const open=isOpen();
 if(open&&modal){
  if(ev.key==='Escape'){const pro=modal.querySelector('#proBack');if(pro&&window.__game&&typeof window.__game.prologueBack==='function'){ev.preventDefault();ev.stopPropagation();window.__game.prologueBack();return;}ev.preventDefault();ev.stopPropagation();closeModal();return;}
  if(ev.key==='Tab'){
   const f=focusables(modal);
   if(!f.length){ev.preventDefault();return;}
   const first=f[0],last=f[f.length-1];
   if(ev.shiftKey&&(document.activeElement===first||!modal.contains(document.activeElement))){ev.preventDefault();last.focus();}
   else if(!ev.shiftKey&&(document.activeElement===last||!modal.contains(document.activeElement))){ev.preventDefault();first.focus();}
   return;
  }
  if((ev.key==='Enter'||ev.key===' ')&&document.activeElement&&document.activeElement.matches&&document.activeElement.matches('[data-pick]')){ev.preventDefault();document.activeElement.click();}
  return;
 }
 const stepBtn=ev.target&&ev.target.closest&&ev.target.closest('.flow-step-btn');
 if(stepBtn&&(ev.key==='ArrowLeft'||ev.key==='ArrowRight')){
  ev.preventDefault();const all=Array.from(document.querySelectorAll('.flow-step-btn'));const idx=all.indexOf(stepBtn);const ni=ev.key==='ArrowRight'?Math.min(all.length-1,idx+1):Math.max(0,idx-1);
  if(ni!==idx)all[ni].click();else stepBtn.focus();
  setTimeout(function(){const b=document.querySelector('.flow-step-btn.on');if(b)b.focus();},0);
 }
},true);
})();
