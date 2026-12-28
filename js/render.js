// ── RENDER ─────────────────────────────────
const _dragHandleSVG='<svg width="12" height="10" viewBox="0 0 12 10" fill="currentColor"><rect y="0" width="12" height="1.5" rx=".75"/><rect y="4" width="12" height="1.5" rx=".75"/><rect y="8" width="12" height="1.5" rx=".75"/></svg>';
let _dragSrcId=null;
function setWeekRange(){
  
  const wr=isEn()
    ?(MES[weekDays[0].getMonth()]+' '+weekDays[0].getDate()+' — '+MES[weekDays[6].getMonth()]+' '+weekDays[6].getDate())
    :('Semana '+weekDays[0].getDate()+' de '+MES[weekDays[0].getMonth()]+' — '+weekDays[6].getDate()+' de '+MES[weekDays[6].getMonth()]);
  document.getElementById('week-range').textContent=wr;
}

function buildNav(){
  const nav=document.getElementById('wk-nav');nav.innerHTML='';
  weekDays.forEach((d,i)=>{
    const isT=dk(d)===dk(today);const isA=dk(d)===dk(activeDate);
    const dt=tasksForDay(i);const df=focusForDay(i);
    const has=dt.filter(t=>t.addedOnDay===i).length>0||df[1]||df[2]||df[3]||((weekData.events||{})[i]&&weekData.events[i].length>0)||(gcalEvts[dk(d)]&&gcalEvts[dk(d)].length>0);
    const btn=document.createElement('div');
    btn.className='wk-btn'+(isA?' active':'')+(isT?' istoday':'')+(has?' has-data':'');
    btn.innerHTML='<span class="wdn">'+DS[d.getDay()]+'</span><span class="wdnum">'+d.getDate()+'</span><span class="wdot"></span>';
    btn.onclick=()=>{activeDate=new Date(d);document.getElementById('ev-date').value=dk(d);renderDay();};
    nav.appendChild(btn);
  });

  // Mini nav above gastos
  const miniNav=document.getElementById('wk-nav-mini');
  if(miniNav){
    miniNav.innerHTML='';
    weekDays.forEach((d,i)=>{
      const isT=dk(d)===dk(today);
      const isA=dk(d)===dk(activeDate);
      const col=document.createElement('div');
      col.style.cssText='flex:1;text-align:center;cursor:pointer;padding:6px 2px;border-radius:8px;'+(isA?'background:var(--mauve);':'');
      col.innerHTML='<div style="font-size:9px;font-weight:500;color:'+(isA?'#fff':'var(--text3)')+'">'+DS[d.getDay()]+'</div>'+
        '<div style="font-size:14px;font-weight:'+(isA?'600':'400')+';color:'+(isA?'#fff':(isT?'var(--mauve)':'var(--text)'))+' ">'+d.getDate()+'</div>';
      col.onclick=()=>{activeDate=new Date(d);document.getElementById('ev-date').value=dk(d);renderDay();};
      miniNav.appendChild(col);
    });
  }
}

