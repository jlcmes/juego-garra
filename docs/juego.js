// La máquina en 3D, la partida, la colección y la tiendecita.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { crearFisica, Jugada, DT, W, D, HUECO, RIEL, DEDO, ARRIBA, CENTRO } from './fisica.js';
import { CATALOGO, GRUPOS, TESORO, TARIMA_TESORO, POR_ID, cargarModelo, rutaModelo, rutaFoto, precargarFotos, crearBola, crearMonton, figuraQuieta, figuraViva, peluche, geometriaPiedra, COLORES_BOLA, COLORES_PIEDRA, capasDePelo } from './premios.js';
import { crearMando } from './mando.js';
import { crearManeta } from './maneta.js';
import { crearHabitacion } from './habitacion.js';
import { ajustar } from './encuadre.js';
import * as audio from './sonido.js';

const $ = i => document.getElementById(i);
const CLAVE = 'garra-de-los-regalos', calma = matchMedia('(prefers-reduced-motion:reduce)').matches;
const N_BOLAS = 23, N_PELUCHES = 12, N_PIEDRAS = 24;

/* ---------- Lo que se guarda ---------- */
let guardado = { piedras: 0, col: {}, tiene: ['m-rosa', 'g-plata', 'l-rojo'], puesto: { m: 'm-rosa', g: 'g-plata', l: 'l-rojo' }, sonido: true, conjuntos: [], tesoro: false, dorados: [] };
try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g) guardado = { ...guardado, ...g, puesto: { ...guardado.puesto, ...g.puesto } }; } catch {}
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(guardado)); } catch {} pintarContadores(); };
function pintarContadores() {
  $('piedras').textContent = $('saldo').textContent = guardado.piedras;
  $('cuantos').textContent = `${conseguidos()}/${CATALOGO.length}`;
}

const TIENDA = [
  { titulo: 'Color de la máquina', cosas: [
    { id: 'm-rosa', n: 'Fresa', p: 0, c: '#f2426e', o: '#b81f49', d: '#12a5a5' }, { id: 'm-menta', n: 'Menta', p: 15, c: '#1fb98a', o: '#0d7d5b', d: '#ff8f5a' },
    { id: 'm-cielo', n: 'Cielo', p: 15, c: '#2f8df0', o: '#1a5cad', d: '#ffb02e' }, { id: 'm-uva', n: 'Uva', p: 25, c: '#8b4fe0', o: '#5b2aa3', d: '#ff7fb0' },
    // la de oro no se vende: se gana con todas las colecciones. metal = brilla; cielo y piso = colores de la sala
    { id: 'm-oro', n: 'Oro', premio: true, c: '#ffc02e', o: '#f0a010', d: '#a32a5e', metal: true, cielo: '#8a5be8', piso: '#6a3cc8' }] },
  { titulo: 'Garra', cosas: [{ id: 'g-plata', n: 'Plata', p: 0, c: '#dfe5ec' }, { id: 'g-oro', n: 'Oro', p: 20, c: '#ffbf2b' }, { id: 'g-rubi', n: 'Rubí', p: 20, c: '#ff4a6b' }] },
  { titulo: 'Láser', cosas: [{ id: 'l-rojo', n: 'Rojo', p: 0, c: '#ff2030' }, { id: 'l-verde', n: 'Verde', p: 8, c: '#25ff5a' }, { id: 'l-azul', n: 'Azul', p: 8, c: '#2aa5ff' }] },
];
const COSA = Object.fromEntries(TIENDA.flatMap(t => t.cosas).map(c => [c.id, c]));
const CIELO = '#ffbe1c', PISO = '#f29a00'; // colores normales de la sala
const PARA_DORADO = 5; // con cuántos iguales se consigue el dorado
const PRECIO_BOLA = 10, PREMIO_CONJUNTO = 15;
const miembros = g => CATALOGO.filter(p => p.grupo === g), completo = g => miembros(g).every(p => guardado.col[p.id]);
const esDorado = id => guardado.dorados.includes(id), nombreDorado = p => `${p.nombre} ${p.un === 'una' ? 'dorada' : 'dorado'}`;
const conseguidos = () => CATALOGO.filter(p => guardado.col[p.id]).length;

/* ---------- Escena ---------- */
const lienzo = $('lienzo');
const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
/* Calidad según lo que aguante el aparato. Un móvil empieza en el nivel 1, y si va a tirones baja solo (ver bucle).
   El nivel se recuerda una semana, para no empezar cada vez a trompicones. */
const NIVELES = [{ nitidez: 2, pelo: 4, sombras: true }, { nitidez: 1.5, pelo: 4, sombras: true }, { nitidez: 1.25, pelo: 3, sombras: true }, { nitidez: 1, pelo: 2, sombras: true }, { nitidez: 1, pelo: 1, sombras: false }];
const CLAVE_NIVEL = 'garra-calidad';
let nivel = matchMedia('(pointer:coarse)').matches ? 1 : 0;
try { const c = JSON.parse(localStorage.getItem(CLAVE_NIVEL)); if (NIVELES[c?.nivel] && Date.now() - c.cuando < 7 * 864e5) nivel = c.nivel; } catch {}
const nitidez = () => Math.min(devicePixelRatio || 1, NIVELES[nivel].nitidez);
function aplicarNivel() {
  const n = NIVELES[nivel]; capasDePelo.n = n.pelo; escena.traverse(o => { if (o.userData.pelo) o.count = n.pelo; });
  foco.castShadow = luzSala.castShadow = n.sombras; habitacion.sombras(n.sombras); mando.nitidez(nitidez()); anchoAnt = 0; encuadrar();
}
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.autoClear = false;
const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(30, 1, 2, 60);
const entorno = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .03).texture;
escena.environment = entorno; escena.environmentIntensity = .5;
escena.background = new THREE.Color(CIELO);
const piso = new THREE.MeshStandardMaterial({ color: PISO, roughness: .9 });

const foco = new THREE.DirectionalLight('#fff3dc', 2.1);
foco.position.set(2.2, 13, 6.5); foco.target.position.set(0, 0, 0); foco.castShadow = true;
Object.assign(foco.shadow.camera, { left: -4.6, right: 4.6, top: 5, bottom: -5, near: 3, far: 20 });
foco.shadow.mapSize.set(1024, 1024); foco.shadow.bias = -.0006; foco.shadow.normalBias = .02; foco.shadow.radius = 4;
escena.add(foco, foco.target, new THREE.HemisphereLight('#ffffff', '#ffb8a0', .35));

const pintura = new THREE.MeshPhysicalMaterial({ roughness: .28, clearcoat: 1, clearcoatRoughness: .1 });
const pinturaOscura = new THREE.MeshPhysicalMaterial({ roughness: .35, clearcoat: .8 });
const crema = new THREE.MeshPhysicalMaterial({ color: '#fff3d6', roughness: .3, clearcoat: .7 });
const interior = new THREE.MeshStandardMaterial({ roughness: .75 });
const cromo = new THREE.MeshStandardMaterial({ color: '#e6ebf0', metalness: 1, roughness: .18 });
const metalGarra = new THREE.MeshStandardMaterial({ metalness: 1, roughness: .2 });

