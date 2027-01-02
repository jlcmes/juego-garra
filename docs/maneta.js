// La maneta de la máquina: se gira, cae por la puertecita una de las bolas que hay dentro de la urna y se coge.
// Aquí están su dibujo y su manejo. Las bolas, las piedrecitas y la colección las lleva juego.js.
//
// Fases:  girar → (una vuelta entera) → caer → coger → girar
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { crearBola } from './premios.js';

const VUELTA = Math.PI * 2, DIENTE = Math.PI / 6;      // la maneta hace «clac» en cada diente
const SITIO = { x: .4, y: -1.42, radio: .6 }, PUERTA = { x: -2.05, y: -1.2 }, RANURA = -.5; // en el frontal del mueble
const RADIO = .46, BANDEJA = -1.74;                    // de la bola, y altura a la que se apoya al salir
const T_HUNDIR = .3, T_SALIR = 1.15;                   // segundos hasta que la bola se hunde y hasta que asoma

/** Lo que tiene que verse cuando la cámara se acerca a la maneta */
export const ZONA_MANETA = { x0: -3.2, x1: 1.45, y0: -2.55, y1: 1.3 };

/**
 * @param {object} o
 * @param {THREE.Scene} o.escena     la de la máquina
 * @param {number} o.frente          z del frontal del mueble
 * @param {object} o.mat             materiales compartidos { crema, cromo }
 * @param {THREE.BufferGeometry} o.piedra  forma de la piedrecita
 * @param {Function} o.dibujo        (ancho, alto, pintar) => textura
 * @param {number} o.precio          lo que cuesta cada bola
 * @param {Function} o.hayPiedras    () => boolean
 * @param {Function} o.alFaltar      se ha intentado girar sin piedrecitas suficientes
 * @param {Function} o.alDiente      () => la maneta ha avanzado un diente: se remueven las bolas
 * @param {Function} o.sacarBola     () => { color, posicion, giro } de la bola que cae, ya cobrada y fuera de la urna
 * @param {Function} o.alCoger       el jugador ha cogido la bola
 * @param {object} o.suena           efectos de sonido.js
 */
