'use strict';
/* Procurar lançamentos repetidos: tela de revisão. O cálculo está em dup-core.js.
   Nada é apagado sem confirmação; o que sai vai para a Lixeira (Ajustes) e pode voltar. */
(function(){
const C=window.DupCore;
PATHS.copy='<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>';
let tabSel='dup',picks={};              // picks: chave do grupo -> id a manter
const LV={alta:'Alta',media:'Média',baixa:'Baixa'};
const S=()=>data.settings;
const ignoreSet=()=>new Set(S().dupIgnore||[]);
const level=()=>S().dupLevel||'media';
const gkey=g=>g.members.map(m=>m.id).sort().join('+');
function analyze(){
  const ig=ignoreSet();
  return{groups:C.findGroups(data.entries,{ignore:ig,min:level()}),transfers:C.findTransfers(data.entries,{ignore:ig})};
}
const counts=()=>{const ig=ignoreSet();return{
  alta:C.findGroups(data.entries,{ignore:ig,min:'alta'}).length,
  tudo:C.findGroups(data.entries,{ignore:ig,min:'media'}).length,
  tr:C.findTransfers(data.entries,{ignore:ig}).length}};
const fmtDay=d=>d.split('-').reverse().join('/');
const hhmm=ts=>{const d=new Date(ts);return isNaN(d)||!ts?'':d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})};
const lvBadge=l=>`<span class="dup-badge dup-${l}">${LV[l]}</span>`;
function entryLine(e,g,checked){
  const gain=e.type==='gain';
  return `<div class="dup-row"><label class="dup-pick"><input type="radio" name="k-${esc(gkey(g))}" data-change="dupPick" data-g="${esc(gkey(g))}" value="${esc(e.id)}"${checked?' checked':''}><span><strong>${esc(catName(e))}${e.item?' · '+esc(e.item):''}</strong><small>${fmtDay(e.date)}${hhmm(e.created)?' às '+hhmm(e.created):''} · ${esc(e.payment||'Não informado')}${e.description?' · '+esc(e.description):''}</small></span></label><button type="button" class="btn sm" data-act="dupEdit" data-id="${esc(e.id)}">Editar</button></div>`;
}
function draw(){
  if(!openSheet('dups'))return;
  const {groups,transfers}=analyze(),lv=level();
  const chips=`<div class="dup-chips" role="group" aria-label="Sensibilidade">${[['alta','Só os certos'],['media','Prováveis'],['baixa','Também duvidosos']].map(([k,t])=>`<button type="button" class="chip${lv===k?' on':''}" data-act="dupLevel" data-v="${k}" aria-pressed="${lv===k}">${t}</button>`).join('')}</div>`;
  const tabs=`<div class="dup-tabs"><button type="button" class="chip${tabSel==='dup'?' on':''}" data-act="dupTab" data-v="dup">Repetidos (${groups.length})</button><button type="button" class="chip${tabSel==='tr'?' on':''}" data-act="dupTab" data-v="tr">Entrada × saída (${transfers.length})</button></div>`;
  let body;
  if(tabSel==='dup'){
    body=groups.length?groups.map(g=>{
      const k=gkey(g);if(!g.members.some(m=>m.id===picks[k]))picks[k]=g.keep;
      const extra=g.members.length-1;
      return `<section class="dup-card ${g.type==='gain'?'is-gain':'is-loss'}"><div class="dup-head"><strong class="${g.type==='gain'?'gain':'loss'}">${g.type==='gain'?'+':'−'} ${money(g.amount)}</strong>${g.exact?'<span class="dup-badge dup-exact">Idêntico</span>':''}${lvBadge(g.level)}<small>${g.members.length} lançamentos · ${g.score}%</small></div>
        ${g.members.map(m=>entryLine(m,g,m.id===picks[k])).join('')}
        <div class="dup-actions"><button type="button" class="btn" data-act="dupNot" data-g="${esc(k)}">Não é repetido</button><button type="button" class="btn primary" data-act="dupResolve" data-g="${esc(k)}">Manter o marcado e apagar ${extra===1?'o outro':extra+' outros'}</button></div></section>`;
    }).join(''):`<p class="text" style="margin-top:12px">Nenhum lançamento repetido encontrado${lv==='alta'?' com esta sensibilidade':''}. ${lv!=='baixa'?'Se quiser olhar também os duvidosos, mude a sensibilidade acima.':''}</p>`;
  }else{
    body=`<p class="hint">Uma saída e uma entrada do mesmo valor, no mesmo dia ou no dia seguinte, podem ser dinheiro que você mesmo passou de uma conta para outra. Nesse caso nenhum dos dois é gasto ou ganho de verdade.</p>`+(transfers.length?transfers.map(t=>`<section class="dup-card"><div class="dup-head"><strong>${money(t.loss.amount)}</strong>${lvBadge(t.level)}<small>${t.score}%</small></div>
      <div class="dup-row"><span class="dup-pick"><span><strong class="loss">Saída · ${esc(catName(t.loss))}</strong><small>${fmtDay(t.loss.date)} · ${esc(t.loss.payment||'')}${t.loss.description?' · '+esc(t.loss.description):''}</small></span></span></div>
      <div class="dup-row"><span class="dup-pick"><span><strong class="gain">Entrada · ${esc(catName(t.gain))}</strong><small>${fmtDay(t.gain.date)} · ${esc(t.gain.payment||'')}${t.gain.description?' · '+esc(t.gain.description):''}</small></span></span></div>
      <div class="dup-actions"><button type="button" class="btn" data-act="dupNot" data-g="${esc(t.loss.id+'+'+t.gain.id)}">Não é transferência</button><button type="button" class="btn primary" data-act="dupTransfer" data-id="${esc(t.loss.id)}" data-id2="${esc(t.gain.id)}">Apagar os dois</button></div></section>`).join(''):'<p class="text">Nenhum par encontrado.</p>');
  }
  const bulk=tabSel==='dup'&&C.findGroups(data.entries,{ignore:ignoreSet(),min:'alta'}).length?`<button type="button" class="btn" data-act="dupAuto">Resolver os certos</button>`:'';
  sheet('dups','Procurar duplicados',`<p class="hint" style="margin-top:12px">Compara valor (até os centavos), data, horário do registro, texto e forma de pagamento. O que for apagado vai para a Lixeira, em Ajustes.</p>${chips}${tabs}${body}`,bulk+`<button type="button" class="btn" data-act="close">Fechar</button>`);
}
function trashEntries(ids){
  const set=new Set(ids);let n=0;
  for(const e of data.entries.filter(e=>set.has(e.id))){data.trash.push({entry:{...e},deletedDate:today()});n++}
  data.entries=data.entries.filter(e=>!set.has(e.id));
  return n;
}
const groupByKey=k=>analyze().groups.find(g=>gkey(g)===k)||C.findGroups(data.entries,{ignore:ignoreSet(),min:'baixa'}).find(g=>gkey(g)===k);
function ignorePairs(ids){
  const a=S().dupIgnore=S().dupIgnore||[];
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){const k=C.pairKey(ids[i],ids[j]);if(!a.includes(k))a.push(k)}
  if(a.length>2000)a.splice(0,a.length-2000);
}
const done=msg=>{save();render();draw();if(msg)toast(msg)};
Object.assign(acts,{
  dupOpen:()=>{picks={};draw();if(!openSheet('dups')){sheet('dups','Procurar duplicados','');draw()}},
  dupTab:el=>{tabSel=el.dataset.v;draw()},
  dupLevel:el=>{S().dupLevel=el.dataset.v;save();draw()},
  dupEdit:el=>entryDialog(el.dataset.id),
  dupNot:el=>{const ids=el.dataset.g.split('+');ignorePairs(ids);done('Combinado: não será mais sugerido.')},
  dupResolve:async el=>{
    const g=groupByKey(el.dataset.g);if(!g)return;
    const keep=picks[el.dataset.g]||g.keep,drop=g.members.filter(m=>m.id!==keep).map(m=>m.id);
    if(!await ask({title:'Apagar repetido?',message:`Ficará só o lançamento marcado. ${drop.length===1?'O outro vai':drop.length+' outros vão'} para a Lixeira (dá para recuperar em Ajustes).`,ok:'Apagar'}))return;
    done(trashEntries(drop)+' lançamento(s) na Lixeira.');
  },
  dupTransfer:async el=>{
    if(!await ask({title:'Apagar os dois?',message:'Eram dinheiro seu passando de uma conta para outra. Os dois vão para a Lixeira (dá para recuperar em Ajustes).',ok:'Apagar os dois'}))return;
    done(trashEntries([el.dataset.id,el.dataset.id2]).toString()+' lançamentos na Lixeira.');
  },
  dupAuto:async()=>{
    const gs=C.findGroups(data.entries,{ignore:ignoreSet(),min:'alta'});if(!gs.length)return;
    const n=gs.reduce((s,g)=>s+g.members.length-1,0);
    if(!await ask({title:'Resolver os certos?',message:`${gs.length} grupo(s) de confiança alta: em cada um fica o lançamento mais completo e ${n} repetido(s) vão para a Lixeira.`,ok:'Resolver'}))return;
    const drop=[];for(const g of gs){const k=gkey(g);const keep=g.members.some(m=>m.id===picks[k])?picks[k]:g.keep;g.members.forEach(m=>{if(m.id!==keep)drop.push(m.id)})}
    done(trashEntries(drop)+' repetido(s) na Lixeira.');
  }
});
changeHandlers.dupPick=el=>{picks[el.dataset.g]=el.value};
const bc=onSheetClose;
onSheetClose=function(id){bc(id);if(id==='entry'&&openSheet('dups'))draw()};
window.GastosDup={analyze,counts,flagPending:(p)=>C.flagPending(p,data.entries,{ignore:ignoreSet()}),ignorePairs};
})();
