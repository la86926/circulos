/* Círculos Music · sonido de guitarra
   No hay grabaciones: cada cuerda se calcula en el dispositivo (modelo Karplus-Strong:
   un pulso de ruido que da vueltas en una "cuerda" y se va apagando) y se guarda para volver a usarla. */
(()=>{
'use strict';
const cache=new Map();let ctx=null,out=null,live=new Set();
function chain(c){
  if(ctx===c&&out)return out;ctx=c;live.clear();cache.clear();
  const input=c.createGain();input.gain.value=.9;
  const body=(f,q,g)=>{const b=c.createBiquadFilter();b.type='peaking';b.frequency.value=f;b.Q.value=q;b.gain.value=g;return b;};
  const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=70;
  const hs=c.createBiquadFilter();hs.type='highshelf';hs.frequency.value=4200;hs.gain.value=-5;
  const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3;comp.release.value=.2;
  [input,hp,body(105,1.4,5),body(205,1.6,4),body(420,1.2,2),hs,comp].reduce((a,b)=>(a.connect(b),b)).connect(c.destination);
  return out=input;
}
/* Una nota: afinación exacta con retardo fraccionario, púa a 1/5 de la cuerda */
function render(midi,sr){
  const f=440*Math.pow(2,(midi-69)/12),period=sr/f,damp=.28,n=Math.floor(period-damp),frac=period-damp-n;
  const len=Math.floor(sr*Math.min(3.4,2+120/f)),y=new Float32Array(len),line=new Float32Array(n+2);
  let seed=midi*7919+17;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x3fffffff-1;};
  let lp=0;for(let i=0;i<n;i++){lp+=.55*(rnd()-lp);line[i]=lp;}
  const pick=Math.max(1,Math.round(n/5)),ex=line.slice();for(let i=0;i<n;i++)line[i]=ex[i]-.85*ex[(i-pick+n)%n];
  let mean=0;for(let i=0;i<n;i++)mean+=line[i]/n;for(let i=0;i<n;i++)line[i]-=mean;
  const loss=Math.pow(.001,1/(f*(f<200?6:f<400?4.6:3.4)));       // se apaga antes en las agudas
  const h=(k)=>k>=0?y[k]:0;
  for(let i=0;i<len;i++){
    if(i<n){y[i]=line[i];continue;}
    const a=h(i-n)*(1-frac)+h(i-n-1)*frac,b=h(i-n-1)*(1-frac)+h(i-n-2)*frac;
    y[i]=loss*((1-damp)*a+damp*b);
  }
  let peak=0;for(let i=0;i<len;i++)peak=Math.max(peak,Math.abs(y[i]));
  const fade=Math.floor(sr*.25);for(let i=0;i<len;i++)y[i]*=(.8/peak)*(i>len-fade?(len-i)/fade:1);
  return y;
}
function buffer(midi){
  if(cache.has(midi))return cache.get(midi);
  const data=render(midi,ctx.sampleRate),b=ctx.createBuffer(1,data.length,ctx.sampleRate);b.copyToChannel(data,0);
  cache.set(midi,b);return b;
}
function mute(t,except){live.forEach(v=>{if(except&&!except.has(v.s))return;v.g.gain.cancelScheduledValues(t);v.g.gain.setTargetAtTime(0,t,.03);try{v.n.stop(t+.2);}catch(e){}});}
/* list: números MIDI o {m, s} con el número de cuerda; roll: segundos entre cuerda y cuerda */
async function play(list,{roll=.03,velocity=.8,cut=true}={}){
  const p=window.CirculosPiano;if(!p)return;
  const c=await p.ready();if(!c)return;chain(c);
  const notes=[].concat(list).map(x=>typeof x==='number'?{m:x}:x),t0=c.currentTime+.015;
  if(cut)mute(t0);else mute(t0,new Set(notes.map(x=>x.s)));
  notes.forEach((x,i)=>{
    const n=c.createBufferSource(),g=c.createGain();n.buffer=buffer(x.m);g.gain.value=velocity*(notes.length>1?.55:.8);
    n.connect(g);g.connect(out);n.start(t0+i*roll);const v={n,g,s:x.s};live.add(v);n.onended=()=>live.delete(v);
  });
}
/* Programa un acorde con el reloj del audio (para el acompañamiento) */
function schedule(list,when,{roll=.018,velocity=.7,cut=true}={}){
  const c=ctx;if(!c||!out)return;if(cut)live.forEach(v=>{if(v.at<when){v.g.gain.setTargetAtTime(0,when,.025);try{v.n.stop(when+.2);}catch(e){}}});
  list.forEach((m,i)=>{const n=c.createBufferSource(),g=c.createGain(),at=when+i*roll;n.buffer=buffer(m);g.gain.value=velocity*(list.length>1?.5:.75);n.connect(g);g.connect(out);n.start(at);const v={n,g,at};live.add(v);n.onended=()=>live.delete(v);});
}
const prepare=(c,list=[])=>{chain(c);list.forEach(buffer);};
const stop=()=>{if(ctx){live.forEach(v=>{if(v.at>ctx.currentTime){try{v.n.stop(0);}catch(e){}}});mute(ctx.currentTime);}};
window.CirculosGuitarra={play,render,schedule,prepare,stop};
})();
