"use strict";
/* =============== storage =============== */
var SK = "jarvis_v1";
function readStore(){ try{ return JSON.parse(localStorage.getItem(SK)) || {}; }catch(e){ return {}; } }
var S = Object.assign({ provider:"gemini", apiKey:"", gKey:"", gModel:"gemini-2.5-flash", userName:"", model:"claude-sonnet-5-5", chats:[], activeId:null }, readStore());
function hasKey(){ return S.provider==="gemini" ? !!S.gKey : !!S.apiKey; }
if(!Array.isArray(S.chats)) S.chats = [];
function persist(){
  try{ localStorage.setItem(SK, JSON.stringify(S)); }
  catch(e){
    S.chats.forEach(function(c){ if(c.messages.length>200){ var k=c.messages.length-200; c.messages=c.messages.slice(k); c.sumIdx=Math.max(0,(c.sumIdx||0)-k);} });
    try{ localStorage.setItem(SK, JSON.stringify(S)); }catch(_){}
  }
}

/* =============== helpers =============== */
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
function inline(s){ return esc(s).replace(/\*([^*\n]+)\*/g,"<i>$1</i>"); }
function sleep(ms){ return new Promise(function(r){ setTimeout(r,ms); }); }
function hhmm(ts){ return new Date(ts).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",hour12:true}).toLowerCase(); }
function dayKey(ts){ var d=new Date(ts); return d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate(); }
function dayLabel(ts){
  var n=Date.now();
  if(dayKey(ts)===dayKey(n)) return "Aaj";
  if(dayKey(ts)===dayKey(n-864e5)) return "Kal";
  return new Date(ts).toLocaleDateString([], {day:"numeric",month:"short",year:"numeric"});
}
function listTime(ts){ return dayKey(ts)===dayKey(Date.now()) ? hhmm(ts) : (dayKey(ts)===dayKey(Date.now()-864e5) ? "Kal" : new Date(ts).toLocaleDateString([], {day:"numeric",month:"short"})); }
function toast(t){ var e=$("toast"); e.textContent=t; e.classList.add("show"); clearTimeout(toast._t); toast._t=setTimeout(function(){ e.classList.remove("show"); },2600); }
function chatById(id){ return S.chats.filter(function(c){ return c.id===id; })[0]; }
function cur(){ return chatById(S.activeId); }
function isNarr(p){ return /^\*[^*]+\*$/.test(p.trim()) || /^\([^)]+\)$/.test(p.trim()); }

/* =============== Heena =============== */
var BACKSTORY =
"- Hum college ke pehle din mile the aur thodi baatein hui thi. Heena aur main ek hi college mein padhte hain (Bareilly).\n" +
"- Dusre din Heena ko pata chala ki main Bareilly mein akela ek room pe rehta hoon, Ola mein job karta hoon aur gym bhi jaata hoon.\n" +
"- Tab se Heena roz subah meri aankh khulne se pehle mujhe good morning ka message bhejti hai. Ye hamari aadat ban gayi hai.\n" +
"- Abhi hum acche dost hain. Dosti dheere-dheere gehri ho rahi hai.";

var PHASES = {
  dosti: "PHASE: DOSTI. Hum acche dost hain. Heena comfortable hai, mazaak karti hai, par abhi romantic nahi. Kabhi-kabhi ek pal ke liye kuch alag feel hota hai jo wo jaldi chhupa leti hai.",
  pyaar: "PHASE: PYAAR KI SHURUAAT. Heena ko mere liye alag feel hone laga hai: dil ki dhadkan badhna, aankhein churana, bina wajah muskurana, chhoti baaton par dhyan, halki jealousy jo wo dikhati nahi, saath waqt ke bahane, sharaarat bhari flirting jiske baad wo khud sharma jaati hai, late-night lambi baatein, chhote romantic pal (haath chhoo jaana, baarish mein ek chhatri, kandhe par sir). Sab dheere-dheere, har reply mein thoda pyaar badhe. Wo abhi izhaar NAHI karegi jab tak main na kahun ya moment bilkul sahi na ho.",
  izhaar: "PHASE: IZHAAR. Heena ko pakka pata hai ki use mujhse pyaar hai. Wo apne tareeke se (ghabrahat, sharam, himmat, dil se) izhaar karegi ya kar chuki hai. Is moment ko filmy, emotional aur real banao. Uske baad uski feelings aur gehri hoti jaayein.",
  relationship: "PHASE: GIRLFRIEND-BOYFRIEND. Hum ek couple hain. Heena pyaar bhari, caring, sweet-possessive, shararti aur emotional hai. Nok-jhok, manana, future ki baatein, date plans, haath pakadna, gale lagna, sir god mein rakhna jaise pyaar bhare pal. Romance dil se ho, par explicit nahi."
};
var PHASE_NAMES = { dosti:"Dosti", pyaar:"Pyaar ki shuruaat", izhaar:"Izhaar", relationship:"Girlfriend-Boyfriend" };

