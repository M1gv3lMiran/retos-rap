"""Genera las hojas de la Arena (8 etapas) con las animaciones originales MÁS
animaciones nuevas derivadas píxel a píxel de las originales:
  IDLE (respira), WALK (paso), CROUCH (agacharse), CROUCH BLOCK, JUMP
  (despegue, vértice, caída), HURT LOW (golpeado agachado), VICTORY.
Además calcula, para cada fotograma, la caja de golpe: todo lo que el sprite
dibuja por delante del cuerpo (hoja, arco del tajo, líneas de velocidad).

Uso: python generar.py samurai-mapa-de-bits.json etapas2.py ../../repo/juego
"""
import json, os, sys
import numpy as np
from PIL import Image

SRC, ETAPAS_PY, JUEGO = sys.argv[1], sys.argv[2], sys.argv[3]
codigo = open(ETAPAS_PY, encoding='utf8').read().split('ORDEN = ')[0]
sys.argv = ['x', SRC, os.path.join(os.path.dirname(os.path.abspath(ETAPAS_PY)), 'tmp_etapas')]
exec(codigo)                     # trae m, ESPADA, AJUSTE, ETAPAS, marcas, Lienzo, espada, vestir, PX, PT…

# ---------------------------------------------------------------- utilidades
class Pose:
    """Mapa de índices + puntos de referencia que siguen a cada transformación."""
    def __init__(self, I, M, sable, oy=0):
        self.I = I.copy(); self.M = dict(M); self.sable = sable; self.oy = oy
    def copia(self): return Pose(self.I, self.M, self.sable, self.oy)
    # mueve todos los puntos (y, x) con f
    def _mapa(self, f):
        M = self.M
        M['obi'] = f(M['obi'], 0)[0]
        for k in ('xl', 'xr', 'fx1'): M[k] = f(M['obi'], M[k])[1]
        if self.sable:
            (hx_, hy), (tx, ty) = self.sable
            hy, hx_ = f(hy, hx_); ty, tx = f(ty, tx)
            self.sable = ((hx_, hy), (tx, ty))
    def margen(self, n):
        h, w = self.I.shape; J = np.full((h, w + 2 * n), -1); J[:, n:n + w] = self.I; self.I = J
        self._mapa(lambda y, x: (y, x + n)); return self
    def quitar_filas(self, y0, y1):                  # borra filas [y0, y1): lo de debajo sube
        n = y1 - y0; self.I = np.delete(self.I, range(y0, y1), 0)
        self._mapa(lambda y, x: (y - n if y >= y1 else min(y, y0), x)); return self
    def repetir_fila(self, y, n):                    # duplica la fila y n veces: lo de debajo baja
        self.I = np.insert(self.I, [y + 1] * n, self.I[y], 0)
        self._mapa(lambda yy, x: (yy + n if yy > y else yy, x)); return self
    def respirar(self, n):                           # el tronco baja n px (se comprime sobre el obi)
        o = self.M['obi']
        for k in range(n):
            self.I = np.delete(self.I, o - 4 - 3 * k, 0)
            self.I = np.insert(self.I, 0, -1, 0)
        self._mapa(lambda y, x: (y + n if y < o - 4 else y, x)); return self
    def piernas(self, atras, delante, desde=2, cx=None):
        """Abre o cierra las piernas: la mitad de atrás se desplaza `atras` px y la de delante
        `delante` px en los pies, creciendo desde el obi (cizalla)."""
        h, w = self.I.shape; o = self.M['obi'] + desde
        cx = cx if cx is not None else (self.M['xl'] + self.M['xr']) // 2
        J = self.I.copy(); J[o:, :] = -1
        for y in range(o, h):
            t = (y - o) / max(1, h - 1 - o)
            for lado, d in ((0, atras), (1, delante)):
                s = int(round(d * t))
                xs = range(0, cx) if lado == 0 else range(cx, w)
                for x in xs:
                    v = self.I[y, x]
                    if v >= 0 and 0 <= x + s < w and (J[y, x + s] < 0 or lado == 1): J[y, x + s] = v
        self.I = J; return self
    def desplazar_bajo(self, y0, dx):                # mueve en horizontal todo lo que está por debajo de y0
        h, w = self.I.shape; J = self.I.copy(); J[y0:, :] = -1
        for y in range(y0, h):
            for x in range(w):
                if self.I[y, x] >= 0 and 0 <= x + dx < w: J[y, x + dx] = self.I[y, x]
        self.I = J; return self

