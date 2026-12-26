import { E, lineas, guardarCarrito } from './app.js';
import { $, $$, DEPARTAMENTOS, esc, gs, opciones, ventana, aviso, copiar, achicar, nuevoId, telefono, telefonoValido, enlaceWa, enlaceMapa } from './util.js';

// Rectángulo que contiene al Paraguay (incluye algo de los países vecinos; el departamento lo elige el cliente).
const enParaguay = u => u.lat > -27.7 && u.lat < -19.2 && u.lng > -62.7 && u.lng < -54.2;
const borrador = () => { try { return JSON.parse(localStorage.getItem('amora.cliente')) || {}; } catch { return {}; } };

export function abrirPago() {
  const a = E.t.ajustes, b = borrador();
  let ubi = null, comp = null, mapa, marca;
  const items = lineas().map(({ l, r }) => ({ tipo: l.tipo, id: l.id, ids: l.ids || [], nombre: r.nombre, detalle: r.detalle, precio: r.precio, cant: l.cant }));
  const total = items.reduce((s, i) => s + i.precio * i.cant, 0);
  const cuenta = c => `<div class="cuenta">${[['Banco', c.banco], ['Titular', c.titular], ['Cuenta', c.numero], ['CI o RUC', c.documento], ['Alias', c.alias]].filter(x => x[1]).map(([n, v]) => `<div><span>${n}: <b>${esc(v)}</b></span>${/Cuenta|RUC|Alias/.test(n) ? `<button class="enlace" type="button" data-copia="${esc(v)}">Copiar</button>` : ''}</div>`).join('')}</div>`;
  const d = ventana(`<h2>Datos y pago</h2><form id="f-pago" novalidate>
  <h3>Tus datos</h3><div class="campos">
    <label for="p-nombre"><span>Nombre</span><input id="p-nombre" name="nombre" maxlength="60" autocomplete="given-name" required value="${esc(b.nombre)}"></label>
    <label for="p-apellido"><span>Apellido</span><input id="p-apellido" name="apellido" maxlength="60" autocomplete="family-name" required value="${esc(b.apellido)}"></label>
    <label for="p-tel"><span>WhatsApp</span><input id="p-tel" name="telefono" type="tel" maxlength="20" placeholder="0981 000 000" autocomplete="tel" required value="${esc(b.telefono)}"></label>
    <label for="p-doc"><span>Cédula o RUC <small>(opcional)</small></span><input id="p-doc" name="documento" maxlength="20" value="${esc(b.documento)}"></label></div>
  <h3>Entrega</h3><div class="elige">
    <label><input type="radio" name="entrega" value="ubicacion" checked><b>A mi ubicación</b><br><small>Marcás el punto exacto en el mapa</small></label>
    <label><input type="radio" name="entrega" value="transportadora" ${a.transportadoras.length ? '' : 'disabled'}><b>Por transportadora</b><br><small>${a.transportadoras.length ? 'Coordinás el envío por WhatsApp' : 'No disponible por ahora'}</small></label></div>
  <div id="con-mapa"><p class="nota">Tocá “Usar mi ubicación” o marcá el lugar en el mapa. Podés arrastrar el punto para corregirlo.</p>
    <button class="btn claro" type="button" id="mi-ubi">Usar mi ubicación</button><div id="mapa"></div><p id="ubi-txt" role="status">Todavía no marcaste el lugar.</p></div>
  <div class="campos" style="margin-top:14px">
    <label class="todo" id="con-trans" for="p-trans" hidden><span>Transportadora</span><select id="p-trans" name="transportadora"><option value="">Elegí una</option>${opciones(a.transportadoras)}</select></label>
    <label for="p-dep"><span>Departamento</span><select id="p-dep" name="departamento" required><option value="">Elegí uno</option>${opciones(DEPARTAMENTOS, b.departamento)}</select></label>
    <label for="p-ciu"><span>Ciudad</span><input id="p-ciu" name="ciudad" maxlength="80" required value="${esc(b.ciudad)}"></label>
    <label class="todo" for="p-ref"><span>Dirección o referencia <small>(opcional)</small></span><textarea id="p-ref" name="referencia" maxlength="400" placeholder="Casa blanca frente a la plaza">${esc(b.referencia)}</textarea></label></div>
  <h3>Pago por transferencia</h3>
  <p class="total"><span>Perfumes</span><span>${gs(total)}</span></p><p class="total"><span>Envío</span><span id="p-envio"></span></p><p class="total fin"><span>Total a transferir</span><span id="p-total"></span></p>
  ${a.cuentas.length ? a.cuentas.map(cuenta).join('') : '<p class="nota">La tienda todavía no cargó su cuenta. Consultá por WhatsApp antes de transferir.</p>'}
  <p class="nota" id="nota-pago"></p>
  <div class="campos"><label for="p-comp"><span>Foto o PDF del comprobante <small id="comp-op"></small></span><input id="p-comp" type="file" accept="image/*,application/pdf"></label>
    <label for="p-op"><span>Número de operación <small>(opcional)</small></span><input id="p-op" name="operacion" maxlength="60"></label></div>
  <img class="prev" id="p-prev" alt="Comprobante elegido" hidden>
  <p class="error" role="alert"></p><button class="btn ancho" type="submit">Enviar pedido</button>
  <p class="nota">Tus datos y tu ubicación los ve solamente la tienda, para entregar tu pedido.</p></form>`);
  const f = $('form', d), campo = n => f.elements[n].value.trim(), error = t => { $('.error', d).textContent = t; };
  const porMapa = () => f.elements.entrega.value === 'ubicacion';
  const envio = () => porMapa() ? a.envio : null;

  function marcar(u, acerca) {
    if (!enParaguay(u)) return error('Ese lugar está fuera del Paraguay. Por ahora enviamos solo dentro del país.');
    error(''); ubi = { lat: +u.lat.toFixed(6), lng: +u.lng.toFixed(6) };
    $('#ubi-txt', d).innerHTML = `Lugar marcado. <a href="${enlaceMapa(ubi)}" target="_blank" rel="noopener">Comprobarlo en Google Maps</a>`;
    if (!mapa) return;
    if (!marca) { marca = L.marker(ubi, { draggable: true, icon: L.divIcon({ className: '', html: '<i class="pin"></i>', iconSize: [26, 26], iconAnchor: [13, 30] }) }).addTo(mapa); marca.on('dragend', () => { const antes = ubi; marcar(marca.getLatLng()); marca.setLatLng(ubi || antes); }); }
    marca.setLatLng(ubi); if (acerca) mapa.setView(ubi, 17);
  }
  if (window.L) {
    mapa = L.map($('#mapa', d)).setView([-25.3, -57.4], 9);
    let fallo = false;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' })
      .on('tileerror', () => { if (fallo) return; fallo = true; if (!ubi) $('#ubi-txt', d).textContent = 'El dibujo del mapa no cargó. Podés usar “Usar mi ubicación” y escribir la dirección abajo.'; }).addTo(mapa);
    mapa.on('click', e => marcar(e.latlng));
    setTimeout(() => mapa.invalidateSize(), 60);
    d.addEventListener('close', () => mapa.remove());
  }
  $('#mi-ubi', d).onclick = e => {
    const bt = e.currentTarget;
    if (!navigator.geolocation) return error('Este navegador no comparte la ubicación. Marcá el lugar en el mapa.');
    bt.disabled = true; bt.textContent = 'Buscando tu ubicación…';
    const fin = () => { bt.disabled = false; bt.textContent = 'Usar mi ubicación'; };
    navigator.geolocation.getCurrentPosition(p => { fin(); marcar({ lat: p.coords.latitude, lng: p.coords.longitude }, true); if (p.coords.accuracy > 200) aviso('La señal es aproximada. Corregí el punto en el mapa.'); },
      x => { fin(); error(x.code === 1 ? 'No diste permiso para ver tu ubicación. Activala en el navegador o marcá el lugar en el mapa.' : 'No pudimos encontrar tu ubicación. Marcá el lugar en el mapa.'); },
      { enableHighAccuracy: true, timeout: 15000 });
  };
  function modo() {
    const m = porMapa(), e = envio();
    $('#con-mapa', d).hidden = !m; $('#con-trans', d).hidden = m;
    if (m) mapa?.invalidateSize();
    $('#p-envio', d).textContent = !m ? 'A coordinar por WhatsApp' : e == null ? 'A coordinar' : e ? gs(e) : 'Gratis';
    $('#p-total', d).textContent = gs(total + (e || 0));
    $('#comp-op', d).textContent = m ? '' : '(opcional)';
    $('#nota-pago', d).textContent = m ? 'Transferí el total a esta cuenta y subí el comprobante.' : 'Podés transferir ahora o después de coordinar el envío. Al enviar el pedido vas a pasar a WhatsApp.';
  }
  f.addEventListener('change', async e => {
    if (e.target.name === 'entrega') modo();
    if (e.target.id !== 'p-comp') return;
    const file = e.target.files[0], pv = $('#p-prev', d); comp = null; pv.hidden = true; error('');
    if (!file) return;
    try {
      if (file.type === 'application/pdf') {
        if (file.size > 650000) throw new Error('El PDF es muy pesado. Subí una captura de pantalla del comprobante.');
        comp = await new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = mal; r.readAsDataURL(file); });
      } else { comp = await achicar(file, 1400, 500000); pv.src = comp; pv.hidden = false; }
    } catch (x) { e.target.value = ''; error(x.message || 'No pude leer el archivo.'); }
  });
  f.addEventListener('input', () => { try { localStorage.setItem('amora.cliente', JSON.stringify(Object.fromEntries(['nombre', 'apellido', 'telefono', 'documento', 'departamento', 'ciudad', 'referencia'].map(n => [n, campo(n)])))); } catch {} });
  $$('[data-copia]', d).forEach(x => { x.onclick = () => copiar(x.dataset.copia); });

  f.onsubmit = async ev => {
    ev.preventDefault();
    const m = porMapa(), falta = ['nombre', 'apellido'].find(n => !campo(n));
    const mal = (n, t) => { error(t); f.elements[n]?.focus(); };
    if (falta) return mal(falta, 'Completá tu ' + falta + '.');
    if (!telefonoValido(campo('telefono'))) return mal('telefono', 'Escribí un celular del Paraguay, por ejemplo 0981 000 000.');
    if (m && !ubi) { $('#mi-ubi', d).focus(); return error('Marcá en el mapa dónde querés recibir el pedido.'); }
    if (!m && !campo('transportadora')) return mal('transportadora', 'Elegí la transportadora.');
    if (!campo('departamento')) return mal('departamento', 'Elegí tu departamento.');
    if (!campo('ciudad')) return mal('ciudad', 'Escribí tu ciudad.');
    if (m && !comp) { $('#p-comp', d).focus(); return error('Subí la foto o el PDF del comprobante de la transferencia.'); }
    const p = {
      codigo: nuevoId(6), nombre: campo('nombre'), apellido: campo('apellido'), documento: campo('documento'), telefono: telefono(campo('telefono')),
      departamento: campo('departamento'), ciudad: campo('ciudad'), referencia: campo('referencia'), entrega: m ? 'ubicacion' : 'transportadora',
      transportadora: m ? '' : campo('transportadora'), ubicacion: m ? ubi : null, items, envio: envio(), total: total + (envio() || 0), operacion: campo('operacion'), conComprobante: !!comp,
    };
    const bt = $('[type=submit]', d); bt.disabled = true; bt.textContent = 'Enviando…'; error('');
    try { await E.motor.crearPedido(p, comp); } catch (x) { console.error(x); bt.disabled = false; bt.textContent = 'Enviar pedido'; return error('No se pudo enviar el pedido. Revisá tu conexión y probá de nuevo; no hace falta que transfieras otra vez.'); }
    E.carrito = []; guardarCarrito(); d.close(); listo(p);
  };
  modo();
}

