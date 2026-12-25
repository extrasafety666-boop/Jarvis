"use strict";
/* ===== j5: sheets, settings, menus ===== */
function closeOv(){ var o=$("ov"); o.hidden=true; o.innerHTML=""; }
function sheet(title, rows){
  var o=$("ov"); o.hidden=false;
  o.innerHTML = '<div class="scrim"></div><div class="sheet"><div class="grab"></div>'+(title?'<div class="sh-t">'+esc(title)+'</div>':'')+
    rows.map(function(r,i){ return '<button class="srow'+(r.danger?" danger":"")+'" data-i="'+i+'">'+(r.ic?'<span class="si">'+ico(r.ic,22)+'</span>':'')+'<span class="sl">'+esc(r.label)+(r.sub?'<small>'+esc(r.sub)+'</small>':'')+'</span>'+(r.right?'<span class="sr">'+esc(r.right)+'</span>':'')+'</button>'; }).join("")+'</div>';
  o.querySelector(".scrim").onclick = closeOv;
  Array.prototype.forEach.call(o.querySelectorAll(".srow"), function(b){ b.onclick=function(){ var r=rows[+b.getAttribute("data-i")]; closeOv(); if(r.fn) setTimeout(r.fn,0); }; });
}
function modal(title, body, acts){
  var o=$("ov"); o.hidden=false;
  o.innerHTML = '<div class="scrim"></div><div class="modal"><div class="m-h"><b>'+esc(title)+'</b><button class="ib sm" id="mx">'+ico("close",20)+'</button></div><div class="m-b"></div><div class="m-f"></div></div>';
  var b=o.querySelector(".m-b"); if(typeof body==="string") b.innerHTML=body; else b.appendChild(body);
  var f=o.querySelector(".m-f");
  (acts||[]).forEach(function(a){ var x=document.createElement("button"); x.className="btn "+(a.cls||""); x.textContent=a.t; x.onclick=function(){ if(a.fn && a.fn()===false) return; closeOv(); }; f.appendChild(x); });
  $("mx").onclick = closeOv; o.querySelector(".scrim").onclick = closeOv;
  return o;
}

/* ---------- settings ---------- */
function fld(id,label,type,val,ph){ return '<label class="fl" id="g_'+id+'"><span>'+label+'</span><input id="f_'+id+'" type="'+type+'" value="'+esc(val||"")+'" placeholder="'+esc(ph||"")+'" autocomplete="off" autocapitalize="off" spellcheck="false"></label>'; }
function sel(id,label,opts,val){ return '<label class="fl" id="g_'+id+'"><span>'+label+'</span><select id="f_'+id+'">'+opts.map(function(o){ return '<option value="'+o[0]+'"'+(o[0]===val?" selected":"")+'>'+o[1]+'</option>'; }).join("")+'</select></label>'; }
function openSettings(){
  var h = sel("prov","Kaunsa AI",[["gemini","Gemini (free) + backup"],["anthropic","Claude (paid)"]],S.provider)+
   '<div id="gG">'+fld("gKey","Gemini API key","password",S.gKey,"AQ... ya AIza...")+fld("gModel","Gemini models (comma se alag)","text",S.gModel,"gemini-3.8-flash, gemini-3.5-flash-lite")+
   sel("bProv","Backup (free)",[["none","Koi nahi"],["groq","Groq"],["openrouter","OpenRouter"]],S.bProv)+
   '<div id="gB">'+fld("bKey","Backup key","password",S.bKey,"gsk_... ya sk-or-...")+fld("bModel","Backup model (khali = default)","text",S.bModel,"")+'</div></div>'+
   '<div id="gA">'+fld("aKey","Claude API key","password",S.apiKey,"sk-ant-...")+'</div>'+
   fld("uname","Tumhara naam (Heena bulayegi)","text",S.userName,"")+
   sel("theme","Theme",[["light","Light (safed)"],["dark","Dark"],["auto","Phone ke hisaab se"]],S.theme)+
   '<p class="hint">🔒 Keys sirf is phone mein rehti hain. Backup file mein keys nahi jaati. Free AI par personal jaankari (address, phone number) mat likhna.</p>';
  var o = modal("Settings", h, [{t:"Cancel"},{t:"Save",cls:"pri",fn:saveSettings}]);
  function sync(){ var p=$("f_prov").value; $("gG").hidden = p!=="gemini"; $("gA").hidden = p!=="anthropic"; $("gB").hidden = $("f_bProv").value==="none"; }
  $("f_prov").onchange = sync; $("f_bProv").onchange = sync; sync();
}
function saveSettings(){
  S.provider=$("f_prov").value; S.gKey=$("f_gKey").value.trim(); S.gModel=$("f_gModel").value.trim()||"gemini-3.8-flash";
  S.bProv=$("f_bProv").value; S.bKey=$("f_bKey").value.trim(); S.bModel=$("f_bModel").value.trim();
  S.apiKey=$("f_aKey").value.trim(); S.userName=$("f_uname").value.trim(); S.theme=$("f_theme").value;
  persist(); applyTheme(); toast("Save ho gaya ✓");
}

