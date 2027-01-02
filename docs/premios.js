// Catálogo de premios y cómo se construye cada uno en 3D.
// Para añadir un modelo nuevo: guarda su .glb en modelos/ como {"glb": base64} y añade una línea en CATALOGO.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PELUCHE } from './fisica.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Cada colección: cómo se mueven sus figuras y de qué color es la tarima
export const GRUPOS = {
  'Granja': { modo: 'andar', suelo: '#7ed957' }, 'Bosque': { modo: 'andar', suelo: '#3fae5a' }, 'Dinosaurios': { modo: 'andar', suelo: '#e2b45c' },
  'Cochecitos': { modo: 'rodar', suelo: '#8b93a3' }, 'Mar': { modo: 'nadar', suelo: '#1fa3e6' }, 'Barcos': { modo: 'flotar', suelo: '#1fa3e6' },
  'Espacio': { modo: 'andar', suelo: '#9a86ee' }, 'Mini peluches': { modo: 'botar', suelo: '#ff9ec4' }, 'Navidad': { modo: 'botar', suelo: '#f4f9ff' },
};
// [id, nombre, artículo, modo propio si es distinto al de su colección]; peluches = van sueltos, el resto dentro de una bola
const LISTA = {
  'Granja': [['caballo', 'Caballo', 'un'], ['vaca', 'Vaca', 'una'], ['burro', 'Burrito', 'un'], ['alpaca', 'Alpaca', 'una'], ['husky', 'Perrito', 'un'], ['shiba', 'Perrita', 'una']],
  'Bosque': [['zorro', 'Zorro', 'un'], ['lobo', 'Lobo', 'un'], ['ciervo', 'Ciervo', 'un'], ['cierva', 'Cierva', 'una']],
  'Dinosaurios': [['tiranosaurio', 'Tiranosaurio', 'un'], ['triceratops', 'Triceratops', 'un'], ['estegosaurio', 'Estegosaurio', 'un'], ['cuellilargo', 'Cuellilargo', 'un'], ['velociraptor', 'Velociraptor', 'un'], ['parasaurio', 'Parasaurio', 'un']],
  'Cochecitos': [['cocherojo', 'Coche rojo', 'un'], ['cocheamarillo', 'Coche amarillo', 'un'], ['cocheverde', 'Coche verde', 'un'], ['cochemorado', 'Coche morado', 'un'], ['moto', 'Moto', 'una']],
  'Mar': [['pezpayaso', 'Pez payaso', 'un'], ['pezazul', 'Pez azul', 'un'], ['pezglobo', 'Pez globo', 'un'], ['delfin', 'Delfín', 'un'], ['ballena', 'Ballena', 'una'], ['tiburon', 'Tiburón', 'un']],
  'Barcos': [['velero', 'Velero', 'un'], ['crucero', 'Crucero', 'un'], ['barcogrande', 'Barco de velas', 'un'], ['barcovikingo', 'Barco vikingo', 'un']],
  'Espacio': [['astroabeja', 'Astronauta abeja', 'una'], ['astroflamenco', 'Astronauta flamenco', 'un'], ['astrorana', 'Astronauta rana', 'una'], ['astropanda', 'Astronauta panda', 'un'], ['naveabeja', 'Nave amarilla', 'una', 'volar'], ['naverana', 'Nave verde', 'una', 'volar']],
  'Mini peluches': [['conejo', 'Conejo', 'un'], ['oso', 'Osito', 'un'], ['panda', 'Panda', 'un'], ['gato', 'Gatito', 'un'], ['pinguino', 'Pingüino', 'un'], ['rana', 'Rana', 'una'], ['unicornio', 'Unicornio', 'un'], ['elefante', 'Elefante', 'un']],
  'Navidad': [['reno', 'Reno', 'un'], ['nieve', 'Muñeco de nieve', 'un'], ['osonavidad', 'Osito con gorro', 'un'], ['pollito', 'Pollito con bufanda', 'un']],
};
export const CATALOGO = Object.entries(LISTA).flatMap(([grupo, l]) => l.map(([id, nombre, un, modo]) => ({ id, nombre, un, grupo, modo: modo ?? GRUPOS[grupo].modo, tipo: GRUPOS[grupo].modo === 'botar' ? 'peluche' : 'bola' })));
// El premio por tener todas las colecciones. No está en CATALOGO: ni sale en las máquinas ni cuenta en el total
export const TESORO = { id: 'osooro', nombre: 'Osito de oro', un: 'un', grupo: 'Tesoro', modo: 'botar', tipo: 'peluche' };
export const TARIMA_TESORO = '#8b4fe0';
// Colores de juguete para los modelos que vienen muy apagados (nombre del material: color)
const TONOS = {
  triceratops: { Purple: '#7a4fd0', LightBrown: '#cdb2ff', Brown: '#ffe2a0' },
  tiranosaurio: { Green: '#2fa345', LightGreen: '#93d64f', LightYellow: '#fff0b0', Red: '#e8364a' },
  estegosaurio: { LightBrown: '#ffc67a', Brown: '#f58a2c', DarkBrown: '#d8402f' },
  cuellilargo: { Material: '#b8ecec', Brown: '#1f93c4' },
  velociraptor: { LightBrown: '#ffd27a', Brown: '#df3f3f' },
  zorro: { Main: '#f07a24', Main_Light: '#fff4e2' }, vaca: { Main: '#a3602c', Main_Light: '#fff3e0', Muzzle: '#f2a88c' },
  burro: { Main: '#8d9bb0', Main_Light: '#eef1f5', Main_Dark: '#5b6678', Hair: '#4a5364' }, shiba: { Main: '#e8a04a', Main_Light: '#fff6e6' },
  lobo: { Main: '#66758c', Main_Light: '#dfe6ee' }, ciervo: { Material: '#b87337', 'Material.003': '#f7e3c2', 'Material.010': '#8a5427', 'Material.001': '#5b4028' },
  cierva: { Main: '#d08a52', Main_Light: '#ffecd0', Main_Dark: '#9c6238' }, parasaurio: { Green: '#e0559a', LightGreen: '#ff9ac6', LightYellow: '#ffe8b8', Red: '#ffffff' },
  pezpayaso: { Clownfish_Main: '#ff7a1a', Clownfish_Light: '#ffffff', Clownfish_Dark: '#2b2b33' }, pezazul: { BlueTang_Main: '#1c6cf0', BlueTang_Fins: '#ffd21f' },
  pezglobo: { Pufferfish_Main: '#ffcf3d', Pufferfish_Light: '#fff6d2', Puffefish_Black: '#8a6420' }, delfin: { Top: '#5fa8e0', Bottom: '#eef6fc' }, ballena: { Top: '#4f63d6', Bottom: '#dfe6ff' }, tiburon: { Top: '#5d8199', Bottom: '#f4f7f9' },
  velero: { DarkWood: '#a5562c', LightWood: '#e09a55', Sail: '#fff3dc' }, crucero: { F2F2F2: '#ffffff', Black: '#24406e' }, barcogrande: { Fabric: '#fff6e2', DarkRed: '#e23a48' }, barcovikingo: { Red: '#e8404a', White: '#ffffff' },
  alpaca: { Main_Light: '#f6dfb8', Main: '#d9a86a' }, husky: { Material: '#6b7788', 'Material.001': '#ffffff' },
};
export const POR_ID = Object.fromEntries([...CATALOGO, TESORO].map(p => [p.id, p]));

