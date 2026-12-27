// Perfumes preparados en carga/ (foto HD, silueta y ficha). Se suben a la tienda desde el panel, una sola vez.
import { E } from './app.js';
import { $, $$, esc, opciones, SECCIONES, ventana, aviso, confirmar } from './util.js';
import { describir } from './catalogo.js';
const VISTO = 'amora.carga.1', plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
let lista; const visto = () => { try { return +localStorage.getItem(VISTO) || 0; } catch { return 0; } }; // última tanda ya cargada u ocultada en este equipo
const pendientes = async () => {
  if (!lista) { const r = await fetch('carga/perfumes.json'); if (!r.ok) throw new Error('No se pudo leer la lista'); lista = await r.json(); }
  return lista.filter(c => c.tanda > visto() && !E.t.productos.some(p => p.id === c.id || plano(p.nombre) === plano(c.nombre) && (!c.ml || !p.ml || p.ml === c.ml)));
};
const ocultar = () => { try { localStorage.setItem(VISTO, Math.max(...lista.map(c => c.tanda))); } catch {} };
const aData = async url => { const r = await fetch(url); if (!r.ok) throw new Error('No se pudo bajar ' + url); const b = await r.blob(); return new Promise((ok, mal) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = () => mal(l.error); l.readAsDataURL(b); }); };
const detalle = (c, replica) => c.fondo ? describir(c, replica) : `${c.familia}${replica ? '' : ', de ' + c.marca}. Combina ${c.salida.toLowerCase().replace('assam', 'Assam')} ${/^h?i/i.test(c.corazon) ? 'e' : 'y'} ${c.corazon.toLowerCase()}.`;

// Recortes rehechos a mano. Valen solo mientras el perfume siga con la misma foto de la que salieron.
let mejoras;
const porMejorar = async () => {
  if (!mejoras) { const r = await fetch('carga/mejoras.json', { cache: 'no-cache' }); if (!r.ok) return []; mejoras = await r.json(); }
  return mejoras.filter(m => E.t.productos.some(p => p.id === m.id && p.hd === m.de));
};
async function pulir({ subirCara, alTerminar }) {
  const van = await porMejorar(); if (!van.length) return alTerminar();
  const de = id => E.t.productos.find(p => p.id === id), d = ventana(`<h2>Actualizar recortes</h2><p class="nota">Así van a quedar. Cambia solo la foto de cada perfume. Destildá los que prefieras dejar como están.</p>
    <div class="carga">${van.map(m => `<label><input type="checkbox" value="${esc(m.id)}" checked><img src="carga/${esc(m.archivo)}.webp" alt="" loading="lazy" decoding="async" style="-webkit-mask-image:url(carga/${esc(m.archivo)}.png);mask-image:url(carga/${esc(m.archivo)}.png)"><b>${esc(de(m.id).nombre)}</b></label>`).join('')}</div>
    <div class="pegado cg-pie"><progress max="1" value="0" hidden></progress><p class="nota" role="status"></p><button class="btn" type="button" data-ok></button></div>`);
  const cajas = $$('.carga input', d), bt = $('[data-ok]', d), est = $('.cg-pie .nota', d), bar = $('progress', d); let sigue = true;
  const cuenta = () => { const n = cajas.filter(x => x.checked).length; bt.disabled = !n; bt.textContent = n === 1 ? 'Actualizar 1 foto' : `Actualizar ${n} fotos`; }; cuenta();
  cajas.forEach(x => { x.onchange = cuenta; }); d.addEventListener('close', () => { sigue = false; });
  bt.onclick = async () => {
    const lote = van.filter(m => cajas.some(x => x.checked && x.value === m.id)); let hechos = 0, mal = 0; const borrar = ids => ids.forEach(id => id && E.motor.borrarFoto(id).catch(() => {}));
    [bt, ...cajas].forEach(x => { x.disabled = true; }); bar.hidden = false; bar.max = lote.length;
    // De a 4, y cada grupo queda guardado. La foto vieja se borra recién cuando la nueva ya está en la tienda.
    for (let i = 0; i < lote.length && sigue; i += 4) {
      est.textContent = `Actualizando ${i + 1} de ${lote.length}. Dejá esta pantalla abierta.`;
      const listos = (await Promise.all(lote.slice(i, i + 4).map(async m => { try { const [foto, hd] = await subirCara(...await Promise.all([aData(`carga/${m.archivo}.webp`), aData(`carga/${m.archivo}.png`)])); return { ...m, foto, hd }; } catch (e) { mal++; console.error(e); return null; } }))).filter(Boolean), viejas = [], sobran = [];
      try {
        if (listos.length) await E.motor.cambiar(t => { viejas.length = sobran.length = 0; for (const n of listos) { const p = t.productos.find(p => p.id === n.id); if (p && p.hd === n.de) { viejas.push(p.foto, p.hd); Object.assign(p, { foto: n.foto, hd: n.hd, volumen: true, corte: 2 }); } else sobran.push(n.foto, n.hd); } });
        hechos += listos.length; borrar(viejas); borrar(sobran);
      } catch (e) { mal += listos.length; console.error(e); borrar(listos.flatMap(n => [n.foto, n.hd])); }
      bar.value = i + 4; if (mal >= 4 && !hechos) break;
    }
    aviso(hechos === lote.length ? (hechos === 1 ? '1 foto actualizada. Ya se ve en la tienda.' : `${hechos} fotos actualizadas. Ya se ven en la tienda.`) : hechos ? `Se actualizaron ${hechos}. Faltan ${lote.length - hechos}: tocá “Actualizar recortes” y sigue desde ahí.` : 'No se pudo actualizar. Revisá tu conexión y probá de nuevo.');
    if (d.open) d.close(); alTerminar();
  };
}

