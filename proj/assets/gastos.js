'use strict';
/* Eu Anoto Gastos: só o financeiro + leitura de notificações de bancos.
   Carregado depois do núcleo do Eu Anoto (core, ui, dialogs, export, device).
   A leitura acontece no Android (NotifService); aqui a pessoa confere e aceita. */
(function(){
const N=window.AndroidNotif||null;

/* ---------- Categorias para o que não tem dono ---------- */
function ensureGastos(){
  if(!data.categories.some(c=>c.id==='other-loss'))data.categories.push({id:'other-loss',name:'Outros gastos',type:'loss',items:[]});
  if(!data.categories.some(c=>c.id==='other-gain'))data.categories.push({id:'other-gain',name:'Outros ganhos',type:'gain',items:[]});
  data.settings.locationEnabled=false;          // este app não usa localização
}
const baseEnsure=ensureExtras;
ensureExtras=function(){baseEnsure();ensureGastos()};
ensureExtras();


/* ---------- Tema claro / escuro ---------- */
PATHS.moon='<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';
PATHS.sun='<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
const isDark=()=>document.documentElement.dataset.theme!=='light';
function setTheme(dark,persist){
  document.documentElement.dataset.theme=dark?'dark':'light';
  const tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content=dark?'#0a0b10':'#f3b995';
  if(persist){try{localStorage.setItem('gastos-theme',dark?'dark':'light')}catch(e){}}
  document.querySelectorAll('input[data-change="theme"]').forEach(i=>{i.checked=dark});
  const t=document.getElementById('themeIc');if(t)t.innerHTML=ic(dark?'moon':'sun');
  try{if(N&&N.setTheme)N.setTheme(dark)}catch(e){}
}
changeHandlers.theme=el=>setTheme(el.checked,true);
setTheme(isDark(),false);

/* ---------- Palpite de categoria pelo nome do estabelecimento ---------- */
const RULES=[
  ['fuel',/posto|combust|gasolin|etanol|shell|ipiranga|petrobras/],
  ['expense0',/mercad|supermerc|atacad|assai|carrefour|hortifruti|acougue|atacarejo|extra\b/],
  ['food',/restaur|lanch|pizza|burger|ifood|padaria|cafe|sorvet|acai|mcdonald|habib|churrasc/],
  ['expense4',/sabesp|copasa|sanepar|corsan|cedae|saneago|\bagua\b/],
  ['expense5',/energia|enel|cemig|cpfl|celesc|copel|equatorial|\bluz\b/],
  ['internet',/\bvivo\b|\bclaro\b|\btim\b|internet|telecom|\boi\b|telefone|celular/],
  ['subscriptions',/netflix|spotify|disney|prime video|youtube|globoplay|hbo|assinatura/],
  ['rent',/aluguel|condominio|imobiliar/],
  ['expense6',/seguro/],
  ['expense1',/oficina|mecanic|auto pecas|borracharia|pneu|lava jato/],
  ['leisure',/cinema|ingresso|show|steam|playstation|parque/]
];
function guessCategory(d){
  const t=normalized(d.desc||'');
  const learned=window.GastosLearn&&GastosLearn.guess(d.type,d.desc);
  if(learned)return learned;
  if(d.type==='gain'){
    if(/salario|folha de pagamento/.test(t)&&data.categories.some(c=>c.id==='clt'))return {category:'clt',item:'Salário mensal'};
    return {category:'other-gain',item:''};
  }
  for(const [id,re] of RULES)if(re.test(t)&&data.categories.some(c=>c.id===id&&c.type==='loss'&&!c.archived))return {category:id,item:''};
  return {category:'other-loss',item:''};
}
function localDay(ts){const d=new Date(ts||Date.now());return localDate(isNaN(d)?new Date():d)}
function toEntry(d){
  const g=guessCategory(d),acc=window.GastosContas?GastosContas.match(d.app):'';
  const pay=payMethods.includes(d.payment)&&d.payment!=='Não informado'?d.payment:(g.payment||'Não informado');
  const account=acc||g.account||'';
  return {...(account?{account}:{}),...(g.place?{place:g.place}:{}),id:uid(),type:d.type,category:g.category,item:g.item,amount:d.amount,date:localDay(d.ts),
    description:String(d.desc||'').slice(0,200),payment:pay,created:Date.now()};
}
function entryValid(e){return Number.isSafeInteger(e.amount)&&e.amount>0&&dateOK(e.date)&&data.categories.some(c=>c.id===e.category&&c.type===e.type)}

/* ---------- Fila vinda do Android ---------- */
let pend=[],editingNotif=null,lastKey='';
const readPending=()=>{if(!N)return[];try{const a=JSON.parse(N.pending());return Array.isArray(a)?a.filter(x=>x&&x.id&&Number.isSafeInteger(x.amount)&&x.amount>0):[]}catch(e){return[]}};
const dropIds=ids=>{if(N&&ids.length)N.remove(JSON.stringify(ids))};
const listenerOn=()=>{try{return !!(N&&N.listenerEnabled())}catch(e){return false}};
const when=ts=>{const d=new Date(ts);return isNaN(d)?'':d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})};