/* ---------- Peluches ---------- */
const NEGRO = '#17130f';
let finura = [14, 10]; // lados de las esferas: lo ajusta crearPeluche
// Una pieza: esfera estirada en una posición, con su color y su largo de pelo
function pieza(x, y, z, rx, ry, rz, color, pelo = 1, giro = 0, forma) {
  const g = (forma ?? new THREE.SphereGeometry(1, ...finura)).toNonIndexed();
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, giro)), new THREE.Vector3(rx, ry, rz)));
  const n = g.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3), p = new Float32Array(n).fill(pelo);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('pelo', new THREE.BufferAttribute(p, 1));
  return g;
}
const cono = () => new THREE.ConeGeometry(1, 2, 12, 2);
const dos = f => [f(-1), f(1)];

function cuerpo(c, { tripa = c, manos = c, pies = c, morro = tripa, nariz = NEGRO, ojos = true, mejillas = '#ff9aa8' } = {}) {
  const p = [
    pieza(0, .2, 0, .345, .31, .31, c), pieza(0, -.25, 0, .29, .31, .27, c),
    pieza(0, -.25, .095, .22, .24, .235, tripa),
    ...dos(s => pieza(s * .29, -.16, .09, .095, .17, .095, manos, 1, s * .55)),
    ...dos(s => pieza(s * .17, -.46, .15, .12, .115, .16, pies)),
  ];
  if (morro) p.push(pieza(0, .12, .25, .135, .1, .1, morro, .5));
  if (nariz) p.push(pieza(0, .16, .345, .04, .03, .025, nariz, 0));
  if (ojos) p.push(...dos(s => pieza(s * .14, .235, .298, .042, .05, .038, NEGRO, 0)), ...dos(s => pieza(s * .14 + .012, .254, .331, .012, .012, .01, '#ffffff', 0)));
  if (mejillas) p.push(...dos(s => pieza(s * .215, .14, .225, .05, .035, .03, mejillas, .25)));
  return p;
}