const fijas = new Map(); // piezas que no se mueven, por material: fundirFijas las junta para dibujarlas de una vez
function caja(ancho, alto, fondo, x, y, z, mat, radio = .1) {
  const g = new RoundedBoxGeometry(ancho, alto, fondo, 3, Math.min(radio, ancho / 2.01, alto / 2.01, fondo / 2.01)).translate(x, y, z);
  if (!fijas.has(mat)) fijas.set(mat, []); fijas.get(mat).push(g);
}
function fundirFijas() { for (const [mat, l] of fijas) { const m = new THREE.Mesh(mergeGeometries(l), mat); m.receiveShadow = true; escena.add(m); } fijas.clear(); }
function dibujo(an, al, f) { const c = document.createElement('canvas'); c.width = an; c.height = al; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

let suelaSala = { visible: true }; // el suelo de alrededor de la máquina
let maneta = null; // la rueda de las bolas, en la consola
let habitacion = null, enHabitacion = false;
const bombillas = []; // dos materiales: se encienden por turnos
function maquina() {
  const X = W + .16, Z = D + .16, ALTO = 5;
  // suelo con el hueco de los premios
  const suelo = new THREE.MeshStandardMaterial({ color: '#fff1cf', roughness: .7 });
  caja(W - HUECO.x1, .3, D * 2, (W + HUECO.x1) / 2, -.15, 0, suelo, .02);
  caja(HUECO.x1 + W, .3, D + HUECO.z0, (HUECO.x1 - W) / 2, -.15, (HUECO.z0 - D) / 2, suelo, .02);
  const oscuro = new THREE.MeshStandardMaterial({ color: '#5a1636', roughness: .9, side: THREE.BackSide });
  const pozo = new THREE.Mesh(new THREE.BoxGeometry(HUECO.x1 + W - .04, 1.9, D - HUECO.z0 - .04), oscuro); pozo.position.set((HUECO.x1 - W) / 2, -1.27, (HUECO.z0 + D) / 2); escena.add(pozo);
  // fondo con una trama discreta de escamas y estrellas, en grises: el color lo pone la máquina
  const trama = dibujo(512, 512, c => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 512);
    for (let f = -1; f < 10; f++) for (let k = -1; k < 5; k++) { // de arriba abajo, cada fila tapa media escama de la anterior
      const x = k * 128 + (f & 1 ? 64 : 0), y = f * 64;
      [['#ebebeb', 64], ['#ffffff', 59], ['#f4f4f4', 44], ['#ffffff', 39]].forEach(([color, q]) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, q, 0, Math.PI); c.fill(); });
      c.fillStyle = '#ebebeb'; c.beginPath(); for (let n = 0; n < 10; n++) { const a = n * Math.PI / 5 - Math.PI / 2, q = n % 2 ? 6 : 14; c.lineTo(x + Math.cos(a) * q, y + 18 + Math.sin(a) * q); } c.fill();
    }
  });
  trama.wrapS = trama.wrapT = THREE.RepeatWrapping; trama.repeat.set(1.5, 1.3); interior.map = trama;
  const pared = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, ALTO + .3), interior); pared.position.set(0, ALTO / 2, -D - .01); pared.receiveShadow = true; escena.add(pared);
  // mueble
  caja(X * 2 + .3, 2.3, .3, 0, -1.2, Z, pintura, .14);
  caja(.3, 2.3, Z * 2, -X, -1.2, 0, pintura, .1); caja(.3, 2.3, Z * 2, X, -1.2, 0, pintura, .1);
  caja(X * 2 + .5, .34, .42, 0, .02, Z, crema, .15);
  caja(.36, .34, Z * 2, -X, .02, 0, crema, .15); caja(.36, .34, Z * 2, X, .02, 0, crema, .15);
  for (const sx of [-1, 1]) { caja(.2, ALTO, .2, sx * X, ALTO / 2, Z, pintura, .08); caja(.3, ALTO, .3, sx * X, ALTO / 2, -Z, pintura, .1); }
  // marco de arriba y guirnalda de luces
  caja(X * 2 + .34, .3, .3, 0, ALTO + .1, -Z, pintura, .12);
  for (const sx of [-1, 1]) caja(.3, .3, Z * 2, sx * X, ALTO + .1, 0, pintura, .12);
  const luces = [[], []];
  for (let i = 0; i < 17; i++) {
    luces[i % 2].push(new THREE.SphereGeometry(.07, 10, 6).translate(-2.88 + i * .36, 3.5 + Math.abs(Math.sin(i / 16 * Math.PI * 2)) * -.45 + .5, -D + .08));
  }
  for (const l of luces) { const m = new THREE.MeshStandardMaterial({ color: '#fff4c0', emissive: '#ffd65a', emissiveIntensity: 1, roughness: .3 }); escena.add(new THREE.Mesh(mergeGeometries(l), m)); bombillas.push(m); }
  // cristales
  const vidrio = new THREE.MeshPhysicalMaterial({ color: '#dff6ff', transparent: true, opacity: .07, roughness: .02, clearcoat: 1, envMapIntensity: 1.2, depthWrite: false });
  const lado = new THREE.PlaneGeometry(Z * 2, ALTO);
  for (const s of [-1, 1]) { const v = new THREE.Mesh(lado, vidrio); v.rotation.y = -s * Math.PI / 2; v.position.set(s * W, ALTO / 2, 0); v.renderOrder = 3; escena.add(v); }
  const brillo = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, ALTO), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: .06, toneMapped: false, map: dibujo(256, 256, c => {
    c.fillStyle = '#fff'; for (const [a, b] of [[20, 34], [66, 10]]) { c.beginPath(); c.moveTo(a + 90, 0); c.lineTo(a + b + 90, 0); c.lineTo(a + b - 40, 256); c.lineTo(a - 40, 256); c.fill(); }
  }) }));
  brillo.position.set(0, ALTO / 2, Z); brillo.renderOrder = 6; escena.add(brillo);
  // metacrilato del hueco
  const plas = new THREE.MeshPhysicalMaterial({ color: '#aef1ff', transparent: true, opacity: .26, roughness: .05, clearcoat: 1, depthWrite: false });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(.06, HUECO.alto, D - HUECO.z0), plas); p1.position.set(HUECO.x1 + .04, HUECO.alto / 2, (HUECO.z0 + D) / 2);
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(HUECO.x1 + W + .06, HUECO.alto, .06), plas); p2.position.set((HUECO.x1 - W) / 2 + .03, HUECO.alto / 2, HUECO.z0 - .04);
  p1.renderOrder = p2.renderOrder = 4; escena.add(p1, p2);
  // suelo de la sala
  const sala = new THREE.Mesh(new THREE.CircleGeometry(40, 48), piso); sala.rotation.x = -Math.PI / 2; sala.position.y = -2.75; escena.add(sala); suelaSala = sala;
}

/* ---------- Garra ---------- */
const puente = new THREE.Group(), carro = new THREE.Group(), cable = new THREE.Group(), cabeza = new THREE.Group(), dedos = [];
/* El mecanismo, como un puente grúa: dos raíles de atrás adelante; de ellos cuelga, con ruedas, una viga de lado a lado; y por la
   viga corre el carro, con el tambor que enrolla el cable. Los raíles van metidos hacia dentro para que se vean en el móvil. */
const X_RAIL = 1.95, R_RUEDA = .11, R_TAMBOR = .13, ejesRail = [], ejesViga = []; let tambor = null;
function dibujarPuente() {
  const acero = new THREE.MeshStandardMaterial({ color: '#cfd6de', metalness: .85, roughness: .34 }), oscuro = new THREE.MeshStandardMaterial({ color: '#3a3f4a', metalness: .5, roughness: .45 }), goma = new THREE.MeshStandardMaterial({ color: '#ff9f1c', roughness: .6 });
  const cubo = (an, al, fo, x, y, z) => new THREE.BoxGeometry(an, al, fo).translate(x, y, z);
  const tubo = (q, largo, eje, x, y, z) => { const g = new THREE.CylinderGeometry(q, q, largo, 24); eje === 'x' ? g.rotateZ(Math.PI / 2) : g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
  const unir = (padre, m, l) => { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = o.receiveShadow = true; padre.add(o); return o; };
  // rueda con llanta clara y un radio oscuro, para que se note que gira
  const eje = (padre, lista, dir, pos, puestos) => {
    const g = new THREE.Group(); g.position.set(...pos); padre.add(g); lista.push(g);
    unir(g, oscuro, puestos.flatMap(p => dir === 'x' ? [tubo(R_RUEDA, .07, 'x', p, 0, 0), cubo(.09, R_RUEDA * 1.5, .035, p, 0, 0)] : [tubo(R_RUEDA, .07, 'z', 0, 0, p), cubo(R_RUEDA * 1.5, .035, .09, 0, 0, p)]));
    unir(g, acero, puestos.map(p => dir === 'x' ? tubo(R_RUEDA * .6, .085, 'x', p, 0, 0) : tubo(R_RUEDA * .6, .085, 'z', 0, 0, p)));
  };
  // raíles fijos, en perfil de I, con sus topes
  const rieles = new THREE.Group(); rieles.position.y = RIEL; escena.add(rieles);
  const perfil = [], topes = [];
  for (const x of [-X_RAIL, X_RAIL]) {
    perfil.push(cubo(.22, .05, D * 2, x, 1, 0), cubo(.06, .22, D * 2, x, .88, 0), cubo(.34, .05, D * 2, x, .76, 0));
    for (const z of [-D + .1, D - .06]) topes.push(cubo(.36, .3, .12, x, .88, z));
  }
  unir(rieles, acero, perfil); unir(rieles, goma, topes);
  // viga que va y viene, colgada de los raíles
  puente.position.y = RIEL; escena.add(puente);
  const largo = W * 2 - .1, viga = [cubo(largo, .05, .32, 0, .33, 0), cubo(largo, .24, .06, 0, .2, 0), cubo(largo, .05, .36, 0, .07, 0)], dientes = [cubo(largo, .07, .03, 0, .24, .045)];
  for (let x = -largo / 2 + .06; x < largo / 2; x += .12) dientes.push(cubo(.05, .07, .03, x, .24, .07)); // cremallera por la que trepa el carro
  const bloques = [], motores = [];
  for (const x of [-X_RAIL, X_RAIL]) {
    bloques.push(new RoundedBoxGeometry(.56, .16, .66, 3, .05).translate(x, .48, 0).toNonIndexed());
    for (const s of [-1, 1]) bloques.push(cubo(.05, .44, .6, x + s * .27, .7, 0).toNonIndexed());
    for (const z of [-.19, .19]) eje(puente, ejesRail, 'x', [x, .785 + R_RUEDA, z], [-.13, .13]);
    motores.push(tubo(.1, .3, 'x', x - Math.sign(x) * .44, .5, .12));
  }
  for (const s of [-1, 1]) motores.push(cubo(.06, .34, .4, s * (largo / 2 - .03), .2, 0));
  unir(puente, acero, viga); unir(puente, oscuro, [...dientes, ...motores]); unir(puente, pintura, bloques);
  // carro: rueda por el ala de abajo de la viga y lleva el tambor del cable
  carro.position.y = RIEL; escena.add(carro);
  const chapa = [];
  for (const s of [-1, 1]) chapa.push(new RoundedBoxGeometry(.74, .22, .05, 2, .02).translate(0, .12, s * .25).toNonIndexed(), cubo(.05, .36, .5, s * .33, -.13, 0).toNonIndexed());
  unir(carro, pintura, chapa);
  for (const x of [-.22, .22]) eje(carro, ejesViga, 'z', [x, .095 + R_RUEDA, 0], [-.13, .13]);
  unir(carro, oscuro, [tubo(.12, .22, 'x', .46, -.18, 0), cubo(.56, .05, .05, 0, -.02, .2)]);
  tambor = new THREE.Group(); tambor.position.y = -.18; carro.add(tambor);
  unir(tambor, acero, [-1, 1].map(s => tubo(R_TAMBOR + .05, .03, 'x', s * .27, 0, 0)));
  unir(tambor, goma, [-1, 1].map(s => cubo(.035, .3, .05, s * .285, 0, 0)));
  const vueltas = [tubo(R_TAMBOR - .025, .52, 'x', 0, 0, 0)]; for (let i = 0; i < 9; i++) vueltas.push(new THREE.TorusGeometry(R_TAMBOR - .02, .027, 8, 24).rotateY(Math.PI / 2).translate(-.22 + i * .055, 0, 0));
  unir(tambor, oscuro, vueltas);
  // cable de acero y, a su alrededor, el rizado de la corriente
  const rizo = new THREE.CatmullRomCurve3(Array.from({ length: 145 }, (_, i) => new THREE.Vector3(Math.cos(i * Math.PI / 6) * .085, i / 144 - .5, Math.sin(i * Math.PI / 6) * .085)));
  unir(cable, cromo, [new THREE.CylinderGeometry(.03, .03, 1, 10)]); unir(cable, oscuro, [new THREE.TubeGeometry(rizo, 290, .016, 5)]); escena.add(cable);
}
function dibujarGarra() {
  dibujarPuente();
  const cilindro = (a, b, h, y, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 28), m); o.position.y = y; o.castShadow = true; cabeza.add(o); };
  cilindro(.1, .2, .2, .42, metalGarra); cilindro(.24, .3, .34, .16, pintura); cilindro(.31, .31, .09, -.02, metalGarra); cilindro(.26, .16, .14, -.13, metalGarra); cilindro(.05, .05, .06, -.22, cromo);
  escena.add(cabeza);
  // dedo: el mismo perfil que usa la física, suavizado
  const curva = new THREE.CatmullRomCurve3(DEDO.map(([a, b]) => new THREE.Vector3(a, b, 0))), fuera = [], dentro = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, p = curva.getPoint(t), d = curva.getTangent(t), g = .055 * (1 - .55 * t * t); fuera.push(new THREE.Vector2(p.x - d.y * g, p.y + d.x * g)); dentro.unshift(new THREE.Vector2(p.x + d.y * g, p.y - d.x * g)); }
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape([...fuera, ...dentro]), { depth: .15, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }).translate(0, 0, -.075);
  for (const d of fisica.garra.dedos) {
    const g = new THREE.Group(), m = new THREE.Mesh(geo, metalGarra), b = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), pintura);
    m.rotation.y = -d.f; m.castShadow = true; g.add(m, b); escena.add(g); dedos.push([g, d.cuerpo]);
  }
}

