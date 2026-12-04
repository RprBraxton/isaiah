"use strict";
// ===== Care log: feeding / sleep / diaper tracker (Huckleberry-style big buttons, live timers, daily summary) =====
// Storage: reuses the existing synced `logs` list (kind "logs" in Supabase), so no new tables are needed.
// Entry: {id,type:"feed"|"diaper"|"sleep"|"tummy",detail,start,end,by,updated}
//  feed  detail {side:"breast",segs:[{s:"left"|"right",a:ISO,b:ISO|null}]} | {side:"bottle",oz} | legacy {side:"left"|"right"[,oz]}
//  diaper detail {kind:"wet"|"dirty"|"both"}     sleep/tummy: start..end (end null = running, synced to the other phone)
// `by` = name set once per phone (localStorage, never overwritten by sync). Older entries have no `by` and show nothing.
Object.assign(T.en,{care:"Care log",lastFed:"Last fed",lastDiaper:"Last diaper",awakeFor:"Awake for",asleepFor:"Asleep for",feedingNow:"Feeding now",breast:"Breast",breastL:"Left",breastR:"Right",
 bottleBtn:"Bottle",sleepStart:"Start sleep",sleepStop:"Wake up",tummyStart:"Start tummy time",tummyStop:"Stop tummy time",switchTo:"Switch to",stopFeed:"Done",wetBtn:"Wet",dirtyBtn:"Dirty",bothBtn:"Both",
 loggingAs:"Logging as",whoAreYou:"Who's logging on this phone?",whoHelp:"So you can see who did what. Saved on this phone only.",yourName:"Your name",dad:"Dad",mom:"Mom",
 ozSave:"Log bottle",daySummary:"Daily summary",today2:"Today",yesterday:"Yesterday",feedsN:"Feeds",sleepTotal:"Sleep",diapersN:"Diapers",tummyTotal:"Tummy",longest:"Longest stretch",
 breastMin:"breast",wetN:"wet",dirtyN:"dirty",timeline:"Timeline",addEarlier:"Add an entry",editEntry:"Edit entry",newEntry:"New entry",endTime:"End time",stillRunning:"Leave blank if still going",
 minutesL:"Left (min)",minutesR:"Right (min)",ozLabel:"Ounces",delTap:"Tap again to delete",del:"Delete",noEntries:"Nothing logged this day.",by:"by",running:"running",legend:"Sleep · Feed · Diaper",
 dayOnly:"Day stays the same, you can change the time.",type:"Type",openLog:"Open log",nap:"sleep",sessions:"sleeps"});
Object.assign(T.es,{care:"Registro de cuidado",lastFed:"Última comida",lastDiaper:"Último pañal",awakeFor:"Despierto hace",asleepFor:"Dormido hace",feedingNow:"Comiendo ahora",breast:"Pecho",breastL:"Izquierdo",breastR:"Derecho",
 bottleBtn:"Biberón",sleepStart:"Empezar sueño",sleepStop:"Despertó",tummyStart:"Empezar boca abajo",tummyStop:"Terminar boca abajo",switchTo:"Cambiar a",stopFeed:"Listo",wetBtn:"Mojado",dirtyBtn:"Sucio",bothBtn:"Ambos",
 loggingAs:"Registrando como",whoAreYou:"¿Quién registra en este teléfono?",whoHelp:"Para ver quién hizo qué. Se guarda solo en este teléfono.",yourName:"Su nombre",dad:"Papá",mom:"Mamá",
 ozSave:"Registrar biberón",daySummary:"Resumen del día",today2:"Hoy",yesterday:"Ayer",feedsN:"Comidas",sleepTotal:"Sueño",diapersN:"Pañales",tummyTotal:"Boca abajo",longest:"Rato más largo",
 breastMin:"pecho",wetN:"mojados",dirtyN:"sucios",timeline:"Cronología",addEarlier:"Agregar un registro",editEntry:"Editar registro",newEntry:"Nuevo registro",endTime:"Hora de fin",stillRunning:"Déjelo vacío si sigue",
 minutesL:"Izquierdo (min)",minutesR:"Derecho (min)",ozLabel:"Onzas",delTap:"Toque otra vez para borrar",del:"Borrar",noEntries:"Nada registrado este día.",by:"por",running:"en curso",legend:"Sueño · Comida · Pañal",
 dayOnly:"El día no cambia, puede cambiar la hora.",type:"Tipo",openLog:"Abrir registro",nap:"sueño",sessions:"sueños"});
