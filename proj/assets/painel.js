'use strict';
/* Painel: rosca única com ganhos e gastos, média do dia e gráfico dos últimos 30 dias. */
(function(){
const GREENS=['#22c55e','#16a34a','#4ade80','#15803d','#86efac','#10b981','#34d399','#059669'];
const arc=(cx,cy,r,w,items,total,track)=>{
  const C=2*Math.PI*r;let off=0;
  const bg=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${track}" stroke-width="${w}"/>`;
  if(!total)return bg;
  const gap=items.length>1?3:0;
  return bg+items.map(x=>{const len=Math.max(0,x.v/total*C-gap),s=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${x.c}" stroke-width="${w}" stroke-dasharray="${len} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 ${cx} ${cy})"/>`;off+=x.v/total*C;return s}).join('');
};
function sums(es,type){
  const m=new Map();for(const x of es)if(x.type===type)m.set(x.category,(m.get(x.category)||0)+x.amount);
  return [...m].sort((a,b)=>b[1]-a[1]);
}
const cname=id=>data.categories.find(c=>c.id===id)?.name||'Categoria arquivada';
function ringCard(es){
  const g=sums(es,'gain'),l=sums(es,'loss'),tg=g.reduce((a,x)=>a+x[1],0),tl=l.reduce((a,x)=>a+x[1],0);
  if(!tg&&!tl)return card('pie','Ganhos e gastos',empty('Nenhum lançamento neste período.'),'',false,'green');
  const lossIds=data.categories.filter(c=>c.type==='loss').map(c=>c.id);
  const gi=g.map(([id,v],i)=>({id,v,c:GREENS[i%GREENS.length]}));
  const li=l.map(([id,v],i)=>({id,v,c:expenseColors[(lossIds.indexOf(id)<0?i:lossIds.indexOf(id))%expenseColors.length]}));
  const net=tg-tl,track='rgba(127,127,127,.22)';
  const svg=`<svg viewBox="0 0 240 240" role="img" aria-label="Ganhos (anel de fora) e gastos (anel de dentro)">${arc(120,120,102,22,gi,tg,track)}${arc(120,120,68,22,li,tl,track)}</svg>`;
  const legend=(title,cls,total,items)=>items.length?`<h3 class="${cls}" style="margin:14px 0 4px">${title} · ${money(total)}</h3>`+items.map(x=>`<div class="row" style="min-height:40px;padding:0"><span class="legend-swatch" style="background:${x.c}"></span><span class="row-main"><strong style="font-size:var(--fs-sm)">${esc(cname(x.id))}</strong></span><span class="row-end"><span>${Math.round(x.v/total*100)}%</span> <strong class="${cls}">${money(x.v)}</strong></span></div>`).join(''):'';
  const body=`<div class="donut"><div style="position:relative">${svg}</div><div class="donut-center"><span>Saldo</span><strong class="${net<0?'loss':'gain'}">${net<0?'− ':''}${money(Math.abs(net))}</strong></div></div>
    <p class="hint" style="text-align:center;margin:6px 0 0">Anel de fora: ganhos · anel de dentro: gastos</p>${legend('Ganhos','gain',tg,gi)}${legend('Gastos','loss',tl,li)}`;
  return card('pie','Ganhos e gastos',body,'',false,'green');
}
/* Medidor em meia-lua (como o do ColorDrive). */
function gauge(label,value,frac,color){
  const R=44,L=Math.PI*R,f=Math.max(0,Math.min(1,frac));
  return `<div class="gauge"><svg viewBox="0 0 120 70" aria-hidden="true"><path d="M16 60 A44 44 0 0 1 104 60" fill="none" stroke="rgba(127,127,127,.25)" stroke-width="10" stroke-linecap="round"/><path d="M16 60 A44 44 0 0 1 104 60" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(L*f).toFixed(1)} ${L.toFixed(1)}"/></svg><span class="gauge-l">${label}</span><strong class="gauge-v" style="color:${color}">${value}</strong></div>`;
}
function averageCard(es){
  const days=GastosDia.dayList(es);if(!days.length||!es.length)return '';
  const tl=days.reduce((a,d)=>a+d.loss,0),tg=days.reduce((a,d)=>a+d.gain,0),n=days.length;
  const al=Math.round(tl/n),ag=Math.round(tg/n),net=ag-al,mx=Math.max(1,...days.map(d=>Math.max(d.loss,d.gain)));
  return card('dollar','Média do dia',`<p class="hint" style="padding:10px 16px 0">Média dos ${n} dia(s) do período</p><div class="gauges">${gauge('Ganho por dia',money(ag),ag/mx,'#22c55e')}${gauge('Gasto por dia',money(al),al/mx,'#f97316')}${gauge('Saldo por dia',(net<0?'− ':'')+money(Math.abs(net)),Math.abs(net)/mx,net<0?'#ef4444':'#38bdf8')}</div>`,'',false,'blue');
}
function last30(){
  const out=[],now=new Date();
  for(let i=29;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i,12);out.push({key:localDate(d),label:pad(d.getDate())+'/'+pad(d.getMonth()+1),gain:0,loss:0})}
  const idx=new Map(out.map(b=>[b.key,b]));
  for(const x of data.entries){const b=idx.get(x.date);if(b)b[x.type]+=x.amount}
  return out;
}
function thirtyCard(){
  const b=last30(),t=b[b.length-1],tg=b.reduce((a,x)=>a+x.gain,0),tl=b.reduce((a,x)=>a+x.loss,0);
  if(!tg&&!tl)return '';
  const max=Math.max(1,...b.flatMap(x=>[x.gain,x.loss])),W=340,H=150,L=8,T=10,Bm=22,pw=W-L-8,ph=H-T-Bm;
  const X=i=>L+i*pw/(b.length-1),Y=v=>T+ph-v/max*ph;
  const line=k=>b.map((x,i)=>`${i?'L':'M'}${X(i).toFixed(1)} ${Y(x[k]).toFixed(1)}`).join(' ');
  const area=k=>`${line(k)} L${X(b.length-1)} ${T+ph} L${X(0)} ${T+ph} Z`;
  const xl=b.map((x,i)=>i%7===0||i===b.length-1?`<text x="${X(i)}" y="${H-6}" text-anchor="${i===0?'start':i===b.length-1?'end':'middle'}">${x.label}</text>`:'').join('');
  const box=(t,g,l)=>`<div class="mini"><span>${t}</span><strong class="gain">+ ${money(g)}</strong><strong class="loss">− ${money(l)}</strong></div>`;
  const body=`<div class="minis">${box('Hoje',t.gain,t.loss)}${box('Últimos 30 dias',tg,tl)}</div><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ganhos e gastos dos últimos 30 dias"><line x1="${L}" x2="${W-8}" y1="${T+ph}" y2="${T+ph}" stroke="rgba(127,127,127,.4)"/>${xl}<path d="${area('loss')}" fill="#f97316" opacity=".14"/><path d="${area('gain')}" fill="#22c55e" opacity=".14"/><path d="${line('gain')}" fill="none" stroke="#22c55e" stroke-width="2.5"/><path d="${line('loss')}" fill="none" stroke="#f97316" stroke-width="2.5"/></svg><div class="chart-legend"><span><i style="background:#22c55e"></i>Ganhos</span><span><i style="background:#f97316"></i>Gastos</span></div>`;
  return card('chart','Ganhos e gastos · 30 dias',body,'',false,'orange');
}
/* Painel: depois dos quatro quadros, entram rosca, média do dia e 30 dias. */
const prev=PAGES['Início'];
PAGES['Início']=()=>{
  const html=prev(),es=entries();
  const k=html.indexOf('class="kpis"'),end='</span></div></div>';
  const at=k<0?-1:html.indexOf(end,k);
  const extra=GastosLembretes.assistCard()+GastosLembretes.recurringCard()+GastosComparar.miniCard()+GastosParcelas.card()+GastosOrc.card()+GastosContas.homeCard()+ringCard(es)+averageCard(es)+thirtyCard();
  return at<0?html+extra:html.slice(0,at+end.length)+extra+html.slice(at+end.length);
};
const prevRel=PAGES['Relatórios'];
PAGES['Relatórios']=()=>{const h=prevRel(),at=h.indexOf('</section>')+10;return h.slice(0,at)+GastosComparar.fullCard()+ringCard(entries())+h.slice(at)};
})();
