const test=require('node:test'),assert=require('assert');
const {load}=require('../apoyo/app-jsdom');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'..','..'); // la raíz del repositorio
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const group=()=>({id:'g1',name:'Casa',subs:[{id:'s1',name:'Renta',presup:8000,rubro:'Casa'}]});
const card=extra=>({id:'d1',nombre:'Visa',tipo:'tarjeta',saldo:5000,totalOriginal:20000,tasa:3,fechaPago:'día 15',...extra});
const real=()=>({income:[{desc:'Nómina',amt:30000}],groups:[group()],debts:[card({fechaCorte:20})]});
const open=async(a,y=2026,m=11)=>{a.run(`budgetYear=${y};budgetMonth=${m};`);await a.run('loadBudgetData()');};
const card1=a=>a.w.document.querySelector('.debt-card-balance span').textContent.replace(/\D/g,'');

test('1: si la carga falla no se guarda nada',async()=>{
  const a=load(ROOT);a.put('budget_config',real());a.put('budget_config_backup',real());
  a.fake.state.failGet=p=>p.endsWith('/budget_config');
  await open(a);await a.run('closeBudget()');await a.run(`budgetData.income.push({desc:'x',amt:1});saveBudgetData()`);
  assert.deepStrictEqual(a.get('budget_config'),real());assert.deepStrictEqual(a.get('budget_config_backup'),real());
  assert.deepStrictEqual(a.fake.state.log,[]);
});
test('1: fallan los montos del mes, o se cierra a media carga',async()=>{
  const a=load(ROOT);a.put('budget_config',real());a.put('budget_actual_2026_12',{g1_s1:700});
  a.fake.state.failGet=p=>p.includes('budget_actual');
  await open(a);await a.run('closeBudget()');
  assert.deepStrictEqual(a.get('budget_actual_2026_12'),{g1_s1:700});
  a.fake.state.failGet=null;a.fake.state.delay=()=>sleep(30);
  const p=open(a);await sleep(5);await a.run('closeBudget()');await p;
  assert.deepStrictEqual(a.get('budget_actual_2026_12'),{g1_s1:700});assert.deepStrictEqual(a.get('budget_config'),real());
});
test('1: un presupuesto vacío no reemplaza el respaldo',async()=>{
  const a=load(ROOT);a.put('budget_config',{income:[],groups:[],debts:[]});a.put('budget_config_backup',real());
  await open(a);await a.run('saveBudgetData()');
  assert.deepStrictEqual(a.get('budget_config_backup'),real());
});
test('2: guardar, ensureIds y editar conservan los campos',async()=>{
  const extra={fechaCorte:20,saldoCerradoConPagos:100,cicloUltimoCierre:'2026-12-01',tasaTipo:'apr',tasaAnual:36,meses:12,otroCampo:'x'};
  const a=load(ROOT);a.put('budget_config',{income:[{desc:'N',amt:1}],groups:[{name:'Sin id',subs:[]}],debts:[card(extra)]});
  await open(a); // ensureIds escribe porque el grupo no tiene id
  const check=()=>{for(const[k,v]of Object.entries(extra))assert.strictEqual(a.get('budget_config').debts[0][k],v,k);
    assert.strictEqual(a.get('budget_config').income.length,1,'income');};
  check();await a.run('saveBudgetData()');check();
  a.run('budgetEditDebt(0)');await a.run('budgetSaveDebt(0)');
  for(const k of ['fechaCorte','saldoCerradoConPagos','cicloUltimoCierre','otroCampo'])assert.strictEqual(a.get('budget_config').debts[0][k],extra[k],k);
});
for(const [nombre,extra] of [['con fecha de corte',{fechaCorte:20}],['sin fecha de corte',{}]])
test('3: 5000 - 1000 = 4000, al recargar y volver a cerrar ('+nombre+')',async()=>{
  const store={income:[],groups:[group()],debts:[card(extra)]};
  const week={gastos:{2:[{desc:'abono',cat:'💳 Pago de crédito',monto:1000,pagoCon:'Visa'}]}};
  const a=load(ROOT);a.put('budget_config',store);a.put('week_2026-12-07',week);
  await open(a);assert.strictEqual(card1(a),'4000');
  await a.run('debtClosePeriod(0)');assert.strictEqual(a.get('budget_config').debts[0].saldo,4000);assert.strictEqual(card1(a),'4000');
  assert.ok(a.events.toasts.some(t=>/4[.,]?000/.test(t)));
  const b=load(ROOT,{today:'2026-12-28T12:00:00'});b.put('budget_config',a.get('budget_config'));b.put('week_2026-12-07',week);
  await open(b);assert.strictEqual(card1(b),'4000');
  await b.run('debtClosePeriod(0)');assert.strictEqual(b.get('budget_config').debts[0].saldo,4000);
  // un abono nuevo sí se descuenta, una sola vez
  b.put('week_2026-12-21',{gastos:{0:[{desc:'abono2',cat:'💳 Pago de crédito',monto:500,pagoCon:'Visa'}]}});
  await open(b);assert.strictEqual(card1(b),'3500');await b.run('debtClosePeriod(0)');await open(b);
  assert.strictEqual(b.get('budget_config').debts[0].saldo,3500);assert.strictEqual(card1(b),'3500');
});
test('4: cerrar sesión limpia localStorage, caché y recarga',async()=>{
  const a=load(ROOT,{storage:{wp_config:'{}',gct:'t',gct_exp:'1',fp_last_shopping_week:'w',wp_login_lang:'es'}});
  await a.run('signOut()');
  for(const k of ['wp_config','gct','gct_exp','fp_last_shopping_week'])assert.strictEqual(a.w.localStorage.getItem(k),null,k);
  assert.strictEqual(a.w.localStorage.getItem('wp_login_lang'),'es');
  const log=a.fake.state.log;
  assert.ok(log.indexOf('terminate')>=0&&log.indexOf('terminate')<log.indexOf('clearPersistence'));
  assert.strictEqual(a.events.reload,1);
});
test('4: sin señal sale a los 5 s y no borra cambios sin enviar',async()=>{
  const a=load(ROOT,{storage:{wp_config:'{}'}});a.fake.db.waitForPendingWrites=()=>new Promise(()=>{});
  await a.run('signOut()');
  assert.ok(!a.fake.state.log.includes('clearPersistence'));assert.strictEqual(a.w.localStorage.getItem('wp_config'),null);
});
test('4: entra otra cuenta sin haber cerrado la anterior',async()=>{
  const a=load(ROOT,{storage:{wp_uid:'u1',wp_config:'{"name":"A"}',gct:'t'}});
  a.run('currentUser=null;launchFullApp=()=>{};fetchGCal=()=>{};initGCal=()=>{};startTour=()=>{};');
  await a.authCb({uid:'u2'});
  assert.strictEqual(a.w.localStorage.getItem('gct'),null);assert.strictEqual(a.w.localStorage.getItem('wp_uid'),'u2');
  assert.ok(!(a.w.localStorage.getItem('wp_config')||'').includes('"A"'));
});
test('5: el gasto se guarda en la semana donde se escribió',async()=>{
  const a=load(ROOT);const next={gastos:{0:[{desc:'otro',cat:'Casa',monto:5}]}};a.put('week_2026-12-21',next);
  a.run(`renderDay=()=>{};buildCalendar=()=>{};weekData.gastos={1:[{desc:'café',cat:'Casa',monto:50}]};saveDB();`);
  await a.run('calGoTo(2026,11,22)');await sleep(700);
  assert.strictEqual(a.get('week_2026-12-14').gastos[1][0].monto,50);assert.deepStrictEqual(a.get('week_2026-12-21'),next);
});
test('5: escribir mientras carga otra semana no pisa ninguna',async()=>{
  const a=load(ROOT);const next={gastos:{0:[{desc:'otro',cat:'Casa',monto:5}]}};a.put('week_2026-12-21',next);
  a.run(`renderDay=()=>{};buildCalendar=()=>{};`);a.fake.state.delay=p=>p.endsWith('12-21')?sleep(800):null;
  const p=a.run('calGoTo(2026,11,22)');await sleep(10);
  a.run(`weekData.gastos={1:[{desc:'café',cat:'Casa',monto:50}]};saveDB();`);await p;await sleep(50);
  assert.strictEqual(a.get('week_2026-12-14').gastos[1][0].monto,50);assert.deepStrictEqual(a.get('week_2026-12-21'),next);
});
test('6: solo suman los días del mes',async()=>{
  const g=(monto,cat='Casa')=>[{desc:'x',cat,monto,pagoCon:'Visa'}];
  const a=load(ROOT,{today:'2027-01-10T12:00:00'});a.put('budget_config',real());
  a.put('week_2026-11-30',{gastos:{0:g(1),1:g(20),6:g(300,'💳 Pago de crédito')}}); // 30 nov, 1 dic, 6 dic
  a.put('week_2026-12-28',{gastos:{3:g(4000),4:g(50000)}}); // 31 dic, 1 ene
  await open(a,2026,11);
  assert.strictEqual(a.run('JSON.stringify(_lastDashboardTotals)'),'{"Casa":4020}');
  assert.strictEqual(a.run('JSON.stringify(debtPayments)'),'{"Visa":300}');
});
for(const locale of ['es-MX','en-US','de-DE','es-ES','fr-FR'])
test('8: editar montos en '+locale,async()=>{
  const a=load(ROOT,{locale});a.put('budget_config',real());await open(a);
  const edit=async(expr,typed)=>{a.run(expr);const i=a.w.document.activeElement;assert.strictEqual(i.tagName,'INPUT');
    if(typed!==undefined)i.value=typed;await i.onblur();};
  const sub=()=>a.get('budget_config').groups[0].subs[0].presup, inc=()=>a.get('budget_config').income[0].amt;
  const subEl=`budgetEditSub(0,0,'presup',document.querySelector('.budget-amt.editable'))`, incEl=`budgetEditAmt(document.querySelector('.budget-inc-amt'),'income',0)`;
  await edit(subEl);assert.strictEqual(sub(),8000);await edit(incEl);assert.strictEqual(inc(),30000);
  for(const[t,v]of [['8,000',8000],['8.000',8000],['8 000',8000],['1,234.56',1234.56],['1.234,56',1234.56],['1,00,000',100000],['8,5',8.5],['8.5',8.5],['abc',8.5]]){
    await edit(subEl,t);assert.strictEqual(sub(),v,t);}
});
test('9: título con el día correcto, los 7 días',()=>{
  const a=load(ROOT);const t=()=>a.w.document.getElementById('gastos-title').textContent;
  a.run('refreshMonthlyGastoTotal=()=>{};');
  ['Lun 14','Mar 15','Mié 16','Jue 17','Vie 18','Sáb 19','Dom 20'].forEach((e,i)=>{a.run(`renderGastos(${i})`);assert.strictEqual(t(),'Gastos del día — '+e);});
});
test('1: restaurar respaldo y cerrar conserva los montos del mes',async()=>{
  const a=load(ROOT);a.put('budget_config',real());a.put('budget_config_backup',real());a.put('budget_actual_2026_12',{g1_s1:700});
  a.run('confirm=()=>true;alert=()=>{};');await open(a);
  await a.run('restoreBudgetFromBackup()');await a.run('closeBudget()');
  assert.deepStrictEqual(a.get('budget_actual_2026_12'),{g1_s1:700});
});
test('10: no queda la dirección del calendario',()=>{
  const fs=require('fs');for(const f of ['js/globals.js'])assert.ok(!/ICAL_URL|calendar\/ical|basic\.ics/.test(fs.readFileSync(ROOT+'/'+f,'utf8')),f);
});
for(const lang of ['es','en'])
test('11: el resumen por rubro cuadra con lo presupuestado en pantalla, PDF y Excel ('+lang+')',async()=>{
  const a=load(ROOT,{locale:'en-US'});
  const sub=(id,presup,rubro)=>({id,name:id,presup,rubro});
  a.put('budget_config',{income:[],debts:[],groups:[{id:'g1',name:'G',subs:[sub('a',8000,'Casa'),sub('b',1500,''),sub('c',250,'—'),sub('d',40,undefined||'')]},{id:'g2',name:'H',subs:[sub('e',100,'Gasolina')]}]});
  a.run(`setupCfg.lang='${lang}'`);
  const pdfText=[],sheets={};
  const pdf=new Proxy({},{get:(_,k)=>k==='text'?(t,x,y)=>pdfText.push({t:String(t),y}):k==='getTextWidth'?()=>1:k==='getFontSize'?()=>8:k==='then'?undefined:()=>pdf});
  a.w.jspdf={jsPDF:function(){return pdf;}};
  a.w.XLSX={utils:{book_new:()=>({}),aoa_to_sheet:d=>({d}),book_append_sheet:(_,ws,n)=>{sheets[n]=ws.d;}},writeFile:()=>{}};
  await open(a);
  const total=9890,label=lang==='es'?'Sin clasificar':'Unclassified',num=s=>Number(String(s).replace(/[^\d.-]/g,''));
  const table=a.w.document.querySelector('.budget-res-table');
  const rows=[...table.querySelectorAll('tbody tr')].map(r=>[...r.cells].map(c=>c.textContent.trim()));
  const last=rows.pop(); // fila Total
  assert.ok(rows.some(r=>r[0]===label&&num(r[1])===1790));
  assert.strictEqual(num(last[1]),total);assert.strictEqual(rows.reduce((s,r)=>s+num(r[1]),0),total);
  assert.strictEqual(num(a.w.document.querySelector('#stat-presupuestado .budget-stat-val').textContent),total);
  await a.run('budgetExportPDF()');
  const i=pdfText.map(p=>p.t).lastIndexOf(label),tot=pdfText.map(p=>p.t).lastIndexOf('Total');
  assert.ok(i>=0,'PDF sin fila');assert.strictEqual(num(pdfText[i+1].t),1790);assert.strictEqual(num(pdfText[tot+1].t),total);
  a.run('budgetExportExcel()');
  const x=sheets[lang==='es'?'Por rubro':'By category'].slice(1);
  assert.ok(x.some(r=>r[0]===label));assert.strictEqual(x.reduce((s,r)=>s+r[1],0),total);
});
for(const locale of ['es-MX','en-US','de-DE','es-ES','fr-FR'])
test('2: monto en Gastos del día en '+locale,()=>{
  const a=load(ROOT,{locale});a.run(`refreshMonthlyGastoTotal=()=>{};weekData.gastos={1:[{desc:'x',cat:'Casa',monto:8000}]};renderGastos(1);`);
  const span=a.w.document.querySelectorAll('#gastos-body [contenteditable]')[1];
  const m=()=>a.run('weekData.gastos[1][0].monto');
  a.run('activeDate=new Date(weekDays[1])');
  const blur=t=>{if(t!==undefined)span.textContent=t;a.w.__el=span;a.run('updateGastoMonto(__el)');};
  blur();assert.strictEqual(m(),8000,'salir sin cambiar');
  for(const[t,v]of [['8,000',8000],['8.000',8000],['$9 500',9500],['1.234,56',1234.56],['8,5',8.5],['abc',8.5]]){blur(t);assert.strictEqual(m(),v,t);}
  a.run('weekData.gastos[1][0].monto=8.125;renderGastos(1)');
  const s2=a.w.document.querySelectorAll('#gastos-body [contenteditable]')[1];a.w.__el=s2;a.run('updateGastoMonto(__el)');assert.strictEqual(m(),8.125,'tres decimales');
});
test('2: las casillas para agregar un gasto aceptan miles en cualquier idioma',()=>{
  const a=load(ROOT);a.run('refreshMonthlyGastoTotal=()=>{};renderDay=()=>{};');
  for(const id of ['gasto-monto','qg-monto'])assert.strictEqual(a.w.document.getElementById(id).type,'text',id);
  for(const[t,v]of [['8,000',8000],['8.000',8000],['8,5',8.5]]){
    a.run('weekData.gastos={}');a.w.document.getElementById('gasto-desc').value='x';a.w.document.getElementById('gasto-monto').value=t;a.run('addGasto()');
    assert.strictEqual(a.run('weekData.gastos[dayIdx()][0].monto'),v,t);
    a.run('weekData.gastos={}');a.w.document.getElementById('qg-desc').value='x';a.w.document.getElementById('qg-monto').value=t;a.run('quickGastoAdd()');
    assert.strictEqual(a.run('weekData.gastos[dayIdx()][0].monto'),v,'rápido '+t);
  }
});

