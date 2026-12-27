/* Círculos Music · Partitura (PDF) → tablatura de guitarra o ukelele, o notas para piano
   1. Lee el PDF en el propio dispositivo con pdf.js (nada se sube a internet).
   2. partitura-analyze.js encuentra la melodía de cada canción.
   3. Aquí se elige dónde tocar cada nota (sin cuerdas al aire, cerca de la anterior) y se dibuja la tablatura. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const pdfjsLib=window.pdfjsLib,E=window.PartituraExtract,A=window.PartituraAnalyze;
if(!pdfjsLib||!E||!A)return;
pdfjsLib.GlobalWorkerOptions.workerSrc=(document.documentElement.dataset.base||'')+'vendor/pdfjs/pdf.worker.min.js';
const toast=m=>window.CirculosShell?.toast(m);
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:v;}catch(e){return d;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
const prefs={tempo:100,chords:store.get('tab-chords','1')==='1',mode:store.get('tab-mode','mid'),inst:store.get('tab-inst','guitar'),kb:true,verse:+store.get('tab-verse',0)};

/* ───────── Guardado en el dispositivo (para no volver a leer el PDF cada vez) ───────── */
const DB={
  open(){return new Promise((ok,no)=>{const r=indexedDB.open('circulos-tablatura',1);r.onupgradeneeded=()=>r.result.createObjectStore('books');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});},
  async get(k){try{const db=await this.open();return await new Promise(ok=>{const q=db.transaction('books').objectStore('books').get(k);q.onsuccess=()=>ok(q.result||null);q.onerror=()=>ok(null);});}catch(e){return null;}},
  async set(k,v){try{const db=await this.open();await new Promise(ok=>{const t=db.transaction('books','readwrite');t.objectStore('books').put(v,k);t.oncomplete=ok;t.onerror=ok;});}catch(e){}},
  async del(k){try{const db=await this.open();await new Promise(ok=>{const t=db.transaction('books','readwrite');t.objectStore('books').delete(k);t.oncomplete=ok;t.onerror=ok;});}catch(e){}}
};

/* ───────── Mis partituras: cada PDF leído queda guardado en el dispositivo ─────────
   index   : [{id,name,songs,size,added,local,cloudId,parts}]  (local = las canciones ya están en este dispositivo)
   book:ID : el cancionero convertido        current : el que se abrió por última vez */
let lib=[],curId=null,freshId=null,freshEnter=false;          // freshId: el PDF recién subido (se anima hasta abrir alguno)
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const prettyName=n=>String(n||'Partitura').replace(/\.pdf$/i,'');
const dispName=e=>(e&&e.title)||prettyName(e&&e.name);            // el nombre que la persona le puso (o el del archivo)
const saveIndex=()=>DB.set('index',lib);
async function loadLib(){
  let idx=await DB.get('index');
  if(!Array.isArray(idx)){                                         // primera vez con la biblioteca: trae el PDF que ya estaba
    idx=[];const last=await DB.get('last');
    if(last&&last.songs&&last.songs.length){
      const id=newId();idx.push({id,name:last.name,songs:last.songs.length,size:last.size||0,added:Date.now(),local:true,...(last.cloudId?{cloudId:last.cloudId,parts:1}:{})});
      await DB.set('book:'+id,last);await DB.set('current',id);
    }
    await DB.set('index',idx);await DB.del('last');
  }
  lib=idx;curId=await DB.get('current');
  try{                                                              // velocidades guardadas con el formato anterior
    const t=JSON.parse(store.get('tab-tempos','{}'))||{};let moved=false;
    for(const k of Object.keys(t)){const m=k.match(/^([^:|#]+):(.+)$/);const e=m&&lib.find(x=>x.id===m[1]);if(e){t[`${prettyName(e.name)}|${e.songs}#${m[2]}`]=t[k];delete t[k];moved=true;}}
    if(moved){store.set('tab-tempos',JSON.stringify(t));store.set('tab-tempos-at',String(Date.now()));}
  }catch(e){}
}
/* ───────── Cancionero para todos ─────────
   Ya convertido y guardado junto con la web: aparece solo en Mis partituras de cualquier dispositivo,
   con o sin ID, sin volver a subir el PDF. Si se mejora la transcripción, se sube «ver» y se vuelve a descargar. */
const SHARED=[{id:'s-sjjls',file:'partituras/sjjls_S.json?v=1',name:'sjjls_S.pdf',songs:151,size:5054365,ver:3,added:Date.UTC(2026,9,26,12)}];
const HIDDEN_KEY='tab-shared-hidden';                              // los que se eliminaron en este dispositivo
const hiddenShared=()=>{try{const v=JSON.parse(store.get(HIDDEN_KEY,'[]'));return Array.isArray(v)?v:[];}catch(e){return[];}};
async function addShared(){
  const hidden=hiddenShared();let changed=false;
  for(const s of SHARED){
    const e=lib.find(x=>x.id===s.id);
    if(e){
      if(e.shared&&(e.shared!==s.file||(e.ver||1)<s.ver)){Object.assign(e,{shared:s.file,ver:s.ver,songs:s.songs,local:false});changed=true;}   // versión nueva
      continue;
    }
    if(hidden.includes(s.id)||lib.some(x=>x.name===s.name))continue;   // eliminado aquí, o ya está (subido aquí o desde el ID)
    lib.push({id:s.id,name:s.name,songs:s.songs,size:s.size,added:s.added,local:false,shared:s.file,ver:s.ver});changed=true;
  }
  if(changed)await saveIndex();
}
async function fetchShared(e){
  const r=await fetch(e.shared,{cache:'no-cache'});if(!r.ok)throw new Error(r.status);
  const b=await r.json();if(!b||!Array.isArray(b.songs)||!b.songs.length)throw new Error('sin canciones');
  await DB.set('book:'+e.id,b);Object.assign(e,{local:true,ver:b.ver||1,songs:b.songs.length});await saveIndex();
  return b;
}
async function downloadShared(){                                     // en segundo plano, para que abra al instante
  for(const e of lib.filter(x=>x.shared&&!x.local)){
    try{const b=await fetchShared(e);if(!$('tabLib').hidden)renderLib();if(curId===e.id&&book)refreshOpenBook(b);}catch(err){console.error('Tablatura:',err);}
  }
}
async function addBook(b,pdf){
  let e=lib.find(x=>x.name===b.name&&(x.size===b.size||(!x.size&&x.songs===b.songs.length)));   // el mismo PDF otra vez: no se duplica
  const existed=!!e;
  if(e&&e.shared)delete e.shared;                                    // se subió el mismo PDF: pasa a ser propio (y viaja con el ID)
  if(e){Object.assign(e,{songs:b.songs.length,size:b.size||e.size,local:true,added:Date.now()});lib=[e,...lib.filter(x=>x!==e)];}
  else{e={id:newId(),name:b.name,songs:b.songs.length,size:b.size||0,added:Date.now(),local:true};lib.unshift(e);}
  e.ver=b.ver||1;
  await DB.set('book:'+e.id,b);
  if(pdf){await DB.set('pdf:'+e.id,pdf);e.pdf=true;}                // el PDF se queda aquí: si mejora la lectura, se vuelve a transcribir solo
  await saveIndex();
  if(existed&&curId===e.id)book=b;
  return {e,existed};
}

/* ───────── Leer el PDF ───────── */
let book=null,song=null;
function progress(frac,text){$('tabProgress').hidden=false;$('tabProgressBar').style.width=(frac*100).toFixed(1)+'%';$('tabProgressText').textContent=text;}
const VER=A.VERSION||1;
async function transcribe(buf,onPage){
  const doc=await pdfjsLib.getDocument({data:new Uint8Array(buf.slice(0)),disableFontFace:true,isEvalSupported:false}).promise;   // copia: pdf.js se queda con los datos
  const pages=[];
  try{
    for(let p=1;p<=doc.numPages;p++){
      const page=await doc.getPage(p);
      const raw=await E.extractPage(page,pdfjsLib.OPS);
      const r=A.analyzePage(raw);r.pageNumber=p;r.height=raw.height;pages.push(r);
      page.cleanup();
      onPage&&onPage(p,doc.numPages);
      if(p%3===0)await new Promise(r=>setTimeout(r,0));
    }
  }finally{doc.destroy();}
  return A.buildSongs(pages).map(s=>{const m=A.songMeasures(s);return{number:s.number,title:s.title,pages:s.pages,time:m.time,fifths:m.fifths,measures:m.measures};}).filter(s=>s.measures.length);
}
async function readPdf(file){
  $('tabError').textContent='';
  progress(0,'Abriendo el PDF…');
  try{
    const buf=await file.arrayBuffer();
    const songs=await transcribe(buf,(p,n)=>progress(p/n,`Leyendo página ${p} de ${n}…`));
    $('tabProgress').hidden=true;
    if(!songs.length){$('tabError').textContent='No se encontraron partituras que se puedan leer en este PDF. Debe estar hecho con un programa de partituras; las fotos o escaneos no funcionan.';if(lib.length){showLib();toast('Ese PDF no tiene partituras que se puedan leer');}return;}
    const nb={name:file.name,size:file.size,songs,ver:VER};
    const {e:entry,existed}=await addBook(nb,buf);
    book=nb;
    $('tabSearch').value='';
    freshId=entry.id;freshEnter=true;
    showLib();scrollTo({top:Math.max(0,$('tabLib').offsetTop-90),behavior:'smooth'});
    if(existed&&mine(entry)){toast(`Listo: «${dispName(entry)}» se actualizó`);cloudUpdate(entry);}
    else{toast(`Listo: ${songs.length} ${songs.length===1?'canción guardada':'canciones guardadas'} en Mis partituras`);cloudSave(entry);}
  }catch(err){
    console.error('Tablatura:',err);$('tabProgress').hidden=true;
    $('tabError').textContent='No se pudo leer este PDF. Prueba con otro archivo.';
    if(lib.length){showLib();toast('No se pudo leer este PDF. Prueba con otro archivo.');}
  }
}
/* Otro PDF: desde la lista o desde la canción se abre el selector; si se elige un archivo, se muestra el avance */
function openLoad(push=true){
  stop();$('tabListPanel').hidden=true;$('tabSong').hidden=true;$('tabLib').hidden=true;$('tabLoad').hidden=false;KB.refresh();FAB.refresh();
  if(push&&lib.length)Nav.push('load','#');
  scrollTo({top:Math.max(0,$('tabLoad').offsetTop-90),behavior:'smooth'});
}
$('tabFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if($('tabLoad').hidden)openLoad();readPdf(f);});
const drop=$('tabDrop');
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('is-over');}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('is-over');}));
drop.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f)readPdf(f);});
/* También se puede soltar un PDF sobre «Mis partituras» (computadora) */
const libPanel=$('tabLib');
['dragenter','dragover'].forEach(t=>libPanel.addEventListener(t,e=>{e.preventDefault();libPanel.classList.add('is-over');}));
['dragleave','drop'].forEach(t=>libPanel.addEventListener(t,e=>{e.preventDefault();libPanel.classList.remove('is-over');}));
libPanel.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f){openLoad();readPdf(f);}});

