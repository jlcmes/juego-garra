// La consola en 3D: palanca de recreativa y botón luminoso. Se dibuja encima del panel de color.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function crearMando(lienzo, zonaPalanca, zonaBoton) {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
  r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const e = new THREE.Scene(), cam = new THREE.PerspectiveCamera(16, 1, 1, 100);
  e.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .03).texture; e.environmentIntensity = .7;
  const sol = new THREE.DirectionalLight('#fff4e0', 2.2); sol.position.set(-3, 9, 3); sol.castShadow = true;
  Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 5, bottom: -5, near: 1, far: 20 }); sol.shadow.mapSize.set(1024, 1024); sol.shadow.normalBias = .02;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShadowMaterial({ opacity: .28 })); panel.rotation.x = -Math.PI / 2; panel.receiveShadow = true;
  e.add(sol, panel);
  const cromo = new THREE.MeshStandardMaterial({ color: '#e8edf2', metalness: 1, roughness: .16 });
  const negro = new THREE.MeshPhysicalMaterial({ color: '#1c1218', roughness: .42, clearcoat: .6 }), goma = new THREE.MeshStandardMaterial({ color: '#241a20', roughness: .85 });
  const pieza = (g, m, y, padre) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = o.receiveShadow = true; padre.add(o); return o; };
  const giro = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 56);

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

  // Botón
  const B = new THREE.Group(); e.add(B);
  pieza(giro([[.0, 0], [.93, 0], [.95, .05], [.92, .15], [.84, .2], [.78, .2], [.74, .14], [.74, 0]]), cromo, 0, B);
  const luzAro2 = luzAro.clone(); pieza(new THREE.TorusGeometry(.76, .03, 12, 64).rotateX(Math.PI / 2), luzAro2, .19, B);
  const tapa = new THREE.Group(); B.add(tapa);
  const plastico = new THREE.MeshPhysicalMaterial({ roughness: .2, clearcoat: 1, clearcoatRoughness: .05, emissiveIntensity: 0 });
  pieza(giro([[0, .44], [.3, .435], [.5, .415], [.62, .38], [.69, .32], [.71, .24], [.71, 0]].reverse()), plastico, 0, tapa);
  const dibujar = f => { const c = document.createElement('canvas'); c.width = c.height = 384; const k = c.getContext('2d'); k.lineJoin = k.lineCap = 'round'; k.textAlign = 'center'; k.fillStyle = k.strokeStyle = '#3d0c26'; f(k); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const letra = (k, t) => { let n = 92; do { k.font = `900 ${n}px Grandstander, "Comic Sans MS", sans-serif`; n -= 3; } while (k.measureText(t).width > 330); k.fillText(t, 192, 312); };
  const dibMoneda = dibujar(k => {
    k.beginPath(); k.arc(192, 128, 92, 0, 7); k.fill(); k.fillStyle = '#ffd84a'; k.beginPath(); k.arc(192, 128, 76, 0, 7); k.fill(); k.fillStyle = '#3d0c26'; k.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 24 : 54; k.lineTo(192 + Math.cos(a) * q, 132 + Math.sin(a) * q); } k.fill(); letra(k, 'Moneda');
  });
  const dibGarra = dibujar(k => {
    k.lineWidth = 24; k.beginPath(); k.moveTo(192, 34); k.lineTo(192, 196); k.moveTo(176, 88); k.bezierCurveTo(92, 100, 92, 176, 138, 212); k.moveTo(208, 88); k.bezierCurveTo(292, 100, 292, 176, 246, 212); k.stroke();
    k.beginPath(); k.arc(192, 84, 27, 0, 7); k.fill(); letra(k, 'Bajar');
  });
  // La pegatina sigue la curva de la tapa
  const pega = new THREE.PlaneGeometry(1.06, 1.06, 16, 16).rotateX(-Math.PI / 2), pp = pega.attributes.position;
  for (let i = 0; i < pp.count; i++) pp.setY(i, .447 - .125 * Math.pow(Math.min(.62, Math.hypot(pp.getX(i), pp.getZ(i))) / .62, 3) * .55);
  const matPega = new THREE.MeshBasicMaterial({ map: dibMoneda, transparent: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const pegatina = new THREE.Mesh(pega, matPega); tapa.add(pegatina);

  const AMARILLO = new THREE.Color('#ffb400'), VERDE = new THREE.Color('#12b85c'), LUZ_A = new THREE.Color('#ffc400'), LUZ_V = new THREE.Color('#19ff7c');
  const inclinado = 1.02, suelo = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), rayo = new THREE.Raycaster(), v2 = new THREE.Vector2();
  let nitidez = 2, ancho = 0, alto = 0, t = 0, x = 0, y = 0, baja = 0, brilloB = 0, brilloP = 0;

  // Coloca cada pieza justo debajo de su zona táctil
  function colocar() {
    const c = lienzo.getBoundingClientRect(); if (!c.width || !c.height) return false;
    if (Math.abs(c.width - ancho) < 1 && Math.abs(c.height - alto) < 1) return true;
    ancho = c.width; alto = c.height; r.setPixelRatio(nitidez); r.setSize(ancho, alto, false);
    const D = 26; cam.aspect = ancho / alto; cam.position.set(0, Math.sin(inclinado) * D, Math.cos(inclinado) * D); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const porPixel = 2 * D * Math.tan(cam.fov * Math.PI / 360) / alto;
    for (const [g, z, k, baj] of [[P, zonaPalanca, .5, .13], [B, zonaBoton, .52, .03]]) {
      const b = z.getBoundingClientRect(); v2.set((b.left + b.width / 2 - c.left) / ancho * 2 - 1, 1 - (b.top + b.height * (.5 + baj) - c.top) / alto * 2);
      rayo.setFromCamera(v2, cam); rayo.ray.intersectPlane(suelo, g.position); g.scale.setScalar(b.width * porPixel * k);
    }
    return true;
  }

  return {
    nitidez(n) { nitidez = n; ancho = 0; }, // píxeles reales por cada píxel de pantalla
    pintar(dt, s) {
      if (!colocar()) return;
      t += dt; const k = Math.min(1, dt * 16);
      x += (s.palanca.x - x) * k; y += (s.palanca.y - y) * k; baja += ((s.hundido ? 1 : 0) - baja) * Math.min(1, dt * 26);
      vara.rotation.set(y * .42, 0, -x * .42);
      fuelle.forEach((f, i) => { f.position.x = x * .035 * i; f.position.z = y * .035 * i; f.rotation.set(y * .1 * i, 0, -x * .1 * i); });
      tapa.position.y = -.15 * baja;
      // Parpadeo de lámpara: enciende rápido y se apaga despacio
      const fase = (t * (s.prisa ? 3.2 : 1.35)) % 1, lampara = fase < .5 ? 1 : .08;
      brilloB += ((s.luzBoton ? lampara : 0) - brilloB) * Math.min(1, dt * 18); brilloP += ((s.luzPalanca ? lampara : 0) - brilloP) * Math.min(1, dt * 18);
      const enc = .45 + .55 * Math.max(brilloB, s.luzBoton ? .35 : 0);
      plastico.color.copy(s.moneda ? AMARILLO : VERDE).multiplyScalar(enc); plastico.emissive.copy(s.moneda ? LUZ_A : LUZ_V); plastico.emissiveIntensity = brilloB * .75;
      luzAro2.emissive.copy(plastico.emissive); luzAro2.emissiveIntensity = brilloB * 2.2; luzAro.emissiveIntensity = brilloP * 2.2;
      const m = s.moneda ? dibMoneda : dibGarra; if (matPega.map !== m) matPega.map = m;
      r.render(e, cam);
    },
  };
}
