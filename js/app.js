import { crearMotor } from './datos.js';
import { estante, sinFoto } from './dibujos.js';
import { abrirPago } from './pago.js';
import { pintarPanel, alVerTienda } from './admin.js';
import { $, $$, SECCIONES, NIVELES, GENEROS, esc, gs, opciones, visible, buscar, packListo, resolver, suma, conDescuento, ventana, aviso, enlaceWa, telefono } from './util.js';

export const E = { t: null, motor: null, admin: false, carrito: [] };
const vista = Object.fromEntries(SECCIONES.map(s => [s.id, { genero: '', orden: '', todo: false }]));
const leerCarrito = () => { try { return JSON.parse(localStorage.getItem('amora.carrito')) || []; } catch { return []; } };
E.carrito = leerCarrito();
export function guardarCarrito() {
  try { localStorage.setItem('amora.carrito', JSON.stringify(E.carrito)); } catch {}
  $('#cuenta').textContent = E.carrito.reduce((a, l) => a + l.cant, 0);
}

// ---------- fotos: se bajan recién cuando están por verse ----------
const listas = new Map();
const mirar = new IntersectionObserver(es => es.forEach(async e => {
  if (!e.isIntersecting) return;
  mirar.unobserve(e.target);
  const el = e.target, id = el.dataset.foto;
  if (!listas.has(id)) listas.set(id, E.motor.foto(id).catch(() => { listas.delete(id); return null; }));
  const src = await listas.get(id);
  if (src?.startsWith('data:image/')) { const i = new Image(); i.alt = el.dataset.alt; i.src = src; el.replaceChildren(i); }
}), { rootMargin: '300px' });
export const cajaFoto = (p, tag = 'button', extra = '') => `<${tag} class="foto" ${tag === 'button' ? `type="button" aria-label="Ver ${esc(p.nombre)}"` : ''} ${extra} ${p.foto ? `data-foto="${esc(p.foto)}" data-alt="${esc(p.nombre)}"` : ''}>${sinFoto(p)}</${tag}>`;
export const activarFotos = (r = document) => $$('[data-foto]', r).forEach(e => mirar.observe(e));

// ---------- vitrina ----------
const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function tarjetaPack(pk) {
  const ps = pk.productos.map(i => buscar(E.t, i)), total = suma(ps);
  return `<article class="pack ${pk.nivel}"><h3>${esc(pk.nombre)}</h3><ul>${ps.map(p => `<li>${esc(p.nombre)}</li>`).join('')}</ul>
  <p class="precio">${total > pk.precio ? `<s>Por separado ${gs(total)}</s>` : ''}${gs(pk.precio)}</p><button class="btn" type="button" data-pack="${esc(pk.id)}">Agregar pack</button></article>`;
}
function grilla(s) {
  const v = vista[s.id], q = plano($('#buscar').value.trim());
  let ps = E.t.productos.filter(p => p.seccion === s.id && visible(p) && (!v.genero || p.genero === v.genero) && (!q || plano(p.nombre + ' ' + (p.descripcion || '')).includes(q)));
  if (v.orden) ps.sort((a, b) => v.orden === 'menor' ? a.precio - b.precio : b.precio - a.precio);
  const n = v.todo || q ? ps.length : 12;
  return (ps.length ? `<div class="grilla">${ps.slice(0, n).map(p => `<article class="prod">${cajaFoto(p, 'button', `data-ver="${esc(p.id)}"`)}<h3>${esc(p.nombre)}</h3><small>${esc([p.genero, p.ml && p.ml + ' ml'].filter(Boolean).join(', '))}</small><span class="precio">${gs(p.precio)}</span><button class="btn chico" type="button" data-prod="${esc(p.id)}" aria-label="Agregar ${esc(p.nombre)} al carrito">Agregar</button></article>`).join('')}</div>`
    : `<p class="nada">${q || v.genero ? 'No hay perfumes que coincidan en esta sección.' : 'Pronto vas a encontrar perfumes acá.'}</p>`)
    + (ps.length > n ? `<p class="mas"><button class="btn claro" type="button" data-todo="${s.id}">Ver los ${ps.length} perfumes</button></p>` : '');
}
function pintarVitrina() {
  if (!E.t) return;
  const a = E.t.ajustes;
  $('#logo').textContent = $('#pie-nombre').textContent = document.title = a.nombre;
  $('#pie-links').innerHTML = (telefono(a.whatsapp) ? `<a href="${esc(enlaceWa(a.whatsapp, 'Hola, tengo una consulta.'))}" target="_blank" rel="noopener">Escribinos por WhatsApp</a>` : '')
    + (/^[\w.]+$/.test(a.instagram) ? `<a href="https://www.instagram.com/${esc(a.instagram)}" target="_blank" rel="noopener">Instagram @${esc(a.instagram)}</a>` : '');
  $('#secciones').innerHTML = SECCIONES.map(s => {
    const v = vista[s.id], c = E.t.perso[s.id], hay = E.t.productos.filter(p => p.seccion === s.id && visible(p)).length;
    const packs = NIVELES.flatMap(n => E.t.packs.filter(p => p.seccion === s.id && p.nivel === n.id && packListo(E.t, p)));
    return `<section class="sec" id="${s.id}"><div class="cab"><h2>${s.nombre}</h2><p>${s.texto}</p></div>
    <div class="packs">${packs.map(tarjetaPack).join('')}${c.activo && hay >= c.min ? `<article class="pack perso"><h3>Armá tu pack</h3><p>Elegí ${c.min === c.max ? c.min : `de ${c.min} a ${c.max}`} perfumes de esta sección${c.descuento ? ` y llevalos con ${c.descuento}% de descuento` : ''}.</p><button class="btn" type="button" data-perso="${s.id}">Elegir perfumes</button></article>` : ''}</div>
    <div class="filtros">${['', ...GENEROS].map(g => `<button type="button" data-sec="${s.id}" data-genero="${g}" aria-pressed="${v.genero === g}">${g || 'Todos'}</button>`).join('')}
    <select data-orden="${s.id}" id="orden-${s.id}" aria-label="Ordenar ${s.nombre}">${opciones([['', 'Orden de la tienda'], ['menor', 'Menor precio'], ['mayor', 'Mayor precio']], v.orden)}</select></div>
    <div data-grilla="${s.id}">${grilla(s)}</div></section>`;
  }).join('');
  activarFotos($('#secciones'));
}
function repintar(id) { const c = $(`[data-grilla="${id}"]`); if (c) { c.innerHTML = grilla(SECCIONES.find(s => s.id === id)); activarFotos(c); } }

