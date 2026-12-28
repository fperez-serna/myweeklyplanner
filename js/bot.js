// === BOT DASHBOARD ===

const _BOT_OWNER_UID = 'qsgyQc6CKQbvq039mCHU41lIOsr2';

function openBotDashboard() {
  if (!currentUser || currentUser.uid !== _BOT_OWNER_UID) return;
  document.getElementById('bot-modal').style.display = 'block';
  document.body.style.overflow = 'hidden';
  renderBotHome();
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeBotDashboard() {
  document.getElementById('bot-modal').style.display = 'none';
  document.body.style.overflow = '';
}

function openBotModule(mod) {
  showToast('Próximamente: ' + { sp: 'Semana Perfecta', cuerpo: 'Mi Cuerpo', hogar: 'Mi Hogar', fin: 'Finanzas' }[mod]);
}

// ── luna ─────────────────────────────────

const _GUIA_LUNA = {
  'Luna nueva':        { arquetipo: 'La Hechicera',  significado: 'Fin de un ciclo, comienzo de otro. Momento para retirarte al interior y sentir sin producir.', ritual: 'Diario, meditación, baño con sales, descansar sin culpa' },
  'Luna creciente':    { arquetipo: 'La Doncella',   significado: 'Después de la quietud llega la renovación. Momento ideal para sembrar intenciones e iniciar proyectos.', ritual: 'Escribir objetivos, comenzar nuevos hábitos, caminar en la naturaleza' },
  'Cuarto creciente':  { arquetipo: 'La Doncella',   significado: 'La energía sigue creciendo. Buen momento para dar forma a los proyectos que iniciaste y avanzar con determinación.', ritual: 'Organizar metas, conectar con lo que quieres construir' },
  'Gibosa creciente':  { arquetipo: 'La Madre',      significado: 'La energía alcanza su plenitud. La Madre crea, cuida, enseña y comparte — más allá de la maternidad biológica.', ritual: 'Reuniones con amigas, crear arte, expresar gratitud, conectar' },
  'Luna llena':        { arquetipo: 'La Madre',      significado: 'Máxima expansión. Momento para celebrar, crear, convivir y compartir lo que llevas cultivando.', ritual: 'Círculos de luna, danza, música, agradecer lo que ha florecido' },
  'Gibosa menguante':  { arquetipo: 'La Sabia',      significado: 'La energía empieza a dirigirse hacia adentro. Momento de preguntarte: ¿qué quiero seguir cultivando?', ritual: 'Limpiar espacios, ordenar, escribir lo que deseas soltar' },
  'Cuarto menguante':  { arquetipo: 'La Sabia',      significado: 'Tiempo de soltar lo que ya cumplió su ciclo. La Sabia no se aferra — sabe que dejar ir es parte del crecimiento.', ritual: 'Ordenar la casa, cerrar ciclos, perdonar, compostar' },
  'Luna menguante':    { arquetipo: 'La Sabia',      significado: 'La Luna se acerca a su oscuridad. Prepárate para el descanso y la renovación que viene.', ritual: 'Meditación, descanso, baño ritual, agradecer el ciclo que termina' },
};

function lunaFase() {
  const CICLO = 29.53058867;
  const REF = new Date('2025-01-29T12:36:00Z').getTime();
  const p = ((((Date.now() - REF) / 86400000) % CICLO) + CICLO) % CICLO;
  if (p < 1.85)  return { icon: '🌑', nombre: 'Luna nueva' };
  if (p < 7.38)  return { icon: '🌒', nombre: 'Luna creciente' };
  if (p < 9.22)  return { icon: '🌓', nombre: 'Cuarto creciente' };
  if (p < 14.76) return { icon: '🌔', nombre: 'Gibosa creciente' };
  if (p < 16.61) return { icon: '🌕', nombre: 'Luna llena' };
  if (p < 22.15) return { icon: '🌖', nombre: 'Gibosa menguante' };
  if (p < 23.99) return { icon: '🌗', nombre: 'Cuarto menguante' };
  return          { icon: '🌘', nombre: 'Luna menguante' };
}

// ── ciclo ────────────────────────────────

function calcularCiclo(ultimoInicio, duracionPromedio) {
  const dur = duracionPromedio || 28;
  const inicio = new Date(ultimoInicio + 'T00:00:00');
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const diaCiclo = Math.floor((hoy - inicio) / 86400000) + 1;
  let fase;
  if      (diaCiclo <= 5)   fase = 'Menstrual';
  else if (diaCiclo <= 13)  fase = 'Folicular';
  else if (diaCiclo <= 16)  fase = 'Ovulación';
  else if (diaCiclo <= 23)  fase = 'Lútea Temprana';
  else if (diaCiclo <= dur) fase = 'Lútea Tardía';
  else                      fase = 'Lútea Tardía';
  return { diaCiclo, fase };
}

const _GUIA_CICLO = {
  'Menstrual': {
    icon:     'droplets',
    kw:       'Descanso · hierro · restauración',
    energia:  'Energía baja y hacia adentro. Tu cuerpo está liberando y renovando. No es flojera — es biología.',
    cuerpo:   'El útero se contrae, los niveles de estrógeno y progesterona están en su punto más bajo. Máxima sensibilidad al dolor y al estrés.',
    entreno:  'Yoga suave, caminata, movilidad, stretching. Nada de HIIT ni cargas máximas.',
    nutri:    'Hierro (carne roja, lentejas, espinaca), proteína, omega-3, vitamina C para absorber hierro. Comida caliente y cocida.',
    hacer:    'Descansar sin culpa, introspección, ritual de cuidado propio, delegar lo que puedas.',
    evitar:   'Presión por productividad, ejercicio intenso, cafeína en exceso, azúcar refinada.',
    menu:     { desayuno: 'Avena caliente con plátano, canela y semillas de chía', comida: 'Lentejas guisadas con espinaca y tortillas de maíz', cena: 'Caldo de res con verduras o sopa de pasta ligera' },
  },
  'Folicular': {
    icon:     'sprout',
    kw:       'Energía nueva · creatividad · inicio',
    energia:  'El estrógeno sube progresivamente. Claridad mental, optimismo, ganas de hacer. Mejor momento para aprender cosas nuevas.',
    cuerpo:   'Los folículos crecen, el endometrio se reconstruye. Aumento de dopamina y serotonina — buen humor natural.',
    entreno:  'Gym, fuerza, HIIT, cardio. Tu cuerpo responde muy bien al entrenamiento en esta fase.',
    nutri:    'Proteína para construir músculo, verduras crucíferas (brócoli, coliflor) para metabolizar estrógeno, carbos complejos.',
    hacer:    'Iniciar proyectos, planear la semana, tomar decisiones, socializar, probar cosas nuevas.',
    evitar:   'Sobrecargarte solo porque tienes energía — sigue siendo importante descansar bien.',
    menu:     { desayuno: 'Huevos revueltos con espinaca y tostadas integrales', comida: 'Pollo a la plancha con brócoli al vapor y arroz integral', cena: 'Bowl de atún, aguacate, pepino y semillas' },
  },
  'Ovulación': {
    icon:     'flower-2',
    kw:       'Pico de energía · conexión · fuerza',
    energia:  'Pico hormonal: estrógeno y testosterona en su máximo. Energía, atractivo, elocuencia y confianza en su punto más alto.',
    cuerpo:   'El óvulo se libera. Tu cerebro procesa lenguaje más rápido, tienes más fuerza física y mayor tolerancia al dolor.',
    entreno:  'Tu momento de máximo rendimiento. Levantamientos pesados, HIIT intenso, clases de alta demanda. Aprovéchalo.',
    nutri:    'Antioxidantes (berries, vegetales de color), zinc, fibra. Hidratación extra.',
    hacer:    'Presentaciones, conversaciones difíciles, trabajo en equipo, visibilidad, citas importantes.',
    evitar:   'Aislarte — tu energía social está en su mejor momento.',
    menu:     { desayuno: 'Smoothie de berries, proteína en polvo, espinaca y chía', comida: 'Salmón con ensalada de colores (betabel, zanahoria, pepino)', cena: 'Stir-fry de pollo con verduras y jengibre' },
  },
  'Lútea Temprana': {
    icon:     'target',
    kw:       'Enfoque · orden · profundidad',
    energia:  'La progesterona sube. Energía más hacia adentro, pero aún estable. Ideal para trabajo profundo y atención a los detalles.',
    cuerpo:   'La temperatura corporal sube ~0.5°C. Metabolismo más acelerado — puedes sentir más hambre. El cerebro en modo organización y cierre.',
    entreno:  'Fuerza moderada, yoga, natación, pilates. El cuerpo sigue respondiendo bien pero prefiere consistencia sobre intensidad.',
    nutri:    'Magnesio (reduce síntomas PMS), proteína, carbos complejos. Chocolate negro si hay antojos.',
    hacer:    'Completar proyectos, organizar, trabajo profundo individual, cerrar pendientes.',
    evitar:   'Iniciar demasiadas cosas nuevas — esta fase pide terminar, no empezar.',
    menu:     { desayuno: 'Yogur griego con granola, nueces y miel de abeja', comida: 'Res a la mexicana con frijoles negros y arroz', cena: 'Quesadillas de espinaca con queso panela y guacamole' },
  },
  'Lútea Tardía': {
    icon:     'cloud',
    kw:       'Soltar · cuidado · preparación',
    energia:  'Estrógeno y progesterona bajan. Puede haber sensibilidad emocional, fatiga o niebla mental. Tu sistema nervioso pide menos estímulos.',
    cuerpo:   'El cuerpo prepara la menstruación. Posibles síntomas PMS: retención de líquidos, sensibilidad en senos, cambios de humor.',
    entreno:  'Movimiento suave: caminata, yoga restaurativo, stretching. Escucha a tu cuerpo — si pide descanso, descansa.',
    nutri:    'Magnesio, vitamina B6, calcio. Reduce sodio y cafeína para minimizar retención. Comida cálida y reconfortante.',
    hacer:    'Ritual de cierre de semana, reflexión, limpiar espacios, reducir agenda social.',
    evitar:   'Tomar decisiones grandes, compararte, sobrecargarte de compromisos.',
    menu:     { desayuno: 'Avena con plátano, almendras y cacao en polvo (magnesio)', comida: 'Sopa de verduras caliente con pollo desmenuzado', cena: 'Pasta integral con champiñones salteados y queso cotija' },
  },
};

function cicloKeywords(fase) {
  return (_GUIA_CICLO[fase] || {}).kw || '';
}

// ── main render ──────────────────────────

async function renderBotHome() {
  const now = new Date();
  const hour = now.getHours();
  const dias  = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const nombre = setupCfg?.name ? setupCfg.name.split(' ')[0] : '';

  document.getElementById('bot-date').textContent = `${dias[now.getDay()]} ${now.getDate()} de ${meses[now.getMonth()]}`;

  const di = dayIdx();
  const wo = dayWo(di >= 0 ? di : 0);

  // Ciclo — doc solo tiene ultimoInicio y duracionPromedio, fase se calcula
  let cicloFase = '';
  let cicloDia = 0;
  try {
    const cicloDoc = await userCol().doc('ciclo').get();
    if (cicloDoc.exists) {
      const c = cicloDoc.data();
      if (c.ultimoInicio) {
        const { diaCiclo, fase } = calcularCiclo(c.ultimoInicio, c.duracionPromedio);
        cicloFase = fase;
        cicloDia = diaCiclo;
        document.getElementById('bot-meta').textContent = `Día ${diaCiclo} del ciclo · ${fase}`;
        const kw = cicloKeywords(fase);
        const kwEl = document.getElementById('bot-ciclo-kw');
        if (kwEl && kw) kwEl.textContent = kw;
      }
    }
  } catch(e) { console.warn('ciclo:', e); }

  renderLuna();
  renderDynamicCard(cicloFase, cicloDia, wo.wo1 || '', wo.wo2 || '', hour);
  await renderMenuDia();
  await renderSemanaPerfecta();
  renderCalStats();
  renderFinStats();
}

// ── secciones ────────────────────────────

function renderLuna() {
  const el = document.getElementById('bot-luna-row');
  if (!el) return;
  const luna = lunaFase();
  const guia = _GUIA_LUNA[luna.nombre] || {};
  el.innerHTML = `
    <span style="font-size:20px;line-height:1;flex-shrink:0;">${luna.icon}</span>
    <div style="flex:1;min-width:0;">
      <div style="font-size:12px;font-weight:600;color:var(--text);">${luna.nombre}${guia.arquetipo ? ' · <span style="font-weight:400;">' + guia.arquetipo + '</span>' : ''}</div>
      <div style="font-size:11px;color:var(--text2);margin-top:3px;line-height:1.5;">${guia.significado || ''}</div>
      ${guia.ritual ? `<div style="font-size:10px;color:var(--text3);margin-top:5px;line-height:1.45;">Ritual: ${guia.ritual}</div>` : ''}
    </div>
  `;
}

async function renderMenuDia() {
  const el = document.getElementById('bot-menu-dia');
  if (!el) return;
  const dias = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const hoy = dias[new Date().getDay()];
  let menuTexto = null;
  try {
    const doc = await userCol().doc('menu_semana').get();
    if (doc.exists) menuTexto = doc.data().menu || null;
  } catch(e) {}

  // Extrae sección del día del menú guardado
  const nombresDia = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
  let seccionHoy = null;
  if (menuTexto) {
    const regex = new RegExp(`(${nombresDia.join('|')})\\s*:?\\s*`, 'gi');
    const partes = menuTexto.split(regex).filter(s => s.trim());
    for (let i = 0; i < partes.length; i++) {
      if (partes[i].trim().toLowerCase() === hoy.toLowerCase() && partes[i + 1]) {
        seccionHoy = partes[i + 1].trim();
        break;
      }
    }
    if (!seccionHoy) seccionHoy = menuTexto.slice(0, 300);
  }

  // Filtro por hora del día
  const nowH = new Date().getHours() + new Date().getMinutes() / 60;
  const mostrarDesayuno = nowH < 12;
  const mostrarComida   = nowH < 15.5;

  if (seccionHoy) {
    el.innerHTML = `
      <div style="border-radius:12px;padding:1rem;background:var(--bg2);border:0.5px solid var(--border);">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:10px;">
          <i data-lucide="utensils" style="width:12px;height:12px;stroke:var(--teal);stroke-width:2;flex-shrink:0;"></i>
          <span style="font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.06em;">Menú · ${hoy}</span>
        </div>
        <div style="font-size:12px;color:var(--text2);line-height:1.65;white-space:pre-wrap;">${esc(seccionHoy)}</div>
      </div>
    `;
  } else {
    // Placeholder: primero recetario, luego _GUIA_CICLO como fallback
    const fase = document.getElementById('bot-meta')?.textContent?.split('·')[1]?.trim() || '';
    const faseMap = { 'Menstrual':'menstrual','Folicular':'folicular','Ovulación':'ovulacion','Lútea Temprana':'lutea_temprana','Lútea Tardía':'lutea_tardia' };
    const faseKey = faseMap[fase] || null;

    let desayunoNombre = null, comidaNombre = null, cenaNombre = null;
    let fuenteLabel = '';

    try {
      const recDoc = await userCol().doc('recetario').get();
      const recetas = recDoc.exists ? (recDoc.data().recetas || []) : [];
      if (recetas.length > 0) {
        const seed = new Date().getDate(); // varía cada día del mes
        const filtrar = (tag) => {
          let pool = recetas.filter(r => (r.etiquetas || []).includes(tag));
          // Preferir recetas de la fase actual si las hay
          const porFase = faseKey ? pool.filter(r => (r.etiquetas || []).includes('ideal_' + faseKey)) : [];
          if (porFase.length) pool = porFase;
          return pool.length ? pool[seed % pool.length].nombre : null;
        };
        desayunoNombre = filtrar('desayuno');
        comidaNombre   = filtrar('comida');
        cenaNombre     = filtrar('cena');
        if (desayunoNombre || comidaNombre || cenaNombre) fuenteLabel = 'De tu recetario:';
      }
    } catch(e) {}

    // Fallback a _GUIA_CICLO si no hay recetas con esas etiquetas
    if (!desayunoNombre && !comidaNombre && !cenaNombre) {
      const guia = _GUIA_CICLO[fase];
      const s = guia?.menu;
      if (s) { desayunoNombre = s.desayuno; comidaNombre = s.comida; cenaNombre = s.cena; }
      if (fase) fuenteLabel = `Sugerencia · fase ${fase}:`;
    }

    const mealRow = (label, texto) => texto ? `
      <div style="display:flex;gap:10px;font-size:11px;color:var(--text2);line-height:1.5;">
        <span style="color:var(--text3);min-width:68px;flex-shrink:0;">${label}</span><span>${esc(texto)}</span>
      </div>` : '';

    const meals = [
      mostrarDesayuno ? mealRow('Desayuno', desayunoNombre) : '',
      mostrarComida   ? mealRow('Comida',   comidaNombre)   : '',
                        mealRow('Cena',     cenaNombre),
    ].join('');

    el.innerHTML = `
      <div style="border-radius:12px;padding:1rem;background:var(--bg2);border:0.5px solid var(--border);opacity:.85;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:6px;">
            <i data-lucide="utensils" style="width:12px;height:12px;stroke:var(--text3);stroke-width:2;flex-shrink:0;"></i>
            <span style="font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.06em;">Menú · ${hoy}</span>
          </div>
          <span style="font-size:10px;color:var(--text3);">Dile al bot "genera el menú"</span>
        </div>
        ${meals ? `
        <div style="font-size:10px;color:var(--text3);margin-bottom:8px;font-style:italic;">${fuenteLabel}</div>
        <div style="display:flex;flex-direction:column;gap:6px;">${meals}</div>` : ''}
      </div>
    `;
  }
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

async function renderSemanaPerfecta() {
  const el = document.getElementById('bot-microacciones');
  if (!el) return;

  let semana = null;
  try {
    const doc = await userCol().doc('semana_perfecta').get();
    if (doc.exists) semana = doc.data();
  } catch(e) { console.warn('semana_perfecta:', e); }

  if (!semana || !semana.metaAncla) {
    el.innerHTML = `<div style="font-size:12px;color:var(--text3);padding:4px 0;">Sin Semana Perfecta activa esta semana.</div>`;
    return;
  }

  const ancla = semana.metaAncla?.nombre || semana.metaAncla || '';
  const secundarias = (semana.metasSecundarias || []).map(m => m.nombre || m);
  const semilla     = (semana.metasSemilla || []).map(m => m.nombre || m);
  const intencion   = semana.intencionSemanal || '';

  el.innerHTML = `
    <div style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:.06em;margin-bottom:10px;">Semana Perfecta</div>
    ${intencion ? `<div style="font-size:12px;font-style:italic;color:var(--text2);margin-bottom:10px;line-height:1.55;">"${esc(intencion)}"</div>` : ''}
    <div style="display:flex;flex-direction:column;gap:7px;">
      <div style="display:flex;align-items:flex-start;gap:8px;padding:9px 10px;background:var(--mauve);border-radius:8px;">
        <span style="font-size:11px;color:rgba(255,255,255,.7);white-space:nowrap;padding-top:1px;">Ancla</span>
        <span style="font-size:12px;color:#fff;font-weight:600;flex:1;line-height:1.5;">${esc(ancla)}</span>
      </div>
      ${secundarias.map(n => `
        <div style="display:flex;align-items:flex-start;gap:8px;padding:7px 10px;background:var(--bg2);border:0.5px solid var(--border);border-radius:8px;">
          <span style="font-size:10px;color:var(--text3);white-space:nowrap;padding-top:2px;">2ª</span>
          <span style="font-size:12px;color:var(--text);flex:1;line-height:1.5;">${esc(n)}</span>
        </div>
      `).join('')}
      ${semilla.map(n => `
        <div style="display:flex;align-items:flex-start;gap:8px;padding:5px 10px;border-radius:8px;">
          <span style="font-size:10px;color:var(--text3);white-space:nowrap;padding-top:2px;">·</span>
          <span style="font-size:11px;color:var(--text2);flex:1;line-height:1.5;">${esc(n)}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function renderDynamicCard(fase, diaCiclo, wo1, wo2, hour) {
  const card = document.getElementById('bot-dynamic-card');
  const guia = _GUIA_CICLO[fase];
  const woHoy = [wo1, wo2].filter(Boolean).join(' + ');

  if (guia) {
    // Nutrición: si hay entreno hoy, adapta el consejo
    let nutriTexto = guia.nutri;
    if (woHoy) {
      nutriTexto = hour < 14
        ? `Pre-entreno: carbos + proteína 1-2h antes. Post: proteína en 45 min. ${guia.nutri}`
        : `Post-entreno: proteína dentro de 45 min. ${guia.nutri}`;
    }

    const woRow = woHoy ? `
      <div style="display:flex;align-items:center;gap:7px;margin-top:8px;padding:6px 8px;background:var(--bg);border-radius:8px;border:0.5px solid var(--border);">
        <i data-lucide="dumbbell" style="width:14px;height:14px;stroke:var(--mauve);stroke-width:2;flex-shrink:0;"></i>
        <span style="font-size:12px;color:var(--text);">${woHoy}</span>
      </div>` : '';

    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
        <i data-lucide="${guia.icon}" style="width:14px;height:14px;stroke:var(--mauve);stroke-width:1.75;flex-shrink:0;"></i>
        <span style="font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.06em;">Tu cuerpo hoy · Día ${diaCiclo} · ${fase}</span>
      </div>
      <div style="font-size:12px;color:var(--text2);line-height:1.65;margin-bottom:12px;">${guia.energia}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div style="padding:12px 14px;background:var(--bg);border-radius:8px;">
          <div style="display:flex;align-items:center;gap:4px;margin-bottom:8px;">
            <i data-lucide="dumbbell" style="width:10px;height:10px;stroke:var(--text3);stroke-width:2;flex-shrink:0;"></i>
            <span style="font-size:9px;color:var(--text3);text-transform:uppercase;letter-spacing:.05em;">Entreno fase</span>
          </div>
          <div style="font-size:11px;color:var(--text2);line-height:1.65;">${guia.entreno}</div>
        </div>
        <div style="padding:12px 14px;background:var(--bg);border-radius:8px;">
          <div style="display:flex;align-items:center;gap:4px;margin-bottom:8px;">
            <i data-lucide="apple" style="width:10px;height:10px;stroke:var(--text3);stroke-width:2;flex-shrink:0;"></i>
            <span style="font-size:9px;color:var(--text3);text-transform:uppercase;letter-spacing:.05em;">Nutrición</span>
          </div>
          <div style="font-size:11px;color:var(--text2);line-height:1.65;">${nutriTexto}</div>
        </div>
        <div style="padding:12px 14px;background:var(--bg);border-radius:8px;">
          <div style="display:flex;align-items:center;gap:4px;margin-bottom:8px;">
            <i data-lucide="list-todo" style="width:10px;height:10px;stroke:var(--mauve);stroke-width:2;flex-shrink:0;"></i>
            <span style="font-size:9px;color:var(--mauve);text-transform:uppercase;letter-spacing:.05em;">Haz esto</span>
          </div>
          <div style="font-size:11px;color:var(--text2);line-height:1.65;">${guia.hacer}</div>
        </div>
        <div style="padding:12px 14px;background:var(--bg);border-radius:8px;">
          <div style="display:flex;align-items:center;gap:4px;margin-bottom:8px;">
            <i data-lucide="ban" style="width:10px;height:10px;stroke:var(--text3);stroke-width:2;flex-shrink:0;"></i>
            <span style="font-size:9px;color:var(--text3);text-transform:uppercase;letter-spacing:.05em;">Evita</span>
          </div>
          <div style="font-size:11px;color:var(--text2);line-height:1.65;">${guia.evitar}</div>
        </div>
      </div>
      ${woRow}
    `;
    if (typeof lucide !== 'undefined') lucide.createIcons();
  } else {
    // Sin ciclo: muestra info de entreno
    const woStr = woHoy || '';
    const titulo = woStr ? woStr : 'Sin entrenamiento planificado hoy';
    const subtitulo = woStr
      ? (hour < 12 ? 'Carbos + proteína antes del entreno.'
        : hour < 17 ? 'Proteína en los próximos 45 min.'
        : 'Cena ligera después del entreno nocturno.')
      : 'Dile al asistente qué vas a hacer para actualizar el planner.';
    const woIcon = woStr ? `<i data-lucide="dumbbell" style="width:14px;height:14px;stroke:var(--mauve);stroke-width:2;vertical-align:middle;margin-right:5px;"></i>` : '';
    card.innerHTML = `
      <div style="font-size:13px;font-weight:600;color:var(--text);margin-bottom:4px;">${woIcon}${esc(titulo)}</div>
      <div style="font-size:12px;color:var(--text2);line-height:1.5;">${subtitulo}</div>
    `;
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }
}

function renderCalStats() {
  const hoy = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })();
  const macrosEl = document.getElementById('bot-cal-macros');
  const nut = weekData?.nutricion;

  if (nut && nut.fecha === hoy && nut.total) {
    const kcal   = nut.total.calorias || 0;
    const prot   = nut.total.proteina || 0;
    const carbs  = nut.total.carbos   || 0;
    const grasas = nut.total.grasas   || 0;

    document.getElementById('bot-cal-val').textContent = kcal + ' kcal';
    document.getElementById('bot-cal-sub').textContent = `${kcal} kcal registradas hoy`;
    document.getElementById('bot-cal-fill').style.width = '100%';

    if (macrosEl) {
      const macroRow = (label, val) => `
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:10px;color:var(--text3);min-width:52px;">${label}</span>
          <span style="font-size:11px;color:var(--text2);font-weight:500;">${val}g</span>
        </div>`;
      macrosEl.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:5px;padding-top:8px;border-top:0.5px solid var(--border);">
          ${macroRow('Proteína', prot)}
          ${macroRow('Carbos',   carbs)}
          ${macroRow('Grasas',   grasas)}
        </div>`;
      macrosEl.style.display = 'block';
    }
  } else {
    document.getElementById('bot-cal-val').textContent = '—';
    document.getElementById('bot-cal-sub').textContent = 'Dile al bot qué comiste';
    document.getElementById('bot-cal-fill').style.width = '0%';
    if (macrosEl) macrosEl.style.display = 'none';
  }
}

function renderFinStats() {
  try {
    const fmt = n => '$' + Number(n).toLocaleString('es-MX', { maximumFractionDigits: 0 });

    // Total semanal: suma todos los gastos de weekData (bot + WP directo)
    let totalSemana = 0;
    if (weekData && weekData.gastos) {
      Object.values(weekData.gastos).forEach(dayArr => {
        if (Array.isArray(dayArr)) dayArr.forEach(g => { if (!isCardPayment(g)) totalSemana += Number(g.monto) || 0; });
      });
    }

    if (totalSemana > 0) {
      document.getElementById('bot-fin-val').textContent = fmt(totalSemana);
      document.getElementById('bot-fin-sub').textContent = 'Gastado esta semana';
      document.getElementById('bot-fin-fill').style.width = '100%';
    } else {
      document.getElementById('bot-fin-val').textContent = '$0';
      document.getElementById('bot-fin-sub').textContent = 'Sin gastos esta semana';
      document.getElementById('bot-fin-fill').style.width = '0%';
    }
  } catch(e) {
    document.getElementById('bot-fin-val').textContent = '—';
    document.getElementById('bot-fin-sub').textContent = 'Ver en Presupuesto';
  }
}
