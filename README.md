# La garra de los regalos

Juego 3D de máquina de gancho para peques. Se mueve la garra con una palanca, un láser marca dónde va a caer y salen bolas con animales, dinosaurios, coches, peces, barcos y astronautas, además de peluches. Hay 49 regalos en nueve colecciones. Con las piedrecitas que se ganan se gira la rueda de la misma máquina y cae una de las bolas de dentro. Al completar todas las colecciones se consigue el osito de oro, y la garra y la máquina se vuelven doradas.

**Jugar:** https://jlcmes.github.io/juego-garra/

## Qué hay en cada carpeta

| Carpeta | Contenido |
| --- | --- |
| `docs/` | El juego. Es lo que publica GitHub Pages y también lo que va dentro de la app |
| `android/` | La app de Android (`io.github.jlcmes.garra`) |
| `herramientas/` | `fotos.mjs`, que hace las fotos de los regalos y de la tiendecita |
| `play/` | Textos, icono, capturas y pasos para Google Play |

Dentro de `docs/`: `fisica.js` (garra y choques), `premios.js` (catálogo y peluches), `juego.js` (partida, colección y tiendecita), `habitacion.js` (la habitación de los regalos), `encuadre.js` (ajusta la cámara a la pantalla), `maneta.js` (el frontal de la máquina: cajetín, rueda y botón de sacar), `boton.js` (el botón con luz que usan el frontal y la consola), `mando.js` (la consola: palanca y botón de la garra) y `sonido.js` (música, efectos y voz). No hay que compilar nada: se edita y se sube.

## Probar en el ordenador

```
cd docs
python3 -m http.server
```

Y abrir http://localhost:8000

## Añadir un regalo

1. Convierte el modelo `.glb` a un archivo `docs/modelos/nombre.json` con la forma `{"glb": "<el archivo en base64>"}`.
2. Añade una línea en `LISTA`, dentro de `docs/premios.js`.
3. Vuelve a hacer las fotos con `node herramientas/fotos.mjs` (dentro explica qué instalar). También hace falta si cambias algo de la tiendecita.

Los clips de animación que reconoce son `quieto`, `andar`, `correr`, `saltar` y `saluda`.

## Ajustar la maneta, los dorados y el tesoro

- **Precio de cada bola:** `PRECIO_BOLA`, en `docs/juego.js`.
- **Qué bola sale:** `elegirBola`, en `docs/juego.js`. Es al azar entre las bolas que hay abajo en la urna, y las que faltan en la colección tienen el doble de probabilidad.
- **Dorados:** `PARA_DORADO`, en `docs/juego.js`, es cuántos iguales hacen falta. `dorar`, en `docs/premios.js`, saca el color de oro de cualquier material.
- **Tesoro:** `TESORO`, en `docs/premios.js`, es el osito de oro; `darTesoro`, en `docs/juego.js`, lo entrega y pone la garra y la máquina de oro.

## La habitación

Se entra desde «Mi colección». Cada colección tiene su balda (`BALDAS`, en `docs/juego.js`) y los regalos son fotos quietas. Al tocar uno se carga su modelo, baja a la alfombra, juega `SEGUNDOS` (en `docs/habitacion.js`) y vuelve. Solo hay un regalo en 3D a la vez, y si no se mueve nada no se dibuja.

## Que vaya fluido en móviles modestos

- **Bolas:** son opacas y `crearMonton` (`docs/premios.js`) las dibuja todas de una vez. Lo que llevan dentro es solo un nombre.
- **Modelos:** `cargarModelo` los descarga al ir a abrir una bola. En el láser, la colección y la tiendecita se usan las fotos de `docs/fotos/`.
- **Peluches:** los que hay sueltos en la máquina usan una versión ligera (`LIGERO`); la completa solo se ve al enseñarlos.
- **Calidad:** `NIVELES`, en `docs/juego.js`. Si va a tirones, el juego baja solo la nitidez, el pelo y, en el último nivel, las sombras. Recuerda el nivel una semana.

## La app de Android

Cada vez que cambia el juego, la acción «App de Android» la compila y la prueba en un emulador. El resultado se descarga desde la pestaña Actions. Los pasos para publicarla están en [`play/PASOS.md`](play/PASOS.md).

Créditos y licencias: [`LICENCIAS.md`](LICENCIAS.md).
