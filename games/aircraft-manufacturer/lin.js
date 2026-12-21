import { LIN_AVATAR, LIN_AVATAR_SIZE } from './assets/lin-avatar.js';
(function(){
'use strict';
const SRC=LIN_AVATAR;
function fallbackSvg(){
return '<svg class="lin-avatar-fallback" viewBox="0 0 96 96" aria-hidden="true">'+
'<rect width="96" height="96" fill="var(--sign-bg)"/>'+
'<circle cx="48" cy="36" r="15" fill="var(--sign-ink)" opacity=".38"/>'+
'<path d="M18 96c1-24 12-36 30-36s29 12 30 36Z" fill="var(--sign-ink)" opacity=".38"/>'+
'<text x="48" y="78" text-anchor="middle" font-size="27" font-weight="700" fill="var(--sign-ink)">林</text>'+
'</svg>';
}
function fail(img){const wrap=img&&img.parentNode;if(!wrap)return;if(!wrap.querySelector('.lin-avatar-fallback'))wrap.insertAdjacentHTML('afterbegin',fallbackSvg());img.remove();}
function html(size,extra,interactive){
const cls='lin-avatar lin-avatar-'+size+(extra?' '+extra:'');
const inner='<img class="lin-avatar-img" src="'+SRC+'" width="'+LIN_AVATAR_SIZE+'" height="'+LIN_AVATAR_SIZE+'" alt="" draggable="false" onerror="window.LinAvatar&&window.LinAvatar.fail(this)">';
return interactive?
'<button type="button" class="'+cls+'" data-lin-profile="1" title="林工角色卡" aria-label="查看林工角色卡">'+inner+'</button>':
'<span class="'+cls+'">'+inner+'</span>';
}
function chip(mode){
const expand=mode==='expand';
return '<div class="assist-chip lin-chip">'+html(28,'chipavatar',true)+
'<button type="button" class="assist-chip-main" data-assist-op="'+(expand?'expand':'reopen')+'" title="'+(expand?'展开提示':'叫回林工')+'"><span class="chipn">林工</span>'+(expand?'<span class="chipdot lin-dot"></span>':'')+'</button></div>';
}
function expanded(o){
return '<div class="assist" data-step="'+o.id+'"><div class="abubble lin-bubble"><div class="awho">'+html(20,'lin-avatar-card',true)+'<span class="lin-who">林工 · 设计部</span><em>第'+o.season+'季</em></div>'+
'<p class="atext">'+o.text+'</p><p class="anext">'+o.next+'</p><div class="aev">依据·'+o.ev+'</div><div class="aops">'+o.ops+
'<div class="aops2"><button class="abtn ghost" data-assist-op="collapse">收起</button><button class="abtn ghost" data-assist-op="skip">关闭</button><button class="abtn ghost" data-assist-op="replay">回看</button></div></div></div></div>';
}
function roleCard(){
return '<div class="lin-card" data-lin-card="1"><div class="lin-card-head">'+html(96,'lin-card-avatar',false)+
'<div class="lin-card-meta"><b class="lin-card-name">林工</b><span class="lin-card-title">型号总师办公室 · 结构组出身</span></div></div>'+
'<p class="lin-card-sign">“三十七年厂史里，我只信图纸和工时。”</p>'+
'<div class="lin-card-actions"><button type="button" class="btn sm" data-role-act="suggest">本季建议</button><button type="button" class="btn sm ghost" data-role-act="history">历史发言</button></div></div>';
}
window.LinAvatar={src:SRC,size:LIN_AVATAR_SIZE,fallbackSvg:fallbackSvg,fail:fail,html:html,chip:chip,expanded:expanded,roleCard:roleCard};
if(window.__game&&typeof window.__game.render==='function'){const chip=document.querySelector('.assist-chip .chipavatar img.lin-avatar-img');if(document.documentElement.getAttribute('data-theme')==='sky'||!chip){try{window.__game.render();}catch(e){}}}
})();
