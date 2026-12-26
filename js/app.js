import { crearMotor } from './datos.js';
import { estante, sinFoto, semilla, TONOS } from './dibujos.js';
import { abrirPago } from './pago.js';
import { pintarPanel, alVerTienda, verPedido } from './admin.js';
import { verSeguimiento, dejarDeSeguir } from './seguir.js';
import { estrellas, crearHistoria, vPedido, vPreguntas, vArmado, animarResto } from './portada.js';
import { $, $$, ANIMOS, SECCIONES, NIVELES, GENEROS, esc, gs, opciones, visible, buscar, packListo, resolver, suma, conDescuento, ventana, aviso, enlaceWa, telefono } from './util.js';

export const E = { t: null, motor: null, admin: false, carrito: [] };
const vista = Object.fromEntries(SECCIONES.map(s => [s.id, { genero: '', orden: '', todo: false, q: '', fav: false }]));
const leerCarrito = () => { try { return JSON.parse(localStorage.getItem('amora.carrito')) || []; } catch { return []; } };
E.carrito = leerCarrito();
export function guardarCarrito() {
  try { localStorage.setItem('amora.carrito', JSON.stringify(E.carrito)); } catch {}
  $('#cuenta').textContent = E.carrito.reduce((a, l) => a + l.cant, 0);
}

// ---------- fotos: se bajan recién cuando están por verse ----------
let escena = null;
const listas = new Map();
const mirar = new IntersectionObserver(es => es.forEach(async e => {
  if (!e.isIntersecting) return;
  mirar.unobserve(e.target);
  const el = e.target, id = el.dataset.foto;
  if (!listas.has(id)) listas.set(id, E.motor.foto(id).catch(() => { listas.delete(id); return null; }));
  const src = await listas.get(id);
  if (src?.startsWith('data:image/') && !$('.viva-f', el)) { const i = new Image(); i.alt = el.dataset.alt; i.src = src; el.replaceChildren(i); }
}), { rootMargin: '300px' });
export const cajaFoto = (p, tag = 'button', extra = '') => `<${tag} class="foto" ${tag === 'button' ? `type="button" aria-label="Ver ${esc(p.nombre)}"` : ''} ${extra} ${p.foto ? `data-foto="${esc(p.foto)}" data-alt="${esc(p.nombre)}"` : ''}>${sinFoto(p)}</${tag}>`;
export const activarFotos = (r = document) => $$('[data-foto]', r).forEach(e => mirar.observe(e));
// ---------- 3D de cada perfume ----------
const forma = p => { const n = semilla(p.nombre); return { forma: { originales: 'ancho', replicas: 'redondo', 'only-you': 'mini' }[p.seccion], color: TONOS[n % TONOS.length][1], tapa: n % 2 ? 0x43102f : 0xd3135e, arriba: p.nombre, abajo: p.ml ? p.ml + ' ml' : 'Amora' }; };
const hechas = new Map(); // recortes ya armados, para no repetir el trabajo
export async function caras(p, grande) { // la foto real recortada; sin foto, un frasco dibujado en 3D
  const V = await import('./viva.js'), m = E.motor, una = (id, sil) => { const k = id + sil; if (!hechas.has(k)) hechas.set(k, Promise.all([m.foto(id), sil && m.silueta(id)]).then(([f, s]) => f ? V.recorte(f, s) : null).catch(e => { hechas.delete(k); throw e; })); return hechas.get(k); };
  const a = grande ? p.hd || p.foto : p.foto, b = grande && !p.dorsoAuto && (p.atrasHd || p.atras), frente = a && await una(a, !!p.volumen);
  if (frente) return { frente, atras: b && await una(b, !!p.volumen) };
  const k = 'dibujo' + p.nombre + p.seccion + p.ml; if (!hechas.has(k)) hechas.set(k, import('./escena.js').then(M => V.recorte(M.retrato(forma(p)), 'alfa')));
  return { frente: await hechas.get(k) };
}
const armar = new IntersectionObserver(es => es.forEach(async e => {
  if (!e.isIntersecting) return; const el = e.target; armar.unobserve(el);
  try { const p = buscar(E.t, el.dataset.ver); if (!p) return; const c = await caras(p), V = await import('./viva.js'); if (el.isConnected) { V.montar(el, { ...c, nombre: p.nombre }); el.classList.add('viva'); } } catch (x) { console.warn('Sin animación:', x.message); }
}), { rootMargin: '300px' });
const animarTarjetas = r => $$('.prod .foto', r).forEach(el => armar.observe(el));

