// ── CARGA DEL APP ───────────────────────────
// Cada dato se lee por separado y en paralelo: primero la copia local (si hay) y
// luego la real. Si una lectura falla, las demás siguen y esa se reintenta sola.
// Nada se da por cargado con la copia local: lo que se cambie mientras tanto se
// junta con el dato real cuando llega.

const clone=v=>v===undefined?v:JSON.parse(JSON.stringify(v));

// Junta lo que cambió aquí (local respecto a base) con lo que hay guardado (remote)
function merge3(base,local,remote){
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(same(local,base))return remote;
  if(same(remote,base))return local;
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  if(Array.isArray(local)||Array.isArray(remote)){
    // Sin id, cada repetido cuenta aparte: dos gastos iguales son dos gastos
    const keyed=list=>{
      const seen={};
      return new Map((list||[]).map(x=>{
        if(x&&x.id!==undefined)return ['id:'+x.id,x];
        const k=JSON.stringify(x);seen[k]=(seen[k]||0)+1;
        return [k+'#'+seen[k],x];
      }));
    };
    const before=keyed(base),mine=keyed(local),theirs=keyed(remote);
    const out=[];
    theirs.forEach((x,k)=>{
      const old=before.get(k);
      if(old===undefined){out.push(x);return;}
      if(!mine.has(k))return; // se borró aquí
      out.push(same(mine.get(k),old)?x:mine.get(k));
    });
    mine.forEach((x,k)=>{
      if(theirs.has(k))return;
      if(!before.has(k)||!same(before.get(k),x))out.push(x);
    });
    return out;
  }
  if(isObj(local)&&isObj(remote)){
    const out={};
    new Set([...Object.keys(remote),...Object.keys(local)]).forEach(k=>{
      const v=merge3((base||{})[k],local[k],remote[k]);
      if(v!==undefined)out[k]=v;
    });
    return out;
  }
  return local;
}

// Lectura de la copia local de este equipo (null si no hay)
async function cachedDoc(id){
  try{
    const s=await userCol().doc(id).get({source:'cache'});
    return s.exists?s.data():null;
  }catch(e){return null;}
}

// Lecturas que arrancan mientras se revisa el acceso, para no sumar esperas
const _prefetch=new Map();
function prefetchDocs(){
  [wid(),'pending_tasks','shopping','config'].forEach(id=>{
    const p=userCol().doc(id).get();
    p.catch(()=>{});
    _prefetch.set(id,p);
  });
}
function readDoc(id){
  const p=_prefetch.get(id);
  if(p){_prefetch.delete(id);return p;}
  return userCol().doc(id).get();
}

// ── Pantalla ───────────────────────────────
let _appOpen=false,_repaintPending=false;
const _seen={};   // qué datos ya se ven (copia local o reales)

function repaint(){
  if(!_appOpen)return;
  if(document.getElementById('quick-gasto-screen')?.style.display==='flex')refreshQuickGasto();
  if(document.querySelector('.db').style.display==='none')return;
  // Si se está editando un renglón, esperar a que salga de él
  if(editingInPlace()){_repaintPending=true;return;}
  _repaintPending=false;
  _suppressSSReset=true;
  _keepDraftsUntil=Math.max(_keepDraftsUntil,Date.now()+200);
  renderDay();
}
document.addEventListener('focusout',()=>setTimeout(()=>{if(_repaintPending)repaint();},0));

function renderLoadStatus(){
  const res=Object.values(RESOURCES);
  const needed=['week','pending','shopping'];
  const error=needed.some(n=>!_seen[n]&&RESOURCES[n].failed);
  const loading=!error&&(!_seen.week||!_seen.pending);
  let box=document.getElementById('load-status');
  const hidden=!res.some(r=>r.started)&&!_checking
    ||document.getElementById('quick-gasto-screen')?.style.display==='flex';
  if(hidden||(!error&&!loading)){if(box)box.style.display='none';return;}
  if(!box){
    box=document.createElement('div');box.id='load-status';
    box.style.cssText='position:fixed;top:calc(10px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:var(--brown);color:#fff;padding:8px 18px;border-radius:99px;font-size:13px;z-index:100000;display:flex;align-items:center;gap:10px;white-space:nowrap;';
    const text=document.createElement('span');
    const btn=document.createElement('button');
    btn.textContent='Reintentar';
    btn.style.cssText='background:none;border:1px solid #fff;color:#fff;border-radius:99px;padding:3px 10px;font-size:12px;cursor:pointer;';
    btn.onclick=retryFailed;
    box.append(text,btn);
    document.body.appendChild(box);
  }
  box.style.display='flex';
  box.firstChild.textContent=error?'No pudimos cargar tus datos':'Cargando…';
  box.lastChild.style.display=error?'':'none';
}

