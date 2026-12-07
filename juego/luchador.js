/* =====================================================================
   Luchador original en pixel art (lienzo a la mitad de resolución del
   juego, ampliado ×2 sin suavizado).
   El cuerpo no son palos: cada parte es una pieza con volumen (perfil de
   anchos), contorno oscuro y tres tonos (sombra, base, luz) según de dónde
   viene la luz. Cabeza con mandíbula, nariz, oreja y pelo de mechones.
   Al ganar puntos (flags) sube de etapa: consigue armas, hombreras, capa…
   y en la última el pelo se vuelve blanco.
   ===================================================================== */
const Luchador = (() => {
  const ESC = 1 / 2;
  const CONTORNO = '#140a10';
  const PIEL = ['#c07a56', '#efbd92', '#ffe0c0'], PIEL_ATRAS = ['#94583f', '#cc966f', '#e5b089'];
  const BOTA = ['#15111b', '#2e2639', '#4f4462'], CINTO = ['#0c0a10', '#211a29', '#3d3349'];
  const METAL = ['#5a6374', '#9aa4b6', '#dfe5ee', '#ffffff'], ORO = ['#9a6a1c', '#e0aa30', '#ffe27a'], MADERA = ['#5a361b', '#8d5f33', '#c08d55'];
  const LUZ = [-.45, -.89];               // la luz viene de arriba a la izquierda

  const PELO_NEGRO = { pelo: ['#121831', '#24305c', '#3f5290'], ojos: '#2a2236' };
  const HAKAMA = ['#45454f', '#72727e', '#9c9ca8'], HAKAMA_ATRAS = ['#34343d', '#55555f', '#6f6f7a'];
  const SAYA = ['#1a1016', '#3a2430', '#5e3c4c'];
  const FORMAS = [
    { nombre: 'Aprendiz',         desde: 0,    ...PELO_NEGRO, arma: null,      alcance: 0,  dano: 0 },
    { nombre: 'Novicio',          desde: 100,  ...PELO_NEGRO, arma: 'baston',  alcance: 14, dano: .05 },
    { nombre: 'Guerrero',         desde: 200,  ...PELO_NEGRO, arma: 'corta',   alcance: 16, dano: .08, hombrera: true },
    { nombre: 'Veterano',         desde: 400,  ...PELO_NEGRO, arma: 'larga',   alcance: 22, dano: .1,  hombrera: true, capa: 1 },
    { nombre: 'Campeón',          desde: 600,  ...PELO_NEGRO, arma: 'katana',  alcance: 24, dano: .12, hombrera: true, bufanda: true },
    { nombre: 'Maestro',          desde: 800,  ...PELO_NEGRO, arma: 'katana2', alcance: 26, dano: .14, hombrera: true, bufanda: true, peto: true, capa: 1 },
    { nombre: 'Leyenda',          desde: 1000, ...PELO_NEGRO, ojos: '#3fd0ff', arma: 'energia', alcance: 28, dano: .16, hombrera: true, bufanda: true, peto: true, capa: 2, aura: ['#e8fdff', '#58d8ff', '#1c6fe0'], tenue: true },
    { nombre: 'Despertar Blanco', desde: 1200, pelo: ['#9aa4cc', '#e8edff', '#ffffff'], ojos: '#8fa6ff', arma: 'luz', alcance: 30, dano: .18, hombrera: true, bufanda: true, peto: true, capa: 2, aura: ['#ffffff', '#e4ebff', '#9aa8e0'], chispas: true, blanco: true },
  ];
  const forma = puntos => { let f = 0; FORMAS.forEach((x, i) => { if (puntos >= x.desde) f = i; }); return f; };

  const oscurecer = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), m = v => Math.max(0, Math.min(255, Math.round(v * k)));
    return '#' + ((1 << 24) + (m(n >> 16) << 16) + (m((n >> 8) & 255) << 8) + m(n & 255)).toString(16).slice(1);
  };
  const rojizo = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return r > 140 && r > g * 1.6 && r > b * 1.6; };

  /* ---------- primitivas ---------- */
  let flash = false;                       // destello blanco al recibir un golpe
  const C = c => flash ? '#ffffff' : c;
  const mitad = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const norm = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

  // relleno de un polígono cualquiera por líneas (par-impar)
  function relleno(g, pts, col) {
    g.fillStyle = C(col);
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    const n = pts.length;
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const yc = y + .5, xs = [];
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) { const l = Math.round(xs[i]), r = Math.round(xs[i + 1]); if (r > l) g.fillRect(l, y, r - l, 1); }
    }
  }
  const OFF = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const contorno = (g, pts, col = CONTORNO) => { for (const [dx, dy] of OFF) relleno(g, pts.map(p => [p[0] + dx, p[1] + dy]), col); };
  // perfil «selectivo»: cada pieza se contornea con una versión oscura de su propio color
  const bordeDe = col => oscurecer(col, .42);
  const pieza = (g, pts, col) => { contorno(g, pts, bordeDe(col)); relleno(g, pts, col); };
  function trazo(g, a, b, w, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 2));
    g.fillStyle = C(col);
    for (let i = 0; i <= n; i++) { const x = a[0] + dx * i / n, y = a[1] + dy * i / n; g.fillRect(Math.round(x - w / 2), Math.round(y - w / 2), w, w); }
  }
  const linea = (g, pts, w, col) => { for (let i = 0; i < pts.length - 1; i++) trazo(g, pts[i], pts[i + 1], w, col); };
  const px = (g, p, col, w = 1, h = 1) => { g.fillStyle = C(col); g.fillRect(Math.round(p[0]), Math.round(p[1]), w, h); };
  function circulo(g, c, r, col) {
    g.fillStyle = C(col); const cx = Math.round(c[0]), cy = Math.round(c[1]);
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * .8)); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
  }
  const triangulo = (g, p, col) => relleno(g, p, col);

  /* Pieza alargada con volumen: de a a b con un perfil de anchos repartidos
     a lo largo. cols = [sombra, base, luz]. Sombra en el lado contrario a la
     luz y un brillo estrecho en el lado iluminado. */
  function miembro(g, a, b, perfil, cols, o = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = norm([dx, dy]), n = [-d[1], d[0]], m = perfil.length;
    const ancho = t => { const x = Math.max(0, Math.min(1, t)) * (m - 1), i = Math.min(m - 2, Math.floor(x)), k = x - i; return perfil[i] + (perfil[i + 1] - perfil[i]) * k; };
    const P = (t, k) => { const w = ancho(t) / 2 * k; return [a[0] + dx * t + n[0] * w, a[1] + dy * t + n[1] * w]; };
    const banda = (k0, k1, t0, t1) => {
      const A = [], B = [];
      for (let i = 0; i <= 6; i++) { const t = t0 + (t1 - t0) * i / 6; A.push(P(t, k1)); B.push(P(t, k0)); }
      return [...A, ...B.reverse()];
    };
    const w0 = perfil[0], w1 = perfil[m - 1], r = o.redondo ?? .3, borde = banda(-1, 1, 0, 1);
    const pts = [[a[0] - d[0] * w0 * r, a[1] - d[1] * w0 * r], ...borde.slice(0, 7), [b[0] + d[0] * w1 * r, b[1] + d[1] * w1 * r], ...borde.slice(7)];
    if (!o.sinBorde) contorno(g, pts, bordeDe(cols[0]));
    relleno(g, pts, cols[1]);
    const s = n[0] * LUZ[0] + n[1] * LUZ[1] > 0 ? 1 : -1;
    relleno(g, banda(-s * .2, -s, 0, 1), cols[0]);
    if (cols[2]) relleno(g, banda(s * .25, s * .62, .12, .85), cols[2]);
    return { P, d, n, s };
  }

  // tira de tela que ondea hacia atrás (cinta, bufanda)
  function tira(origen, dir, largo, reloj, vel, fase, caida) {
    const pts = [origen], viento = Math.min(1, Math.abs(vel) / 260);
    for (let k = 1; k <= largo; k++) {
      const p = pts[k - 1], ond = Math.sin(reloj * 9 + fase - k * .9) * (.6 + .5 * k / largo);
      pts.push([p[0] - dir * (1.9 + viento * .9), p[1] + caida * (1 - viento * .7) + ond]);
    }
    return pts;
  }

  /* ---------- aura y chispas (últimas etapas) ---------- */
  function aura(g, f, J, reloj, F, fuerte) {
    if (!F.aura) return;
    const cx = J.cadera[0], pie = f.y * ESC + 1, cab = J.cabeza[1] - 9;
    const alto = (pie - cab) * (fuerte ? 1.4 : 1.22), cy = pie - alto * .5, rx = (F.tenue ? 16 : 20) * (fuerte ? 1.2 : 1), vel = F.blanco ? 3 : 7;
    g.save();
    [[1, F.tenue ? .2 : .3], [.8, F.tenue ? .26 : .42], [.6, F.tenue ? .32 : .55]].forEach(([k, al], capa) => {
      g.globalAlpha = al;
      const pts = [];
      for (let i = 0; i < 32; i++) {
        const th = i / 32 * Math.PI * 2, arriba = Math.max(0, -Math.sin(th));
        const llama = 1 + arriba * (.16 + .2 * Math.max(0, Math.sin(reloj * vel + i * 2.3 + capa)) + (i % 2 ? .1 : 0) * arriba);
        pts.push([cx + Math.cos(th) * rx * k * (1 - arriba * .25), cy + Math.sin(th) * alto * .5 * k * llama + (1 - k) * alto * .25]);
      }
      relleno(g, pts, F.aura[2 - capa]);
    });
    g.restore();
  }
  function chispas(g, J, reloj, F) {
    if (!F.chispas) return;
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 16; i++) {
      const fase = (reloj * .5 + i * .131) % 1;
      const x = J.cadera[0] + Math.sin(i * 7.3 + reloj * .8) * 20, y = J.cadera[1] + 22 - fase * 75;
      g.globalAlpha = 1 - fase; g.fillRect(Math.round(x), Math.round(y), 1, i % 4 ? 1 : 2);
    }
    g.globalAlpha = 1;
  }

  /* ---------- armas ---------- */
  function arma(g, F, mano, d, f, reloj) {
    if (!F.arma) return null;
    if (f.estado === 'quieto' || f.estado === 'andar' || f.estado === 'salto' || f.estado === 'bloq') d = norm([f.facing * .85, .45]);   // en guardia, la hoja baja hacia delante
    const P = k => [mano[0] + d[0] * k, mano[1] + d[1] * k], perp = [-d[1], d[0]];
    if (F.arma === 'baston') {
      miembro(g, P(-14), P(26), [3, 3, 3], MADERA, { redondo: .1 });
      trazo(g, P(-14), P(-10), 3, MADERA[0]); trazo(g, P(21), P(26), 3, MADERA[0]);
      return P(26);
    }
    const L = { corta: 18, larga: 25, katana: 27, katana2: 29, energia: 30, luz: 33 }[F.arma];
    const katana = F.arma.startsWith('katana'), brilla = F.arma === 'energia' || F.arma === 'luz';
    miembro(g, P(-6), P(0), [2.5, 2.5], ['#2a1a17', '#4a2c25', katana ? '#8a5040' : null], { redondo: .1 });
    if (katana) { px(g, P(-2), ORO[2]); px(g, P(-4.5), ORO[2]); }
    const gu = P(2);
    const ga = katana ? ORO : brilla ? ['#8892a8', '#dfe5f0', '#ffffff'] : METAL;
    miembro(g, [gu[0] - perp[0] * 4, gu[1] - perp[1] * 4], [gu[0] + perp[0] * 4, gu[1] + perp[1] * 4], [2.5, 2.5], ga, { redondo: .2 });
    if (F.arma === 'katana2' || F.arma === 'luz') px(g, gu, F.arma === 'luz' ? '#bfe0ff' : '#ff3b5c');
    const hoja = [];
    for (let k = 4; k <= L; k += 1) { const c = katana ? -Math.pow((k - 4) / L, 2) * 3.4 * f.facing : 0; const p = P(k); hoja.push([p[0] + perp[0] * c, p[1] + perp[1] * c]); }
    if (brilla) {
      const col = F.arma === 'luz' ? ['#ffffff', '#e4ebff', '#9aa8e0'] : ['#ffffff', '#7fe6ff', '#1c8fe0'];
      g.save(); g.globalAlpha = .4 + .15 * Math.sin(reloj * 20); linea(g, hoja, 6, col[2]); g.restore();
      linea(g, hoja, 3, col[1]); linea(g, hoja.slice(0, -1), 1, col[0]);
    } else {
      linea(g, hoja, 5, CONTORNO); linea(g, hoja, 3, METAL[1]); linea(g, hoja.slice(0, -2), 1, METAL[3]);
      linea(g, hoja.slice(2).map(p => [p[0] + perp[0], p[1] + perp[1]]), 1, METAL[0]);
    }
    return hoja[hoja.length - 1];
  }

  /* ---------- efectos de ataque: estela del puño, tajo y barrido de patada ---------- */
  function fase(f) {
    const G = Stick.GOLPES[f.estado];
    if (!G || f.estado === 'esp') return null;
    const ini = G.pre * f.sf, fin = (G.pre + G.act) * f.sf + .09;
    if (f.t < ini - .015 || f.t > fin) return null;
    return Math.max(0, (f.t - ini) / (fin - ini));
  }
  function arco(g, c, r0, r1, a0, a1, dir, col, alfa) {
    if (a1 <= a0) return;
    const ext = [], int = [], n = 10;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n, grosor = Math.sin(i / n * Math.PI) ** .7;
      ext.push([c[0] + Math.cos(a) * r1 * dir, c[1] + Math.sin(a) * r1]);
      const r = r1 - (r1 - r0) * grosor;
      int.push([c[0] + Math.cos(a) * r * dir, c[1] + Math.sin(a) * r]);
    }
    g.save(); g.globalAlpha = alfa; relleno(g, [...ext, ...int.reverse()], col); g.restore();
  }
  function efectos(g, f, J, F, hom, punta) {
    const p = fase(f); if (p === null) return;
    const dir = f.facing, alfa = Math.max(0, 1 - p * 1.1);
    const col = F.blanco ? '#ffffff' : F.aura ? F.aura[1] : '#fff4d6';
    if (f.estado === 'puno' && F.arma) {
      const r = Math.hypot(punta[0] - hom[0], punta[1] - hom[1]) + 1, a1 = -1.25 + 2.3 * Math.min(1, p * 1.6 + .1);
      arco(g, hom, r - 7, r + 1, -1.25, a1, dir, F.arma === 'luz' || F.arma === 'energia' ? col : '#c8d6ff', alfa * .55);
      arco(g, hom, r - 3, r, -1.25, a1, dir, '#ffffff', alfa * .9);
    } else if (f.estado === 'puno') {
      const m = J.manoF, d = norm([m[0] - hom[0], m[1] - hom[1]]), n = [-d[1], d[0]], L = 18 * alfa + 4;
      g.save(); g.globalAlpha = alfa * .6;
      relleno(g, [[m[0] + n[0] * 3, m[1] + n[1] * 3], [m[0] - n[0] * 3, m[1] - n[1] * 3], [m[0] - d[0] * L - n[0], m[1] - d[1] * L - n[1]]], '#ffffff');
      g.globalAlpha = alfa * .8;
      for (const k of [-5, 5]) trazo(g, [m[0] - d[0] * 5 + n[0] * k, m[1] - d[1] * 5 + n[1] * k], [m[0] - d[0] * (10 + 6 * alfa) + n[0] * k, m[1] - d[1] * (10 + 6 * alfa) + n[1] * k], 1, col);
      g.restore();
    } else if (f.estado === 'patada') {
      // el barrido sube: de abajo hacia delante
      const c = J.cadera, r = Math.hypot(J.pieF[0] - c[0], J.pieF[1] - c[1]) + 3, a = 1.25 - 1.35 * Math.min(1, p * 1.6 + .1);
      arco(g, c, r - 8, r + 1, a, 1.25, dir, col, alfa * .45);
      arco(g, c, r - 3, r, a, 1.25, dir, '#ffffff', alfa * .85);
    }
    if (f.golpeo && p < .9) {        // estrella del impacto en la punta
      const e = f.estado === 'patada' ? J.pieF : punta, k = 3 + 6 * p;
      g.save(); g.globalAlpha = 1 - p;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2, l = i % 2 ? k * .6 : k; trazo(g, e, [e[0] + Math.cos(a) * l, e[1] + Math.sin(a) * l], 1, i % 2 ? '#ffd23d' : '#ffffff'); }
      g.restore();
    }
  }

  /* ---------- el luchador ---------- */
  function dibujar(g, f, Jg, reloj) {
    const F = FORMAS[f.forma || 0];
    const giro = -(f.facing) * (f.pose.rot || 0), cs = Math.cos(giro), sn = Math.sin(giro), ox = f.x * ESC, oy = f.y * ESC;
    const J = {};
    for (const k in Jg) { const x = Jg[k][0] * ESC - ox, y = Jg[k][1] * ESC - oy; J[k] = [ox + x * cs - y * sn, oy + x * sn + y * cs]; }
    const gi = f.color || '#c8283c';
    const GI = [oscurecer(gi, .58), gi, oscurecer(gi, 1.28)], GI_ATRAS = [oscurecer(gi, .42), oscurecer(gi, .72), oscurecer(gi, .9)];
    const ac = rojizo(gi) ? '#2b3f8a' : '#c42a3c';
    const ACENTO = [oscurecer(ac, .6), ac, oscurecer(ac, 1.45)];
    const cargando = f.estado === 'esp', dir = f.facing, vel = f.vx || 0;
    flash = false;

    // sombra en el suelo
    const base = (f.yBase || f.y) * ESC, alt = Math.max(0, base - oy), sw = Math.max(6, 17 - alt * .1);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(Math.round(ox - sw), Math.round(base), Math.round(sw * 2), 2);
    g.fillRect(Math.round(ox - sw * .7), Math.round(base - 1), Math.round(sw * 1.4), 1);

    aura(g, f, J, reloj, F, cargando);
    flash = (f.flash || 0) > 0;

    // marco del tronco: U hacia el cuello, FW hacia donde mira
    const U = [J.cuello[0] - J.cadera[0], J.cuello[1] - J.cadera[1]], u = norm(U), FW = [-u[1] * dir, u[0] * dir];
    const T = (t, k) => [J.cadera[0] + U[0] * t + FW[0] * k, J.cadera[1] + U[1] * t + FW[1] * k];
    // marco de la cabeza: ARR hacia arriba, AD hacia donde mira (y positiva = arriba)
    const ARR = norm([J.cabeza[0] - J.cuello[0], J.cabeza[1] - J.cuello[1]]), AD = [-ARR[1] * dir, ARR[0] * dir];
    const HS = 1.32, cab = [J.cabeza[0] + ARR[0] * 3, J.cabeza[1] + ARR[1] * 3];
    const H = (lx, ly) => [cab[0] + (AD[0] * lx + ARR[0] * ly) * HS, cab[1] + (AD[1] * lx + ARR[1] * ly) * HS];
    const homF = T(.86, -.5), homB = T(.88, -2);

    // capa, detrás de todo
    if (F.capa) {
      const hom = T(.9, -3), largo = F.capa === 2 ? 44 : 30, viento = Math.min(1, Math.abs(vel) / 240);
      const pts = [];
      for (let k = 0; k <= 7; k++) pts.push([hom[0] - dir * (k * (1.2 + viento * 2.8)) + (k ? Math.sin(reloj * 6 + k) * 1.2 : 0), hom[1] + k * largo / 7 * (1 - viento * .3)]);
      const fin = pts[7], forro = F.blanco ? ['#9aa4cc', '#dfe6ff', '#ffffff'] : ACENTO;
      pieza(g, [...pts, [fin[0] + dir * 11, fin[1] + 1], [hom[0] + dir * 6, hom[1] + 1]], forro[1]);
      relleno(g, [...pts, ...pts.slice().reverse().map(p => [p[0] + dir * 3, p[1]])], forro[0]);
      for (let k = 2; k < 7; k += 2) trazo(g, pts[k], [pts[k][0] + dir * 4, pts[k][1] + 6], 1, forro[0]);
    }
    // coleta atada detrás de la cabeza
    const nudo = H(-5.2, 3.6), coleta = tira(nudo, dir, 6, reloj, vel, 0, 1.6);
    linea(g, coleta, 4, oscurecer(F.pelo[0], .5)); linea(g, coleta, 2, F.pelo[1]); linea(g, coleta.slice(0, 4), 1, F.pelo[2]);
    // cola de la bufanda
    if (F.bufanda) {
      const t = tira(T(.98, -3), dir, 10, reloj, vel, .8, 1.5);
      linea(g, t, 6, CONTORNO); linea(g, t, 4, ACENTO[1]); linea(g, t, 1, ACENTO[0]);
    }

    /* piernas: pantalón ancho de gi y botas */
    const pierna = (cad, rod, pie, atras) => {
      const ropa = atras ? HAKAMA_ATRAS : HAKAMA, bota = atras ? [BOTA[0], BOTA[0], BOTA[1]] : BOTA;
      const sd = norm([pie[0] - rod[0], pie[1] - rod[1]]), fd = [sd[1] * dir, -sd[0] * dir];
      const tob = mitad(rod, pie, .8);
      const o = [pie[0] - sd[0], pie[1] - sd[1]], L = (a, b) => [o[0] + sd[0] * a + fd[0] * b, o[1] + sd[1] * a + fd[1] * b];
      const zapato = [L(-5, -2.6), L(-5, 2.6), L(-2, 3.2), L(-1.2, 5), L(.4, 5.8), L(1, 5.4), L(1.2, -3), L(-.5, -3.2)];
      miembro(g, mitad(rod, pie, .7), o, [4.4, 4.6, 4.4], bota, { redondo: 0 });
      pieza(g, zapato, bota[1]);
      relleno(g, [L(.2, -3), L(1.2, -3), L(1, 5.4), L(.2, 5.6)], bota[0]);
      trazo(g, L(-1.6, 3), L(-1, 4.6), 1, bota[2]);
      miembro(g, cad, rod, [7.6, 8, 7.4, 7], ropa);
      const pe = miembro(g, rod, tob, [7, 7.8, 8.8, 9.6], ropa, { redondo: 0 });
      trazo(g, pe.P(.15, .1), pe.P(1, .25), 1, ropa[0]);
      trazo(g, pe.P(.55, -.6), pe.P(.85, .2), 1, ropa[0]);                         // pliegues
      trazo(g, mitad(cad, rod, .55), mitad(rod, tob, .15), 1, ropa[0]);
    };

    /* brazos: manga corta, bíceps, antebrazo con muñequera y puño */
    const brazo = (hom, codo, mano, atras, conArma) => {
      const piel = atras ? PIEL_ATRAS : PIEL, ropa = atras ? GI_ATRAS : GI, munq = atras ? [ACENTO[0], ACENTO[0], ACENTO[1]] : ACENTO;
      const ar = miembro(g, hom, codo, [5.2, 5.4, 4.6, 4], piel);
      if (!atras) px(g, ar.P(.45, ar.s * .35), piel[2]);
            const an = miembro(g, codo, mano, [4.4, 4.4, 3.8, 3.4], piel);
            {
        const A = mitad(hom, codo, -.12), B = mitad(codo, mano, .3), e = norm([B[0] - A[0], B[1] - A[1]]), q0 = [-e[1], e[0]], q = q0[1] < 0 ? [-q0[0], -q0[1]] : q0;   // q: hacia el lado de abajo
        const caida = 4 + 5 * Math.abs(e[0]);                                   // con el brazo extendido la manga cuelga más
        const S = (p, k, y = 0) => [p[0] + q[0] * k, p[1] + q[1] * k + y];
        pieza(g, [S(A, -3.6), S(B, -3.2), S(B, 3.2, caida * .6), S(mitad(A, B, .55), 3.6, caida), S(A, 3.8, 2)], ropa[1]);
        relleno(g, [S(B, 0, caida * .3), S(B, 3.2, caida * .6), S(mitad(A, B, .55), 3.6, caida), S(mitad(A, B, .5), 1, caida * .5)], ropa[0]);
        trazo(g, S(mitad(A, B, .15), -1.8), S(mitad(A, B, .8), -1.6), 1, ropa[2]);
        trazo(g, S(B, -3), S(B, 3, caida * .6), 1, oscurecer(ropa[0], .8));      // borde de la bocamanga
      }
      const d = an.d, n = an.n;
      let punta = mano;
      if (conArma) punta = arma(g, F, mano, d, f, reloj) || mano;
      // puño: bloque redondeado con nudillos
      const c = [mano[0] + d[0] * 1.5, mano[1] + d[1] * 1.5], Q = (a, b) => [c[0] + d[0] * a + n[0] * b, c[1] + d[1] * a + n[1] * b];
      pieza(g, [Q(-2.5, -2.4), Q(1.6, -2.8), Q(2.8, -1.6), Q(2.8, 1.8), Q(1.6, 2.8), Q(-2.5, 2.4)], piel[1]);
      relleno(g, [Q(-2.5, -2.4 * an.s), Q(2.8, -1.6 * an.s), Q(2.8, -.2 * an.s), Q(-2.5, -.4 * an.s)], piel[0]);
      trazo(g, Q(1.5, -1.6), Q(1.5, 1.6), 1, piel[0]);
      px(g, Q(2.2, an.s), piel[2]);
      if (!atras && F.hombrera) {
        const h = mitad(hom, codo, .1), e = norm([codo[0] - hom[0], codo[1] - hom[1]]), q = [-e[1], e[0]], S = (a, b) => [h[0] + e[0] * a + q[0] * b, h[1] + e[1] * a + q[1] * b];
        pieza(g, [S(-3, -3.4), S(-3.4, 0), S(-3, 3.4), S(.5, 4.2), S(2.6, 3.6), S(2.6, -3.6), S(.5, -4.2)], METAL[1]);
        relleno(g, [S(1.2, -3.8), S(2.6, -3.6), S(2.6, 3.6), S(1.2, 3.9)], METAL[0]);
        trazo(g, S(-2.2, -1.5), S(-2.2, 1.5), 1, METAL[3]); px(g, S(.5, 0), F.blanco ? '#bfe0ff' : ORO[1]);
      }
      return punta;
    };

    pierna(J.cadera, J.rodB, J.pieB, true);
    brazo(homB, J.codoB, J.manoB, true, false);

    /* tronco: gi cruzado con el pecho asomando, pliegues y cinturón */
    pieza(g, [T(0, -5.5), T(.3, -5), T(.62, -5.6), T(.86, -6.4), T(.98, -4.5), T(1.02, -1.5), T(1.02, 2.5), T(.9, 5.6), T(.72, 6.2), T(.52, 5), T(.3, 4.6), T(0, 5.2)], GI[1]);
    relleno(g, [T(0, -5.5), T(.3, -5), T(.62, -5.6), T(.86, -6.4), T(.98, -4.5), T(.9, -2.4), T(.6, -2.6), T(.25, -2.6), T(0, -2.8)], GI[0]);
    relleno(g, [T(.62, 2.6), T(.85, 3.8), T(.78, 5.2), T(.6, 4.6)], GI[2]);
    relleno(g, [T(1.02, -.4), T(1.02, 3.4), T(.88, 5.2), T(.58, 4.4)], '#e9e5da');           // cuello de la camisa interior
    relleno(g, [T(1.02, .8), T(1.02, 3), T(.86, 4.2), T(.7, 4)], PIEL[1]);
    trazo(g, T(.98, -.2), T(.6, 4.2), 1, '#b9b3a6');
    trazo(g, T(1.02, -.6), T(.56, 4.2), 1, GI[0]); trazo(g, T(.98, 3.6), T(.6, 4.6), 1, GI[0]);   // solapas
    trazo(g, T(.58, 4.2), T(.22, 4.4), 1, GI[0]);
    trazo(g, T(.45, -1), T(.2, 2.5), 1, GI[0]); trazo(g, T(.75, -3.5), T(.55, -.5), 1, GI[0]);     // pliegues
    if (F.peto) {
      pieza(g, [T(.5, -1), T(.95, -2.5), T(.95, 2.2), T(.74, 6.3), T(.5, 5.6)], METAL[1]);
      relleno(g, [T(.5, -1), T(.95, -2.5), T(.95, -.5), T(.5, .8)], METAL[0]);
      trazo(g, T(.86, 3), T(.6, 4.8), 1, METAL[3]); trazo(g, T(.72, -1), T(.72, 5.5), 1, METAL[0]);
    }

    pierna(J.cadera, J.rodF, J.pieF, false);

    // cinturón con nudo y puntas que se mueven
    pieza(g, [T(.04, -5.7), T(.17, -5.3), T(.17, 5), T(.04, 5.4)], CINTO[1]); trazo(g, T(.13, -4), T(.13, 4), 1, CINTO[2]);
    const nb = T(.1, 4.2), ond = Math.sin(reloj * 7 + (f.semilla || 0)) * 1.2;
    for (const [lx, ly] of [[-2.5, 8], [-.5, 9]]) { const fin = [nb[0] - dir * Math.abs(lx) + ond * .4 * (lx < -1 ? 1 : -1), nb[1] + ly]; linea(g, [nb, fin], 4, CONTORNO); linea(g, [nb, fin], 2, CINTO[1]); }
    circulo(g, nb, 2, CONTORNO); circulo(g, nb, 1, CINTO[2]);
    if (F.arma && F.arma !== 'baston') {
      const v0 = T(.14, 6), v1 = [v0[0] - dir * 24, v0[1] + 10];
      miembro(g, v0, v1, [3, 3, 2.6], SAYA, { redondo: .3 });
      trazo(g, mitad(v0, v1, .93), v1, 2, F.blanco ? '#dfe6ff' : ORO[1]);
    }

    // cuello y bufanda
    miembro(g, T(.9, .6), H(-.6, -4.5), [5, 4.4], PIEL, { redondo: .1 });
    if (F.bufanda) {
      const a = T(1.02, -4.5), b = T(1.02, 3.2);
      miembro(g, a, b, [5, 5.6, 5], ACENTO, { redondo: .3 });
      trazo(g, mitad(a, b, .25), mitad(a, b, .75), 1, ACENTO[2]);
    }

    /* cabeza: cráneo, frente, nariz, mandíbula marcada */
    pieza(g, [H(-5, 1.5), H(-4, 5), H(0, 6.8), H(3.6, 5.6), H(5, 2.8), H(5.2, .8), H(5.7, -.6), H(5.1, -1.6), H(5, -3), H(4, -4.8), H(2.2, -5.8), H(.2, -5.4), H(-2, -4), H(-4, -1.6)], PIEL[1]);
    relleno(g, [H(-2, -4), H(.2, -5.4), H(2.2, -5.8), H(1.8, -4.6), H(.2, -3.6), H(-1, -2)], PIEL[0]);     // sombra bajo la mandíbula
    px(g, H(3.4, -1.6), '#f29a8a', 2, 1);   // rubor                         // pómulo
    px(g, H(4.6, .4), PIEL[2]);                                                    // brillo de la nariz
    px(g, H(3, 4), PIEL[2]);
    pieza(g, [H(-1.6, 1), H(.2, .8), H(.2, -1.8), H(-1.4, -2)], PIEL[1]); px(g, H(-.8, -.4), PIEL[0]);   // oreja

    /* pelo de punta: casco + mechones hacia atrás y arriba que se mecen */
    const P = F.pelo, viento = Math.max(-1, Math.min(1, vel / 300)) * dir;
    const mece = (i, k = 1) => Math.sin(reloj * 4 + i * 1.7 + (f.semilla || 0)) * .5 * k;
    const casco = [H(-5.8, 0), H(-5.6, 4), H(-3.6, 7), H(0, 8.2), H(3.4, 7.2), H(5.3, 4.6), H(4.3, 3.4), H(2.4, 3.8), H(.8, 3), H(-.6, 3.2), H(-2, 1.6), H(-2.6, -3.2), H(-4.8, -3.8)];
    const mechones = [                                                // mechones gruesos que caen, con volumen
      [H(-4.6, 1), H(-2.6, -1.5), H(-7.4 - viento * 1.5, -5.2 + mece(0))],
      [H(-5.6, 4), H(-5, 0), H(-9.6 - viento * 2, 0 + mece(1))],
      [H(-4.4, 6), H(-5.6, 2.5), H(-10 - viento * 2, 5.5 + mece(2))],
      [H(-3.4, 6.6), H(-.4, 8), H(-6.6 - viento * 1.5, 10 + mece(3))],
      [H(-1.4, 7.8), H(2.2, 7.6), H(-1.2 - viento, 11.4 + mece(4))],
      [H(1.4, 7.6), H(4.4, 5.6), H(4.6, 9.8 + mece(5))],
      [H(2.6, 6.6), H(5.4, 4.6), H(6.2, 1 + mece(6, .3))],             // flequillo que cae sobre la frente
      [H(.6, 6.4), H(3.4, 6), H(2.4, 1.4 + mece(7, .3))],
      [H(-.8, 3.6), H(1.4, 3.6), H(.4, -1.8)],                          // mechón delante de la oreja
    ];
    for (const m of mechones) contorno(g, m, bordeDe(P[0]));
    contorno(g, casco, bordeDe(P[0]));
    relleno(g, casco, P[1]);
    for (const m of mechones) relleno(g, m, P[1]);
    for (const [a, b, c] of mechones) { relleno(g, [mitad(a, b, .5), b, mitad(b, c, .55)], P[0]); trazo(g, mitad(a, b, .3), mitad(mitad(a, b, .3), c, .6), 1, P[2]); }
    relleno(g, [H(-5.6, 0), H(-4.4, -3), H(-2.4, -2.6), H(-2.6, 0)], P[0]);
    trazo(g, H(-2, 6.6), H(1.6, 7.2), 1, P[2]); trazo(g, H(-4.6, 3.4), H(-3.2, 5.6), 1, P[2]);
    relleno(g, [H(.4, 2.9), H(1.4, 3.2), H(1, .4), H(.5, .6)], P[1]);                                  // patilla

    // cinta de la frente
       // lazo de la coleta
    if (F.peto) px(g, H(3, 3.4), ORO[2]);

    // ojo, ceja y boca
    const parpadeo = ((reloj + (f.semilla || 0)) % 3.4) < .12;
    const o = dir > 0 ? H(2.5, .6) : H(4.1, .6), ojo = [Math.round(o[0]), Math.round(o[1]) - 1];
    trazo(g, H(1.6, 2.4), H(4.6, 1.9), 1, oscurecer(P[0], .7));               // ceja
    if (f.estado === 'ko') { px(g, [ojo[0], ojo[1]], '#2a1a22', 1, 1); px(g, [ojo[0] + 1, ojo[1] + 1], '#2a1a22', 1, 1); px(g, [ojo[0], ojo[1] + 2], '#2a1a22', 1, 1); }
    else if (parpadeo || f.estado === 'dano') px(g, [ojo[0], ojo[1] + 2], '#2a1a22', 2, 1);
    else {
      px(g, ojo, '#1c1220', 2, 3);
      px(g, [ojo[0], ojo[1] + 2], F.ojos === '#2a2236' ? '#4a3858' : F.ojos, 2, 1);
      px(g, [ojo[0] + (dir > 0 ? 1 : 0), ojo[1]], '#ffffff', 1, 1);
    }
    const grito = f.estado === 'puno' || f.estado === 'patada' || cargando || f.estado === 'dano' || f.estado === 'victoria';
    if (grito) { const b = dir > 0 ? H(3.4, -3.4) : H(4.4, -3.4); px(g, b, '#7a2a30', 2, 2); }
    else px(g, dir > 0 ? H(3.6, -3.4) : H(4.3, -3.4), PIEL[0], 2, 1);

    const punta = brazo(homF, J.codoF, J.manoF, false, true);
    flash = false;

    efectos(g, f, J, F, homF, punta);
    if (cargando) {
      const col = F.aura || ['#ffffff', '#9ee7ff', '#2f8cff'], pulso = 3 + Math.round(Math.sin(reloj * 30) + 1);
      circulo(g, J.manoF, pulso + 2, col[2]); circulo(g, J.manoF, pulso, col[1]); circulo(g, J.manoF, Math.max(1, pulso - 2), col[0]);
    }
    chispas(g, J, reloj, F);
    return J;
  }

  // Retrato animado (perfil, etapas, sala de espera): lienzo 96×108 a escala entera
  function retrato(canvas, datos, reloj) {
    const lo = retrato.lo || (retrato.lo = Object.assign(document.createElement('canvas'), { width: 96, height: 108 }));
    const g = lo.getContext('2d'); g.clearRect(0, 0, 96, 108);
    const f = datos.muneco;
    f.x = 96; f.y = 204; f.yBase = 204; f.forma = datos.forma; f.color = datos.color; f.facing = 1; f.vx = 0;
    if (f.semilla === undefined) f.semilla = Math.random() * 3;
    Stick.animar(f, datos.dt || .016, reloj);
    dibujar(g, f, Stick.articulaciones(f), reloj);
    const c = canvas.getContext('2d'); c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, canvas.width, canvas.height);
    const s = Math.max(1, Math.floor(Math.min(canvas.width / 96, canvas.height / 108)));
    c.drawImage(lo, Math.round((canvas.width - 96 * s) / 2), canvas.height - 108 * s, 96 * s, 108 * s);
  }

  return { FORMAS, forma, dibujar, retrato, ESC, trazo, circulo, triangulo, relleno, oscurecer };
})();
