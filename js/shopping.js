// ── SHOPPING ───────────────────────────────
function renderSh(){
  const shAll=document.getElementById('sh-all');
  if(!shAll)return;
  const cats=(setupCfg.shopCats&&setupCfg.shopCats.length)?setupCfg.shopCats:DEFAULT_SHOP;
  // Rebuild entire shopping DOM every time for reliability
  shAll.innerHTML='';
  cats.forEach((catName,idx)=>{
    const key='cat'+idx;
    if(!shoppingItems[key])shoppingItems[key]=[];
    shoppingItems[key].sort((a,b)=>(a.done?1:0)-(b.done?1:0));
    const emoji=SHOP_EMOJI[catName]||'';
    const col=document.createElement('div');
    const items=shoppingItems[key]||[];
    let itemsHtml=items.map((item,i)=>`
      <div class="sh-item">
        <div class="cb${item.done?' done':''}" onclick="togShCat('${key}',${i})">
          <svg class="ck" viewBox="0 0 8 8"><polyline points="1,4 3,6 7,2" fill="none" stroke="white" stroke-width="1.5"/></svg>
        </div>
        <div class="sh-text${item.done?' bought':''}" contenteditable="true" spellcheck="false" 
          data-cat="${key}" data-idx="${i}" onblur="updateShCat(this)">${esc(item.text)}</div>
        <button class="dx" onclick="delShCat('${key}',${i})">×</button>
      </div>`).join('');
    col.innerHTML=`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
        <span style="font-size:11px;font-weight:500;color:var(--mauve);">${emoji} ${esc(catName)}</span>
        <button data-name="${esc(catName)}" onclick="shareShCat('${key}',this.dataset.name)" title="${isEn()?'Share':'Compartir'}" style="background:none;border:none;cursor:pointer;padding:2px 4px;color:var(--mauve);line-height:1;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg></button>
      </div>
      <div id="sh-${key}">${itemsHtml}</div>
      <div class="add-row" style="margin-top:6px;">
        <input type="text" id="sh-${key}-in" placeholder="${isEn()?'Add...':'Agregar...'}"
          onkeydown="if(event.key==='Enter')addShCat('${key}')">
        <button onclick="addShCat('${key}')">+</button>
      </div>`;
    shAll.appendChild(col);
  });
}

function togShCat(cat,i){
  if(!shoppingItems[cat]||!shoppingItems[cat][i])return;
  shoppingItems[cat][i].done=!shoppingItems[cat][i].done;
  shoppingItems[cat].sort((a,b)=>(a.done?1:0)-(b.done?1:0));
  saveShoppingDB();renderSh();
}
function delShCat(cat,i){
  if(!shoppingItems[cat]||i>=shoppingItems[cat].length)return;
  shoppingItems[cat]=shoppingItems[cat].filter((_,idx)=>idx!==i);
  saveShoppingDB();renderSh();
}
function addShCat(cat){
  const inp=document.getElementById('sh-'+cat+'-in');
  const v=inp.value.trim();if(!v){flashInvalid(inp);return;}
  if(!shoppingItems[cat])shoppingItems[cat]=[];
  shoppingItems[cat].push({text:v,done:false});
  saveShoppingDB();
  renderSh();
  // Refocus the input after render rebuilds DOM
  setTimeout(()=>{
    const newInp=document.getElementById('sh-'+cat+'-in');
    if(newInp){newInp.focus();newInp.scrollIntoView({behavior:'smooth',block:'center'});}
  },200);
}
function updateShCat(el){
  const cat=el.dataset.cat;
  const i=parseInt(el.dataset.idx);
  if(shoppingItems[cat]&&shoppingItems[cat][i]){
    const v=el.textContent.trim();
    if(v){shoppingItems[cat][i].text=v;saveShoppingDB();}
    else el.textContent=shoppingItems[cat][i].text;
  }
}
function shareShCat(key, catName){
  const items=shoppingItems[key]||[];
  if(!items.length){showToast(isEn()?'Category is empty':'Categoría vacía');return;}
  const emoji=SHOP_EMOJI[catName]||'';
  let txt=(emoji?emoji+' ':'')+catName+':\n';
  items.forEach(i=>{txt+=(i.done?'✓ ~'+i.text+'~':'• '+i.text)+'\n';});
  shareText(txt.trim());
}