let _checking=false;
function showChecking(on){_checking=on;renderLoadStatus();}

// ── Recursos ───────────────────────────────
let _debtsKnown=false;
let _weekPreview=new Map(); // semana -> {base, shown}: copia local en pantalla

function previewWeek(key,data){
  if(!data||_loadedWeek===key||_weekPreview.has(key)||_draftWeeks.has(key)||key!==wid())return;
  weekData={tasks:[],focus:{},focusDone:{},focusDeleted:{},events:{},workout:{},...clone(data)};
  _weekPreview.set(key,{base:clone(weekData),shown:weekData});
  _seen.week=true;
  repaint();afterData();
}

const RESOURCES={
  week:{
    preview:async()=>previewWeek(wid(),await cachedDoc(wid())),
    load:async()=>{
      const r=await loadWeek(wid());
      if(!r.ok)throw new Error('week');
      _seen.week=true;repaint();
      return r.fromCache;
    }},
  pending:{
    preview:async()=>{
      const data=await cachedDoc('pending_tasks');
      if(!data||_pendingLoaded)return;
      applyRemotePending(data,false);
      _seen.pending=true;repaint();afterData();
    },
    load:async()=>{
      const r=await loadPendingTasks();
      if(!r.ok)throw new Error('pending');
      _seen.pending=true;repaint();
      return r.fromCache;
    }},
  config:{
    load:async()=>{
      const r=await loadConfig();
      repaint();
      return r;
    }},
  debts:{
    preview:async()=>adoptDebts(await cachedDoc('budget_config')),
    load:async()=>{
      const s=await userCol().doc('budget_config').get();
      const fromCache=!!s.metadata?.fromCache;
      // Al releer, una copia local no pisa lo que ya se tiene
      if(!fromCache||!_debtsKnown)adoptDebts(s.exists?s.data():{});
      return fromCache;
    }},
  shopping:{
    preview:async()=>{
      if(previewShopping(await cachedDoc('shopping'))){_seen.shopping=true;repaint();}
    },
    load:async()=>{
      await loadShoppingDB();
      if(!_shoppingLoaded)throw new Error('shopping');
      _seen.shopping=true;repaint();
      return false;
    }},
  annual:{
    load:async()=>{
      await loadAnnualData();
      if(!_annualLoaded)throw new Error('annual');
      return false;
    }},
};

// Tarjetas y préstamos: los necesitan gastos y gasto rápido
function adoptDebts(data){
  if(!data)return;
  _debtsKnown=true;
  if(!budgetIsLoaded())budgetData.debts=data.debts||[];
  const sel=document.getElementById('gasto-pago'),cur=sel?.value;
  buildPagoSelect();
  if(sel&&cur&&[...sel.options].some(o=>o.value===cur))sel.value=cur;
  if(typeof renderFinStats==='function')renderFinStats();
  repaint();
}

const RETRY_WAIT=[2000,5000,10000,20000,30000];
let _backupState='',_tourScheduled=false; // respaldo: '', 'busy', 'done' o 'failed'

async function runResource(name){
  const r=RESOURCES[name];
  if(r.running||r.ok)return;
  clearTimeout(r.timer);
  r.running=true;r.started=true;
  renderLoadStatus();
  try{
    r.fromCache=await r.load();
    r.ok=true;r.failed=false;
  }catch(e){
    console.warn('Load failed:',name,e);
    r.failed=true;
    const wait=RETRY_WAIT[Math.min(r.tries||0,RETRY_WAIT.length-1)];
    r.tries=(r.tries||0)+1;
    r.timer=setTimeout(()=>runResource(name),wait);
  }
  r.running=false;
  afterData();
}

function retryFailed(){
  // Tarjetas y préstamos leídos de la copia local: volver a leerlos
  if(RESOURCES.debts.fromCache)RESOURCES.debts.ok=false;
  if(_backupState==='failed')_backupState='';
  Object.entries(RESOURCES).forEach(([name,r])=>{
    if(r.started&&!r.ok){r.failed=false;runResource(name);}
  });
  afterData();
}
window.addEventListener('online',retryFailed);

