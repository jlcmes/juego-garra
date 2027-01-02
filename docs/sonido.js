// Música tranquila y alegre, efectos y voz. La música y los efectos se generan aquí; la voz es la del móvil o, si no hay, la de voces.json.
let ctx, general, musica, efectos, eco, motorOsc, motorVol, reloj, encendido = true, compas = 0, siguiente = 0;
const hz = n => 440 * 2 ** ((n - 69) / 12);

export function despertar() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      general = ctx.createGain(); general.gain.value = encendido ? 1 : 0; general.connect(ctx.destination);
      musica = ctx.createGain(); musica.gain.value = .5; musica.connect(general);
      efectos = ctx.createGain(); efectos.gain.value = .55; efectos.connect(general);
      eco = ctx.createDelay(1); eco.delayTime.value = .42;
      const v = ctx.createGain(), f = ctx.createBiquadFilter(); v.gain.value = .32; f.type = 'lowpass'; f.frequency.value = 1800;
      eco.connect(f).connect(v); v.connect(eco); v.connect(musica);
      motorOsc = ctx.createOscillator(); motorOsc.type = 'triangle'; motorOsc.frequency.value = 90;
      motorVol = ctx.createGain(); motorVol.gain.value = 0; motorOsc.connect(motorVol).connect(efectos); motorOsc.start();
      siguiente = ctx.currentTime + .2;
      reloj = setInterval(programar, 200);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* sin audio también se juega */ }
}
export function activar(si) { encendido = si; if (general) general.gain.setTargetAtTime(si ? 1 : 0, ctx.currentTime, .05); if (!si) { clearTimeout(espera); callarPropia(); } if (!si) try { window.Garra ? window.Garra.callar() : speechSynthesis.cancel(); } catch {} }
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

function nota(n, t, dur, vol, tipo, destino, ataque = .01) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.value = hz(n);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(.0006, t + dur);
  o.connect(g).connect(destino); o.start(t); o.stop(t + dur + .05);
  return g;
}
// Cajita de música: acorde suave de fondo y notas sueltas encima, sin batería
const ACORDES = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 53, 60, 69], [43, 55, 62, 69], [48, 55, 64, 67], [40, 52, 59, 67], [41, 53, 60, 64], [43, 50, 59, 65]];
const MELODIAS = [[76, 0, 79, 0, 84, 0, 83, 79], [76, 0, 72, 0, 74, 76, 0, 0], [81, 0, 79, 0, 77, 0, 72, 0], [74, 0, 79, 0, 81, 79, 0, 0], [84, 0, 0, 79, 76, 0, 79, 0], [83, 0, 79, 0, 76, 0, 0, 74], [72, 0, 77, 0, 81, 0, 79, 77], [79, 0, 0, 74, 0, 0, 71, 0]];
const PULSO = .44;
function programar() {
  if (!ctx || ctx.state !== 'running') return;
  while (siguiente < ctx.currentTime + .7) {
    const i = compas % 8, vuelta = Math.floor(compas / 8) % 3;
    for (const n of ACORDES[i]) nota(n, siguiente, PULSO * 9.5, .05, 'sine', musica, 1.1);
    nota(ACORDES[i][0] - 0, siguiente, 2.4, .1, 'triangle', musica, .04);
    MELODIAS[vuelta === 1 ? (i + 4) % 8 : i].forEach((n, k) => {
      if (!n || (vuelta === 2 && k % 4 > 1)) return;
      const t = siguiente + k * PULSO + Math.random() * .015;
      const a = nota(n, t, 1.7, .11, 'sine', musica); a.connect(eco);
      nota(n + 12, t, .6, .025, 'sine', musica);
    });
    siguiente += PULSO * 8; compas++;
  }
}

