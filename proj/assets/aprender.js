'use strict';
/* O app aprende com o que você preenche e edita. Para cada nome (ex.: "padaria pao") ele guarda a última
   categoria, item, forma de pagamento, conta, local e valor. Na próxima vez que o nome aparecer, digitado
   ou vindo de notificação, já vem tudo preenchido. Também sugere os nomes que você já usou e começa um
   lançamento novo com a forma de pagamento e a conta que você mais usa. Tudo fica só no aparelho. */
(function(){
const STOPW=new Set(['compra','aprovada','aprovado','pix','de','da','do','das','dos','em','no','na','para','por','a','o','e','com','via','pagamento','cartao','credito','debito','loja','lojas','ltda','sa','me']);
function keyOf(desc){
  const t=normalized(desc||'').replace(/[^a-z0-9 ]+/g,' ').split(' ').filter(w=>w.length>=3&&!STOPW.has(w)&&!/^\d+$/.test(w));
  return t.slice(0,2).join(' ');
}
const L=()=>data.settings.learn=data.settings.learn||{};
const known=p=>p&&p!=='Não informado'?p:'';
/* Perfil aprendido para um nome, ou null. */
function profile(type,desc){
  const k=keyOf(desc);if(!k)return null;
  const r=L()[k];if(!r)return null;
  const c=data.categories.find(c=>c.id===r.cat&&c.type===type&&!c.archived);
  if(!c)return null;
  const acc=r.acc&&(data.accounts||[]).some(a=>a.id===r.acc)?r.acc:'';
  const item=r.item&&c.items.includes(r.item)?r.item:'';
  return{category:c.id,item,payment:r.pay||'',account:acc,place:r.place||'',amount:r.amt||0};
}
const guess=profile;
function learn(e){
  if(!e||!e.description||/^other-/.test(e.category))return;
  const k=keyOf(e.description);if(!k)return;
  const m=L(),cur=m[k];
  const base={cat:e.category,n:cur&&cur.cat===e.category?Math.min(999,cur.n+1):1,d:String(e.description).slice(0,80)};
  if(e.item)base.item=e.item;
  if(known(e.payment))base.pay=e.payment;
  if(e.account)base.acc=e.account;
  if(e.place)base.place=String(e.place).slice(0,120);
  if(Number.isSafeInteger(e.amount)&&e.amount>0)base.amt=e.amount;
  m[k]=base;
  const keys=Object.keys(m);if(keys.length>400)delete m[keys[0]];
}
/* Primeira vez: aprende com os lançamentos que já existem, do mais antigo ao mais novo. */
function backfill(){
  if(data.settings.learnV===2)return;
  data.entries.slice().sort((a,b)=>(a.created||0)-(b.created||0)).forEach(learn);
  data.settings.learnV=2;save();
}
const baseSubmit=submitEntry;
submitEntry=function(e){
  delete draft._autoPay;delete draft._autoAcc;
  const before=new Set(data.entries.map(x=>x.id));
  baseSubmit(e);
  const saved=data.entries.filter(x=>!before.has(x.id)||x.id===draft.id);
  if(saved.length){saved.forEach(learn);save()}
};
/* Valores que você mais usa (últimos 40 lançamentos do tipo). */
function mode(type,field){
  const list=data.entries.filter(e=>e.type===type&&(field==='payment'?known(e.payment):e[field])).sort((a,b)=>(b.created||0)-(a.created||0)).slice(0,40);
  if(list.length<3)return '';
  const c={};list.forEach(e=>{c[e[field]]=(c[e[field]]||0)+1});
  const [v,n]=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];
  return n/list.length>=.5?v:'';
}
function applyDefaults(){
  if(!draft||draft.id)return;
  if(!known(draft.payment)){const p=mode(draft.type,'payment');if(p){draft.payment=p;draft._autoPay=p}}
  if(!draft.account&&(data.accounts||[]).length){const a=mode(draft.type,'account');if(a&&data.accounts.some(x=>x.id===a)){draft.account=a;draft._autoAcc=a}}
}
const baseDialog=entryDialog;
entryDialog=function(key){
  baseDialog(key);
  if(!key){applyDefaults();entryForm()}
};
const baseType=acts.entryType;
acts.entryType=function(el){baseType(el);if(!draft.id){applyDefaults();entryForm()}};

/* Descrição: sugestões dos nomes já usados e preenchimento do resto ao escolher/terminar de digitar. */
const baseForm=entryForm;
entryForm=function(){
  baseForm();
  const d=openSheet('entry');if(!d)return;
  const inp=d.querySelector('#description');if(!inp)return;
  const names=Object.values(L()).filter(r=>r.d&&data.categories.some(c=>c.id===r.cat&&c.type===draft.type)).sort((a,b)=>b.n-a.n).slice(0,60).map(r=>r.d);
  if(names.length){
    let dl=d.querySelector('#desc-list');if(!dl){dl=document.createElement('datalist');dl.id='desc-list';d.append(dl)}
    dl.innerHTML=[...new Set(names)].map(n=>`<option value="${esc(n)}">`).join('');
    inp.setAttribute('list','desc-list');
  }
  if(draft.id)return;
  inp.addEventListener('change',()=>{
    capture();
    const p=profile(draft.type,inp.value);if(!p)return;
    const filled=[];
    if(!draft.category||draft.category.startsWith('other-')){draft.category=p.category;if(p.item)draft.item=p.item;filled.push('categoria')}
    if(p.payment&&(!known(draft.payment)||draft.payment===draft._autoPay)){draft.payment=p.payment;filled.push('pagamento')}
    if(p.account&&(!draft.account||draft.account===draft._autoAcc)){draft.account=p.account;filled.push('conta')}
    if(!draft.place&&p.place){draft.place=p.place;filled.push('local')}
    if(!draft.amount&&p.amount){draft.amount=p.amount;filled.push('valor')}
    if(filled.length){entryForm();toast('Preenchido pelo que você já usou: '+filled.join(', ')+'.')}
  });
};
function drawLearned(open){
  if(!open&&!openSheet('learned'))return;
  const m=L(),keys=Object.keys(m).sort();
  const rows=keys.map(k=>{const r=m[k],cn=data.categories.find(c=>c.id===r.cat)?.name||'Categoria arquivada';
    return row({icon:'tag',title:esc(r.d||k),sub:esc([cn,r.pay,r.n>1?r.n+'×':''].filter(Boolean).join(' · ')),end:`<button type="button" class="btn sm" data-act="learnForget" data-k="${esc(k)}">Esquecer</button>`})}).join('');
  sheet('learned','O que o app aprendeu',`<p class="hint" style="margin-top:12px">Quando um lançamento tem um desses nomes, o app já preenche categoria, pagamento, conta, local e valor. Ele aprende sozinho cada vez que você salva ou edita um lançamento.</p>${rows||'<p class="empty">Ainda não aprendeu nada. Salve alguns lançamentos com descrição.</p>'}`,keys.length?'<button type="button" class="btn danger" data-act="learnClear">Esquecer tudo</button>':'');
}
Object.assign(acts,{
  learnedOpen:()=>drawLearned(true),
  learnForget:el=>{delete L()[el.dataset.k];save();drawLearned();render()},
  learnClear:async()=>{if(!await ask({title:'Esquecer tudo?',message:'O app volta a sugerir só pelas regras padrão.',ok:'Esquecer'}))return;data.settings.learn={};save();drawLearned();render()}
});
backfill();
window.GastosLearn={learn,guess,profile,count:()=>Object.keys(L()).length,keyOf};
})();