function afterData(){
  renderLoadStatus();
  const res=Object.values(RESOURCES);
  // El respaldo automático lee del servidor por su cuenta. Si falla, solo se
  // reintenta al recuperar internet o volver al app (retryFailed)
  if(!_backupState&&res.every(r=>r.ok)){
    _backupState='busy';
    setTimeout(async()=>{_backupState=await autoBackup()?'done':'failed';},3000);
  }
  // El recorrido guiado no arranca antes de que haya datos
  if(!_tourScheduled&&dataReady()){
    _tourScheduled=true;
    setTimeout(()=>startTour(),800);
  }
}
function dataReady(){
  return !!(_seen.week&&_seen.pending&&(_configLoaded||localStorage.getItem('wp_config')));
}

function startLoading(){
  _appOpen=true;
  Object.entries(RESOURCES).forEach(([name,r])=>{
    r.started=true;
    if(r.preview)r.preview().catch(e=>console.warn('Preview:',name,e));
    runResource(name);
  });
  subscribeDB();
  subscribePendingDB();
  subscribeShoppingDB();
  subscribeConfig();
}

// Al regresar al app: pendientes al día y reintentar lo que falte
document.addEventListener('visibilitychange',()=>{
  if(document.hidden||!_appOpen)return;
  retryFailed();
  if(RESOURCES.pending.ok)loadPendingTasks().then(r=>{if(r.changed)repaint();});
});

// ── QUICK GASTO WIDGET ─────────────────────
// Gasto rápido es para cuando se abre el app, no al recargar
const _isReload=(()=>{
  const reload=performance.getEntriesByType?.('navigation')?.[0]?.type==='reload';
  const again=sessionStorage.getItem('wp_opened')==='1';
  sessionStorage.setItem('wp_opened','1');
  return reload||again;
})();

// Volver a pintar categorías y tarjetas sin borrar lo que ya se eligió o escribió
function refreshQuickGasto(){
  const ids=['qg-cat','qg-pago','qg-desde','qg-cat-new'];
  const before=ids.map(id=>document.getElementById(id)?.value);
  const newShown=document.getElementById('qg-cat-new')?.style.display;
  const restore=i=>{
    const e=document.getElementById(ids[i]);
    if(e&&before[i]&&(!e.options||[...e.options].some(o=>o.value===before[i])))e.value=before[i];
  };
  fillQuickGasto();
  restore(0);
  qgUpdatePagoSel();
  restore(1);restore(2);
  if(newShown&&newShown!=='none'){const e=document.getElementById('qg-cat-new');e.style.display=newShown;restore(3);}
  qgUpdateTotal();
}

let _weatherInterval=null;
function launchFullApp(){
  document.querySelector('.db').style.display='';
  document.getElementById('settings-btn-wrap').style.display='flex';
  document.getElementById('logout-btn').style.display='block';
  const qs=document.getElementById('quick-gasto-screen');
  if(qs)qs.style.display='none';
  initApp();
  renderDay();
  buildCalendar();
  setTimeout(()=>{showQ(QS[qcur]);fetchWeather();},200);
  if(_weatherInterval)clearInterval(_weatherInterval);
  _weatherInterval=setInterval(fetchWeather, 10*60*1000);
  renderSh();
}

function showQuickGasto(){
  const screen=document.getElementById('quick-gasto-screen');
  if(!screen)return launchFullApp();
  screen.style.display='flex';
  if(typeof lucide!=='undefined')lucide.createIcons();
  const never=document.getElementById('qg-never');
  if(never)never.onchange=()=>{
    if(never.checked)localStorage.setItem('wp_never_quick_gasto','1');
    else localStorage.removeItem('wp_never_quick_gasto');
  };
  fillQuickGasto();
  qgUpdatePagoSel();
  qgUpdateTotal();
  setTimeout(()=>document.getElementById('qg-desc')?.focus(),300);
}

