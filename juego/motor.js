/* =====================================================================
   Motor de combate 1 contra 1.
   - Esqueleto y animación por poses (Stick).
   - Pintado en pixel art con Luchador y Escenario (lienzo de 320×160
     ampliado ×3) y el marcador a resolución completa.
   - Modos: 'ia' (rival de la máquina) y 'red' (otra persona: cada uno
     manda su estado y avisa de sus golpes; cada jugador manda en su vida).
   - Lógica a 60 ticks fijos contada en frames; el dibujo interpola entre
     ticks. Los valores ajustables están en ajustes.js.
   Ángulos de las poses en radianes desde «hacia abajo»; positivo = hacia
   donde mira. Brazos y piernas: [segmento superior, inferior].
   ===================================================================== */
const Stick = (() => {
  const MUSLO = 26, TIBIA = 26, BRAZO = 22, ANTEBRAZO = 21, TRONCO = 44, CABEZA = 11, CADERA = 50;
  const lerp = (a, b, k) => a + (b - a) * k;
  const GOLPES = AJUSTES.GOLPES;   // frame data en ajustes.js (en frames de 1/60 s)
  function nuevo(o) {
    return Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, facing: 1, estado: 'quieto', t: 0, enSuelo: true, sf: 1,
      pose: { lean: .05, agacha: 0, fa: [.9, 2.5], ba: [.4, 2.2], fl: [.32, .05], bl: [-.3, -.05], rot: 0 },
    }, o);
  }
  function objetivo(f, reloj) {
    const P = { lean: .1, agacha: 4 + Math.sin(reloj * 3) * 1.5, fa: [.55, 2.25], ba: [.95, 2.6], fl: [.5, .1], bl: [-.42, -.02], rot: 0 };   // guardia de luchador
    // el esqueleto solo se usa para el retrato y el dibujo vectorial antiguo: no decide golpes
    const g = datosGolpe(f), t = f.t;
    const fase = g ? (t <= g.pre ? 0 : t <= g.pre + g.act ? 1 : 2) : -1;
    switch (f.estado) {
      case 'andar': case 'adelante': case 'atras': {
        const ph = reloj * 13 * Math.sign(f.vx * f.facing || 1);
        P.fl = [.45 * Math.sin(ph), .45 * Math.sin(ph) - .25 - .25 * Math.max(0, Math.cos(ph))];
        P.bl = [-.45 * Math.sin(ph), -.45 * Math.sin(ph) - .25 - .25 * Math.max(0, -Math.cos(ph))];
        P.lean = .12; break;
      }
      case 'salto': P.fl = [1.0, -.2]; P.bl = [.25, -.7]; P.fa = [1.4, 2.6]; P.ba = [-.6, .4]; P.agacha = 0; break;
      case 'bloq': P.fa = [1.25, 2.95]; P.ba = [1.05, 2.75]; P.lean = -.06; P.agacha = 5; P.fl = [.45, .1]; P.bl = [-.4, -.1]; break;
      case 'dano': P.lean = -.4; P.fa = [-.5, -.3]; P.ba = [-.8, -.6]; P.fl = [.15, .05]; P.bl = [-.45, -.1]; break;
      case 'ko': P.rot = 1.45; P.lean = -.2; P.fa = [-1.6, -1.8]; P.ba = [-1.2, -1.3]; P.fl = [.15, .1]; P.bl = [-.2, -.25]; P.agacha = 0; break;
      case 'victoria': P.fa = [2.95, 3.05]; P.ba = [.4, 2.3]; P.lean = -.05; P.agacha = 0; break;
      case 'puno':
        if (fase === 0) { P.fa = [.2, 1.7]; P.lean = -.05; }
        else if (fase === 1) { P.fa = [1.57, 1.57]; P.lean = .3; P.ba = [-.45, .9]; P.fl = [.8, .3]; P.bl = [-.62, -.05]; P.agacha = 6; }
        else { P.fa = [1.2, 1.9]; P.lean = .12; }
        break;
      case 'patada':
        if (fase === 0) { P.fl = [1.1, -.3]; P.lean = -.15; P.fa = [1.0, 2.2]; }
        else if (fase === 1) { P.fl = [2.0, 1.95]; P.bl = [-.12, -.05]; P.lean = -.5; P.fa = [-.7, .1]; P.ba = [1.3, 2.5]; }
        else { P.fl = [.8, .2]; P.lean = -.1; }
        if (!f.enSuelo) P.bl = [.6, -.6];
        break;
      case 'esp':
        if (fase === 0) { P.fa = [-.7, .7]; P.ba = [1.0, 2.6]; P.agacha = 8; P.lean = -.18; P.fl = [.55, -.1]; P.bl = [-.5, -.2]; }   // carga el puño atrás
        else if (fase === 1) { P.fa = [1.57, 1.57]; P.ba = [-.6, .7]; P.lean = .42; P.agacha = 8; P.fl = [.95, .35]; P.bl = [-.85, -.1]; }
        else { P.fa = [1.3, 1.8]; P.lean = .2; P.agacha = 5; P.fl = [.7, .2]; P.bl = [-.6, -.1]; }
        break;
    }
    return P;
  }
  function animar(f, dt, reloj) {
    const P = objetivo(f, reloj), q = f.pose;
    const k = 1 - Math.exp(-dt * (GOLPES[f.estado] ? 38 : f.estado === 'ko' ? 7 : 20));
    q.lean = lerp(q.lean, P.lean, k); q.agacha = lerp(q.agacha, P.agacha, k); q.rot = lerp(q.rot, P.rot, k);
    for (const m of ['fa', 'ba', 'fl', 'bl']) { q[m][0] = lerp(q[m][0], P[m][0], k); q[m][1] = lerp(q[m][1], P[m][1], k); }
  }
  function articulaciones(f) {
    const q = f.pose, s = f.facing;
    const seg = (o, a, l) => [o[0] + Math.sin(a) * l * s, o[1] + Math.cos(a) * l];
    const cadera = [f.x, f.y - CADERA + q.agacha];
    const cuello = [cadera[0] + Math.sin(q.lean) * TRONCO * s, cadera[1] - Math.cos(q.lean) * TRONCO];
    const cabeza = [cuello[0] + Math.sin(q.lean) * (CABEZA + 3) * s, cuello[1] - Math.cos(q.lean) * (CABEZA + 3)];
    const codoF = seg(cuello, q.fa[0], BRAZO), manoF = seg(codoF, q.fa[1], ANTEBRAZO);
    const codoB = seg(cuello, q.ba[0], BRAZO), manoB = seg(codoB, q.ba[1], ANTEBRAZO);
    const rodF = seg(cadera, q.fl[0], MUSLO), pieF = seg(rodF, q.fl[1], TIBIA);
    const rodB = seg(cadera, q.bl[0], MUSLO), pieB = seg(rodB, q.bl[1], TIBIA);
    return { cadera, cuello, cabeza, codoF, manoF, codoB, manoB, rodF, pieF, rodB, pieB };
  }
  return { nuevo, animar, articulaciones, GOLPES };
})();

