/* Training v5 */
(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------------- Speicher ---------------- */
const LSK='training:';
function sget(k,d){try{const r=localStorage.getItem(LSK+k);return r?JSON.parse(r):d;}catch(e){return d;}}
function sset(k,v){try{localStorage.setItem(LSK+k,JSON.stringify(v));}catch(e){}}

/* ---------------- Datum ---------------- */
const DAY=864e5;
function isoWeek(d){
  d=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
  const day=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-day+3);
  const ft=new Date(Date.UTC(d.getUTCFullYear(),0,4));
  const fd=(ft.getUTCDay()+6)%7;ft.setUTCDate(ft.getUTCDate()-fd+3);
  return {year:d.getUTCFullYear(),week:1+Math.round((d-ft)/(7*DAY))};
}
const wkKey=d=>{const w=isoWeek(d);return `${w.year}-W${String(w.week).padStart(2,'0')}`;};
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const parseYmd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c);};
const monday=d=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x;};
const fmtD=s=>{const[a,b,c]=s.split('-');return `${c}.${b}.${a.slice(2)}`;};
const NOW=()=>new Date();
let TODAY=ymd(NOW()), WK=wkKey(NOW());

/* ---------------- Zustand ---------------- */
let HISTORY,LOG,S;
const DEFSET={mode:'zirkel',rounds:3,sets:'auto',vib:true,warm:true,sound:true,back:false,weights:[0,5,10,15]};
function loadLocal(){
  HISTORY=sget('history',{});LOG=sget('log',{});S=sget('v5',null);
  if(!S){S={epoch:ymd(monday(NOW())),plan:null,week:null,rate:{},done:{},sessions:[],flags:{},settings:{}};}
  S.settings=Object.assign({},DEFSET,S.settings||{});S.flags=S.flags||{};S.rate=S.rate||{};S.done=S.done||{};S.sessions=S.sessions||[];
}
loadLocal();
let pushT=null;
const save=()=>{sset('v5',S);sset('history',HISTORY);sset('log',LOG);sset('stamp',Date.now());
  if(window.CLOUD&&CLOUD.user){clearTimeout(pushT);pushT=setTimeout(cloudPush,1200);}};
function snapshot(){return {v5:JSON.stringify(S),history:JSON.stringify(HISTORY),log:JSON.stringify(LOG),stamp:sget('stamp',0)};}
async function cloudPush(){try{await CLOUD.push(snapshot());}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&window.CLOUD&&CLOUD.user){clearTimeout(pushT);cloudPush();}});

/* ---------------- Profil ---------------- */
const DEFPROF={eq:{chair:true,table:false,stairs:false,db:[],kb:[],bb:0,bench:false,rack:false,lm:false,loop:false,band:false,bar:false,dips:false,trx:false,rope:false,cable:false},freq:3,dur:15,cardio:'none',cardioN:1,level:'ein'};
const KILIANPROF={eq:{chair:true,table:true,stairs:true,db:[5,10,15],kb:[],bb:0,bench:false,rack:false,lm:false,loop:true,band:false,bar:true,dips:true,trx:false,rope:false},freq:3,dur:15,cardio:'run',cardioN:1,level:'fort'};
const prof=()=>{const p=S.profile||DEFPROF;if(curLoc()==='gym'){const g=p.gym||{};return {...p,eq:g.eq||window.GYM_EQ_DEF,dur:g.dur||60,isGym:true};}return p;};
/* Orte (5.11): Zuhause und Studio mit je eigener Ausrüstung und eigener Übungsauswahl; Fortschritt hängt an der Übung */
function curLoc(){const w=(S&&S.profile&&S.profile.where)||'home';if(w==='home'||w==='gym')return w;return S.loc==='gym'?'gym':'home';}
function syncLoc(){const l=curLoc(),o=S.planLoc||'home';if(l===o)return;S.planBy=S.planBy||{};S.planBy[o]={plan:S.plan,ord:S.ord};const n=S.planBy[l]||{};S.plan=n.plan||null;S.ord=n.ord||{};S.planLoc=l;S.week=null;}
function setLoc(l){if(curLoc()===l)return;S.loc=l;syncLoc();SESS=sessList();ensurePlan();save();}
function has(k){if(k==='machine')return true;const e=prof().eq;if(k==='db'||k==='kb')return (e[k]||[]).length>0;if(k==='bb')return (e.bb||0)>0;return !!e[k];}
function allowed(id){if(!EX[id])return false;const r=(window.REQ||{})[id];if(r&&r.rq&&!r.rq.some(g=>g.every(has)))return false;
  return true;}
function loadSrc(id){const r=(window.REQ||{})[id];if(!r||!r.load)return null;return r.load.find(has)||null;}
function cfgOf(p){if(p.isGym){const g={30:{stations:4,rounds:3},45:{stations:6,rounds:3},60:{stations:6,rounds:3},75:{stations:7,rounds:3},90:{stations:8,rounds:3}}[p.dur]||{stations:6,rounds:3};
  const c={...g,warm:true,rest:90,rrest:90};if(p.dur>=60)c.rounds=4;if(p.dur>=90)c.rest=c.rrest=105;if(p.level==='ein'&&p.dur>=60&&p.dur<90){c.rounds=3;c.stations=Math.min(8,c.stations+2);if(p.dur>=75)c.rest=c.rrest=120;}if(p.level==='ein'&&p.dur>=90)c.stations=8;c.auto=c.rounds;const o=S&&S.settings&&S.settings.sets;if(o&&o!=='auto')c.rounds=+o;return c;}
  const m={10:{stations:4,rounds:2,warm:false,rest:10,rrest:30},15:{stations:5,rounds:2,warm:true},20:{stations:5,rounds:3,warm:true},30:{stations:7,rounds:3,warm:true},45:{stations:7,rounds:4,warm:true,rest:30,rrest:90},60:{stations:9,rounds:4,warm:true,rest:30,rrest:90}}[p.dur]||{stations:4,rounds:3,warm:true};
  const c={...m};if(p.level==='ein'&&p.dur<=15)c.rounds=Math.max(2,c.rounds-1);if(p.level==='ein'&&p.dur===20)c.stations=4;
  c.auto=c.rounds;const o=typeof S!=='undefined'&&S&&S.settings&&S.settings.sets;if(o&&o!=='auto')c.rounds=+o;return c;}
/* geschätzte Dauer, wenn die Satzzahl von der Automatik abweicht */
/* Dauer: aus den geplanten Übungen geschätzt (ca. 3 s pro Wiederholung, 10 s Einrichten pro Satz, Pausen, Aufwärmen),
   danach mit der eigenen gemessenen Zeit kalibriert (Median der letzten 5 vollen Einheiten). */
/* Dauer nur für heute (Startkarte) bzw. eigenes Training: effektives Profil je Einheit */
function effProf(sid){const p=prof();if(p.isGym&&/^M/.test(sid||'')&&!(S.dayDur&&S.dayDur.d===TODAY&&S.dayDur.sid===sid))return {...p,dur:Math.min(p.dur,45)};if(sid==='CUST'&&S.custom)return {...p,dur:S.custom.dur};const o=S.dayDur;if(o&&o.d===TODAY&&o.sid===sid)return {...p,dur:o.dur};const mp=isMP(sid)&&mpOf(sid);if(mp)return {...p,dur:mp.dur};return p;}
/* Eigene, gespeicherte Pläne (S.myPlans) und Woche aus eigenen Plänen (S.myWeek) */
const isMP=sid=>/^MP_/.test(sid||'');
function myPlans(){return S.myPlans||(S.myPlans=[]);}
function planById(pid){return myPlans().find(x=>x.id===pid)||null;}
function mpOf(sid){if(!isMP(sid))return null;return planById(sid.split('_')[1]);}
function myWeekOn(){const w=S.myWeek;return !!(w&&w.on&&(w.ids||[]).some(planById));}
function rawEst(sid){const c=cfgOf(effProf(sid));const R=c.rounds;let ex=[];try{ex=sessEx(sid);}catch(e){}
  if(!ex.length)return prof().dur*60*c.rounds/c.auto;
  let t=(S.settings.warm&&c.warm)?120:0;
  for(const e of ex){const x=EX[e.id];const le=lastEntry(e.id);const reps=(le&&le.sets&&le.sets.length)?le.sets.reduce((a,b)=>a+b,0)/le.sets.length:(+x.def||10);
    const w=x.type==='time'?reps:reps*3.5;t+=R*((x.side?2*w:w)+15);}
  const n=ex.length;t+=(n*R-R)*(c.rest||15)+(R-1)*(c.rrest||45)+90;return t;}
function paceFactor(){const r=(S.sessions||[]).filter(x=>x.est&&x.min&&!x.short).slice(-5).map(x=>x.min*60/x.est).sort((a,b)=>a-b);
  if(r.length<2)return 1;return Math.min(1.8,Math.max(0.6,r[Math.floor(r.length/2)]));}
function estMin(p,sid){sid=sid||(SESS.find(x=>!x.run)||{}).id;return Math.max(4,Math.round(rawEst(sid)*paceFactor()/60));}
let SESS=[],SESS_ALL=[];
function sessList(){const p=prof(),c=cfgOf(p);const seen={};
  const full=(WEEK_T[p.freq]||WEEK_T[3]).map(k=>{const t=(p.isGym&&window.GYM_T&&GYM_T[k])||SESS_T.find(x=>x.id===k)||SPLIT_T[k];seen[k]=(seen[k]||0)+1;
    const id=seen[k]>1?k+String.fromCharCode(96+seen[k]):k;
    return {...t,id,name:t.name+(seen[k]>1?' ('+seen[k]+'.)':'')};});
  SESS_ALL=full; // alle Stationen der Vorlage: Plan deckt auch längere Tage ab
  const out=full.map(t=>({...t,st:t.st.slice(0,p.isGym&&/^M/.test(t.id)?cfgOf({...p,dur:Math.min(p.dur,45)}).stations:c.stations)}));
  if(myWeekOn()){out.length=0;const seenP={};for(const pid of S.myWeek.ids){const pl=planById(pid);if(!pl)continue;seenP[pid]=(seenP[pid]||0)+1;
      out.push({id:'MP_'+pid+(seenP[pid]>1?'_'+seenP[pid]:''),name:pl.name+(seenP[pid]>1?' ('+seenP[pid]+'.)':''),sub:pl.groups.map(grpLabel).join(' · '),reg:regOfGroups(pl.groups),my:pid,st:[]});}}
  if(p.cardio&&p.cardio!=='none'){for(let i=0;i<(p.cardioN||1);i++)out.push({id:i?'RUN2':'RUN',name:CARDIO[p.cardio].label+(i?' 2':''),run:true,ctype:p.cardio});}
  return out;}
const isRun=sid=>/^RUN/.test(sid);
const runIdOf=sid=>sid==='RUN2'?S.week.run2:S.week.run;
function goalOf(){const n=SESS.filter(x=>!x.run).length;return Math.max(1,n);}
/* Ziel je Woche: gilt das Ziel, das in der Woche eingestellt war. Alte Wochen ohne Eintrag: höchstens 2. */
function wGoal(k){if(!k||k===WK)return goalOf();const g=(S.wgoal||{})[k];return g||goalOf();}
function snapGoal(k){S.wgoal=S.wgoal||{};k=k||WK;if(k===WK||!S.wgoal[k])S.wgoal[k]=goalOf();}
/* Einmalig: alte Wochen ohne gespeichertes Ziel festschreiben. Woche mit mindestens aktuellem Ziel: aktuelles Ziel.
   Sonst höchstens 2 (die meisten hatten vorher 2 oder weniger eingestellt). Danach ändert sich nichts mehr rückwirkend. */
function freezeGoals(){if(S.migGoal)return;S.wgoal=S.wgoal||{};const g=goalOf();const old=Object.keys(HISTORY).filter(k=>k<WK&&!S.wgoal[k]&&HISTORY[k]>0);
  /* Früheres Ziel schätzen: häufigste Trainingszahl pro Woche (bei Gleichstand die kleinere), höchstens das heutige Ziel. */
  const cnt={};for(const k of old){const v=HISTORY[k];cnt[v]=(cnt[v]||0)+1;}let mode=0,best=0;for(const v of Object.keys(cnt).map(Number).sort((a,b)=>a-b))if(cnt[v]>best){best=cnt[v];mode=v;}
  const lg=Math.max(1,Math.min(g,mode||g));for(const k of Object.keys(HISTORY))if(k<WK&&!S.wgoal[k])S.wgoal[k]=lg;S.migGoal=1;}
function weekMet(k){return (HISTORY[k]||0)>=wGoal(k);}
function weekOver(k){return Math.max(0,(HISTORY[k]||0)-wGoal(k));}

function weeksSinceEpoch(d){return Math.floor((monday(d)-parseYmd(S.epoch))/(7*DAY)+0.01);}
function curBlock(){return Math.max(0,Math.floor(weeksSinceEpoch(NOW())/4));}
function weekInBlock(){return (Math.max(0,weeksSinceEpoch(NOW()))%4)+1;}

/* ---------------- Zufall ---------------- */
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function wpick(ids,ws,r){const tot=ws.reduce((a,b)=>a+b,0);if(tot<=0)return ids[Math.floor(r()*ids.length)];let x=r()*tot;for(let i=0;i<ids.length;i++){x-=ws[i];if(x<=0)return ids[i];}return ids[ids.length-1];}

/* ---------------- Bewertung ---------------- */
const rateOf=id=>(S.rate[id]&&S.rate[id].v)||0;
function setRate(id,v,why){
  if(v===0){delete S.rate[id];}
  else S.rate[id]={v,d:TODAY,wk:WK,why:why||null};
  save();
}

/* ---------------- Plan ---------------- */
function weight(id,slot,prev,prev2){
  if(rateOf(id)===-1)return 0;
  let w=(BASEW[id]||1);
  if(rateOf(id)===1)w*=3;
  // vorhandene Ausrüstung nutzen: Übungen mit Zusatzlast oder Gerät bevorzugen
  const rq=(window.REQ||{})[id];
  if(loadSrc(id))w*=4;else if(rq&&rq.rq&&rq.rq.some(g=>g.every(has)&&g.some(k=>k!=='chair')))w*=1.6;
  if(prof().level==='ein'&&(window.ADVANCED||[]).includes(id))w*=0.05;
  if(S.settings.back&&(window.BACKCARE||[]).includes(id))w*=0.03;
  if(prof().isGym&&!(rq&&rq.rq))w*=0.3; // im Studio: Körpergewichts-Heimübungen nur, wenn nichts Besseres da ist
  if(prev&&prev[slot]===id){w*=rateOf(id)===1?1:0.3; if(prev2&&prev2[slot]===id)w*=0.05;}
  return w;
}
const fbOf=(k,pool)=>(window.POOL_FB&&POOL_FB[pool])||STATION_FALLBACK[k]||STATION_FALLBACK[(k||'').replace(/\d+$/,'')]||STATION_FALLBACK.x;
function poolIds(pool,stKey){let ids=(POOLS[pool]||[]).filter(allowed);
  if(!ids.length&&stKey)for(const fp of fbOf(stKey,pool)){ids=(POOLS[fp]||[]).filter(allowed);if(ids.length)break;}
  return ids;}
/* used: schon im Plan (wird gemieden), in derselben Einheit nie doppelt */
function pickFor(slot,pool,used,seed,prev,prev2,sel){
  const [sid,stKey]=slot.split('.');
  const inSess=new Set(Object.entries(sel||(S.plan&&S.plan.sel)||{}).filter(([k,v])=>k.split('.')[0]===sid&&k!==slot&&v).map(([,v])=>v));
  const ok=id=>!inSess.has(id);
  let ids=poolIds(pool,stKey).filter(id=>ok(id)&&!used.has(id));
  if(prof().level==='ein'){const easy=ids.filter(id=>!(window.ADVANCED||[]).includes(id));if(easy.length)ids=easy;}
  if(!ids.length&&/^g[A-Z]/.test(pool||''))ids=poolIds(pool,stKey).filter(ok); // Studio: lieber dieselbe Übung in zwei Einheiten als eine fremde
  if(!ids.length)for(const fp of fbOf(stKey,pool)){ids=(POOLS[fp]||[]).filter(id=>allowed(id)&&ok(id)&&!used.has(id));if(ids.length)break;}
  if(!ids.length)ids=poolIds(pool,stKey).filter(ok);
  if(!ids.length)for(const fp of fbOf(stKey,pool)){ids=(POOLS[fp]||[]).filter(id=>allowed(id)&&ok(id));if(ids.length)break;}
  if(!ids.length)return null;
  let ws=ids.map(id=>weight(id,slot,prev,prev2));
  if(ws.every(w=>w===0))ws=ids.map(()=>1);
  return wpick(ids,ws,rng(hash(seed+slot)));
}
function slotsAll(){const out=[];const L=SESS_ALL.length?SESS_ALL:SESS;const mx=Math.max(0,...L.map(s=>(s.st||[]).length));
  for(let i=0;i<mx;i++)for(const s of L){if(s.run||!s.st[i])continue;const [k,pool,label]=s.st[i];out.push({slot:s.id+'.'+k,pool,label,sid:s.id});}return out;}
function newPlan(b){
  const old=S.plan;const prev=old?old.sel:null, prev2=old?old.prev:null;
  const used=new Set(), sel={};
  for(const sl of slotsAll()){const id=pickFor(sl.slot,sl.pool,used,'b'+b+S.epoch,prev,prev2,sel);sel[sl.slot]=id;if(id)used.add(id);}
  S.plan={block:b,sel,prev,user:{},checkedWk:WK};
}
function ensurePlan(){
  syncLoc();
  const b=curBlock();
  if(!S.plan||S.plan.block!==b)newPlan(b);
  if(S.plan.checkedWk!==WK){
    // abgewählte Übungen fliegen ab der neuen Woche raus
    const used=new Set(Object.values(S.plan.sel));
    for(const sl of slotsAll()){
      const id=S.plan.sel[sl.slot];const r=S.rate[id];
      if(r&&r.v===-1&&r.wk!==WK){used.delete(id);const n=pickFor(sl.slot,sl.pool,used,'w'+WK,S.plan.prev,null);S.plan.sel[sl.slot]=n;used.add(n);}
    }
    S.plan.checkedWk=WK;
  }
  { // fehlende oder mit der Ausrüstung nicht mehr machbare Slots neu füllen
    const used=new Set(Object.values(S.plan.sel));
    for(const sl of slotsAll()){const id=S.plan.sel[sl.slot];const pl=POOLS[sl.pool];if(!id||!allowed(id)||(pl&&!pl.includes(id)&&!fbOf(sl.slot.split('.')[1],sl.pool).some(fp=>(POOLS[fp]||[]).includes(id)))){used.delete(id);const n=pickFor(sl.slot,sl.pool,used,'f'+WK,S.plan.prev,null);S.plan.sel[sl.slot]=n;if(n)used.add(n);}}
  }
  const ctype=prof().cardio;
  if(S.week&&S.week.wk===WK&&ctype&&ctype!=='none'&&S.week.ctype!==ctype)S.week=null;
  if(S.week&&S.week.wk===WK&&S.week.bonus&&SESS.filter(s=>!s.run).some(s=>!S.week.bonus[s.id]||!allowed(S.week.bonus[s.id].id)))S.week=null;
  if(!S.week||S.week.wk!==WK){
    const r=rng(hash('wk'+WK)), bonus={};
    SESS.filter(s=>!s.run).forEach((s,i)=>{
      const wn=weeksSinceEpoch(NOW());const th=BONUS_THEMES[(((i+wn)%BONUS_THEMES.length)+BONUS_THEMES.length)%BONUS_THEMES.length];
      let ids=POOLS[th[0]].filter(allowed);if(!ids.length)ids=POOLS.mob.filter(allowed);const ws=ids.map(id=>rateOf(id)===-1?0:(rateOf(id)===1?3:1));
      bonus[s.id]={id:wpick(ids,ws.every(w=>!w)?ids.map(()=>1):ws,r),theme:th[1]};
    });
    const ct=(ctype&&ctype!=='none')?ctype:'run';const rids=POOLS[CARDIO[ct].pool];const rws=rids.map(id=>rateOf(id)===-1?0:(rateOf(id)===1?3:1)*(id==='dauerlauf'?0.6:1));
    const run=wpick(rids,rws.every(w=>!w)?rids.map(()=>1):rws,r);
    S.week={wk:WK,bonus,ctype:ct,run,run2:ct==='run'?(run==='dauerlauf'?'int33':'dauerlauf'):run};
  }
  save();
}
function sessObj(sid){if(sid==='CUST')return custObj();return SESS.find(x=>x.id===sid);}
function stationsOf(sid){return cfgOf(effProf(sid)).stations;}
function sessEx(sid){if(sid==='CUST')return (S.custom&&S.custom.ex||[]).map((id,i)=>({slot:'CUST.'+i,pool:null,label:grpLabel(S.custom.of&&S.custom.of[i]),id}));
  if(isMP(sid)){const pl=mpOf(sid);if(!pl)return [];const used=new Set();return pl.ex.map((id,i)=>{let x=id;if(EX[x]&&(!allowed(x)||rateOf(x)===-1)){const g=pl.of[i]||(MG[x]&&MG[x].p[0]);const alt=g&&custPickList(g,pl.ex.concat([...used])).find(a=>allowed(a)&&rateOf(a)!==-1);if(alt)x=alt;}used.add(x);return {slot:sid+'.'+i,pool:null,label:grpLabel(pl.of[i]),id:x};}).filter(e=>EX[e.id]&&allowed(e.id));}
  const s=(SESS_ALL.find(x=>x.id===sid))||SESS.find(x=>x.id===sid);const l=s.st.slice(0,stationsOf(sid)).map(([k,pool,label])=>({slot:sid+'.'+k,pool,label,id:S.plan.sel[sid+'.'+k]})).filter(e=>e.id);
  const o=S.ord&&S.ord[sid];if(o&&o.length){const ix=e=>{const i=o.indexOf(e.slot);return i<0?999:i;};l.forEach((e,i)=>e._i=i);l.sort((a,b)=>ix(a)-ix(b)||a._i-b._i);}return l;}
function moveSlot(sid,slot,dir){if(isMP(sid)){const pl=mpOf(sid);if(!pl)return;const i=+slot.split('.')[1],j=i+dir;if(j<0||j>=pl.ex.length)return;[pl.ex[i],pl.ex[j]]=[pl.ex[j],pl.ex[i]];[pl.of[i],pl.of[j]]=[pl.of[j],pl.of[i]];save();return;}
  const l=sessEx(sid).map(e=>e.slot);const i=l.indexOf(slot),j=i+dir;if(i<0||j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];
  const full=((SESS_ALL.find(x=>x.id===sid))||SESS.find(x=>x.id===sid)).st.map(([k])=>sid+'.'+k);S.ord=S.ord||{};S.ord[sid]=l.concat(full.filter(k=>!l.includes(k)));save();}
function slotOfId(id){for(const x of (SESS||[]).filter(x=>!x.run))for(const e of sessEx(x.id))if(e.id===id&&e.pool)return e.slot;return null;}
function slotLabel(slot){const [sid,k]=slot.split('.');if(sid==='CUST')return 'Eigenes Training';if(isMP(sid)){const pl=mpOf(sid);return pl?pl.name:'';}const s=SESS_ALL.find(x=>x.id===sid)||SESS.find(x=>x.id===sid);if(!s)return '';const st=s.st.find(x=>x[0]===k);return st?`${s.name} · ${st[2]}`:s.name;}
function swapSlot(slot,id){S.plan.sel[slot]=id;S.plan.user[slot]=true;save();}

/* ---------------- Woche ---------------- */
const doneWk=()=>S.done[WK]||(S.done[WK]={});
/* Zusatztrainings: Einheiten über den Wochenplan hinaus (doppelt gemacht, eigenes Training ohne Ersatz) zählen mit (S.extra[Woche]) */
function extraWk(k){return ((S.extra||{})[k||WK])||0;}
function weekCount(k){k=k||WK;return Object.keys(S.done[k]||{}).filter(id=>!isRun(id)).length+extraWk(k);}
function addExtra(info){S.extra=S.extra||{};S.extra[WK]=extraWk()+1;if(info){S.extraAs=S.extraAs||{};(S.extraAs[WK]=S.extraAs[WK]||[]).push(info);}snapGoal();HISTORY[WK]=weekCount();save();}
function markDone(sid,info){doneWk()[sid]=TODAY;if(info){S.doneAs=S.doneAs||{};(S.doneAs[WK]=S.doneAs[WK]||{})[sid]=info;}snapGoal();HISTORY[WK]=weekCount();save();}
function markDoneOn(sid,d){const k=wkKey(parseYmd(d));const w=S.done[k]||(S.done[k]={});w[sid]=d;snapGoal(k);HISTORY[k]=weekCount(k);save();}
function unmarkDone(sid){const w=doneWk();const d=w[sid];if(!d)return;delete w[sid];if(S.doneAs&&S.doneAs[WK])delete S.doneAs[WK][sid];HISTORY[WK]=weekCount();
  const i=(S.sessions||[]).map((x,j)=>x.sid===sid&&x.d===d&&x.manual?j:-1).filter(j=>j>=0).pop();if(i!=null&&i>=0)S.sessions.splice(i,1);save();}
