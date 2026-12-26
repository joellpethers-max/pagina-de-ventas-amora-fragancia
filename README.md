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
- El correo del administrador está en `js/config.js` y en `firestore.rules`. El que protege de verdad es el de las reglas.
- Las fotos se achican y se guardan en Firestore, sin usar Storage.
- El cliente calcula el total en su navegador; el panel lo recalcula y avisa si no coincide.
- El pedido se guarda y se abre WhatsApp con todos los datos escritos hacia el número de la tienda; el cliente tiene que tocar enviar. El mensaje trae un enlace que abre el comprobante solo para el administrador.
- El comprobante es obligatorio: también lo exigen las reglas de Firestore.
- El pago es por transferencia con comprobante. La página no verifica que el dinero haya llegado: hay que mirarlo en el banco.
- La portada y el detalle de los perfumes sin foto son 3D (`js/escena.js`, con Three.js en `lib/three.js`). Si el equipo no tiene WebGL se ven los dibujos; si pide menos movimiento, el 3D queda quieto.
- **Búsqueda automática:** con una clave de Google Vision (panel, Pagos y envíos), al subir una foto `js/buscar.js` busca el mismo perfume en internet, sugiere el nombre, elige las fotos de costado (grosor) y de atrás (etiqueta) por forma, color e impresión, rehace el 3D y muestra lo encontrado para confirmar. Al subir varias juntas solo toma el grosor, y si dos fotos coinciden. La clave se guarda en `privado/claves`, que solo lee el administrador; conviene limitarla en Google Cloud a la API de Vision y al dominio de la tienda. Al agregarla hay que volver a publicar `firestore.rules`.
- **Perfume real por piezas:** `js/piezas.js` mide la foto, separa tapa, cuello, vidrio, líquido y etiqueta, y reconstruye cada pieza con su material. En el producto se guardan las medidas (`real`) y la etiqueta como imagen; los clientes no analizan nada. La foto de costado solo se usa para medir el grosor. Si un frasco no se puede separar, queda la foto con volumen.
- **Fotos a 3D automático:** al subir una foto, `js/recorte.js` separa el perfume del fondo en el navegador del administrador (modelo U²-Netp, Apache 2.0, en `lib/ia/`), ajusta el borde en HD y `js/foto3d.js` arma el objeto con los colores exactos de la foto. `js/estudio.js` busca el perfume en la foto original, recorta alrededor para no perder definición, corrige la luz si el fondo es blanco y, si no hay foto de atrás, deduce el dorso (mismo frasco sin etiqueta, marcado como ilustrativo). Todo es gratis y local. `js/retoque.js` es el pincel para corregir. Cada cara se guarda en dos tamaños: liviana para la vitrina y HD (1600 px) para el detalle.

## Pruebas (solo para desarrollo)
En `pruebas/`: `npm install`, después, desde la raíz y en terminales separadas:
- `python3 -m http.server 8123`
- `pruebas/node_modules/.bin/firebase emulators:start --project demo-amora --only auth,firestore` (necesita Java)
- `node pruebas/reglas.mjs` prueba las reglas; `node pruebas/compra.mjs demo` y `node pruebas/compra.mjs fb` hacen una compra completa.

`npm run firebase` y `npm run three` vuelven a generar las librerías de `lib/`.
