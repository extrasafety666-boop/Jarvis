"use strict";
/* ===== j4: chat list, chat screen, bhejna, jawab ===== */
function fixChat(c){
  c.id = c.id || uid(); c.title = c.title || "Heena";
  if(!PHASE_NAMES[c.phase]) c.phase = "dosti";
  c.level = Math.min(10, Math.max(1, c.level||1));
  c.lvlCount = c.lvlCount||0; c.userCount = c.userCount||0; c.memCount = c.memCount||0;
  c.memory = c.memory || ""; c.updated = c.updated || Date.now(); c.error = c.error || null;
  var out = [];
  (c.messages||[]).forEach(function(m){
    if(!m || !m.content) return;
    var parts = m.role==="assistant" ? String(m.content).split(/\n\s*\n/).filter(function(x){ return x.trim(); }) : [m.content];
    parts.forEach(function(p){ out.push({ id:(m.id && parts.length===1) ? m.id : uid(), role:m.role==="user"?"user":"assistant", content:p.trim(), ts:m.ts||Date.now() }); });
  });
  c.messages = out;
  return c;
}
function lastMsg(c){ return c.messages[c.messages.length-1]; }

/* ---------- list ---------- */
function avatarHTML(c){ return '<div class="avatar">'+esc((c.title||"H").charAt(0).toUpperCase())+'</div>'; }
function renderList(){
  var q = ($("searchIn").value||"").trim().toLowerCase();
  var chats = S.chats.slice().sort(function(a,b){ return b.updated-a.updated; });
  if(q) chats = chats.filter(function(c){ return (c.title||"").toLowerCase().indexOf(q)>=0 || c.messages.some(function(m){ return m.content.toLowerCase().indexOf(q)>=0; }); });
  if(!chats.length){
    var snaps = getSnaps();
    $("list").innerHTML = '<div class="empty"><b>'+(q?"Kuch nahi mila":"Abhi koi chat nahi")+'</b>'+(q?"Doosra shabd try karo.":"Neeche + dabake Heena se nayi baat shuru karo.")+
      (!q && snaps.length ? '<br><button class="btn" id="recoverBtn">Purani chats wapas laao</button>' : '')+'</div>';
    var rb=$("recoverBtn"); if(rb) rb.onclick = function(){ restoreSheet(); };
    return;
  }
  $("list").innerHTML = chats.map(function(c){
    var m = lastMsg(c), pv = m ? m.content.replace(/\*/g,"") : "Nayi chat";
    if(q){ var hit = c.messages.filter(function(x){ return x.content.toLowerCase().indexOf(q)>=0; })[0]; if(hit) pv = hit.content.replace(/\*/g,""); }
    return '<div class="item" data-id="'+c.id+'">'+avatarHTML(c)+'<div class="mid"><div class="r1"><span class="nm">'+esc(c.title)+'</span><span class="tm">'+(m?listTime(m.ts):"")+'</span></div>'+
      '<div class="pv">'+(m && m.role==="user" ? ticks(c.messages.length && m===lastMsg(c) && !c.error ? "dbl":"one") : "")+'<span class="pt">'+esc(pv)+'</span>'+(c.unread?'<span class="badge">'+c.unread+'</span>':'')+'</div></div></div>';
  }).join("");
}

