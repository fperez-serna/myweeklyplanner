const {caso,assert}=require('../apoyo/casos');
caso('9: guardar Ajustes no cambia el idioma',async abrir=>{
  const a=await abrir({cfg:{lang:'en'}});
  await a.js(()=>openSettings());await a.esperar();
  assert.strictEqual(await a.page.locator('.lang-opt.active').getAttribute('data-lang'),'en','no marca el idioma actual');
  await a.js(()=>saveSetup());await a.esperar();
  assert.strictEqual((await a.doc('config')).cfg.lang,'en');
});
caso('9: cambiar a español en Ajustes sigue funcionando',async abrir=>{
  const a=await abrir({cfg:{lang:'en'}});
  await a.js(()=>openSettings());await a.page.locator('.lang-opt[data-lang="es"]').click();
  await a.js(()=>saveSetup());await a.esperar();
  assert.strictEqual((await a.doc('config')).cfg.lang,'es');
});