function buildOv(){
  const ov=document.getElementById('wkov');ov.innerHTML='';
  // Parsear hora: todo el día → -1, formato válido → minutos, inválido → 9999 (al fondo)
  const parseT=t=>{
    if(!t||t==='Todo el día'||t==='All day')return -1;
    const m=t.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if(!m)return 9999;
    let h=parseInt(m[1]);const mn=parseInt(m[2]);const ap=m[3].toUpperCase();
    if(ap==='PM'&&h!==12)h+=12;if(ap==='AM'&&h===12)h=0;
    return h*60+mn;
  };
  weekDays.forEach((d,i)=>{
    const isT=dk(d)===dk(today);
    const col=document.createElement('div');col.className='wcol';
    const n=document.createElement('div');n.className='wovn'+(isT?' today':'');n.textContent=DS[d.getDay()];col.appendChild(n);
    const w=dayWo(i);
    // Orden: wo1 · ha1 · enfoques · eventos por hora · wo2 · ha2
    const _sun='<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-right:3px;flex-shrink:0;"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
    const _moon='<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-right:3px;flex-shrink:0;"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    if(w.wo1){const t=document.createElement('div');t.className='wtag wwo';t.innerHTML=_sun+esc(emoji(w.wo1,WE));col.appendChild(t);}
    if(w.ha1){const t=document.createElement('div');t.className='wtag whb';t.innerHTML=_sun+esc(w.ha1);col.appendChild(t);}
    const df=focusForDay(i);
    const fd=weekData.focusDone||{};
    [1,2,3].forEach(n=>{
      if(df[n]){
        const isDone=fd[String(i)+'_'+String(n)]!==undefined;
        const el=document.createElement('div');
        el.className='wtsk'+(isDone?' done-task':'');
        el.textContent=df[n];
        col.appendChild(el);
      }
    });
    const gcalEvDay=gcalEvts[dk(d)]||[];
    const manualEvDay=dayEvts(i);
    const manualTitles=new Set(manualEvDay.map(e=>(e.title||'').toLowerCase()));
    const allEvs=[
      ...manualEvDay.map((e,idx)=>({...e,_src:'manual',_manualIdx:idx})),
      ...gcalEvDay.filter(e=>!manualTitles.has(e.title.toLowerCase())).map(e=>({...e,_src:'gcal'}))
    ].sort((a,b)=>parseT(a.time)-parseT(b.time));
    allEvs.forEach(ev=>{
      const t=document.createElement('div');
      const isPinned=!!ev.pinned;
      const isGcal=ev._src==='gcal';
      const isManualSynced=ev._src==='manual'&&!!ev.gcalId;
      const isManualOnly=ev._src==='manual'&&!ev.pinned&&!ev.gcalId;
      const isAnchored=isPinned||isManualSynced;
      t.className='wtag wev'+(isAnchored?' anchored':'');
      t.textContent=ev.title;
      if(isAnchored){
        t.style.cursor='default';
      } else if(isGcal){
        t.title=isEn()?'Tap to add to planner':'Toca para agregar al planner';
        t.onclick=()=>pinGCalEvent(i,ev);
      } else if(isManualOnly&&gcalToken){
        t.title=isEn()?'Tap to sync to Google Calendar':'Toca para sincronizar con Google Calendar';
        t.onclick=()=>anchorManualToGCal(i,ev._manualIdx);
      }
      col.appendChild(t);
    });
    if(w.wo2){const t=document.createElement('div');t.className='wtag wwo';t.innerHTML=_moon+esc(w.wo2);col.appendChild(t);}
    if(w.ha2){const t=document.createElement('div');t.className='wtag whb';t.innerHTML=_moon+esc(w.ha2);col.appendChild(t);}
    ov.appendChild(col);
  });
}

// ── CAMBIO DE DÍA ──────────────────────────
// La app puede quedar abierta de un día para otro: al volver, pasa a hoy
let _keepDraftsUntil=0,_checkingDay=false;

// Lo escrito y todavía sin agregar, para que sobreviva al redibujado.
// Solo los campos de captura: workout y hábitos son datos del día y se leen de nuevo.
const DRAFT_IDS=/^(task-in|ev-(title|date|h|m|ap|dur)|gasto-(desc|monto|cat|pago|desde|cat_ss_ss)|sh-cat\d+-in|fi\d)$/;
function captureDrafts(){
  const values=[...document.querySelectorAll('input[id],select[id],textarea[id]')]
    .filter(e=>DRAFT_IDS.test(e.id)&&e.value!=='').map(e=>[e.id,e.value]);
  return {values,focus:document.activeElement?.id||''};
}
function restoreDrafts(d){
  d.values.forEach(([id,v])=>{
    const e=document.getElementById(id);
    if(!e||e.value===v)return;
    e.value=v;
    if(id==='gasto-cat')buildPagoSelect();
  });
  if(d.focus&&document.activeElement?.id!==d.focus)document.getElementById(d.focus)?.focus();
}

// Un renglón a medio editar (o un enfoque) se guarda al salir de él: esperar
function editingInPlace(){
  const e=document.activeElement;
  if(!e)return false;
  if(e.isContentEditable)return true;
  return (e.tagName==='INPUT'||e.tagName==='TEXTAREA')&&(!e.id||/^fi\d$/.test(e.id));
}

async function checkNewDay(){
  const now=new Date();now.setHours(0,0,0,0);
  if(_checkingDay||!currentUser||dk(now)===dk(today)||editingInPlace())return;
  _checkingDay=true;
  const before=new Date(today);
  const follow=dk(activeDate)===dk(before); // si veo otro día a propósito, ahí me quedo
  const dateInput=document.getElementById('ev-date');
  try{
    today.setTime(now.getTime());
    _keepDraftsUntil=Date.now()+5000;
    if(dateInput&&dateInput.value===dk(before))dateInput.value='';
    if(calMonth===before.getMonth()&&calYear===before.getFullYear()){calMonth=now.getMonth();calYear=now.getFullYear();}
    if(follow){
      await calGoTo(now.getFullYear(),now.getMonth(),now.getDate());
      if(dk(activeDate)!==dk(now))today.setTime(before.getTime()); // no cargó: reintentar luego
    } else renderDay();
    buildCalendar();
    if(dateInput&&!dateInput.value)dateInput.value=dk(activeDate);
  } finally {_checkingDay=false;}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkNewDay();});
