/* Flags multiple-choice questions whose question text gives the answer away
   (the answer, or a distinctive word from it, appears in the question).
   Usage: node tools/check_giveaways.js  -> lists suspects in the daily packs. */
const fs=require("fs"), src=fs.readFileSync(__dirname+"/../index.html","utf8");
function grab(name){ const i=src.indexOf("const "+name+"="); if(i<0) return null; let j=src.indexOf("=",i)+1, d=0, k=j, q=null;
  for(;k<src.length;k++){ const c=src[k]; if(q){ if(c==="\\"){k++;continue;} if(c===q) q=null; continue; } if(c==='"'||c==="'"||c==="`"){q=c;continue;} if(c==="{"||c==="[") d++; if(c==="}"||c==="]"){ d--; if(d===0){k++;break;} } }
  return Function("return "+src.slice(j,k))(); }
const STOP=new Set("the and for with from that this which what were was are into their there your than then them they have been about over under after before most more less only also each very much many some what when where who whom whose".split(" "));
const norm=s=>String(s).toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();
function giveaway(q, ans, others){ const Q=" "+norm(q)+" ", A=norm(ans); if(!A) return null;
  if(A.length>=3 && Q.includes(" "+A+" ")) return "whole answer in question";
  const otherWords=new Set(others.flatMap(o=>norm(o).split(" ")));
  for(const w of A.split(" ")){ if(w.length<4||STOP.has(w)||otherWords.has(w)) continue; const stem=w.replace(/(es|s|ing|ed)$/,""); if(stem.length>=4 && Q.includes(stem)) return `"${w}" is in the question`; }
  return null; }
let n=0; const out=[];
function scan(label, list){ for(const x of list){ if(!Array.isArray(x)||typeof x[0]!=="string") continue; const r=giveaway(x[0], x[1], x.slice(2,5)); if(r){ n++; out.push(`${label}: ${x[0]}  ->  ${x[1]}  (${r})`); } } }
const F2=grab("DAILY_FRESH2"); if(F2) for(const c in F2.gk) scan("FRESH2/"+c, F2.gk[c]);
const F3=grab("DAILY_FRESH3"); if(F3) for(const c in F3.gk) scan("FRESH3/"+c, F3.gk[c]);
const X=grab("XMAS_DAILY"); if(X) for(const lv in X) scan("XMAS/"+lv, X[lv]);
const NP=grab("DAILY_PACK_NEW"); if(NP) for(const c in NP) scan("PACK_NEW/"+c, NP[c]);
console.log(out.join("\n")); console.log(n+" suspect(s)"); process.exitCode=n?1:0;