function fillQuickGasto(){
  const es=!isEn();
  const b=id=>document.getElementById(id);
  if(b('qg-title'))b('qg-title').textContent=es?'Agregar gasto':'Add expense';
  if(b('qg-sub'))b('qg-sub').textContent=es?'Registra rápido y sigue con tu día':'Log it fast and get on with your day';
  if(b('qg-btn'))b('qg-btn').textContent=es?'+ Agregar gasto':'+ Add expense';
  if(b('qg-full-btn'))b('qg-full-btn').textContent=es?'Ver semana completa →':'Open full app →';
  if(b('qg-never-lbl'))b('qg-never-lbl').textContent=es?'Nunca más mostrar esta pantalla':'Never show this screen again';

  // Categorías — deduplicadas y sincronizadas con la config actual
  const catSel=b('qg-cat');
  if(catSel){
    const rawCats=(setupCfg.gastoCats&&setupCfg.gastoCats.length)?setupCfg.gastoCats:[];
    const cats=[...new Set(rawCats.includes(PAGO_CREDITO_CAT)?rawCats:[...rawCats,PAGO_CREDITO_CAT])];
    const otroLabel=es?'+ Nueva categoría':'+ New category';
    catSel.innerHTML=cats.map(c=>`<option>${esc(c)}</option>`).join('')+`<option value="__new__">${otroLabel}</option>`;
    catSel.onchange=function(e){qgToggleNewCat(e.target.value);qgUpdatePagoSel();};
  }
  const newCatEl=b('qg-cat-new');
  if(newCatEl){newCatEl.style.display='none';newCatEl.value='';}
}

function qgUpdatePagoSel(){
  const es=!isEn();
  const pagoSel=document.getElementById('qg-pago');
  if(!pagoSel)return;
  const catVal=document.getElementById('qg-cat')?.value||'';
  const desdeWrap=document.getElementById('qg-desde-wrap');
  const desdeSel=document.getElementById('qg-desde');
  if(catVal===PAGO_CREDITO_CAT){
    pagoSel.innerHTML='';
    (budgetData?.debts||[]).forEach(d=>{
      const opt=document.createElement('option');
      opt.value=d.nombre;opt.textContent=(d.tipo==='tarjeta'?'💳 ':'🏦 ')+d.nombre;
      pagoSel.appendChild(opt);
    });
    if(desdeWrap)desdeWrap.style.display='flex';
    if(desdeSel)desdeSel.innerHTML=`<option value="Efectivo">${es?'Efectivo':'Cash'}</option><option value="Débito">${es?'Débito':'Debit'}</option><option value="Transferencia">${es?'Transferencia':'Transfer'}</option>`;
  } else {
    pagoSel.innerHTML=`<option value="Efectivo">${es?'Efectivo':'Cash'}</option><option value="Débito">${es?'Débito':'Debit'}</option><option value="Transferencia">${es?'Transferencia':'Transfer'}</option>`;
    (budgetData?.debts||[]).filter(d=>d.tipo==='tarjeta').forEach(d=>{
      const opt=document.createElement('option');
      opt.value=d.nombre;opt.textContent=d.nombre;
      pagoSel.appendChild(opt);
    });
    if(desdeWrap)desdeWrap.style.display='none';
  }
}

function qgUpdateTotal(){
  const totalEl=document.getElementById('qg-total');
  if(!totalEl)return;
  const es=!isEn();
  let total=0;
  const todayDi=weekDays.findIndex(d=>dk(d)===dk(today));
  const maxDi=todayDi>=0?todayDi:6;
  for(let i=0;i<=maxDi;i++){
    (weekData.gastos?.[i]||[]).forEach(g=>total+=spendAmount(g));
  }
  totalEl.textContent=`${es?'Total semana':'Week total'}: $${total.toLocaleString()}`;
}

function qgToggleNewCat(val){
  const inp=document.getElementById('qg-cat-new');
  if(!inp)return;
  inp.style.display=val==='__new__'?'block':'none';
  if(val==='__new__')setTimeout(()=>inp.focus(),50);
}

function quickGastoAdd(){
  const desc=document.getElementById('qg-desc')?.value.trim();
  const catSel=document.getElementById('qg-cat');
  const catNew=document.getElementById('qg-cat-new')?.value.trim();
  const cat=(catSel?.value==='__new__')?(catNew||'Otro'):(catSel?.value||'Otro');
  if(catSel?.value==='__new__'&&catNew){
    if(!setupCfg.gastoCats)setupCfg.gastoCats=[...DEFAULT_GASTOS];
    if(!setupCfg.gastoCats.includes(catNew)){setupCfg.gastoCats.push(catNew);saveConfigToFirebase();localStorage.setItem('wp_config',JSON.stringify(setupCfg));}
  }
  const pagoCon=document.getElementById('qg-pago')?.value||'Efectivo';
  const cuentaOrigen=cat===PAGO_CREDITO_CAT?(document.getElementById('qg-desde')?.value||''):'';
  const monto=parseMonto(document.getElementById('qg-monto')?.value||'');
  if(!desc||!monto||monto<=0){
    if(!desc)document.getElementById('qg-desc')?.focus();
    return;
  }
  if(cat===PAGO_CREDITO_CAT&&!_debtsKnown){showToast('No pudimos cargar tus datos');return;}
  const di=dayIdx();
  if(!weekData.gastos)weekData.gastos={};
  if(!weekData.gastos[di])weekData.gastos[di]=[];
  const entry={desc,cat,monto,pagoCon};
  if(cuentaOrigen)entry.cuentaOrigen=cuentaOrigen;
  markLoanPayment(entry);
  weekData.gastos[di].push(entry);
  saveDB();
  qgUpdateTotal();

  const confirm=document.getElementById('qg-confirm');
  if(confirm){
    const es=!isEn();
    confirm.textContent=es?`Listo — $${monto.toLocaleString()} registrado`:`Done — $${monto.toLocaleString()} logged`;
    confirm.style.display='block';
    setTimeout(()=>confirm.style.display='none',2000);
  }
  const qgDesc=document.getElementById('qg-desc');
  const qgMonto=document.getElementById('qg-monto');
  if(qgDesc){qgDesc.value='';qgDesc.focus();}
  if(qgMonto)qgMonto.value='';
}

