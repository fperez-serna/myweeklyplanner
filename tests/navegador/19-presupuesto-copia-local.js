// Ronda 5: el presupuesto leído de la copia local no sobrescribe
const {caso,assert}=require('../apoyo/casos');
const S='week_2026-12-14',U='users/u1/data/',M='budget_actual_2026_12';
const g=(presup,x={})=>({id:'g1',name:'Casa',subs:[{id:'s1',name:'Renta',presup,rubro:'Casa',...x}]});
const presu=(presup,extra={})=>({income:[{desc:'Nómina',amt:100}],groups:[g(presup)],debts:[{id:'l',nombre:'Auto',tipo:'fijo',saldo:1000}],...extra});
const VIEJO=presu(1),NUEVO=presu(2,{debts:[{id:'l',nombre:'Auto',tipo:'fijo',saldo:900},{id:'c',nombre:'Azul',tipo:'tarjeta',saldo:5}]});
const CFG={name:'Prueba',lang:'es',currency:'MXN',palette:'forest',_savedAt:1,features:{quotes:true,gcal:false,weather:false,gastos:true,quickGasto:false},
  workouts:['Gym'],habitos:['Leer'],shopCats:['Mercado'],gastoCats:['Casa','💳 Pago de crédito']};
const base=(x={})=>({[S]:{tasks:[]},pending_tasks:{tasks:[]},shopping:{cats:{cat0:[]}},annual_data:{income:[],expenses:[]},
  config:{cfg:CFG},loan_payments:{},budget_config:NUEVO,budget_config_backup:{marca:'respaldo'},[M]:{g1_s1:50},...x});
const copia=o=>JSON.stringify(Object.entries(o).map(([k,v])=>[U+k,v]));
const sinRed=(cache={},server={},o={})=>({docs:(({config,...d})=>d)(base(server)),net:{offline:true},
  storage:{__cache:copia(base({budget_config:VIEJO,[M]:{g1_s1:10},...cache}))},...o});
const abrirP=async a=>{await a.js(()=>openBudget());await a.esperar(1500);};
const cerrar=async a=>{await a.js(()=>{closeBudget();});await a.esperar(1000);};
const conectar=async a=>{await a.linea(true);await a.esperar(3000);};
const escritas=a=>a.js(()=>__state.writes.map(p=>p.replace('users/u1/data/','')).filter(p=>p.startsWith('budget')));
const toast=a=>a.js(()=>{const t=document.getElementById('share-toast');return t?t.textContent:'';});
const AVISO=/No se pudo guardar el presupuesto/;
const abierto=a=>a.js(()=>document.getElementById('budget-modal').style.display==='block');
const presup=a=>a.js(()=>budgetData.groups[0].subs[0].presup);
const servidor=async(a,esperado=NUEVO)=>{assert.deepStrictEqual(await a.doc('budget_config'),esperado);
  assert.deepStrictEqual(await a.doc('budget_config_backup'),{marca:'respaldo'});};
// editar tocando el monto, como en la app
const editar=(a,campo,v)=>a.js(async([campo,v])=>{const el=document.createElement('span');document.getElementById('budget-modal').appendChild(el);
  budgetEditSub(0,0,campo,el);const i=el.isConnected?null:document.activeElement;i.value=v;i.blur();},[campo,v]).then(()=>a.esperar(1500));

caso('19: copia vieja, abrir sin internet, cerrar y reconectar: no escribe ni avisa y relee',async abrir=>{
  const a=await abrir(sinRed());await abrirP(a);assert.strictEqual(await presup(a),1);
  await cerrar(a);assert.strictEqual(await abierto(a),false);
  await conectar(a);
  assert.deepStrictEqual(await escritas(a),[]);await servidor(a);assert.doesNotMatch(await toast(a),AVISO);
  assert.strictEqual(await presup(a),2,'no releyó');
  assert.strictEqual(await a.js(()=>budgetData.debts.length),2);
  await abrirP(a);await cerrar(a);assert.deepStrictEqual(await escritas(a),[]);
});
caso('19: con el presupuesto abierto, al reconectar se relee y ya se puede guardar',async abrir=>{
  const a=await abrir(sinRed());await abrirP(a);await conectar(a);
  assert.strictEqual(await presup(a),2);assert.strictEqual(await a.js(()=>_configFromCache),false);
  await editar(a,'presup','7');
  assert.strictEqual((await a.doc('budget_config')).groups[0].subs[0].presup,7);
});
for(const[nombre,accion]of[
  ['presupuestado',a=>editar(a,'presup','7')],
  ['ingreso',a=>a.js(()=>{budgetData.income.push({desc:'x',amt:1});saveBudgetData();})],
  ['categoría',a=>a.js(()=>{budgetData.groups.push({id:'g9',name:'N',subs:[]});saveBudgetData();})],
  ['deuda',a=>a.js(()=>{budgetData.debts.splice(0,1);saveBudgetConfig();})]])
