/* Interfaz de la Arena: perfil, luchador, combates, torneo y amigos. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NOMBRES = { fuerza: ['Fuerza', 'más daño por golpe'], vida: ['Vida', 'más puntos de vida'], velocidad: ['Velocidad', 'te mueves y golpeas antes'], defensa: ['Defensa', 'recibes menos daño'] };
  const COLORES = ['#c8283c', '#d9601c', '#2a4fa8', '#1f8a4a', '#6a2fa8', '#1d1d26', '#e8e4da', '#0f8a9a'];
  const S0 = { fuerza: 0, vida: 0, velocidad: 0, defensa: 0 };
  const st = (f, v, ve, d) => ({ fuerza: f, vida: v, velocidad: ve, defensa: d });
  const PRACTICA = [
    { nombre: 'novato', color: '#7a8a9a', stats: S0, listo: .05 },
    { nombre: 'sombra', color: '#4a2a7a', stats: st(2, 1, 3, 1) },
    { nombre: 'kraken', color: '#1f5fa8', stats: st(3, 4, 1, 3) },
    { nombre: 'viper', color: '#1f7a4a', stats: st(5, 2, 5, 2) },
    { nombre: 'titan', color: '#7a4a1a', stats: st(7, 7, 3, 6) },
  ];
  const TORNEO = [
    { ronda: 'Primera ronda', nombre: 'pip', color: '#8a9a7a', stats: S0, listo: .02 },
    { ronda: 'Semifinal', nombre: 'brasa', color: '#a8401c', stats: st(1, 0, 1, 0), listo: .12 },
    { ronda: 'Final', nombre: 'granito', color: '#5a5a6a', stats: st(1, 2, 1, 1), listo: .25 },
  ];
  const nivelDe = s => 1 + s.fuerza + s.vida + s.velocidad + s.defensa;
  // los rivales también lucen la etapa que les dan sus habilidades
  for (const r of [...PRACTICA, ...TORNEO]) r.forma = Luchador.forma(r.stats);
  const formaDe = p => Luchador.forma(Datos.statsDe(p));   // el aspecto sale de las habilidades
  const yoLuchador = () => { const p = Datos.perfil(); return { nombre: p.usuario, color: p.color, stats: Datos.statsDe(p), forma: formaDe(p) }; };

  /* ---------------- pestañas ---------------- */
  let pestana = 'perfil';
  document.querySelectorAll('.pestanas button').forEach(b => b.onclick = () => {
    pestana = b.dataset.p;
    document.querySelectorAll('.pestanas button').forEach(x => x.setAttribute('aria-selected', x === b));
    document.querySelectorAll('.panel').forEach(p => p.hidden = p.id !== 'p-' + pestana);
    if (pestana === 'amigos') pintarAmigos();
  });

  /* ---------------- retratos animados ---------------- */
  const retratos = new Map();           // canvas → { muneco, datos() }
  function retratoEn(canvas, datos) { retratos.set(canvas, { muneco: Stick.nuevo({}), datos }); }
  let tAnt = performance.now();
  function animar(now) {
    const dt = Math.min(.05, (now - tAnt) / 1000); tAnt = now;
    if ($('#combate').hidden) for (const [cv, r] of retratos) {
      if (!cv.offsetParent) continue;
      const d = r.datos(); if (!d) continue;
      Luchador.retrato(cv, { muneco: r.muneco, forma: d.forma, color: d.color, dt }, now / 1000 + (cv.dataset.fase || 0) * 1);
    }
    requestAnimationFrame(animar);
  }
  requestAnimationFrame(animar);
  retratoEn($('#retrato'), () => { const p = Datos.perfil(); return p && { forma: formaDe(p), color: p.color }; });
  retratoEn($('#espera-retrato'), () => { const p = Datos.perfil(); return p && { forma: formaDe(p), color: p.color }; });
  let vistoPerfil = null;
  retratoEn($('#vp-retrato'), () => vistoPerfil && { forma: formaDe(vistoPerfil), color: vistoPerfil.color });

  /* ---------------- perfil ---------------- */
  function pintarInsignias(cont, p) {
    const ins = Insignias.calcular(p), grupos = [...new Set(ins.map(i => i.grupo))];
    const hechas = ins.filter(i => i.conseguida).length;
    cont.innerHTML = `<h3>Insignias · ${hechas}/${ins.length}</h3>` + grupos.map(g => `<h3 style="margin-top:14px;color:var(--gris)">${g}</h3><div class="insignias">` +
      ins.filter(i => i.grupo === g).map(i => `<div class="ins ${i.conseguida ? 'on' : 'off'}" title="${esc(i.txt)}"><img src="${Insignias.icono(i, !i.conseguida)}" alt=""><div><b>${esc(i.nombre)}</b><small>${esc(i.txt)}</small></div></div>`).join('') + '</div>').join('');
  }
  function cifras(p) {
    return [['Nivel', nivelDe(Datos.statsDe(p))], ['Puntos ganados', p.puntos], ['Flags', p.flags.length], ['Victorias', p.victorias], ['Derrotas', p.derrotas], ['Torneos', p.torneos], ['Victorias online', p.victorias_online]]
      .map(([n, v]) => `<div><b>${v}</b><span>${n}</span></div>`).join('');
  }
  function pintarPerfil() {
    const p = Datos.perfil(), fi = formaDe(p), F = Luchador.FORMAS[fi], sig = Luchador.FORMAS[fi + 1];
    $('#pf-nombre').textContent = p.usuario;
    $('#pf-forma').textContent = 'Etapa: ' + F.nombre;
    const n = nivelDe(Datos.statsDe(p)), falta = sig ? sig.nivel - n : 0;
    $('#pf-prog').style.width = sig ? Math.round((n - F.nivel) / (sig.nivel - F.nivel) * 100) + '%' : '100%';
    $('#pf-sig').textContent = sig ? `${falta} nivel${falta > 1 ? 'es' : ''} de habilidad para «${sig.nombre}» (mejora habilidades en la pestaña Luchador)` : 'Has alcanzado la forma definitiva.';
    $('#pf-cifras').innerHTML = cifras(p);
    pintarInsignias($('#pf-insignias'), p);
  }

  /* ---------------- luchador ---------------- */
  let formasHechas = false;
  function pintarLuchador() {
    const p = Datos.perfil(), libres = Datos.disponibles(p), fi = formaDe(p);
    $('#lu-pts').textContent = libres;
    $('#stats').innerHTML = Datos.STATS.map(k => {
      const v = p[k], c = Datos.coste(v), max = v >= Datos.MAX_STAT;
      return `<div class="stat"><span class="n">${NOMBRES[k][0]}<small>${NOMBRES[k][1]}</small></span>
        <span class="barra-st">${Array.from({ length: Datos.MAX_STAT }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</span>
        <button class="boton peq" type="button" data-m="${k}" ${max || libres < c ? 'disabled' : ''}>${max ? 'Máx.' : '+1 · ' + c + ' pts'}</button></div>`;
    }).join('');
    $('#colores').innerHTML = COLORES.map(c => `<button type="button" style="background:${c}" data-c="${c}" aria-label="Color ${c}" aria-pressed="${c === p.color}"></button>`).join('');
    if (!formasHechas) {
      formasHechas = true;
      $('#formas').innerHTML = Luchador.FORMAS.map((F, i) => `<div class="forma" data-i="${i}"><canvas width="384" height="432" data-fase="${i}"></canvas><b>${esc(F.nombre)}</b><small>nivel ${F.nivel}</small></div>`).join('');
      $('#formas').querySelectorAll('.forma').forEach(d => { const i = +d.dataset.i; retratoEn(d.querySelector('canvas'), () => ({ forma: i, color: Datos.perfil() ? Datos.perfil().color : '#c8283c' })); });
    }
    $('#formas').querySelectorAll('.forma').forEach(d => { const i = +d.dataset.i; d.classList.toggle('bloq', i > fi); d.classList.toggle('actual', i === fi); });
  }
  $('#stats').addEventListener('click', async e => { const b = e.target.closest('[data-m]'); if (!b) return; b.disabled = true; try { await Datos.mejorar(b.dataset.m); } catch (x) { Sesion.aviso(x.message); } });
  $('#colores').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) Datos.ponerColor(b.dataset.c).catch(x => Sesion.aviso(x.message)); });

  /* ---------------- combatir ---------------- */
  const dific = (r, yo) => { const d = r - yo; return d <= -3 ? ['Fácil', '#5fd39a'] : d <= 2 ? ['Igualado', '#ffd23d'] : d <= 8 ? ['Difícil', '#ff8a3d'] : ['Brutal', '#ff2e43']; };
  function filaRival(r, yo, boton) {
    const n = nivelDe(r.stats), [tx, cc] = dific(n, yo);
    return `<li class="fila"><span class="gem" style="background:${r.color}"></span><span><span class="rn">${esc(r.nombre)}</span><span class="dific" style="color:${cc}">${tx}</span>
      <span class="rs">${esc(Luchador.FORMAS[r.forma].nombre)} · FUE ${r.stats.fuerza} · VID ${r.stats.vida} · VEL ${r.stats.velocidad} · DEF ${r.stats.defensa}</span></span><span class="nv">NV ${n}</span>${boton}</li>`;
  }
  let torneo = null;   // { ronda: 0..3 } mientras se juega
  function pintarCombatir() {
    const yo = nivelDe(Datos.statsDe(Datos.perfil()));
    $('#practica').innerHTML = PRACTICA.map((r, i) => filaRival(r, yo, `<button class="boton peq" type="button" data-pr="${i}">Pelear</button>`)).join('');
    const r = torneo ? torneo.ronda : -1;
    $('#cuadro').innerHTML = TORNEO.map((t, i) => `<div class="${i < r ? 'hecho' : i === r ? 'ahora' : ''}"><b>${t.ronda}</b><span>${esc(t.nombre)}</span></div>`).join('');
    $('#btn-torneo').textContent = torneo ? 'Siguiente combate' : 'Entrar al torneo';
    if (Datos.modo === 'supabase') pintarFantasmas(yo);
  }
  let fantasmasCache = null;
  async function pintarFantasmas(yo) {
    try {
      fantasmasCache = fantasmasCache || await Datos.jugadores();
      $('#t-fantasmas').hidden = !fantasmasCache.length;
      $('#fantasmas').innerHTML = fantasmasCache.slice(0, 12).map((p, i) => filaRival({ nombre: p.usuario, color: p.color, stats: Datos.statsDe(p), forma: formaDe(p) }, yo, `<button class="boton peq sec" type="button" data-fa="${i}">Fantasma</button>`)).join('');
    } catch (_) { }
  }
  $('#practica').addEventListener('click', e => { const b = e.target.closest('[data-pr]'); if (b) pelearIA(PRACTICA[+b.dataset.pr], { titulo: 'Combate de práctica' }); });
  $('#fantasmas').addEventListener('click', e => { const b = e.target.closest('[data-fa]'); if (!b) return; const p = fantasmasCache[+b.dataset.fa]; pelearIA({ nombre: p.usuario, color: p.color, stats: Datos.statsDe(p), forma: formaDe(p) }, { titulo: 'Fantasma de ' + p.usuario }); });
  $('#btn-torneo').onclick = () => { if (!torneo) torneo = { ronda: 0 }; rondaTorneo(); };
  function rondaTorneo() {
    const t = TORNEO[torneo.ronda];
    pelearIA(t, { titulo: 'Torneo · ' + t.ronda, listo: t.listo, torneo: true });
  }

  /* ---------------- combate ---------------- */
  let combate = null, ultimo = null, salaActual = null;
  function abrirCombate() { $('#combate').hidden = false; $('#fin').hidden = true; $('#fin-premio').hidden = true; document.body.style.overflow = 'hidden'; }
  function cerrarCombate() {
    if (combate) combate.parar(); combate = null;
    if (salaActual) { salaActual.enviar('salir', {}); salaActual.salir(); salaActual = null; }
    $('#combate').hidden = true; document.body.style.overflow = '';
  }
  async function pelearIA(rival, op) {
    ultimo = { rival, op };
    abrirCombate(); combate && combate.parar(); combate = null;
    await AJUSTES.listo;                           // frame data de golpes.json
    if ($('#combate').hidden) return;
    combate = Motor.combate($('#arena'), {
      jugador: yoLuchador(), rival, listo: rival.listo ?? op.listo, titulo: op.titulo,
      alTerminar: (gana, txt) => terminar(gana, txt, op),
    });
  }
  async function terminar(gana, txt, op) {
    const antes = Insignias.calcular(Datos.perfil()).filter(i => i.conseguida).map(i => i.id);
    let boton = 'Revancha', extra = '';
    try {
      await Datos.resultado(gana, !!op.online);
      if (op.torneo) {
        if (gana && torneo.ronda === TORNEO.length - 1) { await Datos.ganarTorneo(); extra = ' ¡Eres el campeón del torneo!'; torneo = null; boton = 'Otro torneo'; }
        else if (gana) { torneo.ronda++; boton = 'Siguiente: ' + TORNEO[torneo.ronda].ronda; }
        else { extra = ' Quedas eliminado del torneo.'; torneo = null; boton = 'Volver a intentarlo'; }
      }
    } catch (x) { extra = ' (No se pudo guardar el resultado: ' + x.message + ')'; }
    const nueva = Insignias.calcular(Datos.perfil()).find(i => i.conseguida && !antes.includes(i.id));
    $('#fin-tit').textContent = gana ? 'VICTORIA' : 'DERROTA';
    $('#fin-tit').style.color = gana ? '#ffd84a' : '#ff5a4a';
    $('#fin-sub').textContent = txt + extra;
    $('#fin-premio').hidden = !nueva;
    if (nueva) { $('#fin-premio img').src = Insignias.icono(nueva); $('#fin-premio-n').textContent = nueva.nombre; }
    $('#btn-sigue').hidden = !!op.online; $('#btn-sigue').textContent = boton;
    $('#fin').hidden = false; ($('#btn-sigue').hidden ? $('#btn-volver') : $('#btn-sigue')).focus();
    if (op.online && salaActual) { salaActual.salir(); salaActual = null; }
  }
  $('#btn-sigue').onclick = () => {
    if (!ultimo) return;
    if (ultimo.op.torneo) { if (!torneo) torneo = { ronda: 0 }; rondaTorneo(); }
    else pelearIA(ultimo.rival, ultimo.op);
  };
  $('#btn-volver').onclick = cerrarCombate;
  $('#btn-salir').onclick = () => { if ($('#fin').hidden && ultimo && ultimo.op.torneo) torneo = null; cerrarCombate(); pintarTodo(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#combate').hidden) $('#btn-salir').click(); });

  async function pelearOnline(sala) {
    salaActual = sala; ultimo = null;
    const r = sala.rival;
    abrirCombate(); combate && combate.parar(); combate = null;
    await AJUSTES.listo;
    if ($('#combate').hidden) return;
    combate = Motor.combate($('#arena'), {
      modo: 'red', red: { enviar: (t, d) => sala.enviar(t, d) },
      jugador: yoLuchador(), rival: { nombre: r.usuario, color: r.color, stats: r.stats, forma: r.forma },
      ambiente: sala.ambiente, semilla: sala.semilla, titulo: 'Combate online',
      alTerminar: (gana, txt) => terminar(gana, txt, { online: true }),
    });
    sala.alRecibir((t, d) => combate && combate.recibir(t, d));
  }

  /* ---------------- amigos y online ---------------- */
  let amigos = [], invitaciones = new Map();
  async function cargarAmigos() {
    if (Datos.modo !== 'supabase' || !Datos.sesion()) return;
    try { amigos = await Datos.amigos(); } catch (x) { $('#amigos-msj').textContent = x.message; }
    pintarAmigos();
  }
  function pintarAmigos() {
    const on = Datos.modo === 'supabase';
    $('#amigos-off').hidden = on; $('#amigos-on').hidden = !on;
    const pend = amigos.filter(a => !a.aceptada && !a.mia).length + invitaciones.size;
    $('#burbuja').hidden = !pend; $('#burbuja').textContent = pend;
    if (!on) return;
    const conectado = id => Online.conectados.has(id);
    const ok = amigos.filter(a => a.aceptada).sort((a, b) => conectado(b.perfil.id) - conectado(a.perfil.id));
    $('#amigos').innerHTML = ok.length ? ok.map(a => `<li class="fila"><span class="punto ${conectado(a.perfil.id) ? 'on' : ''}"></span>
      <span><span class="rn">${esc(a.perfil.usuario)}</span><span class="rs">${conectado(a.perfil.id) ? 'Conectado' : 'Desconectado'} · ${esc(Luchador.FORMAS[formaDe(a.perfil)].nombre)} · nv ${nivelDe(Datos.statsDe(a.perfil))}</span></span>
      <button class="boton peq sec" type="button" data-ver="${a.perfil.id}">Perfil</button>
      <span style="display:flex;gap:6px"><button class="boton peq" type="button" data-inv="${a.perfil.id}">${conectado(a.perfil.id) ? 'Retar' : 'Retar y esperar'}</button><button class="boton peq sec" type="button" data-quitar="${a.id}" aria-label="Quitar amigo">✕</button></span></li>`).join('')
      : '<li class="nota">Aún no tienes amigos. Añade a alguien por su nombre de usuario.</li>';
    const ent = amigos.filter(a => !a.aceptada && !a.mia), sal = amigos.filter(a => !a.aceptada && a.mia);
    $('#solicitudes').innerHTML = [...invitaciones.values()].map(inv => `<li class="fila"><span class="punto on"></span><span><span class="rn">${esc(inv.usuario)}</span><span class="rs">te reta a pelear ahora</span></span><span></span>
        <span style="display:flex;gap:6px"><button class="boton peq" data-acepinv="${esc(inv.sala)}">Aceptar</button><button class="boton peq sec" data-rechinv="${esc(inv.sala)}">No</button></span></li>`).join('')
      + ent.map(a => `<li class="fila"><span class="punto ${conectado(a.perfil.id) ? 'on' : ''}"></span><span><span class="rn">${esc(a.perfil.usuario)}</span><span class="rs">quiere ser tu amigo</span></span><span></span>
        <span style="display:flex;gap:6px"><button class="boton peq" data-acep="${a.id}" data-quien="${a.perfil.id}">Aceptar</button><button class="boton peq sec" data-quitar="${a.id}">No</button></span></li>`).join('')
      + sal.map(a => `<li class="fila"><span class="punto"></span><span><span class="rn">${esc(a.perfil.usuario)}</span><span class="rs">solicitud enviada</span></span><span></span><button class="boton peq sec" data-quitar="${a.id}">Cancelar</button></li>`).join('')
      || '<li class="nota">No tienes solicitudes pendientes.</li>';
    const amigosIds = new Set(amigos.map(a => a.perfil.id));
    const lista = [...Online.conectados.entries()];
    $('#conectados').innerHTML = lista.length ? lista.map(([id, d]) => `<li class="fila"><span class="punto on"></span><span><span class="rn">${esc(d.usuario || '?')}</span><span class="rs">${amigosIds.has(id) ? 'amigo' : 'en la Arena'}</span></span><span></span>
      ${amigosIds.has(id) ? '' : `<button class="boton peq sec" data-anadir="${esc(d.usuario || '')}">Añadir</button>`}</li>`).join('') : '<li class="nota">No hay nadie más conectado ahora mismo.</li>';
  }
  $('#f-anadir').addEventListener('submit', async e => {
    e.preventDefault(); const u = e.target.u.value.trim(); if (!u) return;
    try { await Datos.pedirAmistad(u); e.target.reset(); $('#amigos-msj').textContent = 'Solicitud enviada a ' + u + '.'; await cargarAmigos(); const a = amigos.find(x => x.perfil.usuario === u.toLowerCase()); if (a) Online.avisarAmistad(a.perfil.id); }
    catch (x) { $('#amigos-msj').textContent = x.message; }
  });
  $('#p-amigos').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    try {
      if (b.dataset.inv) invitar(amigos.find(a => a.perfil.id === b.dataset.inv).perfil);
      else if (b.dataset.ver) verPerfil(amigos.find(a => a.perfil.id === b.dataset.ver).perfil);
      else if (b.dataset.quitar) { await Datos.borrarAmistad(+b.dataset.quitar); await cargarAmigos(); }
      else if (b.dataset.acep) { await Datos.aceptarAmistad(+b.dataset.acep); Online.avisarAmistad(b.dataset.quien); await cargarAmigos(); }
      else if (b.dataset.anadir) { await Datos.pedirAmistad(b.dataset.anadir); $('#amigos-msj').textContent = 'Solicitud enviada a ' + b.dataset.anadir + '.'; await cargarAmigos(); }
      else if (b.dataset.acepinv) aceptarInvitacion(invitaciones.get(b.dataset.acepinv));
      else if (b.dataset.rechinv) rechazarInvitacion(invitaciones.get(b.dataset.rechinv));
    } catch (x) { $('#amigos-msj').textContent = x.message; }
  });

  function verPerfil(p) {
    vistoPerfil = p;
    $('#vp-nombre').textContent = p.usuario;
    $('#vp-forma').textContent = 'Etapa: ' + Luchador.FORMAS[formaDe(p)].nombre;
    $('#vp-cifras').innerHTML = cifras(p);
    pintarInsignias($('#vp-insignias'), p);
    $('#verperfil').showModal();
  }

  // invitar y esperar en la sala hasta que entre el amigo
  let reloj = null;
  async function invitar(amigo) {
    $('#espera').hidden = false;
    $('#espera-tit').textContent = 'Esperando a ' + amigo.usuario;
    $('#espera-txt').textContent = Online.conectados.has(amigo.id)
      ? 'Le ha llegado tu reto. En cuanto lo acepte, empieza la pelea.'
      : 'Ahora mismo no está conectado. Te quedas esperando: en cuanto entre en la Arena le llegará tu reto.';
    const t0 = Date.now(); clearInterval(reloj);
    reloj = setInterval(() => { const s = (Date.now() - t0) / 1000 | 0; $('#espera-reloj').textContent = (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); }, 500);
    try { const sala = await Online.invitar(amigo); $('#espera').hidden = true; pelearOnline(sala); }
    catch (x) { $('#espera').hidden = true; Sesion.aviso(x.message); }
    finally { clearInterval(reloj); }
  }
  $('#btn-cancelar').onclick = () => Online.cancelar();

  // invitaciones que me llegan
  let cartel = null;
  function mostrarInvitacion(inv) {
    if (invitaciones.has(inv.sala)) return;
    invitaciones.set(inv.sala, inv); pintarAmigos();
    if (cartel) cartel.remove();
    cartel = document.createElement('div'); cartel.className = 'invitacion'; cartel.setAttribute('role', 'alertdialog');
    cartel.innerHTML = `<b>¡RETO!</b><p><strong>${esc(inv.usuario)}</strong> te reta a pelear ahora mismo.</p><div class="bots"><button class="boton" type="button">Aceptar</button><button class="boton sec" type="button">Ahora no</button></div>`;
    const [si, no] = cartel.querySelectorAll('button');
    si.onclick = () => aceptarInvitacion(inv); no.onclick = () => rechazarInvitacion(inv);
    document.body.appendChild(cartel); si.focus();
  }
  function quitarInvitacion(sala) { invitaciones.delete(sala); if (cartel) { cartel.remove(); cartel = null; } pintarAmigos(); }
  async function aceptarInvitacion(inv) {
    if (!inv) return; quitarInvitacion(inv.sala);
    if (!$('#combate').hidden) cerrarCombate();
    Sesion.aviso('Entrando en la sala de ' + inv.usuario + '…');
    try { pelearOnline(await Online.aceptar(inv)); } catch (x) { Sesion.aviso(x.message); }
  }
  function rechazarInvitacion(inv) { if (!inv) return; quitarInvitacion(inv.sala); Online.rechazar(inv); }

  async function arrancarOnline() {
    if (Datos.modo !== 'supabase' || !Datos.sesion()) { if (Online.activo()) Online.parar(); return; }
    try {
      await Online.iniciar({
        alCambio: pintarAmigos,
        alInvitacion: mostrarInvitacion,
        alCancelada: d => { quitarInvitacion(d.sala); },
        alAmistad: cargarAmigos,
      });
    } catch (x) { console.error(x); }
    cargarAmigos();
  }
  setInterval(() => { if (pestana === 'amigos') cargarAmigos(); }, 20000);

  /* ---------------- general ---------------- */
  function pintarTodo() {
    const s = Datos.sesion();
    $('#sin-sesion').hidden = !!s; $('#con-sesion').hidden = !s;
    $('#btn-crear').hidden = Datos.modo !== 'supabase';
    if (!s) return;
    pintarPerfil(); pintarLuchador(); pintarCombatir(); pintarAmigos();
  }
  $('#btn-login').onclick = () => Sesion.abrir('entrar');
  $('#btn-crear').onclick = () => Sesion.abrir('crear');
  let quien = null;
  Datos.alCambiar(() => {
    pintarTodo();
    const s = Datos.sesion(); if ((s && s.id) !== quien) { quien = s && s.id; fantasmasCache = null; arrancarOnline(); }
  });
  Datos.listo.then(pintarTodo);
})();
