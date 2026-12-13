# Design

## Context

`montarGraphQL(app)` monta `/graphql` antes del `express.json` global y fuera de `/api`, así que no pasa por `verificarCsrf` del TP4. `crearServidorApollo()` no fija `csrfPrevention`, de modo que rige el valor por defecto de Apollo 4.13 (`true`). No hay ningún middleware de CORS en la app.

Se probó a mano con Apollo 4.13, montado igual que en el proyecto (`express.json()` más `expressMiddleware`):

| Petición | Resultado actual |
|---|---|
| `POST` `text/plain`, form-urlencoded o multipart | 400 `BAD_REQUEST`, el resolver no se ejecuta |
| `GET` sin cabecera propia | 400 `BAD_REQUEST` |
| `GET` con `apollo-require-preflight` | 200 |
| `POST` `application/json` | 200 |
| `POST` `application/json` con `Origin` ajeno | **200, la mutación se ejecuta** |
| `OPTIONS` desde otro origen | sin `Access-Control-Allow-Origin` |

El rechazo de `csrfPrevention` pasa por `formatError`. Con `f3-errores`, su mensaje en inglés se reemplaza por «Solicitud inválida.». Ver proposal.md (Why) para la motivación.

## Goals / Non-Goals

**Goals:**

- `csrfPrevention` explícito y cubierto por tests, para que no dependa de un valor por defecto.
- El control de `Origin` del TP4 también en `/graphql`.

**Non-Goals:**

- Exigir el token `X-CSRF-Token` en `/graphql`. La consigna no lo pide para GraphQL y el cliente de `f4-cliente` no lo envía.
- Cambiar las cookies `sid` o `csrf`. Los flags de la cookie de sesión los verifica Gian en `tp4-sesion-admin`.
- El CSRF de la ruta REST de imágenes, que sigue con el token del TP4.
- Que `check:security` controle que no se agregue CORS. Va con la adaptación de `check:security` de la Fase 3.

## Decisions

**`csrfPrevention: true` explícito.** Una línea en `crearServidorApollo()`. Como la usan también `ejecutar()` y `montarGraphQL()`, los tests prueban la configuración real. Se deja la lista de cabeceras por defecto (`x-apollo-operation-name` y `apollo-require-preflight`). Alternativa descartada: una cabecera propia del grupo. No aporta seguridad frente a la de Apollo y obligaría a cambiar el cliente y el test de `endpoint.test.ts`.

**Control de `Origin` como middleware de Express antes de Apollo.** `seguridad.ts` exporta `verificarOrigenGraphQL(req, res, next)`, que reusa `origenPermitido(req)` de `src/middleware/csrf.ts`. Esa función hoy es privada y pasa a exportarse sin cambiar su lógica: sin `Origin` acepta; con `Origin` compara el host con `Host`; `null` o una URL inválida, rechaza. En `montarGraphQL()` el orden queda así: `verificarOrigenGraphQL`, `express.json()`, `expressMiddleware`. Así una petición rechazada ni siquiera se parsea.

- Se aplica a todos los métodos de `/graphql`. Un `GET` o un `OPTIONS` desde otro sitio tampoco tienen por qué llegar a Apollo.
- La respuesta se arma en el middleware: `res.status(403).json({ errors: [{ message: 'Origen no permitido.', extensions: { code: 'FORBIDDEN' } }] })`, con el mismo formato GraphQL que el resto, para que el cliente de Naza lo trate igual. El mensaje es fijo y no refleja el `Origin` recibido.

Alternativas descartadas:
- Hacer el control dentro de Apollo, con un plugin `requestDidStart`. Corre después de parsear el cuerpo, y en un plugin es más difícil fijar el HTTP 403.
- Usar `verificarCsrf` completo. Exigiría el token.

**Sin CORS.** No se agrega el paquete `cors` ni cabeceras `Access-Control-*`. El front y la API se sirven desde el mismo origen. El CA-10 deja asentado que el preflight ajeno no recibe permiso.

**Tests.** `tests/integracion/csrf.test.ts` usa Supertest contra la app real (`agenteGraphQL()` o `request(app)`). Se fijan las cabeceras a mano para cada CA. Para el CA-6, el `Origin` se arma con el `Host` que usa Supertest. Los tests verifican el HTTP, `extensions.code` y la ausencia de `data`, no el texto en inglés de Apollo, así no dependen del orden de merge con `f3-errores`.

**Validaciones con Zod.** No aplica: esta funcionalidad no recibe argumentos.

## Risks / Trade-offs

- **[Riesgo] Detrás de un proxy inverso que cambie `Host`, el `Origin` legítimo no coincidiría y el front quedaría bloqueado.** → En este proyecto Express atiende directo (Docker expone el puerto de la app). Si se agrega un proxy, se compara contra un origen configurado por variable de entorno. Se documenta en SEGURIDAD-GRAPHQL.md.
- **[Riesgo] Alguien agrega `cors()` para probar desde otra herramienta y abre la puerta.** → El CA-10 falla y lo detecta.
- **[Trade-off] Sin token, la defensa depende de `csrfPrevention`, del control de `Origin` y de `SameSite=Lax`.** → Son tres capas independientes. Un atacante necesitaría que el navegador permita un `POST` con JSON cross-site sin preflight, que es justamente lo que impide CORS.
- **[Riesgo] Exportar `origenPermitido` toca un archivo del TP4 que todavía usa REST.** → Solo cambia la palabra `export`. Los tests legacy de CSRF tienen que seguir en verde (tarea 3.1).