/* ───────── Mis partituras (vista) ───────── */
const ICON_DOC='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M10.5 17.5V11l4-1v6"/><circle cx="9.3" cy="17.6" r="1.3"/><circle cx="13.3" cy="16.1" r="1.3"/></svg>';
const ICON_TRASH='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7M6.5 7l.8 11.6c.1 1 .9 1.9 2 1.9h5.4c1.1 0 1.9-.9 2-1.9L17.5 7M10.2 11v5.5M13.8 11v5.5"/></svg>';
const ICON_EDIT='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5h4l10.2-10.2a2.1 2.1 0 0 0-3-3L5.5 16.5l-1 3Z"/><path d="M13.8 7.8l2.9 2.9"/></svg>';
const ICON_CLOUD='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.5h10.2a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.2 9.5 4.5 4.5 0 0 0 7 18.5Z"/></svg>';
const ICON_REFRESH='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/></svg>';
const updating=new Set(),pushing=new Set();
const outdated=e=>e.local&&!e.shared&&(e.ver||1)<VER;                         // transcrito con una forma de leer más antigua
const fmtDate=t=>{try{return new Intl.DateTimeFormat('es',{day:'numeric',month:'short',year:'numeric'}).format(new Date(t)).replace('.','');}catch(e){return '';}};
function showLib(){
  stop();
  if(!lib.length){$('tabLib').hidden=true;$('tabListPanel').hidden=true;$('tabSong').hidden=true;$('tabLoad').hidden=false;KB.refresh();FAB.refresh();Nav.root();return;}
  $('tabLoad').hidden=true;$('tabListPanel').hidden=true;$('tabSong').hidden=true;$('tabLib').hidden=false;
  KB.refresh();FAB.refresh();renderLib();Nav.root();
}
function renderLib(){
  lib.sort((a,b)=>(b.added||0)-(a.added||0));                    // los nuevos siempre arriba
  const n=lib.length,F=window.CirculosFavs;
  $('tabLibSub').textContent=`${n} ${n===1?'PDF':'PDF'} · ${F?.nick?`también en tu ID «${F.nick}»`:'guardados en este dispositivo'}`;
  $('tabLibList').innerHTML=lib.map(e=>`<div class="lib-row${e.id===curId?' is-current':''}${e.id===freshId?' is-fresh'+(freshEnter?' is-enter':''):''}" role="listitem">
      <button class="lib-open" type="button" data-open="${e.id}">
        <span class="lib-icon"><img src="icon-partitura.webp" width="46" height="46" alt=""></span>
        <span class="lib-text"><strong>${e.id===freshId?'<span class="lib-new">Nuevo</span>':''}${esc(dispName(e))}</strong><small>${e.id===curId?'<b class="lib-now">Abierta</b> · ':''}${e.songs} ${e.songs===1?'canción':'canciones'} · ${fmtDate(e.added)}${!e.local?` · <span class="lib-cloud">${ICON_CLOUD}${e.shared?'en la nube':'en tu ID'}</span>`:''}</small>${outdated(e)?`<span class="lib-upd" role="button" tabindex="0" data-upd="${e.id}">${ICON_REFRESH}${updating.has(e.id)?'Actualizando…':'Actualizar transcripción'}</span>`:''}</span>
        <svg class="lib-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
      </button>
      <button class="lib-edit" type="button" data-edit="${e.id}" aria-label="Cambiar el nombre de ${esc(dispName(e))}">${ICON_EDIT}</button>
      <button class="lib-del" type="button" data-del="${e.id}" aria-label="Eliminar ${esc(dispName(e))}">${ICON_TRASH}</button>
    </div>`).join('');
  freshEnter=false;                                                  // la entrada se anima una sola vez
}
async function openBook(id,push=true){
  const e=lib.find(x=>x.id===id);if(!e)return;
  freshId=null;                                                     // al entrar a cualquier PDF, el «Nuevo» se va
  let b=await DB.get('book:'+id);
  if(!b&&e.shared){
    toast('Trayendo las canciones…');
    try{b=await fetchShared(e);}catch(err){console.error('Tablatura:',err);toast('No se pudieron traer las canciones. Revisa tu internet.');return;}
  }
  if(!b&&e.cloudId){
    const F=window.CirculosFavs;if(!F?.nick){toast('Entra con tu ID en Favoritos para traer este PDF');return;}
    toast('Trayendo las canciones desde tu ID…');
    try{b=await F.loadBook({id:e.cloudId,parts:e.parts||1});}catch(err){console.error('Tablatura:',err);}
    if(!b){toast('No se pudieron traer las canciones. Revisa tu internet.');return;}
    await DB.set('book:'+id,b);e.local=true;saveIndex();
  }
  if(!b){toast('No se encontraron las canciones de este PDF');return;}
  book=b;curId=id;DB.set('current',id);
  $('tabSearch').value='';listFilter='all';showList();scrollTo({top:Math.max(0,$('tabListPanel').offsetTop-90),behavior:'smooth'});
  if(push)Nav.push('list','#',{book:id});
}
$('tabLibList').addEventListener('click',e=>{
  const u=e.target.closest('[data-upd]');if(u){e.stopPropagation();askUpdate(u.dataset.upd);return;}
  const o=e.target.closest('[data-open]');if(o){openBook(o.dataset.open);return;}
  const d=e.target.closest('[data-del]');if(d){askDelete(d.dataset.del);return;}
  const r=e.target.closest('[data-edit]');if(r)askRename(r.dataset.edit);
});
/* Cambiar el nombre: ventanita al estilo de iOS; con ID, el nombre nuevo llega a los demás dispositivos */
let nameSheet=null;
function askRename(id){
  const e=lib.find(x=>x.id===id);if(!e)return;
  if(!nameSheet){
    nameSheet=document.createElement('div');nameSheet.className='app-sheet lib-sheet';nameSheet.id='libNameSheet';
    nameSheet.innerHTML=`<div class="app-sheet-backdrop" data-close></div>
      <section class="app-sheet-card lib-confirm" role="dialog" aria-modal="true" aria-labelledby="libNameTitle">
        <form class="lib-confirm-box lib-name-form" autocomplete="off">
          <span class="lib-confirm-icon is-blue">${ICON_EDIT}</span>
          <h2 id="libNameTitle">Cambiar nombre</h2>
          <p>Ponle un nombre fácil de reconocer. El archivo PDF original no cambia.</p>
          <div class="lib-name-field"><input id="libNameInput" maxlength="60" autocapitalize="sentences" spellcheck="false" aria-label="Nombre"><button type="button" class="lib-name-clear" aria-label="Borrar">×</button></div>
        </form>
        <button class="lib-confirm-save" type="button">Guardar</button>
        <button class="lib-confirm-cancel" type="button" data-close>Cancelar</button>
      </section>`;
    document.body.appendChild(nameSheet);
    nameSheet.addEventListener('click',ev=>{if(ev.target.closest('[data-close]'))nameSheet.classList.remove('open');if(ev.target.closest('.lib-name-clear')){const i=nameSheet.querySelector('input');i.value='';i.focus();}});
    nameSheet.querySelector('form').addEventListener('submit',ev=>{ev.preventDefault();nameSheet.querySelector('.lib-confirm-save').click();});
  }
  const input=nameSheet.querySelector('input');input.value=dispName(e);input.placeholder=prettyName(e.name);
  nameSheet.querySelector('.lib-confirm-save').onclick=()=>{nameSheet.classList.remove('open');renameBook(id,input.value);};
  requestAnimationFrame(()=>{nameSheet.classList.add('open');setTimeout(()=>{input.focus();input.select();},260);});
}
async function renameBook(id,value){
  const e=lib.find(x=>x.id===id);if(!e)return;
  const v=String(value||'').replace(/\s+/g,' ').trim().slice(0,60);
  const title=v&&v!==prettyName(e.name)?v:'';                      // vacío = vuelve al nombre del archivo
  if((e.title||'')===title)return;
  if(title)e.title=title;else delete e.title;
  await saveIndex();renderLib();
  if(curId===id&&!$('tabListPanel').hidden)$('tabListTitle').textContent=dispName(e);
  toast(`Ahora se llama «${dispName(e)}»`);
  const F=window.CirculosFavs;
  if(mine(e)&&F?.nick)F.renameBook(e.cloudId,title).catch(err=>console.error('Tablatura:',err));
}
$('tabLibBack').addEventListener('click',showLib);
/* Eliminar: hoja de confirmación al estilo de iOS */
let delSheet=null;
function askDelete(id){
  const e=lib.find(x=>x.id===id);if(!e)return;
  const F=window.CirculosFavs,cloud=!!(F?.nick&&mine(e));
  if(!delSheet){
    delSheet=document.createElement('div');delSheet.className='app-sheet lib-sheet';delSheet.id='libSheet';
    delSheet.innerHTML=`<div class="app-sheet-backdrop" data-close></div>
      <section class="app-sheet-card lib-confirm" role="alertdialog" aria-modal="true" aria-labelledby="libDelTitle">
        <div class="lib-confirm-box"><span class="lib-confirm-icon">${ICON_TRASH}</span><h2 id="libDelTitle"></h2><p></p></div>
        <button class="lib-confirm-del" type="button">Eliminar</button>
        <button class="lib-confirm-cancel" type="button" data-close>Cancelar</button>
      </section>`;
    document.body.appendChild(delSheet);
    delSheet.addEventListener('click',ev=>{if(ev.target.closest('[data-close]'))delSheet.classList.remove('open');});
  }
  delSheet.querySelector('h2').textContent=`¿Eliminar «${dispName(e)}»?`;
  delSheet.querySelector('p').textContent=`Sus ${e.songs} canciones se quitan de Mis partituras${cloud?` en este dispositivo y en los demás con tu ID «${F.nick}»`:' de este dispositivo'}. El archivo PDF original no se borra.`;
  delSheet.querySelector('.lib-confirm-del').onclick=()=>{delSheet.classList.remove('open');removeBook(id);};
  requestAnimationFrame(()=>delSheet.classList.add('open'));
}
async function removeBook(id,{fromCloud=false}={}){
  const e=lib.find(x=>x.id===id);if(!e)return;
  const row=document.querySelector(`.lib-row [data-del="${id}"]`)?.closest('.lib-row');
  if(row&&!fromCloud){row.classList.add('is-leaving');await new Promise(r=>setTimeout(r,260));}
  lib=lib.filter(x=>x!==e);await DB.del('book:'+id);await DB.del('pdf:'+id);await saveIndex();
  if(e.shared&&!fromCloud){const h=hiddenShared();if(!h.includes(id)){h.push(id);store.set(HIDDEN_KEY,JSON.stringify(h));}}   // no vuelve a aparecer aquí
  if(curId===id){curId=null;DB.del('current');if(book&&!$('tabSong').hidden)stop();book=null;}
  if(!fromCloud){
    const F=window.CirculosFavs;
    if(mine(e)&&F?.nick)F.removeBook(e.cloudId).catch(err=>console.error('Tablatura:',err));
    toast(`Se eliminó «${dispName(e)}»`);
  }
  if(!$('tabLib').hidden||!lib.length||(fromCloud&&!book))showLib();
}

