// La rueda de las bolas, en medio de la consola. Se gira con el dedo, poco a poco, o se toca y gira sola.
// Al dar la vuelta entera, una bola salta del montón hacia la pantalla y se abre sola.
// Aquí están su dibujo y su manejo. Las bolas, las piedrecitas y la colección las lleva juego.js.
//
// Fases:  girar → (una vuelta entera) → saltar → girar
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { crearBola } from './premios.js';
import { lampara, APAGADO } from './boton.js';

const VUELTA = Math.PI * 2, DIENTE = Math.PI / 6;      // la rueda hace «clac» en cada diente
const RADIO = .72, RANURA = 1.03;                      // de la rueda, y altura de la ranura sobre su centro
const T_SALTO = .8;                                    // segundos que tarda la bola en llegar a la pantalla

/**
 * @param {object} o
 * @param {THREE.Object3D} o.grupo   sitio de la rueda en la consola: +y hacia arriba y +z hacia quien juega
 * @param {THREE.Scene} o.escena     la de la máquina, para la bola que salta
 * @param {THREE.Camera} o.camara    la de la máquina
 * @param {THREE.Material} o.cromo
 * @param {THREE.BufferGeometry} o.piedra  forma de la piedrecita
 * @param {Function} o.dibujo        (ancho, alto, pintar) => textura
 * @param {number} o.precio          lo que cuesta cada bola
 * @param {Function} o.hayPiedras    () => boolean
 * @param {Function} o.alFaltar      se ha intentado girar sin piedrecitas suficientes
 * @param {Function} o.alDiente      () => la rueda ha avanzado un diente: se remueven las bolas
 * @param {Function} o.sacarBola     () => { color, posicion, giro } de la bola que sale, ya cobrada y fuera de la urna
 * @param {Function} o.alLlegar      la bola ha llegado a la pantalla: toca abrirla
 * @param {object} o.suena           efectos de sonido.js
 */
