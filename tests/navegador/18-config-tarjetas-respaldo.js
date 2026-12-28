// Ronda 4: configuración confirmada por el servidor, tarjetas tras reconectar, respaldo automático
const {caso,assert}=require('../apoyo/casos');
const S='week_2026-12-14',U='users/u1/data/';
const cfg=(x={})=>({name:'Prueba',lang:'es',currency:'MXN',palette:'forest',_savedAt:10,
  features:{quotes:true,gcal:false,weather:false,gastos:true,quickGasto:false},
  workouts:['Gym'],habitos:['Leer'],shopCats:['Mercado'],gastoCats:['Casa','💳 Pago de crédito'],...x});
const AZUL={id:'c',nombre:'Azul',tipo:'tarjeta',saldo:500},ROJA={id:'r',nombre:'Roja',tipo:'tarjeta',saldo:100},
  AUTO={id:'l',nombre:'Auto',tipo:'fijo',saldo:1000};
const presu=debts=>({income:[{desc:'n',amt:1}],groups:[],debts});
const docs=(x={})=>({[S]:{tasks:[]},pending_tasks:{tasks:[]},shopping:{cats:{cat0:[]}},annual_data:{income:[],expenses:[]},budget_config:presu([AZUL,AUTO]),...x});
const TODO=[S,'pending_tasks','shopping','config','budget_config','annual_data','loan_payments'];
const copia=o=>JSON.stringify(Object.entries(o).map(([k,v])=>[U+k,v]));
// Copia local vieja: distinta de lo que tiene el servidor
const vieja=()=>copia({...docs({budget_config:presu([AZUL])}),config:{cfg:cfg({name:'Vieja',_savedAt:5,gastoCats:['Casa','Vieja']})}});
const listo=a=>a.js(()=>_configLoaded);
const escritasCfg=a=>a.js(()=>__state.writes.filter(p=>p.endsWith('/config')).length);
const respaldos=a=>a.js(()=>__state.writes.filter(p=>p.includes('/backups/')).length);
const conectar=async a=>{await a.linea(true);await a.esperar(3000);};
const sinRed={offline:true,cached:TODO};
const abrirAjustes=a=>a.js(()=>openSettings());
const listoBtn=a=>a.page.locator('button[onclick="saveSetup()"]').click();
const ajustesAbiertos=a=>a.js(()=>document.getElementById('setup-screen').style.display!=='none');
const contar=a=>a.js(()=>{window.__n=0;const f=applyRemoteConfig;applyRemoteConfig=c=>{__n++;f(c);};
  const g=initSetupChips;initSetupChips=()=>{__n+=100;g();};});

