const {caso,assert}=require('../apoyo/casos');
const it=t=>[{id:t,text:t,done:false}];
caso('4: borrar el nombre de una categoría de compras regresa el anterior',async abrir=>{
  const a=await abrir({docs:{shopping:{cats:{cat0:it('pan'),cat1:it('aspirina'),cat2:it('papel')}}}});
  await a.js(()=>openSettings());await a.esperar();
  const antes=await a.doc('shopping');
  const chip=a.page.locator('#shop-chips .chip-item span[contenteditable]');
  await a.js(()=>{const s=document.querySelector('#shop-chips .chip-item span[contenteditable]');s.focus();s.textContent='';s.blur();});
  await a.esperar();
  assert.deepStrictEqual((await a.doc('config')).cfg.shopCats,['Mercado','Farmacia','Oficina']);
  assert.deepStrictEqual(await chip.allTextContents(),['Mercado','Farmacia','Oficina']);
  assert.deepStrictEqual(await a.doc('shopping'),antes);
  assert.deepStrictEqual(await a.js(()=>setupCfg.shopCats),['Mercado','Farmacia','Oficina']);
});
