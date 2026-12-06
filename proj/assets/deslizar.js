'use strict';
/* Trocar de página deslizando (Início, Extrato, Relatórios, Ajustes).
   A página acompanha o dedo em tempo real e a vizinha vem junto, já montada, por isso nada pesa durante o movimento:
   só se move com transform (GPU). Ao soltar, termina o movimento com a velocidade do dedo; só então o conteúdo real é trocado. */
(function(){
const order=()=>NAV.map(n=>n[0]);
const reduce=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE='cubic-bezier(.22,.8,.26,1)';
let busy=false;
const main=()=>document.getElementById('main');

/* O mesmo HTML que render() monta, mas para outra página (sem mexer na tela). */
function htmlFor(p){
  const keep=page;page=p;
  try{
    const showCta=p==='Início'||p==='Extrato',showPeriod=p!=='Ajustes';
    return `<div class="page-head"><h1>${TITLES[p]}</h1><p>${esc(subtitle())}</p></div>${showCta?`<div class="stack">${cta()}</div>`:''}${showPeriod?periodBar():''}${PAGES[p]()}`;
  }finally{page=keep}
}
function makeGhost(p){
  const m=main(),g=document.createElement('main');
  g.className='swipe-ghost';g.setAttribute('aria-hidden','true');
  const top=document.querySelector('.topbar')?.getBoundingClientRect().bottom||0;
  g.style.top=top+'px';
  g.innerHTML=htmlFor(p).replace(/ id="/g,' data-id-off="');   // sem ids repetidos
  document.body.append(g);
  return g;
}
const W=()=>Math.min(window.innerWidth,document.documentElement.clientWidth||window.innerWidth);

/* Termina o movimento: da posição atual (x) até a página vizinha (commit) ou de volta (cancela). */
function finish(cur,ghost,dir,x,commit,vel){
  if(commit)ghost.style.pointerEvents="none";
  const w=W(),target=commit?-dir*w:0,dist=Math.abs(target-x);
  const ms=Math.max(140,Math.min(360,vel>0.2?dist/vel:dist/w*380+90));
  const gFrom=dir*w+x,gTo=commit?0:dir*w;
  let a1=null,over=false;
  const done=()=>{
    if(over)return;over=true;
    if(a1)try{a1.cancel()}catch(e){}
    if(commit){
      const to=ghost.__page;
      page=to;window.scrollTo(0,0);render();
    }
    document.documentElement.classList.remove('swiping');
    cur.style.transform='';cur.style.willChange='';
    cur=main();cur.style.transform='';
    ghost&&ghost.remove();busy=false;
  };
  if(!cur.animate||reduce()){done();return}
  a1=cur.animate([{transform:`translate3d(${x}px,0,0)`},{transform:`translate3d(${target}px,0,0)`}],{duration:ms,easing:EASE,fill:'forwards'});
  if(ghost)ghost.animate([{transform:`translate3d(${gFrom}px,0,0)`},{transform:`translate3d(${gTo}px,0,0)`}],{duration:ms,easing:EASE,fill:'forwards'});
  a1.onfinish=done;a1.oncancel=done;
  if(commit){document.querySelectorAll('#nav button').forEach(b=>b.removeAttribute('aria-current'));const i=order().indexOf(ghost.__page);document.querySelectorAll('#nav button')[i]?.setAttribute('aria-current','page')}
}

/* Toque nos botões de baixo: mesmo movimento, sem dedo. */
acts.goto=el=>{
  const o=order(),i=o.indexOf(page),j=o.indexOf(el.dataset.v);
  if(j<0||j===i||busy)return;
  const dir=j>i?1:-1;
  if(reduce()){page=el.dataset.v;window.scrollTo(0,0);render();return}
  busy=true;document.documentElement.classList.add('swiping');
  const cur=main(),g=makeGhost(el.dataset.v);g.__page=el.dataset.v;
  cur.style.willChange='transform';g.style.willChange='transform';
  g.style.transform=`translate3d(${dir*W()}px,0,0)`;
  requestAnimationFrame(()=>finish(cur,g,dir,0,true,0));
};

/* ---- Gesto ---- */
let st=null;
const blocked=t=>!t||!t.closest||t.closest('dialog,input,textarea,select,[data-noswipe]')||(()=>{for(let e=t;e&&e!==document.body;e=e.parentElement){if(e.scrollWidth>e.clientWidth+4&&/(auto|scroll)/.test(getComputedStyle(e).overflowX))return true}return false})();
document.addEventListener('pointerdown',e=>{
  if(busy||e.pointerType==='mouse'&&e.button!==0||document.querySelector('dialog[open]')||blocked(e.target)){st=null;return}
  st={id:e.pointerId,x0:e.clientX,y0:e.clientY,t0:performance.now(),x:0,mode:'wait',last:{x:e.clientX,t:performance.now()},vel:0,raf:0,cur:main(),ghost:null,dir:0,pre:{}};
  // monta o HTML das páginas vizinhas já agora, antes de o dedo começar a mexer
  const o=order(),i=o.indexOf(page);
  setTimeout(()=>{if(!st)return;for(const j of [i-1,i+1])if(o[j]&&!st.pre[o[j]]){try{st.pre[o[j]]=htmlFor(o[j])}catch(err){}}},0);
},{passive:true});
document.addEventListener('pointermove',e=>{
  if(!st||e.pointerId!==st.id)return;
  const dx=e.clientX-st.x0,dy=e.clientY-st.y0,now=performance.now();
  if(st.mode==='wait'){
    if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){st=null;return}      // era rolagem vertical
    if(Math.abs(dx)<8)return;
    const o=order(),i=o.indexOf(page);st.dir=dx<0?1:-1;
    const j=i+st.dir,has=j>=0&&j<o.length;
    st.mode=has?'drag':'edge';
    if(has){
      const g=document.createElement('main');
      const top=document.querySelector('.topbar')?.getBoundingClientRect().bottom||0;
      g.className='swipe-ghost';g.setAttribute('aria-hidden','true');g.style.top=top+'px';
      g.innerHTML=(st.pre[o[j]]||htmlFor(o[j])).replace(/ id="/g,' data-id-off="');
      g.__page=o[j];document.body.append(g);st.ghost=g;g.style.willChange='transform';
      g.style.transform=`translate3d(${st.dir*W()}px,0,0)`;
    }
    st.cur.style.willChange='transform';document.documentElement.classList.add('swiping');
    st.x0=e.clientX;               // o movimento começa do zero, sem "salto"
    st.last={x:e.clientX,t:now};
  }
  try{st.cur.setPointerCapture&&0}catch(err){}
  let x=e.clientX-st.x0;
  const w=W();
  if(st.mode==='edge')x=x*0.28;                                  // sem página do lado: resiste e volta
  else x=Math.max(-w,Math.min(w,x)),(x*-st.dir<0)&&(x*=0.25);   // contra a direção: resistência
  st.x=x;
  const dt=now-st.last.t;if(dt>0){st.vel=0.8*st.vel+0.2*((e.clientX-st.last.x)/dt)}
  st.last={x:e.clientX,t:now};
  if(!st.raf)st.raf=requestAnimationFrame(()=>{
    if(!st)return;st.raf=0;
    st.cur.style.transform=`translate3d(${st.x}px,0,0)`;
    if(st.ghost)st.ghost.style.transform=`translate3d(${st.dir*W()+st.x}px,0,0)`;
  });
},{passive:true});
function end(cancel){
  if(!st)return;const s=st;st=null;
  if(s.raf)cancelAnimationFrame(s.raf);
  if(s.mode!=='drag'&&s.mode!=='edge'){return}
  busy=true;
  const w=W(),dirV=-s.vel;                       // vel > 0 = dedo indo para a direita
  const toward=s.dir*(-1);                       // sentido do dedo que leva à próxima página
  const fast=Math.abs(s.vel)>0.45&&Math.sign(s.vel)===toward;
  const far=Math.abs(s.x)>w*0.3&&Math.sign(s.x)===toward;
  const commit=!cancel&&s.mode==='drag'&&(fast||far);
  if(s.mode==='edge'){finish(s.cur,null,s.dir,s.x,false,Math.abs(s.vel));return}
  finish(s.cur,s.ghost,s.dir,s.x,commit,commit?Math.abs(s.vel):0);
}
document.addEventListener('pointerup',e=>{if(st&&e.pointerId===st.id)end(false)},{passive:true});
document.addEventListener('pointercancel',e=>{if(st&&e.pointerId===st.id)end(true)},{passive:true});
window.GastosSwipe={};
})();