/* ---------- Láser ---------- */
const matLaser = new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false, toneMapped: false });
const matHalo = matLaser.clone(); matHalo.opacity = .2;
const matAro = new THREE.MeshBasicMaterial({ transparent: true, opacity: .95, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const laser = new THREE.Group(), rayo = new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, 1, 8, 1, true), matLaser), halo = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1, 12, 1, true), matHalo);
const diana = new THREE.Group(), aro = new THREE.Mesh(new THREE.RingGeometry(.23, .29, 40), matAro), punto = new THREE.Mesh(new THREE.CircleGeometry(.075, 24), matAro), luzLaser = new THREE.PointLight('#f00', 1.2, 1.6);
diana.add(aro, punto); diana.rotation.x = -Math.PI / 2; luzLaser.position.y = .25; diana.renderOrder = aro.renderOrder = punto.renderOrder = 8;
laser.add(rayo, halo, diana, luzLaser); escena.add(laser);

function vestir(p = guardado.puesto) {
  const m = COSA[p.m] || COSA['m-rosa'], s = document.documentElement.style;
  pintura.color.set(m.c); pinturaOscura.color.set(m.o); interior.color.set(m.d); s.setProperty('--maquina', m.c); s.setProperty('--honda', m.o); 
  for (const x of [pintura, pinturaOscura]) { x.metalness = m.metal ? .5 : 0; x.emissive.set(m.metal ? '#8a5000' : '#000000'); }
  piso.color.set(m.piso ?? PISO); pintarSala();
  metalGarra.color.set((COSA[p.g] || COSA['g-plata']).c);
  const l = (COSA[p.l] || COSA['l-rojo']).c; for (const k of [matLaser, matHalo, matAro]) k.color.set(l); luzLaser.color.set(l);
}

/* ---------- Premios dentro de la máquina ---------- */
let fisica, jugada, piedras;
const monton = crearMonton(N_BOLAS + 6); escena.add(monton.grupo);
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), uno = new THREE.Vector3(1, 1, 1);
function elegir(tipo) { // repartido, y con preferencia por los que faltan en la colección
  const hay = {}; for (const p of fisica.premios) if (p.id) hay[p.id] = (hay[p.id] || 0) + 1;
  return CATALOGO.filter(p => p.tipo === tipo).map(p => ({ p, n: (hay[p.id] || 0) - (guardado.col[p.id] ? 0 : .6) + Math.random() * .9 })).sort((a, b) => a.n - b.n)[0]?.p;
}
function meter(tipo, y = 4.4 + Math.random()) {
  let x, z; do { x = -2.4 + Math.random() * 4.8; z = -1.7 + Math.random() * 3.2; } while ((x < -.7 && z > -.2) || Math.hypot(x - fisica.garra.x, z - fisica.garra.z) < 1.3);
  if (tipo === 'piedra') return fisica.anadir('piedra', x, y, z);
  const e = elegir(tipo); if (!e) return;
  const color = Math.floor(Math.random() * COLORES_BOLA.length), obj = tipo === 'peluche' ? peluche(e.id) : null;
  if (obj) escena.add(obj); fisica.anadir(tipo, x, y, z, { id: e.id, obj, color });
}
function colocar() {
  let i = 0; const bolas = [];
  for (const p of fisica.premios) {
    if (p.tipo === 'bola') { bolas.push(p); continue; }
    const t = p.cuerpo.translation(), q = p.cuerpo.rotation();
    if (p.obj) { p.obj.position.copy(t); p.obj.quaternion.copy(q); }
    else piedras.setMatrixAt(i++, m4.compose(v3.copy(t), q4.copy(q), uno));
  }
  monton.colocar(bolas); piedras.count = i; piedras.instanceMatrix.needsUpdate = true;
  const g = fisica.garra;
  puente.position.z = carro.position.z = g.z; carro.position.x = g.x;
  for (const e of ejesRail) e.rotation.x = g.z / R_RUEDA; for (const e of ejesViga) e.rotation.z = -g.x / R_RUEDA; // ruedan lo que avanzan
  const p = g.cuerpo.translation(); cabeza.position.copy(p); cabeza.quaternion.copy(g.cuerpo.rotation());
  const a = v3.set(g.x, RIEL - .3, g.z), b = new THREE.Vector3(p.x, p.y + .5, p.z), d = b.clone().sub(a);
  cable.position.copy(a).addScaledVector(d, .5); cable.scale.y = d.length(); tambor.rotation.x = d.length() / R_TAMBOR; cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
  for (const [o, c] of dedos) { o.position.copy(c.translation()); o.quaternion.copy(c.rotation()); }
}

/* ---------- Fotos de cada premio para la colección ---------- */
// Están guardadas en fotos/: así no hay que cargar los modelos para enseñarlos en el láser, la colección o la tiendecita.
const fotos = Object.fromEntries([...CATALOGO, TESORO].map(p => [p.id, rutaFoto(p.id)]));
/** Vuelve a hacer todas las fotos y las devuelve como { nombre: dataURL }. Solo la usa herramientas/fotos.mjs */
async function hacerFotos() {
  const hechas = {}; await Promise.all(CATALOGO.map(p => cargarModelo(p.id))); hacerFotosPremios(hechas); hacerFotosTienda(hechas); anchoAnt = 0; encuadrar(); return hechas;
}
function hacerFotosPremios(hechas) {
  const e = new THREE.Scene(); e.environment = entorno; e.environmentIntensity = .9;
  const l = new THREE.DirectionalLight('#fff', 2); l.position.set(1, 3, 3); e.add(l);
  const c = new THREE.PerspectiveCamera(26, 1, .1, 20);
  r.setPixelRatio(1); r.setSize(200, 200, false); r.setClearColor(0, 0);
  for (const [p, dorado] of [...CATALOGO, TESORO].flatMap(p => p === TESORO ? [[p, false]] : [[p, false], [p, true]])) {
    const f = figuraQuieta(p.id, 1.75, dorado), pel = p.tipo === 'peluche'; f.rotation.y = pel ? -.3 : .75; e.add(f);
    c.position.set(0, pel ? .3 : .7, pel ? 3.3 : 3.5); c.lookAt(0, pel ? .06 : 0, 0);
    r.clear(); r.render(e, c); hechas[(dorado ? 'oro-' : '') + p.id] = lienzo.toDataURL('image/webp', .86); e.remove(f);
  }
}

/* ---------- Presentación del premio: se abre la bola y sale en movimiento ---------- */
const sala = new THREE.Scene(), camSala = new THREE.PerspectiveCamera(30, 1, .1, 60);
sala.environment = entorno; sala.environmentIntensity = .55;
const luzSala = new THREE.DirectionalLight('#fff6e0', 2); luzSala.position.set(2.5, 7, 4); luzSala.castShadow = true;
Object.assign(luzSala.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 }); luzSala.shadow.mapSize.set(1024, 1024); luzSala.shadow.bias = -.0006; luzSala.shadow.normalBias = .02;
const rayos = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ toneMapped: false, map: dibujo(1024, 1024, c => {
  c.fillStyle = '#ffc62e'; c.fillRect(0, 0, 1024, 1024); c.fillStyle = '#ffd95e';
  for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(512, 512); c.arc(512, 512, 800, i * Math.PI / 8, i * Math.PI / 8 + Math.PI / 16); c.fill(); }
}) }));
rayos.position.set(0, 1, -12);
const tarima = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.1, .34, 64), new THREE.MeshPhysicalMaterial({ color: '#7ed957', roughness: .8 })); tarima.position.y = -.17; tarima.receiveShadow = true;
const borde = new THREE.Mesh(new THREE.CylinderGeometry(2.14, 2.14, .22, 64), crema); borde.position.y = -.3;
sala.add(luzSala, new THREE.HemisphereLight('#fff', '#ffd080', .35), rayos, tarima, borde);
const N_CONF = 90, confeti = new THREE.InstancedMesh(new THREE.PlaneGeometry(.12, .08), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .6 }), N_CONF), papel = [];
for (let i = 0; i < N_CONF; i++) { confeti.setColorAt(i, new THREE.Color(COLORES_BOLA[i % 7])); papel.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), g: Math.random() * 6 }); }
confeti.frustumCulled = false; sala.add(confeti);

