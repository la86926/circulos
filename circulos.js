/* Círculos Music · página principal
   La rueda muestra los siete acordes de la tonalidad. El nombre de arriba abre las veinticuatro tonalidades en la misma rueda.
   Guitarra, Piano y Progresiones se abren a un lado (o abajo en el teléfono) sin tapar la rueda. */
(()=>{
'use strict';
/* ───────── Teoría ───────── */
const KEYSETS={
  major:[['C','C D E F G A B'],['G','G A B C D E F#'],['D','D E F# G A B C#'],['A','A B C# D E F# G#'],['E','E F# G# A B C# D#'],['B','B C# D# E F# G# A#'],['F#','F# G# A# B C# D# E#'],['Db','Db Eb F Gb Ab Bb C'],['Ab','Ab Bb C Db Eb F G'],['Eb','Eb F G Ab Bb C D'],['Bb','Bb C D Eb F G A'],['F','F G A Bb C D E']],
  minor:[['C','C D Eb F G Ab Bb'],['G','G A Bb C D Eb F'],['D','D E F G A Bb C'],['A','A B C D E F G'],['E','E F# G A B C D'],['B','B C# D E F# G A'],['F#','F# G# A B C# D E'],['C#','C# D# E F# G# A B'],['G#','G# A# B C# D# E F#'],['Eb','Eb F Gb Ab Bb Cb Db'],['Bb','Bb C Db Eb F Gb Ab'],['F','F G Ab Bb C Db Eb']]
};
for(const m in KEYSETS)KEYSETS[m]=KEYSETS[m].map(([tonic,scale])=>({tonic,scale:scale.split(' ')}));
const MODES={
  major:{qualities:['major','minor','minor','major','major','minor','diminished'],degrees:['I','ii','iii','IV','V','vi','vii°'],functions:['Tónica','Supertónica','Mediante','Subdominante','Dominante','Superdominante','Sensible'],label:'mayor'},
  minor:{qualities:['minor','diminished','major','minor','minor','major','major'],degrees:['i','ii°','III','iv','v','VI','VII'],functions:['Tónica','Supertónica','Mediante','Subdominante','Dominante menor','Submediante','Subtónica'],label:'menor'}
};
const PROGS={
  major:[{n:'Pop',d:[0,4,5,3]},{n:'Clásica',d:[0,3,4,0]},{n:'Años 50',d:[0,5,3,4]},{n:'Jazz',d:[1,4,0]},{n:'Balada',d:[5,3,0,4]},{n:'Canon',d:[0,4,5,2,3,0,3,4]}],
  minor:[{n:'Clásica',d:[0,3,4,0]},{n:'Épica',d:[0,5,2,6]},{n:'Rock',d:[0,6,5,6]},{n:'Folk',d:[0,3,6,2]},{n:'Bolero',d:[0,3,1,4]}]
};
const PC={C:0,'B#':0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,Fb:4,'E#':5,F:5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:11,Cb:11};
const LATIN={C:'DO',D:'RE',E:'MI',F:'FA',G:'SOL',A:'LA',B:'SI'};
const INTERVALS={major:[0,4,7],minor:[0,3,7],diminished:[0,3,6]};
const QUALITY={major:'mayor',minor:'menor',diminished:'disminuido'};

/* ───────── Estado ───────── */
const store={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
const NOTATION_KEY='circulos-notation',KEY_KEY='circulos-key';
const state={mode:'major',keyIndex:0,degree:0,inversion:0,pos:0,view:null,keys:false,notation:store.get(NOTATION_KEY)==='latin'?'latin':'english'};
(()=>{const s=(store.get(KEY_KEY)||'').split(':');if(s[0]==='minor'||s[0]==='major'){state.mode=s[0];const i=Number(s[1]);if(i>=0&&i<12)state.keyIndex=i;}})();
let startView=null;
(()=>{                                       // enlaces compartidos: ?tono=G&escala=menor&acorde=5&inst=piano
  const q=new URLSearchParams(location.search);
  if(q.get('escala')==='menor')state.mode='minor';else if(q.get('tono'))state.mode='major';
  const tono=(q.get('tono')||'').replace('♯','#').replace('♭','b');
  if(tono){const pc=PC[tono.charAt(0).toUpperCase()+tono.slice(1)],i=KEYSETS[state.mode].findIndex(k=>PC[k.tonic]===pc);if(i>=0)state.keyIndex=i;}
  const d=Number(q.get('acorde'));if(d>=1&&d<=7){state.degree=d-1;startView=q.get('inst')==='piano'?'piano':'guitar';}
})();
const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const el={home:$('circlesView'),wheel:$('rueda'),hub:$('hub'),row:$('chordRow'),ring:$('keyRing'),keyBtn:$('keyBtn'),keyNote:$('keyNote'),dock:$('dock'),panel:$('panel'),inst:$('instrumento'),progsBox:$('progresiones'),progs:$('progList'),
  title:$('circleChordTitle'),guitarPanel:$('guitarPanel'),pianoPanel:$('pianoPanel'),piano:$('pianoKeyboard'),pianoNotes:$('pianoVoicingText'),neck:$('neck'),pick:$('posPick'),posLabel:$('posLabel')};

const key=()=>KEYSETS[state.mode][state.keyIndex],mode=()=>MODES[state.mode];
function note(n){const acc=n.slice(1).replace(/#/g,'♯').replace(/b/g,'♭');return (state.notation==='english'?n[0]:LATIN[n[0]])+acc;}
function chords(){const k=key(),m=mode();return k.scale.map((root,i)=>({index:i,root,rootPc:PC[root],quality:m.qualities[i],degree:m.degrees[i],functionName:m.functions[i],notes:[k.scale[i],k.scale[(i+2)%7],k.scale[(i+4)%7]]}));}
const selected=()=>chords()[state.degree];
const symbol=c=>note(c.root)+(c.quality==='minor'?'m':c.quality==='diminished'?'°':'');
const longName=c=>`${note(c.root)} ${QUALITY[c.quality]}`;
const tonicPc=()=>PC[key().tonic];
const tone=i=>`var(--n${i})`;
/* La rueda de tonalidades: afuera las mayores y adentro su relativa menor */
const slotOfKey=()=>state.mode==='major'?state.keyIndex:12+(state.keyIndex+9)%12;
const NS='http://www.w3.org/2000/svg';
const S=(n,a={},kids=[])=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);kids.forEach(c=>e.appendChild(c));return e;};
const PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5Z"/></svg>',STOP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h12v12H6z"/></svg>';

/* ───────── Sonido ───────── */
const piano=()=>window.CirculosPiano;
const pianoOpen=()=>state.view==='piano';
function triadMidis(c,inv=0){const n=INTERVALS[c.quality].map(i=>60+c.rootPc+i);for(let i=0;i<inv;i++)n.push(n.shift()+12);return n;}
/* Suena con el instrumento que se está viendo */
function sound(c,{changed=false}={}){
  if(state.view==='guitar'&&neck&&triad()){strum();return;}
  const bass=36+c.rootPc+(c.rootPc<4?12:0);
  piano()?.play(pianoOpen()&&changed?[bass]:[bass,...triadMidis(c,pianoOpen()?state.inversion:0)],{roll:.028,velocity:.78});   // con el piano abierto, el teclado toca las demás notas
}

/* ═════════ La rueda ═════════ */
const TAU=Math.PI*2;
const place={x:0,y:0,L:0,to:null};let homeX=0;
function layout(){
  const W=innerWidth,H=innerHeight,x0=homeX=el.home.getBoundingClientRect().left,side=W>=900||(W>H&&W>=640),open=!!state.view;
  document.body.classList.toggle('panel-side',side);
  const top=el.keyBtn.getBoundingClientRect().bottom+(H<520?0:8),pw=open&&side?el.panel.offsetWidth+28:0;
  const bottom=open&&!side?H-el.panel.offsetHeight-14:(side||!open)?el.dock.getBoundingClientRect().top-10:H;
  const w=W-x0-pw,h=bottom-top;
  place.to={x:x0+w/2,y:top+h/2,L:Math.max(56,Math.min(w/2-10,h/2-4,W>=900?400:330)/1.52)};
  if(!place.L||reduced.matches){Object.assign(place,place.to);stage();}
  vis?.poke();
}
function stage(){const s=el.wheel.style;s.setProperty('--x',(place.x-homeX).toFixed(1)+'px');s.setProperty('--y',place.y.toFixed(1)+'px');s.setProperty('--L',place.L.toFixed(2)+'px');}
let vis=null;
vis=window.Anillo($('vis'),{frame(dt){
  const t=place.to;if(t){const e=1-Math.exp(-dt*9);let move=false;for(const k of ['x','y','L']){const d=t[k]-place[k];if(Math.abs(d)>.05){place[k]+=d*e;move=true;}else place[k]=t[k];}if(move){stage();vis?.poke(300);}}
  const r=$('vis').getBoundingClientRect();return{x:place.x-r.left,y:place.y-r.top,L:place.L};
}});
new ResizeObserver(layout).observe(el.panel);addEventListener('resize',layout);

function buildRing(){
  el.ring.innerHTML=[0,1].map(r=>Array.from({length:12},(_,i)=>`<button type="button" class="key-btn${r?' in':''}" data-slot="${r*12+i}" style="--i:${i}"></button>`).join('')).join('');
  el.row.innerHTML=Array.from({length:7},(_,i)=>`<button type="button" class="bar" data-degree="${i}" style="--i:${i}"><span class="bar-name"></span></button>`).join('');
}
function paintRow(){
  chords().forEach((c,i)=>{const b=el.row.children[i],t=symbol(c);b.firstChild.textContent=t;b.style.setProperty('--n',t.length);b.setAttribute('aria-label',`${longName(c)}, ${c.functionName}`);});syncRow();
}
function syncRow(){[...el.row.children].forEach((b,i)=>{const on=i===state.degree;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});vis.i=state.degree;if(!state.keys)vis.to=state.degree*TAU/7-TAU/4;vis.poke();}
function paintKeys(){
  [...el.ring.children].forEach((b,s)=>{const m=s<12?'major':'minor',k=KEYSETS[m][s<12?s:(s+3)%12],t=note(k.tonic)+(m==='minor'?'m':'');b.textContent=t;b.style.setProperty('--n',t.length);b.setAttribute('aria-label',`${note(k.tonic)} ${MODES[m].label}`);const on=s===slotOfKey();b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
  vis.key=slotOfKey();if(state.keys)vis.to=(slotOfKey()%12)*TAU/12-TAU/4;vis.poke();
}
function paintHub(){
  const c=selected(),k=key(),t=state.keys?note(k.tonic):symbol(c);
  el.hub.innerHTML=`<strong style="--n:${t.length}">${t}</strong><span>${state.keys?mode().label:c.notes.map(note).join('&ensp;')}</span>`;
  el.hub.setAttribute('aria-label',state.keys?`${note(k.tonic)} ${mode().label}, ver sus acordes`:`Escuchar ${longName(c)}`);
  el.hub.classList.remove('in');void el.hub.offsetWidth;el.hub.classList.add('in');
}
function setKeys(open){
  if(open===state.keys)return;state.keys=open;vis.k=open?1:0;stopProg();
  el.row.hidden=open;el.ring.hidden=!open;el.keyBtn.setAttribute('aria-expanded',String(open));el.home.classList.toggle('is-keys',open);
  paintKeys();syncRow();paintHub();
}
function setKey(slot,{play=true}={}){
  stopProg();state.mode=slot<12?'major':'minor';state.keyIndex=slot<12?slot:(slot+3)%12;
  state.degree=0;state.inversion=0;state.pos=0;store.set(KEY_KEY,`${state.mode}:${state.keyIndex}`);render();
  if(play)sound(selected(),{changed:true});
}
function pickDegree(i){
  const changed=i!==state.degree;state.degree=i;if(changed){state.inversion=0;state.pos=0;renderChord();}
  syncRow();sound(selected(),{changed});
}
/* Se toca con el dedo en cualquier punto de la rueda; al deslizar, los acordes van sonando como en un instrumento */
(()=>{
  let drag=null;
  const at=e=>{const dx=e.clientX-place.x,dy=e.clientY-place.y,r=Math.hypot(dx,dy)/place.L,a=(Math.atan2(dy,dx)+TAU/4+TAU)%TAU;
    if(state.keys)return r>.54&&r<1.42?(r<.893?12:0)+Math.round(a/(TAU/12))%12:-1;
    return r>.76&&r<1.52?Math.round(a/(TAU/7))%7:-1;};
  el.wheel.addEventListener('pointerdown',e=>{
    if(e.button>0)return;const i=at(e);if(i<0)return;e.preventDefault();tapped=Date.now();
    drag={id:e.pointerId,i};try{el.wheel.setPointerCapture(e.pointerId);}catch(x){}
    stopProg();state.keys?setKey(i):pickDegree(i);
  });
  el.wheel.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const i=at(e);if(i<0||i===drag.i)return;drag.i=i;navigator.vibrate?.(4);state.keys?setKey(i):pickDegree(i);});
  const end=e=>{if(!drag||e.pointerId!==drag.id)return;drag=null;if(state.keys&&e.type==='pointerup')setTimeout(()=>{if(!drag)setKeys(false);},420);};
  el.wheel.addEventListener('pointerup',end);el.wheel.addEventListener('pointercancel',end);
  let tapped=0;                              // teclado y lectores de pantalla
  el.wheel.addEventListener('click',e=>{
    if(e.target.closest('.hub')){stopProg();if(state.keys)setKeys(false);else sound(selected());return;}
    if(Date.now()-tapped<900)return;
    const b=e.target.closest('[data-degree],[data-slot]');if(!b)return;stopProg();
    if(b.dataset.slot!==undefined){setKey(Number(b.dataset.slot));setKeys(false);}else pickDegree(Number(b.dataset.degree));
  });
})();
el.keyBtn.addEventListener('click',()=>setKeys(!state.keys));
const step=d=>{const s=slotOfKey();setKey((s<12?0:12)+(s%12+d+12)%12);};
$('keyPrev').addEventListener('click',()=>step(-1));$('keyNext').addEventListener('click',()=>step(1));
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||document.body.classList.contains('tuto-on')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName||''))return;
  if(e.key>='1'&&e.key<='7'){if(!state.keys)pickDegree(e.key-1);}
  else if(e.key==='ArrowRight')step(1);else if(e.key==='ArrowLeft')step(-1);
  else if(e.key===' '&&!e.target.closest?.('button,a')){e.preventDefault();sound(selected());}
  else if(e.key==='Escape'){if(state.keys)setKeys(false);else if(state.view&&!document.querySelector('.side-menu.open,#gift-ui-portal.open'))setView(null);}
});

