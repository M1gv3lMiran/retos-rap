/* =====================================================================
   Stickmans: esqueleto, animación por poses y motor de combate 1 vs 1.
   Ángulos en radianes medidos desde «hacia abajo»; positivo = hacia
   donde mira el muñeco. Brazos y piernas: [segmento superior, inferior].
   ===================================================================== */
const Stick = (() => {
  const TAU = Math.PI * 2;
  const MUSLO = 26, TIBIA = 26, BRAZO = 20, ANTEBRAZO = 20, TRONCO = 44, CABEZA = 11, CADERA = 50;
  const lerp = (a, b, k) => a + (b - a) * k;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ataques: tiempos (s), alcance (px), daño base y empuje
  const GOLPES = {
    puno:   { pre: .07, act: .08, post: .13, alcance: 60, dano: 7,  empuje: 200 },
    patada: { pre: .15, act: .10, post: .20, alcance: 80, dano: 11, empuje: 320 },
    esp:    { pre: .28, act: .16, post: .30, alcance: 96, dano: 24, empuje: 560 },
  };

  function nuevo(o) {
    return Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, facing: 1, color: '#ff2e43', estado: 'quieto', t: 0, enSuelo: true,
      pose: { lean: .05, agacha: 0, fa: [.9, 2.5], ba: [.4, 2.2], fl: [.32, .05], bl: [-.3, -.05], rot: 0 },
    }, o);
  }

  function objetivo(f, reloj) {
    const P = { lean: .05, agacha: Math.sin(reloj * 3) * 1.5, fa: [.9, 2.5], ba: [.4, 2.2], fl: [.32, .05], bl: [-.3, -.05], rot: 0 };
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
      case 'puno':
        if (fase === 0) { P.fa = [.2, 1.7]; P.lean = -.05; }
        else if (fase === 1) { P.fa = [1.57, 1.57]; P.lean = .25; P.ba = [.2, 1.4]; P.fl = [.55, .2]; }
        else { P.fa = [1.2, 1.9]; P.lean = .12; }
        break;
      case 'patada':
        if (fase === 0) { P.fl = [1.1, -.3]; P.lean = -.15; P.fa = [1.0, 2.2]; }
        else if (fase === 1) { P.fl = [1.6, 1.62]; P.bl = [-.15, -.05]; P.lean = -.32; P.fa = [-.3, .3]; P.ba = [1.6, 2.2]; }
        else { P.fl = [.8, .2]; P.lean = -.1; }
        if (!f.enSuelo) { P.bl = [.6, -.6]; }
        break;
      case 'esp':
        if (fase === 0) { P.fa = [-.7, -.2]; P.ba = [-.9, -.4]; P.agacha = 8; P.lean = -.1; P.fl = [.6, -.2]; P.bl = [-.6, -.3]; }
        else if (fase === 1) { P.fa = [1.6, 1.58]; P.ba = [1.45, 1.5]; P.lean = .35; P.fl = [.7, .1]; P.bl = [-.75, -.4]; }
        else { P.fa = [1.1, 1.8]; P.ba = [.8, 1.7]; P.lean = .15; }
        break;
    }
    return P;
  }

  function animar(f, dt, reloj) {
    if (f.sf === undefined) f.sf = 1;
    const P = objetivo(f, reloj), q = f.pose;
    const k = 1 - Math.exp(-dt * (GOLPES[f.estado] ? 38 : f.estado === 'ko' ? 7 : 20));
    q.lean = lerp(q.lean, P.lean, k); q.agacha = lerp(q.agacha, P.agacha, k); q.rot = lerp(q.rot, P.rot, k);
    for (const m of ['fa', 'ba', 'fl', 'bl']) { q[m][0] = lerp(q[m][0], P[m][0], k); q[m][1] = lerp(q[m][1], P[m][1], k); }
  }

  // posiciones de las articulaciones (en coordenadas del lienzo)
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

  function dibujar(ctx, f, reloj) {
    const J = articulaciones(f);
    ctx.save();
    if (f.pose.rot > .01) { ctx.translate(f.x, f.y); ctx.rotate(-f.facing * f.pose.rot); ctx.translate(-f.x, -f.y); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const linea = (...p) => { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.stroke(); };
    // miembros de atrás más oscuros para dar profundidad
    ctx.shadowColor = f.color; ctx.shadowBlur = 14;
    ctx.strokeStyle = f.color; ctx.globalAlpha = .55; ctx.lineWidth = 5;
    linea(J.cuello, J.codoB, J.manoB); linea(J.cadera, J.rodB, J.pieB);
    ctx.globalAlpha = 1; ctx.lineWidth = 6;
    linea(J.cadera, J.cuello);
    linea(J.cadera, J.rodF, J.pieF);
    linea(J.cuello, J.codoF, J.manoF);
    ctx.fillStyle = '#0b0507'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(J.cabeza[0], J.cabeza[1], CABEZA, 0, TAU); ctx.fill(); ctx.stroke();
    // ojo, para saber hacia dónde mira
    ctx.shadowBlur = 0; ctx.fillStyle = f.color;
    ctx.fillRect(J.cabeza[0] + f.facing * 4 - 1.5, J.cabeza[1] - 3, 3, 3);
    if (f.estado === 'esp' || f.brillo > 0) {
      ctx.globalAlpha = .35 + .25 * Math.sin(reloj * 30); ctx.shadowColor = f.color; ctx.shadowBlur = 30;
      ctx.beginPath(); ctx.arc(J.manoF[0], J.manoF[1], 9, 0, TAU); ctx.fill();
    }
    ctx.restore();
    return J;
  }

  /* ======================= combate ======================= */
  function combate(canvas, o) {
    const ctx = canvas.getContext('2d');
    const W = 960, H = 480, SUELO = 410, G = 2300;
    const statsA = (st, nombre, color, x, facing) => {
      const f = nuevo({ x, y: SUELO, facing, color, nombre, st });
      f.hpMax = 100 + 20 * st.vida; f.hp = f.hpMax; f.energia = 0;
      f.vel = 230 + 20 * st.velocidad; f.sf = 1 - .035 * st.velocidad;
      f.mult = 1 + .12 * st.fuerza; f.def = Math.min(.45, .045 * st.defensa);
      f.inp = {}; f.prev = {}; f.cola = {}; f.brillo = 0; f.mostrado = f.hp;
      return f;
    };
    const A = statsA(o.jugador.stats, o.jugador.nombre, o.jugador.color, 260, 1);
    const B = statsA(o.rival.stats, o.rival.nombre, o.rival.color, 700, -1);
    const nivelB = 1 + o.rival.stats.fuerza + o.rival.stats.vida + o.rival.stats.velocidad + o.rival.stats.defensa;
    const listo = Math.min(1, (nivelB - 1) / 30);   // 0 = torpe … 1 = muy buena IA
    const parts = [], numeros = [];
    let temblor = 0, lento = 1, tiempo = 99, inicio = 1.6, fin = null, raf = 0, last = performance.now(), reloj = 0;

    /* --- entrada del jugador --- */
    const TECLAS = { KeyA: 'izq', ArrowLeft: 'izq', KeyD: 'der', ArrowRight: 'der', KeyW: 'salto', ArrowUp: 'salto', Space: 'salto',
      KeyJ: 'puno', KeyK: 'patada', KeyL: 'bloq', ArrowDown: 'bloq', KeyU: 'esp' };
    const abajo = e => { const k = TECLAS[e.code]; if (k) { if (!e.repeat) A.cola[k] = reloj; A.inp[k] = true; e.preventDefault(); } };
    const arriba = e => { const k = TECLAS[e.code]; if (k) { A.inp[k] = false; e.preventDefault(); } };
    addEventListener('keydown', abajo); addEventListener('keyup', arriba);
    const tactil = [...document.querySelectorAll('#tactil [data-k]')];
    const tOn = e => { const k = e.currentTarget.dataset.k; A.cola[k] = reloj; A.inp[k] = true; e.preventDefault(); };
    const tOff = e => { A.inp[e.currentTarget.dataset.k] = false; e.preventDefault(); };
    tactil.forEach(b => { b.addEventListener('pointerdown', tOn); b.addEventListener('pointerup', tOff); b.addEventListener('pointerleave', tOff); b.addEventListener('pointercancel', tOff); });

    /* --- IA: rellena B.inp igual que haría un jugador --- */
    const ia = { espera: .6, bloqueo: 0, retirada: 0 };
    function pensar(dt) {
      const i = B.inp; i.puno = i.patada = i.esp = i.salto = false;
      ia.espera -= dt; ia.bloqueo -= dt; ia.retirada -= dt;
      const dist = Math.abs(A.x - B.x), haciaA = A.x > B.x ? 'der' : 'izq', huye = haciaA === 'der' ? 'izq' : 'der';
      // reacciona a un golpe que viene
      if (GOLPES[A.estado] && A.t < GOLPES[A.estado].pre * A.sf + .02 && dist < 110 && ia.bloqueo <= 0 && Math.random() < (.15 + .55 * listo) * dt * 12) ia.bloqueo = rnd(.25, .5);
      i.bloq = ia.bloqueo > 0;
      i.izq = i.der = false;
      if (i.bloq) return;
      if (ia.retirada > 0) { i[huye] = true; return; }
      if (ia.espera > 0) { if (dist > 75) i[haciaA] = true; return; }
      ia.espera = rnd(.12, .42) * (1.15 - .6 * listo) * B.sf;
      if (B.energia >= 100 && dist < 100 && Math.random() < .7) { i.esp = true; return; }
      if (dist > 80) { i[haciaA] = true; if (Math.random() < .08 + .1 * listo) i.salto = true; return; }
      const r = Math.random();
      if (r < .48) i.puno = true;
      else if (r < .8) i.patada = true;
      else if (r < .9) ia.retirada = rnd(.2, .45);
      else ia.bloqueo = rnd(.2, .4);
    }

    function controlar(f, otro) {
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
      if (GOLPES[f.estado] && f.enSuelo) f.vx = f.estado === 'esp' ? f.facing * 120 : 0;
      Object.assign(f.prev, i);
    }

    function impacto(at, de, g, J) {
      const frente = (at.x - de.x) * de.facing > 0;
      const bloquea = de.estado === 'bloq' && frente;
      let d = g.dano * at.mult * (1 - de.def) * rnd(.9, 1.1) * (bloquea ? .18 : 1);
      if (!de.enSuelo && !bloquea) d *= 1.1;
      de.hp = Math.max(0, de.hp - d);
      de.vx = at.facing * g.empuje * (bloquea ? .45 : 1);
      at.energia = Math.min(100, at.energia + d * 2.4); de.energia = Math.min(100, de.energia + d * 1.3);
      const px = J.manoF[0], py = J.manoF[1];
      const pf = at.estado === 'patada' ? J.pieF : [px, py];
      for (let k = 0; k < (bloquea ? 6 : 16 + (at.estado === 'esp' ? 20 : 0)); k++)
        parts.push({ x: pf[0], y: pf[1], vx: at.facing * rnd(40, 420) + rnd(-80, 80), vy: rnd(-380, 120), vida: rnd(.25, .6), c: bloquea ? '#ffffff' : at.color });
      numeros.push({ x: de.x, y: de.y - 130, txt: bloquea ? 'BLOQUEO' : String(Math.round(d)), vida: .9, c: bloquea ? '#ffffff' : '#ffd23d' });
      temblor = Math.max(temblor, bloquea ? 3 : at.estado === 'esp' ? 16 : 7);
      if (de.hp <= 0) { de.estado = 'ko'; de.vy = -420; de.enSuelo = false; de.vx = at.facing * 380; lento = .25; acabar(at === A, 'K.O.'); return; }
      if (!bloquea) { de.estado = 'dano'; de.t = 0; de.aturde = at.estado === 'esp' ? .55 : .26; if (at.estado === 'esp') { de.vy = -360; de.enSuelo = false; } }
    }

    function fisica(f, otro, dt) {
      f.t += dt;
      const g = GOLPES[f.estado];
      if (g) {
        const ini = g.pre * f.sf, act = (g.pre + g.act) * f.sf, tot = (g.pre + g.act + g.post) * f.sf;
        if (!f.golpeo && f.t >= ini && f.t <= act && otro.estado !== 'ko') {
          const J = articulaciones(f), punta = f.estado === 'patada' ? J.pieF : J.manoF;
          const dx = (otro.x - f.x) * f.facing, dy = Math.abs((otro.y - 60) - punta[1]);
          if (dx > -10 && dx < g.alcance && dy < 70) { f.golpeo = true; impacto(f, otro, g, J); }
        }
        if (f.t >= tot) f.estado = f.enSuelo ? 'quieto' : 'salto';
      }
      if (f.estado === 'dano' && f.t > f.aturde) f.estado = f.enSuelo ? 'quieto' : 'salto';
      if (!f.enSuelo) f.vy += G * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.y >= SUELO) {
        f.y = SUELO; f.vy = 0;
        if (!f.enSuelo) { f.enSuelo = true; if (f.estado === 'salto') f.estado = 'quieto'; for (let k = 0; k < 6; k++) parts.push({ x: f.x + rnd(-14, 14), y: SUELO, vx: rnd(-120, 120), vy: rnd(-120, -20), vida: .3, c: '#806066' }); }
      }
      if (f.enSuelo && (f.estado === 'dano' || f.estado === 'ko' || f.estado === 'bloq' || GOLPES[f.estado])) f.vx *= Math.exp(-dt * 9);
      f.x = Math.max(40, Math.min(W - 40, f.x));
      if (f.estado !== 'ko' && !GOLPES[f.estado] && f.estado !== 'dano') f.facing = otro.x >= f.x ? 1 : -1;
      if (f.brillo > 0) f.brillo -= dt;
    }

    function acabar(gana, como) {
      if (fin) return;
      fin = { t: 0, gana, como };
    }

    /* --- dibujo --- */
    function fondo() {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#12060a'); g.addColorStop(.75, '#1d070c'); g.addColorStop(1, '#090405');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const h = ctx.createRadialGradient(W / 2, SUELO, 10, W / 2, SUELO, 520);
      h.addColorStop(0, 'rgba(255,46,67,.22)'); h.addColorStop(1, 'rgba(255,46,67,0)');
      ctx.fillStyle = h; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,46,67,.16)'; ctx.lineWidth = 1;
      for (let i = -12; i <= 12; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 40, SUELO); ctx.lineTo(W / 2 + i * 120, H); ctx.stroke(); }
      for (let j = 1; j < 5; j++) { const y = SUELO + j * j * 4.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.strokeStyle = '#ff2e43'; ctx.lineWidth = 2; ctx.shadowColor = '#ff2e43'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.moveTo(0, SUELO); ctx.lineTo(W, SUELO); ctx.stroke(); ctx.shadowBlur = 0;
      // columnas al fondo
      ctx.fillStyle = 'rgba(255,46,67,.05)';
      for (const x of [90, 250, 710, 870]) ctx.fillRect(x - 14, 80, 28, SUELO - 80);
    }

    function hud() {
      const barra = (f, x, dir) => {
        const w = 360, pct = f.hp / f.hpMax, pm = f.mostrado / f.hpMax;
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x, 26, w * dir, 20);
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, 26, w * pm * dir, 20);
        ctx.fillStyle = pct > .3 ? f.color : '#ff2e43'; ctx.fillRect(x, 26, w * pct * dir, 20);
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.strokeRect(x, 26, w * dir, 20);
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x, 52, 200 * dir, 6);
        ctx.fillStyle = f.energia >= 100 ? '#ffd23d' : 'rgba(255,210,61,.6)'; ctx.fillRect(x, 52, 2 * f.energia * dir, 6);
        ctx.font = '600 15px "Chakra Petch", sans-serif'; ctx.textAlign = dir > 0 ? 'left' : 'right'; ctx.fillStyle = '#f5eaeb';
        ctx.fillText(f.nombre.toUpperCase() + '  ·  ' + Math.ceil(f.hp) + '/' + f.hpMax, x, 18);
        if (f.energia >= 100) { ctx.font = '600 10px "JetBrains Mono", monospace'; ctx.fillStyle = '#ffd23d'; ctx.fillText(f === A ? 'ESPECIAL LISTO · U' : 'ESPECIAL LISTO', x + 210 * dir, 59); }
      };
      barra(A, 30, 1); barra(B, W - 30, -1);
      ctx.textAlign = 'center'; ctx.font = '700 30px "Chakra Petch", sans-serif'; ctx.fillStyle = '#f5eaeb';
      ctx.fillText(Math.ceil(tiempo), W / 2, 48);
      if (inicio > 0) {
        ctx.font = '700 64px "Chakra Petch", sans-serif'; ctx.fillStyle = '#ff2e43'; ctx.shadowColor = '#ff2e43'; ctx.shadowBlur = 24;
        ctx.globalAlpha = Math.min(1, inicio * 2);
        ctx.fillText(inicio > .6 ? A.nombre.toUpperCase() + ' VS ' + B.nombre.toUpperCase() : '¡PELEA!', W / 2, 200);
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      }
      if (fin && fin.t > .2 && fin.t < 1.8) {
        ctx.font = '700 90px "Chakra Petch", sans-serif'; ctx.fillStyle = '#fff'; ctx.shadowColor = '#ff2e43'; ctx.shadowBlur = 30;
        ctx.globalAlpha = Math.min(1, (fin.t - .2) * 3); ctx.fillText(fin.como, W / 2, 210); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      }
    }

    function frame(now) {
      const real = Math.min(.04, (now - last) / 1000); last = now;
      if (fin) { fin.t += real; lento = Math.min(1, lento + real * .5); }
      const dt = real * lento; reloj += dt;

      if (inicio > 0) inicio -= real;
      else if (!fin) {
        tiempo -= dt;
        if (tiempo <= 0) { tiempo = 0; acabar(A.hp / A.hpMax >= B.hp / B.hpMax, 'TIEMPO'); }
        pensar(dt); controlar(A, B); controlar(B, A);
      } else { A.inp = {}; B.inp = {}; A.cola = {}; for (const f of [A, B]) if (f.estado === 'andar' || f.estado === 'bloq') { f.estado = 'quieto'; f.vx = 0; } }
      fisica(A, B, dt); fisica(B, A, dt);
      // que no se atraviesen
      const sep = B.x - A.x;
      if (Math.abs(sep) < 34 && Math.abs(A.y - B.y) < 60 && A.estado !== 'ko' && B.estado !== 'ko') {
        const m = (34 - Math.abs(sep)) / 2 * Math.sign(sep || 1); A.x -= m; B.x += m;
      }
      for (const f of [A, B]) { animar(f, dt, reloj); f.mostrado = Math.max(f.hp, f.mostrado - dt * 40); }

      ctx.save();
      if (temblor > 0) { ctx.translate(rnd(-temblor, temblor), rnd(-temblor, temblor) * .6); temblor = Math.max(0, temblor - real * 60); }
      fondo();
      for (const f of [A, B]) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(f.x, SUELO + 3, 26 * (1 - (SUELO - f.y) / 400), 5, 0, 0, TAU); ctx.fill(); }
      const orden = GOLPES[B.estado] ? [A, B] : [B, A];
      for (const f of orden) dibujar(ctx, f, reloj);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.vida -= dt; if (p.vida <= 0) { parts.splice(i, 1); continue; }
        p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        ctx.globalAlpha = Math.min(1, p.vida * 3); ctx.fillStyle = p.c; ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.textAlign = 'center'; ctx.font = '700 22px "Chakra Petch", sans-serif';
      for (let i = numeros.length - 1; i >= 0; i--) {
        const n = numeros[i]; n.vida -= real; if (n.vida <= 0) { numeros.splice(i, 1); continue; }
        n.y -= real * 60; ctx.globalAlpha = Math.min(1, n.vida * 2); ctx.fillStyle = n.c; ctx.fillText(n.txt, n.x, n.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      hud();

      if (fin && fin.t > 1.8 && !fin.avisado) {
        fin.avisado = true;
        const txt = fin.gana
          ? `Has ganado a ${B.nombre} (${fin.como === 'K.O.' ? 'por K.O.' : 'a los puntos'}). Te quedaban ${Math.ceil(A.hp)} de ${A.hpMax} de vida.`
          : `${B.nombre} te ha ganado (${fin.como === 'K.O.' ? 'por K.O.' : 'a los puntos'}). Resuelve más retos y mejora tu stickman.`;
        o.alTerminar(fin.gana, txt);
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return {
      parar() {
        cancelAnimationFrame(raf);
        removeEventListener('keydown', abajo); removeEventListener('keyup', arriba);
        tactil.forEach(b => { b.removeEventListener('pointerdown', tOn); b.removeEventListener('pointerup', tOff); b.removeEventListener('pointerleave', tOff); b.removeEventListener('pointercancel', tOff); });
      },
      _estado: () => ({ A, B, fin, tiempo }),
    };
  }

  return { nuevo, animar, dibujar, combate };
})();