function agregar(l) {
  const k = x => x.tipo + x.id + (x.ids || []).join();
  const y = E.carrito.find(x => k(x) === k(l));
  if (y) y.cant = Math.min(99, y.cant + 1); else if (E.carrito.length >= 60) return aviso('El carrito está lleno.'); else E.carrito.push({ ...l, cant: 1 });
  guardarCarrito(); aviso('Agregado al carrito');
}
function verProducto(id) {
  const p = buscar(E.t, id); if (!p) return;
  const d = ventana(`<div class="ficha">${cajaFoto(p, 'div')}<div><h2>${esc(p.nombre)}</h2><p>${esc([SECCIONES.find(s => s.id === p.seccion).nombre, p.genero, p.ml && p.ml + ' ml'].filter(Boolean).join(', '))}</p>${p.seccion !== 'originales' ? '<p class="nota">Réplica. No es un producto original de la marca que evoca.</p>' : ''}<p style="margin:12px 0;white-space:pre-line">${esc(p.descripcion)}</p><p class="precio" style="margin-bottom:14px">${gs(p.precio)}</p><button class="btn" type="button">Agregar al carrito</button></div></div>`, 'ancha');
  activarFotos(d); $('.btn', d).onclick = () => { d.close(); agregar({ tipo: 'producto', id }); };
}
function armarPack(sec) {
  const c = E.t.perso[sec], ps = E.t.productos.filter(p => p.seccion === sec && visible(p));
  const d = ventana(`<h2>Armá tu pack</h2><p class="nota">Elegí ${c.min === c.max ? c.min : `entre ${c.min} y ${c.max}`} perfumes.</p><div class="lista">${ps.map(p => `<label><input type="checkbox" value="${esc(p.id)}"><b>${esc(p.nombre)}</b><small>${gs(p.precio)}</small></label>`).join('')}</div><div class="pegado"><div id="cuenta-pack"></div><button class="btn" type="button" id="ok-pack" disabled>Agregar pack</button></div>`, 'ancha');
  const ver = () => {
    const el = $$('input:checked', d).map(i => buscar(E.t, i.value)).filter(Boolean), n = el.length, total = suma(el);
    $$('input:not(:checked)', d).forEach(i => { i.disabled = n >= c.max; });
    $('#ok-pack', d).disabled = n < c.min;
    $('#cuenta-pack', d).innerHTML = n < c.min ? `Elegiste ${n}. ${c.min - n === 1 ? 'Falta 1.' : `Faltan ${c.min - n}.`}` : `${n} perfumes: <s>${gs(total)}</s> <span class="precio">${gs(conDescuento(total, c.descuento))}</span>`;
    return el;
  };
  d.addEventListener('change', ver); ver();
  $('#ok-pack', d).onclick = () => { const ids = ver().map(p => p.id).sort(); d.close(); agregar({ tipo: 'perso', id: sec, ids }); };
}

