'use strict';
/* Painel (primeira página): layout compacto em blocos, com anéis 3D de ganhos/gastos,
   medidores do dia, comparação em colunas e as contas a pagar logo no alto. */
(function(){
const GREENS=['#22c55e','#4ade80','#16a34a','#86efac','#10b981','#34d399','#059669','#15803d'];
const cname=id=>data.categories.find(c=>c.id===id)?.name||'Categoria arquivada';
const sums=(es,type)=>{const m=new Map();for(const x of es)if(x.type===type)m.set(x.category,(m.get(x.category)||0)+x.amount);return [...m].sort((a,b)=>b[1]-a[1])};
const sgn=(v)=>(v<0?'− ':'')+money(Math.abs(v));

/* Anel 3D: trilho escuro, segmentos com brilho e sombra. */
let uidn=0;
function ringSvg(rings){
  const id='rg'+(++uidn);let defs='',body='';
  rings.forEach((rg,ri)=>{
    const C=2*Math.PI*rg.r,total=rg.items.reduce((a,x)=>a+x.v,0);
    body+=`<circle cx="60" cy="60" r="${rg.r}" fill="none" stroke="rgba(127,127,127,.22)" stroke-width="${rg.w}"/>`;
    if(!total)return;
    let off=0;const gap=rg.items.length>1?2.2:0;
    rg.items.forEach((x,i)=>{
      const len=Math.max(.1,x.v/total*C-gap),gid=`${id}-${ri}-${i}`;
      defs+=`<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${x.c}" stop-opacity="1"/><stop offset="1" stop-color="${x.c}" stop-opacity=".62"/></linearGradient>`;
      body+=`<circle cx="60" cy="60" r="${rg.r}" fill="none" stroke="url(#${gid})" stroke-width="${rg.w}" stroke-linecap="butt" stroke-dasharray="${len} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`+
            `<circle cx="60" cy="60" r="${rg.r+rg.w*.28}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="${Math.max(1.2,rg.w*.16)}" stroke-dasharray="${len} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`;
      off+=x.v/total*C;
    });
  });
  return `<svg viewBox="0 0 120 120" class="pn-ring" role="img" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
}
function emptyBox(t){return `<p class="pn-empty">${t}</p>`}

/* ---- blocos ---- */
function kpis(es){
  const t=totals(es),all=totals(data.entries.filter(x=>x.date<=today())),n=ty=>es.filter(x=>x.type===ty).length;
  const k=(tone,icon,label,val,sub)=>`<div class="pn-kpi ${tone}"><span class="pn-ki">${ic(icon)}</span><span class="pn-kt"><small>${label}</small><strong>${val}</strong><em>${sub}</em></span></div>`;
  return `<div class="pn-kpis">${k('green','up','Ganhos',money(t.gain),n('gain')+' no período')}${k('orange','down','Gastos',money(t.loss),n('loss')+' no período')}${k('blue','wallet','Saldo do período',sgn(t.net),t.net>=0?'Positivo':'Negativo')}${k('purple','dollar','Disponível hoje',sgn(data.opening+all.net),'Com o saldo inicial')}</div>`;
}
function ringsRow(es){
  const g=sums(es,'gain'),l=sums(es,'loss'),tg=g.reduce((a,x)=>a+x[1],0),tl=l.reduce((a,x)=>a+x[1],0);
  const lossIds=data.categories.filter(c=>c.type==='loss').map(c=>c.id);
  const gi=g.map(([id,v],i)=>({id,v,c:GREENS[i%GREENS.length]}));
  const li=l.map(([id,v],i)=>({id,v,c:expenseColors[(lossIds.indexOf(id)<0?i:lossIds.indexOf(id))%expenseColors.length]}));
  const net=tg-tl;
  const left=(tg||tl)?`<div class="pn-ringbox">${ringSvg([{r:50,w:11,items:gi},{r:33,w:11,items:li}])}<div class="pn-center"><small>Saldo</small><strong class="${net<0?'loss':'gain'}">${sgn(net)}</strong></div></div>
    <div class="pn-leg"><div><i style="background:#22c55e"></i>Ganhos<strong class="gain">${money(tg)}</strong></div><div><i style="background:#f59e0b"></i>Gastos<strong class="loss">${money(tl)}</strong></div></div>`:emptyBox('Sem lançamentos no período.');
  const top=l.slice(0,3);
  const right=tl?`<div class="pn-ringbox">${ringSvg([{r:42,w:17,items:li}])}<div class="pn-center"><small>Total</small><strong>${money(tl)}</strong></div></div>
    <div class="pn-leg">${top.map(([id,v],i)=>`<div><i style="background:${li[i].c}"></i>${esc(cname(id))}<strong>${Math.round(v/tl*100)}%</strong></div>`).join('')}</div>`:emptyBox('Sem gastos no período.');
  return `<div class="pn-two"><section class="card t-green"><div class="card-head"><h2>${ic('pie')}Ganhos e gastos</h2></div><div class="card-body">${left}</div></section><section class="card t-purple"><div class="card-head"><h2>${ic('tag')}Gastos por categoria</h2></div><div class="card-body">${right}</div></section></div>`;
}
function gauge(label,value,frac,color){
  const R=44,L=Math.PI*R,f=Math.max(0,Math.min(1,frac));
  return `<div class="gauge"><svg viewBox="0 0 120 70" aria-hidden="true"><path d="M16 60 A44 44 0 0 1 104 60" fill="none" stroke="rgba(127,127,127,.25)" stroke-width="11" stroke-linecap="round"/><path d="M16 60 A44 44 0 0 1 104 60" fill="none" stroke="${color}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(L*f).toFixed(1)} ${L.toFixed(1)}"/></svg><span class="gauge-l">${label}</span><strong class="gauge-v" style="color:${color}">${value}</strong></div>`;
}
function last30(){
  const out=[],now=new Date();
  for(let i=29;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i,12);out.push({key:localDate(d),label:pad(d.getDate())+'/'+pad(d.getMonth()+1),gain:0,loss:0})}
  const idx=new Map(out.map(b=>[b.key,b]));
  for(const x of data.entries){const b=idx.get(x.date);if(b)b[x.type]+=x.amount}
  return out;
}
function dayCard(es){
  const days=GastosDia.dayList(es);
  const b=last30(),t=b[b.length-1],tg=b.reduce((a,x)=>a+x.gain,0),tl=b.reduce((a,x)=>a+x.loss,0);
  if(!es.length&&!tg&&!tl)return '';
  let gauges='';
  if(days.length&&es.length){
    const L=days.reduce((a,d)=>a+d.loss,0),G=days.reduce((a,d)=>a+d.gain,0),n=days.length,al=Math.round(L/n),ag=Math.round(G/n),net=ag-al,mx=Math.max(1,...days.map(d=>Math.max(d.loss,d.gain)));
    gauges=`<div class="gauges">${gauge('Ganho/dia',money(ag),ag/mx,'#22c55e')}${gauge('Gasto/dia',money(al),al/mx,'#f97316')}${gauge('Saldo/dia',sgn(net),Math.abs(net)/mx,net<0?'#ef4444':'#38bdf8')}</div>`;
  }
  const max=Math.max(1,...b.flatMap(x=>[x.gain,x.loss])),W=340,H=120,L0=6,T=8,Bm=18,pw=W-L0-6,ph=H-T-Bm;
  const X=i=>L0+i*pw/(b.length-1),Y=v=>T+ph-v/max*ph;
  const line=k=>b.map((x,i)=>`${i?'L':'M'}${X(i).toFixed(1)} ${Y(x[k]).toFixed(1)}`).join(' ');
  const area=k=>`${line(k)} L${X(b.length-1)} ${T+ph} L${X(0)} ${T+ph} Z`;
  const xl=b.map((x,i)=>i%7===0||i===b.length-1?`<text x="${X(i)}" y="${H-4}" text-anchor="${i===0?'start':i===b.length-1?'end':'middle'}">${x.label}</text>`:'').join('');
  const box=(tt,g,l)=>`<div class="pn-mini"><small>${tt}</small><strong class="gain">+ ${money(g)}</strong><strong class="loss">− ${money(l)}</strong></div>`;
  const chart=(tg||tl)?`<div class="pn-minis">${box('Hoje',t.gain,t.loss)}${box('30 dias',tg,tl)}</div><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ganhos e gastos dos últimos 30 dias"><line x1="${L0}" x2="${W-6}" y1="${T+ph}" y2="${T+ph}" stroke="rgba(127,127,127,.4)"/>${xl}<path d="${area('loss')}" fill="#f97316" opacity=".16"/><path d="${area('gain')}" fill="#22c55e" opacity=".16"/><path d="${line('gain')}" fill="none" stroke="#22c55e" stroke-width="2.4"/><path d="${line('loss')}" fill="none" stroke="#f97316" stroke-width="2.4"/></svg>`:'';
  return card('calendar','Dia a dia',gauges+chart,`<button type="button" class="link" data-act="goto" data-v="Relatórios">Relatórios${ic('chevron')}</button>`,false,'orange');
}
function compareStrip(){
  const s=GastosComparar.stats();if(!s)return '';
  const col=(t,c,p,kind,cls)=>`<div class="pn-cmpc"><small>${t}</small><strong class="${cls||''}">${sgn(c)}</strong>${t==='Saldo'?(c===p?'<span class="cmp-d">=</span>':`<span class="cmp-d" style="color:${c>p?'#22c55e':'#ef4444'}">${c>p?'▲':'▼'} ${money(Math.abs(c-p))}</span>`):GastosComparar.delta(Math.abs(c),Math.abs(p),kind)}<em>antes ${money(Math.abs(p))}</em></div>`;
  return card('chart','Comparação',`<p class="hint" style="margin:0 0 6px">Com ${esc(s.R.label)}</p><div class="pn-cmp">${col('Ganhos',s.a.gain,s.b.gain,'gain','gain')}${col('Gastos',s.a.loss,s.b.loss,'loss','loss')}${col('Saldo',s.a.net,s.b.net,'gain',s.a.net<0?'loss':'gain')}</div>`,`<button type="button" class="link" data-act="goto" data-v="Relatórios">Detalhes${ic('chevron')}</button>`,false,'blue');
}
function recents(es){
  const r=es.slice().sort(byRecent).slice(0,5);
  return card('list','Últimos lançamentos',entryList(r),`<button type="button" class="link" data-act="goto" data-v="Extrato">Ver todos${ic('chevron')}</button>`,true,'blue');
}
PAGES['Início']=()=>{
  const es=entries(),C=window.GastosCore||{};
  const parts=[
    C.inboxCard?C.inboxCard():'',C.dupCard?C.dupCard():'',
    kpis(es),
    GastosLembretes.assistCard(),GastosLembretes.recurringCard(),
    ringsRow(es),
    dayCard(es),
    compareStrip(),
    GastosOrc.card(),GastosParcelas.card(),GastosContas.homeCard(),
    recents(es)
  ];
  return `<div class="pn">${parts.join('')}</div>`;
};
})();
