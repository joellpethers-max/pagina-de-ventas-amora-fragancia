// Pincel para corregir a mano el recorte automático.
import { cargar, lienzo } from './recorte.js';
import { $, ventana } from './util.js';
export async function retocar(foto, silueta) {
  const img = await cargar(foto), e = Math.min(1, 1024 / Math.max(img.width, img.height)), w = Math.round(img.width * e), h = Math.round(img.height * e);
  const s = lienzo(w, h), sx = s.getContext('2d'); if (silueta) sx.drawImage(await cargar(silueta), 0, 0, w, h);
  return new Promise(ok => {
    const d = ventana(`<h2>Retocar el recorte</h2><p class="nota">Lo que se ve en color es lo que se muestra. Lo rosado se saca.</p><div class="fila"><button class="btn chico" type="button" data-m="borrar" aria-pressed="true">Borrar fondo</button><button class="btn chico claro" type="button" data-m="sumar" aria-pressed="false">Recuperar perfume</button><button class="btn chico claro" type="button" data-atras>Deshacer</button><label for="r-tam">Pincel <input type="range" id="r-tam" min="4" max="120" value="36"></label></div><canvas id="r-l" width="${w}" height="${h}"></canvas><div class="pegado"><button class="btn" type="button" data-ok>Usar este recorte</button></div>`, 'ancha');
    const c = $('#r-l', d), x = c.getContext('2d'), f = lienzo(w, h), fx = f.getContext('2d'), pasos = []; let modo = 'borrar', ult = null, res = null;
    const ver = () => { x.globalAlpha = 1; x.drawImage(img, 0, 0, w, h); fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, w, h); fx.fillStyle = '#f3a9c1'; fx.fillRect(0, 0, w, h); fx.globalCompositeOperation = 'destination-out'; fx.drawImage(s, 0, 0); x.globalAlpha = .82; x.drawImage(f, 0, 0); };
    const trazo = ev => { const b = c.getBoundingClientRect(), k = w / b.width, p = [(ev.clientX - b.left) * k, (ev.clientY - b.top) * k]; sx.globalCompositeOperation = modo === 'borrar' ? 'destination-out' : 'source-over'; sx.lineCap = sx.lineJoin = 'round'; sx.lineWidth = $('#r-tam', d).value * k; sx.beginPath(); sx.moveTo(...(ult || p)); sx.lineTo(p[0] + .01, p[1]); sx.stroke(); ult = p; ver(); };
    c.onpointerdown = ev => { c.setPointerCapture(ev.pointerId); pasos.push(sx.getImageData(0, 0, w, h)); if (pasos.length > 12) pasos.shift(); trazo(ev); };
    c.onpointermove = ev => { if (ult) trazo(ev); }; c.onpointerup = c.onpointercancel = () => { ult = null; };
    d.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.m) { modo = b.dataset.m; d.querySelectorAll('[data-m]').forEach(y => { y.setAttribute('aria-pressed', y === b); y.classList.toggle('claro', y !== b); }); } else if ('atras' in b.dataset && pasos.length) { sx.putImageData(pasos.pop(), 0, 0); ver(); } else if ('ok' in b.dataset) { res = s.toDataURL('image/png'); d.close(); } });
    d.addEventListener('close', () => ok(res)); ver();
  });
}