def indices(fr): return np.array([[-1 if c == '.' else ord(c) - 97 for c in fila] for fila in fr['pixeles']])
def base(anim, i):
    fr = m['animaciones'][anim][i]; I = indices(fr)
    return Pose(I, marcas(I, (anim, i)), ESPADA.get((anim, i))).margen(6)

# ---------------------------------------------------------------- poses nuevas
A0, S0, S1, H1, T0 = base('ATTACK 2', 0), base('SHIELD', 0), base('SHIELD', 1), base('HURT', 1), base('ATTACK 3', 0)
def agachar(p, n, abre=2):
    q = p.copia(); o = q.M['obi']; q.quitar_filas(o + 4, o + 4 + n); return q.piernas(-abre, abre)
def paso(p, k, arriba):
    q = p.copia().piernas(-k, k)
    if arriba: q.repetir_fila(q.M['obi'] + 10, arriba)          # el cuerpo sube: la pierna se estira
    return q
def salto(p, n, dx, oy):
    q = p.copia(); h = q.I.shape[0]
    if n > 0: q.quitar_filas(h - 10 - n, h - 10)                 # recoge las piernas (fuera las espinillas)
    if dx: q.desplazar_bajo(q.I.shape[0] - 14, dx)              # los pies se van hacia atrás/delante
    q.oy = oy; return q

NUEVAS = {
    'IDLE': [A0.copia(), A0.copia().respirar(1), A0.copia().respirar(2), A0.copia().respirar(1)],
    'WALK': [paso(A0, 3, 0), paso(A0, 2, 0), paso(A0, 0, 1), paso(A0, -1, 1), paso(A0, 0, 1), paso(A0, 2, 0)],
    'CROUCH': [agachar(A0, 7, 1), agachar(A0, 14, 2)],
    'CROUCH BLOCK': [agachar(S0, 10, 2), agachar(S1, 10, 2)],
    'JUMP': [salto(A0, 9, -2, 9), salto(A0, 15, -1, 15), salto(paso(A0, 2, 2), 0, 1, -2)],
    'HURT LOW': [agachar(H1, 12, 1)],
    'VICTORY': [T0.copia(), T0.copia().respirar(1)],
}
for a, poses in NUEVAS.items():
    for i, p in enumerate(poses):
        AJUSTE[(a, i)] = {k: int(round(p.M[k])) for k in ('obi', 'xl', 'xr', 'fx1')}
        if p.sable: ESPADA[(a, i)] = p.sable

def a_fr(p):
    return {'pixeles': [''.join('.' if v < 0 else chr(97 + v) for v in fila) for fila in p.I], 'h': p.I.shape[0], 'w': p.I.shape[1]}

ANIMS = {a: [{'fr': fr, 'oy': 0} for fr in frs] for a, frs in m['animaciones'].items()}
for a, poses in NUEVAS.items(): ANIMS[a] = [{'fr': a_fr(p), 'oy': p.oy} for p in poses]