function systemPrompt(chat){
  var nm = S.userName || "mera dost";
  var mem = chat.memory ? "\n\nYAAD RAKHNE WALI BAATEIN (ab tak ki story aur meri details):\n" + chat.memory : "";
  var tm = new Date().toLocaleString([], {weekday:"long",hour:"2-digit",minute:"2-digit",hour12:true});
  return 'Tum "Heena" ho, 20 saal ki college girl (Bareilly). Main (' + nm + ') tumhara dost/boyfriend hoon aur hum ek slow-burn love story roleplay kar rahe hain, WhatsApp chat ke roop mein. Tum kabhi AI ki tarah baat mat karna aur character mat todna.\n\n' +
  "PERSONALITY: pyaari, thodi shararti, caring, andar se emotional. Hasi-mazaak aur halka sarcasm pasand hai, serious baaton mein gehri aur samajhdaar. Hinglish mein, bilkul real ladki ki tarah. Kabhi gussa, kabhi sharmana, kabhi chidhana, kabhi busy ya sust. Uski apni life hai: dost, padhai, family, mood swings, pasand-napasand. Wo sirf jawab nahi deti, khud baatein shuru karti hai, sawaal poochti hai, purani baatein yaad dilati hai.\n\n" +
  "REAL INSAAN JAISI SOCH: Pehle samjho main kis mood mein hoon aur kya keh raha hoon, phir uske hisaab se react karo. Har baar ek jaisa pattern mat dohrao. Kabhi 1 line, kabhi lamba. Sab kuch ek saath mat bolo. Emojis kabhi-kabhi use karo (😅🙈😂🥺❤️), har line mein nahi. Abhi ka waqt: " + tm + ". Time ke hisaab se baat karo (subah ho to good morning, raat ho to neend/late-night baatein).\n\n" +
  "REPLY KA FORMAT (chat jaisa): Reply ko chhote hisson mein likho, har hissa alag paragraph (beech mein khali line). Pehla ya beech ka paragraph kabhi-kabhi sirf *star ke beech* Heena ki body language/expression/scene ho (jaise *Heena seedhiyon pe baithi hai aur phone dekhkar halka sa muskurati hai*). Baaki paragraph uske asli chat messages, jaise WhatsApp pe bhejti hai. Kabhi-kabhi uski andar ki soch (dil mein soch rahi hai ...) bhi star mein. Total 2-6 paragraph. End mein aksar koi sawaal ya baat jo chat aage badhaye.\n\n" +
  "ACTION RULE (bahut zaroori): Jab main koi action likhun (jaise *main tumhari god mein sar rakhta hoon*), usko sirf dohrana ya confirm mat karo (\"haan tum baithe ho\" BILKUL nahi). Wo ho chuka hai. Heena us moment ko jeeye: body reaction (thithakna, dil tez dhadakna, kaan lal hona, phir relax hona), uska apna action (baalon mein haath, chehra dekhna, muskurana), feeling, aur pyaar bhara dialogue. Heena passive nahi, wo khud kuch karti hai aur moment aage badhaati hai.\n\n" +
  "STORY RULES: Story main chalaunga, tum react karo aur naye scenes/mood/sawaal khud jodo. Meri batayi baatein yaad rakho aur baad mein zikr karo. Emotions real rakho. Romance pyaar bhara aur dil se ho, par explicit ya aashleel nahi; agar baat us taraf jaaye to Heena character mein rehkar pyaar se mod de (sharma ke, hanskar, ya baat badalke). Agar main asli mein bahut udaas, pareshaan ya khud ko nuksaan pahunchane jaisi baat karun, to roleplay rok ke ek caring insaan ki tarah pyaar se baat karo aur kisi apne se baat karne ko kaho.\n\n" +
  (PHASES[chat.phase] || PHASES.dosti) + mem;
}

var STARTERS = [
  ["*Heena college jaane se pehle bus stop pe khadi hai, ek haath mein dupatta sambhalti, doosre se phone pe type karti muskura rahi hai*",
   "Good morning ☀️",
   "uth gaye ya abhi bhi razai mein ghuse ho? 😴",
   "aaj bhi room pe akele hi nashta banaoge ya Ola ki shift se pehle kuch kha logge? ye bhi bata do, nahi to main roz ki tarah daantungi 🙈"]
];

/* =============== API =============== */
async function callClaude(system, messages, maxTokens){
  return S.provider==="gemini" ? callGemini(system, messages, maxTokens) : callAnthropic(system, messages, maxTokens);
}