/* ---------- chat screen ---------- */
var busy = false, typingChat = null;
var WN_COL = ["#c2185b","#1565c0","#6a1b9a","#e65100","#00796b","#558b2f"];
function msgWho(c,m){ if(m.role==="user") return ""; var x=/^\[([^\]]{1,30})\]:\s*/.exec(m.content); return x ? x[1] : (c.scene ? "Heena" : ""); }
function wnColor(n){ var h=0; for(var i=0;i<n.length;i++) h=(h*31+n.charCodeAt(i))%997; return WN_COL[h%WN_COL.length]; }
function rowHTML(c, i, popFrom){
  var m = c.messages[i], prev = c.messages[i-1], h = "";
  if(!prev || dayKey(prev.ts)!==dayKey(m.ts)) h += '<div class="chip day">'+esc(dayLabel(m.ts))+'</div>';
  var pop = i>=popFrom ? " pop" : "";
  if(isNarr(m.content)){ return h+'<div class="narr'+pop+'" data-id="'+m.id+'"><span>'+inline(m.content.replace(/^\(|\)$/g,""))+'</span></div>'; }
  var who = msgWho(c,m), body = m.role==="user" ? m.content : m.content.replace(/^\[([^\]]{1,30})\]:\s*/,"");
  var first = !prev || prev.role!==m.role || isNarr(prev.content) || dayKey(prev.ts)!==dayKey(m.ts) || msgWho(c,prev)!==who;
  var tk = "";
  if(m.role==="user"){
    var seen = c.messages.slice(i+1).some(function(x){ return x.role==="assistant"; });
    tk = ticks(seen ? "blue" : (c.error && i===c.messages.length-1 ? "one" : "dbl"));
  }
  return h+'<div class="row '+(m.role==="user"?"out":"in")+(first?" first":"")+pop+'" data-id="'+m.id+'"><div class="b">'+(first && who ? '<div class="wn" style="color:'+wnColor(who)+'">'+esc(who)+'</div>' : '')+inline(body)+'<span class="meta">'+hhmm(m.ts)+tk+'</span></div></div>';
}
function renderMsgs(popFrom){
  var c = cur(); if(!c) return;
  var box = $("msgs"), nearBottom = box.scrollHeight-box.scrollTop-box.clientHeight < 140;
  var from = Math.max(0, c.messages.length-300), h = from>0 ? '<div class="chip">Purane messages chhupe hain</div>' : '';
  for(var i=from;i<c.messages.length;i++) h += rowHTML(c,i,(popFrom==null||popFrom<0)?1e9:popFrom);
  if(busy && typingChat===c.id) h += '<div class="row in first pop" id="typing"><div class="b dots"><i></i><i></i><i></i></div></div>';
  box.innerHTML = h;
  if(popFrom!=null || nearBottom || popFrom===-1) box.scrollTop = box.scrollHeight;
  var er = $("banner");
  if(c.error){ er.hidden=false; er.innerHTML='<span>'+esc(c.error)+'</span><button class="btn sm" id="retryBtn">Retry</button>'; $("retryBtn").onclick=retry; }
  else er.hidden=true;
}
function setStatus(){
  var c = cur(); if(!c) return;
  $("cname").textContent = c.title; $("cav").textContent = (c.title||"H").charAt(0).toUpperCase();
  var st = $("cstatus");
  if(busy && typingChat===c.id){ st.textContent = "typing…"; st.className="st on"; return; }
  var last = null; for(var i=c.messages.length-1;i>=0;i--) if(c.messages[i].role==="assistant"){ last=c.messages[i]; break; }
  if(last && Date.now()-last.ts < 4*60000){ st.textContent = "online"; st.className="st on"; }
  else { st.textContent = last ? "last seen "+(dayKey(last.ts)===dayKey(Date.now())?"aaj":dayLabel(last.ts))+" "+hhmm(last.ts) : "Heena"; st.className="st"; }
}
function openChat(id){
  S.activeId = id; var oc=chatById(id); if(oc) oc.unread=0; persist(); $("app").classList.add("inchat");
  $("input").value = ""; autosize(); $("emo").hidden = true;
  setStatus(); renderMsgs(-1); setTimeout(function(){ memOffer(oc); },900);
}
function closeChat(){
  S.activeId = null; $("app").classList.remove("inchat"); $("emo").hidden = true; renderList(); persist();
}
function newChat(){
  var now = Date.now(), msgs = starter().map(function(t,i){ return { id:uid(), role:"assistant", content:t, ts:now+i }; });
  var c = fixChat({ id:uid(), title:"Heena", phase:"dosti", memory:BACKSTORY, updated:now, messages:msgs });
  S.chats.push(c); persist(); renderList(); openChat(c.id);
}

