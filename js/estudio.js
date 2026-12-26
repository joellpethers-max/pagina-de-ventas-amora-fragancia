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
