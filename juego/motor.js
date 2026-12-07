/* =====================================================================
   Motor de combate 1 contra 1.
   - Esqueleto y animación por poses (Stick).
   - Pintado en pixel art con Luchador y Escenario (lienzo de 320×160
     ampliado ×3) y el marcador a resolución completa.
   - Modos: 'ia' (rival de la máquina) y 'red' (otra persona: cada uno
     manda su estado y avisa de sus golpes; cada jugador manda en su vida).
   Ángulos de las poses en radianes desde «hacia abajo»; positivo = hacia
   donde mira. Brazos y piernas: [segmento superior, inferior].
   ===================================================================== */
const Stick = (() => {
  const MUSLO = 26, TIBIA = 26, BRAZO = 22, ANTEBRAZO = 21, TRONCO = 44, CABEZA = 11, CADERA = 50;
  const lerp = (a, b, k) => a + (b - a) * k;
  const GOLPES = {
    puno:   { pre: .07, act: .08, post: .13, alcance: 62, dano: 7,  empuje: 200 },
    patada: { pre: .15, act: .10, post: .20, alcance: 82, dano: 11, empuje: 320 },
    esp:    { pre: .22, act: .13, post: .26, alcance: 104, dano: 22, empuje: 560 },  // golpe fuerte: embestida cuerpo a cuerpo
  };
  function nuevo(o) {
    return Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, facing: 1, estado: 'quieto', t: 0, enSuelo: true, sf: 1,
      pose: { lean: .05, agacha: 0, fa: [.9, 2.5], ba: [.4, 2.2], fl: [.32, .05], bl: [-.3, -.05], rot: 0 },
    }, o);
  }
  function objetivo(f, reloj) {
    const P = { lean: .1, agacha: 4 + Math.sin(reloj * 3) * 1.5, fa: [.55, 2.25], ba: [.95, 2.6], fl: [.5, .1], bl: [-.42, -.02], rot: 0 };   // guardia de luchador
    const g = GOLPES[f.estado], t = f.t;
    const fase = g ? (t < g.pre * f.sf ? 0 : t < (g.pre + g.act) * f.sf ? 1 : 2) : -1;
    switch (f.estado) {
      case 'andar': {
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
  const W = 960, H = 480, SUELO = 410, G = 2300, TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, k) => a + (b - a) * k;
  const GOLPES = Stick.GOLPES;

  function combate(canvas, o) {
    const ctx = canvas.getContext('2d');
    const lo = Object.assign(document.createElement('canvas'), { width: 320, height: 160 }), g = lo.getContext('2d');
    const lo2 = Object.assign(document.createElement('canvas'), { width: 1920, height: 960 }), g2 = lo2.getContext('2d');   // luchadores y efectos, más detalle
    const red = o.modo === 'red' ? o.red : null;
    const esc = Escenario.crear(o.ambiente || Escenario.claves[(Math.random() * 3) | 0], o.semilla || (Math.random() * 1e9) | 0);

    const crear = (d, x, facing) => {
      const st = d.stats, f = Stick.nuevo({ x, y: SUELO, yBase: SUELO, facing, color: d.color, nombre: d.nombre, st, forma: d.forma || 0, semilla: Math.random() * 10 });
      f.hpMax = 100 + 20 * st.vida; f.hp = f.hpMax; f.energia = 0;
      f.vel = 230 + 20 * st.velocidad; f.sf = 1 - .035 * st.velocidad;
      const Fo = Luchador.FORMAS[f.forma] || {};
      f.mult = (1 + .12 * st.fuerza) * (1 + (Fo.dano || 0)); f.def = Math.min(.45, .045 * st.defensa); f.alc = Fo.alcance || 0;   // largo de la espada de cada etapa (la primera es corta)
      f.inp = {}; f.prev = {}; f.cola = {}; f.mostrado = f.hp;
      return f;
    };
    const A = crear(o.jugador, 260, 1), B = crear(o.rival, 700, -1);
    const nivelB = 1 + o.rival.stats.fuerza + o.rival.stats.vida + o.rival.stats.velocidad + o.rival.stats.defensa;
    const listo = o.listo ?? Math.min(1, (nivelB - 1) / 30);
    const parts = [], numeros = [], rafagas = [], impactos = [];
    let parada = 0;                         // pausa breve al impactar: el golpe se siente
    let temblor = 0, lento = 1, tiempo = 99, inicio = esc.DUR + 1.1, construir = 0, fin = null, raf = 0, last = performance.now(), reloj = 0, envio = 0;
    let remoto = null;                      // último estado recibido del rival (modo red)

    /* --- entrada --- */
    const TECLAS = { KeyA: 'izq', ArrowLeft: 'izq', KeyD: 'der', ArrowRight: 'der', KeyW: 'salto', ArrowUp: 'salto', Space: 'salto',
      KeyJ: 'puno', KeyK: 'patada', KeyL: 'bloq', ArrowDown: 'bloq', KeyU: 'esp' };
    const abajo = e => { const k = TECLAS[e.code]; if (k) { if (!e.repeat) A.cola[k] = reloj; A.inp[k] = true; e.preventDefault(); } };
    const arriba = e => { const k = TECLAS[e.code]; if (k) { A.inp[k] = false; e.preventDefault(); } };
    addEventListener('keydown', abajo); addEventListener('keyup', arriba);
    const tactil = [...document.querySelectorAll('#tactil [data-k]')];
    const tOn = e => { const k = e.currentTarget.dataset.k; A.cola[k] = reloj; A.inp[k] = true; e.preventDefault(); };
    const tOff = e => { A.inp[e.currentTarget.dataset.k] = false; e.preventDefault(); };
    tactil.forEach(b => { b.addEventListener('pointerdown', tOn); b.addEventListener('pointerup', tOff); b.addEventListener('pointerleave', tOff); b.addEventListener('pointercancel', tOff); });

    /* --- IA --- */
    const ia = { espera: .6, bloqueo: 0, retirada: 0 };
    function pensar(dt) {
      const i = B.inp; i.puno = i.patada = i.esp = i.salto = false;
      ia.espera -= dt; ia.bloqueo -= dt; ia.retirada -= dt;
      const dist = Math.abs(A.x - B.x), haciaA = A.x > B.x ? 'der' : 'izq', huye = haciaA === 'der' ? 'izq' : 'der';
      const viene = (GOLPES[A.estado] && A.t < GOLPES[A.estado].pre * A.sf + .02 && dist < 110) || rafagas.some(r => r.dueno === A && Math.abs(r.x - B.x) < 180);
      if (viene && ia.bloqueo <= 0 && Math.random() < (.12 + .55 * listo) * dt * 12) ia.bloqueo = rnd(.25, .5);
      i.bloq = ia.bloqueo > 0; i.izq = i.der = false;
      if (i.bloq) return;
      if (ia.retirada > 0) { i[huye] = true; return; }
      if (ia.espera > 0) { if (dist > 75) i[haciaA] = true; return; }
      ia.espera = rnd(.14, .45) * (1.2 - .6 * listo) * B.sf;
      if (B.energia >= 100 && Math.random() < .6) { i.esp = true; return; }
      if (dist > 82) { i[haciaA] = true; if (Math.random() < .06 + .1 * listo) i.salto = true; return; }
      const r = Math.random();
      if (r < .48) i.puno = true; else if (r < .8) i.patada = true; else if (r < .9) ia.retirada = rnd(.2, .45); else ia.bloqueo = rnd(.2, .4);
    }

    function controlar(f) {
      const i = f.inp, pulsa = k => { const ok = (i[k] && !f.prev[k]) || reloj - (f.cola[k] ?? -9) < .2; if (ok) delete f.cola[k]; return ok; };
      if (f.estado === 'ko' || f.estado === 'dano' || GOLPES[f.estado]) { Object.assign(f.prev, i); return; }
      if (f.enSuelo && i.bloq) { f.estado = 'bloq'; f.vx *= .5; Object.assign(f.prev, i); return; }
      if (f.estado === 'bloq') f.estado = 'quieto';
      const dir = (i.der ? 1 : 0) - (i.izq ? 1 : 0);
      if (f.enSuelo) {
        f.vx = dir * f.vel * (dir * f.facing < 0 ? .8 : 1);
        f.estado = dir ? 'andar' : 'quieto';
        if (pulsa('salto')) { f.vy = -780; f.enSuelo = false; f.estado = 'salto'; f.vx = dir * f.vel; }
      } else f.vx = lerp(f.vx, dir * f.vel, .08);
      const atacar = n => { f.estado = n; f.t = 0; f.golpeo = false; };
      if (pulsa('esp') && f.energia >= 100) { f.energia = 0; atacar('esp'); }
      else if (pulsa('patada')) atacar('patada');
      else if (pulsa('puno')) atacar('puno');
      if (GOLPES[f.estado] && f.enSuelo) f.vx = 0;
      Object.assign(f.prev, i);
    }

    /* --- golpes --- */
    function chispazo(x, y, dir, color, n, blanco) {
      for (let k = 0; k < n; k++) parts.push({ x, y, vx: dir * rnd(40, 420) + rnd(-80, 80), vy: rnd(-380, 120), vida: rnd(.25, .6), c: blanco ? '#ffffff' : color, s: Math.random() < .35 ? 2 : 1 });
      impactos.push({ x, y, t: 0, c: blanco ? '#ffffff' : '#ffd23d', grande: n > 20 });
    }
    // recibe un golpe: el defensor decide si lo bloquea y cuánto le quita
    function recibir(de, bruto, empuje, dir, especial, px, py, color) {
      if (de.estado === 'ko' || fin) return 0;
      const bloquea = de.estado === 'bloq' && dir * de.facing < 0;
      let d = bruto * (1 - de.def) * (bloquea ? .18 : 1);
      if (!de.enSuelo && !bloquea) d *= 1.1;
      de.hp = Math.max(0, de.hp - d);
      de.vx = dir * empuje * (bloquea ? .45 : 1);
      de.energia = Math.min(100, de.energia + d * 1.3);
      chispazo(px, py, dir, color, bloquea ? 6 : especial ? 34 : 16, bloquea);
      numeros.push({ x: de.x, y: de.y - 150, txt: bloquea ? 'BLOQUEO' : String(Math.round(d)), vida: .9, c: bloquea ? '#ffffff' : '#ffd23d' });
      temblor = Math.max(temblor, bloquea ? 3 : especial ? 16 : 7);
      if (!bloquea) de.flash = .09; else de.choque = .2;
      parada = Math.max(parada, bloquea ? .03 : especial ? .14 : .07);
      if (de.hp <= 0) { de.estado = 'ko'; de.t = 0; de.vy = -420; de.enSuelo = false; de.vx = dir * 380; lento = .25; }
      else if (!bloquea) { de.estado = 'dano'; de.t = 0; de.aturde = especial ? .55 : .26; if (especial) { de.vy = -360; de.enSuelo = false; } }
      return d;
    }
    function conecta(at, de, g, px, py, especial) {
      const bruto = g.dano * at.mult * rnd(.9, 1.1), dir = at.facing;
      at.energia = Math.min(100, at.energia + bruto * 2.2);
      if (red && de === B) {                      // el rival calcula su propio daño; aquí solo efectos
        red.enviar('g', { b: bruto, e: g.empuje, s: especial ? 1 : 0 });
        chispazo(px, py, dir, at.color, especial ? 30 : 14, false);
        temblor = Math.max(temblor, especial ? 12 : 5);
        de.flash = .09; parada = Math.max(parada, especial ? .14 : .07);
        return;
      }
      recibir(de, bruto, g.empuje, dir, especial, px, py, at.color);
      if (de.hp <= 0) acabar(at === A, 'K.O.');
    }

    function fisica(f, otro, dt, local) {
      f.t += dt;
      const g = GOLPES[f.estado];
      if (g) {
        const ini = g.pre * f.sf, act = (g.pre + g.act) * f.sf, tot = (g.pre + g.act + g.post) * f.sf;
        if (f.estado === 'esp' && f.enSuelo && f.t >= ini && f.t <= act && !f.golpeo) f.vx = f.facing * 640;   // embestida
        if (local && !f.golpeo && f.t >= ini && f.t <= act && otro.estado !== 'ko') {
          const J = Stick.articulaciones(f), punta = f.estado === 'patada' ? J.pieF : J.manoF;
          const dx = (otro.x - f.x) * f.facing, dy = Math.abs((otro.y - 60) - punta[1]);
          if (dx > -10 && dx < Math.max(44, g.alcance + f.alc) && dy < 70) { f.golpeo = true; conecta(f, otro, g, punta[0], punta[1], f.estado === 'esp'); }
        }
        if (f.t >= tot) { f.estado = f.enSuelo ? 'quieto' : 'salto'; f.lanzo = false; }
      }
      if (f.estado === 'dano' && f.t > f.aturde) f.estado = f.enSuelo ? 'quieto' : 'salto';
      if (!f.enSuelo) f.vy += G * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.y >= SUELO) {
        f.y = SUELO; f.vy = 0;
        if (!f.enSuelo) { f.enSuelo = true; if (f.estado === 'salto') f.estado = 'quieto'; for (let k = 0; k < 6; k++) parts.push({ x: f.x + rnd(-14, 14), y: SUELO, vx: rnd(-120, 120), vy: rnd(-120, -20), vida: .3, c: '#c8b090' }); }
      }
      if (f.enSuelo && (f.estado === 'dano' || f.estado === 'ko' || f.estado === 'bloq' || GOLPES[f.estado])) f.vx *= Math.exp(-dt * 9);
      f.x = Math.max(40, Math.min(W - 40, f.x));
      if (f.estado !== 'ko' && !GOLPES[f.estado] && f.estado !== 'dano' && f.estado !== 'victoria') f.facing = otro.x >= f.x ? 1 : -1;
    }

    function mover_rafagas(dt) {
      for (let i = rafagas.length - 1; i >= 0; i--) {
        const r = rafagas[i]; r.x += r.vx * dt; r.vida -= dt;
        if (Math.random() < .8) parts.push({ x: r.x - Math.sign(r.vx) * 8, y: r.y + rnd(-5, 5), vx: -r.vx * .1 + rnd(-30, 30), vy: rnd(-40, 40), vida: .25, c: r.col[1] });
        const obj = r.dueno === A ? B : A;
        const local = !red || r.dueno === A;        // en red solo comprueba sus ráfagas
        if (obj.estado !== 'ko' && Math.abs(r.x - obj.x) < 24 && r.y > obj.y - 110 && r.y < obj.y + 5) {
          if (local) conecta(r.dueno, obj, GOLPES.esp, r.x, r.y, true);
          rafagas.splice(i, 1); continue;
        }
        if (r.vida <= 0 || r.x < -20 || r.x > W + 20) rafagas.splice(i, 1);
      }
    }

    function acabar(gana, como) {
      if (fin) return;
      fin = { t: 0, gana, como };
      (gana ? A : B).estado = 'victoria'; (gana ? A : B).t = 0;
    }

    /* --- red --- */
    function aplicarRemoto(dt) {
      if (!remoto) return;
      const m = remoto, x = W - m.x;            // cada uno se ve a sí mismo a la izquierda
      B.x = Math.abs(B.x - x) > 120 ? x : lerp(B.x, x, 1 - Math.exp(-dt * 18));
      B.y = m.y; B.vx = -m.vx; B.vy = m.vy; B.enSuelo = m.y >= SUELO - .5; B.facing = -m.f;
      if (B.estado !== m.e) { B.estado = m.e; B.t = m.t; B.lanzo = false; } else B.t = Math.max(B.t, m.t);
      B.hp = m.hp; B.energia = m.en;
    }
    const api = {
      recibir(tipo, d) {
        if (tipo === 'e') remoto = d;
        else if (tipo === 'g') {
          const dir = A.x >= B.x ? 1 : -1;
          recibir(A, d.b, d.e, dir, !!d.s, A.x - dir * 10, A.y - 70, B.color);
          if (A.hp <= 0) { red.enviar('ko', {}); acabar(false, 'K.O.'); }
        } else if (tipo === 'ko') { if (B.hp > 0) B.hp = 0; if (B.estado !== 'ko') B.t = 0; B.estado = 'ko'; acabar(true, 'K.O.'); }
        else if (tipo === 'salir') { acabar(true, 'ABANDONO'); }
      },
    };

    /* --- dibujo --- */
    function pintarLo(dt) {
      esc.dibujar(g, construir, reloj);
      g2.clearRect(0, 0, 1920, 960);
      if (construir < esc.DUR - .3) return;
      const orden = GOLPES[B.estado] ? [A, B] : [B, A];
      for (const f of orden) { f.yBase = SUELO; Luchador.dibujar(g2, f, Stick.articulaciones(f), reloj); }
      // ráfagas de energía
      for (const r of rafagas) {
        const E = Luchador.ESC, K = Luchador.K, x = r.x * E, y = r.y * E, p = 1 + Math.sin(reloj * 40) * .6, d = Math.sign(r.vx);
        g2.save(); g2.globalAlpha = .5;
        Luchador.relleno(g2, [[x, y - 6 * K], [x - d * 26 * K, y - K], [x - d * 26 * K, y + K], [x, y + 6 * K]], r.col[2]);
        g2.restore();
        Luchador.circulo(g2, [x, y], Math.round((7 + p) * K), r.col[2]); Luchador.circulo(g2, [x, y], Math.round((5 + p * .5) * K), r.col[1]); Luchador.circulo(g2, [x, y], Math.round(3 * K), r.col[0]);
      }
      // estrellas de impacto
      for (let i = impactos.length - 1; i >= 0; i--) {
        const m = impactos[i]; m.t += dt || .004; const k = m.t / .2;
        if (k >= 1) { impactos.splice(i, 1); continue; }
        const x = m.x * Luchador.ESC, y = m.y * Luchador.ESC, R = (m.grande ? 18 : 11) * Luchador.K * (.4 + k);
        g2.globalAlpha = 1 - k;
        for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5 + m.x, l = j % 2 ? R * .55 : R; Luchador.trazo(g2, [x + Math.cos(a) * l * .3, y + Math.sin(a) * l * .3], [x + Math.cos(a) * l, y + Math.sin(a) * l], j % 2 ? 1 : 2, j % 2 ? m.c : '#ffffff'); }
        if (k < .35) Luchador.circulo(g2, [x, y], 6 * Luchador.S * (1 - k), '#ffffff');
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.vida -= dt; if (p.vida <= 0) { parts.splice(i, 1); continue; }
        p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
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
      ctx.fillText(Math.ceil(tiempo), W / 2, 48);
      if (o.titulo) { ctx.font = '600 11px "JetBrains Mono", monospace'; ctx.fillStyle = '#ffe9a8'; ctx.fillText(o.titulo.toUpperCase(), W / 2, 70); }
      if (construir < esc.DUR) {
        ctx.font = '600 13px "JetBrains Mono", monospace'; ctx.fillStyle = '#ffffff';
        ctx.fillText('CONSTRUYENDO ESCENARIO · ' + esc.nombre.toUpperCase(), W / 2, H - 22);
      }
      if (inicio > 0 && construir >= esc.DUR - .3) {
        ctx.font = '700 60px "Chakra Petch", sans-serif'; ctx.fillStyle = '#ffd23d'; ctx.shadowColor = '#ff6a1c'; ctx.shadowBlur = 24;
        ctx.globalAlpha = Math.min(1, inicio * 2);
        ctx.fillText(inicio > .55 ? A.nombre.toUpperCase() + '  VS  ' + B.nombre.toUpperCase() : '¡PELEA!', W / 2, 200);
        ctx.globalAlpha = 1;
      }
      if (fin && fin.t > .2 && fin.t < 1.8) {
        ctx.font = '700 90px "Chakra Petch", sans-serif'; ctx.fillStyle = '#fff'; ctx.shadowColor = '#ff6a1c'; ctx.shadowBlur = 30;
        ctx.globalAlpha = Math.min(1, (fin.t - .2) * 3); ctx.fillText(fin.como, W / 2, 210); ctx.globalAlpha = 1;
      }
      ctx.shadowBlur = 0;
    }

    function frame(now) {
      const real = Math.min(.04, (now - last) / 1000); last = now;
      if (fin) { fin.t += real; lento = Math.min(1, lento + real * .5); }
      let dt = real * lento;
      if (parada > 0) { parada -= real; dt = 0; }
      reloj += dt; construir += real;
      for (const f of [A, B]) { f.flash = Math.max(0, (f.flash || 0) - real); f.choque = Math.max(0, (f.choque || 0) - real); }

      if (inicio > 0) inicio -= real;
      else if (!fin) {
        tiempo -= dt;
        if (tiempo <= 0) { tiempo = 0; acabar(A.hp / A.hpMax >= B.hp / B.hpMax, 'TIEMPO'); }
        controlar(A);
        if (!red) { pensar(dt); controlar(B); }
      } else { A.inp = {}; A.cola = {}; B.inp = {}; for (const f of [A, B]) if (f.estado === 'andar' || f.estado === 'bloq') { f.estado = 'quieto'; f.vx = 0; } }
      fisica(A, B, dt, true);
      if (red) { aplicarRemoto(dt); fisica(B, A, dt, false); } else fisica(B, A, dt, true);
      mover_rafagas(dt);
      if (!red) {
        const sep = B.x - A.x;
        if (Math.abs(sep) < 46 && Math.abs(A.y - B.y) < 60 && A.estado !== 'ko' && B.estado !== 'ko') { const m = (46 - Math.abs(sep)) / 2 * Math.sign(sep || 1); A.x -= m; B.x += m; }
      } else if (Math.abs(B.x - A.x) < 34 && Math.abs(A.y - B.y) < 60) A.x = B.x - 34 * Math.sign(B.x - A.x || 1);
      for (const f of [A, B]) { Stick.animar(f, dt, reloj); f.mostrado = Math.max(f.hp, f.mostrado - dt * 40); }

      if (red && (envio -= real) <= 0) {
        envio = .05;
        red.enviar('e', { x: Math.round(A.x), y: Math.round(A.y), vx: Math.round(A.vx), vy: Math.round(A.vy), f: A.facing, e: A.estado, t: +A.t.toFixed(3), hp: Math.round(A.hp * 10) / 10, en: Math.round(A.energia) });
      }

      pintarLo(dt);
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      let ox = 0, oy = 0;
      if (temblor > 0) { ox = rnd(-temblor, temblor); oy = rnd(-temblor, temblor) * .6; temblor = Math.max(0, temblor - real * 60); }
      ctx.drawImage(lo, Math.round(ox), Math.round(oy), W, H);
      ctx.drawImage(lo2, Math.round(ox), Math.round(oy), W, H);
      ctx.textAlign = 'center'; ctx.font = '700 24px "Chakra Petch", sans-serif';
      for (let i = numeros.length - 1; i >= 0; i--) {
        const n = numeros[i]; n.vida -= real; if (n.vida <= 0) { numeros.splice(i, 1); continue; }
        n.y -= real * 60; ctx.globalAlpha = Math.min(1, n.vida * 2); ctx.fillStyle = '#000'; ctx.fillText(n.txt, n.x + 2, n.y + 2); ctx.fillStyle = n.c; ctx.fillText(n.txt, n.x, n.y);
      }
      ctx.globalAlpha = 1;
      hud();

      if (fin && fin.t > 1.9 && !fin.avisado) {
        fin.avisado = true;
        const como = fin.como === 'K.O.' ? 'por K.O.' : fin.como === 'ABANDONO' ? 'por abandono' : 'a los puntos';
        const txt = fin.gana ? `Has ganado a ${B.nombre} (${como}). Te quedaban ${Math.ceil(A.hp)} de ${A.hpMax} de vida.`
          : `${B.nombre} te ha ganado (${como}). Resuelve más retos para subir de forma y mejorar tu luchador.`;
        o.alTerminar(fin.gana, txt, fin.como);
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return Object.assign(api, {
      parar() {
        cancelAnimationFrame(raf);
        removeEventListener('keydown', abajo); removeEventListener('keyup', arriba);
        tactil.forEach(b => { b.removeEventListener('pointerdown', tOn); b.removeEventListener('pointerup', tOff); b.removeEventListener('pointerleave', tOff); b.removeEventListener('pointercancel', tOff); });
      },
      _estado: () => ({ A, B, fin, tiempo }),
    });
  }
  return { combate };
})();
