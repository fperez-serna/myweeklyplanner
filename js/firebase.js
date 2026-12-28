// ── FIREBASE ───────────────────────────────
function initFirebase(){
  const cfg={apiKey:"AIzaSyBd-3kY7E_fOfhwrCP91I-SohUfBz4hkeo",authDomain:"mi-dashboard-25d4c.firebaseapp.com",projectId:"mi-dashboard-25d4c",storageBucket:"mi-dashboard-25d4c.firebasestorage.app",messagingSenderId:"768734489364",appId:"1:768734489364:web:65633f976f94575d9fb001"};
  firebase.initializeApp(cfg);
  auth=firebase.auth();
  db=firebase.firestore();

  // Persistencia offline — Firestore cachea datos localmente y encola
  // escrituras cuando no hay señal. Sincroniza automáticamente al reconectar.
  db.enablePersistence({synchronizeTabs:true}).catch(err=>{
    if(err.code==='failed-precondition'){
      // Múltiples pestañas abiertas — solo una puede tener persistencia activa
      console.warn('Offline persistence unavailable: multiple tabs open');
    } else if(err.code==='unimplemented'){
      // Navegador no soporta IndexedDB
      console.warn('Offline persistence not supported in this browser');
    }
  });

  if(firebase.functions){
    window.fbFunctions=firebase.app().functions('us-central1');
  }
}

// Guardados pendientes por semana: cada uno recuerda dónde y qué se escribió,
// aunque se cambie de semana antes de que pasen los 500 ms
const _weekSaves=new Map();

// Hasta que llega la semana real, weekData está vacío: guardarlo borraría lo que
// ya existe. Lo escrito antes de tiempo se aparta y se junta con la semana real.
let _loadedWeek=null;
const _draftWeeks=new Map();   // semana -> lo escrito sin haber cargado
const _weekLoading=new Map();  // semana -> carga en curso

function mergeWeek(remote,local){
  if(!remote)return local;
  if(!local)return remote;
  const out={...remote};
  Object.entries(local).forEach(([field,value])=>{
    if(field==='tasks'){
      const ids=new Set((value||[]).map(t=>t.id));
      out.tasks=[...(remote.tasks||[]).filter(t=>!ids.has(t.id)),...(value||[])];
    } else if(field==='gastos'||field==='events'){
      const days={...(remote[field]||{})};
      Object.entries(value||{}).forEach(([di,items])=>{
        const before=days[di]||[];
        const known=new Set(before.map(x=>x.gcalId).filter(Boolean));
        days[di]=[...before,...items.filter(x=>!x.gcalId||!known.has(x.gcalId))];
      });
      out[field]=days;
    } else if(field==='focus'||field==='workout'){
      const days={...(remote[field]||{})};
      Object.entries(value||{}).forEach(([di,entry])=>{
        const written=Object.fromEntries(Object.entries(entry||{}).filter(([,v])=>v!==''));
        days[di]={...(days[di]||{}),...written};
      });
      out[field]=days;
    } else {
      out[field]={...(remote[field]||{}),...value};
    }
  });
  // Si aquí se escribió otro enfoque en un hueco, la marca de hecho del anterior no aplica
  Object.entries(local.focus||{}).forEach(([di,entry])=>Object.entries(entry||{}).forEach(([n,text])=>{
    const before=((remote.focus||{})[di]||{})[n],k=di+'_'+n;
    if(!text||text===before||!out.focusDone||(local.focusDone||{})[k]!==undefined)return;
    out.focusDone={...out.focusDone};delete out.focusDone[k];
  }));
  return out;
}

// Llegó la semana real (remote=null si todavía no existe)
function adoptWeek(key,remote){
  const draft=_draftWeeks.get(key);
  _draftWeeks.delete(key);
  const current=key===wid();
  const merged=mergeWeek(remote,draft||(current?weekData:null));
  if(current){weekData=merged;_loadedWeek=key;}
  if(draft){_weekSaves.set(key,{data:merged});writeWeek(key);}
}

function loadWeek(key){
  if(_weekLoading.has(key))return _weekLoading.get(key);
  const load=(async()=>{
    try{
      const snap=await userCol().doc(key).get();
      if(_loadedWeek!==key||_draftWeeks.has(key))adoptWeek(key,snap.exists?snap.data():null);
    }catch(e){
      console.error('Week load:',e);
      if(_draftWeeks.has(key))showToast(isEn()?'Could not save. Check your connection.':'No se pudo guardar. Verifica tu conexión.');
    }finally{_weekLoading.delete(key);}
  })();
  _weekLoading.set(key,load);
  return load;
}