const loc=()=>S.lang==="es"?"es-US":"en-US";
const fmtTime=d=>new Date(d).toLocaleTimeString(loc(),{hour:"numeric",minute:"2-digit"});
const ME_KEY="isaiah.me",me=()=>(localStorage.getItem(ME_KEY)||"").trim();
let logDay=0; // 0 = today, -1 = yesterday ...
const ICON={feed:"🍼",diaper:"🧷",sleep:"😴",tummy:"🐢"};
const nowISO=()=>new Date().toISOString();
const clock=ms=>{const s=Math.max(0,Math.floor(ms/1e3)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?`${h}:${pad2(m)}:${pad2(x)}`:`${m}:${pad2(x)}`};
const msOf=l=>(l.end?new Date(l.end):new Date())-new Date(l.start);
const byTime=(a,b)=>new Date(a.start)-new Date(b.start);
const ofType=k=>S.logs.filter(l=>l.type===k).sort(byTime);
// "running" = open-ended entry. Only breast feeds and timers (sleep/tummy) run; bottles and diapers are instant (end stays null).
const openLog=k=>[...S.logs].filter(l=>l.type===k&&!l.end&&(k!=="feed"||isBreast(l))).sort(byTime).pop()||null;
const sideName=s=>t(s==="left"?"breastL":"breastR");
function breastSegs(l){return l.detail?.segs||[]}
function segMin(l,s){return breastSegs(l).filter(x=>x.s===s).reduce((a,x)=>a+((x.b?new Date(x.b):new Date())-new Date(x.a)),0)/6e4}
const isBreast=l=>l.type==="feed"&&(l.detail?.side==="breast"||l.detail?.segs);
const isBottle=l=>l.type==="feed"&&l.detail?.side==="bottle";
// one-time: a timer that was running before this update becomes a normal open entry (so it syncs too)
(function migrateTimers(){let ch=false;for(const k of Object.keys(S.timers||{})){const v=S.timers[k];if(v&&["sleep","tummy"].includes(k)&&!openLog(k)){S.logs.push({id:uid(),type:k,detail:null,start:new Date(v).toISOString(),end:null,updated:Date.now()});}delete S.timers[k];ch=true}if(ch)save()})();
// ---- who is logging ----
function ensureMe(cb){if(me())return cb();
  sheet(`<h2 style="margin-top:0">👋 ${t("whoAreYou")}</h2><p class="mute small">${t("whoHelp")}</p><div class="choices"><button data-cl="me" data-v="${t("dad")}">${t("dad")}</button><button data-cl="me" data-v="${t("mom")}">${t("mom")}</button></div><label>${t("yourName")}</label><input id="meName" maxlength="20" autocomplete="given-name"><button class="btn" id="meSave">${t("savebtn")}</button>`);
  window._meCb=cb;$("#meSave").onclick=()=>{const v=$("#meName").value.trim();if(v)setMe(v)}}
function setMe(v){localStorage.setItem(ME_KEY,v.slice(0,20));closeSheet();const cb=window._meCb;window._meCb=null;if(cb)cb();else render()}
// ---- actions ----
function newLog(type,detail,start=nowISO(),end=null){const l={id:uid(),type,detail,start,end,updated:Date.now()};if(me())l.by=me();S.logs.push(l);return l}
function closeOpenFeed(){const o=openLog("feed");if(!o)return;const n=nowISO();(o.detail?.segs||[]).forEach(s=>{if(!s.b)s.b=n});o.end=n;o.updated=Date.now()}
function startBreast(side){ensureMe(()=>{closeOpenFeed();newLog("feed",{side:"breast",segs:[{s:side,a:nowISO(),b:null}]});save();render();setAvatar("feeding",4000)})}
function switchBreast(){const o=openLog("feed");if(!o||!isBreast(o))return;const segs=o.detail.segs,cur=segs[segs.length-1],n=nowISO();cur.b=n;segs.push({s:cur.s==="left"?"right":"left",a:n,b:null});o.updated=Date.now();save();render()}
function stopFeed(){closeOpenFeed();save();render();toast(t("saved"))}
function logDiaper(kind){ensureMe(()=>{newLog("diaper",{kind});save();render();toast(t("saved"))})}
function toggleTimer(k){ensureMe(()=>{const o=openLog(k);if(o){o.end=nowISO();o.updated=Date.now()}else{newLog(k,null)}save();render()})}
function bottleSheet(){const last=ofType("feed").filter(isBottle).pop(),v0=last?.detail?.oz||3;
  sheet(`<h2 style="margin-top:0">🍼 ${t("bottleBtn")}</h2><div class="ozbox"><button class="ozb" data-cl="oz" data-v="-0.5" aria-label="-">−</button><div><span id="ozV">${v0}</span><small>${t("oz")}</small></div><button class="ozb" data-cl="oz" data-v="0.5" aria-label="+">+</button></div>
  <div class="choices ozpre">${[1,2,3,4,5,6,7,8].map(n=>`<button data-cl="ozset" data-v="${n}">${n}</button>`).join("")}</div><button class="btn" id="ozGo">${t("ozSave")}</button><button class="btn ghost" data-close>${t("cancel")}</button>`);
  $("#ozGo").onclick=()=>{const oz=parseFloat($("#ozV").textContent)||0;closeSheet();ensureMe(()=>{closeOpenFeed();newLog("feed",{side:"bottle",oz});save();render();toast(t("saved"));setAvatar("feeding",4000)})}}
// ---- labels ----
function feedLabel(l){if(isBottle(l))return `${t("bottleBtn")} · ${l.detail.oz} ${t("oz")}`;
  if(isBreast(l)){const lm=Math.round(segMin(l,"left")),rm=Math.round(segMin(l,"right")),parts=[];const order=[...new Set(breastSegs(l).map(s=>s.s))];
    for(const s of order){const m=s==="left"?lm:rm;parts.push(`${sideName(s)} ${m||"<1"}${t("min")}`)}return `${t("breast")} · ${parts.join(" + ")}${l.end?"":" …"}`}
  const s=l.detail?.side;return s==="left"||s==="right"?`${t("breast")} · ${sideName(s)}`:s==="bottle"?t("bottleBtn")+(l.detail?.oz?` · ${l.detail.oz} ${t("oz")}`:""):t("feed")}
function entryLabel(l){if(l.type==="feed")return feedLabel(l);if(l.type==="diaper")return {wet:"💧 "+t("wet"),dirty:"💩 "+t("dirty"),both:"💧💩 "+t("both")}[l.detail?.kind]||t("diaper");
  return `${t(l.type)} · ${gapStr(msOf(l))}${l.end?"":" …"}`}
// ---- top strip: last fed / last diaper / awake for ----
function stripHTML(){const fd=ofType("feed"),lf=fd[fd.length-1],dp=ofType("diaper"),ld=dp[dp.length-1],sl=ofType("sleep"),ls=sl[sl.length-1],run=openLog("sleep");
  const who=l=>l?.by?` · ${t("by")} ${esc(l.by)}`:"";
  const feedRun=openLog("feed");
  const a=feedRun?`<div class="tile on"><span class="tl1">🍼 ${t("feedingNow")}</span><b class="tv" data-since="${new Date(feedRun.start).getTime()}" data-mode="clock">${clock(Date.now()-new Date(feedRun.start))}</b><span class="tl3">${esc(feedLabel(feedRun).replace(/ …$/,""))}${who(feedRun)}</span></div>`
   :`<div class="tile"><span class="tl1">🍼 ${t("lastFed")}</span><b class="tv" ${lf?`data-since="${new Date(lf.start).getTime()}" data-mode="gap"`:""}>${lf?gapStr(Date.now()-new Date(lf.start))+" "+t("ago"):"—"}</b><span class="tl3">${lf?esc(feedLabel(lf))+who(lf):t("none").split(" — ")[0]}</span></div>`;
  const b=`<div class="tile"><span class="tl1">🧷 ${t("lastDiaper")}</span><b class="tv" ${ld?`data-since="${new Date(ld.start).getTime()}" data-mode="gap"`:""}>${ld?gapStr(Date.now()-new Date(ld.start))+" "+t("ago"):"—"}</b><span class="tl3">${ld?esc(entryLabel(ld))+who(ld):""}</span></div>`;
  const c=run?`<div class="tile on sl"><span class="tl1">😴 ${t("asleepFor")}</span><b class="tv" data-since="${new Date(run.start).getTime()}" data-mode="clock">${clock(Date.now()-new Date(run.start))}</b><span class="tl3">${fmtTime(run.start)}${who(run)}</span></div>`
   :`<div class="tile"><span class="tl1">☀️ ${t("awakeFor")}</span><b class="tv" ${ls?.end?`data-since="${new Date(ls.end).getTime()}" data-mode="gap"`:""}>${ls?.end?gapStr(Date.now()-new Date(ls.end)):"—"}</b><span class="tl3">${ls?.end?fmtTime(ls.end)+who(ls):""}</span></div>`;
  return `<div class="strip">${a}${b}${c}</div>`}
// live ticking without re-rendering
setInterval(()=>{const n=Date.now();document.querySelectorAll("[data-since]").forEach(el=>{const d=n-(+el.dataset.since);el.textContent=el.dataset.mode==="clock"?clock(d):gapStr(d)+" "+t("ago")})},1000);
// ---- one-tap action buttons ----
function actionsHTML(){const fr=openLog("feed"),sl=openLog("sleep"),tm=openLog("tummy");
  let feed;
  if(fr&&isBreast(fr)){const cur=fr.detail.segs[fr.detail.segs.length-1],other=cur.s==="left"?"right":"left";
    feed=`<div class="runcard"><div class="rc1">🤱 ${sideName(cur.s)}</div><div class="rc2" data-since="${new Date(cur.a).getTime()}" data-mode="clock">${clock(Date.now()-new Date(cur.a))}</div><div class="row"><button class="btn sec" data-cl="switch">⇄ ${t("switchTo")} ${sideName(other)}</button><button class="btn" data-cl="stopfeed">${t("stopFeed")}</button></div></div>`}
  else feed=`<div class="act3"><button class="big feedb" data-cl="breast" data-v="left"><span>🤱</span>${t("breastL")}</button><button class="big feedb" data-cl="breast" data-v="right"><span>🤱</span>${t("breastR")}</button><button class="big feedb" data-cl="bottle"><span>🍼</span>${t("bottleBtn")}</button></div>`;
  const sleep=`<button class="bigwide ${sl?"run":""}" data-timer="sleep"><span>${sl?"☀️":"😴"}</span><div>${sl?t("sleepStop"):t("sleepStart")}${sl?`<small data-since="${new Date(sl.start).getTime()}" data-mode="clock">${clock(Date.now()-new Date(sl.start))}</small>`:""}</div></button>`;
  const dia=`<div class="act3"><button class="big dia" data-cl="diaper" data-v="wet"><span>💧</span>${t("wetBtn")}</button><button class="big dia" data-cl="diaper" data-v="dirty"><span>💩</span>${t("dirtyBtn")}</button><button class="big dia" data-cl="diaper" data-v="both"><span>💧💩</span>${t("bothBtn")}</button></div>`;
  const tummy=`<button class="btn ghost tum ${tm?"run":""}" data-timer="tummy">🐢 ${tm?t("tummyStop")+" · ":t("tummyStart")}${tm?`<b data-since="${new Date(tm.start).getTime()}" data-mode="clock">${clock(Date.now()-new Date(tm.start))}</b>`:""}</button>`;
  return `${feed}${sleep}${dia}${tummy}`}
// ---- Home card ----
function homeCare(){const d=dayData(0);return `<section class="card"><h2>🍼 ${t("today")}</h2>${stripHTML()}<p class="mute small" style="margin:10px 0">🍼 ${d.feeds} · 🧷 ${d.diapers} · 😴 ${fmtMin(d.sleepMin)} · 🐢 ${fmtMin(d.tummyMin)}</p><button class="btn" data-tab="log">${t("openLog")} →</button></section>`}
function fmtMin(m){m=Math.round(m);return m>=60?`${Math.floor(m/60)}${t("h")} ${m%60}${t("min")}`:`${m}${t("min")}`}
// ---- day data & summary ----
function dayBounds(off){const n=new Date();const a=new Date(n.getFullYear(),n.getMonth(),n.getDate()+off),b=new Date(n.getFullYear(),n.getMonth(),n.getDate()+off+1);return[a,b]}
function dayData(off){const[a,b]=dayBounds(off),A=a.getTime(),B=b.getTime(),now=Date.now();
  const inDay=l=>{const s=new Date(l.start).getTime();return s>=A&&s<B};
  const d={feeds:0,breastMin:0,oz:0,wet:0,dirty:0,diapers:0,sleepMin:0,sleeps:0,longest:0,tummyMin:0,items:[],blocks:[],pts:[],A,B};
  for(const l of S.logs){const s=new Date(l.start).getTime(),e=l.end?new Date(l.end).getTime():now;
    if(l.type==="sleep"){if(s<B&&e>A){const cs=Math.max(s,A),ce=Math.min(e,B),m=(ce-cs)/6e4;d.sleepMin+=m;d.sleeps++;d.longest=Math.max(d.longest,m);d.blocks.push([(cs-A)/(B-A),(ce-A)/(B-A)]);d.items.push(l)}continue}
    if(!inDay(l))continue;d.items.push(l);const f=(s-A)/(B-A);
    if(l.type==="feed"){d.feeds++;d.pts.push(["f",f]);if(isBottle(l))d.oz+=+l.detail.oz||0;if(isBreast(l))d.breastMin+=segMin(l,"left")+segMin(l,"right")}
    else if(l.type==="diaper"){d.diapers++;d.pts.push(["d",f]);const k=l.detail?.kind;if(k==="wet"||k==="both")d.wet++;if(k==="dirty"||k==="both")d.dirty++}
    else if(l.type==="tummy")d.tummyMin+=(e-s)/6e4}
  d.items.sort((x,y)=>new Date(y.start)-new Date(x.start));return d}
function dayBar(d){const W=320,H=44,X=f=>8+f*(W-16);
  return `<svg viewBox="0 0 ${W} ${H+14}" width="100%" role="img" aria-label="${t("timeline")}"><rect x="8" y="6" width="${W-16}" height="${H-12}" rx="8" fill="var(--soft)"/>${d.blocks.map(([a,b])=>`<rect x="${X(a)}" y="6" width="${Math.max(2,X(b)-X(a))}" height="${H-12}" rx="4" fill="var(--language)" opacity=".75"/>`).join("")}
  ${d.pts.map(([k,f])=>k==="f"?`<circle cx="${X(f)}" cy="${H/2}" r="5" fill="var(--acc)" stroke="var(--card)" stroke-width="1.5"/>`:`<rect x="${X(f)-3}" y="${H/2+4}" width="6" height="8" rx="2" fill="var(--acc2)" stroke="var(--card)" stroke-width="1"/>`).join("")}
  ${[0,6,12,18,24].map(h=>`<text x="${X(h/24)}" y="${H+10}" text-anchor="${h===0?"start":h===24?"end":"middle"}" font-size="9" fill="var(--mute)">${h===0||h===24?"12a":h===12?"12p":h===6?"6a":"6p"}</text>`).join("")}</svg>`}
function dayTitle(off){if(off===0)return t("today2");if(off===-1)return t("yesterday");return dayBounds(off)[0].toLocaleDateString(loc(),{weekday:"short",month:"short",day:"numeric"})}
// ---- LOG tab ----
function logView(){const d=dayData(logDay),fs=ofType("feed"),prev={};fs.forEach((f,i)=>{if(i)prev[f.id]=new Date(f.start)-new Date(fs[i-1].start)});
  const row=l=>{const sleepSpan=l.type==="sleep"?`${fmtTime(l.start)} → ${l.end?fmtTime(l.end):t("running")}`:fmtTime(l.start);
    return `<div class="log"><span>${ICON[l.type]} ${esc(entryLabel(l))}${l.type==="feed"&&prev[l.id]!=null?`<br><span class="mute small gap">⏱ ${gapStr(prev[l.id])} ${t("gapPrev")}</span>`:""}${l.by?`<br><span class="mute small">${t("by")} ${esc(l.by)}</span>`:""}</span><span class="mute small">${sleepSpan}<button data-editlog="${l.id}" aria-label="${t("edit")}">✏️</button></span></div>`};
  V(`<section class="card"><div class="row" style="align-items:center"><h2 style="margin:0">🍼 ${t("care")}</h2><button class="pill" style="flex:0 0 auto" data-cl="who">${t("loggingAs")}: ${esc(me()||"?")} ✎</button></div>${stripHTML()}</section>
  <section class="card">${actionsHTML()}</section>
  <section class="card"><div class="daynav"><button data-cl="day" data-v="-1" aria-label="prev">‹</button><h2 style="margin:0">${dayTitle(logDay)}</h2><button data-cl="day" data-v="1" aria-label="next" ${logDay>=0?"disabled":""}>›</button></div>
   <div class="sum"><div><b>${d.feeds}</b><small>${t("feedsN")}</small><i>${d.breastMin?Math.round(d.breastMin)+" "+t("min")+" "+t("breastMin"):""}${d.breastMin&&d.oz?" · ":""}${d.oz?d.oz+" "+t("oz"):""}${!d.breastMin&&!d.oz?"&nbsp;":""}</i></div>
   <div><b>${fmtMin(d.sleepMin)}</b><small>${t("sleepTotal")}</small><i>${d.sleeps?`${d.sleeps} · ${t("longest")} ${fmtMin(d.longest)}`:"&nbsp;"}</i></div>
   <div><b>${d.diapers}</b><small>${t("diapersN")}</small><i>💧${d.wet} 💩${d.dirty}</i></div>
   <div><b>${fmtMin(d.tummyMin)}</b><small>${t("tummyTotal")}</small><i>&nbsp;</i></div></div>
   ${dayBar(d)}<p class="mute small" style="margin:2px 0 0;text-align:center">${t("legend")}</p></section>
  <section class="card"><div class="row" style="align-items:center"><h2 style="margin:0">${t("timeline")}</h2><button class="pill" style="flex:0 0 auto" data-cl="add">＋ ${t("addEarlier")}</button></div>${d.items.length?d.items.map(row).join(""):`<p class="mute">${t("noEntries")}</p>`}</section>`)}
// ---- editor (edit time-only for existing entries; new entries can pick a day) ----
function editLog(id){openEditor(id)}
function openEditor(id,addType){
  const ex=id?S.logs.find(x=>x.id===id):null;if(id&&!ex)return;
  const dayStart=dayBounds(logDay)[0],pad=pad2,ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const st=ex?new Date(ex.start):(()=>{const n=new Date();if(logDay<0){dayStart.setHours(n.getHours(),n.getMinutes());return dayStart}return n})();
  const w={kind:ex?(ex.type==="feed"?(isBottle(ex)?"bottle":"breast"):ex.type):(addType||"breast"),date:ymd(st),time:toLocalTime(st.toISOString()),
    end:ex&&ex.end?toLocalTime(ex.end):"",lm:ex&&isBreast(ex)&&ex.end?Math.round(segMin(ex,"left")):"",rm:ex&&isBreast(ex)&&ex.end?Math.round(segMin(ex,"right")):"",
    oz:ex?.detail?.oz??3,dk:ex?.detail?.kind||"wet",first:ex&&isBreast(ex)?ex.detail.segs[0].s:"left"};
  const legacyRunning=ex&&isBreast(ex)&&!ex.end;
  const draw=()=>{const k=w.kind;
    sheet(`<h2 style="margin-top:0">${ICON[k==="bottle"||k==="breast"?"feed":k]} ${ex?t("editEntry"):t("newEntry")}</h2>
    ${ex?"":`<div class="choices" style="margin-bottom:6px">${[["breast","🤱 "+t("breast")],["bottle","🍼 "+t("bottleBtn")],["diaper","🧷 "+t("diaper")],["sleep","😴 "+t("sleep")],["tummy","🐢 "+t("tummy")]].map(([v,l])=>`<button class="${w.kind===v?"selc":""}" data-cl="etype" data-v="${v}">${l}</button>`).join("")}</div>`}
    ${ex?`<p class="mute small" style="margin:0">${new Date(ex.start).toLocaleDateString(loc(),{weekday:"long",month:"short",day:"numeric"})} · ${t("dayOnly")}</p>`:`<label>${t("date")}</label><input id="eDate" type="date" value="${w.date}">`}
    <label>${t("time")}</label><input id="eTime" type="time" value="${w.time}">
    ${k==="breast"&&!legacyRunning?`<div class="row"><div><label>${t("minutesL")}</label><input id="eLm" type="number" inputmode="numeric" min="0" value="${w.lm}"></div><div><label>${t("minutesR")}</label><input id="eRm" type="number" inputmode="numeric" min="0" value="${w.rm}"></div></div>`:""}
    ${k==="bottle"?`<label>${t("ozLabel")}</label><input id="eOz" type="number" inputmode="decimal" step="0.5" min="0" value="${w.oz}">`:""}
    ${k==="diaper"?`<div class="choices" style="margin-top:10px">${[["wet","💧 "+t("wet")],["dirty","💩 "+t("dirty")],["both",t("both")]].map(([v,l])=>`<button class="${w.dk===v?"selc":""}" data-cl="edk" data-v="${v}">${l}</button>`).join("")}</div>`:""}
    ${k==="sleep"||k==="tummy"?`<label>${t("endTime")}</label><input id="eEnd" type="time" value="${w.end}"><p class="mute small" style="margin:4px 0 0">${t("stillRunning")}</p>`:""}
    <button class="btn" id="eSave" style="margin-top:14px">${t("savebtn")}</button>${ex?`<button class="btn ghost" id="eDel">🗑 ${t("del")}</button>`:""}<button class="btn ghost" data-close>${t("cancel")}</button>`);
    const keep=()=>{w.time=$("#eTime").value||w.time;if($("#eDate"))w.date=$("#eDate").value||w.date;if($("#eLm"))w.lm=$("#eLm").value;if($("#eRm"))w.rm=$("#eRm").value;if($("#eOz"))w.oz=$("#eOz").value;if($("#eEnd"))w.end=$("#eEnd").value};
    window._edKeep=keep;window._edSet=(f,v)=>{keep();w[f]=v;draw()};
    $("#eSave").onclick=()=>{keep();const m=/^(\d{1,2}):(\d{2})/.exec(w.time||"");if(!m)return;
      const base=ex?new Date(ex.start):new Date(w.date+"T12:00:00");if(isNaN(base))return;const s=new Date(base);s.setHours(+m[1],+m[2],0,0);
      const mkEnd=()=>{if(!w.end)return null;const e=/^(\d{1,2}):(\d{2})/.exec(w.end);if(!e)return null;const x=new Date(s);x.setHours(+e[1],+e[2],0,0);if(x<=s)x.setDate(x.getDate()+1);return x.toISOString()};
      const l=ex||{id:uid(),by:me()||undefined};const k=w.kind;l.start=s.toISOString();
      if(k==="breast"){l.type="feed";if(legacyRunning){const sg=l.detail.segs;const shift=s-new Date(sg[0].a);sg.forEach(x=>{x.a=new Date(new Date(x.a).getTime()+shift).toISOString();if(x.b)x.b=new Date(new Date(x.b).getTime()+shift).toISOString()})}
        else{const lm=+w.lm||0,rm=+w.rm||0;if(lm||rm||!ex){const order=w.first==="right"?["right","left"]:["left","right"],segs=[];let t0=s.getTime();
          if(!lm&&!rm){/* new breast entry with no minutes: single left seg of 0 */segs.push({s:"left",a:s.toISOString(),b:s.toISOString()})}
          else for(const sd of order){const mm=sd==="left"?lm:rm;if(mm>0){segs.push({s:sd,a:new Date(t0).toISOString(),b:new Date(t0+mm*6e4).toISOString()});t0+=mm*6e4}}
          l.detail={side:"breast",segs};l.end=new Date(t0).toISOString()}}}
      else if(k==="bottle"){l.type="feed";l.detail={side:"bottle",oz:parseFloat(w.oz)||0};l.end=null}
      else if(k==="diaper"){l.type="diaper";l.detail={kind:w.dk};l.end=null}
      else{l.type=k;l.detail=null;l.end=mkEnd()}
      l.updated=Date.now();if(!ex)S.logs.push(l);save();closeSheet();render();toast(t("saved"))};
    if($("#eDel"))$("#eDel").onclick=function(){if(this.dataset.arm){S.logs=S.logs.filter(x=>x.id!==id);S.deleted[id]=Date.now();save();closeSheet();render()}else{this.dataset.arm=1;this.textContent="🗑 "+t("delTap");this.classList.remove("ghost")}}};
  draw()}
// ---- clicks ----
document.addEventListener("click",e=>{const el=e.target.closest("[data-cl]");if(!el)return;const D=el.dataset,v=D.v;
  switch(D.cl){case"breast":startBreast(v);break;case"bottle":bottleSheet();break;case"switch":switchBreast();break;case"stopfeed":stopFeed();break;
   case"diaper":logDiaper(v);break;case"day":logDay=Math.min(0,logDay+(+v));render();break;case"add":openEditor(null);break;
   case"who":window._meCb=null;sheet(`<h2 style="margin-top:0">👋 ${t("whoAreYou")}</h2><p class="mute small">${t("whoHelp")}</p><div class="choices"><button data-cl="me" data-v="${t("dad")}">${t("dad")}</button><button data-cl="me" data-v="${t("mom")}">${t("mom")}</button></div><label>${t("yourName")}</label><input id="meName" maxlength="20" value="${esc(me())}"><button class="btn" id="meSave">${t("savebtn")}</button><button class="btn ghost" data-close>${t("cancel")}</button>`);$("#meSave").onclick=()=>{const x=$("#meName").value.trim();if(x)setMe(x)};break;
   case"me":setMe(v);break;
   case"oz":{const n=$("#ozV"),x=Math.max(0,Math.min(20,(parseFloat(n.textContent)||0)+(+v)));n.textContent=x;break}
   case"ozset":$("#ozV").textContent=v;break;
   case"etype":window._edSet("kind",v);break;case"edk":window._edSet("dk",v);break}});