function quickGastoGoFull(fromBtn=true){
  const neverCb=document.getElementById('qg-never');
  if(neverCb?.checked){
    localStorage.setItem('wp_never_quick_gasto','1');
  }
  launchFullApp();
  setTimeout(()=>startTour(),800);
}

// ── AUTH ───────────────────────────────────
let loginLang=localStorage.getItem('wp_login_lang')||'es';
function applyLoginLang(){
  const en=loginLang==='en';
  const b=id=>document.getElementById(id);
  if(b('login-lang-btn'))b('login-lang-btn').textContent=en?'ES':'EN';
  if(b('login-quote'))b('login-quote').textContent=en?'Time, fragile and fleeting, is the most precious gift, and only when lived wisely does it grant the quiet freedom of having truly been.':'El tiempo, frágil y efímero, es el bien más preciado, y solo quien lo vive con conciencia alcanza la quieta libertad de haber existido de verdad.';
  if(b('login-pass'))b('login-pass').placeholder=en?'Password':'Contraseña';
  if(b('login-btn'))b('login-btn').textContent=en?'Sign in':'Entrar';
  if(b('login-forgot-btn'))b('login-forgot-btn').textContent=en?'Forgot my password':'Olvidé mi contraseña';
  if(b('remember-me-lbl'))b('remember-me-lbl').textContent=en?'Remember me':'Recuérdame';
  if(b('login-privacy'))b('login-privacy').textContent=en?'Your data is private and only you can see it.':'Tus datos son privados y solo tú puedes verlos.';
  if(b('login-signup-prompt'))b('login-signup-prompt').textContent=en?"Don't have an account yet?":'¿Aún no tienes cuenta?';
  if(b('login-buy-link'))b('login-buy-link').textContent=en?'Buy access →':'Comprar acceso →';
}
function toggleLoginLang(){
  loginLang=loginLang==='es'?'en':'es';
  localStorage.setItem('wp_login_lang',loginLang);
  applyLoginLang();
}
async function signInEmail(){
  const email=document.getElementById('login-email').value.trim();
  const pass=document.getElementById('login-pass').value;
  const err=document.getElementById('login-error');
  if(!email||!pass){
    if(!email)flashInvalid(document.getElementById('login-email'));
    if(!pass)flashInvalid(document.getElementById('login-pass'));
    if(err){err.style.display='block';err.textContent=isEn()?'Enter email and password':'Ingresa email y contraseña';}
    return;
  }
  try{
    const remember=document.getElementById('remember-me')?.checked!==false;
    localStorage.setItem('wp_remember',remember?'1':'0');
    await auth.setPersistence(remember?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION);
    await auth.signInWithEmailAndPassword(email,pass);
    if(err)err.style.display='none';
  }catch(e){
    if(err){err.style.display='block';err.textContent=isEn()?'Incorrect email or password':'Email o contraseña incorrectos';}
  }
}

async function forgotPassword(){
  const email=document.getElementById('login-email').value.trim();
  if(!email){alert(isEn()?'Enter your email first':'Ingresa tu email primero');return;}
  try{
    await auth.sendPasswordResetEmail(email);
    alert(isEn()?'Reset email sent!':'¡Email de recuperación enviado!');
  }catch(e){alert(isEn()?'Error sending email':'Error al enviar el email');}
}

// Datos de la cuenta que quedan guardados en este equipo
const USER_STORAGE_KEYS=['wp_config','wp_uid','wp_never_quick_gasto','gct','gct_exp',
  'fp_last_shopping_week','weather_lat','weather_lon','weather_city'];
