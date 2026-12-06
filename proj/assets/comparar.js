'use strict';
/* Comparação com o período anterior (no "Mês": o mês passado, nos mesmos dias já passados). */
(function(){
const DAY=864e5,dn=d=>Math.floor(Date.parse(d+"T12:00:00")/DAY);
const ds=n=>{const d=new Date(n*DAY);return d.toISOString().slice(0,10)};
function ranges(){
  const [s,e]=bounds(),t=today(),ce=e>t?t:e;
  if(s>t)return null;
  const n=dn(ce)-dn(s)+1;let ps,pe,label;
  if(period==='Mês'){
    const d=new Date(s+'T12:00:00'),p0=new Date(d.getFullYear(),d.getMonth()-1,1,12),pl=new Date(d.getFullYear(),d.getMonth(),0,12);
    ps=localDate(p0);pe=localDate(new Date(p0.getFullYear(),p0.getMonth(),Math.min(n,pl.getDate()),12));
    label=`mês passado (dias 1 a ${Math.min(n,pl.getDate())})`;
  }else if(period==='Ano'){
    const y=Number(s.slice(0,4))-1;ps=y+'-01-01';pe=ds(Math.min(dn(ps)+n-1,dn(y+'-12-31')));label='ano passado (mesmo trecho)';
  }else if(period==='Semana'){ps=ds(dn(s)-7);pe=ds(dn(ps)+n-1);label='semana passada (mesmos dias)'}
  else if(period==='Hoje'){ps=ds(dn(s)-1);pe=ps;label='ontem'}
  else{const len=dn(e)-dn(s)+1;ps=ds(dn(s)-len);pe=ds(dn(s)-1);label='período anterior'}
  return{cur:[s,ce],prev:[ps,pe],label};
}
const within=(r)=>data.entries.filter(x=>x.date>=r[0]&&x.date<=r[1]);
const pct=(c,p)=>p?Math.round((c-p)/p*100):null;
/* kind: 'loss' = subir é ruim; 'gain' = subir é bom */
function delta(c,p,kind){
  if(!c&&!p)return `<span class="cmp-d">—</span>`;
  const v=pct(c,p),up=c>p,same=c===p;
  const good=same?null:(kind==='loss'?!up:up);
  const col=same?'inherit':good?'#22c55e':'#ef4444',arrow=same?'=':up?'▲':'▼';
  return `<span class="cmp-d" style="color:${col}">${arrow} ${v===null?'novo':Math.abs(v)+'%'}</span>`;
}
function head(R){return `<p class="hint" style="padding:10px 16px 0">Comparado com ${esc(R.label)}.</p>`}
function totalsRows(R){
  const a=totals(within(R.cur)),b=totals(within(R.prev));
  const line=(title,c,p,kind,cls)=>`<div class="cmp-row"><div><strong>${title}</strong><small>antes: ${money(Math.abs(p))}</small></div><div class="cmp-v"><strong class="${cls||''}">${c<0?'− ':''}${money(Math.abs(c))}</strong>${delta(Math.abs(c),Math.abs(p),kind)}</div></div>`;
  return line('Ganhos',a.gain,b.gain,'gain','gain')+line('Gastos',a.loss,b.loss,'loss','loss')+`<div class="cmp-row"><div><strong>Saldo</strong><small>antes: ${b.net<0?'− ':''}${money(Math.abs(b.net))}</small></div><div class="cmp-v"><strong class="${a.net<0?'loss':'gain'}">${a.net<0?'− ':''}${money(Math.abs(a.net))}</strong>${a.net===b.net?'<span class="cmp-d">=</span>':`<span class="cmp-d" style="color:${a.net>b.net?'#22c55e':'#ef4444'}">${a.net>b.net?'▲ +':'▼ − '}${money(Math.abs(a.net-b.net))}</span>`}</div></div>`;
}
function fullCard(){
  const R=ranges();if(!R)return '';
  const ec=within(R.cur),ep=within(R.prev);
  if(!ec.length&&!ep.length)return '';
  const sum=es=>{const m=new Map();for(const x of es)if(x.type==='loss')m.set(x.category,(m.get(x.category)||0)+x.amount);return m};
  const c=sum(ec),p=sum(ep),ids=new Set([...c.keys(),...p.keys()]);
  const rows=[...ids].map(id=>({id,c:c.get(id)||0,p:p.get(id)||0})).sort((a,b)=>Math.abs(b.c-b.p)-Math.abs(a.c-a.p)).slice(0,6);
  const mx=Math.max(1,...rows.flatMap(r=>[r.c,r.p]));
  const cats=rows.map(r=>`<div class="cmp-cat"><div class="inline" style="justify-content:space-between"><strong>${esc(data.categories.find(x=>x.id===r.id)?.name||'Categoria arquivada')}</strong>${delta(r.c,r.p,'loss')}</div>
    <div class="cmp-bars"><i class="now" style="width:${(r.c/mx*100).toFixed(1)}%"></i><i class="before" style="width:${(r.p/mx*100).toFixed(1)}%"></i></div>
    <div class="day-sub"><span>agora ${money(r.c)}</span><span style="opacity:.7">antes ${money(r.p)}</span></div></div>`).join('');
  return card('chart','Comparação com o período anterior',head(R)+`<div style="padding:0 16px">${totalsRows(R)}</div>`+(rows.length?`<h3 style="padding:8px 16px 0;margin:8px 0 0">Gastos por categoria</h3><div class="cmp-cats">${cats}</div>`:''),'',false,'blue');
}
function miniCard(){
  const R=ranges();if(!R)return '';
  if(!within(R.cur).length&&!within(R.prev).length)return '';
  return card('chart','Comparado ao período anterior',head(R)+`<div style="padding:0 16px 8px">${totalsRows(R)}</div>`,'',false,'blue');
}
function stats(){const R=ranges();if(!R)return null;const a=totals(within(R.cur)),b=totals(within(R.prev));if(!within(R.cur).length&&!within(R.prev).length)return null;return{R,a,b}}
window.GastosComparar={fullCard,miniCard,ranges,stats,delta};
})();