const semana=()=>({tasks:[{id:'t1',text:'vieja',addedOnDay:0}],gastos:{1:[{desc:'previo',cat:'Casa',monto:700}]},focus:{1:{1:'foco'}},nutricion:{kcal:5}});
async function entrar(a){ // inicio de sesión real, sin servicios externos
  a.run('currentUser=null;launchFullApp=()=>{};showQuickGasto=()=>{};fetchGCal=()=>{};initGCal=()=>{};startTour=()=>{};autoBackup=()=>{};');
  return a.authCb({uid:'u1'});
}
const escribir=a=>a.run(`(weekData.gastos||(weekData.gastos={}));(weekData.gastos[1]||(weekData.gastos[1]=[])).push({desc:'nuevo',cat:'Casa',monto:50});saveDB();`);
const descs=a=>((a.get('week_2026-12-14').gastos||{})[1]||[]).map(g=>g.desc).join();
for(const ms of [100,900])
test('3: gasto antes de que cargue la semana (carga de '+ms+' ms)',async()=>{
  const a=load(ROOT);a.put('week_2026-12-14',semana());
  a.fake.state.delay=p=>p.endsWith('week_2026-12-14')?sleep(ms):null;
  const p=entrar(a);await sleep(20);escribir(a);await p;await sleep(1800);
  assert.strictEqual(descs(a),'previo,nuevo');
  const d=a.get('week_2026-12-14');assert.strictEqual(d.tasks.length,1);assert.strictEqual(d.focus[1][1],'foco');assert.strictEqual(d.nutricion.kcal,5);
  assert.strictEqual(a.run('weekData.gastos[1].length'),2);
});
test('3: si la semana no carga, no se guarda nada encima; al volver la señal se juntan',async()=>{
  const a=load(ROOT);a.put('week_2026-12-14',semana());
  a.fake.state.failGet=p=>p.endsWith('week_2026-12-14');
  await entrar(a);escribir(a);await sleep(700);
  assert.strictEqual(descs(a),'previo');assert.ok(a.events.toasts.length);
  a.fake.state.failGet=null;escribir(a);await sleep(700);
  assert.strictEqual(descs(a),'previo,nuevo,nuevo');
});
test('3: semana realmente nueva se guarda normal',async()=>{
  const a=load(ROOT);await entrar(a);escribir(a);await sleep(700);assert.strictEqual(descs(a),'nuevo');
});