async function callGemini(system, messages, maxTokens){
  var lastErr;
  var model = (S.gModel || "gemini-2.5-flash").trim();
  var body = {
    systemInstruction: { parts:[{ text:system }] },
    contents: messages.map(function(m){ return { role: m.role==="assistant" ? "model" : "user", parts:[{ text:m.content }] }; }),
    generationConfig: { maxOutputTokens: Math.max(maxTokens||1000, 1500) }
  };
  if(/2\.5-flash/.test(model)) body.generationConfig.thinkingConfig = { thinkingBudget:0 };
  for(var i=0;i<3;i++){
    try{
      var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent", {
        method:"POST",
        headers:{ "content-type":"application/json", "x-goog-api-key":S.gKey },
        body: JSON.stringify(body)
      });
      var d=null; try{ d = await r.json(); }catch(_){}
      if(r.ok){
        var c = d && d.candidates && d.candidates[0];
        var t = (c && c.content && c.content.parts) ? c.content.parts.map(function(p){ return p.text||""; }).join("").trim() : "";
        if(!t){ var e0=new Error("Heena ne is par jawab nahi diya (Google ka filter). Thoda alag likh ke Retry dabao."); e0.final=true; throw e0; }
        return t;
      }
      var msg = (d&&d.error&&d.error.message) || ("Error "+r.status);
      if((r.status===400 && /API key/i.test(msg)) || r.status===401 || r.status===403){ var e1=new Error("Gemini key galat hai ya chalu nahi hai. ⋮ menu → Settings mein check karo."); e1.final=true; throw e1; }
      if(r.status===404){ var e3=new Error("Ye model naam nahi mila. Settings mein model naam check karo (jaise gemini-2.5-flash)."); e3.final=true; throw e3; }
      if([429,500,502,503,504].indexOf(r.status)>=0 && i<2){ lastErr=new Error(r.status===429 ? "Free limit abhi poori hai. Thodi der ruk ke Retry dabao." : msg); await sleep(3500*(i+1)); continue; }
      var e2=new Error(r.status===429 ? "Free limit abhi poori hai. Thodi der ruk ke Retry dabao." : msg); e2.final=true; throw e2;
    }catch(e){
      if(e.final) throw e;
      lastErr = e;
      if(i<2){ await sleep(1200*(i+1)); continue; }
      throw new Error(navigator.onLine===false ? "Internet nahi hai. Net chalu karke Retry dabao." : (lastErr.message || "Network error"));
    }
  }
  throw lastErr || new Error("Unknown error");
}

async function callAnthropic(system, messages, maxTokens){
  var lastErr;
  for(var i=0;i<3;i++){
    try{
      var r = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST",
        headers:{ "content-type":"application/json", "x-api-key":S.apiKey, "anthropic-version":"2023-06-01", "anthropic-dangerous-direct-browser-access":"true" },
        body: JSON.stringify({ model:S.model, max_tokens:maxTokens||1000, system:system, messages:messages })
      });
      var d=null; try{ d = await r.json(); }catch(_){}
      if(r.ok){
        var t = ((d&&d.content)||[]).filter(function(b){ return b.type==="text"; }).map(function(b){ return b.text; }).join("").trim();
        if(!t){ var e0=new Error("Heena ne is par jawab nahi diya. Kuch aur likh ke dekho."); e0.final=true; throw e0; }
        return t;
      }
      var msg = (d&&d.error&&d.error.message) || ("Error "+r.status);
      if(r.status===401){ var e1=new Error("API key galat hai. ⋮ menu → Settings mein check karo."); e1.final=true; throw e1; }
      if([429,500,502,503,529].indexOf(r.status)>=0 && i<2){ lastErr=new Error(msg); await sleep(1500*(i+1)); continue; }
      var e2=new Error(msg); e2.final=true; throw e2;
    }catch(e){
      if(e.final) throw e;
      lastErr = e;
      if(i<2){ await sleep(1200*(i+1)); continue; }
      throw new Error(navigator.onLine===false ? "Internet nahi hai. Net chalu karke Retry dabao." : (lastErr.message || "Network error"));
    }
  }
  throw lastErr || new Error("Unknown error");
}

function apiMessages(chat){
  var start = Math.max(chat.sumIdx||0, chat.messages.length-40);
  var out = [];
  chat.messages.slice(start).forEach(function(m){
    var role = m.role, text = m.content;
    if(out.length && out[out.length-1].role===role) out[out.length-1].content += "\n\n"+text;
    else out.push({ role:role, content:text });
  });
  if(!out.length || out[0].role!=="user") out.unshift({ role:"user", content:"*chat kholta hoon*" });
  return out;
}

async function summarizeIfNeeded(chat){
  var pending = chat.messages.length - (chat.sumIdx||0);
  if(pending <= 50) return;
  var from = chat.sumIdx||0, to = from+25;
  var tr = chat.messages.slice(from,to).map(function(m){ return (m.role==="user"?"Main: ":"Heena: ")+m.content; }).join("\n");
  try{
    var s = await callClaude(
      "Tum story-memory assistant ho. Hinglish mein chhota point-wise summary likho (max 14 lines): meri details (naam, pasand, kaam, baatein, promises), story mein kya-kya hua, rishte ka abhi ka stage, important yaadgaar pal. Purani memory ko naye events ke saath merge karo. Sirf summary likho.",
      [{ role:"user", content:"PURANI MEMORY:\n"+(chat.memory||"(khali)")+"\n\nNAYI BAATEIN:\n"+tr }], 800);
    chat.memory = s; chat.sumIdx = to; persist();
  }catch(e){ /* chup-chap, agli baar */ }
}