const ya = f => (...a) => { if (ctx && encendido) f(ctx.currentTime, ...a); };
export const suena = {
  moneda: ya(t => { nota(88, t, .25, .2, 'square', efectos); nota(93, t + .08, .6, .2, 'square', efectos); }),
  boton: ya(t => nota(64, t, .15, .3, 'triangle', efectos)),
  cierra: ya(t => { nota(50, t, .12, .35, 'square', efectos); nota(45, t + .12, .15, .3, 'square', efectos); }),
  piedra: ya(t => { nota(91, t, .3, .2, 'sine', efectos); nota(98, t + .07, .5, .2, 'sine', efectos); }),
  tembleque: ya(t => { for (let i = 0; i < 5; i++) nota(60 + i * 2, t + i * .11, .1, .22, 'triangle', efectos); }),
  premio: ya(t => [72, 76, 79, 84, 88].forEach((n, i) => { nota(n, t + i * .09, .9, .22, 'triangle', efectos); })),
  // Carillón de colección completa: campanas con sus armónicos
  campanas: ya(t => [67, 72, 76, 79, 84, 83, 84, 88, 91, 96].forEach((n, i) => { const c = t + i * .2; [[0, .2, 2.6], [12, .1, 1.8], [19.02, .06, 1.2], [28, .03, .7]].forEach(([d, v, l]) => { const g = nota(n + d, c, l, v, 'sine', efectos); if (!d) g.connect(eco); }); })),
  casi: ya(t => { nota(67, t, .4, .2, 'sine', efectos); nota(64, t + .2, .6, .2, 'sine', efectos); }),
  toque: ya((t, f) => nota(40 + Math.random() * 8, t, .09, Math.min(.18, f), 'sine', efectos)),
};
export function motor(v) { if (motorVol) { motorVol.gain.setTargetAtTime(v * .05, ctx.currentTime, .06); motorOsc.frequency.setTargetAtTime(80 + v * 45, ctx.currentTime, .1); } }
let frase = null, espera = 0, propia = null, turnoVoz = 0, fuentes = []; // la frase se guarda: si no, algunos móviles la cortan a medias
const hayVozMovil = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
const cargarVoces = () => propia ??= fetch('voces.json').then(r => r.json()).catch(() => propia = null);
/** Deja listas las frases preparadas si este navegador no trae voz (dentro de otras apps de Android no la hay) */
export const prepararVoz = () => window.Garra || hayVozMovil() ? null : cargarVoces();
/** Cada frase suelta tiene su audio en voces.json, con este nombre: sin signos y en minúsculas */
export const trocear = texto => texto.split(/[.!?]+/).map(t => t.replace(/[¡¿,]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()).filter(Boolean);
function callarPropia() { turnoVoz++; for (const f of fuentes) try { f.stop(); } catch {} fuentes = []; if (ctx && musica) { musica.gain.cancelScheduledValues(ctx.currentTime); musica.gain.setTargetAtTime(.5, ctx.currentTime, .2); } }
async function decirPropia(texto) { // una detrás de otra, las frases que forman el texto
  callarPropia(); const mio = turnoVoz, voces = await cargarVoces(); if (!voces || !ctx || mio !== turnoVoz) return;
  const ondas = await Promise.all(trocear(texto).filter(t => voces[t]).map(t => ctx.decodeAudioData(Uint8Array.from(atob(voces[t]), c => c.charCodeAt(0)).buffer)));
  if (mio !== turnoVoz || !encendido || !ondas.length) return;
  const t = ctx.currentTime; let cuando = t + .05;
  for (const o of ondas) { const g = ctx.createGain(), f = ctx.createBufferSource(); g.gain.value = 1.2; f.buffer = o; f.connect(g).connect(general); f.start(cuando); fuentes.push(f); cuando += o.duration + .1; }
  musica.gain.cancelScheduledValues(t); musica.gain.setTargetAtTime(.18, t, .05); musica.gain.setTargetAtTime(.5, cuando, .3); // la música baja mientras habla
}
export function decir(texto) {
  if (!encendido) return;
  if (window.Garra) return window.Garra.decir(texto); // en la app de Android habla el propio móvil
  if (!hayVozMovil()) return void decirPropia(texto).catch(() => {});
  try {
    clearTimeout(espera); callarPropia(); let empezo = false; speechSynthesis.cancel(); speechSynthesis.resume();
    const u = frase = new SpeechSynthesisUtterance(texto); u.lang = 'es-ES'; u.rate = .95; u.pitch = 1.2; u.onstart = () => empezo = true;
    const voces = speechSynthesis.getVoices(), v = voces.find(v => v.lang === 'es-ES') || voces.find(v => v.lang.startsWith('es'));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
    espera = setTimeout(() => { if (encendido && !empezo && !speechSynthesis.speaking) { speechSynthesis.cancel(); decirPropia(texto).catch(() => {}); } }, 1200); // tiene voz, pero no arranca
  } catch { decirPropia(texto).catch(() => {}); }
}