const bufanda = c => [pieza(0, -.055, .02, .275, .27, .26, c, .35, 0, new THREE.TorusGeometry(1, .26, 8, 20).rotateX(Math.PI / 2)), pieza(.13, -.2, .33, .06, .15, .035, c, .35, .12)];
const PELUCHES = {
  conejo: () => [...cuerpo('#f4c9d6', { tripa: '#fff4f4', nariz: '#e8607f' }),
    ...dos(s => pieza(s * .13, .64, -.02, .085, .25, .06, '#f4c9d6', 1, -s * .16)),
    ...dos(s => pieza(s * .13, .63, .03, .045, .18, .035, '#ffe9ec', .3, -s * .16)), pieza(0, -.33, -.28, .1, .1, .1, '#ffffff')],
  oso: () => [...cuerpo('#a8683a', { tripa: '#e8bf8c' }),
    ...dos(s => pieza(s * .25, .45, 0, .115, .115, .07, '#a8683a')), ...dos(s => pieza(s * .25, .45, .045, .065, .065, .04, '#e8bf8c', .4))],
  panda: () => [...cuerpo('#fbfaf6', { manos: '#2a2624', pies: '#2a2624' }),
    ...dos(s => pieza(s * .25, .45, 0, .11, .11, .07, '#2a2624')), ...dos(s => pieza(s * .145, .225, .235, .085, .1, .06, '#2a2624', .3, s * .5))],
  gato: () => [...cuerpo('#8f98a8', { tripa: '#eef0f3', nariz: '#ee7d8e' }),
    ...dos(s => pieza(s * .21, .49, 0, .11, .12, .06, '#8f98a8', .7, -s * .3, cono())),
    ...dos(s => pieza(s * .21, .48, .035, .06, .07, .04, '#f4b3bd', .2, -s * .3, cono())),
    ...[-1, 0, 1].map(k => pieza(k * .08, .47, .12, .02, .035, .1, '#596274', .6)), pieza(.2, -.3, -.3, .07, .2, .07, '#8f98a8', 1, -.6)],
  pinguino: () => [...cuerpo('#2c3e63', { tripa: '#ffffff', morro: null, nariz: null, pies: '#ff9d2e', manos: '#2c3e63' }),
    ...dos(s => pieza(s * .115, .18, .15, .155, .175, .19, '#ffffff', .9)),
    ...dos(s => pieza(s * .13, .235, .345, .045, .047, .03, NEGRO, 0)), pieza(0, .14, .36, .065, .04, .075, '#ff9d2e', 0)],
  rana: () => [...cuerpo('#63b83f', { tripa: '#dff0a8', morro: null, nariz: null, ojos: false }),
    ...dos(s => pieza(s * .17, .46, .06, .115, .115, .1, '#63b83f', .7)), ...dos(s => pieza(s * .17, .475, .125, .075, .078, .05, '#ffffff', 0)),
    ...dos(s => pieza(s * .165, .475, .165, .04, .045, .025, NEGRO, 0)),
    pieza(0, .16, .265, .13, .13, .05, '#2f6f20', 0, Math.PI, new THREE.TorusGeometry(1, .1, 5, 12, Math.PI))],
  unicornio: () => [...cuerpo('#fdfbff', { tripa: '#fdfbff', morro: '#f7cfe4', nariz: null, pies: '#c9a4ee', manos: '#fdfbff' }),
    pieza(0, .6, .12, .05, .15, .05, '#ffc832', 0, 0, cono()), ...dos(s => pieza(s * .22, .47, 0, .07, .11, .05, '#fdfbff', .6, -s * .35)),
    ...['#ff8fbf', '#b98cf2', '#6fc6f5', '#7fe0b8'].map((c, i) => pieza(0, .5 - i * .15, -.16 - Math.sin(i / 3 * 3) * .13, .12, .13, .12, c, 1.4)),
    pieza(.09, .48, .16, .09, .07, .08, '#ff8fbf', 1.3), pieza(0, -.32, -.3, .09, .16, .09, '#b98cf2', 1.4)],
  reno: () => [...cuerpo('#b5753f', { tripa: '#f0cfa0', morro: '#f0cfa0', nariz: null }), pieza(0, .16, .36, .062, .055, .05, '#f0182f', 0),
    ...dos(s => pieza(s * .3, .4, 0, .12, .06, .05, '#b5753f', .7, s * .4)),
    ...dos(s => pieza(s * .15, .6, 0, .028, .17, .028, '#6d4322', 0, -s * .3)), ...dos(s => pieza(s * .25, .62, 0, .024, .09, .024, '#6d4322', 0, -s * 1.0)), ...dos(s => pieza(s * .11, .67, 0, .022, .07, .022, '#6d4322', 0, s * .5)),
    ...bufanda('#e3203a')],
  nieve: () => [...cuerpo('#ffffff', { morro: null, nariz: null }), pieza(0, .16, .42, .045, .15, .045, '#ff8a1f', 0, 0, cono().rotateX(Math.PI / 2).scale(1, .3, 1)),
    ...[0, 1].map(i => pieza(0, -.2 - i * .13, .34, .032, .032, .02, NEGRO, 0)), ...bufanda('#1fa35a'),
    pieza(0, .47, 0, .33, .03, .33, '#26222b', 0), pieza(0, .62, 0, .22, .16, .22, '#26222b', 0, 0, new THREE.CylinderGeometry(1, 1, 2, 20)), pieza(0, .52, 0, .228, .035, .228, '#e3203a', 0, 0, new THREE.CylinderGeometry(1, 1, 2, 20))],
  osonavidad: () => [...cuerpo('#f3e3c8', { tripa: '#fffaf0' }), ...dos(s => pieza(s * .27, .4, 0, .1, .1, .07, '#f3e3c8')),
    pieza(0, .45, 0, .27, .065, .26, '#ffffff', 1.2), pieza(.02, .62, -.01, .22, .18, .21, '#e3203a', .5, -.12, cono()), pieza(.07, .82, -.02, .075, .075, .075, '#ffffff', 1.3), ...bufanda('#e3203a')],
  pollito: () => [...cuerpo('#ffd23a', { tripa: '#ffe88a', morro: null, nariz: null, pies: '#ff9320' }), pieza(0, .15, .35, .07, .045, .07, '#ff9320', 0),
    ...[-1, 0, 1].map(k => pieza(k * .05, .54, 0, .03, .09, .03, '#ffd23a', 1, -k * .5)), ...bufanda('#2f8df0')],
  osooro: () => [...cuerpo('#ffb81f', { tripa: '#ffd873', nariz: '#5a2a00', mejillas: null }),
    ...dos(s => pieza(s * .27, .42, 0, .115, .115, .07, '#ffb81f')), ...dos(s => pieza(s * .27, .42, .045, .065, .065, .04, '#ffd873')),
    // corona: aro, cinco puntas y sus joyas
    pieza(0, .53, 0, .2, .055, .2, '#ffd12e', 0, 0, new THREE.CylinderGeometry(1, .92, 2, 28)),
    ...[0, 1, 2, 3, 4].flatMap(i => { const a = Math.PI / 2 + i * Math.PI * 2 / 5, x = Math.cos(a) * .165, z = Math.sin(a) * .165;
      return [pieza(x, .64, z, .09, .12, .09, '#ffd12e', 0, 0, cono()), pieza(x * 1.05, .77, z * 1.05, .035, .035, .035, i % 2 ? '#1f8fe8' : '#f0182f', 0), pieza(x * 1.22, .53, z * 1.22, .035, .035, .035, i % 2 ? '#f0182f' : '#1f8fe8', 0)]; })],
  elefante: () => [...cuerpo('#8fb6d8', { tripa: '#c6dcee', morro: null, nariz: null }),
    ...dos(s => pieza(s * .39, .24, -.03, .19, .23, .05, '#8fb6d8', .8)), ...dos(s => pieza(s * .39, .24, .015, .13, .165, .03, '#f6b9c6', .3)),
    ...[0, 1, 2, 3, 4].map(i => pieza(0, .13 - i * .065, .33 + Math.sin(i / 4 * 2.2) * .09, .075 - i * .006, .07, .075 - i * .006, '#8fb6d8', .5))],
};

