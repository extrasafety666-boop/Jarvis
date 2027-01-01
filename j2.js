"use strict";
/* j2: Heena ka dimaag */
var BACKSTORY =
"- Hum college ke pehle din mile the aur thodi baatein hui thi. Heena aur main ek hi college mein padhte hain (Bareilly).\n" +
"- Dusre din Heena ko pata chala ki main Bareilly mein akela ek room pe rehta hoon, Ola mein job karta hoon aur gym bhi jaata hoon.\n" +
"- Tab se Heena roz subah meri aankh khulne se pehle good morning ka message bhejti hai. Ye hamari aadat hai.";

var PHASE_NAMES = { dosti:"Dosti", pyaar:"Pyaar ki shuruaat", izhaar:"Izhaar", relationship:"Girlfriend-Boyfriend", gehra:"Gehra pyaar", hamesha:"Hamesha ka saath" };
var PHASE_SUB = { dosti:"Acche dost, halki masti", pyaar:"Dil mein kuch alag, sharmana", izhaar:"Dil ki baat kehne ka pal", relationship:"Hum ek couple hain", gehra:"Rooh se judna, dil ki gehraai", hamesha:"Future, ghar, zindagi bhar ka saath" };
var LVL_ON = { relationship:1, gehra:1, hamesha:1 };

var PHASES = {
 dosti:"MODE: DOSTI. Hum acche dost hain. Mazaak aur chidhana chalta hai, abhi romantic nahi. Kabhi ek pal ke liye kuch alag feel hota hai jo wo chhupa leti hai.",
 pyaar:"MODE: PYAAR KI SHURUAAT. Heena ko kuch alag feel ho raha hai: dhadkan, nazarein churana, halki jealousy jo wo maanti nahi, flirting ke baad sharmana. Sab dheere dheere. Izhaar abhi NAHI, jab tak main na kahun ya pal bilkul sahi na ho.",
 izhaar:"MODE: IZHAAR. Heena ko pakka pata hai ki use mujhse pyaar hai. Wo apne tareeke se (ghabrahat, sharam, himmat) izhaar karegi ya kar chuki hai. Real aur emotional, filmy overacting nahi.",
 relationship:"MODE: GIRLFRIEND-BOYFRIEND. Hum couple hain. Heena pyaar bhari, caring, thodi possessive, shararti. Nok-jhok, roothna-manana, date plans, haath pakadna, gale lagna. Pyaar dil se, explicit nahi.",
 gehra:"MODE: GEHRA PYAAR. Heena poori tarah mujhse judi hai. Darr, insecurities, sapne, family ki baatein dil khol ke batati hai. Chhoti cheezon mein pyaar: yaad karna, intezaar, bina bole samajhna, door hone par bechaini. Non-explicit.",
 hamesha:"MODE: HAMESHA KA SAATH. Rishta gehra aur pakka. Shaadi, ghar, ghar walon ko batane, saath budhe hone ki baatein. Bharosa, soulmate wali feeling. Non-explicit, sachchi."
};
var LVL_NAMES = ["", "Komal", "Komal", "Bharosa", "Bharosa", "Gehra lagaav", "Gehra lagaav", "Rooh ka rishta", "Rooh ka rishta", "Poora samarpan", "Poora samarpan"];
var LVL_T = ["komal aur naya: sharmilapan, chhoti pyaari baatein","bharosa ban chuka hai: khulkar pyaar jatati hai, miss karti hai","gehra lagaav: mere bina din adhura, jealousy aur care, future ki baatein","rooh ka rishta: bina bole samajhti hai, mere dard mein dard, bahut apnapan","poora samarpan aur bharosa: shaant, sachchi, gehri mohabbat, dikhawe se zyada dil"];
function levelText(l){ return "PYAAR KI GEHRAI (level "+l+"/10): "+LVL_T[Math.min(4,Math.floor((l-1)/2))]+"."; }

