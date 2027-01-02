// Física de la máquina: paredes, premios y garra. No sabe nada de dibujos.
import RAPIER from '@dimforge/rapier3d-compat';

export const DT = 1 / 120;
export const W = 3.1, D = 2.3;                       // medio ancho y medio fondo de la urna
export const HUECO = { x0: -W, x1: -1.3, z0: .5, z1: D, alto: 1.5 };
export const CAIDA = { x: -2.2, z: 1.4 };            // punto donde la garra suelta el premio
export const ARRIBA = 4.05, RIEL = 5.25;              // altura de la garra en reposo y del riel
export const PELUCHE = 1.3; // tamaño de los peluches
export const CENTRO = { x: .7, z: -.2 };
// Perfil de cada dedo: distancia al eje (r) y altura (y) desde su bisagra
export const DEDO = [[0, 0], [.34, -.2], [.5, -.56], [.33, -.95], [-.1, -1.17]];
// Ajustes medidos con cientos de jugadas simuladas
export const P = { margen: .2, fuerza: 160, ayuda: 15 };
export const R_BISAGRA = .22, Y_BISAGRA = -.16, ABIERTO = .62;
const G_PARED = 1, G_PREMIO = 2, G_DEDO = 4;
const grupos = (soy, choco) => (soy << 16) | choco;

export async function crearFisica() {
  await RAPIER.init();
  return new Fisica();
}

class Fisica {
  constructor() {
    const w = this.mundo = new RAPIER.World({ x: 0, y: -22, z: 0 });
    w.timestep = DT;
    w.numSolverIterations = 6;
    this.premios = new Set();
    this.paredes();
    this.crearGarra();
  }