// El pelito: varias capas de la misma figura, cada una un poco más hinchada y con más huecos.
// Es el único material que descarta puntos. Los ojos, la nariz y lo demás sin pelo van aparte, con un material corriente:
// cuando compartían este, en el Galaxy S25 no se veían.
function materialPelo() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float pelo;attribute float capa;varying float vCapa;varying vec3 vP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vCapa=capa;vP=position;
        transformed+=normalize(normal)*pelo*capa*.045;transformed.y-=pelo*capa*capa*.012;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vCapa;varying vec3 vP;
        float azar(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q=vP*34.;float h=azar(floor(q));
        if(h<vCapa*.85||length(fract(q)-.5)>.78-.45*vCapa)discard;
        diffuseColor.rgb*=mix(.7,1.12,vCapa)*(.9+.2*h);`);
  };
  return m;
}
// Dos versiones de cada peluche: la fina, para enseñarlo solo, y la ligera, para los que hay sueltos en la máquina.
// Cada capa de pelo vuelve a dibujar el peluche entero, así que capas y lados son lo que más pesa en un móvil.
const FINO = { lados: [14, 10], capas: 7 }, LIGERO = { lados: [10, 7], capas: 4 };
export const capasDePelo = { n: LIGERO.capas }; // capas de los ligeros: baja si el móvil va justo
const oro = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .6, roughness: .24, emissive: '#5a3400' }); // el tesoro no lleva pelito: brilla
const pelo = materialPelo(), fondo = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), liso = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .18 }), geometrias = {};
// Versión dorada de cualquier material: cada color pasa a un tono de oro más claro o más oscuro, así se siguen viendo la cara y los detalles
const dorados = new Map();
function dorar(mat) {
  if (!dorados.has(mat)) {
    const m = mat.clone(), antes = Object.hasOwn(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null;
    m.metalness = .6; m.roughness = .3; m.emissive.set('#4a2a00');
    m.onBeforeCompile = (s, r) => {
      antes?.(s, r);
      s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `float luz=sqrt(dot(diffuseColor.rgb,vec3(.3,.59,.11)));
        diffuseColor.rgb=mix(mix(vec3(.07,.02,0.),vec3(.85,.4,.02),smoothstep(.05,.45,luz)),vec3(1.,.72,.2),smoothstep(.45,1.,luz));
        #include <roughnessmap_fragment>`);
    };
    m.customProgramCacheKey = () => 'oro' + (antes ? '-pelo' : '');
    dorados.set(mat, m);
  }
  return dorados.get(mat);
}
/** Geometrías de un peluche: `liso` = ojos, nariz, sombreros…; `fondo` = la figura bajo el pelo, más oscura; `pelito` = lo que se repite en cada capa */
function geometriasPeluche(id, fino) {
  return geometrias[id + fino] ??= (() => {
    const { lados, capas } = fino ? FINO : LIGERO; finura = lados;
    const piezas = PELUCHES[id](), conPelo = g => g.attributes.pelo.array[0] > 0, liso = mergeGeometries(piezas.filter(g => !conPelo(g))), fondo = mergeGeometries(piezas.filter(conPelo));
    const pelito = fondo.clone(); pelito.setAttribute('capa', new THREE.InstancedBufferAttribute(Float32Array.from({ length: capas }, (_, i) => (i + 1) / capas), 1));
    if (id !== TESORO.id) { const c = fondo.attributes.color.array; for (let i = 0; i < c.length; i++) c[i] *= .7; }
    return { liso, fondo, pelito, capas };
  })();
}
function crearPeluche(id, fino = false, dorado = false) {
  const g = geometriasPeluche(id, fino), o = new THREE.Group(), esTesoro = id === TESORO.id, mat = m => esTesoro ? oro : dorado ? dorar(m) : m;
  for (const m of [new THREE.Mesh(g.liso, mat(liso)), new THREE.Mesh(g.fondo, mat(fondo))]) { m.castShadow = m.receiveShadow = true; o.add(m); }
  if (esTesoro) return o;
  const f = new THREE.InstancedMesh(g.pelito, mat(pelo), g.capas), I = new THREE.Matrix4();
  for (let i = 0; i < g.capas; i++) f.setMatrixAt(i, I);
  if (!fino) { f.count = capasDePelo.n; f.userData.pelo = true; }
  f.receiveShadow = true; f.frustumCulled = false; o.add(f);
  return o;
}

