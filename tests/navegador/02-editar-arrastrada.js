const {caso,assert,semana,anterior}=require('../apoyo/casos');
const docs=()=>({[anterior]:{tasks:[{id:'c',text:'vieja',addedOnDay:2}]},[semana]:{tasks:[]},
  pending_tasks:{tasks:[{id:'c',text:'vieja',addedDate:'2026-12-09'}]}});
const texto=a=>a.page.locator('.task-item[data-task-id="c"] .tt').innerText();
const ir=async(a,m,d)=>{await a.js(([m,d])=>calGoTo(2026,m,d),[m,d]);await a.esperar();};
caso('2: editar una tarea arrastrada de otra semana se guarda',async abrir=>{
  const a=await abrir({docs:docs()});
  await a.page.locator('.task-item[data-task-id="c"] .tt').fill('editada');await a.page.locator('#task-in').click();await a.esperar();
  const p=await a.doc('pending_tasks');
  assert.strictEqual({...p.tasks.find(t=>t.id==='c'),...(p.byId||{}).c}.text,'editada','no quedó guardada');
  await ir(a,11,16);assert.strictEqual(await texto(a),'editada');
  await ir(a,11,9);assert.strictEqual(await texto(a),'editada','la semana original muestra el texto viejo');
});