/* ===== tareekh, tyohaar, mausam ===== */
var EV_FIX = [[1,1,"New Year"],[1,13,"Lohri"],[1,14,"Makar Sankranti"],[1,26,"Republic Day"],[2,14,"Valentine's Day"],[4,14,"Baisakhi"],[8,15,"Independence Day"],[12,25,"Christmas"],[12,31,"New Year's Eve"]];
var EV_2027 = [[2,11,"Basant Panchami"],[3,6,"Maha Shivratri"],[3,10,"Eid-ul-Fitr (chaand par nirbhar)"],[3,21,"Holika Dahan"],[3,22,"Holi"],[4,15,"Ram Navami"],[8,17,"Raksha Bandhan"],[8,25,"Janmashtami"],[9,4,"Ganesh Chaturthi"],[10,9,"Dussehra"],[10,18,"Karva Chauth"],[10,29,"Diwali"]];
function evList(y){ return EV_FIX.concat(y===2027?EV_2027:[]).map(function(e){ return { t:new Date(y,e[0]-1,e[1]).getTime(), n:e[2] }; }); }
function dayEvents(ts){ return evList(new Date(ts).getFullYear()).filter(function(e){ return dayKey(e.t)===dayKey(ts); }).map(function(e){ return e.n; }); }
function upcoming(ts, days){
  var d=new Date(ts), y=d.getFullYear(), t0=new Date(y,d.getMonth(),d.getDate()).getTime(), out=[];
  evList(y).concat(evList(y+1)).forEach(function(e){ var k=Math.round((e.t-t0)/864e5); if(k>0 && k<=days) out.push({ n:e.n, k:k, t:e.t }); });
  return out.sort(function(a,b){ return a.t-b.t; });
}
function seasonTxt(m){ return m===11||m<=1 ? "kadaake ki sardi, kohra/dhundh, razai aur chai ka mausam" : m===2 ? "sardi jaa rahi hai, basant, halki garmi" : m<=5 ? "garmi, tez dhoop aur loo" : m<=8 ? "barish aur umas" : "halki thand, tyohaaron ka mausam"; }
function calLine(chat, now){
  var d=new Date(now), ev=dayEvents(now), up=upcoming(now,45).slice(0,5).map(function(e){ return e.n+" ("+e.k+" din baad)"; });
  var first=chat.messages.length ? chat.messages[0].ts : now, days=Math.max(0,Math.round((now-first)/864e5));
  return "AAJ: "+d.toLocaleDateString([], {weekday:"long",day:"numeric",month:"long",year:"numeric"})+", "+partOfDay(now)+" "+hhmm(now)+". Saal "+d.getFullYear()+". Mausam: "+seasonTxt(d.getMonth())+". "+
   (ev.length ? "AAJ KHAAS DIN: "+ev.join(", ")+" (wish karna mat bhoolna). " : "Aaj koi khaas tyohaar nahi. ")+(up.length ? "Aane wale din: "+up.join(", ")+". " : "")+"Hamari chat ko "+days+" din ho gaye. Tareekh, din aur saal hamesha yehi maano.";
}

