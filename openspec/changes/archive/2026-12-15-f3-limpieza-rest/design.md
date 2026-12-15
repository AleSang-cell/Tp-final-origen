# Design

## Context

Estado verificado en `main` (`900d3db`):

- El front solo usa `/graphql`, `/api/csrf-token` y `/api/admin/imagenes` (`tp4-front.test.ts`, CA-7).
- `tests/legacy/` tiene 57 tests: 28 funcionales y 29 de seguridad. `test:seguridad` está en rojo sin Docker por uno de ellos (`pg_roles`).
- `tests/integracion/imagenes.test.ts` es el único test fuera de `tests/legacy/` que pide una ruta REST que se borra.

Se simuló la limpieza en una copia del repositorio, con los tests de CA-5 a CA-10 en borrador y la corrección del límite:

| Comprobación | Resultado |
|---|---|
| `npm test` y `npm run test:seguridad` | en verde; CA-16 de `f3-tp4-infra` omitido, sin ningún rojo |
| `npm run typecheck` y `npm run check:security` | sin errores; 41 de 41, sin el aviso de CFG-03 |
| `npm run test:e2e` | 2 de 2 |
| Rutas viejas con los cinco métodos | 404 |

## Goals / Non-Goals

**Goals:**

- Una sola API: GraphQL, más las tres rutas REST acordadas.
- No perder ninguna comprobación del TP4 que siga teniendo sentido.
- No reabrir la falla 12 al borrar `express-rate-limit`.

**Non-Goals:**

- Borrar funciones de `services/`, columnas o tablas. Son de Kloster y de Gian: va la lista.
- Cambiar el SDL, los topes o los mensajes.
- Reescribir VULNERABILIDADES.md y GUIA-PRACTICA.md: describen el TP4 y sus rutas.

## Decisions

### `src/app.ts`

- Salen los siete imports y montajes.
- **Sale `app.use('/api', verificarCsrf)`.** Si queda, un POST a una ruta borrada responde 403 y no 404. No deja nada sin proteger: `imagenes.routes.ts` ya llama a `verificarCsrf` por su cuenta, y `/graphql` tiene sus propios controles (`f3-csrf`). Riesgo: ver abajo.
- **Salen `express.json` y `express.urlencoded` globales.** GraphQL y las imágenes tienen su parser. Sin ellos, el cuerpo de una ruta inexistente no se lee (CA-2).
- Queda tal cual `app.use('/api', rutaNoEncontrada)`: lo usan CA-8 de `f3-tp4-infra` y los tests de `f3-check-security`.

### Lo que queda sin uso

| Qué | Se hace |
|---|---|
| `src/validacion.ts` | se borra: solo lo usaban las rutas |
| `RUTAS_EXENTAS` (`/api/auth/login`) en `csrf.ts` | se borra |
| `_csrf` en el cuerpo y en la URL, en `csrf.ts` | se borra: el front usa la cabecera, y un token en la URL queda en logs e historial (CA-4) |
| `req.sesion` en `auth.ts` y `tipos.ts` | se borra: se asigna y nadie lo lee |
| `express-rate-limit` | se quita de `package.json` |
| `requiereSesion`, `requiereRol`, `verificarCsrf`, `manejadorErrores`, `rutaNoEncontrada` | **quedan**: los usan las imágenes y el 404 |
| Comentarios que nombran rutas borradas en `auth.ts`, `csrf.ts`, `imagenes.routes.ts` e `intentos.service.ts` | se actualizan |

**Para Kloster y Gian.** Estas funciones quedan sin nadie que las llame. No se borran acá:

| Dominio | Funciones | Nota |
|---|---|---|
| Kloster, `pedidos.service.ts` | `crear`, `listar`, `obtenerConItems`, `cambiarEstado` | `crear` la usa `tests/unit/mesas.test.ts` (CA-18 de `f1-pedidos-crear`, «REST sigue creando pedidos»): para borrarla, primero se corrige esa spec |
| Kloster, esquema SQL | columna `pedidos.mesa` (texto) | `f1-pedidos-crear` la conservaba hasta el cierre |
| Gian, `catalogo.service.ts` | `obtener`, `variedades` | |
| Gian, `comentarios.service.ts` | `listar`, `eliminar` | |
| Gian, `reportes.service.ts` | `facturacion`, `cantidadVendidaPorTipo`, `masVendido`, `ventasPorVariedad`, `ticketPromedio` | las reemplazó `resumenVentas` y `ventasPorOrigen` |

Los comentarios «FALLA» de esos archivos describen el TP4 original y tampoco se tocan.

### Límite de intentos: REST y GraphQL

