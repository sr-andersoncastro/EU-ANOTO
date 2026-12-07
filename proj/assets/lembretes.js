'use strict';
/* Assistente de pagamentos: boletos, fatura do cartão, contas e contas recorrentes.
   Avisa 2 dias antes, 1 dia antes e no dia do vencimento (notificação do Android, às 9h por padrão). */
(function(){
const N=window.AndroidNotif||null;
const KINDS={boleto:'Boleto',cartao:'Fatura do cartão',conta:'Conta (luz, água, telefone…)',outro:'Outro'};
const B=()=>data.bills=data.bills||[];
const hour=()=>Number.isInteger(data.settings.remindHour)?data.settings.remindHour:9;
const allowed=()=>{try{return !!(N&&N.remindersAllowed&&N.remindersAllowed())}catch(e){return false}};
/* Tudo o que ainda precisa ser pago (contas recorrentes ativas + contas avulsas). */
function open_(){
  const out=[];
  for(const r of data.recurring)if(r.active&&r.type!=='gain')out.push({id:'r:'+r.id,src:'rec',ref:r.id,title:r.name,amount:r.amount,date:r.nextDue,kind:'conta'});
  for(const b of B())out.push({id:'b:'+b.id,src:'bill',ref:b.id,title:b.name,amount:b.amount,date:b.date,kind:b.kind,repeat:b.repeat});
  return out.sort((a,b)=>a.date.localeCompare(b.date));
}
const items=()=>open_().map(x=>({id:x.id,title:x.title,amount:x.amount,date:x.date,kind:x.kind}));
const dayDiff=d=>Math.round((Date.parse(d+'T12:00:00')-Date.parse(today()+'T12:00:00'))/864e5);
const whenTxt=n=>n<0?`venceu há ${-n} dia${n===-1?'':'s'}`:n===0?'vence hoje':n===1?'vence amanhã':`vence em ${n} dias`;
/* Cartão de crédito: a fatura soma compras que o app já lançou, então "paguei" não cria lançamento. */
function nextMonth(date){const d=new Date(date+'T12:00:00'),day=d.getDate(),t=new Date(d.getFullYear(),d.getMonth()+1,1,12);t.setDate(Math.min(day,new Date(t.getFullYear(),t.getMonth()+1,0).getDate()));return localDate(t)}
async function pay(x){
  if(x.src==='rec'){return acts.payRecurring({dataset:{id:x.ref}})}
  const b=B().find(b=>b.id===x.ref);if(!b)return;
  const card=b.kind==='cartao';
  if(!await ask({title:'Confirmar pagamento?',message:card?`${b.name}: marcar como paga. Não cria lançamento, porque as compras do cartão já estão lançadas.`:`${b.name}${b.amount?': '+money(b.amount):''}. Será registrado como gasto hoje.`,ok:'Paguei'}))return;
  let amt=b.amount;
  if(!card&&!amt){const v=await ask({title:'Qual foi o valor pago?',input:'',label:'Valor (R$)'});if(v===null)return;amt=parseAmount(v);if(!Number.isSafeInteger(amt)||amt<=0){notice('Valor inválido','Use um formato como 100,00.');return}}
  if(!card){
    const g=window.GastosCore?GastosCore.guessCategory({type:'loss',desc:b.name}):{category:'other-loss',item:''};
    const cat=data.categories.some(c=>c.id===g.category&&c.type==='loss')?g.category:'other-loss';
    data.entries.push({id:uid(),type:'loss',amount:amt,category:cat,item:g.item||'',date:today(),description:b.name,payment:b.kind==='boleto'?'Transferência':'Não informado',created:Date.now()});
  }
  if(b.repeat==='monthly')b.date=nextMonth(b.date);else data.bills=B().filter(x=>x.id!==b.id);
  save();render();drawList();toast(card?'Fatura marcada como paga.':'Pagamento registrado.');
}
function editor(prefill){
  const b={name:'',amount:0,date:today(),kind:'conta',repeat:'none',...prefill};
  const key=b.id;
  sheet('bill-edit',key?'Editar lembrete':'Novo lembrete',`<form id="bill-form" novalidate>
    <div class="field"><span class="label">${ic('tag')}O que é?</span><div class="chips">${Object.entries(KINDS).map(([k,l])=>`<button type="button" class="chip" data-act="billKind" data-v="${k}" aria-pressed="${b.kind===k}">${b.kind===k?ic('check'):''}${esc(l)}</button>`).join('')}</div></div>
    <div class="field"><label for="b-name">Nome</label><input id="b-name" maxlength="120" value="${esc(b.name)}" placeholder="Ex.: Conta de luz, Cartão Nubank"></div>
    <div class="field"><label for="b-amount">Valor (R$) — deixe em branco se não souber</label><input id="b-amount" inputmode="decimal" value="${asInput(b.amount)}"></div>
    <div class="field"><label for="b-date">Vencimento</label><input id="b-date" type="date" value="${esc(b.date)}"></div>
    <label class="app-line"><input type="checkbox" id="b-repeat"${b.repeat==='monthly'?' checked':''}><span>Repete todo mês<small>Depois de pagar, o próximo vencimento já fica agendado.</small></span></label>
    <p class="error" id="bill-error" role="alert"></p></form>
    ${key?`<div class="stack"><button type="button" class="btn danger block" data-act="billDelete" data-id="${esc(key)}">${ic('trash')}Apagar lembrete</button></div>`:''}`,
    `<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" form="bill-form" class="btn primary">Salvar</button>`);
  const f=$('#bill-form');f.dataset.kind=b.kind;
  f.onsubmit=e=>{
    e.preventDefault();
    const name=$('#b-name').value.trim(),raw=$('#b-amount').value.trim(),date=$('#b-date').value;
    const amount=raw?parseAmount(raw):0;
    if(!name||!Number.isSafeInteger(amount)||amount<0||!dateOK(date)){$('#bill-error').textContent='Confira o nome, o valor e o vencimento.';return}
    const rec={id:key||uid(),name,amount,date,kind:f.dataset.kind,repeat:$('#b-repeat').checked?'monthly':'none'};
    data.bills=B().filter(x=>x.id!==rec.id);data.bills.push(rec);save();closeSheet('bill-edit');render();drawList();
    toast(allowed()?'Lembrete salvo. Aviso 2 dias antes, 1 dia antes e no dia.':'Lembrete salvo. Ative os avisos para receber as notificações.');
  };
}
function drawList(open){
  if(!open&&!openSheet('bills'))return;
  const list=open_();
  const rows=list.map(x=>{const n=dayDiff(x.date);return row({icon:x.kind==='cartao'?'wallet':'repeat',title:esc(x.title),sub:`${esc(br(x.date))} · ${whenTxt(n)}${x.amount?' · '+money(x.amount):''}${x.src==='rec'?' · recorrente':x.repeat==='monthly'?' · todo mês':''}`,end:`<button type="button" class="btn sm primary" data-act="billPay" data-id="${esc(x.id)}">Paguei</button>`,act:x.src==='bill'?'billEdit':'recurring',id:x.ref})}).join('');
  const ok=allowed();
  sheet('bills','Lembretes de pagamento',`<p class="hint" style="margin-top:12px">O assistente avisa <strong>2 dias antes, 1 dia antes e no dia</strong> do vencimento, às ${hour()}h. Vale para boletos, fatura do cartão, contas e contas recorrentes.</p>
    <div class="notice" style="margin-top:12px;border-color:${ok?'#8fdccf':'#fbd9c0'}"><strong>${ok?'Avisos ativados':'Avisos desativados'}</strong><br>${ok?'O Android vai mostrar as notificações.':'Para receber as notificações, libere os avisos do app.'}${ok?'':'<div class="stack" style="margin-top:8px"><button type="button" class="btn primary block" data-act="billAllow">Liberar avisos</button></div>'}</div>
    <div class="field" style="margin-top:12px"><label for="b-hour">Hora do aviso</label><select id="b-hour" data-change="remindHour">${Array.from({length:24},(_,h)=>`<option value="${h}"${h===hour()?' selected':''}>${String(h).padStart(2,'0')}:00</option>`).join('')}</select></div>
    <div class="card" style="margin-top:12px">${rows||empty('Nada a pagar cadastrado. Toque em "Novo lembrete".')}</div>`,
    `<button type="button" class="btn" data-act="recurring">Contas recorrentes</button><button type="button" class="btn primary" data-act="billNew">Novo lembrete</button>`);
}
Object.assign(acts,{
  bills:()=>drawList(true),
  billNew:()=>editor(),
  billEdit:el=>{const b=B().find(b=>b.id===el.dataset.id);if(b)editor(b)},
  billKind:el=>{const f=$('#bill-form');if(!f)return;f.dataset.kind=el.dataset.v;document.querySelectorAll('[data-act=billKind]').forEach(c=>{const on=c.dataset.v===el.dataset.v;c.setAttribute('aria-pressed',on)})},
  billDelete:async el=>{if(!await ask({title:'Apagar lembrete?',message:'Os avisos deste vencimento são cancelados.',ok:'Apagar'}))return;data.bills=B().filter(b=>b.id!==el.dataset.id);save();closeSheet('bill-edit');render();drawList()},
  billPay:el=>{const x=open_().find(x=>x.id===el.dataset.id);if(x)return pay(x)},
  billAllow:()=>{if(N&&N.requestReminders)N.requestReminders();else notice('Só no Android','Os avisos funcionam no aplicativo instalado no celular.')}
});
changeHandlers.remindHour=el=>{data.settings.remindHour=Number(el.value);save();drawList()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden){try{save()}catch(e){}if(openSheet('bills'))drawList()}});
/* Cartão do Painel: o que vence hoje, amanhã, em 2 dias ou já venceu. */
function assistCard(){
  const near=open_().map(x=>({...x,n:dayDiff(x.date)})).filter(x=>x.n<=2);
  if(!near.length)return '';
  const rows=near.slice(0,6).map(x=>{const col=x.n<0?'var(--loss)':x.n===0?'var(--warn)':'var(--info)';
    return row({icon:'bell',title:esc(x.title),sub:`<strong style="color:${col}">${whenTxt(x.n).replace(/^./,c=>c.toUpperCase())}</strong>${x.amount?' · '+money(x.amount):''}`,end:`<button type="button" class="btn sm primary" data-act="billPay" data-id="${esc(x.id)}">Paguei</button>`})}).join('');
  return card('bell','Assistente de pagamentos',rows,`<button type="button" class="link" data-act="bills">Ver todos${ic('chevron')}</button>`,true,'red');
}
/* Quadro de conferência de boletos, faturas e contas (sempre visível). */
function billsCard(){
  const list=open_().map(x=>({...x,n:dayDiff(x.date)}));
  const btn=`<button type="button" class="link" data-act="billNew">Novo${ic('plus')}</button>`;
  if(!list.length)return card('bell','Conferência de boletos e contas','<p class="text">Nenhum boleto ou conta cadastrado. Cadastre para o assistente avisar 2 dias antes, 1 dia antes e no dia.</p><div class="stack"><button type="button" class="btn primary block" data-act="billNew">Cadastrar boleto ou conta</button></div>','',false,'red');
  const rows=list.slice(0,8).map(x=>{const col=x.n<0?'var(--loss)':x.n<=2?'var(--warn)':'inherit';
    return row({icon:x.kind==='cartao'?'wallet':'bell',title:esc(x.title),sub:`<span style="color:${col}">${esc(br(x.date))} · ${whenTxt(x.n)}</span>${x.amount?' · '+money(x.amount):''}`,end:`<button type="button" class="btn sm primary" data-act="billPay" data-id="${esc(x.id)}">Paguei</button>`})}).join('');
  return card('bell','Conferência de boletos e contas',rows,`<button type="button" class="link" data-act="bills">Ver todos${ic('chevron')}</button>`,true,'red');
}
/* Ganhos e gastos recorrentes (aluguel, assinaturas, salário...). */
function recurringCard(){
  const list=data.recurring.filter(r=>r.active).slice().sort((x,y)=>x.nextDue.localeCompare(y.nextDue));
  const add=`<div class="stack mk-add"><button type="button" class="btn" data-act="editRecurring" data-type="loss">${ic('down')}Gasto recorrente</button><button type="button" class="btn" data-act="editRecurring" data-type="gain">${ic('up')}Ganho recorrente</button></div>`;
  if(!list.length)return card('repeat','Ganhos e gastos recorrentes','<p class="text">Cadastre o que se repete todo mês: aluguel, internet, assinaturas, salário.</p>'+add,'',false,'purple');
  const mo=r=>r.frequency==='monthly'?r.amount:r.frequency==='weekly'?Math.round(r.amount*52/12):Math.round(r.amount/12);
  const g=list.filter(r=>r.type==='gain').reduce((a,r)=>a+mo(r),0),l=list.filter(r=>r.type!=='gain').reduce((a,r)=>a+mo(r),0);
  const rows=list.slice(0,8).map(r=>{const n=dayDiff(r.nextDue),gain=r.type==='gain',col=n<0?'var(--loss)':n<=2?'var(--warn)':'inherit';
    return row({icon:gain?'up':'repeat',tone:gain?'gain':'',title:esc(r.name),sub:`<span style="color:${col}">${esc(br(r.nextDue))} · ${whenTxt(n).replace('vence','cai')}</span>`,end:`<span class="${gain?'gain':'loss'}">${gain?'+':'−'} ${money(r.amount)}</span>`,act:'editRecurring',id:r.id})}).join('');
  return card('repeat','Ganhos e gastos recorrentes',`<p class="hint" style="padding:10px 16px 0">Por mês: <strong class="gain">+ ${money(g)}</strong> · <strong class="loss">− ${money(l)}</strong></p>${rows}${add}`,`<button type="button" class="link" data-act="recurring">Ver todos${ic('chevron')}</button>`,true,'purple');
}
window.GastosLembretes={items,hour,assistCard,billsCard,editor,recurringCard,count:()=>open_().length};
try{save()}catch(e){}
})();
