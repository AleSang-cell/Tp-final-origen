# Design

## Context

`crearServidorApollo()` no fija `introspection` ni plugins. Apollo 4.13 decide por su cuenta leyendo `process.env.NODE_ENV` al construirse. Se probó a mano con el mismo montaje del proyecto:

| Entorno | `__schema` / `__type` | `__typename` | `GET /graphql` con `Accept: text/html` |
|---|---|---|---|
| development (por defecto) | responde | responde | 200 HTML con el Sandbox |
| production (por defecto) | 400 `GRAPHQL_VALIDATION_FAILED` | responde | **200 HTML con el Sandbox** |
| production (`introspection: false` + plugin deshabilitado) | 400 `GRAPHQL_VALIDATION_FAILED` | responde | 400 JSON (`csrfPrevention`), sin HTML |

`docker-compose.yml` y `.env.example` usan `NODE_ENV=development`. Ver proposal.md (Why) para la motivación.

## Goals / Non-Goals

**Goals:**

- Introspección explícita según el entorno de la app.
- Landing page deshabilitada siempre.
- Un test que cree el servidor como en producción.

**Non-Goals:**

- Las sugerencias «Did you mean…» (falla 31). `f3-errores` ya las saca del mensaje, y su spec las verifica en producción.
- Cambiar el `NODE_ENV` de Docker. Ver Risks.
- Agregar a `check:security` un control de introspección. Va con la adaptación de `check:security` de la Fase 3.

## Decisions

**El entorno es un parámetro.** Las firmas quedan `crearServidorApollo(entorno = config.nodeEnv)` y `montarGraphQL(app, entorno = config.nodeEnv)`. Adentro, `const produccion = entorno === 'production'`, y esa constante decide `introspection: !produccion`.

- La decisión sale de la configuración de la app, la misma que usan las cookies `secure` y helmet. No depende de que Apollo lea `process.env` por su cuenta.
- El test crea el servidor para `production` sin cambiar `process.env.NODE_ENV`. Si lo cambiara, `db.ts` dejaría de usar pg-mem y `leerEsquema()` dejaría de sumar `schema.test.graphql`.
- `leerEsquema()` también recibe el entorno, para que todo el servidor sea coherente con el parámetro.
- Las llamadas actuales (`app.ts` y `ejecutar()`) no cambian, porque el parámetro es opcional.

Alternativa descartada: `vi.stubEnv('NODE_ENV', 'production')` y reimportar `app.ts`. Arrastra la configuración de la base y de las cookies, y deja el test frágil.

**Landing page deshabilitada siempre.** Con `ApolloServerPluginLandingPageDisabled()` (`@apollo/server/plugin/disabled`), un `GET /graphql` sin consulta termina en el rechazo de `csrfPrevention` o en un 400 JSON.

- En desarrollo el Sandbox tampoco sirve: carga scripts de un CDN de Apollo que la CSP de helmet (`script-src 'self'`) bloquea.
- Una regla igual en todos los entornos es más fácil de probar.

Alternativa descartada: deshabilitarla solo en producción. Deja una ruta de exploración que no se usa y una diferencia entre entornos que hay que mantener.

**Cómo se rechaza la introspección.** Con `introspection: false`, Apollo agrega su regla de validación y responde `GRAPHQL_VALIDATION_FAILED` con un mensaje en inglés que menciona `__schema`. Con `f3-errores` ese mensaje pasa a «La operación no es válida para el esquema.». Los tests verifican el código, la ausencia de `data` y que no aparezca `cambiarRol`, así no dependen del orden de merge con `f3-errores`.

**Validaciones con Zod.** No aplica: esta funcionalidad no recibe argumentos.

## Risks / Trade-offs

- **[Riesgo] Docker levanta con `NODE_ENV=development`, así que en la demo con Docker la introspección está abierta.** → La consigna pide apagarla con `NODE_ENV=production`, y así queda. No se pasa Docker a producción en este cambio, porque con `production` la CSP fuerza `upgrade-insecure-requests` y las cookies pasan a `Secure`, y el sitio dejaría de funcionar por HTTP en localhost. La observación a mano se hace con `curl` contra la app levantada con `NODE_ENV=production` (tarea 3.2) y queda documentada en SEGURIDAD-GRAPHQL.md, con la reflexión de que en un despliegue real la app corre siempre en `production` detrás de HTTPS.
- **[Riesgo] Alguien vuelve a habilitar la introspección «para probar».** → CA-1 y CA-2 fallan.
- **[Trade-off] Sin Sandbox, el grupo explora la API con `curl`, los tests o el front.** → Se acepta. El esquema está en `schema.graphql` y en el README.
