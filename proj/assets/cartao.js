'use strict';
/* Setor "Cartão de crédito": separa as compras no crédito das de débito, Pix e dinheiro.
   A soma do mês é um acompanhamento da fatura (mês do calendário); parcelas entram no mês de cada uma. */
(function(){
const CREDIT='Cartão de crédito';
let mo=today().slice(0,7);
const MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const label=m=>`${MESES[Number(m.slice(5,7))-1]} de ${m.slice(0,4)}`;
const shift=(m,k)=>{const d=new Date(Number(m.slice(0,4)),Number(m.slice(5,7))-1+k,1,12);return localDate(d).slice(0,7)};
const losses=m=>data.entries.filter(e=>e.type==='loss'&&e.date&&e.date.slice(0,7)===m);
const credit=m=>losses(m).filter(e=>e.payment===CREDIT);
const sum=es=>es.reduce((a,e)=>a+e.amount,0);
const GROUPS=[[CREDIT,'Crédito','var(--info)'],['Cartão de débito','Débito','var(--gain)'],['Pix','Pix','var(--warn)']];
function split(m){
  const ls=losses(m),total=sum(ls)||1,out=GROUPS.map(([k,n,c])=>({n,c,v:sum(ls.filter(e=>e.payment===k))}));
  const other=sum(ls)-out.reduce((a,x)=>a+x.v,0);
  out.push({n:'Outros',c:'var(--line,#8886)',v:other});
  return {out,total};
}
function bar(m){
  const {out,total}=split(m);
  if(!sum(losses(m)))return '';
  return `<div class="cc-bar" role="img" aria-label="Gastos do mês por forma de pagamento">${out.filter(x=>x.v>0).map(x=>`<i style="width:${(x.v/total*100).toFixed(1)}%;background:${x.c}"></i>`).join('')}</div>
  <div class="cc-leg">${out.filter(x=>x.v>0).map(x=>`<span><b style="background:${x.c}"></b>${x.n} ${money(x.v)}</span>`).join('')}</div>`;
}
function homeCard(){
  const m=today().slice(0,7),cs=credit(m);
  const body=`<div class="cc-top"><div><small>Compras no crédito em ${label(m)}</small><strong class="cc-val">${money(sum(cs))}</strong></div><span class="cc-n">${cs.length} compra${cs.length===1?'':'s'}</span></div>${bar(m)||empty('Nenhum gasto neste mês.')}<button type="button" class="btn block" style="margin-top:10px" data-act="ccOpen">${ic('wallet')}Ver compras no cartão</button>`;
  return card('wallet','Cartão de crédito',body,'',false,'purple');
}
function open(){
  const cs=credit(mo).sort(byRecent),ps=cs.filter(e=>e.installment);
  const days={};for(const e of cs)(days[e.date]=days[e.date]||[]).push(e);
  const list=cs.length?Object.keys(days).sort().reverse().map(d=>`<h3 class="cc-day">${br(d)} · ${money(sum(days[d]))}</h3>`+days[d].map(entryRow).join('')).join(''):empty('Nenhuma compra no crédito neste mês.');
  const head=`<div class="cc-nav"><button type="button" class="icon-btn" data-act="ccPrev" aria-label="Mês anterior">${ic('chevron','flip')}</button><strong>${label(mo).replace(/^./,c=>c.toUpperCase())}</strong><button type="button" class="icon-btn" data-act="ccNext" aria-label="Próximo mês">${ic('chevron')}</button></div>`;
  sheet('cc','Cartão de crédito',`${head}<div class="cc-top"><div><small>Total no crédito</small><strong class="cc-val">${money(sum(cs))}</strong></div><span class="cc-n">${cs.length} compra${cs.length===1?'':'s'}${ps.length?` · ${ps.length} parcela${ps.length===1?'':'s'}`:''}</span></div>${bar(mo)}<div class="list" style="margin-top:8px">${list}</div><p class="hint">Somamos os lançamentos com forma de pagamento "Cartão de crédito". O dia de fechamento da fatura do seu banco pode ser diferente do mês do calendário.</p>`);
}
Object.assign(acts,{
  ccOpen:()=>{mo=today().slice(0,7);open()},
  ccPrev:()=>{mo=shift(mo,-1);open()},
  ccNext:()=>{mo=shift(mo,1);open()}
});
window.GastosCartao={card:homeCard};
})();