const anual=()=>({income:[{name:'Aguinaldo',amt:20000,month:'Diciembre'}],expenses:[{name:'Seguro',amt:9000,month:'Enero'}]});
const casillas=a=>{const d=a.w.document;const b=d.createElement('div');b.innerHTML='<input id="ann-inc-name" value="Bono"><input id="ann-inc-amt" value="100"><select id="ann-inc-month"><option>Mayo</option></select>';d.body.appendChild(b);};
test('4: si no cargan los anuales, no se guarda encima',async()=>{
  const a=load(ROOT);a.put('annual_data',anual());a.fake.state.failGet=p=>p.endsWith('annual_data');
  await a.run('loadAnnualData()');casillas(a);
  await a.run(`annualAdd('income')`);await a.run(`annualDel('income',0)`);await a.run('saveAnnualData()');
  assert.deepStrictEqual(a.get('annual_data'),anual());assert.ok(a.events.toasts.length,'aviso');
  assert.strictEqual(a.w.document.getElementById('ann-inc-name').value,'Bono','lo escrito no se borra');
  a.fake.state.failGet=null;await a.run(`annualAdd('income')`);
  assert.deepStrictEqual(a.get('annual_data').income.map(i=>i.name),['Aguinaldo','Bono']);
});
test('4: abrir el presupuesto reintenta cargar los anuales',async()=>{
  const a=load(ROOT);a.put('annual_data',anual());a.put('budget_config',real());
  await open(a);assert.strictEqual(a.run('annualData.income.length'),1);
});

