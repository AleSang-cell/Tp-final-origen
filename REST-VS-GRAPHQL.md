# REST vs. GraphQL

**La carga pasó de 2 a 2 peticiones. El cambio pasó de 3 a 1.** Para cargar la lista, ambos paneles comprueban la sesión y luego piden los pedidos. Para cambiar el estado, el panel GraphQL usa el ID y el estado confirmados por la mutación para actualizar la fila y el resumen. Así evita dos solicitudes en este caso. El conteo no mide latencia ni bytes transferidos.

## Comparación técnica

| Tema | REST en el TP4 | GraphQL en el final |
| --- | --- | --- |
| Caché HTTP | El listado usa `GET /api/pedidos`. La captura histórica no registra cabeceras. En una comprobación aparte de la ruta REST en `305c938` se observó `ETag` sin `Cache-Control`. | Los POST medidos devolvieron `Cache-Control: no-store` y `ETag`. La prueba deshabilitó la caché del navegador y no mide reutilización de respuestas. |
| Errores | El PATCH devuelve 200 en éxito, 400 para ID o estado inválido y 404 si el pedido no existe. | El cliente verifica el estado HTTP y `errors[].extensions.code`. Fuera del conteo, repetir la transición ya confirmada devolvió HTTP 200 con `BAD_USER_INPUT`. El cliente rechaza también los datos parciales con errores. |
| Imágenes | El panel usaba `POST /api/admin/subir-archivo` con nombre y contenido Base64 en JSON. | Sigue en REST. El cliente obtiene el token en `GET /api/csrf-token` y hace `POST /api/admin/imagenes` con sesión, cabecera CSRF `x-csrf-token` y JSON con `nombre` y `contenidoBase64`. La respuesta confirma URL y bytes. |

## Peticiones del panel de pedidos

Comparamos la misma tarea en el panel REST del TP4 y en el panel migrado. La medición usa el rol `admin` y separa la carga inicial del listado del cambio de estado. En GraphQL se repiten las mismas acciones con una sesión equivalente y un pedido de prueba en el mismo estado inicial.

### Preparación

Con Docker Desktop iniciado, correr `docker compose up -d --build` y `docker compose ps` desde la raíz del TP4. Entrar en `http://localhost:8080/admin.html?vista=pedidos` e iniciar sesión. Si se configuró otro `APP_PORT`, usar ese puerto. Tener listo un pedido de prueba en estado `abierto` antes de medir.

En DevTools → Network, activar **Fetch/XHR**, **Disable cache** y **Preserve log**. Hacer la prueba con la sesión ya iniciada. Al guardar la captura, dejar visibles los nombres, métodos y estados de las peticiones que se contaron.

Para repetir GraphQL, usar [la revisión medida](https://github.com/AleSang-cell/Tp-final-origen/commit/305c938db5e3b2f6e409ed805a0880264699a155) con las dependencias instaladas. En PowerShell, iniciar Express con `$env:NODE_ENV='test'`, `$env:DB_EN_MEMORIA='1'`, `$env:PORT='4187'` y `npm start` en líneas separadas. Usar `http://127.0.0.1:4187` y mantener la barra cerrada. Desde el sitio enviar un Espresso Mediano Colombia a la mesa 4 y verificar el número de pedido. Abrir `/admin.html?vista=pedidos` e ingresar como ADMIN. Esperar a que termine la actividad del login.

### Carga del listado

1. Con la sesión activa y la URL del panel de pedidos abierta, esperar a que termine la carga inicial de la sesión. Limpiar Network **justo antes de recargar la página**.
2. Recargar esa misma URL y esperar a que se vea el listado. El panel REST comprueba la sesión y carga Pedidos junto con otros datos del panel. Cambiar de pestaña por sí solo muestra el listado que ya se cargó.
3. Contar las peticiones de API necesarias para comprobar la sesión y mostrar el listado. Dejar fuera las peticiones independientes de resumen, productos, reportes y usuarios. Si una petición trae pedidos junto con otros datos, contarla una sola vez.

### Cambio de estado

1. Con el listado visible, esperar a que termine la actividad de la recarga. Limpiar Network **justo antes de cambiar el estado**.
2. Cambiar un solo pedido de `abierto` a `preparando` (en GraphQL, de `PENDIENTE` a `EN_PREPARACION`) y esperar a que el nuevo estado quede visible en el listado.
3. Contar las peticiones de API que haya causado el cambio, incluida la actualización del listado y cualquier petición de CSRF o reintento que aparezca en esa ventana.

La unidad de conteo es cada petición HTTP de API observada. Quedan fuera la navegación, los archivos estáticos y el login previo. Registrar método, ruta y estado HTTP para poder revisar el conteo. En GraphQL, anotar también el nombre de la operación cuando esté disponible.

### Registro

| Medición | Pantalla y acción | Rol | Criterio | Commit | Cantidad | Peticiones contadas | Captura en `docs/` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| REST · carga | `/admin.html?vista=pedidos` · recargar con sesión activa | `admin` | Sesión y carga del listado | `431a478` | 2 | `GET /api/auth/yo` (200), `GET /api/pedidos` (200) | [Captura de la carga](docs/mediciones/rest-carga-pedidos.png) |
| REST · cambio | Mismo panel · `abierto` → `preparando` | `admin` | Cambio, actualización y solicitudes auxiliares de la acción | `431a478` | 3 | `GET /api/csrf-token` (200), `PATCH /api/pedidos/2/estado` (200), `GET /api/pedidos` (200) | [Captura del cambio](docs/mediciones/rest-cambio-estado.png) |
| GraphQL · carga | `/admin.html?vista=pedidos` · recargar con sesión activa | `ADMIN` | Sesión y carga del listado | `305c938` | 2 | `POST /graphql` · `SesionPanel` (200), `POST /graphql` · `PedidosPanel` (200) | [Captura de la carga](docs/mediciones/graphql-carga-pedidos.png) |
| GraphQL · cambio | Mismo panel · `PENDIENTE` → `EN_PREPARACION` | `ADMIN` | Cambio del pedido 1 y solicitudes auxiliares | `305c938` | 1 | `POST /graphql` · `CambiarEstadoPanel` (200) | [Captura del cambio](docs/mediciones/graphql-cambio-estado.png) |

La medición REST se hizo en una instancia local del TP4 con datos de prueba. Las capturas muestran el panel después de cada acción y el registro Fetch/XHR obtenido con Playwright en Chromium, con caché deshabilitada y un registro por acción. En la carga se observaron 10 peticiones de API en total, de las cuales 2 entran en el conteo del listado. En el cambio se observaron 3, todas incluidas en el conteo.

En GraphQL se usó Chromium con Playwright, caché deshabilitada, Express y pg-mem. El registro Fetch/XHR se mantuvo a través de la navegación. Se vació antes de cada acción y se cerró con el estado confirmado y la red en reposo. De las cinco peticiones de recarga se excluyeron `ProductosPanel`, `Usuarios` y `ResumenVentas`, independientes del listado. Las cinco recibieron HTTP 200. Tras el cambio se observó únicamente la mutación, sin recarga, token ni reintento.