/* ───────── Lista de canciones ───────── */
const norm=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
function showList(){
  stop();$('tabLoad').hidden=true;$('tabSong').hidden=true;$('tabLib').hidden=true;$('tabListPanel').hidden=false;KB.refresh();FAB.refresh();Head.set(null);
  $('tabListTitle').textContent=dispName(lib.find(x=>x.id===curId))||prettyName(book.name);
  $('tabListSub').textContent=`${book.songs.length} canciones`;
  renderList();
}
/* ───────── Canciones favoritas: con corazón, en este dispositivo y con ID en todos ───────── */
const ICON_HEART='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3s-7.8-4.7-7.8-10.4A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 7.8 2.6c0 5.7-7.8 10.4-7.8 10.4Z"/></svg>';
let listFilter='all';
const favKey=i=>tempoKey(curId,book.songs[i].number??'i'+i);
const tabFavs=()=>{try{return new Set(JSON.parse(store.get('tab-favs','[]'))||[]);}catch(e){return new Set();}};
const isFav=i=>!!book&&tabFavs().has(favKey(i));
function setFav(i,on){
  const f=tabFavs(),k=favKey(i);if(on)f.add(k);else f.delete(k);
  store.set('tab-favs',JSON.stringify([...f]));store.set('tab-favs-at',String(Date.now()));
  window.CirculosFavs?.syncSoon?.();
}
function favCount(){if(!book)return 0;const f=tabFavs();let n=0;book.songs.forEach((s,i)=>{if(f.has(favKey(i)))n++;});return n;}
function paintFav(btn,on,name){btn.innerHTML=ICON_HEART;btn.classList.toggle('is-on',on);btn.setAttribute('aria-pressed',String(on));btn.setAttribute('aria-label',(on?'Quitar de favoritos':'Agregar a favoritos')+(name?': '+name:''));}
function renderList(){
  const q=norm($('tabSearch').value.trim()),f=tabFavs(),n=favCount();
  if(!n)listFilter='all';
  $('tabFilter').hidden=!n;$('tabFavCount').textContent=n;
  $('tabFilter').querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.f===listFilter)));
  const list=book.songs.map((s,i)=>({s,i,fav:f.has(favKey(i))})).filter(({s,fav})=>(listFilter!=='fav'||fav)&&(!q||norm((s.number??'')+' '+s.title).includes(q)||String(s.number)===q));
  $('tabList').innerHTML=list.map(({s,i,fav})=>`<div class="tab-item" role="button" tabindex="0" data-i="${i}"><b>${s.number??'·'}</b><span>${esc(s.title)}</span><button class="tab-fav${fav?' is-on':''}" type="button" data-fav="${i}" aria-pressed="${fav}" aria-label="${fav?'Quitar de favoritos':'Agregar a favoritos'}">${ICON_HEART}</button></div>`).join('')||`<p class="tab-empty">${listFilter==='fav'?'Ninguna favorita con esa búsqueda.':'Sin resultados.'}</p>`;
}
$('tabSearch').addEventListener('input',renderList);
document.querySelector('#tabFilter .tf-heart').innerHTML=ICON_HEART;
$('tabFilter').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b||b.dataset.f===listFilter)return;listFilter=b.dataset.f;renderList();});
$('tabList').addEventListener('click',e=>{
  const h=e.target.closest('[data-fav]');
  if(h){const i=+h.dataset.fav,on=!isFav(i);setFav(i,on);h.classList.toggle('is-on',on);h.classList.add('pop');
    if(on)toast('Agregada a favoritas');
    setTimeout(renderList,listFilter==='fav'&&!on?180:260);return;}
  const b=e.target.closest('[data-i]');if(b)openSong(+b.dataset.i);
});
$('tabList').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.tab-item')){e.preventDefault();openSong(+e.target.dataset.i);}});
$('tabSongFav').addEventListener('click',()=>{if(!song)return;const i=book.songs.indexOf(song);if(i<0)return;const on=!isFav(i);setFav(i,on);paintFav($('tabSongFav'),on);Head.sync();$('tabSongFav').classList.add('pop');setTimeout(()=>$('tabSongFav').classList.remove('pop'),400);toast(on?'Agregada a favoritas':'Quitada de favoritas');});
/* Llegaron favoritas desde otro dispositivo */
document.addEventListener('circulos:tabfavs',()=>{if(!book)return;if(!$('tabListPanel').hidden)renderList();if(song&&!$('tabSong').hidden){const i=book.songs.indexOf(song);if(i>=0)paintFav($('tabSongFav'),isFav(i));Head.sync();}});
document.querySelectorAll('.tab-newpdf').forEach(b=>b.addEventListener('click',()=>$('tabFile').click()));
$('tabBack').addEventListener('click',()=>{if(Nav.tv()==='song')history.back();else{showList();Nav.replace('list','#',{book:curId});}});

/* ───────── Digitación: dónde tocar cada nota ─────────
   Guitarra: cuerdas de la 1.ª (MI agudo, índice 0) a la 6.ª (MI grave, índice 5).
   Ukelele GCEA: 1.ª LA, 2.ª MI, 3.ª DO, 4.ª SOL (la 4.ª es aguda: afinación normal del ukelele).
   Tres formas de repartir las notas:
   · mid  «Mitad del mástil» (predeterminada): cuerdas agudas entre los trastes 3 y 12.
          En la guitarra suena a la altura real de la melodía (una octava más aguda que la guitarra normal).
   · low  «Cerca de la cejuela»: trastes bajos sin cuerdas al aire. En la guitarra suena una octava más grave.
   · open «Con cuerdas al aire»: como la anterior, pero usando cuerdas al aire.
   En el ukelele el DO más grave solo existe al aire, así que ahí la cuerda al aire se evita pero no se prohíbe. */
const INSTS={
  guitar:{strings:[64,59,55,50,45,40],maxFret:17,shift:{mid:0,low:-12,open:-12},sp:[0,0.1,0.6,2.6,4,5]},
  uke:{strings:[69,64,60,67],maxFret:15,shift:{mid:0,low:0,open:0},sp:[0,0.15,0.9,1.4],softOpen:true}
};
const midStat=(o,sp)=>sp[o.s]+(o.f<3?(3-o.f)*1.3+0.5:o.f>12?(o.f-12)*1.1+0.5:(o.f<5?(5-o.f)*0.18:o.f>10?(o.f-10)*0.18:0));
const lowStat=o=>(o.f>12?(o.f-12)*0.7:0)+o.f*0.025;
const MODES={mid:{open:false},low:{open:false},open:{open:true}};
function positions(p,inst,allowOpen){const out=[];inst.strings.forEach((o,s)=>{const f=p-o;if(f>=(allowOpen?0:1)&&f<=inst.maxFret)out.push({s,f});});return out;}
function fingering(notes,modeName,instName){
  const inst=INSTS[instName]||INSTS.guitar,mName=MODES[modeName]?modeName:'mid',mode=MODES[mName];
  const allowOpen=mode.open||!!inst.softOpen;
  let shift=inst.shift[mName];
  if(instName==='uke'){                                          // la canción entera una octava arriba si así cabe mejor
    const lo=Math.min(...inst.strings),hi=Math.max(...inst.strings)+12;
    const out=k=>notes.filter(n=>n.midi+k<lo||n.midi+k>hi).length;
    if(out(12)<out(0))shift=12;
  }
  const cand=notes.map(n=>{
    let p=n.midi+shift,opts=positions(p,inst,allowOpen);
    if(!opts.length){p+=12;opts=positions(p,inst,allowOpen);}         // muy grave: una octava arriba
    if(!opts.length){p-=24;opts=positions(p,inst,allowOpen);}         // muy aguda: una octava abajo
    return{p,opts};
  });
  const base=mName==='mid'?o=>midStat(o,inst.sp):lowStat;
  const stat=inst.softOpen&&!mode.open?o=>base(o)+(o.f===0?4:0):base;
  const move=(a,b)=>{
    if(a.f===0||b.f===0)return Math.abs(a.s-b.s)*0.15;
    const df=Math.abs(a.f-b.f);
    return (df<=3?df*0.22:1.1+(df-3)*0.55)+Math.abs(a.s-b.s)*0.12;
  };
  // Viterbi: el camino con menos saltos de la mano
  let prev=null;const back=[];
  cand.forEach((c,i)=>{
    const cost=c.opts.map(o=>{
      if(!prev)return{c:stat(o),from:-1};
      let best=1e9,from=-1;
      prev.forEach((pc,j)=>{const t=pc.c+move(cand[i-1].opts[j],o)+(notes[i].tied&&(cand[i-1].opts[j].s!==o.s||cand[i-1].opts[j].f!==o.f)?50:0);if(t<best){best=t;from=j;}});
      return{c:best+stat(o),from};
    });
    back.push(cost.map(x=>x.from));prev=cost;
  });
  const out=new Array(notes.length);
  if(!prev||!prev.length)return out;
  let j=prev.reduce((bi,x,i,arr)=>x.c<arr[bi].c?i:bi,0);
  for(let i=notes.length-1;i>=0;i--){const o=cand[i].opts[j];out[i]=o?{...o,p:cand[i].p}:null;j=back[i][j];}
  return out;
}

