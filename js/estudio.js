// Foto de estudio automática y gratis, dentro del navegador: nada sale del equipo ni usa servicios pagos.
// No se usa IA para "inventar" definición: se probó y deformaba las letras chicas de las etiquetas.
import { cargar, lienzo, ubicar, recortar } from './recorte.js';
import { achicar } from './util.js';
const LADO = 1600, media = v => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1] || 0; };
const px = (im, w, h) => { const c = lienzo(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h); return [c, x, x.getImageData(0, 0, w, h)]; };

// Quita el tinte de la lámpara y aclara la foto, solo si el fondo es un blanco confiable.
async function luz(src, sil) {
  const img = await cargar(src), s = await cargar(sil), w = 160, h = Math.max(1, Math.round(w * img.height / img.width)), d = px(img, w, h)[2].data, a = px(s, w, h)[2].data, f = [[], [], []];
  for (let i = 0; i < w * h; i++) if (a[i * 4 + 3] < 5) for (let k = 0; k < 3; k++) f[k].push(d[i * 4 + k]);
  if (f[0].length < w * h * .08) return src;
  const [r, g, b] = f.map(media), min = Math.min(r, g, b), max = Math.max(r, g, b), parejo = media(f[1].map(v => Math.abs(v - g))) < 14;
  // un fondo rosado o de color no es tinte de lámpara: no se toca
  if (!parejo || min < 140 || max - min > 45 || Math.abs(g - (r + b) / 2) > 7) return src;
  const sube = Math.min(1.2, Math.max(1, 242 / max)), gan = [r, g, b].map(v => (1 + (max / v - 1) * .8) * sube); if (Math.max(...gan) < 1.02) return src;
  const tabla = gan.map(q => Uint8ClampedArray.from({ length: 256 }, (_, v) => { const t = v * q; return t < 225 ? t : 225 + 30 * (1 - Math.exp(-(t - 225) / 30)); }));
  const [c, x, im] = px(img, img.width, img.height), p = im.data; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) p[i + k] = tabla[k][p[i + k]];
  x.putImageData(im, 0, 0); return achicar(c.toDataURL('image/png'), LADO, 800000, .93);
}
// Encuentra el perfume en la foto original y recorta alrededor, así todos los píxeles HD son del frasco.
export async function estudio(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const entera = await achicar(archivo, LADO, 800000, .93), img = await cargar(url), r = await ubicar(entera); let src = entera, sil = null, lado = 0;
    if (r) {
      const w = Math.round(r.w * img.width), h = Math.round(r.h * img.height), e = Math.min(1, 2200 / Math.max(w, h)), c = lienzo(Math.round(w * e), Math.round(h * e)), x = c.getContext('2d');
      x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, r.x * img.width, r.y * img.height, w, h, 0, 0, c.width, c.height);
      const cerca = await achicar(c.toDataURL('image/png'), LADO, 800000, .93); sil = await recortar(cerca); if (sil) { src = cerca; lado = Math.max(w, h) / 1.2; }
    }
    if (!sil) sil = await recortar(entera);
    if (sil) src = await luz(src, sil);
    return { src, sil, chica: !!lado && lado < 800 };
  } finally { URL.revokeObjectURL(url); }
}
// Deduce el dorso: mismo frasco, tapa y líquido vistos de atrás, sin la etiqueta. No inventa textos.
export async function deducirDorso(src, sil) {
  const img = await cargar(src), s = await cargar(sil), w = img.width, h = img.height, [, , I] = px(img, w, h), d = I.data, a = px(s, w, h)[2].data, L = new Int32Array(h).fill(-1), R = new Int32Array(h).fill(-1); let ancho = 0;
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 200) { if (L[y] < 0) L[y] = x; R[y] = x; } ancho = Math.max(ancho, R[y] - L[y]); }
  // el cuerpo es el tramo ancho más largo; la tapa y el cuello quedan igual
  let y0 = 0, y1 = -1; for (let y = 0, i = -1; y <= h; y++) { const ok = y < h && L[y] >= 0 && R[y] - L[y] > ancho * .8; if (ok && i < 0) i = y; if (!ok && i >= 0) { if (y - i > y1 - y0) { y0 = i; y1 = y - 1; } i = -1; } }
  const n = y1 - y0 + 1;
  if (n > 20) {
    // borde de la etiqueta: la columna donde el color cambia de golpe en muchas alturas a la vez
    const cuerpo = v => media([...v.slice(y0, y1 + 1)]), l = cuerpo(L), an = cuerpo(R) - l, M = 100, sal = new Float32Array(M), X = u => Math.round(l + u * an), en = (y, u, k) => d[(y * w + X(u)) * 4 + k];
    const salto = (y, u, q) => { let s = 0; for (let k = 0; k < 3; k++) s = Math.max(s, Math.abs(en(y, u - q, k) - en(y, u + q, k))); return s; };
    for (let j = 10; j < 44; j++) for (const u of [j / M, 1 - j / M]) { let c = 0; for (let y = y0; y <= y1; y += 3) c += salto(y, u, .009) > 22; sal[j] += c / (n / 3) / 2; }
    let borde = 0; for (let j = 10; j < 44; j++) if (sal[j] > .2) { borde = j / M; break; }
    // alto de la etiqueta: el tramo seguido más largo con ese borde. El resto del frasco queda como en la foto
    let e0 = y0, e1 = y1; if (borde) { let ini = -1, ult = -1, mejor = 0; const hueco = n * .025; for (let y = y0; y <= y1; y++) if (Math.max(salto(y, borde, .02), salto(y, 1 - borde, .02)) > 22) { if (ini < 0 || y - ult > hueco) ini = y; ult = y; if (y - ini > mejor) { mejor = y - ini; e0 = ini; e1 = y; } } e0 = Math.max(y0, e0 - n * .05) | 0; e1 = Math.min(y1, e1 + n * .06) | 0; }
    const suave = Math.max(2, n * .03), u0 = Math.max(.06, (borde || .13) - .04), f = e1 - e0 + 1, r = Math.max(2, Math.round(n / 60));
    const lados = [u0, 1 - u0].map(u => { const c = [0, 1, 2].map(k => { const v = Array.from({ length: f }, (_, i) => media([-.012, -.006, 0, .006, .012].map(t => en(e0 + i, u + t, k)))); return v.map((_, i) => media(v.slice(Math.max(0, i - r), i + r + 1))); });
      // si en algún tramo se coló la etiqueta, se usa el color de arriba y de abajo
      if (borde) { const p = Math.max(1, Math.round(n * .02)), A = c.map(v => v[p]), B = c.map(v => v[f - 1 - p]); for (let i = 0; i < f; i++) { const g = A.map((q, k) => q + (B[k] - q) * i / f); if (c.some((v, k) => Math.abs(v[i] - g[k]) > 26)) c.forEach((v, k) => { v[i] = g[k]; }); } }
      return c; });
    // brillo propio del frasco (más claro al centro): se toma justo arriba y abajo de la etiqueta
    const base = (i, u, k) => { const m = Math.min(1, Math.max(0, (u - u0) / (1 - 2 * u0))); return lados[0][k][i] * (1 - m) + lados[1][k][i] * m; }, q = Math.max(2, Math.round(n * .015)), xa = X(u0 - .02), xb = X(1 - u0 + .02);
    const brillo = i0 => { const o = []; for (let x = xa; x <= xb; x++) for (let k = 0; k < 3; k++) { let s = 0; for (let i = i0; i < i0 + q; i++) s += d[((e0 + i) * w + x) * 4 + k] - base(i, (x - l) / an, k); o.push(Math.max(-30, Math.min(30, s / q))); } return o; }, BA = borde ? brillo(0) : null, BB = borde ? brillo(f - q) : null;
    for (let i = 0; i < f; i++) { const y = e0 + i, v = Math.min(1, ((e0 === y0 ? suave : i) / suave), ((e1 === y1 ? suave : f - 1 - i) / suave)); for (let x = X(u0 - .02); x <= X(1 - u0 + .02); x++) { const u = (x - l) / an, t = Math.min(1, Math.max(0, (Math.min(u, 1 - u) - u0 + .02) / .02)) * v; if (!t) continue; const o = (y * w + x) * 4; for (let k = 0; k < 3; k++) d[o + k] = d[o + k] * (1 - t) + (base(i, u, k) + (BA ? BA[(x - xa) * 3 + k] * (1 - i / f) + BB[(x - xa) * 3 + k] * i / f : 0)) * t; } }
  }
  const c = lienzo(w, h); c.getContext('2d').putImageData(I, 0, 0);
  const girar = (im, tipo) => { const o = lienzo(im.width, im.height), x = o.getContext('2d'); x.translate(im.width, 0); x.scale(-1, 1); x.drawImage(im, 0, 0); return o.toDataURL(tipo, .93); };
  return { src: girar(c, 'image/jpeg'), sil: girar(s, 'image/png') };
}
