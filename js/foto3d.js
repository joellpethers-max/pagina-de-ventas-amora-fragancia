// Convierte una foto en un objeto 3D. Con silueta: el frasco recortado, con volumen.
// Sin silueta: la foto en un cuadro grueso. Son aproximaciones: el dorso no está en la foto.
import * as T from '../lib/three.js';
import { ambiente, frasco } from './escena.js';
import { cargar, lienzo } from './recorte.js';
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, ALTO = 2.3;
const textura = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
// La foto se muestra con sus colores exactos; la luz 3D solo suma un brillo suave encima.
const papel = (c, mas) => new T.MeshPhysicalMaterial({ emissiveMap: textura(c), emissive: 0xffffff, color: 0x000000, roughness: .42, envMapIntensity: .16, specularIntensity: .5, clearcoat: .05, clearcoatRoughness: .15, toneMapped: false, ...mas });

// caras: { foto, sil, foto2, sil2, cuerpo } — foto2 es la de atrás; cuerpo: 'plano' o 'redondo'
export async function modelo({ foto, sil: silueta, foto2, sil2, cuerpo }, lado = 1600) {
  const g = new T.Group(), hd = lado > 700, medida = im => { const e = Math.min(1, lado / Math.max(im.width, im.height)); return [Math.round(im.width * e), Math.round(im.height * e)]; };
  const pasar = (im, w, h) => { const c = lienzo(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h); return [c, x]; };
  const img = await cargar(foto), otra = foto2 && await cargar(foto2), [w, h] = medida(img), [c] = pasar(img, w, h);
  const fin = (ancho, alto) => { g.userData = { alto, ancho, boca: alto, tapa: new T.Group(), tapaY: 0, tapaAlto: 0, giro: 0, vel: 0, sube: 0, abre: 0 }; return g; };
  if (!silueta) {
    const k = ALTO / Math.max(w, h), a = w * k, b = h * k;
    const m = new T.Mesh(new T.RoundedBoxGeometry(a + .12, b + .12, .2, 4, .05), new T.MeshPhysicalMaterial({ color: 0x43102f, roughness: .3, clearcoat: 1 })); m.position.y = b / 2 + .06; m.castShadow = true; g.add(m);
    for (const s of [1, -1]) { let l = c, pw = a, ph = b; if (s < 0 && otra) { const [ow, oh] = medida(otra), q = Math.min(a / ow, b / oh); [l] = pasar(otra, ow, oh); pw = ow * q; ph = oh * q; } const p = new T.Mesh(new T.PlaneGeometry(pw, ph), papel(l)); p.position.set(0, b / 2 + .06, s * .104); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
    return fin(a + .12, b + .12);
  }
  // silueta en una grilla: de ahí sale la forma
  const leer = (im, W, H) => { const x = lienzo(W, H).getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, W, H); return x.getImageData(0, 0, W, H).data; };
  const borde = (A, W, H) => { let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let i = 0; i < W * H; i++) if (A[i * 4 + 3] > 128) { const X = i % W, Y = (i / W) | 0; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } return { x0, x1, y0, y1 }; };
  const sil = await cargar(silueta), q = (hd ? 230 : 120) / Math.max(w, h), W = Math.round(w * q), H = Math.round(h * q), n = W * H, A = leer(sil, W, H), { x0, x1, y0, y1 } = borde(A, W, H);
  if (x1 - x0 < 4 || y1 - y0 < 4) return modelo({ foto, foto2 }, lado);
  const d = new Float32Array(n), v = i => { const X = i % W, Y = (i / W) | 0; return X > 0 && X < W - 1 && Y > 0 && Y < H - 1; };
  for (let i = 0; i < n; i++) if (A[i * 4 + 3] > 128) d[i] = 1e6;
  const paso = (i, js) => { if (d[i]) for (const [j, k] of js) d[i] = Math.min(d[i], (v(i) ? d[j] : 0) + k); }, R2 = Math.SQRT2;
  for (let i = 0; i < n; i++) paso(i, [[i - 1, 1], [i - W, 1], [i - W - 1, R2], [i - W + 1, R2]]);
  for (let i = n - 1; i >= 0; i--) paso(i, [[i + 1, 1], [i + W, 1], [i + W + 1, R2], [i + W - 1, R2]]);
  for (let i = 0; i < n; i++) d[i] = Math.max(0, d[i] - 1); // el borde queda plano: ahí se unen frente y dorso sin grietas
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = ALTO / Math.max(bh, bw); let z = new Float32Array(n);
  if (cuerpo === 'redondo') for (let Y = y0; Y <= y1; Y++) { // cada altura es un círculo
    let a = W, b = -1; for (let X = x0; X <= x1; X++) if (d[Y * W + X]) { a = Math.min(a, X); b = X; }
    const m = (a + b) / 2, r = (b - a) / 2 + 1; for (let X = a; X <= b; X++) if (d[Y * W + X]) z[Y * W + X] = Math.sqrt(Math.max(0, r * r - (X - m) ** 2)) * k;
  } else { const radio = bw * .12, fondo = Math.min(bw, bh) * k * .2; for (let i = 0; i < n; i++) z[i] = fondo * Math.sqrt(1 - (1 - Math.min(1, d[i] / radio)) ** 2); }
  for (let r = 0; r < (hd ? 4 : 2); r++) z = z.map((t, i) => t && v(i) ? (t * 4 + z[i - 1] + z[i + 1] + z[i - W] + z[i + W]) / 8 : t);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), cx = (x0 + x1) / 2;
  for (let i = 0; i < n; i++) { const X = i % W, Y = (i / W) | 0; pos.set([(X - cx) * k, (y1 - Y) * k, z[i]], i * 3); uv.set([(X + .5) / W, 1 - (Y + .5) / H], i * 2); }
  const frente = [], cerca = i => A[i * 4 + 3] > 8;
  for (let Y = 0; Y < H - 1; Y++) for (let X = 0; X < W - 1; X++) { const a = Y * W + X, b = a + 1, o = a + W, p = o + 1; if (cerca(a) || cerca(b) || cerca(o) || cerca(p)) frente.push(a, o, b, b, o, p); }
  const mascara = lienzo(sil.width, sil.height), mx = mascara.getContext('2d'); mx.fillStyle = '#fff'; mx.drawImage(sil, 0, 0); mx.globalCompositeOperation = 'source-in'; mx.fillRect(0, 0, sil.width, sil.height); mx.globalCompositeOperation = 'destination-over'; mx.fillStyle = '#000'; mx.fillRect(0, 0, sil.width, sil.height);
  const alphaMap = new T.CanvasTexture(mascara), corte = { alphaMap, alphaTest: .55, alphaToCoverage: true };
  const malla = (ps, ix, mat) => { const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(ps, 3)); ge.setAttribute('uv', new T.BufferAttribute(uv, 2)); ge.setIndex(ix); ge.computeVertexNormals(); const m = new T.Mesh(ge, mat); m.castShadow = true; g.add(m); };
  // color del frasco junto al borde, por altura
  const franja = (im, S, W, H, b) => {
    const px = leer(im, W, H), f = lienzo(1, 32), x = f.getContext('2d'); let ult = 'rgb(120,90,110)';
    for (let j = 0; j < 32; j++) { let r = 0, gg = 0, bb = 0, m = 0; for (let Y = Math.floor(b.y0 + j * (b.y1 - b.y0 + 1) / 32); Y <= b.y0 + (j + 1) * (b.y1 - b.y0 + 1) / 32 && Y <= b.y1; Y++) { let a = -1, z = -1; for (let X = b.x0; X <= b.x1; X++) if (S[(Y * W + X) * 4 + 3] > 200) { if (a < 0) a = X; z = X; } const l = Math.max(2, (z - a) * .14); for (let X = a + 2; a >= 0 && X < z - 1; X++) if (X < a + 2 + l || X > z - 2 - l) { const i = (Y * W + X) * 4; r += px[i]; gg += px[i + 1]; bb += px[i + 2]; m++; } } if (m) ult = `rgb(${r / m | 0},${gg / m | 0},${bb / m | 0})`; x.fillStyle = ult; x.fillRect(0, j, 1, 1); }
    return f;
  };
  const dc = lienzo(w, h), dx = dc.getContext('2d'); dx.imageSmoothingQuality = 'high'; const X0 = x0 / W * w, Y0 = y0 / H * h, BW = bw / W * w, BH = bh / H * h;
  const tira = f => { dx.drawImage(f, 0, 0, 1, 32, 0, Y0, w, BH); dx.drawImage(f, 0, 0, 1, 1, 0, 0, w, Y0 + 1); dx.drawImage(f, 0, 31, 1, 1, 0, Y0 + BH - 1, w, h); };
  if (otra && sil2) { // dorso real: se calza sobre la misma silueta, dado vuelta
    const so = await cargar(sil2), [ow, oh] = medida(otra), e = 200 / Math.max(ow, oh), w2 = Math.round(ow * e), h2 = Math.round(oh * e), S = leer(so, w2, h2), b = borde(S, w2, h2);
    tira(franja(otra, S, w2, h2, b)); const [oc, ox] = pasar(otra, ow, oh); ox.globalCompositeOperation = 'destination-in'; ox.drawImage(so, 0, 0, ow, oh);
    dx.save(); dx.translate(X0 + BW, Y0); dx.scale(-1, 1); dx.drawImage(oc, b.x0 / w2 * ow, b.y0 / h2 * oh, (b.x1 - b.x0 + 1) / w2 * ow, (b.y1 - b.y0 + 1) / h2 * oh, 0, 0, BW, BH); dx.restore();
  } else tira(franja(img, A, W, H, { x0, x1, y0, y1 })); // sin foto de atrás: solo sus colores, sin inventar texto
  malla(pos, frente, papel(c, corte));
  const atras = pos.slice(); for (let i = 2; i < atras.length; i += 3) atras[i] *= -1;
  malla(atras, frente.map((_, i) => frente[i - i % 3 + [0, 2, 1][i % 3]]), papel(dc, corte));
  return fin(bw * k, bh * k);
}
export const soltar = g => g.traverse(o => { o.geometry?.dispose(); for (const t of ['map', 'emissiveMap', 'alphaMap']) o.material?.[t]?.dispose(); o.material?.dispose(); });

