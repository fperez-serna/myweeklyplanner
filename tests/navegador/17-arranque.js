// Arranque (ronda 3)
const {caso,assert}=require('../apoyo/casos');
const S='week_2026-12-14',ANT='week_2026-12-07';
const docs=()=>({[S]:{tasks:[{id:'w',text:'de la semana',addedOnDay:1}]},pending_tasks:{tasks:[{id:'p',text:'arrastrada',addedDate:'2026-12-09'},{id:'w',text:'de la semana',addedDate:'2026-12-15'}]},
  shopping:{cats:{cat0:[{id:'s',text:'pan',done:false}]}},annual_data:{income:[],expenses:[{id:'e',name:'Seguro',amt:900}]},
  budget_config:{income:[],groups:[],debts:[{id:'l',nombre:'Auto',tipo:'fijo',saldo:1000},{id:'c',nombre:'Azul',tipo:'tarjeta',saldo:500}]}});
const TODO=[S,'pending_tasks','shopping','config','budget_config','annual_data'];
const lista=a=>a.page.locator('#task-list').innerText();
const aviso=a=>a.js(()=>{const e=document.getElementById('load-status');return e&&e.style.display!=='none'?e.innerText.replace(/\s+/g,' ').trim():'';});
const agregar=async(a,t)=>{await a.page.locator('#task-in').fill(t);await a.page.locator('#task-in').press('Enter');};
const escrituras=a=>a.js(()=>__state.writes.map(p=>p.replace('users/u1/data/','')));
const textos=async(a,k)=>((await a.doc(k)).tasks||[]).map(t=>t.text).sort();
const pendientes=async a=>{const d=await a.doc('pending_tasks');const m=new Map((d.tasks||[]).map(t=>[t.id,{...t}]));
  for(const[id,p]of Object.entries(d.byId||{}))m.set(id,{...(m.get(id)||{}),...p});return m;};