function clearCheckedSh(){
  Object.keys(shoppingItems).forEach(cat=>{
    shoppingItems[cat]=shoppingItems[cat].filter(item=>!item.done);
  });
  saveShoppingDB();renderSh();
}

function getGastoColor(cat){
  if(GASTO_COLORS[cat])return GASTO_COLORS[cat];
  return {bg:'var(--teal-l)',color:'var(--teal-d)'};
}
const GASTO_COLORS = {
  [PAGO_CREDITO_CAT]: {bg:'#ede9f6',color:'#5b21b6',icon:'credit-card'},
  'Restaurante':    {bg:'#e8f0ef',color:'#2c5f5c',icon:'utensils'},
  'Entretenimiento':{bg:'#f5e8eb',color:'#8f4652',icon:'film'},
  'Gasolina':       {bg:'#fef3e2',color:'#8a5a00',icon:'fuel'},
  'Suscripción':    {bg:'#e8f0fe',color:'#1a56a0',icon:'smartphone'},
  'Ejercicio':      {bg:'#e8f5e9',color:'#2e7d32',icon:'dumbbell'},
  'Pago a servicio':{bg:'#f3e5f5',color:'#6a1b9a',icon:'wrench'},
  'Negocio':        {bg:'#e8f0ef',color:'#2c5f5c',icon:'briefcase'},
  'Casa':           {bg:'#f7f0ec',color:'#414535',icon:'home'},
  'Préstamo':       {bg:'#fce4ec',color:'#880e4f',icon:'credit-card'},
  'Viaje':          {bg:'#e3f2fd',color:'#0d47a1',icon:'plane'},
  'Otro':           {bg:'#f0f0f0',color:'#666',icon:'tag'},
};

function gastosForDay(di){return (weekData.gastos&&weekData.gastos[di])||[];}

function renderGastos(di){
  const items=gastosForDay(di);
  const body=document.getElementById('gastos-body');
  if(!body)return;
  const title=document.getElementById('gastos-title');
  if(title&&weekDays[di]){
    
    title.textContent=isEn()
      ?'Daily expenses — '+DIAS[weekDays[di].getDay()]+' '+weekDays[di].getDate()
      :'Gastos del día — '+DS[weekDays[di].getDay()]+' '+weekDays[di].getDate();
  }
  body.innerHTML='';
  items.forEach((g,i)=>{
    const c=getGastoColor(g.cat);
    const tr=document.createElement('tr');
    tr.innerHTML=
      '<td style="padding:6px;border-bottom:0.5px solid var(--border);"><span contenteditable="true" spellcheck="false" data-idx="'+i+'" onblur="updateGastoDesc(this)" style="color:var(--text);outline:none;">'+esc(g.desc)+'</span>'+(g.pagoCon?'<br><span style="font-size:9px;color:var(--text3);">'+esc(g.pagoCon)+(g.cuentaOrigen?' · desde '+esc(g.cuentaOrigen):'')+'</span>':'')+'</td>'+
      '<td style="padding:6px;border-bottom:0.5px solid var(--border);"><span style="font-size:10px;padding:2px 7px;border-radius:99px;background:'+c.bg+';color:'+c.color+';cursor:pointer;" onclick="editGastoCat(this,'+i+')" title="'+(isEn()?'Click to edit':'Click para editar')+'">'+esc(g.cat)+'</span></td>'+
      '<td style="padding:6px;border-bottom:0.5px solid var(--border);text-align:right;"><span contenteditable="true" spellcheck="false" data-idx="'+i+'" onblur="updateGastoMonto(this)" style="color:var(--text);outline:none;">$'+g.monto.toLocaleString()+'</span></td>'+
      '<td style="padding:6px;border-bottom:0.5px solid var(--border);"><button style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:14px;" onclick="delGasto('+i+')">×</button></td>';
    body.appendChild(tr);
  });
  renderGastosTotals(di);
}

