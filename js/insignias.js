/* Insignias: por categoría de retos, por hitos y por combates.
   Se calculan a partir del perfil (flags, victorias, torneos), así que no hay
   que guardarlas aparte. Iconos en pixel art de 12×12 dibujados aquí mismo. */
const Insignias = (() => {
  // categoría de cada reto (sacada de las tarjetas de la web)
  const CATEGORIA = {
    't4c-01': 'cripto', 't4c-07': 'cripto', 't4c-13': 'cripto', 'rap-02': 'cripto', 'rap-03': 'cripto',
    't4c-02': 'reversing', 't4c-18': 'reversing', 'rap-04': 'reversing',
    't4c-04': 'forense', 't4c-16': 'forense', 't4c-17': 'forense', 'rap-01': 'forense',
    't4c-08': 'osint', 't4c-10': 'radio',
  };
  const de = cat => Object.keys(CATEGORIA).filter(k => CATEGORIA[k] === cat);
  const T4C = Object.keys(CATEGORIA).filter(k => k.startsWith('t4c-')), RAP = Object.keys(CATEGORIA).filter(k => k.startsWith('rap-'));
  const tiene = (p, ids, n) => ids.filter(i => p.flags.includes(i)).length >= (n ?? ids.length);

  // . vacío · a color · b claro · c oscuro · w blanco
  const ICONOS = {
    llave:  ['....bbb.....', '...b...b....', '...b...b....', '....bbb.....', '.....a......', '.....a......', '.....aa.....', '.....a......', '.....aaa....', '.....a......', '............', '............'],
    chip:   ['..a.a.a.a...', '.cccccccc...', 'acbbbbbbca..', '.cb....bc...', 'acb.ww.bca..', '.cb.ww.bc...', 'acb....bca..', '.cbbbbbbc...', '.cccccccc...', '..a.a.a.a...', '............', '............'],
    lupa:   ['...cccc.....', '..cbbbbc....', '.cbw...bc...', '.cb....bc...', '.cb....bc...', '..cbbbbc....', '...cccca....', '.......aa...', '........aa..', '.........aa.', '............', '............'],
    ojo:    ['............', '...cccccc...', '..c......c..', '.c..aaaa..c.', 'c..aawwaa..c', 'c..aawwaa..c', '.c..aaaa..c.', '..c......c..', '...cccccc...', '............', '............', '............'],
    onda:   ['.....a......', '....aaa.....', '..b.....b...', '.b..ccc..b..', 'b..c...c..b.', 'b..c.a.c..b.', 'b..c...c..b.', '.b..ccc..b..', '..b.....b...', '.....a......', '....aaa.....', '............'],
    gota:   ['.....a......', '....aaa.....', '....aaa.....', '...aabaa....', '..aabbaaa...', '..aabaaaa...', '..aaaaaac...', '...aaaacc...', '....cccc....', '............', '............', '............'],
    estrella: ['.....a......', '.....a......', '....aba.....', 'aaaaabaaaaa.', '.aaabbbaaa..', '..aabbbaa...', '..aaa.aaa...', '.aaa...aaa..', '.aa.....aa..', '............', '............', '............'],
    puno:   ['..aaaaaa....', '.abbbbbba...', '.abwbwbwba..', '.abbbbbbba..', '.aaaaaaaba..', '.acccccaba..', '..accccaa...', '..acccca....', '..aaaaaa....', '............', '............', '............'],
    copa:   ['.aaaaaaaaa..', '.abbbbbbba..', 'aaabbbbbaaa.', 'a.abbbbba.a.', '.aabbbbbaa..', '...abbba....', '....aba.....', '....aaa.....', '...aaaaa....', '..accccca...', '..aaaaaaa...', '............'],
    llama:  ['.....a......', '....aa......', '....aba.....', '...abba..a..', '..abbbba.a..', '..abbwbbaa..', '.abbwwwbba..', '.abbwwwbba..', '..abbbbba...', '...aaaaa....', '............', '............'],
    rayo:   ['......aaa...', '.....aba....', '....aba.....', '...abaaaa...', '..abbbbba...', '.....aba....', '....aba.....', '...aba......', '..aa........', '.a..........', '............', '............'],
    red:    ['.a.......a..', 'aba.....aba.', '.a.c...c.a..', '...c...c....', '....cac.....', '....aba.....', '....cac.....', '...c...c....', '.a.c...c.a..', 'aba.....aba.', '.a.......a..', '............'],
  };

  const LISTA = [
    // retos
    { id: 'primera', nombre: 'Primera sangre', txt: 'Tu primera flag', icono: 'gota', color: '#ff2e43', grupo: 'Retos', ok: p => p.flags.length >= 1 },
    { id: 'cripto', nombre: 'Criptógrafo', txt: 'Una flag de criptografía', icono: 'llave', color: '#ffd23d', grupo: 'Retos', ok: p => tiene(p, de('cripto'), 1) },
    { id: 'cripto-max', nombre: 'Maestro del cifrado', txt: 'Todas las de criptografía', icono: 'llave', color: '#ff8a3d', grupo: 'Retos', ok: p => tiene(p, de('cripto')) },
    { id: 'reversing', nombre: 'Desensamblador', txt: 'Una flag de reversing', icono: 'chip', color: '#5fd39a', grupo: 'Retos', ok: p => tiene(p, de('reversing'), 1) },
    { id: 'reversing-max', nombre: 'Rompebinarios', txt: 'Todas las de reversing', icono: 'chip', color: '#22e07a', grupo: 'Retos', ok: p => tiene(p, de('reversing')) },
    { id: 'forense', nombre: 'Forense', txt: 'Una flag de forense', icono: 'lupa', color: '#2fd6ff', grupo: 'Retos', ok: p => tiene(p, de('forense'), 1) },
    { id: 'forense-max', nombre: 'Detective', txt: 'Todas las de forense', icono: 'lupa', color: '#2f8cff', grupo: 'Retos', ok: p => tiene(p, de('forense')) },
    { id: 'osint', nombre: 'Rastreador', txt: 'La flag de OSINT', icono: 'ojo', color: '#b07cff', grupo: 'Retos', ok: p => tiene(p, de('osint')) },
    { id: 'radio', nombre: 'Radioescucha', txt: 'La flag de radio (SDR)', icono: 'onda', color: '#ff7ad9', grupo: 'Retos', ok: p => tiene(p, de('radio')) },
    { id: 'rap', nombre: 'Barra completa', txt: 'Todos los retos RAP', icono: 'estrella', color: '#22e07a', grupo: 'Retos', ok: p => tiene(p, RAP) },
    { id: 't4c', nombre: 'Estrecho despejado', txt: 'Todas las flags de Talent4Cyber', icono: 'estrella', color: '#ff2e43', grupo: 'Retos', ok: p => tiene(p, T4C) },
    // combate
    { id: 'victoria', nombre: 'Primer K.O.', txt: 'Gana tu primera pelea', icono: 'puno', color: '#ffd23d', grupo: 'Combate', ok: p => p.victorias >= 1 },
    { id: 'veterano', nombre: 'Veterano', txt: 'Gana 10 peleas', icono: 'puno', color: '#ff8a3d', grupo: 'Combate', ok: p => p.victorias >= 10 },
    { id: 'campeon', nombre: 'Campeón del torneo', txt: 'Gana un torneo', icono: 'copa', color: '#ffd23d', grupo: 'Combate', ok: p => p.torneos >= 1 },
    { id: 'tricampeon', nombre: 'Leyenda del torneo', txt: 'Gana 3 torneos', icono: 'copa', color: '#e6ecf8', grupo: 'Combate', ok: p => p.torneos >= 3 },
    { id: 'online', nombre: 'Rival de carne y hueso', txt: 'Gana a otra persona online', icono: 'red', color: '#2fd6ff', grupo: 'Combate', ok: p => p.victorias_online >= 1 },
    // etapas del luchador
    { id: 'novicio', nombre: 'Primera arma', txt: 'Llega a Novicio (bastón)', icono: 'rayo', color: '#c89a5a', grupo: 'Luchador', ok: p => p.puntos >= 100 },
    { id: 'campeon-etapa', nombre: 'Filo dorado', txt: 'Llega a Campeón (katana)', icono: 'llama', color: '#ffd84a', grupo: 'Luchador', ok: p => p.puntos >= 600 },
    { id: 'blanco', nombre: 'Despertar Blanco', txt: 'La última etapa: pelo blanco', icono: 'llama', color: '#f4f6ff', grupo: 'Luchador', ok: p => p.puntos >= 1200 },
  ];

  const cache = {};
  const aclarar = (h, k) => { const n = parseInt(h.slice(1), 16); const m = v => Math.min(255, Math.round(v + (255 - v) * k)); return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`; };
  const oscuro = (h, k) => { const n = parseInt(h.slice(1), 16); return `rgb(${(n >> 16) * k | 0},${((n >> 8) & 255) * k | 0},${(n & 255) * k | 0})`; };
  function icono(ins, apagada) {
    const k = ins.id + (apagada ? '-off' : '');
    if (cache[k]) return cache[k];
    const c = document.createElement('canvas'); c.width = c.height = 12; const g = c.getContext('2d');
    const col = apagada ? '#5a4a50' : ins.color;
    const pal = { a: col, b: apagada ? '#7a6a70' : aclarar(col, .45), c: apagada ? '#2a2026' : oscuro(col, .45), w: apagada ? '#9a8a90' : '#ffffff' };
    ICONOS[ins.icono].forEach((fila, y) => [...fila].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
    return (cache[k] = c.toDataURL());
  }
  const de_perfil = p => LISTA.map(i => ({ ...i, conseguida: !!(p && i.ok(p)) }));
  return { LISTA, CATEGORIA, icono, calcular: de_perfil };
})();
