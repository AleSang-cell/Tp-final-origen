# REST vs. GraphQL

## Comparación técnica

| Tema | REST en el TP4 | GraphQL en el final |
| --- | --- | --- |
| Caché HTTP | El listado usa `GET /api/pedidos`. Pendiente observar las cabeceras y el comportamiento con caché. | Pendiente de documentar la política y verificarla. |
| Códigos de estado | La ruta de cambio de estado devuelve `200` en éxito, `400` para un ID o estado inválido y `404` si el pedido no existe. | Pendiente de registrar el estado HTTP y los códigos en `errors[].extensions.code`. |
| Subida de archivos | El panel envía nombre y contenido en Base64 en un JSON a `POST /api/admin/subir-archivo`. | Pendiente de documentar el flujo elegido para el final. |

Referencias del TP4 — [panel de administración](src/public/js/admin.js) y [rutas de pedidos](src/routes/pedidos.routes.ts).

## Peticiones del panel de pedidos

Comparamos la misma tarea en el panel REST del TP4 y en el panel migrado. La propuesta usa el rol `admin` y separa la carga inicial del listado del cambio de estado. En GraphQL se repiten las mismas acciones con una sesión equivalente y un pedido de prueba en el mismo estado inicial.

### Preparación

Con Docker Desktop iniciado, correr `docker compose up -d --build` y `docker compose ps` desde la raíz del TP4. Entrar en `http://localhost:8080/admin.html?vista=pedidos` e iniciar sesión. Si se configuró otro `APP_PORT`, usar ese puerto. Tener listo un pedido de prueba en estado `abierto` antes de medir.

En DevTools → Network, activar **Fetch/XHR**, **Disable cache** y **Preserve log**. Hacer la prueba con la sesión ya iniciada. Al guardar la captura, dejar visibles los nombres, métodos y estados de las peticiones que se contaron.

### Carga del listado

1. Con la sesión activa y la URL del panel de pedidos abierta, esperar a que termine la carga inicial de la sesión. Limpiar Network **justo antes de recargar la página**.
2. Recargar esa misma URL y esperar a que se vea el listado. El panel REST comprueba la sesión y carga Pedidos junto con otros datos del panel. Cambiar de pestaña por sí solo muestra el listado que ya se cargó.
3. Contar las peticiones de API necesarias para comprobar la sesión y mostrar el listado. Dejar fuera las peticiones independientes de resumen, productos, reportes y usuarios. Si una petición trae pedidos junto con otros datos, contarla una sola vez.

### Cambio de estado

1. Con el listado visible, esperar a que termine la actividad de la recarga. Limpiar Network **justo antes de cambiar el estado**.
2. Cambiar un solo pedido de `abierto` a `preparando` y esperar a que el nuevo estado quede visible en el listado.
3. Contar las peticiones de API que haya causado el cambio, incluida la actualización del listado y cualquier petición de CSRF o reintento que aparezca en esa ventana.

La unidad de conteo es cada petición HTTP de API observada. Quedan fuera la navegación, los archivos estáticos y el login previo. Registrar método, ruta y estado HTTP para poder revisar el conteo. En GraphQL, anotar también el nombre de la operación cuando esté disponible.

### Registro

| Medición | Pantalla y acción | Rol | Criterio | Commit | Cantidad | Peticiones contadas | Captura en `docs/` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| REST · carga | `/admin.html?vista=pedidos` · recargar con sesión activa | `admin` | Sesión y carga del listado | `431a478` | 2 | `GET /api/auth/yo` (200), `GET /api/pedidos` (200) | [Captura de la carga](docs/mediciones/rest-carga-pedidos.png) |
| REST · cambio | Mismo panel · `abierto` → `preparando` | `admin` | Cambio, actualización y solicitudes auxiliares de la acción | `431a478` | 3 | `GET /api/csrf-token` (200), `PATCH /api/pedidos/2/estado` (200), `GET /api/pedidos` (200) | [Captura del cambio](docs/mediciones/rest-cambio-estado.png) |
| GraphQL · carga | Panel migrado · recargar con sesión activa | Pendiente · Fase 4 | Sesión y carga del listado | Pendiente · Fase 4 | Pendiente · Fase 4 | Pendiente · Fase 4 | Pendiente · Fase 4 |
| GraphQL · cambio | Panel migrado · `abierto` → `preparando` | Pendiente · Fase 4 | Cambio, actualización y solicitudes auxiliares de la acción | Pendiente · Fase 4 | Pendiente · Fase 4 | Pendiente · Fase 4 | Pendiente · Fase 4 |

La medición REST se hizo en una instancia local del TP4 con datos de prueba. Las capturas muestran el panel después de cada acción y el registro Fetch/XHR obtenido con Playwright en Chromium, con caché deshabilitada y un registro por acción. En la carga se observaron 10 peticiones de API en total, de las cuales 2 entran en el conteo del listado. En el cambio se observaron 3, todas incluidas en el conteo.
