/* =====================================================================
   Capa de datos de la Arena (login, puntos y stickmans).

   AHORA: modo .txt
     - Los usuarios están en usuarios.txt (una línea por jugador).
       La contraseña NO se guarda: solo un hash PBKDF2-SHA256 con sal.
     - El progreso (puntos, mejoras, victorias) se guarda en el navegador
       (localStorage), así que no pasa de un dispositivo a otro.

   DESPUÉS: Supabase
     - Sustituir el cuerpo de estas mismas funciones por llamadas a
       supabase.auth y a una tabla "jugadores". El resto de la web y el
       juego solo usan window.Datos, así que no habrá que tocarlos.
   ===================================================================== */
(() => {
  const RAIZ = (document.currentScript && document.currentScript.src)
    ? new URL('..', document.currentScript.src).href : './';
  const CLAVE_SESION = 'arena-sesion';
  const CLAVE_PROGRESO = u => 'arena-progreso:' + u;
  const PUNTOS_POR_FLAG = 100;
  const STATS = ['fuerza', 'vida', 'velocidad', 'defensa'];
  const MAX_STAT = 10;

  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  async function pbkdf2(pass, salHex) {
    const sal = new Uint8Array(salHex.match(/../g).map(h => parseInt(h, 16)));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: sal, iterations: 100000, hash: 'SHA-256' }, base, 256));
  }

  // usuarios.txt  →  usuario;sal;hash;color;fuerza,vida,velocidad,defensa
  let cache = null;
  async function leerUsuarios() {
    if (cache) return cache;
    const r = await fetch(RAIZ + 'usuarios.txt', { cache: 'no-store' });
    if (!r.ok) throw new Error('No se pudo leer usuarios.txt');
    cache = (await r.text()).split(/\r?\n/)
      .map(l => l.trim()).filter(l => l && !l.startsWith('#'))
      .map(l => {
        const [usuario, sal, hash, color, st] = l.split(';');
        const v = (st || '0,0,0,0').split(',').map(n => Math.max(0, Math.min(MAX_STAT, parseInt(n, 10) || 0)));
        return { usuario, sal, hash, color: color || '#f5eaeb', stats: { fuerza: v[0], vida: v[1], velocidad: v[2], defensa: v[3] } };
      });
    return cache;
  }

  const leer = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (_) { return def; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

  function progresoVacio(base) {
    return { puntos: 0, gastados: 0, flags: [], stats: { ...(base || { fuerza: 0, vida: 0, velocidad: 0, defensa: 0 }) }, victorias: 0, derrotas: 0 };
  }
  const coste = nivelActual => 50 + nivelActual * 25;          // cada mejora cuesta más
  const nivel = stats => 1 + STATS.reduce((a, s) => a + stats[s], 0);

  const oyentes = new Set();
  const avisar = () => oyentes.forEach(f => { try { f(); } catch (_) {} });

  window.Datos = {
    STATS, MAX_STAT, PUNTOS_POR_FLAG, coste, nivel,

    sesion() { return leer(CLAVE_SESION, null); },

    async iniciarSesion(usuario, pass) {
      usuario = (usuario || '').trim().toLowerCase();
      if (!window.crypto || !crypto.subtle) throw new Error('Hace falta HTTPS para iniciar sesión.');
      const u = (await leerUsuarios()).find(x => x.usuario.toLowerCase() === usuario);
      if (!u || !u.sal || await pbkdf2(pass, u.sal) !== u.hash) throw new Error('Usuario o contraseña incorrectos.');
      escribir(CLAVE_SESION, { usuario: u.usuario, color: u.color });
      if (!leer(CLAVE_PROGRESO(u.usuario), null)) escribir(CLAVE_PROGRESO(u.usuario), progresoVacio(u.stats));
      avisar();
      return this.sesion();
    },

    cerrarSesion() { try { localStorage.removeItem(CLAVE_SESION); } catch (_) {} avisar(); },

    progreso() {
      const s = this.sesion(); if (!s) return null;
      return leer(CLAVE_PROGRESO(s.usuario), progresoVacio());
    },
    guardar(p) { const s = this.sesion(); if (s) { escribir(CLAVE_PROGRESO(s.usuario), p); avisar(); } },

    // Devuelve los puntos ganados (0 si ya la tenía o no hay sesión)
    sumarFlag(id) {
      const p = this.progreso(); if (!p || p.flags.includes(id)) return 0;
      p.flags.push(id); p.puntos += PUNTOS_POR_FLAG; this.guardar(p); return PUNTOS_POR_FLAG;
    },

    disponibles(p) { p = p || this.progreso(); return p ? p.puntos - p.gastados : 0; },

    mejorar(stat) {
      const p = this.progreso(); if (!p || !STATS.includes(stat)) return false;
      if (p.stats[stat] >= MAX_STAT) return false;
      const c = coste(p.stats[stat]);
      if (this.disponibles(p) < c) return false;
      p.gastados += c; p.stats[stat]++; this.guardar(p); return true;
    },

    resultado(gana) { const p = this.progreso(); if (!p) return; gana ? p.victorias++ : p.derrotas++; this.guardar(p); },

    // Rivales: el resto de jugadores con sus stats del .txt (con Supabase serán los reales)
    async rivales() {
      const s = this.sesion();
      return (await leerUsuarios()).filter(u => !s || u.usuario !== s.usuario)
        .map(u => ({ usuario: u.usuario, color: u.color, stats: u.stats, nivel: nivel(u.stats) }));
    },

    alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); },
  };
  addEventListener('storage', e => { if (e.key && e.key.startsWith('arena-')) avisar(); });
})();