window.addEventListener('focus',()=>checkNewDay());
window.addEventListener('pageshow',()=>checkNewDay());
document.addEventListener('focusout',()=>setTimeout(checkNewDay,300));
setInterval(checkNewDay,60*1000);

function renderDay(){
  const drafts=Date.now()<_keepDraftsUntil?captureDrafts():null;
  if(!_suppressSSReset) resetSmartSelects();
  _suppressSSReset=false;
  const di=dayIdx();

  document.getElementById('active-date').textContent=isEn()
    ?(DIAS[activeDate.getDay()]+', '+MES[activeDate.getMonth()]+' '+activeDate.getDate())
    :(DIAS[activeDate.getDay()]+', '+activeDate.getDate()+' de '+MES[activeDate.getMonth()]);
  setWeekRange();buildNav();buildOv();
  if(setupCfg&&setupCfg.lang)updateGastosLang(setupCfg.lang);
  renderTasks(di);renderFocus(di);renderEvts(di);renderWo(di);updateProg(di);renderSh();renderGastos(di);
  initSmartSelects();
  if(drafts)restoreDrafts(drafts);
}

function renderTasks(di){
  const list=document.getElementById('task-list');list.innerHTML='';
  const allTasks=tasksForDay(di);
  // Category filter chips
  const fc=document.getElementById('cat-filters');
  if(fc){
    const hasCat=allTasks.some(t=>t.cat);
    if(hasCat){
      const cats=['all','personal','familia','casa','trabajo','social','otro'];
      fc.innerHTML=cats.map(c=>{
        const active=taskCatFilter===c;const col=CATS[c]?.color||'';
        const lbl=c==='all'?(isEn()?'All':'Todos'):CATS[c].label;
        return '<button class="cat-fbtn'+(active?' active':'')+'" onclick="setCatFilter(\''+c+'\')" style="'+(active?(c==='all'?'background:var(--text2);color:#fff;border-color:var(--text2)':'background:'+col+';color:#fff;border-color:'+col):(c!=='all'?'border-color:'+col+';color:'+col:''))+'">'+lbl+'</button>';
      }).join('');
    }else{fc.innerHTML='';taskCatFilter='all';}
  }
  const tasks=taskCatFilter==='all'?allTasks:allTasks.filter(t=>t.cat===taskCatFilter);
  const carried=tasks.filter(t=>t.addedOnDay<di);
  const undoneCarried=carried.filter(t=>t.doneOnDay===undefined);
  const ch=document.getElementById('ch');
  if(undoneCarried.length){ch.style.display='block';ch.textContent=undoneCarried.length+' pendiente'+(undoneCarried.length>1?'s':'')+' sin completar del día anterior';}
  else ch.style.display='none';
  const displayTasks=[...tasks].sort((a,b)=>(a.doneOnDay!==undefined?1:0)-(b.doneOnDay!==undefined?1:0));
  const undoneDisplay=displayTasks.filter(t=>t.doneOnDay===undefined);
  displayTasks.forEach(t=>{
    const isDone=t.doneOnDay!==undefined;const isCar=t.addedOnDay<di;
    const d=document.createElement('div');d.className='task-item'+(isCar?' carried':'');
    const tid=t.id;
    const catColor=t.cat?CATS[t.cat]?.color:'';
    const catBar=catColor?'<div class="cat-bar" style="background:'+catColor+'"></div>':'';
    const catLbl=t.cat&&!isDone?'<div class="task-cat-lbl" style="color:'+catColor+'">'+CATS[t.cat].label+'</div>':'';
    const handleEl=isDone?'<div style="width:20px;flex-shrink:0;"></div>':'<div class="drag-handle">'+_dragHandleSVG+'</div>';
    const textWrap='<div style="flex:1;min-width:0;"><span class="tt'+(isDone?' done':'')+'" contenteditable="true" spellcheck="false" data-id="'+t.id+'" onblur="updateTaskText(this)">'+esc(t.text)+'</span>'+(isCar&&!isDone?'<span class="cbadge">anterior</span>':'')+catLbl+'</div>';
    d.setAttribute('data-task-id',t.id);
    d.innerHTML=handleEl+catBar+'<div class="cb'+(isDone?' done':'')+'" data-id="'+t.id+'" onclick="toggleTask(this)"><svg class="ck" viewBox="0 0 8 8"><polyline points="1,4 3,6 7,2" fill="none" stroke="white" stroke-width="1.5"/></svg></div>'+textWrap+'<button class="dx" data-id="'+t.id+'" onclick="deleteTask(this)">×</button>';
    // Drag & drop (undone tasks only)
    if(!isDone){
      const handle=d.querySelector('.drag-handle');
      _setupTaskDrag(handle,d,t.id,di);
    }
    list.appendChild(d);
  });
}

