// Carga los archivos reales de la app en jsdom con un Firestore falso en memoria. Sin red.
const fs=require('fs'),path=require('path'),vm=require('vm');
const {JSDOM,VirtualConsole}=require('jsdom');

function fakeDb(){
  const store=new Map(),state={failGet:null,delay:null,log:[]};
  const clone=v=>JSON.parse(JSON.stringify(v));
  const checkUndef=v=>{if(v===undefined)throw new Error('undefined no permitido');
    if(v&&typeof v==='object')Object.values(v).forEach(checkUndef);};
  const doc=p=>({
    collection:n=>col(p+'/'+n),
    get:async()=>{if(state.delay)await state.delay(p);if(state.failGet&&state.failGet(p))throw Object.assign(new Error('fallo simulado'),{code:'unavailable'});
      const d=store.get(p);return{exists:d!==undefined,data:()=>clone(d)};},
    set:async(v,o)=>{checkUndef(v);state.log.push(p);if(o&&o.mergeFields){const c=store.get(p)||{};o.mergeFields.forEach(f=>{const k=f.split('.');let a=c,b=v;k.slice(0,-1).forEach(x=>{a=a[x]=a[x]||{};b=b[x];});a[k[k.length-1]]=clone(b[k[k.length-1]]);});store.set(p,c);}else store.set(p,clone(v));},
    onSnapshot:()=>()=>{},
  });
  const col=p=>({doc:id=>doc(p+'/'+id)});
  return{store,state,db:{collection:col,enablePersistence:async()=>{},
    waitForPendingWrites:async()=>{state.log.push('waitForPendingWrites');},
    terminate:async()=>{state.log.push('terminate');},
    clearPersistence:async()=>{state.log.push('clearPersistence');}}};
}

function load(root,{today='2026-12-15T12:00:00',locale=null,storage={}}={}){
  const events={reload:0,toasts:[]};
  const vc=new VirtualConsole();
  vc.on('jsdomError',e=>{if(/navigation/.test(e.message))events.reload++;});
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const dom=new JSDOM(html,{url:'http://prueba.local/',runScripts:'outside-only',virtualConsole:vc});
  const w=dom.window,ctx=dom.getInternalVMContext();
  Object.entries(storage).forEach(([k,v])=>w.localStorage.setItem(k,v));
  const run=code=>new vm.Script(code).runInContext(ctx);
  run(`{const R=Date,T=new R('${today}').getTime();
    Date=class extends R{constructor(...a){a.length?super(...a):super(T);}static now(){return T;}};}`);
  if(locale)run(`{const o=Number.prototype.toLocaleString;Number.prototype.toLocaleString=function(){return o.call(this,'${locale}');};}`);
  const fake=fakeDb();
  let authCb;
  const auth={setPersistence:async()=>{},onAuthStateChanged:cb=>{authCb=cb;},signOut:async()=>{fake.state.log.push('auth.signOut');authCb&&await authCb(null);}};
  const fb={initializeApp(){},auth:Object.assign(()=>auth,{Auth:{Persistence:{LOCAL:1,SESSION:2}}}),firestore:()=>fake.db,
    app:()=>({functions:()=>({httpsCallable:()=>async()=>({data:{hasAccess:true}})})})};
  w.firebase=fb;
  w.setInterval=()=>0; // sin revisores periódicos: el proceso debe poder terminar
  for(const f of ['globals','firebase','render','gcal','shopping','setup','budget','report','bot','auth'])
    run(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'));
  w.__toasts=events.toasts;
  run(`showToast=m=>__toasts.push(m);`);
  run(`currentUser={uid:'u1'};`);
  run(`_configLoaded=true;_debtsKnown=true;`); // la app simulada ya terminó de cargar
  return{w,run,fake,events,authCb:u=>authCb(u),
    put:(k,v)=>fake.store.set('users/u1/data/'+k,JSON.parse(JSON.stringify(v))),
    get:k=>fake.store.get('users/u1/data/'+k)};
}
module.exports={load};
