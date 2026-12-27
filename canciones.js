/* Círculos Music · Canciones
   Con un círculo de cuatro acordes se arma una canción: se elige la nota, se cambia lo que no gusta,
   y se alterna con otra vuelta. Todo queda guardado en el dispositivo. */
(()=>{
'use strict';
const {KEYSETS,MODES,PC,LATIN,QUALITY}=window.Teoria,B=window.Banda,U=window.Anillo.util,lib=()=>window.CirculosChords;
const TAU=Math.PI*2,$=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d;}catch(e){return d;}},write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
let latin=(()=>{try{return localStorage.getItem('circulos-notation')==='latin';}catch(e){return false;}})();
const el={wheel:$('rueda'),hub:$('hub'),row:$('chordRow'),panel:$('panel'),hand:$('hand'),pasos:$('pasos')};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ───────── Los círculos ───────── */
const CIRC={major:[0,5,1,4],minor:[0,5,2,6]};                                         // DO LAm REm SOL7 · LAm FA DO SOL
const OTRAS={major:[[3,4,0,5],[5,3,0,4],[3,0,4,5]],minor:[[2,6,0,5],[5,6,0,2],[5,2,6,0]]};        // vueltas que empiezan por otro acorde
const CAMBIOS={major:[[5,2,3],[3,5],[5,0],[1,5],[3,1,2],[3,0,2],[4]],minor:[[2,5],[3,5],[0,6],[5,0],[6,2],[3,2],[4,2]]};   // por cuáles se puede cambiar cada uno
const ORDEN=[1,1,2,1,2];
const PASOS_N=5;
const nueva=()=>({mode:'major',pc:7,v1:null,v2:null,orden:ORDEN.slice(),letra:'',titulo:'',paso:0});
const MAX=8,SIETE=[0,3,6,2,5,1,4];                                                      // hasta ocho acordes por vuelta · los siete de la rueda, en un orden que suena bien
const lista=a=>Array.isArray(a)&&a.length>1&&a.length<=MAX&&a.every(i=>Number.isInteger(i)&&i>=0&&i<7)?a:null;
function limpia(o){const n=nueva();if(!o||typeof o!=='object')return n;
  if(o.mode==='minor')n.mode='minor';if(Number.isInteger(o.pc)&&o.pc>=0&&o.pc<12)n.pc=o.pc;n.v1=lista(o.v1);n.v2=lista(o.v2);
  if(Array.isArray(o.orden)){const p=o.orden.filter(x=>x===1||x===2).slice(0,12);if(p.length)n.orden=p;}
  if(typeof o.letra==='string')n.letra=o.letra.slice(0,6000);if(typeof o.titulo==='string')n.titulo=o.titulo.slice(0,80);if(Number.isInteger(o.paso)&&o.paso>=0&&o.paso<PASOS_N)n.paso=o.paso;return n;}
