// Ronda 6: presupuesto tras reconectar y respaldo automático
const {caso,assert}=require('../apoyo/casos');
const S='week_2026-12-14',U='users/u1/data/',M='budget_actual_2026_12';
const presu=p=>({income:[{desc:'n',amt:1}],groups:[{id:'g1',name:'Casa',subs:[{id:'s1',name:'Renta',presup:p,rubro:'Casa'}]}],debts:[]});
const CFG={name:'Prueba',lang:'es',currency:'MXN',palette:'forest',_savedAt:1,features:{quotes:true,gcal:false,weather:false,gastos:true,quickGasto:false},
  workouts:['Gym'],habitos:['Leer'],shopCats:['Mercado'],gastoCats:['Casa','💳 Pago de crédito']};
const base=(x={})=>({[S]:{tasks:[]},pending_tasks:{tasks:[]},shopping:{cats:{cat0:[]}},annual_data:{income:[],expenses:[]},
  config:{cfg:CFG},loan_payments:{},budget_config:presu(2),[M]:{g1_s1:50},...x});
const copia=o=>JSON.stringify(Object.entries(o).map(([k,v])=>[U+k,v]));
const sinRed=()=>({docs:(({config,...d})=>d)(base()),net:{offline:true},storage:{__cache:copia(base({budget_config:presu(1)}))}});
const conectar=async a=>{await a.linea(true);await a.esperar(6000);};
const volver=a=>a.js(()=>{window.dispatchEvent(new Event('online'));document.dispatchEvent(new Event('visibilitychange'));});
const respaldos=a=>a.js(()=>__state.writes.filter(p=>p.includes('/backups/daily/')).length);
const intentos=a=>a.js(()=>__state.log.filter(l=>l[1]==='get'&&l[2]==='budget_config'&&l[3]==='server').length);
const marcado=a=>a.js(()=>localStorage.getItem('wp_last_backup_date_u1'));
const escritas=a=>a.js(()=>__state.writes.map(p=>p.replace('users/u1/data/','')).filter(p=>p.startsWith('budget')));
const abrirP=async a=>{await a.js(()=>openBudget());await a.esperar(1500);};
const limpiar=a=>a.js(()=>{showToast('');});
const toast=a=>a.js(()=>document.getElementById('share-toast').textContent);
const presup=a=>a.js(()=>budgetData.groups[0].subs[0].presup);
const editar=(a,v)=>a.js(v=>{budgetData.groups[0].subs[0].presup=v;saveBudgetData();},v).then(()=>a.esperar(1000));
const unaSolaVez=async a=>{for(let i=0;i<3;i++){await volver(a);await a.esperar(5000);}
  assert.strictEqual(await respaldos(a),1);assert.strictEqual(await intentos(a),1,'se repitió');};

caso('20: sin internet, reconectar con cambios: avisa, relee y lo siguiente se guarda',async abrir=>{
  const a=await abrir(sinRed());await abrirP(a);await editar(a,7);await limpiar(a);
  await conectar(a);
  assert.match(await toast(a),/No se pudo guardar el presupuesto/);
  assert.strictEqual(await presup(a),2);assert.strictEqual(await a.js(()=>_configFromCache),false);
  assert.deepStrictEqual(await escritas(a),[]);
  await limpiar(a);await editar(a,9);
  assert.strictEqual((await a.doc('budget_config')).groups[0].subs[0].presup,9);assert.strictEqual(await toast(a),'');
});
caso('20: sin internet, reconectar sin cambios: no avisa; un solo respaldo',async abrir=>{
  const a=await abrir(sinRed());await abrirP(a);await a.esperar(4000);
  assert.strictEqual(await respaldos(a),0);assert.strictEqual(await marcado(a),null);
  await limpiar(a);await conectar(a);
  assert.strictEqual(await toast(a),'');assert.strictEqual(await presup(a),2);
  assert.strictEqual(await respaldos(a),1);assert.ok(await marcado(a));
  await a.linea(false);await a.linea(true);await a.esperar(5000);
  assert.strictEqual(await respaldos(a),1);
});
caso('20: con cambios y formulario abierto: espera, y después avisa y relee',async abrir=>{
  const a=await abrir(sinRed());await abrirP(a);await editar(a,7);await a.js(()=>budgetAddDebt());await limpiar(a);
  await conectar(a);
  assert.strictEqual(await presup(a),7);assert.strictEqual(await toast(a),'');
  await a.js(()=>document.getElementById('debt-modal').remove());await a.esperar(1500);
  assert.strictEqual(await presup(a),2);assert.deepStrictEqual(await escritas(a),[]);
});
caso('20: con internet normal: un solo respaldo y abrir el presupuesto no avisa',async abrir=>{
  const a=await abrir({docs:base(),espera:9000});await limpiar(a);
  await abrirP(a);assert.strictEqual(await toast(a),'');
  await unaSolaVez(a);
});
caso('20: respaldo que falla no se repite solo; al volver a la app funciona',async abrir=>{
  const a=await abrir({docs:base(),net:{fail:['budget_actual_2026_03']},espera:9000});
  assert.strictEqual(await respaldos(a),0);assert.strictEqual(await marcado(a),null);
  const n=await intentos(a);
  await a.remoto('pending_tasks',{tasks:[{id:'z',text:'otra',addedDate:'2026-12-15'}]});await a.esperar(60000);
  assert.strictEqual(await intentos(a),n,'reintentó en ciclo');
  await a.js(()=>{__state.fail.length=0;document.dispatchEvent(new Event('visibilitychange'));});await a.esperar(5000);
  assert.strictEqual(await respaldos(a),1);assert.ok(await marcado(a));
});
caso('20: respaldo que falla y al recuperar internet funciona',async abrir=>{
  const a=await abrir({docs:base(),net:{fail:['budget_actual_2026_03']},espera:9000});
  await a.js(()=>{__state.fail.length=0;});await a.linea(false);await conectar(a);
  assert.strictEqual(await respaldos(a),1);
});
caso('20: avisos repetidos mientras corre: nunca dos respaldos a la vez',async abrir=>{
  const a=await abrir({docs:base(),net:{delays:{'budget_actual_2026_03':8000}},espera:5000});
  const n=await intentos(a);
  for(let i=0;i<5;i++){await volver(a);await a.esperar(500);}
  assert.strictEqual(await intentos(a),n,'arrancó otro');
  await a.esperar(15000);assert.strictEqual(await respaldos(a),1);
});
