const {caso,assert}=require('../apoyo/casos');
const dia=a=>a.page.locator('#active-date').innerText();
const semanaDoc=(a,k)=>a.doc(k);
const manana=async(a,fecha)=>{await a.page.clock.setSystemTime(new Date(fecha+'-06:00'));
  await a.js(()=>document.dispatchEvent(new Event('visibilitychange')));await a.esperar(3000);};
caso('10: al día siguiente la app pasa a hoy sin perder lo que escribo',async abrir=>{
  const a=await abrir();
  await a.page.locator('#task-in').fill('a medias');await a.page.locator('#gasto-desc').fill('café');await a.page.locator('#gasto-monto').fill('45');
  await a.page.locator('#sh-cat0-in').fill('leche');await a.page.locator('#task-in').focus();
  await manana(a,'2026-12-16T08:00:00');
  assert.match(await dia(a),/16/);
  for(const[s,v]of[['#task-in','a medias'],['#gasto-desc','café'],['#gasto-monto','45'],['#sh-cat0-in','leche']])
    assert.strictEqual(await a.page.locator(s).inputValue(),v,s);
  await a.page.locator('#task-in').press('Enter');await a.esperar();
  assert.strictEqual((await a.doc('week_2026-12-14')).tasks[0].addedOnDay,2);
});
caso('10: al cambiar de semana carga la semana nueva y conserva lo escrito',async abrir=>{
  const a=await abrir({docs:{'week_2026-12-21':{tasks:[{id:'n',text:'lunes nuevo',addedOnDay:0}]}}});
  await a.page.locator('#task-in').fill('a medias');await a.page.locator('#gasto-desc').fill('café');
  await manana(a,'2026-12-21T08:00:00');
  assert.match(await dia(a),/21/);
  assert.strictEqual(await a.page.locator('#task-list .tt').first().innerText(),'lunes nuevo');
  assert.strictEqual(await a.page.locator('#task-in').inputValue(),'a medias');
  assert.strictEqual(await a.page.locator('#gasto-desc').inputValue(),'café');
});
caso('10: si estoy editando un renglón, se actualiza al terminar y no se pierde',async abrir=>{
  const a=await abrir({docs:{'week_2026-12-14':{tasks:[{id:'t',text:'uno',addedOnDay:1}]}}});
  await a.js(()=>{const e=document.querySelector('#task-list .tt');e.focus();e.textContent='uno corregido';});
  await manana(a,'2026-12-16T08:00:00');
  assert.strictEqual(await a.page.locator('#task-list .tt').innerText(),'uno corregido');
  await a.js(()=>document.activeElement.blur());await a.esperar(3000);
  assert.match(await dia(a),/16/);
  assert.strictEqual((await a.doc('week_2026-12-14')).tasks[0].text,'uno corregido');
});
caso('10: si estaba viendo otro día, no me mueve',async abrir=>{
  const a=await abrir();await a.js(()=>calGoTo(2026,11,7));await a.esperar();
  await manana(a,'2026-12-16T08:00:00');assert.match(await dia(a),/\b7\b/);
});
caso('10: el workout y los hábitos de ayer no pasan al día nuevo',async abrir=>{
  const a=await abrir({cfg:{workouts:['Gym','Yoga']},docs:{'week_2026-12-14':{workout:{1:{wo1:'Gym',wo2:'',ha1:'',ha2:''}}}}});
  await manana(a,'2026-12-16T08:00:00');
  assert.deepStrictEqual(await a.js(()=>[document.getElementById('wo1').value,document.getElementById('wo1_ss_ss')?.value||'']),['','']);
});