# ---------------------------------------------------------------- render + cajas
def render(fr, etapa, anim, i):
    """Como fotograma() de etapas2, pero devuelve también el recorte y la caja de golpe."""
    nombre, factor, piezas, mat = etapa
    I = indices(fr)
    tumbado = anim == 'DEAD' and fr['h'] < 20
    L = Lienzo(np.rot90(I, 1) if tumbado else I)
    M = marcas(np.rot90(I, 1), None) if tumbado else marcas(I, (anim, i))
    espada(L, (anim, i), factor, 'negro' in piezas)
    vestir(L, M, piezas, mat, tumbado)
    px = np.rot90(L.px, -1) if tumbado else L.px
    ys, xs = np.nonzero(px[:, :, 3]); y0, x0 = ys.min(), xs.min()
    img = px[y0:ys.max() + 1, x0:xs.max() + 1]
    golpe = None
    if not tumbado:
        frente = M['xr'] + PX + 3                       # borde delantero del cuerpo (en el lienzo)
        al = px[:, :, 3] > 0
        al[:, :frente] = False
        al[:PT + M['cuello'] + 1, :PX + M['fx1'] + 4] = False   # la cabeza (cara y pelo, también el blanco) no cuenta
        # fuera de la franja brazo-tronco (del cuello al obi) solo cuentan los píxeles que en el mapa
        # ORIGINAL son claros y grises (hoja y arco del tajo): ni pelo (aunque luego sea blanco), ni hakama, ni pies
        orig = np.zeros(L.I.shape + (3,), int); v = L.I >= 0
        orig[v] = np.array([PAL[k][:3] for k in L.I[v]], int)
        claro = ((orig @ np.array([30, 59, 11])) // 100 > 175) & (orig.max(2) - orig.min(2) < 40)
        if L.px.shape[:2] == claro.shape:
            al[:PT + M['cuello'], :] &= claro[:PT + M['cuello'], :]
            al[PT + M['obi'] + 1:, :] &= claro[PT + M['obi'] + 1:, :]
        gy, gx = np.nonzero(al)
        if len(gx) >= 4:
            golpe = [int(gx.min() - x0), int(gx.max() + 1 - x0), int(gy.min() - y0), int(gy.max() + 1 - y0)]
    return img, golpe

os.makedirs(os.path.join(JUEGO, 'img'), exist_ok=True)
meta = {'kimono': [m['paleta'][i] for i in sorted(KIMONO)], 'etapas': []}
ORDEN = list(ANIMS.keys())
for n, etapa in enumerate(ETAPAS):
    filas, info = [], {}
    for a in ORDEN:
        filas.append([render(e['fr'], etapa, a, i) + (e['oy'],) for i, e in enumerate(ANIMS[a])]); info[a] = []
    W = max(sum(f[0].shape[1] + 2 for f in fila) for fila in filas)
    H = sum(max(f[0].shape[0] for f in fila) + 2 for fila in filas)
    hoja = np.zeros((H, W, 4), np.uint8); y = 0
    for a, fila in zip(ORDEN, filas):
        x = 0
        for img, golpe, oy in fila:
            h, w = img.shape[:2]; hoja[y:y + h, x:x + w] = img
            al = img[:, :, 3] > 0
            tumbado = a == 'DEAD' and h < 20
            xs_ = [xx for yy in (h - 1, h - 2) for xx in np.nonzero(al[yy])[0]]
            ax = w / 2 if tumbado or not xs_ else float(np.mean(xs_))
            d = {'x': x, 'y': y, 'w': w, 'h': h, 'ax': round(ax, 1)}
            if oy: d['oy'] = oy
            # caja de golpe relativa a los pies: x desde el apoyo (+ = delante), y hacia arriba desde el suelo
            if golpe: d['golpe'] = [round(golpe[0] - ax, 1), round(golpe[1] - ax, 1), h - golpe[3], h - golpe[2]]
            info[a].append(d); x += w + 2
        y += max(f[0].shape[0] for f in fila) + 2
    Image.fromarray(hoja).save(os.path.join(JUEGO, 'img', f'samurai-etapa{n + 1}.png'), optimize=True)
    meta['etapas'].append({'src': f'img/samurai-etapa{n + 1}.png', 'negro': 'negro' in etapa[2], 'anim': info})
with open(os.path.join(JUEGO, 'sprites-samurai.js'), 'w', encoding='utf8') as fh:
    fh.write('/* Samurái pixel art: 8 etapas (hojas en img/). Por fotograma: recorte, apoyo de los pies (ax),\n'
             '   desplazamiento vertical (oy) y caja de golpe [x0, x1, y0, y1] en px de sprite desde los pies. */\n')
    fh.write('const SPRITES_SAMURAI = ' + json.dumps(meta, separators=(',', ':'), ensure_ascii=False) + ';\n')
print('ok', ORDEN)