function clearUserData(){USER_STORAGE_KEYS.forEach(k=>localStorage.removeItem(k));}

let _signingOut=false;
async function signOut(){
  _signingOut=true;
  showToast(isEn()?'Saving...':'Guardando...');
  // Esperar a que lo pendiente llegue al servidor (máximo 5 s, por si no hay señal)
  let synced=false;
  try{
    await Promise.race([
      (async()=>{await flushPendingSaves();await db.waitForPendingWrites();synced=true;})(),
      new Promise(r=>setTimeout(r,5000))
    ]);
  }catch(e){}
  await auth.signOut();
  clearUserData();
  // Borrar la caché de Firestore solo si no queda nada sin enviar.
  // Firestore exige cerrarlo antes de poder borrarla.
  if(synced){try{await db.terminate();await db.clearPersistence();}catch(e){}}
  // Recargar vacía todos los datos en memoria y en pantalla
  window.location.reload();
}

// ── MAIN INIT ──────────────────────────────
(function(){
  initFirebase();
  // Set persistence at startup from saved preference — avoids blocking login
  const rememberPref=localStorage.getItem('wp_remember')!=='0';
  auth.setPersistence(rememberPref?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION);
  document.getElementById('login-screen').style.display='flex';
  document.querySelector('.db').style.display='none';
  applyLoginLang();

  auth.onAuthStateChanged(async user=>{
    if(user){
      // Cambió la cuenta sin pasar por "cerrar sesión" (otra pestaña, sesión vencida)
      if(currentUser&&currentUser.uid!==user.uid){window.location.reload();return;}
      const lastUid=localStorage.getItem('wp_uid');
      if(lastUid&&lastUid!==user.uid)clearUserData();
      localStorage.setItem('wp_uid',user.uid);
      currentUser=user;

      // Las lecturas principales arrancan ya, mientras se revisa el acceso
      showChecking(true);
      prefetchDocs();

      // Check if user has paid access
      try{
        const checkFn=window.fbFunctions||firebase.app().functions('us-central1');
        const checkAccess=checkFn.httpsCallable('checkAccess');
        const result=await checkAccess();
        if(!result.data.hasAccess){
          // No access - show payment screen
          document.getElementById('login-screen').style.display='none';
          document.querySelector('.db').style.display='none';
          showChecking(false);
          showPaymentWall(result.data.expired);
          return;
        }
      }catch(e){
        // Block on explicit permission errors; allow on network/availability issues
        const blocked=['permission-denied','unauthenticated','not-found'];
        if(e.code&&blocked.includes(e.code)){
          document.getElementById('login-screen').style.display='none';
          document.querySelector('.db').style.display='none';
          showChecking(false);
          showPaymentWall(false);
          return;
        }
        console.warn('Access check failed (network/functions issue), allowing:', e);
      }

      showChecking(false);
      document.getElementById('login-screen').style.display='none';

      // Configuración guardada en este equipo (instantánea)
      const savedCfg=localStorage.getItem('wp_config');
      let local=null;
      if(savedCfg){try{local=JSON.parse(savedCfg);setupCfg={...setupCfg,...local,gastoCats:local.gastoCats&&local.gastoCats.length?local.gastoCats:[],shopCats:local.shopCats&&local.shopCats.length?local.shopCats:[...DEFAULT_SHOP],workouts:local.workouts&&local.workouts.length?local.workouts:[...DEFAULT_WORKOUTS],habitos:local.habitos&&local.habitos.length?local.habitos:[...DEFAULT_HABITOS]};}catch(e){local=null;}}

      const isMobile=window.innerWidth<=768;
      const neverShow=localStorage.getItem('wp_never_quick_gasto')==='1';
      const quickGastoEnabled=setupCfg.features?.quickGasto!==false;

      if(isMobile&&quickGastoEnabled&&!neverShow&&!_isReload&&local){
        showQuickGasto();
      } else {
        launchFullApp();
      }

      document.getElementById('ev-date').value=dk(today);
      startLoading();
      fetchGCal();
      initGCal();
    } else {
      // Sesión cerrada desde otra pestaña o vencida: limpiar igual
      if(currentUser&&!_signingOut){clearUserData();window.location.reload();return;}
      document.getElementById('login-screen').style.display='flex';
      document.querySelector('.db').style.display='none';
      document.getElementById('logout-btn').style.display='none';
    }
  });
})();
