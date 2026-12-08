/* =====================================================================
   Buffer de entradas de un luchador.
   - Cada tick de lógica se guarda una foto de los controles en un buffer
     circular (AJUSTES.HISTORIAL frames).
   - Direcciones en notación numpad RELATIVA a hacia dónde mira:
         7 8 9        4 = atrás, 6 = adelante, 2 = abajo, 8 = arriba
         4 5 6        5 = neutro
         1 2 3
     Las direcciones solo cuentan mientras se mantienen.
   - Botones (puno, patada, esp): cuenta la PULSACIÓN, que vale
     AJUSTES.BUFFER_BOTON frames y se consume al usarla. Los frames de
     hitstop no gastan esa ventana: lo pulsado durante la congelación
     sale justo al terminar.
   - Movimientos (p. ej. 236 = ↓↘→): se buscan hacia atrás dentro de su
     ventana y se consumen al salir.
   ===================================================================== */
const Entrada = (() => {
  const BOTONES = ['puno', 'patada', 'esp'];
  const DIRS = ['izq', 'der', 'salto', 'abajo'];

  function crear() {
    const N = AJUSTES.HISTORIAL;
    const hist = Array.from({ length: N }, () => ({ tick: -1, dir: 5, mant: {}, pulsa: {}, usado: {}, congelado: false }));
    let ult = -1;                   // índice del último frame escrito
    let previo = {};                // botones mantenidos en el tick anterior
    let consumidoHasta = -1;        // tick hasta el que los movimientos ya se usaron
    const pendientes = {};          // pulsaciones llegadas entre ticks (aunque ya se hayan soltado)

    // el teclado o el táctil avisan de una pulsación (puede llegar entre dos ticks)
    function apuntar(k) { pendientes[k] = true; }

    // guarda la foto del tick: mant = lo que está pulsado ahora; facing para pasar a numpad relativo
    function registrar(tick, mant, facing, congelado) {
      ult = (ult + 1) % N;
      const e = hist[ult];
      const x = ((mant.der ? 1 : 0) - (mant.izq ? 1 : 0)) * (facing || 1);
      const y = mant.salto ? 1 : mant.abajo ? -1 : 0;
      e.tick = tick; e.dir = 5 + x + 3 * y; e.congelado = !!congelado;
      e.mant = {}; e.pulsa = {}; e.usado = {};
      for (const k of DIRS.concat(BOTONES, ['bloq'])) e.mant[k] = !!mant[k];
      for (const k of BOTONES.concat(['salto'])) e.pulsa[k] = (mant[k] && !previo[k]) || !!pendientes[k];
      for (const k in pendientes) delete pendientes[k];
      previo = e.mant;
    }

    // recorre el historial del más nuevo al más viejo
    function* atras() {
      for (let i = 0; i < N; i++) { const e = hist[(ult - i + N) % N]; if (e.tick < 0) return; yield e; }
    }

    // ¿hay una pulsación de k sin usar dentro de la ventana? (sin contar frames de hitstop)
    function hayBoton(k, ventana = AJUSTES.BUFFER_BOTON) {
      let edad = 0;
      for (const e of atras()) {
        if (e.pulsa[k] && !e.usado[k]) return e;
        if (!e.congelado && ++edad >= ventana) break;
      }
      return null;
    }
    function boton(k, ventana) { const e = hayBoton(k, ventana); if (e) e.usado[k] = true; return !!e; }

    // busca la secuencia (p. ej. [2,3,6]) hacia atrás en `ventana` frames; las marcadas
    // como opcionales en `saltables` pueden faltar (↓→ vale como ↓↘→)
    function movimiento(sec, ventana, saltables = []) {
      let paso = sec.length - 1, edad = 0;
      for (const e of atras()) {
        if (e.tick <= consumidoHasta) break;
        if (e.dir === sec[paso]) paso--;
        else if (paso > 0 && saltables.includes(sec[paso]) && e.dir === sec[paso - 1]) paso -= 2;   // se saltó la diagonal
        if (paso < 0) return true;
        if (!e.congelado && ++edad >= ventana) break;
      }
      return false;
    }
    // consume el movimiento: lo anterior a este tick ya no sirve para otro
    function consumir() { if (ult >= 0) consumidoHasta = hist[ult].tick; }

    const actual = () => (ult >= 0 ? hist[ult] : hist[0]);
    // últimos n frames para mostrar (fase de depuración)
    function historia(n = 20) { const r = []; for (const e of atras()) { r.push(e); if (r.length >= n) break; } return r; }

    return { apuntar, registrar, boton, hayBoton, movimiento, consumir, actual, historia };
  }
  return { crear, BOTONES };
})();
