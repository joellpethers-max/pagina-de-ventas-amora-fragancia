// Separa el perfume del fondo, dentro del navegador del administrador. La foto no sale del equipo.
// Modelo U²-Netp (Apache 2.0). Pesa unos 19 MB la primera vez; los clientes nunca lo bajan.
// Dos pasadas (la segunda, de cerca) y después el borde se ajusta a los píxeles de la foto.
const N = 320, HD = 1024, base = new URL('../lib/ia/', import.meta.url);
let sesion;
const abrir = () => sesion ||= (async () => {
  const ort = await import('../lib/ia/ort.wasm.min.mjs');
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = base.href;
  const r = await fetch(new URL('u2netp.onnx', base)); if (!r.ok) throw new Error('No se pudo bajar el recortador.');
  return { ort, s: await ort.InferenceSession.create(await r.arrayBuffer(), { executionProviders: ['wasm'] }) };
})().catch(e => { sesion = null; throw e; });

export const cargar = src => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('Imagen dañada')); i.src = src; });
export const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pintor = (w, h) => { const x = lienzo(w, h).getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return x; };

// Qué tan "objeto" es cada punto del rectángulo r de la foto, en 320 x 320. null = no hay nada claro.
async function mirar({ ort, s }, img, r, espejo) {
  const x = pintor(N, N), n = N * N, t = new Float32Array(n * 3); let max = 1;
  x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); if (espejo) { x.translate(N, 0); x.scale(-1, 1); }
  x.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data;
  for (let i = 0; i < d.length; i++) if (i % 4 < 3 && d[i] > max) max = d[i];
  [[.485, .229], [.456, .224], [.406, .225]].forEach(([m, e], k) => { for (let i = 0; i < n; i++) t[k * n + i] = (d[i * 4 + k] / max - m) / e; });
  const sal = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, N, N]) }))[s.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity; for (const v of sal) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (hi - lo < .3) return null;
  const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = (sal[espejo ? i - i % N + N - 1 - i % N : i] - lo) / (hi - lo);
  return a;
}
// El vidrio transparente puede separar la tapa del cuerpo: si hay una pieza alineada justo arriba, las une.
function unirTapa(a, W, H) {
  const n = W * H, g = new Int32Array(n), pila = new Int32Array(n), P = [];
  for (let i0 = 0; i0 < n; i0++) if (a[i0] > .5 && !g[i0]) {
    const c = { id: P.length + 1, t: 0, x0: W, x1: 0, y0: H, y1: 0 }; let p = 0; pila[p++] = i0; g[i0] = c.id;
    while (p) { const i = pila[--p], x = i % W, y = (i / W) | 0; c.t++; c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !g[j] && a[j] > .5) { g[j] = c.id; pila[p++] = j; } }
    P.push(c);
  }
  if (P.length < 2) return; let m = P.reduce((q, c) => c.t > q.t ? c : q);
  const fila = (c, y) => { let x0 = W, x1 = -1; for (let x = c.x0; x <= c.x1; x++) if (g[y * W + x] === c.id) { x0 = Math.min(x0, x); x1 = x; } return [x0, x1]; };
  for (const c of P.filter(c => c !== m && c.t > m.t * .03 && c.y1 < m.y0 + (m.y1 - m.y0) * .1).sort((p, q) => q.y1 - p.y1)) {
    const an = m.x1 - m.x0, al = m.y1 - m.y0; if (Math.abs(c.x0 + c.x1 - m.x0 - m.x1) / 2 > an * .15 || m.y0 - c.y1 > al * .35) continue;
    const A = fila(c, c.y1 - Math.min(2, c.y1 - c.y0)), y2 = Math.min(H - 1, m.y0 + Math.round(al * .03));
    for (let y = c.y1 - 2; y <= y2; y++) { if (y < 0) continue; const [x0, x1] = A; for (let x = x0; x <= x1; x++) a[y * W + x] = Math.max(a[y * W + x], .9); }
    m = { ...m, y0: c.y0, id: c.id, x0: Math.min(m.x0, c.x0), x1: Math.max(m.x1, c.x1) };
  }
}
// Deja solo el objeto más grande y rellena los huecos (el vidrio transparente suele dejar agujeros).
function limpiar(a, W, H) {
  unirTapa(a, W, H); const n = W * H, grupo = new Int32Array(n), pila = new Int32Array(n); let mejor = 0, tam = 0, id = 0;
  const pintar = (i0, vale) => { let p = 0, q = 0; pila[p++] = i0; grupo[i0] = id; while (p) { const i = pila[--p], x = i % W; q++; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !grupo[j] && vale(j)) { grupo[j] = id; pila[p++] = j; } } return q; };
  for (let i = 0; i < n; i++) if (a[i] > .5 && !grupo[i]) { id++; const q = pintar(i, j => a[j] > .5); if (q > tam) { tam = q; mejor = id; } }
  const obj = new Uint8Array(n); for (let i = 0; i < n; i++) obj[i] = grupo[i] === mejor && mejor ? 1 : 0;
  grupo.fill(0); id = 1; const orilla = j => { if (!obj[j] && !grupo[j]) pintar(j, k => !obj[k]); };
  for (let x = 0; x < W; x++) { orilla(x); orilla(n - 1 - x); } for (let y = 0; y < H; y++) { orilla(y * W); orilla(y * W + W - 1); }
  for (let i = 0; i < n; i++) if (!grupo[i]) a[i] = Math.max(a[i], obj[i] ? a[i] : 1); else if (a[i] > .5) a[i] = 0;
  return tam / n;
}
function marco(a, W, H) { let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let i = 0; i < a.length; i++) if (a[i] > .5) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x: x0 / W, y: y0 / H, w: (x1 - x0 + 1) / W, h: (y1 - y0 + 1) / H }; }
// Promedio en ventana cuadrada, en tiempo lineal.
function caja(a, W, H, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  const pasar = (de, a2, largo, otros, sl, so) => { for (let k = 0; k < otros; k++) { let s = 0, c = 0; const b = k * so; for (let i = 0; i < Math.min(r, largo); i++) { s += de[b + i * sl]; c++; } for (let i = 0; i < largo; i++) { if (i + r < largo) { s += de[b + (i + r) * sl]; c++; } if (i - r - 1 >= 0) { s -= de[b + (i - r - 1) * sl]; c--; } a2[b + i * sl] = s / c; } } };
  pasar(a, t, W, H, 1, W); pasar(t, o, H, W, W, 1); return o;
}
// Filtro guiado: mueve el borde de la silueta hasta el borde real que se ve en la foto.
function ajustar(a, img, W, H) {
  const x = pintor(W, H); x.drawImage(img, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, n = W * H, r = Math.round(Math.max(W, H) / 170);
  const zona = caja(a, W, H, r * 2), m = [0, 0, 0], f = [0, 0, 0]; let nm = 1, nf = 1;
  for (let i = 0; i < n; i++) if (zona[i] > .04 && zona[i] < .96) { const q = a[i] > .5 ? m : f; for (let k = 0; k < 3; k++) q[k] += d[i * 4 + k]; a[i] > .5 ? nm++ : nf++; }
  let e = m.map((v, k) => v / nm - f[k] / nf); const l = Math.hypot(...e); e = l < 6 ? [.3, .59, .11] : e.map(v => v / l); // color que más distingue frasco y fondo
  const g = new Float32Array(n), gg = new Float32Array(n), ga = new Float32Array(n);
  for (let i = 0; i < n; i++) { g[i] = (d[i * 4] * e[0] + d[i * 4 + 1] * e[1] + d[i * 4 + 2] * e[2]) / 255; gg[i] = g[i] * g[i]; ga[i] = g[i] * a[i]; }
  const mg = caja(g, W, H, r), ma = caja(a, W, H, r), mgg = caja(gg, W, H, r), mga = caja(ga, W, H, r), A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) { A[i] = (mga[i] - mg[i] * ma[i]) / (mgg[i] - mg[i] * mg[i] + 2e-3); B[i] = ma[i] - A[i] * mg[i]; }
  const mA = caja(A, W, H, r), mB = caja(B, W, H, r), o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = zona[i] > .97 ? 1 : zona[i] < .03 ? 0 : Math.max(0, Math.min(1, mA[i] * g[i] + mB[i]));
  return o;
}
// Los frascos son casi siempre simétricos: si la silueta ya lo es, un lado completa el vidrio que faltó en el otro.
function simetria(a, W, H) {
  const m = marco(a, W, H), x0 = Math.round(m.x * W), x1 = Math.round((m.x + m.w) * W) - 1, y0 = Math.round(m.y * H), al = Math.round(m.h * H), on = i => a[i] > .5, med = [];
  // el eje sale de la tapa, que es opaca y se recorta bien; el vidrio puede faltar de un lado
  for (let Y = y0 + Math.round(al * .03); Y < y0 + al * .2; Y++) { let l = -1, r = -1; for (let X = x0; X <= x1; X++) if (on(Y * W + X)) { if (l < 0) l = X; r = X; } if (l >= 0) med.push(l + r); }
  if (med.length < 4) return a; med.sort((p, q) => p - q); const eje = med[med.length >> 1]; if (Math.abs(eje - x0 - x1) > (x1 - x0) * .2) return a;
  let y = 0, o = 0; for (let Y = y0; Y < y0 + al && Y < H; Y += 2) for (let X = Math.max(0, Math.min(x0, eje - x1)); X <= Math.min(W - 1, Math.max(x1, eje - x0)); X++) { const e = eje - X, p = on(Y * W + X), q = e >= 0 && e < W && on(Y * W + e); y += p && q; o += p || q; }
  if (y / o < .84) return a;
  return a.map((v, i) => { const X = i % W, e = eje - X; return e >= 0 && e < W ? Math.max(v, a[i - X + e]) : v; });
}
// Silueta rápida de 320 x 320, para comparar formas sin gastar tiempo.
export async function silueta320(src) {
  const [m, img] = await Promise.all([abrir(), cargar(src)]); let a = await mirar(m, img, { x: 0, y: 0, w: img.width, h: img.height }); if (!a) return null;
  a = a.map(v => v > .3 ? Math.max(.51, v) : 0); const area = limpiar(a, N, N); return area < .01 || area > .9 ? null : { a, N, w: img.width, h: img.height };
}
// Dónde está el perfume dentro de la foto (0 a 1), con aire alrededor. null = no se distingue.
export async function ubicar(src) {
  const [m, img] = await Promise.all([abrir(), cargar(src)]); let a = await mirar(m, img, { x: 0, y: 0, w: img.width, h: img.height }); if (!a) return null;
  a = a.map(v => v > .25 ? Math.max(.51, v) : 0); const area = limpiar(a, N, N); if (area < .004 || area > .93) return null;
  const b = marco(a, N, N), ax = Math.max(b.w * .14, b.h * .05), ay = b.h * .1, x = Math.max(0, b.x - ax), y = Math.max(0, b.y - ay); return { x, y, w: Math.min(1, b.x + b.w + ax) - x, h: Math.min(1, b.y + b.h + ay) - y };
}
// Devuelve la silueta HD como PNG transparente, o null si no distingue un objeto claro.
export async function recortar(src, umbral = .3) {
  const [m, img] = await Promise.all([abrir(), cargar(src)]), iw = img.width, ih = img.height;
  // umbral bajo: el vidrio transparente da valores dudosos y también es parte del frasco
  const subirDudas = a => a.map(v => v < umbral ? v * .5 / umbral : .5 + (v - umbral) * .5 / (1 - umbral));
  let a1 = await mirar(m, img, { x: 0, y: 0, w: iw, h: ih }); if (!a1) return null; a1 = subirDudas(a1);
  const area = limpiar(a1, N, N); if (area < .02 || area > .93) return null;
  const b = marco(a1, N, N), mx = b.w * .1 + .01, my = b.h * .07 + .01, x0 = Math.max(0, b.x - mx), y0 = Math.max(0, b.y - my), x1 = Math.min(1, b.x + b.w + mx), y1 = Math.min(1, b.y + b.h + my);
  const e = Math.min(1, HD / Math.max(iw, ih)), W = Math.round(iw * e), H = Math.round(ih * e);
  const subir = (a, r) => { const c = pintor(N, N), im = c.createImageData(N, N); for (let i = 0; i < a.length; i++) im.data.set([0, 0, 0, a[i] * 255], i * 4); c.putImageData(im, 0, 0); const o = pintor(W, H); o.drawImage(c.canvas, r.x * W, r.y * H, r.w * W, r.h * H); const d = o.getImageData(0, 0, W, H).data, s = new Float32Array(W * H); for (let i = 0; i < s.length; i++) s[i] = d[i * 4 + 3] / 255; return s; };
  const lejos = subir(a1, { x: 0, y: 0, w: 1, h: 1 }), rec = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, px = { x: x0 * iw, y: y0 * ih, w: rec.w * iw, h: rec.h * ih };
  const [p, q] = [await mirar(m, img, px), await mirar(m, img, px, true)]; let s = lejos;
  if (p && q) { const c = subirDudas(p.map((v, i) => Math.max(v, q[i]))); limpiar(c, N, N); const cerca = subir(c, rec); let y = 0, o = 0; for (let i = 0; i < cerca.length; i++) { const u = cerca[i] > .5, v = lejos[i] > .5; y += u && v; o += u || v; } if (y / o > .7) s = cerca.map((v, i) => Math.max(v, lejos[i] * .98)); }
  limpiar(s, W, H); s = simetria(s, W, H);
  s = ajustar(s, img, W, H); limpiar(s, W, H); s = simetria(s, W, H);
  s = caja(caja(s.map(v => v > .5 ? 1 : 0), W, H, 2), W, H, 1); // contorno liso, sin escalones
  const o = pintor(W, H), im = o.createImageData(W, H); for (let i = 0; i < s.length; i++) im.data[i * 4 + 3] = Math.max(0, Math.min(1, (s[i] - .5) * 1.8 + .5)) * 255;
  o.putImageData(im, 0, 0); return o.canvas.toDataURL('image/png');
}
export async function achicarSilueta(src, lado) { const i = await cargar(src), e = Math.min(1, lado / Math.max(i.width, i.height)), x = pintor(Math.round(i.width * e), Math.round(i.height * e)); x.drawImage(i, 0, 0, x.canvas.width, x.canvas.height); return x.canvas.toDataURL('image/png'); }