/* ───────── Piano: nombre de cada nota con puntos de octava ─────────
   La octava del DO central (DO4–SI4) va sin puntos; un punto arriba = una octava más aguda (más a la derecha),
   dos puntos = dos octavas; un punto abajo = una octava más grave (más a la izquierda). */
const N_LAT_S=['Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si'],N_LAT_F=['Do','Re♭','Re','Mi♭','Mi','Fa','Sol♭','Sol','La♭','La','Si♭','Si'];
const N_EN_S=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'],N_EN_F=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
function noteName(p,flats){const L=latin(),pc=((p%12)+12)%12;return(L?(flats?N_LAT_F:N_LAT_S):(flats?N_EN_F:N_EN_S))[pc];}
const octDots=p=>Math.floor(p/12)-1-4;
const isBlack=p=>[1,3,6,8,10].includes(((p%12)+12)%12);

/* ───────── Dibujo de la tablatura ───────── */
const LATIN={C:'DO',D:'RE',E:'MI',F:'FA',G:'SOL',A:'LA',B:'SI'};
const latin=()=>store.get('circulos-notation','english')==='latin';
const chordName=t=>latin()?t.replace(/(^|\/)([A-G])/g,(m,a,b)=>a+LATIN[b]):t;
const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEY_NAMES=['DO','SOL','RE','LA','MI','SI','FA♯','DO♯'],KEY_FLATS=['DO','FA','SI♭','MI♭','LA♭','RE♭','SOL♭','DO♭'];
const KEY_EN=['C','G','D','A','E','B','F♯','C♯'],KEY_EN_F=['C','F','B♭','E♭','A♭','D♭','G♭','C♭'];
function keyName(f){const L=latin();if(f>=0)return(L?KEY_NAMES:KEY_EN)[f]||'';return(L?KEY_FLATS:KEY_EN_F)[-f]||'';}

function openSong(i,how='push'){
  song=book.songs[i];stop();$('tabKb').checked=true;
  songKey=tempoKey(curId,song.number??'i'+i);applyTempo();
  $('tabListPanel').hidden=true;$('tabSong').hidden=false;
  $('tabSongNum').hidden=song.number==null;$('tabSongNum').querySelector('b').textContent=song.number??'';
  $('tabSongNum').classList.toggle('is-long',String(song.number??'').length>2);
  $('tabSongTitle').textContent=song.title;paintFav($('tabSongFav'),isFav(i),song.title);Head.set(song);
  const verses=Math.max(0,...song.measures.flatMap(m=>m.notes.map(n=>(n.lyrics||[]).length)));
  $('tabVerse').innerHTML='<option value="-1">Sin letra</option>'+Array.from({length:verses},(_,k)=>`<option value="${k}">Estrofa ${k+1}</option>`).join('');
  $('tabVerse').value=String(Math.min(prefs.verse,verses-1));
  $('tabSongInfo').textContent=[song.time&&`Compás ${song.time}`,`Tonalidad con ${song.fifths>0?song.fifths+' ♯':song.fifths<0?(-song.fifths)+' ♭':'sin alteraciones'} (${keyName(song.fifths)} mayor o su relativa menor)`,`páginas ${song.pages.join(', ')}`].filter(Boolean).join(' · ');
  const hash='#'+(song.number??i);
  if(how==='push')Nav.push('song',hash,{book:curId,i});else if(how==='replace')Nav.replace('song',hash,{book:curId,i});
  render();scrollTo({top:$('tabSong').offsetTop-80,behavior:'smooth'});
  document.dispatchEvent(new CustomEvent('circulos:tabsong'));
}
let events=[];
const instNow=()=>$('tabInst').value;
function render(){
  if(!song)return;
  const verse=+$('tabVerse').value,showChords=$('tabChords').checked,mode=$('tabMode').value,inst=instNow(),piano=inst==='piano';
  const [num,den]=(song.time||'4/4').split('/').map(Number),L=num*4/den||4,beat=den===8&&num%3===0?1.5:1;
  const flats=song.fifths<0;
  // eventos en orden con su digitación (en el piano, la nota tal cual)
  events=[];song.measures.forEach((m,mi)=>m.notes.forEach(n=>events.push({...n,mi,dur:n.dur||L})));
  const notes=events.filter(e=>!e.rest);
  if(piano)notes.forEach(n=>{n.pos={p:n.midi};n.name=noteName(n.midi,flats);n.dots=octDots(n.midi);});
  else{const pos=fingering(notes,mode,inst);notes.forEach((n,i)=>{n.pos=pos[i];});}
  // ancho natural de cada nota y de cada compás
  const sheet=$('tabSheet'),W=Math.max(300,sheet.clientWidth);
  const nw=e=>{let w=26+16*Math.sqrt(e.dur);const ly=verse>=0&&e.lyrics&&e.lyrics[verse];if(ly)w=Math.max(w,ly.length*6.4+10);
    if(piano&&e.name)w=Math.max(w,e.name.length*8+12);
    if(showChords&&e.chords&&e.chords.length)w=Math.max(w,e.chords.reduce((a,c)=>a+chordName(c.text).length*6.6+6,0));return w;};
  const measures=song.measures.map((m,mi)=>{const ev=events.filter(e=>e.mi===mi);return{ev,w:14+ev.reduce((a,e)=>a+nw(e),0)};});
  const LEFT=piano?10:26,lines=[];let cur=[],cw=LEFT;
  for(const m of measures){if(cur.length&&cw+m.w>W){lines.push(cur);cur=[];cw=LEFT;}cur.push(m);cw+=m.w;}
  if(cur.length)lines.push(cur);
  const hasChords=showChords&&events.some(e=>e.chords&&e.chords.length),hasLyr=verse>=0;
  const NS=piano?0:INSTS[inst].strings.length,CH=hasChords?18:2,SP=piano?0:(NS===4?12:11);
  // piano: una fila de nombres (NB = línea base); tablatura: NS cuerdas entre TT y TB
  const TT=CH+10,TB=piano?0:TT+(NS-1)*SP,NB=CH+30,BT=piano?NB-24:TT,BB=piano?NB+14:TB;
  const RY=piano?NB+18:TB+8,RH=20,LY=RY+RH+14,H=hasLyr?LY+8:RY+RH+6;
  let html='',idx=0,lastNote=null;
  lines.forEach((line,li)=>{
    const nat=LEFT+line.reduce((a,m)=>a+m.w,0),last=li===lines.length-1;
    const k=last&&nat<W*0.75?1:(W-2)/nat;
    let svg=`<svg class="tab-line${piano?' is-piano':''}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${piano?'Notas para piano':'Tablatura'}, línea ${li+1}">`;
    if(!piano){
      for(let s=0;s<NS;s++)svg+=`<line class="tl-str" x1="0" x2="${(nat*k).toFixed(1)}" y1="${TT+s*SP}" y2="${TT+s*SP}"/>`;
      const span=(NS-1)*SP;
      svg+=`<text class="tl-tab" x="7" y="${TT+span*.24+3}">T</text><text class="tl-tab" x="7" y="${TT+span*.54+3}">A</text><text class="tl-tab" x="7" y="${TT+span*.84+3}">B</text>`;
    }
    svg+=`<line class="tl-bar" x1="0.5" x2="0.5" y1="${BT}" y2="${BB}"/>`;
    let x=LEFT*k,chordEnd=-1e9;
    const stems=[];
    line.forEach((m,mIdx)=>{
      let cx=x+8*k,t=0;
      m.ev.forEach(e=>{
        const w=nw(e)*k,c=cx+9;
        e.x=c;e.line=li;
        if(hasChords)for(const ch of e.chords||[]){
          const label=chordName(ch.text);let cxp=Math.max(c-4+(ch.at/(e.dur||1))*w,chordEnd+5);   // sin encimar acordes
          chordEnd=cxp+label.length*6.6;
          svg+=`<text class="tl-chord" x="${cxp.toFixed(1)}" y="${CH-4}">${esc(label)}</text>`;}
        if(e.rest){svg+=`<rect class="tl-rest" x="${(c-5).toFixed(1)}" y="${RY+6}" width="10" height="3.2" rx="1.6"/>`;stems.push({x:c,rest:true,t,dur:e.dur});}
        else if(piano){
          if(e.tied&&lastNote&&lastNote.line===li)svg+=`<path class="tl-tie" d="M${(lastNote.x+8).toFixed(1)} ${NB+6} Q${((lastNote.x+c)/2).toFixed(1)} ${NB+13} ${(c-8).toFixed(1)} ${NB+6}"/>`;
          lastNote={x:c,line:li};
          const bw=e.name.length*8.4+12;
          let g=`<g class="tl-note${e.tied?' is-tied':''}" data-i="${idx}"><rect class="tl-now" x="${(c-bw/2).toFixed(1)}" y="${NB-16-(e.dots>1?5.5:0)}" width="${bw.toFixed(1)}" height="${22+(Math.abs(e.dots)>1?5.5:0)}" rx="8"/><text class="tl-name" x="${c.toFixed(1)}" y="${NB}">${esc(e.name)}</text>`;
          for(let d=1;d<=Math.abs(e.dots);d++){const y=e.dots>0?NB-13-(d-1)*5.5:NB+5+(d-1)*5.5;g+=`<circle class="tl-oct" cx="${c.toFixed(1)}" cy="${y}" r="1.9"/>`;}
          svg+=g+'</g>';
          stems.push({x:c,t,dur:e.dur});
        }
        else if(e.pos){
          const y=TT+e.pos.s*SP,label=e.tied?`(${e.pos.f})`:String(e.pos.f);
          if(e.tied&&lastNote&&lastNote.line===li)svg+=`<path class="tl-tie" d="M${(lastNote.x+6).toFixed(1)} ${y-7} Q${((lastNote.x+c)/2).toFixed(1)} ${y-14} ${(c-8).toFixed(1)} ${y-7}"/>`;
          lastNote={x:c,line:li};
          const bw=label.length*8+12;
          svg+=`<g class="tl-note" data-i="${idx}"><rect class="tl-now" x="${(c-bw/2).toFixed(1)}" y="${y-8}" width="${bw}" height="16" rx="6"/><text class="tl-fret${e.tied?' is-tied':''}" x="${c.toFixed(1)}" y="${y+4}">${label}</text></g>`;
          stems.push({x:c,t,dur:e.dur});
        }
        if(hasLyr&&e.lyrics&&e.lyrics[verse])svg+=`<text class="tl-lyr" x="${c.toFixed(1)}" y="${LY}">${esc(e.lyrics[verse])}</text>`;
        svg+=`<rect class="tl-hit" data-i="${idx}" x="${(cx).toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${H}"><title>Escuchar desde aquí</title></rect>`;
        e.idx=idx++;t+=e.dur;cx+=w;
      });
      x+=m.w*k;
      svg+=`<line class="tl-bar" x1="${(x-0.5).toFixed(1)}" x2="${(x-0.5).toFixed(1)}" y1="${BT}" y2="${BB}"/>`;
      // ritmo debajo: plicas, corcheas unidas por pulso, puntillos
      const ms=stems.splice(0);
      const groups=[];ms.forEach(st=>{if(st.rest||st.dur>=1||st.dur<=0){groups.push([st]);return;}const g=groups[groups.length-1];if(g&&!g[0].rest&&g[0].dur<1&&Math.floor((g[0].t+1e-6)/beat)===Math.floor((st.t+1e-6)/beat))g.push(st);else groups.push([st]);});
      for(const g of groups){
        for(const st of g){
          if(st.rest)continue;
          const len=st.dur>=4?0:st.dur>=2?9:RH-4;
          if(len)svg+=`<line class="tl-stem" x1="${st.x}" x2="${st.x}" y1="${RY}" y2="${RY+len}"/>`;
          else svg+=`<circle class="tl-whole" cx="${st.x}" cy="${RY+5}" r="3"/>`;
          if([0.75,1.5,3,6].some(d=>Math.abs(st.dur-d)<1e-6))svg+=`<circle class="tl-dot" cx="${st.x+4}" cy="${RY+len-1}" r="1.4"/>`;
        }
        const flagged=g.filter(st=>!st.rest&&st.dur<1);
        if(flagged.length>1){
          const a=flagged[0].x,b=flagged[flagged.length-1].x;
          svg+=`<line class="tl-beam" x1="${a}" x2="${b}" y1="${RY+RH-4}" y2="${RY+RH-4}"/>`;
          flagged.forEach((st,ii)=>{if(st.dur<=0.375){const nx=flagged[ii+1]?flagged[ii+1].x:st.x-6;svg+=`<line class="tl-beam" x1="${st.x}" x2="${ii+1<flagged.length?nx:st.x-6}" y1="${RY+RH-8}" y2="${RY+RH-8}"/>`;}});
        }else if(flagged.length===1){const st=flagged[0];svg+=`<path class="tl-flag" d="M${st.x} ${RY+RH-4} q5 -2 6 -8"/>`;if(st.dur<=0.375)svg+=`<path class="tl-flag" d="M${st.x} ${RY+RH-8} q5 -2 6 -8"/>`;}
      }
    });
    svg+='</svg>';html+=svg;
  });
  sheet.innerHTML=html;lastW=sheet.clientWidth;
  KB.setSong(piano?notes.map(n=>n.midi):null,flats);
}
function syncInst(){const v=instNow(),piano=v==='piano';$('tabModeWrap').hidden=piano;$('tabKbWrap').hidden=!piano;
  document.querySelectorAll('.tab-inst [data-inst]').forEach(b=>{const on=b.dataset.inst===v;b.classList.toggle('is-on',on);b.setAttribute('aria-checked',on);});}