/* ═════════ Escala y progresiones ═════════ */
let run=null;
function renderProgs(){
  const list=chords(),cell=(txt,sub,col,attr)=>`<button class="cell" type="button" style="--note:${col}" ${attr}><b>${txt}</b><small>${sub}</small></button>`;
  const scale=`<div class="prog is-scale" data-run="scale"><button class="prog-play" type="button" aria-label="Escuchar la escala">${PLAY}</button><h3>Escala</h3><div class="cells">${key().scale.map((n,i)=>cell(note(n),i+1,'var(--n0)',`data-note="${i}" aria-label="Nota ${note(n)}"`)).join('')}</div></div>`;
  el.progs.innerHTML=scale+PROGS[state.mode].map((p,i)=>`<div class="prog" data-run="${i}"><button class="prog-play" type="button" aria-label="Escuchar la progresión ${p.n}">${PLAY}</button><h3>${p.n}</h3><div class="cells">${p.d.map(d=>cell(symbol(list[d]),list[d].degree,tone(d),`data-chord="${d}" aria-label="${longName(list[d])}"`)).join('')}</div></div>`).join('');
}
function stopProg(){
  if(!run)return;run.timers.forEach(clearTimeout);const r=run;run=null;
  document.querySelectorAll('.cell.on').forEach(c=>c.classList.remove('on'));
  const b=r.row?.querySelector('.prog-play');if(b)b.innerHTML=PLAY;r.row?.classList.remove('is-playing');
}
function scaleMidis(){
  const s=key().scale,start=48+tonicPc()+(tonicPc()>6?0:12);let prev=start-1;
  const m=s.map(n=>{let x=prev+1;while(x%12!==PC[n])x++;prev=x;return x;});return [...m,m[0]+12];
}
async function playRow(row){
  const same=run&&run.row===row;stopProg();if(same)return;
  const me=run={row,timers:[]};row.classList.add('is-playing');row.querySelector('.prog-play').innerHTML=STOP;
  await piano()?.ready?.();if(run!==me)return;
  const cells=[...row.querySelectorAll('.cell')],at=(ms,f)=>me.timers.push(setTimeout(f,ms));
  const on=i=>{cells.forEach((c,k)=>c.classList.toggle('on',k===i));};
  if(row.dataset.run==='scale'){const m=scaleMidis();m.forEach((x,i)=>at(i*300,()=>{piano().play(x,{velocity:.72});on(i%7);vis.to=(i%7)*TAU/7-TAU/4;vis.poke();}));at(m.length*300+300,()=>{stopProg();syncRow();});}
  else{const d=PROGS[state.mode][Number(row.dataset.run)].d;d.forEach((deg,i)=>at(i*1000,()=>{on(i);pickDegree(deg);}));at(d.length*1000+250,stopProg);}
}
el.progs.addEventListener('click',e=>{
  if(e.target.closest('.prog-play')){playRow(e.target.closest('.prog'));return;}
  const c=e.target.closest('.cell');if(!c)return;stopProg();
  c.classList.add('on');setTimeout(()=>c.classList.remove('on'),600);
  if(c.dataset.note!==undefined)piano()?.play(scaleMidis()[Number(c.dataset.note)],{velocity:.75});else pickDegree(Number(c.dataset.chord));
});