function logSheet(sid,back){
  const s=SESS.find(x=>x.id===sid);if(!s)return;
  const wd=['So','Mo','Di','Mi','Do','Fr','Sa'];const days=[];for(let i=0;i<7;i++){const d=parseYmd(TODAY);d.setDate(d.getDate()-i);days.push(ymd(d));}
  const lbl=(d,i)=>i===0?'Heute':i===1?'Gestern':`${wd[parseYmd(d).getDay()]} ${fmtD(d).slice(0,5)}`;
  const mins=[10,15,20,30,45,60];const est=s.run?null:estMin(null,sid);
  const st={d:TODAY,min:s.run?null:mins.reduce((a,m)=>Math.abs(m-est)<Math.abs(a-est)?m:a,mins[0])};
  const draw=()=>{const k=wkKey(parseYmd(st.d));const other=k!==WK;const taken=(S.done[k]||{})[sid];
    openSheet(`<div class="pat">${esc(s.name)}</div><h3>Training nachtragen</h3><div class="small" style="margin:4px 0 12px">Für Trainings, die du ohne die App gemacht oder vergessen hast abzuhaken. Zählt für die Woche und die Serie.</div>
      <h2>Wann?</h2><div class="dchips">${days.map((d,i)=>`<button class="${d===st.d?'on':''}" data-ld="${d}">${lbl(d,i)}</button>`).join('')}</div>
      ${s.run?'':`<h2 style="margin-top:14px">Wie lange etwa?</h2><div class="segs">${mins.map(m=>`<button class="${m===st.min?'on':''}" data-lm="${m}">${m}</button>`).join('')}</div>`}
      ${other?`<div class="cnote" style="margin-top:12px">Das war letzte Woche und zählt für letzte Woche.${taken?' Dort ist dieses Training schon abgehakt.':''}</div>`:''}
      <div class="btnrow" style="margin-top:16px"><button class="btn pri" id="lgo" ${taken?'disabled':''}>${I.check} Eintragen</button></div>`,
    sh=>{$$('[data-ld]',sh).forEach(b=>b.onclick=()=>{st.d=b.dataset.ld;draw();});
      $$('[data-lm]',sh).forEach(b=>b.onclick=()=>{st.min=+b.dataset.lm;draw();});
      $('#lgo',sh).onclick=()=>{if(taken)return;markDoneOn(sid,st.d);S.sessions.push({d:st.d,sid,...(s.run?{ex:runIdOf(sid)}:{min:st.min}),manual:true});
        S.sessions.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);save();toast('Nachgetragen.');closeSheet();renderAll();};});};
  draw();
}
function lastStrengthDate(){let best=null;for(const wk in S.done)for(const sid in S.done[wk]){if(isRun(sid))continue;const d=S.done[wk][sid];if(!best||d>best)best=d;}return best;}
function suggestion(){
  const dn=doneWk();const yest=ymd(new Date(NOW().getTime()-DAY));
  const doneToday=Object.entries(dn).filter(([,d])=>d===TODAY).map(([s])=>s).filter(s=>SESS.some(x=>x.id===s));
  const openS=SESS.filter(s=>!s.run&&!dn[s.id]).map(s=>s.id);
  const openR=SESS.filter(s=>s.run&&!dn[s.id]).map(s=>s.id);
  const runOpen=openR.length>0;
  if(!openS.length&&!runOpen)return {kind:'complete'};
  if(doneToday.length){
    let nx=openS[0]||openR[0]||null;
    return {kind:'today',done:doneToday,next:nx};
  }
  // 48 h je Muskelregion: was wurde gestern belastet?
  const regOf=sid=>{const x=SESS.find(z=>z.id===sid);return x?(x.reg||'full'):'full';};
  const clash=(a,b)=>a!=='light'&&b!=='light'&&(a==='full'||b==='full'||a===b);
  const yReg=[];for(const wk in S.done)for(const sid in S.done[wk])if(!isRun(sid)&&S.done[wk][sid]===yest)yReg.push(regOf(sid));
  for(const x of S.sessions||[])if(x.sid==='CUST'&&x.d===yest&&x.groups&&!x.replace)yReg.push(regOfGroups(x.groups));
  if(yReg.length){
    const free=openS.find(sid=>!yReg.some(r=>clash(r,regOf(sid))));
    if(free)return {kind:'go',sid:free,note:free!==openS[0]?'Das eigentlich nächste Training trifft die Muskeln von gestern, deshalb heute diese.':null};
    if(runOpen)return {kind:'go',sid:openR[0],note:'Gestern war Krafttag für dieselben Muskeln. Heute Ausdauer oder Pause.'};
    return {kind:'go',sid:openS[0],note:'Gestern waren dieselben Muskeln dran. Wenn möglich heute Pause.'};
  }
  if(openS.length)return {kind:'go',sid:openS[0]};
  return {kind:'go',sid:openR[0]};
}

/* ---------------- Figuren ---------------- */
function figEx(id,opt){
  const ALIAS={int33:'int44',dauerlauf:'int44',gehen:'farmer'};
  if(!(window.EXA&&EXA[id])&&ALIAS[id]){if(id==='gehen')opt=Object.assign({},opt,{nodb:true});id=ALIAS[id];}
  let ex=window.EXA&&EXA[id];
  if(!ex)return null;
  if(opt&&opt.nodb){ex=Object.assign({},ex,{props:(ex.props||[]).filter(p=>p.t!=='db')});}
  else if(EX[id]&&!(opt&&opt.raw)){const src=loadSrc(id);const r=(window.REQ||{})[id];
    if(src==='kb')ex=Object.assign({},ex,{props:(ex.props||[]).map(p=>p.t==='db'?{t:'kb',j:p.j,s:p.s}:p)});
    else if(src==='bb')ex=Object.assign({},ex,{props:(ex.props||[]).filter(p=>!(p.t==='db'&&p.j==='ha2')).map(p=>p.t==='db'?{t:'bb',j:p.j}:p)});
    else if(r&&r.load&&!src&&!(r.rq||[]).length)ex=Object.assign({},ex,{props:(ex.props||[]).filter(p=>p.t!=='db')});}
  return ex;
}
function mountFig(el,id,opt){
  if(!el)return;const ex=figEx(id,opt);
  if(!ex){el.innerHTML=`<div style="display:grid;place-items:center;height:100%;color:var(--ink3);font-size:11px">${esc((EX[id]||{}).n||id)}</div>`;return;}
  FIG.mount(el,ex,{aspect:(opt&&opt.aspect)||1.2,still:opt&&opt.still});
}
function mountAll(root){$$('[data-fig]',root||document).forEach(el=>mountFig(el,el.dataset.fig,{aspect:+(el.dataset.aspect||1.15),still:el.dataset.still!==undefined?+el.dataset.still:undefined,nodb:el.dataset.nodb==='1'}));}

/* ---------------- Icons ---------------- */
const I={
 up:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v11H4V10h3zM7 10l4-8c1.7 0 2.8 1.2 2.4 3L13 9h6.2c1.3 0 2.2 1.2 1.9 2.4l-2 8A2 2 0 0 1 17.2 21H7"/></svg>',
 down:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14V3H4v11h3zM7 14l4 8c1.7 0 2.8-1.2 2.4-3L13 15h6.2c1.3 0 2.2-1.2 1.9-2.4l-2-8A2 2 0 0 0 17.2 3H7"/></svg>',
 check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l5 5L20 6"/></svg>',
 play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
 x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 swap:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
 note:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
 arrup:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
 arrdn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
 info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
 video:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 6h11a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm13 4l4-2.5v9L17 14z"/></svg>',
 fig:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="4.5" r="2"/><path d="M12 7v7M12 14l-4 7M12 14l4 7M7 10h10"/></svg>',
 gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
 star:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>',
 home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
 list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1.4" fill="currentColor"/><circle cx="4" cy="12" r="1.4" fill="currentColor"/><circle cx="4" cy="18" r="1.4" fill="currentColor"/></svg>',
 chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18M6 16l4-5 3 3 5-7"/></svg>',
 book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5"/></svg>',
 skip:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l8 7-8 7zM17 5v14"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
};

/* ---------------- Ton, Display wach ---------------- */
let AC=null;
function audio(){try{if(!AC)AC=new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();}catch(e){}}
function beep(f,dur,vol){if(!S.settings.sound||!AC)return;try{const o=AC.createOscillator(),g=AC.createGain();o.connect(g);g.connect(AC.destination);o.frequency.value=f||880;o.type='sine';const t=AC.currentTime;g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol||0.3,t+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+(dur||0.15));o.start(t);o.stop(t+(dur||0.15)+0.02);}catch(e){}}
const tick=()=>beep(660,0.08,0.18);
/* Vibration: Android über navigator.vibrate. iPhone kennt das nicht; dort löst ein verstecktes iOS-Schaltelement ein kurzes haptisches Klopfen aus (iOS 18+). */
let HX=null;
function haptic(n){if(S&&S.settings&&S.settings.vib===false)return;n=n||3;
  if(navigator.vibrate){try{navigator.vibrate(n>1?[180,90,180,90,260]:[120]);}catch(e){}return;}
  try{if(!HX){const l=document.createElement('label');l.setAttribute('aria-hidden','true');l.style.cssText='position:fixed;left:-200px;top:0;opacity:0.01;pointer-events:none';const i=document.createElement('input');i.type='checkbox';i.setAttribute('switch','');l.appendChild(i);document.body.appendChild(l);HX=l;}
    for(let k=0;k<n;k++)setTimeout(()=>{try{HX.click();}catch(e){}},k*160);}catch(e){}}
const ding=()=>{beep(880,0.16);setTimeout(()=>beep(1175,0.22),170);haptic(3);};
let WL=null;
async function wake(on){try{if(on&&'wakeLock' in navigator){WL=await navigator.wakeLock.request('screen');}else if(!on&&WL){await WL.release();WL=null;}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&P.on)wake(true);});

function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),2400);}

/* ---------------- Sheet ---------------- */
function openSheet(html,onMount){const sh=$('#sheet');sh.innerHTML='<div class="grab"></div><button class="sheet-x" aria-label="Schließen">'+I.x+'</button>'+html;$('.sheet-x',sh).onclick=closeSheet;$('#sheetbg').classList.add('on');sh.classList.add('on');sh.scrollTop=0;if(onMount)onMount(sh);mountAll(sh);}
let SBACK=null;
function closeSheet(){vidStop();const sh=$('#sheet');$$('[data-fig]',sh).forEach(el=>FIG.unmount(el));const back=SBACK;SBACK=null;if(back){back();return;}sh.classList.remove('on');$('#sheetbg').classList.remove('on');setTimeout(()=>{if(!sh.classList.contains('on'))sh.innerHTML='';},300);}

/* ---------------- Video ----------------
   Eingebettet, nie heruntergeladen. Startpunkt pro Video lokal einstellbar ("Clip ab hier"). */
let YTP=null;const YTQ=[];
function ytApi(cb){if(window.YT&&YT.Player)return cb();YTQ.push(cb);if(YTP)return;YTP=1;const t=document.createElement('script');t.src='https://www.youtube.com/iframe_api';document.head.appendChild(t);
  window.onYouTubeIframeAPIReady=()=>{while(YTQ.length)YTQ.shift()();};}
function clipOf(vid){const c=(S.clip||{})[vid]||{};return {s:c.s||0,e:c.e||0};}
let VP=null,VPT=null;
function vidBox(vid){return `<div class="vwrap"><div class="vbox"><div id="ytp"></div></div><div class="vctl"><button data-seek="-5">« 5 s</button><button data-seek="5">5 s »</button><button data-snd="1">Ton an</button><button data-clip="s">Clip ab hier</button><button data-clip="e">Ende hier</button><button data-clip="r">Zurücksetzen</button></div></div>`;}
let VCUR='',VFB=null;
function vidMount(root,vid,fb){
  clearInterval(VPT);try{VP&&VP.destroy&&VP.destroy();}catch(e){}VP=null;VCUR=vid;VFB=fb||null;
  const host=$('#ytp',root);if(!host)return;
  const show=()=>{const c=clipOf(VCUR);const ctl=$('.vctl',root);if(ctl)ctl.dataset.info=c.s||c.e?`Clip ${c.s}s${c.e?' bis '+c.e+'s':''}`:'';};
  root._vshow=show;
  ytApi(()=>{if(!document.body.contains(host)||VCUR!==vid||VP)return;const c=clipOf(vid);
    try{VP=new YT.Player(host,{videoId:vid,width:'100%',height:'100%',playerVars:{autoplay:1,mute:1,playsinline:1,controls:1,rel:0,modestbranding:1,iv_load_policy:3,start:c.s,fs:1},
      events:{onReady:e=>{try{e.target.mute();e.target.seekTo(clipOf(VCUR).s,true);e.target.playVideo();}catch(err){}},
              onStateChange:e=>{try{if(e.data===0){e.target.seekTo(clipOf(VCUR).s,true);e.target.playVideo();}}catch(err){}},
              onError:()=>{if(VFB&&VFB!==VCUR){const f=VFB;VFB=null;toast('Video nicht verfügbar, zeige das andere');vidSwap(root,f);}else toast('Video nicht verfügbar');}}});}catch(err){VP=null;return;}
    let lastT=0;VPT=setInterval(()=>{try{const c=clipOf(VCUR);if(!VP||!VP.getCurrentTime)return;const t=VP.getCurrentTime();
      // nur beim normalen Abspielen über das Clip-Ende zurückspringen, nicht wenn du selbst vorspulst
      if(c.e&&t>=c.e&&lastT<c.e&&t-lastT<1.5)VP.seekTo(c.s,true);lastT=t;}catch(e){}},250);
  });
  $$('[data-seek]',root).forEach(b=>b.onclick=e=>{e.stopPropagation();try{const t=Math.max(0,VP.getCurrentTime()+(+b.dataset.seek));VP.seekTo(t,true);VP.playVideo();}catch(err){}});
  $$('[data-snd]',root).forEach(b=>b.onclick=e=>{e.stopPropagation();try{if(VP.isMuted()){VP.unMute();VP.setVolume(100);VP.playVideo();b.textContent='Ton aus';}else{VP.mute();b.textContent='Ton an';}}catch(err){}});
  $$('[data-clip]',root).forEach(b=>b.onclick=e=>{e.stopPropagation();const vid=VCUR;S.clip=S.clip||{};const cur=S.clip[vid]||{};let t=0;try{t=Math.floor(VP.getCurrentTime());}catch(err){}
    if(b.dataset.clip==='s'){cur.s=t;if(cur.e&&cur.e<=t)delete cur.e;toast('Clip startet jetzt bei '+t+' s');}
    else if(b.dataset.clip==='e'){if(t>(cur.s||0)){cur.e=t;toast('Clip endet bei '+t+' s');try{VP.seekTo(cur.s||0,true);}catch(err){}}}
    else{delete S.clip[vid];toast('Clip zurückgesetzt');try{VP.seekTo(0,true);}catch(err){}}
    if(b.dataset.clip!=='r')S.clip[vid]=cur;save();show();});
  show();
}
/* Video wechseln ohne den Player neu zu bauen (iOS stürzt beim schnellen Abreißen und Neuaufbau des iframes gern ab) */
function vidSwap(root,vid,fb){
  let ok=false;
  try{if(VP&&VP.loadVideoById&&VP.getIframe&&root.contains(VP.getIframe())){VCUR=vid;VFB=fb||null;VP.loadVideoById({videoId:vid,startSeconds:clipOf(vid).s});ok=true;}}catch(e){ok=false;}
  if(ok){const sb=$('[data-snd]',root);if(sb)sb.textContent=(()=>{try{return VP.isMuted()?'Ton an':'Ton aus';}catch(e){return 'Ton an';}})();root._vshow&&root._vshow();return;}
  vidStop();root.innerHTML=vidBox(vid);vidMount(root,vid,fb);
}
function vidStop(){clearInterval(VPT);try{VP&&VP.destroy&&VP.destroy();}catch(e){}VP=null;VCUR='';}

/* ---------------- Notizen ---------------- */
function noteOf(id){return ((S.notes||{})[id]||'').trim();}
function setNote(id,t){S.notes=S.notes||{};t=(t||'').slice(0,500);if(t.trim())S.notes[id]=t;else delete S.notes[id];save();}
function noteBox(id){return `<div class="notebox"><label for="nt_${id}">Deine Notiz</label><textarea id="nt_${id}" data-note="${id}" rows="2" maxlength="500" placeholder="z. B. Sitzhöhe 4, enger Griff, links vorsichtig">${esc((S.notes||{})[id]||'')}</textarea></div>`;}
function bindNote(root){$$('[data-note]',root).forEach(t=>{let to=null;const go=()=>{clearTimeout(to);setNote(t.dataset.note,t.value);};t.oninput=()=>{clearTimeout(to);to=setTimeout(go,600);};t.onblur=go;});}
function noteSheet(id,after){
  openSheet(`<div class="pat">${esc(EX[id].n)}</div><h3>Notiz</h3><div class="small" style="margin:4px 0 10px">Erscheint ab jetzt bei jedem Training mit dieser Übung.</div>${noteBox(id)}
    <div class="btnrow" style="margin-top:12px"><button class="btn pri" id="nsave">Speichern</button></div>`,sh=>{bindNote(sh);
    const ta=$('textarea',sh);setTimeout(()=>{try{ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);}catch(e){}},250);
    $('#nsave',sh).onclick=()=>{setNote(id,ta.value);closeSheet();after&&after();};});
}

/* ---------------- Übungsdetail ---------------- */
function doseChips(id){
  const x=EX[id];const ch=[];
  ch.push(x.tgt+(x.type==='time'?'':' Wdh')+(x.side?' pro Seite':''));
  const src=loadSrc(id);if(x.kg&&src){const k=fitKg(x.kg,id);if(k)ch.push((x.n2&&src!=='bb'&&src!=='lm'?'2 Hanteln à ':'')+k+' kg'+(src==='lm'?' Scheiben':''));}
  if(x.type==='time'&&['beine','zug','druck','core'].includes(x.cat))ch.push('Aufhören, kurz bevor die Form nachlässt');else if(x.type!=='run'&&['beine','zug','druck'].includes(x.cat))ch.push('Aufhören, wenn noch 1–2 gehen');
  return ch;
}
function rateBar(id,ctx){
  const r=rateOf(id);const why=S.rate[id]&&S.rate[id].why;
  return `<div class="ratebar"><span>${r===1?'Gefällt dir, kommt öfter':r===-1?'Abgewählt, kommt ab nächster Woche nicht mehr':'Wie findest du die Übung?'}</span>
   <div class="thumbs"><button class="th up ${r===1?'on':''}" data-rate="1" data-id="${id}" aria-label="Daumen hoch">${I.up}</button><button class="th down ${r===-1?'on':''}" data-rate="-1" data-id="${id}" aria-label="Daumen runter">${I.down}</button></div></div>
   ${r===-1?`<div class="reasons">${['Schmerz','Langweilig','Aufbau nervt','Zu leicht'].map(w=>`<button data-why="${w}" data-id="${id}" class="${why===w?'on':''}">${w}</button>`).join('')}</div>`:''}`;
}
function bindRate(root,after){
  $$('[data-rate]',root).forEach(b=>b.onclick=e=>{e.stopPropagation();const id=b.dataset.id,v=+b.dataset.rate;const cur=rateOf(id);setRate(id,cur===v?0:v);if(cur!==v&&v===1)toast('Kommt öfter.');if(cur!==v&&v===-1){const sl=!P.on&&slotOfId(id);if(sl){after&&after();setTimeout(()=>confirmSheet('Gleich ersetzen?',EX[id].n+' kommt ab nächster Woche nicht mehr. Du kannst sie auch jetzt schon tauschen.','Jetzt tauschen',()=>swapSheet(sl,()=>renderAll()),null,{safe:true,no:'Ab nächster Woche'}),250);return;}toast('Kommt ab nächster Woche nicht mehr.');}after&&after();});
  $$('[data-why]',root).forEach(b=>b.onclick=e=>{e.stopPropagation();const id=b.dataset.id,w=b.dataset.why;
    if(w==='Zu leicht'){setRate(id,0);S.flags[id]={hard:true,d:TODAY};save();toast('Bleibt drin. Nächstes Mal schwerer: '+EX[id].p);}
    else{S.rate[id]={...S.rate[id],why:w};save();}
    after&&after();});
}
function exDetail(id){
  const x=EX[id];const v=window.VID&&VID[id];const slot=S.plan&&slotOfId(id);
  const render=()=>{
    openSheet(`<div class="pat">${esc(grpTxt(id)||x.pat)}</div><h3>${esc(x.n)}</h3>
      <div class="media" id="dmedia"><div class="fig" data-fig="${id}" data-aspect="1.25"></div></div>
      ${v?`<div class="mtoggle"><button class="on" data-m="fig">${I.fig} Animation</button><button data-m="v">${I.video} Video</button>${v.alt?'<button data-m="alt" aria-label="Zweites Video">2. Video</button>':''}</div>`:''}
      <div class="dose">${doseChips(id).map(c=>`<span>${esc(c)}</span>`).join('')}</div>
      <ul class="cues">${x.c.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>
      ${x.type!=='run'?noteBox(id):''}
      <div class="kv"><b>Häufiger Fehler:</b> ${esc(x.e)}</div>
      <div class="kv"><b>Schwerer:</b> ${esc(x.p)}</div>
      <div class="kv"><b>Leichter:</b> ${esc(x.r)}</div>
      <div class="kv"><b>Muskeln:</b> ${esc(x.m)}</div>
      <div class="kv"><b>Studienlage:</b> ${{A:'sehr gut belegt',B:'gut belegt',C:'plausibel, wenig Studien'}[x.g]||esc(x.g)}</div>
      ${!allowed(id)?`<div class="small" style="margin-top:6px">${esc(needTxt(id))}. Unter Einstellungen bei der Ausrüstung nachtragen.</div>`:slot?`<div class="small" style="margin-top:6px">Im Plan: ${esc(slotLabel(slot).split(' · ')[0])}</div>`:''}
      ${slot&&!freeList(slot)?`<button class="chip" id="dswap" style="margin-top:10px">${I.swap.replace('<svg','<svg style="width:13px;height:13px;vertical-align:-2px"')} Im Plan tauschen</button>`:''}
      ${x.type!=='run'?rateBar(id):''}
      ${v?`<div class="small" style="margin-top:12px">Video: ${esc(v.c)} · <a href="https://www.youtube.com/watch?v=${v.v}" target="_blank" rel="noopener" class="ytlink" style="color:var(--ink3)">auf YouTube öffnen</a></div>`:''}
      ${x.src&&x.src.length?`<div class="flinks" style="margin-top:10px"><div class="small" style="margin-bottom:2px">Quellen zur Technik</div>${x.src.map(u=>{let h='';try{h=new URL(u).hostname.replace(/^www\./,'');}catch(e){}return `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(h)}</a>`;}).join('')}</div>`:''}`,
    sh=>{
      bindRate(sh,render);bindNote(sh);const ds=$('#dswap',sh);if(ds)ds.onclick=()=>{swapSheet(slot,()=>renderAll());};
      $$('.mtoggle button',sh).forEach(b=>b.onclick=()=>{
        $$('.mtoggle button',sh).forEach(o=>o.classList.toggle('on',o===b));
        const m=$('#dmedia',sh);
        if(b.dataset.m==='fig'){vidStop();m.innerHTML=`<div class="fig" data-fig="${id}" data-aspect="1.25"></div>`;mountAll(m);return;}
        const vid=b.dataset.m==='alt'?v.alt:v.v,fb=b.dataset.m==='alt'?v.v:v.alt;
        if(VCUR===vid&&m.querySelector('.vwrap'))return;
        const f=m.querySelector('.fig');if(f)FIG.unmount(f);
        if(m.querySelector('.vwrap'))vidSwap(m,vid,fb);else{vidStop();m.innerHTML=vidBox(vid);vidMount(m,vid,fb);}
      });
    });
  };
  render();
}

