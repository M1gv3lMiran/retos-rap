/* =====================================================================
   Sprites del samurái (pixel art). Sustituyen al dibujo vectorial:
   el esqueleto de Stick sigue calculando golpes y alcances, aquí solo
   se elige la pose según el estado y se pinta píxel a píxel.
   - El kimono toma el color de cada luchador (cambio de paleta).
   - Etapas: hoja de energía/luz y aura en las últimas, pelo blanco al final.
   ===================================================================== */
const Sprites = (() => {
  const D = SPRITES_SAMURAI;
  const PX = 4;                                   // píxeles de lienzo (lo2) por píxel de sprite
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const lum = c => .3 * c[0] + .59 * c[1] + .11 * c[2];
  const PAL = D.paleta.map(hex);
  const KIMONO = [4, 6, 9, 11, 13], HOJA = [8, 10, 14, 16, 19], PELO = [0, 1, 3];
  const LREF = lum(PAL[11]);

  // índices de paleta por fotograma y punto de apoyo (centro de los pies)
  const FR = {};
  for (const [nombre, lista] of Object.entries(D.anim)) {
    FR[nombre] = lista.map((fr, i) => {
      const ind = fr.p.map(fila => [...fila].map(ch => ch === '.' ? -1 : ch.charCodeAt(0) - 97));
      let sx = 0, n = 0;
      for (const y of [fr.h - 1, fr.h - 2]) ind[y].forEach((v, x) => { if (v >= 0) { sx += x; n++; } });
      const tumbado = nombre === 'DEAD' && i === lista.length - 1;
      return { w: fr.w, h: fr.h, ind, ax: tumbado ? fr.w * .5 : sx / Math.max(1, n), tumbado };
    });
  }

  function paleta(color, F) {
    const base = hex(color || '#2b3f86');
    const P = PAL.map(c => c.slice());
    for (const i of KIMONO) { const k = lum(PAL[i]) / LREF; P[i] = base.map(v => Math.min(255, Math.round(v * k * .78))); }
    if (F.aura) {
      const a = hex(F.aura[1]), b = hex(F.aura[0]);
      for (const i of HOJA) { const k = lum(PAL[i]) / 255; P[i] = a.map((v, j) => Math.round(v + (b[j] - v) * k)); }
    }
    return P;
  }

  const cache = new Map();
  function lienzo(nombre, i, color, forma, F, blanco) {
    const clave = nombre + i + color + forma + (blanco ? 'b' : '');
    let c = cache.get(clave);
    if (c) return c;
    const fr = FR[nombre][i], P = paleta(color, F);
    const pelo = F.blanco ? F.pelo.map(hex) : null;
    c = Object.assign(document.createElement('canvas'), { width: fr.w, height: fr.h });
    const g = c.getContext('2d'), img = g.createImageData(fr.w, fr.h), d = img.data;
    for (let y = 0; y < fr.h; y++) for (let x = 0; x < fr.w; x++) {
      const v = fr.ind[y][x]; if (v < 0) continue;
      let rgb = P[v];
      if (pelo && PELO.includes(v) && (fr.tumbado ? x > fr.w * .7 : y < fr.h * .34)) rgb = pelo[v === 0 ? 0 : 1];
      if (blanco) rgb = [255, 255, 255];
      const o = (y * fr.w + x) * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    cache.set(clave, c);
    return c;
  }

  // estado del combate → [animación, fotograma]
  function pose(f) {
    const G = Stick.GOLPES[f.estado], t = f.t || 0, sf = f.sf || 1;
    if (G) {
      const pre = G.pre * sf, act = (G.pre + G.act) * sf, post = G.post * sf;
      if (f.estado === 'puno') return ['ATTACK 2', t < pre * .5 ? 0 : t < pre ? 1 : t < pre + G.act * sf * .35 ? 2 : t < act + post * .4 ? 3 : 2];
      return ['ATTACK 3', t < pre ? 0 : t < pre + G.act * sf * .4 ? 1 : t < act + post * .5 ? 2 : 1];
    }
    switch (f.estado) {
      case 'bloq': return ['SHIELD', (f.choque || 0) > 0 ? 1 : 0];
      case 'dano': return ['HURT', t < .12 ? 0 : 1];
      case 'ko': return ['DEAD', t < .22 ? 0 : t < .55 ? 1 : 2];
      case 'victoria': return ['SHIELD', 0];
      default: return ['ATTACK 2', 0];
    }
  }

  function dibujar(g, f, reloj, F, ESC) {
    const [nombre, i] = pose(f), fr = FR[nombre][i], PX = f.px || Sprites.PX;
    const blanco = (f.flash || 0) > 0 && f.estado !== 'bloq';
    const img = lienzo(nombre, i, f.color, f.forma || 0, F, blanco);
    const ox = f.x * ESC, base = (f.yBase || f.y) * ESC;
    let oy = f.y * ESC;
    if (f.estado === 'andar') oy -= (Math.sin(reloj * 26) > 0 ? 1 : 0) * PX;         // paso
    else if (f.estado === 'quieto' && Math.sin(reloj * 3) > .3) oy += PX * .5;      // respiración

    // sombra en el suelo
    const alt = Math.max(0, base - oy), sw = Math.max(16, (fr.tumbado ? 70 : 44) - alt * .08) * ESC / 2 * 1.4;
    g.beginPath(); g.ellipse(ox, base + 2, sw, 5, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,.3)'; g.fill();

    g.save();
    g.imageSmoothingEnabled = false;
    g.translate(Math.round(ox), Math.round(oy));
    if (f.facing < 0) g.scale(-1, 1);
    const fuerte = f.estado === 'esp';
    if (F.aura || fuerte) {                                                         // aura de las últimas etapas / golpe fuerte
      const col = F.aura ? F.aura[1] : '#ffb347';
      g.shadowColor = col; g.shadowBlur = (fuerte ? 26 : 14) + Math.sin(reloj * 6) * 4;
    }
    g.drawImage(img, Math.round(-fr.ax * PX), -fr.h * PX, fr.w * PX, fr.h * PX);
    if (F.aura || fuerte) { g.shadowBlur = 0; }
    g.restore();

    if (F.chispas) {                                                                // chispas blancas de la última etapa
      g.save(); g.fillStyle = '#ffffff';
      for (let k = 0; k < 10; k++) {
        const fase = (reloj * .5 + k * .131) % 1;
        g.globalAlpha = 1 - fase;
        g.fillRect(Math.round(ox + Math.sin(k * 7.3 + reloj * .8) * 90), Math.round(oy - 20 - fase * 260), PX, (k % 4 ? 1 : 2) * PX);
      }
      g.restore();
    }
  }

  return { dibujar, pose, PX };
})();
