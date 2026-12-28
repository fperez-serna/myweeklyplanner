const {caso,assert,semana}=require('../apoyo/casos');
const docs=()=>({budget_config:{income:[],groups:[],debts:[{id:'c',nombre:'Azul',tipo:'tarjeta',saldo:1000,fechaCorte:1,fechaPago:''}]},
  [semana]:{gastos:{1:[{desc:'súper',cat:'Casa',monto:200,pagoCon:'Azul'},{desc:'pago',cat:'💳 Pago de crédito',monto:300,pagoCon:'Azul'}]}}});
const renombrar=async(a,n)=>{await a.js(()=>budgetEditDebt(0));await a.esperar(300);await a.page.locator('#d-nombre').fill(n);
  await a.js(()=>budgetSaveDebt(0));await a.esperar();};
const estado=a=>a.js(()=>({saldo:debtBalance(budgetData.debts[0]),pagos:debtPayments[budgetData.debts[0].nombre]||0,abonoPrestamos:loanPaymentsTotal(),periodo:cardPeriodSums[budgetData.debts[0].nombre]||0}));
caso('11: al renombrar una tarjeta sus pagos siguen ligados a ella',async abrir=>{
  const a=await abrir({docs:docs()});await a.js(()=>openBudget());await a.esperar();
  const antes=await estado(a),total=await a.page.locator('#gastos-total').innerText();
  assert.strictEqual(antes.saldo,700);
  await renombrar(a,'Oro');
  assert.deepStrictEqual(await estado(a),antes);
  await a.js(()=>renderGastos(dayIdx()));
  assert.strictEqual(await a.page.locator('#gastos-total').innerText(),total);
  assert.strictEqual(total,'$200');
  await renombrar(a,'Platino');assert.deepStrictEqual(await estado(a),antes,'segundo cambio');
  assert.deepStrictEqual((await a.doc('budget_config')).debts[0].nombresAnteriores,['Azul','Oro']);
});