let flags={};
const hot=id=>(flags[id]?.heat||0)>=3;
const isPoss=d=>d.kind==='possible';
const possLabel=d=>d.type==='gain'?'Possível ganho':'Possível gasto';
const HC=['','#facc15','#fb923c','#f87171','#f99b9b'];
const thermo=h=>`<span class="thermo" title="${esc(GastosDupHeat[h])}" role="img" aria-label="Chance de repetido: ${h} de 4">${[1,2,3,4].map(i=>`<i style="${i<=h?'background:'+HC[h]+';box-shadow:0 0 6px '+HC[h]:''}"></i>`).join('')}</span>`;
const GastosDupHeat=DupCore.HEAT;
function addPending(list){
  let added=0;const done=[],made=[];
  for(const d of list){const e=toEntry(d);if(entryValid(e)){data.entries.push(e);made.push(e);added++;done.push(d.id)}}
  if(added){save();if(window.GastosOrc)GastosOrc.check(made)}
  dropIds(done);return added;
}
function refresh(force){
  pend=readPending();
  flags=GastosDup.flagPending(pend);
  const autos=data.settings.autoAdd?pend.filter(p=>p.type==='loss'&&p.kind!=='possible'&&!hot(p.id)):[];
  if(autos.length){const n=addPending(autos);pend=readPending();if(n){toast(n===1?'1 gasto adicionado das notificações.':n+' gastos adicionados das notificações.');render()}}
  const key=pend.map(p=>p.id).join(',')+'|'+listenerOn();
  if(force||key!==lastKey){lastKey=key;if(page==='Início'||page==='Ajustes')render();if(openSheet('notifset'))drawNotifSettings()}
}
window.gastosRefresh=()=>refresh(false);
setInterval(()=>{if(!document.hidden)refresh(false)},1200);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(false)});