/* ---------------- Heute ---------------- */
function ringSvg(frac,col){const r=23,c=2*Math.PI*r;return `<svg viewBox="0 0 54 54"><circle cx="27" cy="27" r="${r}" fill="none" stroke="var(--line)" stroke-width="6"/><circle cx="27" cy="27" r="${r}" fill="none" stroke="${col||'var(--accent)'}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(c*frac).toFixed(1)} ${c.toFixed(1)}"/></svg>`;}
function streak(){let n=0;const d=monday(NOW());d.setDate(d.getDate()-7);for(let i=0;i<300;i++){const k=wkKey(d);if(weekMet(k)){n++;d.setDate(d.getDate()-7);}else break;}if(weekMet(WK))n++;return n;}
function bestStreak(){const ks=Object.keys(HISTORY).filter(k=>HISTORY[k]>0).sort();if(!ks.length)return 0;const d=monday(parseWk(ks[0]));let best=0,cur=0;for(let i=0;i<600;i++){const k=wkKey(d);if(k>WK)break;if(weekMet(k)){cur++;best=Math.max(best,cur);}else if(k!==WK)cur=0;d.setDate(d.getDate()+7);}return best;}
function parseWk(k){const [y,w]=k.split('-W').map(Number);const d=new Date(y,0,4);const dd=(d.getDay()||7)-1;d.setDate(d.getDate()-dd+(w-1)*7);return d;}
function extraTotal(){return Object.keys(HISTORY).reduce((a,k)=>a+weekOver(k),0);}
function sessName(id){if(isMP(id)){const m=mpOf(id);return m?m.name:'Eigener Plan';}const t=(window.SESS_T||[]).find(x=>x.id===id)||(window.GYM_T||[]).find(x=>x.id===id);return t?t.name:'Training';}
function doneInfo(sid,k){return ((S.doneAs||{})[k||WK]||{})[sid]||null;}
function shortMin(sid){return Math.max(4,Math.round(sessEx(sid).length*1.2));}
function sessCard(sid,sug){
  const s=SESS.find(x=>x.id===sid);
  if(s.run){const rid=runIdOf(sid);const x=EX[rid];const cd=CARDIO[s.ctype]||CARDIO.run;
    return `<div class="next runcard"><div class="lbl">${sug&&sug.note?'Vorschlag':'Als Nächstes'}</div><div class="ttl">${esc(x.n)}</div><div class="sub">${esc(x.tgt)} · ${esc(x.c[0])}</div>
      ${sug&&sug.note?`<div class="note">${esc(sug.note)}</div>`:''}
      <div class="stgrid" style="grid-template-columns:1fr 2fr"><div class="stc"><div class="fig" data-fig="${cd.fig}" data-aspect="1" ${cd.nodb?'data-nodb="1"':''}></div></div><div style="font-size:13px;color:#d9d2c6;align-self:center">Timer mit Signalton pro Phase. Oder einfach mit der Uhr machen und hier abhaken.</div></div>
      <div class="btnrow"><button class="btn pri" data-start="${sid}">${I.play} Timer starten</button><button class="btn sec" data-markrun="${sid}">Erledigt</button></div></div>`;}
  const ex=sessEx(sid);
  return `<div class="next"><div class="lbl">${sug&&sug.note?'Vorschlag':'Als Nächstes'}</div><div class="ttl">${esc(s.name)}</div><div class="sub">${esc(s.sub)}</div>
    ${sug&&sug.note?`<div class="note">${esc(sug.note)}</div>`:''}
    <button class="durchip" data-dur="${sid}">⏱ ≈${estMin(null,sid)} Min${S.dayDur&&S.dayDur.d===TODAY&&S.dayDur.sid===sid?' · heute angepasst':''} <span>ändern</span></button>
    <div class="stgrid">${ex.map(e=>`<button class="stc" data-ex="${e.id}"><div class="fig" data-fig="${e.id}" data-aspect="1"></div><div class="nm">${esc(shortN(e.id))}</div></button>`).join('')}</div>
    <div class="btnrow"><button class="btn pri" data-start="${sid}">${I.play} Start</button><button class="btn sec" data-short="${sid}">Kurz · ${shortMin(sid)} Min</button></div></div>`;
}
function renderHome(){
  ensurePlan();
  const d=NOW();const dn=doneWk();const xtra=extraWk();const cnt=weekCount();const tot=SESS.filter(s=>!s.run).length,goal=goalOf();
  const dateStr=d.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'});
  const sug=suggestion();
  let main='';
  if(sug.kind==='complete'){main=cnt>goal?`<div class="next donecard goldcard"><div class="lbl">Über dem Ziel</div><div class="ttl">+${cnt-goal} diese Woche.</div><div class="sub">${cnt} Trainings bei einem Ziel von ${goal}. Jedes weitere zählt wieder extra.</div><div class="btnrow"><button class="btn sec" id="xtrab">${I.star} Noch ein Extra</button></div></div>`:`<div class="next donecard"><div class="lbl" style="color:#d8ecd0">Woche komplett</div><div class="ttl">Alles erledigt.</div><div class="sub" style="color:#d8ecd0">Jedes weitere Training diese Woche ist ein Extra und zählt in Gold.</div><div class="btnrow"><button class="btn sec" id="xtrab">${I.star} Extra-Training</button></div></div>`;}
  else if(sug.kind==='today'){
    main=`<div class="next donecard"><div class="lbl" style="color:#d8ecd0">Heute erledigt</div><div class="ttl">${sug.done.map(s=>{const inf=doneInfo(s);if(inf)return esc(inf.n);const x=SESS.find(z=>z.id===s)||(isMP(s)&&mpOf(s));return esc(x?x.name:'Training');}).join(' + ')} ${I.check.replace('<svg','<svg style="width:26px;height:26px;vertical-align:-3px"')}</div><div class="sub" style="color:#d8ecd0">${sug.next?'Als Nächstes: '+esc(SESS.find(x=>x.id===sug.next).name)+', am besten morgen.':'Woche fast geschafft.'}</div></div>`;
  }else main=sessCard(sug.sid,sug);
  const b=curBlock()+1, wib=weekInBlock();
  $('#v-home').innerHTML=`
   <div class="top"><div><div class="date">${esc(dateStr)}</div><h1>Heute</h1></div><button class="iconbtn" id="gear" aria-label="Einstellungen">${I.gear}</button></div>
   ${!isStandalone()&&!S.settings.instSeen&&(S.sessions||[]).length>0?installCard():''}
   <div class="weekbar ${cnt>goal?'over':''}"><div class="ring">${ringSvg(Math.min(1,cnt/goal),cnt>goal?'#c9962b':cnt>=goal?'var(--good)':'var(--accent)')}<b>${Math.min(cnt,goal)}/${goal}</b>${cnt>goal?`<em class="ringplus">+${cnt-goal}</em>`:''}</div>
     <div style="flex:1"><div class="wkpills">${SESS.map(s=>{const inf=doneInfo(s.id);return `<span class="pill ${dn[s.id]?'done':''}">${dn[s.id]?I.check:''}${inf?esc(inf.n):s.run?esc(s.name):s.name.replace('Ganzkörper ','')}</span>`;}).join('')}${cnt>goal?`<span class="pill extra gold">${I.star}+${cnt-goal} extra</span>`:''}</div>
     <div class="wkmeta"><span>${cnt>goal?`Ziel geschafft, +${cnt-goal} extra`:cnt>=goal?'Wochenziel geschafft':(streak()>0&&((NOW().getDay()+6)%7)>=3)?`Noch ${goal-cnt}, dann hält deine Serie`:`Wochenziel: ${goal} ${goal===1?"Training":"Trainings"}`}</span>${streak()?`<button class="streakchip" id="stk">${(()=>{const e=earnedBadges().filter(b=>b.k==='streak').pop();return e?badgeSvg(e,true,20):'';})()}${streak()} ${streak()===1?'Woche':'Wochen'} in Folge</button>`:''}</div></div></div>
   ${(S.profile&&S.profile.where==='both')?`<div class="locseg"><button class="${curLoc()==='home'?'on':''}" data-loc="home">Zuhause</button><button class="${curLoc()==='gym'?'on':''}" data-loc="gym">Im Studio</button></div>`:''}
   ${main}
   <h2>Diese Woche${curLoc()==='gym'&&S.profile.where==='both'?' · Studio':''}</h2>
   <div class="slist">${SESS.map(s=>{const done=dn[s.id];
     if(s.run){const x=EX[runIdOf(s.id)];const cd=CARDIO[s.ctype]||CARDIO.run;return `<button class="srow ${done?'done':''}" data-sess="${s.id}"><div class="minis"><div class="mini" data-fig="${cd.fig}" ${cd.nodb?'data-nodb="1"':''} data-aspect="1" data-still="0.3"></div></div><div class="t"><b>${esc(s.name)}</b><span>${esc(x.n)} · ${esc(x.tgt)}</span></div><div class="ok">${I.check}</div></button>`;}
     const inf=done?doneInfo(s.id):null;if(inf)return `<button class="srow done own" data-sess="${s.id}"><div class="minis">${(inf.ex||[]).filter(id=>EX[id]).map(id=>`<div class="mini" data-fig="${id}" data-aspect="1" data-still="0.35"></div>`).join('')}</div><div class="t"><b>${esc(inf.n)}</b><span>Eigenes Training statt ${esc(s.name)} ·&nbsp;${fmtD(done)}</span></div><div class="ok">${I.check}</div></button>`;
     const ex=sessEx(s.id);return `<button class="srow ${done?'done':''}" data-sess="${s.id}"><div class="minis">${ex.map(e=>`<div class="mini" data-fig="${e.id}" data-aspect="1" data-still="0.35"></div>`).join('')}</div><div class="t"><b>${esc(s.name)}</b><span>${done?'Erledigt '+fmtD(done):(s.sub?esc(s.sub).replace(/ · /g,' ·&nbsp;')+' ·&nbsp;':'')+'<span class="nw">'+ex.length+'&nbsp;Übungen</span>'}</span></div><div class="ok">${I.check}</div></button>`;}).join('')}</div>
   ${(()=>{const orphan=Object.keys(dn).filter(id=>!isRun(id)&&!SESS.some(x=>x.id===id)).map(id=>({n:(doneInfo(id)||{}).n||sessName(id),d:dn[id],ex:(doneInfo(id)||{}).ex}));
     const xa=((S.extraAs||{})[WK]||[]).slice();const n=extraWk();while(xa.length<n)xa.push({n:'Zusätzliches Training'});const rows=orphan.concat(xa.slice(0,n));const gold=Math.max(0,cnt-goal);
     return rows.map((x,i)=>{const isGold=i>=rows.length-gold;return `<div class="srow done ${isGold?'extra':'plus'}"><div class="minis">${(x.ex||[]).filter(id=>EX[id]).map(id=>`<div class="mini" data-fig="${id}" data-aspect="1" data-still="0.35"></div>`).join('')}</div><div class="t"><b>${esc(x.n)}</b><span>${isGold?'Extra über dem Ziel':'Zusätzlich, zählt fürs Ziel'}${x.d?' ·&nbsp;'+fmtD(x.d):''}</span></div><div class="ok">${isGold?I.star:I.check}</div></div>`;}).join('');})()}
   <button class="custbtn" id="custb">${I.plus}<div><b>Eigenes Training</b><span>Muskelgruppen und Dauer selbst wählen</span></div></button>
   ${myPlans().length?`<button class="custbtn sec" id="plansb">${I.note}<div><b>Meine Pläne</b><span>${myPlans().length} gespeichert${myWeekOn()?' · bestimmen deine Woche':''}</span></div></button>`:''}
   ${myWeekOn()?`<div class="blockinfo">Deine Woche besteht aus deinen eigenen Plänen. Ändern unter „Meine Pläne“.</div>`:`<div class="blockinfo">${wib<4?`Neue Übungen in ${5-wib} ${5-wib===1?'Woche':'Wochen'}.`:'Nächste Woche gibt es neue Übungen.'}</div>`}`;
  mountAll($('#v-home'));
  $('#gear').onclick=openSettings;
  const sk=$('#stk');if(sk)sk.onclick=()=>setTab('prog');
  const xb=$('#xtrab');if(xb)xb.onclick=()=>custSheet(!!(CST&&CST.d===TODAY&&!CST.planId));
  $('#custb').onclick=()=>custSheet(!!(CST&&CST.d===TODAY&&!CST.planId));
  const pb=$('#plansb');if(pb)pb.onclick=()=>plansSheet();
  $$('#v-home [data-loc]').forEach(b=>b.onclick=()=>{setLoc(b.dataset.loc);renderHome();void 0;});
  $$('#v-home [data-dur]').forEach(b=>b.onclick=()=>durSheet(b.dataset.dur));
  $$('#v-home [data-start]').forEach(b=>b.onclick=()=>{audio();isRun(b.dataset.start)?startRun(b.dataset.start):startSession(b.dataset.start,false);});
  $$('#v-home [data-short]').forEach(b=>b.onclick=()=>{audio();startSession(b.dataset.short,true);});
  $$('#v-home [data-markrun]').forEach(b=>b.onclick=()=>{const sid=b.dataset.markrun;markDone(sid);S.sessions.push({d:TODAY,sid,ex:runIdOf(sid),manual:true});save();toast('Abgehakt.');renderAll();});
  $$('#v-home [data-ex]').forEach(b=>b.onclick=()=>exDetail(b.dataset.ex));
  $$('#v-home [data-sess]').forEach(b=>b.onclick=()=>sessSheet(b.dataset.sess));
  const ib=$('#v-home #instb');if(ib)ib.onclick=()=>{S.settings.instSeen=true;save();showInstall();renderHome();};
}
let REORD=false;
function sessSheet(sid){
  const s=SESS.find(x=>x.id===sid);const done=doneWk()[sid];
  if(s.run){const rid=runIdOf(sid);const cd=CARDIO[s.ctype]||CARDIO.run;const key=sid==='RUN2'?'run2':'run';
    openSheet(`<div class="pat">${esc(s.name)}</div><h3>${esc(EX[rid].n)}</h3><div class="media"><div class="fig" data-fig="${cd.fig}" ${cd.nodb?'data-nodb="1"':''} data-aspect="1.4"></div></div>
     <ul class="cues">${EX[rid].c.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>
     ${POOLS[cd.pool].length>1?`<h2 style="margin-top:14px">Diese Woche</h2>`:''}
     <div class="altlist">${(POOLS[cd.pool].length>1?POOLS[cd.pool]:[]).map(id=>`<div class="excard" role="button" tabindex="0" data-run="${id}"><div class="t"><b>${esc(EX[id].n)} ${id===rid?'<span class="tag rot">gewählt</span>':''}</b><span>${esc(EX[id].tgt)} · ${esc(EX[id].c[0])}</span></div><div class="thumbs"><span role="button" class="th up ${rateOf(id)===1?'on':''}" data-rate="1" data-id="${id}">${I.up}</span><span role="button" class="th down ${rateOf(id)===-1?'on':''}" data-rate="-1" data-id="${id}">${I.down}</span></div></div>`).join('')}</div>
     <div class="btnrow" style="margin-top:14px"><button class="btn pri" id="go">${I.play} Timer starten</button><button class="btn ghost" id="mk" style="flex:0 0 auto;padding:0 16px">${done?'Erledigt ✓':'Abhaken'}</button></div>${done?`<button class="linkbtn" id="undo">Doch nicht erledigt? Zurücksetzen</button>`:''}`,
    sh=>{bindRate(sh,()=>sessSheet(sid));$$('[data-run]',sh).forEach(b=>b.onclick=e=>{if(e.target.closest('.th'))return;S.week[key]=b.dataset.run;save();sessSheet(sid);renderHome();});
      $('#go',sh).onclick=()=>{audio();closeSheet();startRun(sid);};$('#mk',sh).onclick=()=>{if(done){closeSheet();return;}logSheet(sid);};const ud=$('#undo',sh);if(ud)ud.onclick=()=>{unmarkDone(sid);toast('Zurückgesetzt.');closeSheet();renderAll();};});
    return;}
  const ex=sessEx(sid);const bonus=S.week.bonus[sid]||{id:null,theme:''};
  openSheet(`<div class="pat">${esc(s.sub)}</div><h3>${esc(s.name)}</h3>${done?`<div class="small" style="margin-top:4px">Erledigt am ${fmtD(done)}</div>`:''}
   <div class="exhead"><h2>Übungen</h2><button class="linkbtn sm" id="reord">${REORD?'Fertig':'Reihenfolge ändern'}</button></div>
   ${ex.map((e,i)=>`<div class="excard" data-exd="${e.id}"><div class="fig" data-fig="${e.id}" data-aspect="1"></div><div class="t"><b><span class="nw">${i+1}.&nbsp;</span>${esc(EX[e.id].n)}</b><span>${esc((EX[e.id].m||grpTxt(e.id)).split(", ").slice(0,2).join(", "))} <span class="nw">·&nbsp;${esc(doseChips(e.id)[0])}</span></span>
     ${noteOf(e.id)?`<div class="exnote">${I.note}${esc(noteOf(e.id))}</div>`:''}</div>
     ${REORD?`<div class="cmv"><button data-mv="${e.slot}" data-dir="-1" ${i===0?'disabled':''} aria-label="Nach oben">${I.arrup}</button><button data-mv="${e.slot}" data-dir="1" ${i===ex.length-1?'disabled':''} aria-label="Nach unten">${I.arrdn}</button></div>`:`<button class="cbtn swb" data-swap="${e.slot}" aria-label="Tauschen">${I.swap}<span>Tauschen</span></button>`}</div>`).join('')}
   ${bonus.id&&!ex.some(e=>e.id===bonus.id)?`<h2>Bonus · optional · ${esc(bonus.theme)}</h2>
   <div class="excard" data-exd="${bonus.id}"><div class="fig" data-fig="${bonus.id}" data-aspect="1"></div><div class="t"><b>${esc(EX[bonus.id].n)}</b><span>2 Runden am Ende, wenn du Lust hast</span></div></div>`:''}
   <div class="btnrow" style="margin-top:16px"><button class="btn pri" id="go">${I.play} ${done?'Nochmal':'Start'}</button><button class="btn ghost" id="gos" style="flex:0 0 auto;padding:0 16px">Kurz · ${shortMin(sid)} Min</button></div>
   <div class="small" style="margin-top:8px">Kurz heißt: jede Übung nur einmal, ohne Aufwärmen. Zählt trotzdem für die Woche.</div>
   ${isMP(sid)?`<button class="linkbtn" id="mped">Plan bearbeiten</button>`:''}
   ${done?`<button class="linkbtn" id="undo">Doch nicht erledigt? Zurücksetzen</button>`:`<button class="linkbtn" id="logb">Schon gemacht? Nachtragen</button>`}`,
  sh=>{bindRate(sh,()=>{sessSheet(sid);renderHome();});
    $('#reord',sh).onclick=()=>{const y=sh.scrollTop;REORD=!REORD;sessSheet(sid);$('#sheet').scrollTop=y;};
    const me=$('#mped',sh);if(me)me.onclick=()=>{custSheet(false,{planId:s.my});};
    $$('[data-exd]',sh).forEach(c=>c.onclick=e=>{if(e.target.closest('button'))return;exDetail(c.dataset.exd);});
    $$('[data-swap]',sh).forEach(b=>b.onclick=e=>{e.stopPropagation();swapSheet(b.dataset.swap,()=>{sessSheet(sid);renderHome();});});
    $$('[data-mv]',sh).forEach(b=>b.onclick=e=>{e.stopPropagation();const y=sh.scrollTop;moveSlot(sid,b.dataset.mv,+b.dataset.dir);sessSheet(sid);$('#sheet').scrollTop=y;renderHome();});
    $('#go',sh).onclick=()=>{audio();closeSheet();startSession(sid,false);};
    $('#gos',sh).onclick=()=>{audio();closeSheet();startSession(sid,true);};
    const lb=$('#logb',sh);if(lb)lb.onclick=()=>logSheet(sid);const ud=$('#undo',sh);if(ud)ud.onclick=()=>{unmarkDone(sid);toast('Zurückgesetzt.');closeSheet();renderAll();};});
}
/* Slot ohne Pool (Eigenes Training, eigener Plan): Liste gehört zu S.custom bzw. zum Plan */
function freeList(slot){if(!slot)return null;const [sid,k]=slot.split('.');if(sid==='CUST')return S.custom?{ex:S.custom.ex,of:S.custom.of,i:+k}:null;const pl=mpOf(sid);return pl?{ex:pl.ex,of:pl.of,i:+k}:null;}
function slotId(slot){const f=freeList(slot);if(f)return f.ex[f.i];return S.plan.sel[slot];}
function freeSwapSheet(slot,after){const f=freeList(slot);if(!f)return;const cur=f.ex[f.i],g=f.of[f.i]||(MG[cur]&&MG[cur].p[0])||'brust';
  const ids=custPickList(g,f.ex,f.i).filter(id=>id!==cur);
  openSheet(`<div class="pat">Tauschen · ${esc(slotLabel(slot))}</div><h3>Statt ${esc(EX[cur].n)}</h3><div class="small" style="margin:6px 0 14px">Gleiche Muskelgruppe (${esc(grpLabel(g))}). ${isMP(slot.split('.')[0])?'Wird im Plan gespeichert.':'Gilt für dieses Training.'}</div>
   <div class="altlist">${ids.map(id=>`<button class="excard" data-pick="${id}"><div class="fig" data-fig="${id}" data-aspect="1"></div><div class="t"><b>${esc(EX[id].n)}</b><span>${esc(EX[id].pat||'')}${MG[id].r==='isolation'?' · Isolation':''}</span></div></button>`).join('')||'<div class="small">Mit deiner Ausrüstung gibt es hier keine weitere Übung.</div>'}</div>`,
  sh=>{$$('[data-pick]',sh).forEach(b=>b.onclick=()=>{f.ex[f.i]=b.dataset.pick;save();toast('Getauscht: '+EX[b.dataset.pick].n);closeSheet();setTimeout(()=>after&&after(),320);});});}
function swapSheet(slot,after){
  if(!slot)return;
  if(freeList(slot))return freeSwapSheet(slot,after);
  const pool=slotsAll().find(s=>s.slot===slot).pool;const cur=S.plan.sel[slot];
  const sid0=slot.split('.')[0];const same=new Set(sessEx(sid0).map(e=>e.id).filter(x=>x!==cur));
  const others=new Set(SESS.filter(x=>x.id!==sid0&&!x.run).flatMap(x=>sessEx(x.id).map(e=>e.id)));
  let ids=poolIds(pool,slot.split('.')[1]).filter(id=>id!==cur&&!same.has(id));
  if(ids.length<3)for(const fp of fbOf(slot.split('.')[1],pool))for(const id of (POOLS[fp]||[]))if(allowed(id)&&id!==cur&&!same.has(id)&&!ids.includes(id))ids.push(id);
  ids.sort((a,b)=>(rateOf(b)-rateOf(a))||((others.has(a)?1:0)-(others.has(b)?1:0)));
  openSheet(`<div class="pat">Tauschen · ${esc(slotLabel(slot).split(' · ')[0])}</div><h3>Statt ${esc(EX[cur].n)}</h3><div class="small" style="margin:6px 0 14px">Gilt, bis die Übungen wechseln. Die Auswahl trainiert dieselben Muskeln.</div>
   <div class="altlist">${ids.map(id=>`<button class="excard ${rateOf(id)===-1?'dis':''}" data-pick="${id}"><div class="fig" data-fig="${id}" data-aspect="1"></div><div class="t"><b>${esc(EX[id].n)}</b><span>${esc(doseChips(id).slice(0,2).join(' · '))}</span>${rateOf(id)===1?'<span class="tag up">gemocht</span>':''}${rateOf(id)===-1?'<span class="tag down">abgewählt</span>':''}${others.has(id)?'<span class="tag">auch in einem anderen Training</span>':''}</div></button>`).join('')||'<div class="small">Mit deiner Ausrüstung gibt es hier keine Alternative.</div>'}</div>`,
  sh=>{$$('[data-pick]',sh).forEach(b=>b.onclick=()=>{swapSlot(slot,b.dataset.pick);toast('Getauscht: '+EX[b.dataset.pick].n);closeSheet();setTimeout(()=>after&&after(),320);});});
}

/* ---------------- Übungen ---------------- */
let LIBF='alle';
/* Lesbare Zusatzinfos: fehlende Ausrüstung, Muskelgruppe statt Bewegungsmuster */
function eqLabel(k){for(const L of [window.EQUIP||[],window.GYM_EQUIP||[]])for(const [,items] of L)for(const it of items)if(it[0]===k)return it[1];return k;}
function needTxt(id){const r=(window.REQ||{})[id];if(!r||!r.rq)return 'Fehlt: Ausrüstung';const g=r.rq.slice().sort((a,b)=>a.filter(k=>!has(k)).length-b.filter(k=>!has(k)).length)[0];const m=g.filter(k=>!has(k)).map(eqLabel);return 'Fehlt: '+m[0].replace(/ (mit|oder) .*$/,'')+(m.length>1?' und mehr':'');}
const KS={"rdl": "Kreuzheben rumänisch", "nordic": "Beinbeuger kniend", "revnordic": "Knie-Rücklage", "calf": "Wadenheben langsam", "schraegls": "Schräg-Liegestütz", "pushplus": "Liegestütz Plus", "deadbug": "Arm-Bein-Strecken", "pallof": "Rumpf gegen Drehung", "rackcarry": "Kettlebell tragen vorn", "pullthrough": "Kettlebell durchziehen", "cfacepull": "Zug zum Gesicht", "serratus": "Arme an der Wand", "kindhaltung": "Kindhaltung", "passthrough": "Schulter-Passthrough", "stuhlext": "Brust-Streckung am Stuhl", "mckenzie": "Rücken-Strecken passiv", "lhbank": "Bankdrücken Langhantel", "lmclean": "Landmine Umsetzen", "lmrow": "Landmine-Rudern", "lmslrdl": "Landmine einbeinig", "lhrdl": "Kreuzheben Langhantel", "lhpress": "Schulterdrücken Langhantel", "hipthrust": "Hüftheben Langhantel", "schraegbank": "Schräg-Bankdrücken", "facepull": "Zug zum Gesicht", "lhkniebeuge": "Kniebeuge mit Stange", "beinbeuger": "Beinbeuger", "wadenpresse": "Waden an der Beinpresse", "suitcase": "Koffer tragen", "rudern2": "Rudern vorgebeugt", "superman": "Rücken-Strecken liegend", "lmpress": "Landmine-Stoßdrücken"};const shortN=id=>KS[id]||EX[id].n;
function grpTxt(id){const m=window.MG&&MG[id];if(!m||!m.p.length){const r=m&&m.r;return r==='mobility'?'Beweglichkeit':r==='cardio'?'Ausdauer':'';}const t=m.p.map(grpLabel);if(m.a==='trizeps'&&!t.includes('Brust'))t.push('Trizeps');if(m.a==='bizeps'&&!t.includes('Rücken'))t.push('Bizeps');return t.join(', ')+(m.r==='mobility'?' · Beweglichkeit':'');}
function renderLib(){
  ensurePlan();
  const inRot=new Set(SESS.filter(x=>!x.run).flatMap(x=>sessEx(x.id).map(e=>e.id)));
  const pools=new Set(Object.values(POOLS).flat());
  const flt=id=>LIBF==='alle'||(LIBF==='aktuell'&&inRot.has(id))||(LIBF==='up'&&rateOf(id)===1)||(LIBF==='down'&&rateOf(id)===-1);
  let h=`<div class="top"><div><div class="date">${Object.keys(EX).length} Übungen</div><h1>Übungen</h1></div></div>
   <div class="chips">${[['alle','Alle'],['aktuell','Im Plan'],['up','Gemocht'],['down','Abgewählt']].map(([k,l])=>`<button class="chip ${LIBF===k?'on':''}" data-f="${k}">${l}</button>`).join('')}</div>`;
  let any=false;
  for(const [cat,label] of CATS){
    const ids=Object.keys(EX).filter(id=>EX[id].cat===cat&&flt(id));if(!ids.length)continue;any=true;
    h+=`<h2>${esc(label)}</h2>`;
    h+=ids.map(id=>{const x=EX[id],r=rateOf(id);
      return `<button class="excard ${r===-1?'dis':''}" data-exd="${id}"><div class="fig" data-fig="${id==='int33'||id==='dauerlauf'?'int44':id}" data-aspect="1"></div><div class="t"><b>${esc(x.n)}</b><span>${esc(grpTxt(id))}</span>
        ${inRot.has(id)?'<span class="tag rot">im Plan</span>':''}${r===1?'<span class="tag up">gemocht</span>':''}${r===-1?'<span class="tag down">abgewählt</span>':''}${!allowed(id)?`<span class="tag">${esc(needTxt(id))}</span>`:!pools.has(id)?'<span class="tag">nur zum Nachschlagen</span>':''}</div>
        </button>`;}).join('');
  }
  if(!any)h+=`<div class="empty" style="margin-top:12px">Hier ist noch nichts.</div>`;
  $('#v-lib').innerHTML=h;mountAll($('#v-lib'));
  $$('#v-lib [data-f]').forEach(b=>b.onclick=()=>{LIBF=b.dataset.f;renderLib();});
  bindRate($('#v-lib'),renderLib);
  $$('#v-lib [data-exd]').forEach(c=>c.onclick=e=>{if(e.target.closest('.th'))return;exDetail(c.dataset.exd);});
}

