/* Círculos Music · la rueda
   Escucha el sonido real de la página y dibuja la rueda en cada cuadro: siete partes con sus acordes,
   las veinticuatro tonalidades cuando se elige una, y el ecualizador alrededor. */
(()=>{
'use strict';
const TAU=Math.PI*2,NB=72,lim=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
/* ───────── Oído: una copia de lo que sale por los parlantes ───────── */
const AN=[],con=window.AudioNode&&AudioNode.prototype.connect;
if(con)AudioNode.prototype.connect=function(d,...r){
  if(d instanceof AudioDestinationNode&&!(window.OfflineAudioContext&&this.context instanceof OfflineAudioContext)){
    let a=AN.find(x=>x.context===this.context);
    if(!a){a=this.context.createAnalyser();a.fftSize=4096;a.smoothingTimeConstant=.72;a.minDecibels=-78;a.maxDecibels=-22;a.buf=new Uint8Array(a.frequencyBinCount);AN.push(a);if(AN.length>2)AN.shift();}
    con.call(this,a);
  }
  return con.call(this,d,...r);
};
const B=new Float32Array(NB);let vol=0,heard=-9;
function hear(dt,t){
  let sum=0;AN.forEach(x=>x.getByteFrequencyData(x.buf));
  for(let i=0;i<NB;i++){let v=0;for(const x of AN){const w=x.context.sampleRate/x.fftSize,l=62*2**(i/NB*5.4)/w,h=62*2**((i+1)/NB*5.4)/w;for(let k=Math.floor(l);k<=Math.ceil(h);k++)v=Math.max(v,x.buf[k]/255);}
    v=v**1.75;B[i]+=(v-B[i])*(1-Math.exp(-dt*(v>B[i]?26:6)));sum+=B[i];}
  vol+=(lim(sum/NB*3.2)-vol)*(1-Math.exp(-dt*12));if(vol>.01)heard=t;
}
const wrap=o=>{o%=TAU;return o>Math.PI?o-TAU:o<-Math.PI?o+TAU:o;};
/* graves junto al acorde elegido y agudos al lado opuesto */
function level(t,ang,T){
  const u=Math.abs(wrap(t-ang))/Math.PI,x=u*(NB-1),i=Math.min(NB-2,x|0),v=B[i]+(B[i+1]-B[i])*(x-i);
  return lim(Math.max(.10+.05*Math.sin(t*5+T*.9)*Math.sin(t*3-T*.6)+(.24+.04*Math.sin(T*1.6))*Math.exp(-(u*u)/.022),v));
}

/* ───────── Color ───────── */
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const PAL={
  light:{seg:['#cfe2ff','#cddcff','#d6d6ff','#e2d4ff','#f3d3f1','#e2d4ff','#d2dcff'],bar:['#3f74ff','#7f8bff','#a48dff','#f07ac8','#a48dff','#7f8bff'],on:'#2456ea',bg:'#f1f5ff'},
  dark:{seg:['#1d3466','#1f2f66','#272d69','#322b69','#432a5e','#322b69','#222e66'],bar:['#6fb4ff','#8f9dff','#b39cff','#ff8fd2','#b39cff','#8f9dff'],on:'#3b6dff',bg:'#111a42',gl:'#9dbbff'}
};
for(const k in PAL){PAL[k].seg=PAL[k].seg.map(hex);PAL[k].bar=PAL[k].bar.map(hex);PAL[k].on=hex(PAL[k].on);PAL[k].bg=hex(PAL[k].bg);if(PAL[k].gl)PAL[k].gl=hex(PAL[k].gl);}
const mix=(a,b,f)=>a.map((v,i)=>Math.round(v+(b[i]-v)*f)),rgb=(c,a=1)=>`rgba(${c.join()},${a})`;
const loop=(p,x)=>{x=((x%1)+1)%1*p.length;const i=x|0;return mix(p[i%p.length],p[(i+1)%p.length],x-i);};
const theme=()=>PAL[document.documentElement.dataset.theme==='dark'?'dark':'light'];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

/* Sector de aro con esquinas redondeadas */
function sector(c,x,y,ri,ro,a0,a1,g,e){
  if(ro-ri<e*2||ri<=0)return;const o=(g+e)/ro,n=(g+e)/ri;if(a1-a0<=2*n)return;
  c.beginPath();c.arc(x,y,ro-e,a0+o,a1-o);c.arc(x,y,ri+e,a1-n,a0+n,true);c.closePath();c.lineWidth=e*2;c.stroke();c.fill();
}
/* host: {canvas, frame(dt)→{x,y,L}, pick, keys} · un solo motor para la rueda grande y la de las portadas */
window.Anillo=(cv,host)=>{
  const c=cv.getContext('2d'),s={ang:-TAU/4,to:-TAU/4,T:Math.random()*9,K:0,k:0,rev:reduced.matches?1:0,act:Array(7).fill(0),fade:Array(7).fill(1),glow:Array(7).fill(0),tint:Array(7).fill(0),col:[],shake:Array(7).fill(0),wave:[],marks:null,ka:Array(24).fill(0),i:0,key:0};
  s.act[0]=1;
  let q=1,W=0,H=0,last=0,raf=0,skip=false,wake=0;
  const size=()=>{q=Math.min(2.5,devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;cv.width=Math.round(W*q);cv.height=Math.round(H*q);s.poke();};
  s.poke=(ms=1400)=>{wake=Math.max(wake,performance.now()+ms);if(!raf&&!document.hidden){last=performance.now();raf=requestAnimationFrame(tick);}};
  function tick(now){                          // raf sigue ocupado mientras se dibuja: así nunca hay dos ciclos a la vez
    const calm=now>wake&&vol<.01;
    if(!(calm&&!reduced.matches&&(skip=!skip))){const dt=Math.min(.05,(now-last)/1000||.016);last=now;s.T+=dt;hear(dt,s.T);draw(dt);}       // en calma, la mitad de cuadros
    raf=document.hidden||(reduced.matches&&now>wake&&vol<.01)?0:requestAnimationFrame(tick);
  }
  function draw(dt){
    const ease=v=>1-Math.exp(-dt*v),p=theme(),g=host.frame(dt,s),L=g.L,x=g.x,y=g.y;
    s.ang+=wrap(s.to-s.ang)*ease(9);s.K+=(s.k-s.K)*ease(10);if(Math.abs(s.k-s.K)<.002)s.K=s.k;
    s.rev=Math.min(1,s.rev+dt/1.1);
    for(let i=0;i<7;i++)s.act[i]+=((i===s.i)-s.act[i])*ease(12);
    for(let i=0;i<24;i++)s.ka[i]+=((s.marks?s.marks.has(i):i===s.key)-s.ka[i])*ease(12);
    if(host.look)for(let i=0;i<7;i++){const k=host.look(i,document.documentElement.dataset.theme==='dark')||{};if(k.c)s.col[i]=k.c;s.tint[i]+=((k.c?1:0)-s.tint[i])*ease(7);s.fade[i]+=((k.a??1)-s.fade[i])*ease(9);s.glow[i]+=((k.g||0)-s.glow[i])*ease(7);s.shake[i]*=Math.exp(-dt*5);}
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);c.setTransform(q,0,0,q,x*q,y*q);c.lineJoin='round';c.lineCap='round';
    const out=t=>1-Math.pow(1-lim(t),4),gap=L*.022,e=L*.045;
    const seven=1-s.K,all=s.K;
    if(seven>.01){const sc=1-.16*all;c.globalAlpha=seven;
      for(let i=0;i<7;i++){const m=i*TAU/7-TAU/4,h=TAU/14,a=s.act[i]*seven,r=out(s.rev*2.1-i*.13);if(r<=0)continue;const gl=s.glow[i]*(.78+.22*Math.sin(s.T*4.2)),d=a*L*.03+gl*L*.03,k=sc*(.72+.28*r),j=s.shake[i]>.01?Math.sin(s.T*46)*s.shake[i]*.05:0;
        if(gl>.02){c.globalAlpha=seven*r*Math.min(1,gl*1.25);c.fillStyle=c.strokeStyle=rgb(p.gl||p.on);sector(c,Math.cos(m)*d,Math.sin(m)*d,L*.752*k,L*1.248*k,m-h-.006,m+h+.006,gap*.2,e*1.5);}
        const f=s.fade[i]+(1-s.fade[i])*a;c.globalAlpha=seven*r;c.fillStyle=c.strokeStyle=rgb(mix(mix(p.bg,s.tint[i]>.01?mix(p.seg[i],s.col[i],s.tint[i]):p.seg[i],f),p.on,a));sector(c,Math.cos(m)*d,Math.sin(m)*d,L*.79*k,L*1.21*k,m-h+j,m+h+j,gap,e);}
      c.globalAlpha=1;}
    if(all>.01){c.globalAlpha=all;const sc=1.1-.1*all;
      for(let r=0;r<2;r++)for(let i=0;i<12;i++){const m=i*TAU/12-TAU/4,h=TAU/24;c.fillStyle=c.strokeStyle=rgb(mix(loop(p.seg,i/12+r*.04),p.on,s.ka[r*12+i]));
        sector(c,0,0,L*(r?.55:.905)*sc,L*(r?.88:1.235)*sc,m-h,m+h,L*.013,L*.035);}
      c.globalAlpha=1;}
    const N=host.bars||112,w=TAU*L*1.3/N*.5;c.lineWidth=w;
    for(let i=0;i<N;i++){const t=(i+.5)/N*TAU,v=level(t,s.ang,s.T),r=out(s.rev*1.7-(Math.abs(wrap(t+TAU/4))/Math.PI)*.6);if(r<=0)continue;const a=L*1.3,b=a+v*L*.2*r;
      c.strokeStyle=rgb(loop(p.bar,(t-s.ang)/TAU),r);c.beginPath();c.moveTo(Math.cos(t)*a,Math.sin(t)*a);c.lineTo(Math.cos(t)*b,Math.sin(t)*b);c.stroke();}
    for(const o of s.wave){o.t+=dt;const f=o.t/1.25;if(f>=1)continue;c.globalAlpha=(1-f)*(1-f)*.75;c.lineWidth=L*.05*(1-f)+.5;c.strokeStyle=rgb(loop(p.bar,o.c+f*.4));c.beginPath();c.arc(0,0,L*(.7+1.15*(1-Math.pow(1-f,3))),0,TAU);c.stroke();}
    s.wave=s.wave.filter(o=>o.t<1.25);c.globalAlpha=1;
    host.over?.(c,s,L,p,dt);
  }
  new ResizeObserver(size).observe(cv);
  document.addEventListener('visibilitychange',()=>s.poke());document.addEventListener('circulos:theme',()=>s.poke());
  ['pointerdown','keydown'].forEach(t=>addEventListener(t,()=>s.poke(9000),{passive:true}));
  size();return s;
};

window.Anillo.util={mix,rgb,loop,hex};

/* ───────── Portadas de las demás secciones: la misma rueda asoma por la esquina ───────── */
const hero=document.querySelector('.page-hero');
if(hero){
  const cv=document.createElement('canvas');cv.className='hero-ring';cv.setAttribute('aria-hidden','true');hero.prepend(cv);
  const s=window.Anillo(cv,{bars:112,frame:(dt,s)=>{if(!reduced.matches)s.to+=dt*.05;const w=cv.clientWidth,h=cv.clientHeight;s.i=((Math.round((s.to+TAU/4)/(TAU/7))%7)+7)%7;return{x:w*.62,y:h*.40,L:Math.min(w,h)/3.1};}});
  s.to=s.ang=TAU*.36;
}
})();
