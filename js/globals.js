// ── CONSTANTS ──────────────────────────────
const PAGO_CREDITO_CAT='💳 Pago de crédito';
const DIAS_ES=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const DIAS_EN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const DS_ES=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
const DS_EN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
let DIAS=DIAS_ES;
let DS=DS_ES;
const MES_ES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MES_EN=['January','February','March','April','May','June','July','August','September','October','November','December'];
let MES=MES_ES;
const WE={'gym':'','pilates':'','natación':'','equitación':'','yoga':'','tennis':'','padel':'','escalar':'','apnea':'','rutina en casa':'','rutina casa a':'','rutina casa b':''};
const HE={'escribir':'','gratitud':'','leer':'','meditar':'','practicar violin':'','suplementos':'','dormirse temprano':'','dormir 8 horas':'','tomar agua':''};
const DW={0:{wo1:'',wo2:'',ha1:'',ha2:''},1:{wo1:'',wo2:'',ha1:'',ha2:''},2:{wo1:'',wo2:'',ha1:'',ha2:''},3:{wo1:'',wo2:'',ha1:'',ha2:''},4:{wo1:'',wo2:'',ha1:'',ha2:''},5:{wo1:'',wo2:'',ha1:'',ha2:''},6:{wo1:'',wo2:'',ha1:'',ha2:''}};
const GCAL_ID='768734489364-vtacuutjbop0h19kj85qgoeodgd4dseq.apps.googleusercontent.com';

// Pago a una tarjeta: solo baja su saldo. La compra ya contó como gasto, así que
// el pago no vuelve a sumar. Los pagos de préstamos sí cuentan.
// Nombre actual de la deuda: los gastos guardan el nombre que tenía al capturarlos
function debtName(name,debts){
  const list=debts||(typeof budgetData!=='undefined'&&budgetData.debts)||[];
  if(list.some(d=>d.nombre===name))return name;
  const renamed=list.find(d=>(d.nombresAnteriores||[]).includes(name));
  return renamed?renamed.nombre:name;
}
function isCardPayment(g,debts){
  const list=debts||(typeof budgetData!=='undefined'&&budgetData.debts)||[];
  return g.cat===PAGO_CREDITO_CAT&&list.some(d=>d.nombre===debtName(g.pagoCon,list)&&d.tipo==='tarjeta');
}
function spendAmount(g,debts){return isCardPayment(g,debts)?0:(g.monto||0);}

// ── FLAGS ──────────────────────────────────
let _suppressSSReset=false;

// ── CATEGORIES ─────────────────────────────
const CATS={personal:{label:'Personal',color:'#222'},familia:{label:'Familia',color:'#484848'},casa:{label:'Casa',color:'#6e6e6e'},trabajo:{label:'Trabajo',color:'#888'},social:{label:'Social',color:'#a0a0a0'},otro:{label:'Otro',color:'#b8b8b8'}};
let taskCatFilter='all';
let taskNewCat='';

// ── STATE ──────────────────────────────────
const today=new Date();today.setHours(0,0,0,0);
let activeDate=new Date(today);
let weekDays=getWeekDays(today);
let weekData={tasks:[],focus:{},focusDone:{},focusDeleted:{},events:{},workout:{}};
let gcalEvts={};
const deletedGCalIds=new Set(); // track locally deleted events so fetchGCal doesn't restore them
let gcalToken=null;
let shoppingItems={};
let _shoppingLoaded=false;
function initShoppingItems(){
  const cats=(setupCfg.shopCats&&setupCfg.shopCats.length)?setupCfg.shopCats:DEFAULT_SHOP;
  cats.forEach((cat,idx)=>{
    const key='cat'+idx;
    if(!shoppingItems[key])shoppingItems[key]=[];
  });
}
let tokenClient=null;
let db=null;
let auth=null;
let currentUser=null;
function userCol(){if(!db||!currentUser)throw new Error('Not authenticated');return db.collection('users').doc(currentUser.uid).collection('data');}
let unsub=null;

// ── HELPERS ────────────────────────────────
function dk(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function getWeekDays(ref){
  const d=new Date(ref);const diff=d.getDay()===0?-6:1-d.getDay();d.setDate(d.getDate()+diff);
  const days=[];for(let i=0;i<7;i++){const x=new Date(d);x.setDate(d.getDate()+i);days.push(x);}return days;
}
function wid(){return'week_'+dk(weekDays[0]);}
// Texto del usuario que va dentro de HTML: se muestra tal cual, sin interpretarse
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');}
function emoji(n,m){if(!n)return'';const e=m[n];return e?e+' '+n:n;}
function dayIdx(){return weekDays.findIndex(d=>dk(d)===dk(activeDate));}
function showSync(){const s=document.getElementById('sync-badge');s.classList.add('show');setTimeout(()=>s.classList.remove('show'),2000);}

// ── TASKS LOGIC ────────────────────────────
// Arrastrada y completada en una semana posterior: también se ve hecha en la suya
function doneInLaterWeek(t,p,weekEnd){
  return t.doneOnDay===undefined&&!!p&&!!p.done&&p.doneDate>weekEnd;
}
function tasksForDay(di){
  const weekTasks=(weekData.tasks||[]).filter(t=>{
    if(t.addedOnDay>di)return false;
    if(t.deletedOnDay!==undefined&&t.deletedOnDay<=di)return false;
    if(t.doneOnDay!==undefined&&t.doneOnDay<di)return false;
    return true;
  }).map(t=>{
    const p=pendingTasks.find(p=>p.id===t.id);
    const u=p&&p.textEdited?{...t,text:p.text}:t;
    return doneInLaterWeek(t,p,dk(weekDays[6]))?{...u,doneOnDay:6}:u;
  });
  // Add undone tasks from previous weeks
  const currentWeekIds=new Set((weekData.tasks||[]).map(t=>t.id));
  const dayDate=weekDays[di];
  const carryTasks=pendingTasks
    .filter(p=>!currentWeekIds.has(p.id)&&p.addedDate<=dk(dayDate)&&!p.deleted&&(!p.done||p.doneDate===dk(dayDate)))
    .map(p=>({id:p.id,text:p.text,addedOnDay:-1,fromPrevWeek:true,doneOnDay:p.done?0:undefined,...(p.cat?{cat:p.cat}:{})}));
  return [...carryTasks,...weekTasks];
}
function focusForDay(di){
  // Each day has its own independent focus - no carry forward
  const focus=weekData.focus||{};
  const f=focus[di]||focus[String(di)]||{};
  return {
    1: f[1]||f['1']||'',
    2: f[2]||f['2']||'',
    3: f[3]||f['3']||''
  };
}
function dayEvts(di){return((weekData.events||{})[di])||[];}
function dayWo(di){
  if(weekData.workout&&weekData.workout[di]!==undefined)return weekData.workout[di];
  return {wo1:'',wo2:'',ha1:'',ha2:''};
}