const cola = []; let acto = null;
const elastico = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3) * Math.cos(t * 7);
// Cada figura sabe moverse sola: anda, rueda, nada, flota, vuela o da botes
function sacar(id, ang, R, talla, dorado = false, padre = sala) {
  const v = figuraViva(id, dorado), base = new THREE.Group(); base.add(v.obj); padre.add(base); base.visible = false;
  v.obj.traverse(o => { if (o.isMesh && !o.isInstancedMesh) o.castShadow = true; });
  return { ...v, base, ang, R, talla, rapidez: 0, plan: 0, planT: 0 };
}
const PLAN = [['saltar', 1.1, 0], ['andar', 5, .75], ['correr', 4, 1.9], ['saltar', 1.1, 0], ['saluda', 2, 0], ['quieto', 1.6, 0]];
function retirar(f) { f.mezcla?.stopAllAction(); f.obj.rotation.set(0, 0, 0); f.base.removeFromParent(); }
function cambiar(a, n) { const s = a.acc?.[n]; if (!s || a.ahora === s) return; s.reset().fadeIn(.25).play(); a.ahora?.fadeOut(.25); a.ahora = s; }
function mover(a, u, dt, desfile) {
  const modo = a.info.modo, o = a.obj; let vel = desfile ? .62 : 1, alto = 0;
  if (modo === 'botar') {
    const s = Math.abs(Math.sin(u * 3.1 + (desfile ? a.ang0 * 2 : 0))), ap = 1 - .12 * Math.pow(1 - s, 6);
    alto = s * .38; o.scale.set(2 - ap, ap, 2 - ap);
    if (!desfile) { o.rotation.y = Math.sin(u * .9) * .7 + (u % 7 > 6 ? (u % 7 - 6) * Math.PI * 2 : 0); vel = 0; }
  } else if (modo === 'andar') {
    if (desfile) cambiar(a, 'andar');
    else {
      while (!a.acc[PLAN[a.plan][0]]) a.plan = (a.plan + 1) % PLAN.length;
      const [n, dur, v] = PLAN[a.plan]; cambiar(a, n); vel = v; if ((a.planT += dt) > dur) { a.plan = (a.plan + 1) % PLAN.length; a.planT = 0; }
    }
  } else if (modo === 'rodar') { vel = desfile ? .62 : 2.2; }
  else if (modo === 'nadar') { cambiar(a, 'andar'); vel = desfile ? .62 : 1.3; alto = .42 + Math.sin(u * 1.7 + a.ang0) * .2; o.rotation.x = -Math.cos(u * 1.7 + a.ang0) * .22; }
  else if (modo === 'flotar') { vel = desfile ? .5 : .7; alto = -.1 + Math.sin(u * 1.9 + a.ang0) * .06; o.rotation.set(Math.sin(u * 1.6 + a.ang0) * .09, 0, Math.cos(u * 1.2) * .08); }
  else if (modo === 'volar') { vel = desfile ? .62 : 1.7; alto = .75 + Math.sin(u * 2 + a.ang0) * .25; o.rotation.z = -.3; }
  a.mezcla?.update(dt * (modo === 'nadar' ? 1.3 : 1));
  a.rapidez += (vel - a.rapidez) * Math.min(1, dt * 5);
  if (a.ruedas) for (const w of a.ruedas) w.rotation.x += a.rapidez * dt * 5;
  o.position.y = alto;
  if (modo !== 'botar' || desfile) {
    const R = desfile ? a.R : Math.min(1, u / 2) * a.R; a.ang += a.rapidez * dt / a.R;
    a.base.position.set(Math.sin(a.ang) * R, a.base.position.y, Math.cos(a.ang) * R); a.base.rotation.y = a.ang + Math.PI / 2;
  }
}
function presentar(p) { // { id, bola, nuevo, gana }, { conjunto }, { id, tesoro } o { dorados: [ids] }
  const ids = p.conjunto ? miembros(p.conjunto).map(x => x.id) : p.dorados ?? [p.id], n = ids.length, grupo = p.conjunto ?? POR_ID[ids[0]].grupo, desfile = !!p.conjunto || n > 1;
  const oro = id => !!p.dorados || ((p.repaso || p.conjunto) && esDorado(id)); // recién salido de la bola, siempre es el normal
  const crear = () => desfile ? ids.map((id, i) => sacar(id, i / n * Math.PI * 2, 1.36, Math.min(.62, 3.5 / n), oro(id))) : [sacar(ids[0], -.6, .92, POR_ID[ids[0]].modo === 'botar' && innerWidth > innerHeight && innerHeight < 520 ? .74 : 1, oro(ids[0]))];
  const este = acto = { ...p, grupo, desfile, figuras: [], lista: false, t: 0, abierto: false, brinco: -1, bolaObj: null };
  tarima.material.color.set(GRUPOS[grupo]?.suelo ?? TARIMA_TESORO); tarima.material.roughness = ['nadar', 'flotar'].includes(GRUPOS[grupo]?.modo) ? .12 : .8;
  if (p.tesoro) vestir(); // detrás del osito, la garra y las máquinas ya se vuelven de oro
  if (p.bola != null) { acto.bolaObj = crearBola(p.bola); if (p.lanzada) acto.t = .7; /* viene volando: ya está crecida */ acto.bolaObj.scale.setScalar(p.lanzada ? 2.4 : .01); sala.add(acto.bolaObj); audio.suena.tembleque(); }
  document.body.classList.add('enseña'); encuadrar();
  // El modelo se prepara ahora, mientras la bola tiembla; hasta que no está listo no se abre
  Promise.all(ids.map(cargarModelo)).then(() => {
    if (acto !== este) return;
    este.figuras = crear(); for (const f of este.figuras) { f.ang0 = f.ang; r.compile(f.base, camSala, sala); }
    este.lista = true;
  });
}
function destapar(a) {
  a.abierto = true; a.t0 = a.t; for (const f of a.figuras) f.base.visible = true;
  if (a.conjunto) {
    audio.suena.campanas(); audio.decir(a.repaso ? a.conjunto : `¡Bravo! ¡Has completado la colección ${a.conjunto}!`);
    $('premioNombre').textContent = a.repaso ? a.conjunto : '¡Colección completa!'; $('premioDetalle').textContent = a.repaso ? '¡Completa!' : a.conjunto; $('premioGana').textContent = a.repaso ? '' : `+${PREMIO_CONJUNTO} piedrecitas`;
  } else if (a.dorados) {
    const p = POR_ID[a.dorados[0]], varios = a.dorados.length > 1, n = nombreDorado(p); audio.suena.campanas();
    audio.decir(varios ? '¡Bravo! ¡Tienes regalos dorados!' : `¡Bravo! ¡Ya tienes ${PARA_DORADO}! ¡${p.un} ${n}!`);
    $('premioNombre').textContent = varios ? '¡Regalos dorados!' : `¡${n}!`; $('premioDetalle').textContent = `¡Ya tienes ${PARA_DORADO}${varios ? ' de cada uno' : ''}!`; $('premioGana').textContent = 'Te espera en la habitación';
  } else if (a.id === TESORO.id) {
    audio.suena.campanas(); audio.decir(a.repaso ? '¡El osito de oro!' : '¡Bravo! ¡Tienes todas las colecciones! Has ganado el osito de oro, y ahora la garra y la máquina son de oro.');
    $('premioNombre').textContent = '¡El osito de oro!'; $('premioDetalle').textContent = '¡Tienes todas las colecciones!'; $('premioGana').textContent = a.repaso ? '' : 'Garra y máquina de oro';
  } else {
    const f = POR_ID[a.id], n = a.repaso && esDorado(a.id) ? nombreDorado(f) : f.nombre; audio.suena.premio(); audio.decir(`¡${f.un} ${n}!`);
    $('premioNombre').textContent = `¡${f.un[0].toUpperCase() + f.un.slice(1)} ${n.toLowerCase()}!`;
    $('premioDetalle').textContent = a.repaso ? f.grupo : a.nuevo ? '¡Nuevo en tu colección!' : 'Ya tienes ' + guardado.col[a.id];
    $('premioGana').textContent = a.repaso ? '' : `+${a.gana} piedrecitas`;
  }
  $('sigue').textContent = a.repaso ? 'Volver' : cola.length ? 'Seguir' : '¡Otra vez!';
  $('premio').hidden = false; lanzarConfeti(a);
}
function lanzarConfeti(a) { a.conf = 0; if (!calma) for (const c of papel) { c.p.set(0, 1, 0); const u = Math.random() * 6.28, s = 1 + Math.random() * 3.2; c.v.set(Math.cos(u) * s, 4 + Math.random() * 5, Math.sin(u) * s); } }
function actuar(dt) {
  const a = acto; a.t += dt; rayos.rotation.z += dt * .06;
  const b = a.bolaObj;
  if (b && !a.abierto) {
    b.scale.setScalar(Math.max(.01, elastico(a.t / .7) * 2.4)); b.position.y = 1.15;
    const k = a.t > .7 ? Math.min(1, (a.t - .7) * 2) : 0; b.rotation.set(Math.sin(a.t * 31) * .1 * k, a.t * .8, Math.sin(a.t * 38) * .16 * k);
  }
  if (!a.abierto && a.lista && a.t > (b ? 1.5 : .1)) destapar(a);
  if (a.abierto) {
    const u = a.t - a.t0;
    if (b) { // las dos mitades salen volando
      const { arriba, abajo } = b.userData; b.rotation.set(0, 0, 0);
      arriba.position.set(-.5 * u, 1.9 * u - 1.1 * u * u, -.5 * u); arriba.rotation.z = u * 3;
      abajo.position.set(.9 * u, 1.2 * u - 1.6 * u * u, -.9 * u); abajo.rotation.z = -u * 3;
      b.scale.setScalar(2.4 * Math.max(.001, 1 - u * .75)); if (u > 1.3) { sala.remove(b); a.bolaObj = null; }
    }
    if (a.brinco >= 0 && (a.brinco += dt * 2) >= 1) a.brinco = -1;
    const salto = a.brinco >= 0 ? Math.sin(a.brinco * Math.PI) * .7 : 0;
    a.figuras.forEach((f, i) => { // en el desfile van apareciendo de una en una, con las campanitas
      f.base.scale.setScalar(Math.max(.001, elastico((u - (a.desfile ? i * .22 : 0)) / .8) * f.talla)); f.base.position.y = salto; mover(f, u, dt, a.desfile);
    });
    if ((a.conjunto || a.dorados || a.id === TESORO.id) && a.conf > 3.6 && u < 9) lanzarConfeti(a);
    a.conf += dt;
    papel.forEach((c, i) => { c.v.y -= 7 * dt; c.v.multiplyScalar(1 - dt * .9); c.p.addScaledVector(c.v, dt); m4.compose(c.p, q4.setFromEuler(new THREE.Euler(c.g + u * 5, c.g * 2 + u * 3, 0)), a.conf < 3.5 && !calma ? uno : v3.set(0, 0, 0)); confeti.setMatrixAt(i, m4); });
    confeti.instanceMatrix.needsUpdate = true;
  }
  confeti.visible = a.abierto;
}
function terminar() {
  if (!acto?.abierto) return;
  const repaso = acto.repaso; acto.figuras.forEach(retirar); if (acto.bolaObj) sala.remove(acto.bolaObj);
  acto = null; $('premio').hidden = true; document.body.classList.remove('enseña'); encuadrar();
  if (cola.length) presentar(cola.shift()); else if (repaso) abrirColeccion();
}
$('sigue').onclick = terminar;

