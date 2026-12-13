# Seguridad en GraphQL

Registro de las fallas 25 a 32 del final. Cada responsable va a completar su sección con lo observado, la corrección y el test correspondiente.

## Falla 25

**Responsable** — Alejo.

- **Qué es** — Introspección abierta en producción. Con una consulta `__schema` o `__type`, cualquiera descarga el esquema completo, incluidas las operaciones de administración (`cambiarRol`, `probarConexion`, `usuarios`), y sabe exactamente qué atacar. La landing page de Apollo (Sandbox) cumple el mismo papel: es una herramienta de exploración servida en `GET /graphql`.

- **Cómo se observó y evidencia** — Con la app en producción (`docker compose run -d --rm --name origen_prod -e NODE_ENV=production -p 8081:3000 app`), antes del fix:

  ```
  $ curl -s -i http://localhost:8081/graphql -H 'Accept: text/html'
  HTTP/1.1 200 OK
  Content-Type: text/html; charset=utf-8
  …
  <meta name="description" content="Apollo server landing page" />
  <title>Apollo Server</title>
  …
  <script nonce="…">window.landingPage = "%7B%22isProd%22%3Atrue%7D";</script>
  <script nonce="…" src="https://apollo-server-landing-page.cdn.apollographql.com/_latest/static/js/main.js?runtime=@apollo/server@4.13.0"></script>
  ```

  `__schema` ya se rechazaba en producción, pero solo porque Apollo lee `NODE_ENV` por su cuenta. Nada en el código lo fijaba ni lo probaba:

  ```
  $ curl -s -X POST http://localhost:8081/graphql -H 'Content-Type: application/json' \
      -d '{"query":"query Esquema { __schema { mutationType { fields { name } } } }"}'
  {"errors":[{"message":"La operación no es válida para el esquema.", …,"extensions":{"code":"GRAPHQL_VALIDATION_FAILED"}}]}
  ```

  Fuera de producción, la misma consulta muestra lo que se expondría:

  ```
  $ curl -s -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' \
      -d '{"query":"query Esquema { __schema { mutationType { fields { name } } } }"}'
  {"data":{"__schema":{"mutationType":{"fields":[{"name":"login"}, …,{"name":"cambiarRol"},{"name":"probarConexion"}, …]}}}}
  ```

  Después del fix, en producción:

  ```
  $ curl -s -i http://localhost:8081/graphql -H 'Accept: text/html'
  HTTP/1.1 400 Bad Request
  Content-Type: application/json; charset=utf-8
  {"errors":[{"message":"Solicitud inválida.","extensions":{"code":"BAD_REQUEST"}}]}

  $ curl -s -i -X POST http://localhost:8081/graphql … '{"query":"query Esquema { __schema { … } }"}'
  HTTP/1.1 400 Bad Request
  {"errors":[{"message":"La operación no es válida para el esquema.", …,"extensions":{"code":"GRAPHQL_VALIDATION_FAILED"}}]}

  $ curl -s -X POST http://localhost:8081/graphql … '{"query":"query Salud { __typename }"}'
  {"data":{"__typename":"Query"}}
  ```

- **Cómo se corrigió** — En `src/graphql/servidor.ts`:
  - `leerEsquema()`, `crearServidorApollo()` y `montarGraphQL()` reciben un `entorno` opcional, que por defecto es `config.nodeEnv`.
  - La introspección se decide con `introspection: entorno !== 'production'`, desde la configuración de la app y no desde el valor por defecto de Apollo.
  - `ApolloServerPluginLandingPageDisabled()` deshabilita la landing page en todos los entornos. Un `GET /graphql` nunca devuelve HTML: termina en el rechazo JSON de `csrfPrevention`.
  - `__typename` sigue respondiendo, porque no es introspección del esquema y lo usa el health-check.

- **Test que la cubre** — `tests/seguridad/falla-25-introspeccion.test.ts` (`npm run test:seguridad`). El servidor se crea para `production` o `development` sin cambiar `NODE_ENV` del proceso.
  - CA-1 y CA-2: `__schema` y `__type` en producción dan `GRAPHQL_VALIDATION_FAILED`, sin `data` y sin `cambiarRol`.
  - CA-3: `__typename` en producción responde.
  - CA-4: en desarrollo la introspección responde.
  - CA-5 y CA-6: `GET /graphql` con `Accept: text/html` no devuelve HTML ni Sandbox, en producción ni en desarrollo.

  En el rojo fallaban CA-1, CA-2, CA-5 y CA-6.

- **Qué cambiaríamos en un proyecto real** — La app correría siempre con `NODE_ENV=production` detrás de HTTPS. Acá Docker levanta con `development`, porque con `production` helmet agrega `upgrade-insecure-requests` y las cookies pasan a `Secure`, y el sitio dejaría de funcionar por HTTP en localhost. Por eso, en la demo con Docker la introspección queda abierta. Además:
  - Sumaríamos un control en `check:security` que falle si `introspection` deja de depender del entorno o si se quita el plugin.
  - Si el equipo necesitara explorar la API en un entorno compartido, lo haría con el esquema versionado (`schema.graphql`) o con introspección solo para usuarios autenticados como admin, nunca abierta.

## Falla 26

**Responsable** — Alejo.

- Qué es — Pendiente.
- Cómo se observó y evidencia — Pendiente.
- Cómo se corrigió — Pendiente.
- Test que la cubre — Pendiente.
- Qué cambiaríamos en un proyecto real — Pendiente.

## Falla 27

**Responsable** — Alejo.

- Qué es — Pendiente.
- Cómo se observó y evidencia — Pendiente.
- Cómo se corrigió — Pendiente.
- Test que la cubre — Pendiente.
- Qué cambiaríamos en un proyecto real — Pendiente.

## Falla 28

**Responsable** — Alejo.

- Qué es — Pendiente.
- Cómo se observó y evidencia — Pendiente.
- Cómo se corrigió — Pendiente.
- Test que la cubre — Pendiente.
- Qué cambiaríamos en un proyecto real — Pendiente.

## Falla 29

**Responsable** — Alejo.

- Qué es — Pendiente.
- Cómo se observó y evidencia — Pendiente.
- Cómo se corrigió — Pendiente.
- Test que la cubre — Pendiente.
- Qué cambiaríamos en un proyecto real — Pendiente.

## Falla 30

**Responsable** — Kloster.

- Qué es — Pendiente.
- Cómo se observó y evidencia — Pendiente.
- Cómo se corrigió — Pendiente.
- Test que la cubre — Pendiente.
- Qué cambiaríamos en un proyecto real — Pendiente.

## Falla 31

**Responsable** — Alejo.

- Qué es — Pendiente.
- Cómo se observó y evidencia — Pendiente.
- Cómo se corrigió — Pendiente.
- Test que la cubre — Pendiente.
- Qué cambiaríamos en un proyecto real — Pendiente.

## Falla 32

**Responsable** — Alejo.

- Qué es — Pendiente.
- Cómo se observó y evidencia — Pendiente.
- Cómo se corrigió — Pendiente.
- Test que la cubre — Pendiente.
- Qué cambiaríamos en un proyecto real — Pendiente.
