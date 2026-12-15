## Context

`POST /api/admin/subir-archivo` (TP4) ya valida extensión, tamaño, firma y nombre. Está montada dentro de `adminRoutes`, que exige sesión y rol admin, y detrás de `verificarCsrf`. El `express.json({ limit: '1mb' })` global corre antes que el `express.json({ limit: '3mb' })` propio de la ruta, así que el límite real es 1 MB de JSON.

## Goals / Non-Goals

**Goals:** la ruta `POST /api/admin/imagenes` con el contrato que va a usar el front.

**Non-Goals:** el transporte en `graphql.js` y el formulario del panel (Naza); borrar la ruta vieja (Alejo, en el cierre).

## Decisions

- `imagenes.routes.ts` arma un router con, en este orden: `express.json({ limit: '3mb' })`, `verificarCsrf`, `requiereSesion`, `requiereRol('admin')` y el manejador de `POST /`.
- `detectarTipoImagen`, `EXTENSIONES_PERMITIDAS` y `TAMANO_MAX` se copian de `admin.routes.ts`. En el cierre, al borrar la ruta vieja, quedan solo acá.
- En `src/app.ts` se agrega `app.use('/api/admin/imagenes', imagenesRoutes);` justo después de `montarGraphQL(app)` y antes del `express.json` global. Como queda antes de `app.use('/api', verificarCsrf)`, el router aplica `verificarCsrf` por su cuenta.
- La respuesta mantiene la forma del TP4 sin el campo `mensaje`: `{ url, bytes }` o `{ error }`.

### Tests

| Archivo | Nivel | Criterios |
| --- | --- | --- |
| `tests/integracion/imagenes.test.ts` | HTTP (Supertest con `request.agent(app)`) | CA-1 a CA-9 |

Los tests usan la carpeta de uploads de la configuración y borran, al terminar cada test, los archivos que guardaron (`config.uploadsDir` se lee al arrancar, así que no se puede cambiar desde el test). El login se hace con la mutación `login` (`agenteGraphQL().iniciarSesion()`): la sesión es la misma cookie `sid` que usa la ruta. Al principio se hacía por REST (`POST /api/auth/login`), para no depender del PR de sesión; esa ruta se borra con `f3-limpieza-rest`. El PNG de prueba se arma en memoria con la firma de PNG más relleno hasta el tamaño pedido.

## Risks / Trade-offs

- **Base64 agranda el archivo un 33 %**: por eso el límite del cuerpo es de 3 MB para un archivo de 2 MB.
- **El orden en `app.ts` importa**: si la línea queda después del `express.json` global, vuelve el límite de 1 MB. CA-2 lo detecta.