async function saveDB(){
  if(!db)return;
  if(weekData===null||weekData===undefined){console.warn('saveDB: skipped null data');return;}
  _suppressSSReset=true;
  const key=wid(),data=weekData;
  if(_loadedWeek!==key){
    _draftWeeks.set(key,data);
    if(currentUser)loadWeek(key);
    return;
  }
  // Debounce — espera 500ms antes de guardar para agrupar cambios rápidos
  clearTimeout(_weekSaves.get(key)?.timer);
  _weekSaves.set(key,{data,timer:setTimeout(()=>writeWeek(key),500)});
}

async function writeWeek(key){
  const pending=_weekSaves.get(key);
  if(!pending)return;
  clearTimeout(pending.timer);_weekSaves.delete(key);
  if(!db||!currentUser)return;
  try{
    const writes=[userCol().doc(key).set(pending.data)];
    // Junto con la semana (sin esperar: sin señal no responde hasta reconectar)
    if(pending.data.gastos)writes.push(saveLoanPayments(key,pending.data));
    await Promise.all(writes);
    showSync();
  }
  catch(e){console.error('Save error:',e);if(e.code!=='unavailable')showToast(isEn()?'Could not save. Check your connection.':'No se pudo guardar. Verifica tu conexión.');}
}

async function flushWeekSaves(){
  // Primero intentar cargar las semanas con cambios apartados
  if(_draftWeeks.size)await Promise.all([..._draftWeeks.keys()].map(loadWeek));
  await Promise.all([..._weekSaves.keys()].map(writeWeek));
}

async function flushPendingSaves(){
  const saves=[flushWeekSaves()];
  if(_shSaving&&db&&currentUser){
    saves.push(userCol().doc('shopping').set({cats:shoppingItems}).catch(e=>console.error('Flush shopping:',e)));
  }
  await Promise.all(saves);
}

let _shSaving=false;
async function saveShoppingDB(){
  if(!db)return;
  // No guardar hasta tener la lista real — si no, se sobreescribe el documento remoto.
  if(!_shoppingLoaded){
    await loadShoppingDB(); // lo agregado mientras tanto se junta con la lista real
    if(!_shoppingLoaded){showToast(isEn()?'Could not save. Check your connection.':'No se pudo guardar. Verifica tu conexión.');return;}
    renderSh();
  }
  const hasKeys=Object.keys(shoppingItems||{}).length>0;
  if(!hasKeys){console.warn('saveShoppingDB: skipped empty data');_shSaving=false;return;}
  _shSaving=true;
  try{await userCol().doc('shopping').set({cats:shoppingItems});}
  catch(e){console.error('Shopping save:',e);}
  finally{setTimeout(()=>{_shSaving=false;},1500);}
}

function adoptShopping(data){
  const cats=(setupCfg.shopCats&&setupCfg.shopCats.length)?setupCfg.shopCats:DEFAULT_SHOP;
  // Primera carga: apartar lo escrito antes, para juntarlo al final
  let mine=null;
  if(!_shoppingLoaded){mine=shoppingItems;shoppingItems={};}
  cats.forEach((_,i)=>{if(!shoppingItems['cat'+i])shoppingItems['cat'+i]=[];});
  if(data){
    if(data.cats){
      Object.keys(data.cats).forEach(k=>{shoppingItems[k]=data.cats[k]||[];});
    }
    // Migrate old keys
    const oldMap={super:'cat0',casa:'cat1',pers:'cat2',mama:'cat3',neg:'cat4',supermercado:'cat0'};
    Object.keys(oldMap).forEach(old=>{
      if(shoppingItems[old]&&shoppingItems[old].length){
        shoppingItems[oldMap[old]]=[...(shoppingItems[oldMap[old]]||[]),...shoppingItems[old]];
        delete shoppingItems[old];
      }
    });
    // Clear bought if new week
    const lastWeek=localStorage.getItem('fp_last_shopping_week');
    const thisWeek=wid();
    if(lastWeek&&lastWeek!==thisWeek){
      Object.keys(shoppingItems).forEach(k=>{
        shoppingItems[k]=(shoppingItems[k]||[]).filter(i=>!i.done);
      });
    }
    localStorage.setItem('fp_last_shopping_week',thisWeek);
  }
  if(mine)Object.entries(mine).forEach(([k,items])=>{
    if(items&&items.length)shoppingItems[k]=[...(shoppingItems[k]||[]),...items];
  });
  _shoppingLoaded=true;
}

