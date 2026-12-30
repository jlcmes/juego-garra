// La máquina de bolas: se gira la maneta, cae una bola por la puertecita y se coge.
// Aquí están su dibujo, su física y su manejo. Las piedrecitas y la colección las lleva juego.js.
//
// Fases:  girar → (una vuelta entera) → caer → coger → girar
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { crearBola, crearMonton, COLORES_BOLA } from './premios.js';

const VUELTA = Math.PI * 2, DIENTE = Math.PI / 6;     // la maneta hace «clac» en cada diente
const N_BOLAS = 24, ESCALA = .66, RADIO = .46 * ESCALA; // bolas de dentro: cuántas y su tamaño
const PASO = 1 / 60;                                  // paso de la física, en segundos
const ANCHO = 1.6, FONDO = 1.25;                      // medio ancho y medio fondo del mueble
const Y = { zocalo: .35, cuerpo: 2.55, urna: 4.9 };   // altura a la que acaba cada parte
const MANETA = { x: -.66, y: 1.3 }, PUERTA = { x: .78, y: 1.22 };
const T_HUNDIR = .3, T_SALIR = 1.15;                  // segundos hasta que la bola se hunde y hasta que asoma

/** Superficie de sección cuadrada con esquinas suaves. `perfil` = [[escala, altura], ...] de abajo arriba. */
function anillos(perfil, ancho = ANCHO, fondo = FONDO, lados = 72) {
  const pos = [], idx = [], curva = v => Math.sign(v) * Math.abs(v) ** (1 / 3);
  for (const [k, y] of perfil) for (let i = 0; i < lados; i++) {
    const a = i / lados * VUELTA; pos.push(curva(Math.cos(a)) * ancho * k, y, curva(Math.sin(a)) * fondo * k);
  }
  for (let f = 0; f < perfil.length - 1; f++) for (let i = 0; i < lados; i++) {
    const a = f * lados + i, b = f * lados + (i + 1) % lados; idx.push(a, a + lados, b, b, a + lados, b + lados);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/**
 * @param {object} o
 * @param {THREE.Texture} o.entorno  reflejos, los mismos que en la garra
 * @param {object} o.mat             materiales compartidos { pintura, pinturaOscura, crema, cromo }: al vestir la garra se viste también esta máquina
 * @param {Function} o.dibujo        (ancho, alto, pintar) => textura
 * @param {THREE.BufferGeometry} o.piedra  forma de la piedrecita
 * @param {number} o.precio          lo que cuesta cada bola
 * @param {Function} o.elegir        (lista de ids) => id que se mete o que sale
 * @param {Function} o.ids           () => ids que pueden ir en una bola
 * @param {Function} o.hayPiedras    () => boolean
 * @param {Function} o.alFaltar      se ha intentado girar sin piedrecitas suficientes
 * @param {Function} o.alSoltar      (id, color) => la bola ya es del jugador: aquí se cobra y se apunta
 * @param {Function} o.alCoger       el jugador ha cogido la bola
 * @param {object} o.suena           efectos de sonido.js
 */
export function crearMaquinita(o) {
  const { mat, dibujo, suena } = o;
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(26, 1, 1, 80);
  escena.environment = o.entorno; escena.environmentIntensity = .55;
  const sol = new THREE.DirectionalLight('#fff3dc', 2.1); sol.position.set(3, 9, 8); sol.target.position.set(0, 2.5, 0); sol.castShadow = true;
  Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 5, bottom: -5, near: 2, far: 22 }); sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0006; sol.shadow.normalBias = .02;
  escena.add(sol, sol.target, new THREE.HemisphereLight('#ffffff', '#ffb8a0', .4));

  const poner = (geo, m, x, y, z, padre = escena) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.castShadow = p.receiveShadow = true; padre.add(p); return p; };
  const bloque = (an, al, fo, x, y, z, m, radio, padre) => poner(new RoundedBoxGeometry(an, al, fo, 4, radio), m, x, y, z, padre);

  /* ---------- Mueble ---------- */
  const suelo = poner(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: .9 }), 0, 0, 0); suelo.castShadow = false;
  poner(anillos([[0, 0], [1.06, 0], [1.08, .06], [1.08, .27], [1.04, Y.zocalo], [0, Y.zocalo]]), mat.pinturaOscura, 0, 0, 0);
  poner(anillos([[.97, Y.zocalo - .02], [1, Y.zocalo + .08], [1, Y.cuerpo - .1], [.97, Y.cuerpo], [0, Y.cuerpo]]), mat.pintura, 0, 0, 0);
  poner(anillos([[1.0, Y.cuerpo - .06], [1.045, Y.cuerpo - .02], [1.045, Y.cuerpo + .1], [1.0, Y.cuerpo + .14]]), mat.crema, 0, 0, 0);
  // Tapa abombada, como en las máquinas de verdad
  const tapa = [[0, Y.urna], [1.06, Y.urna], [1.09, Y.urna + .06], [1.09, Y.urna + .28]];
  for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; tapa.push([1.09 * Math.cos(a) ** .55, Y.urna + .28 + .5 * Math.sin(a)]); }
  poner(anillos(tapa), mat.pintura, 0, 0, 0);
  // Urna transparente, un poco hinchada
  const panza = Array.from({ length: 17 }, (_, i) => [1 + .09 * Math.sin(i / 16 * Math.PI), Y.cuerpo + (Y.urna - Y.cuerpo) * i / 16]);
  const urna = poner(anillos(panza), new THREE.MeshPhysicalMaterial({ color: '#e6f8ff', transparent: true, opacity: .16, roughness: .03, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false }), 0, 0, 0);
  urna.castShadow = false; urna.renderOrder = 4;
  for (const x of [-1, 1]) bloque(.1, Y.urna - Y.cuerpo, .1, x * ANCHO * .95, (Y.urna + Y.cuerpo) / 2, -FONDO * .85, mat.cromo, .04);

  // Placa metálica con la ranura y la maneta
  const f = new THREE.Shape(); f.moveTo(-.66, 1.12); f.lineTo(.66, 1.12); f.lineTo(.66, 0); f.absarc(0, 0, .66, 0, Math.PI, true); f.closePath();
  poner(new THREE.ExtrudeGeometry(f, { depth: .06, bevelSize: .04, bevelThickness: .04, bevelSegments: 3, curveSegments: 32 }), new THREE.MeshStandardMaterial({ color: '#8d949e', metalness: .9, roughness: .42 }), MANETA.x, MANETA.y, FONDO - .02);
  const negro = new THREE.MeshStandardMaterial({ color: '#180812', roughness: .6 }), RANURA = MANETA.y + .85;
  bloque(.62, .3, .08, MANETA.x, RANURA, FONDO + .1, mat.cromo, .03); bloque(.4, .1, .04, MANETA.x, RANURA, FONDO + .14, negro, .015);
  const maneta = new THREE.Group(); maneta.position.set(MANETA.x, MANETA.y, FONDO + .08); escena.add(maneta);
  poner(new THREE.CylinderGeometry(.5, .54, .14, 48).rotateX(Math.PI / 2), mat.cromo, 0, 0, .07, maneta);
  bloque(.94, .24, .26, 0, 0, .24, mat.cromo, .09, maneta);
  poner(new THREE.SphereGeometry(.07, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#f0304a', roughness: .2, clearcoat: 1 }), .33, 0, .37, maneta); // para ver cómo gira

  // Puertecita, bandeja y precio
  bloque(1.12, 1.3, .12, PUERTA.x, PUERTA.y, FONDO + .02, mat.crema, .05);
  bloque(.9, 1.02, .06, PUERTA.x, PUERTA.y + .04, FONDO + .07, new THREE.MeshPhysicalMaterial({ color: '#3b1029', roughness: .3, clearcoat: 1 }), .028);
  bloque(1.12, .14, .86, PUERTA.x, PUERTA.y - .62, FONDO + .4, mat.crema, .06);
  bloque(1.12, .3, .1, PUERTA.x, PUERTA.y - .54, FONDO + .82, mat.crema, .045);
  const bisagra = new THREE.Group(); bisagra.position.set(PUERTA.x, PUERTA.y + .5, FONDO + .12); escena.add(bisagra);
  const hoja = bloque(.84, .92, .04, 0, -.47, 0, new THREE.MeshPhysicalMaterial({ color: '#aef1ff', transparent: true, opacity: .4, roughness: .05, clearcoat: 1, depthWrite: false }), .018, bisagra); hoja.castShadow = false; hoja.renderOrder = 3;
  const cartel = (an, al, textura, x, y, z) => { const c = poner(new THREE.PlaneGeometry(an, al), new THREE.MeshStandardMaterial({ map: textura, transparent: true, roughness: .5 }), x, y, z); c.castShadow = false; return c; };
  const redondo = (c, an, al, r) => { c.fillStyle = '#fff6df'; c.beginPath(); c.roundRect(0, 0, an, al, r); c.fill(); c.fillStyle = '#4a1230'; };
  cartel(.92, .4, dibujo(276, 120, c => {
    redondo(c, 276, 120, 34); c.font = '900 92px Grandstander, "Comic Sans MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.precio, 88, 68);
    c.fillStyle = '#1f9fe8'; c.beginPath(); c.ellipse(194, 60, 42, 32, -.2, 0, 7); c.fill(); c.fillStyle = '#bfe6ff'; c.beginPath(); c.ellipse(182, 48, 15, 8, -.5, 0, 7); c.fill();
  }), PUERTA.x, 2.15, FONDO + .02);
  const rotulo = cartel(2.5, .62, null, 0, 4.48, FONDO * 1.09 + .02); rotulo.renderOrder = 6;

  const gema = poner(o.piedra, new THREE.MeshPhysicalMaterial({ color: '#38b6ff', roughness: .12, clearcoat: 1 }), 0, 0, 0); gema.visible = false;

  /* ---------- Bolas sueltas dentro de la urna ---------- */
  const mundo = new RAPIER.World({ x: 0, y: -16, z: 0 }); mundo.timestep = PASO;
  const pared = (x, y, z, a, b, c) => mundo.createCollider(RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z).setFriction(.4));
  const LX = ANCHO - .14, LZ = FONDO - .12, SUELO = Y.cuerpo + .03;
  pared(0, SUELO - 1, 0, 4, 1, 4); pared(0, Y.urna + 3, 0, 4, 1, 4); // el techo queda alto: las bolas entran por debajo de él
  for (const s of [-1, 1]) { pared(s * (LX + 1), 5, 0, 1, 5, 4); pared(0, 5, s * (LZ + 1), 4, 5, 1); }
  const bolas = [], monton = crearMonton(N_BOLAS + 1, ESCALA); escena.add(monton.grupo);
  function meter(y) {
    const id = o.elegir(o.ids(), bolas.map(b => b.id)); if (!id) return;
    const color = Math.floor(Math.random() * COLORES_BOLA.length);
    const cuerpo = mundo.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation((Math.random() - .5) * 2, y, (Math.random() - .5) * 1.4)
      .setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() - .5, Math.random() * 6, Math.random() - .5))).setAngularDamping(1));
    mundo.createCollider(RAPIER.ColliderDesc.ball(RADIO).setRestitution(.25).setFriction(.4), cuerpo);
    bolas.push({ id, color, cuerpo });
  }
  function remover() { for (const { cuerpo } of bolas) cuerpo.applyImpulse({ x: (Math.random() - .5) * .1, y: Math.random() ** 3 * .14, z: (Math.random() - .5) * .1 }, true); }
  let resto = 0;
  function moverBolas(dt) {
    for (resto = Math.min(resto + dt, PASO * 5); resto >= PASO; resto -= PASO) mundo.step();
    monton.colocar(bolas);
  }
  for (let i = 0; i < N_BOLAS; i++) { meter(SUELO + .4 + (i % 4) * .5); for (let k = 0; k < 25; k++) mundo.step(); }
  for (let k = 0; k < 120; k++) mundo.step();
  moverBolas(0);

  /* ---------- Partida ---------- */
  let fase = 'girar', giro = 0, dientes = 0, sola = false, avisado = false, t = 0, fuera = null, dedo = null;
  function girar(angulo) { // en radianes; vale hacia los dos lados
    if (fase !== 'girar') return;
    if (!o.hayPiedras()) { giro = THREE.MathUtils.clamp(giro + angulo, -.2, .2); if (!avisado) { avisado = true; o.alFaltar(); } return; }
    giro += angulo;
    const d = Math.floor(Math.abs(giro) / DIENTE); if (d !== dientes) { dientes = d; suena.toque(.18); remover(); }
    if (Math.abs(giro) >= VUELTA) soltar();
  }
  function soltar() {
    const id = o.elegir(bolas.map(b => b.id)), i = bolas.findIndex(b => b.id === id); if (i < 0) return;
    fuera = bolas.splice(i, 1)[0]; fuera.obj = crearBola(fuera.color); fuera.obj.scale.setScalar(ESCALA);
    fuera.obj.position.copy(fuera.cuerpo.translation()); fuera.obj.quaternion.copy(fuera.cuerpo.rotation()); escena.add(fuera.obj); mundo.removeRigidBody(fuera.cuerpo);
    fuera.y0 = fuera.obj.position.y; fase = 'caer'; t = giro = dientes = 0; sola = false; dedo = null; suena.cierra(); o.alSoltar(fuera.id, fuera.color);
  }
  function coger() {
    if (fase !== 'coger') return;
    escena.remove(fuera.obj); fuera = null; fase = 'girar'; meter(Y.urna - .4); o.alCoger();
  }
  /** Lo que hace el botón o la barra espaciadora: dar la vuelta sola, o coger la bola */
  function accionar() {
    if (fase === 'coger') return coger();
    if (fase !== 'girar') return;
    if (o.hayPiedras()) sola = true; else o.alFaltar();
  }

  /* ---------- Dedo o ratón: coordenadas dentro del lienzo, en píxeles ---------- */
  let an = 1, al = 1; const v = new THREE.Vector3();
  const enPantalla = p => { v.copy(p).project(camara); return { x: (v.x + 1) / 2 * an, y: (1 - v.y) / 2 * al }; };
  function anguloDe(x, y) { const c = enPantalla(maneta.position); return Math.atan2(y - c.y, x - c.x); }
  function tocar(x, y) {
    if (fase === 'coger') return coger();
    const c = enPantalla(maneta.position), borde = enPantalla(new THREE.Vector3(MANETA.x + .54, MANETA.y, maneta.position.z)).x - c.x;
    if (fase !== 'girar' || Math.hypot(x - c.x, y - c.y) > Math.max(borde * 1.7, 60)) return;
    dedo = { a: anguloDe(x, y), recorrido: 0 }; avisado = false; sola = false;
  }
  function arrastrar(x, y) {
    if (!dedo) return; const a = anguloDe(x, y); let d = a - dedo.a; d -= Math.round(d / VUELTA) * VUELTA;
    dedo.a = a; dedo.recorrido += Math.abs(d); girar(d);
  }
  function levantar() { if (dedo && dedo.recorrido < .12) accionar(); dedo = null; } // un toque sin girar también vale

  /* ---------- Cada fotograma ---------- */
  const entre = (a, b, k) => a + (b - a) * THREE.MathUtils.smoothstep(k, 0, 1);
  function avanzar(dt) {
    t += dt;
    if (sola) girar((giro < 0 ? -1 : 1) * dt * VUELTA / 1.3);
    if (!dedo && !o.hayPiedras()) giro *= Math.max(0, 1 - dt * 12); // sin piedrecitas la maneta vuelve a su sitio
    maneta.rotation.z = -giro;
    const g = Math.abs(giro) / VUELTA * 3; gema.visible = fase === 'girar' && g > .02 && g < 1 && o.hayPiedras(); // la piedrecita entra por la ranura
    if (gema.visible) { gema.position.set(MANETA.x, RANURA + entre(.55, 0, g), FONDO + entre(.5, .1, g)); gema.scale.setScalar(entre(1.2, .45, g)); }
    let abre = 0;
    if (fase === 'caer') {
      const p = fuera.obj.position;
      if (t < T_HUNDIR) p.y = entre(fuera.y0, Y.cuerpo - .5, t / T_HUNDIR);
      else {
        const k = Math.max(0, (t - T_HUNDIR) / (T_SALIR - T_HUNDIR) * 1.6 - .6); // un momento por dentro y luego asoma rodando
        p.set(PUERTA.x, PUERTA.y - .55 + RADIO + .3 * (1 - k) ** 2, entre(FONDO - .5, FONDO + .42, k)); fuera.obj.rotation.set(k * 5 + 1.28, 0, 0); abre = Math.sin(Math.min(1, k * 1.15) * Math.PI);
        if (t >= T_SALIR) { fase = 'coger'; t = 0; suena.toque(.2); suena.piedra(); }
      }
    } else if (fase === 'coger') { // da saltitos para que la cojan
      fuera.obj.position.y = PUERTA.y - .55 + RADIO + Math.abs(Math.sin(t * 4)) * .14; fuera.obj.rotation.set(Math.sin(t * 4) * .1, t * .8, 0);
    }
    bisagra.rotation.x = -abre * 1.25;
    moverBolas(dt);
  }

  function encuadrar(ancho, alto) {
    an = ancho; al = alto; camara.aspect = ancho / alto;
    const k = Math.tan(camara.fov * Math.PI / 360), d = Math.max(3.4 / k, 2.05 / k / camara.aspect) + FONDO, margen = Math.min(.5, 66 / alto * 3); // hueco para los botones de arriba
    camara.position.set(0, 2.9 + margen + d * .16, d); camara.lookAt(0, 2.9 + margen, 0); camara.updateProjectionMatrix(); camara.updateMatrixWorld();
  }

  return {
    escena, camara, encuadrar, avanzar, accionar, tocar, arrastrar, levantar, girar,
    get fase() { return fase; },
    sombras(si) { sol.castShadow = si; },
    fondo(cielo, piso) { escena.background = new THREE.Color(cielo); suelo.material.color.set(piso); },
    /** Prepara la escena para fotografiarla sola, sin sala; devuelve la función que la deja como estaba */
    posar() {
      const antes = escena.background; suelo.visible = false; escena.background = null;
      camara.aspect = 1; camara.position.set(2.6, 4.2, 13.6); camara.lookAt(0, 2.85, 0); camara.updateProjectionMatrix(); camara.updateMatrixWorld();
      return () => { suelo.visible = true; escena.background = antes; };
    },
    /** Rótulo con las fotos de algunos regalos. `fotos` = direcciones de imagen */
    async ponerRotulo(fotos) {
      const im = (await Promise.all(fotos.map(src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })))).filter(Boolean);
      const m = rotulo.material; m.map = dibujo(1240, 308, c => {
        redondo(c, 1240, 308, 70); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 118px Grandstander, "Comic Sans MS", sans-serif'; c.fillText('Bolas sorpresa', 620, 88);
        im.forEach((i, n) => c.drawImage(i, 620 + (n - im.length / 2) * 178, 134, 170, 170));
      }); m.needsUpdate = true;
    },
  };
}
