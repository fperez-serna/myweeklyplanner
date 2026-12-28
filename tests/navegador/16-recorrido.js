const {caso,assert}=require('../apoyo/casos');
caso('16: el recorrido llega a la pantalla final con el recorrido del presupuesto',async abrir=>{
  const a=await abrir({cfg:{features:{quotes:true,gcal:false,weather:false,gastos:true,quickGasto:true}}});
  // como entra quien tiene activo el gasto rápido: sin recorrido hecho
  await a.js(()=>{localStorage.removeItem('wp_tour_done');localStorage.removeItem('wp_never_quick_gasto');});
  await a.abrirDeNuevo(6000);
  const completa=a.page.locator('#qg-full-btn');
  if(await completa.isVisible()&&!await a.page.locator('#tour-overlay').isVisible()){await completa.dispatchEvent('click');await a.esperar(3000);}
  const titulos=[];
  for(let i=0;i<12;i++){
    const visible=await a.page.locator('#tour-overlay').isVisible();
    if(!visible)break;
    titulos.push(await a.page.locator('#tour-title').innerText());
    const sig=a.page.locator('#tour-footer button',{hasText:'Siguiente'});
    if(!await sig.count())break;
    await sig.dispatchEvent('click');await a.esperar(1000);
  }
  console.log('     ',a.vista,titulos.join(' > '));
  assert.strictEqual(titulos.at(-1),'¡Ya conoces el app!','pasos vistos: '+titulos.length);
  const b=a.page.locator('#tour-footer button',{hasText:'Tour del presupuesto'});
  assert.ok(await b.isVisible());
  const r=await b.boundingBox(),v=a.page.viewportSize();assert.ok(r.y>=0&&r.y+r.height<=v.height,'el botón queda fuera de la pantalla');
  await b.dispatchEvent('click');await a.esperar(3000);
  assert.strictEqual(await a.page.locator('#tour-title').innerText(),'Ingresos mensuales');
});
caso('16: el gasto rápido no queda tapado por el recorrido',async abrir=>{
  const a=await abrir({cfg:{features:{quotes:true,gcal:false,weather:false,gastos:true,quickGasto:true}}});
  await a.js(()=>{localStorage.removeItem('wp_tour_done');localStorage.removeItem('wp_never_quick_gasto');});
  await a.abrirDeNuevo(6000);
  if(a.vista==='celular'){assert.ok(await a.page.locator('#qg-full-btn').isVisible());assert.ok(!await a.page.locator('#tour-overlay').isVisible());}
});
