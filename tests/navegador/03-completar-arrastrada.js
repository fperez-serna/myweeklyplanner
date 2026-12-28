const {caso,assert,semana,anterior}=require('../apoyo/casos');
const docs=()=>({[anterior]:{tasks:[{id:'c',text:'vieja',addedOnDay:2}]},[semana]:{tasks:[]},
  pending_tasks:{tasks:[{id:'c',text:'vieja',addedDate:'2026-12-09'}]}});
const cb=a=>a.page.locator('.task-item[data-task-id="c"] .cb');
const hecha=async a=>(await cb(a).getAttribute('class')).includes('done');
const ir=async(a,d)=>{await a.js(d=>calGoTo(2026,11,d),d);await a.esperar();};
caso('3: completar una tarea arrastrada la deja hecha también en su semana original',async abrir=>{
  const a=await abrir({docs:docs()});
  await cb(a).click();await a.esperar();
  await ir(a,9);assert.ok(await hecha(a),'sigue pendiente en su semana original');
  await ir(a,11);assert.ok(await hecha(a));
});
caso('3: desmarcarla en la semana original la vuelve pendiente en las dos',async abrir=>{
  const a=await abrir({docs:docs()});
  await cb(a).click();await a.esperar();await ir(a,9);
  await cb(a).click();await a.esperar();
  assert.ok(!await hecha(a),'no se desmarcó');
  await ir(a,15);assert.ok(!await hecha(a),'en la semana actual no volvió a pendiente');
});
caso('3: una ya completada antes del arreglo también se ve hecha',async abrir=>{
  const d=docs();d.pending_tasks.tasks[0]={...d.pending_tasks.tasks[0],done:true,doneDate:'2026-12-15'};
  const a=await abrir({docs:d});await ir(a,9);assert.ok(await hecha(a));
});
