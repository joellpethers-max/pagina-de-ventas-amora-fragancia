// Guarda y lee los datos. Dos motores con la misma forma: demostración (navegador) y Firebase.
import { CONFIG } from './config.js';
import { TIENDA_VACIA, nuevoId } from './util.js';
import { EJEMPLO } from './ejemplo.js';

const completar = t => {
  const v = TIENDA_VACIA();
  const ajustes = { ...v.ajustes, ...t?.ajustes };
  ajustes.whatsapp ||= v.ajustes.whatsapp; // sin número no llegarían los pedidos
  return { ...v, ...t, perso: { ...v.perso, ...t?.perso }, ajustes };
};

function motorDemo() {
  const leer = (k, d) => { try { return JSON.parse(localStorage.getItem('amora.' + k)) ?? d; } catch { return d; } };
  const poner = (k, v) => { try { localStorage.setItem('amora.' + k, JSON.stringify(v)); } catch { throw new Error('El navegador no tiene más espacio para la demostración.'); } };
  // Las fotos HD no entran en localStorage: van a IndexedDB.
  const caja = new Promise((ok, mal) => { const r = indexedDB.open('amora', 1); r.onupgradeneeded = () => r.result.createObjectStore('fotos'); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); }); caja.catch(() => {});
  const fotos = async (modo, fn) => { const tx = (await caja).transaction('fotos', modo), r = fn(tx.objectStore('fotos')); return new Promise((ok, mal) => { tx.oncomplete = () => ok(r.result); tx.onerror = tx.onabort = () => mal(new Error('El navegador no tiene más espacio para la demostración.')); }); };
  const leerFoto = id => fotos('readonly', s => s.get(id)).catch(() => null);
  let t = completar(leer('tienda', null) || EJEMPLO()), admin = false, alTienda, alAdmin, alPedidos;
  return {
    demo: true,
    async iniciar(fT, fA) { alTienda = fT; alAdmin = fA; fT(t); fA(false); },
    async entrar() { admin = true; alAdmin(true); },
    async salir() { admin = false; alAdmin(false); },
    async cambiar(fn) { const c = structuredClone(t); fn(c); poner('tienda', c); t = c; alTienda(t); },
    async subirFoto(data, silueta) { const id = nuevoId(); await fotos('readwrite', s => s.put({ data, silueta }, id)); return id; },
    async silueta(id) { return (await leerFoto(id))?.silueta ?? leer('sil.' + id, null); },
    async foto(id) { return (await leerFoto(id))?.data ?? leer('foto.' + id, null); },
    async borrarFoto(id) { await fotos('readwrite', s => s.delete(id)); try { localStorage.removeItem('amora.foto.' + id); localStorage.removeItem('amora.sil.' + id); } catch {} },
    async privado() { return leer('privado', {}); },
    async guardarPrivado(v) { poner('privado', v); },
    async crearPedido(p, comp) {
      const id = nuevoId(20), ps = leer('pedidos', []);
      poner('comp.' + id, comp);
      ps.unshift({ ...p, id, estado: 'nuevo', fecha: Date.now() }); poner('pedidos', ps); alPedidos?.(ps);
      return id;
    },
    verPedidos(f) { alPedidos = f; f(leer('pedidos', [])); return () => { alPedidos = null; }; },
    async estadoPedido(id, estado) { const ps = leer('pedidos', []); ps.find(p => p.id === id).estado = estado; poner('pedidos', ps); alPedidos?.(ps); },
    async comprobante(id) { return leer('comp.' + id, null); },
  };
}

async function motorFirebase() {
  const F = await import('../lib/firebase.js');
  const app = F.initializeApp(CONFIG.firebase), auth = F.getAuth(app);
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  const emulador = CONFIG.emulador && location.hostname === 'localhost'; // solo para pruebas en la compu
  if (emulador) { F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  const ref = F.doc(db, 'publico', 'tienda');
  const leerFoto = async id => { // una foto nunca cambia de contenido: si ya está guardada en el equipo no se vuelve a bajar
    const r = F.doc(db, 'fotos', id), s = await F.getDocFromCache(r).catch(() => null);
    return (s?.exists() ? s : await F.getDoc(r)).data();
  };
  const esAdmin = u => !!u && u.emailVerified && u.email?.toLowerCase() === CONFIG.admin;
  return {
    demo: false,
    async iniciar(fT, fA, fE) {
      F.onSnapshot(ref, s => { if (s.exists() || !s.metadata.fromCache) fT(completar(s.data())); }, fE);
      F.onAuthStateChanged(auth, u => fA(esAdmin(u)));
    },
    async entrar() {
      const prov = new F.GoogleAuthProvider(); prov.setCustomParameters({ prompt: 'select_account' });
      const r = emulador
        ? await F.signInWithCredential(auth, F.GoogleAuthProvider.credential(JSON.stringify({ sub: window.correoPrueba || 'admin', email: window.correoPrueba || CONFIG.admin, email_verified: true })))
        : await F.signInWithPopup(auth, prov);
      if (!esAdmin(r.user)) { await F.signOut(auth); throw new Error('Esa cuenta no tiene acceso al panel.'); }
    },
    salir: () => F.signOut(auth),
    // Transacción: dos pestañas abiertas del panel no se pisan los cambios.
    cambiar: fn => F.runTransaction(db, async tx => { const t = completar((await tx.get(ref)).data()); fn(t); tx.set(ref, JSON.parse(JSON.stringify(t))); }),
    async subirFoto(data, silueta) { const id = nuevoId(); await F.setDoc(F.doc(db, 'fotos', id), { data, silueta: silueta || null }); return id; },
    async foto(id) { return (await leerFoto(id))?.data ?? null; },
    async silueta(id) { return (await leerFoto(id))?.silueta ?? null; },
    borrarFoto: id => F.deleteDoc(F.doc(db, 'fotos', id)),
    async privado() { return (await F.getDoc(F.doc(db, 'privado', 'claves'))).data() || {}; }, // solo lo lee el administrador
    guardarPrivado: v => F.setDoc(F.doc(db, 'privado', 'claves'), v),
    crearPedido(p, comp) {
      const id = nuevoId(20);
      return F.runTransaction(db, async tx => {
        tx.set(F.doc(db, 'pedidos', id), { ...p, estado: 'nuevo', fecha: F.serverTimestamp() });
        tx.set(F.doc(db, 'comprobantes', id), { data: comp });
        return id;
      });
    },
    verPedidos: (f, fE) => F.onSnapshot(F.query(F.collection(db, 'pedidos'), F.orderBy('fecha', 'desc'), F.limit(200)),
      s => f(s.docs.map(d => ({ ...d.data(), id: d.id, fecha: d.data().fecha?.toMillis?.() ?? Date.now() }))), fE),
    estadoPedido: (id, estado) => F.updateDoc(F.doc(db, 'pedidos', id), { estado }),
    async comprobante(id) { return (await F.getDoc(F.doc(db, 'comprobantes', id))).data()?.data ?? null; },
  };
}
export const crearMotor = () => CONFIG.firebase ? motorFirebase() : motorDemo();