// Solo cuenta como cargada si la lectura salió bien
let _shoppingLoading=null;
function loadShoppingDB(){
  if(!db)return Promise.resolve();
  if(_shoppingLoading)return _shoppingLoading;
  _shoppingLoading=(async()=>{
    try{
      const snap=await userCol().doc('shopping').get();
      adoptShopping(snap.exists?snap.data():null);
    }catch(e){console.log('Shopping load:',e);}
    finally{_shoppingLoading=null;}
  })();
  return _shoppingLoading;
}

let _unsubShopping=null;
function subscribeShoppingDB(){
  if(_unsubShopping)_unsubShopping();
  if(!db)return;
  _unsubShopping=userCol().doc('shopping').onSnapshot(snap=>{
    try{
      if(_shSaving)return;
      // No reconstruir si el usuario está editando un item
      if(document.activeElement?.classList.contains('sh-text'))return;
      if(snap.exists){
        const data=snap.data();
        if(!_shoppingLoaded){
          const pending=Object.values(shoppingItems).some(v=>v&&v.length);
          adoptShopping(data);
          renderSh();
          if(pending)saveShoppingDB();
          return;
        }
        const oldMap={super:'cat0',casa:'cat1',pers:'cat2',mama:'cat3',neg:'cat4',supermercado:'cat0'};
        Object.keys(data.cats||{}).forEach(k=>{
          shoppingItems[oldMap[k]||k]=data.cats[k]||[];
        });
        renderSh();
      }
    }catch(e){console.error('subscribeShoppingDB handler error:',e);}
  });
}

let unsubConfig=null;

function subscribeConfig(){
  if(unsubConfig)unsubConfig();
  if(!db)return;
  unsubConfig=userCol().doc('config').onSnapshot(snap=>{
    try{
      if(snap.exists){
        const remoteCfg=snap.data().cfg;
        if(remoteCfg){
          // Para arrays de categorías: gana el config más reciente (_savedAt).
          // Si el local nunca fue guardado explícitamente (_savedAt=0), el remoto siempre gana
          // (primer uso del dispositivo o migración). Si el local es más reciente, local gana.
          // Esto permite sync entre dispositivos Y protege ediciones locales recientes.
          const _lt=setupCfg._savedAt||0;
          const _rt=remoteCfg._savedAt||0;
          const _remoteWins=!_lt||_rt>_lt;
          const _pick=(rem,loc)=>_remoteWins?((rem&&rem.length)?rem:(loc&&loc.length)?loc:[]):((loc&&loc.length)?loc:(rem&&rem.length)?rem:[]);
          setupCfg={
            ...setupCfg,
            ...remoteCfg,
            _savedAt:Math.max(_lt,_rt),
            gastoCats:_pick(remoteCfg.gastoCats,setupCfg.gastoCats),
            shopCats:_pick(remoteCfg.shopCats,setupCfg.shopCats),
            workouts:_pick(remoteCfg.workouts,setupCfg.workouts),
            habitos:_pick(remoteCfg.habitos,setupCfg.habitos),
          };
          localStorage.setItem('wp_config',JSON.stringify(setupCfg));
          applyConfig(setupCfg);
          // Hide welcome banner if it was shown (e.g. incognito with no localStorage)
          const wb=document.getElementById('welcome-banner');
          if(wb&&wb.style.display!=='none')wb.style.display='none';
          // Refrescar el SmartSelect de gasto-cat — applyConfig actualiza el <select> subyacente
          // pero el overlay SmartSelect queda con opciones viejas hasta el siguiente renderDay.
          const gcSS=document.getElementById('gasto-cat_ss');
          if(gcSS){
            gcSS.remove();
            const gcSel=document.getElementById('gasto-cat');
            if(gcSel)delete gcSel.dataset.ssReplaced;
            if(typeof initSmartSelects==='function')initSmartSelects();
          }
          const setupOpen=document.getElementById('setup-screen')?.style.display!=='none';
          if(setupOpen)initSetupChips();
          const qgOpen=document.getElementById('quick-gasto-screen')?.style.display==='flex';
          if(qgOpen&&typeof showQuickGasto==='function')showQuickGasto();
        }
      } else if(!localStorage.getItem('wp_config')){
        // Firebase also has no config → truly new user → show setup
        if(typeof initSetupChips==='function')initSetupChips();
        const ss=document.getElementById('setup-screen');
        if(ss)ss.style.display='block';
        const wb=document.getElementById('welcome-banner');
        if(wb)wb.style.display='block';
      }
    }catch(e){console.error('subscribeConfig handler error:',e);}
  });
}

function subscribeDB(){
  if(unsub)unsub();
  if(!db)return;
  unsub=userCol().doc(wid()).onSnapshot(snap=>{
    try{
      if(snap.exists){
        const key=wid();
        if(_loadedWeek===key)weekData=snap.data();
        else adoptWeek(key,snap.data());
        renderDay();
        if(typeof renderCalStats==='function') renderCalStats();
      }
    }catch(e){console.error('onSnapshot week handler error:',e);}
  });
}