caso('18: copia vieja y servidor más nuevo: se queda el del servidor y no se sobrescribe',async abrir=>{
  const a=await abrir({docs:docs(),cfg:cfg({name:'Nueva',_savedAt:20,gastoCats:['Casa','Nueva']}),net:{delay:3000},espera:200,storage:{__cache:vieja()}});
  await a.js(()=>{document.getElementById('gasto-custom').value='antes';addChip('gasto');saveSetup();});
  assert.strictEqual(await escritasCfg(a),0,'guardó sin confirmar');
  await a.esperar(9000);
  assert.strictEqual(await listo(a),true);
  assert.deepStrictEqual(await a.js(()=>setupCfg.gastoCats),['Casa','Nueva']);
  assert.strictEqual((await a.doc('config')).cfg.name,'Nueva');
});
caso('18: copia vieja, abre sin internet y reconecta: llega lo nuevo y entonces guarda',async abrir=>{
  const a=await abrir({docs:docs(),cfg:cfg({name:'Nueva',_savedAt:20,gastoCats:['Casa','Nueva']}),net:{offline:true},storage:{__cache:vieja(),wp_config:null}});
  assert.strictEqual(await listo(a),false);
  assert.strictEqual(await a.js(()=>setupCfg.name),'Vieja','sin internet muestra lo local');
  await a.js(()=>{saveConfigToFirebase();});assert.strictEqual(await escritasCfg(a),0);
  await conectar(a);
  assert.strictEqual(await listo(a),true);assert.strictEqual(await a.js(()=>setupCfg.name),'Nueva');
  await a.js(()=>saveConfigToFirebase());
  assert.deepStrictEqual((await a.doc('config')).cfg.gastoCats,['Casa','Nueva']);
});
caso('18: copia igual al servidor: puede guardar',async abrir=>{
  const a=await abrir({docs:docs(),net:{delay:500,cached:TODO},espera:6000});
  assert.strictEqual(await listo(a),true);
  await abrirAjustes(a);await a.page.locator('#gasto-custom').fill('Otra');await a.js(()=>addChip('gasto'));
  assert.ok((await a.doc('config')).cfg.gastoCats.includes('Otra'));
});
caso('18: sin internet y reconectar con copia igual: confirma sin repintar ajustes',async abrir=>{
  const a=await abrir({docs:docs(),net:sinRed});
  assert.strictEqual(await listo(a),false);
  await abrirAjustes(a);await a.page.locator('#cfg-name').fill('Escribiendo');await contar(a);
  await conectar(a);
  assert.strictEqual(await listo(a),true,'nunca llegó la confirmación');
  assert.strictEqual(await a.js(()=>__n),0,'repintó por un cambio de metadata');
  await a.linea(false);await a.esperar(500);await conectar(a);
  assert.strictEqual(await a.js(()=>__n),0);
  assert.strictEqual(await a.page.locator('#cfg-name').inputValue(),'Escribiendo');
  await listoBtn(a);
  assert.strictEqual((await a.doc('config')).cfg.name,'Escribiendo');
});
caso('18: ajustes sin internet: el primer toque avisa, el segundo cierra sin guardar',async abrir=>{
  const a=await abrir({docs:docs(),net:sinRed});
  await abrirAjustes(a);await a.page.locator('#cfg-name').fill('Sin red');
  await a.page.locator('#tog-gastos').dispatchEvent('click');
  await listoBtn(a);
  assert.strictEqual(await ajustesAbiertos(a),true);
  assert.match(await a.js(()=>document.getElementById('share-toast').textContent),/No se pudo guardar/);
  await listoBtn(a);
  assert.strictEqual(await ajustesAbiertos(a),false);
  assert.strictEqual(await a.js(()=>setupCfg.features.gastos),true);
  assert.strictEqual(await a.js(()=>JSON.parse(localStorage.getItem('wp_config')).name),'Prueba');
  assert.strictEqual(await escritasCfg(a),0);
});
caso('18: ajustes sin internet: el recorrido no se encima ni se reinicia',async abrir=>{
  const a=await abrir({docs:docs(),net:sinRed});
  await abrirAjustes(a);await a.js(()=>launchTourFromSettings());await a.esperar(1500);
  assert.strictEqual(await ajustesAbiertos(a),true);
  assert.strictEqual(await a.js(()=>localStorage.getItem('wp_tour_done')),'1');
});
caso('18: usuario nuevo: sale la bienvenida, puede guardar y no vuelve a salir',async abrir=>{
  const a=await abrir({docs:{},net:{delay:300},storage:{wp_config:null},espera:200});
  await a.js(()=>{__store.delete('users/u1/data/config');});await a.esperar(5000);
  assert.strictEqual(await ajustesAbiertos(a),true);assert.strictEqual(await listo(a),true);
  await a.page.locator('#cfg-name').fill('Nuevo');await listoBtn(a);
  assert.strictEqual((await a.doc('config')).cfg.name,'Nuevo');
  await a.linea(false);await a.esperar(500);await conectar(a);
  assert.strictEqual(await ajustesAbiertos(a),false);
});
caso('18: gasto rápido con categoría nueva sin internet: el gasto se guarda y avisa',async abrir=>{
  const a=await abrir({docs:docs(),net:sinRed});
  await a.js(()=>showQuickGasto());
  await a.page.locator('#qg-cat').selectOption('__new__');
  await a.page.locator('#qg-cat-new').fill('Mascota');await a.page.locator('#qg-desc').fill('croquetas');
  await a.page.locator('#qg-monto').fill('50');await a.js(()=>quickGastoAdd());await a.esperar(1000);
  assert.match(await a.js(()=>document.getElementById('share-toast').textContent),/No se pudo guardar/);
  assert.strictEqual(await escritasCfg(a),0);
  await conectar(a);
  const g=Object.values((await a.doc(S)).gastos).flat();
  assert.strictEqual(g[0].desc,'croquetas');assert.strictEqual(g[0].cat,'Mascota');
  // el servidor tenía lo mismo que la copia: la categoría sigue aquí y sube al guardar
  assert.ok(await a.js(()=>setupCfg.gastoCats.includes('Mascota')));
});
caso('18: tarjetas: vuelve a leer al reconectar y conserva lo elegido y escrito',async abrir=>{
  const a=await abrir({docs:docs({budget_config:presu([AZUL,ROJA,AUTO])}),net:{offline:true},
    storage:{__cache:copia({...docs({budget_config:presu([AZUL,AUTO])}),config:{cfg:cfg()}})}});
  await a.js(()=>showQuickGasto());
  await a.page.locator('#qg-cat').selectOption('💳 Pago de crédito');
  await a.page.locator('#qg-pago').selectOption('Auto');await a.page.locator('#qg-desde').selectOption('Débito');
  await a.page.locator('#qg-desc').fill('abono');await a.page.locator('#qg-monto').fill('200');
  await conectar(a);
  const r=await a.js(()=>({o:[...document.getElementById('qg-pago').options].map(o=>o.value),
    v:['qg-cat','qg-pago','qg-desde','qg-desc','qg-monto'].map(i=>document.getElementById(i).value)}));
  assert.deepStrictEqual(r.o,['Azul','Roja','Auto']);
  assert.deepStrictEqual(r.v,['💳 Pago de crédito','Auto','Débito','abono','200']);
  await a.js(()=>quickGastoAdd());await a.esperar(1500);
  assert.strictEqual(Object.values((await a.doc(S)).gastos).flat()[0].prestamoId,'l');
});
caso('18: tarjetas: al volver a la app se releen, sin pisar un presupuesto ya cargado',async abrir=>{
  const a=await abrir({docs:docs(),net:sinRed});
  const volver=()=>a.js(()=>{__state.net.offline=false;document.dispatchEvent(new Event('visibilitychange'));});
  await a.poner('budget_config',presu([ROJA]));
  await a.js(()=>{_budgetLoadedKey=budgetMonthKey();budgetData.debts=[{id:'m',nombre:'Mía',tipo:'tarjeta'}];});
  await volver();await a.esperar(1000);
  assert.deepStrictEqual(await a.js(()=>budgetData.debts.map(d=>d.nombre)),['Mía']);
  assert.strictEqual(await a.js(()=>RESOURCES.debts.fromCache),false);
});
caso('18: tarjetas: en la vista completa se conserva la forma de pago elegida',async abrir=>{
  const a=await abrir({docs:docs({budget_config:presu([AZUL,ROJA])}),net:{offline:true},
    storage:{__cache:copia({...docs({budget_config:presu([AZUL])}),config:{cfg:cfg()}})}});
  await a.js(()=>{document.getElementById('gasto-pago').value='Azul';document.getElementById('gasto-desc').value='pan';});
  await conectar(a);
  assert.deepStrictEqual(await a.js(()=>[document.getElementById('gasto-pago').value,document.getElementById('gasto-desc').value,
    [...document.getElementById('gasto-pago').options].some(o=>o.value==='Roja')]),['Azul','pan',true]);
});
caso('18: respaldo automático: lee del servidor; si algo falla no guarda ni marca',async abrir=>{
  const a=await abrir({docs:docs(),net:{cached:TODO,fail:['budget_actual_2026_03']},espera:9000});
  assert.strictEqual(await respaldos(a),0);
  assert.strictEqual(await a.js(()=>localStorage.getItem('wp_last_backup_date_u1')),null);
  await a.js(()=>{__state.fail.length=0;});
  assert.strictEqual(await a.js(()=>autoBackup()),true);
  assert.strictEqual(await respaldos(a),1);
});
caso('18: respaldo sin internet con todo en la copia: el automático no guarda, el manual sigue igual',async abrir=>{
  const a=await abrir({docs:docs(),net:sinRed});
  // todo lo que lee un respaldo queda disponible en la copia local
  await a.js(async()=>{const c=__state.cache,has=c.has.bind(c);
    for(let i=0;i<40;i++){const n=__state.log.length;try{await collectBackupDocs();break;}catch(e){}
      __state.log.slice(n).filter(l=>l[1]==='get').forEach(l=>{const p='users/u1/data/'+l[2];if(!has(p))c.set(p,{viejo:1});});}});
  assert.ok(await a.js(async()=>Object.keys(await collectBackupDocs()).length>10),'la copia no quedó completa');
  assert.strictEqual(await a.js(()=>autoBackup()),false);
  assert.strictEqual(await respaldos(a),0);
  assert.strictEqual(await a.js(()=>localStorage.getItem('wp_last_backup_date_u1')),null);
  await a.js(()=>{forceBackupNow();});await a.esperar(1000);
  assert.strictEqual(await respaldos(a),1,'el manual cambió de comportamiento');
});