/* ---------- Modelos de las bolas ---------- */
// Cada modelo se descarga y se prepara la primera vez que hace falta, no al empezar: en las máquinas solo se ven bolas cerradas.
const modelos = {}, pedidos = {};
let lector = null;
/** Deja listo el modelo de un premio. Nunca falla: si no se puede descargar, figuraViva enseña su foto */
export function cargarModelo(id) {
  if (POR_ID[id].tipo === 'peluche') return Promise.resolve();
  return pedidos[id] ??= preparar(id).catch(e => { console.warn('No se pudo cargar', id, e); delete pedidos[id]; });
}
async function preparar(id) {
  lector ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const g = await lector.parseAsync(Uint8Array.from(atob((await (await fetch(rutaModelo(id))).json()).glb), c => c.charCodeAt(0)).buffer, '');
  const caja = new THREE.Box3(), v = new THREE.Vector3(), clip = g.animations.find(a => a.name === 'quieto') ?? g.animations[0];
  if (clip) { const m = new THREE.AnimationMixer(g.scene); m.clipAction(clip).play(); m.update(.01); }
  g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    for (let i = 0; i < o.geometry.attributes.position.count; i++) caja.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld));
    const tono = TONOS[id]?.[o.material.name]; if (tono) o.material.color.set(tono);
    o.material.metalness = 0; o.material.roughness = o.material.name === 'vehiculo' ? .35 : .6;
    o.castShadow = true; o.frustumCulled = false;
  });
  modelos[id] = { escena: g.scene, clips: g.animations, caja, talla: caja.getSize(new THREE.Vector3()), centro: caja.getCenter(new THREE.Vector3()) };
}
export const rutaModelo = id => `modelos/${id}.json`;
/** El modelo es uno solo: antes de enseñarlo se le ponen sus materiales normales o los de oro */
function pintarModelo(id, dorado) { modelos[id].escena.traverse(o => { if (o.isMesh) { o.userData.normal ??= o.material; o.material = dorado ? dorar(o.userData.normal) : o.userData.normal; } }); }
export const rutaFoto = (id, dorado = false) => `fotos/${dorado ? 'oro-' : ''}${id}.webp`; // se generan con herramientas/fotos.mjs
const imagenes = {};
/** Trae todas las fotos a memoria: el láser las enseña al momento y sirven de repuesto si falta un modelo */
export function precargarFotos() { for (const id in POR_ID) (imagenes[id] = new Image()).src = rutaFoto(id); }
export const peluche = id => { const o = crearPeluche(id); o.scale.setScalar(PELUCHE); return o; };

