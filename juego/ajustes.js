/* =====================================================================
   Ajustes del combate: todos los valores que se pueden tocar, juntos.
   La lógica va a 60 ticks por segundo fijos y TODO se cuenta en frames
   (1 frame = 1/60 s). Distancias en píxeles del mundo (960×480).
   ===================================================================== */
const AJUSTES = {
  /* --- bucle --- */
  TICKS_POR_SEGUNDO: 60,
  MAX_TICKS_POR_FRAME: 5,        // si el navegador se atasca, como mucho se ponen al día 5 ticks por dibujo
  MAX_FRAME_S: .25,              // un frame de pantalla nunca cuenta más de 0,25 s (evita la «espiral de la muerte»)

  /* --- escenario --- */
  ANCHO: 960, ALTO: 480, SUELO: 410,
  BORDE: 40,                     // distancia mínima a las paredes
  SEPARACION: 46,                // distancia mínima entre los dos luchadores (caja de empuje)
  SEPARACION_RED: 34,

  /* --- movimiento (px por frame) --- */
  GRAVEDAD: .64,                 // px/frame²
  SALTO_VY: -13,
  VEL_BASE: 3.83,                // velocidad andando con 0 en velocidad
  VEL_POR_PUNTO: .33,            // + por cada punto de velocidad
  FACTOR_ATRAS: .8,              // andar hacia atrás es más lento
  CONTROL_AIRE: .08,             // cuánto se corrige la velocidad en el aire cada frame
  ROZAMIENTO: .86,               // se multiplica cada frame al frenar en el suelo (golpeado, atacando…)

  /* --- golpes, estados y cajas de daño: en golpes.json (se cargan al abrir la página) --- */
  GOLPES: {}, ESTADOS: {}, CUERPO: {},
  ALCANCE_MIN: 44,               // solo para la caja de respaldo (si un fotograma no trae caja de golpe)
  PX_SPRITE: 2,                  // px del mundo por píxel de sprite (las cajas de golpe salen del sprite)
  GOLPE_ALTO_MIN: 10,            // una estocada muy fina se engorda hasta este alto (px del mundo)
  IA_DISTANCIA: 100,             // la CPU ataca si está a menos de esto (sus espadas llegan más lejos)
  REDUCCION_VELOCIDAD: .035,     // cada punto de velocidad acorta los golpes un 3,5 %

  /* --- recibir golpes --- */
  HITSTOP_BLOQUEO: .6,           // al bloquear, el hitstop del golpe se multiplica por esto
  DESTELLO: 5,                   // frames del destello blanco
  CHOQUE_BLOQUEO: 12,            // frames que se ve la pose de choque al bloquear
  DANO_BLOQUEADO: .18,           // fracción del daño que pasa al bloquear
  EMPUJE_BLOQUEADO: .45,
  VARIACION_DANO: .1,            // ±10 % de daño (con la semilla del combate)
  KO_VX: 6.3, KO_VY: -7, LANZA_VY: -6,             // salida despedido
  CAMARA_LENTA_KO: .25,          // velocidad del tiempo justo tras el K.O. (vuelve a 1 poco a poco)

  /* --- impacto (fase 4) --- */
  TEMBLOR_PANTALLA: true,        // temblor de pantalla en golpes fuertes (false para quitarlo)
  TEMBLOR_PX: 9,                 // intensidad del temblor (px de pantalla)
  VIBRA_GOLPEADO: 3,             // px que vibra el golpeado mientras dura el hitstop
  CHISPAS: [0, 10, 18, 34],      // nº de chispas por fuerza (1 ligero, 2 medio, 3 fuerte)
  REACCION: [0, .55, .8, 1.25],  // cuánto se exagera la reacción de daño por fuerza
  SONIDO: true, VOLUMEN: .5,

  /* --- combate --- */
  DURACION_RONDA: 99,            // segundos de reloj (se cuentan en frames)
  PAUSA_INICIO: 1.1,             // segundos de «VS / ¡PELEA!» tras construir el escenario

  /* --- entrada --- */
  HISTORIAL: 32,                 // frames que guarda el buffer circular de cada luchador
  BUFFER_BOTON: 4,               // frames que vale una pulsación de botón (sin contar hitstop)
  // movimientos de palanca, en numpad relativo a donde mira (6 = adelante)
  MOVIMIENTOS: {
    esp: { secuencia: [2, 3, 6], saltables: [3], ventana: 10, botones: ['puno', 'patada'] },   // ↓↘→ + J/K (con la barra llena)
  },

  /* --- red --- */
  ENVIO_CADA: 3,                 // ticks entre envíos de estado al rival
};

/* Generador pseudoaleatorio con semilla (mulberry32): mismo número de
   semilla y mismas entradas → mismo combate. Solo para la lógica; los
   efectos visuales pueden usar Math.random. */
function crearAzar(semilla) {
  let s = semilla >>> 0;
  const azar = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  azar.entre = (a, b) => a + azar() * (b - a);
  return azar;
}

/* Carga golpes.json y lo vuelca en AJUSTES (los mismos objetos, para que
   quien ya los tenga referenciados vea los datos). AJUSTES.listo es la
   promesa que hay que esperar antes de empezar un combate. */
AJUSTES.listo = fetch(new URL('golpes.json?v=7', document.currentScript.src))
  .then(r => { if (!r.ok) throw new Error('golpes.json: ' + r.status); return r.json(); })
  .then(d => {
    const limpio = o => Object.fromEntries(Object.entries(o).filter(([k]) => k[0] !== '_'));
    Object.assign(AJUSTES.GOLPES, limpio(d.golpes));
    Object.assign(AJUSTES.ESTADOS, limpio(d.estados));
    Object.assign(AJUSTES.CUERPO, limpio(d.cuerpo));
  });

/* Frames enteros de un golpe para un luchador: la velocidad los acorta,
   pero nunca baja de 1 frame por fase. */
function framesGolpe(nombre, sf) {
  const G = AJUSTES.GOLPES[nombre];
  if (!G) return null;
  const r = v => Math.max(1, Math.round(v * (sf || 1)));
  const pre = r(G.pre), act = r(G.act), post = r(G.post);
  return Object.assign({}, G, { pre, act, post, total: pre + act + post });
}
// frame data del golpe en curso de f (o null si no está atacando)
function datosGolpe(f) {
  if (!AJUSTES.GOLPES[f.estado]) return null;
  return (f.fd && f.fd[f.estado]) || framesGolpe(f.estado, f.sf);
}