/* ---------- Início: card de detectados / convite para ativar ---------- */
const signed=d=>(d.type==='gain'?'+ ':'− ')+money(d.amount);
function inboxCard(){
  flags=GastosDup.flagPending(pend);
  if(!N)return '';
  if(pend.length){
    const rows=pend.slice().sort((a,b)=>b.ts-a.ts).slice(0,20).map(d=>row({icon:d.type==='gain'?'up':'down',tone:d.type==='gain'?'gain':'',title:esc(d.desc||d.app),sub:esc(`${d.app} · ${when(d.ts)} · ${d.payment}`)+(isPoss(d)?`<br><strong style="color:var(--warn)">${possLabel(d)}</strong>`:'')+(flags[d.id]?`<br><span class="thermo-line">${thermo(flags[d.id].heat)}<strong style="color:${HC[flags[d.id].heat]}">${esc(GastosDupHeat[flags[d.id].heat])}</strong></span>`:d.type==='gain'?'<br><strong style="color:var(--accent-l)">Aguardando sua decisão</strong>':''),end:signed(d),endCls:d.type==='gain'?'gain':'loss',act:'notifOpen',id:d.id})).join('');
    return card('bell',`Conferência de lançamentos automáticos (${pend.length})`,rows,`<button type="button" class="link" data-act="notifScan">Revisar</button><button type="button" class="link" data-act="notifAll">Adicionar todos</button>`,true,'purple');
  }
  if(!listenerOn())return card('bell','Lançar sozinho pelas notificações',
    `<p class="text">Ative a leitura das notificações do seu banco e os gastos aparecem aqui prontos para confirmar.</p><div class="stack"><button type="button" class="btn primary block" data-act="notifSettings">Ativar leitura</button></div>`,'',false,'purple');
  return '';
}
const baseHome=PAGES['Início'];
function dupCard(){
  const n=GastosDup.counts().alta;if(!n)return '';
  return card('copy',`Possíveis lançamentos repetidos (${n})`,`<p class="text">Mesmo valor, mesmo dia e registrados quase na mesma hora.</p><div class="stack"><button type="button" class="btn primary block" data-act="dupOpen">Revisar</button></div>`,'',false,'red');
}
PAGES['Início']=()=>inboxCard()+dupCard()+baseHome();

/* ---------- Ajustes ---------- */
PAGES['Ajustes']=()=>{
  const due=data.recurring.filter(r=>r.active&&r.nextDue<=today()).length;
  const m=(icon,title,sub,act,end='')=>row({icon,title,sub,act,end:end||ic('chevron')});
  return card('tag','Cadastros',
      m('tag','Categorias e fontes de renda',`${data.categories.filter(c=>!c.archived).length} ativas`,'categories')+
      m('target','Orçamento mensal',`${Object.keys(data.budgets).length} limite(s)`,'budgets')+
      m('repeat','Contas recorrentes',due?`${due} vencida(s) ou vencendo`:`${data.recurring.length} cadastrada(s)`,'recurring')+
      m('wallet','Saldo inicial',money(data.opening),'opening')+
      m('copy','Procurar duplicados',(()=>{const c=GastosDup.counts();return c.tudo||c.tr?`${c.tudo} repetido(s) · ${c.tr} entrada×saída`:'Nenhum encontrado'})(),'dupOpen')+
      m('bell','Lembretes de pagamento',window.GastosLembretes&&GastosLembretes.count()?`${GastosLembretes.count()} a pagar`:'Boletos, cartão e contas','bills')+
      m('wallet','Contas e carteiras',window.GastosContas&&GastosContas.count()?`${GastosContas.count()} conta(s)`:'Nubank, dinheiro, Itaú…','accounts')+
      m('tag','O que o app aprendeu',`${GastosLearn.count()} nome(s)`,'learnedOpen')+
      m('trash','Lixeira',`${data.trash.length} lançamento(s)`,'trash'),'',true,'purple')+
    card('sliders','Aparência',
      row({icon:isDark()?'moon':'sun',title:'Modo escuro',sub:'Fundo preto com janelas flutuantes',end:`<label class="switch"><input type="checkbox" data-change="theme" aria-label="Modo escuro"${isDark()?' checked':''}><span></span></label>`}),'',true,'blue')+
    card('bell','Notificações',
      m('bell','Leitura das notificações',listenerOn()?'Ativada':'Desativada — toque para ativar','notifSettings'),'',true,'orange')+
    card('shield','Dados e privacidade',
      m('cloud','Backup e restauração','Salvar e restaurar um arquivo','backup'),'',true,'green')+
    `<p class="foot">Dados guardados neste aparelho. Faça backups regularmente.</p>`;
};
const subBase=subtitle;
subtitle=function(){return page==='Ajustes'?'Cadastros, notificações e backup':subBase()};
locHTML=function(){return ''};