// ── PERSISTENT TASKS ──────────────────────
let pendingTasks=[];

// pending_tasks se guarda por tarea y por campo, para no pisar lo que cambió otro
// dispositivo: byId.<id>.<campo> solo lo toca quien cambió ese campo. "tasks" es la
// lista de siempre (la leen versiones anteriores); byId manda sobre ella.
let _pendingLoaded=false,_pendingLoading=null;
let _pendingSynced={}; // id -> tarea como está guardada, para saber qué cambió aquí

function readPendingDoc(data){
  const byId=new Map((data.tasks||[]).map(t=>[t.id,{...t}]));
  Object.entries(data.byId||{}).forEach(([id,fields])=>byId.set(id,{...(byId.get(id)||{}),...fields,id}));
  return [...byId.values()]
    .map(t=>Object.fromEntries(Object.entries(t).filter(([,v])=>v!==null)))
    .filter(t=>t.text);
}

function loadPendingTasks(){
  if(!db)return Promise.resolve();
  if(_pendingLoading)return _pendingLoading;
  _pendingLoading=(async()=>{
    try{
      const snap=await userCol().doc('pending_tasks').get();
      const remote=snap.exists?readPendingDoc(snap.data()).filter(t=>!t.deletedDate):null;
      if(remote)_pendingSynced=Object.fromEntries(remote.map(t=>[t.id,{...t}]));
      if(!_pendingLoaded){
        // Juntar con lo agregado antes de que cargara
        const mine=new Set(pendingTasks.map(t=>t.id));
        pendingTasks=[...(remote||[]).filter(t=>!mine.has(t.id)),...pendingTasks];
        _pendingLoaded=true;
      } else if(remote)pendingTasks=remote;
    }catch(e){console.log('No pending tasks');}
    finally{_pendingLoading=null;}
  })();
  return _pendingLoading;
}

let _pendingMirror=Promise.resolve();
async function savePendingTasks(){
  if(!db)return;
  if(!pendingTasks){console.warn('savePendingTasks: skipped null data');return;}
  if(!_pendingLoaded){
    await loadPendingTasks();
    if(!_pendingLoaded){showToast(isEn()?'Could not save. Check your connection.':'No se pudo guardar. Verifica tu conexión.');return;}
  }
  const byId={},fields=[],before={};
  pendingTasks.forEach(t=>{
    const old=_pendingSynced[t.id]||{};
    new Set([...Object.keys(t),...Object.keys(old)]).forEach(k=>{
      if(t[k]===old[k])return;
      (byId[t.id]||(byId[t.id]={}))[k]=t[k]===undefined?null:t[k];
      fields.push('byId.'+t.id+'.'+k);
      before[t.id]=_pendingSynced[t.id];
    });
  });
  if(!fields.length)return;
  Object.keys(byId).forEach(id=>{_pendingSynced[id]={...pendingTasks.find(t=>t.id===id)};});
  const ref=userCol().doc('pending_tasks');
  // 1) Solo mis cambios: va de inmediato (también sin internet)
  const write=ref.set({byId},{mergeFields:fields}).catch(e=>{
    console.error('Pending save:',e);
    Object.entries(before).forEach(([id,old])=>{_pendingSynced[id]=old;}); // reintentar después
  });
  // 2) Rearmar la lista con lo guardado (no con mi memoria). Si no se puede leer, no se toca.
  _pendingMirror=_pendingMirror.then(async()=>{
    try{
      const snap=await ref.get();
      if(snap.exists)ref.set({tasks:readPendingDoc(snap.data())},{mergeFields:['tasks']}).catch(e=>console.error('Pending list:',e));
    }catch(e){console.log('Pending list not refreshed');}
  });
  await _pendingMirror;
  await write;
}

function addPendingTask(id, text, dateStr, cat=''){
  pendingTasks=pendingTasks.filter(t=>t.id!==id);
  const entry={id, text, addedDate:dateStr};
  if(cat)entry.cat=cat;
  pendingTasks.push(entry);
  savePendingTasks();
}

function resolvePendingTask(id, deleted=false){
  const pt=pendingTasks.find(t=>t.id===id);
  if(pt){
    if(deleted){
      pt.deleted=true;
      pt.deletedDate=dk(activeDate);
    } else {
      pt.done=true;
      pt.doneDate=dk(activeDate);
    }
  }
  savePendingTasks();
}

async function loadDB(){
  if(!db)return;
  await loadWeek(wid());
}