function _setupTaskDrag(handle,item,id,di){
  handle.draggable=true;
  handle.addEventListener('dragstart',e=>{
    _dragSrcId=id;e.dataTransfer.effectAllowed='move';
    e.dataTransfer.setData('text/plain','');
    item.classList.add('is-dragging');
  });
  handle.addEventListener('dragend',()=>{
    item.classList.remove('is-dragging');
    document.querySelectorAll('.task-item.drag-over').forEach(el=>el.classList.remove('drag-over'));
  });
  item.addEventListener('dragover',e=>{e.preventDefault();item.classList.add('drag-over');});
  item.addEventListener('dragleave',()=>item.classList.remove('drag-over'));
  item.addEventListener('drop',e=>{
    e.preventDefault();item.classList.remove('drag-over');
    if(_dragSrcId&&_dragSrcId!==id)reorderTask(_dragSrcId,id,di);
  });
  // Touch
  let _tc=null,_lastTarget=null;
  handle.addEventListener('touchstart',e=>{
    _dragSrcId=id;
    const t=e.touches[0];
    _tc=item.cloneNode(true);
    _tc.style.cssText='position:fixed;opacity:.75;pointer-events:none;z-index:99999;width:'+item.offsetWidth+'px;left:'+(t.clientX-20)+'px;top:'+(t.clientY-20)+'px;background:var(--bg);border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.18);';
    document.body.appendChild(_tc);item.style.opacity='.4';
  },{passive:true});
  handle.addEventListener('touchmove',e=>{
    if(!_tc)return;const t=e.touches[0];
    _tc.style.left=(t.clientX-20)+'px';_tc.style.top=(t.clientY-20)+'px';
    _tc.style.display='none';const el=document.elementFromPoint(t.clientX,t.clientY);_tc.style.display='';
    document.querySelectorAll('.task-item.drag-over').forEach(el=>el.classList.remove('drag-over'));
    _lastTarget=el?.closest('.task-item[data-task-id]')||null;
    if(_lastTarget&&_lastTarget!==item)_lastTarget.classList.add('drag-over');
  },{passive:true});
  handle.addEventListener('touchend',()=>{
    _tc?.remove();_tc=null;item.style.opacity='';
    document.querySelectorAll('.task-item.drag-over').forEach(el=>el.classList.remove('drag-over'));
    const dstId=_lastTarget?.dataset.taskId;
    if(dstId&&dstId!==id)reorderTask(id,dstId,di);
    _lastTarget=null;_dragSrcId=null;
  });
}

function reorderTask(srcId,dstId,di){
  if(!weekData.tasks)weekData.tasks=[];
  const all=weekData.tasks;
  const visible=tasksForDay(di).filter(t=>t.doneOnDay===undefined);
  const toImport=visible.filter(t=>t.fromPrevWeek&&!all.find(wt=>wt.id===t.id));
  [...toImport].reverse().forEach(t=>all.unshift({id:t.id,text:t.text,addedOnDay:-1,...(t.cat?{cat:t.cat}:{})}));
  const srcIdx=all.findIndex(t=>t.id===srcId);
  if(srcIdx===-1)return;
  const [item]=all.splice(srcIdx,1);
  const dstIdx=all.findIndex(t=>t.id===dstId);
  if(dstIdx===-1){all.push(item);}else{all.splice(dstIdx,0,item);}
  saveDB();renderTasks(di);
}

function updateProg(di){
  const tasks=tasksForDay(di);const done=tasks.filter(t=>t.doneOnDay!==undefined).length;
  const pct=tasks.length?Math.round(done/tasks.length*100):0;
  document.getElementById('prog-fill').style.width=pct+'%';
  
  document.getElementById('prog-lbl').textContent=(isEn()?'Day progress':'Progreso del día')+': '+pct+'%';
}