/* ---------- Partida ---------- */
let pagada = false, hayLaser = null, ganadas = 0, monedaT = -1;
const apretadas = new Map(), FLECHAS = { ArrowUp: 'n', ArrowDown: 's', ArrowLeft: 'o', ArrowRight: 'e', w: 'n', s: 's', a: 'o', d: 'e' };
const hay = d => [...apretadas.values()].includes(d);
// 'garra' desde que se echa la moneda hasta que la garra vuelve; 'libre' si se puede elegir entre la garra y la rueda
const modo = () => pagada || monedaT >= 0 || jugada.fase !== 'mover' ? 'garra' : 'libre';
// Qué sirve ahora mismo; lo demás se ve apagado
function usables() {
  const libre = modo() === 'libre', apuntar = pagada && jugada.fase === 'mover';
  return { palanca: apuntar, garra: apuntar || (libre && maneta.quieta), rueda: libre && (maneta.fase !== 'girar' || guardado.piedras >= PRECIO_BOLA) };
}
function pintarBoton() { $('gordo').setAttribute('aria-label', modo() === 'garra' ? 'Bajar la garra' : 'Echar moneda y jugar con la garra'); }
// El botón de la garra: echa la moneda y luego la baja
function pulsar() {
  audio.despertar(); if (acto) return terminar(); if (enHabitacion || !usables().garra) return;
  if (!pagada) { monedaT = 0; audio.suena.moneda(); pintarBoton(); return; }
  audio.suena.boton(); jugada.bajar(); pintarBoton();
}
function recoger(p) {
  fisica.quitar(p);
  if (p.tipo === 'piedra') { guardado.piedras++; audio.suena.piedra(); guardar(); meterLuego.push('piedra'); return; }
  if (p.obj) escena.remove(p.obj); meterLuego.push(p.tipo); ganadas++;
  dar(p.id, p.tipo === 'bola' ? p.color : null);
}
function dar(id, bola) {
  const nuevo = !guardado.col[id], gana = nuevo ? 5 : 3;
  guardado.col[id] = (guardado.col[id] || 0) + 1; guardado.piedras += gana; guardar();
  cola.push({ id, bola, nuevo, gana }); darDorados();
  for (const g in GRUPOS) if (!guardado.conjuntos.includes(g) && completo(g)) { guardado.conjuntos.push(g); guardado.piedras += PREMIO_CONJUNTO; guardar(); cola.push({ conjunto: g }); }
  darTesoro();
}
// Con PARA_DORADO iguales, ese regalo pasa a ser dorado en la colección y en la habitación. Se mira también al abrir el juego,
// por los que ya se tenían de antes: si son varios salen juntos, en desfile
function darDorados() {
  const ids = CATALOGO.filter(p => guardado.col[p.id] >= PARA_DORADO && !esDorado(p.id)).map(p => p.id); if (!ids.length) return;
  guardado.dorados = [...guardado.dorados, ...ids]; guardar();
  for (let i = 0; i < ids.length; i += 8) cola.push({ dorados: ids.slice(i, i + 8) });
}
// Con todas las colecciones: el osito de oro, y la garra y las máquinas doradas ya puestas
function darTesoro() {
  if (guardado.tesoro || conseguidos() < CATALOGO.length) return;
  guardado.tesoro = true;
  for (const id of ['m-oro', 'g-oro']) { if (!guardado.tiene.includes(id)) guardado.tiene.push(id); guardado.puesto[id[0]] = id; }
  guardar(); cola.push({ id: TESORO.id, bola: null, tesoro: true });
}
const meterLuego = [];
function alCambiar(f) {
  if (f === 'cerrar') { audio.suena.cierra(); if (jugada.elegido?.id) cargarModelo(jugada.elegido.id); } // se adelanta el modelo por si sale
  if (f === 'bajar') ganadas = 0;
  if (f === 'volver') { if (!ganadas) { audio.suena.casi(); audio.decir('¡Casi! Prueba otra vez'); } }
  if (f === 'mover') { pagada = false; while (meterLuego.length) meter(meterLuego.pop()); }
  pintarBoton();
}

// Dos peluches a la vez no caben por el hueco y se atrancaban. Lo que se queda parado dentro cae sin más, y cuenta como premio;
// y lo que se queda montado encima del borde recibe un empujoncito hacia dentro
function desatascar(p, x, y, z, dt) {
  if (p.libre) return; const g = fisica.garra, cx = (HUECO.x1 - W) / 2, cz = (HUECO.z0 + D) / 2;
  if (x > HUECO.x1 + .5 || z < HUECO.z0 - .5 || (jugada.fase !== 'mover' && Math.hypot(x - g.x, z - g.z) < 1.3 && y > g.y - 2.2)) { p.atasco = 0; return; } // lejos, o aún en la garra
  const dentro = x < HUECO.x1 && z > HUECO.z0 && y < HUECO.alto + .5, encima = y > HUECO.alto + .15;
  const v = p.cuerpo.linvel(); if (!(dentro || encima) || Math.hypot(v.x, v.y, v.z) > .8) { p.atasco = Math.max(0, (p.atasco ?? 0) - dt); return; }
  if ((p.atasco = (p.atasco ?? 0) + dt) < .8) return; p.atasco = 0;
  if (dentro) { p.libre = true; fisica.soltar(p, { x: (cx - x) * 1.5, y: -2, z: (cz - z) * 1.5 }); }
  else { const k = p.cuerpo.mass() * 2.4, d = Math.hypot(cx - x, cz - z) || 1; p.cuerpo.applyImpulse({ x: (cx - x) / d * k, y: k * .5, z: (cz - z) / d * k }, true); }
}
const SEGUNDOS = 20; // al acabar la cuenta, la garra baja sola
let quedan = 0, resto = 0;
function avanzar(dt) {
  resto = Math.min(resto + dt, DT * 12);
  while (resto >= DT) {
    resto -= DT; const puede = pagada && jugada.fase === 'mover';
    const d = rumbo(); jugada.paso(puede ? d.x : 0, puede ? d.y : 0);
    while (jugada.avisos.length) alCambiar(jugada.avisos.shift());
  }
  for (const p of [...fisica.premios]) {
    const { x, y, z } = p.cuerpo.translation();
    if (Math.abs(x) > W + .02 || Math.abs(z) > D + .02 || y > 8) { p.cuerpo.setTranslation({ x: .8, y: 3, z: 0 }, true); p.cuerpo.setLinvel({ x: 0, y: 0, z: 0 }, true); }
    if (y < -1.1) { recoger(p); continue; }
    desatascar(p, x, y, z, dt);
    const v = p.cuerpo.linvel(), s = Math.hypot(v.x, v.y, v.z); if (p.vAntes > 3 && s < p.vAntes * .55 && p.tipo !== 'peluche') audio.suena.toque(p.vAntes * .015); p.vAntes = s;
  }
  if (cola.length && !acto && maneta.fase === 'girar' && ['volver', 'mover'].includes(jugada.fase)) presentar(cola.shift());
  if (monedaT >= 0) {
    monedaT += dt / .75; // la dibuja la consola, entrando por la ranura de al lado del botón
    if (monedaT >= 1) { monedaT = -1; pagada = true; quedan = SEGUNDOS; pintarBoton(); }
  }
  const cuenta = pagada && jugada.fase === 'mover', antesS = Math.ceil(quedan);
  if (cuenta) {
    quedan -= dt; const s = Math.max(0, Math.ceil(quedan));
    if (s !== antesS && s <= 5 && s > 0) audio.suena.boton();
    if (quedan <= 0) { jugada.bajar(); pintarBoton(); }
    $('tiempo').textContent = s; $('tiempo').classList.toggle('poco', s <= 5);
  }
  $('tiempo').classList.toggle('no', !cuenta);
  const quieto = jugada.fase === 'mover' || jugada.fase === 'bajar', g = fisica.garra;
  audio.motor(pagada && jugada.fase !== 'esperar' && jugada.fase !== 'soltar' ? Math.min(1, Math.hypot(g.vx, g.vz) / 2 + (['bajar', 'subir'].includes(jugada.fase) ? .7 : 0)) : 0);
  laser.visible = pagada && quieto;
  let mirado = null;
  if (laser.visible) {
    const l = fisica.laser(), y0 = g.y - .24, h = Math.max(.01, y0 - l.y);
    laser.position.set(l.x, 0, l.z); for (const m of [rayo, halo]) { m.position.y = l.y + h / 2; m.scale.y = h; }
    diana.position.y = luzLaser.position.y = l.y + .03; luzLaser.position.y += .25; aro.scale.setScalar(1 + Math.sin(performance.now() / 160) * .1);
    mirado = l.premio?.id ?? null;
  }
  if (mirado !== hayLaser) { hayLaser = mirado; $('mira').classList.toggle('no', !mirado); if (mirado) $('miraFoto').src = fotos[mirado]; }
}