let X=limpia(read('circulos-cancion',null));
const keep=()=>write('circulos-cancion',X);
const ks=()=>KEYSETS[X.mode].find(k=>PC[k.tonic]===X.pc);
const note=n=>(latin?LATIN[n[0]]:n[0])+n.slice(1).replace(/#/g,'♯').replace(/b/g,'♭');
const chord=i=>{const r=ks().scale[i],q=X.mode==='major'&&i===4?'seven':MODES[X.mode].qualities[i];return{i,root:r,pc:PC[r],q};};
const sym=i=>{const c=chord(i);return note(c.root)+({minor:'m',diminished:'°',seven:'7'}[c.q]||'');};
const say=i=>{const c=chord(i);return `${note(c.root)} ${c.q==='seven'?'siete':QUALITY[c.q]}`;};
const keyName=()=>note(ks().tonic)+(X.mode==='minor'?' menor':'');
const base=()=>CIRC[X.mode];
const v1=()=>X.v1||base(),v2=()=>X.v2||OTRAS[X.mode][0],vuelta=n=>n===2?v2():v1();

/* ───────── La rueda ───────── */
const S={sel:0,orden:null,at:-1,glow:{},hub:null};
const place={x:0,y:0,L:0,to:null};let homeX=0,vis=null;
function layout(){
  const W=innerWidth,H=innerHeight,x0=homeX=$('songView').getBoundingClientRect().left,side=W>=900||(W>H&&W>=640);document.body.classList.toggle('panel-side',side);
  const top=el.pasos.getBoundingClientRect().bottom+(H<520?2:8),pw=side?el.panel.offsetWidth+28:0,bottom=side?H-22:H-el.panel.offsetHeight-14,w=W-x0-pw,h=bottom-top;
  place.to={x:x0+w/2,y:top+h/2,L:Math.max(46,Math.min(w/2-10,h/2-4,W>=900?400:330)/1.54)};if(!place.L||reduced.matches){Object.assign(place,place.to);stage();}vis?.poke();
}
function stage(){const s=el.wheel.style;s.setProperty('--x',(place.x-homeX).toFixed(1)+'px');s.setProperty('--y',place.y.toFixed(1)+'px');s.setProperty('--L',place.L.toFixed(2)+'px');}
/* Los números 1, 2, 3 y 4 junto a cada acorde: el orden en que se tocan */
function numeros(c,s,L,p){
  if(!S.orden)return;const n={},k={};S.orden.forEach(i=>{n[i]=(n[i]||0)+1;});
  S.orden.forEach((i,j)=>{k[i]=(k[i]||0)+1;const a=i*TAU/7-TAU/4+(k[i]-(n[i]+1)/2)*.36,on=j===S.at,r=L*(on?.105:.088),x=Math.cos(a)*L*.655,y=Math.sin(a)*L*.655;
    c.fillStyle=U.rgb(p.gl||p.on,on?1:.17);if(on)c.fillStyle=U.rgb(p.on);c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
    c.fillStyle=on?'#fff':U.rgb(p.gl||p.on);c.font=`700 ${(L*.115).toFixed(1)}px "Space Grotesk",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(j+1,x,y+L*.006);});
}
vis=window.Anillo($('vis'),{frame(dt){
    const t=place.to;if(t){const e=1-Math.exp(-dt*9);let m=false;for(const k of ['x','y','L']){const d=t[k]-place[k];if(Math.abs(d)>.05){place[k]+=d*e;m=true;}else place[k]=t[k];}if(m){stage();vis?.poke(300);}}
    if(Object.keys(S.glow).length)vis?.poke(500);const r=$('vis').getBoundingClientRect();return{x:place.x-r.left,y:place.y-r.top,L:place.L};},
  look:i=>({g:S.glow[i]||0}),over:numeros});
new ResizeObserver(layout).observe(el.panel);addEventListener('resize',layout);
el.row.innerHTML=Array.from({length:7},(_,i)=>`<button type="button" class="bar" data-degree="${i}" style="--i:${i}"><span class="bar-name"></span></button>`).join('');
function paint(){
  [...el.row.children].forEach((b,i)=>{const t=sym(i);b.firstChild.textContent=t;b.style.setProperty('--n',t.length);b.classList.toggle('active',i===S.sel);b.setAttribute('aria-label',say(i));});
  vis.i=S.sel;if(S.sel>=0)vis.to=S.sel*TAU/7-TAU/4;const t=S.sel>=0?sym(S.sel):note(ks().tonic),h=`<strong style="--n:${Math.max(2,t.length)}">${t}</strong>`;
  if(el.hub._h!==h){el.hub._h=h;el.hub.innerHTML=h;el.hub.classList.remove('in');void el.hub.offsetWidth;el.hub.classList.add('in');}
  vis.poke();
}
const sel=i=>{S.sel=i;paint();},hear=i=>B.acorde(chord(i),'guitar');
let onPick=null;
(()=>{
  let drag=null,tapped=0;const at=e=>{const dx=e.clientX-place.x,dy=e.clientY-place.y,r=Math.hypot(dx,dy)/place.L;return r>.76&&r<1.52?Math.round(((Math.atan2(dy,dx)+TAU/4+TAU)%TAU)/(TAU/7))%7:-1;};
  const go=i=>{rest();if(B.on&&!S.vivo)B.stop();onPick?.(i);};
  el.wheel.addEventListener('pointerdown',e=>{if(e.button>0)return;const i=at(e);if(i<0)return;e.preventDefault();tapped=Date.now();drag={id:e.pointerId,i};try{el.wheel.setPointerCapture(e.pointerId);}catch(x){}go(i);});
  el.wheel.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id||!S.slide)return;const i=at(e);if(i<0||i===drag.i)return;drag.i=i;go(i);});
  ['pointerup','pointercancel'].forEach(t=>el.wheel.addEventListener(t,e=>{if(drag&&e.pointerId===drag.id)drag=null;}));
  el.wheel.addEventListener('click',e=>{if(e.target.closest('.hub')){rest();if(!B.on&&S.sel>=0)hear(S.sel);return;}if(Date.now()-tapped<900)return;const b=e.target.closest('[data-degree]');if(b)go(Number(b.dataset.degree));});
})();

/* ───────── La mano ───────── */
el.hand.innerHTML=`<i></i><svg viewBox="-3 -2 60 68" aria-hidden="true"><defs><g id="apHand"><rect x="12" y="3" width="12" height="36" rx="6"/><rect x="23" y="22" width="11" height="26" rx="5.5"/><rect x="33" y="25" width="10.5" height="24" rx="5.25"/><rect x="42.5" y="29" width="9" height="20" rx="4.5"/><rect x="12" y="32" width="39.5" height="29" rx="13"/><rect x="3" y="34" width="12" height="25" rx="6" transform="rotate(-24 9 46)"/></g></defs><g fill="#171817" stroke="#171817" stroke-width="4" stroke-linejoin="round"><use href="#apHand"/></g><g fill="#fff"><use href="#apHand"/></g><path d="M23.5 30v8M33.5 32v7M42.5 35v6" fill="none" stroke="#171817" stroke-opacity=".38" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const hand={i:null,off:0};const guide=i=>{hand.i=i;hand.off=0;},rest=()=>{hand.off=performance.now()+2600;};
(function loop(now){requestAnimationFrame(loop);const on=hand.i!==null&&now>hand.off&&place.L>0&&!B.on;el.hand.classList.toggle('on',on);if(!on)return;
  const a=hand.i*TAU/7-TAU/4,r=place.L*1.03,f=reduced.matches?.3:(now/1300)%1;el.hand.style.transform=`translate(${(Math.cos(a)*r).toFixed(1)}px,${(Math.sin(a)*r).toFixed(1)}px)`;el.hand.style.setProperty('--p',f<.15?f/.15:f<.45?1:Math.max(0,1-(f-.45)/.25));})(0);

/* ───────── Piezas del panel ───────── */
const I={play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5Z"/></svg>',stop:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h12v12H6z"/></svg>',
  down:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M6 13.5l6 6 6-6"/></svg>',up:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M6 10.5l6-6 6 6"/></svg>',x:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>'};
let acts={},sonando='';
const play=(id,label,v='')=>{const on=B.on&&sonando===id+v;return `<button type="button" class="ap-play${on?' on':''}" data-a="${id}" data-v="${v}" data-t="${label}">${on?I.stop:I.play}<span>${on?'Parar':label}</span></button>`;};
const cuadros=(l,{pick=-1,mas=false}={})=>`<div class="ap-slots${mas&&l.length<5?' corta':''}" style="--k:${l.length}" data-l>${l.map((i,k)=>`<button type="button" data-a="slot" data-v="${k}" class="full${k===S.at?' at':''}${k===pick?' pick':''}" style="--c:var(--n${i})" aria-label="${k+1}, ${say(i)}"><small>${k+1}</small>${sym(i)}</button>`).join('')}${mas&&l.length<MAX?'<button type="button" class="mas" data-a="suma" aria-label="Sumar un acorde">+</button>':''}</div>`;
const marca=k=>el.panel.querySelectorAll('[data-l]>button').forEach((b,j)=>b.classList.toggle('at',j===k));
/* Dónde van los dedos */
const FAM={major:'mayor',minor:'m',diminished:'dim',seven:'7'};
const dibujo=i=>{const c=chord(i),e=lib()?.find(c.pc,FAM[c.q]),d=e&&lib().mini(e);if(!d)return null;
  const n=Math.max(3,Math.ceil((Math.max(...[...d.svg.matchAll(/cx="([\d.]+)"/g)].map(m=>+m[1]))-50)/25));d.svg=d.svg.replace(/viewBox="[^"]+"/,`viewBox="24 13 ${n*25+29} 112"`);   // solo los trastes que se usan, para que se vea grande
  return{e,...d};};
const pinta1=d=>(d?.svg||'<svg viewBox="0 0 104 112"></svg>')+(d?.desde>1?`<em>Traste ${d.desde}</em>`:'');
const digitos=l=>`<div class="ap-dedos" data-l>${l.map((i,k)=>`<button type="button" data-a="dedo" data-v="${k}" class="${k===S.at?'at':''}" aria-label="${k+1}, ${say(i)}"><span><small>${k+1}</small>${sym(i)}</span>${pinta1(dibujo(i))}</button>`).join('')}</div>`;
el.panel.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)acts[b.dataset.a]?.(b.dataset.v,b);});

/* ───────── Tocar ───────── */
/* partes: [{l:[grados], p:'e'|'c', n:índice}] · una sola función para un círculo o la canción entera */
function toca(id,partes,{loop=true,onBar,drums=true}={}){
  if(B.on&&sonando===id){B.stop();return;}
  B.stop();sonando=id;const seq=partes.flatMap(x=>x.l.map((i,k)=>({...chord(i),k,x})));
  B.play(seq,{style:'pop',inst:'guitar',loop,drums,onBar(_,c){S.at=c.k;S.sel=c.i;if(onBar)onBar(c);paint();marca(c.k);},onStop(){sonando='';S.at=-1;pinta();paint();}});
  pinta();
}
const comunes={
  slot(v){v=Number(v);const i=P().ver?.()[v];if(i!==undefined&&!B.on){sel(i);hear(i);}},
  dedo(v){const i=P().ver()[Number(v)],d=dibujo(i);B.stop();sel(i);if(d)lib().strum(d.e,d.i);else hear(i);}
};

/* ═════════ Los pasos ═════════ */
const escucha=i=>{sel(i);hear(i);},enVivo=()=>{if(B.on)B.set({lista:v1().map((i,k)=>({...chord(i),k}))});};
const PASOS=[
  {n:'Nota',titulo:'Elige una nota',texto:()=>`De ella sale todo el círculo. En guitarra, ${X.mode==='minor'?note('E')+'m':note('G')} es de los más fáciles para empezar.`,
    cuerpo:()=>'<div class="seg" id="modo" role="group" aria-label="Mayor o menor"></div><div class="notas" id="notas" role="group" aria-label="Nota"></div>',
    monta(){const f=window.Notas($('notas'),$('modo'),{name:pc=>note(KEYSETS[X.mode].find(k=>PC[k.tonic]===pc).tonic),pick:pc=>pon(pc,X.mode),mode:m=>pon(X.pc,m)});
      const pon=(pc,m)=>{if(m!==X.mode)X.v1=X.v2=null;X.pc=pc;X.mode=m;keep();S.orden=v1();S.sel=0;f(pc,m);el.panel.querySelector('.ap-text').textContent=P().texto();paint();hear(0);};f(X.pc,X.mode);},
    entra(){S.orden=v1();S.sel=0;S.slide=true;onPick=escucha;}},
  {n:'Círculo',titulo:()=>`El círculo de ${keyName()}`,texto(){return this.ok?'Dale cuatro golpes del pie a cada acorde y repite. Los otros tres vienen en el siguiente paso.':'Los siete acordes de la rueda combinan. Empieza por estos cuatro: tócalos en orden y vuelve al 1.';},ver:()=>base(),
    cuerpo(){return digitos(base())+play('p','Escuchar cómo suena');},
    entra(){const me=this,l=base();me.ok=false;let k=0;S.orden=l;S.sel=-1;guide(l[0]);acts.p=()=>{guide(null);toca('p',[{l}],{drums:false});};
      onPick=i=>{escucha(i);if(i===l[k%4])k++;else if(i===l[0])k=1;else return;S.at=(k-1)%4;marca(S.at);guide(k<5?l[k%4]:null);if(k===5&&!me.ok){me.ok=true;brilla();pinta();}};}},
  {n:'Cambios',titulo:'Cambia o suma acordes',texto:()=>S.pick>=0?`Toca en la rueda cuál va en lugar de ${sym(v1()[S.pick])}. Los marcados son buena opción.`:'Puedes usar los siete. Toca uno de estos para cambiarlo o + para sumar otro.',ver:()=>v1(),
    cuerpo(){return cuadros(v1(),{pick:S.pick,mas:true})+play('p','Escuchar')+`<div class="ap-tres"><button type="button" class="ap-soft" data-a="siete"${String(v1())===String(SIETE)?' disabled':''}>Los siete</button><button type="button" class="ap-soft" data-a="quita"${S.pick>=0&&v1().length>2?'':' disabled'}>Quitar</button><button type="button" class="ap-soft" data-a="base"${X.v1?'':' disabled'}>Como estaba</button></div>`;},
    entra(){S.orden=v1();S.vivo=true;
      const marcas=()=>{S.glow={};if(S.pick<0)return;const l=v1(),n=l.length,a=l[(S.pick+n-1)%n],b=l[(S.pick+1)%n],c=CAMBIOS[X.mode][l[S.pick]],d=c.filter(x=>x!==a&&x!==b);(d.length?d:c).forEach(x=>{S.glow[x]=1;});};
      const pon=l=>{X.v1=l&&String(l)!==String(base())?l:null;keep();S.orden=v1();marcas();enVivo();paint();pinta();};
      acts.slot=v=>{v=Number(v);S.pick=S.pick===v?-1:v;marcas();if(!B.on){sel(v1()[v]);if(S.pick>=0)hear(v1()[v]);}paint();pinta();};
      acts.p=()=>toca('p',[{l:v1()}]);acts.base=()=>{S.pick=-1;pon(null);};acts.siete=()=>{S.pick=-1;pon(SIETE.slice());if(!B.on)acts.p();};
      acts.quita=()=>{if(S.pick<0||v1().length<3)return;const l=v1().slice();l.splice(S.pick,1);S.pick=-1;if(!B.on)S.sel=l[0];pon(l);};
      acts.suma=()=>{const l=v1().slice();if(l.length>=MAX)return;const i=SIETE.find(x=>!l.includes(x))??0;l.push(i);S.pick=l.length-1;if(!B.on){S.sel=i;hear(i);}pon(l);};
      onPick=i=>{if(S.pick<0){if(!B.on)escucha(i);return;}const l=v1().slice();l[S.pick]=i;S.sel=i;if(!B.on)hear(i);pon(l);};}},
  {n:'Otra vuelta',titulo:'Arma otra vuelta',texto:'Así no suena siempre igual. Escoge una que empiece en otro acorde o arma la tuya tocando la rueda.',ver:()=>v2(),
    cuerpo(){return `${this.mia?cuadros(this.mia):''}<div class="ap-chips">${OTRAS[X.mode].map((l,k)=>{const on=B.on&&sonando==='c'+k;return `<button type="button" data-a="c" data-v="${k}" class="${!this.mia&&String(v2())===String(l)?'si':''}">${on?I.stop:I.play}<b>${l.map(sym).join(' ')}</b></button>`;}).join('')}</div>${play('ec','Escuchar las dos seguidas')}`;},
    entra(){const me=this;me.mia=X.v2&&!OTRAS[X.mode].some(l=>String(l)===String(X.v2))?X.v2.slice():null;S.orden=v2();S.sel=v2()[0];
      acts.c=k=>{const l=OTRAS[X.mode][k];X.v2=l.slice();keep();me.mia=null;S.orden=l;toca('c'+k,[{l}]);paint();};
      acts.ec=()=>toca('ec',[{l:v1()},{l:v2()}],{onBar(c){S.orden=c.x.l;}});
      acts.slot=v=>{const i=me.mia?.[Number(v)];if(i===undefined)return;B.stop();me.mia.splice(Number(v),1);if(!me.mia.length)me.mia=null;X.v2=lista(me.mia)?me.mia.slice():null;keep();S.orden=me.mia?me.mia.slice():v2();S.sel=S.orden[0];paint();pinta();};
      onPick=i=>{B.stop();escucha(i);if(!me.mia||me.mia.length>=MAX)me.mia=[];me.mia.push(i);S.orden=me.mia.slice();if(me.mia.length>1){X.v2=me.mia.slice();keep();}paint();pinta();};}},
  {n:'Tu canción',titulo:'',fin:true,ver:()=>v1(),
    cuerpo(){const fila=n=>`<div class="ap-fila v${n}" data-f="${n}" style="--f:${Math.ceil(vuelta(n).length/4)}"><i>${n}</i>${vuelta(n).map(i=>`<b>${sym(i)}</b>`).join('')}</div>`;
      return `<input id="titulo" class="ap-titulo" type="text" maxlength="80" autocomplete="off" placeholder="Ponle nombre" aria-label="Nombre de la canción" value="${esc(X.titulo)}">
        ${fila(1)}${fila(2)}
        <div class="ap-line"><p class="ap-label">Toca uno para cambiarlo</p><div class="ap-mm"><button type="button" class="mas" data-a="menos" aria-label="Quitar la última"${X.orden.length<2?' disabled':''}>−</button><button type="button" class="mas" data-a="mas" aria-label="Agregar una"${X.orden.length>11?' disabled':''}>+</button></div></div>
        <div class="ap-orden" role="group" aria-label="Orden de las vueltas">${X.orden.map((k,n)=>`<button type="button" class="v${k}${n===S.parte?' at':''}" data-a="cambia" data-v="${n}" aria-label="${n+1}: vuelta ${k}">${k}</button>`).join('')}</div>
        ${play('p','Escuchar completa')}
        <textarea id="letra" rows="3" maxlength="6000" placeholder="Escribe aquí la letra" aria-label="Letra">${esc(X.letra)}</textarea>
        <div class="ap-two"><button type="button" class="ap-soft" data-a="copia">Copiar</button><button type="button" class="ap-soft" data-a="otra">Empezar otra</button></div>`;},
    monta(){const l=$('letra'),alto=()=>{l.style.height='auto';l.style.height=Math.max(88,l.scrollHeight)+'px';};alto();$('titulo').addEventListener('input',e=>{X.titulo=e.target.value;keep();});l.addEventListener('input',()=>{X.letra=l.value;keep();alto();});fila(S.fila);},
    entra(){S.parte=-1;S.fila=0;S.orden=v1();onPick=escucha;
      acts.p=()=>toca('p',X.orden.map((k,n)=>({l:vuelta(k),p:k,n})),{loop:false,onBar(c){S.orden=c.x.l;S.fila=c.x.p;fila(c.x.p,c.k);if(S.parte!==c.x.n){S.parte=c.x.n;el.panel.querySelectorAll('.ap-orden>[data-v]').forEach((b,j)=>b.classList.toggle('at',j===S.parte));}}});
      const pon=()=>{B.stop();S.parte=-1;keep();pinta();};
      acts.cambia=v=>{v=Number(v);X.orden[v]=X.orden[v]===1?2:1;S.orden=vuelta(X.orden[v]);S.sel=S.orden[0];pon();paint();};acts.mas=()=>{if(X.orden.length<12)X.orden.push(X.orden[X.orden.length-1]===1?2:1);pon();};acts.menos=()=>{if(X.orden.length>1)X.orden.pop();pon();};
      let seguro=0;acts.otra=(v,b)=>{if(Date.now()-seguro>4000){seguro=Date.now();b.textContent='¿Borrar esta?';setTimeout(()=>{if(b.isConnected)b.textContent='Empezar otra';},4000);return;}B.stop();X=nueva();keep();ir(0);};
      acts.copia=async()=>{const t=[X.titulo||'Sin nombre',`Círculo de ${keyName()}`,'',`Vuelta 1: ${v1().map(sym).join('  ')}`,`Vuelta 2: ${v2().map(sym).join('  ')}`,`Orden: ${X.orden.join(' ')}`,...(X.letra.trim()?['',X.letra.trim()]:[])].join('\n');
        let ok=false;try{await navigator.clipboard.writeText(t);ok=true;}catch(e){const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.append(a);a.select();try{ok=document.execCommand('copy');}catch(x){}a.remove();}window.CirculosShell?.toast?.(ok?'Canción copiada':'No se pudo copiar');};}}
];
const fila=(n,k=-1)=>el.panel.querySelectorAll('.ap-fila').forEach(f=>{const on=B.on&&Number(f.dataset.f)===n;f.classList.toggle('on',on);[...f.querySelectorAll('b')].forEach((b,j)=>b.classList.toggle('at',on&&j===(k<0?S.at:k)));});
let paso=0;const P=()=>PASOS[paso];
const val=f=>typeof f==='function'?f.call(P()):f;
function brilla(){if(!reduced.matches){vis.wave.push({t:0,c:.1},{t:-.16,c:.4});vis.poke(1600);}navigator.vibrate?.(12);}
function pinta(){
  const p=P(),n=PASOS.length-1,y=el.panel.scrollTop,t=val(p.titulo),x=val(p.texto),activo=document.activeElement?.id;
  if(activo==='letra'||activo==='titulo'){                            // mientras se escribe no se toca el panel
    const b=el.panel.querySelector('.ap-play');if(b){const h=document.createElement('div');h.innerHTML=play(b.dataset.a,b.dataset.t,b.dataset.v);b.className=h.firstChild.className;b.innerHTML=h.firstChild.innerHTML;}if(!B.on)fila(0);return;}
  el.panel.innerHTML=`${t?`<h2>${t}</h2>`:''}${x?`<p class="ap-text">${x}</p>`:''}<div class="ap-body">${p.cuerpo?.()||''}</div>
    <div class="ap-foot"><button type="button" class="ap-back" data-a="atras"${paso?'':' hidden'}>Atrás</button>${p.fin?'':`<button type="button" class="ap-next ready" data-a="sigue">${paso===n-1?'Ver la canción':'Siguiente'}</button>`}</div>`;
  el.panel.classList.toggle('uno',!paso);el.panel.scrollTop=y;p.monta?.();
}
el.pasos.innerHTML=PASOS.map((p,i)=>`<button type="button" data-p="${i}" aria-label="${i+1}, ${p.n}"><i></i></button>`).join('');
el.pasos.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b&&Number(b.dataset.p)!==paso)ir(Number(b.dataset.p));});
function ir(n){
  B.stop();document.activeElement?.blur?.();paso=Math.max(0,Math.min(PASOS.length-1,n));X.paso=paso;keep();Object.assign(S,{orden:null,at:-1,glow:{},pick:-1,parte:-1,slide:false,vivo:false,sel:v1()[0]});guide(null);onPick=null;
  acts={...comunes,sigue:()=>ir(paso+1),atras:()=>ir(paso-1)};P().entra?.();el.panel.scrollTop=0;pinta();paint();
  [...el.pasos.children].forEach((b,i)=>{b.classList.toggle('ya',i<paso);b.classList.toggle('hoy',i===paso);if(i===paso)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
}
document.addEventListener('circulos:notation',e=>{latin=e.detail==='latin';paint();pinta();});
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName||''))return;if(e.key>='1'&&e.key<='7'){rest();onPick?.(e.key-1);}});
(()=>{const p=document.querySelector('.app-picker');if(!p)return;const b=document.createElement('button');b.type='button';b.className='app-choice tuto-menu-item';b.innerHTML='<span class="app-choice-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.6 2.6c-.8.4-1.2.9-1.2 1.8M12 16.9v.1"/></svg></span><strong>Ver tutorial</strong>';b.addEventListener('click',()=>{window.CirculosShell?.toggleMenu(false);ir(0);});p.appendChild(b);})();
window.Canciones={ir,get X(){return X;},S,get paso(){return paso;}};
ir(X.paso);layout();
lib()?.load().then(()=>{if(P().ver)pinta();}).catch(()=>{});
})();
