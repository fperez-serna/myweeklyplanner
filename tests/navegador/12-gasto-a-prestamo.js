const {caso,assert,semana}=require('../apoyo/casos');
const docs=()=>({budget_config:{income:[],groups:[],debts:[{id:'l',nombre:'Auto',tipo:'fijo',saldo:1000,fechaPago:''},{id:'c',nombre:'Azul',tipo:'tarjeta',saldo:500,fechaPago:''}]},
  [semana]:{gastos:{1:[{desc:'mensualidad',cat:'Casa',monto:100,pagoCon:'Débito'}]}}});
const fila=a=>a.page.locator('#gastos-body tr').first();
const cambiar=async(a,cat)=>{await fila(a).locator('td').nth(1).locator('span').click();await fila(a).locator('select').selectOption(cat);await a.esperar(300);};
const estado=async a=>({g:(await a.doc(semana)).gastos[1][0],l:((await a.doc('loan_payments'))||{})[semana]||{},saldo:await a.js(()=>debtBalance(budgetData.debts[0]))});
const original={desc:'mensualidad',cat:'Casa',monto:100,pagoCon:'Débito'};
caso('12: cambiar a pago de un préstamo baja el saldo, y regresar lo revierte',async abrir=>{
  const a=await abrir({docs:docs()});
  await cambiar(a,'💳 Pago de crédito');
  assert.strictEqual(await fila(a).locator('select').count(),1,'no deja elegir el préstamo');
  await fila(a).locator('select').selectOption('Auto');await a.esperar();
  assert.deepStrictEqual(await estado(a),{g:{...original,cat:'💳 Pago de crédito',pagoCon:'Auto',cuentaOrigen:'Débito',prestamoId:'l'},l:{l:100},saldo:900});
  await cambiar(a,'Casa');await a.esperar();
  assert.deepStrictEqual(await estado(a),{g:original,l:{},saldo:1000});
});
caso('12: si no elijo préstamo, el gasto se queda como estaba',async abrir=>{
  const a=await abrir({docs:docs()});
  await cambiar(a,'💳 Pago de crédito');await a.page.locator('#task-in').click();await a.esperar();
  assert.deepStrictEqual((await a.doc(semana)).gastos[1][0],original);
});
