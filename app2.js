"use strict";
/* =============== views =============== */
function renderList(){
  var box = $("list");
  var chats = S.chats.slice().sort(function(a,b){ return (b.updated||0)-(a.updated||0); });
  if(!chats.length){
    box.innerHTML = '<div class="empty"><b>Koi chat nahi hai</b>Neeche 💬 button dabao aur Heena se nayi chat shuru karo.</div>';
    return;
  }
  box.innerHTML = chats.map(function(c){
    var last = c.messages[c.messages.length-1];
    var pv = last ? (last.role==="user"?"Tum: ":"") + last.content.replace(/\*/g,"").replace(/\s+/g," ") : "";
    return '<div class="item" data-id="'+c.id+'"><div class="avatar">'+esc((c.title||"H").charAt(0).toUpperCase())+'</div>'+
      '<div class="mid"><div class="r1"><span class="nm">'+esc(c.title)+'</span><span class="tm">'+(last?listTime(last.ts):"")+'</span></div>'+
      '<div class="pv">'+esc(pv)+'</div></div></div>';
  }).join("");
  Array.prototype.forEach.call(box.querySelectorAll(".item"), function(el){
    var timer=null, long=false;
    el.addEventListener("click", function(){ if(long){ long=false; return; } openChat(el.getAttribute("data-id")); });
    el.addEventListener("touchstart", function(){ long=false; timer=setTimeout(function(){ long=true; confirmDelete(el.getAttribute("data-id")); },650); }, {passive:true});
    ["touchend","touchmove","touchcancel"].forEach(function(ev){ el.addEventListener(ev, function(){ clearTimeout(timer); }, {passive:true}); });
    el.addEventListener("contextmenu", function(ev){ ev.preventDefault(); confirmDelete(el.getAttribute("data-id")); });
  });
}

var revealing = false;
function bubbleHTML(m, failed){
  var paras = m.content.split(/\n\s*\n/).map(function(p){ return p.trim(); }).filter(Boolean);
  var html = "";
  paras.forEach(function(p, i){
    var last = i===paras.length-1;
    if(isNarr(p)){
      html += '<div class="nar '+(m.role==="user"?"out":"")+'">'+inline(p.replace(/^\(|\)$/g,""))+'</div>';
    }else{
      var tick = m.role==="user" ? '<span class="k">'+(failed?"⚠️":"✓✓")+'</span>' : "";
      html += '<div class="b '+(m.role==="user"?"out":"in")+(failed&&last?" fail":"")+'">'+inline(p)+(last?'<span class="t">'+hhmm(m.ts)+tick+'</span>':"")+'</div>';
    }
  });
  return html;
}
function scrollDown(){ var e=$("msgs"); e.scrollTop=e.scrollHeight; }

function renderMsgs(){
  var chat = cur(); if(!chat) return;
  var html="", lastDay="";
  chat.messages.forEach(function(m){
    var k = dayKey(m.ts);
    if(k!==lastDay){ html+='<div class="day">'+dayLabel(m.ts)+'</div>'; lastDay=k; }
    html += bubbleHTML(m, !!m.failed);
  });
  $("msgs").innerHTML = html;
  if(chat.error){ showError(chat.error); }
  scrollDown();
}

function showError(text){
  var el = document.createElement("div"); el.className="err"; el.id="errBox";
  el.innerHTML = esc(text)+"<br><button id=\"retryBtn\">Retry 🔄</button>";
  $("msgs").appendChild(el);
  $("retryBtn").onclick = function(){ retry(); };
  scrollDown();
}
function clearError(){ var e=$("errBox"); if(e) e.remove(); }

function setStatus(t,on){ var s=$("cStatus"); s.textContent=t; s.className="st"+(on?" on":""); }

function openChat(id){
  var chat = chatById(id); if(!chat) return;
  S.activeId = id; persist();
  $("cName").textContent = chat.title;
  $("cAv").textContent = (chat.title||"H").charAt(0).toUpperCase();
  setStatus("online", true);
  renderMsgs();
  $("app").classList.add("inchat");
  if(!hasKey()) setTimeout(openSettings, 300);
}
function closeChat(){
  $("app").classList.remove("inchat");
  $("emo").classList.remove("show");
  S.activeId = null; persist(); renderList();
}

function newChat(){
  var id = Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  var st = STARTERS[Math.floor(Math.random()*STARTERS.length)];
  var now = Date.now();
  var chat = { id:id, title:"Heena", phase:"dosti", memory:BACKSTORY, sumIdx:0, updated:now, error:null,
    messages:[{ role:"assistant", content:st.join("\n\n"), ts:now }] };
  S.chats.push(chat); persist(); renderList(); openChat(id);
}