caso('17: red lenta: avisa que está cargando y pinta al llegar',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:3000,access:1000},espera:500});
  assert.strictEqual(await aviso(a),'Cargando…');
  await a.esperar(1500);assert.strictEqual(await aviso(a),'Cargando…');
  await a.esperar(2000);assert.match(await lista(a),/de la semana/);assert.match(await lista(a),/arrastrada/);
  assert.strictEqual(await aviso(a),'');
});
caso('17: no espera al súper, anual ni presupuesto',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:200,delays:{shopping:30000,annual_data:30000,budget_config:30000}},espera:1000});
  assert.match(await lista(a),/arrastrada/);assert.strictEqual(await aviso(a),'');
});
caso('17: con copia local se ve antes de que responda el servidor',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:20000,access:300,cached:TODO},espera:800});
  assert.match(await lista(a),/de la semana/);assert.match(await lista(a),/arrastrada/);
  assert.strictEqual(await aviso(a),'');
  assert.deepStrictEqual(await escrituras(a),[],'escribió antes de cargar');
});
caso('17: una lectura que falla no detiene las demás y se reintenta sola',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:100,fail:[S]},espera:1000});
  assert.match(await lista(a),/arrastrada/);assert.strictEqual(await aviso(a),'No pudimos cargar tus datos Reintentar');
  assert.strictEqual(await a.js(()=>_shoppingLoaded&&_annualLoaded&&_configLoaded&&_debtsKnown),true);
  await a.js(()=>{__state.fail.length=0;});await a.esperar(12000);
  assert.match(await lista(a),/de la semana/);assert.strictEqual(await aviso(a),'');
});
caso('17: el botón Reintentar carga lo que faltaba',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:100,fail:['pending_tasks']},espera:1000});
  assert.strictEqual(await aviso(a),'No pudimos cargar tus datos Reintentar');
  await a.js(()=>{__state.fail.length=0;});await a.page.locator('#load-status button').dispatchEvent('click');await a.esperar(600);
  assert.match(await lista(a),/arrastrada/);assert.strictEqual(await aviso(a),'');
});
caso('17: con copia local, un fallo no tapa los datos con el error',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:100,fail:TODO,cached:TODO},espera:3000});
  assert.match(await lista(a),/de la semana/);assert.strictEqual(await aviso(a),'');
});
caso('17: sin internet y con copia local se ve todo y lo escrito se envía al volver',async abrir=>{
  const a=await abrir({docs:docs(),net:{offline:true,cached:TODO},espera:2000});
  assert.match(await lista(a),/arrastrada/);assert.strictEqual(await aviso(a),'');
  await agregar(a,'sin señal');await a.esperar();
  await a.linea(true);await a.esperar();
  assert.deepStrictEqual(await textos(a,S),['de la semana','sin señal']);
  assert.ok([...(await pendientes(a)).values()].some(t=>t.text==='sin señal'));
});
caso('17: sin internet y sin copia: error, no se escribe nada y se recupera al volver',async abrir=>{
  const a=await abrir({docs:docs(),net:{offline:true},espera:2000});
  assert.strictEqual(await aviso(a),'No pudimos cargar tus datos Reintentar');
  await agregar(a,'sin señal');await a.esperar(3000);
  assert.deepStrictEqual(await escrituras(a),[],'escribió sin haber cargado');
  assert.strictEqual(await a.js(()=>document.getElementById('setup-screen').style.display),'none','salió la pantalla de usuario nuevo');
  await a.linea(true);await a.esperar(6000);
  assert.deepStrictEqual(await textos(a,S),['de la semana','sin señal']);
  assert.deepStrictEqual([...(await pendientes(a)).values()].map(t=>t.text).sort(),['arrastrada','de la semana','sin señal']);
});
for(const copia of [false,true])
caso(`17: escribir antes de que termine de cargar no borra nada (${copia?'con':'sin'} copia local)`,async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:4000,cached:copia?TODO:[]},espera:800});
  await agregar(a,'temprana');
  await a.page.locator('#sh-cat0-in').fill('leche');await a.page.locator('#sh-cat0-in').press('Enter');
  await a.page.locator('#gasto-desc').fill('a medias');
  if(copia)await a.page.locator('.task-item[data-task-id="w"] .cb').dispatchEvent('click');
  await a.esperar(20000);
  assert.deepStrictEqual(await textos(a,S),['de la semana','temprana']);
  const p=await pendientes(a);
  assert.deepStrictEqual([...p.values()].map(t=>t.text).sort(),['arrastrada','de la semana','temprana']);
  assert.strictEqual(!!p.get('w').done,copia);
  assert.strictEqual(!!(await a.doc(S)).tasks.find(t=>t.id==='w').doneOnDay,copia);
  assert.deepStrictEqual((await a.doc('shopping')).cats.cat0.map(i=>i.text).sort(),['leche','pan']);
  assert.strictEqual(await a.page.locator('#gasto-desc').inputValue(),'a medias');
});
caso('17: lo que cambió el otro dispositivo mientras se veía la copia local se conserva',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:4000,cached:TODO},espera:800});
  await a.js(()=>{const k='users/u1/data/week_2026-12-14';const d=__store.get(k);d.tasks.push({id:'o',text:'del otro',addedOnDay:1});d.gastos={1:[{desc:'bot',cat:'Casa',monto:1,pagoCon:'Efectivo'}]};});
  await agregar(a,'mía');await a.esperar(15000);
  assert.deepStrictEqual(await textos(a,S),['de la semana','del otro','mía']);
  assert.strictEqual((await a.doc(S)).gastos[1].length,1);
});
caso('17: no guarda la configuración antes de haberla leído',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:100,fail:['config']},espera:1500});
  const antes=await a.doc('config');
  await a.js(()=>{openSettings();});await a.js(()=>saveSetup());await a.js(()=>{setupCfg.shopCats=['x'];saveConfigToFirebase();});await a.esperar();
  assert.deepStrictEqual(await a.doc('config'),antes);
});
caso('17: el respaldo automático solo corre si todo cargó',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:100,fail:['annual_data']},espera:6000});
  const hay=()=>a.js(()=>[...__store.keys()].some(k=>k.includes('/backups/')));
  assert.ok(!await hay());
  await a.js(()=>{__state.fail.length=0;});await a.esperar(40000);assert.ok(await hay());
});
const cfgQg={features:{quotes:true,gcal:false,weather:false,gastos:true,quickGasto:true}};
const qg=a=>a.page.locator('#quick-gasto-screen').isVisible();
const sinNever={wp_never_quick_gasto:null};
caso('17: gasto rápido sale al abrir y no al recargar',async abrir=>{
  const a=await abrir({docs:docs(),cfg:cfgQg,storage:sinNever});
  if(a.vista!=='celular')return assert.ok(!await qg(a));
  assert.ok(await qg(a));
  await a.recargar();assert.ok(!await qg(a),'salió al recargar');
  await a.abrirDeNuevo();assert.ok(await qg(a),'no salió al abrir de nuevo');
});
caso('17: gasto rápido respeta el ajuste apagado y "Nunca más"',async abrir=>{
  const a=await abrir({docs:docs(),cfg:{features:{...cfgQg.features,quickGasto:false}},storage:sinNever});
  assert.ok(!await qg(a),'ignoró el ajuste');
  const b=await abrir({docs:docs(),cfg:cfgQg,storage:sinNever});
  if(b.vista!=='celular')return;
  await b.page.locator('#qg-never').check();
  assert.strictEqual(await b.js(()=>localStorage.getItem('wp_never_quick_gasto')),'1');
});
caso('17: gasto rápido tiene tarjetas y préstamos sin borrar lo que se elige',async abrir=>{
  const a=await abrir({docs:docs(),cfg:cfgQg,storage:sinNever,net:{delay:3000},espera:800});
  if(a.vista!=='celular')return;
  await a.page.locator('#qg-desc').fill('cena');await a.page.locator('#qg-monto').fill('100');
  await a.page.locator('#qg-cat').selectOption('💳 Pago de crédito');
  await a.js(()=>quickGastoAdd());await a.esperar(200);
  assert.strictEqual(await a.page.locator('#qg-desc').inputValue(),'cena','registró un abono sin saber las deudas');
  await a.esperar(6000);
  assert.deepStrictEqual(await a.page.locator('#qg-pago option').evaluateAll(o=>o.map(x=>x.value)),['Auto','Azul']);
  assert.strictEqual(await a.page.locator('#qg-cat').inputValue(),'💳 Pago de crédito');
  await a.page.locator('#qg-pago').selectOption('Auto');await a.js(()=>quickGastoAdd());await a.esperar(2000);
  assert.strictEqual((await a.doc(S)).gastos[1][0].prestamoId,'l');
});
caso('17: el recorrido no arranca antes de que haya datos',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:6000},storage:{wp_tour_done:null},espera:3000});
  assert.ok(!await a.page.locator('#tour-overlay').isVisible());
  await a.esperar(6000);assert.ok(await a.page.locator('#tour-overlay').isVisible());
});
caso('17: cambios del otro dispositivo aparecen sin recargar y sin interrumpir',async abrir=>{
  const a=await abrir({docs:docs()});
  await a.page.locator('#task-in').fill('a medias');await a.page.locator('#task-in').focus();
  const d=await a.doc('pending_tasks');d.tasks.push({id:'n',text:'nueva del otro',addedDate:'2026-12-10'});await a.remoto('pending_tasks',d);await a.esperar();
  assert.match(await lista(a),/nueva del otro/);
  assert.strictEqual(await a.page.locator('#task-in').inputValue(),'a medias');
  assert.strictEqual(await a.js(()=>document.activeElement.id),'task-in');
});
caso('17: si estoy editando un renglón, el cambio del otro espera',async abrir=>{
  const a=await abrir({docs:docs()});
  await a.js(()=>{const e=document.querySelector('.task-item[data-task-id="p"] .tt');e.focus();e.textContent='arrastrada corregida';});
  const d=await a.doc('pending_tasks');d.tasks.push({id:'n',text:'nueva del otro',addedDate:'2026-12-10'});await a.remoto('pending_tasks',d);await a.esperar();
  assert.doesNotMatch(await lista(a),/nueva del otro/);assert.match(await lista(a),/arrastrada corregida/);
  await a.js(()=>document.activeElement.blur());await a.esperar(2000);
  assert.match(await lista(a),/nueva del otro/);assert.match(await lista(a),/arrastrada corregida/);
  const p=await pendientes(a);assert.strictEqual(p.get('p').text,'arrastrada corregida');assert.ok(p.get('n'));
});
caso('17: al regresar al app se actualizan sin pisar lo que no se ha guardado',async abrir=>{
  const a=await abrir({docs:docs()});
  const d=await a.doc('pending_tasks');d.tasks.push({id:'n',text:'nueva del otro',addedDate:'2026-12-10'});await a.poner('pending_tasks',d); // sin aviso
  await a.js(()=>{pendingTasks.find(t=>t.id==='p').text='cambio sin guardar';document.dispatchEvent(new Event('visibilitychange'));});await a.esperar();
  assert.match(await lista(a),/nueva del otro/);
  assert.strictEqual((await pendientes(a)).get('p').text,'cambio sin guardar');
});
caso('17: dos gastos o artículos idénticos no se confunden al juntar',async abrir=>{
  const g={desc:'café',cat:'Casa',monto:45,pagoCon:'Efectivo'};
  const d=docs();d[S].gastos={1:[g]};
  const a=await abrir({docs:d,net:{delay:4000,cached:TODO},espera:800});
  await a.page.locator('#gasto-desc').fill('café');await a.page.locator('#gasto-monto').fill('45');
  await a.js(()=>{document.getElementById('gasto-cat').innerHTML='<option>Casa</option>';document.getElementById('gasto-cat').value='Casa';addGasto();});
  await a.page.locator('#sh-cat0-in').fill('pan');await a.page.locator('#sh-cat0-in').press('Enter');
  // mientras tanto el otro dispositivo agrega lo suyo
  await a.js(()=>{__store.get('users/u1/data/week_2026-12-14').gastos[1].push({desc:'otro',cat:'Casa',monto:1,pagoCon:'Efectivo'});
    __store.get('users/u1/data/shopping').cats.cat0.push({text:'sal',done:false});});
  await a.esperar(15000);
  assert.deepStrictEqual((await a.doc(S)).gastos[1].map(g=>g.desc).sort(),['café','café','otro'],'se perdió un gasto');
  assert.deepStrictEqual((await a.doc('shopping')).cats.cat0.map(i=>i.text).sort(),['pan','pan','sal'],'se perdió un artículo');
});
caso('17: desmarcar y completar antes de que carguen los pendientes',async abrir=>{
  const d=docs();d[S].tasks[0].doneOnDay=1;d.pending_tasks.tasks[1]={...d.pending_tasks.tasks[1],done:true,doneDate:'2026-12-15'};
  const a=await abrir({docs:d,net:{delay:100,fail:['pending_tasks']},espera:1500});
  const cb=a.page.locator('.task-item[data-task-id="w"] .cb');
  await cb.dispatchEvent('click');await a.esperar();
  assert.deepStrictEqual((await escrituras(a)).filter(x=>x==='pending_tasks'),[],'escribió pendientes sin haberlos leído');
  await a.js(()=>{__state.fail.length=0;});await a.esperar(40000);
  const p=await pendientes(a);assert.strictEqual(p.get('w').done,false,'sigue hecha en pendientes');assert.strictEqual(p.get('w').text,'de la semana');assert.ok(p.get('p'),'se perdió la otra');
  assert.strictEqual((await a.doc(S)).tasks[0].doneOnDay,undefined);
});