// ---------- carrito ----------
export function lineas() { return E.carrito.map(l => ({ l, r: resolver(E.t, l) })); }
function verCarrito() {
  if (!E.t) return;
  const d = ventana('<h2>Tu carrito</h2><div id="car"></div>');
  const pintar = () => {
    const ls = lineas(), ok = ls.filter(x => x.r), total = ok.reduce((a, x) => a + x.r.precio * x.l.cant, 0);
    $('#car', d).innerHTML = !ls.length ? '<p>Todavía no agregaste perfumes.</p>' : ls.map(({ l, r }, i) => r
      ? `<div class="linea-c"><div><h3 style="margin:0">${esc(r.nombre)}</h3><small>${esc(r.detalle)}</small></div><span class="precio">${gs(r.precio * l.cant)}</span><div class="cant"><button type="button" data-i="${i}" data-m="-1" aria-label="Quitar uno">&minus;</button><b>${l.cant}</b><button type="button" data-i="${i}" data-m="1" aria-label="Agregar uno">+</button></div><button class="enlace" type="button" data-i="${i}" data-m="0">Quitar</button></div>`
      : `<div class="linea-c"><p>Este artículo ya no está disponible.</p><button class="enlace" type="button" data-i="${i}" data-m="0">Quitar</button></div>`).join('')
      + `<p class="total fin"><span>Total</span><span>${gs(total)}</span></p><button class="btn ancho" type="button" id="ir-pago" ${ok.length && ok.length === ls.length ? '' : 'disabled'}>Continuar con el pago</button>${ok.length < ls.length ? '<p class="nota">Quitá los artículos no disponibles para continuar.</p>' : ''}`;
  };
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) {
      const l = E.carrito[b.dataset.i], m = +b.dataset.m;
      if (!m || l.cant + m < 1) E.carrito.splice(b.dataset.i, 1); else l.cant = Math.min(99, l.cant + m);
      guardarCarrito(); pintar();
    } else if (b.id === 'ir-pago') { d.close(); abrirPago(); }
  });
  pintar();
}

// ---------- panel ----------
export function mostrarPanel(si) {
  $('#panel').hidden = !si; $('#vitrina').hidden = si;
  $('#btn-admin').textContent = si ? 'Ver la tienda' : E.admin ? 'Panel' : 'Administrador';
  if (si) { pintarPanel(); scrollTo(0, 0); }
}
$('#btn-admin').onclick = async () => {
  if (!$('#panel').hidden) return mostrarPanel(false);
  if (!E.motor || !E.t) return;
  try { if (!E.admin) await E.motor.entrar(); E.admin = true; mostrarPanel(true); }
  catch (e) { if (!/popup-closed|cancelled-popup/.test(e.code || '')) aviso(e.code ? 'No se pudo ingresar. Revisá la conexión y que el navegador permita ventanas emergentes.' : e.message); }
};
$('#btn-carrito').onclick = verCarrito;
$$('header nav a, #logo').forEach(a => a.addEventListener('click', () => mostrarPanel(false)));
$('#secciones').addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (d.prod) agregar({ tipo: 'producto', id: d.prod });
  else if (d.pack) agregar({ tipo: 'pack', id: d.pack });
  else if (d.perso) armarPack(d.perso);
  else if (d.ver) verProducto(d.ver);
  else if (d.todo) { vista[d.todo].todo = true; repintar(d.todo); }
  else if ('genero' in d) { vista[d.sec].genero = d.genero; $$(`[data-sec="${d.sec}"]`).forEach(x => x.setAttribute('aria-pressed', x === b)); repintar(d.sec); }
});
$('#secciones').addEventListener('change', e => { const s = e.target.dataset.orden; if (s) { vista[s].orden = e.target.value; repintar(s); } });
$('#buscar').addEventListener('input', () => E.t && SECCIONES.forEach(s => repintar(s.id)));
$('#buscar').addEventListener('keydown', e => { if (e.key === 'Enter') $$('.sec').find(s => $('.prod', s))?.querySelector('.filtros').scrollIntoView(); });
addEventListener('storage', e => { if (e.key === 'amora.carrito') { E.carrito = leerCarrito(); guardarCarrito(); } });

$('#estante').innerHTML = estante();
guardarCarrito();
const falla = () => { if (!E.t) $('#secciones').innerHTML = '<p class="cargando">No pudimos cargar los perfumes. Revisá tu conexión y volvé a abrir la página.</p>'; };
try {
  E.motor = await crearMotor();
  $('#demo').hidden = !E.motor.demo;
  await E.motor.iniciar(
    t => { E.t = t; pintarVitrina(); alVerTienda(); },
    a => { E.admin = a; if (!a) mostrarPanel(false); else $('#btn-admin').textContent = $('#panel').hidden ? 'Panel' : 'Ver la tienda'; },
    falla);
} catch (e) { console.error(e); falla(); }
