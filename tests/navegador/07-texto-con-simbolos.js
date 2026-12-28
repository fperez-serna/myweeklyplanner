const {caso,assert,semana}=require('../apoyo/casos');
const M=k=>`<u>${k}</u> & "x"`;
const docs=()=>({
  [semana]:{tasks:[{id:'a',text:M('tarea'),addedOnDay:1}],focus:{1:{1:M('enfoque')}},events:{1:[{time:'9:00 AM',title:M('evento')}]},
    workout:{1:{wo1:M('wo1'),wo2:M('wo2'),ha1:M('ha1'),ha2:M('ha2')}},
    gastos:{1:[{desc:M('gasto'),cat:M('gcat'),monto:5,pagoCon:M('tarjeta'),cuentaOrigen:M('cuenta')}]}},
  shopping:{cats:{cat0:[{id:'s',text:M('compra'),done:false}]}},
  budget_config:{income:[{id:'i',desc:M('ingreso'),amt:1}],groups:[{id:'g',name:M('grupo'),subs:[{id:'s',name:M('partida'),presup:10,rubro:M('rubro')}]}],
    debts:[{id:'d',nombre:M('tarjeta'),tipo:'tarjeta',saldo:100,fechaPago:M('fecha')},{id:'l',nombre:M('prestamo'),tipo:'prestamo',saldo:100}]},
  annual_data:{income:[{id:'x',name:M('anualing'),amt:12,month:'Enero'}],expenses:[{id:'y',name:M('anualgas'),amt:12,month:'Enero'}]},
  menu_semana:{menu:'Martes: '+M('menu')},
  semana_perfecta:{semana:'x',metaAncla:{nombre:M('ancla')},metasSecundarias:[{nombre:M('meta2')}],metasSemilla:[{nombre:M('semilla')}],intencionSemanal:M('intencion')},
});
const cfg={workouts:[M('cfgwo')],habitos:[M('cfgha')],shopCats:[M('lista'),'Farmacia'],gastoCats:[M('gcat'),'💳 Pago de crédito']};
// elementos <u> que aparecen = texto mío interpretado como código
const interpretados=a=>a.js(()=>[...new Set([...document.querySelectorAll('u')].map(u=>u.textContent))]);
const enHTML=(a,k)=>a.js(k=>document.body.innerHTML.includes('&lt;u&gt;'+k+'&lt;/u&gt;'),k);
async function comprobar(a,donde,claves){
  assert.deepStrictEqual(await interpretados(a),[],'interpretado como código en '+donde);
  for(const k of claves)assert.ok(await enHTML(a,k),donde+': no se ve tal cual '+k);
}
caso('7: el texto con < > se ve tal cual en el día, la semana y compras',async abrir=>{
  const a=await abrir({docs:docs(),cfg});
  await comprobar(a,'principal',['tarea','enfoque','evento','wo1','wo2','ha1','ha2','gasto','gcat','tarjeta','cuenta','compra','lista','cfgwo','cfgha']);
  assert.strictEqual(await a.page.locator('#task-list .tt').first().innerText(),M('tarea'));
  await a.page.locator('#task-in').fill(M('nueva'));await a.page.locator('#task-in').press('Enter');await a.esperar();
  await comprobar(a,'tarea nueva',['nueva']);
  assert.ok((await a.doc(semana)).tasks.some(t=>t.text===M('nueva')),'se guardó distinto');
});
caso('7: el texto con < > se ve tal cual en presupuesto, ajustes, reporte y asistente',async abrir=>{
  const a=await abrir({docs:docs(),cfg});
  await a.js(()=>openBudget());await a.esperar();
  await comprobar(a,'presupuesto',['ingreso','grupo','partida','rubro','tarjeta','prestamo','fecha','anualing','anualgas']);
  await a.js(()=>debtOpenEdit?0:0).catch(()=>{});
  await a.js(()=>closeBudget());await a.esperar();
  await a.js(()=>openSettings());await a.esperar();
  await comprobar(a,'ajustes',['lista','cfgwo','cfgha','gcat']);
  await a.js(()=>openReport());await a.esperar(4000);
  await comprobar(a,'reporte',['gcat']);
  await a.js(async()=>{await renderMenuDia();await renderSemanaPerfecta();});await a.esperar();
  await comprobar(a,'asistente',['menu','ancla','meta2','semilla','intencion']);
});
