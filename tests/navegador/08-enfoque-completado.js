const {caso,assert,semana}=require('../apoyo/casos');
const hecho=a=>a.page.locator('.fbub[data-n="1"]').evaluate(e=>e.classList.contains('tachado'));
const nuevo=async a=>{await a.page.locator('#fi1').fill('otro');await a.page.locator('#fi1').press('Enter');await a.esperar();};
caso('8: borrar un enfoque completado y escribir otro lo muestra pendiente',async abrir=>{
  const a=await abrir({docs:{[semana]:{focus:{1:{1:'primero'}},focusDone:{'1_1':true}}}});
  assert.ok(await hecho(a));
  await a.page.locator('.fbub[data-n="1"] span').last().click();await a.esperar();
  await nuevo(a);assert.ok(!await hecho(a),'salió completado');
  assert.deepStrictEqual((await a.doc(semana)).focusDone,{});
});
caso('8: un hueco vacío que ya traía la marca tampoco sale completado',async abrir=>{
  const a=await abrir({docs:{[semana]:{focus:{1:{1:''}},focusDone:{'1_1':true}}}});
  await nuevo(a);assert.ok(!await hecho(a),'salió completado');
});