| | REST (`auth.routes.ts`) | GraphQL (`intentos.service.ts`) | ¿Debilita? |
|---|---|---|---|
| Tope por cuenta | 5 fallos, clave IP + usuario | igual | no |
| Tope por IP | 30 fallos | igual | no |
| Ventana | 15 minutos desde el primer fallo | igual | no |
| Qué cuenta | peticiones HTTP | cada `login` que se ejecuta, también con alias | no, es más estricto |
| Usuario en la clave | minúsculas, hasta 64 caracteres | igual, y además recortado | no |
| Login correcto | no consume cupo | igual | no |
| Datos faltantes | cuentan como fallo | no cuentan: no se compara ninguna contraseña | no |
| Intento ya bloqueado | suma al contador por IP | no suma | no: tampoco se compara una contraseña |
| **Peticiones simultáneas** | cuenta al llegar: **5 comparaciones** | cuenta después de comparar: **más de 5** | **sí** |
| Respuesta | HTTP 429 y `RateLimit-*` | HTTP 200 con `TOO_MANY_REQUESTS` | no |
| Almacenamiento | memoria del proceso | igual | no |

Medición, con contraseñas equivocadas enviadas a la vez y contando las llamadas a `usuarios.autenticar`:

| Caso | Base en memoria | PostgreSQL 16 | Con la corrección |
|---|---|---|---|
| GraphQL, 60 a una cuenta | 9 | 10 | 5 |
| GraphQL, 60 usuarios desde una IP | 30 | 31 | 30 |
| REST, 20 a una cuenta | 5 | 5 | — |

La causa es que `login` consulta `estaBloqueado` y recién registra el fallo cuando termina bcrypt. Todo lo que llega en ese intervalo pasa. Cuántas pasan depende de la velocidad del servidor, así que el tope no está garantizado.

**Corrección.** `login` reserva el lugar antes de comparar y lo devuelve si entra bien, que es lo que hacía `express-rate-limit` con `skipSuccessfulRequests`:

```ts
if (intentos.estaBloqueado(ip, usuario)) throw demasiadosIntentos();
intentos.registrarFallo(ip, usuario);               // reserva, sin await en el medio
const encontrado = await usuarios.autenticar(usuario, contrasena);
if (!encontrado) throw noAutenticado(MENSAJES_SESION.INCORRECTO);
intentos.devolverIntento(ip, usuario);              // función nueva del service
```

