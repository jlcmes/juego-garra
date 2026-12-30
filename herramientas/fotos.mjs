// Vuelve a hacer las fotos de docs/fotos/ con el propio juego. Hay que usarlo al añadir o cambiar un regalo o algo de la tiendecita.
//   npm install --no-save playwright && npx playwright install chromium
//   node herramientas/fotos.mjs
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const DOCS = fileURLToPath(new URL('../docs/', import.meta.url));
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const servidor = createServer(async (pide, da) => {
  const ruta = new URL(pide.url, 'http://x').pathname;
  try { const f = join(DOCS, ruta.endsWith('/') ? ruta + 'index.html' : ruta), b = await readFile(f); da.writeHead(200, { 'content-type': TIPOS[extname(f)] ?? 'application/octet-stream' }).end(b); }
  catch { da.writeHead(404).end(); }
}).listen(0);

const navegador = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pagina = await navegador.newPage();
await pagina.goto(`http://localhost:${servidor.address().port}/`);
await pagina.waitForFunction(() => window.garra, null, { timeout: 180000 });
const fotos = await pagina.evaluate(() => { garra.parar(); return garra.hacerFotos(); });
await mkdir(join(DOCS, 'fotos'), { recursive: true });
for (const [nombre, url] of Object.entries(fotos)) await writeFile(join(DOCS, 'fotos', nombre + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
console.log(Object.keys(fotos).length, 'fotos guardadas en docs/fotos/');
await navegador.close(); servidor.close();
