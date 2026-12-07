/* =====================================================================
   Escenario en pixel art (320×160) que se construye al empezar la pelea:
   el cielo se pinta por franjas, las montañas y las mesetas suben del
   suelo y las baldosas caen una a una. Tres ambientes al azar.
   ===================================================================== */
const Escenario = (() => {
  const W = 320, H = 160, SUELO = 137;
  const AMBIENTES = {
    yermo:  { nombre: 'Yermo de las mesetas', cielo: ['#3f8fd8', '#72b8ea', '#b5dcf0', '#f3e4b2'], astro: { tipo: 'sol', c: '#fff4c4', x: 248, y: 34, r: 11 },
              lejos: '#8fa7c8', meseta: ['#c9844a', '#a5653a', '#e2a466', '#7d4a2c'], suelo: ['#b07a46', '#8e5e34', '#c98f55', '#6d4526'], hierba: '#7da34a', nube: '#ffffff' },
    ocaso:  { nombre: 'Cañón del ocaso', cielo: ['#2a1846', '#6a2b5c', '#c8504a', '#f6a04a'], astro: { tipo: 'sol', c: '#ffd27a', x: 70, y: 96, r: 16 },
              lejos: '#5a2d4e', meseta: ['#8e3b32', '#6a2a2a', '#b6553e', '#4a1c22'], suelo: ['#7a3a2c', '#5e2a22', '#9a4c36', '#40201c'], hierba: '#a0623a', nube: '#ffb0a0' },
    noche:  { nombre: 'Llanura nocturna', cielo: ['#070b1e', '#0e1838', '#1a2a55', '#2a3d6e'], astro: { tipo: 'luna', c: '#eef2ff', x: 236, y: 30, r: 9 },
              lejos: '#1c2748', meseta: ['#3a4566', '#2a3350', '#56628a', '#1c2238'], suelo: ['#2e3550', '#232842', '#3c4466', '#171b30'], hierba: '#3a6a5a', nube: '#8090c0', estrellas: true },
  };

  // generador pseudoaleatorio con semilla (mismo escenario para los dos jugadores online)
  function azar(semilla) { let s = semilla >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  function crear(clave, semilla) {
    const A = AMBIENTES[clave] || AMBIENTES.yermo, R = azar(semilla || 7);
    const capa = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };

    // cielo con franjas tramadas
    const cielo = capa(), gc = cielo.getContext('2d');
    for (let y = 0; y < SUELO; y++) {
      const t = y / SUELO * (A.cielo.length - 1), i = Math.min(A.cielo.length - 2, Math.floor(t)), f = t - i;
      for (let x = 0; x < W; x++) {
        const umbral = ((x & 1) + ((y & 1) << 1)) / 4;             // trama 2×2
        gc.fillStyle = f > umbral + .125 ? A.cielo[i + 1] : A.cielo[i];
        gc.fillRect(x, y, 1, 1);
      }
    }
    if (A.estrellas) { for (let k = 0; k < 70; k++) { gc.fillStyle = R() < .2 ? '#ffffff' : '#9fb0e0'; gc.fillRect(R() * W | 0, R() * 90 | 0, 1, 1); } }
    const s = A.astro; gc.fillStyle = s.c;
    for (let y = -s.r; y <= s.r; y++) { const w = Math.floor(Math.sqrt(s.r * s.r - y * y)); gc.fillRect(s.x - w, s.y + y, w * 2 + 1, 1); }
    if (s.tipo === 'luna') { gc.fillStyle = '#c8d0ea'; gc.fillRect(s.x - 3, s.y - 2, 3, 2); gc.fillRect(s.x + 2, s.y + 3, 2, 2); }
    else { gc.globalAlpha = .25; for (let y = -s.r - 4; y <= s.r + 4; y++) { const w = Math.floor(Math.sqrt(Math.max(0, (s.r + 4) ** 2 - y * y))); gc.fillRect(s.x - w, s.y + y, w * 2 + 1, 1); } gc.globalAlpha = 1; }

    // montañas lejanas (silueta)
    const lejos = capa(), gl = lejos.getContext('2d'); gl.fillStyle = A.lejos;
    let h = 30 + R() * 10;
    for (let x = 0; x < W; x++) { h += (R() - .5) * 3; h = Math.max(14, Math.min(44, h)); gl.fillRect(x, SUELO - h, 1, h); }

    // mesetas: columnas de roca con la cima plana
    const mesetas = [];
    const sitios = [[18, 34, 62], [72, 22, 40], [236, 30, 70], [292, 26, 46], [150, 16, 28]];
    for (const [x0, ancho, alto] of sitios) {
      const c = capa(), g = c.getContext('2d'), [base, sombra, luz, osc] = A.meseta;
      const top = SUELO - alto;
      for (let y = top; y < SUELO; y++) {
        const ens = Math.floor((y - top) / 9);                 // se ensancha por escalones
        const l = x0 - ens - (y > SUELO - 6 ? 3 : 0), r = x0 + ancho + ens + (y > SUELO - 6 ? 3 : 0);
        g.fillStyle = base; g.fillRect(l, y, r - l, 1);
        g.fillStyle = sombra; g.fillRect(r - Math.max(3, (r - l) * .35 | 0), y, Math.max(3, (r - l) * .35 | 0), 1);
        g.fillStyle = luz; g.fillRect(l, y, 2, 1);
        if ((y - top) % 9 === 0) { g.fillStyle = osc; g.fillRect(l, y, r - l, 1); }
      }
      g.fillStyle = luz; g.fillRect(x0, top, ancho, 2);
      g.fillStyle = A.hierba; g.fillRect(x0 + 2, top - 1, ancho - 4, 1);
      for (let k = 0; k < 6; k++) { g.fillStyle = osc; g.fillRect(x0 + 2 + R() * (ancho - 4) | 0, top + 4 + R() * (alto - 8) | 0, 1, 2 + R() * 3 | 0); }
      mesetas.push({ c, alto, retraso: R() * .35 });
    }

    // suelo en baldosas de 8×8 que caen por columnas
    const baldosas = [];
    for (let cx = 0; cx < W; cx += 8) {
      const c = document.createElement('canvas'); c.width = 8; c.height = H - SUELO; const g = c.getContext('2d');
      const [base, sombra, luz, osc] = A.suelo;
      g.fillStyle = base; g.fillRect(0, 0, 8, H - SUELO);
      for (let y = 0; y < H - SUELO; y++) for (let x = 0; x < 8; x++) {
        const r = R();
        if (r < .08) { g.fillStyle = sombra; g.fillRect(x, y, 1, 1); } else if (r < .12) { g.fillStyle = luz; g.fillRect(x, y, 1, 1); }
      }
      g.fillStyle = osc; g.fillRect(7, 0, 1, H - SUELO); for (let y = 8; y < H - SUELO; y += 8) g.fillRect(0, y, 8, 1);
      g.fillStyle = A.hierba; g.fillRect(0, 0, 8, 2);
      g.fillStyle = luz; g.fillRect(R() * 7 | 0, 1, 1, 1);
      baldosas.push({ c, x: cx, retraso: .9 + (Math.abs(cx - W / 2) / W) * .6 + R() * .1 });
    }
    // rocas sueltas y nubes
    const rocas = Array.from({ length: 7 }, () => ({ x: R() * W | 0, w: 3 + R() * 6 | 0, h: 2 + R() * 3 | 0 }));
    const nubes = Array.from({ length: 4 }, () => ({ x: R() * W, y: 10 + R() * 40, w: 18 + R() * 26, v: 2 + R() * 4 }));

    const DUR = 2.3;
    function facil(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); }
    function rebote(t) { t = Math.max(0, Math.min(1, t)); const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; }

    // t: segundos desde que empezó la construcción
    function dibujar(g, t, reloj) {
      g.fillStyle = '#05030a'; g.fillRect(0, 0, W, H);
      // 1) cielo por franjas de arriba abajo
      const filas = Math.floor(facil(t / .55) * SUELO);
      if (filas > 0) g.drawImage(cielo, 0, 0, W, filas, 0, 0, W, filas);
      // nubes
      g.fillStyle = A.nube; g.globalAlpha = A.estrellas ? .25 : .8 * facil((t - .4) / .5);
      for (const n of nubes) {
        const x = ((n.x + reloj * n.v) % (W + 60)) - 30;
        g.fillRect(x | 0, n.y | 0, n.w | 0, 3); g.fillRect((x + 4) | 0, (n.y - 2) | 0, (n.w * .6) | 0, 2); g.fillRect((x + n.w * .3) | 0, (n.y - 4) | 0, (n.w * .3) | 0, 2);
      }
      g.globalAlpha = 1;
      // 2) montañas suben
      const ml = (1 - facil((t - .3) / .7)) * 50;
      g.drawImage(lejos, 0, ml | 0);
      // 3) mesetas suben una a una con polvo
      for (const m of mesetas) {
        const k = facil((t - .55 - m.retraso) / .6), off = (1 - k) * (m.alto + 4);
        g.save(); g.beginPath(); g.rect(0, 0, W, SUELO); g.clip();
        g.drawImage(m.c, 0, off | 0); g.restore();
      }
      // 4) baldosas caen y rebotan
      for (const b of baldosas) {
        const k = (t - b.retraso) / .45; if (k <= 0) continue;
        const y = SUELO - (1 - rebote(k)) * (SUELO + 30);
        g.drawImage(b.c, b.x, y | 0);
      }
      if (t > 1.7) { g.fillStyle = A.suelo[3]; for (const r of rocas) { g.fillRect(r.x, SUELO + 6, r.w, r.h); g.fillStyle = A.suelo[2]; g.fillRect(r.x, SUELO + 6, r.w, 1); g.fillStyle = A.suelo[3]; } }
      // 5) destello final
      if (t > DUR - .25 && t < DUR + .3) { g.fillStyle = '#ffffff'; g.globalAlpha = Math.max(0, 1 - Math.abs(t - DUR) / .3) * .55; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    }
    return { dibujar, DUR, nombre: A.nombre, SUELO };
  }

  const claves = Object.keys(AMBIENTES);
  return { crear, claves, W, H, SUELO };
})();
