// El botón gordo de máquina recreativa, con aro cromado y luz dentro. Lo usan la consola (mando.js) y el frontal (maneta.js).
// Mide unos 2 de ancho y mira hacia arriba (+y).
import * as THREE from 'three';

const TINTA = '#3d0c26';
const c2 = (a, b) => [new THREE.Color(a), new THREE.Color(b)];
const COLORES = { amarillo: c2('#ffb400', '#ffc400'), verde: c2('#12b85c', '#19ff7c'), azul: c2('#2fa4f5', '#35b6ff') }; // plástico y luz
/** Hacia este color se van las cosas que no se pueden usar */
export const APAGADO = new THREE.Color('#4a4450');

/* ---------- Dibujos de la tapa ---------- */
function dibujar(f) {
  const c = document.createElement('canvas'); c.width = c.height = 384; const k = c.getContext('2d'); k.lineJoin = k.lineCap = 'round'; k.fillStyle = k.strokeStyle = TINTA; f(k);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function bola(k, y, q) {
  k.fillStyle = '#fff6ea'; k.beginPath(); k.arc(192, y, q, Math.PI, 0); k.fill(); k.fillStyle = '#f0304a'; k.beginPath(); k.arc(192, y, q, 0, Math.PI); k.fill();
  k.lineWidth = 15; k.beginPath(); k.arc(192, y, q, 0, 7); k.moveTo(192 - q, y); k.lineTo(192 + q, y); k.stroke(); k.fillStyle = TINTA;
}
function garra(k, y, q) { // como la de la máquina: cable, cabezal y tres dedos; centrada en `y`
  k.save(); k.translate(192, y); k.scale(q, q); k.lineWidth = 20; k.beginPath(); k.moveTo(0, -118); k.lineTo(0, -70);
  for (const s of [-1, 1]) { k.moveTo(s * 30, -38); k.lineTo(s * 78, -38); k.quadraticCurveTo(s * 112, -34, s * 106, 8); k.lineTo(s * 96, 46); k.lineTo(s * 50, 92); }
  k.moveTo(0, -30); k.lineTo(0, 62); k.stroke();
  k.beginPath(); k.moveTo(-22, -82); k.lineTo(22, -82); k.lineTo(42, -18); k.lineTo(-42, -18); k.closePath(); k.fill(); k.lineWidth = 10; k.stroke(); k.restore();
}
function flecha(k, y) { k.beginPath(); k.moveTo(122, y); k.lineTo(262, y); k.lineTo(192, y + 76); k.fill(); }
const PINTAR = {
  garra: k => garra(k, 202, 1.42),
  bajar: k => { garra(k, 150, 1.12); flecha(k, 288); },
  sacar: k => { bola(k, 140, 104); flecha(k, 282); },
  coger: k => bola(k, 192, 136),
};
const hechos = {};
const textura = id => hechos[id] ??= dibujar(PINTAR[id]);

/* ---------- Formas, compartidas por todos los botones ---------- */
const torno = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 56);
const BASE = torno([[.0, 0], [.93, 0], [.95, .05], [.92, .15], [.84, .2], [.78, .2], [.74, .14], [.74, 0]]);
const TAPA = torno([[0, .44], [.3, .435], [.5, .415], [.62, .38], [.69, .32], [.71, .24], [.71, 0]].reverse());
const ARO = new THREE.TorusGeometry(.76, .03, 12, 64).rotateX(Math.PI / 2);
const PEGATINA = new THREE.PlaneGeometry(1.06, 1.06, 16, 16).rotateX(-Math.PI / 2);
{ const p = PEGATINA.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, .447 - .125 * Math.pow(Math.min(.62, Math.hypot(p.getX(i), p.getZ(i))) / .62, 3) * .55); } // sigue la curva de la tapa

/** Parpadeo de lámpara: `t` en segundos; con `prisa` va más deprisa */
export const lampara = (t, prisa) => (t * (prisa ? 3.2 : 1.35)) % 1 < .5 ? 1 : .08;

export function crearBoton(padre) {
  const grupo = new THREE.Group(), tapa = new THREE.Group(); padre.add(grupo); grupo.add(tapa);
  const pieza = (g, m, y, p) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = o.receiveShadow = true; p.add(o); };
  const aro = new THREE.MeshStandardMaterial({ color: '#7a5a10', emissiveIntensity: 0, roughness: .3 });
  const plastico = new THREE.MeshPhysicalMaterial({ roughness: .2, clearcoat: 1, clearcoatRoughness: .05, emissiveIntensity: 0 });
  const pegatina = new THREE.MeshBasicMaterial({ map: textura('garra'), transparent: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  pieza(BASE, new THREE.MeshStandardMaterial({ color: '#e8edf2', metalness: 1, roughness: .16 }), 0, grupo); pieza(ARO, aro, .19, grupo); pieza(TAPA, plastico, 0, tapa); tapa.add(new THREE.Mesh(PEGATINA, pegatina));
  let baja = 0, brillo = 0, vida = 0;
  return { grupo,
    /** `b` = { dibujo, color, activo, hundido }. Activo = se puede pulsar, y entonces parpadea; `luz` = lampara(…) */
    pintar(dt, b, luz) {
      baja += ((b.hundido ? 1 : 0) - baja) * Math.min(1, dt * 26); tapa.position.y = -.15 * baja;
      brillo += ((b.activo ? luz : 0) - brillo) * Math.min(1, dt * 18); vida += ((b.activo ? 1 : 0) - vida) * Math.min(1, dt * 10);
      const [color, brilla] = COLORES[b.color];
      plastico.color.copy(color).multiplyScalar(.65 + .35 * brillo).lerp(APAGADO, .78 * (1 - vida)); plastico.emissive.copy(brilla); plastico.emissiveIntensity = brillo * .75;
      aro.emissive.copy(brilla); aro.emissiveIntensity = brillo * 2.2; pegatina.opacity = .4 + .6 * vida; pegatina.map = textura(b.dibujo);
    } };
}
