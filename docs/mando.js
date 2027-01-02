// La consola en 3D, dibujada encima del panel de color: la palanca, la rueda de las bolas (maneta.js) y el botón de la garra con su ranura para la moneda.
// Están siempre en su sitio; lo que no se puede usar en cada momento se ve apagado.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { crearBoton, lampara, APAGADO } from './boton.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function crearMando(lienzo, zonaPalanca, zonaRueda, zonaGarra) {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true }); r.localClippingEnabled = true;
  r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const e = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 100);
  e.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .03).texture; e.environmentIntensity = .7;
  const sol = new THREE.DirectionalLight('#fff4e0', 2.2); sol.position.set(-3, 9, 3); sol.castShadow = true;
  Object.assign(sol.shadow.camera, { top: 6, bottom: -6, near: 1, far: 30 }); sol.shadow.mapSize.set(1024, 1024); sol.shadow.normalBias = .02;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShadowMaterial({ opacity: .28 })); panel.rotation.x = -Math.PI / 2; panel.receiveShadow = true;
  e.add(sol, panel);
  const cromo = new THREE.MeshStandardMaterial({ color: '#e8edf2', metalness: 1, roughness: .16 });
  const negro = new THREE.MeshPhysicalMaterial({ color: '#1c1218', roughness: .42, clearcoat: .6 }), goma = new THREE.MeshStandardMaterial({ color: '#241a20', roughness: .85 });
  const pieza = (g, m, y, padre) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = o.receiveShadow = true; padre.add(o); return o; };

  // Palanca (medidas para una zona de 2 x 2)
  const P = new THREE.Group(); e.add(P);
  pieza(new RoundedBoxGeometry(1.62, .12, 1.62, 5, .06), cromo, .06, P);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const t = pieza(new THREE.CylinderGeometry(.075, .085, .04, 20), cromo, .135, P); t.position.x = x * .66; t.position.z = z * .66; const c = pieza(new THREE.BoxGeometry(.1, .012, .022), negro, .156, P); c.position.x = x * .66; c.position.z = z * .66; c.rotation.y = x * z; }
  const luzAro = new THREE.MeshStandardMaterial({ color: '#7a5a10', emissive: '#ffd23a', emissiveIntensity: 0, roughness: .3 });
  pieza(new THREE.TorusGeometry(.62, .055, 14, 64).rotateX(Math.PI / 2), luzAro, .14, P);
  pieza(new THREE.CylinderGeometry(.58, .6, .06, 56), negro, .14, P);
  const fuelle = [0, 1, 2, 3].map(i => pieza(new THREE.TorusGeometry(.4 - i * .085, .085, 14, 44).rotateX(Math.PI / 2), goma, .21 + i * .085, P));
  const vara = new THREE.Group(); vara.position.y = .15; P.add(vara);
  pieza(new THREE.CylinderGeometry(.075, .085, 1.0, 24), cromo, .55, vara);
  pieza(new THREE.CylinderGeometry(.14, .11, .08, 28), cromo, .86, vara);
  const rojo = new THREE.MeshPhysicalMaterial({ color: '#e3122f', roughness: .12, clearcoat: 1, clearcoatRoughness: .03 });
  pieza(new THREE.SphereGeometry(.36, 48, 32), rojo, 1.18, vara);

  // Rueda: aquí solo su sitio, tumbado sobre el panel
  const R = new THREE.Group(), rueda = new THREE.Group(); rueda.rotation.x = -Math.PI / 2; R.add(rueda); e.add(R);

  // Botón de la garra y, justo encima, la ranura por donde entra la moneda
  const G = new THREE.Group(), botonGarra = crearBoton(G), ROJO = rojo.color.clone(), Z_RANURA = -1.2; e.add(G);
  pieza(new RoundedBoxGeometry(.92, .14, .36, 4, .06), cromo, .07, G).position.z = Z_RANURA;
  pieza(new THREE.BoxGeometry(.6, .01, .1), negro, .142, G).position.z = Z_RANURA;
  const corte = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); // lo que ya ha entrado no se dibuja
  const moneda = pieza(new THREE.CylinderGeometry(.27, .27, .06, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffc02a', metalness: 1, roughness: .22, clippingPlanes: [corte] }), 0, G); moneda.visible = false;

  let inclinado = 1.1; const suelo = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), rayo = new THREE.Raycaster(), v2 = new THREE.Vector2();
  let nitidez = 2, ancho = 0, alto = 0, t = 0, x = 0, y = 0, brilloP = 0, vidaP = 0;

  // Coloca cada pieza justo debajo de su zona táctil
  function colocar() {
    const c = lienzo.getBoundingClientRect(); if (!c.width || !c.height) return false;
    if (Math.abs(c.width - ancho) < 1 && Math.abs(c.height - alto) < 1) return true;
    ancho = c.width; alto = c.height; r.setPixelRatio(nitidez); r.setSize(ancho, alto, false);
    // Sin perspectiva: así cada mando se ve igual de recto esté donde esté, como el panel en el que va montado
    inclinado = innerWidth > innerHeight ? 1.24 : 1.1; const D = 26, H = 3.65; cam.top = H; cam.bottom = -H; cam.right = H * ancho / alto; cam.left = -cam.right; cam.position.set(0, Math.sin(inclinado) * D, Math.cos(inclinado) * D); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const porPixel = 2 * H / alto;
    for (const [g, z, k, baj] of [[P, zonaPalanca, .5, .13], [R, zonaRueda, .5, .05], [G, zonaGarra, .5, .05]]) {
      const b = z.getBoundingClientRect(); v2.set((b.left + b.width / 2 - c.left) / ancho * 2 - 1, 1 - (b.top + b.height * (.5 + baj) - c.top) / alto * 2);
      rayo.setFromCamera(v2, cam); rayo.ray.intersectPlane(suelo, g.position); g.scale.setScalar(b.width * porPixel * k);
    }
    corte.constant = -.14 * G.scale.x; const m = ancho * porPixel / 2 + 2; sol.shadow.camera.left = -m; sol.shadow.camera.right = m; sol.shadow.camera.updateProjectionMatrix();
    return true;
  }

  return { rueda, get aplastado() { return Math.sin(inclinado); },
    nitidez(n) { nitidez = n; ancho = 0; }, // píxeles reales por cada píxel de pantalla
    /** s = { palanca: { x, y, activo, luz }, prisa, garra, moneda }; `garra`, como en boton.js; `moneda`, de 0 a 1 mientras entra */
    pintar(dt, s) {
      if (!colocar()) return;
      t += dt; const k = Math.min(1, dt * 16), p = s.palanca;
      x += (p.x - x) * k; y += (p.y - y) * k;
      vara.rotation.set(y * .42, 0, -x * .42);
      fuelle.forEach((f, i) => { f.position.x = x * .035 * i; f.position.z = y * .035 * i; f.rotation.set(y * .1 * i, 0, -x * .1 * i); });
      const luz = lampara(t, s.prisa);
      brilloP += ((p.luz ? luz : 0) - brilloP) * Math.min(1, dt * 18); luzAro.emissiveIntensity = brilloP * 2.2;
      vidaP += ((p.activo ? 1 : 0) - vidaP) * Math.min(1, dt * 10); rojo.color.copy(ROJO).lerp(APAGADO, .78 * (1 - vidaP));
      botonGarra.pintar(dt, s.garra, luz);
      moneda.visible = s.moneda >= 0;
      if (moneda.visible) { const k = Math.min(1, s.moneda), j = k * k * (3 - 2 * k); moneda.position.set(0, 1.3 - 1.5 * j, Z_RANURA); moneda.rotation.y = Math.PI * 4 * (1 - j); }
      r.render(e, cam);
    },
  };
}