// ---------- vitrina ----------
const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function tarjetaPack(pk) {
  const ps = pk.productos.map(i => buscar(E.t, i)), total = suma(ps);
  return `<article class="pack ${pk.nivel}"><h3>${esc(pk.nombre)}</h3><p>${ps.map(p => esc(p.nombre)).join(', ')}</p>
  <span class="precio">${gs(pk.precio)}${total > pk.precio ? ` <s>${gs(total)}</s>` : ''}</span><button class="btn chico" type="button" data-pack="${esc(pk.id)}" aria-label="Agregar ${esc(pk.nombre)}">Agregar</button></article>`;
}
const fav = new Set((() => { try { return JSON.parse(localStorage.getItem('amora.fav')) || []; } catch { return []; } })());
const corazon = p => `<button class="fav" type="button" data-fav="${esc(p.id)}" aria-pressed="${fav.has(p.id)}" aria-label="Guardar ${esc(p.nombre)} en favoritos"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 20.500C5 15.300 3 12 3 8.800A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9 2.300c0 3.200-2 6.500-9 11.700z"/></svg></button>`;
const tarjeta = p => `<article class="prod">${cajaFoto(p, 'button', `data-ver="${esc(p.id)}"`)}${corazon(p)}<h3>${esc(p.nombre)}</h3><small>${esc([p.genero, p.ml && p.ml + ' ml'].filter(Boolean).join(', '))}</small><span class="precio">${gs(p.precio)}</span><button class="btn chico" type="button" data-prod="${esc(p.id)}" aria-label="Agregar ${esc(p.nombre)} al carrito">Agregar</button></article>`;
function grilla(s) {
  const v = vista[s.id], q = plano((actual() ? v.q : $('#buscar').value).trim());
  let ps = E.t.productos.filter(p => p.seccion === s.id && visible(p) && (!v.genero || p.genero === v.genero) && (!v.fav || fav.has(p.id)) && (!q || plano(p.nombre + ' ' + (p.descripcion || '')).includes(q)));
  if (v.orden) ps.sort((a, b) => v.orden === 'menor' ? a.precio - b.precio : b.precio - a.precio);
  const n = v.todo || q ? ps.length : 12;
  return (ps.length ? `<div class="grilla">${ps.slice(0, n).map(tarjeta).join('')}</div>`
    : `<p class="nada">${v.fav ? 'Todavía no guardaste favoritos en esta sección. Tocá el corazón de un perfume.' : q || v.genero ? 'No hay perfumes que coincidan en esta sección.' : 'Pronto vas a encontrar perfumes acá.'}</p>`)
    + (ps.length > n ? `<p class="mas"><button class="btn claro" type="button" data-todo="${s.id}">Ver los ${ps.length} perfumes</button></p>` : '');
}
function pintarVitrina() {
  if (!E.t) return;
  altoCab();
  const a = E.t.ajustes;
  $('#logo').textContent = $('#pie-nombre').textContent = document.title = a.nombre;
  $('#pie-links').innerHTML = (telefono(a.whatsapp) ? `<a href="${esc(enlaceWa(a.whatsapp, 'Hola, tengo una consulta.'))}" target="_blank" rel="noopener">Escribinos por WhatsApp</a>` : '')
    + (igValido(a.instagram) ? `<a href="https://www.instagram.com/${esc(a.instagram)}" target="_blank" rel="noopener">Instagram @${esc(a.instagram)}</a>` : '');
  $('#ig-portada').hidden = !igValido(a.instagram);
  $('#ig-portada').href = 'https://www.instagram.com/' + a.instagram; $('#ig-portada').textContent = 'Seguinos en Instagram @' + a.instagram;
  const sec = actual();
  $('#inicio').classList.toggle('mini', !!sec);
  $('#titulo').textContent = sec ? sec.nombre : 'Tu perfume, a cualquier punto del Paraguay';
  $('#bajada').textContent = sec ? sec.texto : 'Elegí uno, llevá un pack o armá el tuyo. Pagás por transferencia y recibís en tu casa o por transportadora.';
  escena?.enfocar(sec?.id ?? null);
  $$('header nav a').forEach(x => x.toggleAttribute('aria-current', x.hash.slice(1) === (sec?.id || (/^#seguimiento/.test(location.hash) ? 'seguimiento' : ''))));
  $('#inicio').style.background = sec ? FONDOS[SECCIONES.indexOf(sec) + 1] : '';
  $('#wa').hidden = !telefono(a.whatsapp); $('#wa').href = enlaceWa(a.whatsapp, 'Hola, tengo una consulta.');
  pintarHistoria(sec); $('#secciones').innerHTML = sec ? vSeccion(sec) : vInicio(); pintarMas();
  activarFotos($('#secciones')); animarTarjetas($('#secciones')); recorrido();
}
const altoCab = () => document.documentElement.style.setProperty('--cab', $('header').offsetHeight + 'px'); addEventListener('resize', altoCab);
// ---------- historia: los perfumes estrella se presentan al bajar ----------
let historia = null, firma = '';
function pintarHistoria(sec) {
  const ps = sec || sin3d0 ? [] : estrellas(E.t), f = ps.length > 1 ? JSON.stringify(ps) : '', caja = $('#historia'), dicho = $('.dicho');
  if (f !== firma) {
    if (historia) { $('#inicio').prepend(dicho); historia.destruir(); historia = null; } firma = f; caja.hidden = !f;
    if (f) import('./viva.js').then(V => { if (firma !== f) return; historia = crearHistoria(caja, ps, { caras, montar: V.montar, alAgregar: (p, d) => agregar({ tipo: 'producto', id: p.id }, d), alVer: p => verProducto(p.id) }); historia.intro.append(dicho); });
  }
  $('#inicio').hidden = !!f; $('#vitrina').classList.toggle('con-historia', !!f); buscando(); if (!f) pedir3d();
}
const buscando = () => $('#historia').classList.toggle('buscando', !!$('#buscar').value.trim());
// ---------- recorrido: al bajar por la portada, la cámara viaja de un frasco al otro ----------
const sin3d0 = matchMedia('(prefers-reduced-motion: reduce)').matches; let sin3d = sin3d0;
const FONDOS = ['#f6c3d2', '#f6c3d2', '#e7cde8', '#fad2b8'];
function recorrido() {
  const V = $('#vitrina'), on = !sin3d && !firma && !actual() && !!$('.puerta'); V.classList.toggle('viaje', on);
  if (!on) { V.style.removeProperty('--fondo'); return escena?.recorrer(null); }
  if (V.hidden) return;
  const cab = $('header').offsetHeight, e = $('#escena'), arriba = getComputedStyle(V).gridTemplateColumns.split(' ').length < 2 ? e.offsetHeight : 0; document.documentElement.style.setProperty('--cab', cab + 'px');
  const medio = cab + arriba + (innerHeight - cab - arriba) / 2, ps = $$('.puerta'), en = [0, ...ps.map(p => { const b = p.getBoundingClientRect(); return Math.max(1, b.top + b.height / 2 + scrollY - medio); })];
  let i = 0; while (i < en.length - 2 && scrollY > en[i + 1]) i++;
  const u = Math.max(0, Math.min(1, ((scrollY - en[i]) / (en[i + 1] - en[i]) - .18) / .64)), p = i + u, c = Math.round(p); // se detiene un rato en cada frasco
  V.style.setProperty('--fondo', FONDOS[c]); V.classList.toggle('andando', p > .15);
  ps.forEach((x, k) => x.classList.toggle('llego', c === k + 1)); escena?.recorrer(p);
}
let pedido = 0; const alBajar = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; recorrido(); }); };
addEventListener('scroll', alBajar, { passive: true }); addEventListener('resize', alBajar);
// ---------- debajo del recorrido: ayuda para elegir y últimos perfumes ----------
let animo = '';
function vAnimo() {
  const ps = E.t.productos.filter(p => visible(p) && p.siente), hay = ANIMOS.filter(a => ps.some(p => p.siente === a)); if (!hay.includes(animo)) animo = hay[0];
  return `<div class="guia-p"><h2>¿Cómo te querés sentir?</h2><div class="guia-o">${hay.map(a => `<button type="button" data-animo="${a}" aria-pressed="${a === animo}">${a}</button>`).join('')}</div><div class="guia-r abanico">${ps.filter(p => p.siente === animo).slice(0, 3).map(tarjeta).join('')}</div></div>`;
}
let guia = { quien: '', tipo: '', monto: '' };
function vGuia() {
  const ps = E.t.productos.filter(visible), pasa = p => (!guia.quien || p.genero === guia.quien || p.genero === 'Unisex') && (!guia.tipo || p.seccion === guia.tipo);
  const quedan = ps.filter(pasa).sort((a, b) => a.precio - b.precio), corte = f => quedan[Math.min(quedan.length - 1, Math.floor(quedan.length * f))]?.precio || 0, m1 = corte(1 / 3), m2 = corte(2 / 3);
  const paso = !guia.quien ? ['quien', '¿Para quién es?', [['Mujer', 'Para ella'], ['Hombre', 'Para él'], ['Unisex', 'Unisex']]] : !guia.tipo ? ['tipo', '¿Qué estás buscando?', SECCIONES.filter(s => ps.some(p => p.seccion === s.id && (p.genero === guia.quien || p.genero === 'Unisex'))).map(s => [s.id, s.nombre])] : !guia.monto && quedan.length > 3 && m1 < m2 ? ['monto', '¿Cuánto querés gastar?', [['1', 'Hasta ' + gs(m1)], ['2', `Hasta ${gs(m2)}`], ['3', 'Lo mejor, sin límite']]] : null;
  const atras = guia.quien ? '<button class="enlace" type="button" data-guia="otra">Empezar de nuevo</button>' : '';
  if (paso) return `<div class="guia-p"><h2>${paso[1]}</h2><div class="guia-o">${paso[2].map(([v, t]) => `<button type="button" data-guia="${paso[0]}" data-v="${esc(v)}">${esc(t)}</button>`).join('') || '<p>Todavía no hay perfumes para esa opción.</p>'}</div>${atras}</div>`;
  const tope = guia.monto === '1' ? m1 : guia.monto === '2' ? m2 : Infinity, van = quedan.filter(p => p.precio <= tope).reverse().slice(0, 3);
  return `<div class="guia-p"><h2>${van.length ? 'Te recomendamos' : 'No encontramos uno así'}</h2>${van.length ? `<div class="guia-r">${van.map(tarjeta).join('')}</div>` : ''}${atras}</div>`;
}
function pintarMas() {
  const c = $('#mas'), ps = E.t.productos.filter(visible); c.hidden = !!actual() || !ps.length || !!$('#buscar').value.trim(); if (c.hidden) { c.innerHTML = ''; return; }
  const pk = NIVELES.toReversed().flatMap(n => E.t.packs.filter(p => p.nivel === n.id && packListo(E.t, p) && p.productos.length > 1 && p.productos.every(i => buscar(E.t, i).foto)))[0], enPack = pk ? pk.productos.slice(0, 5).map(i => buscar(E.t, i)) : [], conAnimo = ps.filter(p => p.siente).length > 2;
  c.innerHTML = `<section class="guia" id="guia" aria-live="polite">${conAnimo ? vAnimo() : vGuia()}</section><section class="nuevos"><h2>Recién llegados</h2><div class="tira" tabindex="0" role="region" aria-label="Recién llegados">${ps.slice(0, 10).map(tarjeta).join('')}</div></section>${pk ? vArmado(pk, enPack, suma(enPack)) : ''}${vPedido()}${vPreguntas()}`;
  activarFotos(c); animarTarjetas(c); animarResto(c, enPack, caras);
}
const igValido = u => /^[\w.]+$/.test(u);
// Cada sección es un panel propio, elegido por la dirección (#originales, #replicas, #only-you).
const actual = () => SECCIONES.find(s => '#' + s.id === location.hash);
function vInicio() {
  if ($('#buscar').value.trim()) return SECCIONES.map(s => `<section class="sec"><h2>${s.nombre}</h2><div data-grilla="${s.id}" style="margin-top:18px">${grilla(s)}</div></section>`).join('');
  return `<div class="puertas">${SECCIONES.map(s => {
    const ps = E.t.productos.filter(p => p.seccion === s.id && visible(p));
    return `<a class="puerta" href="#${s.id}"><h2>${s.nombre}</h2><p>${s.texto}</p><b>${ps.length ? `Desde ${gs(Math.min(...ps.map(p => p.precio)))}` : 'Muy pronto'}</b><span class="btn">Ver ${s.nombre}</span></a>`;
  }).join('')}</div>`;
}
function vSeccion(s) {
  const v = vista[s.id], c = E.t.perso[s.id], hay = E.t.productos.filter(p => p.seccion === s.id && visible(p)).length;
  const packs = NIVELES.flatMap(n => E.t.packs.filter(p => p.seccion === s.id && p.nivel === n.id && packListo(E.t, p)));
  return `<section class="sec"><div class="packs">${packs.map(tarjetaPack).join('')}${c.activo && hay >= c.min ? `<article class="pack perso"><h3>Armá tu pack</h3><p>${c.min === c.max ? c.min : `De ${c.min} a ${c.max}`} perfumes${c.descuento ? ` con ${c.descuento}% menos` : ''}</p><button class="btn chico" type="button" data-perso="${s.id}">Elegir</button></article>` : ''}</div>
    <div class="filtros"><input type="search" id="q-${s.id}" data-q="${s.id}" placeholder="Buscar en ${s.nombre}" aria-label="Buscar en ${s.nombre}" value="${esc(v.q)}">${['', ...GENEROS].map(g => `<button type="button" data-sec="${s.id}" data-genero="${g}" aria-pressed="${v.genero === g}">${g || 'Todos'}</button>`).join('')}<button type="button" class="f-fav" data-favs="${s.id}" aria-pressed="${v.fav}">Favoritos</button>
    <select data-orden="${s.id}" id="orden-${s.id}" aria-label="Ordenar ${s.nombre}">${opciones([['', 'Orden de la tienda'], ['menor', 'Menor precio'], ['mayor', 'Mayor precio']], v.orden)}</select></div>
    <div data-grilla="${s.id}">${grilla(s)}</div></section>`;
}
function repintar(id) { const c = $(`[data-grilla="${id}"]`); if (c) { c.innerHTML = grilla(SECCIONES.find(s => s.id === id)); activarFotos(c); animarTarjetas(c); } }

function agregar(l, desde) {
  const k = x => x.tipo + x.id + (x.ids || []).join();
  const y = E.carrito.find(x => k(x) === k(l));
  if (y) y.cant = Math.min(99, y.cant + 1); else if (E.carrito.length >= 60) return aviso('El carrito está lleno.'); else E.carrito.push({ ...l, cant: 1 });
  guardarCarrito(); aviso('Agregado al carrito'); if (desde) import('./viva.js').then(V => V.volar(desde, $('#btn-carrito')));
  const b = $('#btn-carrito'); b.classList.remove('salta'); void b.offsetWidth; b.classList.add('salta');
}
function verProducto(id) {
  const p = buscar(E.t, id); if (!p) return;
  const d = ventana(`<div class="ficha"><div class="giro">${cajaFoto(p, 'div')}</div><div><h2>${esc(p.nombre)}</h2><p>${esc([SECCIONES.find(s => s.id === p.seccion).nombre, p.genero, p.ml && p.ml + ' ml'].filter(Boolean).join(', '))}</p>${p.seccion !== 'originales' ? '<p class="nota">Réplica. No es un producto original de la marca que evoca.</p>' : ''}<p style="margin:12px 0;white-space:pre-line">${esc(p.descripcion)}</p><p class="precio" style="margin-bottom:14px">${gs(p.precio)}</p><button class="btn compra" type="button">Agregar al carrito</button></div></div>`, 'ancha');
  activarFotos(d); girar(d, $('.giro', d), p); $('.ficha .compra', d).onclick = async () => { const i = $('.cara.del>img', d), a = i && { src: i.src, r: i.getBoundingClientRect() }; d.close(); agregar({ tipo: 'producto', id }, a); };
}
// Muestra el perfume en grande dentro de una ventana. Devuelve cómo cerrarlo, o null si no se pudo.
export async function girar(d, caja, p, hecho) {
  try {
    const V = await import('./viva.js'), c = hecho || await caras(p, true); if (!d.open) return null;
    const v = V.montar(caja, { ...c, nombre: p?.nombre || 'Perfume', grande: true }), barra = document.createElement('div'); caja.classList.add('lista3d'); barra.className = 'mandos';
    barra.innerHTML = `${c.atras ? '<button type="button" data-g aria-pressed="false">Ver atrás</button>' : ''}${c.frente.corte ? '<button type="button" data-r>Rociar</button>' : ''}<button type="button" aria-label="Alejar" data-z=".6">−</button><button type="button" aria-label="Acercar" data-z="1.6">+</button>`; caja.append(barra);
    barra.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.z) v.acercar(+b.dataset.z); else if ('r' in b.dataset) v.rociar(); else { const x = v.girar(); b.setAttribute('aria-pressed', x); b.textContent = x ? 'Ver adelante' : 'Ver atrás'; } };
    const fin = () => { v.destruir(); barra.remove(); caja.classList.remove('lista3d'); d.removeEventListener('close', fin); }; d.addEventListener('close', fin); return fin;
  } catch (e) { console.warn('Sin animación:', e.message); return null; }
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
  const cod = !si && location.hash.match(/^#seguimiento(?:-(\w+))?$/), antes = $('#seguir').hidden; $('#panel').hidden = !si; $('#seguir').hidden = !cod; $('#vitrina').hidden = si || !!cod; document.body.classList.toggle('en-panel', si);
  if (cod && E.motor && E.t) verSeguimiento(cod[1]); else if (!cod && !antes) dejarDeSeguir();
  $('#btn-admin').textContent = si ? 'Ver la tienda' : E.admin ? 'Panel' : 'Administrador';
  if (si) { pintarPanel(); scrollTo(0, 0); }
}
$('#btn-admin').onclick = async () => {
  if (!$('#panel').hidden) return mostrarPanel(false);
  if (!E.motor || !E.t) return;
  try { if (!E.admin) await E.motor.entrar(); E.admin = true; mostrarPanel(true); abrirEnlace(); }
  catch (e) { if (!/popup-closed|cancelled-popup/.test(e.code || '')) aviso(e.code ? 'No se pudo ingresar. Revisá la conexión y que el navegador permita ventanas emergentes.' : e.message); }
};
$('#btn-carrito').onclick = verCarrito;
$$('header nav a, #logo').forEach(a => a.addEventListener('click', () => { if (a.hash === location.hash || !location.hash && a.id === 'logo') mostrarPanel(false); }));
const alTocar = e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (d.prod) { const i = e.target.closest('.prod')?.querySelector('.cara.del>img'); agregar({ tipo: 'producto', id: d.prod }, i && { src: i.src, r: i.getBoundingClientRect() }); }
  else if (d.pack) agregar({ tipo: 'pack', id: d.pack });
  else if (d.perso) armarPack(d.perso);
  else if (d.ver) verProducto(d.ver);
  else if (d.todo) { vista[d.todo].todo = true; repintar(d.todo); }
  else if (d.fav) { const si = !fav.has(d.fav); si ? fav.add(d.fav) : fav.delete(d.fav); try { localStorage.setItem('amora.fav', JSON.stringify([...fav])); } catch {} $$('[data-fav]').forEach(x => { if (x.dataset.fav === d.fav) x.setAttribute('aria-pressed', si); }); if (si) { b.classList.remove('late'); void b.offsetWidth; b.classList.add('late'); } }
  else if (d.favs) { vista[d.favs].fav = !vista[d.favs].fav; b.setAttribute('aria-pressed', vista[d.favs].fav); repintar(d.favs); }
  else if (d.animo) { animo = d.animo; const g = $('#guia'); g.innerHTML = vAnimo(); activarFotos(g); animarTarjetas(g); $(`[data-animo="${animo}"]`, g).focus({ preventScroll: true }); }
  else if (d.guia) { if (d.guia === 'otra') guia = { quien: '', tipo: '', monto: '' }; else guia[d.guia] = d.v; const g = $('#guia'); g.innerHTML = vGuia(); activarFotos(g); animarTarjetas(g); $('button', g)?.focus({ preventScroll: true }); }
  else if ('genero' in d) { vista[d.sec].genero = d.genero; $$(`[data-sec="${d.sec}"]`).forEach(x => x.setAttribute('aria-pressed', x === b)); repintar(d.sec); }
};
$('#secciones').addEventListener('click', alTocar); $('#mas').addEventListener('click', alTocar);
$('#secciones').addEventListener('change', e => { const s = e.target.dataset.orden; if (s) { vista[s].orden = e.target.value; repintar(s); } });
$('#secciones').addEventListener('input', e => { const q = e.target.dataset.q; if (q) { vista[q].q = e.target.value; repintar(q); } });
$('#buscar').addEventListener('input', () => { if (E.t) { buscando(); $('#secciones').innerHTML = vInicio(); pintarMas(); activarFotos($('#secciones')); animarTarjetas($('#secciones')); recorrido(); } });
$('#buscar').addEventListener('keydown', e => { if (e.key === 'Enter') $('#secciones').scrollIntoView(); });
// Enlace que llega en el mensaje de WhatsApp: abre ese pedido, solo para el administrador.
function abrirEnlace() {
  const id = location.hash.match(/^#pedido-(\w+)$/)?.[1];
  if (!id) return;
  if (E.admin && E.t) { history.replaceState(null, '', location.pathname); mostrarPanel(true); verPedido(id); }
  else aviso('Tocá “Administrador” e ingresá para ver el pedido.');
}
// tocar un enlace de seguimiento que ya está en la dirección no dispara hashchange
addEventListener('click', e => { const a = e.target.closest?.('a[href^="#seguimiento"]'); if (a && a.hash === location.hash && $('#seguir').hidden) { mostrarPanel(false); pintarVitrina(); scrollTo({ top: 0, behavior: 'instant' }); } });
addEventListener('hashchange', () => { if (/^#pedido-/.test(location.hash)) return abrirEnlace(); mostrarPanel(false); pintarVitrina(); scrollTo({ top: 0, behavior: 'instant' }); });
addEventListener('storage', e => { if (e.key === 'amora.carrito') { E.carrito = leerCarrito(); guardarCarrito(); } });

$('#estante').innerHTML = estante();
let pedido3d = false, listo3d = false; const pedir3d = () => { if (pedido3d || !listo3d || $('#inicio').hidden) return; pedido3d = true; iniciar3d(); }; // el 3D dibujado se carga solo donde se usa
async function iniciar3d() {
  try {
    const { crear } = await import('./escena.js'); await document.fonts?.load('600 40px "Bodoni Moda"').catch(() => {});
    const links = $$('#rotulos a');
    escena = crear($('#escena'), {
      frascos: [{ id: 'originales', forma: 'ancho', color: 0xb02560, tapa: 0x43102f, arriba: 'Amora', abajo: 'Originales', x: -1.65, pedestal: .3 }, { id: 'replicas', forma: 'redondo', color: 0x6b1d6a, tapa: 0xd3135e, arriba: 'Amora', abajo: 'Réplicas', x: .3, pedestal: .5 }, { id: 'only-you', forma: 'mini', color: 0xc9642f, tapa: 0x43102f, arriba: 'Only You', abajo: 'Mini', x: 1.75, pedestal: .8 }],
      alTocar: id => { if (!actual()) setTimeout(() => { if (!actual()) location.hash = id; }, 550); },
      alMover: ps => ps.forEach((p, i) => { links[i].style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,0)`; }),
    });
    escena.enfocar(actual()?.id ?? null);
    $('#estante').hidden = true; $('#rotulos').hidden = $('#pista').hidden = false; $('#inicio').classList.add('con3d'); recorrido();
  } catch (e) { console.warn('Sin 3D:', e.message); sin3d = true; recorrido(); }
}
// Las tarjetas se inclinan siguiendo el mouse.
if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
  let ult = null; const soltar = () => { ult?.style.removeProperty('--rx'); ult?.style.removeProperty('--ry'); ult = null; };
  document.addEventListener('pointermove', e => {
    const c = e.target.closest?.('.pack, #vitrina:not(.viaje) .puerta'); if (c !== ult) soltar(); if (!c) return; ult = c;
    const b = c.getBoundingClientRect(), f = 8;
    c.style.setProperty('--ry', ((e.clientX - b.left) / b.width - .5) * f + 'deg'); c.style.setProperty('--rx', (.5 - (e.clientY - b.top) / b.height) * f + 'deg');
  });
  document.addEventListener('pointerleave', soltar);
}
guardarCarrito();
const falla = () => { if (!E.t) $('#secciones').innerHTML = '<p class="cargando">No pudimos cargar los perfumes. Revisá tu conexión y volvé a abrir la página.</p>'; };
try {
  E.motor = await crearMotor();
  $('#demo').hidden = !E.motor.demo;
  await E.motor.iniciar(
    t => { const primera = !E.t; E.t = t; if (primera && /^#seguimiento/.test(location.hash)) mostrarPanel(false); pintarVitrina(); alVerTienda(); if (primera && E.admin) abrirEnlace(); },
    a => { E.admin = a; if (!a && !$('#panel').hidden) mostrarPanel(false); if (!a) $('#btn-admin').textContent = 'Administrador'; else $('#btn-admin').textContent = $('#panel').hidden ? 'Panel' : 'Ver la tienda'; if (E.t || !a) abrirEnlace(); },
    falla);
} catch (e) { console.error(e); falla(); }
listo3d = true; pedir3d(); // al final: la tienda ya se puede usar mientras carga el 3D