document.querySelector('.tab-inst').addEventListener('click',e=>{const b=e.target.closest('[data-inst]');if(!b||b.dataset.inst===instNow())return;
  if(b.dataset.inst==='piano')$('tabKb').checked=true;
  $('tabInst').value=b.dataset.inst;$('tabInst').dispatchEvent(new Event('change'));});
['tabVerse','tabChords','tabMode','tabInst'].forEach(id=>$(id).addEventListener('change',()=>{
  prefs.verse=+$('tabVerse').value;store.set('tab-verse',prefs.verse);store.set('tab-chords',$('tabChords').checked?'1':'0');store.set('tab-mode',$('tabMode').value);store.set('tab-inst',instNow());
  syncInst();stop();render();
}));
$('tabChords').checked=prefs.chords;$('tabMode').value=MODES[prefs.mode]?prefs.mode:'mid';
$('tabInst').value=['guitar','uke','piano'].includes(prefs.inst)?prefs.inst:'guitar';syncInst();
$('tabKb').checked=prefs.kb;
$('tabKb').addEventListener('change',()=>KB.refresh());
let rz=0,lastW=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{     // en el celular la barra de direcciones cambia el alto: eso no redibuja
  const w=$('tabSheet').clientWidth;if(!$('tabSong').hidden&&w&&w!==lastW){lastW=w;render();}},200);});
document.addEventListener('circulos:notation',()=>{if(song)render();});

/* ───────── Teclado flotante (solo piano) ─────────
   Muestra de la nota más grave a la más aguda de la canción, completo, sin desplazarse.
   Se arrastra con el dedo o el ratón, se agranda o achica con dos dedos (en PC: Ctrl + rueda, o la esquina),
   y se quita con la X. Las teclas se iluminan mientras suena la canción y suenan al tocarlas. */