// ── utilidades para 7 y 12-16 ──
const PAGO='💳 Pago de crédito';
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function gastar(a,fecha,g){ // agrega un gasto en la semana que corresponde
  const d=new Date(fecha+'T12:00:00'),di=(d.getDay()+6)%7,l=new Date(d);l.setDate(d.getDate()-di);
  const key='week_'+iso(l),w=a.get(key)||{gastos:{}};(w.gastos[di]||(w.gastos[di]=[])).push(g);a.put(key,w);
}
const loan=x=>({id:'p1',nombre:'Auto',tipo:'fijo',saldo:5000,totalOriginal:8000,tasa:0,fechaPago:'',...x});
const $=(a,s)=>a.w.document.querySelector(s);
const nums=s=>Number(String(s).replace(/[^\d.-]/g,''));

test('7: el pago de tarjeta no vuelve a restar; el de préstamo sí',async()=>{
  const a=load(ROOT,{today:'2026-12-18T12:00:00'});
  a.put('budget_config',{income:[{desc:'N',amt:30000}],groups:[],debts:[card({fechaCorte:1}),loan()]});
  for(const f of ['2026-12-15','2026-11-10']){
    gastar(a,f,{desc:'compra',cat:'Casa',monto:1000,pagoCon:'Visa'});
    gastar(a,f,{desc:'pago tarjeta',cat:PAGO,monto:1000,pagoCon:'Visa'});
    gastar(a,f,{desc:'pago auto',cat:PAGO,monto:300,pagoCon:'Auto'});
  }
  for(const m of [11,10]){ // este mes y uno anterior
    await open(a,2026,m);
    assert.strictEqual(nums($(a,'#stat-disponible .budget-stat-val').textContent),28700,'disponible '+m);
    const abono=[...a.w.document.querySelectorAll('.budget-stat')].find(e=>/Abono/.test(e.textContent));
    assert.strictEqual(nums(abono.querySelector('.budget-stat-val').textContent),300,'abono '+m);
  }
  await open(a);
  const sheets={};a.w.XLSX={utils:{book_new:()=>({}),aoa_to_sheet:d=>({d}),book_append_sheet:(_,ws,n)=>{sheets[n]=ws.d;}},writeFile:()=>{}};
  a.run('budgetExportExcel()');assert.strictEqual(sheets.Resumen.find(r=>r[0]==='Disponible')[1],28700);
  // gastos del día: semana, mes y lista
  a.run(`weekData=${JSON.stringify(a.get('week_2026-12-14'))};weekDays=getWeekDays(new Date(2026,11,15));activeDate=new Date(2026,11,15);renderGastos(1)`);
  await sleep(50);
  assert.strictEqual(nums($(a,'#gastos-total').textContent),1300,'semana');
  assert.strictEqual(nums($(a,'#gastos-month-total').textContent),1300,'mes');
  assert.strictEqual(a.w.document.querySelectorAll('#gastos-body tr').length,3,'la lista conserva el pago');
  a.run('qgUpdateTotal();renderFinStats();__shared=null;shareText=t=>{__shared=t;};shareGastos()');
  assert.ok(/1[,.]?300$/.test($(a,'#qg-total').textContent),'rápido');assert.strictEqual(nums($(a,'#bot-fin-val').textContent),1300,'panel');
  assert.ok(/Total: \$1[,.]?300$/.test(a.w.__shared),'compartir');
  // reporte mensual
  a.run('reportYear=2026;reportMonth=11;reportSections={gastos:true};');await a.run('loadReportData()');
  const rs=[...a.w.document.querySelectorAll('.rstat')].map(e=>e.textContent.replace(/\s+/g,' ').trim());
  assert.ok(rs.some(t=>/^\$1[,.]?300 ?Total del mes/.test(t)),rs.join('|'));
});

