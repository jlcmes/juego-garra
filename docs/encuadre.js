// Coloca una cámara para que se vean justo unos puntos, sea cual sea la forma de la pantalla.
import * as THREE from 'three';

/**
 * @param {THREE.PerspectiveCamera} camara  con su `aspect` ya puesto
 * @param {THREE.Vector3} direccion         desde dónde mira, hacia fuera
 * @param {number[][]} puntos               [x, y, z] que tienen que caber
 * @param {number} margen                   hueco libre arriba, en fracción de media pantalla
 * @param {number} centro                 x hacia la que mira
 * @returns {number} distancia a la que queda la cámara
 */
export function ajustar(camara, direccion, puntos, margen = 0, cerca = 6, lejos = 50, centro = 0) {
  const dir = direccion.clone().normalize(), alto = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(1, 0, 0)), mira = new THREE.Vector3(centro, 1, 0), v = new THREE.Vector3();
  const medir = d => {
    camara.position.copy(mira).addScaledVector(dir, d); camara.lookAt(mira); camara.updateProjectionMatrix(); camara.updateMatrixWorld();
    let x = 0, y0 = 9, y1 = -9; for (const p of puntos) { v.fromArray(p).project(camara); x = Math.max(x, Math.abs(v.x)); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    return { x, y0, y1 };
  };
  let hi = lejos;
  for (let vuelta = 0; vuelta < 3; vuelta++) { // cada vuelta acerca lo que puede y vuelve a centrar
    let lo = cerca; hi = lejos;
    for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2, m = medir(d); m.x <= 1 && m.y1 - m.y0 <= 2 - margen ? hi = d : lo = d; }
    const m = medir(hi); mira.addScaledVector(alto, ((m.y1 + m.y0) / 2 + margen / 2) * hi * Math.tan(camara.fov * Math.PI / 360));
    medir(hi);
  }
  return hi;
}
