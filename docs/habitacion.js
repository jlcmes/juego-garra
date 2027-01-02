// La habitación de los regalos: todos los conseguidos en sus baldas, quietos. Al tocar uno, baja a la alfombra y cobra vida.
// En las baldas solo hay fotos, juntas en una única textura: una llamada a la gráfica para todas. En 3D solo está el regalo que se
// ha tocado, y mientras no se mueve nada la habitación ni siquiera se vuelve a dibujar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ajustar } from './encuadre.js';

const PARED = -3, ALFOMBRA = 3, TALLA = 1.5;         // z de la pared, radio de la alfombra (en el centro) y aumento del regalo que juega
const BALDA = { ancho: 8, alto: 1.5, primera: 2.2 }; // medidas de cada balda y altura de la más baja
const CELDA = 160, POR_FILA = 8;                      // cada foto dentro de la textura, en píxeles
const SEGUNDOS = 12, VIAJE = .55;                     // lo que juega un regalo antes de volver, y lo que tarda en bajar o subir

/**
 * @param {object} o
 * @param {THREE.Texture} o.entorno  reflejos, los mismos que en la garra
 * @param {Function} o.dibujo        (ancho, alto, pintar) => textura
 * @param {string[][]} o.baldas      ids de cada balda, de arriba abajo: cada regalo tiene siempre el mismo sitio
 * @param {Function} o.crear         (id, padre) => promesa de una figura que sabe moverse
 * @param {Function} o.mover         (figura, segundos, dt) => la anima
 * @param {Function} o.quitar        (figura) => la retira
 * @param {Function} o.alTocar       (id) => suena al elegirlo
 * @param {Function} o.alSalir       (id) => ya está fuera: para decir su nombre
 * @param {Function} o.alGuardar     () => ha vuelto a su balda
 * @param {Function} o.alSaltar      () => sonido del salto
 */
