// Convierte una foto en un objeto 3D. Con silueta: el frasco recortado, con volumen.
// Sin silueta: la foto en un cuadro grueso. Son aproximaciones: el dorso no está en la foto.
import * as T from '../lib/three.js';
import { ambiente, frasco } from './escena.js';
import { cargar, lienzo } from './recorte.js';
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, ALTO = 2.3;
const textura = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const papel = (c, mas) => { const map = textura(c); return new T.MeshPhysicalMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .5, color: 0x9a9a9a, roughness: .38, clearcoat: .7, clearcoatRoughness: .2, toneMapped: false, ...mas }); };

export async function modelo(foto, silueta, lado = 900) {
  const img = await cargar(foto), g = new T.Group(), e = Math.min(1, lado / Math.max(img.width, img.height)), w = Math.round(img.width * e), h = Math.round(img.height * e);
  const c = lienzo(w, h), x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  const fin = (ancho, alto) => { g.userData = { alto, ancho, boca: alto, tapa: new T.Group(), tapaY: 0, tapaAlto: 0, giro: 0, vel: 0, sube: 0, abre: 0 }; return g; };
  if (!silueta) {
    const k = ALTO / Math.max(w, h), a = w * k, b = h * k;
    const m = new T.Mesh(new T.RoundedBoxGeometry(a + .12, b + .12, .2, 4, .05), new T.MeshPhysicalMaterial({ color: 0x43102f, roughness: .3, clearcoat: 1 })); m.position.y = b / 2 + .06; m.castShadow = true; g.add(m);
    for (const s of [1, -1]) { const p = new T.Mesh(new T.PlaneGeometry(a, b), papel(c)); p.position.set(0, b / 2 + .06, s * .104); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
    return fin(a + .12, b + .12);
  }
  const sil = await cargar(silueta), q = 132 / Math.max(w, h), W = Math.round(w * q), H = Math.round(h * q);
  const mc = lienzo(W, H), mx = mc.getContext('2d', { willReadFrequently: true }); mx.imageSmoothingQuality = 'high'; mx.drawImage(sil, 0, 0, W, H);
  const A = mx.getImageData(0, 0, W, H).data, n = W * H, dentro = i => A[i * 4 + 3] > 128;
  let x0 = W, x1 = 0, y0 = H, y1 = 0; const d = new Float32Array(n), v = i => { const X = i % W, Y = (i / W) | 0; return X > 0 && X < W - 1 && Y > 0 && Y < H - 1; };
  for (let i = 0; i < n; i++) if (dentro(i)) { const X = i % W, Y = (i / W) | 0; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); d[i] = 1e6; }
  if (x1 - x0 < 4 || y1 - y0 < 4) return modelo(foto, null, lado);
  // distancia de cada punto al borde: de ahí sale el redondeo
  const paso = (i, js) => { if (d[i]) for (const [j, k] of js) d[i] = Math.min(d[i], (v(i) ? d[j] : 0) + k); }, R2 = Math.SQRT2;
  for (let i = 0; i < n; i++) paso(i, [[i - 1, 1], [i - W, 1], [i - W - 1, R2], [i - W + 1, R2]]);
  for (let i = n - 1; i >= 0; i--) paso(i, [[i + 1, 1], [i + W, 1], [i + W + 1, R2], [i + W - 1, R2]]);
  for (let i = 0; i < n; i++) d[i] = Math.max(0, d[i] - 1); // el borde queda plano: ahí se unen frente y dorso sin grietas
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = ALTO / Math.max(bh, bw), radio = bw * .24, fondo = Math.min(bw, bh) * k * .2;
  let z = Float32Array.from(d, t => fondo * Math.sqrt(1 - (1 - Math.min(1, t / radio)) ** 2));
  for (let r = 0; r < 2; r++) z = z.map((t, i) => t && v(i) ? (t * 4 + z[i - 1] + z[i + 1] + z[i - W] + z[i + W]) / 8 : t);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), cx = (x0 + x1) / 2;
  for (let i = 0; i < n; i++) { const X = i % W, Y = (i / W) | 0; pos.set([(X - cx) * k, (y1 - Y) * k, z[i]], i * 3); uv.set([(X + .5) / W, 1 - (Y + .5) / H], i * 2); }
  const frente = [], cerca = i => A[i * 4 + 3] > 8;
  for (let Y = 0; Y < H - 1; Y++) for (let X = 0; X < W - 1; X++) { const a = Y * W + X, b = a + 1, o = a + W, p = o + 1; if (cerca(a) || cerca(b) || cerca(o) || cerca(p)) frente.push(a, o, b, b, o, p); }
  const malla = (ps, ix, mat) => { const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(ps, 3)); ge.setAttribute('uv', new T.BufferAttribute(uv, 2)); ge.setIndex(ix); ge.computeVertexNormals(); const m = new T.Mesh(ge, mat); m.castShadow = true; g.add(m); };
  const cortar = y => { y.globalCompositeOperation = 'destination-in'; y.imageSmoothingQuality = 'high'; y.drawImage(sil, 0, 0, w, h); };
  // dorso: los colores del frasco junto al borde, por altura: sin etiqueta ni texto inventado
  const fr = lienzo(1, 28), fx = fr.getContext('2d'), px = (() => { const m = lienzo(W, H), y = m.getContext('2d', { willReadFrequently: true }); y.drawImage(img, 0, 0, W, H); return y.getImageData(0, 0, W, H).data; })();
  let ult = 'rgb(120,90,110)';
  for (let f = 0; f < 28; f++) { let r = 0, gg = 0, b = 0, m = 0; for (let Y = Math.floor(f * H / 28); Y < (f + 1) * H / 28 && Y < H; Y++) for (let X = 0; X < W; X++) if (d[Y * W + X] > 1.5 && d[Y * W + X] < bw * .13) { const i = (Y * W + X) * 4; r += px[i]; gg += px[i + 1]; b += px[i + 2]; m++; } if (m) ult = `rgb(${r / m | 0},${gg / m | 0},${b / m | 0})`; fx.fillStyle = ult; fx.fillRect(0, f, 1, 1); }
  const dc = lienzo(w, h), dx = dc.getContext('2d'); dx.imageSmoothingQuality = 'high'; dx.drawImage(fr, 0, 0, w, h); cortar(dx); cortar(x);
  malla(pos, frente, papel(c, { alphaTest: .5 }));
  const atras = pos.slice(); for (let i = 2; i < atras.length; i += 3) atras[i] *= -1;
  malla(atras, frente.map((_, i) => frente[i - i % 3 + [0, 2, 1][i % 3]]), papel(dc, { alphaTest: .5 }));
  return fin(bw * k, bh * k);
}
export const soltar = g => g.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });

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
