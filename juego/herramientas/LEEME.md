# Generador de las hojas del samurái

Regenera `juego/img/samurai-etapa1..8.png` y `juego/sprites-samurai.js` a partir del
mapa de bits original (`samurai-mapa-de-bits.json`):

```
cd juego/herramientas
python generar.py samurai-mapa-de-bits.json etapas2.py ..
```

- `etapas2.py`: las 8 etapas (espada corta/larga, armaduras, etapa negra con pelo blanco).
- `generar.py`: añade las animaciones derivadas (IDLE, WALK, CROUCH, CROUCH BLOCK, JUMP,
  HURT LOW, VICTORY) y calcula la caja de golpe de cada fotograma (lo que el sprite dibuja
  por delante del cuerpo: hoja, arco del tajo y líneas de velocidad).

Necesita Python 3 con `numpy` y `Pillow`. Después de regenerar, sube el número `?v=` en
`juego/index.html`, `juego/ajustes.js` y `juego/sprites.js` para que los navegadores no usen la versión vieja.