function toggleTask(el){
  const id=el.dataset.id;const di=dayIdx();
  const t=(weekData.tasks||[]).find(t=>t.id===id);
  // Also check pendingTasks
  const pt=pendingTasks.find(p=>p.id===id);
  if(t&&t.doneOnDay!==undefined&&!pt&&!_pendingLoaded){
    // Desmarcar antes de que carguen los pendientes: anotarlo para cuando lleguen
    Object.assign(pendingEntry(id),{done:false,doneDate:undefined});
  }
  if(t&&doneInLaterWeek(t,pt,dk(weekDays[6]))){
    // Se completó en otra semana: desmarcar la regresa a pendiente en las dos
    pt.done=false;delete pt.doneDate;savePendingTasks();
  } else if(t){
    if(t.doneOnDay!==undefined){
      delete t.doneOnDay;
      // Restore to pending if undone
      if(pt===undefined&&_pendingLoaded){
        addPendingTask(id,t.text,dk(weekDays[t.addedOnDay]||activeDate),t.cat||'');
      }else if(pt?.done){
        pt.done=false;
        delete pt.doneDate;
        savePendingTasks();
      }
    }else{
      t.doneOnDay=di;
      resolvePendingTask(id);
    }
    saveDB();
  } else if(pt){
    // Task from a previous week - toggle done in pendingTasks
    if(pt.done){
      pt.done=false;
      delete pt.doneDate;
      savePendingTasks();
    } else {
      resolvePendingTask(id);
    }
  }
  renderTasks(di);updateProg(di);buildNav();buildOv();
}
function updateTaskText(el){
  const id=el.dataset.id;const newText=el.textContent.trim();
  const t=(weekData.tasks||[]).find(t=>t.id===id);
  const pt=pendingTasks.find(p=>p.id===id);
  if(!newText)return;
  if(t){
    t.text=newText;saveDB();
    const pt=pendingEntry(id);
    if(pt){pt.text=newText;savePendingTasks();}
  } else if(pt&&pt.text!==newText){
    // Arrastrada de otra semana: vive en pendientes. textEdited hace que
    // también se vea así en su semana original (que no se reescribe).
    pt.text=newText;pt.textEdited=true;savePendingTasks();
  }
}
function deleteTask(el){
  const id=el.dataset.id;const di=dayIdx();
  const t=(weekData.tasks||[]).find(t=>t.id===id);
  if(t){t.deletedOnDay=di;saveDB();}
  resolvePendingTask(id, true);
  renderTasks(di);updateProg(di);buildNav();buildOv();
}
function moveTask(id, dir){
  dir=parseInt(dir);
  const di=dayIdx();
  if(!weekData.tasks)weekData.tasks=[];
  const allTasks=weekData.tasks;
  const visible=tasksForDay(di).filter(t=>t.doneOnDay===undefined);
  const idx=visible.findIndex(t=>t.id===id);
  const ni=idx+dir;
  if(idx===-1||ni<0||ni>=visible.length)return;
  // Import carry-overs into weekData.tasks
  const toImport=visible.filter(t=>t.fromPrevWeek&&!allTasks.find(wt=>wt.id===t.id));
  [...toImport].reverse().forEach(t=>allTasks.unshift({id:t.id,text:t.text,addedOnDay:-1,...(t.cat?{cat:t.cat}:{})}));
  // Move by ID: remove from current position, insert before/after target
  const targetId=visible[ni].id;
  const srcIdx=allTasks.findIndex(t=>t.id===id);
  if(srcIdx===-1)return;
  const[item]=allTasks.splice(srcIdx,1);
  const dstIdx=allTasks.findIndex(t=>t.id===targetId);
  if(dstIdx===-1){allTasks.push(item);}
  else if(dir<0){allTasks.splice(dstIdx,0,item);}
  else{allTasks.splice(dstIdx+1,0,item);}
  saveDB();
  renderTasks(di);
}

function flashInvalid(el){
  if(!el)return;
  el.style.borderColor='#c0392b';
  el.style.background='rgba(192,57,43,0.06)';
  el.focus();
  setTimeout(()=>{el.style.borderColor='';el.style.background='';},2000);
}

function setNewCat(cat){
  taskNewCat=taskNewCat===cat?'':cat;
  document.querySelectorAll('#cat-sel button').forEach(b=>{
    const bc=b.dataset.cat;const active=taskNewCat===bc;const col=CATS[bc]?.color||'';
    b.style.background=active?col:'';b.style.color=active?'#fff':'';b.style.borderColor=active?col:'var(--border)';
  });
}
function setCatFilter(cat){
  taskCatFilter=cat;renderTasks(dayIdx());
}
function addTask(){
  const inp=document.getElementById('task-in');const v=inp.value.trim();if(!v){flashInvalid(inp);return;}
  const di=dayIdx();if(!weekData.tasks)weekData.tasks=[];
  const id='t'+Date.now();
  const task={id,text:v,addedOnDay:di};if(taskNewCat)task.cat=taskNewCat;
  weekData.tasks.push(task);
  saveDB();
  addPendingTask(id, v, dk(activeDate), taskNewCat);
  taskNewCat='';
  document.querySelectorAll('#cat-sel button').forEach(b=>{b.style.background='';b.style.color='';b.style.borderColor='var(--border)';});
  renderTasks(di);buildNav();inp.value='';
}

function renderFocus(di){
  [1,2,3].forEach(n=>{const s=document.getElementById('fs'+n);if(s)s.querySelector('input').value='';});
  renderBubbles(di);
}

function makeBubble(inp,num){
  const v=inp.value.trim();
  if(!v)return;
  const di=dayIdx();
  if(!weekData.focus)weekData.focus={};
  if(!weekData.focus[di])weekData.focus[di]={};
  weekData.focus[di][num]=v;
  // Un enfoque nuevo empieza pendiente, aunque el hueco tuviera una marca anterior
  if(weekData.focusDone)delete weekData.focusDone[String(di)+'_'+num];
  inp.value='';
  saveDB();
  renderBubbles(di);
  buildNav();
}

