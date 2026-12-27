// Antes y ahora: la foto que se subió y el perfume ya recortado, uno sobre otro. Se arrastra la línea del medio.
import { cargar, lienzo } from './recorte.js';
export async function comparar(caja, src, sil, previa) {
  const [f, s, o] = await Promise.all([cargar(src), cargar(sil), cargar(previa || src)]), e = Math.min(1, 1600 / Math.max(f.width, f.height)), w = Math.round(f.width * e), h = Math.round(f.height * e);
  const capa = (fn, n) => { const c = lienzo(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; fn(x); c.className = n; return c; };
  const ahora = capa(x => { x.drawImage(s, 0, 0, w, h); x.globalCompositeOperation = 'source-in'; x.drawImage(f, 0, 0, w, h); }, 'co-a'), antes = capa(x => x.drawImage(o, 0, 0, w, h), 'co-b');
  caja.innerHTML = '<div class="compara" style="--x:50%"><i></i><span>Antes</span><span>Ahora</span><input type="range" min="0" max="100" value="50" aria-label="Comparar antes y ahora"></div>';
  const d = caja.firstChild; d.style.aspectRatio = `${w}/${h}`; d.prepend(ahora, antes); d.querySelector('input').oninput = v => d.style.setProperty('--x', v.target.value + '%');
}
