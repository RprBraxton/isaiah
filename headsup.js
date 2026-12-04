"use strict";
// ===== Heads-up by age: what's typical now, fussy phases / leaps / sleep changes, and what's coming next week =====
// Content lives in headsup-data.js (original text). Ages use the app's reference date (corrected age if enabled in Settings).
Object.assign(T.en,{heads:"Heads-up",headsNow:"Happening around now",headsTypical:"What's typical right now",headsNext:"Coming up next week",headsSoon:"Further ahead",headsEarlier:"Earlier phases",headsNone:"A calmer stretch, nothing big expected right now.",
 weekN:"Week",signs:"What you might see",tipsL:"What can help",tFeed:"Feeding",tSleep:"Sleep",tPlay:"Play & skills",inWeeks:"in about {n} weeks",startsNextWk:"starts next week",kLeap:"Developmental leap",kSleep:"Sleep change",kGrowth:"Growth spurt",kMoment:"Good to know",seeAll:"See everything",nothingAhead:"Nothing new on the radar.",nowLabel:"Right now"});
Object.assign(T.es,{heads:"Aviso por edad",headsNow:"Lo que pasa por ahora",headsTypical:"Lo típico a esta edad",headsNext:"Lo que viene la próxima semana",headsSoon:"Más adelante",headsEarlier:"Etapas anteriores",headsNone:"Una etapa más tranquila, nada grande se espera por ahora.",
 weekN:"Semana",signs:"Lo que podría ver",tipsL:"Lo que puede ayudar",tFeed:"Alimentación",tSleep:"Sueño",tPlay:"Juego y habilidades",inWeeks:"en unas {n} semanas",startsNextWk:"empieza la próxima semana",kLeap:"Salto de desarrollo",kSleep:"Cambio de sueño",kGrowth:"Estirón",kMoment:"Bueno saber",seeAll:"Ver todo",nothingAhead:"Nada nuevo en el horizonte.",nowLabel:"Ahora"});
const KIND_LBL={leap:"kLeap",sleep:"kSleep",growth:"kGrowth",moment:"kMoment"};
function ageWeeksNow(){return Math.max(0,(Date.now()-refDate().getTime())/864e5/7)}
function headsInfo(aw=ageWeeksNow()){
  const active=HEADS.filter(h=>aw>=h.from&&aw<=h.to);
  const next=HEADS.filter(h=>h.from>aw&&h.from<=aw+1);
  const soon=HEADS.filter(h=>h.from>aw+1).sort((a,b)=>a.from-b.from).slice(0,3);
  const past=HEADS.filter(h=>h.to<aw).sort((a,b)=>b.to-a.to);
  const typ=TYPICAL.find(b=>aw>=b.from&&aw<b.to)||TYPICAL[TYPICAL.length-1];
  return{aw,active,next,soon,past,typ}}
const phaseLine=h=>`${h.icon} <b>${esc(L(h.title))}</b>`;
const firstSentence=s=>{const m=/^(.+?[.!?])(\s|$)/.exec(s);return m?m[1]:s};
// compact card for Home
function headsCard(){const i=headsInfo(),wk=Math.floor(i.aw);
  return `<section class="card heads"><h2>💡 ${t("heads")} · ${t("weekN")} ${wk}</h2>
  ${i.active.length?i.active.slice(0,2).map(h=>`<div class="phase"><div>${phaseLine(h)}</div><p class="small" style="margin:4px 0 0">${esc(firstSentence(L(h.body)))}</p></div>`).join(""):`<p class="mute" style="margin:0">${t("headsNone")}</p>`}
  <p class="small" style="margin:10px 0 0"><b>${t("headsNext")}:</b> ${i.next.length?i.next.map(h=>`${h.icon} ${esc(L(h.title))}`).join(", "):`<span class="mute">${t("nothingAhead")}</span>`}</p>
  <button class="btn sec" data-tab="heads">${t("seeAll")} →</button>
  <p class="mute small" style="margin:8px 0 0">${esc(L(HEADS_NOTE))}</p></section>`}
function phaseCard(h,open){const i=ageWeeksNow(),on=i>=h.from&&i<=h.to;
  return `<div class="phasebig ${h.kind}"><div class="ph-top"><span class="ph-ic">${h.icon}</span><div><b>${esc(L(h.title))}</b><div class="mute small">${t(KIND_LBL[h.kind])} · ${t("weekN")} ${Math.floor(h.from)}–${Math.ceil(h.to)}${on?` · <span class="nowtag">${t("nowLabel")}</span>`:""}</div></div></div>
  <p style="margin:8px 0">${esc(L(h.body))}</p>
  <div class="small"><b>${t("signs")}</b><ul>${L(h.signs).map(x=>`<li>${esc(x)}</li>`).join("")}</ul><b>${t("tipsL")}</b><ul>${L(h.tips).map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></div>`}
function headsView(){const i=headsInfo(),wk=Math.floor(i.aw),d=Math.floor((i.aw-wk)*7);
  V(`<section class="card"><h2>💡 ${t("heads")}</h2><div class="age" style="font-size:22px">${t("weekN")} ${wk}${d?`, ${d} ${t("days")}`:""}</div><p class="mute small" style="margin:6px 0 0">${esc(L(HEADS_NOTE))}</p></section>
  <section class="card"><h2>${t("headsNow")}</h2>${i.active.length?i.active.map(h=>phaseCard(h)).join(""):`<p class="mute">${t("headsNone")}</p>`}</section>
  <section class="card"><h2>${t("headsTypical")} · ${esc(L(i.typ.t))}</h2><div class="typ"><div><b>🍼 ${t("tFeed")}</b><p>${esc(L(i.typ.feed))}</p></div><div><b>😴 ${t("tSleep")}</b><p>${esc(L(i.typ.sleep))}</p></div><div><b>🧸 ${t("tPlay")}</b><p>${esc(L(i.typ.play))}</p></div></div></section>
  <section class="card"><h2>${t("headsNext")}</h2>${i.next.length?i.next.map(h=>phaseCard(h)).join(""):`<p class="mute">${t("nothingAhead")}</p>`}</section>
  <section class="card"><h2>${t("headsSoon")}</h2>${i.soon.length?i.soon.map(h=>`<div class="log"><span>${phaseLine(h)}<br><span class="mute small">${t(KIND_LBL[h.kind])}</span></span><span class="mute small">${t("inWeeks").replace("{n}",Math.max(1,Math.round(h.from-i.aw)))}</span></div>`).join(""):`<p class="mute">${t("nothingAhead")}</p>`}</section>
  ${i.past.length?`<section class="card"><details><summary><b>${t("headsEarlier")}</b></summary>${i.past.map(h=>`<div class="log"><span>${phaseLine(h)}</span><span class="mute small">${t("weekN")} ${Math.floor(h.from)}–${Math.ceil(h.to)}</span></div>`).join("")}</details></section>`:""}`)}
