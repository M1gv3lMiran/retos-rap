/* =====================================================================
   Sonido de impacto sintetizado (Web Audio, sin archivos).
   Cada golpe tiene tres capas:
   - «pop»: un chasquido de ruido muy corto con ataque instantáneo (lo que
     hace que se sienta seco),
   - «golpe»: un tono grave que cae de frecuencia (el cuerpo del impacto),
   - «cola»: ruido filtrado que se apaga despacio (más larga cuanto más fuerte).
   El bloqueo suena distinto: chasquido agudo y un «ting» metálico, sin cuerpo.
   ===================================================================== */
const Sonido = (() => {
  let ctx = null, ruido = null;

  // el navegador solo deja sonar tras una interacción: se llama al pulsar teclas
  function iniciar() {
    if (!AJUSTES.SONIDO) return null;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = ruido.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
    return ctx;
  }

  // envolvente: sube en `ataque` s y cae exponencialmente hasta `fin` s
  function env(param, t, pico, ataque, fin) {
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(pico, t + ataque);
    param.exponentialRampToValueAtTime(0.0001, t + fin);
  }
  function capaRuido(t, filtro, f0, f1, pico, dur, salida) {
    const s = ctx.createBufferSource(); s.buffer = ruido; s.playbackRate.value = .8 + Math.random() * .4;
    const fl = ctx.createBiquadFilter(); fl.type = filtro; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g.gain, t, pico, .002, dur);
    s.connect(fl).connect(g).connect(salida); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
  }
  function capaTono(t, tipo, f0, f1, pico, dur, salida) {
    const o = ctx.createOscillator(); o.type = tipo;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g.gain, t, pico, .003, dur);
    o.connect(g).connect(salida); o.start(t); o.stop(t + dur + .05);
  }

  // fuerza: 1 ligero, 2 medio, 3 fuerte
  function golpe(fuerza, bloqueado) {
    if (!iniciar()) return;
    const t = ctx.currentTime + .005, k = Math.max(1, Math.min(3, fuerza || 1));
    const salida = ctx.createGain(); salida.gain.value = AJUSTES.VOLUMEN; salida.connect(ctx.destination);
    if (bloqueado) {
      capaRuido(t, 'highpass', 3000, 1800, .6, .04, salida);                 // chasquido
      capaTono(t, 'triangle', 1400 + 200 * k, 1100, .18, .09 + .03 * k, salida);   // «ting»
      return;
    }
    capaRuido(t, 'bandpass', 2400, 900, .9, .025 + .01 * k, salida);         // pop
    capaTono(t, 'sine', 150 + 45 * k, 42, .9, .07 + .04 * k, salida);        // cuerpo grave
    capaRuido(t + .01, 'lowpass', 1800, 220, .25 + .1 * k, .1 + .13 * k, salida);   // cola
  }

  return { iniciar, golpe };
})();