const conPrestamo=async(extra)=>{
  const a=load(ROOT);a.put('budget_config',{income:[],groups:[],debts:[loan(extra),card({fechaCorte:1})]});
  await a.run('loadBudgetDebts()');a.run('refreshMonthlyGastoTotal=()=>{};renderDay=()=>{};');return a;
};
const agregar=(a,monto,pago)=>{const d=a.w.document;d.getElementById('gasto-cat').innerHTML='<option>'+PAGO+'</option>';
  d.getElementById('gasto-cat').value=PAGO;a.run('buildPagoSelect()');d.getElementById('gasto-pago').value=pago||'Auto';
  d.getElementById('gasto-desc').value='abono';d.getElementById('gasto-monto').value=String(monto);a.run('addGasto()');};
const saldo=async a=>{await sleep(650);await open(a);return nums($(a,'.debt-card-balance span').textContent);};
test('12: el abono baja el saldo una vez; editar y borrar lo ajustan',async()=>{
  const a=await conPrestamo();
  agregar(a,1000);assert.strictEqual(await saldo(a),4000);assert.strictEqual(await saldo(a),4000,'otra vez');
  await a.run('saveBudgetData()');assert.strictEqual(await saldo(a),4000,'tras guardar');
  a.run('renderGastos(dayIdx())');let s=a.w.document.querySelectorAll('#gastos-body [contenteditable]')[1];s.textContent='1500';a.w.__el=s;a.run('updateGastoMonto(__el)');
  assert.strictEqual(await saldo(a),3500);
  a.run('delGasto(0)');assert.strictEqual(await saldo(a),5000);
});
test('12: los pagos ya registrados no se aplican',async()=>{
  const a=await conPrestamo();gastar(a,iso(new Date(2026,11,15)),{desc:'viejo',cat:PAGO,monto:1000,pagoCon:'Auto'});
  a.run(`weekData=${JSON.stringify(a.get('week_2026-12-14'))};_loadedWeek=wid();`);
  agregar(a,200);assert.strictEqual(await saldo(a),4800);
});
test('12: editar la deuda no descuenta dos veces y el registro rápido también cuenta',async()=>{
  const a=await conPrestamo();const d=a.w.document;
  d.getElementById('qg-cat').innerHTML='<option>'+PAGO+'</option>';a.run('qgUpdatePagoSel()');d.getElementById('qg-pago').value='Auto';
  d.getElementById('qg-desc').value='abono';d.getElementById('qg-monto').value='1000';a.run('quickGastoAdd()');
  assert.strictEqual(await saldo(a),4000);
  a.run('budgetEditDebt(0)');assert.strictEqual(d.getElementById('d-saldo').value,'4000');await a.run('budgetSaveDebt(0)');
  assert.strictEqual(await saldo(a),4000,'sin cambios');assert.strictEqual(a.get('budget_config').debts[0].saldo,5000);
  a.run('budgetEditDebt(0)');d.getElementById('d-saldo').value='3000';await a.run('budgetSaveDebt(0)');assert.strictEqual(await saldo(a),3000,'saldo corregido a mano');
});
test('12: la tarjeta no usa este descuento',async()=>{
  const a=await conPrestamo();agregar(a,1000,'Visa');await sleep(650);await open(a);
  assert.strictEqual(a.run('weekData.gastos[dayIdx()][0].prestamoId'),undefined);
  assert.strictEqual(nums(a.w.document.querySelectorAll('.debt-card-balance span')[0].textContent),5000);
});