/* ---------- bhejna aur jawab ---------- */
function autosize(){ var t=$("input"); t.style.height="auto"; t.style.height=Math.min(t.scrollHeight,120)+"px"; $("send").classList.toggle("idle", !t.value.trim()); }
async function send(){
  var c = cur(); if(!c || busy) return;
  var text = $("input").value.trim(); if(!text) return;
  if(!hasKey()){ openSettings(); toast("Pehle key daalo"); return; }
  $("input").value = ""; autosize(); $("emo").hidden = true;
  c.messages.push({ id:uid(), role:"user", content:text, ts:Date.now() });
  c.updated = Date.now(); c.error = null;
  var up = bumpLevel(c); parseSched(c, text);
  persist(); renderMsgs(c.messages.length-1);
  if(up) setTimeout(function(){ toast("💗 Pyaar ki gehrai badh gayi: level "+c.level+" ("+LVL_NAMES[c.level]+")"); }, 1500);
  respond(c);
}
async function respond(c){
  if(busy) return; busy = true; typingChat = c.id;
  c.error = null; setStatus(); if(cur()===c) renderMsgs(-1);
  var t0 = Date.now(), reply;
  try{
    reply = await callClaude(systemPrompt(c, lastPrevTs(c)), apiMessages(c), 1400);
  }catch(e){
    busy = false; typingChat = null;
    c.error = e.message || "Kuch gadbad hui"; persist();
    if(cur()===c){ setStatus(); renderMsgs(-1); }
    return;
  }
  var parts = cleanReply(reply);
  if(!parts.length) parts = ["hmm 🙈"];
  var wait = Math.max(0, 900 - (Date.now()-t0));
  if(wait) await sleep(wait);
  for(var i=0;i<parts.length;i++){
    if(i>0){ await sleep(isNarr(parts[i]) ? 500 : Math.min(2200, 500 + parts[i].length*22)); }
    if(!chatById(c.id)) break;
    c.messages.push({ id:uid(), role:"assistant", content:parts[i], ts:Date.now() });
    c.updated = Date.now();
    if(i===parts.length-1){ busy = false; typingChat = null; }
    persist();
    if(cur()===c){ renderMsgs(c.messages.length-1); setStatus(); }
    else renderList();
  }
  busy = false; typingChat = null;
  if(cur()===c) setStatus();
  extractMemory(c, false);
}
function retry(){ var c=cur(); if(!c||busy) return; c.error=null; respond(c); }
function regenerate(){
  var c = cur(); if(!c || busy) return;
  var n = 0; while(c.messages.length && lastMsg(c).role==="assistant"){ c.messages.pop(); n++; }
  if(!n || !c.messages.length){ toast("Dobara likhwane ke liye koi jawab nahi"); return; }
  persist(); renderMsgs(-1); respond(c);
}

/* ---------- message long-press ---------- */
(function(){
  var tm = null, sx = 0, sy = 0;
  function row(e){ return e.target.closest ? e.target.closest(".row,.narr") : null; }
  function cancel(){ clearTimeout(tm); tm = null; }
  document.addEventListener("DOMContentLoaded", function(){
    var box = $("msgs");
    box.addEventListener("pointerdown", function(e){
      var r = row(e); if(!r) return; sx=e.clientX; sy=e.clientY; cancel();
      tm = setTimeout(function(){ tm=null; msgActions(r.getAttribute("data-id")); }, 480);
    });
    box.addEventListener("pointermove", function(e){ if(tm && (Math.abs(e.clientX-sx)>8 || Math.abs(e.clientY-sy)>8)) cancel(); });
    ["pointerup","pointercancel","scroll"].forEach(function(n){ box.addEventListener(n, cancel, true); });
    box.addEventListener("contextmenu", function(e){ if(row(e)) e.preventDefault(); });
  });
})();
function msgActions(id){
  var c = cur(); if(!c) return;
  var m = c.messages.filter(function(x){ return x.id===id; })[0]; if(!m) return;
  if(navigator.vibrate) try{ navigator.vibrate(15); }catch(e){}
  sheet("Message", [
    { ic:"copy", label:"Copy", fn:function(){ copyText(m.content.replace(/^\*|\*$/g,"")); } },
    { ic:"trash", label:"Ye message hatao", danger:true, fn:function(){
        c.messages = c.messages.filter(function(x){ return x.id!==id; }); persist(); renderMsgs(); setStatus(); toast("Message hata diya"); } }
  ]);
}
