'use strict';
/* Telas Início e Relatórios no desenho de blocos: Controle diário (4 indicadores + lançamentos do dia
   com gráfico), comparação com o período anterior, anéis 3D, evolução por dia e ganhos por fonte. */
(function(){
PATHS.coins='<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>';
PATHS.layers='<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/><path d="m3 17.5 9 5 9-5"/>';
PATHS.bars='<path d="M5 21V11M12 21V4M19 21v-7"/>';
const GREENS=['#22c55e','#4ade80','#16a34a','#86efac','#10b981','#34d399'];
const GOLD=['#f5b301','#fbbf24','#d97706','#fcd34d','#b45309'];
const CATC=['#f5b301','#a855f7','#38bdf8','#ef4444','#22c55e','#f97316'];
const WD=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const cname=id=>data.categories.find(c=>c.id===id)?.name||'Outros';
const sgn=v=>(v<0?'-':'')+money(Math.abs(v));
const pc=v=>v.toFixed(1).replace('.',',')+'%';
const d2=d=>d.slice(8,10)+'/'+d.slice(5,7);
const sums=(es,type)=>{const m=new Map();for(const x of es)if(x.type===type)m.set(x.category,(m.get(x.category)||0)+x.amount);return [...m].sort((a,b)=>b[1]-a[1])};

/* ---------- gráficos ---------- */
function niceTicks(max){
  if(max<=0)return{step:500,n:3};
  const raw=max/3,p=Math.pow(10,Math.floor(Math.log10(raw)));
  const step=[1,2,2.5,5,10].map(m=>m*p).find(s=>s>=raw)||raw;
  return{step:Math.max(1,Math.round(step)),n:3};
}
function smooth(pts,base){
  if(!pts.length)return '';
  if(pts.length===1)return `M${pts[0][0]} ${pts[0][1]}`;
  let d=`M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for(let i=0;i<pts.length-1;i++){
    const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;
    const c1y=Math.min(base,p1[1]+(p2[1]-p0[1])/6),c2y=Math.min(base,p2[1]-(p3[1]-p1[1])/6);
    d+=` C${(p1[0]+(p2[0]-p0[0])/6).toFixed(1)} ${c1y.toFixed(1)} ${(p2[0]-(p3[0]-p1[0])/6).toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}
let gid=0;
/* series: [{key,color}], axis: 'left' | 'right' */
function lineChart(days,series,{W,H,axis,fs}){
  const id='lc'+(++gid);
  const max=Math.max(0,...days.flatMap(d=>series.map(s=>d[s.key]))),{step,n}=niceTicks(max),top=step*n;
  const padL=axis==='left'?46:14,padR=axis==='right'?44:22,T=10,B=20,pw=W-padL-padR,ph=H-T-B,base=T+ph;
  const X=i=>days.length<2?padL+pw/2:padL+i*pw/(days.length-1),Y=v=>base-v/top*ph;
  let g='';
  for(let k=0;k<=n;k++){
    const y=Y(k*step),lab=money(k*step);
    g+=`<line x1="${padL}" x2="${W-padR}" y1="${y}" y2="${y}" stroke="rgba(150,160,190,.22)"/>`+
       (axis==='left'?`<text x="${padL-6}" y="${y+3}" text-anchor="end">${lab}</text>`:`<text x="${W-padR+6}" y="${y+3}">${lab}</text>`);
  }
  const cnt=Math.min(6,days.length),ix=new Set();
  for(let k=0;k<cnt;k++)ix.add(cnt<2?0:Math.round(k*(days.length-1)/(cnt-1)));
  const xl=[...ix].map(i=>`<text x="${X(i).toFixed(1)}" y="${H-5}" text-anchor="middle">${d2(days[i].date)}</text>`).join('');
  let defs='',body='';
  series.forEach((s,si)=>{
    const pts=days.map((d,i)=>[X(i),Y(d[s.key])]);
    const line=smooth(pts,base),gr=`${id}g${si}`;
    defs+=`<linearGradient id="${gr}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".45"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`;
    if(pts.length>1)body+=`<path d="${line} L${pts[pts.length-1][0].toFixed(1)} ${base} L${pts[0][0].toFixed(1)} ${base} Z" fill="url(#${gr})"/>`;
    body+=`<path d="${line}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 3px ${s.color})"/>`;
    if(pts.length<=40)pts.forEach((p,i)=>{if(days[i][s.key]>0||pts.length<=12)body+=`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="${s.color}" stroke="#fff" stroke-opacity=".85" stroke-width="1"/>`});
  });
  return `<svg class="mk-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico por dia" style="font-size:${fs}px"><defs>${defs}</defs>${g}${xl}${body}</svg>`;
}

/* anéis 3D */
function ringSvg(rings){
  const id='rg'+(++gid);let defs='',body='';
  rings.forEach((rg,ri)=>{
    const C=2*Math.PI*rg.r,total=rg.items.reduce((a,x)=>a+x.v,0);
    body+=`<circle cx="60" cy="60" r="${rg.r}" fill="none" stroke="rgba(0,0,0,.55)" stroke-width="${rg.w+3}"/><circle cx="60" cy="60" r="${rg.r}" fill="none" stroke="rgba(130,140,170,.22)" stroke-width="${rg.w}"/>`;
    if(!total)return;
    let off=0;const gap=rg.items.length>1?2.4:0;
    rg.items.forEach((x,i)=>{
      const len=Math.max(.1,x.v/total*C-gap),gi=`${id}-${ri}-${i}`;
      defs+=`<linearGradient id="${gi}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${x.c}"/><stop offset=".55" stop-color="${x.c}" stop-opacity=".85"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>`;
      const a=`stroke-dasharray="${len} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"`;
      body+=`<circle cx="60" cy="60" r="${rg.r}" fill="none" stroke="url(#${gi})" stroke-width="${rg.w}" ${a}/>`+
        `<circle cx="60" cy="60" r="${rg.r+rg.w*.32}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="${Math.max(1.4,rg.w*.14)}" ${a}/>`+
        `<circle cx="60" cy="60" r="${rg.r-rg.w*.36}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="${Math.max(1.2,rg.w*.12)}" ${a}/>`;
      off+=x.v/total*C;
    });
  });
  return `<svg viewBox="0 0 120 120" class="mk-ring" role="img" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
}

/* ---------- blocos ---------- */
function kp(tone,icon,label,value,sub,extra=''){
  return `<div class="mk-kpi ${tone}"><span class="mk-ki">${ic(icon)}</span><span class="mk-kt"><small>${label}</small><strong${value.length>10?' class="long"':''}>${value}</strong><em>${sub}</em></span>${extra}</div>`;
}
const PT={'Hoje':'de hoje','Semana':'da semana','Mês':'do mês','Ano':'do ano','Período':'do período'};
function controle(es){
  const days=GastosDia.dayList(es);
  if(!days.length||!es.length)return card('calendar','Controle diário',empty('Nenhum lançamento neste período.'),'',false,'orange');
  const tl=days.reduce((a,d)=>a+d.loss,0),tg=days.reduce((a,d)=>a+d.gain,0);
  const avg=Math.round(tl/days.length),worst=days.reduce((m,d)=>d.loss>m.loss?d:m,days[0]);
  const free=days.filter(d=>d.loss===0).length,net=Math.round((tg-tl)/days.length);
  const dl=d=>{const x=new Date(d+'T12:00:00');return WD[x.getDay()]+' '+d.slice(8,10)+'/'+d.slice(5,7)};
  const k=`<div class="mk-kpis">${kp('orange','coins','Gasto médio por dia',money(avg),`em ${days.length} dia(s)`)}${kp('purple','up','Dia mais caro',money(worst.loss),worst.loss?'dia '+d2(worst.date):'—')}${kp('green','calendar','Dias sem gastos',String(free),`de ${days.length}`,`<span class="mk-ok">${ic('check')}</span>`)}${kp('blue','wallet','Saldo médio por dia',sgn(net),net>=0?'(sobrando)':'(faltando)')}</div>`;
  const rows=days.slice().reverse().map(d=>{const s=d.gain-d.loss;
    return `<li><i class="${s<0?'neg':'pos'}"></i><span>${dl(d.date)}</span><b class="${s<0?'loss':s>0?'gain':''}">${s>0?'+':''}${sgn(s)}</b></li>`}).join('');
  const net2=tg-tl;
  const panel=`<div class="mk-panel"><div class="mk-ph"><span class="mk-pi">${ic('bars')}</span><strong>Lançamentos diários ${PT[period]||'do período'}</strong><small>Total no período: <b class="${net2<0?'loss':'gain'}">${sgn(net2)}</b></small></div>
    <div class="mk-pb"><ul class="mk-days">${rows}</ul>${lineChart(days,[{key:'loss',color:'#f59e0b'}],{W:200,H:128,axis:'right',fs:8.5})}</div></div>`;
  return card('calendar','Controle diário',k+panel,'',false,'orange');
}
function comparacao(){
  const R=GastosComparar.ranges(),S=GastosComparar.stats();
  const [bs,be]=bounds();
  const cur=R?R.cur:[bs,be<=today()?be:today()],prev=R?R.prev:null;
  const a=S?S.a:{gain:0,loss:0,net:0},b=S?S.b:{gain:0,loss:0,net:0};
  const rg=r=>r?`${d2(r[0])} – ${d2(r[1])}`:'—';
  const col=(t,x)=>`<div class="mk-cc"><small>${t}</small><ul><li>Ganhos<b class="gain">${money(x.gain)}</b></li><li>Gastos<b class="loss">${money(x.loss)}</b></li><li>Saldo<b class="${x.net<0?'loss':'gain'}">${sgn(x.net)}</b></li></ul></div>`;
  let v=0;if(b.loss)v=(a.loss-b.loss)/b.loss*100;else if(a.loss)v=100;
  const up=v>0,cls=v===0?'':up?'bad':'good';
  const badge=`<div class="mk-var ${cls}"><span>${ic(up||v===0?'up':'down')}</span><small>Variação de gastos</small><strong>${v>0?'+':''}${pc(v)}</strong></div>`;
  return card('layers','Comparação com o período anterior',`<div class="mk-cmp">${col(`Período atual (${rg(cur)})`,a)}<div class="mk-vr"></div>${col(`Período anterior (${rg(prev)})`,b)}${badge}</div>`,'',false,'blue');
}
function rings(es){
  const g=sums(es,'gain'),l=sums(es,'loss'),tg=g.reduce((a,x)=>a+x[1],0),tl=l.reduce((a,x)=>a+x[1],0);
  const lossIds=data.categories.filter(c=>c.type==='loss').map(c=>c.id);
  const gi=g.map(([id,v],i)=>({v,c:GREENS[i%GREENS.length]}));
  const li=l.map(([id,v],i)=>({id,v,c:CATC[i%CATC.length]}));
  const net=tg-tl,lc=li[0]?li[0].c:'#f59e0b';
  const left=(tg||tl)?`<div class="mk-rl"><div class="mk-rb">${ringSvg([{r:52,w:12,items:gi},{r:36,w:11,items:l.map(([id,v],i)=>({v,c:GOLD[i%GOLD.length]}))}])}<div class="mk-c"><small>Saldo</small><strong class="${net<0?'loss':'gain'}">${sgn(net)}</strong></div></div>
    <div class="mk-lg"><div><i style="background:#22c55e"></i><span>Ganhos</span><b class="gain">${money(tg)}</b></div><div><i style="background:#f59e0b"></i><span>Gastos</span><b class="loss">${money(tl)}</b></div><div class="tot"><span>Total</span><b>${money(tl)}</b></div></div></div>`:empty('Sem lançamentos.');
  const right=tl?`<div class="mk-rl"><div class="mk-rb">${ringSvg([{r:42,w:25,items:li}])}<div class="mk-c"><small>Total</small><strong>${money(tl)}</strong></div></div>
    <div class="mk-lg">${l.slice(0,4).map(([id,v],i)=>`<div class="cat"><i style="background:${li[i].c}"></i><span>${esc(cname(id))}</span><b class="loss">${money(v)}</b><em>${pc(v/tl*100)}</em></div>`).join('')}</div></div>`:empty('Sem gastos.');
  return `<div class="mk-two">${card('layers','Ganhos e gastos',left,'',false,'green')}${card('tag','Gastos por categoria',right,'',false,'purple')}</div>`;
}
function evolucao(es){
  const days=GastosDia.dayList(es);
  if(!days.length||!es.length)return '';
  return card('bars','Evolução por dia',lineChart(days,[{key:'gain',color:'#22c55e'},{key:'loss',color:'#f59e0b'}],{W:340,H:150,axis:'left',fs:10})+`<div class="mk-leg"><span><i style="background:#22c55e"></i>Ganhos</span><span><i style="background:#f59e0b"></i>Gastos</span></div>`,'',false,'blue');
}
function fontes(es){
  const g=sums(es,'gain');
  if(!g.length)return card('layers','Ganhos por fonte',empty('Nenhum ganho neste período.'),'',false,'green');
  const mx=g[0][1];
  return card('layers','Ganhos por fonte',g.map(([id,v])=>`<div class="mk-src"><div><span>${esc(cname(id))}</span><b class="gain">${money(v)}</b></div><div class="mk-bar"><i style="width:${(v/mx*100).toFixed(1)}%"></i></div></div>`).join(''),'',false,'green');
}
const exportBtns=()=>`<div class="mk-exp"><button type="button" class="orange" data-act="export" data-v="pdf">${ic('file')}PDF</button><button type="button" class="green" data-act="export" data-v="xlsx">${ic('table')}Excel</button></div>`;
const blocks=es=>controle(es)+comparacao()+rings(es)+evolucao(es)+fontes(es);


/* ---- Início em pastas coloridas ---- */
const FOLDER='M24 0H78C96 0 100 8 104 14C110 24 116 26 126 26H146A24 24 0 0 1 170 50V136A24 24 0 0 1 146 160H24A24 24 0 0 1 0 136V24A24 24 0 0 1 24 0Z';
function folder(color,icon,value,label,sub){
  return `<div class="fd" style="--fc:${color}"><svg viewBox="0 0 170 160" preserveAspectRatio="none" aria-hidden="true"><path d="${FOLDER}" fill="${color}"/><path d="${FOLDER}" fill="url(#fdg)" /></svg><span class="fd-ic">${ic(icon)}</span><strong${value.length>11?' class="long"':''}>${value}</strong><small>${label}</small><em>${sub}</em></div>`;
}
const TOP='M28 0H196C214 0 218 8 224 14C230 24 238 26 250 26H332A28 28 0 0 1 360 54V60H0V28A28 28 0 0 1 28 0Z';
function stack(es){
  const r=es.slice().sort(byRecent).slice(0,4);
  const rows=r.map(x=>{const g=x.type==='gain';
    return `<div class="fs-row"><span class="fd-ic">${ic(g?'up':'down')}</span><span class="fs-t"><strong>${esc(x.description||catName(x))}</strong><small>${esc(br(x.date))} · ${esc(x.payment||'')}</small></span><b>${g?'+':'−'} ${money(x.amount)}</b></div>`}).join('')||'<p class="fs-empty">Nenhum lançamento neste período.</p>';
  const top=c=>`<svg viewBox="0 0 360 60" preserveAspectRatio="none" aria-hidden="true"><path d="${TOP}" fill="${c}"/></svg>`;
  return `<section class="fs"><div class="fs-l l1">${top('#ff7f5c')}</div><div class="fs-l l2">${top('#9be15d')}</div><div class="fs-front"><div class="fs-tab">${top('#dcf15a')}<h2>Últimos lançamentos</h2><button type="button" class="link" data-act="goto" data-v="Extrato">Ver todos</button></div><div class="fs-body">${rows}</div></div></section>`;
}

/* ---- pilha de pastas: toque numa pasta para trazê-la para a frente ---- */
const DK=['#ff7f5c','#9be15d','#dcf15a','#2bbbc0','#b88cff','#ffb347'];
let deckParts=[],deckKey='';
function toPart(html){
  if(!html)return null;
  const t=document.createElement('template');t.innerHTML=html.trim();
  const c=t.content.querySelector('.card');if(!c)return null;
  const h=c.querySelector('h2');
  let ti=h?h.textContent.trim().replace(/^Conferência de /,''):'';ti=ti.charAt(0).toUpperCase()+ti.slice(1);
  return{title:ti,link:(c.querySelector('.card-head .link')||{outerHTML:''}).outerHTML,body:(c.querySelector('.card-body')||{innerHTML:''}).innerHTML,n:c.querySelectorAll('.row').length};
}
function deckHTML(){
  const on=Math.max(0,deckParts.findIndex(p=>p.title===deckKey));
  return `<section class="deck">${deckParts.map((p,i)=>{const c=DK[i%DK.length];
    return `<div class="dk-f${i===on?' on':''}" style="--fc:${c}"><button type="button" class="dk-tab" data-act="deckOpen" data-v="${i}" aria-expanded="${i===on}"><svg viewBox="0 0 360 60" preserveAspectRatio="none" aria-hidden="true"><path d="${TOP}" fill="${c}"/></svg><span class="dk-t">${esc(p.title)}</span><span class="dk-s">${p.n?p.n+(p.n===1?' item':' itens'):''}</span></button><div class="dk-body">${p.link?`<div class="dk-lk">${p.link}</div>`:''}${p.body}</div></div>`}).join('')}</section>`;
}
Object.assign(acts,{deckOpen:el=>{const p=deckParts[Number(el.dataset.v)];if(!p)return;deckKey=p.title;const d=document.querySelector('.deck');if(d)d.outerHTML=deckHTML()}});
function deck(auto,bills){
  const urgent=GastosLembretes.assistCard();
  deckParts=[auto,bills,GastosLembretes.recurringCard(),GastosOrc.card(),GastosParcelas.card(),GastosContas.homeCard()].map(toPart).filter(Boolean);
  if(!deckParts.some(p=>p.title===deckKey)){const pend=/\(\d+\)/.test(deckParts[0]?deckParts[0].title:'');deckKey=(pend||!urgent?deckParts[0]:deckParts[1]||deckParts[0]).title}
  return deckHTML();
}
PAGES['Relatórios']=()=>`<div class="mk">${blocks(entries())}${exportBtns()}</div>`;
function autoCard(C){
  const ib=C.inboxCard?C.inboxCard():'';
  if(ib)return ib;
  return card('bell','Conferência de lançamentos automáticos','<p class="text">Nada para conferir agora. Os gastos e ganhos lidos das notificações do banco aparecem aqui para você confirmar.</p><div class="stack"><button type="button" class="btn block" data-act="notifScan">Revisar notificações perdidas</button></div>','',false,'purple');
}
const insert=()=>`<div class="mk-two mk-ins"><section class="card t-orange"><div class="card-head"><h2>${ic('down')}Inserir gastos</h2></div><div class="card-body"><p class="hint">Dinheiro que saiu</p><button type="button" class="btn primary block" data-act="newLoss">${ic('plus')}Novo gasto</button></div></section><section class="card t-green"><div class="card-head"><h2>${ic('up')}Inserir ganhos</h2></div><div class="card-body"><p class="hint">Dinheiro que entrou</p><button type="button" class="btn primary block" data-act="newGain">${ic('plus')}Novo ganho</button></div></section></div>`;
Object.assign(acts,{
  newLoss:()=>{entryDialog();draft.type='loss';draft.category='';draft.item='';entryForm()},
  newGain:()=>{entryDialog();draft.type='gain';draft.category='';draft.item='';entryForm()}
});
PAGES['Início']=()=>{
  const es=entries(),C=window.GastosCore||{},t=totals(es),all=totals(data.entries.filter(x=>x.date<=today()));
  const n=ty=>es.filter(x=>x.type===ty).length;
  const k=`<div class="fd-grid"><svg width="0" height="0" aria-hidden="true"><defs><linearGradient id="fdg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".06"/></linearGradient></defs></svg>${folder('#9be15d','up',money(t.gain),'Ganhos',n('gain')+' no período')}${folder('#ff7f5c','down',money(t.loss),'Gastos',n('loss')+' no período')}${folder('#2bbbc0','wallet',sgn(t.net),'Saldo do período',t.net>=0?'Positivo':'Negativo')}${folder('#dcf15a','dollar',sgn(data.opening+all.net),'Disponível hoje','Com saldo inicial')}</div>`;
  const recents=es.slice().sort(byRecent).slice(0,5);
  return `<div class="mk">${insert()}${C.dupCard?C.dupCard():''}${deck(autoCard(C),GastosLembretes.billsCard())}${k}${stack(es)}</div>`;
};

/* cabeçalho com intervalo de datas e menu "Entradas" */
const sb=subtitle;
subtitle=function(){
  if(page==='Início'||page==='Relatórios'){const [s,e]=bounds();return s===e?br(s):`${br(s)} a ${br(e)}`}
  return sb();
};
const rd=render;
render=function(){
  rd.apply(this,arguments);
  const p=document.querySelector('#main .page-head p');
  if(p&&(page==='Início'||page==='Relatórios'))p.innerHTML=ic('calendar')+'<span>'+esc(subtitle())+'</span>';
  const b=document.querySelector('#nav [data-v="Extrato"]');
  if(b)b.innerHTML=ic('coins')+'<span>Entradas</span>';
};
})();