function editBubble(n,di){
  const f=focusForDay(di);
  const inp=document.createElement('input');
  inp.type='text';
  inp.value=f[n]||'';
  inp.className='finput';
  inp.style.cssText='flex:1;font-size:13px;';
  const bub=document.querySelector('.fbub[data-n="'+n+'"]');
  if(!bub)return;
  bub.innerHTML='';
  bub.appendChild(inp);
  bub.onclick=null;
  inp.focus();
  inp.select();
  inp.onblur=()=>{
    const v=inp.value.trim();
    if(v){
      if(!weekData.focus)weekData.focus={};
      if(!weekData.focus[di])weekData.focus[di]={};
      weekData.focus[di][n]=v;
      saveDB();
    }
    renderBubbles(di);
    buildOv();
  };
  inp.onkeydown=(e)=>{if(e.key==='Enter')inp.blur();if(e.key==='Escape'){inp.value=f[n]||'';inp.blur();}};
}

function renderBubbles(di){
  const c=document.getElementById('fbubb');c.innerHTML='';
  const f=focusForDay(di);
  [1,2,3].forEach(n=>{
    if(f[n]){
      const b=document.createElement('div');
      const isDone=!!(weekData.focusDone&&weekData.focusDone[String(di)+'_'+String(n)]!==undefined);
      b.className='fbub'+(isDone?' tachado':'');
      b.setAttribute('data-n',n);
      b.setAttribute('data-di',di);
      b.title=isEn()?'Click to edit, tap ✓ to complete':'Click para editar, toca ✓ para completar';
      b.innerHTML=
        '<span onclick="event.stopPropagation();toggleFdone('+n+','+di+')" style="margin-right:5px;opacity:0.5;font-size:11px;">'+(isDone?'↩':'✓')+'</span>'+
        '<span onclick="editBubble('+n+','+di+')" style="flex:1;cursor:text;">'+esc(f[n])+'</span>'+
        '<span style="font-size:11px;margin-left:4px;opacity:0.5;" onclick="event.stopPropagation();delFocus(this)" data-n="'+n+'">✕</span>';
      b.style.cssText='display:flex;align-items:center;gap:2px;';
      c.appendChild(b);
      const s=document.getElementById('fs'+n);if(s)s.style.display='none';
    } else {
      const s=document.getElementById('fs'+n);if(s){s.style.display='block';s.querySelector('input').value='';}
    }
  });
}

function toggleFdone(num,di){
  if(!weekData.focusDone)weekData.focusDone={};
  const k=String(di)+'_'+String(num);
  if(weekData.focusDone[k]!==undefined){delete weekData.focusDone[k];}
  else{weekData.focusDone[k]=true;}
  saveDB();renderBubbles(di);
}

function delFocus(el){
  const num=parseInt(el.dataset.n);
  const di=dayIdx();
  if(!weekData.focus)weekData.focus={};
  if(!weekData.focus[di])weekData.focus[di]={};
  weekData.focus[di][num]='';
  if(weekData.focusDone)delete weekData.focusDone[String(di)+'_'+num];
  saveDB();renderBubbles(di);buildNav();
}

