"""8 etapas del samurái modificando el sprite (no solo color):
1 espada corta · 2-7 espada larga + armadura samurái que cambia la silueta · 8 todo negro, espada negra y pelo blanco."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
m = json.load(open(SRC))
hx = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)] + [255], np.uint8) if isinstance(c, str) else c
PAL = [hx(c) for c in m['paleta']]

KIMONO = {4: 0, 6: 1, 9: 2, 11: 2, 13: 3}
PELO, PIEL, OBI = [0, 1, 3], [15, 17, 18], [7, 12]
HOJA_IDX = {0, 1, 3, 8, 10, 14, 16, 19, 17, 18, 9, 4, 6}     # colores que aparecen en la hoja
PX, PT, PB = 16, 14, 0                                     # margen: lados, arriba, abajo

# empuñadura (H) y punta (T) de la hoja en cada pose (coordenadas del sprite original)
ESPADA = {
    ('ATTACK 2', 0): ((17, 27.5), (1, 29)),
    ('ATTACK 2', 1): ((30, 27), (0, 24.5)),
    ('ATTACK 2', 2): ((30, 22), (17, 22.5)),
    ('ATTACK 2', 3): ((32, 27), (12, 27.5)),
    ('ATTACK 3', 0): ((42, 27.5), (73, 31.5)),
    ('ATTACK 3', 1): ((64, 30), (94, 30)),
    ('ATTACK 3', 2): ((64, 31.5), (98, 31.5)),
    ('SHIELD', 0): ((27, 28), (62, 31)),
    ('SHIELD', 1): ((30, 30), (56, 36)),
}
AJUSTE = {('ATTACK 2', 3): dict(obi=43, xl=24, xr=40, fx1=44)}

CUERO = dict(r=['#24160f', '#3b2518', '#55351f', '#74492a'], lazo='#9b3030', borde='#8a5c38', linea='#140c08')
HIERRO = dict(r=['#1e2028', '#30343f', '#4a505e', '#6c7384'], lazo='#9b3030', borde='#8b93a6', linea='#0c0d12')
ACERO = dict(r=['#262a33', '#3e4452', '#5d6577', '#8b93a6'], lazo='#a8303a', borde='#c3c9d6', linea='#0e1016')
LACA = dict(r=['#3a0d12', '#5e1720', '#86232b', '#b13c3c'], lazo='#d9a63f', borde='#e8c15a', linea='#1a0508')
ORO = ['#6e4a10', '#c8922c', '#f1cf6a']
NEGRO = ['#0a0a0d', '#121217', '#1b1b22', '#272731']

#            nombre, espada, piezas, material
ETAPAS = [
    ('Aprendiz', .55, set(), None),
    ('Novicio', 1.3, {'do', 'hachimaki'}, CUERO),
    ('Guerrero', 1.3, {'do', 'kusazuri', 'hachimaki'}, CUERO),
    ('Veterano', 1.3, {'do', 'kusazuri', 'sode', 'suneate', 'hachimaki'}, CUERO),
    ('Campeón', 1.3, {'do', 'kusazuri', 'sode', 'suneate', 'kote', 'kabuto'}, HIERRO),
    ('Maestro', 1.3, {'do', 'kusazuri', 'sode', 'suneate', 'kote', 'kabuto', 'shikoro', 'maedate'}, ACERO),
    ('Leyenda', 1.3, {'do', 'kusazuri', 'sode', 'suneate', 'kote', 'kabuto', 'shikoro', 'kuwagata'}, LACA),
    ('Despertar Blanco', 1.3, {'negro', 'pelo'}, None),
]

def indices(fr):
    return np.array([[-1 if c == '.' else ord(c) - 97 for c in fila] for fila in fr['pixeles']])

def marcas(I, clave):
    h, w = I.shape
    aj = AJUSTE.get(clave, {})
    filas = np.isin(I, OBI)[int(h * .5):int(h * .72)].sum(1)
    obi = aj.get('obi', int(filas.argmax()) + int(h * .5))
    cuello = obi - 18
    cinta = np.nonzero(np.isin(I[max(0, obi - 1):obi + 2], OBI).any(0))[0]
    xl, xr = (cinta.min() - 2, cinta.max() + 2) if len(cinta) else (0, w - 1)
    xl, xr = aj.get('xl', xl), aj.get('xr', xr)
    pelo = np.nonzero(np.isin(I[max(0, cuello - 16):cuello - 8], [0, 1]).any(0))[0]
    hx0, hx1 = (pelo.min(), pelo.max()) if len(pelo) else (xl, xr)
    zona = I[max(0, cuello - 9):cuello, hx0:min(w, hx1 + 5)]
    piel = np.argwhere(np.isin(zona, PIEL))
    fx1 = aj.get('fx1', piel[:, 1].max() + hx0 if len(piel) else hx1)
    return dict(obi=obi, cuello=cuello, frente=cuello - 10, fx1=fx1, xl=xl, xr=xr)

class Lienzo:
    def __init__(self, I):
        h, w = I.shape
        self.I = np.full((h + PT + PB, w + 2 * PX), -1); self.I[PT:PT + h, PX:PX + w] = I
        self.h, self.w = self.I.shape
        self.px = np.zeros((self.h, self.w, 4), np.uint8)
        for y, x in zip(*np.nonzero(self.I >= 0)): self.px[y, x] = PAL[self.I[y, x]]
    def pon(self, y, x, c):
        y, x = int(round(y)), int(round(x))
        if 0 <= y < self.h and 0 <= x < self.w: self.px[y, x] = hx(c)
    def borra(self, y, x):
        if 0 <= y < self.h and 0 <= x < self.w: self.px[y, x] = 0; self.I[y, x] = -1
    def pieza(self, masc, color_de, linea):
        """Pinta una pieza (máscara) con su patrón y un contorno oscuro: añade píxeles a la silueta."""
        ys, xs = np.nonzero(masc)
        for y, x in zip(ys, xs):
            borde = any(not (0 <= yy < self.h and 0 <= xx < self.w and masc[yy, xx]) for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)))
            self.pon(y, x, linea if borde else color_de(y, x))

def dist_seg(p, a, b):
    a, b, p = np.array(a, float), np.array(b, float), np.array(p, float)
    d = b - a; t = np.clip(((p - a) @ d) / (d @ d), -1, 3)
    return np.linalg.norm(p - (a + t * d)), ((p - a) @ d) / (d @ d)

def espada(L, clave, factor, negra):
    if clave not in ESPADA: return
    (hxx, hy), (tx, ty) = ESPADA[clave]
    H = (hy + PT, hxx + PX); T = (ty + PT, tx + PX)
    d = np.array(T) - np.array(H); largo = np.linalg.norm(d); u = d / largo; n = np.array([-u[1], u[0]])
    hoja = []                                               # píxeles de la hoja original
    for y in range(L.h):
        for x in range(L.w):
            if L.I[y, x] in HOJA_IDX:
                dd, t = dist_seg((y, x), H, T)
                if dd <= 2.6 and .08 <= t <= 1.08: hoja.append((y, x, t))
    if factor < 1:                                          # espada corta: se borra la punta
        for y, x, t in hoja:
            if t > factor: L.borra(y, x)
        p = np.array(H) + u * largo * factor
        L.pon(p[0], p[1], '#2f2e39')
    if negra:
        for y, x, t in hoja:
            if L.px[y, x, 3] and (t <= factor or factor >= 1):
                lum = int(L.px[y, x, :3].astype(int) @ [30, 59, 11]) // 100
                L.pon(y, x, NEGRO[0] if lum < 60 else NEGRO[3] if lum > 150 else NEGRO[2])
    if factor > 1:                                          # espada larga: se prolonga la hoja
        claro, medio, filo = (NEGRO[3], NEGRO[2], NEGRO[0]) if negra else ('#cfd0d8', '#8c8a95', '#2f2e39')
        extra = largo * (factor - 1)
        for k in np.arange(-1.5, extra + .01, .5):
            c = np.array(T) + u * k
            ancho = 1 if k < extra - 3 else 0
            for o in (-1, 0, 1):
                if ancho == 0 and o: continue
                q = c + n * o
                L.pon(q[0], q[1], filo if o == -1 else claro if o == 0 else medio)
        q = np.array(T) + u * (extra + 1); L.pon(q[0], q[1], filo)

def vestir(L, M, piezas, mat, tumbado=False):
    I, h, w = L.I, L.h, L.w
    o, c, xl, xr, fx1 = M['obi'] + PT, M['cuello'] + PT, M['xl'] + PX, M['xr'] + PX, M['fx1'] + PX
    fr = M['frente'] + PT
    tela = np.vectorize(lambda v: v in KIMONO)(I)
    nivel = np.vectorize(lambda v: KIMONO.get(v, 0))(I)

    if 'negro' in piezas:                                   # ropa negra entera
        for y, x in zip(*np.nonzero(tela)): L.pon(y, x, NEGRO[nivel[y, x]])
        for y, x in zip(*np.nonzero(np.isin(I, [5]))): L.pon(y, x, NEGRO[1])          # vaina
        for y in range(max(0, o - 2), min(h, o + 3)):
            for x in range(max(0, xl - 3), min(w, xr + 4)):
                if I[y, x] in OBI: L.pon(y, x, '#2e2e38')
    if 'pelo' in piezas:
        for y in range(min(h, c)):
            for x in range(w):
                v = I[y, x]
                if v == 2 and y <= fr + 4: L.pon(y, x, '#767d99'); continue
                if v < 0 or v in PIEL or v in (2, 7, 12): continue
                if fr + 5 <= y <= fr + 9 and fx1 - 4 <= x <= fx1: continue
                if y >= c - 4 and v not in PELO: continue
                lum = int(PAL[v][:3].astype(int) @ [30, 59, 11]) // 100
                if lum < 75: L.pon(y, x, {0: '#767d99', 1: '#a9b0c4', 3: '#ccd2df'}.get(v, '#e6e9f1' if lum < 45 else '#f8f9fd'))
    if not mat: return
    R, lazo, borde, linea = mat['r'], mat['lazo'], mat['borde'], mat['linea']

    if 'do' in piezas:                                      # coraza: láminas y peto que sobresale un píxel
        for y in range(c + 2, o):
            fila = [x for x in range(max(0, xl - 2), min(w, xr + 3)) if tela[y, x]]
            for x in fila:
                if (o - y) % 3 == 0: L.pon(y, x, lazo if x % 4 == 1 else R[0])
                else: L.pon(y, x, R[min(3, nivel[y, x] + 1)] if (o - y) % 3 == 2 else R[max(1, nivel[y, x])])
            if fila:
                L.pon(y, fila[-1] + 1, linea); L.pon(y, fila[-1], R[3])
        for x in range(max(0, xl - 1), min(w, xr + 2)):
            if tela[c + 2, x] or tela[c + 3, x]: L.pon(c + 1, x, linea); L.pon(c + 2, x, borde)
    if 'kote' in piezas:                                    # mangas acorazadas unidas al tronco
        manga = np.zeros_like(tela); pila = [(y, x) for y in range(c, o) for x in range(xl, xr + 1) if tela[y, x]]
        for p in pila: manga[p] = True
        while pila:
            y, x = pila.pop()
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if c - 3 <= yy < o and 0 <= xx < w and tela[yy, xx] and not manga[yy, xx]:
                    manga[yy, xx] = True; pila.append((yy, xx))
        for y, x in zip(*np.nonzero(manga)):
            if xl - 2 <= x <= xr + 2: continue
            L.pon(y, x, R[0] if x % 3 == 0 else R[min(3, nivel[y, x] + 1)])
    if tumbado: return

    if 'kusazuri' in piezas:                                # faldón de placas que se abre hacia abajo
        masc = np.zeros((h, w), bool)
        for k, y in enumerate(range(o + 1, min(h, o + 11))):
            masc[y, max(0, xl - 2 - k // 2):min(w, xr + 3 + k // 2)] = True
        def col(y, x):
            if (x - xl) % 5 == 0: return linea
            if (y - o) % 3 == 0: return lazo if x % 4 == 2 else R[0]
            return R[3] if (y - o) % 3 == 1 else R[2]
        L.pieza(masc, col, linea)
    if 'suneate' in piezas:                                 # espinilleras: placas más anchas que la pierna
        masc = np.zeros((h, w), bool)
        for y in range(h - 14, h - 4):
            for x in range(max(0, xl - 16), min(w, xr + 16)):
                if I[y, x] in PIEL: masc[y, max(0, x - 1):x + 2] = True
        L.pieza(masc, lambda y, x: R[3] if x % 3 == 0 else R[2], linea)
    if 'sode' in piezas:                                    # hombreras grandes (trasera y delantera)
        masc = np.zeros((h, w), bool)
        for r in range(11):
            y = c + 1 + r
            if y < h: masc[y, max(0, xl - 7 - r // 3):xl + 2 - r // 3] = True
        for r in range(8):
            y = c + 1 + r
            if y < h: masc[y, max(0, xr - 3 + r // 4):min(w, xr + 3 + r // 4)] = True
        L.pieza(masc, lambda y, x: (lazo if x % 3 == 0 else R[0]) if (y - c) % 3 == 0 else R[3] if (y - c) % 3 == 1 else R[2], linea)
    if 'hachimaki' in piezas:                               # cinta con placa en la frente
        for y in (fr, fr + 1):
            for x in range(max(0, fx1 - 15), min(w, fx1 + 1)):
                if I[y, x] in PELO + PIEL: L.pon(y, x, '#8e2c2c' if x < fx1 - 4 else ('#c3c9d6' if y == fr else '#7d8598'))
        for k in range(5):                                  # cola de la cinta al viento
            L.pon(fr + k // 2, fx1 - 16 - k, '#8e2c2c' if k % 2 == 0 else '#6a1f1f')
    if 'kabuto' in piezas:                                  # casco: cúpula, visera y cubrenuca
        rx, ry = 9, 8
        cx, base = fx1 - 7, fr + 1
        top = base - ry
        for y in range(0, top):                             # el moño que asoma por encima se quita
            for x in range(max(0, cx - rx - 4), min(w, cx + rx + 3)):
                if I[y, x] in (0, 1, 3, 2, 7, 12, 15, 17, 18, 4, 6, 9, 11, 13): L.borra(y, x)
        masc = np.zeros((h, w), bool)
        for y in range(max(0, top), base + 1):
            for x in range(max(0, cx - rx), min(w, cx + rx + 1)):
                if ((x - cx) / rx) ** 2 + ((y - base) / ry) ** 2 <= 1: masc[y, x] = True
        L.pieza(masc, lambda y, x: R[0] if (x - cx) % 3 == 0 else R[3] if x > cx + 3 else R[2], linea)
        masc = np.zeros((h, w), bool)                       # visera
        masc[base:base + 2, max(0, cx - rx - 1):min(w, fx1 + 4)] = True
        L.pieza(masc, lambda y, x: borde, linea)
        if 'shikoro' in piezas:                             # cubrenuca en capas
            masc = np.zeros((h, w), bool)
            for k in range(8):
                y = base + 2 + k
                if y < h: masc[y, max(0, cx - rx - 1 - k // 2):cx - 3] = True
            L.pieza(masc, lambda y, x: (lazo if x % 3 == 0 else R[0]) if (y - base) % 3 == 0 else R[2], linea)
            for y in range(base - 3, base + 3):             # fukigaeshi: solapa vuelta hacia fuera
                L.pon(y, cx - rx - 2, borde); L.pon(y, cx - rx - 3, linea)
        if 'maedate' in piezas:                             # emblema dorado pequeño
            for dy, dx in ((-1, 0), (-2, 0), (-2, -1), (-2, 1), (-3, 0)):
                L.pon(top + dy + 1, fx1 - 4 + dx, ORO[2] if dy == -2 and dx == 0 else ORO[1])
        if 'kuwagata' in piezas:                            # cuernos dorados grandes
            bx = fx1 - 4
            for k in range(9):
                for lado in (-1, 1):
                    x = bx + lado * (1 + k * .55); y = base - 2 - k
                    L.pon(y, x, ORO[2] if k % 3 else ORO[1]); L.pon(y, x + lado, ORO[0])
            for dy, dx in ((0, 0), (0, -1), (0, 1), (-1, 0)):
                L.pon(base - 2 + dy, bx + dx, ORO[2])

def fotograma(fr, etapa, anim, i):
    nombre, factor, piezas, mat = etapa
    I = indices(fr)
    tumbado = anim == 'DEAD' and fr['h'] < 20
    L = Lienzo(np.rot90(I, 1) if tumbado else I)
    if tumbado:                                             # tumbado: se viste girado (solo colores)
        h0, w0 = np.rot90(I, 1).shape
        M = marcas(np.rot90(I, 1), None)
    else:
        M = marcas(I, (anim, i))
    espada(L, (anim, i), factor, 'negro' in piezas)
    vestir(L, M, piezas, mat, tumbado)
    px = np.rot90(L.px, -1) if tumbado else L.px
    ys, xs = np.nonzero(px[:, :, 3])
    return px[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

ORDEN = list(m['animaciones'].keys())
try:
    FUENTE = ImageFont.truetype('consolab.ttf', 56); FT = ImageFont.truetype('consolab.ttf', 40)
except OSError:
    FUENTE = FT = ImageFont.load_default()

comparativa = []
for n_et, etapa in enumerate(ETAPAS, 1):
    fot = {a: [fotograma(fr, etapa, a, i) for i, fr in enumerate(m['animaciones'][a])] for a in ORDEN}
    carpeta = os.path.join(OUT, f'etapa{n_et}')
    os.makedirs(carpeta, exist_ok=True)
    for a in ORDEN:
        for i, img in enumerate(fot[a]):
            Image.fromarray(img).save(os.path.join(carpeta, f"{a.lower().replace(' ', '')}_{i + 1}.png"))
    lienzo = Image.new('RGB', (2048, 1365), (158, 158, 158)); d = ImageDraw.Draw(lienzo)
    RH = 1365 // len(ORDEN)
    for r, a in enumerate(ORDEN):
        d.text((36, r * RH + RH // 2 - 30), a, fill=(20, 20, 24), font=FUENTE)
        x = 340
        for img in fot[a]:
            s = Image.fromarray(img); s = s.resize((s.width * 3, s.height * 3), Image.NEAREST)
            lienzo.paste(s, (x, r * RH + RH - 14 - s.height), s); x += s.width + 30
    lienzo.save(os.path.join(OUT, f'etapa{n_et}-{etapa[0].lower().replace(" ", "-").replace("ó", "o")}.png'))
    comparativa.append((etapa[0], fot['ATTACK 3'][1]))

C = Image.new('RGB', (2048, 1100), (158, 158, 158)); d = ImageDraw.Draw(C)
for k, (nom, a) in enumerate(comparativa):
    col, fila = k % 4, k // 4
    x0, y0 = col * 512, fila * 550
    s = Image.fromarray(a); e = min(4, 500 // s.width); s = s.resize((s.width * e, s.height * e), Image.NEAREST)
    C.paste(s, (x0 + (512 - s.width) // 2, y0 + 470 - s.height), s)
    d.text((x0 + 24, y0 + 480), f'{k + 1}. {nom}', fill=(20, 20, 24), font=FT)
C.save(os.path.join(OUT, 'comparativa-8-etapas.png'))
print('ok')