/* ---------- Backup simples (sem Drive, senha ou biometria) ---------- */
drawBackup=function(){
  if(!openSheet('backup'))return;
  sheet('backup','Backup e restauração',`
    <p class="text" style="margin-top:12px">Seus dados ficam só neste aparelho. Se desinstalar o app ou trocar de celular, eles se perdem — por isso salve uma cópia de vez em quando e guarde no Drive, no e-mail ou no computador.</p>
    <div class="inline"><button type="button" class="btn" style="flex:1" data-act="backupManual">Salvar cópia</button><button type="button" class="btn" style="flex:1" data-act="restore">Restaurar</button></div>
    <p class="hint">Restaurar substitui os dados atuais pelos do arquivo.</p>`);
};

/* ---------- Revisão de um item ---------- */
const find=id=>pend.find(p=>p.id===id);
function openNotif(id){
  const d=find(id);if(!d)return;
  const g=guessCategory(d),c=data.categories.find(c=>c.id===g.category);
  sheet('notif',isPoss(d)?possLabel(d):d.type==='gain'?'Ganho detectado':'Gasto detectado',
    `<div class="kpis" style="margin-top:12px"><div class="kpi ${d.type==='gain'?'green':'orange'}" style="grid-column:1/-1"><span class="kpi-label">${esc(d.desc||d.app)}</span><strong class="kpi-value">${signed(d)}</strong><span class="kpi-sub">${esc(d.app)} · ${when(d.ts)} · ${esc(d.payment)} · ${esc(c?c.name:'')}</span></div></div>
     ${flags[d.id]?`<div class="notice" style="margin-top:12px;border-color:#f87171"><span class="thermo-line">${thermo(flags[d.id].heat)}<strong>${esc(GastosDupHeat[flags[d.id].heat])}</strong></span><br>${flags[d.id].kind==='entry'?`Já existe um lançamento igual: ${esc(catName(flags[d.id].entry))} de ${money(flags[d.id].entry.amount)} em ${flags[d.id].entry.date.split('-').reverse().join('/')}.`:`Outra notificação do mesmo valor chegou há poucos minutos (${esc(flags[d.id].other.app)}).`} Se for a mesma compra, toque em Ignorar.</div>`:''}${isPoss(d)?`<div class="notice" style="margin-top:12px;border-color:var(--warn)"><strong>${possLabel(d)}</strong><br>${d.type==='gain'?'Parece um dinheiro que entrou (estorno, reembolso, benefício...). Confirme se é seu antes de adicionar.':'Parece uma conta a pagar que ainda pode não ter sido paga. Adicione como gasto só quando pagar, ou ignore se já lançou.'} Ele não entra sozinho.</div>`:''}${d.type==='gain'&&!isPoss(d)?'<div class="notice" style="margin-top:12px"><strong>Dinheiro que entrou</strong><br>O app não sabe se isso é renda sua, um reembolso ou dinheiro de outra pessoa. Você decide: adicionar como ganho, editar antes ou ignorar. Se quiser, decida depois — ele fica guardado aqui.</div>':''}<p class="hint">Texto da notificação:</p><div class="notif-raw">${esc(d.text||'')}</div>`,
    `${d.type==='gain'||isPoss(d)?'<button type="button" class="btn block" data-act="close" style="flex-basis:100%">Decidir depois</button>':''}${isPoss(d)&&d.type==='loss'?`<button type="button" class="btn block" style="flex-basis:100%" data-act="notifRemind" data-id="${esc(d.id)}">Criar lembrete de pagamento</button>`:''}<button type="button" class="btn" data-act="notifSkip" data-id="${esc(d.id)}">Ignorar</button><button type="button" class="btn" data-act="notifEdit" data-id="${esc(d.id)}">Editar</button><button type="button" class="btn primary" data-act="notifAdd" data-id="${esc(d.id)}">Adicionar</button>`);
}
const afterChange=()=>{closeSheet('notif');pend=readPending();lastKey='';refresh(true)};
Object.assign(acts,{
  notifOpen:el=>openNotif(el.dataset.id),
  notifSkip:el=>{dropIds([el.dataset.id]);afterChange()},
  notifAdd:async el=>{const d=find(el.dataset.id);if(d&&hot(d.id)&&!await ask({title:'Adicionar mesmo assim?',message:'Parece repetir um lançamento ou outra notificação. Adicionar cria um segundo registro.',ok:'Adicionar'}))return;if(d){addPending([d]);toast('Lançamento adicionado.')}afterChange()},
  notifRemind:el=>{
    const d=find(el.dataset.id);if(!d)return;
    const t=today();let date=t;const m=/vence (\d{2})\/(\d{2})/.exec(d.desc||'');
    if(m){const y=Number(t.slice(0,4));let c=`${y}-${m[2]}-${m[1]}`;if(c<t)c=`${y+1}-${m[2]}-${m[1]}`;if(dateOK(c))date=c}
    else if(/vence amanh/.test(d.desc||'')){const x=new Date();x.setDate(x.getDate()+1);date=localDate(x)}
    const name=String(d.desc||'').replace(/\s*·\s*vence.*$/,'').trim()||d.app;
    closeSheet('notif');
    GastosLembretes.editor({name,amount:d.amount,date,kind:/boleto/i.test(name)?'boleto':'conta'});
  },
  notifEdit:el=>{
    const d=find(el.dataset.id);if(!d)return;
    closeSheet('notif');const e=toEntry(d);delete e.id;delete e.created;
    editingNotif=d.id;draft=e;moreOpen=false;entryForm();
  },
  notifAll:async()=>{
    const okList=pend.filter(p=>!hot(p.id)&&!isPoss(p)),skipped=pend.length-okList.length;
    if(!okList.length){notice('Nada para adicionar',skipped?'Os itens da fila parecem repetidos. Abra cada um para decidir.':'Fila vazia.');return}
    if(!await ask({title:'Adicionar todos?',message:`${okList.length} lançamento(s) serão adicionados com a categoria sugerida. Você pode editar depois no Extrato.${skipped?` ${skipped} provável(is) repetido(s) ficam de fora.`:''}`,ok:'Adicionar'}))return;
    const n=addPending(okList);toast(n+' lançamento(s) adicionado(s).');lastKey='';refresh(true);
  },
  notifSettings:()=>{if(!N){notice('Só no Android','A leitura de notificações funciona no aplicativo instalado no celular Android.');return}drawNotifSettings()}
});
/* Se o lançamento editado foi salvo, tira o item da fila. */
const baseSubmit=submitEntry;
submitEntry=function(e){
  const before=data.entries.length,id=editingNotif;
  baseSubmit(e);
  if(id&&data.entries.length>before){dropIds([id]);editingNotif=null;lastKey='';refresh(true)}
};
const baseClose=onSheetClose;
onSheetClose=function(id){baseClose(id);if(id==='entry')editingNotif=null};