caso(`19: copia vieja editando ${nombre}: avisa y nunca escribe encima`,async abrir=>{
  const a=await abrir(sinRed());await abrirP(a);await accion(a);await a.esperar(500);
  assert.match(await toast(a),AVISO);
  await a.esperar(3000);await conectar(a);assert.match(await toast(a),AVISO,'no avisó al reconectar');
  await cerrar(a);assert.strictEqual(await abierto(a),false);
  assert.deepStrictEqual(await escritas(a),[]);await servidor(a);
});
caso('19: copia vieja editando el real: se guarda ese campo y la configuración no',async abrir=>{
  const a=await abrir(sinRed({},{[M]:{g1_s1:50,otro:3}}));await abrirP(a);
  await editar(a,'actual','99');assert.doesNotMatch(await toast(a),AVISO);
  await cerrar(a);assert.strictEqual(await abierto(a),false,'el modal se quedó abierto');
  await conectar(a);
  assert.deepStrictEqual(await a.doc(M),{g1_s1:99,otro:3});await servidor(a);
  assert.deepStrictEqual(await escritas(a),[M]);
});
caso('19: cambiar un real y regresarlo antes de reconectar deja el último valor',async abrir=>{
  const a=await abrir(sinRed());await abrirP(a);
  await a.js(()=>{budgetData.groups[0].subs[0].actual=99;saveBudgetData();budgetData.groups[0].subs[0].actual=10;saveBudgetData();});
  await conectar(a);assert.strictEqual((await a.doc(M)).g1_s1,10);
});
caso('19: copia sin ids y montos antiguos: no migra nada y no escribe',async abrir=>{
  const viejo={income:[],groups:[{name:'Casa',subs:[{name:'Renta',presup:1,rubro:''}]}],debts:[{nombre:'Auto',tipo:'fijo',saldo:1}]};
  const a=await abrir(sinRed({budget_config:viejo,[M]:{'0_0':10}}));await abrirP(a);await cerrar(a);
  assert.deepStrictEqual(await escritas(a),[]);assert.doesNotMatch(await toast(a),AVISO);
  await abrirP(a);await editar(a,'actual','5');assert.match(await toast(a),AVISO,'un real sin id no tiene dónde guardarse');
  await cerrar(a);await conectar(a);assert.deepStrictEqual(await escritas(a),[]);await servidor(a);
});
caso('19: copia con ids y montos antiguos: no migra con datos viejos, sí al releer del servidor',async abrir=>{
  const a=await abrir(sinRed({[M]:{'0_0':10}},{[M]:{'0_0':60}}));await abrirP(a);await cerrar(a);
  assert.deepStrictEqual(await escritas(a),[]);
  await conectar(a);await abrirP(a);await cerrar(a);
  assert.deepStrictEqual(await a.doc(M),{'0_0':60,g1_s1:60});await servidor(a);
});
caso('19: no relee encima de un formulario abierto',async abrir=>{
  const a=await abrir(sinRed());await abrirP(a);await a.js(()=>budgetAddDebt());await conectar(a);
  assert.strictEqual(await presup(a),1);
  await a.js(()=>document.getElementById('debt-modal').remove());await a.esperar(2500);
  assert.strictEqual(await presup(a),2);
});
caso('19: copia igual al servidor: confirma y puede guardar',async abrir=>{
  const a=await abrir(sinRed({budget_config:NUEVO,[M]:{g1_s1:50}}));await abrirP(a);await conectar(a);
  assert.strictEqual(await a.js(()=>_configFromCache),false);
  await editar(a,'presup','7');assert.strictEqual((await a.doc('budget_config')).groups[0].subs[0].presup,7);
});
caso('19: con internet normal: cerrar sin cambios no escribe; editar guarda y respalda',async abrir=>{
  const a=await abrir({docs:base()});await abrirP(a);await cerrar(a);
  assert.deepStrictEqual(await escritas(a),[]);assert.doesNotMatch(await toast(a),AVISO);
  await abrirP(a);await editar(a,'presup','7');await cerrar(a);
  assert.deepStrictEqual(await escritas(a),['budget_config_backup','budget_config']);
  assert.deepStrictEqual(await a.doc('budget_config_backup').then(d=>d.groups),NUEVO.groups);
});
caso('19: con internet, ids y montos antiguos siguen migrando',async abrir=>{
  const viejo={income:[],groups:[{name:'Casa',subs:[{name:'Renta',presup:1,rubro:''}]}],debts:[]};
  const a=await abrir({docs:base({budget_config:viejo,[M]:{'0_0':60}})});await abrirP(a);
  const c=await a.doc('budget_config'),k=c.groups[0].id+'_'+c.groups[0].subs[0].id;
  assert.ok(c.groups[0].id&&c.groups[0].subs[0].id);await cerrar(a);
  assert.strictEqual((await a.doc(M))[k],60);
});
caso('19: cambio de mes y usuario nuevo sin presupuesto: navegar y cerrar no escribe',async abrir=>{
  const d=base();delete d.budget_config;delete d.budget_config_backup;delete d[M];
  const a=await abrir({docs:d});await abrirP(a);
  await a.js(()=>budgetPrevMonth());await a.esperar(1500);await a.js(()=>budgetNextMonth());await a.esperar(1500);await cerrar(a);
  assert.deepStrictEqual(await escritas(a),[]);
  await abrirP(a);await a.js(()=>{budgetData.income.push({desc:'x',amt:1});saveBudgetData();});await a.esperar(1000);
  assert.strictEqual((await a.doc('budget_config')).income.length,1);
});