/* =============== sending =============== */
var busy = false;
async function send(){
  var chat = cur(); if(!chat || busy) return;
  var text = $("input").value.trim(); if(!text) return;
  if(!hasKey()){ openSettings(); return; }
  $("input").value = ""; autosize(); $("emo").classList.remove("show");
  chat.error = null; clearError();
  chat.messages.push({ role:"user", content:text, ts:Date.now() });
  chat.updated = Date.now(); persist();
  renderMsgs();
  await respond(chat);
}

async function respond(chat){
  if(busy) return;
  busy = true; $("send").disabled = true;
  var last = chat.messages[chat.messages.length-1];
  if(last) last.failed = false;
  chat.error = null; clearError();
  setStatus("typing...", true);
  var dots = document.createElement("div"); dots.className="dots"; dots.id="dots"; dots.innerHTML="<span></span><span></span><span></span>";
  $("msgs").appendChild(dots); scrollDown();
  try{
    var reply = await callClaude(systemPrompt(chat), apiMessages(chat), 1000);
    var m = { role:"assistant", content:reply, ts:Date.now() };
    chat.messages.push(m); chat.updated = Date.now(); persist();
    await reveal(chat, m);
    summarizeIfNeeded(chat);
  }catch(e){
    if(last){ last.failed = true; }
    chat.error = "Message nahi gaya: " + e.message;
    persist();
    if(cur() && cur().id===chat.id){ renderMsgs(); }
  }
  var d=$("dots"); if(d) d.remove();
  busy = false; $("send").disabled = false;
  if(cur() && cur().id===chat.id) setStatus("online", true);
}

async function reveal(chat, m){
  var paras = m.content.split(/\n\s*\n/).map(function(p){ return p.trim(); }).filter(Boolean);
  var d=$("dots"); if(d) d.remove();
  for(var i=0;i<paras.length;i++){
    if(!cur() || cur().id!==chat.id) return; // user bahar chala gaya, wapas aane par poori chat dikhegi
    var p = paras[i], narr = isNarr(p);
    if(i>0 && !narr){
      setStatus("typing...", true);
      var dd=document.createElement("div"); dd.className="dots"; dd.id="dots"; dd.innerHTML="<span></span><span></span><span></span>";
      $("msgs").appendChild(dd); scrollDown();
      await sleep(Math.min(1700, 450 + p.length*22));
      dd.remove();
    }
    if(!cur() || cur().id!==chat.id) return;
    var tmp = document.createElement("div");
    var lastPara = i===paras.length-1;
    var fake = { role:"assistant", content:p, ts:m.ts };
    tmp.innerHTML = bubbleHTML(fake,false);
    while(tmp.firstChild) $("msgs").appendChild(tmp.firstChild);
    scrollDown();
    if(!lastPara) await sleep(narr ? 350 : 200);
  }
}

function retry(){
  var chat = cur(); if(!chat || busy) return;
  if(!hasKey()){ openSettings(); return; }
  chat.error = null; clearError();
  var last = chat.messages[chat.messages.length-1];
  if(!last || last.role!=="user"){ toast("Retry ke liye koi message nahi"); return; }
  respond(chat);
}

/* =============== sheets & modals =============== */
function sheet(title, rows){
  var h = title ? '<div class="hd">'+esc(title)+'</div>' : "";
  $("sheet").innerHTML = h + rows.map(function(r,i){ return '<button class="row '+(r.red?"red":"")+'" data-i="'+i+'">'+esc(r.label)+'</button>'; }).join("");
  Array.prototype.forEach.call($("sheet").querySelectorAll("button"), function(b){
    b.onclick = function(){ closeSheet(); rows[+b.getAttribute("data-i")].fn(); };
  });
  $("ovSheet").classList.add("show");
}
function closeSheet(){ $("ovSheet").classList.remove("show"); }
$("ovSheet").addEventListener("click", function(e){ if(e.target===$("ovSheet")) closeSheet(); });

function syncProv(){
  var g = $("fProv").value==="gemini";
  $("grpGem").style.display = g ? "block" : "none";
  $("grpAnth").style.display = g ? "none" : "block";
}
$("fProv").onchange = syncProv;
function openSettings(){
  $("fProv").value=S.provider; $("fGKey").value=S.gKey; $("fGModel").value=S.gModel;
  $("fKey").value=S.apiKey; $("fName").value=S.userName; $("fModel").value=S.model;
  syncProv();
  $("ovSettings").classList.add("show");
}
$("setSave").onclick = function(){
  S.provider=$("fProv").value; S.gKey=$("fGKey").value.trim(); S.gModel=$("fGModel").value.trim() || "gemini-2.5-flash";
  S.apiKey=$("fKey").value.trim(); S.userName=$("fName").value.trim(); S.model=$("fModel").value;
  persist(); $("ovSettings").classList.remove("show"); toast("Save ho gaya ✅");
};
$("setClose").onclick = function(){ $("ovSettings").classList.remove("show"); };

