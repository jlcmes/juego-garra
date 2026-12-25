# La garra de los regalos

Juego 3D de máquina de gancho para peques. Se mueve la garra con una palanca, un láser marca dónde va a caer y salen bolas con animales, dinosaurios, coches, peces, barcos y astronautas, además de peluches. Hay 49 regalos en nueve colecciones.

**Jugar:** https://jlcmes.github.io/juego-garra/

## Qué hay en cada carpeta

| Carpeta | Contenido |
| --- | --- |
| `docs/` | El juego. Es lo que publica GitHub Pages y también lo que va dentro de la app |
| `android/` | La app de Android (`io.github.jlcmes.garra`) |
| `play/` | Textos, icono, capturas y pasos para Google Play |

Dentro de `docs/`: `fisica.js` (garra y choques), `premios.js` (catálogo y peluches), `juego.js` (partida, colección y tiendecita), `mando.js` (palanca y botón) y `sonido.js` (música, efectos y voz). No hay que compilar nada: se edita y se sube.

## Probar en el ordenador

```
cd docs
python3 -m http.server
```

Y abrir http://localhost:8000

## Añadir un regalo

1. Convierte el modelo `.glb` a un archivo `docs/modelos/nombre.json` con la forma `{"glb": "<el archivo en base64>"}`.
2. Añade una línea en `LISTA`, dentro de `docs/premios.js`.

Los clips de animación que reconoce son `quieto`, `andar`, `correr`, `saltar` y `saluda`.

## La app de Android

Cada vez que cambia el juego, la acción «App de Android» la compila y la prueba en un emulador. El resultado se descarga desde la pestaña Actions. Los pasos para publicarla están en [`play/PASOS.md`](play/PASOS.md).

Créditos y licencias: [`LICENCIAS.md`](LICENCIAS.md).
