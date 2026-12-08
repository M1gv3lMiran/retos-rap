/* =====================================================================
   Sprites del samurái (pixel art), 8 etapas: cada etapa tiene su hoja
   (espada corta → larga, armadura samurái, la última toda negra con el
   pelo blanco). Los golpes y alcances los decide el motor con cajas;
   aquí solo se elige la pose según el estado y su frame, y se pinta.
   El kimono toma el color de cada luchador (menos en la etapa negra).
   ===================================================================== */
const Sprites = (() => {
  const D = SPRITES_SAMURAI;
  const PX = 4;                                   // píxeles de lienzo (lo2) por píxel de sprite
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const lum = c => .3 * c[0] + .59 * c[1] + .11 * c[2];
  const KIMONO = D.kimono.map(hex);
  const LREF = lum(hex('#383b57'));

  // carga de las hojas
  const hojas = D.etapas.map(e => {
    const img = new Image();
    img.src = e.src;
    return img;
  });
  const lista = i => hojas[i] && hojas[i].complete && hojas[i].naturalWidth > 0;

  // hoja de una etapa con el kimono teñido (y su versión blanca para el destello)
  const cache = new Map();
  function hoja(etapa, color, blanco) {
    const clave = etapa + (D.etapas[etapa].negro ? '' : color) + (blanco ? 'b' : '');
    let c = cache.get(clave);
    if (c) return c;
    const img = hojas[etapa];
    c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const datos = g.getImageData(0, 0, c.width, c.height), d = datos.data;
    const base = hex(color || '#2b3f86'), tenir = !D.etapas[etapa].negro;
    for (let o = 0; o < d.length; o += 4) {
      if (!d[o + 3]) continue;
      if (blanco) { d[o] = d[o + 1] = d[o + 2] = 255; continue; }
      if (!tenir) continue;
      for (const k of KIMONO) {
        if (d[o] === k[0] && d[o + 1] === k[1] && d[o + 2] === k[2]) {
          const f = lum(k) / LREF * .78;
          d[o] = Math.min(255, base[0] * f); d[o + 1] = Math.min(255, base[1] * f); d[o + 2] = Math.min(255, base[2] * f);
          break;
        }
      }
    }
    g.putImageData(datos, 0, 0);
    cache.set(clave, c);
    return c;
  }

  /* ===== Animación dirigida por el frame del estado =====
     La pose sale SOLO de (estado, f.t): no hay mezcla entre poses, así que
     cada cambio de estado se ve en el mismo frame en que ocurre (transición
     instantánea) y la animación nunca va por detrás de la lógica.

     Golpes: cada fase (arranque / activos / recuperación) se reparte entre
     los fotogramas de su lista. Sin intermedios: de la anticipación se salta
     directamente al impacto. Ese salto es el hueco grande y por eso ahí van los
     SMEAR: ATTACK 2 #2 y ATTACK 3 #1 (líneas de velocidad) en los primeros
     frames activos, y ATTACK 2 #3 y ATTACK 3 #2 (arco de la hoja) en los
     últimos. En la recuperación se vuelve a la guardia sin pasos intermedios. */
  const ANIM_GOLPES = {
    puno:   { hoja: 'ATTACK 2', pre: [1],    act: [2, 3], post: [3, 1, 1, 0] },
    patada: { hoja: 'ATTACK 3', pre: [0],    act: [1, 2], post: [2, 0, 0] },
    esp:    { hoja: 'ATTACK 3', pre: [0],    act: [1, 1, 2], post: [2, 0, 0] },
  };
  // fotograma de una lista repartida a partes iguales en n frames (t de 1 a n)
  const reparto = (lista, t, n) => lista[Math.min(lista.length - 1, Math.floor((Math.max(1, t) - 1) / Math.max(1, n) * lista.length))];

  // estado del combate → [animación, fotograma]
  function pose(f) {
    const G = datosGolpe(f), t = f.t || 0;                   // f.t: frames de lógica en este estado
    if (G) {
      const A = ANIM_GOLPES[f.estado];
      if (t <= G.pre) return [A.hoja, reparto(A.pre, t, G.pre)];
      if (t <= G.pre + G.act) return [A.hoja, reparto(A.act, t - G.pre, G.act)];
      return [A.hoja, reparto(A.post, t - G.pre - G.act, G.post)];
    }
    switch (f.estado) {
      case 'bloq': return ['SHIELD', (f.choque || 0) > 0 ? 1 : 0];
      case 'bloq_stun': return ['SHIELD', 1];             // pose de choque con su arco
      case 'agachado': case 'salto_ini': case 'aterriza': return ['SHIELD', 0];   // postura baja
      case 'dano': {                                     // golpe a la cabeza: primero echado atrás; al cuerpo: doblado
        const z = f.reaccion && f.reaccion.zona;
        return ['HURT', z === 'alta' ? (t < 7 ? 0 : 1) : 1];
      }
      case 'ko': return ['DEAD', t < 13 ? 0 : t < 33 || !f.enSuelo ? 1 : 2];   // no se tumba hasta tocar el suelo
      case 'victoria': return ['SHIELD', 0];
      default: return ['ATTACK 2', 0];
    }
  }

  /* Arcos de movimiento: estiramiento, giro y desplazamiento que siguen la
     trayectoria (se aplican desde los pies; +x = hacia donde mira). */
  function arco(g, f, P) {
    const vx = (f.vx || 0) * (f.facing || 1), vy = f.vy || 0;
    switch (f.estado) {
      case 'agachado': g.scale(1.04, .86); break;
      case 'salto_ini': { const k = Math.min(1, (f.t || 0) / 4); g.scale(1 + .08 * k, 1 - .16 * k); break; }   // carga el salto
      case 'aterriza': { const k = Math.max(0, 1 - (f.t || 0) / 4); g.scale(1 + .1 * k, 1 - .2 * k); break; }  // amortigua la caída
      case 'salto': {
        // estirado al subir rápido, recogido en el vértice, inclinado hacia donde avanza
        const s = Math.max(-1, Math.min(1, -vy / 13));
        g.rotate(vx * .025 + (vy > 0 ? .06 : 0));
        g.scale(1 - .06 * Math.abs(s), 1 + .1 * Math.abs(s) - (Math.abs(s) < .3 ? .05 : 0));
        break;
      }
      case 'ko': if (!f.enSuelo) g.rotate(-.35 - Math.max(-.3, Math.min(.5, vy * .04))); break;   // sale volando de espaldas
      default: {
        const G = datosGolpe(f);
        if (!G) break;
        const t = f.t || 0, a = t - G.pre;
        // arranque: se recoge un poco atrás; activos: se lanza adelante bajando (arco); recuperación: vuelve
        if (t <= G.pre) g.translate(-1.5 * P * t / G.pre, 0);
        else if (a <= G.act) { const k = a / G.act; g.translate(3 * P * Math.sin(k * Math.PI * .5), P * Math.sin(k * Math.PI) * .8); }
        else g.translate(3 * P * Math.max(0, 1 - (a - G.act) / G.post), 0);
      }
    }
  }

  /* Reacción al daño según la zona y la fuerza del golpe (f.reaccion lo pone el motor):
     - alta  (cabeza): la cabeza va hacia atrás → el cuerpo gira hacia atrás desde los pies
     - media (cuerpo): se dobla hacia delante y retrocede
     - baja  (agachado): se aplasta
     Máxima en los primeros frames (y durante todo el hitstop) y vuelve en el resto del hitstun.
     Se dibuja girando el lienzo desde los pies; +x es «hacia donde mira». */
  function reaccion(g, f, P) {
    if (f.estado !== 'dano' || !f.reaccion) return;
    const { zona, k } = f.reaccion, dur = Math.max(4, (f.aturde || 16) * .85);
    const p = f.t <= 2 ? 1 : Math.max(0, 1 - (f.t - 2) / dur), e = p * p * (3 - 2 * p) * k;   // suavizado
    if (zona === 'alta') { g.translate(-3 * P * e, 0); g.rotate(-.26 * e); }
    else if (zona === 'media') { g.translate(-4 * P * e, 0); g.rotate(.14 * e); g.scale(1, 1 - .07 * e); }
    else { g.translate(-2 * P * e, 0); g.scale(1 + .04 * e, 1 - .16 * e); }
  }

  function dibujar(g, f, reloj, F, ESC) {
    const etapa = Math.min(D.etapas.length - 1, f.forma || 0);
    if (!lista(etapa)) return;
    const [nombre, i] = pose(f), fr = D.etapas[etapa].anim[nombre][i], P = f.px || PX;
    const blanco = (f.flash || 0) > 0 && f.estado !== 'bloq' && f.estado !== 'bloq_stun';
    const img = hoja(etapa, f.color, blanco);
    const ox = f.x * ESC, base = (f.yBase || f.y) * ESC;
    let oy = f.y * ESC;
    if (f.estado === 'adelante' || f.estado === 'atras') oy -= (Math.sin(reloj * 26) > 0 ? 1 : 0) * P;          // paso
    else if (f.estado === 'quieto' && Math.sin(reloj * 3) > .3) oy += P * .5;       // respiración

    // sombra en el suelo
    const tumbado = nombre === 'DEAD' && i === 2;
    const alt = Math.max(0, base - oy), sw = Math.max(16, (tumbado ? 70 : 44) - alt * .08) * ESC / 2 * 1.4;
    g.beginPath(); g.ellipse(ox, base + 2, sw, 5, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,.3)'; g.fill();

    g.save();
    g.imageSmoothingEnabled = false;
    g.translate(Math.round(ox), Math.round(oy));
    if (f.facing < 0) g.scale(-1, 1);
    arco(g, f, P);
    reaccion(g, f, P);
    const pinta = () => g.drawImage(img, fr.x, fr.y, fr.w, fr.h, Math.round(-fr.ax * P), -fr.h * P, fr.w * P, fr.h * P);
    // golpe fuerte en plena embestida: dos imágenes residuales detrás marcan la trayectoria
    if (f.estado === 'esp' && Math.abs(f.vx || 0) > 4) {
      for (const [d, a] of [[2.6, .16], [1.3, .3]]) { g.save(); g.globalAlpha = a; g.translate(-Math.abs(f.vx) * d * ESC, 0); pinta(); g.restore(); }
    }
    if (f.estado === 'esp') { g.shadowColor = '#ffb347'; g.shadowBlur = 24 + Math.sin(reloj * 6) * 4; }   // golpe fuerte
    pinta();
    g.restore();
  }

  return { dibujar, pose, PX, lista };
})();