const pendientes=()=>({tasks:[{id:'a',text:'real',addedDate:'2026-12-01'}]});
const compras=()=>({cats:{cat0:[{text:'leche',done:false}]}});
test('13: pendientes con carga fallida',async()=>{
  const a=load(ROOT);a.put('pending_tasks',pendientes());a.fake.state.failGet=p=>p.endsWith('pending_tasks');
  await a.run('loadPendingTasks()');a.run(`addPendingTask('b','nueva','2026-12-15')`);await sleep(30);
  assert.deepStrictEqual(a.get('pending_tasks'),pendientes());assert.ok(a.events.toasts.length);
  a.fake.state.failGet=null;a.run(`addPendingTask('c','otra','2026-12-15')`);await sleep(30);
  assert.deepStrictEqual(a.get('pending_tasks').tasks.map(t=>t.id),['a','b','c']);
});
test('13: compras con carga fallida',async()=>{
  const a=load(ROOT);a.put('shopping',compras());a.fake.state.failGet=p=>p.endsWith('/shopping');
  await a.run('loadShoppingDB()');a.run(`shoppingItems.cat0=[{text:'pan',done:false}];saveShoppingDB()`);await sleep(30);
  assert.deepStrictEqual(a.get('shopping'),compras());assert.ok(a.events.toasts.length);
  a.fake.state.failGet=null;await a.run('saveShoppingDB()');await sleep(30);
  assert.deepStrictEqual(a.get('shopping').cats.cat0.map(i=>i.text),['leche','pan']);
});