// Figura quieta, centrada y del tamaño pedido, para las fotos. El modelo tiene que estar cargado
export function figuraQuieta(id, talla, dorado = false) {
  if (POR_ID[id].tipo === 'peluche') return crearPeluche(id, true, dorado);
  pintarModelo(id, dorado);
  const m = modelos[id], g = new THREE.Group(), k = talla / m.talla.length();
  m.escena.scale.setScalar(k); m.escena.position.copy(m.centro).multiplyScalar(-k); g.add(m.escena);
  return g;
}
// Figura para la presentación: con los pies en el suelo y sus animaciones
export function figuraViva(id, dorado = false) {
  const g = new THREE.Group();
  if (POR_ID[id].tipo === 'peluche') { const p = crearPeluche(id, true, dorado); p.scale.setScalar(2.05); p.position.y = 1.2; g.add(p); return { obj: g, info: POR_ID[id] }; }
  if (!modelos[id]) { // sin conexión y sin haberlo visto antes: su foto, dando botes
    const t = new THREE.Texture(imagenes[id]); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, toneMapped: false }));
    f.position.y = 1.1; g.add(f); return { obj: g, info: { ...POR_ID[id], modo: 'botar' } };
  }
  pintarModelo(id, dorado);
  const m = modelos[id], k = Math.min(2.3 / Math.max(m.talla.x, m.talla.z), 2 / m.talla.y);
  m.escena.scale.setScalar(k); m.escena.position.set(-m.centro.x * k, -m.caja.min.y * k, -m.centro.z * k);
  g.add(m.escena);
  const mezcla = new THREE.AnimationMixer(m.escena), acc = Object.fromEntries(m.clips.map(c => [c.name, mezcla.clipAction(c)])), ruedas = [];
  m.escena.traverse(o => { if (/^wheel/.test(o.name)) ruedas.push(o); });
  mezcla.stopAllAction();
  return { obj: g, mezcla, acc, ruedas, info: POR_ID[id] };
}

