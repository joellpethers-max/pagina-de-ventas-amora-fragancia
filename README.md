# Tienda Amora Fragancia

Página estática (sin compilar) con Firebase para datos e ingreso del administrador.

## Puesta en marcha
1. En https://console.firebase.google.com crear un proyecto.
2. Authentication: activar **Google**. En "Dominios autorizados" agregar el dominio donde se publica la página.
3. Firestore Database: crear la base en modo producción. En **Reglas**, pegar el contenido de `firestore.rules` y publicar.
4. Configuración del proyecto, "Tus apps", Web: copiar los datos en `js/config.js` (reemplaza `firebase: null`).
5. Subir la carpeta a un hosting con HTTPS (sin HTTPS el navegador no da la ubicación).
6. Entrar con "Administrador" y completar "Pagos y envíos".

Sin el paso 4 la página queda en modo demostración: productos inventados y panel abierto, con datos que solo existen en ese navegador.

## Cómo funciona
- Los correos de los administradores están en `js/config.js` y en `firestore.rules`. Los que protegen de verdad son los de las reglas, que se publican a mano en Firebase.
- Las fotos se achican y se guardan en Firestore, sin usar Storage.
- El cliente calcula el total en su navegador; el panel lo recalcula y avisa si no coincide.
- El pedido se guarda y se abre WhatsApp con todos los datos escritos hacia el número de la tienda; el cliente tiene que tocar enviar. El mensaje trae un enlace que abre el comprobante solo para el administrador.
- El comprobante es obligatorio: también lo exigen las reglas de Firestore.
- El pago es por transferencia con comprobante. La página no verifica que el dinero haya llegado: hay que mirarlo en el banco.
- **Seguimiento:** `#seguimiento-CODIGO` muestra estado, productos y notas en vivo (`js/seguir.js`). La copia pública está en `seguimiento/{codigo}` y no lleva nombre, teléfono, dirección ni montos. El administrador publica las notas desde Pedidos. Necesita publicar `firestore.rules`; sin eso los pedidos entran igual, pero sin seguimiento.
- **Recorte con pincel** (`js/retoque.js`, `recortarMarcado` en `js/recorte.js`): el administrador pinta más o menos el perfume y el borde se busca solo, sumando lo pintado, el modelo U²-Netp y los colores. Todo pasa en su navegador.
- La portada es 3D (`js/escena.js`, con Three.js en `lib/three.js`): al bajar, la cámara recorre un frasco por sección. Si el equipo no tiene WebGL se ven los dibujos; si pide menos movimiento, no hay recorrido.
- **Foto viva:** cada perfume se muestra con su foto real recortada, sin reconstruirla (`js/viva.js`): se inclina con el dedo, tiene sombra, reflejo y brillo, se acerca, rocía y se da vuelta si hay foto de atrás. Un perfume sin foto usa un frasco dibujado.
- **Recorte automático:** al subir una foto, `js/estudio.js` busca el perfume en la foto original, recorta alrededor para no perder definición y corrige la luz si el fondo es blanco; `js/recorte.js` separa el fondo en el navegador del administrador (modelo U²-Netp, Apache 2.0, en `lib/ia/`). Todo es gratis y local. `js/retoque.js` es el pincel para corregir. Cada cara se guarda en dos tamaños: liviana para la vitrina y HD (1600 px) para el detalle.

## Poner en línea
En https://shell.cloud.google.com, con la cuenta dueña del proyecto de Firebase:
`rm -rf ~/amora && git clone --depth 1 https://github.com/joellpethers-max/pagina-de-ventas-amora-fragancia ~/amora && cd ~/amora && firebase deploy --only hosting --project amora-fragancia`

Queda en https://amora-fragancia.web.app. Hay que repetirlo después de cada cambio del código; los perfumes, precios y pedidos se actualizan solos.

## Pruebas (solo para desarrollo)
En `pruebas/`: `npm install`, después, desde la raíz y en terminales separadas:
- `python3 -m http.server 8123`
- `pruebas/node_modules/.bin/firebase emulators:start --project demo-amora --only auth,firestore` (necesita Java)
- `node pruebas/reglas.mjs` prueba las reglas; `node pruebas/compra.mjs demo` y `node pruebas/compra.mjs fb` hacen una compra completa.

`npm run firebase` y `npm run three` vuelven a generar las librerías de `lib/`.
- **Diseñadores** (`js/marcas.js`): cada perfume original va solo a su marca (campo Diseñador del panel de Paraguay, o su descripción). La lista `ORDEN` decide qué marcas van arriba. Las réplicas no llevan marca.
- **Fotos rápidas** (`js/taller.js`, `js/obrero.js`, `js/silueta.js`): el recorte se hace en segundo plano y queda guardado en el equipo; la ficha abre con la foto liviana y pasa sola a la de alta definición.
- **Notas sin foto** (`js/buscanotas.js`): el panel busca fotos con licencia libre en Openverse y Wikimedia Commons, las recorta en el equipo y, con la clave de IA, elige la mejor. Quedan en `publico/tienda.notas` (con autor y licencia) y en `fotos/`; Argentina las lee de ahí. La IA también completa la ficha desde el nombre o la descripción.
- **Volver** (`js/volver.js`): cada ficha abierta es un paso del historial y cada pantalla recuerda la tarjeta donde quedó la persona.
