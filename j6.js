"use strict";
/* ===== j6: backup/recover, emoji, boot ===== */
/* ---------- backup / recover ---------- */
function stamp(){ var d=new Date(); function p(n){ return (n<10?"0":"")+n; } return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+"-"+p(d.getHours())+p(d.getMinutes()); }
function backupSheet(){
  sheet("Backup aur Recover", [
    { ic:"backup", label:"Backup file download karo", sub:"Saari chats, yaaddasht (keys nahi)", fn:function(){
        var b=new Blob([JSON.stringify(exportData())],{type:"application/json"}), a=document.createElement("a");
        a.href=URL.createObjectURL(b); a.download="Jarvis-backup-"+stamp()+".json"; document.body.appendChild(a); a.click();
        setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },1500); toast("Backup file ban gayi"); } },
    { ic:"copy", label:"Backup text copy karo", sub:"Kisi note/WhatsApp mein save kar sakte ho", fn:function(){ copyText(JSON.stringify(exportData())); } },
    { ic:"refresh", label:"File se restore karo", fn:function(){ $("fileIn").value=""; $("fileIn").click(); } },
    { ic:"refresh", label:"Text paste karke restore karo", fn:pasteRestore },
    { ic:"trash", label:"Hataye hue chats", sub:S.trash.length+" bachi hain", fn:trashSheet },
    { ic:"memory", label:"Apne aap bani copies", sub:getSnaps().length+" copies", fn:restoreSheet }
  ]);
}
function pasteRestore(){
  modal("Text se restore", '<p class="hint">Jo backup text copy kiya tha wo yahan paste karo.</p><textarea id="pasteTa" rows="8"></textarea>', [{t:"Cancel"},{t:"Aage",cls:"pri",fn:function(){ var v=$("pasteTa").value; setTimeout(function(){ askRestore(v); },0); }}]);
}
function askRestore(text){
  var d; try{ d = typeof text==="string" ? JSON.parse(text) : text; }catch(e){ toast("Ye backup sahi nahi lag raha"); return; }
  if(!d || !Array.isArray(d.chats)){ toast("Isme koi chat nahi mili"); return; }
  var n=d.chats.length;
  sheet(n+" chat(s) mili", [
    { ic:"plus", label:"Mila do (purani chats rahengi)", sub:"Jo chat nahi hai wo add hogi", fn:function(){ doRestore(d,"merge"); } },
    { ic:"refresh", label:"Sab badal do (replace)", sub:"Abhi ki chats hat jaayengi (copy bachegi)", danger:true, fn:function(){ doRestore(d,"replace"); } }
  ]);
}
function doRestore(d, mode){
  snapshot("restore se pehle");
  var inc = d.chats.map(function(c){ return fixChat(JSON.parse(JSON.stringify(c))); });
  if(mode==="replace"){ S.chats = inc; if(Array.isArray(d.trash)) S.trash = d.trash.slice(0,15); }
  else inc.forEach(function(c){
    var ex = chatById(c.id);
    if(!ex) S.chats.push(c);
    else if(c.messages.length > ex.messages.length || c.updated > ex.updated){ S.chats[S.chats.indexOf(ex)] = c; }
  });
  S.activeId=null; $("app").classList.remove("inchat"); persist(); renderList(); toast(inc.length+" chat(s) wapas aa gayi ✓");
}
function trashSheet(){
  if(!S.trash.length){ toast("Koi hataya hua chat nahi"); return; }
  sheet("Hataye hue chats", S.trash.map(function(t,i){
    var c=t.chat; return { ic:"refresh", label:c.title+(t.why==="clear"?" (saaf ki hui)":""), sub:c.messages.length+" messages · "+dayLabel(t.at)+" "+hhmm(t.at), fn:function(){
      var cc = JSON.parse(JSON.stringify(c)); if(chatById(cc.id)) cc.id=uid();
      S.chats.push(fixChat(cc)); S.trash.splice(i,1); persist(); renderList(); toast("Chat wapas aa gayi ✓"); } };
  }));
}
function restoreSheet(){
  var s=getSnaps(); if(!s.length){ toast("Abhi koi auto copy nahi"); return; }
  sheet("Apne aap bani copies", s.map(function(x){
    return { ic:"refresh", label:dayLabel(x.ts)+" "+hhmm(x.ts), sub:x.n+" chats · "+x.reason, fn:function(){ askRestore(x.data); } };
  }));
}