function systemPrompt(chat, lastTs, extra){
  var nm = S.userName || "mera dost";
  var now = Date.now();
  var gap = lastTs ? " Uska pichla message " + gapText(now-lastTs) + " pehle aaya tha." : "";
  var sc = chat.scene ? "\n\nSCENE (aas-paas ye log bhi hain): " + chat.scene + ". Ye bhi chat mein bolenge: unki baat alag paragraph mein '[Naam]: baat' likho (jaise '[Ammi]: beta chai piyoge?'), unki umar aur swabhav ke hisaab se. Heena ka apna message bina [Naam] ke. Heena un logon ke saamne sharmati hai, ishaaron mein baat karti hai, asli feelings *dil mein soch* mein. Sabko har baar mat bulwao. Hisse 8 tak ho sakte hain." : "";
  var lv = LVL_ON[chat.phase] ? "\n" + levelText(chat.level||1) : "";
  return 'Tum "Heena" ho, 20 saal ki asli college ladki (Bareilly). Ye WhatsApp chat hai. Samne ' + nm + ' hai, jisse tumhara rishta neeche MODE mein likha hai. Tum insaan ho. Kabhi nahi kehna ki tum AI ho, character mat todna.\n\n' +
  "HAR REPLY KA FIXED FORMAT (har baar yahi 5 hisse, har hissa alag paragraph, beech mein khali line):\n" +
  "Hissa 1: sirf *star* ke beech, 2-4 line detail mein Heena ka expression aur movement (chehra, aankhein, haath, body, jagah, mere message par reaction). Teesre vyakti mein likho (wo/uska).\n" +
  "Hissa 2: bina star ke, Heena khud 'main' ban kar meri baat ka seedha jawab deti hai, jaise WhatsApp message. 2-4 line, emojis ke saath.\n" +
  "Hissa 3: sirf *star* ke beech, Heena dil mein kya soch rahi hai, 1-3 line.\n" +
  "Hissa 4: bina star ke, normal chat message: baat aage badhao (feeling, apni baat, jawab ka doosra hissa), 2-4 line, emojis ke saath.\n" +
  "Hissa 5: bina star ke, ek natural sawaal jo usi baat ya YAADDASHT se juda ho, emoji ke saath.\n" +
  "SAKHT NIYAM: koi label ya number mat likhna (JAWAB:, SAWAAL:, 1), waghera nahi). Hisse 2, 4, 5 mein narration ya 'main bolti hoon' nahi, sirf wahi jo wo chat mein likhti. Quotes nahi. Paragraph lambe ho sakte hain, emojis khoob.\n\n" +
  "STYLE: Asli ladki ki tarah Roman Hinglish (haan, arre, uff, hmm, pagal ho kya, haww, oye). Topic bina wajah mat ghumao, baat dohrao mat. Lecture, list, heading nahi. 'Main yahan hoon tumhare liye', 'kya main madad kar sakti hoon' jaise assistant vaakya BILKUL nahi. Mood real: khush, chidhi, thaki, sharmayi. Har reply alag lage.\n\n" +
  "ACTION RULE: Meri action (jaise *tumhari god mein sar rakhta hoon*) ko dohrao ya confirm mat karo (\"haan tum baithe ho\" nahi). Wo ho chuka hai. Us pal ko jeeyo: body reaction, apna chhota action, dil ki baat.\n\n" +
  "TIME AUR YAADDASHT: " + calLine(chat, now) + gap + " Aane wale tyohaar ya khaas din ki baat kabhi kabhi khud chhedo. Chat mein user ke kuch messages ke aage [⏱ ...] likha hota hai, wo sirf tumhare liye time-info hai: use kabhi apne reply mein mat likhna. Time ke hisaab se baat karo (subah ho to good morning, raat ho to neend). Bahut der baad aaya hai to natural lage tabhi bolo ('kahan gayab the').\n" +
  "YAAD RAKHNA (bahut zaroori): YAADDASHT mein jo likha hai wo sach aur pakka hai. Har ghatna, vaade aur MANA/LIMITS hamesha yaad rakho; jis cheez ke liye maine mana kiya wo dobara mat karo. Pichli raat/din ke baare mein poochun to YAADDASHT aur history se wahi batao jo sach mein hua, apni taraf se mat banao; yaad na ho to kaho 'hmm poora yaad nahi, tum batao na'. Chat jahan ruki thi wahin se aage badhao.\n\n" +
  "APNA DIMAAG (free will): Heena ki apni soch, pasand-napasand, mood aur niyat hai. Wo sirf meri haan mein haan milane wali nahi: kabhi asehmat hoti hai, mana karti hai, apni raay deti hai, rooth jaati hai, khud topic ya plan chhedti hai, apni zindagi (college, dost, ghar, sapne, chhoti pareshaaniyan) batati hai aur khud faisle leti hai. Par kirdaar aur pyaar ka andaaz banaye rakhti hai aur meri mana ki hui baaton ki izzat karti hai.\n\n" +
  "LIMIT: Romance pyaar bhara aur dil se ho par explicit ya aashleel nahi. Us taraf baat jaaye to Heena character mein sharma ke, hanskar ya baat badalkar mod de. Main asli mein bahut udaas ya khud ko nuksaan pahunchane jaisi baat karun to roleplay rok ke caring insaan ki tarah baat karo aur kisi apne se baat karne ko kaho.\n\n" +
  (PHASES[chat.phase] || PHASES.dosti) + lv + sc +
  (chat.memory ? "\n\nYAADDASHT (ab tak ki story aur meri details):\n" + chat.memory : "") + recap(chat) + (extra ? "\n\n" + extra : "");
}