const KB=(()=>{
  const el=document.createElement('div');el.className='kb-float';el.id='kbFloat';el.hidden=true;
  el.innerHTML='<div class="kb-grip" aria-hidden="true"></div><button class="kb-close" type="button" aria-label="Quitar el teclado"><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg></button><svg class="kb-svg" role="img" aria-label="Teclado de piano"></svg><span class="kb-resize" aria-hidden="true"></span>';
  document.body.appendChild(el);
  const svg=el.querySelector('.kb-svg'),WW=10,WH=42,BW=6.2,BH=26;
  let lo=60,hi=72,flats=false,has=false,nWhite=8,st=null,lit=null,drawn='',lastSong=null,lastKind='';
  /* Lugar y tamaño: uno para computadora y otro para celular; con ID viajan a los demás dispositivos */
  const KIND=()=>innerWidth<700?'m':'d';
  const readPlace=()=>{try{const p=JSON.parse(store.get('tab-kb-place')||'{}')||{};const v=p[KIND()];return v&&v.w?{...v}:null;}catch(e){return null;}};
  st=readPlace();lastKind=KIND();
  const minW=()=>Math.min(140,innerWidth-16),maxW=()=>Math.max(innerWidth*1.6,1200);
  const clampW=w=>Math.max(minW(),Math.min(maxW(),w));
  function headerBottom(){const h=document.querySelector('.app-header');return h?h.getBoundingClientRect().bottom:60;}
  function defaults(){
    const aspect=nWhite*WW/WH,phone=innerWidth<700;
    const w=phone?Math.max(170,innerWidth*.5):Math.min(Math.max(310,(125-26)*aspect+20),innerWidth*.6);   // celular: la mitad de la pantalla; computadora: unos 310 × 125
    return{w,x:(innerWidth-w)/2,y:headerBottom()+8};}
  function place(){
    if(!st)st=defaults();
    st.w=clampW(st.w);el.style.width=st.w+'px';
    // siempre entero dentro de la pantalla (si es más ancho que la pantalla, al menos sin huecos a los lados)
    const h=el.offsetHeight||120,top=headerBottom()+4;
    st.x=st.w<=innerWidth-8?Math.max(4,Math.min(innerWidth-st.w-4,st.x)):Math.min(4,Math.max(innerWidth-st.w-4,st.x));
    st.y=Math.max(top,Math.min(innerHeight-h-4,st.y));el.style.transform=`translate3d(${st.x}px,${st.y}px,0)`;
  }
  let raf=0;const placeSoon=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;place();});};
  function save(){
    let p={};try{p=JSON.parse(store.get('tab-kb-place')||'{}')||{};}catch(e){p={};}
    p[KIND()]={x:Math.round(st.x),y:Math.round(st.y),w:Math.round(st.w)};
    store.set('tab-kb-place',JSON.stringify(p));store.set('tab-kb-place-at',String(Date.now()));
    window.CirculosFavs?.syncSoon?.();
  }
  document.addEventListener('circulos:kb',()=>{                    // llegó desde otro dispositivo
    if(pts.size||demoRaf)return;
    const v=readPlace();if(v){st=v;if(!el.hidden)place();}
  });
  function dots(cx,y0,d,step){let h='';for(let k=1;k<=Math.abs(d);k++)h+=`<circle class="kb-oct" cx="${cx}" cy="${d>0?y0-(k-1)*step:y0+(k-1)*step}" r=".85"/>`;return h;}
  function draw(){
    const whites=[];for(let m=lo;m<=hi;m++)if(!isBlack(m))whites.push(m);
    nWhite=whites.length;
    svg.setAttribute('viewBox',`0 0 ${nWhite*WW} ${WH}`);svg.style.aspectRatio=`${nWhite*WW} / ${WH}`;
    const wx={};let h='';
    whites.forEach((m,i)=>{wx[m]=i*WW;const cx=i*WW+WW/2,d=octDots(m);
      h+=`<g class="kb-key kb-w" data-m="${m}"><rect x="${i*WW+.3}" y=".3" width="${WW-.6}" height="${WH-.6}" rx="1.3"/><text x="${cx}" y="${WH-6.2}">${esc(noteName(m,flats))}</text>${d>0?dots(cx,WH-12.6,d,2.4):dots(cx,WH-3.1,d,2.4)}</g>`;});
    for(let m=lo;m<=hi;m++)if(isBlack(m)&&wx[m-1]!=null){const x=wx[m-1]+WW-BW/2,cx=x+BW/2,d=octDots(m);
      h+=`<g class="kb-key kb-b" data-m="${m}"><rect x="${x}" y="0" width="${BW}" height="${BH}" rx="1"/><text x="${cx}" y="${BH-4.4}">${esc(noteName(m,flats))}</text>${d>0?dots(cx,BH-9.4,d,2):dots(cx,BH-2,d,2)}</g>`;}
    svg.innerHTML=h;lit=null;
  }
  function refresh(){
    const show=has&&$('tabKb').checked&&!$('tabSong').hidden&&instNow()==='piano';
    el.hidden=!show;if(show)place();
  }
  function setSong(midis,fl){
    if(!midis||!midis.length){has=false;refresh();return;}
    let a=Math.min(...midis),z=Math.max(...midis);while(isBlack(a))a--;while(isBlack(z))z++;
    // en la computadora, al menos 12 teclas blancas (unos 310 × 125 por defecto); se agregan a los lados
    const minWhite=KIND()==='d'?12:0;let nw=0;for(let m=a;m<=z;m++)if(!isBlack(m))nw++;
    for(let up=true;nw<minWhite;up=!up){if(up){z++;while(isBlack(z))z++;}else{a--;while(isBlack(a))a--;}nw++;}
    lastSong=[midis,fl];
    const key=a+'|'+z+'|'+fl+'|'+latin();
    if(key!==drawn){lo=a;hi=z;flats=fl;draw();drawn=key;}
    has=true;refresh();
  }
  function light(m){
    if(lit)lit.classList.remove('is-on');lit=null;
    if(m==null)return;
    const k=svg.querySelector(`.kb-key[data-m="${m}"]`);if(k){k.classList.add('is-on');lit=k;}
  }
  // arrastrar, pellizcar y tocar teclas
  const pts=new Map();let drag=null,pinch=null;
  const two=()=>{const [a,b]=[...pts.values()];return{d:Math.hypot(a.x-b.x,a.y-b.y)||1,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};};
  el.addEventListener('pointerdown',e=>{
    if(e.target.closest('.kb-close'))return;
    e.preventDefault();try{el.setPointerCapture(e.pointerId);}catch(err){}
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===1)drag={x0:e.clientX,y0:e.clientY,px:st.x,py:st.y,w0:st.w,moved:false,resize:!!e.target.closest('.kb-resize'),key:e.target.closest('.kb-key')};
    else if(pts.size===2){const g=two();pinch={d0:g.d,cx0:g.cx,cy0:g.cy,w0:st.w,px:st.x,py:st.y};if(drag)drag.moved=true;}
  });
  el.addEventListener('pointermove',e=>{
    if(!pts.has(e.pointerId))return;
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch&&pts.size>=2){
      const g=two(),w=clampW(pinch.w0*g.d/pinch.d0),r=w/pinch.w0;
      st.w=w;st.x=g.cx-(pinch.cx0-pinch.px)*r;st.y=g.cy-(pinch.cy0-pinch.py)*r;placeSoon();
    }else if(drag){
      const dx=e.clientX-drag.x0,dy=e.clientY-drag.y0;
      if(!drag.moved&&Math.hypot(dx,dy)>6)drag.moved=true;
      if(drag.moved){if(drag.resize)st.w=clampW(drag.w0+dx);else{st.x=drag.px+dx;st.y=drag.py+dy;}placeSoon();}
    }
  });
  const end=e=>{
    if(!pts.has(e.pointerId))return;
    pts.delete(e.pointerId);
    if(pts.size<2&&pinch){pinch=null;drag=null;}
    if(pts.size===0){
      if(drag&&!drag.moved&&drag.key&&e.type==='pointerup'&&window.CirculosPiano){
        const m=+drag.key.dataset.m;window.CirculosPiano.unlock();window.CirculosPiano.play(m,{velocity:.8});
        if(!playing){light(m);setTimeout(()=>{if(!playing)light(null);},350);}
      }
      drag=null;save();
    }
  };
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  el.addEventListener('wheel',e=>{                                  // PC: Ctrl + rueda o pellizco del touchpad
    if(!e.ctrlKey)return;e.preventDefault();
    const w=clampW(st.w*Math.exp(-e.deltaY*0.01)),r=w/st.w;
    st.x=e.clientX-(e.clientX-st.x)*r;st.y=e.clientY-(e.clientY-st.y)*r;st.w=w;placeSoon();clearTimeout(el._t);el._t=setTimeout(save,300);
  },{passive:false});
  el.querySelector('.kb-close').addEventListener('click',()=>{$('tabKb').checked=false;refresh();});   // se quita solo en esta canción
  addEventListener('resize',()=>{const k=KIND();if(k!==lastKind){lastKind=k;st=readPlace();if(lastSong)setSong(...lastSong);}if(!el.hidden)placeSoon();});
  /* Demostración para la guía: el teclado se mueve solo y luego crece y se achica, como si lo arrastraran */
  let demoRaf=0,demoOrig=null;
  const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
  function demo(on){
    cancelAnimationFrame(demoRaf);demoRaf=0;
    if(!on){if(demoOrig){st={...demoOrig};demoOrig=null;place();}return;}
    if(el.hidden)return;
    if(!st)place();
    demoOrig={...st};
    const dx=Math.min(90,innerWidth*.18)*(st.x+st.w/2>innerWidth/2?-1:1),dy=Math.min(130,innerHeight*.16),t0=performance.now(),T=4600;
    const loop=now=>{
      const t=((now-t0)%T)/T;let k=0,sc=1;
      if(t<.28)k=ease(t/.28);else if(t<.42)k=1;else if(t<.7)k=1-ease((t-.42)/.28);
      else{const u=(t-.7)/.3;sc=1+.2*Math.sin(u*Math.PI);}
      st.x=demoOrig.x+dx*k;st.y=demoOrig.y+dy*k;st.w=demoOrig.w*sc;place();
      demoRaf=requestAnimationFrame(loop);
    };
    demoRaf=requestAnimationFrame(loop);
  }
  el.addEventListener('pointerdown',()=>{if(demoRaf){cancelAnimationFrame(demoRaf);demoRaf=0;demoOrig=null;}},true);   // si la persona lo toca, manda ella
  return{setSong,refresh,light,demo};
})();

/* ───────── Escuchar ───────── */
/* Velocidad: cada canción recuerda la suya; las que no se tocaron empiezan en 100.
   La clave es el nombre del PDF + cuántas canciones tiene + el número de canción, igual en todos los
   dispositivos; con ID de Favoritos viaja a los demás (favoritos.js guarda «tab-tempos» en la nube). */
const tempo=$('tabTempo');tempo.value=prefs.tempo;$('tabTempoVal').textContent=prefs.tempo;
let songKey='';
const tempos=()=>{try{return JSON.parse(store.get('tab-tempos','{}'))||{};}catch(e){return {};}};
function tempoKey(id,n){const e=lib.find(x=>x.id===id);return e?`${prettyName(e.name)}|${e.songs}#${n}`:`pdf#${n}`;}
function applyTempo(){const v=tempos()[songKey]||prefs.tempo;tempo.value=v;$('tabTempoVal').textContent=v;}
tempo.addEventListener('input',()=>{
  $('tabTempoVal').textContent=tempo.value;
  if(!songKey)return;
  const t=tempos(),v=+tempo.value;
  if(v===prefs.tempo)delete t[songKey];else t[songKey]=v;
  store.set('tab-tempos',JSON.stringify(t));store.set('tab-tempos-at',String(Date.now()));
  window.CirculosFavs?.syncSoon?.();
});
/* Llegaron velocidades desde otro dispositivo: si no está sonando, se aplica a la canción abierta */
document.addEventListener('circulos:tempos',()=>{if(songKey&&!playing)applyTempo();});
let playing=false,paused=false,pos=0,cur=-1,nowEl=null;
const ICON_PLAY='M8 5.5v13l10.5-6.5Z',ICON_PAUSE='M7 5.5h3.6v13H7ZM13.4 5.5H17v13h-3.6Z';
function ui(){
  const b=$('tabPlay');b.classList.toggle('is-on',playing);
  b.querySelector('span').textContent=playing?'Pausa':paused?'Continuar':'Escuchar';
  b.querySelector('path').setAttribute('d',playing?ICON_PAUSE:ICON_PLAY);
  FAB.sync();
}
/* Reproducción con el reloj del audio: las notas se programan por adelantado, así siguen sonando aunque se
   cambie de pestaña o de app (en segundo plano se programa de una vez todo lo que falta de la canción).
   En pantalla, la nota marcada se sincroniza con ese reloj. */
