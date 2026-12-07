/* =====================================================================
   Luchador original en pixel art. Se pinta píxel a píxel sobre un lienzo
   de baja resolución (1/3 del juego) y se amplía sin suavizado.
   Proporciones «chibi», ojos que parpadean, cinta y bufanda que ondean.
   Al ganar puntos (flags) sube de etapa: consigue armas, hombreras, capa…
   y en la última el pelo se vuelve blanco.
   ===================================================================== */
const Luchador = (() => {
  const ESC = 1 / 3;
  const CONTORNO = '#150b12';
  const PIEL = '#f4c592', PIEL_SOMBRA = '#cf8f5e', PIEL_LUZ = '#ffe0b8';
  const BOTA = '#2b2333', BOTA_LUZ = '#4a3e58', CINTO = '#17121c', VENDA = '#efe9dc', VENDA_SOMBRA = '#bdb5a5';
  const METAL = ['#8a94a6', '#cfd6e0', '#ffffff', '#4d5566'], ORO = ['#b8862a', '#ffd84a', '#fff3a8'], MADERA = ['#6b4423', '#9a6a3a', '#c89a5a'];

  // Etapas. alcance/dano: ventaja del arma en el golpe rápido (que pasa a ser un tajo)
  const PELO_NEGRO = { pelo: '#221a2c', peloLuz: '#40345a', ojos: '#2a2236' };
  const FORMAS = [
    { nombre: 'Aprendiz',         desde: 0,    ...PELO_NEGRO, arma: null,      alcance: 0,  dano: 0 },
    { nombre: 'Novicio',          desde: 100,  ...PELO_NEGRO, arma: 'baston',  alcance: 14, dano: .05 },
    { nombre: 'Guerrero',         desde: 200,  ...PELO_NEGRO, arma: 'corta',   alcance: 16, dano: .08, hombrera: true },
    { nombre: 'Veterano',         desde: 400,  ...PELO_NEGRO, arma: 'larga',   alcance: 22, dano: .1,  hombrera: true, capa: 1 },
    { nombre: 'Campeón',          desde: 600,  ...PELO_NEGRO, arma: 'katana',  alcance: 24, dano: .12, hombrera: true, bufanda: true },
    { nombre: 'Maestro',          desde: 800,  ...PELO_NEGRO, arma: 'katana2', alcance: 26, dano: .14, hombrera: true, bufanda: true, peto: true, capa: 1 },
    { nombre: 'Leyenda',          desde: 1000, ...PELO_NEGRO, ojos: '#3fd0ff', arma: 'energia', alcance: 28, dano: .16, hombrera: true, bufanda: true, peto: true, capa: 2, aura: ['#e8fdff', '#58d8ff', '#1c6fe0'], tenue: true },
    { nombre: 'Despertar Blanco', desde: 1200, pelo: '#f4f6ff', peloLuz: '#ffffff', ojos: '#9fb4ff', arma: 'luz', alcance: 30, dano: .18, hombrera: true, bufanda: true, peto: true, capa: 2, aura: ['#ffffff', '#e4ebff', '#9aa8e0'], chispas: true, blanco: true },
  ];
  const forma = puntos => { let f = 0; FORMAS.forEach((x, i) => { if (puntos >= x.desde) f = i; }); return f; };

  const oscurecer = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), m = v => Math.max(0, Math.min(255, Math.round(v * k)));
    return '#' + ((1 << 24) + (m(n >> 16) << 16) + (m((n >> 8) & 255) << 8) + m(n & 255)).toString(16).slice(1);
  };
  const rojizo = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return r > 140 && r > g * 1.6 && r > b * 1.6; };

  /* ---------- primitivas de píxel ---------- */
  function trazo(g, a, b, w, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 2));
    g.fillStyle = col;
    for (let i = 0; i <= n; i++) { const x = a[0] + dx * i / n, y = a[1] + dy * i / n; g.fillRect(Math.round(x - w / 2), Math.round(y - w / 2), w, w); }
  }
  const miembro = (g, a, b, w, col) => { trazo(g, a, b, w + 2, CONTORNO); trazo(g, a, b, w, col); };
  function circulo(g, c, r, col) {
    g.fillStyle = col; const cx = Math.round(c[0]), cy = Math.round(c[1]);
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * .8)); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
  }
  function triangulo(g, p, col) {
    g.fillStyle = col;
    const ys = p.map(q => q[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const xs = [];
      for (let i = 0; i < 3; i++) {
        const a = p[i], b = p[(i + 1) % 3];
        if ((a[1] <= y + .5 && b[1] > y + .5) || (b[1] <= y + .5 && a[1] > y + .5)) xs.push(a[0] + (y + .5 - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      if (xs.length >= 2) { const l = Math.round(Math.min(...xs)), r = Math.round(Math.max(...xs)); g.fillRect(l, y, Math.max(1, r - l), 1); }
    }
  }
  function poligono(g, pts, col) { for (let i = 1; i < pts.length - 1; i++) triangulo(g, [pts[0], pts[i], pts[i + 1]], col); }
  const mitad = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const linea = (g, pts, w, col) => { for (let i = 0; i < pts.length - 1; i++) trazo(g, pts[i], pts[i + 1], w, col); };

  // tira de tela que ondea hacia atrás (cinta, bufanda)
  function tira(origen, dir, largo, reloj, vel, fase, caida) {
    const pts = [origen], viento = Math.min(1, Math.abs(vel) / 260);
    for (let k = 1; k <= largo; k++) {
      const p = pts[k - 1], ond = Math.sin(reloj * 9 + fase - k * .9) * (.5 + .4 * k / largo);
      pts.push([p[0] - dir * (1.3 + viento * .6), p[1] + caida * (1 - viento * .7) + ond]);
    }
    return pts;
  }

  /* ---------- aura y chispas (últimas etapas) ---------- */
  function aura(g, f, J, reloj, F, fuerte) {
    if (!F.aura) return;
    const cx = J.cadera[0], pie = f.y * ESC + 1, cab = J.cabeza[1] - 6;
    const alto = (pie - cab) * (fuerte ? 1.4 : 1.25), cy = pie - alto * .5, rx = (F.tenue ? 11 : 14) * (fuerte ? 1.2 : 1), vel = F.blanco ? 3 : 7;
    g.save();
    [[1, F.tenue ? .2 : .32], [.8, F.tenue ? .28 : .44], [.6, F.tenue ? .35 : .58]].forEach(([k, al], capa) => {
      g.globalAlpha = al;
      const pts = [];
      for (let i = 0; i < 28; i++) {
        const th = i / 28 * Math.PI * 2, arriba = Math.max(0, -Math.sin(th));
        const llama = 1 + arriba * (.16 + .2 * Math.max(0, Math.sin(reloj * vel + i * 2.3 + capa)) + (i % 2 ? .1 : 0) * arriba);
        pts.push([cx + Math.cos(th) * rx * k * (1 - arriba * .25), cy + Math.sin(th) * alto * .5 * k * llama + (1 - k) * alto * .25]);
      }
      poligono(g, [[cx, cy + (1 - k) * alto * .25], ...pts, pts[0]], F.aura[2 - capa]);
    });
    g.restore();
  }
  function chispas(g, J, reloj, F) {
    if (!F.chispas) return;
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 12; i++) {
      const fase = (reloj * .5 + i * .131) % 1;
      const x = J.cadera[0] + Math.sin(i * 7.3 + reloj * .8) * 14, y = J.cadera[1] + 14 - fase * 50;
      g.globalAlpha = 1 - fase; g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    g.globalAlpha = 1;
  }

  /* ---------- armas ---------- */
  function arma(g, F, mano, codo, f, reloj) {
    if (!F.arma) return;
    let d = [mano[0] - codo[0], mano[1] - codo[1]]; const l = Math.hypot(d[0], d[1]) || 1; d = [d[0] / l, d[1] / l];
    if (f.estado === 'quieto' || f.estado === 'andar' || f.estado === 'salto' || f.estado === 'bloq') d = [f.facing * .45, -.9];   // en guardia, hacia arriba
    const P = k => [mano[0] + d[0] * k, mano[1] + d[1] * k], perp = [-d[1], d[0]];
    if (F.arma === 'baston') {
      miembro(g, P(-9), P(17), 2, MADERA[1]); trazo(g, P(-9), P(-6), 2, MADERA[0]); trazo(g, P(14), P(17), 2, MADERA[0]); trazo(g, P(-4), P(12), 1, MADERA[2]);
      return;
    }
    const L = { corta: 12, larga: 17, katana: 18, katana2: 19, energia: 20, luz: 22 }[F.arma];
    const katana = F.arma.startsWith('katana'), brilla = F.arma === 'energia' || F.arma === 'luz';
    trazo(g, P(-4), P(0), 2, '#3a2420');
    if (katana) { const a = P(-3); g.fillStyle = ORO[1]; g.fillRect(Math.round(a[0]), Math.round(a[1]), 1, 1); }
    const gu = P(1.5);
    trazo(g, [gu[0] - perp[0] * 3, gu[1] - perp[1] * 3], [gu[0] + perp[0] * 3, gu[1] + perp[1] * 3], 1, katana ? ORO[1] : brilla ? '#e0e6f0' : METAL[3]);
    if (F.arma === 'katana2' || F.arma === 'luz') { g.fillStyle = F.arma === 'luz' ? '#bfe0ff' : '#ff3b5c'; g.fillRect(Math.round(gu[0]), Math.round(gu[1]), 1, 1); }
    const hoja = [];
    for (let k = 3; k <= L; k++) { const c = katana ? -Math.pow((k - 3) / L, 2) * 2.2 * f.facing : 0; const p = P(k); hoja.push([p[0] + perp[0] * c, p[1] + perp[1] * c]); }
    if (brilla) {
      const col = F.arma === 'luz' ? ['#ffffff', '#e4ebff', '#9aa8e0'] : ['#ffffff', '#7fe6ff', '#1c8fe0'];
      g.save(); g.globalAlpha = .45 + .15 * Math.sin(reloj * 20); linea(g, hoja, 4, col[2]); g.restore();
      linea(g, hoja, 2, col[1]); linea(g, hoja.slice(0, -1), 1, col[0]);
    } else {
      linea(g, hoja, 3, CONTORNO); linea(g, hoja, 2, METAL[0]); linea(g, hoja.slice(0, -1), 1, METAL[1]);
      const pu = hoja[hoja.length - 1]; g.fillStyle = METAL[2]; g.fillRect(Math.round(pu[0]), Math.round(pu[1]), 1, 1);
    }
    // estela del tajo
    if ((f.estado === 'puno' || f.estado === 'patada') && f.t > .05 && f.t < .3) {
      const pu = hoja[hoja.length - 1];
      g.save(); g.globalAlpha = .6; g.fillStyle = brilla ? '#ffffff' : '#e8f0ff';
      for (let k = 1; k <= 7; k++) g.fillRect(Math.round(pu[0] - f.facing * k * 1.1), Math.round(pu[1] + k * 1.7), 1, 1);
      g.restore();
    }
  }

  /* ---------- el luchador ---------- */
  function dibujar(g, f, Jg, reloj) {
    const F = FORMAS[f.forma || 0];
    const giro = -(f.facing) * (f.pose.rot || 0), cs = Math.cos(giro), sn = Math.sin(giro), ox = f.x * ESC, oy = f.y * ESC;
    const J = {};
    for (const k in Jg) { const x = Jg[k][0] * ESC - ox, y = Jg[k][1] * ESC - oy; J[k] = [ox + x * cs - y * sn, oy + x * sn + y * cs]; }
    const gi = f.color || '#c8283c', giOsc = oscurecer(gi, .6), giLuz = oscurecer(gi, 1.3);
    const acento = rojizo(gi) ? '#f2ede2' : '#d8283c', acentoLuz = rojizo(gi) ? '#ffffff' : '#ff6a7a', acentoOsc = rojizo(gi) ? '#9a9488' : '#7a1424';
    const cargando = f.estado === 'esp', dir = f.facing, vel = f.vx || 0;

    // sombra
    g.fillStyle = 'rgba(0,0,0,.35)';
    const base = (f.yBase || f.y) * ESC, alt = Math.max(0, base - oy), sw = Math.max(4, 12 - alt * .12);
    g.fillRect(Math.round(ox - sw), Math.round(base + 1), Math.round(sw * 2), 2);

    aura(g, f, J, reloj, F, cargando);

    // ejes de la cabeza (grande): ARR hacia arriba de la cabeza, AD hacia donde mira
    const up = [J.cabeza[0] - J.cuello[0], J.cabeza[1] - J.cuello[1]], ul = Math.hypot(up[0], up[1]) || 1;
    const ARR = [up[0] / ul, up[1] / ul], AD = [-ARR[1] * dir, ARR[0] * dir];
    const R = 6, cab = [J.cabeza[0] + ARR[0] * 1.5, J.cabeza[1] + ARR[1] * 1.5];
    const H = (lx, ly) => [cab[0] + AD[0] * lx + ARR[0] * ly, cab[1] + AD[1] * lx + ARR[1] * ly];

    // capa, detrás de todo
    if (F.capa) {
      const hom = mitad(J.cuello, J.cadera, .08), largo = F.capa === 2 ? 30 : 20, viento = Math.min(1, Math.abs(vel) / 240);
      const pts = [];
      for (let k = 0; k <= 6; k++) pts.push([hom[0] - dir * (k * (1 + viento * 2.2)) + (k ? Math.sin(reloj * 6 + k) * .8 : 0), hom[1] + k * largo / 6 * (1 - viento * .3)]);
      const fin = pts[6], forro = F.blanco ? '#dfe6ff' : acentoOsc;
      poligono(g, [...pts, [fin[0] + dir * 8, fin[1] + 1], [hom[0] + dir * 5, hom[1] + 1]], CONTORNO);
      poligono(g, [...pts.map(p => [p[0] + dir, p[1] - 1]), [fin[0] + dir * 6.5, fin[1] - 1], [hom[0] + dir * 4, hom[1] + 1]], forro);
      trazo(g, [hom[0] + dir * 2, hom[1] + 3], [fin[0] + dir * 3, fin[1] - 2], 1, F.blanco ? '#ffffff' : acento);
    }
    // colas de la cinta de la cabeza
    const nudo = H(-R + 1, 3);
    const t1 = tira(nudo, dir, 7, reloj, vel, 0, .9), t2 = tira([nudo[0], nudo[1] + 1], dir, 6, reloj, vel, 1.7, 1.4);
    for (const t of [t2, t1]) { linea(g, t, 3, CONTORNO); linea(g, t, 1, acento); }

    const pierna = (cad, rod, pie, osc) => {
      const c = osc ? giOsc : gi;
      miembro(g, cad, rod, 4, c);
      const tob = mitad(rod, pie, .5);
      miembro(g, rod, tob, 4, c);
      miembro(g, tob, pie, 4, osc ? BOTA : BOTA_LUZ);
      trazo(g, tob, mitad(tob, pie, .25), 4, osc ? '#151019' : BOTA);
      if (!osc) trazo(g, mitad(cad, rod, .2), mitad(cad, rod, .7), 1, giLuz);
    };
    const brazo = (hom, codo, mano, osc, conArma) => {
      miembro(g, hom, codo, 3, osc ? PIEL_SOMBRA : PIEL);
      trazo(g, hom, mitad(hom, codo, .55), 3, osc ? giOsc : gi);
      miembro(g, codo, mano, 3, osc ? PIEL_SOMBRA : PIEL);
      trazo(g, mitad(codo, mano, .45), mitad(codo, mano, .9), 3, osc ? VENDA_SOMBRA : VENDA);     // vendas
      if (conArma) arma(g, F, mano, codo, f, reloj);
      circulo(g, mano, 2, CONTORNO); circulo(g, mano, 1, osc ? VENDA_SOMBRA : VENDA);
      if (!osc && F.hombrera) { const h = mitad(hom, codo, .32); circulo(g, h, 3, CONTORNO); circulo(g, h, 2, METAL[0]); g.fillStyle = METAL[1]; g.fillRect(Math.round(h[0]) - 1, Math.round(h[1]) - 2, 2, 1); }
    };

    pierna(J.cadera, J.rodB, J.pieB, true);
    brazo(J.cuello, J.codoB, J.manoB, true, false);

    // tronco: sombreado, escote, peto y cinturón con nudo
    miembro(g, J.cadera, J.cuello, 8, gi);
    trazo(g, mitad(J.cadera, J.cuello, .2), mitad(J.cadera, J.cuello, .9), 3, giOsc);
    { const a = mitad(J.cadera, J.cuello, .2), b = mitad(J.cadera, J.cuello, .9); trazo(g, [a[0] + dir * 2, a[1]], [b[0] + dir * 2, b[1]], 2, giLuz); }
    trazo(g, J.cuello, mitad(J.cuello, J.cadera, .28), 2, PIEL_SOMBRA);
    if (F.peto) { const p0 = mitad(J.cadera, J.cuello, .45), p1 = mitad(J.cadera, J.cuello, .8); trazo(g, p0, p1, 5, METAL[0]); trazo(g, [p0[0] + dir, p0[1]], [p1[0] + dir, p1[1]], 1, METAL[1]); }
    trazo(g, mitad(J.cadera, J.cuello, .05), mitad(J.cadera, J.cuello, .14), 8, CINTO);
    const nb = mitad(J.cadera, J.cuello, .1);
    trazo(g, nb, [nb[0] - dir * 3, nb[1] + 4 + Math.sin(reloj * 7)], 1, CINTO); trazo(g, nb, [nb[0] - dir, nb[1] + 5], 1, CINTO);

    pierna(J.cadera, J.rodF, J.pieF, false);

    // bufanda
    if (F.bufanda) {
      const cu = mitad(J.cuello, J.cadera, .04);
      trazo(g, [cu[0] - 3, cu[1]], [cu[0] + 3, cu[1]], 4, CONTORNO); trazo(g, [cu[0] - 2, cu[1]], [cu[0] + 2, cu[1]], 2, acento);
      const t = tira([cu[0] - dir * 2, cu[1] + 1], dir, 9, reloj, vel, .8, 1.1);
      linea(g, t, 4, CONTORNO);
      for (let i = 0; i < t.length - 1; i++) trazo(g, t[i], t[i + 1], 2, i % 3 ? acento : acentoLuz);
    }

    // cabeza
    circulo(g, cab, R + 1, CONTORNO); circulo(g, cab, R, PIEL);
    circulo(g, H(-R + 2, -2), 2, PIEL_SOMBRA);
    { const l = H(2, 2); g.fillStyle = PIEL_LUZ; g.fillRect(Math.round(l[0]), Math.round(l[1]), 1, 1); }
    // pelo: casco con mechones hacia atrás y flequillo (contorno y luego relleno)
    for (const pas of [0, 1]) {
      const c = pas ? F.pelo : CONTORNO, e = pas ? 0 : 1;
      circulo(g, H(-2, 3), R - 1 + e, c);
      triangulo(g, [H(-2, 7 + e), H(-6 - e, 1), H(-11 - e, 8 + e)], c);
      triangulo(g, [H(0, 8 + e), H(-5, 4), H(-8 - e, 12 + e)], c);
      triangulo(g, [H(3, 7 + e), H(-1, 6), H(1, 12 + e)], c);
      triangulo(g, [H(-5, 0), H(-6 - e, 4), H(-10 - e, -1 - e)], c);
      triangulo(g, [H(4 + e, 6), H(0, 7), H(5 + e, 2 - e)], c);
    }
    trazo(g, H(-3, 7), H(0, 8), 1, F.peloLuz); trazo(g, H(-7, 4), H(-9, 6), 1, F.peloLuz); trazo(g, H(-4, 10), H(-6, 11), 1, F.peloLuz);
    // cinta en la frente
    trazo(g, H(-R + 1, 3), H(R - 1, 3.5), 2, acento); trazo(g, H(0, 4), H(R - 1, 4), 1, acentoLuz);
    // ojo grande con brillo; parpadea de vez en cuando
    const parpadeo = ((reloj + (f.semilla || 0)) % 3.4) < .12;
    const o = H(3, -1), ox2 = Math.round(o[0]) - (dir < 0 ? 1 : 0), oy2 = Math.round(o[1]);
    if (f.estado === 'ko') { g.fillStyle = CONTORNO; g.fillRect(ox2 - 1, oy2, 3, 1); g.fillRect(ox2, oy2 - 1, 1, 3); }
    else if (parpadeo || f.estado === 'dano') { g.fillStyle = CONTORNO; g.fillRect(ox2, oy2 + 1, 2, 1); }
    else {
      g.fillStyle = '#ffffff'; g.fillRect(ox2, oy2, 2, 2);
      g.fillStyle = F.ojos; g.fillRect(ox2 + (dir > 0 ? 1 : 0), oy2, 1, 2);
      g.fillStyle = CONTORNO; g.fillRect(ox2 - (dir > 0 ? 0 : 1), oy2 - 1, 3, 1);
    }
    // boca: grito al atacar, recibir o celebrar
    if (f.estado === 'puno' || f.estado === 'patada' || cargando || f.estado === 'dano' || f.estado === 'victoria') {
      const b = H(3, -4); g.fillStyle = '#7a1e28'; g.fillRect(Math.round(b[0]), Math.round(b[1]), 1 + (cargando ? 1 : 0), 1);
    }

    brazo(J.cuello, J.codoF, J.manoF, false, true);

    if (cargando) {
      const col = F.aura || ['#ffffff', '#9ee7ff', '#2f8cff'], pulso = 2 + Math.round(Math.sin(reloj * 30) + 1);
      circulo(g, J.manoF, pulso + 1, col[2]); circulo(g, J.manoF, pulso, col[1]); circulo(g, J.manoF, Math.max(1, pulso - 2), col[0]);
    }
    chispas(g, J, reloj, F);
    return J;
  }

  // Retrato animado para el perfil
  function retrato(canvas, datos, reloj) {
    const lo = retrato.lo || (retrato.lo = Object.assign(document.createElement('canvas'), { width: 64, height: 72 }));
    const g = lo.getContext('2d'); g.clearRect(0, 0, 64, 72);
    const f = datos.muneco;
    f.x = 102; f.y = 200; f.yBase = 200; f.forma = datos.forma; f.color = datos.color; f.facing = 1; f.vx = 0;
    if (f.semilla === undefined) f.semilla = Math.random() * 3;
    Stick.animar(f, datos.dt || .016, reloj);
    dibujar(g, f, Stick.articulaciones(f), reloj);
    const c = canvas.getContext('2d'); c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(lo, 0, 0, canvas.width, canvas.width * 72 / 64);
  }

  return { FORMAS, forma, dibujar, retrato, ESC, trazo, circulo, triangulo, oscurecer };
})();
