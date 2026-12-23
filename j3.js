"use strict";
/* ===== j3: API (Gemini chain, Groq/OpenRouter, Claude) ===== */
function mkErr(msg, kind){ var e=new Error(msg); e.kind=kind; return e; }

var GEM_BACKUPS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
var BACK_DEFAULT = { groq:"llama-3.3-70b-versatile", openrouter:"meta-llama/llama-3.3-70b-instruct:free" };
var BACK_NAME = { groq:"Groq", openrouter:"OpenRouter" };

function geminiModels(){
  var list = String(S.gModel||"").split(/[,\n]/).map(function(x){ return x.trim(); }).filter(Boolean);
  GEM_BACKUPS.forEach(function(m){ if(list.indexOf(m)<0) list.push(m); });
  return list;
}

// Ek hi model se ek hi koshish
async function geminiOnce(model, system, messages, maxTokens){
  var body = {
    systemInstruction: { parts:[{ text:system }] },
    contents: messages.map(function(m){ return { role: m.role==="assistant" ? "model" : "user", parts:[{ text:m.content }] }; }),
    generationConfig: { temperature:1, maxOutputTokens: /2\.5/.test(model) ? Math.max(maxTokens||1000, 1500) : 8192 }
  };
  if(/2\.5-flash/.test(model)) body.generationConfig.thinkingConfig = { thinkingBudget:0 };
  var ctl = new AbortController();
  var tmr = setTimeout(function(){ ctl.abort(); }, 60000);
  var r, d=null;
  try{
    r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent", {
      method:"POST",
      headers:{ "content-type":"application/json", "x-goog-api-key":S.gKey },
      body: JSON.stringify(body),
      signal: ctl.signal
    });
    try{ d = await r.json(); }catch(_){}
  }catch(fe){
    if(fe && fe.name==="AbortError") throw mkErr("jawab mein bahut der lagi","busy");
    throw mkErr(navigator.onLine===false ? "Internet nahi hai" : "network error","net");
  }finally{ clearTimeout(tmr); }
  if(r.ok){
    var c = d && d.candidates && d.candidates[0];
    var t = (c && c.content && c.content.parts) ? c.content.parts.map(function(p){ return p.text||""; }).join("").trim() : "";
    if(!t) throw mkErr("jawab khali aaya (Google ka filter)","filter");
    return t;
  }
  var msg = (d&&d.error&&d.error.message) || ("Error "+r.status);
  if((r.status===400 && /API key/i.test(msg)) || r.status===401 || r.status===403) throw mkErr("Gemini key galat ya band hai","auth");
  if(r.status===404) throw mkErr("model naam nahi mila","model");
  if(r.status===429) throw mkErr("limit poori ya bheed","busy");
  if(r.status>=500) throw mkErr("Google par bheed","busy");
  throw mkErr(msg,"other");
}

// Groq / OpenRouter (OpenAI jaisa tareeka)
async function compatOnce(prov, model, key, system, messages, maxTokens){
  var url = prov==="groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
  var msgs = [{ role:"system", content:system }].concat(messages.map(function(m){ return { role:m.role, content:m.content }; }));
  var ctl = new AbortController();
  var tmr = setTimeout(function(){ ctl.abort(); }, 60000);
  var r, d=null;
  try{
    r = await fetch(url, {
      method:"POST",
      headers:{ "content-type":"application/json", "authorization":"Bearer "+key },
      body: JSON.stringify({ model:model, messages:msgs, max_tokens:Math.max(maxTokens||1000,1000), temperature:0.9 }),
      signal: ctl.signal
    });
    try{ d = await r.json(); }catch(_){}
  }catch(fe){
    if(fe && fe.name==="AbortError") throw mkErr("jawab mein bahut der lagi","busy");
    throw mkErr(navigator.onLine===false ? "Internet nahi hai" : "network ya browser ne roka","net");
  }finally{ clearTimeout(tmr); }
  if(r.ok){
    var c = d && d.choices && d.choices[0];
    var t = c && c.message && typeof c.message.content==="string" ? c.message.content.trim() : "";
    if(!t) throw mkErr("jawab khali aaya","filter");
    return t;
  }
  var msg = (d&&d.error&&(d.error.message||d.error)) || ("Error "+r.status);
  if(typeof msg!=="string") msg = "Error "+r.status;
  if(r.status===401 || r.status===403) throw mkErr("key galat ya band hai","auth");
  if(r.status===404) throw mkErr("model naam nahi mila","model");
  if(r.status===429) throw mkErr("limit poori ya bheed","busy");
  if(r.status>=500) throw mkErr("server par bheed","busy");
  throw mkErr(msg,"other");
}

async function callClaude(system, messages, maxTokens){
  if(S.provider!=="gemini") return callAnthropic(system, messages, maxTokens);
  var cands = [];
  if(S.gKey) geminiModels().forEach(function(m){ cands.push({ type:"gemini", model:m, label:m }); });
  if(S.bProv && S.bProv!=="none" && S.bKey){
    var bm = (S.bModel||"").trim() || BACK_DEFAULT[S.bProv];
    cands.push({ type:S.bProv, model:bm, label:BACK_NAME[S.bProv]+" ("+bm+")" });
  }
  if(!cands.length) throw new Error("Koi key nahi mili. Settings mein Gemini key daalo.");
  var errs = [], dead = {};
  for(var round=0; round<2; round++){
    var retryable = false;
    for(var i=0;i<cands.length;i++){
      var c = cands[i];
      if(dead[c.type==="gemini" ? "gemini" : c.label]) continue;
      try{
        if(c.type==="gemini") return await geminiOnce(c.model, system, messages, maxTokens);
        return await compatOnce(c.type, c.model, S.bKey, system, messages, maxTokens);
      }catch(e){
        errs.push(c.label+": "+e.message);
        if(e.kind==="net" && navigator.onLine===false) throw new Error("Internet nahi hai. Net chalu karke Retry dabao.");
        if(e.kind==="auth") dead[c.type==="gemini" ? "gemini" : c.label] = true;
        else if(e.kind!=="model") retryable = true;
      }
    }
    if(!retryable) break;
    if(round===0) await sleep(3000);
  }
  var allAuth = errs.length && errs.every(function(x){ return /key galat|Internet/.test(x); });
  var head = allAuth ? "Key galat ya band hai. Settings mein check karo." : "Abhi saare models busy ya limit mein hain. Thodi der baad Retry dabao.";
  throw new Error(head+" ("+errs.slice(-3).join("; ")+")");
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
