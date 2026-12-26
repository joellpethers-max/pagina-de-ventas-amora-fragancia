// Perfume 3D por piezas: mide la foto, la separa en tapa, cuello, vidrio, líquido y etiqueta,
// y vuelve a construir cada pieza con su forma y su material. No es la foto inflada: es un objeto nuevo.
import * as T from '../lib/three.js';
import { separar } from './escena.js';
import { cargar, lienzo } from './recorte.js';
import { deducirDorso } from './estudio.js';
const ALTO = 2.3, med = v => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1] || 0; }, lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
const dist = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))), r3 = v => Math.round(v * 1000) / 1000;
const datos = (im, w, h, espejo) => { const x = lienzo(w, h).getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; if (espejo) { x.translate(w, 0); x.scale(-1, 1); } x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
const suavizar = (v, r) => { const m = v.map((_, i) => med(v.slice(Math.max(0, i - r), i + r + 1))); return m.map((_, i) => { const s = m.slice(Math.max(0, i - r), i + r + 1); return s.reduce((p, q) => p + q, 0) / s.length; }); };
const muestras = (v, n) => Array.from({ length: n }, (_, i) => v[Math.round(i * (v.length - 1) / (n - 1))]);

// Lo que ocupa el perfume en cada altura de la silueta.
function filas(a, w, h) {
  const L = [], R = []; let y0 = -1, y1 = 0;
  for (let y = 0; y < h; y++) { let l = -1, r = -1; for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 128) { if (l < 0) l = x; r = x; } L.push(l); R.push(r); if (r - l > 2) { if (y0 < 0) y0 = y; y1 = y; } }
  return { L, R, y0, y1 };
}
// Grosor real a partir de una foto de costado: ancho del cuerpo respecto del alto.
export async function medirCostado(sil) { const s = await cargar(sil), h = 300, w = Math.round(h * s.width / s.height), f = filas(datos(s, w, h), w, h), an = f.L.map((l, i) => f.R[i] - l).slice(f.y0, f.y1 + 1); return r3(med(an.slice(Math.round(an.length * .5), Math.round(an.length * .95))) / 2 / (f.y1 - f.y0)); }

// Lo impreso en el frasco (etiqueta, letras, logo): la diferencia entre la foto y el frasco sin etiqueta.
async function sacarEtiqueta(foto, sil, liso) {
  const [im, li, si] = await Promise.all([cargar(foto), cargar(liso), cargar(sil)]), w = im.width, h = im.height, x = lienzo(w, h).getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const I = x.getImageData(0, 0, w, h), a = I.data, b = datos(li, w, h, true), m = datos(si, w, h); let x0 = w, x1 = 0, y0 = h, y1 = 0; const px = new Uint16Array(w), py = new Uint16Array(h);
  for (let i = 0; i < w * h; i++) { const o = i * 4; let q = 0; for (let k = 0; k < 3; k++) q = Math.max(q, Math.abs(a[o + k] - b[o + k])); const v = m[o + 3] > 250 ? Math.max(0, Math.min(1, (q - 16) / 22)) : 0; a[o + 3] = v * 255; if (v > .6) { px[i % w]++; py[(i / w) | 0]++; } }
  for (let i = 0; i < w; i++) if (px[i] > h * .006) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); } for (let i = 0; i < h; i++) if (py[i] > w * .012) { y0 = Math.min(y0, i); y1 = Math.max(y1, i); }
  if (x1 - x0 < w * .05 || y1 - y0 < h * .015) return null; x.putImageData(I, 0, 0);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, e = Math.min(1, 1100 / Math.max(cw, ch)), c = lienzo(Math.round(cw * e), Math.round(ch * e)), cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(x.canvas, x0, y0, cw, ch, 0, 0, c.width, c.height);
  let png = c.toDataURL('image/webp', .92); if (!png.startsWith('data:image/webp') && png.length > 850000) { const d = lienzo(c.width >> 1, c.height >> 1); d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); png = d.toDataURL('image/png'); }
  return { png, caja: [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h] };
}

