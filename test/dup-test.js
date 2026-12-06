// Teste do motor de duplicados. Uso: node test/dup-test.js
const C=require('../proj/assets/dup-core.js');
let fails=0;const t=(nome,cond)=>{console.log((cond?'ok     ':'FALHOU ')+nome);if(!cond)fails++};
const MIN=60000,H=60*MIN;let n=0;
const E=(o)=>({id:'e'+(++n),type:'loss',amount:4590,date:'2026-12-06',description:'',payment:'Não informado',category:'',created:1e12,...o});

// 1. toque duplo: igual em tudo, registrado com segundos de diferença
let g=C.findGroups([E({description:'Mercado',category:'expense0',payment:'Pix'}),E({description:'Mercado',category:'expense0',payment:'Pix',created:1e12+20000})],{min:'media'});
t('toque duplo = 1 grupo, confiança alta',g.length===1&&g[0].level==='alta'&&g[0].score>=95);
// 2. duas compras iguais no mesmo dia, horas depois: sinaliza, mas nunca como "alta"
g=C.findGroups([E({description:'Café',payment:'Pix'}),E({description:'Café',payment:'Pix',created:1e12+3*H})],{min:'media'});
t('compras iguais horas depois = só média',g.length===1&&g[0].level==='media');
// 3. valores diferentes
t('valores diferentes não agrupam',C.findGroups([E(),E({amount:4591})],{min:'baixa'}).length===0);
// 4. datas distantes (conta mensal legítima)
t('mesmo valor em meses diferentes não agrupa',C.findGroups([E({date:'2026-11-06'}),E({date:'2026-12-06'})],{min:'baixa'}).length===0);
// 5. ganho x gasto não são repetidos
t('ganho e gasto do mesmo valor não agrupam',C.findGroups([E(),E({type:'gain'})],{min:'baixa'}).length===0);
// 6. digitado à mão + notificação aceita minutos depois, texto diferente
g=C.findGroups([E({description:'Mercado',category:'expense0'}),E({description:'MERCADO EXTRA',category:'expense0',payment:'Cartão de crédito',created:1e12+4*MIN})],{min:'media'});
t('manual + notificação = grupo',g.length===1);
// 7. "não é duplicado" é respeitado
const a=E({description:'X',created:1e12}),b=E({description:'X',created:1e12+1000});
t('par ignorado some',C.findGroups([a,b],{min:'baixa',ignore:new Set([C.pairKey(a.id,b.id)])}).length===0);
// 8. três iguais = um grupo de 3; mantém o mais completo
const c1=E({description:'',created:1e12}),c2=E({description:'Padaria',category:'food',item:'Pão',created:1e12+5000}),c3=E({description:'',created:1e12+9000});
g=C.findGroups([c1,c2,c3],{min:'media'});
t('três iguais = grupo de 3',g.length===1&&g[0].members.length===3);
t('mantém o mais completo',g[0].keep===c2.id);
// 9. transferência entre contas próprias
const out=E({description:'Pix para mim',payment:'Pix'}),inn=E({type:'gain',description:'Pix recebido',payment:'Pix',created:1e12+MIN});
const tr=C.findTransfers([out,inn]);
t('saída+entrada iguais = possível transferência',tr.length===1&&tr[0].level==='alta');
t('cartão não vira transferência',C.findTransfers([E({payment:'Cartão de crédito'}),E({type:'gain'})]).length===0);
// 10. fila de notificações
const now=1.7e12;
const p1={id:'p1',pkg:'com.nu.production',type:'loss',amount:4590,desc:'MERCADO EXTRA',payment:'Cartão de crédito',ts:now};
const p2={id:'p2',pkg:'com.google.android.apps.walletnfcrel',type:'loss',amount:4590,desc:'Mercado Extra',payment:'Cartão de crédito',ts:now+30000};
let f=C.flagPending([p1,p2],[]);
t('banco + carteira: marca só a carteira',!f.p1&&f.p2&&f.p2.kind==='pending'&&f.p2.heat===4);
const ex=E({description:'Mercado extra',date:new Date(now).toISOString().slice(0,10),created:now-2*MIN});
f=C.flagPending([p1],[ex]);
t('notificação igual a lançamento existente é marcada',f.p1&&f.p1.kind==='entry'&&f.p1.entry.id===ex.id);
f=C.flagPending([{...p1,amount:9999}],[ex]);
t('valor diferente não é marcado',!f.p1);
f=C.flagPending([p1],[E({description:'Outra coisa',date:new Date(now-2*864e5).toISOString().slice(0,10),created:1})]);
t('só o mesmo valor, dia diferente = termômetro 1',f.p1&&f.p1.heat===1);
console.log(fails?`\n${fails} FALHA(S)`:'\nTODOS OS TESTES PASSARAM');process.exit(fails?1:0);