/* ---------------- Fortschritt ---------------- */
function fmtKg(k){return String(k).replace('.',',');}
function entryBest(e){if(e.sets&&e.sets.length)return Math.max(...e.sets);const n=(String(e.v||'').match(/\d+/g)||[]).map(Number).filter(x=>x<200);return n.length?Math.max(...n):null;}
function spark(vals){const v=vals.filter(x=>x!=null);if(v.length<2)return '';const mn=Math.min(...v),mx=Math.max(...v),w=96,h=36,p=4;const pts=v.map((y,i)=>[p+i*(w-2*p)/(v.length-1),h-p-(mx===mn?0.5:(y-mn)/(mx-mn))*(h-2*p)]);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}"><polyline points="${pts.map(q=>q.map(n=>n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pts[pts.length-1][0].toFixed(1)}" cy="${pts[pts.length-1][1].toFixed(1)}" r="3" fill="var(--accent)"/></svg>`;}
function renderProg(){
  const total=Object.values(HISTORY).reduce((a,b)=>a+b,0);
  const keys=[];const d=monday(NOW());d.setDate(d.getDate()-7*11);for(let i=0;i<12;i++){keys.push(wkKey(d));d.setDate(d.getDate()+7);}
  const ids=Object.keys(LOG).filter(k=>(LOG[k]||[]).length&&EX[k]).sort((a,b)=>{const la=LOG[a][LOG[a].length-1].d,lb=LOG[b][LOG[b].length-1].d;return lb.localeCompare(la);});
  let h=`<div class="top"><div><div class="date">Seit Beginn</div><h1>Fortschritt</h1></div></div>
   <div class="stats3"><div><b>${total}</b><span>Trainings</span></div><div><b>${Object.keys(HISTORY).filter(k=>HISTORY[k]>0&&weekMet(k)).length}</b><span>Wochen mit Ziel</span></div><div><b>${streak()}</b><span>Wochen in Folge</span></div></div>
   <h2>Abzeichen</h2>${badgeStrip()}
   <h2>Letzte 12 Wochen</h2>
   <div class="weekswrap"><div class="weeks">${(()=>{const mx=Math.max(...keys.map(k=>Math.max(wGoal(k),HISTORY[k]||0)));return keys.map(k=>{const v=HISTORY[k]||0,g=wGoal(k),o=v>g;const hh=v?Math.max(8,Math.round(v/mx*48)):4;const gh=o?Math.max(4,Math.round((v-g)/v*hh)):0;return `<div class="wk" title="KW ${+k.split('-W')[1]}: ${v} von ${g}">${o?`<em>+${v-g}</em>`:''}<div class="col" style="height:${hh}px;background:${v>=g?'var(--good)':v>0?'var(--accent)':'var(--line)'}">${o?`<i class="gold" style="height:${gh}px"></i>`:''}</div></div>`;}).join('');})()}</div><div class="wklbl"><span>KW ${+keys[0].split('-W')[1]}</span><span class="wklg"><i class="g"></i>Ziel <i class="o"></i>Extra</span><span>KW ${+keys[keys.length-1].split('-W')[1]}</span></div></div>
   <h2>Übungen</h2>`;
  if(!ids.length)h+=`<div class="empty">Noch keine Einträge. Alles, was du im Training einträgst, landet hier mit Datum.</div>`;
  for(const id of ids){
    const es=LOG[id];const last=es[es.length-1];const fv=e=>{if(e.sets&&e.sets.length)return fmtSets(id,{sets:e.sets,kg:e.kg,kgs:e.kgs});const m=/^([\d ·]+?)( s)? · ([\d.,]+) kg$/.exec(e.v||'');if(m){const r=m[1].split(' · ').map(Number);return fmtSets(id,{sets:r,kg:+m[3].replace(',','.')});}return e.v;};const unit=EX[id].type==='time'?' s':'';
    const top=e=>{if(e.kgs&&e.sets&&e.sets.length){let bi=0,bv=-1;e.sets.forEach((r,i)=>{const v=(e.kgs[i]||0)*(1+r/30);if(v>bv){bv=v;bi=i;}});return {r:e.sets[bi],k:e.kgs[bi]||0};}return {r:entryBest(e),k:e.kg||0};};
    const sc=e=>{const t=top(e);if(t.r==null)return null;return t.k?t.k*(1+t.r/30):t.r;};const bests=es.map(sc);
    let bi=-1,bv=-1;es.forEach((e,i)=>{const v=sc(e);if(v!=null&&v>bv){bv=v;bi=i;}});
    const be=bi>=0?es[bi]:null;const bt=be?top(be):null;const best=bt?(bt.k?`${bt.r}${unit} mit ${fmtKg(bt.k)} kg`:bt.r+unit):0;
    h+=`<div class="prog"><div class="h"><div class="fig" data-fig="${id}" data-aspect="1" data-still="0.3"></div><div class="t"><b>${esc(EX[id].n)}</b><span>Zuletzt ${fmtD(last.d)}: ${esc(fv(last))}${best?`<br>Bestwert <span class="nw">${best}</span>`:''}</span></div>${spark(bests.slice(-10))}</div>
      <details><summary><span class="nw">Verlauf (${es.length})</span></summary><table>${[...es].reverse().map(e=>`<tr><td class="d">${fmtD(e.d)}</td><td>${esc(fv(e))}</td></tr>`).join('')}</table></details></div>`;
  }
  $('#v-prog').innerHTML=h;mountAll($('#v-prog'));$$('#v-prog [data-bdg]').forEach(el=>el.onclick=()=>{const b=BADGES.find(x=>x.id===el.dataset.bdg);const on=el.classList.contains('on');const nb=nextBadge(b.k);toast(on?`${b.t}: ${b.d}.${(S.badges||{})[b.id]?' Seit '+fmtD(S.badges[b.id])+'.':''}`:`${b.d}. Aktuell: ${b.k==='streak'?streak():badgeVal(b.k)}.`);});
}

/* ---------------- Wissen ---------------- */
const FACTS=[
 ["Wochenvolumen zählt, nicht der Plan-Typ", "B", "Bei gleicher Satzzahl pro Woche ist es fast egal, ob du sie auf zwei oder sechs Tage verteilst. Für Kraft bringt pro Einheit schon ab etwa zwei harten Sätzen pro Muskel kaum noch mehr, für Muskelaufbau flacht der Ertrag später ab. Verteilen lohnt sich also. Bis 3× pro Woche ist Ganzkörper am effizientesten. Ab 4× wechseln Ober- und Unterkörper, damit jede Region 48 Stunden Pause hat.", [["Schoenfeld 2019, J Sports Sci, Metaanalyse Häufigkeit", "https://doi.org/10.1080/02640414.2018.1555906"], ["Remmert, Pelland 2025, SportRxiv (Volumen pro Einheit)", "https://sportrxiv.org/index.php/server/preprint/view/537"]]],
 ["Was dir Spaß macht, darf bleiben", "B", "Selbst gewählte oder abwechselnde Übungen bringen in kleinen Studien gleiche Kraft- und Muskelzuwächse, Abwechslung steigerte dort die Motivation. Wie sich Training währenddessen anfühlt, sagt vorher, ob du dabeibleibst. Daumen runter ist deshalb kein Luxus, sondern Teil der Methode. Das Bewegungsmuster bleibt immer besetzt, damit nichts Wichtiges rausfällt.", [["Rauch 2020, J Strength Cond Res", "https://pubmed.ncbi.nlm.nih.gov/29016481/"], ["Baz-Valle 2019, PLoS One", "https://doi.org/10.1371/journal.pone.0226989"], ["Rhodes & Kates 2015, Ann Behav Med", "https://doi.org/10.1007/s12160-015-9704-5"]]],
 ["Vier Wochen pro Auswahl", "C", "Jede Übung kommt ein- bis zweimal pro Woche. Erst nach drei, vier Einheiten ist Fortschritt sichtbar, die erste geht fürs Einpendeln drauf. Deshalb wechselt die Auswahl alle vier Wochen. Tauschen geht jederzeit.", [["Kassiano 2022, J Strength Cond Res, Übersicht Variation", "https://doi.org/10.1519/JSC.0000000000004258"], ["Kassiano 2024, Res Q Exerc Sport", "https://doi.org/10.1080/02701367.2024.2409961"], ["Baz-Valle 2019, PLoS One", "https://doi.org/10.1371/journal.pone.0226989"]]],
 ["Morgens keine Rumpfbeugung unter Last", "B", "Die Bandscheiben sind nach dem Aufstehen prall gefüllt, die Biegebelastung ist frühmorgens deutlich höher als später am Tag. In einer randomisierten Studie hatten Menschen, die morgens Beugung vermieden, weniger Rückenschmerz. Darum: keine Sit-ups, kein langsames Abrollen der Wirbelsäule mit Gewicht morgens, Hüftbeuge nie als erste Station, erste Runde mit etwa 70 %.", [["Adams, Dolan, Hutton 1987, Spine", "https://pubmed.ncbi.nlm.nih.gov/3589804/"], ["Snook 1998, Spine (RCT)", "https://pubmed.ncbi.nlm.nih.gov/9854759/"], ["Snook 2002, J Occup Rehabil (3-J-Follow-up)", "https://search.pedro.org.au/search-results/record-detail/3390"]]],
 ["Zirkel kostet nichts", "B", "Gepaarte Sätze sparen gut ein Drittel Zeit ohne Verlust an Kraft oder Muskel. Zwischen zwei Sätzen derselben Übung liegen sowieso drei andere Stationen. Es fühlt sich nur anstrengender an.", [["Zhang, Weakley 2025, Sports Med, Metaanalyse Supersätze", "https://doi.org/10.1007/s40279-025-02176-8"]]],
 ["Leichte Gewichte reichen länger als gedacht", "A", "Leichte Last baut Muskel, solange du nah an die Grenze gehst. Wird ein Gewicht zu leicht, helfen erst einbeinige Varianten, langsames Tempo und kurze Pausen. Danach ist das nächstschwerere Gewicht der größte einzelne Hebel.", [["Schoenfeld 2017, J Strength Cond Res, Metaanalyse Gewicht", "https://doi.org/10.1519/JSC.0000000000002200"], ["Lopez 2021, Med Sci Sports Exerc, Netzwerk-Metaanalyse", "https://doi.org/10.1249/MSS.0000000000002585"]]],
 ["Das Hohlkreuz ist nicht die Ursache", "B", "Menschen mit Rückenschmerz haben altersbereinigt eher weniger Lordose, nicht mehr. Ziel ist Belastbarkeit, nicht Haltungskorrektur. Kein Übungstyp ist dabei klar überlegen, die Unterschiede zwischen den Formen sind klein und unsicher.", [["Chun 2017, Spine J, Metaanalyse Lordose", "https://pubmed.ncbi.nlm.nih.gov/28476690/"], ["Hayden 2021, Cochrane Review", "https://doi.org/10.1002/14651858.CD009790.pub2"], ["Owen 2020, Br J Sports Med, Netzwerk-Metaanalyse", "https://bjsm.bmj.com/content/54/21/1279"]]],
 ["Laufen hilft dem Rücken doppelt", "B", "Ein einfaches Gehprogramm senkte Rückfälle um 28 % und verdoppelte fast die schmerzfreie Zeit. Zum Erhalt der Ausdauer reichen etwa zwei Einheiten pro Woche, wenn die Intensität bleibt. Eine Laufeinheit pro Woche bremst den Abbau, wer die maximale Sauerstoffaufnahme (VO2max) wirklich heben will, braucht mehr.", [["Pocovi 2024, Lancet (WalkBack-RCT)", "https://doi.org/10.1016/S0140-6736(24)00755-4"], ["Spiering 2021, J Strength Cond Res (Erhaltungsdosis)", "https://doi.org/10.1519/JSC.0000000000003964"]]],
 ["Nah an die Grenze, nicht drüber", "B", "Training bis 1 bis 2 Wiederholungen vor dem Versagen bringt praktisch dasselbe wie echtes Versagen. Kein Pressen, keine Quälerei.", [["Refalo 2024, J Sports Sci, Versagen vs. 1–2 Wdh Reserve", "https://doi.org/10.1080/02640414.2024.2321021"], ["Grgic 2022, J Sport Health Sci, Metaanalyse Muskelversagen", "https://doi.org/10.1016/j.jshs.2021.01.007"], ["Robinson 2024, Sports Med, Abstand zum Muskelversagen", "https://doi.org/10.1007/s40279-024-02069-2"]]],
 ["Marker sind keine Hebel", "B", "Griffkraft und Co. sagen Lebenserwartung vorher, aber dass gezieltes Training dieser Zahl das Leben verlängert, ist nicht belegt. Für Krafttraining insgesamt zeigen Kohortenstudien das geringste Sterberisiko bei etwa 30 bis 60 Minuten pro Woche.", [["Leong 2015, Lancet (PURE, Griffkraft)", "https://doi.org/10.1016/S0140-6736(14)62000-6"], ["Momma 2022, Br J Sports Med (Kraft und Mortalität)", "https://bjsm.bmj.com/content/56/13/755"]]],
 ["Wann Training pausiert", "!", "Taubheit im Reithosenbereich, Blasen- oder Darmprobleme, zunehmende Lähmung, Fieber mit Rückenschmerz, ungewollter Gewichtsverlust, starker Nachtschmerz. Dann ärztlich abklären statt trainieren.", [["Finucane 2020, JOSPT (Red-Flag-Framework)", "https://doi.org/10.2519/jospt.2020.9971"], ["IFOMPT 2020, Red-Flag-Framework (Volltext)", "https://www.ifompt.org/site/ifompt/International%20Framework%20for%20Red%20Flags%20for%20Potential%20Serious%20Spinal%20Pathologies%20master%20copy%20.pdf"], ["NICE NG59, Kreuzschmerz und Ischias", "https://www.nice.org.uk/guidance/ng59"]]],
];
function renderKnow(){
  $('#v-know').innerHTML=`<div class="top"><div><div class="date">Warum der Plan so ist</div><h1>Wissen</h1></div></div>
   ${FACTS.map(([h,g,p,L])=>`<div class="fact"><h4>${esc(h)}<i>${g==='!'?'Wichtig':'Evidenz '+g}</i></h4><p>${esc(p)}</p>${L&&L.length?`<div class="flinks">${L.map(([t,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join('')}</div>`:''}</div>`).join('')}
   <div class="small" style="margin:14px 2px">Evidenz A: mehrere Studien oder Metaanalysen. B: einzelne Studien oder konsistente Kohorten. C: plausibel, wenig direkte Daten.</div>`;
}

/* ---------------- Einstellungen ---------------- */
function openSettings(){
  const st=S.settings;
  const seg=(k,opts)=>`<div class="seg">${opts.map(([v,l])=>`<button data-set="${k}" data-val="${v}" class="${String(st[k])===String(v)?'on':''}">${l}</button>`).join('')}</div>`;
  const p=prof();const hp=S.profile||p;const he=hp.eq||{};const eqn=EQUIP.flatMap(g=>g[1]).filter(([k])=>{const v=he[k];return Array.isArray(v)?v.length>0:!!v;}).map(([,l])=>l);
  const where=(S.profile&&S.profile.where)||'home',gym=curLoc()==='gym';
  openSheet(`<h3>Einstellungen</h3>
   <h2 class="setgrp">Training</h2>
   <div class="setrow"><div><b>Ausrüstung und Plan</b><span>${hp.freq}× pro Woche${hp.cardio!=='none'?' · '+hp.cardioN+'× '+CARDIO[hp.cardio].label:''}${where==='gym'?'':` · zu Hause ${hp.dur} Min · ${esc(eqn.length?eqn.join(', '):'nur Körpergewicht')}`}</span></div><button class="chip" id="plan">Ändern</button></div>
   <div class="setrow col"><div><b>Trainingsort</b><span>Bei Beides wählst du auf der Startseite.</span></div><div class="seg">${[['home','Zuhause'],['gym','Studio'],['both','Beides']].map(([v,l])=>`<button data-where="${v}" class="${where===v?'on':''}">${l}</button>`).join('')}</div></div>
   ${where!=='home'?`<div class="setrow"><div><b>Studio</b><span>${(S.profile.gym&&S.profile.gym.dur)||60} Min · ${Object.entries((S.profile.gym&&S.profile.gym.eq)||GYM_EQ_DEF).filter(([k,v])=>v&&(!Array.isArray(v)||v.length)&&GYM_EQUIP.some(g=>g[1].some(x=>x[0]===k))).length} Geräte</span></div><button class="chip" id="gymeq">Ändern</button></div>`:''}
   <div class="setrow"><div><b>Rücken schonen</b><span>Weniger schwere Übungen im Stehen und über Kopf.</span></div>${seg('back',[[true,'An'],[false,'Aus']])}</div>
   <div class="setrow col"><div><b>Ablauf</b><span>${gym?'Im Studio immer Übung für Übung.':'Im Wechsel ist schneller, Übung für Übung ruhiger.'}</span></div><div class="${gym?'dim':''}">${seg('mode',[['zirkel','Im Wechsel'],['saetze','Übung für Übung']])}</div></div>
   <div class="setrow"><div><b>Runden</b><span>Automatisch: ${cfgOf(p).auto}, passend zur Zeit.</span></div>${seg('sets',[['auto','Auto'],[2,'2'],[3,'3'],[4,'4']])}</div>
   <div class="setrow"><div><b>Aufwärmen</b><span>2 Minuten lockern vor dem Training.</span></div>${seg('warm',[[true,'An'],[false,'Aus']])}</div>
   <div class="setrow"><div><b>Neue Übungen</b><span>Alle Übungen jetzt neu wählen.</span></div><button class="chip" id="newblock">Neu wählen</button></div>
   <h2 class="setgrp">Signale</h2>
   <div class="setrow"><div><b>Töne</b><span>Wenn ein Timer abläuft.</span></div>${seg('sound',[[true,'An'],[false,'Aus']])}</div>
   <div class="setrow"><div><b>Vibration</b><span>Wenn ein Timer abläuft.</span></div>${seg('vib',[[true,'An'],[false,'Aus']])}</div>
   <h2 class="setgrp">Konto und Daten</h2>
   ${window.CLOUD&&CLOUD.enabled?(CLOUD.user?`<div class="setrow"><div><b>Konto: ${esc(CLOUD.name||'')}</b><span>Deine Daten sind auf jedem Gerät da.</span></div><button class="chip" id="logout">Abmelden</button></div>`:`<div class="setrow"><div><b>Kein Konto</b><span>Daten nur auf diesem Gerät.</span></div><button class="chip" id="login">Anmelden</button></div>`):''}
   <div class="setrow"><div><b>Sicherung</b><span>Als Datei sichern oder laden.</span></div><div style="display:flex;gap:6px"><button class="chip" id="exp">Sichern</button><button class="chip" id="imp">Laden</button></div></div>
   <input type="file" id="impf" accept="application/json,.json" style="display:none">
   ${isStandalone()?'':`<h2 class="setgrp">App</h2><div class="setrow"><div><b>Als App installieren</b><span>Startet wie eine App, ohne Browser.</span></div><button class="chip" id="inst">Anleitung</button></div>`}
   <div class="small" style="margin-top:10px">Version 5.14.2</div>`,
  sh=>{
    $$('[data-set]',sh).forEach(b=>b.onclick=()=>{let v=b.dataset.val;if(v==='true')v=true;else if(v==='false')v=false;else if(!isNaN(+v))v=+v;S.settings[b.dataset.set]=v;save();openSettings();renderHome();});
    $('#plan',sh).onclick=()=>{closeSheet();showWizard(true);};
    $$('[data-where]',sh).forEach(b=>b.onclick=()=>{const w=b.dataset.where;S.profile.where=w;if(w!=='home'&&!S.profile.gym)S.profile.gym={eq:JSON.parse(JSON.stringify(GYM_EQ_DEF)),dur:60};if(w==='gym')S.loc='gym';if(w==='home')S.loc='home';SESS=sessList();ensurePlan();save();openSettings();renderHome();});
    const ge=$('#gymeq',sh);if(ge)ge.onclick=()=>gymSheet();
    const ins=$('#inst',sh);if(ins)ins.onclick=()=>{closeSheet();setTimeout(showInstall,320);};
    const lo=$('#logout',sh);if(lo)lo.onclick=()=>confirmSheet('Abmelden?','Deine Daten bleiben im Konto gespeichert. Auf diesem Gerät werden sie entfernt.','Abmelden',async()=>{await cloudPush();await CLOUD.signOut();localStorage.clear();location.reload();},openSettings);
    const li=$('#login',sh);if(li)li.onclick=()=>{closeSheet();showLogin(true);};
    $('#newblock',sh).onclick=()=>confirmSheet('Alle Übungen neu wählen?','Auch deine getauschten Übungen werden ersetzt.','Neu wählen',()=>{const prevSel=S.plan&&S.plan.sel;S.epoch=ymd(monday(NOW()));S.plan=prevSel?{block:-1,sel:prevSel,prev:null}:null;newPlan(0);save();toast('Neue Übungen gewählt.');renderAll();},openSettings);
    $('#exp',sh).onclick=()=>{const dump={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(LSK))dump[k]=localStorage.getItem(k);}const blob=new Blob([JSON.stringify({v:5,exported:new Date().toISOString(),data:dump},null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='training-backup-'+TODAY+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);};
    $('#imp',sh).onclick=()=>$('#impf',sh).click();
    $('#impf',sh).onchange=e=>{const f=e.target.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>{try{const d=JSON.parse(rd.result);
      if(!d||(!d.data&&!d.history&&!d.log&&!d.weeks)){toast('In der Datei sind keine Trainingsdaten.');return;}
      confirmSheet('Daten laden?','Ersetzt alle Daten auf diesem Gerät.','Laden',()=>{
      if(d.data){for(const k in d.data)localStorage.setItem(k,d.data[k]);}
      else{ if(d.history)sset('history',d.history); if(d.log)sset('log',d.log); if(d.weeks)for(const k in d.weeks)sset('wk:'+k,d.weeks[k]); }
      location.reload();},openSettings);}catch(err){toast('Datei konnte nicht gelesen werden.');}};rd.readAsText(f);};
  });
}

/* ---------------- Player ---------------- */
const P={on:false};
function lastEntry(id){const es=LOG[id]||[];for(let i=es.length-1;i>=0;i--)if(es[i].d!==TODAY||!P.on)return es[i];return es[es.length-1]||null;}
function startSession(sid,short){
  ensurePlan();
  const s=sessObj(sid);const ex=sessEx(sid);
  const C=cfgOf(effProf(sid));const R=short?1:C.rounds;const mode=short?'zirkel':curLoc()==='gym'?'saetze':S.settings.mode;
  const steps=[];
  if(S.settings.warm&&C.warm&&!short)WARMUP.forEach((w,i)=>steps.push({k:'warm',i,w}));
  if(mode==='zirkel'){
    for(let r=1;r<=R;r++)ex.forEach((e,i)=>{steps.push({k:'ex',id:e.id,slot:e.slot,st:i,r,R,n:ex.length});
      const lastSt=i===ex.length-1;if(!(lastSt&&r===R))steps.push({k:'rest',t:lastSt?(short?45:C.rrest||45):(short?15:C.rest||15),round:lastSt});});
  }else{
    ex.forEach((e,i)=>{for(let r=1;r<=R;r++){steps.push({k:'ex',id:e.id,slot:e.slot,st:i,r,R,n:ex.length});if(!(i===ex.length-1&&r===R))steps.push({k:'rest',t:C.rest>=90?90:(r===R?60:75)});}});
  }
  if(!short&&sid!=='CUST'&&S.week.bonus[sid]&&S.week.bonus[sid].id&&!ex.some(e=>e.id===S.week.bonus[sid].id))steps.push({k:'bonus',id:S.week.bonus[sid].id,theme:S.week.bonus[sid].theme});
  steps.push({k:'end'});
  Object.assign(P,{on:true,sid,short,mode,est:short?null:rawEst(sid),steps,i:0,t0:Date.now(),buf:{},exIds:ex.map(e=>e.id),bonusDone:false,timer:null,media:'fig',exTotal:steps.filter(x=>x.k==='ex').length});
  $('#player').classList.add('on');document.body.style.overflow='hidden';wake(true);
  renderStep();
}
/* Zählt das Training? Mindestens die Hälfte der geplanten Sätze (ohne Bonus), mindestens einer */
function doneSetsNow(){return Object.entries(P.buf).filter(([id])=>!P.steps.find(s=>s.k==='ex'&&s.id===id&&s.bonus)).reduce((a,[,b])=>a+b.sets.length,0);}
function needSets(){return Math.max(1,Math.ceil((P.exTotal||1)/2));}
function enoughNow(){return doneSetsNow()>=needSets();}
function stopTimer(){if(P.timer){clearInterval(P.timer);P.timer=null;}}
function closePlayer(){stopTimer();P.on=false;liveClear();$$('#player [data-fig]').forEach(el=>FIG.unmount(el));$('#player').classList.remove('on');$('#player').innerHTML='';document.body.style.overflow='';wake(false);renderAll();}
function progBar(){if(P.run||!P.steps||!P.steps.length)return '<div class="pl-prog"></div>';const ex=P.steps.filter(s=>s.k==='ex'||s.k==='warm');const idx=P.steps.slice(0,P.i+1).filter(s=>s.k==='ex'||s.k==='warm').length;return `<div class="pl-prog">${ex.map((s,j)=>`<i class="${j<idx-1?'d':j===idx-1&&(P.steps[P.i].k==='ex'||P.steps[P.i].k==='warm')?'c':j<idx?'d':''}"></i>`).join('')}</div>`;}
function shell(body,bottom){
  vidStop();$$('#player [data-fig]').forEach(el=>FIG.unmount(el));
  $('#player').innerHTML=`<div class="pl-top">${progBar()}<button class="pl-x" id="plx" aria-label="Beenden">${I.x}</button></div><div class="pl-body">${body}</div>${bottom?`<div class="pl-bottom">${bottom}</div>`:''}`;
  mountAll($('#player'));
  $('#plx').onclick=quitAsk;
}
function next(){stopTimer();P.i++;if(P.i>=P.steps.length){closePlayer();return;}renderStep();}
function dropEx(id){
  stopTimer();const cur=P.steps[P.i];
  const keep=P.steps.filter((s,j)=>j<P.i||!(s.k==='ex'&&s.id===id));
  const out=[];for(const s of keep){if(s.k==='rest'&&(!out.length||out[out.length-1].k==='rest'||out[out.length-1].k==='warm'))continue;out.push(s);}
  for(let j=out.length-2;j>=0;j--)if(out[j].k==='rest'&&(out[j+1].k==='bonus'||out[j+1].k==='end'))out.splice(j,1);
  P.steps=out;if(!P.buf[id])P.exIds=P.exIds.filter(e=>e!==id);
  if(P.i>=P.steps.length)P.i=P.steps.length-1;
  while(P.steps[P.i]&&P.steps[P.i].k==='rest')P.i++;
  toast((EX[id]?EX[id].n:'Übung')+' heute weggelassen');renderStep();
}
// Übung nach hinten schieben (z. B. Gerät belegt): nur die Übungs-Schritte tauschen, Pausen bleiben an ihrem Platz
function laterPlan(){const cur=P.steps[P.i];if(!cur||cur.k!=='ex')return null;const zirkel=P.mode==='zirkel';
  const pos=[];for(let j=P.i;j<P.steps.length;j++){const s=P.steps[j];if(s.k==='ex'&&(!zirkel||s.r===cur.r))pos.push(j);}
  const objs=pos.map(j=>P.steps[j]);
  if(zirkel){if(objs.length<2)return null;return {pos,order:[objs[1],objs[0],...objs.slice(2)]};}
  const a=objs.filter(o=>o.id===cur.id),rest=objs.filter(o=>o.id!==cur.id);if(!rest.length)return null;
  const nid=rest[0].id;return {pos,order:[...rest.filter(o=>o.id===nid),...a,...rest.filter(o=>o.id!==nid)]};}
function canLater(){return !!laterPlan();}
function doLater(){const pl=laterPlan();if(!pl)return;stopTimer();const cur=P.steps[P.i];pl.pos.forEach((j,k)=>P.steps[j]=pl.order[k]);
  // Stationsnummern neu zählen
  const cnt={};let last=null,n=-1;for(const s of P.steps){if(s.k!=='ex')continue;if(P.mode==='zirkel'){cnt[s.r]=(cnt[s.r]||0);s.st=cnt[s.r]++;}else{if(s.id!==last){n++;last=s.id;}s.st=n;}}
  toast((EX[cur.id]?EX[cur.id].n:'Übung')+' kommt später');renderStep();}
/* Rückfrage im App-Stil für Aktionen, die sich nicht rückgängig machen lassen */
function confirmSheet(title,text,ok,cb,back,o){o=o||{};openSheet(`<h3>${esc(title)}</h3><div class="small" style="margin:6px 0 16px">${esc(text)}</div><div class="col"><button class="btn pri${o.safe?'':' danger'}" id="cfok">${esc(ok)}</button><button class="btn ghost" id="cfno">${esc(o.no||'Abbrechen')}</button></div>`,
  sh=>{$('#cfok',sh).onclick=()=>{SBACK=null;closeSheet();setTimeout(cb,250);};$('#cfno',sh).onclick=()=>{SBACK=null;if(back)back();else closeSheet();};});}
function skipAsk(id){
  openSheet(`<h3>${esc(EX[id].n)}</h3><div class="small" style="margin:6px 0 16px">Gerät belegt oder keine Lust?</div>
    <div class="col">${canLater()?`<button class="btn pri" id="k0">Später machen</button>`:''}<button class="btn ${canLater()?'ghost':'pri'}" id="k2">Diesen Satz auslassen</button><button class="btn ghost" id="k1">Heute ganz weglassen</button><button class="btn ghost" id="k3">Abbrechen</button></div>`,sh=>{
    const k0=$('#k0',sh);if(k0)k0.onclick=()=>{closeSheet();doLater();};
    $('#k1',sh).onclick=()=>{closeSheet();dropEx(id);};$('#k2',sh).onclick=()=>{closeSheet();next();};$('#k3',sh).onclick=closeSheet;});
}
function quitAsk(){
  const doneCount=Object.values(P.buf).reduce((a,b)=>a+b.sets.length,0);
  const cur=P.steps[P.i];const onEx=cur&&cur.k==='ex';
  openSheet(`<h3>Training beenden?</h3><div class="small" style="margin:6px 0 16px">${doneCount?`${doneCount} ${doneCount===1?'Satz':'Sätze'} eingetragen.`:'Noch nichts eingetragen.'}</div>
    <div class="col">
    <button class="btn pri" id="q3">Weitermachen</button>
    ${onEx?`<button class="btn ghost" id="q4">${esc(EX[cur.id].n)} heute weglassen</button>`:''}
    <button class="btn ghost" id="q1">${doneCount?'Training speichern und beenden':'Training beenden'}</button>
    ${doneCount?'<button class="btn ghost danger" id="q2">Verwerfen</button>':''}</div>`,sh=>{
    $('#q1',sh).onclick=()=>{closeSheet();if(doneCount){P.i=P.steps.length-1;renderStep();}else closePlayer();};
    const q2=$('#q2',sh);if(q2)q2.onclick=()=>{confirmSheet('Training verwerfen?',`Deine ${doneCount} ${doneCount===1?'Satz geht':'Sätze gehen'} verloren.`,'Verwerfen',()=>closePlayer(),quitAsk);};
    $('#q3',sh).onclick=closeSheet;
    const q4=$('#q4',sh);if(q4)q4.onclick=()=>{closeSheet();dropEx(cur.id);};});
}
/* Countdown mit Pause und Neustart (Aufwärmen, Zeit-Übungen, Pausen) */
const IC_PAUSE='<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
const IC_PLAY='<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>';
const IC_RESTART='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/></svg>';
function countdown(sec,onTick,onEnd){
  stopTimer();P.cd={sec,onTick,onEnd,left:sec,paused:false};runCd(sec);cdCtl();
}
function runCd(sec){
  const c=P.cd;if(!c)return;stopTimer();let left=sec;const end=Date.now()+sec*1000;c.left=sec;c.onTick(left);
  P.timer=setInterval(()=>{const l=Math.max(0,Math.ceil((end-Date.now())/1000));if(l!==left){left=l;c.left=l;if(l<=3&&l>0)tick();c.onTick(l);}if(l<=0){stopTimer();P.cd=null;ding();c.onEnd();}},200);
}
function cdCtl(){
  const tr=$('#tr');const a=tr?(tr.closest('.timer')||tr):$('#rv');if(!a||!P.cd)return;let el=$('#cdctl');
  if(!el){el=document.createElement('div');el.id='cdctl';el.className='cdctl';a.insertAdjacentElement('afterend',el);}
  const c=P.cd;el.innerHTML=`<button id="cdp" aria-label="${c.paused?'Fortsetzen':'Anhalten'}">${c.paused?IC_PLAY:IC_PAUSE}<span>${c.paused?'Fortsetzen':'Anhalten'}</span></button><button id="cdr" aria-label="Neu starten">${IC_RESTART}<span>Neu</span></button>`;
  el.classList.toggle('paused',c.paused);
  $('#cdp').onclick=()=>{const c=P.cd;if(!c)return;if(c.paused){c.paused=false;runCd(c.left);}else{stopTimer();c.paused=true;}cdCtl();};
  $('#cdr').onclick=()=>{const c=P.cd;if(!c)return;c.paused=false;runCd(c.sec);cdCtl();};
}
function ringT(frac){const r=42,c=2*Math.PI*r;return `<svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="${r}" fill="none" stroke="var(--line)" stroke-width="8"/><circle cx="48" cy="48" r="${r}" fill="none" stroke="var(--accent)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(c*frac).toFixed(1)} ${c.toFixed(1)}"/></svg>`;}
const mmss=s=>s>=60?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:String(s);

// Gewichtsauswahl: hoechstens 4 Werte rund um das aktuelle Gewicht, Rest hinter "mehr" (keine Ueberbreite, wenig Hoehe)
function kgChips(ws,cur){const n=ws.length;let i=ws.indexOf(cur);if(i<0)i=0;const lo=n>5?Math.max(0,Math.min(i-1,n-4)):0,hi=n>5?lo+4:n;
  return ws.map((w,j)=>`<button data-kgw="${w}" class="${w===cur?'on':''}${j<lo||j>=hi?' hx':''}">${w===0?'ohne':fmtKg(w)}</button>`).join('')+(n>5?`<button class="kgmore" data-kgmore="1" aria-label="Alle Gewichte">···</button>`:'');}
function liveSave(){if(!P.on||P.run)return;try{const {timer,...rest}=P;sset('live',{...rest,day:TODAY,saved:Date.now()});}catch(e){}}
function liveClear(){try{localStorage.removeItem(LSK+'live');}catch(e){}}
function liveOffer(){const L=sget('live',null);if(!L||L.day!==TODAY||!L.steps||(Date.now()-(L.saved||0))>6*3600e3){liveClear();return;}
  const n=Object.values(L.buf||{}).reduce((a,b)=>a+b.sets.length,0);
  openSheet(`<h3>Training fortsetzen?</h3><div class="small" style="margin:6px 0 16px">${esc((sessObj(L.sid)||{name:'Training'}).name)}, ${n} ${n===1?'Satz':'Sätze'} eingetragen.</div><div class="col"><button class="btn pri" id="lv1">Fortsetzen</button><button class="btn ghost danger" id="lv2">Verwerfen</button></div>`,
   sh=>{$('#lv1',sh).onclick=()=>{SBACK=null;closeSheet();Object.assign(P,L,{on:true,timer:null});delete P.day;delete P.saved;$('#player').classList.add('on');document.body.style.overflow='hidden';wake(true);renderStep();};
     $('#lv2',sh).onclick=()=>{SBACK=null;closeSheet();setTimeout(()=>confirmSheet('Training verwerfen?','Die eingetragenen Sätze gehen verloren.','Verwerfen',()=>liveClear(),()=>{closeSheet();setTimeout(liveOffer,250);}),250);};});}
function renderStep(){liveSave();
  const st=P.steps[P.i];
  if(st.k==='warm')return stepWarm(st);
  if(st.k==='ex')return stepEx(st);
  if(st.k==='rest')return stepRest(st);
  if(st.k==='bonus')return stepBonus(st);
  if(st.k==='end')return stepEnd();
}
function nextExStep(){for(let j=P.i+1;j<P.steps.length;j++)if(P.steps[j].k==='ex')return P.steps[j];return null;}
function stepWarm(st){
  const w=st.w;
  shell(`<div class="pl-meta"><span class="st">Aufwärmen ${st.i+1}/${WARMUP.length}</span><span>${P.short?'':'2 Min'}</span></div>
    <div class="pl-media"><div class="fig" data-fig="${w.src}" data-aspect="1.3" ${w.nodb?'data-nodb="1"':''}></div></div>
    <div class="pl-name">${esc(w.n)}</div><div class="pl-cues">${(w.c||['Locker, Puls langsam hoch']).map(c=>`<div>· ${esc(c)}</div>`).join('')}<div class="pl-note">Die erste Runde etwas leichter angehen.</div></div>`,
   `<div class="timer"><div class="tring" id="tr">${ringT(1)}<b id="tv">${w.t}</b></div></div>
    <div class="restbtns"><button class="btn ghost" id="skipw">Überspringen</button><button class="btn pri" id="nx" style="flex:0 0 auto;padding:0 18px">Weiter</button></div>`);
  countdown(w.t,l=>{const tv=$('#tv');if(tv){tv.textContent=l;$('#tr').innerHTML=ringT(l/w.t)+`<b id="tv">${l}</b>`;}},next);
  $('#nx').onclick=next;
  $('#skipw').onclick=()=>{stopTimer();while(P.steps[P.i+1]&&P.steps[P.i+1].k==='warm')P.i++;next();};
}
/* Sätze eines Log-Eintrags als [{r,kg}] */
function setsOf(e){if(!e||!e.sets)return [];return e.sets.map((r,i)=>({r,kg:e.kgs?e.kgs[i]:(e.kg!=null?e.kg:null)}));}
function repRange(id){const m=String(EX[id].tgt||'').match(/^(\d+)\s*[–-]\s*(\d+)$/);return m?[+m[1],+m[2]]:null;}
/* Steigern: letztes Mal alle Sätze am oberen Ende mit demselben Gewicht -> nächstes Gewicht */
function progressOf(id){
  if(!loadSrc(id)||EX[id].type==='time')return null;const rr=repRange(id);const le=lastEntry(id);const ss=setsOf(le);
  if(!rr||ss.length<2)return null;const kg=ss[0].kg||0;
  if(!ss.every(x=>x.r>=rr[1]&&(x.kg||0)===kg))return null;
  const nx=weights(id).find(w=>w>kg);
  return nx!=null?{kg:nx,reps:rr[0],from:kg,top:rr[1]}:{kg:null,top:rr[1],from:kg};
}
function prefill(id,r){
  const x=EX[id],src=loadSrc(id),b=P.buf[id],le=lastEntry(id),ls=setsOf(le)[r-1],pr=progressOf(id);
  let val,kg=null;
  if(pr&&pr.kg!=null)val=pr.reps;else if(ls)val=ls.r;else if(b&&b.sets.length)val=b.sets[b.sets.length-1];else val=x.def;
  if(src){if(b&&b.kgs&&b.kgs.length)kg=b.kgs[b.kgs.length-1];else if(pr&&pr.kg!=null)kg=pr.kg;else if(ls&&ls.kg!=null)kg=fitKg(ls.kg,id);else kg=fitKg(x.kg,id);}
  return {val,kg};
}
function setGrid(id,st){
  const R=st.R,b=P.buf[id],le=lastEntry(id),ls=setsOf(le),pr=progressOf(id);
  const today=[];for(let i=0;i<R;i++){const d=b&&b.sets[i]!=null;today.push(d?`<td class="d">${cellTxt(id,b.sets[i],b.kgs?b.kgs[i]:b.kg)}</td>`:(i===(b?b.sets.length:0)?'<td class="now">jetzt</td>':'<td>·</td>'));}
  const last=[];for(let i=0;i<R;i++)last.push(ls[i]?`<td>${cellTxt(id,ls[i].r,ls[i].kg)}</td>`:'<td>·</td>');
  return `<table class="sgrid"><tr><th></th>${Array.from({length:R},(_,i)=>`<th>Satz ${i+1}</th>`).join('')}</tr>
    <tr><th>Heute</th>${today.join('')}</tr>${ls.length?`<tr class="lt"><th>${fmtD(le.d).slice(0,5)}</th>${last.join('')}</tr>`:''}</table>`;
}
function cellTxt(id,r,kg){const t=EX[id].type==='time';return t?r+' s':(kg?`${kg}<i>×</i>${r}`:String(r));}
function stepEx(st){
  const id=st.id,x=EX[id];const v=window.VID&&VID[id];const pf=prefill(id,st.r);
  P.val=pf.val;P.kg=pf.kg;
  const le=lastEntry(id);const flag=S.flags[id];
  const media=P.media==='v'&&v?vidBox(v.v):`<div class="fig" data-fig="${id}" data-aspect="1.3"></div>`;
  const time=x.type==='time';
  shell(`<div class="pl-meta"><span class="st">${(()=>{const u=[];for(const q of P.steps)if(q.k==='ex'&&!q.bonus&&!u.includes(q.id))u.push(q.id);return st.bonus?'Bonus':`Übung ${u.indexOf(st.id)+1} von ${u.length}`;})()}</span><span>${P.mode==="zirkel"?"Runde":"Satz"} ${st.r} von ${st.R}</span></div>
    <div class="pl-media" id="plm">${media}${v?`<button class="pl-vbtn" id="vt">${P.media==='v'?I.fig+' Animation':I.video+' Video'}</button>`:''}</div>
    <div class="pl-name">${esc(x.n)}</div>
    <div class="pl-tools top">${st.slot?`<button id="swp">${I.swap} Tauschen</button>`:''}<button id="skp">${I.skip} Überspringen</button><button id="inf">${I.info} Technik</button></div>
    <div class="pl-sub">${doseChips(id).map(c=>`<span>${esc(c)}</span>`).join('')}${flag&&flag.hard?`<span class="g">Schwerer: ${esc(x.p)}</span>`:''}${(()=>{const pr=progressOf(id);if(!pr||(P.buf[id]&&P.buf[id].sets.length))return '';return pr.kg!=null?`<span class="up">${I.star} Steigern: ${pr.kg} kg</span>`:`<span class="up">${I.star} Steigern: ${esc(x.p)}</span>`;})()}</div>
    <button class="pl-note ${noteOf(id)?'':'empty'}" id="ntb">${I.note}<span>${noteOf(id)?esc(noteOf(id)):'Notiz hinzufügen'}</span></button>
    <div class="pl-cues">${x.c.map(c=>`<div>· ${esc(c)}</div>`).join('')}${x.e?`<div class="pl-warn">Häufiger Fehler: ${esc(x.e)}</div>`:''}</div>`,
   (time?`<div class="timer"><button class="iconbtn" id="tm">−</button><div class="tring" id="tr">${ringT(1)}<b id="tv">${mmss(P.val)}</b></div><button class="iconbtn" id="tp">+</button>${x.side?'<div class="tside" id="tsd">Seite 1</div>':''}</div>`
         :`${loadSrc(id)?`<div class="kgrow" id="kgrow"><span class="kgl">${loadSrc(id)==='bb'?'kg gesamt':loadSrc(id)==='smith'?'kg Scheiben':loadSrc(id)==='machine'?'kg':loadSrc(id)==='lm'?'kg':x.n2?'kg je Hantel':'kg'}</span><div class="kgch">${kgChips(weights(id),P.kg)}</div></div>`:''}
           <div class="logger"><div class="step"><button id="vm">−</button><div class="val"><b id="vv">${P.val}</b><span>Wdh${x.side?' / Seite':''}</span></div><button id="vp">+</button></div></div>`)+
    `${setGrid(id,st)}
     <button class="bigbtn" id="done">${time?I.play+' Start':I.check+' Satz fertig'}</button>`);
  if(P.media==='v'&&v)vidMount($('#plm'),v.v,v.alt);
  // Werkzeuge
  bindRate($('#player'),()=>{$$('#player .pl-tools .th').forEach(b=>{const r=rateOf(id);b.classList.toggle('on',(+b.dataset.rate)===r);});});
  const vt=$('#vt');if(vt)vt.onclick=()=>{P.media=P.media==='v'?'fig':'v';const m=$('#plm');const f=m.querySelector('.fig');if(f)FIG.unmount(f);
    vidStop();m.innerHTML=(P.media==='v'?vidBox(v.v):`<div class="fig" data-fig="${id}" data-aspect="1.3"></div>`)+`<button class="pl-vbtn" id="vt">${P.media==='v'?I.fig+' Animation':I.video+' Video'}</button>`;mountAll(m);if(P.media==='v')vidMount(m,v.v,v.alt);$('#vt').onclick=vt.onclick;};
  $('#inf').onclick=()=>exDetail(id);
  $('#ntb').onclick=()=>noteSheet(id,()=>{const n=$('#ntb');if(n){n.classList.toggle('empty',!noteOf(id));$('span',n).textContent=noteOf(id)||'Notiz hinzufügen';}});
  $('#skp').onclick=()=>skipAsk(id);
  const swb=$('#swp');if(swb)swb.onclick=()=>swapSheet(st.slot,()=>{const nid=slotId(st.slot);P.steps.forEach((s,j)=>{if(j>=P.i&&s.k==='ex'&&s.slot===st.slot)s.id=nid;});if(P.buf[id]){if(!P.exIds.includes(nid))P.exIds.push(nid);}else P.exIds=P.exIds.map(e=>e===id?nid:e);renderStep();});
  if(!time){
    const upd=()=>{$('#vv').textContent=P.val;};
    $('#vm').onclick=()=>{P.val=Math.max(0,P.val-1);upd();};
    $('#vp').onclick=()=>{P.val=P.val+1;upd();};
    $$('[data-kgw]').forEach(bt=>bt.onclick=()=>{P.kg=+bt.dataset.kgw;$$('[data-kgw]').forEach(o=>o.classList.toggle('on',o===bt));});
    const mo=$('[data-kgmore]');if(mo)mo.onclick=()=>{const c=$('.kgch');const all=c.classList.toggle('all');mo.textContent=all?"‹":"···";};
    $('#done').onclick=()=>{logSet(id,P.val,P.kg);next();};
  }else{
    const total=()=>x.side?P.val*2:P.val;
    const upd=()=>{$('#tv').textContent=mmss(P.val);};
    $('#tm').onclick=()=>{P.val=Math.max(5,P.val-5);upd();};
    $('#tp').onclick=()=>{P.val+=5;upd();};
    $('#done').onclick=()=>{
      const per=P.val;let phase=1,left=per;
      $('#tm').style.visibility='hidden';$('#tp').style.visibility='hidden';
      $('#done').outerHTML=`<button class="bigbtn ink" id="stop">${I.check} Fertig</button>`;
      const run=()=>countdown(per,l=>{left=l;const tv=$('#tv');if(tv){$('#tr').innerHTML=ringT(l/per)+`<b id="tv">${mmss(l)}</b>`;}},()=>{
        if(x.side&&phase===1){phase=2;const sd=$('#tsd');if(sd)sd.textContent='Seite wechseln';setTimeout(()=>{const sd2=$('#tsd');if(sd2)sd2.textContent='Seite 2';run();},4000);}
        else{logSet(id,per,P.kg);setTimeout(next,700);}
      });
      run();
      $('#stop').onclick=()=>{stopTimer();const held=Math.max(1,phase===2?Math.round((per+per-left)/2):per-left);logSet(id,held,P.kg);next();};
    };
  }
}
function weights(id){const src=id?loadSrc(id):'db';const e=prof().eq;let w=[0];
  if(src==='db')w=w.concat(e.db||[]);else if(src==='kb')w=w.concat(e.kb||[]);else if(src==='bb'){for(let k=20;k<=(e.bb||0);k+=5)w.push(k);}
  else if(src==='machine'){for(let k=5;k<=150;k+=2.5)w.push(k);}
  else if(src==='smith'){for(let k=5;k<=160;k+=5)w.push(k);}
  else if(src==='cable')w=w.concat([5,7.5,10,12.5,15,17.5,20,22.5,25,27.5,30,35,40,45,50]);
  else if(src==='lm'){const mx=Math.max(0,(e.bb||0)-20);w=w.concat([2.5,5,7.5,10,12.5,15,17.5,20,25,30,35,40].filter(k=>k<=mx));}
  return [...new Set(w)].sort((a,b)=>a-b);}
function fitKg(kg,id){if(kg==null)return kg;const w=weights(id);let best=w[0];for(const x of w)if(x<=kg)best=x;if(best===0&&kg>0&&w.length>1)best=w[1];return best;}
function kgSheet(cb,id){
  const opts=weights(id);
  openSheet(`<h3>Gewicht</h3><div class="small" style="margin:4px 0 14px">Pro Hantel. Bei Klimmzug und Dips ist es Zusatzlast. Deine Gewichte stellst du in den Einstellungen ein.</div><div class="reasons">${opts.map(o=>`<button data-kgo="${o}" class="${P.kg===o?'on':''}" style="font-size:16px;padding:10px 14px">${o}</button>`).join('')}</div>`,
  sh=>$$('[data-kgo]',sh).forEach(b=>b.onclick=()=>{cb(+b.dataset.kgo);closeSheet();}));
}
function logSet(id,val,kg){const b=P.buf[id]||(P.buf[id]={sets:[],kgs:[],kg});if(!b.kgs)b.kgs=[];b.sets.push(val);b.kgs.push(kg);b.kg=Math.max(...b.kgs.map(k=>k||0))||kg;liveSave();}
function stepRest(st){
  const nx=nextExStep();const x=nx&&EX[nx.id];
  shell(`<div class="rest"><div class="lbl">${st.round?'Pause, dann nächste Runde':'Pause'}</div><div class="big" id="rv">${st.t}</div>
     ${nx?`<div class="nxt"><div class="fig" data-fig="${nx.id}" data-aspect="1"></div><div><span>Als Nächstes${nx.r>1&&st.round?' · Runde '+nx.r:''}</span><b>${esc(x.n)}</b><span>${esc(doseChips(nx.id)[0])}</span></div></div>`:''}</div>`,
   `<div class="restbtns"><button class="btn ghost" id="add">+15 s</button><button class="btn pri" id="go">Weiter</button></div>`);
  let t=st.t;const run=()=>countdown(t,l=>{const rv=$('#rv');if(rv)rv.textContent=l;},next);run();
  $('#add').onclick=()=>{const rv=$('#rv');t=(+rv.textContent)+15;run();};
  $('#go').onclick=next;
}
function stepBonus(st){
  const x=EX[st.id];
  shell(`<div class="rest"><div class="lbl">Bonus · ${esc(st.theme)}</div><div style="font-size:30px;font-weight:700;letter-spacing:-.03em">Noch 2 Minuten?</div>
     <div class="nxt"><div class="fig" data-fig="${st.id}" data-aspect="1"></div><div><b>${esc(x.n)}</b><span>2 Runden · ${esc(doseChips(st.id)[0])}</span></div></div>
     <div class="small" style="margin-top:14px;max-width:300px">Optional. Zählt nicht für die Woche, tut aber dem ${st.theme.startsWith('Nacken')?'Nacken':st.theme.startsWith('Beine')?'Unterbau':'Körper'} gut.</div></div>`,
   `<div class="restbtns"><button class="btn ghost" id="sk">Fertig für heute</button><button class="btn pri" id="go">Bonus machen</button></div>`);
  $('#sk').onclick=next;
  $('#go').onclick=()=>{P.bonusDone=true;const ins=[{k:'ex',id:st.id,slot:null,st:0,r:1,R:2,n:1,bonus:true},{k:'rest',t:30},{k:'ex',id:st.id,slot:null,st:0,r:2,R:2,n:1,bonus:true}];P.steps.splice(P.i+1,0,...ins);if(!P.exIds.includes(st.id))P.exIds.push(st.id);next();};
}
function fmtSets(id,b){const x=EX[id];const u=x.type==='time'?' s':'';const k=(b.kgs||[]).filter(v=>v!=null);
  if(k.length&&new Set(k).size>1)return b.sets.map((r,i)=>`${r}${u}\u00a0mit\u00a0${String(b.kgs[i]||0).replace('.',',')}\u00a0kg`).join(' · ');
  const same=b.sets.length>1&&new Set(b.sets).size===1;const r=same?`${b.sets.length} × ${b.sets[0]}${u}`:b.sets.join(' · ')+u;return r+(b.kg?` mit ${String(b.kg).replace('.',',')} kg`:'');}
function stepEnd(){
  stopTimer();
  const mins=Math.max(1,Math.round((Date.now()-P.t0)/60000));
  const ids=P.exIds.filter(id=>P.buf[id]);
  const prs=[];
  for(const id of ids){const b=P.buf[id];const best=Math.max(...b.sets);const kg=b.kg||0;
    const prev=(LOG[id]||[]).filter(e=>e.d!==TODAY);if(!prev.length)continue;
    let prevBest=0,prevKg=0;for(const e of prev){if(e.sets){const ek=e.kg||0;if(ek>prevKg){prevKg=ek;prevBest=Math.max(...e.sets);}else if(ek===prevKg)prevBest=Math.max(prevBest,...e.sets);}}
    if(kg>prevKg||(kg===prevKg&&best>prevBest&&prevBest>0))prs.push(`${EX[id].n}: ${best}${EX[id].type==='time'?' s':''}${kg?' mit '+kg+' kg':''}`);}
  const sets=Object.values(P.buf).reduce((a,b)=>a+b.sets.length,0);
  const ok=enoughNow();
  shell(`<div class="summary"><div class="pl-meta" style="margin-top:10px"><span class="st">${ok?'Geschafft':'Beendet'}</span><span>${P.short?'Kurzversion':''}</span></div>
     <h3>${esc(sessObj(P.sid).name)}${ok?' ✓':''}</h3>
     <div class="sumstats"><div><b>${mins}</b><span>${mins===1?'Minute':'Minuten'}</span></div><div><b>${sets}</b><span>Sätze</span></div><div><b>${Math.min(goalOf(),weekCount()+(ok?1:0))}/${goalOf()}${weekCount()+(ok?1:0)>goalOf()?`<em class="plus">+${weekCount()+(ok?1:0)-goalOf()}</em>`:''}</b><span>Diese Woche</span></div></div>
     ${ok?'':`<div class="small" style="margin:10px 0 0">Zählt noch nicht für die Woche. Dafür fehlen noch ${needSets()-doneSetsNow()} ${needSets()-doneSetsNow()===1?'Satz':'Sätze'}. ${sets?'Deine Sätze werden trotzdem gespeichert.':''}</div>`}
     ${prs.map(p=>`<div class="pr">${I.star} Neuer Bestwert · ${esc(p)}</div>`).join('')}
     ${sets?`<h2>Wie war's?</h2><div class="small" style="margin:-6px 0 6px">Daumen hoch: kommt öfter. Daumen runter: kommt ab nächster Woche nicht mehr.</div>
     ${P.exIds.map(id=>`<div class="rrow" data-rr="${id}"><div class="h"><div class="fig" data-fig="${id}" data-aspect="1" data-still="0.4"></div><div class="nm">${esc(EX[id].n)}<span>${P.buf[id]?esc(fmtSets(id,P.buf[id])):'nicht gemacht'}</span></div><div class="thumbs" ${P.buf[id]?'':'hidden'}><button class="th up ${rateOf(id)===1?'on':''}" data-rate="1" data-id="${id}">${I.up}</button><button class="th down ${rateOf(id)===-1?'on':''}" data-rate="-1" data-id="${id}">${I.down}</button></div></div>${rateOf(id)===-1?`<div class="reasons">${['Schmerz','Langweilig','Aufbau nervt','Zu leicht'].map(w=>`<button data-why="${w}" data-id="${id}" class="${S.rate[id]&&S.rate[id].why===w?'on':''}">${w}</button>`).join('')}</div>`:''}</div>`).join('')}`:''}
     </div>`,
   sets?`<button class="bigbtn good" id="fin">${I.check} Speichern</button>`:`<button class="bigbtn" id="fin">Schließen</button>`);
  $('#plx').style.display='none';
  const rer=()=>{const sc=$('.pl-body').scrollTop;stepEnd();$('.pl-body').scrollTop=sc;};
  bindRate($('#player'),rer);
  $('#fin').onclick=()=>{if(!sets){closePlayer();renderAll();return;}finish(mins);};
}
function finish(mins){
  for(const id in P.buf){const b=P.buf[id];const arr=LOG[id]||(LOG[id]=[]);const ent={d:TODAY,v:fmtSets(id,b),sets:b.sets,kg:b.kg||null,kgs:(b.kgs&&new Set(b.kgs.filter(v=>v!=null)).size>1)?b.kgs.slice():undefined};if(b.kgs&&b.kgs.some(k=>k!=null))ent.kgs=b.kgs;
    const i=arr.findIndex(e=>e.d===TODAY);if(i>=0)arr[i]=ent;else arr.push(ent);LOG[id]=arr.slice(-60);}
  const enough=enoughNow();const before={cnt:weekCount(),goal:goalOf(),badges:earnedBadges().map(b=>b.id)};
  const exl=P.exIds.filter(id=>P.buf[id]).slice(0,8);
  if(P.sid==='CUST'){const c=S.custom||{};const info={n:c.name||custLabel(c.groups),g:(c.groups||[]).slice(),own:true,ex:exl,d:TODAY,named:!!c.name};before.info=info;
    if(enough){if(c.replace&&!doneWk()[c.replace])markDone(c.replace,isMP(c.replace)?null:info);else addExtra(info);}}
  else if(enough){const so=sessObj(P.sid);if(doneWk()[P.sid]){if(!isRun(P.sid))addExtra({n:so?so.name:'Training',ex:exl,d:TODAY});}else markDone(P.sid);}
  S.sessions.push({d:TODAY,sid:P.sid,min:mins,short:P.short,bonus:P.bonusDone,est:enough?(P.est||null):null,counted:enough,...(P.sid==='CUST'&&S.custom?{groups:S.custom.groups,dur:S.custom.dur,replace:S.custom.replace||null}:{})});
  save();closePlayer();if(enough)reward(before);else toast('Gespeichert. Zählt nicht für die Woche, dafür waren es zu wenige Sätze.');
}
/* ---------------- Belohnungen: Meilensteine und Abzeichen ---------------- */
const BADGES=[
 {id:'s1',k:'streak',n:1,t:'Erste Woche',d:'Wochenziel geschafft'},
 {id:'s2',k:'streak',n:2,t:'2 Wochen',d:'2 Wochen in Folge'},
 {id:'s3',k:'streak',n:3,t:'3 Wochen',d:'3 Wochen in Folge'},
 {id:'s5',k:'streak',n:5,t:'5 Wochen',d:'5 Wochen in Folge'},
 {id:'s8',k:'streak',n:8,t:'2 Monate',d:'8 Wochen in Folge'},
 {id:'s12',k:'streak',n:12,t:'3 Monate',d:'12 Wochen in Folge'},
 {id:'s20',k:'streak',n:20,t:'20 Wochen',d:'20 Wochen in Folge'},
 {id:'s26',k:'streak',n:26,t:'Halbes Jahr',d:'26 Wochen in Folge'},
 {id:'s52',k:'streak',n:52,t:'Ein Jahr',d:'52 Wochen in Folge'},
 {id:'e1',k:'extra',n:1,t:'Extra',d:'Erstes Training über dem Ziel'},
 {id:'e5',k:'extra',n:5,t:'5 × Extra',d:'5 Trainings über dem Ziel'},
 {id:'e10',k:'extra',n:10,t:'10 × Extra',d:'10 Trainings über dem Ziel'},
 {id:'e25',k:'extra',n:25,t:'25 × Extra',d:'25 Trainings über dem Ziel'},
 {id:'t10',k:'total',n:10,t:'10 Trainings',d:'10 Trainings insgesamt'},
 {id:'t25',k:'total',n:25,t:'25 Trainings',d:'25 Trainings insgesamt'},
 {id:'t50',k:'total',n:50,t:'50 Trainings',d:'50 Trainings insgesamt'},
 {id:'t100',k:'total',n:100,t:'100 Trainings',d:'100 Trainings insgesamt'},
 {id:'t250',k:'total',n:250,t:'250 Trainings',d:'250 Trainings insgesamt'}];
function totalTrainings(){return Object.values(HISTORY).reduce((a,b)=>a+b,0);}
function badgeVal(k){return k==='streak'?bestStreak():k==='extra'?extraTotal():totalTrainings();}
function earnedBadges(){const v={streak:badgeVal('streak'),extra:badgeVal('extra'),total:badgeVal('total')};const kept=S.badges||{};return BADGES.filter(b=>v[b.k]>=b.n||kept[b.id]);}
function keepBadges(){S.badges=S.badges||{};let nw=false;for(const b of earnedBadges())if(!S.badges[b.id]){S.badges[b.id]=TODAY;nw=true;}return nw;}
function nextBadge(k){const v=badgeVal(k);return BADGES.find(b=>b.k===k&&v<b.n);}
function badgeSvg(b,on,size){size=size||64;const col={streak:'var(--good)',extra:'#c9962b',total:'var(--accent)'}[b.k];const fill=on?col:'var(--line)';const tx=on?'#fff':'var(--ink3)';
  const lab=b.k==='streak'?(b.n>=52?'1J':b.n):b.k==='extra'?'+'+b.n:b.n;
  return `<svg class="badge ${on?'on':''}" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><path d="M32 3l7.5 5.2 9-.4 3.2 8.4 7.4 5.2-2.6 8.6 2.6 8.6-7.4 5.2-3.2 8.4-9-.4L32 61l-7.5-5.2-9 .4-3.2-8.4L4.9 42.6l2.6-8.6-2.6-8.6 7.4-5.2 3.2-8.4 9 .4z" fill="${fill}"/><circle cx="32" cy="32" r="19" fill="none" stroke="${on?'rgba(255,255,255,.45)':'rgba(0,0,0,.06)'}" stroke-width="2"/><text x="32" y="${String(lab).length>2?37:38}" text-anchor="middle" font-size="${String(lab).length>2?15:18}" font-weight="800" fill="${tx}" font-family="inherit">${lab}</text></svg>`;}
function badgeStrip(){const earned=new Set(earnedBadges().map(b=>b.id));
  const nx=['streak','extra','total'].map(k=>{const v=k==='streak'?streak():badgeVal(k);const b=BADGES.find(x=>x.k===k&&v<x.n&&!(S.badges||{})[x.id]&&!(k!=='streak'&&badgeVal(k)>=x.n))||BADGES.find(x=>x.k===k&&v<x.n);if(!b)return '';const prev=BADGES.filter(x=>x.k===k&&x.n<=v).pop();const from=prev?prev.n:0;const pct=Math.max(4,Math.min(100,Math.round((v-from)/(b.n-from)*100)));
    const left=b.n-v;const unit=k==='streak'?(left===1?'Woche in Folge':'Wochen in Folge'):k==='extra'?(left===1?'Extra-Training':'Extra-Trainings'):(left===1?'Training':'Trainings');
    return `<div class="bnext">${badgeSvg(b,false,40)}<div class="t"><b>${esc(b.t)}</b><span>Noch ${left} ${unit}</span><div class="bar"><i style="width:${pct}%"></i></div></div></div>`;}).join('');
  const ord=BADGES.filter(b=>earned.has(b.id)).reverse().concat(BADGES.filter(b=>!earned.has(b.id)));return `<div class="badges">${ord.map(b=>`<button class="bdg ${earned.has(b.id)?'on':''}" data-bdg="${b.id}" aria-label="${esc(b.t)}: ${esc(b.d)}">${badgeSvg(b,earned.has(b.id),56)}<span>${esc(b.t)}</span></button>`).join('')}</div>${nx?`<div class="bnexts">${nx}</div>`:''}`;}
function confetti(n,gold){const w=document.createElement('div');w.className='confetti';const cols=gold?['#c9962b','#e8c15a','#f3dc8f','#c4532f']:['#5a8a4a','#c4532f','#e8c15a','#7fb069'];
  for(let i=0;i<n;i++){const p=document.createElement('i');p.style.left=Math.random()*100+'%';p.style.background=cols[i%cols.length];p.style.animationDelay=(Math.random()*.35)+'s';p.style.animationDuration=(1.4+Math.random()*1.1)+'s';p.style.transform=`rotate(${Math.random()*360}deg)`;w.appendChild(p);}
  document.body.appendChild(w);setTimeout(()=>w.remove(),3200);}
function reward(before){const cnt=weekCount(),g=goalOf();S.badgesSeen=S.badgesSeen||earnedBadges().filter(b=>before.badges.includes(b.id)).map(b=>b.id);
  const fresh=earnedBadges().filter(b=>!before.badges.includes(b.id)&&!S.badgesSeen.includes(b.id));S.badgesSeen.push(...fresh.map(b=>b.id));save();
  const over=cnt>g,reached=before.cnt<g&&cnt>=g;const c=S.custom&&S.custom.d===TODAY&&P.sid==='CUST'?S.custom:null;const canName=c&&!c.planId;
  if(!over&&!reached&&!fresh.length&&!canName){celebrate();const left=g-cnt;toast(left>0?`Stark. Noch ${left} bis zum Wochenziel.`:'Stark.');return;}
  if(over&&before.cnt>g&&!fresh.length&&!canName){confetti(40,true);if(navigator.vibrate)navigator.vibrate([40,40,80]);toast(`Noch ein Extra. +${cnt-g} diese Woche.`);return;}
  const st=streak();
  const head=over?`<div class="rw-k gold">Über dem Ziel</div><h2 class="rw-h">+${cnt-g} diese Woche</h2><p class="rw-p">${cnt} Trainings bei einem Ziel von ${g}. Das zählt extra.</p>`
    :reached?`<div class="rw-k">Wochenziel geschafft</div><h2 class="rw-h">${cnt} von ${g}</h2><p class="rw-p">${st>1?`Das ist Woche ${st} in Folge.`:bestStreak()>1?'Neue Serie gestartet.':'Die erste Woche mit Ziel.'} Jedes weitere Training diese Woche zählt als Extra.</p>`
    :`<div class="rw-k">Training gespeichert</div><h2 class="rw-h">${cnt} von ${g}</h2><p class="rw-p">Noch ${g-cnt} bis zum Wochenziel.</p>`;
  const bh=fresh.length?`<div class="rw-k small">${fresh.length===1?'Neues Abzeichen':'Neue Abzeichen'}</div><div class="rw-badges">${fresh.map(b=>`<div class="rw-b">${badgeSvg(b,true,84)}<b>${esc(b.t)}</b><span>${esc(b.d)}</span></div>`).join('')}</div>`:'';
  const nm=canName?`<div class="rw-name"><label for="rwn">Dieses Training als Plan speichern</label><div class="row"><input id="rwn" maxlength="30" placeholder="z. B. Push"><button class="btn sec" id="rws">Speichern</button></div></div>`:'';
  const el=document.createElement('div');el.className='reward'+(over?' gold':'');el.innerHTML=`<div class="rw-card">${head}${bh}${nm}<button class="bigbtn ${over?'gold':'good'}" id="rwok">Weiter</button></div>`;document.body.appendChild(el);
  requestAnimationFrame(()=>el.classList.add('on'));confetti(over?90:reached||fresh.length?60:24,over);if(navigator.vibrate)navigator.vibrate(over?[60,60,120]:[60,40,60]);
  const close=()=>{el.classList.remove('on');setTimeout(()=>el.remove(),250);renderAll();};
  el.querySelector('#rwok').onclick=close;
  const sv=el.querySelector('#rws');if(sv)sv.onclick=()=>{const name=(el.querySelector('#rwn').value||'').trim();if(!name){el.querySelector('#rwn').focus();return;}
    const pl={id:Date.now().toString(36),name:name.slice(0,30),groups:(c.groups||[]).slice(),dur:c.dur,ex:c.ex.slice(),of:(c.of||[]).slice()};myPlans().push(pl);c.planId=pl.id;c.name=pl.name;
    if(before.info){before.info.n=pl.name;before.info.named=true;}
    save();el.querySelector('.rw-name').innerHTML=`<div class="rw-saved">${I.check} Gespeichert als „${esc(pl.name)}“. Zu finden unter Meine Pläne.</div>`;};}
function custLabel(g){return (g&&g.length)?g.map(grpLabel).join(' · '):'Eigenes Training';}
function celebrate(){const el=document.createElement('div');el.className='celebrate';el.innerHTML='<div class="c">'+I.check+'</div>';document.body.appendChild(el);setTimeout(()=>el.remove(),1000);if(navigator.vibrate)navigator.vibrate(60);}

/* ---------------- Eigenes Training (Muskelgruppen und Dauer selbst wählen) ----------------
   Regeln aus der Recherche (Recherche-Muskelgruppen-Training.md):
   - Übung erscheint nur bei ihrer Hauptgruppe (MG.p), Nebengruppen zählen halb.
   - Pro Gruppe mindestens 1 Station, höchstens ca. 10 harte Sätze (+ 1 Station Mitläufer: Trizeps/Bizeps/Waden).
   - Restliche Stationen nach Gewicht verteilen: Beine 1,25 · Rücken 1 · Brust 1 · Schulter 0,75 · Rumpf 0,5.
   - Gestern/heute trainierte Gruppe: halbe Stationen. Grundübung zuerst, Bewegungsmuster abdecken,
     Stationen im Wechsel der Gruppen (nie zweimal hintereinander dieselbe Hauptgruppe, wenn vermeidbar). */
const GROUPS=[['brust','Brust','mit Trizeps'],['ruecken','Rücken','mit Bizeps'],['schulter','Schulter',''],['beine','Beine','mit Po, Waden'],['rumpf','Rumpf','']];
const GW={beine:1.25,ruecken:1,brust:1,schulter:.75,rumpf:.5};
const DURS0=[10,15,20,30,45,60],DURSG=[30,45,60,75,90];
const durList=()=>curLoc()==='gym'?DURSG:DURS0;
function grpLabel(g){const x=GROUPS.find(z=>z[0]===g);return x?x[1]:'';}
function grpLast(g){let best=null;for(const id in LOG){const m=window.MG&&MG[id];if(!m||!m.p.includes(g)||m.r==='mobility'||m.r==='cardio')continue;for(const e of LOG[id]){if(e.d&&(!best||e.d>best))best=e.d;}}return best;}
function daysAgo(d){if(!d)return 99;return Math.round((parseYmd(TODAY)-parseYmd(d))/DAY);}
function regOfGroups(gs){const up=gs.some(g=>['brust','ruecken','schulter'].includes(g)),lo=gs.includes('beine');return up&&lo?'full':lo?'lower':up?'upper':'light';}
function grpsOfReg(r){return r==='upper'?['brust','ruecken','schulter']:r==='lower'?['beine']:r==='light'?['rumpf']:['brust','ruecken','schulter','beine','rumpf'];}
function custObj(){const c=S.custom||{groups:[]};return {id:'CUST',name:'Eigenes Training',sub:c.groups.map(grpLabel).join(' · '),reg:regOfGroups(c.groups)};}
function custCands(g,used){
  return Object.keys(window.MG||{}).filter(id=>EX[id]&&allowed(id)&&!used.has(id)&&rateOf(id)!==-1&&MG[id].p.includes(g)&&!['mobility','cardio'].includes(MG[id].r));}
function riderOf(g,used){const key={brust:'trizeps',ruecken:'bizeps',beine:null}[g];
  const ids=Object.keys(window.MG||{}).filter(id=>EX[id]&&allowed(id)&&!used.has(id)&&rateOf(id)!==-1&&MG[id].p.includes(g));
  if(g==='beine')return ids.filter(id=>id==='calf');
  return ids.filter(id=>(MG[id].f[key]||0)>=1);}
function buildCustom(groups,dur,seed,full){
  const cfg=cfgOf({...prof(),dur});const R=cfg.rounds,N=cfg.stations;const notes=[];
  const gs=GROUPS.map(x=>x[0]).filter(g=>groups.includes(g));
  if(!gs.length)return {ex:[],of:[],R,N,notes};
  const used=new Set();const r=rng(hash('cust'+TODAY+seed+gs.join()));
  const base=Math.max(1,Math.floor(10/R));
  const cap={},alloc={},recent={};
  for(const g of gs){const n=custCands(g,new Set()).filter(id=>(MG[id].f[g]||0)>0).length;recent[g]=!full&&daysAgo(grpLast(g))<=1;
    let c=Math.min(base+(riderOf(g,new Set()).length?1:0),n+(riderOf(g,new Set()).length?1:0));
    if(recent[g])c=Math.max(1,Math.floor(c/2));cap[g]=c;alloc[g]=c>0?1:0;}
  let tot=gs.reduce((a,g)=>a+alloc[g],0);
  while(tot<N){let best=null,bv=-1;for(const g of gs){if(alloc[g]>=cap[g])continue;const v=GW[g]/alloc[g];if(v>bv){bv=v;best=g;}}if(!best)break;alloc[best]++;tot++;}
  if(tot<N)notes.push({k:'short',n:tot,full:N});
  for(const g of gs)if(recent[g])notes.push({k:'recent',g,d:daysAgo(grpLast(g))});
  // Auswahl je Gruppe: Grundübung zuerst, unterschiedliche Bewegungsmuster
  const per={};
  for(const g of gs){const list=[];const pats=new Set();let nMain=alloc[g];
    const wantRider=alloc[g]>=3&&riderOf(g,used).length>0;if(wantRider)nMain--;
    for(let k=0;k<nMain;k++){
      let ids=custCands(g,used).filter(id=>(MG[id].f[g]||0)>=0.5&&MG[id].r!=='prehab');
      if(!ids.length)ids=custCands(g,used).filter(id=>(MG[id].f[g]||0)>0);if(!ids.length)break;
      const ws=ids.map(id=>{let w=weight(id,null,null,null)||0.0001;const m=MG[id];
        if(k===0&&m.r==='compound')w*=4;if(m.r==='isolation')w*=k<=1?0.3:1;
        if(/Explosiv/.test(EX[id].pat||''))w*=k===0?0.25:0.6;
        if(prof().level!=='ein'&&(window.EASY||['schraegls']).includes(id))w*=0.25;
        if(pats.has(EX[id].pat))w*=0.2;if((m.f[g]||0)<1)w*=0.5;return w;});
      const id=wpick(ids,ws,r);list.push(id);used.add(id);pats.add(EX[id].pat);}
    if(wantRider){const rider=riderOf(g,used);if(rider.length){const id=wpick(rider,rider.map(()=>1),r);list.push(id);used.add(id);}}
    // Grundübungen vor Isolation
    list.sort((a,b)=>(MG[a].r==='compound'?0:1)-(MG[b].r==='compound'?0:1));
    per[g]=list;}
  // Reihenfolge: reihum über die Gruppen (größere zuerst), Rumpf am Ende jeder Runde
  const order=gs.slice().sort((a,b)=>GW[b]-GW[a]);const ex=[],of=[];
  for(let k=0;k<12;k++)for(const g of order){const id=per[g][k];if(id){ex.push(id);of.push(g);}}
  return {ex,of,R,N,notes};
}
function custReplaceCand(groups){
  const sug=suggestion();if(sug.kind!=='go'||!sug.sid||isRun(sug.sid))return null;
  const s=SESS.find(x=>x.id===sug.sid);if(!s)return null;const pg=grpsOfReg(s.reg||'full');
  const ov=pg.filter(g=>groups.includes(g)).length/pg.length;return {sid:s.id,name:s.name,def:ov>=0.5};}
let CST=null;
function custPickList(g,ex,skip){
  const used=new Set(ex);
  return custCands(g,used).filter(id=>(MG[id].f[g]||0)>0).sort((a,b)=>{const ra=MG[a].r==='compound'?0:MG[a].r==='prehab'?2:1,rb=MG[b].r==='compound'?0:MG[b].r==='prehab'?2:1;
    return ra-rb||(MG[b].f[g]||0)-(MG[a].f[g]||0)||EX[a].n.localeCompare(EX[b].n,'de');});}
function custSheet(resume,opt){
  const pref=S.custPref||{groups:['brust','ruecken'],dur:prof().dur||30,seed:0};
  const lp=opt&&opt.planId?planById(opt.planId):null;
  const st=lp?{d:TODAY,groups:lp.groups.slice(),dur:lp.dur,seed:0,repl:null,man:{ex:lp.ex.filter(id=>EX[id]),of:lp.of.filter((g,i)=>EX[lp.ex[i]])},pick:null,planId:lp.id,name:lp.name,inWeek:!!(opt&&opt.inWeek)}
    :(resume&&CST&&CST.d===TODAY)?CST:{d:TODAY,groups:pref.groups.slice(),dur:pref.dur,seed:pref.seed||0,repl:null,man:null,pick:null};
  CST=st;
  const draw=()=>{
    const sh=$('#sheet');const y=sh.classList.contains('on')?sh.scrollTop:0;
    const b=buildCustom(st.groups,st.dur,st.seed);
    if(st.man){b.ex=st.man.ex.slice();b.of=st.man.of.slice();b.notes=b.notes.filter(n=>n.k==='recent');}
    const prevC=S.custom;S.custom={d:TODAY,groups:st.groups,dur:st.dur,ex:b.ex,of:b.of};const est=b.ex.length?estMin(null,'CUST'):0;S.custom=prevC;
    const mpOpen=st.planId&&myWeekOn()?SESS.find(x=>x.my===st.planId&&!doneWk()[x.id]):null;
    const rc=mpOpen?null:custReplaceCand(st.groups);if(st.repl===null&&rc)st.repl=true;
    if(st.man&&b.ex.length&&est<st.dur*0.8)b.notes.unshift({k:'manshort',est});
    const dot=g=>{const d=daysAgo(grpLast(g));return d<=1?`<i class="gdot warn" title="kürzlich trainiert"></i><em>${d===0?'heute':'gestern'}</em>`:d===2?`<i class="gdot"></i><em>vor 2 Tagen</em>`:'';};
    const nt=b.notes.map(n=>n.k==='manshort'?`<div class="cnote">Deine Liste füllt etwa ${n.est} von ${st.dur} Minuten. Für mehr: Übung hinzufügen oder neu vorschlagen lassen.</div>`:n.k==='short'?`<div class="cnote">Mit dieser Auswahl passen sinnvoll ${n.n} Übungen, das Training wird kürzer. ${GROUPS.filter(x=>!st.groups.includes(x[0])&&daysAgo(grpLast(x[0]))>1).slice(0,2).map(x=>`<button class="chip mini" data-addg="${x[0]}">+ ${x[1]}</button>`).join(' ')}</div>`
      :`<div class="cnote">${esc(grpLabel(n.g))} war ${n.d===0?'heute':'gestern'} schon dran, deshalb weniger Sätze dafür.</div>`).join('');
    const sel=GROUPS.map(x=>x[0]).filter(g=>st.groups.includes(g));
    const picker=()=>{const pk=st.pick;const g=pk.g;const list=custPickList(g,b.ex,pk.i==='add'?-1:pk.i);
      return `<div class="cpick"><div class="cpick-h"><b>${pk.i==='add'?'Übung hinzufügen':'Tauschen gegen'}</b><button class="chip mini" data-pcancel="1">Abbrechen</button></div>
        ${sel.length>1?`<div class="cptabs">${sel.map(x=>`<button class="${x===g?'on':''}" data-pg="${x}">${esc(grpLabel(x))}</button>`).join('')}</div>`:''}
        ${list.length?list.map(id=>`<button class="cprow" data-pid="${id}"><div class="fig" data-fig="${id}" data-aspect="1" data-still="0.4"></div><div class="t"><b>${esc(EX[id].n)}</b><span>${esc(EX[id].pat||'')}${MG[id].r==='isolation'?' · Isolation':''}</span></div></button>`).join('')
          :`<div class="small" style="padding:8px 2px">Mit deiner Ausrüstung gibt es hier keine weitere Übung.</div>`}</div>`;};
    const row=(id,i)=>`<div class="crow ${st.pick&&st.pick.i===i?'act':''}"><div class="cmain" data-cx="${id}"><div class="fig" data-fig="${id}" data-aspect="1" data-still="0.4"></div><div class="t"><b><span class="nw">${i+1}.&nbsp;</span>${esc(EX[id].n)}</b><span>${esc(grpLabel(b.of[i]))} · <span class="nw">${b.R}&nbsp;×&nbsp;${esc(EX[id].tgt)}</span></span></div></div>
      ${st.reord?`<div class="cmv"><button data-cmv="${i}" data-dir="-1" ${i===0?'disabled':''} aria-label="Nach oben">${I.arrup}</button><button data-cmv="${i}" data-dir="1" ${i===b.ex.length-1?'disabled':''} aria-label="Nach unten">${I.arrdn}</button></div>`
      :`<button class="cbtn" data-sw="${i}" aria-label="Tauschen">${I.swap}</button>${b.ex.length>1?`<button class="cbtn" data-rm="${i}" aria-label="Entfernen">${I.x}</button>`:''}`}</div>${st.pick&&st.pick.i===i?picker():''}`;
    const pl=st.planId?planById(st.planId):null;
    openSheet(`${pl?`<div class="pat">Eigener Plan</div><h3>${esc(pl.name)}</h3><div class="small" style="margin:4px 0 12px">Gruppen, Dauer und Übungen ändern, dann speichern.${myWeekOn()&&S.myWeek.ids.includes(pl.id)?' Der Plan ist Teil deiner Woche, Änderungen gelten dort sofort.':''}</div>`
      :`<h3>Was willst du heute trainieren?</h3><div class="small" style="margin:4px 0 12px">Muskelgruppen und Zeit selbst wählen.</div>`}
      <div class="gchips">${GROUPS.map(([k,l,sub])=>`<button class="gchip ${st.groups.includes(k)?'on':''}" data-g="${k}"><b>${l}</b><span>${sub||'&nbsp;'}</span><small>${dot(k)}</small></button>`).join('')}</div>
      <h2 style="margin-top:16px">Zeit in Minuten</h2><div class="segs">${durList().map(d=>`<button class="${d===st.dur?'on':''}" data-d="${d}">${d}</button>`).join('')}</div>
      ${b.ex.length?`<div class="csum">${b.ex.length} Übungen <span class="nw">·&nbsp;${b.ex.length*b.R}&nbsp;Sätze</span> <span class="nw">·&nbsp;ca. ${est}&nbsp;Min${est<st.dur*0.8?` (statt ${st.dur})`:""}</span></div>${nt}
        <div class="exhead" style="margin-top:6px"><span class="small">Tipp auf eine Übung zeigt Video und Technik.</span><button class="linkbtn sm" id="creord">${st.reord?'Fertig':'Reihenfolge ändern'}</button></div>
        <div class="clist">${b.ex.map(row).join('')}</div>
        ${st.pick&&st.pick.i==='add'?picker():''}
        <div class="ctools"><button class="chip" id="cadd">${I.plus.replace('<svg','<svg style="width:13px;height:13px;vertical-align:-2px"')} Übung hinzufügen</button><button class="chip" id="cshuf">${I.swap.replace('<svg','<svg style="width:13px;height:13px;vertical-align:-2px"')} ${st.man?'Neu vorschlagen':'Andere Übungen'}</button></div>`
        :`<div class="cnote" style="margin-top:14px">${st.groups.length?'Für diese Auswahl passt mit deiner Ausrüstung keine Übung. Trag in den Einstellungen mehr Ausrüstung ein oder wähle eine andere Gruppe.':'Wähle mindestens eine Muskelgruppe.'}</div>`}
      ${mpOpen&&b.ex.length?`<div class="cnote">Zählt in deiner Woche als <b>${esc(mpOpen.name)}</b>.</div>`:rc&&b.ex.length?`<label class="crepl"><input type="checkbox" id="crep" ${st.repl?'checked':''}><span>Zählt als <b>${esc(rc.name)}</b> dieser Woche</span></label>${st.repl?'':'<div class="cnote">Zählt als zusätzliches Training.</div>'}`:''}
      <div class="btnrow" style="margin-top:14px"><button class="btn pri" id="cgo" ${b.ex.length?'':'disabled'}>${I.play} Start</button><button class="btn ghost" id="csave" style="flex:0 0 auto;padding:0 14px" ${b.ex.length?'':'disabled'}>${pl?'Speichern':'Als Plan speichern'}</button></div>
      <div class="csave" id="csavebox" hidden><label for="cname">Name des Plans</label><div class="crow2"><input id="cname" maxlength="30" placeholder="z. B. Push" value="${esc(st.name||'')}"><button class="btn pri" id="csok">Speichern</button></div>${pl?`<button class="linkbtn" id="csnew">Als neuen Plan speichern</button>`:''}</div>
      <div class="small" style="margin-top:10px">Ob Ganzkörper oder einzelne Muskelgruppen: Bei gleicher Satzzahl pro Woche wachsen Kraft und Muskeln gleich gut. Wichtig ist, dass jede Gruppe pro Woche genug harte Sätze bekommt.</div>`,
     sh=>{
      const man=()=>{if(!st.man)st.man={ex:b.ex.slice(),of:b.of.slice()};return st.man;};
      $$('[data-g]',sh).forEach(x=>x.onclick=()=>{const g=x.dataset.g;const off=st.groups.includes(g);st.groups=off?st.groups.filter(z=>z!==g):st.groups.concat(g);st.repl=null;st.pick=null;
        if(st.man){if(off){const k=st.man.of.map((o,i)=>o!==g?i:-1).filter(i=>i>=0);st.man={ex:k.map(i=>st.man.ex[i]),of:k.map(i=>st.man.of[i])};if(!st.man.ex.length)st.man=null;}
          else{const add=buildCustom([g],st.dur,st.seed);const free=add.ex.filter(id=>!st.man.ex.includes(id)).slice(0,Math.max(1,Math.min(3,add.ex.length)));free.forEach(id=>{st.man.ex.push(id);st.man.of.push(g);});}}
        draw();});
      $$('[data-addg]',sh).forEach(x=>x.onclick=()=>{st.groups=st.groups.concat(x.dataset.addg);st.repl=null;st.man=null;st.pick=null;draw();});
      $$('[data-d]',sh).forEach(x=>x.onclick=()=>{st.dur=+x.dataset.d;draw();});
      const sf=$('#cshuf',sh);if(sf)sf.onclick=()=>{st.seed++;st.man=null;st.pick=null;draw();};
      const ca=$('#cadd',sh);if(ca)ca.onclick=()=>{st.pick=st.pick&&st.pick.i==='add'?null:{i:'add',g:sel[0]};draw();
        if(st.pick){const el=$('.cpick',$('#sheet'));if(el)el.scrollIntoView({block:'nearest'});}};
      $$('[data-sw]',sh).forEach(x=>x.onclick=e=>{e.stopPropagation();const i=+x.dataset.sw;st.pick=st.pick&&st.pick.i===i?null:{i,g:b.of[i]};draw();});
      $$('[data-cmv]',sh).forEach(x=>x.onclick=e=>{e.stopPropagation();const m=man();const i=+x.dataset.cmv,j=i+(+x.dataset.dir);if(j<0||j>=m.ex.length)return;[m.ex[i],m.ex[j]]=[m.ex[j],m.ex[i]];[m.of[i],m.of[j]]=[m.of[j],m.of[i]];st.pick=null;draw();});
      $$('[data-rm]',sh).forEach(x=>x.onclick=e=>{e.stopPropagation();const m=man();const i=+x.dataset.rm;m.ex.splice(i,1);m.of.splice(i,1);st.pick=null;draw();});
      $$('[data-pg]',sh).forEach(x=>x.onclick=()=>{st.pick.g=x.dataset.pg;draw();});
      $$('[data-pcancel]',sh).forEach(x=>x.onclick=()=>{st.pick=null;draw();});
      $$('[data-pid]',sh).forEach(x=>x.onclick=()=>{const m=man();const id=x.dataset.pid,g=st.pick.g;
        if(st.pick.i==='add'){m.ex.push(id);m.of.push(g);}else{m.ex[st.pick.i]=id;m.of[st.pick.i]=g;}
        if(st.pick.i!=='add')st.pick=null;draw();toast(EX[id].n+' ist drin');});
      const ro=$('#creord',sh);if(ro)ro.onclick=()=>{st.reord=!st.reord;const y=sh.scrollTop;draw();$('#sheet').scrollTop=y;};
      const cr=$('#crep',sh);if(cr)cr.onchange=()=>{st.repl=cr.checked;const y=sh.scrollTop;draw();$('#sheet').scrollTop=y;};
      const savePlan=asNew=>{const nm=($('#cname',sh).value||'').trim();if(!nm){$('#cname',sh).focus();toast('Gib dem Plan einen Namen.');return;}
        const fb=st.man?b:buildCustom(st.groups,st.dur,st.seed,true);const data={name:nm.slice(0,30),groups:st.groups.slice(),dur:st.dur,ex:fb.ex.slice(),of:fb.of.slice()};
        let p0=!asNew&&st.planId?planById(st.planId):null;
        if(p0)Object.assign(p0,data);else{p0={id:Date.now().toString(36),...data};myPlans().push(p0);}
        st.planId=p0.id;st.name=p0.name;st.man={ex:fb.ex.slice(),of:fb.of.slice()};save();SESS=sessList();ensurePlan();toast('Plan „'+p0.name+'“ gespeichert');draw();renderHome();};
      const cs=$('#csave',sh);if(cs)cs.onclick=()=>{const bx=$('#csavebox',sh);if(pl&&bx.hidden&&st.name){savePlan(false);return;}bx.hidden=false;cs.style.display='none';$('#cname',sh).focus();bx.scrollIntoView({block:'nearest'});};
      const ok=$('#csok',sh);if(ok)ok.onclick=()=>savePlan(false);const nw=$('#csnew',sh);if(nw)nw.onclick=()=>savePlan(true);
      const cn=$('#cname',sh);if(cn)cn.onkeydown=e=>{if(e.key==='Enter')savePlan(false);};
      $$('[data-cx]',sh).forEach(x=>x.onclick=()=>{exDetail(x.dataset.cx);SBACK=()=>custSheet(true);});
      $('#cgo',sh).onclick=()=>{if(!b.ex.length)return;S.custPref={groups:st.groups,dur:st.dur,seed:st.seed};
        S.custom={d:TODAY,groups:st.groups,dur:st.dur,ex:b.ex,of:b.of,name:st.name||null,planId:st.planId||null,replace:mpOpen?mpOpen.id:(rc&&st.repl)?rc.sid:null};save();audio();CST=null;closeSheet();startSession('CUST',false);};
      sh.scrollTop=y;});
  };
  draw();
}
/* Studio-Ausrüstung und Dauer */
function gymSheet(){const g=S.profile.gym||(S.profile.gym={eq:JSON.parse(JSON.stringify(GYM_EQ_DEF)),dur:60});
  const on=k=>{const v=g.eq[k];return Array.isArray(v)?v.length>0:k==='bb'?(v||0)>0:!!v;};
  openSheet(`<h3>Dein Studio</h3><div class="small" style="margin:4px 0 12px">Was es in fast jedem Studio gibt, ist vorausgewählt. Fehlt ein Gerät, nimmt die App automatisch eine Ersatzübung.</div>
    <h2>Zeit pro Training</h2><div class="segs">${[30,45,60,75,90].map(d=>`<button class="${d===(g.dur||60)?'on':''}" data-gd="${d}">${d}</button>`).join('')}</div>
    ${GYM_EQUIP.map(([t,items])=>`<h2>${esc(t)}</h2><div class="gymeq">${items.map(([k,l,sub])=>`<button class="geq ${on(k)?'on':''}" data-ge="${k}"><i>${I.check}</i><b>${esc(l)}</b>${sub?`<span>${esc(sub)}</span>`:''}</button>`).join('')}</div>`).join('')}`,
  sh=>{$$('[data-gd]',sh).forEach(b=>b.onclick=()=>{g.dur=+b.dataset.gd;upd();});
    $$('[data-ge]',sh).forEach(b=>b.onclick=()=>{const k=b.dataset.ge,d=GYM_EQ_DEF[k];if(Array.isArray(d))g.eq[k]=on(k)?[]:d.slice();else if(k==='bb')g.eq.bb=on(k)?0:120;else g.eq[k]=!on(k);upd();});});
  function upd(){const y=$('#sheet').scrollTop;if(curLoc()==='gym'&&S.plan){const u=S.plan.user||{},sub=S.plan.sub||(S.plan.sub={});for(const k in S.plan.sel){if(u[k])continue;if(!allowed(S.plan.sel[k])){delete S.plan.sel[k];sub[k]=1;}else if(sub[k]){delete S.plan.sel[k];delete sub[k];}}}save();if(curLoc()==='gym'){SESS=sessList();ensurePlan();renderHome();}gymSheet();$('#sheet').scrollTop=y;}
}
/* Meine Pläne: Übersicht, Löschen, Woche aus eigenen Plänen */
function weekSets(ids){const out={};GROUPS.forEach(([g])=>out[g]=0);
  for(const pid of ids){const pl=planById(pid);if(!pl)continue;const R=cfgOf({...prof(),dur:pl.dur}).rounds;
    for(const id of pl.ex){const m=window.MG&&MG[id];if(!m||!EX[id])continue;for(const g in out)out[g]+=R*Math.min(1,m.f[g]||0);}}
  return out;}
function plansSheet(){
  const pls=myPlans();const w=S.myWeek||(S.myWeek={on:false,ids:[]});w.ids=(w.ids||[]).filter(planById);
  const draw=()=>{const sh=$('#sheet');const y=sh.classList.contains('on')?sh.scrollTop:0;
    const ws=weekSets(w.ids);
    const cov=GROUPS.map(([g,l])=>{const n=Math.round(ws[g]);return `<span class="cov ${n<5?'lo':n>=10?'ok':''}"><b>${n}</b>${esc(l)}</span>`;}).join('');
    openSheet(`<h3>Meine Pläne</h3><div class="small" style="margin:4px 0 12px">Gespeicherte Trainings. Tipp öffnet den Plan zum Starten oder Ändern.</div>
      ${pls.length?`<div class="clist">${pls.map(pl=>`<div class="crow"><div class="cmain" data-po="${pl.id}"><div class="fig" data-fig="${pl.ex[0]}" data-aspect="1" data-still="0.4"></div><div class="t"><b>${esc(pl.name)}</b><span>${esc(pl.groups.map(grpLabel).join(' ·\u00a0'))} <span class="nw">·&nbsp;${pl.ex.length}&nbsp;Übungen</span> <span class="nw">·&nbsp;${pl.dur}&nbsp;Min</span></span></div></div><button class="cbtn" data-pdel="${pl.id}" aria-label="Löschen">${I.x}</button></div>`).join('')}</div>`
        :`<div class="cnote">Noch kein Plan. Stell unter „Eigenes Training“ etwas zusammen und tipp auf „Als Plan speichern“.</div>`}
      <div class="ctools"><button class="chip" id="pnew">${I.plus.replace('<svg','<svg style="width:13px;height:13px;vertical-align:-2px"')} Neuer Plan</button></div>
      ${pls.length?`<h2 style="margin-top:18px">Woche</h2>
      <label class="crepl"><input type="checkbox" id="pwon" ${w.on?'checked':''}><span>Woche aus meinen Plänen</span></label>
      ${w.on?`<div class="small" style="margin:8px 0 6px">Reihenfolge der Woche. Ein Plan darf öfter vorkommen.</div>
        <div class="clist">${w.ids.map((pid,i)=>`<div class="crow"><div class="cmain"><div class="t"><b>${i+1}. ${esc(planById(pid).name)}</b><span>${esc(planById(pid).groups.map(grpLabel).join(' · '))}</span></div></div>
          <div class="cmv"><button data-wmv="${i}" data-dir="-1" ${i===0?'disabled':''} aria-label="Nach oben">${I.arrup}</button><button data-wmv="${i}" data-dir="1" ${i===w.ids.length-1?'disabled':''} aria-label="Nach unten">${I.arrdn}</button></div><button class="cbtn" data-wrm="${i}" aria-label="Entfernen">${I.x}</button></div>`).join('')}</div>
        <div class="gchips2">${pls.map(pl=>`<button class="chip mini" data-wadd="${pl.id}">+ ${esc(pl.name)}</button>`).join(' ')}</div>
        ${w.ids.length?`<div class="small" style="margin-top:12px">Sätze pro Woche:</div><div class="covs">${cov}</div>
        ${GROUPS.filter(([g])=>Math.round(ws[g])===0).length?`<div class="cnote">${GROUPS.filter(([g])=>Math.round(ws[g])===0).map(([,l])=>esc(l)).join(', ')} ${GROUPS.filter(([g])=>Math.round(ws[g])===0).length===1?'kommt':'kommen'} in deiner Woche nicht vor.</div>`:''}
        <div class="small" style="margin-top:6px">Gut sind etwa 10 Sätze pro Muskelgruppe und Woche, ab 5 wirkt es schon.</div>`:''}`
       :`<div class="small" style="margin-top:6px">Dein Ganzkörper-Plan bleibt gespeichert und kommt zurück, wenn du das wieder ausschaltest.</div>`}`:''}`,
    sh=>{
      $$('[data-po]',sh).forEach(x=>x.onclick=()=>{custSheet(false,{planId:x.dataset.po});SBACK=null;});
      $$('[data-pdel]',sh).forEach(x=>x.onclick=()=>{const pl=planById(x.dataset.pdel);if(!pl)return;if(!confirm('Plan „'+pl.name+'“ löschen?'))return;
        pls.splice(pls.indexOf(pl),1);w.ids=w.ids.filter(z=>z!==pl.id);if(!w.ids.length)w.on=false;upd();});
      $('#pnew',sh).onclick=()=>custSheet(false);
      const on=$('#pwon',sh);if(on)on.onchange=()=>{w.on=on.checked;if(w.on&&!w.ids.length)w.ids=pls.slice(0,Math.min(pls.length,prof().freq||3)).map(z=>z.id);upd();};
      $$('[data-wmv]',sh).forEach(x=>x.onclick=()=>{const i=+x.dataset.wmv,j=i+(+x.dataset.dir);[w.ids[i],w.ids[j]]=[w.ids[j],w.ids[i]];upd();});
      $$('[data-wrm]',sh).forEach(x=>x.onclick=()=>{w.ids.splice(+x.dataset.wrm,1);if(!w.ids.length)w.on=false;upd();});
      $$('[data-wadd]',sh).forEach(x=>x.onclick=()=>{if(w.ids.length>=7){toast('Höchstens 7 Trainings pro Woche.');return;}w.ids.push(x.dataset.wadd);upd();});
      sh.scrollTop=y;});};
  const upd=()=>{save();SESS=sessList();ensurePlan();renderHome();draw();};
  draw();
}
/* Dauer nur für heute ändern (Startkarte) */
function durSheet(sid){
  const cur=effProf(sid).dur,base=prof().dur;
  openSheet(`<h3>Wie viel Zeit hast du heute?</h3><div class="small" style="margin:4px 0 14px">Nur für heute. Mehr Zeit: mehr Übungen. Weniger Zeit: weniger Übungen und Runden.</div>
    <div class="segs">${durList().map(d=>`<button class="${d===cur?'on':''}" data-d="${d}">${d}</button>`).join('')}</div>
    <div class="small" style="margin-top:8px">Minuten. Dein Standard: ${base} Min.</div>
    ${cur!==base?`<button class="chip" id="dreset" style="margin-top:12px">Zurück auf ${base} Min</button>`:''}`,
   sh=>{$$('[data-d]',sh).forEach(x=>x.onclick=()=>{const d=+x.dataset.d;S.dayDur=d===base?null:{d:TODAY,sid,dur:d};save();closeSheet();renderHome();toast(d===base?'Wieder Standarddauer.':'Heute '+d+' Minuten.');});
    const r=$('#dreset',sh);if(r)r.onclick=()=>{S.dayDur=null;save();closeSheet();renderHome();};});
}

/* ---------------- Lauf-Player ---------------- */
function startRun(sid){
  sid=sid||'RUN';ensurePlan();const id=runIdOf(sid);const x=EX[id];const ph=x.phases;const cd=CARDIO[(SESS.find(s=>s.id===sid)||{}).ctype]||CARDIO.run;
  Object.assign(P,{on:true,run:true,sid,runId:id,cfig:cd,pi:0,t0:Date.now(),paused:false,timer:null,steps:[],i:0});
  $('#player').classList.add('on');document.body.style.overflow='hidden';wake(true);
  const total=ph.reduce((a,p)=>a+p[1],0);
  const draw=(left)=>{
    const p=ph[P.pi];
    shell(`<div class="rest"><div class="runphase ${p[2]}">${esc(p[0])}</div><div class="big" id="rv">${mmss(left)}</div>
      <div class="small" style="margin-top:6px">${esc(x.n)} · Phase ${P.pi+1}/${ph.length}</div>
      <div class="phaselist">${ph.map((q,j)=>`<i class="${q[2]} ${j<P.pi?'past':''} ${j===P.pi?'now':''}" style="flex:${q[1]}"></i>`).join('')}</div>
      <div style="width:100%;max-width:220px;margin-top:22px"><div class="fig" data-fig="${P.cfig.fig}" ${P.cfig.nodb?'data-nodb="1"':''} data-aspect="1.2" style="height:150px"></div></div></div>`,
     `<div class="restbtns"><button class="btn ghost" id="pz">${P.paused?'Weiter':'Pause'}</button><button class="btn ghost" id="sk" style="flex:0 0 auto;padding:0 14px">Nächste Phase</button><button class="btn pri" id="end" style="flex:0 0 auto;padding:0 16px">Fertig</button></div>`);
    $('#pz').onclick=()=>{P.paused=!P.paused;if(P.paused){stopTimer();P.left=+($('#rv').dataset.s||left);}else go(P.left);$('#pz').textContent=P.paused?'Weiter':'Pause';};
    $('#sk').onclick=()=>{stopTimer();advance();};
    $('#end').onclick=()=>{stopTimer();runEnd();};
    $('#plx').onclick=()=>{stopTimer();runEnd();};
  };
  const go=(sec)=>{draw(sec);let left=sec;const end=Date.now()+sec*1000;P.left=sec;
    P.timer=setInterval(()=>{const l=Math.max(0,Math.ceil((end-Date.now())/1000));if(l!==left){left=l;P.left=l;const rv=$('#rv');if(rv){rv.textContent=mmss(l);rv.dataset.s=l;}if(l<=3&&l>0)tick();}if(l<=0){stopTimer();advance();}},250);};
  const advance=()=>{P.pi++;if(P.pi>=ph.length){ding();setTimeout(()=>ding(),400);runEnd();return;}const p=ph[P.pi];if(p[2]==='hard'){ding();setTimeout(ding,350);}else ding();go(p[1]);};
  go(ph[0][1]);
}
function runEnd(){
  const mins=Math.max(1,Math.round((Date.now()-P.t0)/60000));const id=P.runId;
  shell(`<div class="summary"><div class="pl-meta" style="margin-top:10px"><span class="st">Ausdauer</span></div><h3>${esc(EX[id].n)}</h3>
    <div class="sumstats"><div><b>${mins}</b><span>${mins===1?'Minute':'Minuten'}</span></div><div><b>${P.pi>=EX[id].phases.length?'komplett':P.pi+'/'+EX[id].phases.length}</b><span>Phasen</span></div></div>
    <h2>Wie war's?</h2><div class="rrow"><div class="h"><div class="nm">${esc(EX[id].n)}</div><div class="thumbs"><button class="th up ${rateOf(id)===1?'on':''}" data-rate="1" data-id="${id}">${I.up}</button><button class="th down ${rateOf(id)===-1?'on':''}" data-rate="-1" data-id="${id}">${I.down}</button></div></div></div></div>`,
   `<div class="restbtns"><button class="btn ghost" id="nos" style="flex:0 0 auto;padding:0 14px;white-space:nowrap">Nicht zählen</button><button class="bigbtn good" id="fin">${I.check} Speichern</button></div>`);
  bindRate($('#player'),runEnd);
  $('#plx').onclick=()=>{P.run=false;closePlayer();};
  $('#nos').onclick=()=>{P.run=false;closePlayer();};
  const runOk=P.pi>=Math.ceil(EX[id].phases.length/2);
  $('#fin').onclick=()=>{if(runOk&&!doneWk()[P.sid])markDone(P.sid);S.sessions.push({d:TODAY,sid:P.sid,ex:id,min:mins,counted:runOk});const arr=LOG[id]||(LOG[id]=[]);arr.push({d:TODAY,v:mins+' Min'+(P.pi>=EX[id].phases.length?'':' (abgebrochen)')});save();P.run=false;closePlayer();if(runOk)celebrate();else toast('Gespeichert. Zählt ab der Hälfte der Phasen für die Woche.');};
}

/* ---------------- Navigation ---------------- */
let TAB='home';
function migrateRw(){if(S.migRw)return;S.doneAs=S.doneAs||{};S.extraAs=S.extraAs||{};
  for(const e of (S.sessions||[])){if(e.sid!=='CUST'||e.counted===false||!e.d)continue;const k=wkKey(parseYmd(e.d));const info={n:custLabel(e.groups),g:(e.groups||[]).slice(),own:true};
    if(e.replace&&(S.done[k]||{})[e.replace]===e.d&&!isMP(e.replace)){(S.doneAs[k]=S.doneAs[k]||{})[e.replace]=(S.doneAs[k][e.replace])||info;}
    else if(!e.replace&&((S.extra||{})[k]||0)>((S.extraAs[k]||[]).length))(S.extraAs[k]=S.extraAs[k]||[]).push(info);}
  S.migRw=1;save();}
function renderAll(){TODAY=ymd(NOW());WK=wkKey(NOW());try{migrateRw();freezeGoals();if(SESS&&SESS.length)snapGoal();if(keepBadges())save();}catch(e){}
  if(TAB==='home')renderHome();else if(TAB==='lib')renderLib();else if(TAB==='prog')renderProg();else renderKnow();}
function setTab(t){TAB=t;$$('.view').forEach(v=>{v.classList.toggle('on',v.id==='v-'+t);if(v.id!=='v-'+t){$$('[data-fig]',v).forEach(el=>FIG.unmount(el));v.innerHTML='';}});$$('.tab').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));$('#scroller').scrollTop=0;renderAll();}
/* ---------------- Konto ---------------- */
const EYE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
function pwField(id,ph,ac){return `<div class="pw"><input id="${id}" type="password" autocomplete="${ac}" placeholder="${ph}" autocapitalize="none" spellcheck="false"><button type="button" class="eye" data-eye="${id}" aria-label="Passwort zeigen">${EYE}</button></div>`;}

/* ---------------- Als App installieren ---------------- */
const isStandalone=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;}catch(e){return false;}};
const platformOf=()=>{const u=navigator.userAgent||'';if(/iphone|ipad|ipod/i.test(u)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))return 'ios';if(/android/i.test(u))return 'android';return 'other';};
let BIP=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();BIP=e;});
try{if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');}catch(e){}
const SHARE_I='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7.5 7.5L12 3l4.5 4.5"/><path d="M6 11H5a1 1 0 00-1 1v8a1 1 0 001 1h14a1 1 0 001-1v-8a1 1 0 00-1-1h-1"/></svg>';
const PLUS_I='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>';
function installCard(){if(isStandalone())return '';return `<button class="instb" id="instb"><span class="ic">${PLUS_I}</span><span class="tx"><b>Als App installieren</b><span>Eigenes Icon, Vollbild, ohne Browserleiste</span></span><span class="ar">›</span></button>`;}
function phoneAnim(p){
  const home=`<div class="ph-home">${Array.from({length:11}).map(()=>'<i></i>').join('')}<i class="new"><img src="icon-192.png" alt=""><em>Training</em></i></div>`;
  if(p==='ios')return `<div class="phone ios"><div class="ph-scr"><div class="ph-url">kilianamrehn.github.io</div><div class="ph-page"><b>Training</b><span></span><span></span><span></span></div>
    <div class="ph-bar"><i></i><i></i><i class="tap">${SHARE_I}</i><i></i><i></i></div>
    <div class="ph-sheet"><div>Kopieren</div><div>Zur Leseliste</div><div class="hi">Zum Home-Bildschirm ${PLUS_I}</div><div>Drucken</div></div>${home}</div></div>`;
  return `<div class="phone and"><div class="ph-scr"><div class="ph-url">kilianamrehn.github.io<i class="tap dots">⋮</i></div><div class="ph-page"><b>Training</b><span></span><span></span><span></span></div>
    <div class="ph-menu"><div>Neuer Tab</div><div>Lesezeichen</div><div class="hi">App installieren</div><div>Teilen</div></div>${home}</div></div>`;}
function showInstall(){
  let p=platformOf();if(p==='other')p='ios';
  const draw=()=>{const steps=p==='ios'
      ?['Öffne die Seite in <b>Safari</b> (in Chrome geht es auch über das Teilen-Symbol oben).','Tippe unten auf <b>Teilen</b>, das Quadrat mit dem Pfeil nach oben.','Wähle <b>Zum Home-Bildschirm</b>, ganz nach unten scrollen, falls nötig.','Tippe oben rechts auf <b>Hinzufügen</b>. Fertig, das Icon liegt auf dem Home-Bildschirm.']
      :['Öffne die Seite in <b>Chrome</b>.','Tippe oben rechts auf die <b>drei Punkte</b>.','Wähle <b>App installieren</b> (manchmal heißt es „Zum Startbildschirm hinzufügen“).','Bestätige mit <b>Installieren</b>. Fertig, das Icon liegt auf dem Startbildschirm.'];
    openSheet(`<h3>Als App installieren</h3><div class="small" style="margin:4px 0 12px">Die App ist eine Internetseite. Legst du sie auf den Home-Bildschirm, startet sie danach wie eine echte App: eigenes Icon, Vollbild, ohne Adressleiste. Deine Daten bleiben in deinem Konto.</div>
      <div class="seg instseg"><button data-pl="ios" class="${p==='ios'?'on':''}">iPhone</button><button data-pl="android" class="${p==='android'?'on':''}">Android</button></div>
      ${p==='android'&&BIP?'<button class="bigbtn" id="nativeinst" style="margin:12px 0">Jetzt installieren</button>':''}
      ${phoneAnim(p)}
      <ol class="inststeps">${steps.map(t=>`<li>${t}</li>`).join('')}</ol>
      <div class="small">Danach öffnest du die App immer über das Icon, nicht mehr über den Browser.</div>`,
      sh=>{$$('[data-pl]',sh).forEach(b=>b.onclick=()=>{p=b.dataset.pl;draw();});
        const n=$('#nativeinst',sh);if(n)n.onclick=async()=>{try{BIP.prompt();await BIP.userChoice;BIP=null;closeSheet();}catch(e){}};});};
  draw();
}
function showLogin(fromSettings){
  let mode='in';
  const el=$('#login');el.classList.add('on');
  const T={in:['Willkommen','Mit einem Konto sind deine Trainings auf jedem Gerät da. Schon dabei? Dann melde dich an.','Anmelden'],
    up:['Registrieren','Such dir einen Namen und ein Passwort aus. Deine Trainingsdaten liegen dann in deinem Konto und sind auf jedem Gerät da.','Konto erstellen'],
    fg:['Passwort vergessen','Gib deinen Namen oder deine E-Mail ein. Du bekommst eine Mail mit einem Link, über den du ein neues Passwort setzt.','Mail schicken']};
  const draw=(msg,keep,ok)=>{const v=id=>keep&&$('#'+id,el)?$('#'+id,el).value:'';const nv=v('lgn'),ev=v('lge');
    el.innerHTML=`<div class="lg"><div class="date">Training</div><h1>${T[mode][0]}</h1>
    <p class="small" style="margin:8px 0 18px">${T[mode][1]}</p>
    <input id="lgn" autocomplete="username" placeholder="${mode==='up'?'Name':'Name oder E-Mail'}" autocapitalize="none" spellcheck="false" value="${esc(nv)}">
    ${mode==='up'?`<input id="lge" type="email" inputmode="email" autocomplete="email" placeholder="E-Mail (optional)" autocapitalize="none" spellcheck="false" value="${esc(ev)}"><div class="eqhint" style="padding:0 4px 10px;margin-top:-4px">Nur für „Passwort vergessen“. Ohne E-Mail lässt sich ein vergessenes Passwort nicht zurücksetzen.</div>`:''}
    ${mode!=='fg'?pwField('lgp','Passwort (mind. 6 Zeichen)',mode==='in'?'current-password':'new-password'):''}
    ${mode==='up'?pwField('lgp2','Passwort wiederholen','new-password'):''}
    ${msg?`<div class="lgerr${ok?' ok':''}">${esc(msg)}</div>`:''}
    <button class="bigbtn" id="lgo">${T[mode][2]}</button>
    ${mode==='in'?'<button class="lglink" id="lgf">Passwort vergessen?</button>':''}
    ${mode==='in'?'<button class="bigbtn sec" id="lgs">Neu hier? Konto erstellen</button>':'<button class="lglink" id="lgs">Zurück zur Anmeldung</button>'}
    ${fromSettings?'<button class="lglink" id="lgx">Abbrechen</button>':''}${installCard()}</div>`;
    $$('[data-eye]',el).forEach(b=>b.onclick=()=>{const inp=$('#'+b.dataset.eye,el);const show=inp.type==='password';$$('.pw input',el).forEach(i=>i.type=show?'text':'password');$$('.eye',el).forEach(e=>e.classList.toggle('on',show));});
    $('#lgs',el).onclick=()=>{mode=mode==='in'?'up':'in';draw('',true);};
    const f=$('#lgf',el);if(f)f.onclick=()=>{mode='fg';draw('',true);};
    const ib=$('#instb',el);if(ib)ib.onclick=showInstall;
    const x=$('#lgx',el);if(x)x.onclick=()=>el.classList.remove('on');
    const isMail=t=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t),isName=t=>/^[a-zA-Z0-9äöüÄÖÜß._ -]{2,24}$/.test(t);
    $('#lgo',el).onclick=async()=>{const n=$('#lgn',el).value.trim(),pw=mode!=='fg'?$('#lgp',el).value:'',em=mode==='up'?$('#lge',el).value.trim():'';
      if(mode==='up'){if(!isName(n))return draw('Name: 2 bis 24 Zeichen, Buchstaben, Zahlen, Leerzeichen, Punkt oder Strich.',true);
        if(em&&!isMail(em))return draw('Die E-Mail sieht nicht gültig aus.',true);}
      else if(!(isName(n)||isMail(n)))return draw('Bitte Name oder E-Mail eingeben.',true);
      if(mode!=='fg'&&pw.length<6)return draw('Passwort: mindestens 6 Zeichen.',true);
      if(mode==='up'&&pw!==$('#lgp2',el).value)return draw('Die beiden Passwörter stimmen nicht überein.',true);
      $('#lgo',el).disabled=true;$('#lgo',el).textContent='Moment …';
      try{if(mode==='in')await CLOUD.signIn(n,pw);
        else if(mode==='up')await CLOUD.signUp(n,em,pw);
        else{await CLOUD.reset(n);mode='in';draw('Mail ist unterwegs. Schau auch im Spam-Ordner nach. Danach hier mit dem neuen Passwort anmelden.',true,true);}}
      catch(e){draw(CLOUD.err(e),true);}};
  };
  draw();
}
async function afterAuth(user){
  const el=$('#login');
  if(!user){showLogin(false);return;}
  el.classList.remove('on');
  let remote=null;try{remote=await CLOUD.pull();}catch(e){toast('Sync gerade nicht erreichbar, lokal weiter.');}
  const owner=sget('owner',null);
  if(remote&&remote.v5){
    // Konto hat Daten: übernehmen, außer dieses Gerät hat neuere Daten desselben Kontos
    const localNewer=owner===user.uid&&sget('stamp',0)>(remote.stamp||0);
    if(!localNewer){localStorage.setItem(LSK+'v5',remote.v5);localStorage.setItem(LSK+'history',remote.history||'{}');localStorage.setItem(LSK+'log',remote.log||'{}');sset('stamp',remote.stamp||Date.now());}
  }else if(owner&&owner!==user.uid){
    // Gerät gehört einem anderen Konto: leer starten
    ['v5','history','log','stamp','mode'].forEach(k=>localStorage.removeItem(LSK+k));
  }
  sset('owner',user.uid);sset('localOnly',false);
  loadLocal();boot();
  if(!(remote&&remote.v5))cloudPush();
}
let BOOTED=false;
function boot(){
  if(!S.profile){showWizard(false);return;}
  SESS=sessList();
  if(BOOTED){renderAll();return;}BOOTED=true;
  ensurePlan();setTab('home');setTimeout(liveOffer,400);
}
/* ---------------- Einstieg / Plan einstellen ---------------- */
function showWizard(edit){
  const hadData=Object.keys(LOG||{}).length>0||Object.keys(HISTORY||{}).length>0;
  const W=JSON.parse(JSON.stringify(S.profile||(hadData?KILIANPROF:DEFPROF)));
  let step=edit?0:-1,more=false;const el=$('#login');el.classList.add('on');
  const ORDER=()=>['where',...((W.where||'home')==='gym'?[]:['eq']),'train','plan'];const COMMON=['db','bar','loop','band','kb','bench','chair','dips'];
  if(edit)more=Object.keys(W.eq||{}).some(k=>!COMMON.includes(k)&&(Array.isArray(W.eq[k])?W.eq[k].length>0:typeof W.eq[k]==='number'?W.eq[k]>0:!!W.eq[k]));
  const opt=(k,v,label,cur)=>`<button class="opt ${cur===v?'on':''}" data-k="${k}" data-v="${v}">${label}</button>`;
  const draw=()=>{
    let h='';const O=ORDER();const cur=step<0?'intro':O[Math.min(step,O.length-1)];const stepLbl=`Schritt ${step+1} von ${O.length}`;const cx=edit?'<button class="lglink" id="wx">Abbrechen</button>':'';
    if(cur==='intro'){h=`<div class="date">Willkommen${window.CLOUD&&CLOUD.name?', '+esc(CLOUD.name):''}</div><h1>Kurz einrichten</h1>
      <p class="lead">Ein paar kurze Fragen, dann steht dein Plan. Jede Übung ist animiert und hat ein Video. Was dir nicht gefällt, wählst du mit Daumen runter ab.</p>
      <button class="bigbtn" id="wn">Los geht's</button>`;}
    else if(cur==='where'){h=`<div class="date">${stepLbl}</div><h1>Wo trainierst du?</h1><div class="opts g3">${[['home','Zuhause'],['gym','Im Studio'],['both','Beides']].map(([v,l])=>opt('where',v,l,W.where||'home')).join('')}</div>
      <p class="lead" style="margin-top:14px">${(W.where||'home')==='gym'?'Die üblichen Studio-Geräte sind vorausgewählt. Ändern kannst du das später in den Einstellungen.':(W.where==='both'?'Bei Beides wählst du auf der Startseite, wo du heute trainierst.':'Als Nächstes sagst du, was du zu Hause hast.')}</p>
      <button class="bigbtn" id="wn">Weiter</button>${cx}`;}
    else if(cur==='eq'){h=`<div class="date">${stepLbl}</div><h1>Was hast du zu Hause?</h1><p class="lead">Tippe an, was du nutzen kannst. Ohne alles geht es auch, dann mit Körpergewicht.</p>
      ${EQUIP.map(([g,items])=>[g,items.filter(it=>more||COMMON.includes(it[0]))]).filter(([,items])=>items.length).map(([g,items])=>`${more?`<h2>${esc(g)}</h2>`:''}<div class="eqgrid">${items.map(([k,l,sub,ch])=>{const on=(k==='db'||k==='kb')?(W.eq[k]||[]).length>0:k==='bb'?(W.eq.bb||0)>0:!!W.eq[k];
        return `<div class="eq ${on?'on':''}"><button class="eqb" data-eq="${k}"><b>${esc(l)}</b>${sub?`<span>${esc(sub)}</span>`:''}<i>${I.check}</i></button>
        ${ch&&on?`<div class="eqch">${k==='bb'?ch.map(w=>`<button class="${W.eq.bb===w?'on':''}" data-bb="${w}">${w} kg</button>`).join(''):ch.map(w=>`<button class="${(W.eq[k]||[]).includes(w)?'on':''}" data-w="${k}:${w}">${fmtKg(w)}</button>`).join('')}</div>${k!=='bb'?'<div class="eqhint">kg pro Stück. Verstellbare Hanteln: alle einstellbaren Gewichte antippen.</div>':''}`:''}</div>`;}).join('')}</div>`).join('')}
      <button class="lglink" id="wmore">${more?'Weniger anzeigen':'Mehr Ausrüstung'}</button>
      <button class="bigbtn" id="wn">Weiter</button><button class="lglink" id="wb">Zurück</button>${cx}`;}
    else if(cur==='train'){const gymOnly=(W.where||'home')==='gym';if((W.where||'home')!=='home'&&!W.gym)W.gym={eq:JSON.parse(JSON.stringify(GYM_EQ_DEF)),dur:60};h=`<div class="date">${stepLbl}</div><h1>Wie willst du trainieren?</h1>
      <h2>Krafttrainings pro Woche</h2><div class="opts g4">${[1,2,3,4,5,6,7].map(v=>opt('freq',v,v+'×',W.freq)).join('')}</div>
      <h2>Zeit pro Training${W.where==='both'?' zu Hause':''}</h2><div class="opts g3">${gymOnly?[30,45,60,75,90].map(v=>opt('gdur',v,v+' Min',W.gym.dur||60)).join(''):[10,15,20,30,45,60].map(v=>opt('dur',v,v+' Min',W.dur)).join('')}</div>
      ${W.where==='both'?`<h2>Zeit pro Training im Studio</h2><div class="opts g3">${[30,45,60,75,90].map(v=>opt('gdur',v,v+' Min',W.gym.dur||60)).join('')}</div>`:''}
      <p class="small" style="margin-top:10px">${W.freq<=3?'Bis 3× pro Woche trainierst du jedes Mal den ganzen Körper.':'Ab 4× pro Woche wechseln sich Ober- und Unterkörper ab, so hat jede Muskelgruppe mindestens einen Tag Pause.'+(W.freq===5||W.freq===7?' Einer der Tage ist ein leichter Rumpf- und Mobilitätstag.':'')}</p>
      <h2>Ausdauer</h2><div class="opts g2">${[['run','Laufen'],['rope','Seilspringen'],['walk','Zügig gehen'],['none','Keine']].map(([v,l])=>opt('cardio',v,l,W.cardio)).join('')}</div>
      ${W.cardio!=='none'?`<h2>Ausdauer pro Woche</h2><div class="opts">${[1,2].map(v=>opt('cardioN',v,v+'×',W.cardioN)).join('')}</div>`:''}
      <h2>Erfahrung mit Krafttraining</h2><div class="opts">${[['ein','Einsteiger'],['fort','Fortgeschritten']].map(([v,l])=>opt('level',v,l,W.level)).join('')}</div>
      <p class="small" style="margin-top:8px">Unsicher? Nimm Einsteiger. Gesteigert wird automatisch.</p>
      <button class="bigbtn" id="wn">Weiter</button><button class="lglink" id="wb">Zurück</button>${cx}`;}
    else{const gy=(W.where||'home')==='gym';const c=cfgOf(gy?{...W,dur:(W.gym&&W.gym.dur)||60,isGym:true}:W);const n=W.freq;h=`<div class="date">${stepLbl}</div><h1>Dein Plan</h1>
      <div class="plansum"><div><b>${n}×</b><span>pro Woche</span></div><div><b>${c.stations}</b><span>Übungen</span></div><div><b>${c.rounds}</b><span>Runden</span></div><div><b>${gy?((W.gym&&W.gym.dur)||60):W.dur}</b><span>Minuten</span></div></div>${W.where==='both'?(()=>{const gd=(W.gym&&W.gym.dur)||60;const g=cfgOf({...W,dur:gd,isGym:true});return `<p class="small" style="margin:-4px 0 12px">Werte für zu Hause. Im Studio: ${g.stations}&nbsp;Übungen, ${g.rounds}&nbsp;Sätze je Übung, ${gd}&nbsp;Minuten.</p>`;})():''}
      <p class="lead">${W.cardio!=='none'?`Dazu ${W.cardioN}× ${CARDIO[W.cardio].label} pro Woche. `:''}${n<=3?'Jedes Training trainiert Brust, Rücken, Beine und Rumpf.':'Oberkörper- und Unterkörpertage wechseln sich ab, die Startseite schlägt nie zweimal hintereinander dieselben Muskeln vor.'} Die Übungen wechseln alle vier Wochen, tauschen kannst du jederzeit.</p>
      <p class="small">Ein Hinweis: Das hier ist eine Übungssammlung, kein persönliches Training. Bei Schmerzen oder Beschwerden lass dich von einer Fachperson beraten.</p>
      <button class="bigbtn" id="wn">${edit?'Speichern':'Plan erstellen'}</button><button class="lglink" id="wb">Zurück</button>${cx}`;}
    el.innerHTML=`<div class="lg wiz">${h}</div>`;el.scrollTop=0;
    const wn=$('#wn',el);if(wn)wn.onclick=()=>{if(step<ORDER().length-1){step++;draw();}else finish();};
    const wm=$('#wmore',el);if(wm)wm.onclick=()=>{more=!more;const y=el.scrollTop;draw();el.scrollTop=y;};
    const wb=$('#wb',el);if(wb)wb.onclick=()=>{step--;draw();};
    const wx=$('#wx',el);if(wx)wx.onclick=()=>{el.classList.remove('on');setTimeout(openSettings,250);};
    $$('[data-eq]',el).forEach(b=>b.onclick=()=>{const k=b.dataset.eq;
      if(k==='db')W.eq.db=(W.eq.db||[]).length?[]:[5,10];else if(k==='kb')W.eq.kb=(W.eq.kb||[]).length?[]:[12];else if(k==='bb')W.eq.bb=W.eq.bb?0:60;else W.eq[k]=!W.eq[k];const y=el.scrollTop;draw();el.scrollTop=y;});
    $$('[data-w]',el).forEach(b=>b.onclick=()=>{const [k,w]=b.dataset.w.split(':');const v=+w;const a=W.eq[k]||[];W.eq[k]=a.includes(v)?a.filter(x=>x!==v):a.concat(v).sort((x,y)=>x-y);const y=el.scrollTop;draw();el.scrollTop=y;});
    $$('[data-bb]',el).forEach(b=>b.onclick=()=>{W.eq.bb=+b.dataset.bb;const y=el.scrollTop;draw();el.scrollTop=y;});
    $$('[data-k]',el).forEach(b=>b.onclick=()=>{const k=b.dataset.k;let v=b.dataset.v;if(!isNaN(+v))v=+v;if(k==='gdur'){W.gym=W.gym||{eq:JSON.parse(JSON.stringify(GYM_EQ_DEF))};W.gym.dur=v;draw();return;}W[k]=v;if(k==='cardio'&&v==='rope')W.eq.rope=true;draw();});
  };
  const finish=()=>{const first=!S.profile;if((W.where||'home')!=='home'&&!W.gym)W.gym={eq:JSON.parse(JSON.stringify(GYM_EQ_DEF)),dur:60};if(W.where==='gym')S.loc='gym';else if(W.where!=='both')S.loc='home';S.profile=W;if(first){S.epoch=ymd(monday(NOW()));S.plan=null;}
    SESS=sessList();if(!first){const w=doneWk();let lost=0;for(const k of Object.keys(w))if(!SESS.some(x=>x.id===k)){const run=isRun(k);const inf=doneInfo(k);const nm=inf?inf.n:sessName(k);const dd=w[k];delete w[k];if(S.doneAs&&S.doneAs[WK])delete S.doneAs[WK][k];if(run)continue;lost++;S.extraAs=S.extraAs||{};(S.extraAs[WK]=S.extraAs[WK]||[]).push({n:nm,d:dd,ex:inf&&inf.ex,own:!!(inf&&inf.own)});}if(lost){S.extra=S.extra||{};S.extra[WK]=extraWk()+lost;HISTORY[WK]=weekCount();}}if(first)newPlan(curBlock());S.week=null;ensurePlan();save();el.classList.remove('on');
    if(!BOOTED){BOOTED=true;setTab('home');}else renderAll();toast(first?'Dein Plan steht.':'Plan angepasst.');};
  draw();
}
function init(){
  $('#tabs').innerHTML=`<div class="in">${[['home','Heute',I.home],['lib','Übungen',I.list],['prog','Fortschritt',I.chart],['know','Wissen',I.book]].map(([k,l,ic])=>`<button class="tab ${k===TAB?'on':''}" data-tab="${k}">${ic}${l}</button>`).join('')}</div>`;
  $$('.tab').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
  $('#sheetbg').onclick=closeSheet;
  const go=()=>{if(window.CLOUD&&CLOUD.enabled)CLOUD.onAuth(afterAuth);else boot();};
  if(window.CLOUD_CONFIG&&window.CLOUD_CONFIG.apiKey&&!window.CLOUD){
    let done=false;const fire=()=>{if(done)return;done=true;go();};
    window.addEventListener('cloud-ready',fire);setTimeout(()=>{if(!done){toast('Sync nicht erreichbar, lokal weiter.');fire();}},7000);
  }else go();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!P.on){const t=ymd(NOW());if(t!==TODAY)renderAll();}});
}
window.addEventListener('DOMContentLoaded',init);
window.__T={showInstall:()=>showInstall(),showLogin:f=>showLogin(f),showWizard:e=>showWizard(e),liveOffer:()=>liveOffer(),gymSheet:()=>gymSheet(),setLoc:l=>setLoc(l),plansSheet:()=>plansSheet(),freeSwapSheet:(sl)=>freeSwapSheet(sl),noteSheet:id=>noteSheet(id),doLater:()=>doLater(),canLater:()=>canLater(),logSheet:sid=>logSheet(sid),sessSheet:sid=>sessSheet(sid),buildCustom:(g,d,s)=>buildCustom(g,d,s||0),custSheet:r=>custSheet(r),durSheet:sid=>durSheet(sid),effProf:sid=>effProf(sid),renderHome:()=>renderHome(),renderStep:()=>renderStep(),openSettings:()=>openSettings(),closeSheet:()=>closeSheet(),exDetail:id=>exDetail(id),estMin,S:()=>S,P,LOG:()=>LOG,HISTORY:()=>HISTORY,startSession,startRun,setTab,ensurePlan,SESS:()=>SESS,cfgOf,prefill,suggestion,sessEx,setProfile:p=>{S.profile=p;SESS=sessList();S.plan=null;S.week=null;ensurePlan();},setDay:d=>{TODAY=d;}};
})();

// iOS 26: nach dem Schliessen der Tastatur bleibt der Viewport verschoben, deshalb zuruecksetzen
document.addEventListener('focusout',()=>setTimeout(()=>{if(!document.activeElement||!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))window.scrollTo(0,0);},60));