// Mide la foto. Devuelve { spec, etiqueta, etiqueta2 } o null si no parece un frasco.
export async function analizar({ foto, sil, foto2, sil2, cuerpo, tapa = 'auto', costado, vidrio = 'auto' }) {
  const [im, si, liso] = await Promise.all([cargar(foto), cargar(sil), deducirDorso(foto, sil)]), h = 560, w = Math.round(h * im.width / im.height);
  const p = datos(im, w, h), q = datos(await cargar(liso.src), w, h, true), f = filas(datos(si, w, h), w, h), { y0, y1 } = f, H = y1 - y0 + 1; if (H < 80) return null;
  const eje = med(f.L.slice(y0, y1 + 1).map((l, i) => (l + f.R[y0 + i]) / 2)), r = suavizar(f.L.slice(y0, y1 + 1).map((l, i) => (f.R[y0 + i] - l + 1) / 2), 3), max = Math.max(...r);
  const px = (d, x, y) => { const o = (y * w + Math.max(0, Math.min(w - 1, Math.round(x)))) * 4; return [d[o], d[o + 1], d[o + 2]]; }, medC = v => [0, 1, 2].map(k => med(v.map(c => c[k])));
  const fila = (d, i, a, b) => { const v = []; for (let t = a; t <= b; t += .06) v.push(px(d, eje + t * r[i], y0 + i)); return v; };
  // cuerpo: el tramo ancho más largo; hombros: hasta donde se angosta en el cuello
  let c0 = 0, c1 = -1; for (let i = 0, k = -1; i <= H; i++) { const ok = i < H && r[i] > max * .8; if (ok && k < 0) k = i; if (!ok && k >= 0) { if (i - k > c1 - c0) { c0 = k; c1 = i - 1; } k = -1; } }
  if (c1 - c0 < H * .2) return null;
  let hom = c0; if (c0 > H * .04) { const cuello = Math.min(...r.slice(Math.round(H * .015), c0)); while (hom > 0 && r[hom - 1] > cuello * 1.12) hom--;
    let salto = max * .13; for (let i = Math.round(H * .03); i < Math.min(H - 4, c0 + 4); i++) { const v = r[i + 3] - r[i - 3]; if (v > salto) { salto = v; hom = i; } } } else hom = 0; // un escalón brusco marca dónde apoya el cuello
  const esc = ALTO / H, tono = (d, a, b, n, u0 = -.7, u1 = .7) => muestras(Array.from({ length: b - a + 1 }, (_, i) => a + i), n).map(i => medC(fila(d, i, u0, u1)).map(Math.round));
  // piezas de arriba: se separan donde cambia el ancho o el color
  const arriba = [], col = Array.from({ length: hom }, (_, i) => medC(fila(p, i, -.75, .75))); let ini = 0;
  for (let i = 1; i <= hom; i++) { const a = Math.max(0, i - 3), b = Math.min(hom - 1, i + 3), corte = i === hom || (i - ini > H * .022 && hom - i > H * .015 && (Math.abs(r[b] - r[a]) > max * .075 || dist(col[a], col[b]) > 48)); if (corte) { arriba.push([ini, i - 1]); ini = i; } }
  // una franja finita del mismo ancho es un reflejo, no otra pieza
  for (let i = 0; i < arriba.length && arriba.length > 1;) { const [a, b] = arriba[i], v = [i - 1, i + 1].filter(j => arriba[j]).find(j => Math.abs(med(r.slice(arriba[j][0], arriba[j][1] + 1)) - med(r.slice(a, b + 1))) < max * .06); if (b - a < H * .045 && v !== undefined) { arriba[v] = [Math.min(a, arriba[v][0]), Math.max(b, arriba[v][1])]; arriba.splice(i, 1); i = 0; } else i++; }
  const partes = arriba.filter(([a, b]) => b - a >= 2).map(([a, b]) => {
    const m = Math.min(3, (b - a) >> 2), rs = r.slice(a + m, b + 1 - m), tr = med(rs), liso = rs.every(v => Math.abs(v - tr) < tr * .07), todo = []; for (let i = a + m; i <= b - m; i++) todo.push(...fila(p, i, -.85, .85));
    let c = medC(todo); const L = todo.map(lum), pro = L.reduce((s, v) => s + v, 0) / L.length, de = Math.sqrt(L.reduce((s, v) => s + (v - pro) ** 2, 0) / L.length), mx = Math.max(...c), mn = Math.min(...c), sat = mx ? (mx - mn) / mx : 0;
    const dorado = sat > .33 && c[0] >= c[1] && c[1] > c[2] && c[1] > c[0] * .6 && mx > 70, plata = sat < .14 && de > 34 && pro > 80, metal = dorado || plata; if (metal) { const br = todo.filter(v => lum(v) >= pro); c = medC(br); }
    return { a, b, y: r3((H - 1 - b) * esc), h: r3((b - a + 1) * esc), r: (liso ? [tr, tr] : muestras(r.slice(a, b + 1), 26)).map(v => r3(v * esc)), c: c.map(Math.round), metal, liso };
  });
  const an = med(r.slice(c0, c1 + 1)), D = cuerpo === 'redondo' ? an : costado ? Math.min(an * 1.6, costado * H) : an * .42;
  partes.forEach((q, i) => { const t = Math.max(...q.r) / esc; q.redonda = cuerpo === 'redondo' || tapa === 'redonda' || (tapa === 'auto' && (q.metal && i > 0 || !q.liso || t < an * .3)) || (tapa === 'cuadrada' && i > 0 && q.metal); q.d = r3((q.redonda ? t : Math.min(t, Math.max(D * .86, t * .5))) * esc); delete q.a; delete q.b; delete q.liso; });
  // ¿vidrio transparente? el borde del frasco se parece al fondo que tiene al lado
  const bordes = [], fondo = []; for (let i = c0 + 4; i < c1 - 4; i += 3) for (const s of [-1, 1]) { bordes.push(px(p, eje + s * r[i] * .955, y0 + i)); fondo.push(px(p, eje + s * (r[i] * 1.05 + 3), y0 + i)); }
  const fo = medC(fondo), claro = vidrio === 'auto' ? dist(medC(bordes), fo) < 46 : vidrio === 'si'; let liq = null;
  if (claro) {
    const lleno = []; for (let i = c0; i <= c1; i++) { const v = fila(q, i, -.7, .7); if (v.filter(c => dist(c, fo) > 38).length > v.length * .7) lleno.push(i); }
    if (lleno.length > (c1 - c0) * .15) {
      const a = lleno[Math.floor(lleno.length * .01)], b = lleno[Math.floor(lleno.length * .99)], ins = []; for (let i = a + 6; i < b - 6; i += 4) for (const s of [-1, 1]) { let t = 1; while (t > .6 && dist(px(q, eje + s * t * r[i], y0 + i), fo) < 38) t -= .01; ins.push(1 - t); }
      liq = { y: r3(Math.max(.03, (H - 1 - b) * esc)), h: r3((b - a + 1) * esc), ins: r3(Math.min(.2, Math.max(.035, med(ins)))), c: tono(q, Math.round(a + (b - a) * .1), Math.round(b - (b - a) * .06), 10) };
    }
  }
  const x = v => r3((v * w - eje) * esc), y = v => r3((H - (v * h - y0)) * esc), et = await sacarEtiqueta(foto, sil, liso.src), lugar = c => [x(c[0]), y(c[3]), x(c[2]), y(c[1])];
  let et2 = null; if (foto2 && sil2) { const l2 = await deducirDorso(foto2, sil2), e2 = await sacarEtiqueta(foto2, sil2, l2.src); if (e2) { const s2 = await cargar(sil2), w2 = Math.round(h * s2.width / s2.height), g = filas(datos(s2, w2, h), w2, h), k = ALTO / (g.y1 - g.y0 + 1), ej = med(g.L.slice(g.y0, g.y1 + 1).map((l, i) => (l + g.R[g.y0 + i]) / 2)); et2 = { png: e2.png, caja: [(e2.caja[0] * w2 - ej) * k, (g.y1 + 1 - e2.caja[3] * h) * k, (e2.caja[2] * w2 - ej) * k, (g.y1 + 1 - e2.caja[1] * h) * k].map(r3) }; } }
  const spec = { v: 1, redondo: cuerpo === 'redondo', d: r3(D * esc), h: r3((H - hom) * esc), r: muestras(r.slice(hom), 44).map(v => r3(v * esc)), claro, c: claro ? null : tono(q, hom + 3, H - 5, 14, -.8, .8), liq, partes, et: et && lugar(et.caja), et2: et2?.caja || null };
  // Firestore no admite listas dentro de listas: viaja como texto
  return { spec: JSON.stringify(spec), etiqueta: et?.png || null, etiqueta2: et2?.png || null };
}