export function crearManeta(o) {
  const { escena, mat, suena } = o, F = o.frente;
  const poner = (geo, m, x, y, z, padre = escena) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.castShadow = p.receiveShadow = true; padre.add(p); return p; };
  const bloque = (an, al, fo, x, y, z, m, radio, padre) => poner(new RoundedBoxGeometry(an, al, fo, 3, radio), m, x, y, z, padre);

  // Placa metálica con la ranura de las piedrecitas y la maneta
  const s = new THREE.Shape(), ancho = .8, alto = 1.18; s.moveTo(-ancho, alto); s.lineTo(ancho, alto); s.lineTo(ancho, 0); s.absarc(0, 0, ancho, 0, Math.PI, true); s.closePath();
  poner(new THREE.ExtrudeGeometry(s, { depth: .05, bevelSize: .03, bevelThickness: .03, bevelSegments: 3, curveSegments: 32 }), new THREE.MeshStandardMaterial({ color: '#8d949e', metalness: .9, roughness: .42 }), SITIO.x, SITIO.y, F);
  bloque(.66, .26, .1, SITIO.x - .34, RANURA, F + .1, mat.cromo, .03); bloque(.42, .09, .04, SITIO.x - .34, RANURA, F + .15, new THREE.MeshStandardMaterial({ color: '#180812', roughness: .6 }), .015);
  const precio = poner(new THREE.PlaneGeometry(.72, .32), new THREE.MeshStandardMaterial({ transparent: true, roughness: .5, map: o.dibujo(270, 120, c => {
    c.fillStyle = '#fff6df'; c.beginPath(); c.roundRect(0, 0, 270, 120, 34); c.fill(); c.fillStyle = '#4a1230'; c.font = '900 92px Grandstander, "Comic Sans MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.precio, 84, 68);
    c.fillStyle = '#1f9fe8'; c.beginPath(); c.ellipse(198, 60, 42, 32, -.2, 0, 7); c.fill(); c.fillStyle = '#bfe6ff'; c.beginPath(); c.ellipse(186, 48, 15, 8, -.5, 0, 7); c.fill();
  }) }), SITIO.x + .38, RANURA, F + .09); precio.castShadow = false;
  const maneta = new THREE.Group(); maneta.position.set(SITIO.x, SITIO.y, F + .08); escena.add(maneta);
  poner(new THREE.CylinderGeometry(SITIO.radio, SITIO.radio + .04, .14, 48).rotateX(Math.PI / 2), mat.cromo, 0, 0, .07, maneta);
  bloque(SITIO.radio * 1.9, .28, .28, 0, 0, .25, mat.cromo, .1, maneta);
  poner(new THREE.SphereGeometry(.085, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#f0304a', roughness: .2, clearcoat: 1 }), SITIO.radio * .7, 0, .4, maneta); // para ver cómo gira

  // Bandeja y hoja de la puertecita: por aquí salen los regalos
  bloque(2.05, .14, .95, PUERTA.x, BANDEJA - .07, F + .42, mat.crema, .06); bloque(2.05, .3, .1, PUERTA.x, BANDEJA + .03, F + .88, mat.crema, .045);
  const bisagra = new THREE.Group(); bisagra.position.set(PUERTA.x, PUERTA.y + .58, F + .12); escena.add(bisagra);
  const hoja = bloque(1.62, 1.08, .04, 0, -.55, 0, new THREE.MeshPhysicalMaterial({ color: '#aef1ff', transparent: true, opacity: .32, roughness: .05, clearcoat: 1, depthWrite: false }), .018, bisagra); hoja.castShadow = false; hoja.renderOrder = 3;
  const gema = poner(o.piedra, new THREE.MeshPhysicalMaterial({ color: '#38b6ff', roughness: .12, clearcoat: 1 }), 0, 0, 0); gema.visible = false;

  /* ---------- Partida ---------- */
  let fase = 'girar', giro = 0, dientes = 0, sola = false, avisado = false, t = 0, bola = null, dedo = null;
  function girar(angulo) { // en radianes; vale hacia los dos lados
    if (fase !== 'girar') return;
    if (!o.hayPiedras()) { giro = THREE.MathUtils.clamp(giro + angulo, -.2, .2); if (!avisado) { avisado = true; o.alFaltar(); } return; }
    giro += angulo;
    const d = Math.floor(Math.abs(giro) / DIENTE); if (d !== dientes) { dientes = d; suena.toque(.18); o.alDiente(); }
    if (Math.abs(giro) >= VUELTA) soltar();
  }
  function soltar() {
    giro = dientes = 0; sola = false; dedo = null;
    const b = o.sacarBola(); if (!b) return;
    bola = crearBola(b.color); bola.position.copy(b.posicion); bola.quaternion.copy(b.giro); bola.userData.y0 = b.posicion.y; escena.add(bola);
    fase = 'caer'; t = 0; suena.cierra();
  }
  function coger() {
    if (fase !== 'coger') return;
    escena.remove(bola); bola = null; fase = 'girar'; o.alCoger();
  }
  /** Lo que hace el botón o la barra espaciadora: dar la vuelta sola, o coger la bola */
  function accionar() {
    if (fase === 'coger') return coger();
    if (fase !== 'girar') return;
    if (o.hayPiedras()) sola = true; else o.alFaltar();
  }

  /* ---------- Dedo o ratón: coordenadas en píxeles dentro del lienzo; `vista` = { camara, ancho, alto } ---------- */
  const v = new THREE.Vector3();
  const enPantalla = (p, vista) => { v.copy(p).project(vista.camara); return { x: (v.x + 1) / 2 * vista.ancho, y: (1 - v.y) / 2 * vista.alto }; };
  const anguloDe = (x, y, vista) => { const c = enPantalla(maneta.position, vista); return Math.atan2(y - c.y, x - c.x); };
  /** ¿Está ese punto sobre la maneta o muy cerca? */
  function encima(x, y, vista) {
    const c = enPantalla(maneta.position, vista), borde = enPantalla(new THREE.Vector3(SITIO.x + SITIO.radio, SITIO.y, maneta.position.z), vista).x - c.x;
    return Math.hypot(x - c.x, y - c.y) <= Math.max(borde * 1.6, 44);
  }
  function tocar(x, y, vista) {
    if (fase === 'coger') return coger();
    if (fase !== 'girar' || !encima(x, y, vista)) return;
    dedo = { a: anguloDe(x, y, vista), recorrido: 0 }; avisado = false; sola = false;
  }
  function arrastrar(x, y, vista) {
    if (!dedo) return; const a = anguloDe(x, y, vista); let d = a - dedo.a; d -= Math.round(d / VUELTA) * VUELTA;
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
    if (gema.visible) { gema.position.set(SITIO.x - .34, RANURA + entre(.6, 0, g), F + entre(.6, .12, g)); gema.scale.setScalar(entre(1.3, .45, g)); }
    let abre = 0;
    if (fase === 'caer') {
      const p = bola.position;
      if (t < T_HUNDIR) p.y = entre(bola.userData.y0, -.7, t / T_HUNDIR);
      else {
        const k = Math.max(0, (t - T_HUNDIR) / (T_SALIR - T_HUNDIR) * 1.6 - .6); // un momento por dentro y luego asoma rodando
        p.set(PUERTA.x, BANDEJA + RADIO + .12 * (1 - k) ** 2, entre(F - .6, F + .45, k)); bola.rotation.set(k * 5 + 1.28, 0, 0); abre = Math.sin(Math.min(1, k * 1.15) * Math.PI);
        if (t >= T_SALIR) { fase = 'coger'; t = 0; suena.toque(.2); suena.piedra(); }
      }
    } else if (fase === 'coger') { bola.position.y = BANDEJA + RADIO + Math.abs(Math.sin(t * 4)) * .2; bola.rotation.set(Math.sin(t * 4) * .1, t * .8, 0); } // da saltitos para que la cojan
    bisagra.rotation.x = -abre * 1.25;
  }
  return { avanzar, accionar, encima, tocar, arrastrar, levantar, girar, get fase() { return fase; } };
}