/* ---------- Mandos ---------- */
let palanca = { x: 0, y: 0 }, dedo = null;
const zona = $('palanca');
function moverPalanca(e) {
  const c = zona.getBoundingClientRect(), R = c.width * .34; let x = (e.clientX - c.left - c.width / 2) / R, y = (e.clientY - c.top - c.height / 2) / R;
  const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } palanca = n < .16 ? { x: 0, y: 0 } : { x, y };
}
zona.addEventListener('pointerdown', e => { e.preventDefault(); audio.despertar(); if (dedo !== null) return; if (!usables().palanca) return; dedo = e.pointerId; zona.setPointerCapture(dedo); moverPalanca(e); });
zona.addEventListener('pointermove', e => { if (e.pointerId === dedo) moverPalanca(e); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zona.addEventListener(n, e => { if (e.pointerId === dedo) { dedo = null; palanca = { x: 0, y: 0 }; } });
for (const z of [zona, $('gordo'), $('rueda')]) z.addEventListener('contextmenu', e => e.preventDefault());
let hundido = false;
$('gordo').addEventListener('pointerdown', () => hundido = usables().garra); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('gordo').addEventListener(n, () => hundido = false);
const rumbo = () => { const x = hay('e') - hay('o'), y = hay('s') - hay('n'); return x || y ? { x, y } : palanca; };
$('gordo').addEventListener('click', pulsar);
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  const d = FLECHAS[e.key]; if (d) { e.preventDefault(); apretadas.set(e.key, d); }
  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && (document.activeElement === document.body || document.activeElement === $('gordo') || acto)) { e.preventDefault(); jugada && pulsar(); }
  if (e.key === 'b' && !e.repeat && jugada && !acto && !enHabitacion && modo() === 'libre') maneta.accionar(); // la B gira la rueda
});
addEventListener('keyup', e => apretadas.delete(e.key)); addEventListener('blur', () => apretadas.clear());
// La rueda: se arrastra para girarla a mano, poco a poco, o se toca y gira sola
const enLienzo = (e, f) => { const c = lienzo.getBoundingClientRect(); f(e.clientX - c.left, e.clientY - c.top); };
const rueda = $('rueda'); let dedoRueda = null;
const enRueda = (e, f) => { const c = rueda.getBoundingClientRect(); f((e.clientX - c.left - c.width / 2) / c.width * 2, (e.clientY - c.top - c.height * .55) / c.height * 2 / mando.aplastado); }; // se ve algo inclinada
rueda.addEventListener('pointerdown', e => {
  e.preventDefault(); audio.despertar(); if (acto || enHabitacion || dedoRueda !== null || modo() !== 'libre') return;
  dedoRueda = e.pointerId; rueda.setPointerCapture(dedoRueda); enRueda(e, maneta.tocar);
});
rueda.addEventListener('pointermove', e => { if (e.pointerId === dedoRueda) enRueda(e, maneta.arrastrar); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) rueda.addEventListener(n, e => { if (e.pointerId === dedoRueda) { dedoRueda = null; maneta.levantar(n !== 'pointerup'); } });
rueda.addEventListener('click', e => { if (!e.detail && !acto && !enHabitacion && modo() === 'libre') maneta.accionar(); }); // con el teclado
lienzo.addEventListener('pointerdown', e => { if (enHabitacion && !acto) enLienzo(e, (x, y) => habitacion.tocar(x / lienzo.clientWidth * 2 - 1, 1 - y / lienzo.clientHeight * 2)); });
lienzo.addEventListener('pointerdown', () => { audio.despertar(); if (acto?.abierto && acto.brinco < 0) { acto.brinco = 0; audio.suena.boton(); } });

/* ---------- Colección y tiendecita ---------- */
const PIEDRA = '<svg viewBox="0 0 32 32"><path fill="#1f9fe8" d="M6 12c3-7 12-9 18-5s7 13 1 18-16 4-20-1-2-7 1-12z"/><path fill="#bfe6ff" d="M10 13c2-4 6-5 9-4-3 1-6 3-7 6z"/></svg>';
document.querySelector('.saldo').insertAdjacentHTML('beforeend', PIEDRA);
function abrirColeccion() {
  const oro = guardado.tesoro;
  $('listaCol').innerHTML = `<section class="${oro ? 'ok' : ''}"><h3>Tesoro<span class="avance"><i style="width:${conseguidos() / CATALOGO.length * 100}%"></i></span><span>${conseguidos()}/${CATALOGO.length}</span></h3>
    <div class="rejilla"><button data-id="${TESORO.id}" class="${oro ? '' : 'falta'}" aria-label="${oro ? TESORO.nombre : 'Se gana con todas las colecciones'}"><img alt="" src="${fotos[TESORO.id]}">${oro ? TESORO.nombre : '?'}</button></div></section>` + Object.keys(GRUPOS).map(g => { const l = miembros(g), n = l.filter(p => guardado.col[p.id]).length, ok = n === l.length;
    return `<section class="${ok ? 'ok' : ''}"><h3>${g}<span class="avance"><i style="width:${n / l.length * 100}%"></i></span><span>${n}/${l.length}</span>${ok ? `<button class="desfile" data-g="${g}" aria-label="Ver el desfile de ${g}"><svg viewBox="0 0 24 24"><path d="M6 3.500v17l14-8.500z" fill="#fff" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/></svg></button>` : ''}</h3>
    <div class="rejilla">${l.map((p, i) => { const c = guardado.col[p.id]; const d = esDorado(p.id), n = d ? nombreDorado(p) : p.nombre;
      return `<button data-id="${p.id}" class="${c ? d ? 'dorada' : '' : 'falta'}" aria-label="${c ? n : 'Aún no lo tienes'}"><img alt="" style="animation-delay:${-i * .17}s" src="${rutaFoto(p.id, d)}">${c ? n : '?'}${c && !d ? `<span class="puntos" aria-label="${c} de ${PARA_DORADO} para el dorado">${Array.from({ length: PARA_DORADO }, (_, i) => `<i class="${i < c ? 'si' : ''}"></i>`).join('')}</span>` : ''}${c > 1 ? `<b>x${+c}</b>` : ''}</button>`; }).join('')}</div></section>`; }).join('');
  if (!$('coleccion').open) $('coleccion').showModal();
}
$('listaCol').onclick = e => {
  const b = e.target.closest('button'); if (!b || acto) return;
  if (b.dataset.g) { $('coleccion').close(); return presentar({ conjunto: b.dataset.g, repaso: true }); }
  const id = b.dataset.id;
  if (id === TESORO.id && !guardado.tesoro) { audio.suena.casi(); return audio.decir('Consigue todas las colecciones para ganar el tesoro'); }
  if (id !== TESORO.id && !guardado.col[id]) return audio.suena.casi(); $('coleccion').close(); presentar({ id, bola: null, repaso: true });
};

/* La tiendecita enseña una foto real de cada cosa y la dice en voz alta */
const fotosTienda = Object.fromEntries(Object.keys(COSA).map(id => [id, rutaFoto('tienda-' + id)]));
const VOZ = { m: n => `Máquina color ${n.toLowerCase()}`, g: n => `Garra de ${n.toLowerCase()}`, l: n => `Láser ${n.toLowerCase()}` };
function hacerFotosTienda(hechas) {
  const foto = (e, c) => { r.clear(); r.render(e, c); return lienzo.toDataURL('image/webp', .86); };
  r.setPixelRatio(1); r.setSize(300, 300, false); colocar(); laser.visible = false;
  const fondo = escena.background; escena.background = null;
  const c = new THREE.PerspectiveCamera(30, 1, 2, 60); c.position.set(5.5, 11, 17.5); c.lookAt(0, 1.45, 0);
  const oculto = escena.children.filter(o => o.geometry?.type === 'CircleGeometry'); for (const o of oculto) o.visible = false;
  for (const x of TIENDA[0].cosas) { vestir({ ...guardado.puesto, m: x.id }); hechas['tienda-' + x.id] = foto(escena, c); }
  escena.background = fondo; for (const o of oculto) o.visible = true;
  const e = new THREE.Scene(); e.environment = entorno; const l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(2, 4, 5); e.add(l);
  const g = new THREE.Group(); g.add(cabeza.clone(), ...dedos.map(d => d[0].clone())); e.add(g); const p = cabeza.position;
  c.fov = 24; c.updateProjectionMatrix(); c.position.set(p.x + .8, p.y + 1.1, p.z + 6); c.lookAt(p.x, p.y - .28, p.z);
  for (const x of TIENDA[1].cosas) { vestir({ ...guardado.puesto, g: x.id }); hechas['tienda-' + x.id] = foto(e, c); }
  // el láser: la garra apuntando a un peluche
  const o = peluche('oso'); o.position.set(p.x, p.y - 2.75, p.z); e.add(o);
  const rayoF = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.75, 12), matLaser), haloF = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 1.75, 16), matHalo); for (const m of [rayoF, haloF]) { m.position.set(p.x, p.y - 1.1, p.z); e.add(m); }
  const d = new THREE.Mesh(new THREE.TorusGeometry(.42, .07, 12, 40).rotateX(Math.PI / 2), matAro); d.position.set(p.x, p.y - 1.98, p.z); e.add(d);
  c.fov = 34; c.updateProjectionMatrix(); c.position.set(p.x + .8, p.y + .9, p.z + 7.2); c.lookAt(p.x, p.y - 1.45, p.z);
  for (const x of TIENDA[2].cosas) { vestir({ ...guardado.puesto, l: x.id }); hechas['tienda-' + x.id] = foto(e, c); }
  vestir();
}
const precio = p => `<span class="precio">${PIEDRA}${p}</span><span class="hucha"><i style="width:${Math.min(100, guardado.piedras / p * 100)}%"></i></span>`;
const ESTRELLA = document.querySelector('#abreColeccion svg').outerHTML;
const progresoTesoro = () => `<span class="precio">${ESTRELLA}${conseguidos()}/${CATALOGO.length}</span><span class="hucha"><i style="width:${conseguidos() / CATALOGO.length * 100}%"></i></span>`;
function abrirTienda() {
  $('oferta').hidden = true;
  $('listaTienda').innerHTML = TIENDA.map(t => `<h3>${t.titulo}</h3><div class="rejilla">${t.cosas.map(c => { const mio = guardado.tiene.includes(c.id), puesto = guardado.puesto[c.id[0]] === c.id;
    return `<button data-c="${c.id}" class="${puesto ? 'puesto' : c.premio && !mio ? 'cerrado' : ''}" aria-pressed="${puesto}"><img alt="" src="${fotosTienda[c.id]}">${c.n}${puesto ? '<b class="visto" aria-label="Puesto">' + VISTO + '</b>' : mio ? '' : c.premio ? progresoTesoro() : precio(c.p)}</button>`; }).join('')}</div>`).join('');
  if (!$('tienda').open) $('tienda').showModal();
}
const VISTO = '<svg viewBox="0 0 24 24"><path d="m4 13 5.500 5.500L20 6" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let alComprar = null;
function ofrecer({ foto, nombre, voz, cuesta, comprar }) { // foto grande, precio y dos botones: sí o no
  const falta = cuesta - guardado.piedras; alComprar = falta > 0 ? null : comprar;
  $('ofertaFoto').innerHTML = foto; $('ofertaNombre').textContent = nombre; $('ofertaPrecio').innerHTML = precio(cuesta); $('ofertaFalta').textContent = falta > 0 ? `Te faltan ${falta} piedrecitas` : '';
  $('ofertaSi').hidden = falta > 0; $('oferta').hidden = false; audio.suena.boton(); audio.decir(falta > 0 ? `${voz}. Te faltan ${falta} piedrecitas` : `${voz}. ¿Lo quieres?`);
}
function estrenar(voz) { $('tienda').close(); audio.suena.premio(); audio.decir(voz); }
$('listaTienda').onclick = e => {
  const id = e.target.closest('button')?.dataset.c; if (!id) return; const c = COSA[id], voz = VOZ[id[0]](c.n);
  const poner = () => { guardado.puesto[id[0]] = id; guardar(); vestir(); estrenar(voz); };
  if (guardado.tiene.includes(id)) return poner();
  if (c.premio) { audio.suena.casi(); return audio.decir(`${voz}. Se gana con todas las colecciones`); }
  ofrecer({ foto: `<img alt="" src="${fotosTienda[id]}">`, nombre: voz, voz, cuesta: c.p, comprar() { guardado.piedras -= c.p; guardado.tiene.push(id); poner(); } });
};
/* ---------- Habitación de los regalos ---------- */
// Cada colección tiene su balda; el osito de oro va con los de Navidad, que son menos
const BALDAS = Object.keys(GRUPOS).map(g => [...miembros(g).map(p => p.id), ...(g === 'Navidad' ? [TESORO.id] : [])]);
function montarHabitacion() {
  habitacion = crearHabitacion({
    entorno, dibujo, baldas: BALDAS, mover: (f, u, dt) => mover(f, u, dt, false), alSaltar: audio.suena.boton,
    async crear(id, padre) { await cargarModelo(id); const f = sacar(id, 0, 1.15, .95, esDorado(id), padre); f.ang0 = 0; f.base.visible = true; f.base.scale.setScalar(f.talla); return f; },
    quitar: retirar,
    alTocar(id) { const p = POR_ID[id]; (esDorado(id) ? audio.suena.campanas : audio.suena.piedra)(); $('letrero').textContent = esDorado(id) ? nombreDorado(p) : p.nombre; },
    alSalir(id) { const p = POR_ID[id]; audio.decir(`¡${p.un} ${esDorado(id) ? nombreDorado(p) : p.nombre}!`); }, // la misma frase que al sacarlo con la garra
    alGuardar() { $('letrero').textContent = ''; },
  });
}
let vuelveA = null; // de donde se entró: la colección o la máquina
async function entrarHabitacion(desde = null) {
  vuelveA = desde;
  const mios = [...CATALOGO.filter(p => guardado.col[p.id]), ...(guardado.tesoro ? [TESORO] : [])];
  $('coleccion').close(); enHabitacion = true; audio.motor(0); document.body.classList.add('cuarto'); encuadrar(); audio.suena.boton();
  if (!mios.length) audio.decir('Consigue regalos para llenar la habitación');
  await habitacion.llenar(mios.map(p => ({ id: p.id, foto: rutaFoto(p.id, esDorado(p.id)) })));
}
function salirHabitacion() { enHabitacion = false; habitacion.recoger(); document.body.classList.remove('cuarto'); encuadrar(); audio.suena.boton(); if (vuelveA === 'coleccion') abrirColeccion(); }
$('abreHabitacion').onclick = () => entrarHabitacion('coleccion'); $('vaHabitacion').onclick = () => { audio.despertar(); if (!acto) entrarHabitacion(); }; $('salirHabitacion').onclick = salirHabitacion;