// Aviso en la pestaña de perfumes, mientras quede alguno por subir.
export async function avisar(caja, { subirCara, alTerminar }) {
  const n = (await pendientes()).length, m = (await porMejorar().catch(() => [])).length; if (!caja) return;
  caja.innerHTML = (m ? `<div><p><b>${m === 1 ? 'Hay 1 recorte nuevo' : `Hay ${m} recortes nuevos`}.</b> Bordes rectos, limpios y en alta definición. Cambia solo la foto: tus precios y datos quedan igual.</p><button class="btn chico" type="button" data-pulir>Actualizar recortes</button></div>` : '') + (n ? `<div><p><b>${n === 1 ? 'Hay 1 perfume listo' : `Hay ${n} perfumes listos`} para subir.</b> Salen del video de tu Instagram, con foto y ficha completa.</p><button class="btn chico" type="button" data-cargar>Cargar perfumes</button><button class="enlace" type="button" data-no>No mostrar más</button></div>` : '');
  if (m) $('[data-pulir]', caja).onclick = () => pulir({ subirCara, alTerminar }).catch(e => { console.error(e); aviso('No se pudo abrir. Probá de nuevo.'); });
  if (!n) return;
  $('[data-cargar]', caja).onclick = () => cargar({ subirCara, alTerminar }).catch(e => { console.error(e); aviso('No se pudo abrir. Probá de nuevo.'); });
  $('[data-no]', caja).onclick = async () => { if (await confirmar('¿Ocultar estos perfumes? No se van a volver a ofrecer en este equipo.', 'Ocultar')) { ocultar(); caja.innerHTML = ''; } };
}

