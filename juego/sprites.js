/* =====================================================================
   Sprites del samurái (pixel art), 8 etapas: cada etapa tiene su hoja
   (espada corta → larga, armadura samurái, la última toda negra con el
   pelo blanco). El esqueleto de Stick sigue calculando golpes y alcances;
   aquí solo se elige la pose según el estado y se pinta píxel a píxel.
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

  // estado del combate → [animación, fotograma]
  function pose(f) {
    // f.t cuenta frames de lógica (60 por segundo)
    const G = datosGolpe(f), t = f.t || 0;
    if (G) {
      const pre = G.pre, act = G.pre + G.act, post = G.post;
      if (f.estado === 'puno') return ['ATTACK 2', t <= pre * .5 ? 0 : t <= pre ? 1 : t <= pre + G.act * .35 ? 2 : t <= act + post * .4 ? 3 : 2];
      return ['ATTACK 3', t <= pre ? 0 : t <= pre + G.act * .4 ? 1 : t <= act + post * .5 ? 2 : 1];
    }
    switch (f.estado) {
      case 'bloq': return ['SHIELD', (f.choque || 0) > 0 ? 1 : 0];
      case 'bloq_stun': return ['SHIELD', 1];
      case 'agachado': return ['SHIELD', 0];             // provisional (fase 5: pose propia)
      case 'dano': {                                     // golpe al cuerpo o agachado: empieza ya doblado
        const z = f.reaccion && f.reaccion.zona;
        return ['HURT', z === 'alta' ? (t < 7 ? 0 : 1) : 1];
      }
      case 'ko': return ['DEAD', t < 13 ? 0 : t < 33 ? 1 : 2];
      case 'victoria': return ['SHIELD', 0];
      default: return ['ATTACK 2', 0];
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
    // aplastado provisional desde los pies (fase 5 pondrá poses propias)
    const aplasta = f.estado === 'agachado' ? .78 : f.estado === 'salto_ini' || f.estado === 'aterriza' ? .9 : 1;
    if (aplasta !== 1) g.scale(1, aplasta);
    reaccion(g, f, P);
    if (f.estado === 'esp') { g.shadowColor = '#ffb347'; g.shadowBlur = 24 + Math.sin(reloj * 6) * 4; }   // golpe fuerte
    g.drawImage(img, fr.x, fr.y, fr.w, fr.h, Math.round(-fr.ax * P), -fr.h * P, fr.w * P, fr.h * P);
    g.restore();
  }

  return { dibujar, pose, PX, lista };
})();