let _monthGastoCache={month:-1,year:-1,total:0};
async function refreshMonthlyGastoTotal(){
  const now=new Date();
  const month=now.getMonth();const year=now.getFullYear();
  const el=document.getElementById('gastos-month-total');
  const lbl=document.getElementById('gastos-month-lbl');
  if(!el)return;
  // Invalidate cache when current week changes (gasto added/deleted this week)
  const firstDay=new Date(year,month,1);
  const lastDay=new Date(year,month+1,0);
  // Get week starts that overlap this month
  const weekStarts=[];
  const d=new Date(firstDay);d.setDate(d.getDate()-(d.getDay()===0?6:d.getDay()-1));
  while(d<=lastDay){weekStarts.push(new Date(d));d.setDate(d.getDate()+7);}
  let total=0;
  const promises=weekStarts.map(ws=>{
    const key='week_'+dk(ws);
    if(key===wid()){
      // Current week — read from in-memory weekData
      let wt=0;
      for(let di=0;di<7;di++){
        const date=new Date(ws);date.setDate(date.getDate()+di);
        if(date<firstDay||date>now)continue;
        ((weekData.gastos||{})[di]||[]).forEach(g=>wt+=spendAmount(g));
      }
      return Promise.resolve(wt);
    }
    if(!db||!currentUser)return Promise.resolve(0);
    return userCol().doc(key).get().then(snap=>{
      if(!snap.exists)return 0;
      const data=snap.data();let wt=0;
      for(let di=0;di<7;di++){
        const date=new Date(ws);date.setDate(date.getDate()+di);
        if(date<firstDay||date>lastDay)continue;
        ((data.gastos||{})[di]||[]).forEach(g=>wt+=spendAmount(g));
      }
      return wt;
    }).catch(()=>0);
  });
  const totals=await Promise.all(promises);
  total=totals.reduce((s,t)=>s+t,0);
  _monthGastoCache={month,year,total};
  el.textContent='$'+total.toLocaleString();
  const MES_ES=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const MES_EN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  if(lbl)lbl.textContent=(isEn()?'Total '+(MES_EN[month]):'Total '+(MES_ES[month]));
}

function renderGastosTotals(di){
  let total=0;
  const bycat={};
  // Sum up to TODAY's index, not active day
  // Find today's index - if viewing current week use today, else use last day (di)
  const todayDi=weekDays.findIndex(d=>dk(d)===dk(today));
  const isCurrentWeek=todayDi>=0;
  const maxDi=isCurrentWeek?todayDi:6; // if past week show full week, current week show up to today
  for(let d=0;d<=maxDi;d++){
    gastosForDay(d).forEach(g=>{
      if(isCardPayment(g))return;
      total+=g.monto;
      bycat[g.cat]=(bycat[g.cat]||0)+g.monto;
    });
  }
  const tel=document.getElementById('gastos-total');
  if(tel)tel.textContent='$'+total.toLocaleString();
  const lbl=document.getElementById('gastos-total-lbl');
  // Label: always Mon to today
  
  const monLabel=isEn()?'Mon':'Lun';
  if(lbl){
    if(maxDi===0)lbl.textContent='Total '+DS[weekDays[0].getDay()];
    else lbl.textContent='Total '+monLabel+'–'+DS[weekDays[maxDi].getDay()];
  }
  const rubros=document.getElementById('gastos-rubros');
  if(!rubros)return;
  rubros.innerHTML='';
  Object.entries(bycat).sort((a,b)=>b[1]-a[1]).forEach(([cat,amt])=>{
    const c=getGastoColor(cat);
    const div=document.createElement('div');
    div.style.cssText='background:var(--bg2);border-radius:7px;padding:7px 10px;display:flex;justify-content:space-between;align-items:center;';
    div.innerHTML='<span style="font-size:11px;color:var(--text2);">'+esc(cat)+'</span>'+
      '<span style="font-size:12px;font-weight:500;color:var(--text);">$'+amt.toLocaleString()+'</span>';
    rubros.appendChild(div);
  });
  refreshMonthlyGastoTotal();
}

