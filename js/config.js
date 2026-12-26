// Conexión de la tienda. Con "firebase: null" la tienda funciona en
// modo demostración: todo se guarda solo en el navegador de quien la mira.
// La configuración de Firebase es pública por diseño; la seguridad está en firestore.rules.
export const CONFIG = {
  firebase: {
    apiKey: 'AIzaSyBbubShyVQUqbQmgl7Yf3ChyEUZwRDsY74', authDomain: 'amora-fragancia.firebaseapp.com', projectId: 'amora-fragancia',
    storageBucket: 'amora-fragancia.firebasestorage.app', messagingSenderId: '873579450655', appId: '1:873579450655:web:b646fca9e00dc5ce0de02a',
  },
  admins: ['joellpethers@gmail.com', 'angelesramirez09.fleitas@gmail.com'], // en minúsculas; si cambia, cambiarlo también en firestore.rules
};
