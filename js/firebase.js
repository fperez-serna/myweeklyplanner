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
  // No guardar hasta que loadShoppingDB() haya traído los datos reales del servidor —
  // si no, se sobreescribe el documento remoto con shoppingItems vacío/default.
  if(!_shoppingLoaded){console.warn('saveShoppingDB: skipped, not loaded yet');return;}
  const hasKeys=Object.keys(shoppingItems||{}).length>0;
  if(!hasKeys){console.warn('saveShoppingDB: skipped empty data');_shSaving=false;return;}
  _shSaving=true;
  try{await userCol().doc('shopping').set({cats:shoppingItems});}
  catch(e){console.error('Shopping save:',e);}
  finally{setTimeout(()=>{_shSaving=false;},1500);}
}

async function loadShoppingDB(){
  if(!db)return;
  try{
    const snap=await userCol().doc('shopping').get();
    const cats=(setupCfg.shopCats&&setupCfg.shopCats.length)?setupCfg.shopCats:DEFAULT_SHOP;
    cats.forEach((_,i)=>{if(!shoppingItems['cat'+i])shoppingItems['cat'+i]=[];});
    if(snap.exists){
      const data=snap.data();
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
  }catch(e){console.log('Shopping fresh');}
  finally{_shoppingLoaded=true;}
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

async function loadPendingTasks(){
  if(!db)return;
  try{
    const snap=await userCol().doc('pending_tasks').get();
    if(snap.exists){
      pendingTasks=(snap.data().tasks||[]).filter(t=>!t.deletedDate);
    }
  }catch(e){console.log('No pending tasks');}
}

async function savePendingTasks(){
  if(!db)return;
  if(!pendingTasks){console.warn('savePendingTasks: skipped null data');return;}
  try{await userCol().doc('pending_tasks').set({tasks:pendingTasks});}
  catch(e){console.error('Pending save:',e);}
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

