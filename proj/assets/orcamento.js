'use strict';
/* Orçamento: avisa ao passar de 80% e ao estourar o limite de uma categoria no mês. */
(function(){
const month=d=>d.slice(0,7);
function check(list){
  const msgs=[];let hard=false;
  for(const e of list){
    if(e.type!=='loss')continue;
    const lim=data.budgets[e.category];if(!lim)continue;
    const m=month(e.date),spent=data.entries.filter(x=>x.type==='loss'&&x.category===e.category&&month(x.date)===m).reduce((a,x)=>a+x.amount,0),before=spent-e.amount;
    const name=data.categories.find(c=>c.id===e.category)?.name||'Categoria';
    if(before<lim&&spent>=lim){hard=true;msgs.push(`${name}: o limite de ${money(lim)} foi estourado (${money(spent)} gastos no mês).`)}
    else if(before<lim*.8&&spent>=lim*.8&&spent<lim)msgs.push(`${name}: você já usou ${Math.round(spent/lim*100)}% do limite (${money(spent)} de ${money(lim)}).`);
  }
  if(!msgs.length)return;
  if(hard)notice('Atenção ao orçamento',msgs.join('\n'));else toast(msgs[0]);
}
const baseSubmit=submitEntry;
submitEntry=function(e){
  const before=new Set(data.entries.map(x=>x.id));
  baseSubmit(e);
  const added=data.entries.filter(x=>!before.has(x.id)||x.id===draft.id);
  if(added.length&&!openSheet('entry'))check(added);
};
function card_(){
  const b=budgetStats().sort((a,c)=>c.ratio-a.ratio).slice(0,4);if(!b.length)return '';
  const rows=b.map(x=>{const pct=Math.round(x.ratio*100),col=x.ratio>=1?'#ef4444':x.ratio>=.8?'#f59e0b':'#22c55e';
    return `<div class="row" style="display:block;min-height:0;padding:10px 0"><div class="inline" style="justify-content:space-between"><strong>${esc(data.categories.find(c=>c.id===x.category)?.name||'Categoria')}</strong><span>${money(x.spent)} de ${money(x.limit)}</span></div><div class="bar"><i style="width:${Math.min(100,pct)}%;background:${col}"></i></div><small style="color:${col}">${pct}% do limite${x.ratio>=1?' · estourado':x.ratio>=.8?' · perto do limite':''}</small></div>`}).join('');
  return card('target','Orçamento do mês',`<div style="padding:4px 16px 8px">${rows}</div>`,`<button type="button" class="link" data-act="budgets">Editar${ic('chevron')}</button>`,false,'purple');
}
window.GastosOrc={check,card:card_};
})();