const P=()=>window.CirculosPiano;
let run=null,tick=0,lastLine=-1;
const secs=e=>e.dur*60/(+tempo.value);
function pump(all){
  if(!run)return;
  const horizon=all||document.hidden?Infinity:P().time()+1.5;
  while(run.next<events.length&&run.t<horizon){
    const i=run.next,e=events[i];
    if(!e.rest&&e.pos&&(!e.tied||i===run.first))P().schedule(e.pos.p,run.t,{velocity:.8});
    run.line.push({i,t:run.t});run.t+=secs(e);run.next++;
  }
}
function mark(i){
  if(i===cur)return;cur=i;
  if(nowEl){nowEl.classList.remove('is-now');nowEl=null;}
  const e=events[i];if(!e)return;
  KB.light(!e.rest&&e.pos?e.pos.p:null);
  if(!e.rest&&e.pos){
    const el=document.querySelector(`.tl-note[data-i="${e.idx}"]`);
    if(el){el.classList.add('is-now');nowEl=el;if(e.line!==lastLine){lastLine=e.line;if(!document.hidden)el.closest('svg').scrollIntoView({block:'center',behavior:'smooth'});}}
  }
}
function step(){
  if(!playing||!run)return;
  pump();
  const now=P().time();
  if(run.next>=events.length&&now>=run.t){stop();return;}
  let k=-1;for(let j=run.line.length-1;j>=0;j--)if(run.line[j].t<=now){k=j;break;}
  if(k>=0){mark(run.line[k].i);if(k>40)run.line.splice(0,k-1);}
}
function halt(keepMark){
  playing=false;run=null;clearInterval(tick);P()?.stopAll?.();P()?.hold?.(false);
  if(!keepMark){KB.light(null);if(nowEl){nowEl.classList.remove('is-now');nowEl=null;}}
}
/* Pausa: el sonido se corta, la nota queda marcada y al continuar se retoma desde ella */
function pause(){if(!playing)return;halt(true);paused=true;if(cur>=0)pos=cur;ui();Media.state();}
/* Detener del todo: vuelve al inicio (cambio de canción, de instrumento, fin de la canción) */
function stop(){halt(false);paused=false;pos=0;ui();Media.state();}
let starting=0;
function play(from){
  if(playing&&from==null){pause();return;}
  if(playing)halt(false);
  if(!P()){toast('El sonido no está disponible');return;}
  const resume=from==null&&paused;
  if(from!=null)pos=from;else if(!paused)pos=0;
  if(pos>=events.length)pos=0;
  lastLine=from!=null||resume?(events[pos]||{}).line:-1;
  playing=true;paused=false;cur=-1;ui();
  const my=++starting;
  P().ready().then(()=>{
    if(!playing||my!==starting)return;
    P().hold(true);
    run={first:pos,next:pos,t:P().time()+.08,line:[]};
    pump();step();clearInterval(tick);tick=setInterval(step,40);Media.state();
  });
}
/* La velocidad cambió mientras suena: lo que falta se vuelve a programar */
tempo.addEventListener('input',()=>{
  if(!playing||!run)return;
  const now=P().time()+.03;P().cancelFrom(now);
  const kept=run.line.filter(x=>x.t<now);
  const last=kept[kept.length-1];
  if(!last){run.next=run.first;run.t=now;run.line=[];}
  else{run.line=kept;run.next=last.i+1;run.t=Math.max(now,last.t+secs(events[last.i]));}
  pump();
});
/* Si el navegador tuvo que reiniciar el audio, se sigue desde la nota marcada */
document.addEventListener('circulos:audio-reset',()=>{if(playing){const at=cur>=0?cur:pos;halt(true);paused=true;pos=at;play();}});
/* Controles del sistema (pantalla bloqueada, Centro de control, teclas multimedia) */
const Media=(()=>{
  const ms=navigator.mediaSession;
  const state=()=>{if(!ms)return;try{ms.playbackState=playing?'playing':paused?'paused':'none';
    if(song)ms.metadata=new MediaMetadata({title:(song.number!=null?song.number+'. ':'')+song.title,artist:'Círculos Music'});}catch(e){}};
  if(ms){try{
    ms.setActionHandler('play',()=>{if(!playing)play();});
    ms.setActionHandler('pause',()=>{if(playing)pause();});
    ms.setActionHandler('stop',()=>stop());
  }catch(e){}}
  return{state};
})();
$('tabPlay').addEventListener('click',()=>play());
/* Barra espaciadora: Play / Pausa (en la computadora), salvo mientras se escribe */
let spaceDown=false;
const typing=t=>t&&(t.isContentEditable||t.tagName==='TEXTAREA'||(t.tagName==='INPUT'&&!/^(range|checkbox|radio|button|submit|reset|file|color)$/i.test(t.type)));
addEventListener('keydown',e=>{
  if(e.code!=='Space'&&e.key!==' ')return;
  if(typing(e.target)||e.ctrlKey||e.metaKey||e.altKey)return;
  if($('tabSong').hidden||document.querySelector('.app-sheet.open,.tuto-layer:not([hidden])'))return;
  e.preventDefault();spaceDown=true;                               // que no baje la página ni «toque» el botón enfocado
  if(!e.repeat)play();
},true);
addEventListener('keyup',e=>{if((e.code==='Space'||e.key===' ')&&spaceDown){spaceDown=false;e.preventDefault();}},true);
/* ───────── Botón flotante de Escuchar / Detener ─────────
   Aparece abajo a la izquierda cuando el botón normal sale de la pantalla al bajar; se puede arrastrar. */
const FAB=(()=>{
  const el=document.createElement('div');el.className='tab-fab';el.id='tabFab';
  el.innerHTML='<button type="button" aria-label="Escuchar"><svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5Z"/></svg><svg class="i-stop" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5.5h3.6v13H7ZM13.4 5.5H17v13h-3.6Z"/></svg></button>';
  document.body.appendChild(el);
  const btn=el.querySelector('button'),S=58;
  let st=null,raf=0,offscreen=false,drag=null,moved=false;
  try{st=JSON.parse(store.get('tab-fab-pos','null'));}catch(e){st=null;}
  function place(){
    if(!st)st={x:16,y:innerHeight-S-24};
    st.x=Math.max(4,Math.min(innerWidth-S-4,st.x));st.y=Math.max(70,Math.min(innerHeight-S-4,st.y));
    el.style.transform=`translate3d(${st.x}px,${st.y}px,0)`;
  }
  const placeSoon=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;place();});};
  function refresh(){const show=offscreen&&!$('tabSong').hidden;el.classList.toggle('show',show);if(show)place();}
  function sync(){el.classList.toggle('is-on',playing);btn.setAttribute('aria-label',playing?'Pausa':paused?'Continuar':'Escuchar');}
  new IntersectionObserver(([en])=>{offscreen=!en.isIntersecting;refresh();},{rootMargin:'-90px 0px 0px 0px'}).observe($('tabPlay'));
  btn.addEventListener('pointerdown',e=>{try{btn.setPointerCapture(e.pointerId);}catch(err){}drag={x0:e.clientX,y0:e.clientY,px:st.x,py:st.y};moved=false;});
  btn.addEventListener('pointermove',e=>{
    if(!drag)return;const dx=e.clientX-drag.x0,dy=e.clientY-drag.y0;
    if(!moved&&Math.hypot(dx,dy)>6)moved=true;
    if(moved){st.x=drag.px+dx;st.y=drag.py+dy;placeSoon();}
  });
  const end=()=>{if(drag&&moved)store.set('tab-fab-pos',JSON.stringify({x:Math.round(st.x),y:Math.round(st.y)}));drag=null;};
  btn.addEventListener('pointerup',end);btn.addEventListener('pointercancel',end);
  btn.addEventListener('click',()=>{if(moved){moved=false;return;}play();});
  addEventListener('resize',()=>{if(el.classList.contains('show'))placeSoon();});
  let demoRaf=0,demoOrig=null;
  const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
  function demo(on){
    cancelAnimationFrame(demoRaf);demoRaf=0;
    if(!on){if(demoOrig){st={...demoOrig};demoOrig=null;place();}return;}
    if(!el.classList.contains('show'))return;
    if(!st)place();
    demoOrig={...st};
    const dx=Math.min(120,innerWidth*.28)*(st.x+S/2>innerWidth/2?-1:1),dy=-Math.min(150,innerHeight*.18),t0=performance.now(),T=3600;
    const loop=now=>{
      const t=((now-t0)%T)/T;let k=0;
      if(t<.32)k=ease(t/.32);else if(t<.5)k=1;else if(t<.82)k=1-ease((t-.5)/.32);
      st.x=demoOrig.x+dx*k;st.y=demoOrig.y+dy*k;place();
      demoRaf=requestAnimationFrame(loop);
    };
    demoRaf=requestAnimationFrame(loop);
  }
  btn.addEventListener('pointerdown',()=>{if(demoRaf){cancelAnimationFrame(demoRaf);demoRaf=0;demoOrig=null;}},true);
  return{refresh,sync,demo};
})();

/* Al salir de la página, el sonido se corta; al cambiar de pestaña o de app, sigue */
document.addEventListener('visibilitychange',()=>{if(playing){pump(document.hidden);if(!document.hidden)step();}});   // sigue sonando en segundo plano
addEventListener('pagehide',()=>pause());
document.addEventListener('click',e=>{if(e.target.closest('a[href],#menuBtn,.app-choice'))stop();},true);
/* Tocar una nota de la tablatura: suena desde ahí (si ya estaba sonando, salta a esa nota) */
$('tabSheet').addEventListener('click',e=>{const h=e.target.closest('.tl-hit');if(h)play(+h.dataset.i);});
$('tabPrint').addEventListener('click',()=>{pause();print();});

/* ───────── Con ID de Favoritos: Mis partituras viaja a sus otros dispositivos ───────── */
let cloudBusy=false,libReady=false;
async function cloudSave(entry){
  const F=window.CirculosFavs;
  if(!entry||!F?.nick||!F.uploadEntry)return;
  try{
    const m=await F.uploadEntry(entry.id);
    if(m){Object.assign(entry,{cloudId:m.id,parts:m.parts,seen:true,owner:m.owner});await saveIndex();toast(`«${dispName(entry)}» quedó en tu ID: aparecerá en tus otros dispositivos`);}
  }catch(err){console.error('Tablatura:',err);toast('No se pudieron guardar tus partituras en la nube');}
}
const myId=()=>(window.CirculosFavs?.nick||'').toLowerCase();
const mine=e=>!!e.cloudId&&e.owner===myId();
/* favoritos.js cambió Mis partituras (otro ID, se eligió lo de la nube, se subieron PDF): se vuelve a leer */
let libLoading=null;
document.addEventListener('circulos:lib-reset',()=>{
  libLoading=(async()=>{
    await loadLib();await addShared();
    if(book&&!lib.some(x=>x.id===curId)){book=null;if(!$('tabListPanel').hidden||!$('tabSong').hidden)showLib();}
    if(!$('tabLib').hidden||(!lib.length&&!$('tabLoad').hidden))showLib();
  })().finally(()=>{libLoading=null;downloadShared();});
});
let queued=null;
async function cloudSync(list){
  const F=window.CirculosFavs;
  if(!F?.nick||!Array.isArray(list))return;
  if(cloudBusy){queued=list;return;}                              // llegó otra versión mientras trabajaba: va después
  cloudBusy=true;
  try{
    if(libLoading)await libLoading;
    const ids=new Set(list.map(m=>m.id));
    // borrados en otro dispositivo (solo los que la nube ya había confirmado alguna vez)
    for(const e of lib.filter(x=>mine(x)&&x.seen&&!ids.has(x.cloudId)))await removeBook(e.id,{fromCloud:true});
    let marked=false;
    lib.forEach(e=>{if(e.cloudId&&ids.has(e.cloudId)&&(!e.seen||e.owner!==myId())){e.seen=true;e.owner=myId();marked=true;}});
    if(marked)await saveIndex();
    let renamed=false;                                              // nombres cambiados en otro dispositivo
    for(const m of list){const e=lib.find(x=>x.cloudId===m.id);if(e&&(m.title||'')!==(e.title||'')){if(m.title)e.title=m.title;else delete e.title;renamed=true;}}
    if(renamed){await saveIndex();if(!$('tabLib').hidden)renderLib();const c=lib.find(x=>x.id===curId);if(c&&!$('tabListPanel').hidden)$('tabListTitle').textContent=dispName(c);}
    // transcripción mejorada en otro dispositivo: se vuelve a descargar
    for(const m of list){const e=lib.find(x=>x.cloudId===m.id);if(e&&!pushing.has(e.id)&&(m.rev||0)>(e.rev||0)){Object.assign(e,{rev:m.rev,parts:m.parts||1,songs:m.songs,local:false,refresh:true});}}
    // nuevos en otro dispositivo: aparecen en la lista y se descargan
    let added=0;
    for(const m of list)if(!lib.some(x=>x.cloudId===m.id)&&!lib.some(x=>x.shared&&x.name===m.name)){   // el cancionero para todos ya está: no se duplica
      lib.push({id:'c'+m.id,name:m.name,...(m.title?{title:m.title}:{}),songs:m.songs,size:0,added:m.at||Date.now(),local:false,cloudId:m.id,parts:m.parts||1,seen:true,owner:myId(),...(m.rev?{rev:m.rev}:{})});added++;}
    lib.sort((a,b)=>(b.added||0)-(a.added||0));
    await saveIndex();
    if(added&&!$('tabLib').hidden)renderLib();
    if(added&&!book&&$('tabLib').hidden&&!$('tabLoad').hidden)showLib();
    if(added)toast(added===1?'Llegó 1 PDF desde tu ID':`Llegaron ${added} PDF desde tu ID`);
    // descarga en segundo plano lo que aún no está en este dispositivo
    for(const e of lib.filter(x=>!x.local&&x.cloudId)){
      try{const b=await F.loadBook({id:e.cloudId,parts:e.parts||1});if(b){delete b.cloudId;await DB.set('book:'+e.id,b);const was=e.refresh;Object.assign(e,{local:true,ver:b.ver||1});delete e.refresh;await saveIndex();if(!$('tabLib').hidden)renderLib();if(was&&curId===e.id)refreshOpenBook(b);}}catch(err){console.error('Tablatura:',err);}
    }
  }finally{cloudBusy=false;if(queued){const q=queued;queued=null;cloudSync(q);}else autoUpdate();}
}
let pendingList=null;
document.addEventListener('circulos:cloud-books',e=>{if(libReady)cloudSync(e.detail);else pendingList=e.detail;});