// ---------- construcción ----------
const lin = c => { const k = new T.Color(); k.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, T.SRGBColorSpace); return k; };
const zEn = (a, b, n, x) => b * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / a), n)), 1 / n);
// Sólido de anillos: cada altura tiene medio ancho a, medio fondo b y forma n (2 = redondo, 8 = rectangular con cantos).
function solido(an, n, cols) {
  const M = 96, pos = [], col = [], ix = [], y0 = an[0].y, y1 = an.at(-1).y, C = cols?.map(lin), k = new T.Color(), ang = Array.from({ length: M }, (_, j) => j / M * Math.PI * 2);
  const color = y => { const t = (1 - (y - y0) / (y1 - y0)) * (C.length - 1), i = Math.min(C.length - 2, Math.max(0, Math.floor(t))); k.copy(C[i]).lerp(C[i + 1], t - i); col.push(k.r, k.g, k.b); };
  const aro = (q, e = 1) => ang.forEach(t => { const c = Math.cos(t), s = Math.sin(t); pos.push(q.a * e * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), q.y, q.b * e * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)); if (C) color(q.y); });
  an.forEach(q => aro(q)); for (let i = 0; i < an.length - 1; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; ix.push(a, a + M, b, b, a + M, b + M); }
  for (const [q, arriba] of [[an[0], 0], [an.at(-1), 1]]) { const o = pos.length / 3; aro(q); pos.push(0, q.y, 0); if (C) color(q.y); for (let j = 0; j < M; j++) { const a = o + j, b = o + (j + 1) % M; arriba ? ix.push(a, o + M, b) : ix.push(a, b, o + M); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); if (C) g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Anillos de abajo hacia arriba con cantos redondeados. rs viene de arriba hacia abajo.
function anillos(rs, y, h, d, canto) {
  const R = Math.max(...rs), e = Math.min(canto, h * .45, R * .5), N = Math.max(12, rs.length), en = t => { const f = (1 - t) * (rs.length - 1), i = Math.min(rs.length - 2, Math.floor(f)); return rs[i] + (rs[i + 1] - rs[i]) * (f - i); }, o = [];
  const pone = (t, menos) => { const a = Math.max(.004, en(t) - menos); o.push({ y: y + t * h, a, b: Math.max(.004, Math.min(d, d - (R - en(t)) * Math.min(1, d / R)) - menos) }); };
  for (let i = 0; i <= 6; i++) { const g = i / 6 * Math.PI / 2; pone(e / h * (1 - Math.cos(g)), e * (1 - Math.sin(g))); }
  for (let i = 1; i < N; i++) pone(e / h + (1 - 2 * e / h) * i / N, 0);
  for (let i = 6; i >= 0; i--) { const g = i / 6 * Math.PI / 2; pone(1 - e / h * (1 - Math.cos(g)), e * (1 - Math.sin(g))); }
  return o;
}
async function calco(src, c, forma, atras) {
  const im = await cargar(src), t = new T.Texture(im); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 12; t.needsUpdate = true;
  const A = 40, B = 12, pos = [], uv = [], ix = [], [x0, y0, x1, y1] = c, s = atras ? -1 : 1;
  for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const u = i / A, v = j / B, y = y0 + (y1 - y0) * v, x = x0 + (x1 - x0) * u, q = forma(y); pos.push(x * s, y, s * (zEn(q.a, q.b, q.n, x) + .005)); uv.push(u, v); }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + 1, o = a + A + 1; ix.push(a, b, o, b, o + 1, o); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); g.computeVertexNormals();
  // conserva los colores de la foto y suma un poco de luz de la escena
  const m = new T.Mesh(g, new T.MeshPhysicalMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .84, color: 0x333333, transparent: true, roughness: .5, envMapIntensity: .5, depthWrite: false })); m.renderOrder = 5; return m;
}
function vidrio(lado, fuerza) {
  const m = new T.MeshPhysicalMaterial({ color: 0xb9c4c9, side: lado, transparent: true, depthWrite: false, roughness: .02, clearcoat: 1, clearcoatRoughness: .01, envMapIntensity: 1.2 });
  m.onBeforeCompile = h => { h.uniforms.fuerza = { value: fuerza }; h.fragmentShader = 'uniform float fuerza;\n' + h.fragmentShader.replace('#include <opaque_fragment>', `float canto = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
    float brillo = dot(totalSpecular + clearcoatSpecularDirect + clearcoatSpecularIndirect, vec3(.3333)); diffuseColor.a = clamp((.05 + canto * .6 + smoothstep(.05, .7, brillo) * .75) * fuerza, 0., .95);
    #include <opaque_fragment>`); };
  return m;
}
export async function construir(texto, etiqueta, etiqueta2, hd = true) {
  const s = JSON.parse(texto), g = new T.Group(), n = s.redondo ? 2 : 9, poner = (geo, mat, orden = 0, sombra = true) => { const m = new T.Mesh(geo, mat); m.castShadow = sombra; m.renderOrder = orden; g.add(m); return m; };
  const R = Math.max(...s.r), cuerpo = anillos(s.r, 0, s.h, s.d, R * .07), enY = y => { let q = cuerpo[0]; for (const c of cuerpo) if (Math.abs(c.y - y) < Math.abs(q.y - y)) q = c; return q; };
  const cuello = [], frascoV = []; let liq = null, etF = null, etB = null;
  if (s.claro) {
    if (s.liq) {
      const l = s.liq, e = l.ins * R, rs = Array.from({ length: 24 }, (_, i) => Math.max(.02, enY(l.y + l.h * (1 - i / 23)).a - e)), a = anillos(rs, l.y, l.h, Math.max(.03, s.d - e), R * .05);
      liq = poner(solido(a, n, l.c), new T.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: .06, clearcoat: 1, clearcoatRoughness: .03, ior: 1.36, envMapIntensity: .8 }), 1);
    }
    // el vidrio casi no se ve de frente y se marca en los cantos y los reflejos, como el de verdad
    const geo = solido(cuerpo, n); for (const [lado, orden, fuerza] of [[1, 0, .5], [0, 3, 1]]) frascoV.push(poner(geo, vidrio(lado, fuerza), orden, !lado && !s.liq));
    if (s.liq && hd) { const t = new T.Mesh(new T.CylinderGeometry(R * .022, R * .022, s.h - s.liq.y - .05, 16), vidrio(0, .8)); t.position.y = (s.h + s.liq.y) / 2; t.renderOrder = 2; cuello.push(t); }
  } else frascoV.push(poner(solido(cuerpo, n, s.c), new T.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: .16, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .9 })));
  const tapa = new T.Group(); g.add(tapa);
  s.partes.forEach((p, i) => {
    const m = Math.max(...p.r), a = anillos(p.r, p.y - (i === s.partes.length - 1 ? .015 : .004), p.h + (i === s.partes.length - 1 ? .015 : .004), p.redonda ? m : p.d, Math.min(.045, m * .14)); if (p.redonda) a.forEach(q => { q.b = q.a; });
    const pieza = poner(solido(a, p.redonda ? 2 : 9), p.metal ? new T.MeshPhysicalMaterial({ color: lin(p.c).multiplyScalar(1.15), metalness: 1, roughness: .2, envMapIntensity: 1.15 }) : new T.MeshPhysicalMaterial({ color: lin(p.c), roughness: .2, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .85 })); if (i === 0) tapa.add(pieza); else cuello.push(pieza);
  });
  const forma = y => ({ ...enY(y), n }); if (etiqueta && s.et) etF = await calco(etiqueta, s.et, forma); if (etiqueta2 && s.et2) etB = await calco(etiqueta2, s.et2, forma, true);
  const F = s.claro ? 'Frasco de vidrio' : 'Frasco'; separar(g, [['Líquido', [liq], 0], [F, frascoV, liq ? s.liq.y + s.liq.h + .12 : 0], ['Etiqueta', [etF], 0, .45, F], ['Etiqueta de atrás', [etB], 0, -.45, F], ['Cuello y atomizador', cuello, .34], ['Tapa', s.partes.length ? [tapa] : [], .26]]);
  const p0 = s.partes[0]; Object.assign(g.userData, { alto: ALTO, ancho: R * 2, boca: s.h + .1, tapa, tapaY: 0, tapaAlto: p0 ? p0.h * 1.1 : 0, giro: 0, vel: 0, sube: 0, abre: 0 });
  return g;
}
