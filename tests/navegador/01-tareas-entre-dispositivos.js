const {caso,assert,semana}=require('../apoyo/casos');
// lectura efectiva del documento: la lista, con los cambios por tarea encima
const leer=d=>{const m=new Map((d.tasks||[]).map(t=>[t.id,{...t}]));
  for(const[id,p]of Object.entries(d.byId||{}))m.set(id,{...(m.get(id)||{}),...p});
  return new Map([...m].filter(([,t])=>t.text).map(([id,t])=>[id,Object.fromEntries(Object.entries(t).filter(([,v])=>v!==null))]));};
const P=(id,text,x)=>({id,text,addedDate:'2026-12-15',...x});
const base={[semana]:{tasks:[{id:'a',text:'uno',addedOnDay:1},{id:'b',text:'dos',addedOnDay:1}]},pending_tasks:{tasks:[P('a','uno'),P('b','dos')]}};
const fila=(a,id)=>a.page.locator(`.task-item[data-task-id="${id}"]`);
// lo que hace "el otro dispositivo" (app anterior o esta): agrega x y cambia a
const otro=async a=>{const d=await a.doc('pending_tasks');
  d.tasks=[...d.tasks.filter(t=>t.id!=='x'),P('x','del otro')];await a.poner('pending_tasks',d);};

caso('1: agregar aquí no borra la tarea del otro dispositivo',async abrir=>{
  const a=await abrir({docs:base});await otro(a);
  await a.page.locator('#task-in').fill('aquí');await a.page.locator('#task-in').press('Enter');await a.esperar();
  const t=[...leer(await a.doc('pending_tasks')).values()].map(t=>t.text).sort();
  assert.deepStrictEqual(t,['aquí','del otro','dos','uno']);
});
for(const[nombre,accion,comprobar]of[
  ['completar',a=>fila(a,'a').locator('.cb').click(),t=>assert.strictEqual(t.get('a').done,true)],
  ['editar',async a=>{await fila(a,'a').locator('.tt').fill('uno editado');await a.page.locator('#task-in').click();},t=>assert.strictEqual(t.get('a').text,'uno editado')],
  ['borrar',a=>fila(a,'a').locator('.dx').click(),t=>assert.ok(t.get('a').deletedDate)]])
caso(`1: ${nombre} aquí conserva lo que cambió el otro dispositivo`,async abrir=>{
  const a=await abrir({docs:base});
  // el otro agrega x y modifica la tarea b
  const d=await a.doc('pending_tasks');d.tasks=[P('a','uno'),P('b','dos',{done:true,doneDate:'2026-12-15'}),P('x','del otro')];await a.poner('pending_tasks',d);
  await accion(a);await a.esperar();
  const t=leer(await a.doc('pending_tasks'));comprobar(t);
  assert.ok(t.has('x'),'se perdió la del otro');assert.strictEqual(t.get('b').done,true,'se perdió lo completado en el otro');
});
caso('1: dos aparatos con esta versión, cambios distintos sobre la misma tarea',async abrir=>{
  const a=await abrir({docs:base});
  await fila(a,'a').locator('.cb').click();await a.esperar(); // aquí: completa
  const d=await a.doc('pending_tasks');d.byId={...d.byId,a:{...((d.byId||{}).a),text:'texto del otro'}};await a.poner('pending_tasks',d);
  await fila(a,'b').locator('.dx').click();await a.esperar(); // aquí: borra otra
  const t=leer(await a.doc('pending_tasks'));
  assert.strictEqual(t.get('a').done,true);assert.strictEqual(t.get('a').text,'texto del otro');assert.ok(t.get('b').deletedDate);
});