/* ---------- emoji ---------- */
var EMO = {
 "Smileys":"😀 😃 😄 😁 😆 😅 😂 🤣 🙂 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😋 😛 😜 🤪 😝 🤗 🤭 🤔 🤨 😐 😶 🙄 😏 😒 😔 😪 😴 😷 🤒 🥵 🥶 😵 🤯 🥳 😎 🤓 😕 😟 🙁 😮 😲 😳 🥺 😢 😭 😱 😖 😞 😤 😡 🤬 😈 💀 🙈 🙉 🙊",
 "Pyaar":"❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💌 😘 😍 🥰 😻 💋 🌹 🥀 🌸 🌙 ✨ 🌟 💫 🔥 🫶 🫂 💍 🎁 🍫 🧸 🎀",
 "Haath":"👍 👎 👌 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 👋 🤝 🙏 👏 🙌 🫶 💪 🤳 ✍️ 🤌 🫰",
 "Masti":"🎉 🎊 🎈 🎂 🍕 🍔 🍟 🍿 🍩 🍦 ☕ 🧋 🍫 🏍️ 🚗 🏋️ 🎧 🎵 🎬 📸 📱 💻 📚 ✈️ 🌧️ ☀️ ⭐ 🌈 🐶 🐱 🦋 🌻"
};
var emoTab = "Recent";
function emoToks(s){ return s.split(" ").filter(Boolean); }
function renderEmo(){
  var tabs=["Recent"].concat(Object.keys(EMO));
  var list = emoTab==="Recent" ? (S.recent.length?S.recent:emoToks(EMO.Pyaar).slice(0,16)) : emoToks(EMO[emoTab]);
  $("emo").innerHTML = '<div class="etabs">'+tabs.map(function(t){ return '<button data-t="'+t+'" class="'+(t===emoTab?"on":"")+'">'+(t==="Recent"?"🕒":EMO[t].split(" ")[0])+'</button>'; }).join("")+'</div><div class="egrid">'+list.map(function(e){ return '<button data-e="'+e+'">'+e+'</button>'; }).join("")+'</div>';
}
function insertEmo(e){
  var t=$("input"), a=t.selectionStart==null?t.value.length:t.selectionStart, b=t.selectionEnd==null?a:t.selectionEnd;
  t.value = t.value.slice(0,a)+e+t.value.slice(b); t.selectionStart=t.selectionEnd=a+e.length; autosize();
  S.recent = [e].concat(S.recent.filter(function(x){ return x!==e; })).slice(0,24); persist();
}

/* ---------- boot ---------- */
function boot(){
  applyIcons(); applyTheme();
  S.chats.forEach(fixChat);
  if(!S.chats.length && getSnaps().length) toast("Purani chats wapas laane ka option list mein hai");
  persist(); autoSnap();
  $("fab").onclick = newChat; $("back").onclick = closeChat;
  $("btnChatMenu").onclick = chatMenu; $("btnListMenu").onclick = listMenu;
  $("btnSearch").onclick = function(){ var b=$("searchBar"); b.hidden=!b.hidden; if(!b.hidden) $("searchIn").focus(); else { $("searchIn").value=""; renderList(); } };
  $("searchIn").oninput = renderList;
  $("list").onclick = function(e){ var it=e.target.closest(".item"); if(it) openChat(it.getAttribute("data-id")); };
  $("who").onclick = chatMenu;
  $("send").onclick = send;
  $("input").addEventListener("input", autosize);
  $("input").addEventListener("focus", function(){ $("emo").hidden=true; });
  $("input").addEventListener("keydown", function(e){ if(e.key==="Enter" && !e.shiftKey && window.matchMedia("(pointer:fine)").matches){ e.preventDefault(); send(); } });
  $("emoBtn").onclick = function(){ var p=$("emo"); p.hidden=!p.hidden; if(!p.hidden){ $("input").blur(); renderEmo(); } };
  $("emo").onclick = function(e){
    var t=e.target.closest("button"); if(!t) return;
    if(t.hasAttribute("data-t")){ emoTab=t.getAttribute("data-t"); renderEmo(); }
    else if(t.hasAttribute("data-e")) insertEmo(t.getAttribute("data-e"));
  };
  $("fileIn").onchange = function(){
    var f=this.files[0]; if(!f) return; var r=new FileReader();
    r.onload=function(){ askRestore(String(r.result)); }; r.onerror=function(){ toast("File padh nahi paaye"); }; r.readAsText(f);
  };
  renderList(); autosize();
  setInterval(function(){ if(cur()) setStatus(); }, 30000);
  if("serviceWorker" in navigator){ window.addEventListener("load", function(){ navigator.serviceWorker.register("sw.js").catch(function(){}); }); }
  if(!hasKey() && !S.chats.length) setTimeout(openSettings, 500);
}
document.addEventListener("DOMContentLoaded", boot);
