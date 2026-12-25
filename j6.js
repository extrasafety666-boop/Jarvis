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


/* ---------- poori chat se yaaddasht ---------- */
async function runRebuild(c){
  toast("Heena poori chat padh rahi hai… thoda waqt lagega");
  var last = [0,0];
  var ok = await rebuildMemory(c, function(i,n){ last=[i,n]; toast("Padh rahi hai… "+i+"/"+n); });
  toast(ok ? "✓ Heena ko ab saari purani baatein yaad hain" : "Limit ya net ki wajah se "+last[0]+"/"+last[1]+" tak hua. 2-3 minute baad menu se dobara dabao, wahin se aage chalega");
}
function memOffer(c){
  if(!c || c.memBuilt || c.memAsked || c.messages.length<30 || !hasKey() || $("ov").hidden===false) return;
  modal("Heena ko purani chat yaad karwayein?", '<p>Ye chat kaafi lambi hai. Heena ko ek baar poori chat padhwa dete hain taaki kal raat, parso aur shuru se ab tak ki saari baatein yaaddasht mein pakki ho jayein.</p><p class="hint">Isme 1-3 minute lag sakte hain (kai chhote requests). Free limit ho to baad mein memory menu se kar lena.</p>',
    [{t:"Baad mein",fn:function(){ c.memAsked=true; persist(); }},{t:"Haan, padhwao",cls:"pri",fn:function(){ c.memAsked=true; persist(); setTimeout(function(){ runRebuild(c); },0); }}]);
}

/* ---------- scene (doosre log) ---------- */
function sceneModal(){
  var c=cur(); if(!c) return;
  var h='<p class="hint">Jo log abhi saath hain unka naam likho. Wo bhi chat mein bolenge, naam ke saath. Jaise: Heena ki ammi (Shabnam aunty), chhota bhai Ayaan</p>'+fld("scene","Kaun kaun maujood hai","text",c.scene||"","khali chhodo = sirf Heena");
  modal("Doosre log (scene)", h, [{t:"Cancel"},{t:"Save",cls:"pri",fn:function(){ c.scene=$("f_scene").value.trim(); persist(); renderMsgs(); toast(c.scene?"Scene set: "+c.scene:"Scene band"); }}]);
}

/* ---------- Heena khud pehle message kare ---------- */
function nextOcc(time){
  var p=time.split(":"), d=new Date(); d.setHours(+p[0],+p[1],0,0);
  if(d.getTime()<=Date.now()) d.setDate(d.getDate()+1);
  return d.getTime();
}
function schedModal(){
  var c=cur(); if(!c) return; var s=c.sched||{};
  var h='<p class="hint">Is waqt Heena khud tumhe message karegi. App khulte hi (ya khuli ho to) wo message dikhega. Band app par notification nahi aata.</p>'+
   fld("st","Kis waqt","time",s.time||"07:00","")+fld("sp","Kis baat par (optional)","text",s.topic||"","jaise: good morning, gym ka poochna")+
   '<label class="fl"><span><input type="checkbox" id="f_sd" '+(s.daily===false?"":"checked")+' style="width:auto"> Roz is waqt</span></label>';
  var acts=[{t:"Cancel"}];
  if(c.sched) acts.push({t:"Band karo",cls:"dng",fn:function(){ delete c.sched; persist(); toast("Band kar diya"); }});
  acts.push({t:"Save",cls:"pri",fn:function(){
    var t=$("f_st").value; if(!/^\d\d:\d\d$/.test(t)) return false;
    c.sched={ time:t, topic:$("f_sp").value.trim(), daily:$("f_sd").checked, next:nextOcc(t) }; persist(); toast("⏰ Heena "+t+" par message karegi");
  }});
  modal("Heena pehle message kare", h, acts);
}
function parseSched(c, text){
  if(!/(message|msg|text)\s*(karna|kar\s*dena|kar\s*lena|karo|bhejna)/i.test(text)) return;
  var m=/(\d{1,2})(?:\s*[:.]\s*(\d{2}))?\s*(baje|bje|am|pm)/i.exec(text) || /\b(\d{1,2})\s*[:.]\s*(\d{2})\b/.exec(text);
  if(!m) return;
  var h=+m[1], mi=+(m[2]||0), ap=(m[3]||"").toLowerCase();
  if(ap==="pm" && h<12) h+=12; else if(!ap || ap==="baje" || ap==="bje"){ if(/(shaam|raat|dopahar)/i.test(text) && h>=1 && h<12) h+=12; }
  if(h>23 || mi>59) return;
  var t=(h<10?"0":"")+h+":"+(mi<10?"0":"")+mi;
  c.sched={ time:t, topic:text.slice(0,120), daily:/(roz|har\s*din|daily)/i.test(text), next:nextOcc(t) };
  setTimeout(function(){ toast("⏰ Heena "+t+" par khud message karegi"); },1200);
}
async function fireSched(c){
  var s=c.sched; if(!s || busy) return;
  busy=true; typingChat=c.id; var due=s.next;
  try{
    var extra="PEHLE MESSAGE: Tumne mujhse vaada kiya tha ki tum "+s.time+" baje mujhe khud message karogi"+(s.topic?" (baat: \""+s.topic+"\")":"")+". Maine abhi tak koi naya message nahi bheja. Ab tum apne aap pehle message bhej rahi ho, bilkul asli ladki ki tarah. Sirf 2-3 hisse: ek chhota *expression* aur 1-2 normal chat message emojis ke saath. Is vaade ya note ka zikr mat karna.";
    var msgs=apiMessages(c);
    if(msgs[msgs.length-1].role==="assistant") msgs.push({ role:"user", content:"*phone dekhte hain, abhi "+partOfDay(Date.now())+" "+hhmm(Date.now())+" hua hai*" });
    var reply=await callClaude(systemPrompt(c, lastPrevTs(c)||0, extra), msgs, 1000);
    var parts=cleanReply(reply).slice(0,4), last=c.messages.length?lastMsg(c).ts:0;
    var ts=Math.max(Math.min(due,Date.now()), last+1);
    parts.forEach(function(p,i){ c.messages.push({ id:uid(), role:"assistant", content:p, ts:ts+i*1000 }); });
    c.updated=Date.now(); if(S.activeId!==c.id) c.unread=(c.unread||0)+parts.length;
    if(s.daily===false) delete c.sched; else s.next=nextOcc(s.time);
    delete s.retry; persist();
  }catch(e){ s.retry=Date.now()+5*60000; persist(); }
  busy=false; typingChat=null;
  if(cur()===c){ renderMsgs(c.messages.length-1); setStatus(); } else renderList();
}
async function checkSched(){
  if(busy || !hasKey()) return;
  var now=Date.now();
  for(var i=0;i<S.chats.length;i++){
    var c=S.chats[i], s=c.sched;
    if(s && s.next<=now && (!s.retry || s.retry<now)){ await fireSched(c); break; }
  }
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
  setTimeout(checkSched, 1500); setInterval(checkSched, 30000);
  document.addEventListener("visibilitychange", function(){ if(!document.hidden) setTimeout(checkSched, 500); });
  setInterval(function(){ if(cur()) setStatus(); }, 30000);
  if("serviceWorker" in navigator){ window.addEventListener("load", function(){ navigator.serviceWorker.register("sw.js").catch(function(){}); }); }
  if(!hasKey() && !S.chats.length) setTimeout(openSettings, 500);
}
document.addEventListener("DOMContentLoaded", boot);