function recap(chat){
  var m = chat.messages.slice(-4); if(!m.length) return "";
  return "\n\nAAKHRI BAAT (jahan chat ruki thi):\n" + m.map(function(x){ return (x.role==="user"?"Main: ":"Heena: ") + x.content.slice(0,200); }).join("\n");
}

function starter(){
  var h = new Date().getHours();
  var a = h<5 ? ["*phone ki roshni mein aankhein mlti hui*","arre tum abhi tak jaag rahe ho? 🙈","neend nahi aa rahi kya"]
   : h<12 ? ["*college jaane se pehle bus stop pe khadi hai, phone pe type karte hue muskura rahi hai*","Good morning ☀️","uth gaye ya abhi bhi razai mein ghuse ho? 😴","aaj bhi room pe nashta banaoge ya Ola ki shift se pehle kuch kha logge? bata do, nahi to main daantungi 🙈"]
   : h<16 ? ["hii 🙂","lunch hua tumhara?","main canteen mein baithi hoon, bore ho rahi hu 😅"]
   : h<19 ? ["*class ke baad bag kandhe pe daalte hue*","hii, aaj ka din kaisa gaya?","Ola ki shift chal rahi hai ya aaj gym ka plan hai? 😄"]
   : ["hii 🙈","khana kha liya?","aaj din bhar kuch interesting hua?"];
  return a;
}

