/* =====================================================================
   Luchador original en pixel art (lienzo a 3/4 de la resolución del
   juego: 720×360, ampliado ×2 sin suavizado sobre un lienzo de 1440×720).
   Las medidas del dibujo van en «unidades» y se multiplican por K, así que
   cada unidad son 1,5 píxeles: más detalle con las mismas formas.
   El cuerpo no son palos: cada parte es una pieza con volumen (perfil de
   anchos), contorno oscuro y tres tonos (sombra, base, luz) según de dónde
   viene la luz. Cabeza con mandíbula, nariz, oreja y pelo de mechones.
   Al ganar puntos (flags) sube de etapa: consigue armas, hombreras, capa…
   y en la última el pelo se vuelve blanco.
   ===================================================================== */
const Luchador = (() => {
  const ESC = 2, TALLA = 1.15, K = ESC / .5 * TALLA;     // TALLA: se dibuja un poco más grande que el esqueleto
  const CONTORNO = '#140a10';
  const PIEL = ['#c07a56', '#efbd92', '#ffe0c0'], PIEL_ATRAS = ['#94583f', '#cc966f', '#e5b089'];
  const VENDA = ['#a39a8a', '#e6dfcf', '#ffffff'];
  const BOTA = ['#15111b', '#2e2639', '#4f4462'], CINTO = ['#0c0a10', '#211a29', '#3d3349'];
  const METAL = ['#5a6374', '#9aa4b6', '#dfe5ee', '#ffffff'], ORO = ['#9a6a1c', '#e0aa30', '#ffe27a'], MADERA = ['#5a361b', '#8d5f33', '#c08d55'];
  const LUZ = [-.45, -.89];               // la luz viene de arriba a la izquierda

  const PELO_NEGRO = { pelo: ['#0b0d18', '#1b1f36', '#363d63'], ojos: '#2a2236' };
  const HAKAMA = ['#45454f', '#72727e', '#9c9ca8'], HAKAMA_ATRAS = ['#34343d', '#55555f', '#6f6f7a'];
  const SAYA = ['#143528', '#2c6a4c', '#4e9a72'], OBI = ['#a5531a', '#e2892c', '#ffc46a'], ZORI = ['#8a2a1c', '#d2482c', '#f0844a'], TABI = ['#b4aea0', '#ebe6da', '#ffffff'], CAMISA = ['#bdb6a8', '#ebe6db'];
  const FORMAS = [
    { nombre: 'Aprendiz',         nivel: 1,    ...PELO_NEGRO, arma: null,      alcance: -10,  dano: 0 },
    { nombre: 'Novicio',          nivel: 4,  ...PELO_NEGRO, arma: 'baston',  alcance: 14, dano: .05 },
    { nombre: 'Guerrero',         nivel: 8,  ...PELO_NEGRO, arma: 'corta',   alcance: 15, dano: .08, hombrera: true },
    { nombre: 'Veterano',         nivel: 13,  ...PELO_NEGRO, arma: 'larga',   alcance: 16, dano: .1,  hombrera: true, capa: 1 },
    { nombre: 'Campeón',          nivel: 19,  ...PELO_NEGRO, arma: 'katana',  alcance: 18, dano: .12, hombrera: true, bufanda: true },
    { nombre: 'Maestro',          nivel: 26,  ...PELO_NEGRO, arma: 'katana2', alcance: 20, dano: .14, hombrera: true, bufanda: true, peto: true, capa: 1 },
    { nombre: 'Leyenda',          nivel: 33, ...PELO_NEGRO, ojos: '#3fd0ff', arma: 'energia', alcance: 22, dano: .16, hombrera: true, bufanda: true, peto: true, capa: 2, aura: ['#e8fdff', '#58d8ff', '#1c6fe0'], tenue: true },
    { nombre: 'Despertar Blanco', nivel: 41, pelo: ['#9aa4cc', '#e8edff', '#ffffff'], ojos: '#8fa6ff', arma: 'luz', alcance: 24, dano: .18, hombrera: true, bufanda: true, peto: true, capa: 2, aura: ['#ffffff', '#e4ebff', '#9aa8e0'], chispas: true, blanco: true },
  ];
  // la etapa (aspecto) depende de las HABILIDADES, no de los puntos:
  // nivel = 1 + fuerza + vida + velocidad + defensa (de 1 a 41; 41 = todo al máximo)
  const nivelDe = st => 1 + (st.fuerza || 0) + (st.vida || 0) + (st.velocidad || 0) + (st.defensa || 0);
  const forma = st => { const n = nivelDe(st || {}); let f = 0; FORMAS.forEach((x, i) => { if (n >= x.nivel) f = i; }); return f; };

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

  // Dibujo a resolución completa con trazados del navegador (bordes limpios y suavizados).
  // S: tamaño de un «píxel» del diseño original (los grosores se escalan con él).
  const S = K / 2.3;
  function camino(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
  function relleno(g, pts, col) { if (pts.length < 3) return; camino(g, pts); g.fillStyle = C(col); g.fill(); }
  function contorno(g, pts, col = CONTORNO) { if (pts.length < 3) return; camino(g, pts); g.strokeStyle = C(col); g.lineWidth = 2.4 * S; g.lineJoin = 'round'; g.stroke(); }
  // perfil «selectivo»: cada pieza se contornea con una versión oscura de su propio color
  const bordeDe = col => oscurecer(col, .3);
  // Chaikin: cada pasada corta las esquinas; las formas dejan de ser rectas y ganan volumen
  function suave(pts, n = 1) {
    for (let k = 0; k < n; k++) {
      const out = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; out.push(mitad(a, b, .25), mitad(a, b, .75)); }
      pts = out;
    }
    return pts;
  }
  const pieza = (g, pts, col, n = 1) => { pts = suave(pts, n); contorno(g, pts, bordeDe(col)); relleno(g, pts, col); return pts; };
  function linea(g, pts, w, col) {
    if (pts.length < 2) return;
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.strokeStyle = C(col); g.lineWidth = Math.max(.8, w * S); g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
  }
  const trazo = (g, a, b, w, col) => linea(g, [a, b], w, col);
  const px = (g, p, col, w = 1, h = 1) => { g.fillStyle = C(col); g.fillRect(p[0] - w * S / 2, p[1] - h * S / 2, w * S, h * S); };
  function circulo(g, c, r, col) { g.beginPath(); g.arc(c[0], c[1], Math.max(.5, r), 0, Math.PI * 2); g.fillStyle = C(col); g.fill(); }
  const triangulo = (g, p, col) => relleno(g, p, col);

  /* Pieza alargada con volumen: de a a b con un perfil de anchos repartidos
     a lo largo. cols = [sombra, base, luz]. Sombra en el lado contrario a la
     luz y un brillo estrecho en el lado iluminado. */
  function miembro(g, a, b, perfil, cols, o = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = norm([dx, dy]), n = [-d[1], d[0]], m = perfil.length;
    const ancho = t => { const x = Math.max(0, Math.min(1, t)) * (m - 1), i = Math.min(m - 2, Math.floor(x)), k = x - i; return (perfil[i] + (perfil[i + 1] - perfil[i]) * k) * K; };
    const P = (t, k) => { const w = ancho(t) / 2 * k; return [a[0] + dx * t + n[0] * w, a[1] + dy * t + n[1] * w]; };
    const banda = (k0, k1, t0, t1) => {
      const A = [], B = [];
      for (let i = 0; i <= 6; i++) { const t = t0 + (t1 - t0) * i / 6; A.push(P(t, k1)); B.push(P(t, k0)); }
      return [...A, ...B.reverse()];
    };
    const w0 = perfil[0] * K, w1 = perfil[m - 1] * K, r = o.redondo ?? .3, borde = banda(-1, 1, 0, 1);
    const pts = [[a[0] - d[0] * w0 * r, a[1] - d[1] * w0 * r], ...borde.slice(0, 7), [b[0] + d[0] * w1 * r, b[1] + d[1] * w1 * r], ...borde.slice(7)];
    const pts2 = suave(pts, o.suave ?? 1);
    if (!o.sinBorde) contorno(g, pts2, bordeDe(cols[0]));
    relleno(g, pts2, cols[1]);
    const s = n[0] * LUZ[0] + n[1] * LUZ[1] > 0 ? 1 : -1;
    relleno(g, banda(-s * .15, -s * .97, .04, .96), cols[0]);
    relleno(g, banda(-s * .72, -s * .97, .08, .92), oscurecer(cols[0], .8));        // borde en sombra: da redondez
    if (cols[2]) relleno(g, banda(s * .25, s * .62, .12, .85), cols[2]);
    return { P, d, n, s };
  }

  // tira de tela que ondea hacia atrás (cinta, bufanda)
  function tira(origen, dir, largo, reloj, vel, fase, caida) {
    const pts = [origen], viento = Math.min(1, Math.abs(vel) / 260);
    for (let k = 1; k <= largo; k++) {
      const p = pts[k - 1], ond = Math.sin(reloj * 9 + fase - k * .9) * (.6 + .5 * k / largo);
      pts.push([p[0] - dir * (1.9 + viento * .9) * K, p[1] + (caida * (1 - viento * .7) + ond) * K]);
    }
    return pts;
  }

  /* ---------- aura y chispas (últimas etapas) ---------- */
  function aura(g, f, J, reloj, F, fuerte) {
    if (!F.aura) return;
    const cx = J.cadera[0], pie = f.y * ESC + 1, cab = J.cabeza[1] - 9 * K;
    const alto = (pie - cab) * (fuerte ? 1.4 : 1.22), cy = pie - alto * .5, rx = (F.tenue ? 15 : 19) * K * (fuerte ? 1.2 : 1), vel = F.blanco ? 3 : 7;
    g.save();
    [[1, F.tenue ? .2 : .3], [.8, F.tenue ? .26 : .42], [.6, F.tenue ? .32 : .55]].forEach(([k, al], capa) => {
      g.globalAlpha = al;
      const pts = [];
      for (let i = 0; i < 36; i++) {
        const th = i / 36 * Math.PI * 2, arriba = Math.max(0, -Math.sin(th));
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
    for (let i = 0; i < 20; i++) {
      const fase = (reloj * .5 + i * .131) % 1;
      const x = J.cadera[0] + Math.sin(i * 7.3 + reloj * .8) * 20 * K, y = J.cadera[1] + (22 - fase * 75) * K;
      g.globalAlpha = 1 - fase; g.fillRect(x, y, S, (i % 4 ? 1 : 2) * S);
    }
    g.globalAlpha = 1;
  }

  /* ---------- armas ---------- */
  function arma(g, F, mano, d, f, reloj) {
    if (!F.arma) return null;
    if (['quieto', 'andar', 'adelante', 'atras', 'agachado', 'salto', 'bloq'].includes(f.estado)) d = norm([f.facing * .85, .45]);   // en guardia, la hoja baja hacia delante
    const P = k => [mano[0] + d[0] * k * K, mano[1] + d[1] * k * K], perp = [-d[1], d[0]];
    if (F.arma === 'baston') {
      miembro(g, P(-14), P(26), [2.4, 2.4, 2.4], MADERA, { redondo: .1 });
      miembro(g, P(-14), P(-10.5), [2.6, 2.6], [MADERA[0], MADERA[0], MADERA[1]], { redondo: .1 });
      miembro(g, P(22.5), P(26), [2.6, 2.6], [MADERA[0], MADERA[0], MADERA[1]], { redondo: .1 });
      return P(26);
    }
    const L = { corta: 18, larga: 25, katana: 27, katana2: 29, energia: 30, luz: 33 }[F.arma];
    const katana = F.arma.startsWith('katana'), brilla = F.arma === 'energia' || F.arma === 'luz';
    miembro(g, P(-6), P(0), [2, 2], ['#2a1a17', '#4a2c25', katana ? '#8a5040' : null], { redondo: .1 });
    if (katana) for (const k of [-1.5, -3, -4.5]) px(g, P(k), ORO[2]);      // trenzado de la empuñadura
    const gu = P(1.6), ga = katana ? ORO : brilla ? ['#8892a8', '#dfe5f0', '#ffffff'] : METAL;
    miembro(g, [gu[0] - perp[0] * 3 * K, gu[1] - perp[1] * 3 * K], [gu[0] + perp[0] * 3 * K, gu[1] + perp[1] * 3 * K], [1.8, 1.8], ga, { redondo: .3 });
    if (F.arma === 'katana2' || F.arma === 'luz') px(g, gu, F.arma === 'luz' ? '#bfe0ff' : '#ff3b5c', 2, 2);
    const hoja = [];
    for (let k = 3; k <= L; k += .7) { const c = katana ? -Math.pow((k - 3) / L, 2) * 3.4 * f.facing * K : 0; const p = P(k); hoja.push([p[0] + perp[0] * c, p[1] + perp[1] * c]); }
    if (brilla) {
      const col = F.arma === 'luz' ? ['#ffffff', '#e4ebff', '#9aa8e0'] : ['#ffffff', '#7fe6ff', '#1c8fe0'];
      g.save(); g.globalAlpha = .4 + .15 * Math.sin(reloj * 20); linea(g, hoja, 8, col[2]); g.restore();
      linea(g, hoja, 4, col[1]); linea(g, hoja.slice(0, -1), 2, col[0]);
    } else {
      linea(g, hoja, 5, oscurecer(METAL[0], .45)); linea(g, hoja, 3, METAL[1]);
      linea(g, hoja.slice(0, -3).map(p => [p[0] - perp[0] * f.facing * .8, p[1] - perp[1] * f.facing * .8]), 1, METAL[3]);   // filo brillante
      px(g, hoja[hoja.length - 1], METAL[3]);
    }
    return hoja[hoja.length - 1];
  }

  /* ---------- efectos de ataque: estela del puño, tajo y barrido de patada ---------- */
  function fase(f) {
    const G = datosGolpe(f);           // en frames
    if (!G) return null;
    const ini = G.pre, fin = G.pre + G.act + 5;
    if (f.t < ini - 1 || f.t > fin) return null;
    return Math.max(0, (f.t - ini) / (fin - ini));
  }
  function arco(g, c, r0, r1, a0, a1, dir, col, alfa) {
    if (a1 <= a0) return;
    const ext = [], int = [], n = 14;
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
    const fuerte = f.estado === 'esp';
    if ((f.estado === 'puno' || fuerte) && F.arma) {
      const r = Math.hypot(punta[0] - hom[0], punta[1] - hom[1]) + K, a1 = -1.25 + 2.3 * Math.min(1, p * 1.6 + .1);
      arco(g, hom, r - 7 * K, r + K, -1.25, a1, dir, F.arma === 'luz' || F.arma === 'energia' ? col : '#c8d6ff', alfa * .55);
      arco(g, hom, r - 3 * K, r, -1.25, a1, dir, '#ffffff', alfa * .9);
    } else if (f.estado === 'puno' || fuerte) {
      const m = J.manoF, d = norm([m[0] - hom[0], m[1] - hom[1]]), n = [-d[1], d[0]], L = ((fuerte ? 34 : 18) * alfa + 4) * K, w = (fuerte ? 5 : 3) * K;
      g.save(); g.globalAlpha = alfa * .6;
      relleno(g, [[m[0] + n[0] * w, m[1] + n[1] * w], [m[0] - n[0] * w, m[1] - n[1] * w], [m[0] - d[0] * L, m[1] - d[1] * L]], '#ffffff');
      g.globalAlpha = alfa * .8;
      for (const k of [-5, 5]) trazo(g, [m[0] + (-d[0] * 5 + n[0] * k) * K, m[1] + (-d[1] * 5 + n[1] * k) * K], [m[0] + (-d[0] * (10 + 6 * alfa) + n[0] * k) * K, m[1] + (-d[1] * (10 + 6 * alfa) + n[1] * k) * K], 1, col);
      g.restore();
    } else if (f.estado === 'patada') {
      const c = J.cadera, r = Math.hypot(J.pieF[0] - c[0], J.pieF[1] - c[1]) + 3 * K, a = 1.25 - 1.35 * Math.min(1, p * 1.6 + .1);
      arco(g, c, r - 8 * K, r + K, a, 1.25, dir, col, alfa * .45);
      arco(g, c, r - 3 * K, r, a, 1.25, dir, '#ffffff', alfa * .85);
    }
    if (f.golpeo && p < .9) {        // estrella del impacto en la punta
      const e = f.estado === 'patada' ? J.pieF : punta, k = (3 + 6 * p) * K;
      g.save(); g.globalAlpha = 1 - p;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2, l = i % 2 ? k * .6 : k; trazo(g, e, [e[0] + Math.cos(a) * l, e[1] + Math.sin(a) * l], i % 2 ? 1 : 2, i % 2 ? '#ffd23d' : '#ffffff'); }
      g.restore();
    }
  }

  /* ---------- el luchador ---------- */
  function dibujar(g, f, Jg, reloj) {
    const F = FORMAS[f.forma || 0];
    if (typeof Sprites !== 'undefined') { Sprites.dibujar(g, f, reloj, F, ESC); return Jg; }   // samurái pixel art
    const giro = -(f.facing) * (f.pose.rot || 0), cs = Math.cos(giro), sn = Math.sin(giro), ox = f.x * ESC, oy = f.y * ESC;
    const J = {};
    for (const k in Jg) { const x = (Jg[k][0] * ESC - ox) * TALLA, y = (Jg[k][1] * ESC - oy) * TALLA; J[k] = [ox + x * cs - y * sn, oy + x * sn + y * cs]; }
    const gi = f.color || '#c8283c';
    const GI = [oscurecer(gi, .58), gi, oscurecer(gi, 1.28)], GI_ATRAS = [oscurecer(gi, .42), oscurecer(gi, .72), oscurecer(gi, .9)];
    const ac = rojizo(gi) ? '#2b3f8a' : '#c42a3c';
    const ACENTO = [oscurecer(ac, .6), ac, oscurecer(ac, 1.45)];
    const cargando = f.estado === 'esp', dir = f.facing, vel = f.vx || 0;
    flash = false;

    // sombra en el suelo
    const base = (f.yBase || f.y) * ESC, alt = Math.max(0, base - oy), sw = Math.max(8, 24 - alt * .06 / S) * S;
    g.beginPath(); g.ellipse(ox, base + S, sw, 2.4 * S, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,.3)'; g.fill();

    aura(g, f, J, reloj, F, cargando);
    flash = (f.flash || 0) > 0;

    // marco del tronco: U hacia el cuello, FW hacia donde mira (k en unidades)
    const U = [J.cuello[0] - J.cadera[0], J.cuello[1] - J.cadera[1]], u = norm(U), FW = [-u[1] * dir, u[0] * dir];
    const T = (t, k) => [J.cadera[0] + U[0] * t + FW[0] * k * K, J.cadera[1] + U[1] * t + FW[1] * k * K];
    // marco de la cabeza: ARR hacia arriba, AD hacia donde mira (y positiva = arriba)
    const ARR = norm([J.cabeza[0] - J.cuello[0], J.cabeza[1] - J.cuello[1]]), AD = [-ARR[1] * dir, ARR[0] * dir];
    const HS = .95 * K, cab = [J.cabeza[0] + ARR[0] * 1.3 * K, J.cabeza[1] + ARR[1] * 1.3 * K];
    const HK = [oscurecer(gi, .42), oscurecer(gi, .68), oscurecer(gi, .9)], HK_ATRAS = [oscurecer(gi, .32), oscurecer(gi, .5), oscurecer(gi, .66)];   // hakama del mismo tono, más oscuro
    const H = (lx, ly) => [cab[0] + (AD[0] * lx + ARR[0] * ly) * HS, cab[1] + (AD[1] * lx + ARR[1] * ly) * HS];
    const homF = T(.86, -.6), homB = T(.88, -2.2);

    // capa, detrás de todo
    if (F.capa) {
      const hom = T(.9, -2.6), largo = (F.capa === 2 ? 44 : 30) * K, viento = Math.min(1, Math.abs(vel) / 240);
      const pts = [];
      for (let k = 0; k <= 8; k++) pts.push([hom[0] - dir * (k * (1.05 + viento * 2.4)) * K + (k ? Math.sin(reloj * 6 + k) * 1.2 * K : 0), hom[1] + k * largo / 8 * (1 - viento * .3)]);
      const fin = pts[8], forro = F.blanco ? ['#9aa4cc', '#dfe6ff', '#ffffff'] : ACENTO;
      pieza(g, [...pts, [fin[0] + dir * 10 * K, fin[1] + K], [hom[0] + dir * 5 * K, hom[1] + K]], forro[1]);
      relleno(g, [...pts, ...pts.slice().reverse().map(p => [p[0] + dir * 3 * K, p[1]])], forro[0]);
      for (let k = 2; k < 8; k += 2) trazo(g, pts[k], [pts[k][0] + dir * 4 * K, pts[k][1] + 7 * K], 1, forro[0]);
    }
    // moño alto (sin coleta)
    const moño = H(-2.4, 7.4);
    // cola de la bufanda
    if (F.bufanda) {
      const t = tira(T(.98, -2.6), dir, 10, reloj, vel, .8, 1.5);
      linea(g, t, 7, oscurecer(ACENTO[0], .5)); linea(g, t, 5, ACENTO[1]); linea(g, t, 1, ACENTO[0]);
    }

    /* piernas: hakama ancho con pliegues, tabi blanco y sandalia */
    const pierna = (cad, rod, pie, atras) => {
      const ropa = atras ? HK_ATRAS : HK, piel = atras ? PIEL_ATRAS : PIEL, zori = atras ? [ZORI[0], ZORI[0], ZORI[1]] : ZORI;
      const sd = norm([pie[0] - rod[0], pie[1] - rod[1]]), fd = [sd[1] * dir, -sd[0] * dir];
      const o = [pie[0] - sd[0] * K, pie[1] - sd[1] * K], L = (a, b) => [o[0] + (sd[0] * a + fd[0] * b) * K, o[1] + (sd[1] * a + fd[1] * b) * K];
      miembro(g, mitad(rod, pie, .7), o, [2.4, 2.5], piel, { redondo: 0 });                             // tobillo
      pieza(g, [L(-1.8, -1.6), L(-1.6, 1.4), L(-.8, 2.6), L(-.4, 4.4), L(.3, 4.7), L(.4, -1.9)], piel[1]);   // pie descalzo
      relleno(g, [L(-.4, -1.8), L(.4, -1.9), L(.3, 4.7), L(-.4, 4.4)], piel[0]);
      relleno(g, [L(.4, -2.4), L(1.6, -2.4), L(1.6, 5.4), L(.4, 5.2)], zori[1]);                      // sandalia roja
      relleno(g, [L(1.1, -2.4), L(1.6, -2.4), L(1.6, 5.4), L(1.1, 5.3)], zori[0]);
      trazo(g, L(-1, 2.6), L(.3, 3.3), 2, zori[2]);                                                    // tira
      miembro(g, cad, rod, [9, 10.4, 11.4, 11.8], ropa, { suave: 2, redondo: .1 });
      const pe = miembro(g, rod, mitad(rod, pie, .86), [11.8, 12.2, 12.8, 13.2, 12.8], ropa, { redondo: .05, suave: 2 });
      for (const k of [-.55, -.05, .45]) trazo(g, pe.P(.1, k * .5), pe.P(1, k), 1, ropa[0]);          // pliegues
      trazo(g, pe.P(.05, .85), pe.P(1, .92), 1, ropa[2]);
      trazo(g, pe.P(1, -1), pe.P(1, 1), 1, oscurecer(ropa[0], .8));                                  // dobladillo
      return pe;
    };

    /* brazos: manga ancha de kimono, antebrazo y mano */
    const brazo = (hom, codo, mano, atras, conArma) => {
      const piel = atras ? PIEL_ATRAS : PIEL, ropa = atras ? GI_ATRAS : GI;
      miembro(g, hom, codo, [3.6, 3.8, 3.4, 3], piel);
      const an = miembro(g, codo, mano, [3.2, 3.3, 2.9, 2.5], piel);
      {
        const A = mitad(hom, codo, -.15), B = mitad(codo, mano, .62), e = norm([B[0] - A[0], B[1] - A[1]]), q0 = [-e[1], e[0]], q = q0[1] < 0 ? [-q0[0], -q0[1]] : q0;
        const caida = (1.6 + 3.4 * Math.abs(e[0])) * K;                          // con el brazo extendido la manga cuelga más
        const S = (p, k, y = 0) => [p[0] + q[0] * k * K, p[1] + q[1] * k * K + y];
        const mg = [S(A, -3.4), S(mitad(A, B, .5), -3.8), S(B, -2.8), S(B, 3.2, caida * .5), S(mitad(A, B, .72), 4.4, caida * 1.05), S(mitad(A, B, .3), 4.2, caida * .7), S(A, 3.6, K)];
        pieza(g, mg, ropa[1], 2);
        relleno(g, [S(B, .2, caida * .3), S(B, 2.8, caida * .55), S(mitad(A, B, .6), 3.2, caida), S(mitad(A, B, .2), 3.2, caida * .7), S(mitad(A, B, .35), 1, caida * .45)], ropa[0]);
        trazo(g, S(mitad(A, B, .12), -1.8), S(mitad(A, B, .85), -1.5), 1, ropa[2]);
        trazo(g, S(mitad(A, B, .5), .4, caida * .25), S(mitad(A, B, .45), 2.6, caida * .8), 1, ropa[0]);   // pliegue
        trazo(g, S(B, -2.4), S(B, 2.6, caida * .55), 1, oscurecer(ropa[0], .75));                        // bocamanga
      }
      const d = an.d, n = an.n;
      let punta = mano;
      if (conArma) punta = arma(g, F, mano, d, f, reloj) || mano;
      // mano cerrada: pequeña, con nudillos y pulgar
      const c = [mano[0] + d[0] * K, mano[1] + d[1] * K], Q = (a, b) => [c[0] + (d[0] * a + n[0] * b) * K, c[1] + (d[1] * a + n[1] * b) * K];
      pieza(g, [Q(-1.8, -1.7), Q(1, -2), Q(1.9, -1.1), Q(1.9, 1.2), Q(1, 1.9), Q(-1.8, 1.7)], piel[1]);
      relleno(g, [Q(-1.8, -1.7 * an.s), Q(1.9, -1.1 * an.s), Q(1.9, -.1 * an.s), Q(-1.8, -.3 * an.s)], piel[0]);
      trazo(g, Q(1, -1.2), Q(1, 1.2), 1, piel[0]);
      px(g, Q(1.5, .8 * an.s), piel[2]);
      if (!atras && F.hombrera) {
        const h = mitad(hom, codo, .08), e = norm([codo[0] - hom[0], codo[1] - hom[1]]), q = [-e[1], e[0]], S = (a, b) => [h[0] + (e[0] * a + q[0] * b) * K, h[1] + (e[1] * a + q[1] * b) * K];
        pieza(g, [S(-2.6, -3), S(-3, 0), S(-2.6, 3), S(.4, 3.6), S(2.2, 3.1), S(2.2, -3.1), S(.4, -3.6)], METAL[1]);
        relleno(g, [S(1, -3.3), S(2.2, -3.1), S(2.2, 3.1), S(1, 3.4)], METAL[0]);
        trazo(g, S(-1.9, -1.4), S(-1.9, 1.4), 1, METAL[3]); trazo(g, S(.2, -3), S(.2, 3), 1, METAL[0]);
        px(g, S(-.8, 0), F.blanco ? '#bfe0ff' : ORO[1]);
      }
      return punta;
    };

    pierna(J.cadera, J.rodB, J.pieB, true);
    {
      const hB = mitad(J.rodB, J.pieB, .86), hF = mitad(J.rodF, J.pieF, .86);
      const bajo = mitad(hF, hB, .5), cae = [bajo[0], bajo[1] + 1.4 * K];
      const falda = [T(.06, -5), T(.06, 4.8), [J.rodF[0] + dir * 3 * K, J.rodF[1]], hF, cae, hB, [J.rodB[0] - dir * 3 * K, J.rodB[1]]];
      pieza(g, falda, HK[1], 2);
      relleno(g, [T(.04, -4.6), mitad(J.rodB, hB, .3), hB, mitad(hF, hB, .5), mitad(J.cadera, mitad(hF, hB, .5), .4)], HK[0]);
      trazo(g, mitad(J.cadera, mitad(hF, hB, .5), .25), mitad(hF, hB, .5), 1, oscurecer(HK[0], .8));
    }
    brazo(homB, J.codoB, J.manoB, true, false);

    /* tronco: kimono estrecho y cruzado, camisa interior y pliegues */
    pieza(g, [T(-.02, -4.6), T(.22, -4.9), T(.45, -4.3), T(.7, -4.8), T(.88, -5), T(1, -3.8), T(1.05, -1), T(1.05, 1.8), T(.92, 4), T(.72, 4.3), T(.48, 3.8), T(.26, 4.6), T(.12, 4.9), T(-.02, 4.4)], GI[1], 2);
    relleno(g, suave([T(-.02, -4.4), T(.22, -4.7), T(.45, -4.1), T(.7, -4.6), T(.88, -4.8), T(.98, -3.6), T(.9, -2), T(.6, -2.2), T(.3, -2.6), T(-.02, -2.4)], 2), GI[0]);
    relleno(g, suave([T(.15, -4.5), T(.3, -4.4), T(.3, 4.2), T(.15, 4.6)], 1), GI[0]);   // sombra donde el kimono cae sobre el obi
    relleno(g, [T(.66, 1.6), T(.86, 2.8), T(.8, 3.8), T(.62, 3.4)], GI[2]);
    relleno(g, [T(1.03, -.2), T(1.03, 1.7), T(.8, 2.8)], PIEL[1]);                                    // escote
    relleno(g, [T(.96, .6), T(.96, 1.6), T(.84, 2.2)], PIEL[0]);
    trazo(g, T(1, -.5), T(.6, 3.1), 2, GI[0]);                                                          // solapa
    trazo(g, T(1.02, 1.9), T(.64, 3.4), 1, oscurecer(GI[0], .8));
    trazo(g, T(.45, -1.2), T(.24, 1.6), 1, GI[0]); trazo(g, T(.78, -2.8), T(.56, -.6), 1, GI[0]);     // pliegues
    trazo(g, T(.95, -3.2), T(.7, -3.6), 1, GI[2]);
    if (F.peto) {
      pieza(g, [T(.5, -.8), T(.95, -2), T(.95, 1.6), T(.75, 4.5), T(.5, 4)], METAL[1]);
      relleno(g, [T(.5, -.8), T(.95, -2), T(.95, -.4), T(.5, .6)], METAL[0]);
      trazo(g, T(.86, 2.2), T(.62, 3.6), 1, METAL[3]); trazo(g, T(.72, -.6), T(.72, 4), 1, METAL[0]);
      for (const k of [-.2, 1.6, 3.2]) px(g, T(.58, k), METAL[3]);
    }

    pierna(J.cadera, J.rodF, J.pieF, false);

    // obi (fajín) con lazo y puntas que se mueven
    pieza(g, [T(.05, -4.4), T(.15, -4.2), T(.15, 4.1), T(.05, 4.3)], OBI[1]);
    trazo(g, T(.12, -3.8), T(.12, 3.8), 1, OBI[2]); trazo(g, T(.06, -4), T(.06, 4), 1, OBI[0]);
    if (F.arma && F.arma !== 'baston') {
      const v0 = T(.14, 4.6), v1 = [v0[0] - dir * 24 * K, v0[1] + 9 * K];
      miembro(g, v0, v1, [2.2, 2.2, 2], SAYA, { redondo: .3 });
      trazo(g, mitad(v0, v1, .95), v1, 3, F.blanco ? '#dfe6ff' : SAYA[0]);
      trazo(g, mitad(v0, v1, .02), mitad(v0, v1, .06), 4, F.blanco ? '#dfe6ff' : OBI[1]);
    }

    // cuello y bufanda
    miembro(g, T(.9, .4), H(-.4, -4), [3.2, 3], PIEL, { redondo: .1 });
    if (F.bufanda) {
      const a = T(1.03, -3.6), b = T(1.03, 2.6);
      miembro(g, a, b, [4, 4.4, 4], ACENTO, { redondo: .3 });
      trazo(g, mitad(a, b, .25), mitad(a, b, .75), 1, ACENTO[2]);
    }

    /* cabeza: óvalo natural, nariz recta, labios y mentón suaves */
    const HU = HS, ANG = Math.atan2(AD[1], AD[0]) + (dir < 0 ? Math.PI : 0);
    const elipse = (c, rx, ry, col, rot = 0) => { g.beginPath(); g.ellipse(c[0], c[1], rx * HU, ry * HU, ANG + rot, 0, Math.PI * 2); g.fillStyle = C(col); g.fill(); };
    const curva = (pts, w, col) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.strokeStyle = C(col); g.lineWidth = w * HU; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); };
    const cara = pieza(g, [H(-4.9, 1.6), H(-4.3, 4.8), H(-1.3, 6.6), H(2, 6.4), H(3.9, 4.9), H(4.5, 2.6), H(4.4, 1.3), H(4.8, .1), H(5.25, -.75), H(4.65, -1.15), H(4.55, -1.8), H(4.65, -2.35), H(4.3, -2.8), H(4.1, -3.7), H(3.6, -4.8), H(2.5, -5.6), H(1.1, -5.4), H(-.6, -4.3), H(-2.4, -3), H(-4, -1.2)], PIEL[1], 1);
    relleno(g, suave([H(-.6, -4.3), H(1.1, -5.4), H(2.5, -5.6), H(2.2, -4.7), H(.8, -3.7), H(-.6, -2.4), H(-2.2, -2.8)], 1), PIEL[0]);   // sombra bajo la mandíbula
    g.save(); g.globalAlpha = .35;
    relleno(g, suave([H(1, -.6), H(2.6, -1.2), H(3.1, -3), H(2.2, -4.3), H(1, -3.2)], 2), PIEL[0]);   // mejilla
    relleno(g, suave([H(1.4, 2.4), H(4.1, 2.2), H(4.3, .4), H(1.8, .2)], 1), PIEL[0]);                 // cuenca del ojo
    elipse(H(3.1, -1.5), .9, .45, '#f08a7a');                                                          // rubor
    g.restore();
    curva([H(4.45, 1.2), H(4.85, .1), H(5.15, -.65)], .14, PIEL[2]);                                    // luz en el puente de la nariz
    curva([H(4.95, -.95), H(4.5, -1.05)], .16, PIEL[0]);                                                // aleta de la nariz
    // oreja con su pliegue
    pieza(g, [H(-1.5, 1.2), H(-.2, 1.1), H(.3, .2), H(.1, -1.4), H(-.6, -1.9), H(-1.4, -1.5)], PIEL[1], 2);
    curva([H(-.9, .7), H(-.2, .2), H(-.4, -1.1)], .16, PIEL[0]);

    /* pelo: casco + mechones que caen y se mecen */
    const P = F.pelo, viento = Math.max(-1, Math.min(1, vel / 300)) * dir;
    const mece = (i, k = 1) => Math.sin(reloj * 4 + i * 1.7 + (f.semilla || 0)) * .5 * k;
    const casco = [H(-5.6, 0), H(-5.4, 4), H(-3.5, 6.9), H(0, 8), H(3.2, 7.1), H(4.9, 4.6), H(4, 3.4), H(2.3, 3.8), H(.8, 3), H(-.5, 3.2), H(-1.9, 1.6), H(-2.5, -3), H(-4.6, -3.6)];
    const mechones = [
      [H(-4.4, 1), H(-2.5, -1.6), H(-5.6 - viento, -4 + mece(0, .4))],   // nuca
      [H(-5.4, 3.6), H(-4.8, .2), H(-6.8 - viento, -1 + mece(1, .4))],
      [H(2.4, 6.4), H(5.1, 4.8), H(5.4, .9 + mece(6, .3))],             // flequillo sobre la frente
      [H(.4, 6.4), H(3.2, 6), H(2.2, 1.2 + mece(7, .3))],
      [H(-1.4, 6.6), H(1, 6.8), H(-.2, 2.4 + mece(8, .3))],
      [H(-.7, 3.6), H(1.3, 3.6), H(.5, -2)],                            // mechón delante de la oreja
    ];
    for (const m of mechones) contorno(g, m, bordeDe(P[0]));
    contorno(g, casco, bordeDe(P[0]));
    relleno(g, casco, P[1]);
    for (const m of mechones) relleno(g, m, P[1]);
    for (const [a, b, c] of mechones) {
      relleno(g, [mitad(a, b, .5), b, mitad(b, c, .55)], P[0]);
      trazo(g, mitad(a, b, .3), mitad(mitad(a, b, .3), c, .65), 1, P[2]);                            // veta de brillo
      trazo(g, mitad(a, b, .62), mitad(mitad(a, b, .62), c, .5), 1, oscurecer(P[1], .8));            // veta oscura
    }
    relleno(g, [H(-5.4, 0), H(-4.4, -2.8), H(-2.4, -2.5), H(-2.5, 0)], P[0]);
    trazo(g, H(-2, 6.5), H(1.5, 7.1), 1, P[2]); trazo(g, H(-4.4, 3.4), H(-3.1, 5.5), 1, P[2]); trazo(g, H(-.4, 6.8), H(2.2, 6.6), 1, P[2]);
    relleno(g, [H(.4, 2.9), H(1.3, 3.2), H(.9, .4), H(.5, .6)], P[1]);                                  // patilla
    g.save(); g.globalAlpha = .7;
    for (let i = 0; i < 12; i++) {                                                                      // mechas finas
      const t = i / 11, borde = mitad(H(-5.2, 1), H(4.6, 4.4), t), arriba = H(-1.6 + t * 1.6, 7.9 - Math.abs(t - .45) * 1.4);
      linea(g, [arriba, mitad(arriba, borde, .55), borde], .5, i % 3 === 0 ? P[2] : oscurecer(P[1], .75));
    }
    g.restore();
    circulo(g, moño, Math.round(1.6 * K), bordeDe(F.pelo[0])); circulo(g, moño, Math.round(1.1 * K), F.pelo[1]);
    trazo(g, [moño[0] - dir * K, moño[1] - .6 * K], [moño[0] - dir * 2.2 * K, moño[1] + .6 * K], 2.3, F.blanco ? '#dfe6ff' : OBI[1]);   // lazo naranja
    if (F.peto) px(g, H(2.6, 3.3), ORO[2]);

    // ojo almendrado con iris, pupila y brillo; ceja y boca naturales
    const parpadeo = ((reloj + (f.semilla || 0)) % 3.4) < .12;
    const E = H(2.75, .9), cejaCol = oscurecer(P[0], .8);
    relleno(g, [H(1.7, 2.15), H(3, 2.45), H(4.25, 2.05), H(4.2, 1.8), H(3, 2.1), H(1.75, 1.9)], cejaCol);   // ceja
    if (f.estado === 'ko') { curva([H(2.2, 1.4), H(3.3, .4)], .22, '#2a1a22'); curva([H(2.2, .4), H(3.3, 1.4)], .22, '#2a1a22'); }
    else if (parpadeo || f.estado === 'dano') curva([H(2, .9), H(2.8, .7), H(3.6, .85)], .22, '#2a1a22');
    else {
      relleno(g, suave([H(2, .95), H(2.7, 1.45), H(3.55, 1.2), H(3.6, .75), H(2.8, .45)], 1), '#f6f1ea');   // blanco del ojo
      const iris = H(3.05, .9);
      elipse(iris, .36, .42, F.ojos === '#2a2236' ? '#4a3156' : F.ojos);
      elipse(iris, .2, .24, '#140c16');
      elipse(H(3.2, 1.08), .09, .09, '#ffffff');
      curva([H(1.9, 1), H(2.7, 1.5), H(3.6, 1.25), H(3.75, 1.05)], .2, '#1a1018');                         // párpado y pestaña
      curva([H(2.3, .55), H(3.4, .6)], .08, PIEL[0]);
    }
    const grito = f.estado === 'puno' || f.estado === 'patada' || cargando || f.estado === 'dano' || f.estado === 'victoria';
    if (grito) {
      relleno(g, suave([H(3.6, -2.05), H(4.5, -2.1), H(4.35, -2.95), H(3.75, -2.85)], 1), '#5a1a22');
      curva([H(3.7, -2.15), H(4.4, -2.18)], .14, '#f4ede2');
    } else {
      curva([H(3.55, -2.25), H(4.1, -2.3), H(4.5, -2.2)], .14, '#8a3f3a');                               // labios
      curva([H(3.9, -2.6), H(4.3, -2.62)], .1, PIEL[2]);
    }

    const punta = brazo(homF, J.codoF, J.manoF, false, true);
    flash = false;

    efectos(g, f, J, F, homF, punta);
    if (cargando) {
      // el puño brilla mientras carga el golpe fuerte
      const col = F.aura || ['#ffffff', '#ffe9a8', '#ff9a2e'], pulso = (2 + (Math.sin(reloj * 30) + 1)) * S;
      g.save(); g.globalAlpha = .55; circulo(g, J.manoF, pulso + 3 * S, col[2]); g.restore(); circulo(g, J.manoF, pulso, col[1]);
    }
    chispas(g, J, reloj, F);
    return J;
  }

  // Retrato animado (perfil, etapas, sala de espera): lienzo 144×162 a escala entera
  function retrato(canvas, datos, reloj) {
    const lo = retrato.lo || (retrato.lo = Object.assign(document.createElement('canvas'), { width: 384, height: 432 }));
    const g = lo.getContext('2d'); g.clearRect(0, 0, 384, 432);
    const f = datos.muneco;
    f.x = 96; f.y = 212; f.yBase = 212; f.px = 5; f.forma = datos.forma; f.color = datos.color; f.facing = 1; f.vx = 0;
    if (f.semilla === undefined) f.semilla = Math.random() * 3;
    Stick.animar(f, datos.dt || .016, reloj);
    dibujar(g, f, Stick.articulaciones(f), reloj);
    const c = canvas.getContext('2d'); c.imageSmoothingEnabled = true;
    c.clearRect(0, 0, canvas.width, canvas.height);
    const s = Math.max(1, Math.floor(Math.min(canvas.width / 384, canvas.height / 432)));
    c.drawImage(lo, Math.round((canvas.width - 384 * s) / 2), canvas.height - 432 * s, 384 * s, 432 * s);
  }

  return { FORMAS, forma, dibujar, retrato, ESC, K, S, trazo, circulo, triangulo, relleno, oscurecer };
})();
