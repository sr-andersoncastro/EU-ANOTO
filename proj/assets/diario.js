'use strict';
/* Controle diário: sem nada de trabalho de aplicativo (Uber, 99, custo do trabalho).
   Relatórios ganha o resumo "dia a dia"; o lançamento, o PDF e o Excel perdem os campos de trabalho. */
(function(){
/* Categoria "Motorista" (Uber/99) vira "Trabalho", sem itens de aplicativo. */
const baseEnsure=ensureExtras;
ensureExtras=function(){
  baseEnsure();
  const c=data.categories.find(c=>c.id==='driver');
  if(c&&c.name==='Motorista'){c.name='Trabalho';c.items=c.items.filter(i=>!['Uber','99','Corrida particular'].includes(i))}
};
ensureExtras();

/* Lançamento: sem "ganho de trabalho" nem "custo do trabalho". */
const baseForm=entryForm;
entryForm=function(){
  baseForm();
  const d=openSheet('entry');if(!d)return;
  const more=d.querySelector('.more'),btn=d.querySelector('.more-btn');if(!more)return;
  const isGain=!!more.querySelector('[data-act=pickWork]');
  more.querySelector('.check')?.remove();
  more.querySelector('[data-act=pickWork]')?.closest('.field')?.remove();
  if(isGain){btn?.remove();more.remove()}
  else if(btn)btn.lastChild.textContent='Mais detalhes · local da compra';
};

/* PDF e Excel: sem colunas de trabalho. */
reportHeaders.splice(6,2);
reportRows=function(){return entries().slice().sort((a,b)=>a.date.localeCompare(b.date)||a.created-b.created).map(e=>[e.date,e.type==='gain'?'Ganho':'Despesa',name(e),e.item||'',e.description||'',e.payment||'Não informado',e.amount/100,e.type==='gain'?e.amount/100:-e.amount/100])};
pdfHTML=function(){const [s,e]=bounds(),t=totals(entries());return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>@page{size:A4 landscape;margin:14mm}body{font:12px sans-serif;color:#183c32}h1{color:#00633e}table{border-collapse:collapse;width:100%;font-size:10px}th,td{border:1px solid #bbb;padding:5px;text-align:left;overflow-wrap:anywhere}th{background:#e9f5ee}tr{break-inside:avoid}</style><h1>Eu Anoto Gastos · Extrato</h1><p>${esc(s)} até ${esc(e)}</p><p>Ganhos: ${money(t.gain)} · Gastos: ${money(t.loss)} · Saldo do período: ${money(t.net)}</p><table><thead><tr>${reportHeaders.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${reportRows().map(row=>`<tr>${row.map((v,i)=>`<td>${esc(i>=6?money(Math.round(v*100)):v)}</td>`).join('')}</tr>`).join('')}</tbody></table><p>Relatório dos lançamentos registrados. Contas previstas e lixeira não entram nos totais.</p></html>`};

/* ---------- Controle diário ---------- */
const WD=['dom','seg','ter','qua','qui','sex','sáb'];
function dayList(es){
  const [s,e]=bounds(),end=e>today()?today():e;     // não conta dias que ainda não chegaram
  const m=new Map();
  let d=new Date(s+'T12:00:00');
  for(let n=0;localDate(d)<=end&&n<400;n++){m.set(localDate(d),{date:localDate(d),gain:0,loss:0,n:0});d.setDate(d.getDate()+1)}
  for(const x of es){const r=m.get(x.date);if(r){r[x.type]+=x.amount;r.n++}}
  return [...m.values()];
}
function dailyCard(es){
  const days=dayList(es);
  if(!days.length||!es.length)return card('calendar','Controle diário',empty('Nenhum lançamento neste período.'),'',false,'orange');
  const tl=days.reduce((a,d)=>a+d.loss,0),tg=days.reduce((a,d)=>a+d.gain,0);
  const avg=Math.round(tl/days.length),worst=days.reduce((m,d)=>d.loss>m.loss?d:m,days[0]);
  const free=days.filter(d=>d.loss===0).length,net=Math.round((tg-tl)/days.length);
  const dl=d=>{const x=new Date(d+'T12:00:00');return WD[x.getDay()]+' '+pad(x.getDate())+'/'+pad(x.getMonth()+1)};
  const kp=`<div class="kpis" style="padding:12px 12px 4px">${kpi('orange','Gasto médio por dia',money(avg),`em ${days.length} dia(s)`,'down')}${kpi('purple','Dia mais caro',money(worst.loss),worst.loss?dl(worst.date):'—','dollar')}${kpi('green','Dias sem gastos',String(free),`de ${days.length}`,'check')}${kpi('blue','Saldo médio por dia',money(net),net>=0?'Sobrando':'Faltando','wallet')}</div>`;
  const max=Math.max(1,...days.map(d=>d.loss));
  const list=days.slice().reverse().slice(0,62).map(d=>{const s=d.gain-d.loss;
    return `<div class="day-row"><div class="day-top"><strong>${dl(d.date)}</strong><span class="day-net ${s<0?'loss':'gain'}">${d.n?(s<0?'− ':'+ ')+money(Math.abs(s)):'—'}</span></div>
      <div class="day-bar"><i style="width:${(d.loss/max*100).toFixed(1)}%"></i></div>
      <div class="day-sub"><span class="gain">+ ${money(d.gain)}</span><span class="loss">− ${money(d.loss)}</span></div></div>`}).join('');
  return card('calendar','Controle diário',kp+`<div class="day-list">${list}</div>`,'',false,'orange');
}
window.GastosDia={dayList,dailyCard};
PAGES['Relatórios']=()=>{
  const es=entries();
  return dailyCard(es)+donutCard(es)+trendCard(es)+incomeCard(es)+`<div class="actions"><button type="button" class="btn" data-act="export" data-v="pdf">${ic('file')}PDF</button><button type="button" class="btn" data-act="export" data-v="xlsx">${ic('table')}Excel</button></div>`;
};
})();
