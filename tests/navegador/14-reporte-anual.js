const {caso,assert}=require('../apoyo/casos');
const cfg={income:[{id:'i',desc:'Nómina',amt:10000},{id:'j',desc:'Renta',amt:2000}],debts:[],groups:[{id:'g',name:'Hogar',subs:[
  {id:'a',name:'Super',presup:0,rubro:'Casa'},{id:'b',name:'Gas',presup:0,rubro:'Gasolina'},{id:'c',name:'Varios',presup:0,rubro:''}]}]};
const semanas=(dia,g)=>({gastos:{[dia]:g}});
const docs={budget_config:cfg,
  // octubre: solo del día
  'week_2026-10-05':semanas(0,[{desc:'x',cat:'Casa',monto:100,pagoCon:'Efectivo'}]),
  // noviembre: solo capturado a mano (una clave de partida borrada no cuenta)
  budget_actual_2026_11:{g_b:700,g_borrada:999},
  // diciembre: los dos; Casa: día 300, a mano 500 (es lo mismo). Gasolina: día 900, a mano 400. Sin rubro: 50
  'week_2026-12-07':semanas(0,[{desc:'y',cat:'Casa',monto:300,pagoCon:'Efectivo'},{desc:'z',cat:'Gasolina',monto:900,pagoCon:'Efectivo'}]),
  budget_actual_2026_12:{g_a:500,g_b:400,g_c:50}};
const pdfDe=async abrir=>{const a=await abrir({docs});
  await a.js(()=>{window.__pdf=[];window.jspdf={jsPDF:function(){const p=new Proxy({internal:{pageSize:{getWidth:()=>210}}},
    {get:(o,k)=>k in o?o[k]:k==='text'?(t=>__pdf.push(String(t))):()=>{}});return p;}};openBudget();});
  await a.esperar();await a.js(()=>generateAnnualReport());await a.esperar();
  const t=await a.js(()=>__pdf);return{t,despues:(x,n=1)=>t[t.indexOf(x)+n]};};
caso('14: el reporte anual incluye los ingresos mensuales',async abrir=>{
  const p=await pdfDe(abrir);
  assert.strictEqual(p.despues('Nómina'),'$30,000');assert.strictEqual(p.despues('Nómina',2),'$10,000');
  assert.strictEqual(p.despues('INGRESOS TOTALES'),'$36,000');
});
caso('15: el reporte anual incluye los montos capturados a mano sin contar dos veces',async abrir=>{
  const p=await pdfDe(abrir);
  assert.strictEqual(p.despues('Casa'),'$600');       // oct 100 + dic max(300,500)
  assert.strictEqual(p.despues('Gasolina'),'$1,600'); // nov 700 + dic max(900,400)
  assert.strictEqual(p.despues('Sin clasificar'),'$50');
  assert.strictEqual(p.despues('GASTOS TOTALES'),'$2,250');
});