async function cargar({ subirCara, alTerminar }) {
  const ps = await pendientes(); if (!ps.length) return alTerminar();
  const d = ventana(`<h2>Cargar perfumes</h2><p class="nota">Cada uno entra con su foto recortada en alta definición, sus notas y su descripción. Destildá los que no vendas. Sin precio se ven con “Consultar precio” y te escriben por WhatsApp.</p>
    <label for="cg-sec"><span>Sección</span><select id="cg-sec">${opciones(SECCIONES.map(s => [s.id, s.nombre]), 'originales')}</select></label>
    <button class="enlace" type="button" data-todos></button>
    <div class="carga">${ps.map(c => `<label><input type="checkbox" value="${esc(c.id)}" checked><img src="carga/${esc(c.archivo)}.webp" alt="" loading="lazy" decoding="async" style="-webkit-mask-image:url(carga/${esc(c.archivo)}.png);mask-image:url(carga/${esc(c.archivo)}.png)"><b>${esc(c.nombre)}</b><small>${esc([c.marca, c.ml && c.ml + ' ml'].filter(Boolean).join(', '))}</small></label>`).join('')}</div>
    <div class="pegado cg-pie"><progress max="1" value="0" hidden></progress><p class="nota" role="status"></p><button class="btn" type="button" data-ok></button></div>`);
  const cajas = $$('.carga input', d), bt = $('[data-ok]', d), td = $('[data-todos]', d), est = $('.cg-pie .nota', d), bar = $('progress', d); let sigue = true;
  const cuenta = () => { const n = cajas.filter(x => x.checked).length; bt.disabled = !n; bt.textContent = n === 1 ? 'Cargar 1 perfume' : `Cargar ${n} perfumes`; td.textContent = n ? 'Destildar todos' : 'Tildar todos'; }; cuenta();
  cajas.forEach(x => { x.onchange = cuenta; }); td.onclick = () => { const v = !cajas.some(x => x.checked); cajas.forEach(x => { x.checked = v; }); cuenta(); };
  d.addEventListener('close', () => { sigue = false; });
  bt.onclick = async () => {
    const van = ps.filter(c => cajas.some(x => x.checked && x.value === c.id)), sec = $('#cg-sec', d).value, replica = sec !== 'originales'; let hechos = 0, mal = 0;
    [bt, td, $('#cg-sec', d), ...cajas].forEach(x => { x.disabled = true; }); bar.hidden = false; bar.max = van.length;
    // De a 4, y cada grupo queda guardado: si se corta, la próxima vez sigue desde ahí.
    for (let i = 0; i < van.length && sigue; i += 4) {
      est.textContent = `Cargando ${i + 1} de ${van.length}. Dejá esta pantalla abierta.`;
      const listos = (await Promise.all(van.slice(i, i + 4).map(async c => { try {
        const [src, sil] = await Promise.all([aData(`carga/${c.archivo}.webp`), aData(`carga/${c.archivo}.png`)]), [foto, hd] = await subirCara(src, sil);
        return { id: c.id, nombre: c.nombre, marca: c.marca, seccion: sec, genero: c.genero, ml: c.ml, precio: 0, descripcion: detalle(c, replica), salida: c.salida, corazon: c.corazon, fondo: c.fondo, familia: c.familia, siente: c.siente, momento: c.momento, dura: '', foto, hd, atras: '', atrasHd: '', volumen: true, disponible: true, corte: 2 };
      } catch (e) { mal++; console.error(e); return null; } }))).filter(Boolean);
      try { if (listos.length) await E.motor.cambiar(t => { t.productos.push(...listos.filter(n => !t.productos.some(p => p.id === n.id))); }); hechos += listos.length; }
      catch (e) { mal += listos.length; console.error(e); listos.forEach(p => [p.foto, p.hd].forEach(id => E.motor.borrarFoto(id).catch(() => {}))); }
      bar.value = i + 4; if (mal >= 4 && !hechos) break;
    }
    if (hechos < van.length) aviso(hechos ? `Se cargaron ${hechos}. Faltan ${van.length - hechos}: tocá “Cargar perfumes” y sigue desde ahí.` : 'No se pudo cargar. Revisá tu conexión y probá de nuevo.');
    else { ocultar(); aviso(hechos === 1 ? '1 perfume cargado. Ya se ve en la tienda.' : `${hechos} perfumes cargados. Ya se ven en la tienda.`); }
    if (d.open) d.close(); alTerminar();
  };
}
