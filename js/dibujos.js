// Frascos dibujados: portada y reemplazo cuando un producto todavía no tiene foto.
import { esc } from './util.js';
export const TONOS = [['#e98aa8', '#a8295c'], ['#9b5c8f', '#43102f'], ['#f0b27a', '#b4573a'], ['#8fb3c9', '#2f5878'], ['#c9b06a', '#7d5a1c'], ['#d9879a', '#7c1f3d']];
let n = 0;
export function frasco(x, y, w, h, tono, tapa) {
  const id = 'g' + (n++), [a, b] = TONOS[tono % TONOS.length], r = w * .13, c = w * .42;
  return `<defs><linearGradient id="${id}" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><clipPath id="c${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath></defs>
  <rect x="${x + (w - c) / 2}" y="${y - h * .3}" width="${c}" height="${h * .23}" rx="4" fill="${tapa}"/><rect x="${x + (w - c) / 2}" y="${y - h * .3}" width="${c * .25}" height="${h * .23}" rx="4" fill="#fff" opacity=".35"/>
  <rect x="${x + w * .38}" y="${y - h * .08}" width="${w * .24}" height="${h * .1}" fill="#e3c27a"/>
  <g clip-path="url(#c${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" opacity=".75"/><path d="M${x} ${y + h * .2}q${w * .25} ${-h * .05} ${w * .5} 0t${w * .5} 0V${y + h}H${x}z" fill="url(#${id})"/><rect x="${x + w * .72}" y="${y}" width="${w * .28}" height="${h}" fill="#2a0b1e" opacity=".16"/><rect x="${x + w * .08}" y="${y + h * .06}" width="${w * .07}" height="${h * .86}" rx="3" fill="#fff" opacity=".6"/></g>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="#fff" stroke-width="2.5" opacity=".8"/>`;
}
const etiqueta = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff8f4"/><rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" fill="none" stroke="#c79b4b"/><path d="M${x + w * .25} ${y + h * .42}h${w * .5}M${x + w * .35} ${y + h * .62}h${w * .3}" stroke="#43102f" stroke-width="3"/>`;
const mora = (x, y, r) => { let s = ''; [[0, 0], [-.7, -.35], [.7, -.35], [-.4, .55], [.45, .55], [0, -.8], [0, 1.1]].forEach(([a, b]) => { s += `<circle cx="${x + a * r}" cy="${y + b * r}" r="${r * .56}" fill="#5a1742"/><circle cx="${x + a * r - r * .16}" cy="${y + b * r - r * .18}" r="${r * .15}" fill="#e98aa8"/>`; }); return s + `<path d="M${x} ${y - r * 1.2}q${-r} ${-r * .7} ${-r * 1.5} 0q${r * .8} ${r * .5} ${r * 1.5} 0q${r * .2} ${-r} ${r * 1.4} ${-r * .6}q${-r * .3} ${r * .8} ${-r * 1.4} ${r * .6}" fill="#4c7a45"/>`; };
export const estante = () => `<svg viewBox="0 0 640 440" role="img" aria-label="Tres frascos de perfume en un estante: originales, réplicas y Only You">
<circle cx="345" cy="205" r="195" fill="#fbdde6"/><path d="M0 352h640v88H0z" fill="#43102f"/><path d="M0 352h640v12H0z" fill="#6b1d4b"/>
<path d="M60 352h560l20 12H90z" fill="#2a0b1e" opacity=".35"/>
<a href="#originales"><g class="fr">${frasco(70, 132, 178, 220, 0, '#43102f')}${etiqueta(108, 218, 102, 76)}</g><text x="159" y="408" text-anchor="middle">Originales</text></a>
<a href="#replicas"><g class="fr">${frasco(292, 178, 128, 174, 1, '#d3135e')}${etiqueta(318, 248, 76, 58)}</g><text x="356" y="408" text-anchor="middle">Réplicas</text></a>
<a href="#only-you"><g class="fr">${frasco(474, 262, 66, 90, 2, '#43102f')}${etiqueta(486, 298, 42, 32)}</g><text x="507" y="408" text-anchor="middle">Only You</text></a>
${mora(268, 330, 20)}${mora(442, 334, 16)}${mora(580, 330, 20)}</svg>`;
export const semilla = t => { let s = 0; for (const c of t) s = (s * 31 + c.charCodeAt(0)) >>> 0; return s; };
export function sinFoto(p) {
  const s = semilla(p.nombre);
  const m = p.seccion === 'only-you', w = m ? 74 : 104, h = m ? 98 : 134;
  return `<svg viewBox="0 0 240 300" role="img" aria-label="Dibujo de un frasco: ${esc(p.nombre)}"><path d="M0 236h240v64H0z" fill="#f6c3d2"/>${frasco(120 - w / 2, 244 - h, w, h, s, s % 2 ? '#43102f' : '#d3135e')}${etiqueta(120 - w * .3, 244 - h * .55, w * .6, h * .32)}</svg>`;
}