function openMemory(){
  var c=cur(); if(!c) return;
  $("fMem").value = c.memory||""; $("ovMem").classList.add("show");
}
$("memSave").onclick = function(){ var c=cur(); if(c){ c.memory=$("fMem").value.trim(); persist(); } $("ovMem").classList.remove("show"); toast("Memory save ✅"); };
$("memClose").onclick = function(){ $("ovMem").classList.remove("show"); };

function confirmDelete(id){
  var c = chatById(id); if(!c) return;
  if(confirm("Ye chat delete kar dein? Wapas nahi aayegi.")){
    S.chats = S.chats.filter(function(x){ return x.id!==id; });
    if(S.activeId===id){ S.activeId=null; $("app").classList.remove("inchat"); }
    persist(); renderList(); toast("Chat delete ho gayi");
  }
}

$("btnListMenu").onclick = function(){
  sheet("", [
    { label:"💬 Nayi chat", fn:newChat },
    { label:"⚙️ Settings", fn:openSettings }
  ]);
};
$("btnChatMenu").onclick = function(){
  var c=cur(); if(!c) return;
  sheet("Chat options", [
    { label:"💞 Story phase: "+PHASE_NAMES[c.phase], fn:phaseSheet },
    { label:"🧠 Memory dekho / edit karo", fn:openMemory },
    { label:"✏️ Naam badlo", fn:function(){ var n=prompt("Contact ka naam", c.title); if(n&&n.trim()){ c.title=n.trim(); persist(); $("cName").textContent=c.title; $("cAv").textContent=c.title.charAt(0).toUpperCase(); } } },
    { label:"🧹 Chat saaf karo (memory rahegi)", fn:function(){ if(confirm("Sab messages hat jayenge, memory rahegi. Pakka?")){ c.messages=[{role:"assistant",content:"*Heena muskurakar tumhari taraf dekhti hai*\n\nHii 😊 bolo, kya chal raha hai?",ts:Date.now()}]; c.sumIdx=0; c.error=null; persist(); renderMsgs(); } } },
    { label:"🗑️ Chat delete karo", red:true, fn:function(){ confirmDelete(c.id); } },
    { label:"⚙️ Settings", fn:openSettings }
  ]);
};
function phaseSheet(){
  var c=cur(); if(!c) return;
  sheet("Story phase chuno", Object.keys(PHASE_NAMES).map(function(k){
    return { label:(c.phase===k?"✅ ":"")+PHASE_NAMES[k], fn:function(){ c.phase=k; persist(); toast("Phase: "+PHASE_NAMES[k]); } };
  }));
}

/* =============== composer =============== */
var EMOJIS = "😀😁😂🤣😊😍🥰😘😉😎🤩🥳😏😌😴😅😇🙈🙊😳🥺😢😭😤😡🤔🤭🤗🤝👍👏🙏💪👋✌️🤞❤️🧡💛💚💙💜🖤💔💕💞💓💗💖💘🌹🌸🌼☀️🌙⭐✨🔥🎉🎶☕🍫🍕🍔🍦🍵🏍️🚗🏋️📚📱🎧💬🌧️☔🤍😋😜🤪🫶🫂".match(/(?:\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*)/gu) || [];
(function(){
  var h=""; EMOJIS.forEach(function(e){ h+='<button type="button">'+e+'</button>'; });
  $("emo").innerHTML=h;
  $("emo").addEventListener("click", function(ev){
    var b=ev.target.closest("button"); if(!b) return;
    var i=$("input"), s=i.selectionStart||i.value.length, e=i.selectionEnd||i.value.length;
    i.value=i.value.slice(0,s)+b.textContent+i.value.slice(e);
    i.focus(); i.selectionStart=i.selectionEnd=s+b.textContent.length; autosize();
  });
})();
$("emoBtn").onclick = function(){ $("emo").classList.toggle("show"); };

function autosize(){ var i=$("input"); i.style.height="auto"; i.style.height=Math.min(i.scrollHeight,130)+"px"; }
$("input").addEventListener("input", autosize);
$("input").addEventListener("focus", function(){ $("emo").classList.remove("show"); setTimeout(scrollDown,250); });
$("input").addEventListener("keydown", function(e){
  if(e.key==="Enter" && !e.shiftKey && window.matchMedia("(pointer:fine)").matches){ e.preventDefault(); send(); }
});
$("send").onclick = send;
$("btnBack").onclick = closeChat;
$("fab").onclick = newChat;

/* =============== boot =============== */
renderList();
if(S.activeId && chatById(S.activeId)){ openChat(S.activeId); }
else if(!S.chats.length){ if(!hasKey()) openSettings(); }
if("serviceWorker" in navigator && (location.protocol==="https:"||location.hostname==="localhost")){
  navigator.serviceWorker.register("sw.js").catch(function(){});
}
