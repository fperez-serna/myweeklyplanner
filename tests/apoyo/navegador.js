// Chrome real (sin ventana, perfil nuevo) con la app desde la carpeta y Firebase falso. Sin red.
const fs=require('fs'),path=require('path'),assert=require('assert');
const {chromium}=require('playwright-core');
const ROOT=process.env.ROOT||path.resolve(__dirname,'..','..'); // la raíz del repositorio
const {OPCIONES_SIN_RED}=require('./sin-red');
const VISTAS={celular:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2},
              computadora:{viewport:{width:1280,height:800}}};

const FIREBASE=`(()=>{
const net=Object.assign({delay:0,delays:{},fail:[],offline:false,access:0},window.__net||{});
const clone=v=>v===undefined?v:JSON.parse(JSON.stringify(v));
const store=window.__store=new Map(Object.entries(window.__seed||{}));
// copia local de Firestore (sobrevive a recargar)
const cache=new Map(JSON.parse(localStorage.getItem('__cache')||'[]'));
const saveCache=()=>localStorage.setItem('__cache',JSON.stringify([...cache]));
(net.cached||[]).forEach(k=>{if(!localStorage.getItem('__cache')&&store.has(k))cache.set(k,clone(store.get(k)));});
saveCache();
const state=window.__state={net,fail:net.fail,writes:[],log:[],cache};
const t0=Date.now(),subs={},queue=[];
const note=(op,p,extra)=>state.log.push([Date.now()-t0,op,p.replace('users/u1/data/',''),extra||'']);
const fail=p=>state.fail.some(f=>p.includes(f));
const wait=p=>{const k=Object.keys(net.delays).find(k=>p.includes(k));const ms=k!==undefined?net.delays[k]:net.delay;return ms?new Promise(r=>setTimeout(r,ms)):Promise.resolve();};
const err=()=>Object.assign(new Error('fallo simulado'),{code:'unavailable'});
const make=(p,m,fromCache)=>({id:p.split('/').pop(),exists:m.has(p),data:()=>clone(m.get(p)),ref:doc(p),metadata:{fromCache}});
const remember=p=>{if(store.has(p))cache.set(p,clone(store.get(p)));else cache.delete(p);saveCache();};
// Como Firestore: avisa si cambió el dato; si solo cambió fromCache, solo con includeMetadataChanges
const deliver=(s,p,m,fc)=>{const t=String(JSON.stringify(m.get(p)));if(s.last===t&&!(s.meta&&s.fc!==fc))return;s.last=t;s.fc=fc;s.cb(make(p,m,fc));};
const emit=(p,m,fc)=>(subs[p]||[]).forEach(s=>setTimeout(()=>deliver(s,p,m||store,!!fc),0));
function setPath(o,parts,v){const [h,...r]=parts;if(!r.length){o[h]=v;return;}if(!o[h]||typeof o[h]!=='object')o[h]={};setPath(o[h],r,v);}
const getPath=(o,parts)=>parts.reduce((a,k)=>a==null?a:a[k],o);
function deep(a,b){for(const k in b){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==='object'&&!Array.isArray(a[k]))deep(a[k],b[k]);else a[k]=b[k];}return a;}
function apply(m,p,v,o){let n=clone(v);
  if(o&&o.mergeFields){const c=clone(m.get(p))||{};o.mergeFields.forEach(f=>{const x=getPath(v,f.split('.'));setPath(c,f.split('.'),clone(x));});n=c;}
  else if(o&&o.merge)n=deep(clone(m.get(p))||{},clone(v));
  m.set(p,n);}
window.__online=on=>{net.offline=!on;if(on){queue.splice(0).forEach(f=>f());Object.keys(subs).forEach(p=>{if(!fail(p)){remember(p);emit(p);}});}else Object.keys(subs).forEach(p=>emit(p,cache,true));window.dispatchEvent(new Event(on?'online':'offline'));};
window.__remote=(p,v)=>{store.set(p,v);if(!net.offline){remember(p);emit(p);}};
function doc(p){return{
  collection:n=>col(p+'/'+n),
  get:async opts=>{
    if(opts&&opts.source==='cache'){if(!cache.has(p))throw err();return make(p,cache,true);}
    note('get',p,opts&&opts.source);
    if(net.offline&&opts&&opts.source==='server')throw err();
    if(net.offline){if(cache.has(p)){note('got',p,'copia');return make(p,cache,true);}throw err();}
    await wait(p);
    if(fail(p)){note('fail',p);throw err();}
    remember(p);note('got',p);return make(p,store,false);},
  set:async(v,o)=>{JSON.stringify(v,(k,x)=>{if(x===undefined)throw new Error('undefined en '+k);return x;});
    state.writes.push(p);note('set',p);const copy=clone(v);
    apply(cache,p,copy,o);saveCache();
    if(net.offline){emit(p,cache,true);return new Promise(r=>queue.push(()=>{apply(store,p,copy,o);r();}));}
    apply(store,p,copy,o);emit(p);},
  delete:async()=>{store.delete(p);cache.delete(p);saveCache();},
  onSnapshot:(a,b)=>{const s=typeof a==='function'?{cb:a}:{cb:b,meta:!!a.includeMetadataChanges};(subs[p]=subs[p]||[]).push(s);
    if(cache.has(p)||net.offline)setTimeout(()=>deliver(s,p,cache,true),0);
    if(!net.offline)wait(p).then(()=>{if(fail(p))return;remember(p);deliver(s,p,store,false);});
    return()=>{subs[p]=subs[p].filter(x=>x!==s);};},
};}
function col(p){const list=()=>[...store.keys()].filter(k=>k.startsWith(p+'/')&&!k.slice(p.length+1).includes('/'));
  const q=(order,lim)=>({orderBy:(f,d)=>q([f,d],lim),limit:n=>q(order,n),get:async()=>{let docs=list().map(k=>make(k,store,false));
    if(order)docs.sort((a,b)=>(b.data()[order[0]]||0)-(a.data()[order[0]]||0));if(lim)docs=docs.slice(0,lim);
    return{docs,forEach:f=>docs.forEach(f)};}});
  return Object.assign(q(),{doc:id=>doc(p+'/'+id)});}
const db={collection:col,enablePersistence:async()=>{},waitForPendingWrites:async()=>{},terminate:async()=>{},clearPersistence:async()=>{}};
const auth={setPersistence:async()=>{},onAuthStateChanged:cb=>setTimeout(()=>cb({uid:'u1'}),0),signOut:async()=>{}};
window.firebase={initializeApp(){},auth:Object.assign(()=>auth,{Auth:{Persistence:{LOCAL:1,SESSION:2}}}),firestore:()=>db,
  functions:true,app:()=>({functions:()=>({httpsCallable:()=>async()=>{if(net.offline)throw err();await new Promise(r=>setTimeout(r,net.access));return{data:{hasAccess:true}};}})})};
})();`;

