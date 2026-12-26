// Recorte de precisión con SAM 2 (Meta, Apache 2.0), dentro del navegador del administrador. La foto no sale del equipo.
// Se baja una sola vez (unos 40 MB) y queda guardado. Los clientes nunca lo bajan.
const L = 1024, M = 256; let obrero = null, n = 0, reloj; const espera = new Map();
const cerrar = e => { obrero?.terminate(); obrero = null; clearTimeout(reloj); for (const [, mal] of espera.values()) mal(e || new Error('Recorte cancelado')); espera.clear(); };
// Pasado un rato sin usarlo se cierra, y el celular recupera la memoria.
const mandar = (que, x, llevar) => new Promise((ok, mal) => {
  if (!obrero) { obrero = new Worker(new URL('./sam-obrero.js', import.meta.url), { type: 'module' }); obrero.onmessage = ({ data: { id, r, mal: m } }) => { const q = espera.get(id); espera.delete(id); if (!espera.size) { clearTimeout(reloj); reloj = setTimeout(cerrar, 120000); } m ? q?.[1](new Error(m)) : q?.[0](r); }; obrero.onerror = e => cerrar(new Error(e.message || 'No arrancó el recortador de precisión')); }
  clearTimeout(reloj); espera.set(++n, [ok, mal]); obrero.postMessage({ id: n, que, ...x }, llevar || []);
});
const datos = (img, r) => { const c = document.createElement('canvas'); c.width = c.height = L; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, L, L); x.drawImage(img, r.x * img.width, r.y * img.height, r.w * img.width, r.h * img.height, 0, 0, L, L); return x.getImageData(0, 0, L, L).data; };
const nombres = new Map(), nombre = src => { if (!nombres.has(src)) nombres.set(src, nombres.size + 1); return nombres.get(src); };
// Mira el rectángulo r (0 a 1). Es lo que más tarda, así que se recuerda: el segundo trazo sale enseguida.
async function ver(img, r) {
  const clave = [nombre(img.src), r.x, r.y, r.w, r.h].map(v => +v.toFixed(4)).join(); if (await mandar('ver', { clave }) === 'falta') { const d = datos(img, r); await mandar('ver', { clave, d }, [d.buffer]); } return clave;
}
const TODO = { x: 0, y: 0, w: 1, h: 1 };
export const preparar = img => ver(img, TODO); // se adelanta mientras la persona elige el pincel
// puntos: [x, y, tipo] de 0 a 1. tipo 1 = es el perfume, 2 y 3 = esquinas de la caja. Devuelve tres propuestas de 256 x 256.
const pedir = (clave, puntos, previa) => mandar('pedir', { clave, puntos, previa });
const marco = f => { let a = M, b = M, c = -1, d = -1; for (let i = 0; i < M * M; i++) if (f(i)) { const x = i % M, y = (i / M) | 0; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return c < 0 ? null : { x: a / M, y: b / M, w: (c - a + 1) / M, h: (d - b + 1) / M }; };
// Se queda con la pieza principal: las motitas sueltas no son el perfume. toca: la pieza tiene que contener algo de esto.
function pieza(m, toca) {
  const g = new Uint8Array(M * M), pila = []; let mejor = null, top = 0; const otras = [], hay = toca ? toca.reduce((a, c) => a + c, 0) : 0;
  for (let k = 0; k < M * M; k++) if (m[k] > 0 && !g[k]) { const l = []; let peso = 0, roza = 0; pila.push(k); g[k] = 1; while (pila.length) { const i = pila.pop(), x = i % M; l.push(i); peso += toca ? toca[i] * 50 + .02 : 1; roza += toca ? toca[i] : 0; for (const j of [x ? i - 1 : -1, x < M - 1 ? i + 1 : -1, i - M, i + M]) if (j >= 0 && j < M * M && !g[j] && m[j] > 0) { g[j] = 1; pila.push(j); } } if (hay && roza > hay * .04) otras.push(l); if (peso > top) { top = peso; mejor = l; } }
  const o = new Uint8Array(M * M); [mejor || [], ...otras].forEach(l => l.forEach(i => { o[i] = 1; })); return o;
}
const parecido = (a, b) => { let y = 0, o = 0; for (let i = 0; i < a.length; i++) { y += a[i] && b[i]; o += a[i] || b[i]; } return o ? y / o : 0; };
// Puntos bien adentro de lo pintado: el borde del pincel puede haberse pasado.
function centros(p, cuantos, parte) {
  const d = new Float32Array(M * M); for (let i = 0; i < M * M; i++) d[i] = p[i] ? 1 + Math.min(i % M ? d[i - 1] : 0, i >= M ? d[i - M] : 0) : 0; for (let i = M * M - 1; i >= 0; i--) if (p[i]) d[i] = Math.min(d[i], 1 + Math.min(i % M < M - 1 ? d[i + 1] : 0, i < M * M - M ? d[i + M] : 0));
  const hondo = d.reduce((a, b) => Math.max(a, b), 0), c = []; for (let i = 0; i < M * M; i++) if (d[i] >= hondo * parte) c.push(i); if (!c.length) return [];
  const o = [c.reduce((a, b) => d[b] > d[a] ? b : a)]; while (o.length < Math.min(cuantos, c.length)) { let q = -1, l = 80; for (const i of c) { const v = Math.min(...o.map(j => (i % M - j % M) ** 2 + (((i / M) | 0) - ((j / M) | 0)) ** 2)); if (v > l) { l = v; q = i; } } if (q < 0) break; o.push(q); }
  return o.map(i => [(i % M + .5) / M, (((i / M) | 0) + .5) / M, 1]);
}
// pista: máscara 256 x 256 (0 o 1). pintada: true si la hizo una persona, false si es una suposición automática.
// Devuelve { m, r }: máscara de 256 x 256 (0 a 1) que ocupa el rectángulo r de la foto, o null.
export async function precisar(img, pista, pintada, avisar = () => {}) {
  const todo = TODO, b0 = marco(i => pista[i]); if (!b0) return null; avisar('Mirando la foto…');
  const pts = centros(pista, pintada ? 8 : 7, pintada ? .5 : .3), caja = b => [[b.x, b.y, 2], [b.x + b.w, b.y + b.h, 3]], v = await ver(img, todo), total = pista.reduce((a, c) => a + c, 0);
  const elegir = (ps, ref) => { let q = null; for (const p of ps) { p.f = pieza(p.m, pista); let t = 0, cubre = 0; for (let i = 0; i < M * M; i++) if (p.f[i]) { t++; cubre += pista[i]; } if (!t || t > M * M * .93) continue; p.v = p.nota + 1.2 * cubre / total + (ref ? 1.5 * parecido(p.f, ref) : (pintada ? .5 : 4) * parecido(p.f, pista)); if (!q || p.v > q.v) q = p; } return q; };
  let uno = elegir(pintada ? await pedir(v, pts) : [...await pedir(v, caja(b0)), ...await pedir(v, [...caja(b0), ...pts]), ...await pedir(v, pts)]); if (!uno) return null;
  uno = elegir(await pedir(v, [...pts, ...caja(marco(i => uno.f[i]))], uno.m), uno.f) || uno;
  if (!pintada && parecido(uno.f, pista) < .72) return null; // no es lo que se veía: mejor el método de siempre
  // segunda mirada, de cerca: todos los puntos de la máscara son para el perfume
  avisar('Afinando el borde…'); const b = marco(i => uno.f[i]), mx = Math.max(b.w * .12, .015), my = Math.max(b.h * .09, .015), x = Math.max(0, b.x - mx), y = Math.max(0, b.y - my), r = { x, y, w: Math.min(1, b.x + b.w + mx) - x, h: Math.min(1, b.y + b.h + my) - y };
  const lleva = m => { const o = new Uint8Array(M * M); for (let i = 0; i < M * M; i++) { const X = Math.min(M - 1, Math.floor((r.x + (i % M + .5) / M * r.w) * M)), Y = Math.min(M - 1, Math.floor((r.y + (((i / M) | 0) + .5) / M * r.h) * M)); o[i] = m[Y * M + X]; } return o; };
  const ref = lleva(uno.f), dentro = pts.map(([X, Y, t]) => [(X - r.x) / r.w, (Y - r.y) / r.h, t]).filter(([X, Y]) => X > 0 && X < 1 && Y > 0 && Y < 1).filter(([X, Y]) => ref[Math.floor(Y * M) * M + Math.floor(X * M)]), k = r.w * r.h > .85 ? v : await ver(img, r), z = k === v ? todo : r, rf = k === v ? uno.f : ref, bb = marco(i => rf[i]);
  const pd = k === v ? pts : dentro; let dos = null; for (let t = 0; t < 2; t++) { const ps = await pedir(k, [...pd, ...caja(dos ? marco(i => dos.f[i]) : bb)], dos?.m); ps.forEach(p => { p.f = pieza(p.m, rf); p.v = p.nota + 2 * parecido(p.f, rf); }); const q = ps.reduce((a, c) => c.v > a.v ? c : a); if (parecido(q.f, rf) > .75) dos = q; }
  if (!dos) dos = { m: k === v ? uno.m : Float32Array.from(rf, q => q ? 4 : -4), f: rf };
  const m = new Float32Array(M * M); for (let i = 0; i < M * M; i++) m[i] = dos.m[i] > 0 && !dos.f[i] ? 0 : 1 / (1 + Math.exp(-dos.m[i])); return { m, r: z };
}