/* ---------- Bolas ---------- */
export const COLORES_BOLA = ['#f0304a', '#ff9417', '#ffd021', '#21b573', '#1f8fe8', '#9a4fe0', '#ff6fae'];
const R = .44;
// Bola cerrada y opaca: media de color con su aro y media blanca. Lo que lleva dentro no se ve hasta que se abre
const media = arriba => new THREE.SphereGeometry(R, 28, 9, 0, Math.PI * 2, arriba ? 0 : Math.PI / 2, Math.PI / 2);
const geoArriba = media(true), geoAbajo = mergeGeometries([media(false), new THREE.TorusGeometry(R - .002, .02, 6, 28).rotateX(Math.PI / 2)]);
const matAbajo = new THREE.MeshStandardMaterial({ roughness: .22, side: THREE.DoubleSide }), matArriba = new THREE.MeshStandardMaterial({ color: '#fff6ea', roughness: .2, side: THREE.DoubleSide });
const tinte = COLORES_BOLA.map(c => new THREE.Color(c)), matColor = tinte.map(c => { const m = matAbajo.clone(); m.color.copy(c); return m; });
/** Una bola suelta con sus dos mitades por separado, para poder abrirla */
export function crearBola(color) {
  const g = new THREE.Group(), abajo = new THREE.Mesh(geoAbajo, matColor[color]), arriba = new THREE.Mesh(geoArriba, matArriba);
  for (const m of [abajo, arriba]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  g.userData = { abajo, arriba };
  return g;
}
/** Muchas bolas cerradas dibujadas de una vez: dos llamadas a la gráfica en total, haya las que haya */
export function crearMonton(max, escala = 1) {
  const grupo = new THREE.Group(), partes = [new THREE.InstancedMesh(geoAbajo, matAbajo, max), new THREE.InstancedMesh(geoArriba, matArriba, max)];
  for (const m of partes) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grupo.add(m); }
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3().setScalar(escala);
  return {
    grupo,
    /** `bolas` = lista de { cuerpo, color }, con el cuerpo de la física */
    colocar(bolas) {
      bolas.forEach(({ cuerpo, color }, i) => { m4.compose(p.copy(cuerpo.translation()), q.copy(cuerpo.rotation()), s); for (const m of partes) m.setMatrixAt(i, m4); partes[0].setColorAt(i, tinte[color]); });
      for (const m of partes) { m.count = bolas.length; m.instanceMatrix.needsUpdate = true; }
      if (partes[0].instanceColor) partes[0].instanceColor.needsUpdate = true;
    },
  };
}

export function geometriaPiedra() {
  const g = new THREE.IcosahedronGeometry(.165, 2), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + .1 * Math.sin(v.x * 17 + 1) * Math.cos(v.z * 14) + .07 * Math.sin(v.y * 21);
    p.setXYZ(i, v.x * k * 1.12, v.y * k * .82, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}
export const COLORES_PIEDRA = ['#38b6ff', '#ff5d8f', '#7be04f', '#ffc21a', '#a56bff', '#ff7a3c'];