function renderEvts(di){
  const list=document.getElementById('ev-list');
  const gcal=(gcalEvts[dk(weekDays[di])]||[]).map(e=>({...e,src:'gcal'}));
  const manual=dayEvts(di).map((e,i)=>({...e,src:'manual',idx:i}));
  const ts=t=>{if(!t||t==='Todo el día')return -1;const p=t.includes('PM');const pts=t.replace(/AM|PM/,'').trim().split(':');let h=parseInt(pts[0]);if(p&&h!==12)h+=12;if(!p&&h===12)h=0;return h*60+parseInt(pts[1]||0);};
  // Deduplicate: if same title exists in both gcal and manual, prefer gcal
  const gcalTitles=new Set(gcal.map(e=>e.title.toLowerCase()));
  const manualFiltered=manual.filter(e=>!gcalTitles.has(e.title.toLowerCase()));
  const all=[...gcal,...manualFiltered].sort((a,b)=>ts(a.time)-ts(b.time));
  list.innerHTML='';
  if(!all.length){list.innerHTML='<div class="ev-empty">'+(isEn()?'No events for this day':'Sin eventos para este día')+'</div>';return;}
  all.forEach(ev=>{
    const d=document.createElement('div');d.className='ev-item';
    let del='';
    if(ev.src==='manual')del='<button class="ev-del" data-idx="'+ev.idx+'" data-di="'+di+'" onclick="delManualEv(this)">×</button>';
    else if(ev.src==='gcal'&&ev.gcalId)del='<button class="ev-del" data-gid="'+esc(ev.gcalId)+'" onclick="delGCalEv(this)">×</button>';
    const isManual=ev.src==='manual';
    const hasGcal=!!(ev.gcalId);
    let timeDisplay=ev.time;
    if(ev.durMins>0&&ev.time&&ev.time!=='Todo el día'&&ev.time!=='All day'){
      const p=ev.time.includes('PM');const pts=ev.time.replace(/AM|PM/,'').trim().split(':');
      let sh=parseInt(pts[0]);const sm=parseInt(pts[1]||0);
      if(p&&sh!==12)sh+=12;if(!p&&sh===12)sh=0;
      const totalEnd=sh*60+sm+ev.durMins;
      const eh=Math.floor(totalEnd/60)%24;const em=totalEnd%60;
      const eap=eh>=12?'PM':'AM';const eh12=eh===0?12:eh>12?eh-12:eh;
      timeDisplay=ev.time+' – '+eh12+':'+String(em).padStart(2,'0')+' '+eap;
    }
    const editable=isManual||hasGcal;
    let evAttrs=editable?' contenteditable="true" spellcheck="false" onblur="updateEvText(this)"':'';
    if(isManual)evAttrs+=' data-idx="'+ev.idx+'"';
    if(hasGcal)evAttrs+=' data-gcalid="'+esc(ev.gcalId)+'"';
    if(!isManual&&hasGcal)evAttrs+=' data-di="'+di+'"';
    d.innerHTML='<div class="ev-time">'+esc(timeDisplay)+'</div><div class="ev-dot"></div><div class="ev-title"'+evAttrs+'>'+esc(ev.title)+'</div>'+del;
    list.appendChild(d);
  });
}

function updateEvText(el){
  const newTitle=el.textContent.trim();
  if(!newTitle){renderEvts(dayIdx());return;}
  const di=dayIdx();
  const idx=el.dataset.idx!==undefined?parseInt(el.dataset.idx):-1;
  const gcalId=el.dataset.gcalid||'';
  if(idx>=0&&weekData.events&&weekData.events[di]&&weekData.events[di][idx]){
    weekData.events[di][idx].title=newTitle;
    saveDB();
  }
  if(gcalId)patchGCalEv(gcalId,newTitle);
}
async function patchGCalEv(gcalId,title){
  if(!gcalToken||!gcalId)return;
  try{
    const r=await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events/'+gcalId,{
      method:'PATCH',
      headers:{Authorization:'Bearer '+gcalToken,'Content-Type':'application/json'},
      body:JSON.stringify({summary:title})
    });
    if(r.status===401){gcalToken=null;localStorage.removeItem('gct');localStorage.removeItem('gct_exp');showToast(isEn()?'Reconnect Google Calendar to sync':'Reconecta Google Calendar para sincronizar');return;}
    if(!r.ok){console.error('GCal patch failed:',r.status);return;}
    setTimeout(()=>fetchGCal(),1000);
  }catch(e){console.error('patchGCalEv error:',e);}
}
function delManualEv(el){
  const idx=parseInt(el.dataset.idx);const di=parseInt(el.dataset.di);
  if(weekData.events&&weekData.events[di])weekData.events[di].splice(idx,1);
  saveDB();renderEvts(di);buildOv();
}

async function delGCalEv(el){
  const gid=el.dataset.gid;if(!gcalToken||!gid)return;
  if(!confirm('¿Eliminar este evento de Google Calendar?'))return;
  // Remove visually immediately
  const evItem=el.closest('.ev-item');
  if(evItem)evItem.remove();
  // Track as deleted so fetchGCal won't restore it
  deletedGCalIds.add(gid);
  // Remove from ALL days in gcalEvts cache
  Object.keys(gcalEvts).forEach(k=>{
    gcalEvts[k]=gcalEvts[k].filter(e=>e.gcalId!==gid);
  });
  buildOv(); // update weekly overview instantly
  try{
    const r=await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events/'+gid,{
      method:'DELETE',
      headers:{Authorization:'Bearer '+gcalToken}
    });
    if(r.status===401){gcalToken=null;localStorage.removeItem('gct');localStorage.removeItem('gct_exp');return;}
    if(r.ok||r.status===204){
      console.log('✅ GCal event deleted:', gid);
    } else {
      console.error('GCal delete failed:',r.status);
    }
  }catch(e){console.error('delGCalEv error:',e);}
}

function getEvDurMins(){
  const sel=document.getElementById('ev-dur');
  return sel?parseInt(sel.value)||60:60;
}

