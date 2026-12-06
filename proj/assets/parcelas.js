
'use strict';
/* Compras parceladas: lança "10x" de uma vez; uma parcela por mês, na mesma data.
   O valor digitado é o TOTAL da compra. */
(function(){
const OPTS=[1,2,3,4,5,6,8,10,12];
const money_=c=>money(c);
function dateFor(base,i){
  const d=new Date(base+'T12:00:00'),day=d.getDate();
  const t=new Date(d.getFullYear(),d.getMonth()+i,1,12);
  t.setDate(Math.min(day,new Date(t.getFullYear(),t.getMonth()+1,0).getDate()));
  return localDate(t);
}
function split(total,n){const b=Math.floor(total/n),r=total-b*n;return Array.from({length:n},(_,i)=>b+(i===0?r:0))}
const baseForm=entryForm;
entryForm=function(){
  baseForm();
  const d=openSheet('entry');if(!d)return;
  if(draft.installment){
    const btn=d.querySelector('[data-act=deleteEntry]');
    const info=document.createElement('p');info.className='hint';info.style.marginTop='12px';
    info.textContent=`Parcela ${draft.installment.n} de ${draft.installment.of}. Mudanças aqui valem só para esta parcela.`;
    (btn||d.querySelector('.sheet-body')).before(info);
    if(btn){const b2=document.createElement('button');b2.type='button';b2.className='btn danger block';b2.style.marginTop='10px';b2.dataset.act='instDeleteRest';b2.textContent='Apagar esta e as próximas parcelas';btn.before(b2)}
    return;
  }
  if(draft.id||draft.type!=='loss')return;
  const dateField=d.querySelector('#date')?.closest('.field');if(!dateField)return;
  const n=draft.inst||1,f=document.createElement('div');f.className='field';
  f.innerHTML=`<span class="label">${ic('repeat')}Parcelado?</span><div class="chips">${OPTS.map(o=>`<button type="button" class="chip" data-act="pickInst" data-v="${o}" aria-pressed="${n===o}">${n===o?ic('check'):''}${o===1?'À vista':o+'x'}</button>`).join('')}</div><p class="hint" id="inst-prev" role="status"></p>`;
  dateField.before(f);
  const prev=()=>{const el=d.querySelector('#inst-prev'),a=parseAmount((d.querySelector('#amount')?.value||'').trim());
    if(!el)return;el.textContent=n>1?(Number.isSafeInteger(a)&&a>0?`O valor digitado é o total: ${n} parcelas de ${money_(Math.floor(a/n))}, uma por mês a partir da data escolhida.`:`Digite o valor total da compra: ele será dividido em ${n} parcelas, uma por mês.`):'';};
  prev();d.querySelector('#amount')?.addEventListener('input',prev);
};
const baseSubmit=submitEntry;
submitEntry=function(e){
  e.preventDefault();
  capture();
  const n=draft.inst||1;
  if(n<2||draft.id||draft.installment||draft.type!=='loss'){delete draft.inst;return baseSubmit(e)}
  const err=m=>{$('#entry-error').textContent=m};
  if(!Number.isSafeInteger(draft.amount)||draft.amount<n||!draft.category||!dateOK(draft.date)){err('Informe o valor total, a categoria e a data.');return}
  delete draft.voiceText;delete draft.voiceWarning;delete draft.workOff;delete draft.inst;delete draft._autoPay;delete draft._autoAcc;
  const gid=uid(),parts=split(draft.amount,n),made=[];
  for(let i=0;i<n;i++){
    const rec={...draft,id:uid(),created:Date.now()+i,amount:parts[i],date:dateFor(draft.date,i),installment:{id:gid,n:i+1,of:n}};
    if(!rec.place)delete rec.place;delete rec.location;
    data.entries.push(rec);made.push(rec);
  }
  save();closeSheet('entry');render();
  if(window.GastosLearn)GastosLearn.learn(made[0]);
  toast(`${n} parcelas lançadas, uma por mês.`);
  if(window.GastosOrc)GastosOrc.check([made[0]]);
};
Object.assign(acts,{
  pickInst:el=>{capture();const v=Number(el.dataset.v);draft.inst=v>1&&draft.inst!==v?v:1;entryForm()},
  instDeleteRest:async()=>{
    const ins=draft.installment;if(!ins)return;
    const list=data.entries.filter(x=>x.installment&&x.installment.id===ins.id&&x.installment.n>=ins.n);
    if(!await ask({title:'Apagar parcelas?',message:`${list.length} parcela(s) vão para a Lixeira (dá para recuperar em Ajustes).`,ok:'Apagar'}))return;
    const ids=new Set(list.map(x=>x.id));
    for(const x of list)data.trash.push({entry:{...x},deletedDate:today()});
    data.entries=data.entries.filter(x=>!ids.has(x.id));save();closeSheet('entry');render();toast(list.length+' parcela(s) na Lixeira.');
  }
});
/* Painel: o que ainda falta pagar das compras parceladas. */
function card_(){
  const t=today(),g=new Map();
  for(const e of data.entries){if(!e.installment||e.date<=t)continue;
    const k=e.installment.id;let r=g.get(k);if(!r){r={left:0,sum:0,next:e.date,of:e.installment.of,e};g.set(k,r)}
    r.left++;r.sum+=e.amount;if(e.date<r.next){r.next=e.date;r.e=e}}
  if(!g.size)return '';
  const rows=[...g.values()].sort((a,b)=>a.next.localeCompare(b.next)).slice(0,6).map(r=>row({icon:'repeat',title:esc(r.e.description||catName(r.e)),sub:`Faltam ${r.left} de ${r.of} · próxima ${br(r.next)}`,end:`<span class="loss">${money(r.sum)}</span>`})).join('');
  const total=[...g.values()].reduce((a,r)=>a+r.sum,0);
  return card('repeat','Parcelas a pagar',rows,`<span class="text">${money(total)}</span>`,true,'orange');
}
window.GastosParcelas={card:card_,dateFor,split};
})();
