'use strict';
/* Contas e carteiras: Nubank, dinheiro, Itaú... cada uma com seu saldo. */
(function(){
const A=()=>data.accounts=data.accounts||[];
const norm=s=>normalized(s||'');
function balance(a){
  let b=a.opening;
  for(const e of data.entries)if(e.account===a.id&&e.date<=today())b+=e.type==='gain'?e.amount:-e.amount;
  return b;
}
const sem=()=>{let b=0,n=0;for(const e of data.entries)if(!A().some(a=>a.id===e.account)&&e.date<=today()){b+=e.type==='gain'?e.amount:-e.amount;n++}return{b,n}};
/* O nome do app do banco (Nubank, Inter...) já escolhe a conta de mesmo nome. */
function match(appName){
  const n=norm(appName);if(!n)return '';
  const a=A().find(a=>norm(a.name)===n)||A().find(a=>n.includes(norm(a.name))||norm(a.name).includes(n));
  return a?a.id:'';
}
function draw(open){
  if(!open&&!openSheet('accounts'))return;
  const rows=A().map(a=>{const b=balance(a);return row({icon:'wallet',title:esc(a.name),sub:'Saldo inicial '+money(a.opening),end:`<span class="${b<0?'loss':'gain'}">${b<0?'− ':''}${money(Math.abs(b))}</span>`,act:'accEdit',id:a.id})}).join('');
  const s=sem();
  sheet('accounts','Contas e carteiras',`<p class="hint" style="margin-top:12px">Crie uma conta para cada lugar onde você guarda dinheiro. Ao lançar, escolha a conta. Se o nome for igual ao do app do banco (por exemplo, Nubank), as notificações já caem nela sozinhas.</p>${rows||'<p class="empty">Nenhuma conta ainda.</p>'}${A().length&&s.n?row({icon:'tag',title:'Sem conta',sub:`${s.n} lançamento(s) sem conta`,end:`<span>${s.b<0?'− ':''}${money(Math.abs(s.b))}</span>`}):''}`,'<button type="button" class="btn primary" data-act="accNew">Nova conta</button>');
}
const askMoney=async(title,cur)=>{
  const v=await ask({title,message:'Valor que já havia na conta antes dos lançamentos. Use um formato como 100,00 ou -100,00.',input:asInput(cur)||'0,00',label:'Valor (R$)'});
  if(v===null)return null;
  const neg=v.startsWith('-'),n=parseAmount(v.replace(/^-/,''))*(neg?-1:1);
  if(!Number.isSafeInteger(n)){await notice('Valor inválido','Use um formato como 100,00.');return null}
  return n;
};
Object.assign(acts,{
  accounts:()=>draw(true),
  accNew:async()=>{
    const n=await ask({title:'Nova conta',message:'Ex.: Nubank, Dinheiro, Itaú.',input:''});if(!n)return;
    if(A().some(a=>norm(a.name)===norm(n))){notice('Já existe','Já há uma conta com esse nome.');return}
    const o=await askMoney('Saldo inicial de '+n,0);if(o===null)return;
    A().push({id:uid(),name:n.slice(0,60),opening:o});save();draw();render();
  },
  accEdit:async el=>{
    const a=A().find(a=>a.id===el.dataset.id);if(!a)return;
    const d=sheet('accedit',a.name,`<div class="stack" style="margin-top:12px"><button type="button" class="btn block" data-act="accRename" data-id="${esc(a.id)}">Mudar o nome</button><button type="button" class="btn block" data-act="accOpening" data-id="${esc(a.id)}">Mudar o saldo inicial</button><button type="button" class="btn danger block" data-act="accDelete" data-id="${esc(a.id)}">Apagar a conta</button></div>`);
  },
  accRename:async el=>{const a=A().find(a=>a.id===el.dataset.id);if(!a)return;closeSheet('accedit');const n=await ask({title:'Nome da conta',input:a.name});if(n){a.name=n.slice(0,60);save();draw();render()}},
  accOpening:async el=>{const a=A().find(a=>a.id===el.dataset.id);if(!a)return;closeSheet('accedit');const o=await askMoney('Saldo inicial de '+a.name,a.opening);if(o!==null){a.opening=o;save();draw();render()}},
  accDelete:async el=>{
    const a=A().find(a=>a.id===el.dataset.id);if(!a)return;closeSheet('accedit');
    if(!await ask({title:'Apagar a conta?',message:`Os lançamentos de ${a.name} continuam, só ficam sem conta.`,ok:'Apagar'}))return;
    data.accounts=A().filter(x=>x.id!==a.id);for(const e of data.entries)if(e.account===a.id)delete e.account;for(const t of data.trash)if(t.entry.account===a.id)delete t.entry.account;
    save();draw();render();
  },
  pickAccount:el=>{capture();draft.account=draft.account===el.dataset.v?undefined:el.dataset.v;if(!draft.account)delete draft.account;entryForm()}
});
/* Lançamento: escolha da conta, logo acima da forma de pagamento. */
const baseForm=entryForm;
entryForm=function(){
  baseForm();
  if(!A().length)return;
  const d=openSheet('entry');if(!d)return;
  const pay=d.querySelector('[data-act=pickPayment]')?.closest('.field');if(!pay)return;
  const gain=draft.type==='gain';
  const f=document.createElement('div');f.className='field';
  f.innerHTML=`<span class="label">${ic('wallet')}${gain?'Entrou em qual conta?':'Saiu de qual conta?'}</span><div class="chips">${A().map(a=>`<button type="button" class="chip" data-act="pickAccount" data-v="${esc(a.id)}" aria-pressed="${draft.account===a.id}">${draft.account===a.id?ic('check'):''}${esc(a.name)}</button>`).join('')}</div>`;
  pay.before(f);
};
function homeCard(){
  if(!A().length)return '';
  const s=sem(),rows=A().map(a=>{const b=balance(a);return row({icon:'wallet',title:esc(a.name),end:`<span class="${b<0?'loss':'gain'}">${b<0?'− ':''}${money(Math.abs(b))}</span>`})}).join('')+(s.n?row({icon:'tag',title:'Sem conta',end:`<span>${s.b<0?'− ':''}${money(Math.abs(s.b))}</span>`}):'');
  return card('wallet','Saldo por conta',rows,`<button type="button" class="link" data-act="accounts">Gerenciar${ic('chevron')}</button>`,true,'blue');
}
window.GastosContas={match,homeCard,count:()=>A().length};
})();
