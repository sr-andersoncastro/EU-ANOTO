'use strict';
/* Deslizar para os lados troca de página (Início, Extrato, Relatórios, Ajustes), com animação.
   O mesmo efeito vale ao tocar nos botões de baixo. */
(function(){
const order=()=>NAV.map(n=>n[0]);
const reduce=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
let busy=false;
const mainEl=()=>document.getElementById('main');
async function go(to,dir){          // dir: +1 = próxima página (entra pela direita), -1 = anterior
  const m=mainEl();
  if(busy||!m||to===page)return;
  busy=true;
  const root=document.documentElement;root.style.overflowX='hidden';
  try{
    if(!reduce()&&m.animate){
      const w=Math.min(window.innerWidth,520)*.5;
      await m.animate([{transform:'translateX(0)',opacity:1},{transform:`translateX(${-dir*w}px)`,opacity:0}],{duration:140,easing:'ease-in'}).finished.catch(()=>{});
      page=to;window.scrollTo(0,0);render();
      const m2=mainEl();
      await m2.animate([{transform:`translateX(${dir*w}px)`,opacity:0},{transform:'translateX(0)',opacity:1}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'}).finished.catch(()=>{});
    }else{page=to;window.scrollTo(0,0);render()}
  }finally{root.style.overflowX='';busy=false}
}
// botões de baixo: mesma animação, na direção certa
acts.goto=el=>{const o=order(),i=o.indexOf(page),j=o.indexOf(el.dataset.v);if(j<0||j===i)return;go(el.dataset.v,j>i?1:-1)};

// gesto de deslizar
let sx=0,sy=0,st=0,track=false;
const blocked=t=>!t||!t.closest||t.closest('dialog,input,textarea,select,.tabs,.seg,[data-noswipe]')||(()=>{for(let e=t;e&&e!==document.body;e=e.parentElement){if(e.scrollWidth>e.clientWidth+4&&/(auto|scroll)/.test(getComputedStyle(e).overflowX))return true}return false})();
document.addEventListener('touchstart',e=>{
  track=false;if(e.touches.length!==1||document.querySelector('dialog[open]')||blocked(e.target))return;
  const t=e.touches[0];sx=t.clientX;sy=t.clientY;st=Date.now();track=true;
},{passive:true});
document.addEventListener('touchend',e=>{
  if(!track)return;track=false;
  const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy,dt=Date.now()-st;
  if(Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*1.6||dt>700)return;
  const o=order(),i=o.indexOf(page),j=i+(dx<0?1:-1);   // dedo para a esquerda = próxima
  if(j<0||j>=o.length)return;
  go(o[j],dx<0?1:-1);
},{passive:true});
document.addEventListener('touchcancel',()=>{track=false},{passive:true});
window.GastosSwipe={go};
})();
