const {caso,assert}=require('../apoyo/casos');
const cfg={income:[],debts:[],groups:[{id:'g',name:'Hogar',subs:[{id:'a',name:'Super',presup:100,rubro:''},{id:'b',name:'Luz',presup:100,rubro:''}]}]};
const K='budget_actual_2026_12';
const abrirPres=async(abrir,actual)=>{const a=await abrir({docs:{budget_config:cfg,[K]:actual}});await a.js(()=>openBudget());await a.esperar();return a;};
const bot=async(a,k,n)=>{const d=await a.doc(K);d[k]=(d[k]||0)+n;await a.poner(K,d);};
const editar=(a,si,v)=>a.js(async([si,v])=>{budgetEditSub(0,si,'actual',document.createElement('div').appendChild(document.createElement('span')));
  },[si,v]);
const escribir=async(a,si,v)=>{await a.js(([si,v])=>{const h=document.createElement('div');const s=document.createElement('span');h.appendChild(s);document.body.appendChild(h);
  budgetEditSub(0,si,'actual',s);const i=h.querySelector('input');i.value=v;i.blur();},[si,v]);await a.esperar();};
caso('5: cerrar el presupuesto sin cambiar montos no pisa lo que sumó el bot',async abrir=>{
  const a=await abrirPres(abrir,{g_a:10,g_b:20});await bot(a,'g_a',50);
  await a.js(()=>closeBudget());await a.esperar();
  assert.deepStrictEqual(await a.doc(K),{g_a:60,g_b:20});
});
caso('5: cambiar un monto guarda solo ese',async abrir=>{
  const a=await abrirPres(abrir,{g_a:10,g_b:20});await bot(a,'g_a',50);
  await escribir(a,1,'99');
  assert.deepStrictEqual(await a.doc(K),{g_a:60,g_b:99});
  await bot(a,'g_b',1);await a.js(()=>closeBudget());await a.esperar();
  assert.deepStrictEqual(await a.doc(K),{g_a:60,g_b:100});
});
caso('5: el primer gasto del bot en un mes sin montos tampoco se pisa',async abrir=>{
  const a=await abrir({docs:{budget_config:cfg}});await a.js(()=>openBudget());await a.esperar();
  await a.poner(K,{g_a:70});await escribir(a,1,'5');
  assert.deepStrictEqual(await a.doc(K),{g_a:70,g_b:5});
});
caso('5: un mes con el formato antiguo conserva sus montos',async abrir=>{
  const a=await abrirPres(abrir,{'0_0':30,'0_1':40});await escribir(a,1,'45');
  const d=await a.doc(K);assert.strictEqual(d.g_a,30);assert.strictEqual(d.g_b,45);
});
