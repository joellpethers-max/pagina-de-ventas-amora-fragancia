import { E, cajaFoto, activarFotos, girar } from './app.js';
import { $, $$, SECCIONES, NIVELES, GENEROS, ESTADOS, esc, gs, entero, nuevoId, opciones, visible, buscar, packListo, sugerirPack, suma, conDescuento, resolver, nombreSeccion, ventana, confirmar, aviso, achicar, enlaceWa, enlaceMapa, telefono, telefonoValido } from './util.js';

let tab = 'pedidos', pedidos = null, cortar = null, filtro = { sec: '', q: '' };
const panel = $('#panel'), secs = SECCIONES.map(s => [s.id, s.nombre]);
const guardar = async (fn, ok = 'Guardado') => {
  try { await E.motor.cambiar(fn); aviso(ok); return true; } catch (e) { console.error(e); aviso(E.motor.demo ? e.message : 'No se pudo guardar. Revisá tu conexión.'); return false; }
};
export function alVerTienda() { if (E.admin && !panel.hidden && tab !== 'ajustes') cuerpo(); }

export function pintarPanel() {
  panel.innerHTML = `<div class="fila" style="justify-content:space-between"><h2>Panel</h2><button class="enlace" type="button" data-salir>Cerrar sesión</button></div><div class="tabs" role="tablist"></div><div id="cuerpo"></div>`;
  tabs(); cuerpo();
  if (!cortar) cortar = E.motor.verPedidos(ps => { pedidos = ps; if (!panel.hidden) { tabs(); if (tab === 'pedidos') cuerpo(); } }, e => { console.error(e); aviso('No se pudieron leer los pedidos.'); });
}
function tabs() {
  const n = pedidos?.filter(p => p.estado === 'nuevo').length;
  $('.tabs', panel).innerHTML = [['pedidos', 'Pedidos' + (n ? ` (${n} ${n === 1 ? 'nuevo' : 'nuevos'})` : '')], ['productos', 'Perfumes'], ['packs', 'Packs'], ['ajustes', 'Pagos y envíos']].map(([k, t]) => `<button role="tab" type="button" data-tab="${k}" aria-selected="${tab === k}">${t}</button>`).join('');
}
const cuerpo = () => { const c = $('#cuerpo'); c.innerHTML = { pedidos: vPedidos, productos: vProductos, packs: vPacks, ajustes: vAjustes }[tab](); if (tab === 'productos') pintarLista(); };

// ---------- pedidos ----------
function vPedidos() {
  if (!pedidos) return '<p>Cargando pedidos…</p>';
  if (!pedidos.length) return '<p class="nada">Todavía no hay pedidos. Cuando alguien compre, aparece acá al instante.</p>';
  return pedidos.map(p => {
    const items = Array.isArray(p.items) ? p.items : [];
    // El pedido lo arma el navegador del cliente: se vuelve a calcular con los precios de la tienda.
    const real = items.reduce((s, i) => { const r = resolver(E.t, i); return r && Number.isInteger(i.cant) && i.cant > 0 ? s + r.precio * i.cant : NaN; }, 0) + (p.entrega === 'ubicacion' ? E.t.ajustes.envio || 0 : 0);
    return `<article class="ped ${p.estado === 'nuevo' ? 'nuevo' : ''}"><div class="top"><h3>${esc(p.codigo)}: ${esc(p.nombre)} ${esc(p.apellido)}<br><small style="font-weight:400">${new Date(p.fecha).toLocaleString('es-PY', { dateStyle: 'medium', timeStyle: 'short' })}</small></h3><span class="precio">${gs(p.total)}</span>
    <select data-estado="${esc(p.id)}" aria-label="Estado del pedido ${esc(p.codigo)}">${opciones(ESTADOS.map(e => [e, e[0].toUpperCase() + e.slice(1)]), p.estado)}</select></div>
    ${real === p.total ? '' : `<p class="alerta">${Number.isNaN(real) ? 'Algún artículo cambió o ya no está en la tienda. Revisá el precio antes de aceptar.' : `Con los precios actuales el total sería ${gs(real)}. Revisalo antes de aceptar.`}</p>`}
    <div>${items.map(i => `<p>${esc(i.cant)} x ${esc(i.nombre)} <small>${esc(i.detalle)}</small></p>`).join('')}${p.entrega === 'ubicacion' ? `<p>Envío: ${p.envio == null ? 'a coordinar' : gs(p.envio)}</p>` : ''}</div>
    <div><p>${p.entrega === 'ubicacion' ? `Entrega en su ubicación. <a href="${esc(enlaceMapa(p.ubicacion))}" target="_blank" rel="noopener">Abrir en el mapa</a>` : `Transportadora: <b>${esc(p.transportadora)}</b>`}</p><p>${esc(p.ciudad)}, ${esc(p.departamento)}${p.referencia ? '. ' + esc(p.referencia) : ''}</p>${p.documento ? `<p>CI o RUC: ${esc(p.documento)}</p>` : ''}${p.operacion ? `<p>Operación: ${esc(p.operacion)}</p>` : ''}
    <p class="fila" style="margin-top:10px"><a class="btn chico" href="${esc(enlaceWa(p.telefono, `Hola ${p.nombre}, te escribo por tu pedido ${p.codigo}.`))}" target="_blank" rel="noopener">WhatsApp</a>${p.conComprobante ? `<button class="btn chico claro" type="button" data-comp="${esc(p.id)}">Ver comprobante</button>` : 'Sin comprobante'}</p></div></article>`;
  }).join('');
}
export async function verPedido(id) {
  tab = 'pedidos'; pintarPanel();
  for (let i = 0; i < 40 && !pedidos; i++) await new Promise(r => setTimeout(r, 250));
  const el = $$('[data-estado]', panel).find(x => x.dataset.estado === id)?.closest('.ped');
  if (!el) return aviso('No encontré ese pedido.');
  el.scrollIntoView({ block: 'center' }); verComprobante(id);
}
async function verComprobante(id) {
  try {
    const c = await E.motor.comprobante(id);
    if (c?.startsWith('data:image/')) { const d = ventana('<h2>Comprobante</h2><img alt="Comprobante del pago">'); $('img', d).src = c; }
    else if (c?.startsWith('data:application/pdf;base64,')) {
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(c.split(',')[1]), x => x.charCodeAt(0))], { type: 'application/pdf' }));
      ventana(`<h2>Comprobante</h2><a class="btn" href="${url}" target="_blank" rel="noopener">Abrir el PDF</a>`).addEventListener('close', () => URL.revokeObjectURL(url));
    } else aviso('El comprobante no se puede abrir.');
  } catch { aviso('No se pudo abrir el comprobante.'); }
}

