// Lo único que hay que completar a mano. Con "firebase: null" la tienda funciona en
// modo demostración: todo se guarda solo en el navegador de quien la mira.
// La configuración de Firebase es pública por diseño; la seguridad está en firestore.rules.
export const CONFIG = {
  firebase: null, // { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." }
  admin: 'joellpethers@gmail.com', // si cambia, cambiarlo también en firestore.rules
};