function addGasto(){
  const desc=document.getElementById('gasto-desc').value.trim();
  const cat=document.getElementById('gasto-cat').value;
  const pagoCon=document.getElementById('gasto-pago')?.value||'Efectivo';
  const cuentaOrigen=cat===PAGO_CREDITO_CAT?(document.getElementById('gasto-desde')?.value||''):'';
  const monto=parseMonto(document.getElementById('gasto-monto').value);
  if(!desc||!monto||monto<=0){
    const descEl=document.getElementById('gasto-desc');
    const montoEl=document.getElementById('gasto-monto');
    if(!desc)flashInvalid(descEl);
    if(!monto||monto<=0)flashInvalid(montoEl);
    return;
  }
  // Sin saber cuáles son las deudas no se puede ligar el abono
  if(cat===PAGO_CREDITO_CAT&&!_debtsKnown){showToast('No pudimos cargar tus datos');return;}
  const di=dayIdx();
  if(!weekData.gastos)weekData.gastos={};
  if(!weekData.gastos[di])weekData.gastos[di]=[];
  const entry={desc,cat,monto,pagoCon};
  if(cuentaOrigen)entry.cuentaOrigen=cuentaOrigen;
  markLoanPayment(entry);
  weekData.gastos[di].push(entry);
  saveDB();renderGastos(di);
  document.getElementById('gasto-desc').value='';
  document.getElementById('gasto-monto').value='';
  const gastoCatSel=document.getElementById('gasto-cat');
  if(gastoCatSel)gastoCatSel.value='';
  const catInp=document.getElementById('gasto-cat_ss')?.querySelector('input.ss-input');
  if(catInp)catInp.value='';
}

function delGasto(i){
  const di=dayIdx();
  if(weekData.gastos&&weekData.gastos[di]){
    weekData.gastos[di].splice(i,1);
    saveDB();renderGastos(di);
  }
}
function editGastoCat(span, idx){
  const di=dayIdx();
  const g=(weekData.gastos&&weekData.gastos[di])?weekData.gastos[di][idx]:null;
  if(!g)return;
  const baseCats=setupCfg.gastoCats||DEFAULT_GASTOS;
  const cats=baseCats.includes(PAGO_CREDITO_CAT)?baseCats:[PAGO_CREDITO_CAT,...baseCats];
  const sel=document.createElement('select');
  sel.style.cssText='font-size:11px;padding:2px 4px;border-radius:6px;border:0.5px solid var(--border);background:var(--bg2);color:var(--text);';
  cats.forEach(c=>{
    const opt=document.createElement('option');
    opt.value=c;opt.textContent=c;
    if(c===g.cat)opt.selected=true;
    sel.appendChild(opt);
  });
  span.replaceWith(sel);
  sel.focus();
  const done=()=>{sel.onchange=sel.onblur=null;saveDB();renderGastos(di);};
  const save=()=>{
    const cat=sel.value;
    if(cat===g.cat){sel.onchange=sel.onblur=null;renderGastos(di);return;}
    if(cat===PAGO_CREDITO_CAT&&(budgetData.debts||[]).length){
      sel.onchange=sel.onblur=null;
      pickDebtFor(sel,g,di);
      return;
    }
    if(g.cat===PAGO_CREDITO_CAT){
      // Deja de ser abono: vuelve a la forma de pago de origen y sale del préstamo
      if(g.cuentaOrigen||g.prestamoId)g.pagoCon=g.cuentaOrigen||'Efectivo';
      delete g.cuentaOrigen;delete g.prestamoId;
    }
    g.cat=cat;
    done();
  };
  sel.onchange=save;
  sel.onblur=save;
}