function addEv(){
  const dateIn=document.getElementById('ev-date');
  const h=document.getElementById('ev-h').value;
  const m=document.getElementById('ev-m').value;
  const ap=document.getElementById('ev-ap').value;
  const durMins=getEvDurMins();
  const titleIn=document.getElementById('ev-title');
  const evTitle=titleIn.value.trim();
  if(!evTitle){flashInvalid(titleIn);return;}
  const targetDate=dateIn.value||dk(activeDate);
  const tdi=weekDays.findIndex(d=>dk(d)===targetDate);
  if(tdi<0){
    // Date outside current week - save to that week's Firebase doc
    if(db){
      const targetWeekDays=getWeekDays(new Date(targetDate+'T12:00:00'));
      const targetWid='week_'+dk(targetWeekDays[0]);
      userCol().doc(targetWid).get().then(snap=>{
        const data=snap.exists?snap.data():{tasks:[],focus:{},events:{},workout:{},gastos:{}};
        const targetTdi=targetWeekDays.findIndex(d=>dk(d)===targetDate);
        if(!data.events)data.events={};
        if(!data.events[targetTdi])data.events[targetTdi]=[];
        data.events[targetTdi].push({time:h+':'+m+' '+ap,title:evTitle,durMins});
        return userCol().doc(targetWid).set(data);
      }).then(()=>{showToast(isEn()?'Event saved ✓':'Evento guardado ✓');})
        .catch(e=>{console.error('Error saving event to other week:',e);showToast(isEn()?'Could not save event, try again':'No se pudo guardar el evento, intenta de nuevo');});
    }
    if(gcalToken)createGCalEv(evTitle,targetDate,h,m,ap,durMins);
    titleIn.value='';
    const evLng=isEn();
    const td=new Date(targetDate+'T12:00:00');
    document.getElementById('gcal-note').textContent=(evLng?'Saved for ':'Guardado para el ')+DIAS[td.getDay()]+' '+td.getDate();
    setTimeout(()=>document.getElementById('gcal-note').textContent='',3000);
    return;
  }
  if(!weekData.events)weekData.events={};
  if(!weekData.events[tdi])weekData.events[tdi]=[];
  const evObj={time:h+':'+m+' '+ap,title:evTitle,durMins};
  weekData.events[tdi].push(evObj);
  saveDB();
  if(gcalToken&&targetDate){
    createGCalEv(evTitle,targetDate,h,m,ap,durMins,evObj).then(id=>{if(id){evObj.gcalId=id;saveDB();}});
  }
  const di=dayIdx();renderEvts(di);buildNav();buildOv();titleIn.value='';
  if(tdi!==di){
    document.getElementById('gcal-note').textContent=(isEn()?'Saved for ':'Guardado para el ')+DIAS[weekDays[tdi].getDay()]+' '+weekDays[tdi].getDate();
    setTimeout(()=>document.getElementById('gcal-note').textContent='',3000);
  }
}

function setSelectVal(id, val){
  const sel=document.getElementById(id);
  if(!sel)return;
  if(!val){
    sel.value='';
    const wrap=document.getElementById(id+'_ss');
    if(wrap){const inp=wrap.querySelector('input.ss-input');if(inp&&inp!==document.activeElement)inp.value='';}
    return;
  }
  if([...sel.options].some(o=>o.value===val)){sel.value=val;}
  else {
    const mapped=WORKOUT_MAP[val]||Object.keys(WORKOUT_MAP).find(k=>WORKOUT_MAP[k]===val);
    const hmapped=HABITO_MAP[val]||Object.keys(HABITO_MAP).find(k=>HABITO_MAP[k]===val);
    const alt=mapped||hmapped;
    if(alt&&[...sel.options].some(o=>o.value===alt)){sel.value=alt;}
    else{const opt=new Option(val,val);sel.add(opt);sel.value=val;}
  }
  const wrap=document.getElementById(id+'_ss');
  if(wrap){const inp=wrap.querySelector('input.ss-input');if(inp&&inp!==document.activeElement)inp.value=sel.value;}
}
function renderWo(di){
  const w=dayWo(di);
  setSelectVal('wo1',w.wo1);setSelectVal('wo2',w.wo2);
  setSelectVal('ha1',w.ha1);setSelectVal('ha2',w.ha2);
}
function saveWorkout(){
  const di=dayIdx();if(!weekData.workout)weekData.workout={};
  const _v=id=>{
    const wrap=document.getElementById(id+'_ss');
    const inp=wrap?.querySelector('input.ss-input');
    return inp?.value||(document.getElementById(id)?.value||'');
  };
  let wo1=_v('wo1'),wo2=_v('wo2'),ha1=_v('ha1'),ha2=_v('ha2');
  if(wo1&&wo1===wo2)wo2='';
  if(ha1&&ha1===ha2)ha2='';
  weekData.workout[di]={wo1,wo2,ha1,ha2};
  saveDB();buildOv();
}