export function crearHabitacion(o) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(30, 1, 1, 120);
  escena.environment = o.entorno; escena.environmentIntensity = .5; escena.background = new THREE.Color('#c98a55');
  const sol = new THREE.DirectionalLight('#fff1dc', 2); sol.position.set(4, 12, 9); sol.target.position.set(0, 0, 0); sol.castShadow = true;
  Object.assign(sol.shadow.camera, { left: -5, right: 5, top: 6, bottom: -5, near: 2, far: 26 }); sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0006; sol.shadow.normalBias = .02;
  escena.add(sol, sol.target, new THREE.HemisphereLight('#ffffff', '#ffd9b8', .9));
  const poner = (g, m, x = 0, y = 0, z = 0, padre = escena) => { const p = new THREE.Mesh(g, m); p.position.set(x, y, z); p.receiveShadow = true; padre.add(p); return p; };
  const mate = (color, map = null) => new THREE.MeshStandardMaterial({ color, map, roughness: .85 });

  /* ---------- Habitación ---------- */
  const repetida = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };
  poner(new THREE.PlaneGeometry(80, 60), mate('#ffffff', repetida(o.dibujo(256, 256, c => { // papel pintado con estrellas
    c.fillStyle = '#8fd3dc'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#9fdde5'; c.fillRect(0, 0, 128, 256); c.fillStyle = '#c3eef2';
    for (const [x, y] of [[64, 64], [192, 192]]) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? 9 : 20; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
  }), 40, 30)), 0, 30, PARED);
  poner(new THREE.PlaneGeometry(80, 40).rotateX(-Math.PI / 2), mate('#ffffff', repetida(o.dibujo(256, 256, c => { // tablas del suelo
    ['#d99a62', '#cf8f58', '#dda26b', '#d4955d'].forEach((color, i) => { c.fillStyle = color; c.fillRect(0, i * 64, 256, 64); c.fillStyle = '#b57a48'; c.fillRect(0, i * 64, 256, 3); c.fillRect(i * 97 % 256, i * 64, 3, 64); });
  }), 12, 9)), 0, 0, PARED + 20);
  poner(new THREE.BoxGeometry(80, .5, .12), mate('#fff6e6'), 0, .25, PARED + .06);
  poner(new THREE.CircleGeometry(ALFOMBRA, 64).rotateX(-Math.PI / 2), mate('#ffffff', o.dibujo(512, 512, c => { // alfombra
    [['#f2426e', 256], ['#fff3d6', 222], ['#ffc62e', 196], ['#fff3d6', 142], ['#1fb98a', 118], ['#fff3d6', 60]].forEach(([color, q]) => { c.fillStyle = color; c.beginPath(); c.arc(256, 256, q, 0, 7); c.fill(); });
  })), 0, .02, 0);

  const madera = new THREE.MeshStandardMaterial({ color: '#fff3dc', roughness: .55 }), canto = new THREE.MeshStandardMaterial({ color: '#f2a03d', roughness: .6 });
  let mueble = null, cols = 0;
  const nBaldas = o.baldas.length, filas = c => Math.ceil(nBaldas / c);
  const altura = (i, c) => BALDA.primera + (filas(c) - 1 - i % filas(c)) * BALDA.alto;
  const centro = (i, c) => (Math.floor(i / filas(c)) - (c - 1) / 2) * (BALDA.ancho + .7);
  function construir(c) { // baldas repartidas en `c` columnas
    if (mueble) { escena.remove(mueble); mueble.traverse(m => m.geometry?.dispose()); }
    cols = c; mueble = new THREE.Group(); escena.add(mueble);
    const tablas = [], cantos = [];
    for (let i = 0; i < nBaldas; i++) {
      const x = centro(i, c), y = altura(i, c);
      tablas.push(new RoundedBoxGeometry(BALDA.ancho, .13, .8, 2, .05).translate(x, y - .065, PARED + .4));
      for (const s of [-1, 1]) cantos.push(new THREE.BoxGeometry(.12, .3, .5).translate(x + s * BALDA.ancho * .4, y - .27, PARED + .25));
    }
    poner(mergeGeometries(tablas), madera, 0, 0, 0, mueble); poner(mergeGeometries(cantos), canto, 0, 0, 0, mueble);
    colocarFotos();
  }

  /* ---------- Las fotos, recortadas y puestas de pie en su balda ---------- */
  let sitios = [], atlas = null, laminas = null, sucia = true;
  const matFotos = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
  const cargar = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  function recorte(imagen) { // [x, y, ancho, alto] de lo que no es transparente
    const c = document.createElement('canvas'); c.width = imagen.width; c.height = imagen.height; const k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(imagen, 0, 0);
    const d = k.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return x1 < x0 ? [0, 0, c.width, c.height] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  }
  let pedido = 0;
  /** `lista` = [{ id, foto }] con los regalos conseguidos */
  async function llenar(lista) {
    guardarYa(); const este = ++pedido, imagenes = await Promise.all(lista.map(l => cargar(l.foto))); if (este !== pedido) return;
    const alto = Math.max(1, Math.ceil(lista.length / POR_FILA)) * CELDA, ancho = POR_FILA * CELDA, util = CELDA - 8;
    const textura = o.dibujo(ancho, alto, c => {
      sitios = lista.flatMap(({ id }, n) => {
        const im = imagenes[n], balda = o.baldas.findIndex(b => b.includes(id)); if (!im || balda < 0) return [];
        const [x, y, w, h] = recorte(im), k = Math.min(util / w, util / h), X = n % POR_FILA * CELDA + 4, Y = Math.floor(n / POR_FILA) * CELDA + 4;
        c.drawImage(im, x, y, w, h, X, Y, w * k, h * k);
        return [{ id, balda, puesto: o.baldas[balda].indexOf(id), proporcion: w / h, uv: [X / ancho, 1 - (Y + h * k) / alto, (X + w * k) / ancho, 1 - Y / alto], fuera: false }];
      });
    });
    atlas?.dispose(); atlas = matFotos.map = textura; matFotos.needsUpdate = true; colocarFotos();
  }
  function colocarFotos() {
    const pos = [], uv = [], idx = [];
    for (const s of sitios) {
      const n = o.baldas[s.balda].length, paso = BALDA.ancho / n, maxW = Math.min(paso * .94, 1.5), maxH = BALDA.alto - .24;
      const h = Math.min(maxH, maxW / s.proporcion), w = h * s.proporcion;
      s.x = centro(s.balda, cols) + (s.puesto - (n - 1) / 2) * paso; s.y = altura(s.balda, cols); s.alto = h; s.medio = Math.max(w, paso * .9) / 2;
      if (s.fuera) continue;
      const k = pos.length / 3, z = PARED + .5, [u0, v0, u1, v1] = s.uv;
      pos.push(s.x - w / 2, s.y, z, s.x + w / 2, s.y, z, s.x + w / 2, s.y + h, z, s.x - w / 2, s.y + h, z); uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    if (laminas) { escena.remove(laminas); laminas.geometry.dispose(); laminas = null; }
    if (pos.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      laminas = poner(g, matFotos); laminas.receiveShadow = false; laminas.renderOrder = 2;
    }
    sucia = true;
  }

  /* ---------- El regalo que juega: solo uno a la vez ---------- */
  let vivo = null; // { sitio, grupo, figura, t, vuelve, brinco }
  function guardarYa() { // vuelve a su balda sin más
    if (!vivo) return; o.alGuardar(); if (vivo.figura) o.quitar(vivo.figura); escena.remove(vivo.grupo); vivo.sitio.fuera = false; vivo = null; colocarFotos();
  }
  async function sacar(sitio) {
    guardarYa(); const este = vivo = { sitio, grupo: new THREE.Group(), figura: null, t: 0, vuelve: -1, brinco: -1 };
    o.alTocar(sitio.id); escena.add(este.grupo);
    const figura = await o.crear(sitio.id, este.grupo); // la foto sigue en la balda hasta que el modelo está listo
    if (vivo !== este) return o.quitar(figura);
    este.figura = figura; este.grupo.scale.setScalar(.01); sitio.fuera = true; colocarFotos(); o.alSalir(sitio.id);
  }
  const rayo = new THREE.Raycaster(), punto = new THREE.Vector2(), plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(PARED + .5)), v = new THREE.Vector3(), esfera = new THREE.Sphere(new THREE.Vector3(), 1.3 * TALLA);
  /** Toque en la pantalla, en coordenadas de -1 a 1 */
  function tocar(x, y) {
    rayo.setFromCamera(punto.set(x, y), camara);
    if (vivo?.figura) { // tocar al que juega: salta y se queda un rato más
      vivo.figura.base.getWorldPosition(esfera.center).add(v.set(0, TALLA, 0));
      if (rayo.ray.intersectsSphere(esfera)) { if (vivo.brinco < 0 && vivo.vuelve < 0) { vivo.brinco = 0; vivo.t = Math.min(vivo.t, VIAJE + 2); o.alSaltar(); o.alSalir(vivo.sitio.id); } return; }
    }
    if (!rayo.ray.intersectPlane(plano, v)) return;
    const s = sitios.find(s => !s.fuera && s !== vivo?.sitio && Math.abs(v.x - s.x) < s.medio && v.y > s.y - .2 && v.y < s.y + BALDA.alto - .3); if (s) sacar(s);
  }

  /** Avanza el juego. Devuelve true si hay que volver a dibujar */
  function avanzar(dt) {
    const a = vivo;
    if (a?.figura) {
      a.t += dt; a.reloj = (a.reloj ?? 0) + dt;
      if (a.vuelve < 0 && a.t > SEGUNDOS) a.vuelve = 0; else if (a.vuelve >= 0 && (a.vuelve += dt) > VIAJE) { guardarYa(); return true; }
      const k = THREE.MathUtils.smoothstep(a.vuelve >= 0 ? 1 - a.vuelve / VIAJE : a.t / VIAJE, 0, 1); // 0 = en la balda, 1 = en la alfombra
      if (a.brinco >= 0 && (a.brinco += dt * 1.8) >= 1) a.brinco = -1;
      a.grupo.position.set(a.sitio.x * (1 - k), a.sitio.y * (1 - k) + Math.sin(k * Math.PI) * 1.2 + (a.brinco >= 0 ? Math.sin(a.brinco * Math.PI) * 1 : 0), (PARED + .9) * (1 - k));
      a.grupo.scale.setScalar(.5 + (TALLA - .5) * k); o.mover(a.figura, a.reloj, dt); sucia = true;
    }
    const pinta = sucia; sucia = false; return pinta;
  }

  function encuadrar(ancho, alto) {
    camara.aspect = ancho / alto; const margen = Math.min(.4, 70 / alto * 2), dir = new THREE.Vector3(0, .34, 1);
    const puntos = c => { const x = ((c - 1) * (BALDA.ancho + .7) + BALDA.ancho) / 2 + (c > 1 ? .9 : .25); return [[-x, BALDA.primera, PARED + .8], [x, BALDA.primera, PARED + .8], [0, altura(0, c) + BALDA.alto - .2, PARED], [-2, 0, ALFOMBRA], [2, 0, ALFOMBRA]]; };
    // El número de columnas que deja los regalos más grandes en esta pantalla
    const mejor = [1, 2, 3].map(c => [ajustar(camara, dir, puntos(c), margen, 6, 110), c]).sort((a, b) => a[0] - b[0])[0][1];
    ajustar(camara, dir, puntos(mejor), margen, 6, 110); if (mejor !== cols) construir(mejor); sucia = true;
  }

  return { escena, camara, encuadrar, llenar, tocar, avanzar, recoger: guardarYa, sombras(si) { sol.castShadow = si; }, get sitios() { return sitios; }, get vivo() { return vivo; } };
}
