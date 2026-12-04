"use strict";
// ===== Growth: weight / length / head circumference with WHO percentile curves (boys, 0-24 months) =====
// Data: WHO Child Growth Standards (2006), embedded in who-data.js (LMS by week of age). Source cited there.
Object.assign(T.en,{pctile:"percentile",curPct:"Where he is now",noMeasure:"No measurement yet",whoNote:"Percentiles use the WHO Child Growth Standards for boys, birth to 24 months. A baby on any steady curve between the 3rd and 97th is typical. Informational only, ask your pediatrician about your baby's growth.",
 zoom:"Zoom in",full:"0–24 months",editG:"Edit measurement",saveChanges:"Save changes",nth:"th",ageAt:"at"});
Object.assign(T.es,{pctile:"percentil",curPct:"Dónde está ahora",noMeasure:"Aún sin medidas",whoNote:"Los percentiles usan los Estándares de Crecimiento Infantil de la OMS para niños, de 0 a 24 meses. Un bebé que sigue una curva estable entre el 3 y el 97 es típico. Solo informativo, consulte con su pediatra sobre el crecimiento.",
 zoom:"Acercar",full:"0–24 meses",editG:"Editar medida",saveChanges:"Guardar cambios",nth:"",ageAt:"a las"});
const GM={w:{name:"weight",unit:"kg"},l:{name:"length",unit:"cm"},h:{name:"head",unit:"cm"}};
const PCT_LINES=[3,15,50,85,97],Z_OF={3:-1.8808,15:-1.0364,50:0,85:1.0364,97:1.8808};
// Normal CDF (Abramowitz-Stegun 7.1.26)
function normCdf(z){const x=Math.abs(z)/Math.SQRT2,tt=1/(1+.3275911*x),y=1-(((((1.061405429*tt-1.453152027)*tt)+1.421413741)*tt-.284496736)*tt+.254829592)*tt*Math.exp(-x*x);return .5*(1+(z<0?-y:y))}
function lmsAt(k,weeks){const T_=WHO_BOYS[k],w=Math.min(104,Math.max(0,weeks)),i=Math.min(103,Math.floor(w)),f=w-i,a=T_[i],b=T_[i+1];return[0,1,2].map(j=>a[j]+(b[j]-a[j])*f)}
function zScore(k,weeks,x){const[Lm,M,S_]=lmsAt(k,weeks);return Lm===0?Math.log(x/M)/S_:(Math.pow(x/M,Lm)-1)/(Lm*S_)}
function valueAtZ(k,weeks,z){const[Lm,M,S_]=lmsAt(k,weeks);return Lm===0?M*Math.exp(S_*z):M*Math.pow(1+Lm*S_*z,1/Lm)}
function pctOf(k,dateISO,x){const wk=(new Date(dateISO+"T12:00:00")-refDate())/864e5/7;if(wk<0||wk>104.5||x==null)return null;return Math.max(.1,Math.min(99.9,normCdf(zScore(k,wk,x))*100))}
function ordinal(p){const n=p<1?"<1":p>99?">99":String(Math.round(p));if(S.lang==="es")return `${t("pctile")} ${n}`;const r=Math.round(p),s=r%100>=11&&r%100<=13?"th":({1:"st",2:"nd",3:"rd"}[r%10]||"th");return p<1||p>99?`${n} ${t("pctile")}`:`${r}${s} ${t("pctile")}`}
let growthZoom=true,growthEdit=null;
const gUnitConv=(k,v)=>k==="w"?(S.units==="us"?v*2.20462:v):(S.units==="us"?v/2.54:v);
const gUnitLbl=k=>k==="w"?(S.units==="us"?"lb":"kg"):(S.units==="us"?"in":"cm");
function latestOf(k,gs){return [...gs].filter(g=>g[k]!=null).sort((a,b)=>b.date.localeCompare(a.date))[0]||null}
function pctChips(g){return ["w","l","h"].map(k=>{if(g[k]==null)return "";const p=pctOf(k,g.date,g[k]);return p==null?"":`<span class="pchip">${t(GM[k].name)[0].toUpperCase()} ${Math.round(p)}%</span>`}).join("")}
function growthChart(gs){const k=growthMetric,pts=gs.filter(g=>g[k]!=null).map(g=>({wk:(new Date(g.date+"T12:00:00")-refDate())/864e5/7,v:g[k]})).filter(p=>p.wk>=0&&p.wk<=104);
  const maxWk=pts.length?Math.max(...pts.map(p=>p.wk)):ageWeeksNow(),xmax=growthZoom?Math.min(104,Math.max(26,Math.ceil((Math.max(maxWk,ageWeeksNow())+10)/13)*13)):104;
  const W=340,H=230,PL=40,PR=34,PT=10,PB=26,steps=Math.min(104,xmax),xs=[];for(let w=0;w<=steps;w+=Math.max(1,steps/52))xs.push(w);if(xs[xs.length-1]!==steps)xs.push(steps);
  const curves=PCT_LINES.map(p=>xs.map(w=>valueAtZ(k,w,Z_OF[p])));
  let ymin=Infinity,ymax=-Infinity;curves[0].concat(curves[4]).forEach(v=>{ymin=Math.min(ymin,v);ymax=Math.max(ymax,v)});pts.forEach(p=>{ymin=Math.min(ymin,p.v);ymax=Math.max(ymax,p.v)});
  const cv=v=>gUnitConv(k,v),lo=cv(ymin),hi=cv(ymax),pad=(hi-lo)*.04;const y0=lo-pad,y1=hi+pad;
  const X=w=>PL+w/xmax*(W-PL-PR),Y=v=>PT+(1-(cv(v)-y0)/(y1-y0))*(H-PT-PB);
  const path=c=>c.map((v,i)=>`${i?"L":"M"}${X(xs[i]).toFixed(1)},${Y(v).toFixed(1)}`).join("");
  const band=(a,b)=>path(curves[a])+curves[b].map((v,i)=>`L${X(xs[xs.length-1-i]).toFixed(1)},${Y(curves[b][xs.length-1-i]).toFixed(1)}`).join("")+"Z";
  const mStep=Math.max(1,Math.ceil(xmax/4.345/8));let grid="";for(let m=0;m*4.345<=xmax+.01;m+=mStep)grid+=`<line x1="${X(m*4.345)}" x2="${X(m*4.345)}" y1="${PT}" y2="${H-PB}" stroke="var(--line)"/><text x="${X(m*4.345)}" y="${H-8}" text-anchor="middle" font-size="10" fill="var(--mute)">${m}${S.lang==="es"?"m":"mo"}</text>`;
  for(let i=0;i<=4;i++){const v=y0+(y1-y0)*i/4;grid+=`<text x="${PL-5}" y="${PT+(1-i/4)*(H-PT-PB)+3}" text-anchor="end" font-size="10" fill="var(--mute)">${v.toFixed(k==="w"?1:0)}</text>`}
  const last=xs.length-1,lab=PCT_LINES.map((p,i)=>`<text x="${W-PR+4}" y="${Y(curves[i][last])+3}" font-size="9" fill="var(--mute)">${p}</text>`).join("");
  const line=pts.length>1?`<polyline fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round" points="${pts.sort((a,b)=>a.wk-b.wk).map(p=>X(p.wk).toFixed(1)+","+Y(p.v).toFixed(1)).join(" ")}"/>`:"";
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${t("growth")}"><path d="${band(0,4)}" fill="var(--acc2)" opacity=".16"/><path d="${band(1,3)}" fill="var(--acc2)" opacity=".22"/>${grid}<path d="${path(curves[2])}" fill="none" stroke="var(--acc2)" stroke-width="1.6" stroke-dasharray="4 3"/>${lab}${line}${pts.map(p=>`<circle cx="${X(p.wk)}" cy="${Y(p.v)}" r="5" fill="var(--card)" stroke="var(--acc)" stroke-width="3"/>`).join("")}</svg>
  <p class="mute small" style="margin:0">${gUnitLbl(k)} · ${S.lang==="es"?"edad en meses":"age in months"} · WHO 3 · 15 · 50 · 85 · 97</p>`}
function growthView(){
  const gs=[...S.growth].sort((a,b)=>a.date.localeCompare(b.date)),ed=growthEdit?S.growth.find(g=>g.id===growthEdit):null;
  const cur=["w","l","h"].map(k=>{const g=latestOf(k,gs);if(!g)return `<div class="pcard"><small>${t(GM[k].name)}</small><b>—</b><i>${t("noMeasure")}</i></div>`;const p=pctOf(k,g.date,g[k]);
    return `<div class="pcard"><small>${t(GM[k].name)}</small><b>${fmtG(g,k)}</b><i>${p==null?"":ordinal(p)}</i></div>`}).join("");
  const dv=k=>ed&&ed[k]!=null?+(gUnitConv(k,ed[k])).toFixed(2):"";
  const lbOz=ed&&ed.w!=null?(([l,o])=>[l,o])(kgToLbOz(ed.w)):["",""];
  V(`<section class="card"><h2>📈 ${t("growth")}</h2><div class="pgrid">${cur}</div><div class="stagebar">${[["w","weight"],["l","length"],["h","head"]].map(([k,n])=>`<button class="${growthMetric===k?"on":""}" data-gm="${k}">${t(n)}</button>`).join("")}<button data-gzoom="1">${growthZoom?t("full"):t("zoom")}</button></div>${growthChart(gs)}</section>
  <section class="card"><h2>${ed?t("editG"):t("add")}</h2><label>${t("date")}</label><input type="date" id="gDate" value="${ed?ed.date:todayISO()}">
  <label>${t("weight")}</label>${S.units==="us"?`<div class="row"><input id="gLb" type="number" inputmode="numeric" placeholder="lb" value="${lbOz[0]}"><input id="gOz" type="number" inputmode="decimal" step="0.1" placeholder="oz" value="${lbOz[1]}"></div>`:`<input id="gKg" type="number" inputmode="decimal" step="0.01" placeholder="kg" value="${dv("w")}">`}
  <div class="row"><div><label>${t("length")} (${gUnitLbl("l")})</label><input id="gL" type="number" inputmode="decimal" step="0.1" value="${dv("l")}"></div><div><label>${t("head")} (${gUnitLbl("h")})</label><input id="gH" type="number" inputmode="decimal" step="0.1" value="${dv("h")}"></div></div>
  <button class="btn" id="gSave">${ed?t("saveChanges"):t("savebtn")}</button>${ed?`<button class="btn ghost" data-gcancel="1">${t("cancel")}</button>`:""}</section>
  <section class="card">${gs.length?gs.slice().reverse().map(g=>`<div class="log"><span><b>${fmtDate(g.date)}</b><br><span class="small">${fmtG(g,"w")} · ${fmtG(g,"l")} · ${fmtG(g,"h")}</span><br>${pctChips(g)}</span><span><button data-eg="${g.id}" aria-label="${t("edit")}">✏️</button><button data-delg="${g.id}">✕</button></span></div>`).join(""):`<p class="mute">${t("none")}</p>`}</section>
  <section class="card mute small"><p style="margin:0">${t("whoNote")}</p></section>`);
  $("#gSave").onclick=()=>{const n=id=>{const v=parseFloat($(id)?.value);return isNaN(v)?null:v};let w=null;
    if(S.units==="us"){const lb=n("#gLb"),oz=n("#gOz");if(lb!=null||oz!=null)w=((lb||0)*16+(oz||0))/35.274}else w=n("#gKg");
    const f=S.units==="us"?2.54:1,l=n("#gL"),h=n("#gH");if(w==null&&l==null&&h==null)return;
    const rec={date:$("#gDate").value||todayISO(),w,l:l!=null?l*f:null,h:h!=null?h*f:null,updated:Date.now()};
    if(ed)Object.assign(ed,rec);else S.growth.push(Object.assign({id:uid()},rec));growthEdit=null;save();render();toast(t("saved"))}}
document.addEventListener("click",e=>{const el=e.target.closest("[data-gzoom],[data-eg],[data-gcancel]");if(!el)return;
  if(el.dataset.gzoom){growthZoom=!growthZoom;render()}else if(el.dataset.eg){growthEdit=el.dataset.eg;render();scrollTo(0,document.body.scrollHeight*0)}else{growthEdit=null;render()}});
