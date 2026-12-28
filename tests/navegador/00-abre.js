const {caso,assert,semana}=require('../apoyo/casos');

caso('0: la app abre y muestra los datos',async abrir=>{
  const a=await abrir({docs:{[semana]:{tasks:[{id:'t1',text:'hola',addedOnDay:1}]}}});
  assert.strictEqual(await a.page.locator('#task-list .tt').first().innerText(),'hola');
  await a.page.locator('#task-in').fill('nueva');await a.page.locator('#task-in').press('Enter');await a.esperar();
  assert.strictEqual((await a.doc(semana)).tasks.length,2);
});