/* ---------- La rueda: por unas piedrecitas salta una de las bolas de la urna ---------- */
// Sale de las de abajo, de las que no se ven: así es sorpresa. Entre las más escondidas, lo que aún no se tiene pesa el doble
function elegirBola() {
  const bolas = [...fisica.premios].filter(p => p.tipo === 'bola').map(p => ({ p, ve: fisica.aLaVista(p, camara.position), y: p.cuerpo.translation().y })).sort((a, b) => a.ve - b.ve || a.y - b.y);
  const tapadas = bolas.filter(b => !b.ve), lista = (tapadas.length ? tapadas : bolas.slice(0, 3)).map(b => b.p);
  const peso = lista.map(p => guardado.col[p.id] ? 1 : 2); let n = Math.random() * peso.reduce((a, b) => a + b, 0);
  return lista.find((_, i) => (n -= peso[i]) <= 0) ?? lista.at(-1);
}
// Al subir desde el fondo, la bola aparta a las que tiene encima
function abrirPaso({ x, y, z }) {
  for (const { cuerpo } of fisica.premios) {
    const c = cuerpo.translation(), dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz); if (d > 1.1 || c.y < y - .2) continue;
    const k = cuerpo.mass() * 2.2 * (1 - d / 1.5); cuerpo.applyImpulse({ x: dx / (d + .2) * k, y: k * .9, z: dz / (d + .2) * k }, true);
  }
}
const faltanPiedras = () => `Te faltan ${PRECIO_BOLA - guardado.piedras} piedrecitas. Juega con la garra para ganar más`;
function montarManeta() {
  maneta = crearManeta({
    grupo: mando.rueda, escena, camara, cromo, dibujo, piedra: geometriaPiedra(), precio: PRECIO_BOLA, suena: audio.suena,
    hayPiedras: () => guardado.piedras >= PRECIO_BOLA,
    alFaltar() { audio.suena.casi(); audio.decir(faltanPiedras()); },
    alDiente() { for (const { cuerpo } of fisica.premios) { const k = cuerpo.mass(); cuerpo.applyImpulse({ x: (Math.random() - .5) * k * 1.2, y: Math.random() ** 2 * k * 1.8, z: (Math.random() - .5) * k * 1.2 }, true); } },
    sacarBola() {
      const p = elegirBola(); if (!p) return null;
      const { x, y, z } = p.cuerpo.translation(), q = p.cuerpo.rotation(); fisica.quitar(p); abrirPaso({ x, y, z }); cargarModelo(p.id);
      guardado.piedras -= PRECIO_BOLA; dar(p.id, p.color); // se cobra y se guarda a la vez: si se cierra el juego, no se pierde nada
      return { color: p.color, posicion: new THREE.Vector3(x, y, z), giro: new THREE.Quaternion(q.x, q.y, q.z, q.w) };
    },
    alLlegar() { meter('bola'); if (cola.length) presentar({ ...cola.shift(), lanzada: true }); },
  });
}
$('ofertaSi').onclick = () => alComprar?.(); $('ofertaNo').onclick = () => { $('oferta').hidden = true; audio.suena.boton(); };
$('abreColeccion').onclick = () => { audio.despertar(); abrirColeccion(); };
$('abreTienda').onclick = () => { audio.despertar(); abrirTienda(); };
for (const b of document.querySelectorAll('.cierra')) b.onclick = () => b.closest('dialog').close();
function pintarSonido() { const s = guardado.sonido; $('ondas').toggleAttribute('hidden', !s); $('equis').toggleAttribute('hidden', s); $('sonido').setAttribute('aria-pressed', s); audio.activar(s); }
$('sonido').onclick = () => { guardado.sonido = !guardado.sonido; audio.despertar(); pintarSonido(); guardar(); };