// Cambiar a pago de crédito pide la deuda, igual que al agregarlo. Sin elegirla, no cambia nada.
function pickDebtFor(catSel,g,di){
  const sel=document.createElement('select');
  sel.style.cssText=catSel.style.cssText;
  const none=document.createElement('option');
  none.value='';none.textContent='—';
  sel.appendChild(none);
  budgetData.debts.forEach(d=>{
    const opt=document.createElement('option');
    opt.value=d.nombre;opt.textContent=(d.tipo==='tarjeta'?'💳 ':'🏦 ')+d.nombre;
    sel.appendChild(opt);
  });
  catSel.replaceWith(sel);
  sel.focus();
  const save=()=>{
    sel.onchange=sel.onblur=null;
    if(sel.value){
      g.cuentaOrigen=['Efectivo','Débito','Transferencia'].includes(g.pagoCon)?g.pagoCon:'Efectivo';
      g.cat=PAGO_CREDITO_CAT;g.pagoCon=sel.value;
      delete g.prestamoId;
      markLoanPayment(g);
      saveDB();
    }
    renderGastos(di);
  };
  sel.onchange=save;
  sel.onblur=save;
}

function updateGastoDesc(el){
  const di=dayIdx();
  const i=parseInt(el.dataset.idx);
  if(weekData.gastos&&weekData.gastos[di]&&weekData.gastos[di][i]){
    const v=el.textContent.trim();
    if(v){weekData.gastos[di][i].desc=v;saveDB();}
    else el.textContent=weekData.gastos[di][i].desc;
  }
}
function updateGastoMonto(el){
  const di=dayIdx();
  const i=parseInt(el.dataset.idx);
  if(weekData.gastos&&weekData.gastos[di]&&weekData.gastos[di][i]){
    // Salir sin cambiar nada no debe reinterpretar el texto
    if(el.textContent.trim()==='$'+weekData.gastos[di][i].monto.toLocaleString())return;
    const val=parseMonto(el.textContent);
    if(val>0){
      weekData.gastos[di][i].monto=val;
      saveDB();renderGastosTotals(di);
    } else {
      el.textContent='$'+weekData.gastos[di][i].monto.toLocaleString();
    }
  }
}

// ── MINI CALENDAR ────────────────────────────
let calYear=today.getFullYear();
let calMonth=today.getMonth();

const CAL_DIAS_ES=['L','M','M','J','V','S','D'];
const CAL_DIAS_EN=['M','T','W','T','F','S','S'];
const CAL_MESES_ES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const CAL_MESES_EN=['January','February','March','April','May','June','July','August','September','October','November','December'];
let CAL_DIAS=CAL_DIAS_ES;
let CAL_MESES=CAL_MESES_ES;

