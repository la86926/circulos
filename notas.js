/* Círculos Music · elegir la nota
   Las doce notas siempre a la vista, acomodadas como en el piano, y Mayor o Menor. Un toque basta.
   Notas(cont, seg, {name(pc)→texto, pick(pc), mode(m)}) devuelve paint(pc, modo) */
window.Notas=(cont,seg,o)=>{
  'use strict';
  const COL={0:1,1:2,2:3,3:4,4:5,5:7,6:8,7:9,8:10,9:11,10:12,11:13},UP=new Set([1,3,6,8,10]);
  cont.innerHTML=Array.from({length:12},(_,pc)=>`<button type="button" data-pc="${pc}" class="${UP.has(pc)?'up':''}" style="--c:${COL[pc]}"></button>`).join('');
  if(seg)seg.innerHTML='<button type="button" data-mode="major">Mayor</button><button type="button" data-mode="minor">Menor</button>';
  cont.addEventListener('click',e=>{const b=e.target.closest('[data-pc]');if(b)o.pick(Number(b.dataset.pc));});
  seg?.addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(b)o.mode(b.dataset.mode);});
  return(pc,mode)=>{
    [...cont.children].forEach((b,i)=>{b.textContent=o.name(i);const on=i===pc;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
    seg?.querySelectorAll('[data-mode]').forEach(b=>{const on=b.dataset.mode===mode;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    if(cont.scrollWidth>cont.clientWidth+4){const b=cont.children[pc];cont.scrollTo({left:b.offsetLeft-(cont.clientWidth-b.offsetWidth)/2,behavior:'smooth'});}
  };
};
