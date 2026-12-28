const {caso,assert,semana}=require('../apoyo/casos');
const actuales={[semana]:{tasks:[{id:'n',text:'nueva',addedOnDay:1}]},shopping:{cats:{cat0:[{id:'s',text:'hoy',done:false}]}},
  annual_data:{income:[],expenses:[{id:'e',name:'Seguro',amount:900}]},loan_payments:{[semana]:{d1:100},'week_2026-12-21':{d1:7}}};
const viejo={[semana]:{tasks:[{id:'v',text:'vieja',addedOnDay:1}]},shopping:{cats:{cat0:[{id:'s0',text:'antes',done:false}]}},
  annual_data:{income:[],expenses:[]},loan_payments:{[semana]:{d1:50}}};
const R='backups/daily/2026-12-10';
const lista=a=>a.js(()=>[...__store.keys()].filter(k=>k.includes('/backups/daily/')));
const restaurar=async a=>{await a.js(()=>restoreFromBackup('2026-12-10'));await a.esperar(300);};
const conRespaldo=async abrir=>{const a=await abrir({docs:actuales});await a.poner(R,{date:'2026-12-10',ts:1,docs:viejo});return a;};
caso('6: antes de restaurar se guarda una copia con los datos actuales',async abrir=>{
  const a=await conRespaldo(abrir);await restaurar(a);
  const k=(await lista(a)).find(k=>k.includes('pre_restore'));assert.ok(k,'no hay copia previa');
  const docs=await a.js(k=>__store.get(k).docs,k);
  for(const d of Object.keys(actuales))assert.deepStrictEqual(docs[d],actuales[d],'falta '+d);
});
caso('6: el respaldo incluye y restaura gastos anuales y abonos a préstamos',async abrir=>{
  const a=await abrir({docs:actuales});
  await a.js(()=>forceBackupNow());
  const docs=await a.js(()=>__store.get('users/u1/data/backups/daily/2026-12-15').docs);
  assert.deepStrictEqual(docs.annual_data,actuales.annual_data);assert.deepStrictEqual(docs.loan_payments,actuales.loan_payments);
  await a.poner(R,{date:'2026-12-10',ts:1,docs:viejo});await restaurar(a);
  assert.deepStrictEqual(await a.doc('annual_data'),viejo.annual_data);
  const l=await a.doc('loan_payments');
  assert.strictEqual(l['week_2026-12-21'].d1,7,'se perdió una semana que no venía en el respaldo');
  assert.ok(!l[semana]||l[semana].d1!==100,'no se restauraron los abonos');
});
caso('6: si no se puede leer algo, no se restaura nada',async abrir=>{
  const a=await conRespaldo(abrir);
  await a.js(()=>{__state.fail=['/shopping'];});await restaurar(a);
  for(const d of Object.keys(actuales))assert.deepStrictEqual(await a.doc(d),actuales[d],'cambió '+d);
});
caso('6: si no se puede leer algo, no se guarda un respaldo incompleto',async abrir=>{
  const a=await abrir({docs:actuales});
  await a.js(()=>{delete __store.delete('users/u1/data/backups/daily/2026-12-15');__state.fail=['/shopping'];openBackupsUI();});
  await a.esperar(100);await a.js(()=>forceBackupNow());
  assert.deepStrictEqual(await lista(a),[]);
  assert.strictEqual((await a.page.locator('#force-backup-btn').innerText()).trim(),'Hacer respaldo ahora');
});
