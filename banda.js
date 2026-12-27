/* Círculos Music · la banda
   Acompaña una lista de acordes con batería, bajo y guitarra o piano. Todo se calcula en el dispositivo
   y se programa con el reloj del audio, así el ritmo no se mueve aunque la pantalla esté ocupada.
   acorde = {pc, q}  ·  pc: 0–11 desde DO  ·  q: major | minor | diminished | seven */
(()=>{
'use strict';
const IV={seven:[0,4,7,10],major:[0,4,7],minor:[0,3,7],diminished:[0,3,6]};
/* Los 16 pasos de un compás: bombo, caja y platillo; b: bajo [paso, volumen, intervalo]; a: pasos del acorde */
const ESTILOS={
  balada:{n:'Balada',bpm:72,k:[0,10],s:[8],h:[0,2,4,6,8,10,12,14],hv:.16,b:[[0,.9],[10,.6]],arp:true,len:1.6},
  pop:{n:'Pop',bpm:104,k:[0,7,8],s:[4,12],h:[0,2,4,6,8,10,12,14],hv:.3,b:[[0,.9],[6,.6],[8,.8],[14,.6,7]],a:[0,4,6,10,12,14],len:.5},
  rock:{n:'Rock',bpm:126,k:[0,6,8],s:[4,12],h:[0,2,4,6,8,10,12,14],hv:.42,b:[0,2,4,6,8,10,12,14].map(x=>[x,x%4?.6:.85]),a:[0,2,4,6,8,10,12,14],power:true,len:.3},
  urbano:{n:'Urbano',bpm:94,k:[0,4,8,12],s:[3,6,11,14],h:[2,6,10,14],hv:.22,b:[[0,1],[6,.8],[8,.9],[14,.7]],a:[0,3,6,8,11,14],soft:true,len:.35}
};
const P=()=>window.CirculosPiano,G=()=>window.CirculosGuitarra;
let bus=null,busCtx=null,noise=null;
function mesa(c){
  if(bus&&busCtx===c)return bus;busCtx=c;bus=c.createGain();bus.gain.value=.5;
  const comp=c.createDynamicsCompressor();comp.threshold.value=-12;comp.ratio.value=4;const fin=c.createGain();fin.gain.value=.82;bus.connect(comp);comp.connect(fin);fin.connect(c.destination);
  noise=c.createBuffer(1,c.sampleRate*.5,c.sampleRate);const d=noise.getChannelData(0);let x=22222;for(let i=0;i<d.length;i++){x=(x*16807)%2147483647;d[i]=x/1073741823.5-1;}
  return bus;
}
const env=(c,t,v,d)=>{const g=c.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);g.connect(bus);return g;};
function bombo(c,t,v=1){const o=c.createOscillator(),g=env(c,t,v,.32);o.frequency.setValueAtTime(135,t);o.frequency.exponentialRampToValueAtTime(44,t+.11);o.connect(g);o.start(t);o.stop(t+.34);}
function ruido(c,t,v,d,type,f,q=.8){const n=c.createBufferSource(),b=c.createBiquadFilter();n.buffer=noise;b.type=type;b.frequency.value=f;b.Q.value=q;n.connect(b);b.connect(env(c,t,v,d));n.start(t,Math.random()*.2);n.stop(t+d+.02);}
function caja(c,t,v=.6,soft){if(soft){ruido(c,t,v*.75,.07,'bandpass',1700,1.6);return;}ruido(c,t,v*.8,.17,'bandpass',2100,.7);const o=c.createOscillator();o.type='triangle';o.frequency.setValueAtTime(230,t);o.frequency.exponentialRampToValueAtTime(150,t+.08);o.connect(env(c,t,v*.5,.11));o.start(t);o.stop(t+.13);}
const plato=(c,t,v)=>ruido(c,t,v,.045,'highpass',7800);
function bajo(c,midi,t,v,d){
  const o=c.createOscillator(),o2=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain(),hz=440*2**((midi-69)/12);
  o.type='sawtooth';o2.type='sine';o.frequency.value=o2.frequency.value=hz;f.type='lowpass';f.frequency.setValueAtTime(900,t);f.frequency.exponentialRampToValueAtTime(260,t+.18);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.42,t+.008);g.gain.setValueAtTime(v*.36,t+Math.max(.03,d-.05));g.gain.linearRampToValueAtTime(0,t+d);
  o.connect(f);f.connect(g);o2.connect(g);g.connect(bus);o.start(t);o2.start(t);o.stop(t+d+.02);o2.stop(t+d+.02);
}
/* Voces: cada nota del acorde en la zona media, así de un acorde a otro los dedos casi no se mueven */
const raiz=c=>c.pc<4?48+c.pc:36+c.pc;
const pianoV=c=>IV[c.q].map(i=>{let m=48+(c.pc+i)%12;while(m<55)m+=12;return m;}).sort((a,b)=>a-b);
const guitV=(c,power)=>{const r=raiz(c),t=IV[c.q];return power?[r,r+t[2],r+12]:c.q==='seven'?[r,r+7,r+10,r+16,r+19]:[r,r+t[2],r+12,r+12+t[1],r+12+t[2]];};
function paso(c,E,x,s,t,o){
  const d16=60/o.bpm/4;
  if(o.drums){if(E.k.includes(s))bombo(c,t,.95);if(E.s.includes(s))caja(c,t,E.soft?.55:.6,E.soft);if(E.h.includes(s))plato(c,t,E.hv*(s%4?.65:1));}
  if(!x)return;
  for(const [p,v,iv] of E.b)if(p===s){const nx=E.b.map(b=>b[0]).find(q=>q>s)??16;bajo(c,raiz(x)-(raiz(x)>47?12:0)+(iv?IV[x.q][2]:0),t,v,(nx-s)*d16*.92);}
  if(o.inst==='guitar'){
    const v=guitV(x,E.power);
    if(E.arp){if(s%2===0)G().schedule([v[[0,2,3,4,3,2,4,3][s/2]]],t,{velocity:s?.42:.54,cut:s===0});}
    else if(E.a.includes(s)){const up=s%4===2;G().schedule(up?v.slice().reverse():v,t,{roll:E.power?.006:up?.008:.014,velocity:(s===0?.58:up?.38:.47)*(E.soft?.85:1)});}
  }else{
    const v=pianoV(x);
    if(E.arp){if(s===0)P().schedule(raiz(x),t,{velocity:.36,len:d16*15});if(s%2===0)P().schedule([...v,v[0]+12][[0,1,2,3,2,1,2,1][s/2]],t,{velocity:.38,len:E.len});}
    else if(E.a.includes(s))v.forEach(m=>P().schedule(m,t,{velocity:s===0?.42:s%4===2?.25:.33,len:s===0?d16*3.4:E.len}));
  }
}
/* ───────── Tocar ───────── */
let run=null;
function stop(){
  if(!run)return;const r=run;run=null;clearInterval(r.id);
  P()?.stopAll();G()?.stop?.();if(bus){try{bus.gain.setTargetAtTime(0,busCtx.currentTime,.015);}catch(e){}const b=bus;setTimeout(()=>{try{b.disconnect();}catch(e){}},200);bus=null;}
  r.onStop?.();
}
async function play(lista,o={}){
  stop();const E=ESTILOS[o.style]||ESTILOS.pop,r=run={onStop:o.onStop,lista},op={bpm:o.bpm||E.bpm,inst:o.inst||'piano',drums:o.drums!==false};r.op=op;r.E=E;
  const c=await P().ready();if(run!==r||!c){if(run===r)stop();return;}
  mesa(c);if(op.inst==='guitar')G().prepare(c,[...new Set(lista.filter(Boolean).flatMap(x=>guitV(x,E.power)))]);
  if(run!==r)return;
  let bar=0,s=0,next=c.currentTime+.12;const q=[];
  const tick=()=>{
    if(run!==r)return;if(document.hidden){stop();return;}
    const now=c.currentTime,L=r.lista;
    while(next<now+.22){
      if(s===0){if(bar>=L.length){if(!o.loop){q.push([next+.02,()=>{const f=o.onEnd;stop();f?.();}]);next=Infinity;break;}bar=0;o.onLoop&&q.push([next,o.onLoop]);}const k=bar;q.push([next,()=>o.onBar?.(k,L[k])]);}
      paso(c,r.E,L[bar],s,next+(r.E.soft&&s%2?.004:0),op);
      next+=60/op.bpm/4;if(++s===16){s=0;bar++;}
    }
    while(q.length&&q[0][0]<=now)q.shift()[1]();
  };
  r.id=setInterval(tick,25);tick();
}
/* Cambios sin detener la música */
function set(o){if(!run)return;if(o.bpm)run.op.bpm=o.bpm;if(o.inst){run.op.inst=o.inst;if(o.inst==='guitar')G().prepare(busCtx);else G()?.stop?.();}if(o.style)run.E=ESTILOS[o.style];if(o.lista&&o.lista.length)run.lista=o.lista;}
/* Un solo acorde, para escucharlo */
function acorde(x,inst='piano',extra=[]){
  if(inst==='guitar'){G()?.play(guitV(x),{roll:.035,velocity:.85});return;}
  P()?.play([raiz(x),...pianoV(x),...extra],{roll:.02,velocity:.78});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});document.addEventListener('circulos:audio-reset',()=>{bus=null;stop();});
window.Banda={ESTILOS,compas:()=>run?240/run.op.bpm:0,play,stop,set,acorde,get on(){return !!run;}};
})();