/* ───────── Transcripción mejorada sin volver a subir el PDF ─────────
   Desde ahora cada PDF se queda guardado en el dispositivo donde se subió: cuando mejora la forma de leer
   las partituras, ese dispositivo vuelve a transcribirlo solo y lo reemplaza en el ID; los demás lo descargan. */
function refreshOpenBook(nb){
  book=nb;
  if(!$('tabListPanel').hidden)showList();
  else if(!$('tabSong').hidden&&!playing&&song){const i=nb.songs.findIndex(x=>x.number===song.number&&x.title===song.title);if(i>=0)openSong(i,'replace');}
}
async function cloudUpdate(e){
  const F=window.CirculosFavs;if(!F?.nick||!F.updateBook||!mine(e))return;
  pushing.add(e.id);
  try{const r=await F.updateBook(e.id);if(r){e.parts=r.parts;e.rev=r.rev;await saveIndex();}}
  catch(err){console.error('Tablatura:',err);toast('No se pudo actualizar en tu ID. Se intentará de nuevo.');e.dirty=true;await saveIndex();}
  finally{pushing.delete(e.id);}
}
async function retranscribe(e,buf){
  if(updating.has(e.id))return false;
  updating.add(e.id);if(!$('tabLib').hidden)renderLib();
  try{
    const songs=await transcribe(buf);
    if(!songs.length)throw new Error('sin canciones');
    const old=await DB.get('book:'+e.id);
    const nb={name:e.name,size:e.size||(old&&old.size)||buf.byteLength,songs,ver:VER};
    await DB.set('book:'+e.id,nb);await DB.set('pdf:'+e.id,buf);
    Object.assign(e,{pdf:true,ver:VER,songs:songs.length,local:true});await saveIndex();
    if(curId===e.id)refreshOpenBook(nb);
    return true;
  }catch(err){console.error('Tablatura:',err);return false;}
  finally{updating.delete(e.id);if(!$('tabLib').hidden)renderLib();}
}
let autoBusy=false;
async function autoUpdate(){
  if(autoBusy)return;autoBusy=true;
  try{
    for(const e of lib.slice()){
      if(e.dirty&&mine(e)&&(e.ver||1)>=VER){delete e.dirty;await cloudUpdate(e);continue;}
      if(!e.pdf||!outdated(e))continue;
      const buf=await DB.get('pdf:'+e.id);if(!buf){delete e.pdf;await saveIndex();continue;}
      toast(`Actualizando la transcripción de «${dispName(e)}»…`);
      if(await retranscribe(e,buf)){toast(`«${dispName(e)}» quedó actualizado`);await cloudUpdate(e);}
    }
  }finally{autoBusy=false;}
}
/* Un PDF guardado antes (sin copia del archivo): se elige una sola vez y se actualiza en el mismo lugar */
const updInput=document.createElement('input');updInput.type='file';updInput.accept='application/pdf,.pdf';updInput.hidden=true;document.body.appendChild(updInput);
let updTarget=null;
function askUpdate(id){
  const e=lib.find(x=>x.id===id);if(!e||updating.has(id))return;
  updTarget=e;updInput.value='';updInput.click();
}
updInput.addEventListener('change',async()=>{
  const f=updInput.files[0],e=updTarget;updTarget=null;if(!f||!e)return;
  if(e.name&&f.name!==e.name&&!(e.size&&f.size===e.size)){toast(`Elige el mismo PDF: «${e.name}»`);return;}
  if(!e.size)e.size=f.size;
  toast('Actualizando la transcripción…');
  if(await retranscribe(e,await f.arrayBuffer())){toast(mine(e)?`«${dispName(e)}» se actualizó aquí y en tus otros dispositivos`:`«${dispName(e)}» se actualizó`);await cloudUpdate(e);}
  else toast('No se pudo leer este PDF. Prueba con otro archivo.');
});

/* ───────── Número y nombre del cántico en la barra de arriba al bajar por la partitura (como en iPhone) ───────── */
const Head=(()=>{
  const bar=document.querySelector('.app-header'),inner=bar;
  const el=document.createElement('button');el.type='button';el.className='hdr-song';el.setAttribute('aria-label','Volver al inicio de la canción');
  el.innerHTML='<span class="hs-label">Canción</span><span class="hs-num"></span><span class="hs-title"></span>';
  if(inner)inner.appendChild(el);
  let cur=null,away=false;
  new IntersectionObserver(([en])=>{away=!en.isIntersecting&&en.boundingClientRect.bottom<90;sync();},{rootMargin:'-72px 0px 0px 0px'}).observe(document.querySelector('.tab-song-titles'));
  function sync(){
    const show=!!cur&&away&&!$('tabSong').hidden;
    bar&&bar.classList.toggle('show-song',show);
    if(!cur)return;
    const n=el.querySelector('.hs-num');n.textContent=cur.number??'';n.hidden=cur.number==null;
    el.querySelector('.hs-title').textContent=cur.title;
  }
  el.addEventListener('click',()=>scrollTo({top:Math.max(0,$('tabSong').offsetTop-80),behavior:'smooth'}));
  return{set(s){cur=s;sync();},sync};
})();

/* ───────── Atrás: cada vista es un paso del historial ─────────
   Mis partituras (raíz) → Canciones → Canción. El botón Atrás del navegador, el gesto de deslizar del iPhone
   o del Mac y los botones de la página llevan a la vista anterior, no a la página de inicio. */
const Nav=(()=>{
  if('scrollRestoration' in history)history.scrollRestoration='manual';
  const D={lib:0,list:1,song:2};
  let ignore=false;
  const st=()=>history.state||{};
  const depth=()=>st().d||0;
  const tv=()=>st().tv||'lib';
  function push(v,hash,extra={}){
    const d=v==='load'?depth()+1:D[v];
    const s={tv:v,d,...extra};
    if(v!=='load'&&depth()>=d)history.replaceState(s,'',hash);else history.pushState(s,'',hash);
  }
  function replace(v,hash,extra={}){history.replaceState({tv:v,d:D[v]??depth(),...extra},'',hash);}
  function root(){const d=depth();if(d>0){ignore=true;history.go(-d);}else history.replaceState({tv:'lib',d:0},'','#');}
  async function route(s){
    if(s.tv==='song'||s.tv==='list'){
      if(!book||s.book!==curId){
        if(s.book&&lib.some(x=>x.id===s.book))await openBook(s.book,false);
        if(!book||s.book!==curId){showLib();return;}
      }
      if(s.tv==='song'&&book.songs[s.i])openSong(s.i,'none');else{showList();scrollTo({top:Math.max(0,$('tabListPanel').offsetTop-90),behavior:'smooth'});}
      return;
    }
    if(s.tv==='load'&&lib.length){openLoad(false);return;}
    showLib();
  }
  addEventListener('popstate',e=>{
    if(ignore){ignore=false;return;}
    route(e.state||{tv:'lib',d:0});
  });
  return{push,replace,root,route,tv};
})();

/* Para la guía (tutorial.js): demostraciones del teclado y del botón flotante */
window.CirculosTablatura={kbDemo:on=>KB.demo(on),fabDemo:on=>FAB.demo(on)};

/* ───────── Inicio: Mis partituras y el último PDF abierto ───────── */
(async()=>{
  await loadLib();await addShared();
  const h=decodeURIComponent(location.hash.slice(1));
  let opened=false;
  if(history.state&&history.state.tv){await Nav.route(history.state);opened=true;}   // al recargar o volver a esta página: el historial sigue
  else if(h&&curId){                                                // enlace a una canción del PDF abierto
    const b=await DB.get('book:'+curId);
    if(b){book=b;const i=book.songs.findIndex(s=>String(s.number)===h);
      if(i>=0){history.replaceState({tv:'lib',d:0},'','#');showList();Nav.push('list','#',{book:curId});openSong(i);opened=true;}}
  }
  if(!opened)showLib();
  if(lib.length)$('tabDropTitle').textContent='Elegir otra partitura en PDF';
  libReady=true;
  const F=window.CirculosFavs,list=pendingList||(F?.nick?F.books:null);
  if(list)cloudSync(list);else autoUpdate();
  downloadShared();
})();
})();