test('14: las casillas de montos leen los miles en cualquier idioma',async()=>{
  for(const t of ['8,000','8.000','8 000']){
    const a=load(ROOT);a.put('budget_config',real());await open(a);const d=a.w.document;
    const set=(id,v)=>{const e=d.getElementById(id);assert.strictEqual(e.type,'text',id);e.value=v;};
    set('budget-inc-desc','x');set('budget-inc-amt',t);await a.run('budgetAddIncome()');assert.strictEqual(a.get('budget_config').income[1].amt,8000,'ingreso '+t);
    set('bsub-name-0','y');set('bsub-presup-0',t);set('bsub-actual-0',t);await a.run('budgetAddSub(0)');
    assert.strictEqual(a.get('budget_config').groups[0].subs[1].presup,8000,'partida '+t);assert.strictEqual(a.get('budget_actual_2026_12')['g1_'+a.get('budget_config').groups[0].subs[1].id],8000);
    for(const k of ['inc','exp']){set('ann-'+k+'-name','z');set('ann-'+k+'-amt',t);await a.run(`annualAdd('${k==='inc'?'income':'expenses'}')`);}
    assert.strictEqual(a.get('annual_data').income[0].amt,8000,'anual '+t);assert.strictEqual(a.get('annual_data').expenses[0].amt,8000);
    await sleep(30);a.run('budgetAddDebt()');d.getElementById('d-nombre').value='N';set('d-saldo',t);set('d-original',t);await a.run('budgetSaveDebt(-1)');
    const deuda=a.get('budget_config').debts[1];assert.strictEqual(deuda.saldo,8000,'deuda '+t);assert.strictEqual(deuda.totalOriginal,8000);
  }
});