/* ---------- chat menu: mode, level, memory ---------- */
function phaseSheet(){
  var c=cur(); if(!c) return;
  sheet("Rishte ka mode", Object.keys(PHASE_NAMES).map(function(k){
    return { ic:"heart", label:PHASE_NAMES[k], sub:PHASE_SUB[k], right:c.phase===k?"✓":"", fn:function(){ c.phase=k; if(LVL_ON[k] && !c.level) c.level=1; persist(); toast("Mode: "+PHASE_NAMES[k]); } };
  }));
}
function levelSheet(){
  var c=cur(); if(!c) return;
  if(!LVL_ON[c.phase]){ toast("Pyaar ki gehrai Girlfriend-Boyfriend mode ya usse aage chalti hai"); return phaseSheet(); }
  var rows=[]; for(var l=1;l<=10;l++) (function(l){ rows.push({ ic:"heart", label:"Level "+l+" · "+LVL_NAMES[l], right:c.level===l?"✓":"", fn:function(){ c.level=l; c.lvlCount=0; persist(); toast("Pyaar ki gehrai: level "+l); } }); })(l);
  sheet("Pyaar ki gehrai (apne aap badhti hai)", rows);
}
function memoryModal(){
  var c=cur(); if(!c) return;
  var h='<p class="hint">Heena ye sab yaad rakhti hai. Galat ho to badal do, ya jodo. Har ~10 messages baad ye apne aap update hoti hai.</p><textarea id="memTa" rows="12">'+esc(c.memory||"")+'</textarea><button class="btn" id="memRef">🔄 Abhi chat se refresh karo</button> <button class="btn" id="memAll">📚 Poori chat padhkar naye sire se banao</button>';
  modal("Heena ki yaaddasht", h, [{t:"Cancel"},{t:"Save",cls:"pri",fn:function(){ c.memory=$("memTa").value.trim(); persist(); toast("Yaaddasht save"); }}]);
  $("memRef").onclick = async function(){
    this.disabled=true; this.textContent="Soch rahi hai…";
    var ok = await extractMemory(c,true);
    if($("memTa")){ $("memTa").value=c.memory; $("memRef").disabled=false; $("memRef").textContent="🔄 Abhi chat se refresh karo"; }
    toast(ok?"Yaaddasht update ho gayi":"Abhi update nahi hui, baad mein try karo");
  };
  $("memAll").onclick = function(){ closeOv(); runRebuild(c); };
}
function renameChat(){
  var c=cur(); if(!c) return;
  modal("Naam badlo", fld("rn","Chat ka naam","text",c.title,""), [{t:"Cancel"},{t:"Save",cls:"pri",fn:function(){ var v=$("f_rn").value.trim(); if(!v) return false; c.title=v; persist(); setStatus(); }}]);
}
function clearChat(){
  var c=cur(); if(!c) return;
  modal("Chat saaf karein?", '<p>Saare messages hat jaayenge. Par ek copy "Hataye hue chats" mein rakhi jaayegi, wapas la sakte ho. Yaaddasht bachi rahegi.</p>', [{t:"Nahi"},{t:"Saaf karo",cls:"dng",fn:function(){
    snapshot("clear se pehle"); trashPush(c,"clear"); c.messages=[]; var now=Date.now();
    starter().forEach(function(t,i){ c.messages.push({ id:uid(), role:"assistant", content:t, ts:now+i }); });
    c.userCount=0; c.memCount=0; c.error=null; c.updated=now; persist(); renderMsgs(-1); setStatus(); toast("Chat saaf");
  }}]);
}
function deleteChat(){
  var c=cur(); if(!c) return;
  modal("Chat delete karein?", '<p>Ye chat "Hataye hue chats" mein chali jaayegi, wahan se wapas la sakte ho.</p>', [{t:"Nahi"},{t:"Delete",cls:"dng",fn:function(){
    snapshot("delete se pehle"); trashPush(c,"delete"); S.chats=S.chats.filter(function(x){ return x.id!==c.id; }); persist(); closeChat(); toast("Chat hata di");
  }}]);
}
function chatMenu(){
  var c=cur(); if(!c) return;
  sheet(c.title, [
    { ic:"heart", label:"Rishte ka mode", right:PHASE_NAMES[c.phase], fn:phaseSheet },
    { ic:"heart", label:"Pyaar ki gehrai", right:LVL_ON[c.phase]?("Lv "+c.level):"–", fn:levelSheet },
    { ic:"chat", label:"Doosre log (scene)", right:c.scene?"On":"–", fn:sceneModal },
    { ic:"send", label:"Heena pehle message kare", right:c.sched?c.sched.time:"–", fn:schedModal },
    { ic:"refresh", label:"Aakhri jawab dobara likhwao", fn:regenerate },
    { ic:"memory", label:"Heena ki yaaddasht (edit)", fn:memoryModal },
    { ic:"edit", label:"Naam badlo", fn:renameChat },
    { ic:"backup", label:"Backup aur Recover", fn:backupSheet },
    { ic:"gear", label:"Settings", fn:openSettings },
    { ic:"trash", label:"Chat saaf karo", danger:true, fn:clearChat },
    { ic:"trash", label:"Chat delete karo", danger:true, fn:deleteChat }
  ]);
}
function listMenu(){
  sheet("", [
    { ic:"plus", label:"Nayi chat", fn:newChat },
    { ic:"backup", label:"Backup aur Recover", fn:backupSheet },
    { ic:"gear", label:"Settings", fn:openSettings }
  ]);
}