`devolverIntento` resta 1 en los contadores de cuenta y de IP solo si siguen vigentes y son mayores que 0, y borra la entrada si queda en 0 (sugerencia de Gian en el #61). Si no la borrara, quedaría un contador en 0 con el vencimiento del intento reservado, y la ventana del próximo fallo arrancaría más corta (CA-14).

Si la base falla, el intento queda contado, igual que en REST. AUTH-16 de `check:security` sigue valiendo: el resolver llama a `estaBloqueado` y a `registrarFallo`. Solo se actualiza su texto `detalle`, porque `registrarFallo` ahora va antes de comparar. Se probó que los tests de `f2-sesion` y `f3-falla-26` pasan sin cambios.

Alternativa descartada: dejar `express-rate-limit` delante de `/graphql`. Cuenta peticiones HTTP y no logins, y limitaría también el menú.

### Tabla de tests: viejo → nuevo

Armada leyendo cada test. **Migrado** quiere decir que faltaba parte y se agrega en este cambio antes de borrar. Rutas abreviadas: `res/` es `tests/resolvers/`, `int/` es `tests/integracion/`, `seg/` es `tests/seguridad/`.

**`funcionales/auth.test.ts`**

| Test viejo | Test nuevo | Nota |
|---|---|---|
| el login con credenciales válidas devuelve la sesión | `int/sesion-cookie` CA-1 | |
| GET /api/auth/yo devuelve el usuario de la sesión | `int/sesion-cookie` CA-14, `res/sesion` CA-12 | |
| un password incorrecto es rechazado | `res/sesion` CA-2 | |
| un usuario inexistente es rechazado | `res/sesion` CA-3 | |
| sin sesión, /api/auth/yo responde 401 | `res/sesion` CA-11 | cambia el contrato: `yo` es `null` |
| el logout responde 200 | `int/sesion-cookie` CA-14 | |

**`funcionales/pedidos.test.ts`**

| Test viejo | Test nuevo | Nota |
|---|---|---|
| POST /api/pedidos calcula el total del pedido | `res/pedidos-crear` CA-1 | el nombre del cliente ya no se envía: sale de la sesión |
| el total es la suma de calcularPrecio() por cantidad | `res/pedidos-crear` CA-2 | |
| GET /api/pedidos lista los pedidos de todas las mesas | `res/pedidos-cola` CA-4 y CA-7 | ahora exige rol (CA-5 y CA-6) |
| GET /api/pedidos/:id devuelve el pedido con sus items | `res/pedidos-seguir` CA-1 y CA-2 | |
| el estado de un pedido se puede actualizar | `res/pedidos-cola` CA-11 | ahora exige rol (CA-16 y CA-17) |

**`funcionales/productos.test.ts`**

| Test viejo | Test nuevo | Nota |
|---|---|---|
| GET /api/productos devuelve el catálogo completo | `res/productos` CA-1 | |
| el catálogo incluye café de los tres orígenes y pastelería | `res/reglas-tp4` CA-5 y CA-6, `res/productos` CA-3 y CA-6 | **migrado** |
| GET /api/productos?tipo=espresso devuelve los 9 espressos | `res/productos` CA-2 | |
| GET /api/productos?tipo=pasteleria devuelve 2 productos | `res/reglas-tp4` CA-6 | **migrado** |
| GET /api/productos?variedad=Colombia filtra por origen | `res/productos` CA-3 | |
| el precio final se calcula como costo del café + precio base | `res/reglas-tp4` CA-5 | **migrado**: nadie probaba 5020 |
| los precios del parcial se respetan en todo el catálogo | `res/reglas-tp4` CA-5 | **migrado**: faltaban tres de los seis precios |
| GET /api/productos/:id devuelve un producto | `res/productos` CA-13 | |
| GET /api/productos/:id inexistente devuelve 404 | `res/productos` CA-14 | cambia el contrato: `null` |

**`funcionales/reportes.test.ts`**

| Test viejo | Test nuevo | Nota |
|---|---|---|
| GET /api/reportes/facturacion devuelve el total facturado | `res/panel` CA-15 y CA-16 | |
| la facturación crece al crear un pedido | `res/reglas-tp4` CA-7 | **migrado**: `res/panel` inserta los pedidos por SQL |
| GET /api/reportes/cantidad-vendida agrupa por tipo | `res/panel` CA-15 | |
| GET /api/reportes/mas-vendido devuelve el producto más vendido | `res/panel` CA-15 y CA-16 | |
| GET /api/reportes/ventas-por-variedad filtra por origen | `res/admin` CA-8 | el contrato agrupa por origen y filtra por fecha |
| la página principal se sirve | `int/rutas-rest` CA-8 | **migrado**: `seg/tp4-infra` CA-1 no mira el contenido |
| el panel de administración se sirve | `int/rutas-rest` CA-8 | **migrado**: los tests del front leen el archivo, no lo piden |
| GET /api/salud responde ok | `int/endpoint` CA-4 | |

**`seguridad/seguridad-fuerza-bruta.test.ts`**

| Test viejo | Test nuevo | Nota |
|---|---|---|
| el login bloquea o limita los intentos repetidos | `seg/tp4-sesion` CA-6, `seg/tp4-login` CA-11 | |
| el login correcto sigue funcionando después de un bloqueo | `seg/tp4-sesion` CA-6, `tests/unit/intentos` CA-10 | el viejo aceptaba 200 o 429, así que no probaba nada |

**`seguridad/seguridad-login.test.ts`**

| Test viejo | Test nuevo | Nota |
|---|---|---|
| los mensajes de login son genéricos (sin enumeración de usuarios) | `res/sesion` CA-2 y CA-3 | |
| el login NO acepta el bypass con payload SQL | `seg/tp4-login` CA-9 | **migrado**: no había ninguna inyección contra `login` |
| el login NO acepta el payload que comenta la contraseña | `seg/tp4-login` CA-9 | **migrado**: ahora con `valentina`, porque la cuenta `admin` no existe |

**`seguridad/seguridad.test.ts`**

| Test viejo | Test nuevo | Nota |
|---|---|---|
| la búsqueda del catálogo NO se puede ampliar con SQL | `seg/tp4-catalogo` CA-19 | |
| el filtro por origen NO se puede ampliar con SQL | `seg/tp4-catalogo` CA-20 | |
| el filtro por mesa NO se puede ampliar con SQL | `seg/tp4-pedidos` CA-20 | |
| el reporte por origen NO filtra otras tablas con UNION | `tests/unit/admin-zod` CA-11 | los únicos textos del reporte son las fechas |
| la aplicación NO se conecta con un superusuario de la base | `seg/tp4-infra` CA-14 a CA-16 | |
| el servidor NO devuelve HTML sin escapar en los errores | `seg/tp4-infra` CA-8 y CA-9, `int/errores` CA-6 y CA-8 | |
| el login NO devuelve HTML sin escapar en el mensaje de error | `seg/tp4-sesion` CA-5 | |
| el cliente NO inserta datos con innerHTML | `seg/tp4-front` CA-6 | |
| existe un token anti-CSRF y las peticiones sin token se rechazan | `int/imagenes` CA-1 y CA-5, `int/csrf` CA-1 a CA-10, `int/rutas-rest` CA-3 y CA-4 | GraphQL no usa token: exige JSON y el mismo origen |
| no se aceptan cantidades negativas | `res/pedidos-crear` CA-8 | |
| no se aceptan cantidades no numéricas | `res/pedidos-crear` CA-10 | |
| no se aceptan reseñas sin límite de longitud | `tests/unit/resenas-zod` CA-5, `seg/tp4-resenas` CA-9 | |
| no se aceptan archivos ejecutables ni se escribe fuera de uploads | `int/imagenes` CA-6, CA-7 y CA-9 | |
| las contraseñas NO se guardan en texto plano | `seg/tp4-login` CA-10 | **migrado**: `seg/tp4-panel` CA-13 solo mira la contraseña nueva |
| la cookie de sesión lleva HttpOnly, Secure y SameSite | `seg/tp4-infra` CA-11 y CA-12 | |
| el identificador de sesión es aleatorio y no predecible | `seg/tp4-infra` CA-13 | |
| el logout invalida la sesión en el servidor | `int/sesion-cookie` CA-15 | |
| un usuario sin rol admin NO puede entrar al panel | `seg/tp4-admin` CA-2, `seg/tp4-panel` CA-1 | |
| un usuario NO puede cambiar su propio rol a admin | `seg/tp4-admin` CA-2, `res/admin` CA-5 | |
| el endpoint de conexión NO ejecuta el comando inyectado | `seg/tp4-admin` CA-14, `tests/unit/conexion` CA-13 y CA-14 | |
| el endpoint de conexión NO ejecuta un segundo comando encadenado | los mismos | |
| el endpoint de diagnóstico NO expone secretos | `int/rutas-rest` CA-1, `seg/tp4-infra` CA-5 y CA-6 | |
| la API NO devuelve stack traces al cliente | `seg/tp4-infra` CA-7, `tests/unit/format-error` | |
| el sitio envía cabeceras de seguridad | `seg/tp4-infra` CA-1 y CA-2 | |

**Total: 57. 47 ya tenían equivalente, 10 se migran, ninguno se borra sin reemplazo.** `tests/legacy/helpers.ts` no tiene tests y nadie más lo importa.

### Tests nuevos

| Archivo | Criterios | Nacen |
|---|---|---|
| `tests/integracion/rutas-rest.test.ts` | CA-1 a CA-4 y CA-8 | CA-1 a CA-4 en rojo, CA-8 en verde |
| `tests/resolvers/reglas-tp4.test.ts` | CA-5 a CA-7 | en verde |
| `tests/seguridad/tp4-login.test.ts` | CA-9 a CA-13 | CA-11 y CA-12 en rojo, los demás en verde |
| `tests/unit/intentos-devolucion.test.ts` | CA-14 | en rojo: `devolverIntento` no existe |

- Los que nacen en verde son regresiones: se comprueba que detectan la falla con un cambio temporal (tasks.md).
- CA-11 y CA-12 reemplazan `usuarios.autenticar` por una función que tarda y devuelve `null`, para que las 60 peticiones coincidan siempre y el test no dependa de bcrypt. Con esa demora, CA-12 también falla sin la corrección.

**`package.json`** (compartido): `test` pierde `tests/legacy/funcionales`, `test:seguridad` pierde `tests/legacy/seguridad` y sale `express-rate-limit`, también de `package-lock.json`. Después hay que correr `npm ci` y reconstruir el contenedor.

**SDL, loaders y Zod.** Sin cambios.

## Risks / Trade-offs

- **[Riesgo] Una ruta REST futura nacería sin CSRF**, porque ya no hay control global. → Se deja un comentario en `app.ts`. CA-1 no lo detecta; la regla es que quien agregue una ruta monte `verificarCsrf`, como las imágenes.
- **[Riesgo] Alguien usa REST desde Postman o un script propio.** → Se avisa al grupo. README.md pasa a describir GraphQL.
- **[Trade-off] Varios logins correctos y simultáneos de una cuenta ocupan lugares por un momento**, y el sexto puede recibir `TOO_MANY_REQUESTS`. → REST se comportaba igual, y alcanza con reintentar.
- **[Trade-off] Sin `Retry-After`.** → El front muestra el mensaje, no la cabecera.
- **Vuelta atrás:** revertir el PR. No hay cambios en la base.