const periodo=(a,nombre)=>{const c=[...a.w.document.querySelectorAll('.debt-card')].find(e=>e.querySelector('.debt-card-name').textContent===nombre);
  const item=[...c.querySelectorAll('.debt-card-item')].find(e=>/Periodo/.test(e.textContent));
  return{monto:nums(item.querySelector('.debt-card-val').textContent),lbl:item.querySelector('.debt-card-lbl').textContent};};
const compra=(a,f,m,t)=>gastar(a,f,{desc:'c',cat:'Casa',monto:m,pagoCon:t});
test('15: el periodo incluye todas las compras desde el corte',async()=>{
  const a=load(ROOT,{today:'2027-01-12T12:00:00'});a.put('budget_config',{income:[],groups:[],debts:[card({fechaCorte:15})]});
  compra(a,'2026-12-14',9999,'Visa');compra(a,'2026-12-16',100,'Visa');compra(a,'2026-12-22',20,'Visa');compra(a,'2027-01-05',3,'Visa');
  await open(a,2027,0);assert.strictEqual(periodo(a,'Visa').monto,123);
  await open(a,2026,10);assert.strictEqual(periodo(a,'Visa').monto,123,'viendo un mes anterior');
});
test('15: sin compras desde el corte muestra cero, no la semana',async()=>{
  const a=load(ROOT,{today:'2026-12-16T12:00:00'});a.put('budget_config',{income:[],groups:[],debts:[card({fechaCorte:16})]});
  compra(a,'2026-12-15',500,'Visa');a.run(`weekData=${JSON.stringify(a.get('week_2026-12-14'))}`);
  await open(a);assert.strictEqual(periodo(a,'Visa').monto,0);
});
for(const [hoy,y,m,corte,lbl,dentro] of [
  ['2027-02-28',2027,1,31,'28/2',['2027-02-28']],
  ['2027-03-05',2027,2,30,'28/2',['2027-02-28','2027-03-03']],
  ['2028-02-29',2028,1,30,'29/2',['2028-02-29']],
  ['2027-05-02',2027,4,31,'30/4',['2027-04-30','2027-05-01']]])
test(`16: corte ${corte} con hoy ${hoy}, junto a otra tarjeta con corte 10`,async()=>{
  const a=load(ROOT,{today:hoy+'T12:00:00'});
  a.put('budget_config',{income:[],groups:[],debts:[card({fechaCorte:corte}),card({id:'d2',nombre:'Otra',fechaCorte:10})]});
  const antes=new Date(dentro[0]+'T12:00:00');antes.setDate(antes.getDate()-1);
  compra(a,iso(antes),9000,'Visa');dentro.forEach(f=>compra(a,f,10,'Visa'));
  const h=new Date(hoy+'T12:00:00'),c10=new Date(h.getFullYear(),h.getMonth()-(h.getDate()<10?1:0),10,12);
  compra(a,iso(c10),7,'Otra');const previo=new Date(c10);previo.setDate(9);compra(a,iso(previo),5000,'Otra');
  await open(a,y,m);
  assert.strictEqual(periodo(a,'Visa').monto,10*dentro.length,'Visa');assert.ok(periodo(a,'Visa').lbl.includes('del '+lbl),periodo(a,'Visa').lbl);
  assert.strictEqual(periodo(a,'Otra').monto,7,'Otra');
});
