'use strict';
/* Motor de análise de lançamentos repetidos (sem tela; também roda no Node para testes).
   Compara só lançamentos do mesmo tipo e valor exato; a data, o texto, a forma de pagamento,
   a categoria e o intervalo entre os registros dão uma pontuação de 0 a 100:
   alta (>=85 e registrados com minutos de diferença), média (>=62), baixa (>=45).
   Nada é apagado aqui: a tela pede a decisão da pessoa. */
(function(root){
const STOP=new Set(['compra','aprovada','aprovado','pix','de','da','do','das','dos','em','no','na','nos','nas','pagamento','cartao','credito','debito','enviado','recebido','para','por','a','o','e','com','via','pagou','voce','realizado','efetuado']);
const RANK={baixa:1,media:2,alta:3};
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
const toks=s=>norm(s).split(' ').filter(t=>t.length>=2&&!STOP.has(t)&&!/^\d+$/.test(t));
/* Semelhança entre dois textos: null = os dois vazios, -1 = só um vazio, 0..1 caso contrário. */
function sim(a,b){
  const A=toks(a),B=toks(b);
  if(!A.length&&!B.length)return null;
  if(!A.length||!B.length)return -1;
  const sa=new Set(A),sb=new Set(B);let inter=0;sa.forEach(t=>{if(sb.has(t))inter++});
  const j=inter/(sa.size+sb.size-inter),na=A.join(' '),nb=B.join(' ');
  const contain=(na.length>=4&&nb.includes(na))||(nb.length>=4&&na.includes(nb));
  return contain?Math.max(j,.9):j;
}
const dayNum=d=>Math.round(Date.parse(d+'T12:00:00')/864e5);
const days=(a,b)=>dayNum(a)-dayNum(b);
const known=p=>(p&&p!=='Não informado')?p:'';
const OTHER=/^other-/;

function scorePair(a,b){
  if(a.type!==b.type||a.amount!==b.amount)return null;
  const dd=Math.abs(days(a.date,b.date));
  if(!(dd<=3))return null;
  let s=[40,28,14,5][dd];
  const sm=sim(a.description,b.description);
  s+=sm===null?10:sm===-1?8:Math.round(sm*30);
  const pa=known(a.payment),pb=known(b.payment);
  if(pa&&pb)s+=pa===pb?8:-15;
  if(a.category&&a.category===b.category)s+=7;
  const gap=Math.abs((a.created||0)-(b.created||0));
  const near=gap<=10*60*1000;
  if(gap<=2*60*1000)s+=15;else if(near)s+=8;
  s=Math.max(0,Math.min(100,s));
  let level=s>=85?'alta':s>=62?'media':s>=45?'baixa':null;
  if(level==='alta'&&!near)level='media';      // "alta" só quando foram registrados quase juntos
  const exact=dd===0&&gap<=2*60*1000;
  if(exact&&!(sm>=0&&sm<.2)){level='alta';s=Math.max(s,90)}   // mesmo valor, mesmo dia, mesma hora
  return level?{score:s,level,days:dd,gap,exact}:null;
}
const pairKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
const asSet=x=>x instanceof Set?x:new Set(x||[]);

/* Qualidade de um lançamento: ajuda a escolher qual manter. */
function quality(e){
  return (e.description?3:0)+(e.item?2:0)+(e.place?1:0)+(e.category&&!OTHER.test(e.category)?3:0)+(known(e.payment)?1:0);
}
function bestOf(list){
  return list.slice().sort((a,b)=>quality(b)-quality(a)||(a.created||0)-(b.created||0))[0];
}

/* Agrupa lançamentos repetidos. opts: {ignore:Set de "idA|idB", min:'alta'|'media'|'baixa'} */
function findGroups(entries,opts){
  opts=opts||{};const ignore=asSet(opts.ignore),min=RANK[opts.min||'media'];
  const buckets={};
  for(const e of entries){if(e.amount>0)(buckets[e.type+'|'+e.amount]=buckets[e.type+'|'+e.amount]||[]).push(e)}
  const groups=[];
  for(const k in buckets){
    const list=buckets[k];if(list.length<2)continue;
    const parent=new Map(list.map(e=>[e.id,e.id]));
    const find=x=>{while(parent.get(x)!==x){parent.set(x,parent.get(parent.get(x)));x=parent.get(x)}return x};
    const edges=[];
    for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
      if(ignore.has(pairKey(list[i].id,list[j].id)))continue;
      const r=scorePair(list[i],list[j]);
      if(r&&RANK[r.level]>=min){edges.push({a:list[i].id,b:list[j].id,...r});parent.set(find(list[i].id),find(list[j].id))}
    }
    const by={};
    for(const ed of edges)(by[find(ed.a)]=by[find(ed.a)]||[]).push(ed);
    for(const root in by){
      const eds=by[root],ids=new Set();eds.forEach(x=>{ids.add(x.a);ids.add(x.b)});
      const members=list.filter(e=>ids.has(e.id)).sort((a,b)=>a.date.localeCompare(b.date)||(a.created||0)-(b.created||0));
      const top=eds.reduce((m,x)=>x.score>m.score?x:m,eds[0]);
      const lvl=eds.reduce((m,x)=>RANK[x.level]>RANK[m]?x.level:m,'baixa');
      groups.push({type:members[0].type,amount:members[0].amount,members,score:top.score,level:lvl,keep:bestOf(members).id,exact:eds.every(x=>x.exact)});
    }
  }
  groups.sort((a,b)=>RANK[b.level]-RANK[a.level]||b.score-a.score||b.amount-a.amount);
  return groups;
}

/* Saída e entrada de mesmo valor perto uma da outra: pode ser transferência entre contas da própria pessoa. */
function findTransfers(entries,opts){
  opts=opts||{};const ignore=asSet(opts.ignore);
  const losses=entries.filter(e=>e.type==='loss'&&e.amount>0),gains=entries.filter(e=>e.type==='gain'&&e.amount>0);
  const okPay=p=>!p||p==='Não informado'||p==='Pix'||p==='Transferência'||p==='Outro';
  const cand=[];
  for(const l of losses)for(const g of gains){
    if(l.amount!==g.amount||ignore.has(pairKey(l.id,g.id)))continue;
    const dd=Math.abs(days(l.date,g.date));if(dd>1)continue;
    if(!okPay(l.payment)||!okPay(g.payment))continue;
    let s=dd===0?40:25;
    if(known(l.payment)||known(g.payment))s+=15;
    const gap=Math.abs((l.created||0)-(g.created||0));
    s+=gap<=10*60*1000?25:gap<=60*60*1000?10:0;
    const sm=sim(l.description,g.description);if(sm!==null&&sm>=.5)s+=10;
    s=Math.min(100,s);
    const level=s>=70?'alta':s>=50?'media':null;
    if(level)cand.push({loss:l,gain:g,score:s,level});
  }
  cand.sort((a,b)=>b.score-a.score);
  const used=new Set(),out=[];
  for(const c of cand){if(used.has(c.loss.id)||used.has(c.gain.id))continue;used.add(c.loss.id);used.add(c.gain.id);out.push(c)}
  return out;
}

/* Notificações na fila: parecem repetir um lançamento que já existe, ou outra notificação da mesma compra
   (por exemplo, o banco e a Google Carteira avisando o mesmo gasto)? */
const WALLETS=['com.google.android.apps.walletnfcrel','com.samsung.android.spay'];
function localDay(ts){const d=new Date(ts||Date.now());const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())}
/* "Termômetro": 1 = só o mesmo valor, 2 = + mesmo dia, 3 = + horário/texto parecidos, 4 = praticamente igual. */
const HEAT=['','Mesmo valor','Mesmo valor e dia','Valor, dia e horário','Quase certo'];
function heatEntry(pseudo,e){
  const dd=Math.abs(days(pseudo.date,e.date));if(dd>7)return 0;
  let h=1;if(dd===0)h=2;
  const gap=Math.abs((pseudo.created||0)-(e.created||0)),sm=sim(pseudo.description,e.description);
  if(dd===0&&(gap<=30*60*1000||(sm!==null&&sm>=.5)))h=3;
  if(dd===0&&gap<=10*60*1000&&!(sm>=0&&sm<.5))h=4;
  return h;
}
function flagPending(pending,entries,opts){
  opts=opts||{};const ignore=asSet(opts.ignore),flags={};
  const idx={};for(const e of entries)(idx[e.type+'|'+e.amount]=idx[e.type+'|'+e.amount]||[]).push(e);
  const pr=p=>WALLETS.includes(p.pkg)?1:0;       // bancos têm prioridade sobre carteiras
  for(const p of pending){
    const pseudo={id:p.id,type:p.type,amount:p.amount,date:localDay(p.ts),description:p.desc,payment:p.payment,category:'',created:p.ts};
    let best=null;
    for(const e of idx[p.type+'|'+p.amount]||[]){
      if(ignore.has(pairKey(p.id,e.id)))continue;
      const h=heatEntry(pseudo,e);
      if(h&&(!best||h>best.heat))best={kind:'entry',heat:h,entry:e};
    }
    for(const q of pending){
      if(q.id===p.id||q.type!==p.type||q.amount!==p.amount)continue;
      const dt=Math.abs(q.ts-p.ts);if(dt>24*3600*1000||ignore.has(pairKey(p.id,q.id)))continue;
      // só a notificação "perdedora" (a mais nova; banco antes de carteira) leva o aviso
      const keepQ=pr(q)<pr(p)||(pr(q)===pr(p)&&(q.ts<p.ts||(q.ts===p.ts&&q.id<p.id)));
      if(!keepQ)continue;
      const h=dt<=15*60*1000?4:dt<=60*60*1000?3:localDay(q.ts)===localDay(p.ts)?2:1;
      if(!best||h>best.heat)best={kind:'pending',heat:h,other:q};
    }
    if(best){best.label=HEAT[best.heat];best.level=best.heat>=4?'alta':best.heat>=3?'media':'baixa';flags[p.id]=best}
  }
  return flags;
}

const api={HEAT,sim,norm,scorePair,findGroups,findTransfers,flagPending,quality,bestOf,pairKey,RANK};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DupCore=api;
})(typeof window!=='undefined'?window:globalThis);
