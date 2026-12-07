/* =====================================================================
   Capa de datos de la Arena. La web y el juego solo usan window.Datos.

   Modo «supabase» (si js/config.js tiene URL y clave):
     cuentas reales, la flag se comprueba en el servidor (reclamar_flag),
     las mejoras y resultados pasan por funciones SQL, amigos y online.
   Modo «local» (sin configurar):
     usuarios.txt con hash PBKDF2 y el progreso en el navegador.

   Lectura síncrona del perfil en caché (Datos.perfil()) y escrituras
   asíncronas que lo refrescan. Hay que esperar a Datos.listo al empezar.
   ===================================================================== */
(() => {
  const yo = document.currentScript;
  const RAIZ = yo && yo.src ? new URL('..', yo.src).href : './';
  const CFG = window.ARENA_CONFIG || {};
  const SUPA = !!(CFG.supabaseUrl && CFG.supabaseKey);
  const STATS = ['fuerza', 'vida', 'velocidad', 'defensa'], MAX_STAT = 10, PUNTOS_POR_FLAG = 100;
  const coste = n => 50 + n * 25;
  const nivel = s => 1 + STATS.reduce((a, k) => a + (s[k] || 0), 0);
  const USUARIO_OK = /^[a-z0-9_-]{3,20}$/;

  const oyentes = new Set();
  const avisar = () => oyentes.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  let sesion = null, perfil = null;

  /* ------------------------------------------------------------ local */
  const leer = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (_) { return d; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  async function pbkdf2(pass, salHex) {
    const sal = new Uint8Array(salHex.match(/../g).map(h => parseInt(h, 16)));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: sal, iterations: 100000, hash: 'SHA-256' }, base, 256));
  }
  let txt = null;
  async function usuariosTxt() {
    if (txt) return txt;
    const r = await fetch(RAIZ + 'usuarios.txt', { cache: 'no-store' });
    if (!r.ok) throw new Error('No se pudo leer usuarios.txt');
    txt = (await r.text()).split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => {
      const [usuario, sal, hash, color, st, pts] = l.split(';');
      const v = (st || '0,0,0,0').split(',').map(n => Math.max(0, Math.min(MAX_STAT, parseInt(n, 10) || 0)));
      return { id: 'txt:' + usuario, usuario, sal, hash, color: color || '#c8283c', fuerza: v[0], vida: v[1], velocidad: v[2], defensa: v[3], puntos: Math.max(0, parseInt(pts, 10) || 0) };
    });
    return txt;
  }
  const vacio = u => ({ id: 'txt:' + u.usuario, usuario: u.usuario, color: u.color, fuerza: u.fuerza, vida: u.vida, velocidad: u.velocidad, defensa: u.defensa,
    puntos: u.puntos || 0, gastados: 0, flags: [], victorias: 0, derrotas: 0, victorias_online: 0, torneos: 0 });
  const CLAVE = u => 'arena-progreso2:' + u;

  const local = {
    async iniciar() { sesion = leer('arena-sesion', null); if (sesion) perfil = leer(CLAVE(sesion.usuario), null); if (!perfil) sesion = null; },
    async entrar(usuario, pass) {
      usuario = (usuario || '').trim().toLowerCase();
      const u = (await usuariosTxt()).find(x => x.usuario === usuario);
      if (!u || !u.sal || await pbkdf2(pass, u.sal) !== u.hash) throw new Error('Usuario o contraseña incorrectos.');
      sesion = { id: u.id, usuario: u.usuario }; escribir('arena-sesion', sesion);
      perfil = leer(CLAVE(u.usuario), null) || vacio(u);
      for (const k of STATS) perfil[k] = Math.max(perfil[k] || 0, u[k] || 0);        // lo que diga usuarios.txt es el mínimo
      perfil.puntos = Math.max(perfil.puntos || 0, u.puntos || 0);
      escribir(CLAVE(u.usuario), perfil);
    },
    async registrar() { throw new Error('Para crear cuentas hace falta conectar Supabase. De momento las cuentas se crean en usuarios.txt.'); },
    async salir() { try { localStorage.removeItem('arena-sesion'); } catch (_) {} sesion = perfil = null; },
    guardar() { escribir(CLAVE(sesion.usuario), perfil); },
    async flag(id) { if (perfil.flags.includes(id)) return 0; perfil.flags.push(id); perfil.puntos += PUNTOS_POR_FLAG; this.guardar(); return PUNTOS_POR_FLAG; },
    async mejorar(st) {
      const n = perfil[st], c = coste(n);
      if (n >= MAX_STAT) throw new Error('Ya está al máximo'); if (perfil.puntos - perfil.gastados < c) throw new Error('No tienes puntos suficientes');
      perfil.gastados += c; perfil[st]++; this.guardar();
    },
    async color(c) { perfil.color = c; this.guardar(); },
    async combate(gana, online) { gana ? perfil.victorias++ : perfil.derrotas++; if (gana && online) perfil.victorias_online++; this.guardar(); },
    async torneo() { perfil.torneos++; this.guardar(); },
    async jugadores() { return (await usuariosTxt()).filter(u => !sesion || u.usuario !== sesion.usuario).map(vacio); },
  };

  /* --------------------------------------------------------- supabase */
  let sb = null;
  const email = u => `${u}@${CFG.dominioCuentas || 'arena-ctf.local'}`;
  const traduce = e => {
    const m = (e && e.message) || String(e);
    if (/Invalid login/i.test(m)) return 'Usuario o contraseña incorrectos.';
    if (/already registered|duplicate|unique/i.test(m)) return 'Ese usuario ya existe.';
    if (/Password should/i.test(m)) return 'La contraseña debe tener al menos 6 caracteres.';
    if (/Email not confirmed/i.test(m)) return 'Falta desactivar la confirmación por email en Supabase.';
    if (/Database error saving/i.test(m)) return 'Ese usuario ya existe o no es válido.';
    return m;
  };
  const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw new Error(traduce(error)); return data; };
  async function cargarPerfil() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { sesion = perfil = null; return; }
    const { data, error } = await sb.from('perfiles').select('*').eq('id', session.user.id).maybeSingle();
    if (error || !data) { sesion = perfil = null; return; }
    perfil = data; sesion = { id: data.id, usuario: data.usuario };
  }
  const cargarLib = () => new Promise((ok, mal) => {
    if (window.supabase) return ok();
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
    s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar Supabase')); document.head.appendChild(s);
  });

  const remoto = {
    async iniciar() {
      await cargarLib();
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
      await cargarPerfil();
      sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { sesion = perfil = null; avisar(); } });
    },
    async entrar(usuario, pass) {
      usuario = (usuario || '').trim().toLowerCase();
      const { error } = await sb.auth.signInWithPassword({ email: email(usuario), password: pass });
      if (error) throw new Error(traduce(error));
      await cargarPerfil();
      if (!perfil) throw new Error('La cuenta no tiene perfil. ¿Has ejecutado supabase/esquema.sql?');
    },
    async registrar(usuario, pass) {
      usuario = (usuario || '').trim().toLowerCase();
      if (!USUARIO_OK.test(usuario)) throw new Error('El usuario debe tener 3-20 caracteres: minúsculas, números, _ o -');
      if ((pass || '').length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
      const { data: ya } = await sb.from('perfiles').select('id').eq('usuario', usuario).maybeSingle();
      if (ya) throw new Error('Ese usuario ya existe.');
      const { data, error } = await sb.auth.signUp({ email: email(usuario), password: pass, options: { data: { usuario } } });
      if (error) throw new Error(traduce(error));
      if (!data.session) throw new Error('Cuenta creada, pero Supabase pide confirmar el email: desactívalo en Authentication → Sign In / Providers → Email.');
      await cargarPerfil();
    },
    async salir() { await sb.auth.signOut(); sesion = perfil = null; },
    async flag(id, valor) { const n = await rpc('reclamar_flag', { p_reto: id, p_flag: valor }); await cargarPerfil(); return n || 0; },
    async mejorar(st) { await rpc('mejorar', { p_stat: st }); await cargarPerfil(); },
    async color(c) { await rpc('poner_color', { p_color: c }); await cargarPerfil(); },
    async combate(gana, online) { await rpc('registrar_combate', { p_gana: gana, p_online: !!online }); await cargarPerfil(); },
    async torneo() { await rpc('ganar_torneo'); await cargarPerfil(); },
    async jugadores() {
      const { data, error } = await sb.from('perfiles').select('*').neq('id', sesion.id).order('puntos', { ascending: false }).limit(60);
      if (error) throw new Error(traduce(error)); return data;
    },
  };

  const B = SUPA ? remoto : local;
  const listo = (async () => { try { await B.iniciar(); } catch (e) { console.error(e); } avisar(); })();
  const conAviso = fn => async (...a) => { try { return await fn(...a); } finally { avisar(); } };
  const statsDe = p => ({ fuerza: p.fuerza, vida: p.vida, velocidad: p.velocidad, defensa: p.defensa });

  window.Datos = {
    modo: SUPA ? 'supabase' : 'local', listo, STATS, MAX_STAT, PUNTOS_POR_FLAG, coste, nivel, statsDe,
    sesion: () => sesion,
    perfil: () => perfil,
    disponibles: (p = perfil) => p ? p.puntos - p.gastados : 0,
    iniciarSesion: conAviso((u, p) => B.entrar(u, p)),
    registrarse: conAviso((u, p) => B.registrar(u, p)),
    cerrarSesion: conAviso(() => B.salir()),
    // id del reto (p. ej. 'rap-01') y la flag tal cual; devuelve los puntos ganados (0 si ya la tenía)
    reclamarFlag: conAviso((id, valor) => sesion ? B.flag(id, valor) : 0),
    mejorar: conAviso(st => B.mejorar(st)),
    ponerColor: conAviso(c => B.color(c)),
    resultado: conAviso((gana, online) => B.combate(gana, online)),
    ganarTorneo: conAviso(() => B.torneo()),
    jugadores: () => B.jugadores(),
    cliente: () => sb,
    alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); },

    /* amistades (solo con Supabase) */
    async amigos() {
      if (!sb || !sesion) return [];
      const { data, error } = await sb.from('amistades').select('id, de, para, aceptada').or(`de.eq.${sesion.id},para.eq.${sesion.id}`);
      if (error) throw new Error(traduce(error));
      const ids = [...new Set(data.map(a => a.de === sesion.id ? a.para : a.de))];
      const { data: ps } = ids.length ? await sb.from('perfiles').select('*').in('id', ids) : { data: [] };
      const por = Object.fromEntries((ps || []).map(p => [p.id, p]));
      return data.map(a => ({ id: a.id, aceptada: a.aceptada, mia: a.de === sesion.id, perfil: por[a.de === sesion.id ? a.para : a.de] })).filter(a => a.perfil);
    },
    pedirAmistad: conAviso(u => rpc('pedir_amistad', { p_usuario: u })),
    aceptarAmistad: conAviso(id => rpc('aceptar_amistad', { p_id: id })),
    async borrarAmistad(id) { const { error } = await sb.from('amistades').delete().eq('id', id); if (error) throw new Error(traduce(error)); avisar(); },
  };
})();