  paredes() {
    const caja = (x0, x1, y0, y1, z0, z1, rot) => {
      const c = RAPIER.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)
        .setTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
        .setFriction(.5).setRestitution(.15).setCollisionGroups(grupos(G_PARED, G_PREMIO));
      if (rot) c.setRotation(rot);
      this.mundo.createCollider(c);
    };
    const h = HUECO;
    caja(h.x1, W, -1, 0, -D, D);
    caja(-W, h.x1, -1, 0, -D, h.z0);
    caja(-W - 1, -W, -4, 9, -D - 1, D + 1);
    caja(W, W + 1, -4, 9, -D - 1, D + 1);
    caja(-W, W, -4, 9, -D - 1, -D);
    caja(-W, W, -4, 9, D, D + 1);
    caja(h.x1, h.x1 + .08, -2.5, h.alto, h.z0, D);
    caja(-W, h.x1 + .08, -2.5, h.alto, h.z0 - .08, h.z0);
    // Rampas en los bordes: empujan los premios hacia donde llega la garra
    const q = (ex, ez, a) => ({ x: ex * Math.sin(a / 2), y: 0, z: ez * Math.sin(a / 2), w: Math.cos(a / 2) });
    const r = Math.PI / 4, s = .3;
    caja(W - s, W + s, -s, s, -D, D, q(0, 1, r));
    caja(-W, W, -s, s, -D - s, -D + s, q(1, 0, r));
    caja(h.x1, W, -s, s, D - s, D + s, q(1, 0, r));
    caja(-W - s, -W + s, -s, s, -D, h.z0 - .3, q(0, 1, r));
  }

  crearGarra() {
    const w = this.mundo;
    const g = this.garra = { x: CENTRO.x, y: ARRIBA, z: CENTRO.z, vx: 0, vz: 0, ax: 0, az: 0, wx: 0, wz: 0, dedos: [] };
    g.cuerpo = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(g.x, g.y, g.z));
    w.createCollider(RAPIER.ColliderDesc.cylinder(.1, .24).setTranslation(0, -.08, 0)
      .setFriction(.6).setCollisionGroups(grupos(G_DEDO, G_PREMIO)), g.cuerpo);
    for (let i = 0; i < 3; i++) {
      const f = Math.PI / 2 + i * Math.PI * 2 / 3, c = Math.cos(f), s = Math.sin(f);
      const ancla = { x: c * R_BISAGRA, y: Y_BISAGRA, z: s * R_BISAGRA };
      const cuerpo = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(g.x + ancla.x, g.y + ancla.y, g.z + ancla.z)
        .setAngularDamping(2).setCanSleep(false).setCcdEnabled(true).setAdditionalSolverIterations(6));
      for (let k = 1; k < DEDO.length; k++) {
        const [r0, y0] = DEDO[k - 1], [r1, y1] = DEDO[k];
        const L = Math.hypot(r1 - r0, y1 - y0), a = Math.atan2(y1 - y0, r1 - r0);
        // giro del tramo en el plano radial y después alrededor del eje vertical
        const qa = [0, 0, Math.sin(a / 2), Math.cos(a / 2)], qb = [0, Math.sin(-f / 2), 0, Math.cos(-f / 2)];
        const rm = (r0 + r1) / 2;
        w.createCollider(RAPIER.ColliderDesc.roundCuboid(L / 2, .02, k === DEDO.length - 1 ? .13 : .07, .025)
          .setTranslation(c * rm, (y0 + y1) / 2, s * rm).setRotation(mulQ(qb, qa))
          .setDensity(14).setFriction(1.1).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Max)
          .setCollisionGroups(grupos(G_DEDO, G_PREMIO)), cuerpo);
      }
      const j = w.createImpulseJoint(RAPIER.JointData.revolute(ancla, { x: 0, y: 0, z: 0 }, { x: -s, y: 0, z: c }), g.cuerpo, cuerpo, true);
      j.setContactsEnabled(false);
      j.setLimits(0, ABIERTO);
      j.configureMotorModel(RAPIER.MotorModel.ForceBased);
      g.dedos.push({ cuerpo, j, f });
    }
    this.abrir();
  }

  motor(objetivo, k, c) { for (const d of this.garra.dedos) d.j.configureMotorPosition(objetivo, k, c); }
  abrir() { this.motor(ABIERTO, 90, 9); }
  cerrar() { this.motor(-.3, P.fuerza, 16); }

  // tipo: 'bola' | 'peluche' | 'piedra'
  anadir(tipo, x, y, z, datos) {
    const a = Math.random() * 6.28, b = Math.random() - .5;
    const n = Math.hypot(Math.cos(a / 2), Math.sin(a / 2), b);
    const c = this.mundo.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z)
      .setRotation({ x: b / n, y: Math.sin(a / 2) / n, z: 0, w: Math.cos(a / 2) / n })
      .setLinearDamping(tipo === 'peluche' ? .5 : .1).setAngularDamping(tipo === 'peluche' ? 2.2 : .7).setCcdEnabled(tipo === 'piedra'));
    const poner = (d, dens, fr, re) => this.mundo.createCollider(d.setDensity(dens).setFriction(fr).setRestitution(re)
      .setCollisionGroups(grupos(G_PREMIO, G_PARED | G_PREMIO | G_DEDO)), c);
    if (tipo === 'bola') poner(RAPIER.ColliderDesc.ball(.44), .55, .45, .35);
    else if (tipo === 'piedra') poner(RAPIER.ColliderDesc.ball(.15), 2, .6, .2);
    else {
      const E = PELUCHE;
      poner(RAPIER.ColliderDesc.ball(.32 * E).setTranslation(0, .19 * E, 0), .24, .9, .05);
      poner(RAPIER.ColliderDesc.ball(.31 * E).setTranslation(0, -.23 * E, 0), .28, .9, .05);
      for (const s of [-1, 1]) poner(RAPIER.ColliderDesc.ball(.13 * E).setTranslation(s * .17 * E, -.46 * E, .13 * E), .2, .9, .05);
    }
    const p = { tipo, cuerpo: c, ...datos };
    this.premios.add(p);
    c.userData = p;
    return p;
  }
  /** Deja de chocar con todo y cae por el hueco */
  soltar(p, v) { for (let i = 0; i < p.cuerpo.numColliders(); i++) p.cuerpo.collider(i).setCollisionGroups(0); p.cuerpo.setLinvel(v, true); p.cuerpo.wakeUp(); }
  quitar(p) { this.premios.delete(p); this.mundo.removeRigidBody(p.cuerpo); }

  // Si algo se queda enganchado o montado en la garra ya abierta, deja de tocarla y cae
  desenganchar() {
    const g = this.garra;
    for (const p of this.premios) {
      const t = p.cuerpo.translation(), arriba = t.y > g.y - 1.55 && Math.hypot(t.x - g.x, t.z - g.z) < 1.5;
      if (arriba === !!p.suelto) continue;
      p.suelto = arriba; p.cuerpo.wakeUp();
      for (let i = 0; i < p.cuerpo.numColliders(); i++) p.cuerpo.collider(i).setCollisionGroups(grupos(G_PREMIO, G_PARED | G_PREMIO | (arriba ? 0 : G_DEDO)));
    }
  }

  /** ¿Cuánto se ve un premio desde `ojo`? De 0 (tapado del todo por otros) a 5 puntos a la vista */
  aLaVista(premio, ojo, radio = .3) {
    const c = premio.cuerpo.translation(); let n = 0;
    for (const [dx, dy] of [[0, 0], [radio, 0], [-radio, 0], [0, radio], [0, -radio]]) {
      const d = { x: c.x + dx - ojo.x, y: c.y + dy - ojo.y, z: c.z - ojo.z }, l = Math.hypot(d.x, d.y, d.z);
      const t = this.mundo.castRay(new RAPIER.Ray(ojo, { x: d.x / l, y: d.y / l, z: d.z / l }), l, true, undefined, grupos(G_PREMIO, G_PREMIO));
      if (!t || t.collider.parent()?.handle === premio.cuerpo.handle) n++;
    }
    return n;
  }
  // Primer objeto que hay justo debajo de la garra: es lo que marca el láser
  laser(x = this.garra.px ?? this.garra.x, y = this.garra.y - .2, z = this.garra.pz ?? this.garra.z) {
    const rayo = new RAPIER.Ray({ x, y, z }, { x: 0, y: -1, z: 0 });
    const t = this.mundo.castRay(rayo, 12, true, undefined, grupos(G_DEDO, G_PREMIO));
    if (!t) return { x, y: 0, z, premio: null };
    return { x, y: y - t.timeOfImpact, z, premio: t.collider.parent()?.userData ?? null };
  }

  // Un paso: la garra cuelga de un cable, así que se balancea al acelerar
  paso(vx, vz, vy) {
    const g = this.garra, L = RIEL - g.y;
    const acx = (vx - g.vx) / DT, acz = (vz - g.vz) / DT;
    g.vx = vx; g.vz = vz;
    g.x += vx * DT; g.z += vz * DT; g.y += vy * DT;
    const k = 22 / Math.max(L, 1);
    g.wx += (-k * g.ax - 3.2 * g.wx - .3 * acx / Math.max(L, 1)) * DT; g.ax += g.wx * DT;
    g.wz += (-k * g.az - 3.2 * g.wz - .3 * acz / Math.max(L, 1)) * DT; g.az += g.wz * DT;
    g.px = g.x + Math.sin(g.ax) * L; g.pz = g.z + Math.sin(g.az) * L;
    g.cuerpo.setNextKinematicTranslation({ x: g.px, y: g.y, z: g.pz });
    const n = Math.hypot(1, g.az / 2, g.ax / 2);
    g.cuerpo.setNextKinematicRotation({ x: -g.az / 2 / n, y: 0, z: g.ax / 2 / n, w: 1 / n });
    this.mundo.step();
  }
}