export function crearManeta(o) {
  const { grupo, escena, camara, suena } = o;
  const poner = (geo, m, x, y, z, padre = grupo) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.castShadow = p.receiveShadow = true; padre.add(p); return p; };
  const bloque = (an, al, fo, x, y, z, m, radio, padre) => poner(new RoundedBoxGeometry(an, al, fo, 3, radio), m, x, y, z, padre);

  // Placa metálica con la ranura de las piedrecitas, el precio y la rueda
  const s = new THREE.Shape(), ancho = .94, alto = 1.28; s.moveTo(-ancho, alto); s.lineTo(ancho, alto); s.lineTo(ancho, 0); s.absarc(0, 0, ancho, 0, Math.PI, true); s.closePath();
  poner(new THREE.ExtrudeGeometry(s, { depth: .05, bevelSize: .03, bevelThickness: .03, bevelSegments: 3, curveSegments: 32 }), new THREE.MeshStandardMaterial({ color: '#5d6672', metalness: .8, roughness: .42 }), 0, 0, .03);
  bloque(.66, .26, .1, -.5, RANURA, .13, o.cromo, .03); bloque(.42, .09, .04, -.5, RANURA, .18, new THREE.MeshStandardMaterial({ color: '#180812', roughness: .6 }), .015);
  const precio = poner(new THREE.PlaneGeometry(.95, .42), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, map: o.dibujo(270, 120, c => {
    c.fillStyle = '#fff6df'; c.beginPath(); c.roundRect(0, 0, 270, 120, 34); c.fill(); c.fillStyle = '#4a1230'; c.font = '900 92px Grandstander, "Comic Sans MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.precio, 84, 68);
    c.fillStyle = '#1f9fe8'; c.beginPath(); c.ellipse(198, 60, 42, 32, -.2, 0, 7); c.fill(); c.fillStyle = '#bfe6ff'; c.beginPath(); c.ellipse(186, 48, 15, 8, -.5, 0, 7); c.fill();
  }) }), .38, RANURA, .13); precio.castShadow = precio.receiveShadow = false;
  const metal = new THREE.MeshPhysicalMaterial({ color: '#f4f1ea', roughness: .3, clearcoat: 1 }), asa = new THREE.MeshPhysicalMaterial({ color: '#1f93ee', roughness: .2, clearcoat: 1 }), ASA = asa.color.clone(), CROMO = metal.color.clone(), punto = new THREE.MeshPhysicalMaterial({ color: '#f0304a', roughness: .2, clearcoat: 1 }), PUNTO = punto.color.clone(); // suyos, para poder apagarlos
  const aro = new THREE.MeshStandardMaterial({ color: '#1d4a70', emissive: '#35b6ff', emissiveIntensity: 0, roughness: .3 });
  poner(new THREE.TorusGeometry(RADIO + .1, .045, 14, 64), aro, 0, 0, .12);
  const maneta = new THREE.Group(); maneta.position.z = .1; grupo.add(maneta);
  poner(new THREE.CylinderGeometry(RADIO, RADIO + .04, .14, 48).rotateX(Math.PI / 2), metal, 0, 0, .07, maneta);
  bloque(RADIO * 1.9, .3, .28, 0, 0, .25, asa, .1, maneta);
  poner(new THREE.SphereGeometry(.1, 20, 14), punto, RADIO * .7, 0, .4, maneta); // para ver cómo gira
  const gema = poner(o.piedra, new THREE.MeshPhysicalMaterial({ color: '#38b6ff', roughness: .12, clearcoat: 1 }), 0, 0, 0); gema.visible = false;

  /* ---------- Partida ---------- */
  let fase = 'girar', giro = 0, dientes = 0, sola = false, avisado = false, t = 0, bola = null, dedo = null, vida = 0, brillo = 0;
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
    bola = crearBola(b.color); bola.position.copy(b.posicion); bola.quaternion.copy(b.giro); escena.add(bola);
    bola.userData.desde = b.posicion.clone(); bola.userData.hasta = new THREE.Vector3(0, 0, .5).unproject(camara).sub(camara.position).normalize().multiplyScalar(6.5).add(camara.position);
    fase = 'saltar'; t = 0; suena.cierra();
  }
  /** Lo que hace un toque o la tecla B: dar sola lo que queda de vuelta */
  function accionar() {
    if (fase !== 'girar' || sola) return;
    if (o.hayPiedras()) sola = true; else o.alFaltar();
  }

  /* ---------- Dedo o ratón: coordenadas desde el centro de la rueda, en radios de su zona ---------- */
  const CERCA = .16; // tan cerca del centro el ángulo no es de fiar
  function tocar(x, y) {
    if (fase !== 'girar') return;
    sola = false; // tocarla mientras gira sola la para: manda el dedo
    dedo = { a: Math.hypot(x, y) < CERCA ? null : Math.atan2(y, x), recorrido: 0 }; avisado = false;
  }
  function arrastrar(x, y) {
    if (!dedo) return; if (Math.hypot(x, y) < CERCA) { dedo.a = null; return; }
    const a = Math.atan2(y, x), antes = dedo.a; dedo.a = a; if (antes === null) return;
    let d = a - antes; d -= Math.round(d / VUELTA) * VUELTA; dedo.recorrido += Math.abs(d); girar(d);
  }
  function levantar(cancelado) { const toque = dedo && dedo.recorrido < .2 && !avisado; dedo = null; if (toque && !cancelado) accionar(); }

  /* ---------- Cada fotograma ---------- */
  const entre = (a, b, k) => a + (b - a) * THREE.MathUtils.smoothstep(k, 0, 1);
  /** `activo` = ahora se puede jugar con ella: si no, se ve apagada */
  function avanzar(dt, activo) {
    t += dt; vida += ((activo ? 1 : 0) - vida) * Math.min(1, dt * 10);
    brillo += ((activo && fase === 'girar' ? sola || dedo ? 1 : lampara(t) : 0) - brillo) * Math.min(1, dt * 18); aro.emissiveIntensity = brillo * 2.2;
    metal.color.copy(CROMO).lerp(APAGADO, .7 * (1 - vida)); asa.color.copy(ASA).lerp(APAGADO, .7 * (1 - vida)); punto.color.copy(PUNTO).lerp(APAGADO, .78 * (1 - vida));
    if (sola) girar((giro < 0 ? -1 : 1) * dt * VUELTA / 1.3);
    if (!dedo && !o.hayPiedras()) giro *= Math.max(0, 1 - dt * 12); // sin piedrecitas vuelve a su sitio
    maneta.rotation.z = -giro;
    const g = Math.abs(giro) / VUELTA * 3; gema.visible = fase === 'girar' && g > .02 && g < 1 && o.hayPiedras(); // la piedrecita entra por la ranura
    if (gema.visible) { gema.position.set(-.5, RANURA, entre(1.1, .15, g)); gema.scale.setScalar(entre(1.5, .5, g)); }
    if (fase === 'saltar') {
      const k = Math.min(1, t / T_SALTO), e = entre(0, 1, k), { desde, hasta } = bola.userData;
      bola.position.lerpVectors(desde, hasta, e); bola.position.y += Math.sin(k * Math.PI) * .9; bola.rotation.x += dt * 7 * (1 - k); bola.rotation.y += dt * 5;
      if (k >= 1) { escena.remove(bola); bola = null; fase = 'girar'; o.alLlegar(); }
    }
  }
  return { avanzar, accionar, tocar, arrastrar, levantar, girar, get fase() { return fase; }, get giro() { return giro; },
    /** espera a que alguien la gire */ get quieta() { return fase === 'girar' && !sola; },
    /** se mueve: hay que dibujarla en todos los fotogramas */ get viva() { return sola || !!dedo; } };
}
