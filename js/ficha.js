// Ficha del perfume: carrusel con la foto real, el frasco entre sus ingredientes y cada nota por separado.
import { $, $$, esc, gs, SECCIONES, visible } from './util.js';
import { separar, dibujo, fotoNota } from './notas.js';
const PARTES = [['Salida', 'lo primero que se siente', 'salida'], ['Corazón', 'lo que queda al rato', 'corazon'], ['Fondo', 'lo que dura en la piel', 'fondo']];
const notasDe = p => PARTES.map(([n, q, k]) => [n, q, separar(p[k])]).filter(x => x[2].length);
const flecha = (d, t, k) => `<button type="button" class="ir ${k}" data-ir="${d}" aria-label="${t}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
const ver = (n, k = '') => { const f = fotoNota(n); return f ? `<img class="${k}" src="${f}" alt="" loading="lazy" decoding="async" draggable="false">` : `<span class="${k} dib">${dibujo(n)}</span>`; };
const pliegue = (t, dentro, abierto) => `<details ${abierto ? 'open' : ''}><summary>${t}</summary><div>${dentro}</div></details>`;

export function htmlFicha(p, t, foto) {
  const ns = notasDe(p), todas = [...new Set(ns.flatMap(x => x[2]))], solas = todas.slice(0, 6), vistas = new Set();
  // para la escena, ingredientes que se vean distintos entre sí
  const escena = todas.filter(n => { const k = fotoNota(n) || dibujo(n).replace(/n\d+/g, ''); return !vistas.has(k) && vistas.add(k); }).slice(0, 5);
  const iguales = t.productos.filter(q => q.seccion === p.seccion && q.nombre === p.nombre && q.ml && visible(q)).sort((a, b) => a.ml - b.ml), replica = p.seccion !== 'originales';
  const laminas = [`<figure class="lam uno"><div class="giro">${foto}</div></figure>`,
    ...(escena.length ? [`<figure class="lam escena n${escena.length}" aria-label="${esc(p.nombre)} con ${esc(escena.join(', '))}"><i class="luz"></i>${escena.map((n, i) => `<div class="ing i${i}">${ver(n)}</div>`).join('')}<div class="frasco"></div></figure>`] : []),
    ...solas.map(n => `<figure class="lam sola">${ver(n)}<figcaption>${esc(n)}<small>${ns.find(x => x[2].includes(n))[0]}</small></figcaption></figure>`)];
  return `<div class="ficha2"><div class="carril-f"><div class="lams" tabindex="0" aria-label="Fotos de ${esc(p.nombre)}">${laminas.join('')}</div>${laminas.length > 1 ? flecha(-1, 'Foto anterior', 'izq') + flecha(1, 'Foto siguiente', 'der') + `<div class="pts-f" aria-hidden="true">${laminas.map((_, i) => `<i ${i ? '' : 'class="si"'}></i>`).join('')}</div>` : ''}</div>
  <div class="datos-f"><h2>${esc(p.nombre)}</h2><p class="sub">${esc([SECCIONES.find(s => s.id === p.seccion)?.nombre, p.genero].filter(Boolean).join(', '))}</p>${replica ? '<p class="nota">Réplica. No es un producto original de la marca que evoca.</p>' : ''}
  ${p.familia ? `<p class="familia">${esc(p.familia)}</p>` : ''}
  ${iguales.length > 1 ? `<div class="mls" role="group" aria-label="Tamaño">${iguales.map(q => `<button type="button" data-ml="${esc(q.id)}" aria-pressed="${q.id === p.id}">${q.ml} ml</button>`).join('')}</div>` : p.ml ? `<div class="mls"><b>${p.ml} ml</b></div>` : ''}
  <button class="btn compra" type="button"><span>Agregar al carrito</span><b>${gs(p.precio)}</b></button>
  <div class="pliegues">${p.descripcion ? pliegue('Descripción', `<p style="white-space:pre-line">${esc(p.descripcion)}</p>`, true) : ''}
  ${ns.length ? pliegue('Notas', `<p>Ingredientes que evoca el aroma.</p>${ns.map(([n, q, l]) => `<h3>${n} <small>${q}</small></h3><ul class="notas-f">${l.map(x => `<li><span>${ver(x)}</span>${esc(x)}</li>`).join('')}</ul>`).join('')}<p class="nota"><a href="img/notas/creditos.html" target="_blank" rel="noopener">Autores de las fotos de ingredientes</a></p>`, !p.descripcion) : ''}
  ${p.dura || p.siente || p.momento ? pliegue('Cuándo usarlo', `<dl>${[['Para sentirse', p.siente], ['Mejor momento', p.momento], ['Cuánto dura', p.dura]].filter(x => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`) : ''}
  ${pliegue('Envío y pago', `<p>Enviamos dentro de Paraguay. Pagás por transferencia y subís tu comprobante al hacer el pedido.</p>`)}</div></div></div>`;
}

// Da vida a la ficha. caras: la foto recortada; alCambiar(id): otro tamaño.
export function activarFicha(d, { caras, alCambiar }) {
  const l = $('.lams', d), ls = $$('.lam', l), ps = $$('.pts-f i', d); let en = 0;
  const ir = i => { en = (i + ls.length) % ls.length; l.scrollTo({ left: en * l.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(en * l.clientWidth - l.scrollLeft) > l.clientWidth * 1.5 ? 'instant' : 'smooth' }); };
  const marcar = () => { const i = Math.round(l.scrollLeft / (l.clientWidth || 1)); en = i; ps.forEach((x, j) => x.classList.toggle('si', i === j)); ls.forEach((x, j) => x.classList.toggle('aca', i === j)); };
  l.addEventListener('scroll', marcar, { passive: true }); marcar();
  $$('[data-ir]', d).forEach(b => { b.onclick = () => ir(en + +b.dataset.ir); });
  l.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); ir(en + k); } };
  $$('[data-ml]', d).forEach(b => { b.onclick = () => b.getAttribute('aria-pressed') === 'true' || alCambiar(b.dataset.ml); });
  const f = $('.frasco', d);
  if (f) caras.then(({ frente }) => { const [r, g, b] = frente.tono; f.closest('.escena').style.setProperty('--t', `${r},${g},${b}`); f.innerHTML = frente.corte ? `<img src="${frente.url}" alt="" draggable="false"><img class="refl" src="${frente.url}" alt="" draggable="false">` : ''; if (!frente.corte) f.closest('.lam').remove(); }).catch(() => f.closest('.lam').remove());
}
