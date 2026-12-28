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
// Una pieza: esfera estirada en una posición, con su color y su largo de pelo
function pieza(x, y, z, rx, ry, rz, color, pelo = 1, giro = 0, forma) {
  const g = (forma ?? new THREE.SphereGeometry(1, 14, 10)).toNonIndexed();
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
  if (ojos) p.push(...dos(s => pieza(s * .14, .235, .29, .042, .05, .035, NEGRO, 0)), ...dos(s => pieza(s * .14 + .012, .254, .32, .012, .012, .01, '#ffffff', 0)));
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

// Material de pelito: varias capas de la misma figura, cada una un poco más hinchada y con más huecos
function materialPelo() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float pelo;\n#ifdef USE_INSTANCING\nattribute float capa;\n#endif\nvarying float vPelo;varying float vCapa;varying vec3 vP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vCapa=capa;
        #else
        vCapa=0.;
        #endif
        vPelo=pelo;vP=position;
        transformed+=normalize(normal)*pelo*vCapa*.045;transformed.y-=pelo*vCapa*vCapa*.012;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vPelo;varying float vCapa;varying vec3 vP;
        float azar(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q=vP*34.;float h=azar(floor(q));
        if(vCapa>0.){if(vPelo<.01||h<vCapa*.85||length(fract(q)-.5)>.78-.45*vCapa)discard;}
        if(vPelo>.01)diffuseColor.rgb*=mix(.7,1.12,vCapa)*(.9+.2*h);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(vPelo<.01)roughnessFactor=.18;');
  };
  return m;
}
const CAPAS = 7;
export const capasDePelo = { n: CAPAS };
const oro = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .6, roughness: .24, emissive: '#5a3400' }); // el tesoro no lleva pelito: brilla
const pelo = materialPelo(), geoPeluche = {}, geoPelo = {};
function crearPeluche(id) {
  if (!geoPeluche[id]) {
    const g = geoPeluche[id] = mergeGeometries(PELUCHES[id]());
    g.computeBoundingSphere();
    const gi = geoPelo[id] = g.clone();
    gi.setAttribute('capa', new THREE.InstancedBufferAttribute(Float32Array.from({ length: CAPAS }, (_, i) => (i + 1) / CAPAS), 1));
  }
  const o = new THREE.Group(), base = new THREE.Mesh(geoPeluche[id], id === TESORO.id ? oro : pelo);
  base.castShadow = base.receiveShadow = true;
  if (id === TESORO.id) { o.add(base); return o; }
  const f = new THREE.InstancedMesh(geoPelo[id], pelo, CAPAS);
  const I = new THREE.Matrix4(); for (let i = 0; i < CAPAS; i++) f.setMatrixAt(i, I);
  f.count = capasDePelo.n; f.receiveShadow = true; f.frustumCulled = false; f.userData.pelo = true;
  o.add(base, f);
  return o;
}

/* ---------- Modelos de las bolas ---------- */
const modelos = {};
export async function cargarModelos(avance) {
  const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), ids = CATALOGO.filter(p => p.tipo === 'bola').map(p => p.id);
  let n = 0;
  await Promise.all(ids.map(async id => {
    try {
      const g = await l.parseAsync(Uint8Array.from(atob((await (await fetch(`modelos/${id}.json`)).json()).glb), c => c.charCodeAt(0)).buffer, '');
      const caja = new THREE.Box3(), v = new THREE.Vector3(), clip = g.animations.find(a => a.name === 'quieto') ?? g.animations[0];
      if (clip) { const m = new THREE.AnimationMixer(g.scene); m.clipAction(clip).play(); m.update(.01); }
      g.scene.updateMatrixWorld(true);
      // Copia quieta y ligera para ver el muñeco dentro de su bola
      const quieto = new THREE.Group();
      g.scene.traverse(o => {
        if (!o.isMesh) return;
        const p = o.geometry.attributes.position, pos = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); v.toArray(pos, i * 3); caja.expandByPoint(v); }
        const h = new THREE.BufferGeometry();
        h.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        if (o.geometry.attributes.color) h.setAttribute('color', o.geometry.attributes.color);
        if (o.geometry.index) h.setIndex(o.geometry.index);
        h.computeVertexNormals();
        const tono = TONOS[id]?.[o.material.name]; if (tono) o.material.color.set(tono);
        o.material.metalness = 0; o.material.roughness = o.material.name === 'vehiculo' ? .35 : .6;
        o.castShadow = true; o.frustumCulled = false;
        quieto.add(new THREE.Mesh(h, o.material));
      });
      modelos[id] = { escena: g.scene, clips: g.animations, quieto, caja, talla: caja.getSize(new THREE.Vector3()), centro: caja.getCenter(new THREE.Vector3()) };
    } catch (e) { console.warn('No se pudo cargar', id, e); }
    avance?.(++n / ids.length);
  }));
}
export const peluche = id => { const o = crearPeluche(id); o.scale.setScalar(PELUCHE); return o; };
export const disponible = p => p.tipo === 'peluche' || !!modelos[p.id];

// Figura quieta, centrada y del tamaño pedido
export function figuraQuieta(id, talla) {
  if (POR_ID[id].tipo === 'peluche') return crearPeluche(id);
  const m = modelos[id], g = new THREE.Group(), q = m.quieto.clone(), k = talla / m.talla.length();
  q.scale.setScalar(k); q.position.copy(m.centro).multiplyScalar(-k); g.add(q);
  return g;
}
// Figura para la presentación: con los pies en el suelo y sus animaciones
export function figuraViva(id) {
  const g = new THREE.Group();
  if (POR_ID[id].tipo === 'peluche') { const p = crearPeluche(id); p.scale.setScalar(2.05); p.position.y = 1.2; g.add(p); return { obj: g, info: POR_ID[id] }; }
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
const geoAbajo = new THREE.SphereGeometry(R, 32, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
const geoArriba = new THREE.SphereGeometry(R, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
const geoAro = new THREE.TorusGeometry(R - .002, .017, 8, 40).rotateX(Math.PI / 2);
const plastico = COLORES_BOLA.map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .22, clearcoat: 1, clearcoatRoughness: .08, side: THREE.DoubleSide }));
const cristal = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .2, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.2, depthWrite: false });
export function crearBola(id, color) {
  const g = new THREE.Group(), abajo = new THREE.Group(), arriba = new THREE.Mesh(geoArriba, cristal);
  const s = new THREE.Mesh(geoAbajo, plastico[color]), aro = new THREE.Mesh(geoAro, plastico[color]);
  s.castShadow = s.receiveShadow = true; arriba.castShadow = true;
  abajo.add(s, aro);
  const f = figuraQuieta(id, .72), suelto = POR_ID[id].tipo === 'peluche'; f.position.y = suelto ? -.03 : .05;
  if (suelto) f.scale.setScalar(.5); // en la máquina de bolas los peluches también van dentro de una
  g.add(abajo, arriba, f);
  g.userData = { abajo, arriba, figura: f };
  return g;
}

export function geometriaPiedra() {
  const g = new THREE.IcosahedronGeometry(.165, 3), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + .1 * Math.sin(v.x * 17 + 1) * Math.cos(v.z * 14) + .07 * Math.sin(v.y * 21);
    p.setXYZ(i, v.x * k * 1.12, v.y * k * .82, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}
export const COLORES_PIEDRA = ['#38b6ff', '#ff5d8f', '#7be04f', '#ffc21a', '#a56bff', '#ff7a3c'];