const Motor = (() => {
  const AJ = AJUSTES;
  const W = AJ.ANCHO, H = AJ.ALTO, SUELO = AJ.SUELO, PASO = 1 / AJ.TICKS_POR_SEGUNDO;
  const rnd = (a, b) => a + Math.random() * (b - a);     // SOLO efectos visuales (partículas, temblor)
  const lerp = (a, b, k) => a + (b - a) * k;
  const GOLPES = AJ.GOLPES;

  /* Opciones de prueba (no las usa el juego normal):
     o.sinBucle   → no arranca requestAnimationFrame; se avanza con api._avanzar(n)
     o.entradaA   → función (tick) → {izq, der, salto, abajo, puno, patada, bloq, esp} que sustituye al teclado
     o.entradaB   → lo mismo para el rival (sustituye a la IA)
     o.semillaLogica → semilla del azar de la lógica (daño, IA) */
  function combate(canvas, o) {
    const ctx = canvas.getContext('2d');
    const lo = Object.assign(document.createElement('canvas'), { width: 320, height: 160 }), g = lo.getContext('2d');
    const lo2 = Object.assign(document.createElement('canvas'), { width: 1920, height: 960 }), g2 = lo2.getContext('2d');   // luchadores y efectos, más detalle
    const red = o.modo === 'red' ? o.red : null;
    const esc = Escenario.crear(o.ambiente || Escenario.claves[(Math.random() * 3) | 0], o.semilla || (Math.random() * 1e9) | 0);
    const azar = crearAzar(o.semillaLogica ?? o.semilla ?? ((Math.random() * 1e9) | 0));   // todo lo que cambia el resultado sale de aquí

    const crear = (d, x, facing) => {
      const st = d.stats, f = Stick.nuevo({ x, y: SUELO, yBase: SUELO, facing, color: d.color, nombre: d.nombre, st, forma: d.forma || 0, semilla: azar() * 10 });
      f.hpMax = 100 + 20 * st.vida; f.hp = f.hpMax; f.energia = 0;
      f.vel = AJ.VEL_BASE + AJ.VEL_POR_PUNTO * st.velocidad;          // px por frame
      f.sf = 1 - AJ.REDUCCION_VELOCIDAD * st.velocidad;
      f.fd = {}; for (const n in GOLPES) f.fd[n] = framesGolpe(n, f.sf);   // frame data entera de este luchador
      const Fo = Luchador.FORMAS[f.forma] || {};
      f.mult = (1 + .12 * st.fuerza) * (1 + (Fo.dano || 0)); f.def = Math.min(.45, .045 * st.defensa); f.alc = Fo.alcance || 0;   // largo de la espada de cada etapa (la primera es corta)
      f.inp = {}; f.ent = Entrada.crear(); f.mostrado = f.hp;   // inp: lo que se mantiene pulsado; ent: buffer de entradas
      f.x0 = f.x; f.y0 = f.y;                // posición en el tick anterior (para interpolar el dibujo)
      f.flash = 0; f.choque = 0; f.aturde = 0;
      return f;
    };
    const A = crear(o.jugador, 260, 1), B = crear(o.rival, 700, -1);
    const nivelB = 1 + o.rival.stats.fuerza + o.rival.stats.vida + o.rival.stats.velocidad + o.rival.stats.defensa;
    const listo = o.listo ?? Math.min(1, (nivelB - 1) / 30);
    const parts = [], numeros = [], rafagas = [], impactos = [];

    /* --- estado del bucle --- */
    let acumulado = 0;                      // tiempo real pendiente de convertir en ticks
    let tick = 0;                           // ticks totales (incluye los congelados por hitstop)
    let ticksJuego = 0;                     // ticks en los que el juego avanzó (reloj de animaciones)
    let parada = 0;                         // hitstop: frames congelados tras un impacto
    let golpeado = null;                    // quién recibió el último impacto (vibra durante el hitstop)
    let temblor = 0, lento = 1, construir = 0, fin = null, raf = 0, last = performance.now(), envio = 0, alfa = 0;
    let tiempo = AJ.DURACION_RONDA * AJ.TICKS_POR_SEGUNDO;                       // frames de ronda
    let inicio = Math.round((esc.DUR + AJ.PAUSA_INICIO) * AJ.TICKS_POR_SEGUNDO);  // frames de presentación
    let remoto = null;                      // último estado recibido del rival (modo red)
    const reloj = () => (ticksJuego + (parada > 0 ? 0 : alfa)) / AJ.TICKS_POR_SEGUNDO;   // segundos, suave entre ticks (solo visual)

    /* --- entrada: los eventos solo apuntan; la lógica lee en el siguiente tick --- */
    const TECLAS = { KeyA: 'izq', ArrowLeft: 'izq', KeyD: 'der', ArrowRight: 'der', KeyW: 'salto', ArrowUp: 'salto', Space: 'salto',
      KeyS: 'abajo', ArrowDown: 'abajo', KeyJ: 'puno', KeyK: 'patada', KeyL: 'bloq', KeyU: 'esp' };
    const abajo = e => { const k = TECLAS[e.code]; if (k) { Sonido.iniciar(); if (!e.repeat) A.ent.apuntar(k); A.inp[k] = true; e.preventDefault(); } };
    const arriba = e => { const k = TECLAS[e.code]; if (k) { A.inp[k] = false; e.preventDefault(); } };
    if (!o.entradaA) { addEventListener('keydown', abajo); addEventListener('keyup', arriba); }
    const tactil = o.entradaA ? [] : [...document.querySelectorAll('#tactil [data-k]')];
    const tOn = e => { const k = e.currentTarget.dataset.k; A.ent.apuntar(k); A.inp[k] = true; e.preventDefault(); };
    const tOff = e => { A.inp[e.currentTarget.dataset.k] = false; e.preventDefault(); };
    tactil.forEach(b => { b.addEventListener('pointerdown', tOn); b.addEventListener('pointerup', tOff); b.addEventListener('pointerleave', tOff); b.addEventListener('pointercancel', tOff); });

    /* --- IA (contadores en frames, azar con semilla) --- */
    const ia = { espera: 36, bloqueo: 0, retirada: 0 };
    const seg = s => s * AJ.TICKS_POR_SEGUNDO;
    function pensar() {
      const i = B.inp; i.puno = i.patada = i.esp = i.salto = false;
      ia.espera--; ia.bloqueo--; ia.retirada--;
      const dist = Math.abs(A.x - B.x), haciaA = A.x > B.x ? 'der' : 'izq', huye = haciaA === 'der' ? 'izq' : 'der';
      const gA = datosGolpe(A);
      const viene = (gA && A.t <= gA.pre + 1 && dist < 110) || rafagas.some(r => r.dueno === A && Math.abs(r.x - B.x) < 180);
      if (viene && ia.bloqueo <= 0 && azar() < (.12 + .55 * listo) * .2) ia.bloqueo = seg(azar.entre(.25, .5));
      i.bloq = ia.bloqueo > 0; i.izq = i.der = false;
      if (i.bloq) return;
      if (ia.retirada > 0) { i[huye] = true; return; }
      if (ia.espera > 0) { if (dist > AJ.IA_DISTANCIA - 10) i[haciaA] = true; return; }
      ia.espera = seg(azar.entre(.14, .45)) * (1.2 - .6 * listo) * B.sf;
      if (B.energia >= 100 && azar() < .6) { i.esp = true; return; }
      if (dist > AJ.IA_DISTANCIA) { i[haciaA] = true; if (azar() < .06 + .1 * listo) i.salto = true; return; }
      const r = azar();
      if (r < .48) i.puno = true; else if (r < .8) i.patada = true; else if (r < .9) ia.retirada = seg(azar.entre(.2, .45)); else ia.bloqueo = seg(azar.entre(.2, .4));
    }

    /* ===== Máquina de estados =====
       quieto · adelante · atras · agachado · bloq        → libres: se puede actuar
       salto_ini (despegue) → salto (aire) → aterriza     → fases del salto
       puno · patada · esp                                → ataque (frame data en golpes.json)
       dano (hitstun) · bloq_stun (blockstun) · ko · victoria
       Todo cambio de estado pasa por cambiar(), que reinicia el contador f.t. */
    const OCUPADO = new Set(['ko', 'dano', 'bloq_stun', 'salto_ini', 'aterriza', 'victoria']);
    const cambiar = (f, e) => { f.estado = e; f.t = 0; };

    // intenta empezar un ataque desde el buffer; `permitidos` limita (cancelaciones). Prioridad: especial > normal
    function intentarAtaque(f, permitidos) {
      const E = f.ent, vale = n => !permitidos || permitidos.includes(n);
      const atacar = n => { cambiar(f, n); f.golpeo = false; if (f.enSuelo) f.vx = 0; return true; };
      if (vale('esp') && f.energia >= 100) {
        const M = AJ.MOVIMIENTOS.esp, b = M.botones.find(k => E.hayBoton(k));
        if (b && E.movimiento(M.secuencia, M.ventana, M.saltables)) { E.boton(b); E.consumir(); f.energia = 0; return atacar('esp'); }
        if (E.boton('esp')) { f.energia = 0; return atacar('esp'); }
      }
      if (vale('patada') && E.boton('patada')) return atacar('patada');
      if (vale('puno') && E.boton('puno')) return atacar('puno');
      return false;
    }

    // decide qué hace f este tick a partir de su buffer. Prioridad: especial > normal > movimiento
    function controlar(f) {
      const ahora = f.ent.actual(), mant = ahora.mant, dir = ahora.dir;
      if (OCUPADO.has(f.estado)) return;                 // lo pulsado espera en el buffer
      const g = datosGolpe(f);
      if (g) {                                           // atacando: solo se sale cancelando
        const c = g.cancelar;
        if (c && (!c.si_contacto || f.golpeo) && f.t > g.pre && f.t <= g.pre + g.act + c.tras_activo) intentarAtaque(f, c.a);
        return;
      }
      if (intentarAtaque(f, null)) return;
      const x = dir % 3 === 0 ? 1 : dir % 3 === 1 ? -1 : 0;   // 6/9/3 adelante, 4/7/1 atrás (numpad relativo)
      if (!f.enSuelo) { f.vx = lerp(f.vx, x * f.facing * f.vel, AJ.CONTROL_AIRE); return; }
      if (mant.bloq) { if (f.estado !== 'bloq') cambiar(f, 'bloq'); f.bajo = dir <= 3; f.vx *= .5; return; }   // L+abajo: bloqueo agachado
      if (dir <= 3) { if (f.estado !== 'agachado') cambiar(f, 'agachado'); f.vx = 0; return; }
      if (dir >= 7) { cambiar(f, 'salto_ini'); f.vx = 0; return; }   // la dirección del salto se decide al despegar
      const e = x > 0 ? 'adelante' : x < 0 ? 'atras' : 'quieto';
      if (f.estado !== e) cambiar(f, e);
      f.vx = x * f.facing * f.vel * (x < 0 ? AJ.FACTOR_ATRAS : 1);
    }

    /* --- golpes --- */
    // chispas e impacto proporcionales a la fuerza (solo visual: Math.random, px/s)
    function chispazo(x, y, dir, color, fuerza, bloqueado) {
      const n = bloqueado ? 6 : AJ.CHISPAS[fuerza] || 10, v = bloqueado ? .6 : .55 + .3 * fuerza;
      for (let k = 0; k < n; k++) parts.push({ x, y, vx: dir * rnd(40, 420) * v + rnd(-80, 80), vy: rnd(-380, 120) * v, vida: rnd(.25, .45 + .1 * fuerza), c: bloqueado ? '#ffffff' : k % 3 ? color : '#fff6c8', s: Math.random() < .2 + .12 * fuerza ? 2 : 1 });
      impactos.push({ x, y, t: 0, c: bloqueado ? '#ffffff' : '#ffd23d', tam: bloqueado ? .7 : .6 + .35 * fuerza, rayas: !bloqueado && fuerza >= 3, dir });
    }
    // efectos de un impacto, iguales en los dos lados de la red
    function efectos(de, g, dir, px, py, color, bloqueado) {
      chispazo(px, py, dir, color, g.fuerza, bloqueado);
      if (!o.sinBucle) Sonido.golpe(g.fuerza, bloqueado);
      if (AJ.TEMBLOR_PANTALLA && !bloqueado && g.fuerza >= 3) temblor = Math.max(temblor, AJ.TEMBLOR_PX);
      parada = Math.max(parada, bloqueado ? Math.round(g.hitstop * AJ.HITSTOP_BLOQUEO) : g.hitstop);
      golpeado = de;
    }
    // recibe un golpe: el defensor decide si lo bloquea y cuánto le quita. g: datos del golpe
    function recibir(de, bruto, g, dir, px, py, color) {
      if (de.estado === 'ko' || fin) return 0;
      const bloquea = (de.estado === 'bloq' || de.estado === 'bloq_stun') && dir * de.facing < 0;
      let d = bruto * (1 - de.def) * (bloquea ? AJ.DANO_BLOQUEADO : 1);
      if (!de.enSuelo && !bloquea) d *= 1.1;
      de.hp = Math.max(0, de.hp - d);
      de.vx = dir * g.empuje * (bloquea ? AJ.EMPUJE_BLOQUEADO : 1);
      de.energia = Math.min(100, de.energia + d * 1.3);
      efectos(de, g, dir, px, py, color, bloquea);
      numeros.push({ x: de.x, y: de.y - 150, txt: bloquea ? 'BLOQUEO' : String(Math.round(d)), vida: .9, c: bloquea ? '#ffffff' : '#ffd23d', tam: bloquea ? 1 : .85 + .2 * g.fuerza });
      if (!bloquea) {
        de.flash = AJ.DESTELLO;
        // reacción según dónde da y con qué fuerza (la dibuja sprites.js)
        de.reaccion = { zona: de.estado === 'agachado' || ((de.estado === 'bloq' || de.estado === 'bloq_stun') && de.bajo) ? 'baja' : g.zona, k: AJ.REACCION[g.fuerza] || 1 };
      } else de.choque = AJ.CHOQUE_BLOQUEO;
      if (de.hp <= 0) { cambiar(de, 'ko'); de.vy = AJ.KO_VY; de.enSuelo = false; de.vx = dir * AJ.KO_VX; lento = AJ.CAMARA_LENTA_KO; if (AJ.TEMBLOR_PANTALLA) temblor = AJ.TEMBLOR_PX * 1.3; }
      else if (bloquea) { cambiar(de, 'bloq_stun'); de.aturde = g.bloqueo; }                       // blockstun
      else { cambiar(de, 'dano'); de.aturde = g.aturde; if (g.fuerza >= 3) { de.vy = AJ.LANZA_VY; de.enSuelo = false; } }   // hitstun
      return d;
    }
    function conecta(at, de, g, px, py) {
      const v = AJ.VARIACION_DANO, bruto = g.dano * at.mult * azar.entre(1 - v, 1 + v), dir = at.facing;
      at.energia = Math.min(100, at.energia + bruto * 2.2);
      if (red && de === B) {                      // el rival calcula su propio daño; aquí solo efectos
        red.enviar('g', { b: bruto, e: g.empuje, a: g.aturde, k: g.bloqueo, z: g.fuerza, h: g.hitstop, y: g.zona });
        efectos(de, g, dir, px, py, at.color, de.estado === 'bloq' || de.estado === 'bloq_stun');
        de.flash = AJ.DESTELLO;
        return;
      }
      recibir(de, bruto, g, dir, px, py, at.color);
      if (de.hp <= 0) acabar(at === A, 'K.O.');
    }

    // cajas en coordenadas del mundo {x0, x1, y0, y1} (también las usará la vista de depuración)
    function cajaCuerpo(f) {
      const bajo = f.estado === 'agachado' || ((f.estado === 'bloq' || f.estado === 'bloq_stun') && f.bajo);
      const C = AJ.CUERPO[bajo ? 'agachado' : f.enSuelo ? 'de_pie' : 'aire'];
      return { x0: f.x - C.ancho, x1: f.x + C.ancho, y0: f.y - C.alto, y1: f.y + C.bajo };
    }
    /* Caja de golpe = lo que el sprite dibuja por delante del cuerpo en ese fotograma
       (hoja, arco del tajo, líneas de velocidad), calculada al generar las hojas.
       Si la espada toca la caja de daño del rival, da (salvo que bloquee). */
    function cajaGolpe(f, g) {
      const fr = typeof Sprites !== 'undefined' && Sprites.fotograma(f);
      if (fr && fr.golpe) {
        const E = AJ.PX_SPRITE, dx = Sprites.avance(f), oy = fr.oy || 0;
        const a = f.x + f.facing * (fr.golpe[0] + dx) * E, b = f.x + f.facing * (fr.golpe[1] + dx) * E;
        let y0 = f.y - (fr.golpe[3] + oy) * E, y1 = f.y - (fr.golpe[2] + oy) * E;
        if (y1 - y0 < AJ.GOLPE_ALTO_MIN) { const c = (y0 + y1) / 2; y0 = c - AJ.GOLPE_ALTO_MIN / 2; y1 = c + AJ.GOLPE_ALTO_MIN / 2; }
        return { x0: Math.min(a, b), x1: Math.max(a, b), y0, y1 };
      }
      // respaldo (sin datos de sprite): caja fija de golpes.json
      const alcance = Math.max(AJ.ALCANCE_MIN, g.alcance + f.alc), y = f.y - g.altura;
      // de 6 px por delante del centro hasta el alcance menos medio cuerpo del rival
      const a = f.x + f.facing * 6, b = f.x + f.facing * (alcance - AJ.CUERPO.de_pie.ancho);
      return { x0: Math.min(a, b), x1: Math.max(a, b), y0: y - g.grosor / 2, y1: y + g.grosor / 2 };
    }
    const chocan = (p, q) => p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1;

    // un tick de física y transiciones automáticas de un luchador (velocidades en px/frame)
    function fisica(f, otro, local) {
      f.t++;
      const g = datosGolpe(f);
      if (g) {
        const activo = f.t > g.pre && f.t <= g.pre + g.act;
        if (f.estado === 'esp' && f.enSuelo && activo && !f.golpeo) f.vx = f.facing * g.embestida;   // embestida
        if (local && !f.golpeo && activo && otro.estado !== 'ko') {
          const hb = cajaGolpe(f, g);
          if (chocan(hb, cajaCuerpo(otro))) {
            f.golpeo = true;
            const px = f.facing > 0 ? Math.max(hb.x0, otro.x - 12) : Math.min(hb.x1, otro.x + 12);   // la chispa sale en el cuerpo del rival
            conecta(f, otro, g, px, f.y - g.altura);
          }
        }
        if (f.t >= g.total) cambiar(f, f.enSuelo ? 'quieto' : 'salto');
      }
      switch (f.estado) {
        case 'salto_ini':                                  // despegue: al acabar, salta hacia donde se mantenga
          if (f.t > AJ.ESTADOS.salto_ini) {
            const d = f.ent.actual().dir, x = d % 3 === 0 ? 1 : d % 3 === 1 ? -1 : 0;
            cambiar(f, 'salto'); f.vy = AJ.SALTO_VY; f.enSuelo = false; f.vx = x * f.facing * f.vel;
          }
          break;
        case 'aterriza': if (f.t >= AJ.ESTADOS.aterriza) cambiar(f, 'quieto'); break;
        case 'dano': if (f.t > f.aturde) cambiar(f, f.enSuelo ? 'quieto' : 'salto'); break;
        case 'bloq_stun': if (f.t >= f.aturde) cambiar(f, f.ent.actual().mant.bloq ? 'bloq' : 'quieto'); break;   // si sigue con L, sigue bloqueando sin hueco
      }
      if (!f.enSuelo) f.vy += AJ.GRAVEDAD;
      f.x += f.vx; f.y += f.vy;
      if (f.y >= SUELO) {
        f.y = SUELO; f.vy = 0;
        if (!f.enSuelo) {
          f.enSuelo = true;
          if (f.estado === 'salto' || GOLPES[f.estado]) { cambiar(f, 'aterriza'); f.vx = 0; }   // aterrizar corta el ataque aéreo
          for (let k = 0; k < 6; k++) parts.push({ x: f.x + rnd(-14, 14), y: SUELO, vx: rnd(-120, 120), vy: rnd(-120, -20), vida: .3, c: '#c8b090' });
        }
      }
      if (f.enSuelo && !LIBRE_MOV.has(f.estado)) f.vx *= AJ.ROZAMIENTO;
      f.x = Math.max(AJ.BORDE, Math.min(W - AJ.BORDE, f.x));
      if (GIRA.has(f.estado)) f.facing = otro.x >= f.x ? 1 : -1;
    }
    const LIBRE_MOV = new Set(['quieto', 'adelante', 'atras', 'salto']);              // sin rozamiento extra
    const GIRA = new Set(['quieto', 'adelante', 'atras', 'agachado', 'bloq', 'salto', 'salto_ini', 'aterriza']);   // se giran hacia el rival

    // ráfagas de energía (r.vx en px/frame, r.vida en frames)
    function mover_rafagas() {
      for (let i = rafagas.length - 1; i >= 0; i--) {
        const r = rafagas[i]; r.x += r.vx; r.vida--;
        if (Math.random() < .8) parts.push({ x: r.x - Math.sign(r.vx) * 8, y: r.y + rnd(-5, 5), vx: -r.vx * 6 + rnd(-30, 30), vy: rnd(-40, 40), vida: .25, c: r.col[1] });
        const obj = r.dueno === A ? B : A;
        const local = !red || r.dueno === A;        // en red solo comprueba sus ráfagas
        if (obj.estado !== 'ko' && Math.abs(r.x - obj.x) < 24 && r.y > obj.y - 110 && r.y < obj.y + 5) {
          if (local) conecta(r.dueno, obj, framesGolpe('esp', r.dueno.sf), r.x, r.y);
          rafagas.splice(i, 1); continue;
        }
        if (r.vida <= 0 || r.x < -20 || r.x > W + 20) rafagas.splice(i, 1);
      }
    }

    function acabar(gana, como) {
      if (fin) return;
      fin = { t: 0, gana, como };
      cambiar(gana ? A : B, 'victoria');
    }

    /* --- red --- */
    function aplicarRemoto() {
      if (!remoto) return;
      const m = remoto, x = W - m.x;            // cada uno se ve a sí mismo a la izquierda
      B.x = Math.abs(B.x - x) > 120 ? x : lerp(B.x, x, .26);
      B.y = m.y; B.vx = -m.vx; B.vy = m.vy; B.enSuelo = m.y >= SUELO - .5; B.facing = -m.f;
      if (B.estado !== m.e) { B.estado = m.e; B.t = m.t; B.lanzo = false; } else B.t = Math.max(B.t, m.t);
      B.hp = m.hp; B.energia = m.en;
    }
    const api = {
      recibir(tipo, d) {
        if (tipo === 'e') remoto = d;
        else if (tipo === 'g') {
          const dir = A.x >= B.x ? 1 : -1;
          recibir(A, d.b, { empuje: d.e, aturde: d.a || 16, bloqueo: d.k || 10, fuerza: d.z || (d.s ? 3 : 1), hitstop: d.h || 7, zona: d.y || 'media' }, dir, A.x - dir * 10, A.y - 70, B.color);
          if (A.hp <= 0) { red.enviar('ko', {}); acabar(false, 'K.O.'); }
        } else if (tipo === 'ko') { if (B.hp > 0) B.hp = 0; if (B.estado !== 'ko') B.t = 0; B.estado = 'ko'; acabar(true, 'K.O.'); }
        else if (tipo === 'salir') { acabar(true, 'ABANDONO'); }
      },
    };

    /* --- un tick de lógica: 1/60 s fijo, sin dt --- */
    function paso() {
      tick++;
      // entrada grabada/simulada (pruebas): sustituye al teclado (A) o a la IA (B)
      const simular = (f, fn) => { const e = fn(tick) || {}; for (const k of ['izq', 'der', 'salto', 'abajo', 'puno', 'patada', 'bloq', 'esp']) f.inp[k] = !!e[k]; };
      if (o.entradaA) simular(A, o.entradaA);
      if (o.entradaB) simular(B, o.entradaB);
      // el buffer apunta también durante el hitstop (esos frames no gastan la ventana de los botones)
      A.ent.registrar(tick, A.inp, A.facing, parada > 0);
      for (const f of [A, B]) { if (f.flash > 0) f.flash--; if (f.choque > 0) f.choque--; }
      if (parada <= 1) golpeado = null;
      if (red && ++envio >= AJ.ENVIO_CADA) {
        envio = 0;
        red.enviar('e', { x: Math.round(A.x), y: Math.round(A.y), vx: +A.vx.toFixed(2), vy: +A.vy.toFixed(2), f: A.facing, e: A.estado, t: A.t, hp: Math.round(A.hp * 10) / 10, en: Math.round(A.energia) });
      }
      if (parada > 0) { parada--; return; }     // hitstop: el mundo se congela (los eventos de teclado se siguen apuntando)
      ticksJuego++;
      for (const f of [A, B]) { f.x0 = f.x; f.y0 = f.y; }

      if (inicio > 0) inicio--;
      else if (!fin) {
        if (--tiempo <= 0) { tiempo = 0; acabar(A.hp / A.hpMax >= B.hp / B.hpMax, 'TIEMPO'); }
        controlar(A);
        if (!red) { if (!o.entradaB) pensar(); B.ent.registrar(tick, B.inp, B.facing, false); controlar(B); }
      } else { A.inp = {}; B.inp = {}; for (const f of [A, B]) if (['adelante', 'atras', 'agachado', 'bloq'].includes(f.estado)) { cambiar(f, 'quieto'); f.vx = 0; } }
      fisica(A, B, true);
      if (red) { aplicarRemoto(); fisica(B, A, false); } else fisica(B, A, true);
      mover_rafagas();
      if (!red) {
        const sep = B.x - A.x, S = AJ.SEPARACION;
        if (Math.abs(sep) < S && Math.abs(A.y - B.y) < 60 && A.estado !== 'ko' && B.estado !== 'ko') { const m = (S - Math.abs(sep)) / 2 * Math.sign(sep || 1); A.x -= m; B.x += m; }
      } else if (Math.abs(B.x - A.x) < AJ.SEPARACION_RED && Math.abs(A.y - B.y) < 60) A.x = B.x - AJ.SEPARACION_RED * Math.sign(B.x - A.x || 1);
      for (const f of [A, B]) f.mostrado = Math.max(f.hp, f.mostrado - 40 / AJ.TICKS_POR_SEGUNDO);
    }

    /* --- dibujo (interpolado entre el tick anterior y el actual) --- */
    function pintarLo(dtv) {
      const r = reloj();
      esc.dibujar(g, construir, r);
      g2.clearRect(0, 0, 1920, 960);
      if (construir < esc.DUR - .3) return;
      const orden = GOLPES[B.estado] ? [A, B] : [B, A];
      const k = parada > 0 ? 1 : alfa;
      for (const f of orden) {
        const x = f.x, y = f.y;
        f.x = lerp(f.x0, x, k); f.y = lerp(f.y0, y, k);      // posición suave solo para pintar
        if (f === golpeado && parada > 0) f.x += (Math.floor(performance.now() / 33) % 2 ? 1 : -1) * AJ.VIBRA_GOLPEADO;   // vibra en el hitstop
        f.yBase = SUELO;
        if (typeof Sprites === 'undefined') Stick.animar(f, dtv, r);
        Luchador.dibujar(g2, f, Stick.articulaciones(f), r);
        f.x = x; f.y = y;
      }
      // ráfagas de energía
      for (const q of rafagas) {
        const E = Luchador.ESC, K = Luchador.K, x = q.x * E, y = q.y * E, p = 1 + Math.sin(r * 40) * .6, d = Math.sign(q.vx);
        g2.save(); g2.globalAlpha = .5;
        Luchador.relleno(g2, [[x, y - 6 * K], [x - d * 26 * K, y - K], [x - d * 26 * K, y + K], [x, y + 6 * K]], q.col[2]);
        g2.restore();
        Luchador.circulo(g2, [x, y], Math.round((7 + p) * K), q.col[2]); Luchador.circulo(g2, [x, y], Math.round((5 + p * .5) * K), q.col[1]); Luchador.circulo(g2, [x, y], Math.round(3 * K), q.col[0]);
      }
      // estrellas de impacto
      for (let i = impactos.length - 1; i >= 0; i--) {
        const m = impactos[i]; m.t += dtv || .004; const kk = m.t / .2;
        if (kk >= 1) { impactos.splice(i, 1); continue; }
        const x = m.x * Luchador.ESC, y = m.y * Luchador.ESC, R = 15 * (m.tam || 1) * Luchador.K * (.4 + kk);
        g2.globalAlpha = 1 - kk;
        for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5 + m.x, l = j % 2 ? R * .55 : R; Luchador.trazo(g2, [x + Math.cos(a) * l * .3, y + Math.sin(a) * l * .3], [x + Math.cos(a) * l, y + Math.sin(a) * l], j % 2 ? 1 : 2, j % 2 ? m.c : '#ffffff'); }
        if (kk < .35) Luchador.circulo(g2, [x, y], 6 * (m.tam || 1) * Luchador.S * (1 - kk), '#ffffff');
        if (m.rayas && kk < .6) for (let j = -2; j <= 2; j++) {           // golpe fuerte: rayas de velocidad hacia atrás
          const yy = y + j * 7 * Luchador.K, l = (60 - Math.abs(j) * 12) * Luchador.K * (1 - kk);
          Luchador.trazo(g2, [x + m.dir * 6 * Luchador.K, yy], [x + m.dir * (6 * Luchador.K + l), yy], 2, '#ffffff');
        }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.vida -= dtv; if (p.vida <= 0) { parts.splice(i, 1); continue; }
        p.vy += 900 * dtv; p.x += p.vx * dtv; p.y += p.vy * dtv;
        g2.globalAlpha = Math.min(1, p.vida * 3); g2.fillStyle = p.c; g2.fillRect(p.x * Luchador.ESC, p.y * Luchador.ESC, ((p.s || 1) + 1) * Luchador.S, ((p.s || 1) + 1) * Luchador.S);
      }
      g2.globalAlpha = 1;
    }

    function hud() {
      const barra = (f, x, dir) => {
        const w = 360, pct = f.hp / f.hpMax, pm = f.mostrado / f.hpMax;
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x, 26, w * dir, 20);
        ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(x, 26, w * pm * dir, 20);
        ctx.fillStyle = pct > .3 ? '#ffd23d' : '#ff2e43'; ctx.fillRect(x, 26, w * pct * dir, 20);
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.strokeRect(x, 26, w * dir, 20);
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x, 52, 200 * dir, 7);
        ctx.fillStyle = f.energia >= 100 ? '#5fe0ff' : 'rgba(95,224,255,.6)'; ctx.fillRect(x, 52, 2 * f.energia * dir, 7);
        ctx.textAlign = dir > 0 ? 'left' : 'right';
        ctx.font = '600 15px "Chakra Petch", sans-serif'; ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
        ctx.fillText(f.nombre.toUpperCase() + '  ·  ' + Math.ceil(f.hp) + '/' + f.hpMax, x, 18);
        ctx.font = '600 10px "JetBrains Mono", monospace'; ctx.fillStyle = '#ffe9a8';
        ctx.fillText((Luchador.FORMAS[f.forma] || {}).nombre.toUpperCase() + (f.energia >= 100 ? (f === A ? '  ·  GOLPE FUERTE LISTO (U)' : '  ·  GOLPE FUERTE LISTO') : ''), x, 74);
        ctx.shadowBlur = 0;
      };
      barra(A, 30, 1); barra(B, W - 30, -1);
      ctx.textAlign = 'center'; ctx.font = '700 32px "Chakra Petch", sans-serif'; ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6;
      ctx.fillText(Math.ceil(tiempo / AJ.TICKS_POR_SEGUNDO), W / 2, 48);
      if (o.titulo) { ctx.font = '600 11px "JetBrains Mono", monospace'; ctx.fillStyle = '#ffe9a8'; ctx.fillText(o.titulo.toUpperCase(), W / 2, 70); }
      if (construir < esc.DUR) {
        ctx.font = '600 13px "JetBrains Mono", monospace'; ctx.fillStyle = '#ffffff';
        ctx.fillText('CONSTRUYENDO ESCENARIO · ' + esc.nombre.toUpperCase(), W / 2, H - 22);
      }
      const ini = inicio / AJ.TICKS_POR_SEGUNDO;
      if (ini > 0 && construir >= esc.DUR - .3) {
        ctx.font = '700 60px "Chakra Petch", sans-serif'; ctx.fillStyle = '#ffd23d'; ctx.shadowColor = '#ff6a1c'; ctx.shadowBlur = 24;
        ctx.globalAlpha = Math.min(1, ini * 2);
        ctx.fillText(ini > .55 ? A.nombre.toUpperCase() + '  VS  ' + B.nombre.toUpperCase() : '¡PELEA!', W / 2, 200);
        ctx.globalAlpha = 1;
      }
      if (fin && fin.t > .2 && fin.t < 1.8) {
        ctx.font = '700 90px "Chakra Petch", sans-serif'; ctx.fillStyle = '#fff'; ctx.shadowColor = '#ff6a1c'; ctx.shadowBlur = 30;
        ctx.globalAlpha = Math.min(1, (fin.t - .2) * 3); ctx.fillText(fin.como, W / 2, 210); ctx.globalAlpha = 1;
      }
      ctx.shadowBlur = 0;
    }

    function pintar(real) {
      const dtv = parada > 0 ? 0 : real * lento;   // tiempo visual (partículas): se congela con el hitstop
      pintarLo(dtv);
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      let ox = 0, oy = 0;
      if (temblor > 0) {                          // temblor de pantalla: oscila y se apaga en ~0,3 s
        const t = performance.now() / 1000;
        ox = Math.sin(t * 90) * temblor; oy = Math.cos(t * 71) * temblor * .6;
        temblor = Math.max(0, temblor - real * AJ.TEMBLOR_PX * 3.5);
      }
      ctx.drawImage(lo, Math.round(ox), Math.round(oy), W, H);
      ctx.drawImage(lo2, Math.round(ox), Math.round(oy), W, H);
      ctx.textAlign = 'center';
      for (let i = numeros.length - 1; i >= 0; i--) {
        const n = numeros[i]; ctx.font = `700 ${Math.round(24 * (n.tam || 1))}px "Chakra Petch", sans-serif`; n.vida -= real; if (n.vida <= 0) { numeros.splice(i, 1); continue; }
        n.y -= real * 60; ctx.globalAlpha = Math.min(1, n.vida * 2); ctx.fillStyle = '#000'; ctx.fillText(n.txt, n.x + 2, n.y + 2); ctx.fillStyle = n.c; ctx.fillText(n.txt, n.x, n.y);
      }
      ctx.globalAlpha = 1;
      hud();
    }

    function avisarFin() {
      if (fin && fin.t > 1.9 && !fin.avisado) {
        fin.avisado = true;
        const como = fin.como === 'K.O.' ? 'por K.O.' : fin.como === 'ABANDONO' ? 'por abandono' : 'a los puntos';
        const txt = fin.gana ? `Has ganado a ${B.nombre} (${como}). Te quedaban ${Math.ceil(A.hp)} de ${A.hpMax} de vida.`
          : `${B.nombre} te ha ganado (${como}). Resuelve más retos para subir de forma y mejorar tu luchador.`;
        o.alTerminar(fin.gana, txt, fin.como);
      }
    }

    /* ===== Depuración (F1 mostrar · F2 pausa · F3 avanzar un frame en pausa) =====
       Cajas de daño (verde) y de golpe (rojo: activa; contorno: aún en arranque),
       historial de entradas de cada luchador, contador de frames, estado con su
       frame y fase, y la pose de la hoja que se está dibujando. */
    const depura = { visible: false, pausa: false, pasos: 0 };
    const FLECHA = { 1: '↙', 2: '↓', 3: '↘', 4: '←', 5: '·', 6: '→', 7: '↖', 8: '↑', 9: '↗' };
    const teclaDepura = e => {
      if (e.code === 'F1') { depura.visible = !depura.visible; if (!depura.visible) depura.pausa = false; }
      else if (e.code === 'F2' && !red) { depura.pausa = !depura.pausa; depura.visible = true; }    // en red no se puede parar
      else if (e.code === 'F3' && depura.pausa) depura.pasos++;
      else return;
      e.preventDefault();
    };
    if (!o.entradaA) addEventListener('keydown', teclaDepura);

    // texto de una línea del historial: dirección + botones pulsados (×frames que se repite)
    function historial(f, max) {
      const lineas = [];
      for (const e of f.ent.historia(AJ.HISTORIAL)) {
        const b = (e.pulsa.puno ? 'J' : '') + (e.pulsa.patada ? 'K' : '') + (e.pulsa.esp ? 'U' : '') + (e.mant.bloq ? ' L' : '');
        const txt = FLECHA[e.dir] + ' ' + b + (e.congelado ? ' ❄' : '');
        const u = lineas[lineas.length - 1];
        if (u && u.txt === txt && !b.trim()) u.n++; else lineas.push({ txt, n: 1 });
        if (lineas.length > max) { lineas.pop(); break; }
      }
      return lineas;
    }
    function faseDe(f) {
      const g = datosGolpe(f), t = f.t;
      if (g) return `${f.estado} ${t}/${g.total} · ${t <= g.pre ? 'arranque' : t <= g.pre + g.act ? 'ACTIVO' : 'recuperación'} (${g.pre}/${g.act}/${g.post})`;
      if (f.estado === 'dano' || f.estado === 'bloq_stun') return `${f.estado} ${t}/${f.aturde}`;
      return `${f.estado} ${t}`;
    }
    function pintarDepuracion() {
      ctx.save();
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      const caja = (c, relleno, borde, discontinua) => {
        ctx.setLineDash(discontinua ? [4, 3] : []);
        if (relleno) { ctx.fillStyle = relleno; ctx.fillRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0); }
        ctx.strokeStyle = borde; ctx.lineWidth = 1.5; ctx.strokeRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
      };
      for (const f of [A, B]) {
        caja(cajaCuerpo(f), 'rgba(60,255,120,.18)', '#3cff78');
        const g = datosGolpe(f);
        if (g && f.t <= g.pre + g.act) {
          const activo = f.t > g.pre;
          caja(cajaGolpe(f, g), activo ? 'rgba(255,40,60,.45)' : null, '#ff2840', !activo);
        }
        ctx.setLineDash([]); ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(f.x - 5, f.y); ctx.lineTo(f.x + 5, f.y); ctx.moveTo(f.x, f.y - 5); ctx.lineTo(f.x, f.y + 5); ctx.stroke();
      }
      // paneles de texto
      ctx.font = '600 11px "JetBrains Mono", monospace'; ctx.textBaseline = 'top'; ctx.shadowBlur = 0;
      const panel = (f, x, alin) => {
        const pose = typeof Sprites !== 'undefined' ? Sprites.pose(f).join(' #') : '';
        const filas = [faseDe(f), 'pose: ' + pose, `x ${f.x.toFixed(1)}  vx ${f.vx.toFixed(2)}  vy ${f.vy.toFixed(2)}`, '— entradas (nuevas arriba) —',
          ...historial(f, 14).map(l => l.txt + (l.n > 1 ? '  ×' + l.n : ''))];
        ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(alin === 'left' ? x - 6 : x - 236, 84, 242, 16 + filas.length * 14);
        ctx.textAlign = alin;
        filas.forEach((t, i) => { ctx.fillStyle = i === 0 ? '#ffd23d' : i < 3 ? '#cfe8ff' : '#ffffff'; ctx.fillText(t, x, 92 + i * 14); });
      };
      panel(A, 30, 'left'); panel(B, W - 30, 'right');
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(W / 2 - 150, 84, 300, 46);
      ctx.fillStyle = depura.pausa ? '#ff5a4a' : '#5fe0ff';
      ctx.fillText(`tick ${tick} · juego ${ticksJuego}${parada > 0 ? ' · hitstop ' + parada : ''}${depura.pausa ? ' · PAUSA' : ''}`, W / 2, 92);
      ctx.fillStyle = '#ffffff'; ctx.fillText(red ? 'F1 ocultar (en red no hay pausa)' : 'F1 ocultar · F2 pausa · F3 +1 frame', W / 2, 108);
      ctx.restore();
    }

    /* --- bucle de pantalla: acumula tiempo real y lo gasta en ticks fijos («Fix Your Timestep») --- */
    function frame(now) {
      let real = Math.min(AJ.MAX_FRAME_S, Math.max(0, (now - last) / 1000)); last = now;
      if (depura.pausa) {                        // pausa de depuración: solo avanza con F3, de tick en tick
        for (; depura.pasos > 0; depura.pasos--) paso();
        acumulado = 0; alfa = 1;
        pintar(0); pintarDepuracion();
        raf = requestAnimationFrame(frame);
        return;
      }
      construir += real;
      if (fin) { fin.t += real; lento = Math.min(1, lento + real * .5); }
      acumulado += real * lento;                 // la cámara lenta del K.O. solo frena el acumulador
      let n = 0;
      while (acumulado >= PASO && n < AJ.MAX_TICKS_POR_FRAME) { paso(); acumulado -= PASO; n++; }
      if (acumulado >= PASO) acumulado %= PASO;  // demasiado atraso: se descarta en vez de acelerar
      alfa = acumulado / PASO;
      pintar(real);
      if (depura.visible) pintarDepuracion();
      avisarFin();
      raf = requestAnimationFrame(frame);
    }
    if (!o.sinBucle) raf = requestAnimationFrame(frame);

    return Object.assign(api, {
      parar() {
        cancelAnimationFrame(raf);
        removeEventListener('keydown', abajo); removeEventListener('keyup', arriba); removeEventListener('keydown', teclaDepura);
        tactil.forEach(b => { b.removeEventListener('pointerdown', tOn); b.removeEventListener('pointerup', tOff); b.removeEventListener('pointerleave', tOff); b.removeEventListener('pointercancel', tOff); });
      },
      _estado: () => ({ A, B, fin, tiempo, tick, ticksJuego }),
      _depura: depura,
      _cajas: f => ({ cuerpo: cajaCuerpo(f), golpe: datosGolpe(f) ? cajaGolpe(f, datosGolpe(f)) : null }),
      // pruebas: avanza n ticks de lógica sin dibujar (el escenario se da por construido)
      _avanzar(n) { construir = esc.DUR; for (let i = 0; i < n; i++) paso(); },
    });
  }
  return { combate };
})();