// Vitrina: un solo motor 3D dibuja todas las tarjetas visibles, para no exigir de más al celular.
let R, S, C; const vivas = new Map(); let cuadro = 0, ultimo = 0;
function preparar() {
  if (R) return;
  R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: true });
  S = new T.Scene(); C = new T.PerspectiveCamera(26, .8, .1, 40); ambiente(R, S);
  R.domElement.addEventListener('webglcontextlost', () => { vivas.forEach((_, el) => el.classList.remove('viva')); vivas.clear(); });
}
const ver = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? montar(e.target) : quitar(e.target)), { rootMargin: '120px' });
function quitar(el) { const v = vivas.get(el); if (!v) return; vivas.delete(el); if (v.g) { S.remove(v.g); soltar(v.g); } v.c?.remove(); el.classList.remove('viva'); }
async function montar(el) {
  if (vivas.has(el)) return;
  const v = { giro: 0, vel: 0, meta: 0, fase: Math.random() * 6 }; vivas.set(el, v);
  try {
    preparar(); const g = await el.crear3d(); if (vivas.get(el) !== v || !el.isConnected) { soltar(g); if (vivas.get(el) === v) vivas.delete(el); return; }
    v.g = g; g.visible = false; S.add(g); v.c = lienzo(1, 1); v.x = v.c.getContext('2d'); v.c.setAttribute('aria-hidden', 'true'); el.append(v.c); el.classList.add('viva'); pedir();
  } catch (e) { console.warn('Sin 3D:', e.message); vivas.delete(el); }
}
const pedir = () => { if (!cuadro) cuadro = requestAnimationFrame(dibujar); };
function dibujar(t) {
  cuadro = 0; if (document.hidden) return;
  if (t - ultimo < 30 && !quieto) return pedir();
  const dt = Math.min(.06, (t - ultimo) / 1000); ultimo = t; let hay = false;
  for (const [el, v] of vivas) {
    if (!el.isConnected) { ver.unobserve(el); quitar(el); continue; }
    if (!v.g) continue;
    const dp = Math.min(devicePixelRatio, 2), w = Math.round(el.clientWidth * dp), h = Math.round(el.clientHeight * dp); if (!w || !h) continue;
    hay = true; if (v.c.width !== w || v.c.height !== h) { v.c.width = w; v.c.height = h; }
    if (!v.agarrada) { v.giro += v.vel * dt; v.vel *= Math.exp(-dt * 2.5); if (Math.abs(v.vel) < .2) v.giro += (Math.round(v.giro / 6.2832) * 6.2832 - v.giro) * .06; }
    v.g.rotation.y = v.giro + v.meta + (quieto ? 0 : Math.sin(t / 1500 + v.fase) * .32);
    const s = R.getSize(new T.Vector2()); if (s.x !== w || s.y !== h) R.setSize(w, h, false);
    const a = v.g.userData, k = Math.tan(C.fov * Math.PI / 360), z = Math.max(a.alto * .66 / k, a.ancho * .72 / k / (w / h)) + .5;
    C.aspect = w / h; C.updateProjectionMatrix(); C.position.set(0, a.alto * .5 + z * .1, z); C.lookAt(0, a.alto * .47, 0);
    v.g.visible = true; R.render(S, C); v.g.visible = false; v.x.clearRect(0, 0, w, h); v.x.drawImage(R.domElement, 0, 0);
  }
  if (hay && !quieto) pedir();
}
document.addEventListener('visibilitychange', pedir);

// el: tarjeta; crear3d: función que arma su objeto cuando está por verse
export function animar(el, crear3d) {
  el.crear3d = crear3d; let x = 0, movio = 0;
  el.addEventListener('pointerdown', e => { const v = vivas.get(el); if (!v?.g) return; v.agarrada = true; x = e.clientX; movio = 0; });
  el.addEventListener('pointermove', e => { const v = vivas.get(el); if (!v?.g) return; if (v.agarrada) { const d = (e.clientX - x) * .014; x = e.clientX; movio += Math.abs(d); v.giro += d; v.vel = d * 30; if (movio > .1) el.setPointerCapture(e.pointerId); } else if (e.pointerType === 'mouse') { const b = el.getBoundingClientRect(); v.meta = ((e.clientX - b.left) / b.width - .5) * 1.1; } pedir(); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, () => { const v = vivas.get(el); if (v) { v.agarrada = false; if (n === 'pointerleave') v.meta = 0; } });
  el.addEventListener('click', e => { if (movio > .1) { e.stopPropagation(); e.preventDefault(); } movio = 0; }, true); // girar no abre el detalle
  ver.observe(el);
}
export { frasco };