/* ---------- Tela de ativação e apps monitorados ---------- */
function drawNotifSettings(){
  if(!N)return;
  const on=listenerOn(),apps=(()=>{try{return JSON.parse(N.apps())}catch(e){return[]}})();
  const sorted=apps.slice().sort((a,b)=>(b.installed-a.installed)||a.name.localeCompare(b.name));
  const sdk=(()=>{try{return N.sdk()}catch(e){return 0}})();
  const steps=on?'':`<ol class="notif-steps">
      ${sdk>=33?'<li>Toque em <strong>Abrir informações do app</strong>, depois no menu <strong>⋮</strong> (canto superior) e em <strong>Permitir configurações restritas</strong>. O Android exige isso para apps instalados fora da Play Store.</li>':''}
      <li>Toque em <strong>Liberar acesso</strong>, escolha <strong>Eu Anoto Gastos</strong> e ative.</li></ol>
    <div class="stack" style="margin-top:12px">${sdk>=33?'<button type="button" class="btn block" data-act="notifInfo">Abrir informações do app</button>':''}<button type="button" class="btn primary block" data-act="notifAccess">Liberar acesso</button></div>`;
  sheet('notifset','Leitura das notificações',`
    <p class="text" style="margin-top:12px"><strong>${on?'Leitura ativada':'Leitura desativada'}</strong></p>
    <p class="text">Quando seu banco avisa uma compra, Pix ou pagamento, o app reconhece o valor e deixa pronto para você confirmar. ${on?'':'Para funcionar, o Android pede sua permissão:'}</p>
    ${steps}
    ${on?`<div class="stack" style="margin-top:12px"><button type="button" class="btn primary block" data-act="notifScan">Revisar notificações perdidas</button></div><div class="notice" style="margin-top:12px"><strong>Está demorando para reconhecer?</strong><br>O Android pode "dormir" o app para economizar bateria. Em <strong>Abrir informações do app → Bateria</strong>, escolha <strong>Sem restrições</strong>.</div><div class="stack" style="margin-top:8px"><button type="button" class="btn block" data-act="notifInfo">Abrir informações do app</button></div>`:''}
    <h3>Apps lidos</h3>
    <p class="hint">Só as notificações destes apps são lidas. As de qualquer outro app são descartadas na hora, sem ler nem guardar.</p>
    ${sorted.map(a=>`<label class="app-line"><input type="checkbox" data-change="notifApp" data-pkg="${esc(a.pkg)}"${a.enabled?' checked':''}><span>${esc(a.name)}<small>${a.installed?'Instalado':'Não instalado'}</small></span></label>`).join('')}
    <h3>Ao detectar</h3>
    <label class="app-line"><input type="checkbox" data-change="autoAdd"${data.settings.autoAdd?' checked':''}><span>Adicionar gastos sozinho, sem perguntar<small>Só gastos. Pix recebido e outros ganhos sempre esperam a sua decisão.</small></span></label>
    <label class="app-line"><input type="checkbox" data-change="anyBills"${anyBills()?' checked':''}><span>Procurar contas a pagar em qualquer app<small>Luz, água, telefone, boletos. Olha só avisos de conta com vencimento e valor, de qualquer app; o resto é descartado. Eles aparecem como "Possível gasto" e nunca entram sozinhos.</small></span></label>
    <p class="hint">O app não tem acesso à internet: nada sai do seu aparelho. Só são guardados valor, nome do local, forma de pagamento e hora.</p>`);
}
Object.assign(acts,{notifScan:()=>{let n=-1;try{n=N&&N.rescan?N.rescan():-1}catch(e){}
  if(n<0)toast('Leitura desligada. Ative em Ajustes > Notificações.');else toast(n?`${n} notificação(ões) nova(s) encontrada(s).`:'Nenhuma notificação nova na bandeja.');refresh(true)},notifAccess:()=>N&&N.openAccessSettings(),notifInfo:()=>N&&N.openAppInfo()});
changeHandlers.notifApp=el=>{if(N)N.setApp(el.dataset.pkg,el.checked)};
const anyBills=()=>{try{return !!(N&&N.anyBills&&N.anyBills())}catch(e){return false}};
changeHandlers.anyBills=el=>{if(N&&N.setAnyBills)N.setAnyBills(el.checked)};
changeHandlers.autoAdd=el=>{data.settings.autoAdd=el.checked;save();if(el.checked)refresh(true)};

window.GastosCore={toEntry,guessCategory,inboxCard,dupCard};
render();refresh(true);
})();
