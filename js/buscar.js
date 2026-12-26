// Busca el mismo perfume en internet a partir de la foto, con Google Vision (detección web).
// Solo lo usa el administrador, con su propia clave. Sin clave, el resto del panel funciona igual.
import { silueta320, cargar, lienzo } from './recorte.js';
import { achicar } from './util.js';
const L = 200, med = v => [...v].sort((a, b) => a - b)[v.length >> 1] || 0;

// Medidas que no dependen del tamaño de la foto: ancho por altura, del cuerpo y de la tapa.
export async function medidas(src) {
  const s = await silueta320(src); if (!s) return null; const { a, N, w, h } = s, an = [];
  for (let y = 0; y < N; y++) { let l = -1, r = -1; for (let x = 0; x < N; x++) if (a[y * N + x] > .5) { if (l < 0) l = x; r = x; } an.push(l < 0 ? 0 : (r - l + 1) / N * w); }
  const y0 = an.findIndex(v => v > 0), y1 = an.length - 1 - [...an].reverse().findIndex(v => v > 0), H = (y1 - y0 + 1) / N * h, v = an.slice(y0, y1 + 1).map(x => x / H); if (v.length < 50) return null;
  const cuerpo = med(v.slice(Math.round(v.length * .5), Math.round(v.length * .95))), c = lienzo(N, N), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(await cargar(src), 0, 0, N, N); const d = x.getImageData(0, 0, N, N).data;
  // color típico entre dos alturas: el de los puntos más vivos, para no tomar el blanco de la etiqueta ni el vidrio
  const color = (t0, t1) => { const p = []; for (let y = Math.round(y0 + (y1 - y0) * t0); y < y0 + (y1 - y0) * t1; y++) { let l = -1, r = -1; for (let i = 0; i < N; i++) if (a[y * N + i] > .5) { if (l < 0) l = i; r = i; } if (l < 0) continue; for (const u of [.2, .25, .75, .8]) { const o = (y * N + Math.round(l + (r - l) * u)) * 4; p.push([d[o], d[o + 1], d[o + 2]]); } } const viv = c => Math.max(...c) - Math.min(...c), m = p.sort((q, r) => viv(r) - viv(q)).slice(0, Math.ceil(p.length * .35)); return [0, 1, 2].map(k => med(m.map(c => c[k]))); };
  // cuerpo del frasco en grises y con los trazos resaltados: ahí se ve si dice lo mismo o es otra cara
  const izq = [], der = []; for (let y = Math.round(y0 + (y1 - y0) * .5); y < y0 + (y1 - y0) * .9; y++) { let l = -1, r = -1; for (let i = 0; i < N; i++) if (a[y * N + i] > .5) { if (l < 0) l = i; r = i; } if (l >= 0) { izq.push(l); der.push(r); } }
  const im = await cargar(src), eje = (med(izq) + med(der) + 1) / 2 / N * im.width, alto = (y1 - y0 + 1) / N * im.height, base = (y1 + 1) / N * im.height, lado = alto * .62, t = lienzo(L, L).getContext('2d', { willReadFrequently: true }); t.imageSmoothingQuality = 'high'; t.fillStyle = '#fff'; t.fillRect(0, 0, L, L); t.drawImage(im, eje - lado / 2, base - lado, lado, lado, 0, 0, L, L);
  const q = t.getImageData(0, 0, L, L).data, gris = Float32Array.from({ length: L * L }, (_, k) => q[k * 4] * .3 + q[k * 4 + 1] * .59 + q[k * 4 + 2] * .11), huella = new Float32Array(L * L);
  for (let y = 4; y < L - 4; y++) for (let x = 4; x < L - 4; x++) { let m = 0; for (let v = -4; v <= 4; v += 2) for (let u = -4; u <= 4; u += 2) m += gris[(y + v) * L + x + u]; huella[y * L + x] = Math.max(-40, Math.min(40, gris[y * L + x] - m / 25)); }
  return { cuerpo, alto, huella, tapa: color(.03, .13), frasco: color(.4, .94) };
}
// Parecido de lo impreso (0 a 1), probando tamaños y corrimientos chicos. Mira solo el centro, donde van las letras.
export function mismoImpreso(A, B) {
  let mejor = 0; const c = L / 2, R = L * .24;
  for (let e = .84; e <= 1.17; e += .03) for (let dy = -14; dy <= 14; dy += 2) for (let dx = -8; dx <= 8; dx += 2) { let ab = 0, aa = 0, bb = 0; for (let y = -R; y < R; y += 2) for (let x = -R * 1.2; x < R * 1.2; x += 2) { const p = A[Math.round(c + y) * L + Math.round(c + x)], q = B[Math.round(c + y * e + dy) * L + Math.round(c + x * e + dx)] || 0; ab += p * q; aa += p * p; bb += q * q; } const v = ab / Math.sqrt(aa * bb + 1); if (v > mejor) mejor = v; }
  return mejor;
}
async function bajar(url) { // muchas páginas no dejan leer sus imágenes desde otra: esas solo se muestran
  const c = new AbortController(), t = setTimeout(() => c.abort(), 6000);
  try { const r = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal }), b = await r.blob(); return r.ok && /^image\/(jpeg|png|webp|avif)/.test(b.type) && b.size > 4000 && b.size < 8e6 ? b : null; } catch { return null; } finally { clearTimeout(t); }
}
export async function buscarEnInternet(foto, clave, aviso = () => {}) {
  aviso('Buscando este perfume en internet…');
  const jpg = await achicar(foto, 1000, 600000, .9), r = await fetch('https://vision.googleapis.com/v1/images:annotate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': clave }, body: JSON.stringify({ requests: [{ image: { content: jpg.split(',')[1] }, features: [{ type: 'WEB_DETECTION', maxResults: 40 }] }] }) });
  const j = await r.json().catch(() => ({})), mal = j.error || j.responses?.[0]?.error;
  if (!r.ok || mal) { console.error('Vision', r.status, mal?.message); throw new Error(r.status === 429 ? 'Se terminaron las búsquedas de Google por ahora.' : 'Google rechazó la búsqueda. Revisá la clave en “Pagos y envíos”.'); }
  const w = j.responses?.[0]?.webDetection || {}, urls = [...new Set(['fullMatchingImages', 'partialMatchingImages', 'visuallySimilarImages'].flatMap(k => w[k] || []).map(i => i.url).concat((w.pagesWithMatchingImages || []).flatMap(p => [...(p.fullMatchingImages || []), ...(p.partialMatchingImages || [])].map(i => i.url))))].filter(u => /^https:\/\//.test(u)).slice(0, 24);
  const nombre = (w.bestGuessLabels?.[0]?.label || '').slice(0, 80).replace(/(^|\s)\p{L}/gu, l => l.toUpperCase()), mia = await medidas(foto), fotos = []; let i = 0;
  const bajadas = await Promise.all(urls.map(bajar));
  for (const [k, url] of urls.entries()) {
    const b = bajadas[k], f = { url, blob: b, tipo: '' }; fotos.push(f); if (!b || !mia || i >= 14) continue;
    aviso(`Comparando ángulos: ${++i}…`); const u = URL.createObjectURL(b);
    try { await cargar(u); const m = await medidas(u); if (m) { const q = m.cuerpo / mia.cuerpo; f.medida = m.cuerpo / 2; const lejos = (p, q) => Math.max(...p.map((v, k) => Math.abs(v - q[k]))); f.tipo = lejos(m.tapa, mia.tapa) > 55 || lejos(m.frasco, mia.frasco) > 60 ? '' : q > .86 && q < 1.2 ? (f.igual = mismoImpreso(mia.huella, m.huella)) > .55 ? 'frente' : f.igual < .51 && m.alto > 350 ? 'atras' : '' : q > .2 && q < .82 ? 'costado' : ''; } } catch {} finally { URL.revokeObjectURL(u); }
    await new Promise(r => setTimeout(r));
  }
  const c = fotos.filter(f => f.tipo === 'costado').map(f => f.medida), m = med(c), juntas = c.filter(v => Math.abs(v - m) < m * .15);
  return { nombre, fotos, costado: c.length ? Math.round(med(juntas) * 1000) / 1000 : 0, seguro: juntas.length >= 2, atras: fotos.filter(f => f.tipo === 'atras').sort((a, b) => a.igual - b.igual)[0] || null }; // seguro: dos fotos de costado coinciden
}