function buildCalendar(){
  const lbl=document.getElementById('cal-month-lbl');
  const body=document.getElementById('cal-body');
  if(!lbl||!body)return;
  lbl.textContent=CAL_MESES[calMonth]+' '+calYear;

  const firstDay=new Date(calYear,calMonth,1).getDay();
  const offset=firstDay===0?6:firstDay-1;
  const daysInMonth=new Date(calYear,calMonth+1,0).getDate();
  const daysInPrev=new Date(calYear,calMonth,0).getDate();
  const todayStr=dk(today);
  const activeStr=dk(activeDate);

  let h='<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;margin-bottom:2px;">';
  CAL_DIAS.forEach(d=>{h+='<div style="font-size:9px;color:var(--text3);font-weight:500;padding:2px 0;">'+d+'</div>';});
  h+='</div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;">';

  // Prev month filler
  for(let i=offset-1;i>=0;i--){
    h+='<div style="font-size:11px;color:var(--border);padding:3px 0;">'+(daysInPrev-i)+'</div>';
  }

  // Current month
  for(let d=1;d<=daysInMonth;d++){
    const dateStr=calYear+'-'+String(calMonth+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
    const isToday=dateStr===todayStr;
    const isActive=dateStr===activeStr;
    let st='font-size:11px;padding:3px 0;border-radius:6px;cursor:pointer;display:block;width:100%;';
    if(isActive)st+='background:var(--mauve);color:#fff;font-weight:500;';
    else if(isToday)st+='background:var(--mauve-l);color:var(--mauve-d);font-weight:500;';
    else st+='color:var(--text2);';
    h+='<div style="'+st+'" onclick="calGoTo('+calYear+','+calMonth+','+d+')">'+d+'</div>';
  }

  // Next month filler
  const total=offset+daysInMonth;
  const remaining=total%7===0?0:7-(total%7);
  for(let d=1;d<=remaining;d++){
    h+='<div style="font-size:11px;color:var(--border);padding:3px 0;">'+d+'</div>';
  }
  h+='</div>';
  body.innerHTML=h;
  // Also update mobile cal if exists
  const lblM=document.getElementById('cal-month-lbl-m');
  const bodyM=document.getElementById('cal-body-m');
  if(lblM)lblM.textContent=CAL_MESES[calMonth]+' '+calYear;
  if(bodyM)bodyM.innerHTML=h;
}

let _calGoSeq=0;
async function calGoTo(y,m,d){
  const seq=++_calGoSeq;
  const date=new Date(y,m,d);
  const days=getWeekDays(date);
  const key='week_'+dk(days[0]);
  const sameWeek=key===wid();
  flushWeekSaves(); // que lo pendiente entre antes de volver a leer
  // Cargar primero y cambiar de semana después: así lo que se escriba
  // mientras carga se queda en la semana que se está viendo
  let found=null;
  try{
    if(db){
      if(!sameWeek){
        const snap=await userCol().doc(key).get();
        if(snap.exists)found=snap.data();
      }
      await loadPendingTasks();
    }
  }catch(e){console.error('calGoTo load error:',e);return;}
  if(seq!==_calGoSeq)return; // se eligió otra fecha mientras cargaba
  activeDate=date;
  weekDays=days;
  if(!sameWeek){
    // Juntar con lo que hubiera quedado sin guardar de esa semana
    weekData={tasks:[],focus:{},focusDone:{},focusDeleted:{},events:{},workout:{},gastos:{}};
    _loadedWeek=null;
    adoptWeek(key,found);
  }
  if(document.getElementById('ev-date'))document.getElementById('ev-date').value=dk(activeDate);
  subscribeDB();
  buildCalendar();
  renderDay();
}

function calPrevMonth(){
  calMonth--;
  if(calMonth<0){calMonth=11;calYear--;}
  buildCalendar();
}

function calNextMonth(){
  calMonth++;
  if(calMonth>11){calMonth=0;calYear++;}
  buildCalendar();
}

let calOpen=true;
function toggleCal(){
  calOpen=!calOpen;
  const body=document.getElementById('cal-body');
  const btn=document.getElementById('cal-toggle-btn');
  if(body)body.style.display=calOpen?'':'none';
  if(btn)btn.textContent=calOpen?'▴':'▾';
}

function initCalResponsive(){
  const isMobile=window.innerWidth<=600;
  const btn=document.getElementById('cal-toggle-btn');
  const body=document.getElementById('cal-body');
  if(btn)btn.style.display=isMobile?'block':'none';
  if(isMobile&&calOpen===true){
    calOpen=false;
    if(body)body.style.display='none';
    if(btn)btn.textContent='▾';
  }
}

window.addEventListener('resize',initCalResponsive);