/* ═════════ El acorde elegido ═════════ */
function renderChord(){
  const c=selected();el.title.textContent=longName(c);paintHub();
  renderPiano();renderNeck();
  announce();
}
/* Lo que se está viendo: el corazón guarda el acorde o, si se eligió otra, esa posición o inversión */
function announce(){const c=selected();window.circulosChord={name:longName(c),rootPc:c.rootPc,quality:c.quality,degree:c.index,view:state.view,pos:state.pos,inv:state.inversion};document.dispatchEvent(new CustomEvent('circulos:chord'));}

/* ═════════ El mástil: uno solo, y la posición se desliza por él ═════════ */
const OPEN=[64,59,55,50,45,40],FRETS=22;            // 1.ª a 6.ª cuerda
let neck=null;
const lib=()=>window.CirculosChords;
const triad=()=>{const c=selected();return lib()?.findTriad(c.rootPc,c.quality)||null;};
const tokens=p=>p.x.trim().split(/\s+/).map(v=>v.toLowerCase()==='x'?null:Number(v));
function buildNeck(){
  const box=el.neck,W=Math.round(box.clientWidth);if(!W)return;
  const small=true,L=30,FW=Math.max(54,(W-L)/5.35),GAP=innerHeight<700?25:W<380?29:32,T=GAP*.6,H=GAP*5+T*2,V=W-L,NUT=14,NW=5;
  const board=S('g',{class:'n-move'}),fy=i=>T+i*GAP;
  board.appendChild(S('rect',{class:'n-nut',x:NUT-NW,y:0,width:NW,height:H}));
  for(let f=1;f<=FRETS;f++){
    board.appendChild(S('rect',{class:'n-fret',x:NUT+f*FW-1,y:0,width:2,height:H}));
    const cx=NUT+(f-.5)*FW;
    if([3,5,7,9,15,17,19,21].includes(f))board.appendChild(S('circle',{class:'n-inlay',cx,cy:H/2,r:GAP*.15}));
    if(f===12)[1.5,3.5].forEach(k=>board.appendChild(S('circle',{class:'n-inlay',cx,cy:fy(k),r:GAP*.15})));
    const t=S('text',{class:'n-num',x:cx,y:H+(small?22:28)});t.textContent=f;board.appendChild(t);
  }
  const strings=OPEN.map((_,i)=>S('path',{class:'n-string','stroke-width':1+i*.42,d:`M0 ${fy(i)}H${V}`}));
  const barre=S('rect',{class:'n-barre',width:GAP*.62,rx:GAP*.31});
  const dots=OPEN.map((_,i)=>{const t=S('text',{});const g=S('g',{class:'n-dot','data-s':i},[S('circle',{r:GAP*.43}),t]);g.style.transform=`translate(${NUT+FW/2}px,${fy(i)}px) scale(0)`;return{g,t};});
  const over=S('g',{class:'n-move'},[barre,...dots.map(d=>d.g)]);
  const hits=S('g',{},OPEN.map((_,i)=>S('rect',{class:'n-hit','data-s':i,x:0,y:fy(i)-GAP/2,width:V,height:GAP})));
  const win=S('svg',{x:L,y:0,width:V,height:H+(small?30:38),class:'n-win'},[S('rect',{class:'n-board',width:V,height:H,rx:18}),board,...strings,over,hits]);
  const left=OPEN.map((_,i)=>{const t=S('text',{class:'n-tab',x:L/2-2,y:fy(i)});return t;});
  const svg=S('svg',{width:W,height:H+(small?30:38),viewBox:`0 0 ${W} ${H+(small?30:38)}`,role:'img'},[...left,win]);
  box.replaceChildren(svg);
  neck={W,L,V,FW,GAP,T,H,NUT,fy,board,over,barre,dots,strings,left,svg,cam:0,frets:[]};
}
function renderNeck(animate=true){
  const entry=triad();
  if(!entry){lib()?.load().then(()=>{if(triad())renderNeck(false);}).catch(()=>{el.posLabel.textContent='No se pudieron cargar las posiciones, revisa tu conexión';});return;}
  if(!neck)buildNeck();if(!neck)return;
  state.pos=Math.min(state.pos,entry.p.length-1);
  const n=neck,p=entry.p[state.pos],fr=tokens(p),on=fr.filter(f=>f>0),lo=on.length?Math.min(...on):1,hi=on.length?Math.max(...on):1;
  const total=n.NUT+FRETS*n.FW;let cam=0;
  if(n.NUT+hi*n.FW>n.V)cam=n.NUT+(lo+hi-1)/2*n.FW-n.V/2;else if(n.V>800&&lo>6)cam=0;
  cam=Math.max(0,Math.min(total-n.V,cam));n.cam=cam;n.frets=fr;
  n.svg.classList.toggle('no-anim',!animate);
  [n.board,n.over].forEach(g=>g.style.transform=`translateX(${-cam}px)`);
  const c=selected(),byPc=new Map(c.notes.map(x=>[PC[x],x]));
  fr.forEach((f,i)=>{
    const d=n.dots[i],pc=(OPEN[i]+(f||0))%12,nm=byPc.get(pc);
    if(f>0){d.g.classList.toggle('root',pc===c.rootPc);d.t.textContent=nm?note(nm):'';d.t.classList.toggle('long',d.t.textContent.length>2);
      d.g.style.transform=`translate(${n.NUT+(f-.5)*n.FW}px,${n.fy(i)}px) scale(1)`;}
    else d.g.style.transform=`${(d.g.style.transform||'').replace(/scale\([^)]*\)/,'')} scale(0)`;
    n.left[i].textContent=f===null?'×':f===0?'○':'';n.left[i].classList.toggle('off',f===null);
    n.strings[i].classList.toggle('off',f===null);
  });
  const b=/cejilla/i.test(p.l),idx=fr.map((f,i)=>f>0?i:-1).filter(i=>i>=0),show=b&&idx.length>1;
  n.barre.style.opacity=show?1:0;
  if(show){const a=idx[0],z=idx[idx.length-1];n.barre.setAttribute('height',n.fy(z)-n.fy(a)+n.GAP*.62);n.barre.style.transform=`translate(${n.NUT+(lo-.5)*n.FW-n.GAP*.31}px,${n.fy(a)-n.GAP*.31}px)`;}
  n.svg.setAttribute('aria-label',`${longName(c)}, posición ${state.pos+1}: trastes de la 1.ª a la 6.ª cuerda ${fr.map(f=>f===null?'no se toca':f).join(', ')}`);
  el.posLabel.textContent=`Posición ${state.pos+1} de ${entry.p.length}`+(show?`, con cejilla en el traste ${lo}`:lo>3?`, desde el traste ${lo}`:', al inicio del mástil');
  if(el.pick.dataset.id!==entry.id){el.pick.dataset.id=entry.id;el.pick.innerHTML=entry.p.map((q,i)=>{const o=tokens(q).filter(f=>f>0);return `<button type="button" data-p="${i}" aria-label="Posición ${i+1}, traste ${Math.min(...o)}">${i+1}</button>`;}).join('');}
  [...el.pick.children].forEach((x,i)=>{x.classList.toggle('active',i===state.pos);x.setAttribute('aria-pressed',String(i===state.pos));});
}
function setPos(i,play=true){
  const e=triad();if(!e)return;state.pos=(i+e.p.length)%e.p.length;renderNeck();announce();
  const b=el.pick.children[state.pos];if(b)el.pick.scrollTo({left:b.offsetLeft-el.pick.clientWidth/2+b.offsetWidth/2,behavior:reduced.matches?'auto':'smooth'});
  if(play)setTimeout(strum,reduced.matches?0:260);
}
el.pick.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)setPos(Number(b.dataset.p));});
/* Las cuerdas vibran de verdad: una onda entre el dedo y el puente */
const vib=[];
function shake(i,delay=0){
  if(!neck||reduced.matches)return;const f=neck.frets[i],x0=f>0?neck.NUT+(f-.5)*neck.FW-neck.cam:0,t0=performance.now()+delay,s=neck.strings[i],y=neck.fy(i),me={};vib[i]=me;
  s.setAttribute('d',`M0 ${y}H${neck.V}`);
  const step=t=>{
    if(vib[i]!==me||!neck)return;const p=(t-t0)/900;
    if(p>=1){s.setAttribute('d',`M0 ${y}H${neck.V}`);return;}
    if(p>0){const A=(4+i*.6)*Math.pow(1-p,2)*Math.sin((t-t0)*(.16-.012*i)),a=Math.max(0,x0),m=(neck.V-a)/4;s.setAttribute('d',`M0 ${y}H${a}q${m} ${A*2} ${m*2} 0t${m*2} 0`.replace(/t.*/,`q${m} ${A*2} ${m*2} 0`));}
    requestAnimationFrame(step);
  };requestAnimationFrame(step);
}
function strum(){
  if(!neck)return;const l=neck.frets.map((f,i)=>f===null?null:{m:OPEN[i]+f,s:i}).filter(Boolean).reverse();
  window.CirculosGuitarra?.play(l,{roll:.045,velocity:.85});l.forEach((x,k)=>shake(x.s,k*45));
}
function pluck(i){const f=neck.frets[i];if(f===null||f===undefined)return;window.CirculosGuitarra?.play([{m:OPEN[i]+f,s:i}],{velocity:.85,cut:false});shake(i);}
(()=>{                                     // tocar una cuerda, rasguear con el mouse o deslizar para cambiar de posición
  let d=null;const strAt=e=>{const r=el.neck.getBoundingClientRect(),i=Math.round((e.clientY-r.top-neck.T)/neck.GAP);return i>=0&&i<6?i:-1;};
  el.neck.addEventListener('pointerdown',e=>{if(!neck||e.button>0)return;d={x:e.clientX,y:e.clientY,t:e.pointerType,s:strAt(e)};if(d.t==='mouse'&&d.s>=0)pluck(d.s);});
  el.neck.addEventListener('pointermove',e=>{if(!d||d.t!=='mouse'||!(e.buttons&1))return;const s=strAt(e);if(s!==d.s){d.s=s;if(s>=0)pluck(s);}});
  el.neck.addEventListener('pointerup',e=>{if(!d)return;const dx=e.clientX-d.x,q=d;d=null;if(q.t==='mouse')return;
    if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(e.clientY-q.y)*1.4)setPos(state.pos+(dx<0?1:-1));else if(Math.hypot(dx,e.clientY-q.y)<12&&q.s>=0)pluck(q.s);});
  el.neck.addEventListener('pointercancel',()=>{d=null;});
})();
let neckW=0;new ResizeObserver(()=>{const w=el.neck.clientWidth;if(w&&Math.abs(w-neckW)>1){neckW=w;neck=null;renderNeck(false);}}).observe(el.neck);
/* ═════════ Piano: teclas de DO 48 a DO 84 ═════════ */
function renderPiano(){
  const c=selected(),v=triadMidis(c,state.inversion),vs=new Set(v),pcs=new Map(c.notes.map(n=>[PC[n],n]));
  const labels=(state.notation==='english'?['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']:['DO','DO♯','RE','RE♯','MI','FA','FA♯','SOL','SOL♯','LA','LA♯','SI']);
  const kw=Math.max(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--key-w'))||48,(el.piano.parentElement.clientWidth||0)/24),frag=document.createDocumentFragment();let w=0;
  for(let m=48;m<=88;m++){
    const pc=m%12,black=[1,3,6,8,10].includes(pc),k=document.createElement('span');
    k.className=`${black?'black-key':'white-key'}${pcs.has(pc)?' chord-tone':''}${vs.has(m)?' voicing-tone':''}${pc===c.rootPc?' root-tone':''}`;
    k.textContent=pcs.has(pc)?note(pcs.get(pc)):labels[pc];
    if(black)k.style.left=`${w*kw}px`;else w++;
    frag.appendChild(k);
  }
  el.piano.replaceChildren(frag);el.piano.style.minWidth=`${w*kw}px`;el.piano.style.setProperty('--key-w',kw+'px');
  el.pianoNotes.textContent=`Notas: ${v.map(m=>note(pcs.get(m%12))).join(', ')}`;
  document.querySelectorAll('[data-inversion]').forEach(b=>b.classList.toggle('active',Number(b.dataset.inversion)===state.inversion));
}
document.querySelectorAll('[data-inversion]').forEach(b=>b.addEventListener('click',()=>{state.inversion=Number(b.dataset.inversion);renderPiano();announce();}));

(()=>{                                     // cada tecla suena al tocarla
  let d=null;el.piano.addEventListener('pointerdown',e=>{const k=e.target.closest('[data-pk-midi]');d=k?{x:e.clientX,y:e.clientY,k}:null;});
  el.piano.addEventListener('pointerup',e=>{if(!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>10)return;const k=d.k;d=null;piano()?.play(Number(k.dataset.pkMidi),{velocity:.8});k.classList.add('is-press');setTimeout(()=>k.classList.remove('is-press'),220);});
})();

/* ═════════ Guitarra, Piano y Progresiones ═════════ */
let hideTimer=0;
function setView(v){
  const was=state.view;state.view=v;clearTimeout(hideTimer);
  if(was==='progs'&&v!=='progs')stopProg();if(v)setKeys(false);
  const fill=()=>{el.inst.hidden=!(v==='guitar'||v==='piano');el.guitarPanel.hidden=v!=='guitar';el.pianoPanel.hidden=v!=='piano';el.progsBox.hidden=v!=='progs';};
  if(v){fill();el.panel.setAttribute('aria-labelledby','circleChordTitle');el.panel.scrollTop=0;}else hideTimer=setTimeout(fill,480);     // al cerrar, el contenido se va con el panel
  document.body.classList.toggle('with-panel',!!v);el.panel.inert=!v;
  [...el.dock.children].forEach(b=>{const on=b.dataset.view===v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
  if(v==='piano')renderPiano();if(v==='guitar')renderNeck(false);
  announce();layout();
}
el.dock.addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b)setView(state.view===b.dataset.view?null:b.dataset.view);});
$('panelClose').addEventListener('click',()=>setView(null));

document.addEventListener('circulos:notation',e=>{state.notation=e.detail==='latin'?'latin':'english';const p=state.pos;render();state.pos=p;renderNeck(false);});
function render(){
  el.keyNote.innerHTML=`${note(key().tonic)} <i>${mode().label}</i>`;
  paintRow();paintKeys();renderProgs();renderChord();
}
const PUBLIC=location.protocol.startsWith('http')?location.origin+location.pathname:'https://la86926.github.io/Circulos-music/';
window.Circulos={view:setView,keys:setKeys,share(){
  const c=selected(),url=new URL(PUBLIC);
  url.searchParams.set('tono',key().tonic);if(state.mode==='minor')url.searchParams.set('escala','menor');
  url.searchParams.set('acorde',String(c.index+1));if(pianoOpen())url.searchParams.set('inst','piano');
  const L=LATIN[c.root[0]],acc=c.root.slice(1).replace('#','♯').replace('b','♭');
  return{text:`Mira el ${L[0]+L.slice(1).toLowerCase()+acc} ${QUALITY[c.quality]}`,url:url.toString(),title:'Círculos Music'};
}};

buildRing();layout();render();
if(startView)addEventListener('load',()=>setView(startView));
})();
