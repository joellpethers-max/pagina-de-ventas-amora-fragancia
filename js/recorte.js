// Separa el perfume del fondo, dentro del navegador del administrador. La foto no sale del equipo.
// Modelo U²-Netp (Apache 2.0). Pesa unos 18 MB la primera vez; los clientes nunca lo bajan.
const N = 320, base = new URL('../lib/ia/', import.meta.url);
let sesion;
const abrir = () => sesion ||= (async () => {
  const ort = await import('../lib/ia/ort.wasm.min.mjs');
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = base.href;
  const r = await fetch(new URL('u2netp.onnx', base)); if (!r.ok) throw new Error('No se pudo bajar el recortador.');
  return { ort, s: await ort.InferenceSession.create(await r.arrayBuffer(), { executionProviders: ['wasm'] }) };
})().catch(e => { sesion = null; throw e; });

export const cargar = src => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('Imagen dañada')); i.src = src; });
export const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Devuelve la silueta como PNG transparente, o null si no distingue un objeto claro.
export async function recortar(src) {
  const [{ ort, s }, img] = await Promise.all([abrir(), cargar(src)]);
  const c = lienzo(N, N), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data, n = N * N, t = new Float32Array(n * 3); let max = 1;
  for (let i = 0; i < d.length; i++) if (i % 4 < 3 && d[i] > max) max = d[i];
  [[.485, .229], [.456, .224], [.406, .225]].forEach(([m, e], k) => { for (let i = 0; i < n; i++) t[k * n + i] = (d[i * 4 + k] / max - m) / e; });
  const sal = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, N, N]) }))[s.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity; for (const v of sal) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (hi - lo < .3) return null;
  const a = Float32Array.from(sal, v => (v - lo) / (hi - lo));
  limpiar(a); const area = a.reduce((q, v) => q + (v > .5), 0) / n;
  if (area < .03 || area > .9) return null;
  for (let i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; d[i * 4 + 3] = Math.max(0, Math.min(1, (a[i] - .25) * 2)) * 255; }
  x.putImageData(new ImageData(d, N, N), 0, 0);
  const e = N / Math.max(img.width, img.height), f = lienzo(Math.round(img.width * e), Math.round(img.height * e)); f.getContext('2d').drawImage(c, 0, 0, f.width, f.height);
  return f.toDataURL('image/png');
}
// Deja solo el objeto más grande y rellena los huecos (el vidrio transparente suele dejar agujeros).
function limpiar(a) {
  const n = N * N, grupo = new Int32Array(n), pila = new Int32Array(n); let mejor = 0, tam = 0, id = 0;
  const pintar = (i0, vale) => { let p = 0, q = 0; pila[p++] = i0; grupo[i0] = id; while (p) { const i = pila[--p], x = i % N; q++; for (const j of [x && i - 1, x < N - 1 && i + 1, i - N, i + N]) if (j !== false && j >= 0 && j < n && !grupo[j] && vale(j)) { grupo[j] = id; pila[p++] = j; } } return q; };
  for (let i = 0; i < n; i++) if (a[i] > .5 && !grupo[i]) { id++; const q = pintar(i, j => a[j] > .5); if (q > tam) { tam = q; mejor = id; } }
  const dentro = i => grupo[i] === mejor; const obj = Uint8Array.from(a, (_, i) => dentro(i));
  grupo.fill(0); id = 1; for (let i = 0; i < N; i++) for (const j of [i, n - 1 - i, i * N, i * N + N - 1]) if (!obj[j] && !grupo[j]) pintar(j, k => !obj[k]);
  for (let i = 0; i < n; i++) if (!grupo[i]) a[i] = Math.max(a[i], .9); else if (a[i] > .5) a[i] = 0; // afuera: se conserva solo el borde suave
}