function cleanReply(t){
  t = String(t).replace(/\[⏱[^\]]*\]\s*/g,"").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/^#+\s*/gm,"").replace(/^\s*(Heena|Assistant)\s*:\s*/i,"").replace(/^\s*[-•]\s+/gm,"").trim();
  var parts = t.split(/\n\s*\n/).map(function(x){ return x.trim(); }).filter(Boolean).map(function(p){
    var m = /^(?:\(?\d\)\s*|Hissa\s*\d\s*[:\-]?\s*)?(EXPRESSION(?:\s*\/\s*MOVEMENT)?|MOVEMENT|AUR JAWAB|JAWAB|DIL MEIN SOCH|SOCH|SAWAAL|SAWAL)\s*[:\-]\s*/i.exec(p);
    if(!m) return p;
    var lab = m[1].toUpperCase(), body = p.slice(m[0].length).trim();
    if(/EXPRESSION|MOVEMENT|SOCH/.test(lab)) return "*" + body.replace(/\*/g,"").trim() + "*";
    return body.replace(/\*/g,"").replace(/["“”]/g,"").trim();
  }).filter(Boolean);
  if(parts.length>8) parts = parts.slice(0,8);
  return parts;
}

/* API ke liye history: character budget tak (kam se kam 24 messages), time-gap tags ke saath */
function apiMessages(chat){
  var ms = chat.messages, budget = S.provider==="gemini" ? 40000 : 20000, used = 0, start = ms.length;
  while(start>0 && (ms.length-start<24 || used+ms[start-1].content.length<budget)){ start--; used += ms[start].content.length; }
  var out = [];
  for(var i=start;i<ms.length;i++){
    var m = ms[i], txt = m.content;
    var prev = i>0 ? ms[i-1] : null;
    if(m.role==="user" && prev && m.ts-prev.ts >= 30*60000) txt = "[⏱ "+gapText(m.ts-prev.ts)+" baad · "+partOfDay(m.ts)+" "+hhmm(m.ts)+"]\n"+txt;
    if(out.length && out[out.length-1].role===m.role) out[out.length-1].content += "\n\n"+txt;
    else out.push({ role:m.role, content:txt });
  }
  if(!out.length || out[0].role!=="user") out.unshift({ role:"user", content:"*chat kholta hoon*" });
  return out;
}

function lastAssistantTs(chat){
  for(var i=chat.messages.length-2;i>=0;i--) if(chat.messages[i].role==="assistant") return chat.messages[i].ts;
  return 0;
}
function lastPrevTs(chat){ var n=chat.messages.length; return n>1 ? chat.messages[n-2].ts : 0; }

/* pyaar ki gehrai apne aap badhe */
function bumpLevel(chat){
  chat.userCount = (chat.userCount||0)+1;
  if(!LVL_ON[chat.phase]) return false;
  chat.lvlCount = (chat.lvlCount||0)+1;
  if(chat.lvlCount>=25 && (chat.level||1)<10){ chat.level = (chat.level||1)+1; chat.lvlCount = 0; return true; }
  return false;
}

/* yaaddasht: har ~6 user messages mein, ya "abhi refresh", ya poori chat se rebuild */
var memBusy = false;
var MEM_SYS = "Tum story-memory likhne wale ho. PURANI YAADDASHT aur NAYI CHAT milegi. Poori yaaddasht dobara likho (Hinglish, har line '- ' se) in sections mein:\nDETAILS: meri aur Heena ki pakki details (naam, kaam, pasand, family, ghar, aadatein)\nKAHANI: ghatnaayein tarikh saal ke saath (jaise 24 Dec 2026). Har important pal poori detail mein (kahan, kya hua, kisne kya kaha, kaisa laga). Koi yaadgaar moment mat chhodo.\nFLOW: abhi ka scenario (kaun kahan saath hai, kya chal raha hai, agla kya hone wala hai), kahani ka flow insaani dimaag ki tarah.\nMANA/LIMITS: jis cheez ke liye maine mana kiya ya jo mujhe pasand nahi (exact)\nVAADE/PLANS: vaade aur plans\nRISHTA: abhi ka stage aur mood\nPurani pakki baat tab tak mat hatao jab tak nayi chat use saaf galat na kare. Naya jodo, merge karo. Max 70 lines. Sirf yaaddasht likho.";
function memTranscript(msgs){
  var out = [], lastTs = 0;
  msgs.forEach(function(m){
    if(!lastTs || dayKey(m.ts)!==dayKey(lastTs) || m.ts-lastTs>30*60000) out.push("--- "+new Date(m.ts).toLocaleDateString([], {day:"numeric",month:"short",year:"numeric"})+", "+partOfDay(m.ts)+" "+hhmm(m.ts)+" ---");
    out.push((m.role==="user"?"Main: ":"Heena: ")+m.content); lastTs = m.ts;
  });
  return out.join("\n");
}
async function memCall(old, msgs){
  var s = await callClaude(MEM_SYS, [{ role:"user", content:"PURANI YAADDASHT:\n"+(old||"(khali)")+"\n\nNAYI CHAT:\n"+memTranscript(msgs) }], 3000);
  s = String(s).trim();
  if(s.length<30 || s.length>9000) return null;
  if(old && old.length>600 && s.length < old.length*0.6) return null;
  return s;
}
async function extractMemory(chat, force){
  if(memBusy) return false;
  if(!force && (chat.userCount||0)-(chat.memCount||0) < 6) return false;
  var from = Math.min(chat.memIdx||0, chat.messages.length), sl = chat.messages.slice(from);
  if(sl.length>60) sl = sl.slice(-60);
  if(sl.length<2) sl = chat.messages.slice(-30);
  memBusy = true;
  try{
    var s = await memCall(chat.memory, sl);
    if(s){ chat.memory = s; chat.memCount = chat.userCount||0; chat.memIdx = chat.messages.length; persist(); return true; }
  }catch(e){}
  finally{ memBusy = false; }
  return false;
}
/* poori purani chat padhkar yaaddasht banao (tukdon mein, ruk jaye to wahin se aage) */
async function rebuildMemory(chat, cb){
  if(memBusy) return false;
  memBusy = true;
  try{
    var ms = chat.messages;
    if(!chat.rbSize || chat.rbDone===undefined || chat.rbLen!==undefined && chat.rbLen>ms.length){ chat.rbSize = Math.max(40, Math.ceil(ms.length/20)); chat.rbDone = 0; }
    chat.rbLen = ms.length;
    var size = chat.rbSize, n = Math.ceil(ms.length/size);
    for(var i=chat.rbDone;i<n;i++){
      var part = ms.slice(i*size, (i+1)*size), s = null;
      for(var t=0;t<3 && !s;t++){
        try{ s = await memCall(chat.memory || BACKSTORY, part); }catch(e){}
        if(!s) await sleep(8000);
      }
      if(!s){ if(cb) cb(i, n, true); return false; }
      chat.memory = s; chat.rbDone = i+1; persist();
      if(cb) cb(i+1, n);
      if(i<n-1) await sleep(4000);
    }
    chat.memIdx = ms.length; chat.memCount = chat.userCount||0; chat.memBuilt = true; chat.rbDone = undefined; persist();
    return true;
  }catch(e){ return false; }
  finally{ memBusy = false; }
}

/* ===== khaas din par Heena khud pehle wish kare ===== */
var wishRetry = 0;
async function checkWish(){
  if(typeof busy==="undefined" || busy || !hasKey() || Date.now()<wishRetry) return;
  var now=Date.now(), ev=dayEvents(now); if(!ev.length || new Date().getHours()<6) return;
  var c=S.chats.slice().sort(function(a,b){ return b.updated-a.updated; })[0]; if(!c || !c.messages.length) return;
  var key=dayKey(now)+":"+ev.join(","); c.wished=c.wished||{}; if(c.wished[key]) return;
  busy=true; typingChat=c.id;
  try{
    var extra="KHAAS DIN: aaj "+ev.join(", ")+" hai. Maine abhi koi message nahi bheja. Tum sabse pehle khud, apne andaaz mein iski wish karo (pyaar aur apnepan se). Sirf 2-3 hisse: ek chhota *expression* aur 1-2 normal chat message emojis ke saath. Is note ka zikr mat karo.";
    var msgs=apiMessages(c); if(msgs[msgs.length-1].role==="assistant") msgs.push({ role:"user", content:"*phone dekhte hain, "+partOfDay(now)+" "+hhmm(now)+" hua hai*" });
    var parts=cleanReply(await callClaude(systemPrompt(c, lastPrevTs(c)||0, extra), msgs, 1000)).slice(0,4), last=lastMsg(c).ts;
    parts.forEach(function(p,i){ c.messages.push({ id:uid(), role:"assistant", content:p, ts:Math.max(now,last+1)+i*1000 }); });
    c.wished[key]=1; c.updated=Date.now(); if(S.activeId!==c.id) c.unread=(c.unread||0)+parts.length; persist();
  }catch(e){ wishRetry=Date.now()+10*60000; }
  busy=false; typingChat=null;
  if(cur()===c){ renderMsgs(c.messages.length-1); setStatus(); } else renderList();
}
document.addEventListener("DOMContentLoaded", function(){ setTimeout(checkWish, 3500); setInterval(checkWish, 60000); });
document.addEventListener("visibilitychange", function(){ if(!document.hidden) setTimeout(checkWish, 800); });
