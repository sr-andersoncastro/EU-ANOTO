'use strict';
/* O app aprende com as suas escolhas: se você põe "Padaria Pão Quente" em Alimentação,
   da próxima vez que aparecer esse nome (digitado ou vindo de notificação) ele já sugere Alimentação.
   Tudo fica só no aparelho, em data.settings.learn. */
(function(){
const STOPW=new Set(['compra','aprovada','aprovado','pix','de','da','do','das','dos','em','no','na','para','por','a','o','e','com','via','pagamento','cartao','credito','debito','loja','lojas','ltda','sa','me']);
function keyOf(desc){
  const t=normalized(desc||'').replace(/[^a-z0-9 ]+/g,' ').split(' ').filter(w=>w.length>=3&&!STOPW.has(w)&&!/^\d+$/.test(w));
  return t.slice(0,2).join(' ');
}
const L=()=>data.settings.learn=data.settings.learn||{};
function guess(type,desc){
  const k=keyOf(desc);if(!k)return null;
  const r=L()[k];
  if(!r)return null;
  const c=data.categories.find(c=>c.id===r.cat&&c.type===type&&!c.archived);
  return c?{category:c.id,item:''}:null;
}
function learn(e){
  if(!e||!e.description||/^other-/.test(e.category))return;
  const k=keyOf(e.description);if(!k)return;
  const m=L(),cur=m[k];
  if(cur&&cur.cat===e.category)cur.n=Math.min(999,cur.n+1);else m[k]={cat:e.category,n:1};
  const keys=Object.keys(m);if(keys.length>400)delete m[keys[0]];
}
const baseSubmit=submitEntry;
submitEntry=function(e){
  const before=new Set(data.entries.map(x=>x.id));
  baseSubmit(e);
  const saved=data.entries.filter(x=>!before.has(x.id)||x.id===draft.id);
  if(saved.length){saved.forEach(learn);save()}
};
function drawLearned(open){
  if(!open&&!openSheet('learned'))return;
  const m=L(),keys=Object.keys(m).sort();
  const rows=keys.map(k=>row({icon:'tag',title:esc(k),sub:esc(data.categories.find(c=>c.id===m[k].cat)?.name||'Categoria arquivada')+(m[k].n>1?` · ${m[k].n}×`:''),end:`<button type="button" class="btn sm" data-act="learnForget" data-k="${esc(k)}">Esquecer</button>`})).join('');
  sheet('learned','Categorias aprendidas',`<p class="hint" style="margin-top:12px">Quando um lançamento tem um desses nomes, o app já sugere a categoria. Ele aprende sozinho cada vez que você salva um lançamento.</p>${rows||'<p class="empty">Ainda não aprendeu nada. Salve alguns lançamentos com descrição.</p>'}`,keys.length?'<button type="button" class="btn danger" data-act="learnClear">Esquecer tudo</button>':'');
}
Object.assign(acts,{
  learnedOpen:()=>drawLearned(true),
  learnForget:el=>{delete L()[el.dataset.k];save();drawLearned();render()},
  learnClear:async()=>{if(!await ask({title:'Esquecer tudo?',message:'O app volta a sugerir categorias só pelas regras padrão.',ok:'Esquecer'}))return;data.settings.learn={};save();drawLearned();render()}
});
window.GastosLearn={learn,guess,count:()=>Object.keys(L()).length,keyOf};
})();
