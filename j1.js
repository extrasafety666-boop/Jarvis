"use strict";
/* ===== j1: state, storage, helpers, icons ===== */
var SK = "jarvis_v1", SNK = "jarvis_snaps";
function readStore(){ try{ return JSON.parse(localStorage.getItem(SK)) || {}; }catch(e){ return {}; } }
var S = Object.assign({ provider:"gemini", apiKey:"", gKey:"", gModel:"gemini-3.8-flash", bProv:"none", bKey:"", bModel:"", userName:"", model:"claude-sonnet-5-5", theme:"light", recent:[], chats:[], trash:[], activeId:null }, readStore());
if(!Array.isArray(S.chats)) S.chats = [];
if(!Array.isArray(S.trash)) S.trash = [];
if(!Array.isArray(S.recent)) S.recent = [];
function hasKey(){ return S.provider==="gemini" ? (!!S.gKey || (S.bProv && S.bProv!=="none" && !!S.bKey)) : !!S.apiKey; }
function persist(){
  try{ localStorage.setItem(SK, JSON.stringify(S)); }
  catch(e){
    S.chats.forEach(function(c){ if(c.messages.length>400) c.messages = c.messages.slice(-400); });
    S.trash = S.trash.slice(0,5);
    try{ localStorage.setItem(SK, JSON.stringify(S)); }catch(_){}
  }
}

/* ===== helpers ===== */
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function inline(s){ return esc(s).replace(/\*([^*\n]+)\*/g,"<i>$1</i>").replace(/\n/g,"<br>"); }
function sleep(ms){ return new Promise(function(r){ setTimeout(r,ms); }); }
function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function rnd(a,b){ return a+Math.floor(Math.random()*(b-a+1)); }
function hhmm(ts){ return new Date(ts).toLocaleTimeString([], {hour:"numeric",minute:"2-digit",hour12:true}).toLowerCase(); }
function dayKey(ts){ var d=new Date(ts); return d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate(); }
function dayLabel(ts){
  var n=Date.now();
  if(dayKey(ts)===dayKey(n)) return "Aaj";
  if(dayKey(ts)===dayKey(n-864e5)) return "Kal";
  return new Date(ts).toLocaleDateString([], {day:"numeric",month:"short",year:"numeric"});
}
function listTime(ts){ return dayKey(ts)===dayKey(Date.now()) ? hhmm(ts) : (dayKey(ts)===dayKey(Date.now()-864e5) ? "Kal" : new Date(ts).toLocaleDateString([], {day:"numeric",month:"short"})); }
function partOfDay(ts){
  var h = new Date(ts).getHours();
  return h<5 ? "der raat" : h<12 ? "subah" : h<16 ? "dopahar" : h<19 ? "shaam" : "raat";
}
function gapText(ms){
  var m = Math.round(ms/60000);
  if(m<60) return m+" minute";
  var h = Math.round(m/60);
  if(h<24) return h+" ghante";
  return Math.round(h/24)+" din";
}
function toast(t){ var e=$("toast"); e.textContent=t; e.classList.add("show"); clearTimeout(toast._t); toast._t=setTimeout(function(){ e.classList.remove("show"); },2800); }
function chatById(id){ return S.chats.filter(function(c){ return c.id===id; })[0]; }
function cur(){ return chatById(S.activeId); }
function isNarr(p){ var t=String(p).trim(); return /^\*[^*]+\*$/.test(t) || /^\([^)]+\)$/.test(t); }
function copyText(t){
  try{ if(navigator.clipboard && navigator.clipboard.writeText){ return navigator.clipboard.writeText(t).then(function(){ toast("Copy ho gaya"); },function(){ fallbackCopy(t); }); } }catch(e){}
  fallbackCopy(t);
}
function fallbackCopy(t){
  var a=document.createElement("textarea"); a.value=t; a.style.cssText="position:fixed;opacity:0"; document.body.appendChild(a); a.select();
  try{ document.execCommand("copy"); toast("Copy ho gaya"); }catch(e){ toast("Copy nahi hua"); }
  a.remove();
}

/* ===== icons ===== */
var IC = {
 back:"M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z",
 search:"M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
 more:"M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
 plus:"M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z",
 send:"M2.01 21 23 12 2.01 3 2 10l15 2-15 2z",
 emoji:"M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm3.5-10c.83 0 1.5-.67 1.5-1.5S16.33 7 15.5 7 14 7.67 14 8.5s.67 1.5 1.5 1.5zm-7 0C9.33 10 10 9.33 10 8.5S9.33 7 8.5 7 7 7.67 7 8.5 7.67 10 8.5 10zm3.5 7.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z",
 close:"M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
 trash:"M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z",
 copy:"M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z",
 heart:"M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
 memory:"M12 2a7 7 0 0 0-4 12.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26A7 7 0 0 0 12 2zm-2 18h4v1a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1z",
 refresh:"M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z",
 edit:"M3 17.25V21h3.75L17.81 9.94l-3.75-3.75zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75z",
 gear:"M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.5.5 0 0 0-.61.22L2.66 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.07.63-.07.94s.03.63.07.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.12.22.37.3.61.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.57 1.62-.94l2.39.96c.22.09.49 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z",
 backup:"M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM17 13l-5 5-5-5h3V9h4v4z",
 chat:"M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"
};
function ico(n,s){ s=s||24; return '<svg viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="currentColor" aria-hidden="true"><path d="'+IC[n]+'"/></svg>'; }
function ticks(kind){
  var p = kind==="one" ? '<path d="M3 6.4l3.3 3.3L13 2.6"/>' : '<path d="M1.5 6.4l3.3 3.3L11.5 2.6M6.6 8.6l1.1 1.1 6.7-7.1"/>';
  return '<svg class="tk '+(kind==="blue"?"blue":"")+'" viewBox="0 0 16 12" width="16" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
}
function applyIcons(root){
  Array.prototype.forEach.call((root||document).querySelectorAll("[data-ic]"), function(el){ el.innerHTML = ico(el.getAttribute("data-ic")); });
}

/* ===== theme ===== */
function applyTheme(){
  var dark = S.theme==="dark" || (S.theme==="auto" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  var m = document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute("content", dark ? "#1f2c34" : "#ffffff");
}

/* ===== snapshots, trash, backup data ===== */
function exportData(){
  return { app:"Jarvis", v:2, exported:Date.now(), userName:S.userName, theme:S.theme, chats:S.chats, trash:S.trash };
}
function snapshot(reason){
  try{
    if(!S.chats.length) return;
    var arr = []; try{ arr = JSON.parse(localStorage.getItem(SNK))||[]; }catch(e){}
    arr.unshift({ ts:Date.now(), reason:reason||"auto", n:S.chats.length, data:JSON.stringify(exportData()) });
    arr = arr.slice(0,3);
    try{ localStorage.setItem(SNK, JSON.stringify(arr)); }
    catch(e){ try{ localStorage.setItem(SNK, JSON.stringify(arr.slice(0,1))); }catch(_){} }
  }catch(e){}
}
function getSnaps(){ try{ return JSON.parse(localStorage.getItem(SNK))||[]; }catch(e){ return []; } }
function autoSnap(){ var s=getSnaps(); if(!s.length || Date.now()-s[0].ts > 6*36e5) snapshot("auto"); }
function trashPush(chat, why){
  var copy = JSON.parse(JSON.stringify(chat));
  S.trash.unshift({ chat:copy, why:why||"delete", at:Date.now() });
  S.trash = S.trash.slice(0,15);
}