function mulQ([ax, ay, az, aw], [bx, by, bz, bw]) {
  return { x: aw * bx + ax * bw + ay * bz - az * by, y: aw * by - ax * bz + ay * bw + az * bx,
    z: aw * bz + ax * by - ay * bx + az * bw, w: aw * bw - ax * bx - ay * by - az * bz };
}

// Lleva la garra por todo el recorrido: bajar, cerrar, subir, llevar, soltar y volver
export class Jugada {
  constructor(f) { this.f = f; this.fase = 'mover'; this.t = 0; this.v = { x: 0, z: 0 }; this.avisos = []; }
  ir(fase) { this.fase = fase; this.t = 0; this.avisos.push(fase); }
  bajar() { if (this.fase === 'mover') this.ir('bajar'); }
  paso(mx = 0, mz = 0) {
    const f = this.f, g = f.garra; let vx = 0, vz = 0, vy = 0;
    this.t += DT;
    const hacia = (x, z, vel) => {
      const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz);
      if (d > .01) { const v = Math.min(vel, d * 4); vx = dx / d * v; vz = dz / d * v; }
      return d < .04;
    };
    if (this.fase === 'mover') {
      const n = Math.max(1, Math.hypot(mx, mz));
      vx = mx / n * 2.1; vz = mz / n * 2.1;
    } else if (this.fase === 'bajar') {
      if (this.t > .35) {
        const l = f.laser();
        const suelo = l.premio && l.premio.tipo !== 'piedra' ? l.y + P.margen : 1.28;
        vy = -2.6;
        if (g.y <= Math.max(suelo, 1.28)) { vy = 0; this.elegido = l.premio; f.cerrar(); this.ir('cerrar'); }
      }
    } else if (this.fase === 'cerrar') {
      if (this.t > .9) this.ir('subir');
    } else if (this.fase === 'subir') {
      vy = Math.min(1.8, this.t * 2); if (g.y >= ARRIBA) { vy = 0; this.ir('llevar'); }
    } else if (this.fase === 'llevar') {
      if (hacia(CAIDA.x, CAIDA.z, Math.min(1.5, this.t * 1.2)) && this.t > .6) this.ir('esperar');
    } else if (this.fase === 'esperar') {
      if (this.t > .5) { f.abrir(); this.ir('soltar'); }
    } else if (this.fase === 'soltar') {
      if (this.t > .6) f.desenganchar();
      if (this.t > 1.6) this.ir('volver');
    } else if (this.fase === 'volver') {
      f.desenganchar(); if (hacia(CENTRO.x, CENTRO.z, 2.2)) this.ir('mover');
    }
    const s = this.v, a = 9 * DT;
    s.x += Math.max(-a, Math.min(a, vx - s.x)); s.z += Math.max(-a, Math.min(a, vz - s.z));
    if (this.fase === 'mover') { // sin salirse ni ponerse encima del hueco
      const nx = g.x + s.x * DT, nz = g.z + s.z * DT;
      if (Math.abs(nx) > 2.3) s.x = 0;
      if (Math.abs(nz) > 1.5) s.z = 0;
      if (nx < -.7 && nz > -.1) { if (g.x >= -.7) s.x = Math.max(0, s.x); else if (g.z <= -.1) s.z = Math.min(0, s.z); }
    }
    // Ayudita: un tirón suave (menor que el peso) hacia el centro de la garra para el premio elegido
    const e = this.elegido;
    if (e && P.ayuda && ['cerrar', 'subir', 'llevar', 'esperar'].includes(this.fase) && f.premios.has(e)) {
      const t = e.cuerpo.translation(), dx = g.px - t.x, dy = g.y - .74 - t.y, dz = g.pz - t.z, d = Math.hypot(dx, dy, dz);
      if (d < .75 && d > .02) { const i = e.cuerpo.mass() * Math.min(P.ayuda, d * 80) * DT / d; e.cuerpo.applyImpulse({ x: dx * i, y: dy * i, z: dz * i }, true); }
    }
    f.paso(s.x, s.z, vy);
  }
}