function listo(p) {
  const wa = telefono(E.t.ajustes.whatsapp);
  const txt = [`Hola, hice el pedido ${p.codigo}.`, ...p.items.map(i => `${i.cant} x ${i.nombre}: ${gs(i.precio * i.cant)}${i.tipo !== 'producto' ? ` (${i.detalle})` : ''}`), `Total: ${gs(p.total)}`, `Nombre: ${p.nombre} ${p.apellido}`,
    p.ubicacion ? `Entrega: ${enlaceMapa(p.ubicacion)}` : `Transportadora: ${p.transportadora}, ${p.ciudad}, ${p.departamento}`, p.conComprobante ? 'Ya subí el comprobante en la página.' : 'Quiero coordinar el envío y el pago.'].join('\n');
  ventana(`<h2>Recibimos tu pedido</h2><p>Tu código es <b class="precio">${p.codigo}</b>. Guardalo para cualquier consulta.</p>
  <p style="margin:12px 0">${p.entrega === 'transportadora' ? `Falta un paso: escribinos por WhatsApp para coordinar el envío con ${esc(p.transportadora)}.` : 'Vamos a revisar tu transferencia y te escribimos para la entrega.'}</p>
  ${wa ? `<a class="btn ancho" href="${esc(enlaceWa(wa, txt))}" target="_blank" rel="noopener">${p.entrega === 'transportadora' ? 'Coordinar por WhatsApp' : 'Avisar por WhatsApp'}</a>` : '<p class="nota">La tienda todavía no cargó su número de WhatsApp.</p>'}`);
}