let navegador;
async function abrir(vista,{docs={},cfg={},hoy='2026-12-15T12:00:00',net=null,espera=4000,storage={}}={}){
  navegador=navegador||await chromium.launch({channel:'chrome',headless:true,...OPCIONES_SIN_RED});
  const ctx=await navegador.newContext({...VISTAS[vista],locale:'es-MX',timezoneId:'America/Mexico_City',serviceWorkers:'block'});
  const page=await ctx.newPage();
  const errores=[];page.on('pageerror',e=>errores.push(e.message));
  page.on('dialog',d=>d.accept());
  await page.clock.install({time:new Date(hoy+'-06:00')});
  await ctx.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='prueba.local'){
      const f=path.join(ROOT,u.pathname==='/'?'index.html':u.pathname);
      if(!fs.existsSync(f))return route.fulfill({status:404,body:''});
      const tipo={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.png':'image/png','.json':'application/json'}[path.extname(f)];
      return route.fulfill({status:200,contentType:tipo,body:fs.readFileSync(f)});
    }
    const js=b=>route.fulfill({status:200,contentType:'text/javascript',body:b});
    if(u.pathname.includes('firebase-app-compat'))return js(FIREBASE);
    if(u.pathname.includes('lucide'))return js('window.lucide={createIcons(){}};');
    if(u.pathname.endsWith('.js')||u.pathname.includes('gsi'))return js('');
    return route.abort();
  });
  const config={name:'Prueba',lang:'es',currency:'MXN',palette:'forest',_savedAt:1,
    features:{quotes:true,gcal:false,weather:false,gastos:true,quickGasto:false},
    workouts:['Gym'],habitos:['Leer'],shopCats:['Mercado','Farmacia','Oficina'],gastoCats:['Casa','💳 Pago de crédito'],...cfg};
  const seed={'users/u1/data/config':{cfg:config}};
  for(const[k,v]of Object.entries(docs))seed['users/u1/data/'+k]=v;
  if(net&&net.cached)net={...net,cached:net.cached.map(k=>'users/u1/data/'+k)};
  await page.addInitScript(({seed,config,net,storage})=>{
    if(location.hostname!=='prueba.local')return;
    window.__net=net;
    if(!sessionStorage.getItem('__ok')){sessionStorage.setItem('__ok','1');
      localStorage.setItem('wp_config',JSON.stringify(config));localStorage.setItem('wp_tour_done','1');
      localStorage.setItem('wp_never_quick_gasto','1');localStorage.setItem('wp_privacy_accepted_u1','2026-04');
      for(const[k,v]of Object.entries(storage))v===null?localStorage.removeItem(k):localStorage.setItem(k,v);}
    window.__seed=seed;
  },{seed,config,net,storage});
  await page.goto('http://prueba.local/');
  await page.clock.runFor(espera);
  const app={page,vista,errores,
    esperar:(ms=1500)=>page.clock.runFor(ms),
    doc:k=>page.evaluate(k=>__store.get('users/u1/data/'+k),k),
    poner:(k,v)=>page.evaluate(([k,v])=>__store.set('users/u1/data/'+k,v),[k,v]),
    js:(code,arg)=>page.evaluate(code,arg),
    remoto:(k,v)=>page.evaluate(([k,v])=>__remote('users/u1/data/'+k,v),[k,v]), // otro dispositivo, con aviso
    linea:on=>page.evaluate(on=>__online(on),on),
    recargar:async(ms=4000)=>{await page.reload();await page.clock.runFor(ms);},
    abrirDeNuevo:async(ms=4000)=>{await page.evaluate(()=>sessionStorage.removeItem('wp_opened'));
      await page.goto('about:blank');await page.goto('http://prueba.local/');await page.clock.runFor(ms);},
    cerrar:()=>ctx.close()};
  return app;
}

async function correr(escenarios){
  const quiero=process.argv.slice(2);let mal=0,total=0;
  for(const [nombre,fn] of escenarios){
    if(quiero.length&&!quiero.includes(nombre.split(':')[0]))continue;
    for(const vista of Object.keys(VISTAS)){
      total++;let app;
      try{
        await fn(async o=>(app=await abrir(vista,o)));
        assert.deepStrictEqual(app.errores,[],'errores de JavaScript');
        console.log('✔',vista.padEnd(11),nombre);
      }catch(e){mal++;console.log('✖',vista.padEnd(11),nombre,'\n     ',e.message.split('\n').slice(0,6).join('\n      '));}
      finally{if(app)await app.cerrar();}
    }
  }
  if(!total){console.log('Ningún caso coincide con:',quiero.join(' '));mal=1;}
  console.log(`${total-mal}/${total} bien`);
  if(navegador)await navegador.close();
  process.exit(mal?1:0);
}
module.exports={correr,assert,ROOT};