/* ---------- Encuadre: que quepa toda la máquina en cualquier pantalla ---------- */
let anchoAnt = 0, altoAnt = 0;
function encuadrar() {
  const a = $('escena').clientWidth, h = $('escena').clientHeight; if (!a || !h) return;
  if (a !== anchoAnt || h !== altoAnt) { r.setPixelRatio(nitidez()); r.setSize(a, h, false); anchoAnt = a; altoAnt = h; }
  habitacion?.encuadrar(a, h);
  encuadrarMaquina(a, h);
  camSala.aspect = a / h; const tumbado = a > h && h < 520, ds = tumbado ? 6.7 : Math.max(9, 7.4 / Math.min(1, a / h * 1.05)); camSala.position.set(0, (tumbado ? .9 : .8) + ds * .24, ds); camSala.lookAt(0, tumbado ? .84 : .85, 0); camSala.updateProjectionMatrix();
}
// La cámara no se mueve nunca. Encuadra de la garra al borde de la urna, sin nada del mueble, y mira lo más desde arriba que
// puede sin tener que alejarse: así se ven mejor los premios y dónde cae la garra
function encuadrarMaquina(a, h) {
  camara.clearViewOffset(); camara.fov = 30;
  const junta = a < h && llenarAlto(a, h); document.body.classList.toggle('junta', junta); document.body.classList.toggle('lados', a >= h); pintarSala(); if (junta) return;
  let margen = Math.min(.24, 66 / h * 2); camara.aspect = a / h; // de margen, el hueco de los botones de arriba
  const puntos = [[-3.14, .1, 2.5], [3.14, .1, 2.5], [0, -.2, 2.65], [0, 4.1, -1.5]], v = new THREE.Vector3(), d = y => ajustar(camara, v.set(0, y, 1), puntos, margen);
  let y = .74; const cerca = d(y) * 1.03; while (y < 1.3 && d(y + .04) <= cerca) y += .04;
  while (margen < 1 && (margen += .03, d(y) <= cerca)); margen -= .03; // y si sobra alto, que sobre por arriba
  d(y);
  // Tumbado, los mandos van en dos paneles recortados por el propio marco de la urna: así siguen su misma perspectiva
  if (a >= h) { const p = $('palanca').getBoundingClientRect(), g = $('gordo').getBoundingClientRect(), mandos = p.width && g.width ? Math.max(p.right, a - g.left) + 12 : 0; /* ocultos (premio, habitación) no miden nada */ const s = $('lados').style, X = W + .24, Z = D + .22, en = (y, z) => { v.set(-X, y, z).project(camara); return [(v.x + 1) / 2 * a, (1 - v.y) / 2 * h]; };
    const abajo = en(-.1, Z), esquina = en(5.15, Z), fondo = en(5.15, -Z), cabe = Math.min(esquina[0], abajo[0]) > mandos - 10;
    const puntosPanel = cabe ? [[0, 0], [fondo[0], Math.min(0, fondo[1])], fondo, esquina, abajo, [abajo[0], h], [0, h]] : [[0, 0], [mandos, 0], [mandos, h], [0, h]];
    s.setProperty('--forma', `polygon(${puntosPanel.map(q => q.map(n => n.toFixed(1) + 'px').join(' ')).join(',')})`); }
}
// Con el móvil de pie, toda la pantalla es la máquina: la cabecera con los botones, la urna y el panel de mandos, de una pieza.
// La urna ocupa todo el ancho y va pegada al panel; la imagen se desplaza (setViewOffset) en vez de subir la cámara, para no achatarla
const CABECERA = 72; // lo mínimo que ocupan los botones
function llenarAlto(a, h) {
  camara.aspect = a / h; const puntos = [[-3.08, .1, 2.4], [3.08, .1, 2.4]], v = new THREE.Vector3();
  const en = (x, y, z) => (1 - v.set(x, y, z).project(camara).y) / 2 * h;
  const probar = (fov, y) => { camara.clearViewOffset(); camara.fov = fov; ajustar(camara, new THREE.Vector3(0, y, 1), puntos, 0, 6, 50); camara.setViewOffset(a, h, 0, en(0, -.1, 2.67) - h, a, h); camara.updateMatrixWorld(); return en(0, 5.25, -2.6); };
  let fov = 30, y = .9; if (probar(fov, y) < CABECERA) return camara.clearViewOffset(), false; // pantalla ancha: lo que falta es alto
  while (y < 1.5 && probar(fov, y + .05) >= CABECERA) y += .05; // primero, más desde arriba: se ve más suelo
  while (fov < 42 && probar(fov + 1, y) >= CABECERA) fov++;     // y luego, más cerca
  $('cabecera').style.height = Math.ceil(probar(fov, y)) + 3 + 'px'; return true;
}
function pintarSala() { // de una pieza, lo de alrededor de la urna es el propio mueble; si no, la sala
  const m = COSA[guardado.puesto.m] || COSA['m-rosa'], junta = ['junta', 'lados'].some(c => document.body.classList.contains(c));
  escena.background?.set(junta ? m.o : m.cielo ?? CIELO); suelaSala.visible = !junta;
}
new ResizeObserver(encuadrar).observe($('escena'));
let mando;

// Qué se ve en la consola. Lo que no se puede usar está apagado y parpadea lo que toca pulsar
function estadoMandos() {
  const u = usables(), jugando = modo() === 'garra', d = u.palanca ? rumbo() : { x: 0, y: 0 };
  return {
    palanca: { x: d.x, y: d.y, activo: u.palanca, luz: u.palanca && !d.x && !d.y }, prisa: u.palanca && quedan <= 5,
    garra: { dibujo: jugando ? 'bajar' : 'garra', color: jugando ? 'verde' : 'amarillo', activo: u.garra, hundido }, moneda: monedaT,
  };
}

/* ---------- Bucle ---------- */
let dtMando = 0, turno = false;
let antes = 0, lentos = 0, cuadros = 0, vivo = true;
function pintar(dt) {
  if (acto) { actuar(dt); r.clear(); r.render(sala, camSala); return; }
  if (enHabitacion) { if (habitacion.avanzar(dt)) { r.clear(); r.render(habitacion.escena, habitacion.camara); } return; } // si nada se mueve, no se dibuja
  avanzar(dt); maneta.avanzar(dt, usables().rueda); colocar();
  // Los mandos solo parpadean si nadie los toca: basta con dibujarlos en fotogramas alternos
  dtMando += dt; turno = !turno; if (turno || dedo !== null || hundido || maneta.viva || monedaT >= 0) { const d = dtMando; dtMando = 0; mando.pintar(d, estadoMandos()); }
  const t = performance.now() / 1000; bombillas.forEach((m, i) => m.emissiveIntensity = calma ? 1 : (Math.floor(t * 2) + i) % 2 ? 1.5 : .25);
  r.clear(); r.render(escena, camara);
}
function bucle(ahora) {
  if (!vivo) return; requestAnimationFrame(bucle);
  const ms = ahora - antes; antes = ahora; if (document.querySelector('dialog[open]')) return;
  pintar(Math.min(.1, ms / 1000));
  // Si el móvil va justo, baja un poco la calidad
  if (ms < 200 && ++cuadros) { if (ms > 27) lentos++; if (cuadros >= 45) { if (lentos > 25) bajarCalidad(); cuadros = lentos = 0; } }
}
function bajarCalidad() {
  if (nivel >= NIVELES.length - 1) return;
  nivel++; aplicarNivel(); try { localStorage.setItem(CLAVE_NIVEL, JSON.stringify({ nivel, cuando: Date.now() })); } catch {}
}
// Descarga los modelos sin prisa para poder jugar luego sin conexión; los guarda sw.js. En la app ya vienen dentro
async function guardarModelos() {
  if (window.Garra || !navigator.serviceWorker?.controller) return;
  for (const p of CATALOGO) { if (p.tipo === 'bola' && !await caches.match(rutaModelo(p.id))) await fetch(rutaModelo(p.id)).then(x => x.blob()).catch(() => {}); }
}

async function empezar() {
  const barra = $('barra').firstElementChild;
  const [f] = await Promise.all([crearFisica(), document.fonts?.load('900 100px Grandstander', 'La garra').catch(() => {})]);
  fisica = f; jugada = new Jugada(f);
  mando = crearMando($('lienzoMando'), $('palanca'), $('rueda'), $('gordo')); maquina(); dibujarGarra(); fundirFijas(); barra.style.width = '30%'; montarManeta(); montarHabitacion(); vestir();
  piedras = new THREE.InstancedMesh(geometriaPiedra(), new THREE.MeshPhysicalMaterial({ roughness: .12, clearcoat: 1, clearcoatRoughness: .05 }), N_PIEDRAS + 8);
  for (let i = 0; i < N_PIEDRAS + 8; i++) piedras.setColorAt(i, new THREE.Color(COLORES_PIEDRA[i % 6])); piedras.castShadow = piedras.receiveShadow = true; piedras.frustumCulled = false; escena.add(piedras);
  const g = fisica.garra; g.y = 9; g.x = -8; // la garra se aparta mientras se llena la máquina
  const lista = [...Array(N_BOLAS).fill('bola'), ...Array(N_PELUCHES).fill('peluche'), ...Array(N_PIEDRAS).fill('piedra')].sort(() => Math.random() - .5);
  for (let i = 0; i < lista.length; i++) { meter(lista[i], 2.2 + Math.random() * 2); for (let k = 0; k < 14; k++) jugada.paso(); if (i % 8 === 0) { barra.style.width = 35 + i / lista.length * 60 + '%'; await new Promise(s => setTimeout(s)); } }
  for (let k = 0; k < 200; k++) jugada.paso();
  g.x = CENTRO.x; g.z = CENTRO.z; for (let k = 0; k < 60; k++) jugada.paso();
  while (g.y > ARRIBA) fisica.paso(0, 0, -5);
  g.y = ARRIBA; for (let k = 0; k < 120; k++) jugada.paso();
  for (const p of [...fisica.premios]) if (p.cuerpo.translation().y < -.3) { p.cuerpo.setTranslation({ x: 1, y: 3, z: 0 }, true); p.cuerpo.setLinvel({ x: 0, y: 0, z: 0 }, true); }
  darDorados(); darTesoro(); aplicarNivel(); pintarContadores(); pintarSonido(); pintarBoton();
  $('carga').remove(); $('arriba').hidden = false; pintar(0); requestAnimationFrame(t => { antes = t; bucle(t); });
}
await empezar();
audio.prepararVoz();
precargarFotos();
setTimeout(guardarModelos, 8000);
console.info('JUEGO LISTO');
// Botón «atrás» de Android: cierra lo que haya abierto; devuelve false si ya no queda nada
window.garraAtras = () => {
  if (!$('oferta').hidden && $('tienda').open) { $('oferta').hidden = true; return true; }
  const d = document.querySelector('dialog[open]'); if (d) { d.close(); return true; }
  if (acto) { terminar(); return true; }
  if (enHabitacion) { salirHabitacion(); return true; }
  return false;
};
// Para probar el juego desde la consola del navegador
window.garra = { hacerFotos, get habitacion() { return habitacion; }, entrarHabitacion, get maneta() { return maneta; }, get modo() { return modo(); }, camara, cola, cabeza, dedos, entorno, THREE, get fisica() { return fisica; }, get jugada() { return jugada; }, get acto() { return acto; }, pintar, presentar, dar, terminar, pulsar, apretadas, guardado, set palanca(p) { palanca = p; }, get quedan() { return quedan; }, r, parar() { vivo = false; }, pagar() { pagada = true; pintarBoton(); } };