// ---------- perfumes ----------
const vProductos = () => `<div class="barra"><button class="btn" type="button" data-nuevo>Agregar perfume</button><label class="btn claro" for="varias" tabindex="0">Subir varias fotos<input id="varias" type="file" accept="image/*" multiple hidden></label>
  <select id="f-sec" aria-label="Sección">${opciones([['', 'Todas las secciones'], ...secs], filtro.sec)}</select><input id="f-q" type="search" placeholder="Buscar" aria-label="Buscar perfume" value="${esc(filtro.q)}"></div><div id="regs"></div>`;
function pintarLista() {
  const q = filtro.q.toLowerCase(), ps = E.t.productos.filter(p => (!filtro.sec || p.seccion === filtro.sec) && p.nombre.toLowerCase().includes(q));
  $('#regs').innerHTML = ps.map(p => `<div class="reg">${cajaFoto(p, 'div')}<div><b>${esc(p.nombre)}</b><small>${esc(nombreSeccion(p.seccion))}${p.precio ? '' : ', falta el precio'}</small></div>
    <input inputmode="numeric" data-precio="${esc(p.id)}" value="${p.precio ? gs(p.precio) : ''}" placeholder="Precio en Gs." aria-label="Precio de ${esc(p.nombre)}"><label><input type="checkbox" data-disp="${esc(p.id)}" ${p.disponible ? 'checked' : ''}>A la venta</label><button class="btn chico claro" type="button" data-editar="${esc(p.id)}">Editar</button></div>`).join('') || '<p class="nada">No hay perfumes acá todavía.</p>';
  activarFotos($('#regs'));
}
const IDS = ['foto', 'hd', 'atras', 'atrasHd', 'etiqueta', 'etiqueta2'];
const borrarFotos = (p, menos = {}) => IDS.forEach(k => { if (p[k] && p[k] !== menos[k]) E.motor.borrarFoto(p[k]).catch(() => {}); });
// Guarda dos versiones: liviana para la vitrina y HD para el detalle.
async function subirCara(src, sil) {
  const { achicarSilueta } = await import('./recorte.js');
  let grande = sil; if (sil?.length > 180000) grande = await achicarSilueta(sil, 640);
  const chica = await E.motor.subirFoto(await achicar(src, 700, 130000, .85), sil && await achicarSilueta(sil, 360));
  return [chica, await E.motor.subirFoto(src, grande)];
}
function fProducto(id) {
  const p = id ? buscar(E.t, id) : { nombre: '', seccion: filtro.sec || 'originales', genero: 'Mujer', ml: '', precio: '', descripcion: '', foto: '', disponible: true };
  const cara = () => ({ src: null, sil: null, nueva: false }), del = cara(), det = cara(); let listo = Promise.resolve(), fin3d = null, vez = 0, sacarDet = false, costado = p.costado || 0, cosMano = false, webAtras = false, busca = 0, piezas = null, ded = !p.atras || !!p.dorsoAuto; // ded: el dorso es deducido, no una foto
  const d = ventana(`<h2>${id ? 'Editar perfume' : 'Agregar perfume'}</h2><form class="campos">
  <label for="e-foto"><span>Foto de adelante</span><input id="e-foto" type="file" accept="image/*"></label><label for="e-det"><span>Foto de atrás <small>(opcional: si no la subís, el dorso se deduce solo)</small></span><input id="e-det" type="file" accept="image/*"></label>
  <label for="e-cos"><span>Foto de costado <small>(opcional: da el grosor exacto)</small></span><input id="e-cos" type="file" accept="image/*"></label><div><span class="nota">¿No tenés los otros ángulos?</span><br><button class="btn chico claro" type="button" data-buscar>Buscar en internet</button></div>
  <div class="todo giro" id="e-prev">${cajaFoto({ ...p, nombre: p.nombre || 'Perfume' }, 'div')}</div>
  <p class="nota todo" id="e-est" role="status">Para el mejor resultado: el perfume entero, de frente, con buena luz y fondo blanco. Subí la foto original de la cámara, no la que llegó por WhatsApp.</p>
  <div class="todo" id="e-web" role="status"></div>
  <div class="todo" id="e-3d" ${p.foto ? '' : 'hidden'}><label for="e-vol"><input type="checkbox" id="e-vol" ${p.volumen ? 'checked' : ''}>Recortar el fondo y darle volumen</label><div class="fila" style="margin-top:12px"><label for="e-est3"><span>Estilo</span><select id="e-est3">${opciones([['real', 'Perfume real por piezas'], ['foto', 'Foto con volumen']], p.foto && !p.real ? 'foto' : 'real')}</select></label><label for="e-tap" data-real><span>Tapa</span><select id="e-tap">${opciones([['auto', 'Automática'], ['redonda', 'Redonda'], ['cuadrada', 'Cuadrada']], p.tapa)}</select></label><label for="e-vid" data-real><span>Vidrio</span><select id="e-vid">${opciones([['auto', 'Automático'], ['si', 'Transparente'], ['no', 'De color u opaco']], p.vidrio)}</select></label><label for="e-cue"><span>Forma del frasco</span><select id="e-cue">${opciones([['plano', 'Plano o cuadrado'], ['redondo', 'Redondo o cilíndrico']], p.cuerpo)}</select></label><button class="btn chico claro" type="button" data-ret="del">Retocar adelante</button><button class="btn chico claro" type="button" data-ret="det">Retocar atrás</button><button class="enlace" type="button" data-sacar>Quitar foto de atrás</button></div></div>
  <label class="todo" for="e-nom"><span>Nombre</span><input id="e-nom" maxlength="80" required value="${esc(p.nombre)}"></label>
  <label for="e-sec"><span>Sección</span><select id="e-sec">${opciones(secs, p.seccion)}</select></label><label for="e-pre"><span>Precio en guaraníes</span><input id="e-pre" inputmode="numeric" required value="${p.precio || ''}"></label>
  <label for="e-gen"><span>Para</span><select id="e-gen">${opciones(GENEROS, p.genero)}</select></label><label for="e-ml"><span>Mililitros <small>(opcional)</small></span><input id="e-ml" inputmode="numeric" value="${p.ml || ''}"></label>
  <label class="todo" for="e-des"><span>Descripción <small>(opcional)</small></span><textarea id="e-des" maxlength="600">${esc(p.descripcion)}</textarea></label>
  <p class="error todo" role="alert"></p><div class="fila todo"><button class="btn" type="submit">Guardar</button>${id ? '<button class="enlace" type="button" data-borrar>Eliminar perfume</button>' : ''}</div></form>`, 'ancha');
  activarFotos(d);
  const est = t => { $('#e-est', d).textContent = t; }, vol = $('#e-vol', d), cue = $('#e-cue', d), error = t => { $('.error', d).textContent = t; };
  const traer = async (c, ids) => { const f = ids.find(Boolean); if (!c.src && f) [c.src, c.sil] = await Promise.all([E.motor.foto(f), E.motor.silueta(f)]); };
  const cortar = async (c, cual, yo) => {
    est(`Recortando ${cual} en alta definición…`);
    try { const { recortar } = await import('./recorte.js'), r = await recortar(c.src); if (yo !== vez) return; c.sil = r; c.nueva = true; est(r ? 'Listo. Arrastrá para girarlo. Si algo del borde no quedó bien, usá Retocar.' : `No distinguí el perfume en la foto de ${cual}. Marcalo con Retocar o probá con un fondo liso.`); return !!r; }
    catch (x) { console.error(x); if (yo === vez) est('No se pudo recortar solo. Podés marcarlo con Retocar.'); return false; }
  };
  // Arma el 3D y lo muestra tal como lo va a ver el cliente.
  const previa = async () => {
    const yo = ++vez; await traer(del, [p.hd, p.foto]); if (!sacarDet) await traer(det, [p.atrasHd, p.atras]); if (yo !== vez || !del.src) return;
    $('#e-3d', d).hidden = false; $('[data-ret=det]', d).hidden = $('[data-sacar]', d).hidden = !det.src || ded;
    if (vol.checked) { if (!del.sil && !await cortar(del, 'adelante', yo)) { if (yo !== vez) return; vol.checked = false; } if (vol.checked && det.src && !det.sil) await cortar(det, 'atrás', yo); if (yo !== vez) return; }
    if (ded && vol.checked && del.sil && !det.src) { const { deducirDorso } = await import('./estudio.js'), r = await deducirDorso(del.src, del.sil); if (yo !== vez) return; Object.assign(det, r, { nueva: true }); sacarDet = false; }
    let g = null; piezas = null; const real = $('#e-est3', d).value === 'real'; $$('[data-real]', d).forEach(x => { x.hidden = !real; });
    if (real && vol.checked && del.sil) {
      const P = await import('./piezas.js'), r = await P.analizar({ foto: del.src, sil: del.sil, foto2: ded ? null : det.src, sil2: ded ? null : det.sil, cuerpo: cue.value, tapa: $('#e-tap', d).value, vidrio: $('#e-vid', d).value, costado }).catch(x => { console.error(x); return null; }); if (yo !== vez) return;
      if (r) { piezas = r; g = await P.construir(r.spec, r.etiqueta, r.etiqueta2); } else est('No pude separar las piezas de este frasco, así que uso la foto con volumen. Probá con una foto bien de frente y fondo blanco.');
    }
    g ||= await import('./foto3d.js').then(M => M.modelo({ foto: del.src, foto2: det.src, sil: vol.checked ? del.sil : null, sil2: det.sil, cuerpo: cue.value })); if (yo !== vez) return;
    fin3d?.(); fin3d = await girar(d, $('#e-prev', d), null, g);
  };
  const armar = () => { listo = previa().catch(x => console.error(x)); };
  if (p.foto) armar();
  vol.onchange = cue.onchange = $('#e-est3', d).onchange = $('#e-tap', d).onchange = $('#e-vid', d).onchange = armar;
  $('[data-buscar]', d).onclick = () => { const n = $('#e-nom', d).value.trim(); if (!n) { error('Escribí primero el nombre del perfume, con la marca.'); return $('#e-nom', d).focus(); } error(''); window.open('https://www.google.com/search?udm=2&q=' + encodeURIComponent(n + ' perfume frasco costado atrás side back view'), '_blank', 'noopener'); };
  // Busca el mismo perfume con Google apenas se sube la foto, si hay una clave cargada.
  const enlaces = []; d.addEventListener('close', () => { busca = -1; enlaces.forEach(URL.revokeObjectURL); });
  const internet = async () => {
    const yo = ++busca, w = $('#e-web', d), nota = t => { if (yo === busca) w.innerHTML = `<p class="nota">${esc(t)}</p>`; }; w.innerHTML = '';
    try {
      const { vision } = await E.motor.privado(); if (!vision) return nota('Para que busque los otros ángulos sola, cargá la clave de Google en “Pagos y envíos”.');
      const r = await (await import('./buscar.js')).buscarEnInternet(del.src, vision, nota); if (yo !== busca) return;
      if (r.nombre && !$('#e-nom', d).value.trim()) $('#e-nom', d).value = r.nombre;
      if (r.costado && !cosMano) costado = r.costado;
      let dorso = false; if (r.atras && ded) { nota('Preparando el dorso…'); const x = await (await import('./estudio.js')).estudio(r.atras.blob).catch(() => null); if (yo !== busca) return; if (x?.sil && ded) { await listo; Object.assign(det, { src: x.src, sil: x.sil, nueva: true }); ded = false; sacarDet = false; dorso = webAtras = true; } }
      if (dorso || (r.costado && !cosMano)) armar();
      const orden = { costado: 0, atras: 1, '': 2, frente: 3 }, fs = r.fotos.sort((a, b) => orden[a.tipo] - orden[b.tipo]); if (!fs.length) return nota('Google no encontró otras fotos de este perfume, así que el 3D sale solo de la tuya.');
      const hice = [r.costado && !cosMano && 'el grosor (foto de costado)', dorso && 'la etiqueta de atrás'].filter(Boolean).join(' y ');
      w.innerHTML = `<b>${esc(r.nombre ? `Google cree que es: ${r.nombre}` : 'Fotos que coinciden')}</b><p class="nota">${hice ? `De estas fotos saqué ${hice}. Girá el perfume y confirmá que sea el mismo antes de guardar.` : 'No reconocí el costado ni el dorso en estas fotos. Si los ves, marcalos.'}</p><div class="hallazgos">${fs.map((f, i) => { const u = f.blob ? URL.createObjectURL(f.blob) : f.url; if (f.blob) enlaces.push(u); return `<figure><img src="${esc(u)}" alt="Foto encontrada ${i + 1}" loading="lazy" referrerpolicy="no-referrer"><figcaption>${{ costado: 'De costado', atras: 'De atrás', frente: 'De frente' }[f.tipo] || 'Otra vista'}</figcaption>${f.blob ? `<button class="btn chico claro" type="button" data-hc="${i}">Es el costado</button><button class="btn chico claro" type="button" data-ha="${i}">Es la de atrás</button>` : `<a class="enlace" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">Abrir y guardar</a>`}</figure>`; }).join('')}</div>`;
      $$('img', w).forEach(i => { i.onerror = () => i.closest('figure').remove(); });
      w.onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.hc ?? b.dataset.ha, ev = { target: { files: [fs[k].blob] } }; $('#e-prev', d).scrollIntoView({ block: 'center' }); b.dataset.hc !== undefined ? $('#e-cos', d).onchange(ev) : $('#e-det', d).onchange(ev); };
    } catch (x) { console.error(x); nota(x.message || 'No se pudo buscar en internet.'); }
  };
  // la foto de costado solo se mide: no se guarda ni se muestra
  $('#e-cos', d).onchange = async e => { const f = e.target.files[0]; if (!f) return; est('Midiendo el grosor…'); try { await listo; const { sil } = await (await import('./estudio.js')).estudio(f); if (!sil) return est('No distinguí el frasco en la foto de costado. Probá con otra de fondo liso.'); const { medirCostado } = await import('./piezas.js'), m = await medirCostado(sil); if (!(m > .02)) throw new Error('medida'); costado = m; cosMano = true; est('Listo: el grosor ahora es el de la foto de costado.'); armar(); } catch (x) { console.error(x); est('No pude usar esa foto de costado.'); } };
  const elegir = (c, el) => async e => { const f = e.target.files[0]; if (!f) return; try {
    ++vez; error(''); est('Buscando el perfume y recortándolo en alta definición. Tarda unos segundos…'); const bt = $('[type=submit]', d); bt.disabled = true; let r;
    try { r = await import('./estudio.js').then(m => m.estudio(f)).catch(async x => { console.error(x); return { src: await achicar(f, 1600, 800000, .93), sil: null }; }); } finally { bt.disabled = false; }
    Object.assign(c, { src: r.src, sil: r.sil, nueva: true }); vol.checked = true;
    if (el) { if (webAtras) { ded = true; webAtras = false; } if (ded) { Object.assign(det, cara()); sacarDet = true; } } else ded = webAtras = false;
    if (r.sil) est(r.chica ? 'Listo, pero el perfume sale chico en esta foto y puede verse borroso. Sacala más de cerca o subí la original de la cámara.' : 'Listo. Arrastrá para girarlo. Si algo del borde no quedó bien, usá Retocar.'); if (el) { const i = new Image(); i.src = c.src; i.alt = ''; $('#e-prev .foto', d).replaceChildren(i); }
    if (!el) sacarDet = false; armar(); if (el) { cosMano = false; costado = 0; listo.then(internet); } } catch (x) { error(x.message); } };
  $('#e-foto', d).onchange = elegir(del, true); $('#e-det', d).onchange = elegir(det, false);
  $('[data-sacar]', d).onclick = () => { Object.assign(det, cara()); sacarDet = ded = true; $('#e-det', d).value = ''; armar(); };
  $$('[data-ret]', d).forEach(b => { b.onclick = async () => { const c = b.dataset.ret === 'del' ? del : det; await listo; if (!c.src) return; const { retocar } = await import('./retoque.js'), r = await retocar(c.src, c.sil); if (r) { c.sil = r; c.nueva = true; if (c === del && ded) { Object.assign(det, cara()); sacarDet = true; } vol.checked = true; armar(); } }; });
  $('form', d).onsubmit = async e => {
    e.preventDefault(); const bt = $('[type=submit]', d), v = i => $('#' + i, d).value.trim();
    if (!v('e-nom')) return; if (!entero(v('e-pre'))) return error('Escribí el precio.');
    bt.disabled = true; bt.textContent = 'Guardando…'; await listo;
    try {
      const nuevo = { id: id || nuevoId(), nombre: v('e-nom'), seccion: v('e-sec'), genero: v('e-gen'), ml: entero(v('e-ml')), precio: entero(v('e-pre')), descripcion: v('e-des'), volumen: vol.checked && !!del.sil, cuerpo: cue.value, tapa: $('#e-tap', d).value, vidrio: $('#e-vid', d).value, costado, real: piezas?.spec || '' };
      IDS.forEach(k => { nuevo[k] = p[k] || ''; }); if (sacarDet) nuevo.atras = nuevo.atrasHd = '';
      if (del.nueva && del.src) [nuevo.foto, nuevo.hd] = await subirCara(del.src, del.sil);
      if (det.nueva && det.src) [nuevo.atras, nuevo.atrasHd] = await subirCara(det.src, det.sil);
      for (const k of ['etiqueta', 'etiqueta2']) nuevo[k] = piezas?.[k] ? await E.motor.subirFoto(piezas[k]) : '';
      nuevo.dorsoAuto = ded && !!nuevo.atras;
      const viejas = Object.fromEntries(IDS.map(k => [k, p[k]]));
      if (await guardar(t => { const y = buscar(t, nuevo.id); if (y) Object.assign(y, nuevo); else t.productos.unshift({ ...nuevo, disponible: true }); })) { borrarFotos(viejas, nuevo); d.close(); }
    } catch (x) { console.error(x); error('No se pudo subir la foto.'); }
    bt.disabled = false; bt.textContent = 'Guardar';
  };
  const b = $('[data-borrar]', d); if (b) b.onclick = async () => {
    const en = E.t.packs.filter(k => k.productos.includes(id)).length;
    if (!await confirmar(`¿Eliminar ${p.nombre}?${en ? ` También sale de ${en === 1 ? '1 pack' : en + ' packs'}, que quedan pausados.` : ''}`, 'Eliminar')) return;
    if (await guardar(t => { t.productos = t.productos.filter(x => x.id !== id); t.packs.forEach(k => { if (k.productos.includes(id)) { k.productos = k.productos.filter(x => x !== id); k.activo = false; } }); }, 'Perfume eliminado')) { borrarFotos(p); d.close(); }
  };
}
async function subirVarias(files) {
  const d = ventana(`<h2>Subir ${files.length} fotos</h2><p class="nota">Se crea un perfume por foto y cada uno se convierte en 3D. Después completás el nombre y el precio; hasta que tenga precio no se ve en la tienda.</p><label for="v-sec"><span>Sección</span><select id="v-sec">${opciones(secs, filtro.sec || 'originales')}</select></label><p id="v-est" class="nota" role="status"></p><button class="btn" type="button" id="v-ok">Subir</button>`, 'chica');
  $('#v-ok', d).onclick = async e => {
    e.target.disabled = true; const sec = $('#v-sec', d).value, ps = []; let mal = 0, sinCorte = 0; const { vision } = await E.motor.privado().catch(() => ({}));
    for (const [i, f] of files.entries()) {
      $('#v-est', d).textContent = `Convirtiendo a 3D ${i + 1} de ${files.length}…`;
      try {
        const M = await import('./estudio.js'), { src, sil } = await M.estudio(f); if (!sil) sinCorte++;
        const [foto, hd] = await subirCara(src, sil), web = sil && vision && await import('./buscar.js').then(B => B.buscarEnInternet(src, vision)).catch(x => { console.error(x); return null; }), dor = sil && await M.deducirDorso(src, sil), [atras, atrasHd] = dor ? await subirCara(dor.src, dor.sil) : ['', ''], pz = sil && await import('./piezas.js').then(P => P.analizar({ foto: src, sil, cuerpo: 'plano', costado: web?.seguro ? web.costado : 0 })).catch(x => { console.error(x); return null; }), etiqueta = pz?.etiqueta ? await E.motor.subirFoto(pz.etiqueta) : '';
        ps.push({ id: nuevoId(), costado: web?.seguro ? web.costado : 0, nombre: web?.nombre || f.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ').slice(0, 80) || 'Perfume', seccion: sec, genero: 'Unisex', ml: 0, precio: 0, descripcion: '', foto, hd, atras, atrasHd, dorsoAuto: !!dor, real: pz?.spec || '', etiqueta, etiqueta2: '', volumen: !!sil, cuerpo: 'plano', disponible: true });
      } catch { mal++; }
    }
    if (ps.length) await guardar(t => t.productos.unshift(...ps), `${ps.length} perfumes creados${sinCorte ? `, ${sinCorte} sin recortar` : ''}${mal ? `, ${mal} no se pudieron leer` : ''}`); else aviso('No se pudo subir ninguna foto.');
    d.close();
  };
}

// ---------- packs ----------
const vPacks = () => SECCIONES.map(s => {
  const c = E.t.perso[s.id];
  return `<section class="bloque"><div class="barra"><h3 style="font-size:22px;margin-right:auto">${s.nombre}</h3><button class="btn chico" type="button" data-npack="${s.id}">Crear pack</button></div>
  ${NIVELES.flatMap(n => E.t.packs.filter(k => k.seccion === s.id && k.nivel === n.id)).map(k => `<div class="reg"><span class="${k.nivel}" style="width:44px;height:44px;border-radius:50%"></span><div><b>${esc(k.nombre)}</b><small>${esc(k.productos.map(i => buscar(E.t, i)?.nombre).filter(Boolean).join(', '))}</small>${k.activo && !packListo(E.t, k) ? '<small style="color:#a80030">No se ve en la tienda: un perfume no está a la venta</small>' : ''}</div><span class="precio">${gs(k.precio)}</span><label><input type="checkbox" data-pact="${esc(k.id)}" ${k.activo ? 'checked' : ''}>A la venta</label><button class="btn chico claro" type="button" data-epack="${esc(k.id)}">Editar</button></div>`).join('') || '<p class="nada">No hay packs en esta sección.</p>'}
  <form class="barra" data-perso="${s.id}" style="margin-top:16px;align-items:end"><label style="padding-bottom:12px"><input type="checkbox" name="activo" ${c.activo ? 'checked' : ''}>Pack personalizable</label>${[['min', 'Mínimo'], ['max', 'Máximo'], ['descuento', 'Descuento %']].map(([k, n]) => `<label style="width:110px"><span>${n}</span><input name="${k}" id="pz-${s.id}-${k}" inputmode="numeric" value="${c[k]}"></label>`).join('')}<button class="btn claro" type="submit">Guardar</button></form></section>`;
}).join('');
function fPack(sec, id) {
  const k = id ? E.t.packs.find(x => x.id === id) : { nivel: 'bronce', nombre: '', productos: [], precio: '', activo: true };
  const ps = E.t.productos.filter(p => p.seccion === sec && p.precio > 0).sort((a, b) => a.precio - b.precio);
  const nom = n => `Pack ${NIVELES.find(x => x.id === n).nombre} ${nombreSeccion(sec)}`;
  const d = ventana(`<h2>${id ? 'Editar' : 'Crear'} pack de ${nombreSeccion(sec)}</h2><form><div class="campos"><label for="k-niv"><span>Nivel</span><select id="k-niv">${opciones(NIVELES.map(n => [n.id, n.nombre]), k.nivel)}</select></label><label for="k-nom"><span>Nombre</span><input id="k-nom" maxlength="80" required value="${esc(k.nombre || nom(k.nivel))}"></label>
  <label for="k-n"><span>Cantidad de perfumes</span><input id="k-n" inputmode="numeric" value="${k.productos.length || 3}"></label><label for="k-des"><span>Descuento %</span><input id="k-des" inputmode="numeric" value="10"></label></div>
  <p class="nota">Bronce toma los más baratos, Plata los del medio y Oro los más caros. Después podés cambiar cualquiera a mano.</p><button class="btn claro" type="button" id="k-auto">Armar automáticamente</button>
  <h3>Perfumes, de menor a mayor precio</h3><div class="lista">${ps.map(p => `<label><input type="checkbox" value="${esc(p.id)}" ${k.productos.includes(p.id) ? 'checked' : ''}><b>${esc(p.nombre)}</b><small>${gs(p.precio)}${visible(p) ? '' : ', no está a la venta'}</small></label>`).join('') || 'Primero cargá perfumes en esta sección.'}</div>
  <div class="campos" style="margin-top:16px"><label for="k-pre"><span>Precio del pack en guaraníes</span><input id="k-pre" inputmode="numeric" required value="${k.precio}"></label><p id="k-sum" style="align-self:end;padding-bottom:12px"></p></div>
  <p class="error" role="alert"></p><div class="fila"><button class="btn" type="submit">Guardar</button>${id ? '<button class="enlace" type="button" data-borrar>Eliminar pack</button>' : ''}</div></form>`, 'ancha');
  const el = () => $$('.lista input:checked', d).map(i => buscar(E.t, i.value)).filter(Boolean), v = i => $('#' + i, d).value.trim();
  const sumar = () => { const e = el(); $('#k-sum', d).textContent = `${e.length} elegidos. Por separado: ${gs(suma(e))}`; };
  const precio = () => { $('#k-pre', d).value = conDescuento(suma(el()), Math.min(90, entero(v('k-des')))); };
  $('.lista', d).onchange = () => { sumar(); precio(); }; $('#k-des', d).oninput = precio; sumar();
  $('#k-niv', d).onchange = e => { if (NIVELES.some(n => nom(n.id) === v('k-nom'))) $('#k-nom', d).value = nom(e.target.value); };
  $('#k-auto', d).onclick = () => { const ids = sugerirPack(E.t, sec, v('k-niv'), entero(v('k-n')) || 3).map(p => p.id); $$('.lista input', d).forEach(i => { i.checked = ids.includes(i.value); }); sumar(); precio(); };
  $('form', d).onsubmit = async e => {
    e.preventDefault(); const productos = el().map(p => p.id);
    if (!productos.length || !entero(v('k-pre')) || !v('k-nom')) { $('.error', d).textContent = 'Elegí los perfumes, el nombre y el precio.'; return; }
    const n = { id: id || nuevoId(), seccion: sec, nivel: v('k-niv'), nombre: v('k-nom'), productos, precio: entero(v('k-pre')) };
    if (await guardar(t => { const y = t.packs.find(x => x.id === n.id); if (y) Object.assign(y, n); else t.packs.push({ ...n, activo: true }); })) d.close();
  };
  const b = $('[data-borrar]', d); if (b) b.onclick = async () => { if (await confirmar(`¿Eliminar ${k.nombre}?`, 'Eliminar') && await guardar(t => { t.packs = t.packs.filter(x => x.id !== id); }, 'Pack eliminado')) d.close(); };
}

// ---------- ajustes ----------
const CUENTA = [['banco', 'Banco o billetera'], ['titular', 'Titular'], ['numero', 'Número de cuenta'], ['documento', 'CI o RUC'], ['alias', 'Alias']];
const fCuenta = (c = {}) => `<fieldset class="campos" style="border:1px solid var(--linea);border-radius:8px;padding:16px;margin:0 0 12px">${CUENTA.map(([k, n]) => `<label><span>${n}</span><input data-c="${k}" maxlength="80" value="${esc(c[k])}"></label>`).join('')}<button class="enlace" type="button" data-qcuenta style="align-self:end">Quitar cuenta</button></fieldset>`;
function vAjustes() {
  const a = E.t.ajustes;
  return `<form id="f-aj" style="max-width:760px"><h3 style="margin-bottom:12px">Cuentas para recibir transferencias</h3><div id="cuentas">${(a.cuentas.length ? a.cuentas : [{}]).map(fCuenta).join('')}</div><button class="btn claro" type="button" data-mcuenta>Agregar otra cuenta</button>
  <div class="campos" style="margin:26px 0"><label for="a-wa"><span>WhatsApp de la tienda</span><input id="a-wa" type="tel" placeholder="0981 000 000" value="${esc(a.whatsapp)}"></label><label for="a-ig"><span>Usuario de Instagram</span><input id="a-ig" value="${esc(a.instagram)}"></label>
  <label for="a-nom"><span>Nombre de la tienda</span><input id="a-nom" maxlength="60" required value="${esc(a.nombre)}"></label><label for="a-env"><span>Envío a ubicación en Gs. <small>(0 es gratis, vacío es a coordinar)</small></span><input id="a-env" inputmode="numeric" value="${a.envio ?? ''}"></label>
  <label class="todo" for="a-tra"><span>Transportadoras, una por renglón</span><textarea id="a-tra" rows="5">${esc(a.transportadoras.join('\n'))}</textarea></label>
  <label class="todo" for="a-vis"><span>Clave de Google Vision <small>(busca cada perfume en internet al subir la foto; solo la ves vos)</small></span><input id="a-vis" type="password" autocomplete="off" maxlength="200" placeholder="Pegá la clave para guardarla o cambiarla"></label><label for="a-visq"><input type="checkbox" id="a-visq">Borrar la clave guardada</label></div><p class="error" role="alert"></p><button class="btn" type="submit">Guardar cambios</button></form>`;
}

panel.addEventListener('click', async e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (d.tab) { tab = d.tab; tabs(); cuerpo(); }
  else if ('salir' in d) { cortar?.(); cortar = null; pedidos = null; await E.motor.salir(); }
  else if (d.comp) verComprobante(d.comp);
  else if ('nuevo' in d) fProducto(); else if (d.editar) fProducto(d.editar);
  else if (d.npack) fPack(d.npack); else if (d.epack) fPack(E.t.packs.find(k => k.id === d.epack).seccion, d.epack);
  else if ('mcuenta' in d) $('#cuentas').insertAdjacentHTML('beforeend', fCuenta());
  else if ('qcuenta' in d) b.closest('fieldset').remove();
});
panel.addEventListener('keydown', e => { if (e.target.htmlFor === 'varias' && /Enter| /.test(e.key)) { e.preventDefault(); $('#varias').click(); } });
panel.addEventListener('input', e => { if (e.target.id === 'f-q') { filtro.q = e.target.value; pintarLista(); } });
panel.addEventListener('change', async e => {
  const x = e.target, d = x.dataset;
  if (x.id === 'f-sec') { filtro.sec = x.value; pintarLista(); }
  else if (x.id === 'varias') { const fs = [...x.files]; x.value = ''; if (fs.length) subirVarias(fs); }
  else if (d.precio) guardar(t => { const p = buscar(t, d.precio); if (p) p.precio = entero(x.value); });
  else if (d.disp) guardar(t => { const p = buscar(t, d.disp); if (p) p.disponible = x.checked; });
  else if (d.pact) guardar(t => { const k = t.packs.find(y => y.id === d.pact); if (k) k.activo = x.checked; });
  else if (d.estado) try { await E.motor.estadoPedido(d.estado, x.value); aviso('Estado actualizado'); } catch { aviso('No se pudo cambiar el estado.'); }
});
panel.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.dataset.perso) {
    const n = k => entero(f.elements[k].value), min = Math.max(2, n('min')), max = Math.min(50, Math.max(min, n('max')));
    return guardar(t => { t.perso[f.dataset.perso] = { activo: f.elements.activo.checked, min, max, descuento: Math.min(90, n('descuento')) }; });
  }
  const v = i => $('#' + i).value.trim(), er = $('.error', f); er.textContent = '';
  if (v('a-wa') && !telefonoValido(v('a-wa'))) { er.textContent = 'El WhatsApp tiene que ser un celular del Paraguay, por ejemplo 0981 000 000.'; return; }
  const cuentas = $$('#cuentas fieldset').map(s => Object.fromEntries($$('[data-c]', s).map(i => [i.dataset.c, i.value.trim()]))).filter(c => c.numero || c.alias);
  if (v('a-vis') || $('#a-visq').checked) try { await E.motor.guardarPrivado({ vision: $('#a-visq').checked ? '' : v('a-vis') }); $('#a-vis').value = ''; } catch (x) { console.error(x); er.textContent = 'No se pudo guardar la clave.'; return; }
  guardar(t => { Object.assign(t.ajustes, { nombre: v('a-nom') || 'Amora Fragancia', whatsapp: telefono(v('a-wa')), instagram: v('a-ig').replace(/^@/, ''), envio: v('a-env') === '' ? null : entero(v('a-env')), transportadoras: [...new Set(v('a-tra').split('\n').map(s => s.trim().slice(0, 80)).filter(Boolean))], cuentas }); });
});
