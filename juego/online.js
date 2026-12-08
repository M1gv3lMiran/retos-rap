/* =====================================================================
   Juego online con Supabase Realtime (no guarda nada en tablas):
   - «arena-presencia»: quién está conectado ahora mismo.
   - «arena-buzon-<id>»: buzón de cada jugador para recibir invitaciones.
   - «arena-sala-<uuid>»: la sala de una pelea. El que invita espera dentro
     hasta que entra el amigo (aunque tarde); cuando están los dos, empieza.
   ===================================================================== */
const Online = (() => {
  let sb = null, yo = null, presencia = null, buzon = null, h = {};
  const conectados = new Map();          // id → { usuario }
  let espera = null;                      // invitación que he hecho y sigue abierta

  const canal = (nombre, extra) => sb.channel(nombre, { config: Object.assign({ broadcast: { self: false } }, extra || {}) });
  const suscrito = ch => new Promise((ok, mal) => ch.subscribe(st => { if (st === 'SUBSCRIBED') ok(ch); else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') mal(new Error('Sin conexión con Supabase Realtime')); }));

  // manda un mensaje al buzón de otro jugador
  async function enviarA(id, evento, datos) {
    const ch = canal('arena-buzon-' + id);
    try { await suscrito(ch); await ch.send({ type: 'broadcast', event: evento, payload: datos }); }
    finally { setTimeout(() => sb.removeChannel(ch), 1500); }
  }

  async function iniciar(handlers) {
    h = handlers || {};
    sb = Datos.cliente(); const s = Datos.sesion();
    if (!sb || !s) return;
    if (yo && yo.id === s.id) return;
    await parar();
    yo = s;
    presencia = canal('arena-presencia', { presence: { key: yo.id } });
    presencia.on('presence', { event: 'sync' }, () => {
      const st = presencia.presenceState(); conectados.clear();
      for (const id in st) if (id !== yo.id) conectados.set(id, st[id][0] || {});
      // si estoy esperando a alguien que acaba de conectarse, le vuelvo a avisar
      if (espera && conectados.has(espera.amigo.id) && !espera.avisado) { espera.avisado = true; espera.reenviar(); }
      if (espera && !conectados.has(espera.amigo.id)) espera.avisado = false;
      h.alCambio && h.alCambio();
    });
    await suscrito(presencia);
    await presencia.track({ usuario: yo.usuario, desde: Date.now() });

    buzon = canal('arena-buzon-' + yo.id);
    buzon.on('broadcast', { event: 'invita' }, ({ payload }) => h.alInvitacion && h.alInvitacion(payload));
    buzon.on('broadcast', { event: 'cancela' }, ({ payload }) => h.alCancelada && h.alCancelada(payload));
    buzon.on('broadcast', { event: 'responde' }, ({ payload }) => { if (espera && payload.sala === espera.sala && !payload.acepta) espera.rechazada(); });
    buzon.on('broadcast', { event: 'amistad' }, () => h.alAmistad && h.alAmistad());
    await suscrito(buzon);
  }

  async function parar() {
    if (espera) cancelar();
    for (const ch of [presencia, buzon]) if (ch) { try { await sb.removeChannel(ch); } catch (_) {} }
    presencia = buzon = null; yo = null; conectados.clear();
  }

  // entra en una sala y espera a que esté el otro; resuelve con la sala lista para pelear
  function entrarSala(id, misDatos, anfitrion, extra) {
    let ch, oyente = null, fuera = false, terminado = false, rival = null, listo;
    const promesa = new Promise((ok, mal) => { listo = { ok, mal }; });
    ch = canal('arena-sala-' + id, { presence: { key: yo.id } });
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState(), otro = Object.keys(st).find(k => k !== yo.id);
      if (otro && !rival) {
        rival = Object.assign({ id: otro }, st[otro][0]);
        listo.ok(sala);
      } else if (!otro && rival && !fuera) { fuera = true; oyente && oyente('salir', {}); }
    });
    ch.on('broadcast', { event: 'm' }, ({ payload }) => oyente && oyente(payload.t, payload.d));
    const sala = {
      id, anfitrion, get rival() { return rival; }, semilla: extra.semilla, ambiente: extra.ambiente,
      enviar(t, d) { if (!terminado) ch.send({ type: 'broadcast', event: 'm', payload: { t, d } }); },
      alRecibir(f) { oyente = f; },
      async salir() { terminado = true; try { await ch.untrack(); await sb.removeChannel(ch); } catch (_) {} },
      cancelar(msg) { terminado = true; sb.removeChannel(ch); listo.mal(new Error(msg || 'Cancelado')); },
    };
    suscrito(ch).then(() => ch.track(misDatos)).catch(e => listo.mal(e));
    return { sala, promesa };
  }

  // datos del luchador que viajan en la presencia de la sala
  function misDatos() {
    const p = Datos.perfil();
    return { usuario: p.usuario, color: p.color, stats: Datos.statsDe(p), forma: Luchador.forma(Datos.statsDe(p)) };
  }

  /* invitar a un amigo: devuelve la sala cuando entra (o error si rechaza / cancelo) */
  function invitar(amigo) {
    if (espera) cancelar();
    const id = crypto.randomUUID(), semilla = (Math.random() * 1e9) | 0, ambiente = Escenario.claves[(Math.random() * Escenario.claves.length) | 0];
    const { sala, promesa } = entrarSala(id, misDatos(), true, { semilla, ambiente });
    const aviso = { sala: id, de: yo.id, usuario: yo.usuario, semilla, ambiente, cuando: Date.now() };
    espera = {
      sala: id, amigo, avisado: conectados.has(amigo.id), objeto: sala,
      reenviar: () => enviarA(amigo.id, 'invita', aviso).catch(() => {}),
      rechazada: () => { const e = espera; espera = null; e.objeto.cancelar(amigo.usuario + ' ha rechazado la invitación.'); },
    };
    espera.reenviar();
    const repetir = setInterval(() => { if (!espera || espera.sala !== id) return clearInterval(repetir); if (conectados.has(amigo.id)) espera.reenviar(); }, 12000);
    return promesa.finally(() => { clearInterval(repetir); if (espera && espera.sala === id) espera = null; });
  }
  function cancelar() {
    if (!espera) return;
    const e = espera; espera = null;
    enviarA(e.amigo.id, 'cancela', { sala: e.sala }).catch(() => {});
    e.objeto.cancelar('Has cancelado la invitación.');
  }
  function aceptar(inv) {
    const { promesa } = entrarSala(inv.sala, misDatos(), false, { semilla: inv.semilla, ambiente: inv.ambiente });
    return promesa;
  }
  function rechazar(inv) { return enviarA(inv.de, 'responde', { sala: inv.sala, acepta: false }).catch(() => {}); }
  function avisarAmistad(id) { return enviarA(id, 'amistad', {}).catch(() => {}); }

  return { iniciar, parar, invitar, cancelar, aceptar, rechazar, avisarAmistad, conectados, activo: () => !!presencia };
})();
