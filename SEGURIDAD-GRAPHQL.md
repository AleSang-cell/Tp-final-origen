# Seguridad en GraphQL

Registro de las fallas 25 a 32 del final. Cada sección explica qué es la falla, cómo se observó, cómo se corrigió, qué test la cubre y qué cambiaríamos en un proyecto real.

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

  Además, el control crítico GQL-01 de `npm run check:security` falla si `introspection` deja de depender del entorno (spec `f3-check-security`).

- **Qué cambiaríamos en un proyecto real** — La app correría siempre con `NODE_ENV=production` detrás de HTTPS. Acá Docker levanta con `development`, porque con `production` helmet agrega `upgrade-insecure-requests` y las cookies pasan a `Secure`, y el sitio dejaría de funcionar por HTTP en localhost. Por eso, en la demo con Docker la introspección queda abierta. Además:
  - Sumaríamos un control en `check:security` que falle si se quita el plugin de la landing page.
  - Si el equipo necesitara explorar la API en un entorno compartido, lo haría con el esquema versionado (`schema.graphql`) o con introspección solo para usuarios autenticados como admin, nunca abierta.

## Falla 26

**Responsable** — Alejo.

- **Qué es** — Abuso de alias. En GraphQL un mismo campo se puede pedir muchas veces en una sola operación si cada aparición lleva un alias distinto: `p1: productos { id } p2: productos { id } … p100: productos { id }`. Con una sola petición HTTP se multiplica el trabajo del servidor y de la base, y cualquier límite que cuente peticiones deja de medir lo que de verdad se ejecuta. El caso clásico es la fuerza bruta: cien `login` con alias, cada uno con otra contraseña.

- **Cómo se observó y evidencia** — Con la app en `NODE_ENV=test npm start`: antes del fix, con el commit `6f20f1f` en el puerto 3002; después, con el commit `ed9e976` en el puerto 3001. Las operaciones con 100 alias se arman en la shell:

  ```
  $ PRODUCTOS=$(for i in $(seq 1 100); do printf 'p%d: productos { id } ' $i; done)
  $ LOGINS=$(for i in $(seq 1 100); do printf 'l%d: login(usuario: \\"valentina\\", contrasena: \\"x%d\\") { id } ' $i $i; done)
  ```

  Antes del fix, una consulta anónima con 100 `productos` con alias se ejecuta entera: 100 resolvers y 100 listas de 20 productos.

  ```
  $ curl -s -i -X POST http://localhost:3002/graphql -H 'Content-Type: application/json' \
      -d "{\"query\":\"query Muchos { $PRODUCTOS }\"}"
  HTTP/1.1 200 OK
  {"data":{"p1":[{"id":"1"},{"id":"2"}, …],"p2":[…], … ,"p100":[…]}}      ← 100 claves en data, sin errors
  ```

  Con `login` el daño hoy queda acotado por el esquema, no por un control. `login` devuelve `Usuario!` y los campos de una mutación se ejecutan en serie, así que el primer `login` que falla anula `data` y graphql-js no ejecuta los otros 99. La mutación consume un solo intento:

  ```
  $ curl -s -i -X POST http://localhost:3002/graphql -H 'Content-Type: application/json' \
      -d "{\"query\":\"mutation Entrar { $LOGINS }\"}"
  HTTP/1.1 200 OK
  {"errors":[{"message":"Usuario o contraseña incorrectos.", …,"path":["l1"],"extensions":{"code":"UNAUTHENTICATED"}}],"data":null}
  ```

  Bastaría con que `login` admitiera nulo para que esa misma petición probara 100 contraseñas.

  Después del fix, las dos operaciones se rechazan antes de ejecutar cualquier campo. Un rechazo no consume intentos de login:

  ```
  $ curl -s -i -X POST http://localhost:3001/graphql … -d "{\"query\":\"query Muchos { $PRODUCTOS }\"}"
  HTTP/1.1 400 Bad Request
  {"errors":[{"message":"La operación tiene demasiados alias.","extensions":{"code":"TOO_MANY_REQUESTS"}}]}

  $ curl -s -i -X POST http://localhost:3001/graphql … -d "{\"query\":\"mutation Entrar { $LOGINS }\"}"
  HTTP/1.1 400 Bad Request
  {"errors":[{"message":"La operación tiene demasiados alias.","extensions":{"code":"TOO_MANY_REQUESTS"}}]}

  $ curl -s -i -X POST http://localhost:3001/graphql … -d '{"query":"query Diez { a1: __typename … a10: __typename }"}'
  HTTP/1.1 200 OK
  {"data":{"a1":"Query", … ,"a10":"Query"}}
  ```

  El contador de intentos de Gian (`f2-sesion`, CA-7) sigue contando cada `login`. Con 6 peticiones separadas, cada una con un `login` incorrecto, las cinco primeras dan `UNAUTHENTICATED` y la sexta se bloquea:

  ```
  $ for i in $(seq 1 6); do curl -s -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' \
      -d '{"query":"mutation Entrar { login(usuario: \"valentina\", contrasena: \"x\") { id } }"}'; echo; done
  {"errors":[{"message":"Usuario o contraseña incorrectos.", …,"extensions":{"code":"UNAUTHENTICATED"}}],"data":null}   ← ×5
  {"errors":[{"message":"Demasiados intentos. Probá de nuevo más tarde.", …,"extensions":{"code":"TOO_MANY_REQUESTS"}}],"data":null}
  ```

  En el servidor de antes, el bloqueo llegó en la quinta petición, porque la mutación con 100 alias ya había consumido un intento.

- **Cómo se corrigió** — En `src/graphql/seguridad.ts`:
  - `LIMITE_ALIAS = 10`, el tope que fijó el grupo (AGENTS.md). La consulta de la barra usa 2.
  - `contarAlias(operacion, fragmentos)` es una función pura que cuenta los campos con alias en todos los niveles: los subcampos, los fragmentos inline y cada uso de un fragmento con nombre. Contar cada uso puede sobrestimar, pero nunca subestima, así que esconder alias en fragmentos no sirve.
  - `pluginLimiteAlias` cuenta en `didResolveOperation`, después de la validación y antes de ejecutar. Para entonces Apollo ya eligió la operación según `operationName`, así que solo cuenta la que se ejecuta, y ya rechazó los fragmentos cíclicos. Si se pasa del tope, lanza `TOO_MANY_REQUESTS` con «La operación tiene demasiados alias.» y `extensions.http.status: 400`. Apollo usa ese estado y lo quita de la respuesta.
  - No es una regla de `validationRules` porque Apollo pisa el código con `GRAPHQL_VALIDATION_FAILED` y el cliente recibiría el mensaje genérico de `f3-errores`.
  - El plugin se registra en `crearServidorApollo()` (`src/graphql/servidor.ts`).

  El tope acota cuántos `login` entran en una operación y el contador de Gian hace que cada uno consuma un intento. Entre los dos cierran la falla, sin depender de que `login` sea no nulo.

- **Test que la cubre**
  - `tests/unit/contar-alias.test.ts` (`npm test`) prueba `contarAlias` sin servidor, sobre operaciones armadas con `parse()`:
    - CA-10: una operación sin alias cuenta 0.
    - CA-11: cuenta en todos los niveles.
    - CA-12: un fragmento usado dos veces cuenta dos veces.
  - `tests/seguridad/falla-26-alias.test.ts` (`npm run test:seguridad`):
    - CA-1: por HTTP, 100 `login` con alias dan 400 y `TOO_MANY_REQUESTS`, sin `data`, y un espía sobre `autenticar` confirma que no se llama.
    - CA-2 a CA-5: 11 alias se rechazan, también cuando se esconden en un fragmento con nombre, en uno inline o dentro de un subcampo.
    - CA-6: 10 alias se aceptan.
    - CA-7: la consulta de la barra no se rechaza.
    - CA-8: solo cuenta la operación indicada por `operationName`.
    - CA-9: el mensaje no repite los alias ni los campos, y `extensions` trae solo `code`.

  En el rojo fallaban CA-1 a CA-5, CA-9 y los tres unitarios.

- **Qué cambiaríamos en un proyecto real** — El tope de alias es una medida gruesa. En un proyecto real lo combinaríamos con un análisis de costo por campo (falla 28), que mide el trabajo real y no la forma del documento, y con persisted queries para el front propio: el servidor solo aceptaría las operaciones registradas. Además:
  - Guardaríamos el contador de intentos de login en un almacenamiento compartido entre instancias (Redis), porque el contador en memoria se pierde al reiniciar y cada instancia contaría por su lado.
  - Sumaríamos a `check:security` un control que falle si se quita `pluginLimiteAlias` de los plugins.
  - Registraríamos en los logs las operaciones rechazadas por el tope, porque un pico suele indicar un intento de abuso.

## Falla 27

**Responsable** — Alejo.

- **Qué es** — Consultas profundas. El esquema tiene un ciclo: `Pedido.mesa` lleva a una `Mesa`, y `Mesa.pedidos` vuelve a la lista de pedidos de esa mesa. Una consulta como `pedidos { mesa { pedidos { mesa { pedidos … } } } }` se puede anidar sin fin, y cada par de niveles multiplica las filas por la cantidad de pedidos de la mesa. Con un documento de pocos cientos de bytes, alguien con sesión de personal hace que el servidor arme respuestas enormes y que la base resuelva miles de campos. La autorización por campo de la falla 30 limita quién llega a `Mesa.pedidos`, pero no cuán hondo.

- **Cómo se observó y evidencia** — Con la app en `NODE_ENV=test npm start`: antes del fix, con el commit `84cbc91` en el puerto 3002; después, con el commit `f67b9d4` en el puerto 3001. En los dos servidores se inició sesión como barista (la cookie queda en un archivo) y se crearon 3 pedidos en la mesa 1:

  ```
  $ curl -s -c barista.txt -X POST http://localhost:3002/graphql -H 'Content-Type: application/json' \
      -d '{"query":"mutation Login { login(usuario: \"barista\", contrasena: \"Barista#Origen2026\") { id rol } }"}'
  {"data":{"login":{"id":"2","rol":"BARISTA"}}}

  $ curl -s -b barista.txt -X POST http://localhost:3002/graphql -H 'Content-Type: application/json' \
      -d '{"query":"mutation Nuevo { crearPedido(input: { mesaId: 1, items: [{ productoId: \"1\", cantidad: 1 }] }) { id } }"}'
  {"data":{"crearPedido":{"id":"1"}}}      ← ×3
  ```

  La consulta honda se arma en la shell, alternando `mesa` y `pedidos` debajo de la query raíz `pedidos`, con `id` en el nivel 10:

  ```
  $ SEL='id'; for n in $(seq 9 -1 1); do
      if [ $((n % 2)) = 1 ]; then SEL="mesa { $SEL }"; else SEL="pedidos { $SEL }"; fi; done
  $ echo "query Honda { pedidos { $SEL } }"
  query Honda { pedidos { mesa { pedidos { mesa { pedidos { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } } } } } }
  ```

  Antes del fix, la consulta se ejecuta entera. Con solo 3 pedidos, el nivel 9 tiene 243 copias de la misma mesa (3⁵). Con 16 niveles, una consulta de menos de 200 bytes devolvió 206 KB en 0,26 s, y cada pedido más en la mesa multiplica ese tamaño:

  ```
  $ curl -s -i -b barista.txt -X POST http://localhost:3002/graphql -H 'Content-Type: application/json' \
      -d "{\"query\":\"query Honda { pedidos { $SEL } }\"}"
  HTTP/1.1 200 OK
  {"data":{"pedidos":[{"mesa":{"pedidos":[{"mesa":{"pedidos":[{"mesa":{"pedidos":[{"mesa":{"pedidos":[{"mesa":{"id":"1"}},{"mesa":{"id":"1"}}, …   ← 7643 bytes, 243 mesas en el nivel 9, sin errors

  16 niveles → HTTP 200, 206660 bytes, 0,26 s
  ```

  Después del fix, la misma consulta se rechaza en la validación, sin ejecutar ningún campo, con el mensaje fijo de `f3-errores`. No repite el nombre de la operación ni el texto en inglés de la librería. Seis niveles se siguen aceptando, siete no, y la consulta de la barra pasa:

  ```
  $ curl -s -i -b barista.txt -X POST http://localhost:3001/graphql … -d "{\"query\":\"query Honda { pedidos { $SEL } }\"}"
  HTTP/1.1 400 Bad Request
  {"errors":[{"message":"La operación no es válida para el esquema.","locations":[{"line":1,"column":76}],"extensions":{"code":"GRAPHQL_VALIDATION_FAILED"}}]}

  6 niveles  → HTTP 200 con data
  7 niveles  → HTTP 400, GRAPHQL_VALIDATION_FAILED
  16 niveles → HTTP 400, GRAPHQL_VALIDATION_FAILED, 159 bytes

  $ curl -s -i -b barista.txt -X POST http://localhost:3001/graphql … \
      -d '{"query":"query ColaBarra { pendientes: pedidos(estado: PENDIENTE) { id estado mesa { numero } items { cantidad producto { nombre } } } }"}'
  HTTP/1.1 200 OK
  {"data":{"pendientes":[{"id":"1","estado":"PENDIENTE","mesa":{"numero":1},"items":[{"cantidad":1,"producto":{"nombre":"Espresso Pocillo Brasil"}}]}, …]}}
  ```

  Un fragmento que se usa a sí mismo (`fragment Vuelta on Mesa { pedidos { mesa { ...Vuelta } } }`) responde enseguida con HTTP 400 y dos errores `GRAPHQL_VALIDATION_FAILED`: uno por profundidad y otro de la regla estándar `NoFragmentCycles`.

- **Cómo se corrigió** — Con la librería `graphql-depth-limit` 1.1.0, la que sugiere la consigna, ya instalada:
  - `src/graphql/seguridad.ts`: `LIMITE_PROFUNDIDAD = 6`, el tope que fijó el grupo (AGENTS.md), y `reglaProfundidad = depthLimit(LIMITE_PROFUNDIDAD)`, tipada como `ValidationRule` de graphql-js. La consulta más honda del front, la de la barra, usa 3 niveles.
  - `src/graphql/servidor.ts`: `validationRules: [reglaProfundidad]` en `crearServidorApollo()`. La regla corre en la validación, así que el rechazo llega antes de ejecutar cualquier resolver y no toca la base.
  - `src/graphql/graphql-depth-limit.d.ts`: la librería no trae tipos y TypeScript estricto no deja importarla sin declaración. Se declaró la firma a mano, sin `any`, para no sumar `@types/graphql-depth-limit` a `package.json`, que está congelado.
  - La profundidad de un campo es la cantidad de `{ }` que lo rodean. Los fragmentos, con nombre o inline, no suman un nivel: sus campos cuentan donde se usan, así que esconder la anidación en un fragmento no sirve. Los campos `__…` de introspección no cuentan.
  - A diferencia de la falla 26, se dejó el código que pone Apollo, `GRAPHQL_VALIDATION_FAILED`: un documento demasiado hondo es un documento que el servidor no acepta. `formatError` reemplaza el mensaje de la librería (`'Honda' exceeds maximum operation depth of 6`) por el fijo de validación.

- **Test que la cubre** — `tests/seguridad/falla-27-profundidad.test.ts` (`npm run test:seguridad`):
  - CA-1: seis niveles se aceptan.
  - CA-2: un fragmento con nombre cuenta donde se usa: si deja un campo en el nivel 7, se rechaza.
  - CA-3: un fragmento inline no agrega un nivel.
  - CA-4: por HTTP, siete niveles dan 400 y `GRAPHQL_VALIDATION_FAILED`, sin `data`, y `contadorConsultas` de `db.ts` confirma que no se ejecutó ninguna consulta a la base.
  - CA-5: una anidación hasta el nivel 50 se rechaza también para la barista, que puede leer `Mesa.pedidos`.
  - CA-6: un fragmento que se usa a sí mismo no cuelga el servidor.
  - CA-7: el mensaje no repite el nombre de la operación ni el texto de la librería, y `extensions` trae solo `code`.
  - CA-8: la consulta de la barra pasa la validación.

  En el rojo fallaban CA-2, CA-4, CA-5 y CA-7. CA-6 pasaba porque `NoFragmentCycles` de graphql-js ya rechaza el ciclo. Queda como test de regresión: comprueba que la regla de profundidad no cuelga el servidor con un fragmento cíclico.

- **Qué cambiaríamos en un proyecto real** — La profundidad es una medida de la forma del documento y no del trabajo: seis niveles de listas de 50 siguen siendo muchas filas. En un proyecto real lo combinaríamos con un análisis de costo por campo (falla 28) y con persisted queries para el front propio. Además:
  - Revisaríamos si el ciclo `Pedido.mesa` → `Mesa.pedidos` hace falta en el esquema o si alcanza con una de las dos direcciones.
  - Elegiríamos una librería mantenida o una regla propia y chica. `graphql-depth-limit` 1.1.0 no tiene mantenimiento activo, y la cubrimos con estos tests para detectar si una versión futura de graphql-js la rompe.
  - Sumaríamos a `check:security` un control que falle si se quita `reglaProfundidad` de `validationRules`.
  - Registraríamos en los logs las operaciones rechazadas por profundidad, con la profundidad medida (el callback de la librería la da), porque un pico suele indicar un intento de abuso.

## Falla 28

**Responsable** — Alejo.

- **Qué es** — Consultas costosas. Una operación de pocos niveles y sin alias igual puede pedir muchísimas filas si mete una lista adentro de otra. `pedidos { mesa { pedidos { items { producto { nombre } } } } }` respeta el tope de profundidad (falla 27) y el de alias (falla 26), pero recorre hasta 50 pedidos, hasta 50 pedidos de la mesa de cada uno y hasta 20 ítems de cada pedido. En el REST del TP4 cada ruta tenía una forma fija. En GraphQL la forma la arma el cliente, así que hay que limitar cuánto trabajo puede pedir.

- **Cómo se observó y evidencia** — Con la app en `NODE_ENV=test npm start`: antes del fix, con el commit `6db0e3b` en el puerto 3002; después, con el commit `a9a3edd` en el puerto 3001. En los dos servidores se inició sesión como barista y se crearon 50 pedidos de 2 ítems en la mesa 1:

  ```
  $ curl -s -c barista.txt -X POST http://localhost:3002/graphql -H 'Content-Type: application/json' \
      -d '{"query":"mutation Login { login(usuario: \"barista\", contrasena: \"Barista#Origen2026\") { id rol } }"}'
  {"data":{"login":{"id":"2","rol":"BARISTA"}}}

  $ for i in $(seq 1 50); do curl -s -o /dev/null -b barista.txt -X POST http://localhost:3002/graphql -H 'Content-Type: application/json' \
      -d '{"query":"mutation Nuevo { crearPedido(input: { mesaId: 1, items: [{ productoId: \"1\", cantidad: 1 }, { productoId: \"2\", cantidad: 1 }] }) { id } }"}'; done
  ```

  Antes del fix, la consulta se ejecuta entera. Con 50 pedidos en la base devuelve 5000 nombres de producto: los mismos 100 ítems, repetidos una vez por cada pedido de la mesa.

  ```
  $ curl -s -i -b barista.txt -X POST http://localhost:3002/graphql -H 'Content-Type: application/json' \
      -d '{"query":"query Caro { pedidos { mesa { pedidos { items { producto { nombre } } } } } }"}'
  HTTP/1.1 200 OK
  {"data":{"pedidos":[{"mesa":{"pedidos":[{"items":[{"producto":{"nombre":"Espresso Pocillo Brasil"}}, …   ← 281 KB, sin errors
  ```

  Después del fix, la misma consulta se rechaza antes de ejecutar cualquier campo:

  ```
  $ curl -s -i -b barista.txt -X POST http://localhost:3001/graphql … -d '{"query":"query Caro { … }"}'
  HTTP/1.1 400 Bad Request
  {"errors":[{"message":"La operación es demasiado costosa.","extensions":{"code":"TOO_MANY_REQUESTS"}}]}
  ```

  | Operación | Costo | Antes | Después |
  |---|---|---|---|
  | `Caro`, la de arriba | 152 600 | 200, 281 KB | 400 `TOO_MANY_REQUESTS` |
  | cuatro `pedidos` completos con alias | 17 200 | 200, 45 KB | 400 `TOO_MANY_REQUESTS` |
  | los mismos cuatro con `limite: 5` | 1 720 | 200 | 200 |
  | la barra (`pendientes` y `enPreparacion`) | 8 600 | 200 | 200, la misma cantidad de datos |
  | `pedidos(limite: 51)` | 100 | `BAD_USER_INPUT` | `BAD_USER_INPUT`, del resolver |

- **Cómo se corrigió** — Con un tope de costo por operación y la paginación del grupo.

  **El modelo.** El costo estima cuántos campos va a resolver el servidor:

  | Campo | Costo |
  |---|---|
  | escalar | 1 |
  | objeto | 1 + su selección |
  | lista | `n` × (1 + su selección) |
  | introspección (`__…`) | 0 |

  `n` es el `limite` pedido si es un entero entre 1 y 50, 20 para `Pedido.items` (el máximo de ítems por pedido) y 50 para cualquier otra lista. Un pedido completo, con mesa e ítems, cuesta 86, y una lista de 50, 4 300.

  **El máximo es 15 000.** La pantalla más cara es la barra, con 8 600 (10 700 si suma `total` y `subtotal`), así que queda margen. Entran tres listas completas de pedidos (12 900) y no cuatro (17 200). La lista de pedidos anidada de arriba cuesta diez veces el tope.

  **La paginación.** `productos` (Gian, `f2-catalogo`) y `pedidos` (Kloster, `f1-cola-barra`) aceptan un `limite` de 1 a 50, con 50 por defecto, validado con Zod en sus resolvers. Las dos medidas se complementan: el `limite` acota cada lista y el costo acota la combinación. Pedir menos elementos baja el costo. Un `limite` fuera de rango cuenta como 50 y llega al resolver, que responde su `BAD_USER_INPUT`.

  **El código.** En `src/graphql/seguridad.ts`, con `graphql-query-complexity` 2.0.0:
  - `estimadorCosto` aplica el modelo y `calcularCosto` lo corre con `getComplexity`, que resuelve los fragmentos, las variables y la operación elegida.
  - `pluginLimiteCosto` compara con `LIMITE_COSTO` en `didResolveOperation`, por los mismos motivos que la falla 26: conserva `TOO_MANY_REQUESTS` y corre antes de ejecutar. El estado es 400 y no 429 porque repetir la operación más tarde no sirve. Se registra en `crearServidorApollo()` después de `pluginLimiteAlias`.
  - Con variables inválidas el plugin no opina: Apollo responde `BAD_USER_INPUT` sin ejecutar ningún campo.
  - Si la librería no puede medir la operación (más de 10 000 nodos o un argumento inválido), se rechaza como demasiado costosa. Dejarla pasar permitiría esquivar el tope: un argumento obligatorio en `null` hace fallar solo su campo, y la parte cara se ejecutaría igual.

- **Test que la cubre**
  - `tests/unit/costo.test.ts` (`npm test`) prueba `calcularCosto` sobre el esquema real, con costos exactos:
    - CA-1 a CA-3: un objeto suma sus campos, la introspección no cuesta y los fragmentos cuentan donde se usan.
    - CA-4 a CA-7: una lista cuenta 50, el `limite` la baja también desde las variables, uno fuera de rango cuenta 50 y los ítems cuentan 20.
  - `tests/seguridad/falla-28-costo.test.ts` (`npm run test:seguridad`):
    - CA-8: por HTTP, la consulta anidada da 400 y `TOO_MANY_REQUESTS`, sin `data`, y `contadorConsultas` de `db.ts` confirma que no se tocó la base.
    - CA-9: cuatro listas completas con alias se rechazan también para la barista.
    - CA-10: la respuesta no trae el costo, el máximo ni nombres de campos, y `extensions` trae solo `code`.
    - CA-11 a CA-13: la barra, la consulta paginada y el `limite` fuera de rango no se rechazan por costo.

  En el rojo fallaban los siete unitarios y CA-8 a CA-10. Los dos casos que la librería no puede medir y el de las variables inválidas se comprobaron a mano; no tienen un test propio.

- **Qué cambiaríamos en un proyecto real** — El tope es por operación: nada impide mandar muchas operaciones de 14 000. En un proyecto real sumaríamos un presupuesto de costo por usuario y por minuto, guardado en Redis, y persisted queries para el front propio. Además:
  - Acotaríamos la expansión de fragmentos antes de los controles de alias y profundidad. Los dos recorren cada uso de un fragmento, así que una cadena de fragmentos que se duplican los hace trabajar de forma exponencial antes de llegar al tope de costo. Es una limitación actual, no solo una mejora.
  - Ajustaríamos los pesos con tiempos medidos: hoy un escalar y un campo que consulta la base cuestan lo mismo.
  - Paginaríamos `resenas`, `usuarios` y `reportePorOrigen`, que no tienen `limite` y cuentan 50.
  - Registraríamos en los logs el costo de las operaciones rechazadas, sin mandárselo al cliente.

## Falla 29

**Responsable** — Alejo.

- **Qué es** — Batching sin límite. Si el servidor acepta un arreglo de operaciones en un solo `POST`, un atacante manda cientos de operaciones de una vez. Multiplica el trabajo del servidor con una sola petición HTTP y esquiva los límites que cuentan peticiones, por ejemplo probar 500 contraseñas con 500 `login`.

- **Cómo se observó y evidencia** — Con la app en `NODE_ENV=test PORT=3001 npm start`.

  Primero, con `allowBatchedHttpRequests: true` cambiado a mano en `crearServidorApollo()`. Fue una prueba local, revertida con `git checkout` y sin commitear. Las tres operaciones del arreglo se ejecutan:

  ```
  $ curl -s -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' \
      -d '[{"query":"query Salud { __typename }"},{"query":"query Salud { __typename }"},{"query":"query Salud { __typename }"}]'
  HTTP/1.1 200 OK
  [{"data":{"__typename":"Query"}}
  ,{"data":{"__typename":"Query"}}
  ,{"data":{"__typename":"Query"}}
  ]
  ```

  Con el código sin tocar, Apollo ya rechazaba el arreglo por su valor por defecto. Su mensaje en inglés («Operation batching disabled.») llega como «Solicitud inválida.», porque lo reemplaza el `formatError` de `f3-errores`. Esa protección dependía de una sola opción que nadie fijaba:

  ```
  $ curl -s -i -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' -d '[…mismas tres operaciones…]'
  HTTP/1.1 400 Bad Request
  {"errors":[{"message":"Solicitud inválida.","extensions":{"code":"BAD_REQUEST"}}]}
  ```

  Después del fix:

  ```
  $ curl -s -i -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' -d '[…tres operaciones…]'
  HTTP/1.1 400 Bad Request
  {"errors":[{"message":"Se permite una sola operación por petición.","extensions":{"code":"BAD_REQUEST"}}]}

  $ curl … -d '[{"query":"query Salud { __typename }"}]'   → 400, el mismo error
  $ curl … -d '[]'                                         → 400, el mismo error
  $ curl … -d '{"query":"query Salud { __typename }"}'
  HTTP/1.1 200 OK
  {"data":{"__typename":"Query"}}
  ```

- **Cómo se corrigió** — Con dos capas.
  1. `rechazarLotes` (`src/graphql/seguridad.ts`) es un middleware de Express entre `express.json()` y Apollo. Si el cuerpo es un arreglo, responde 400 `BAD_REQUEST` con «Se permite una sola operación por petición.» y no ejecuta ninguna operación. La respuesta se arma con `responderErrorGraphQL`, el mismo helper que usa el control de `Origin` de `f3-csrf`.
  2. `allowBatchedHttpRequests: false` queda explícito en `crearServidorApollo()`. Así, si alguien saca el middleware, Apollo sigue rechazando.

  La cadena de `/graphql` queda así: `verificarOrigenGraphQL` → `express.json()` → `rechazarLotes` → Apollo.

- **Test que la cubre** — `tests/integracion/batching.test.ts`. El CA-1 también está en `tests/seguridad/falla-29-batching.test.ts`, que corre con `npm run test:seguridad`.
  - CA-1: 500 `login` en un arreglo.
  - CA-2: un arreglo de una operación.
  - CA-3: `[]`.

  Los tres reciben 400 con el mensaje propio, como objeto y sin `data`.
  - CA-4: un objeto con una operación sigue respondiendo 200.
  - CA-5: el rechazo trae solo `extensions.code`, sin `stacktrace` ni `BadRequestError`.

  En el rojo fallaban CA-1 a CA-3, porque llegaba «Solicitud inválida.».

- **Qué cambiaríamos en un proyecto real** — Si un cliente necesitara lotes, por ejemplo Apollo Client con `BatchHttpLink`, los permitiríamos con un máximo chico (5 operaciones) y contaríamos cada operación del lote en el rate limiting, no cada petición HTTP. Además:
  - Sumaríamos a `check:security` un control que falle si `allowBatchedHttpRequests` pasa a `true`.
  - Mediríamos en los logs cuántos lotes se rechazan, porque un pico suele indicar un intento de fuerza bruta.

## Falla 30

**Responsable** — Kloster.

- **Qué es** — Falta de autorización en un campo anidado. `pedido(id)` es público para que cada cliente siga su pedido, y devuelve `mesa`. Si `Mesa.pedidos` no controla el rol, desde esa consulta pública se llega a los pedidos de todas las personas que usaron la mesa. Controlar solo la query raíz `pedidos` no alcanza.
- **Cómo se observó y evidencia** — En localhost, con Docker y PostgreSQL 16, sin ninguna sesión. Se crearon dos pedidos en la mesa 4 (ids 1 y 2) y con el id 2 se ejecutó:

  ```graphql
  query { pedido(id: 2) { mesa { numero pedidos { id estado total items { cantidad producto { nombre } } } } } }
  ```

  La respuesta antes del arreglo incluyó el pedido 1, de otra persona:

  ```json
  {"data":{"pedido":{"mesa":{"numero":4,"pedidos":[
    {"id":"1","estado":"PENDIENTE","total":5020,"items":[{"cantidad":1,"producto":{"nombre":"Espresso Pocillo Brasil"}}]},
    {"id":"2","estado":"PENDIENTE","total":6280,"items":[{"cantidad":1,"producto":{"nombre":"Espresso Mediano Brasil"}}]}]}}}}
  ```

  La misma consulta después del arreglo:

  ```json
  {"errors":[{"message":"Necesitás iniciar sesión.","path":["pedido","mesa","pedidos"],"extensions":{"code":"UNAUTHENTICATED"}}],"data":{"pedido":{"mesa":null}}}
  ```

- **Cómo se corrigió** — El resolver de `Mesa.pedidos` exige rol BARISTA, MOZO o ADMIN antes de llamar al DataLoader (`src/graphql/resolvers/mesa.resolvers.ts`). El control está en el campo, así que vale para cualquier camino y cualquier alias. `Pedido.mesa { numero }` sigue siendo público.
- **Test que la cubre** — `tests/seguridad/falla-30.test.ts`: anónimo, cliente, personal, alias y número de mesa.
- **Qué cambiaríamos en un proyecto real** — `pedido(id)` sigue siendo público y los ids son correlativos: probando números se puede leer un pedido ajeno de a uno. Usaríamos identificadores no adivinables o un token de seguimiento por pedido.

## Falla 31

**Responsable** — Alejo.

- **Qué es** — Mensajes de error que filtran el esquema. Ante una operación mal escrita, graphql-js agrega una sugerencia como «Did you mean "cambiarRol"?». Aunque la introspección esté apagada (falla 25), un atacante puede reconstruir el esquema probando nombres parecidos y leyendo las sugerencias, incluidas las operaciones de administración. Hay siete vías: campo, argumento, valor de enum literal, campo de input literal, tipo de variable, valor de enum en variables y campo de input en variables.

- **Cómo se observó y evidencia** — Con la app en `NODE_ENV=test PORT=3001 npm start`. El `formatError` de `f3-errores` ya reemplazaba estos mensajes por textos fijos y tapaba la falla. Para verla, se comentó temporalmente `formatError` en `crearServidorApollo()`. Fue una prueba local, revertida con `git checkout` y sin commitear.

  Antes del fix, las dos operaciones sugieren el nombre correcto:

  ```
  $ curl -s -i -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' \
      -d '{"query":"mutation Rol { cambiarRo(usuarioId: \"1\", rol: ADMIN) { id } }"}'
  HTTP/1.1 400 Bad Request
  {"errors":[{"message":"Cannot query field \"cambiarRo\" on type \"Mutation\". Did you mean \"cambiarRol\"?", …,"extensions":{"code":"GRAPHQL_VALIDATION_FAILED"}}]}

  $ curl -s -i -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' \
      -d '{"query":"query Cola($e: EstadoPedido) { pedidos(estado: $e) { id } }","variables":{"e":"PENDIENT"}}'
  HTTP/1.1 200 OK
  {"errors":[{"message":"Variable \"$e\" got invalid value \"PENDIENT\"; Value \"PENDIENT\" does not exist in \"EstadoPedido\" enum. Did you mean the enum value \"PENDIENTE\"?", …,"extensions":{"code":"BAD_USER_INPUT"}}]}
  ```

  La opción de Apollo `hideSchemaDetailsFromClientErrors` sola no alcanza. Activa el plugin interno `DisableSuggestions`, que limpia los mensajes solo en `validationDidStart`. Los errores de variables nacen después, al ejecutar, así que el segundo caso (y el de un campo de input en variables) seguiría sugiriendo. Así lo mostró la prueba a mano del design, y lo confirma el código de Apollo 4.13 (`plugin/disableSuggestions`).

  Después del fix, de nuevo con `formatError` comentado, ya no sale ninguna sugerencia. Las saca solo el plugin propio:

  ```
  $ curl … -d '{"query":"mutation Rol { cambiarRo(usuarioId: \"1\", rol: ADMIN) { id } }"}'
  HTTP/1.1 400 Bad Request
  {"errors":[{"message":"Cannot query field \"cambiarRo\" on type \"Mutation\".", …,"extensions":{"code":"GRAPHQL_VALIDATION_FAILED"}}]}

  $ curl … -d '{"query":"query Cola($e: EstadoPedido) { pedidos(estado: $e) { id } }","variables":{"e":"PENDIENT"}}'
  HTTP/1.1 200 OK
  {"errors":[{"message":"Variable \"$e\" got invalid value \"PENDIENT\"; Value \"PENDIENT\" does not exist in \"EstadoPedido\" enum.", …,"extensions":{"code":"BAD_USER_INPUT"}}]}
  ```

  Con el código completo, `formatError` además reemplaza los dos mensajes por «La operación no es válida para el esquema.» y «Las variables de la operación no son válidas.».

- **Cómo se corrigió** — Con dos capas, en todos los entornos.
  1. `pluginSinSugerencias` (`src/graphql/seguridad.ts`) es un `ApolloServerPlugin<Contexto>`. En `didEncounterErrors` recibe los errores de todas las etapas (validación, variables y ejecución), antes de `formatError`, y les quita la sugerencia con `quitarSugerencias`. Esa función reemplaza `/ ?Did you mean .+\?$/`, anclada al final para no tocar el resto del mensaje.
  2. `hideSchemaDetailsFromClientErrors: true` en `crearServidorApollo()`. Es redundante con el plugin para las cinco vías de validación, pero es la opción documentada de Apollo.

  La defensa no depende de `formatError`: si `f3-errores` cambia, las sugerencias siguen sin salir.

- **Test que la cubre** —
  - `tests/seguridad/falla-31-sugerencias.test.ts`: CA-1 a CA-7 cubren las siete vías con el servidor creado para `production`, y CA-8 repite el CA-1 en `development`. Cada uno verifica el `extensions.code` de cada error y que ningún `message` contenga «Did you mean» ni el nombre sugerido. Estos ocho ya pasaban en el rojo, porque los mensajes fijos de `f3-errores` tapaban las sugerencias.
  - `tests/unit/quitar-sugerencias.test.ts`: CA-9 (una sugerencia), CA-10 (varias) y CA-11 (un mensaje sin sugerencia queda igual). Es el test que estaba en rojo: la función no existía.

- **Qué cambiaríamos en un proyecto real** — Combinaríamos tres medidas:
  - Mensajes fijos para los errores de validación, como hace `f3-errores`, en vez de depender de limpiar el texto de graphql-js. La expresión regular puede quedar atrás si una versión futura cambia la redacción.
  - Persisted queries o una lista de operaciones permitidas. Así, en producción el servidor solo ejecuta las operaciones del cliente propio, y probar nombres no da ninguna pista.
  - Al migrar a graphql 17, usar su opción nativa para desactivar sugerencias y revisar si el plugin sigue haciendo falta.

## Falla 32

**Responsable** — Alejo.

- **Qué es** — Tamaño de petición sin límite. Un documento GraphQL de varios MB satura al parser antes de que actúe cualquier otro control, porque la profundidad, el costo y los alias se miden recién después de parsear. El grupo fijó un máximo de 100 KB para el cuerpo de `/graphql`.

- **Cómo se observó y evidencia** — Con la app en `NODE_ENV=test PORT=3001 npm start` y tres archivos armados con `query Salud { __typename }` más un comentario GraphQL largo: uno de 200 KB, su versión gzip de 286 bytes y uno de 90 KB.

  El límite ya existía, pero solo porque es el valor por defecto de `express.json()`: nada en el código lo fijaba ni lo probaba. El status era el correcto, incluso para el gzip, que se mide descomprimido. Lo que fallaba era el formato: los rechazos del cuerpo los atendía el manejador de errores de REST del TP4, y llegaban como `{"error": …}`, sin `errors`, distinto del resto de `/graphql`.

  ```
  $ curl -s -i -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' --data-binary @200kb.json
  HTTP/1.1 413 Payload Too Large
  {"error":"Solicitud inválida."}

  $ curl -s -i -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' \
      -H 'Content-Encoding: gzip' --data-binary @200kb.json.gz      # 286 bytes que se expanden a 200 KB
  HTTP/1.1 413 Payload Too Large
  {"error":"Solicitud inválida."}

  $ curl -s -i -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' --data-binary '{"query": '
  HTTP/1.1 400 Bad Request
  {"error":"Solicitud inválida."}

  $ curl -s -i -X POST http://localhost:3001/graphql -H 'Content-Type: application/json' \
      -H 'Content-Encoding: br' --data-binary '{"query":"query Salud { __typename }"}'
  HTTP/1.1 415 Unsupported Media Type
  {"error":"Solicitud inválida."}
  ```

  Después del fix:

  ```
  $ curl … --data-binary @200kb.json
  HTTP/1.1 413 Payload Too Large
  {"errors":[{"message":"La petición supera el tamaño máximo de 100 KB.","extensions":{"code":"BAD_REQUEST"}}]}

  $ curl … -H 'Content-Encoding: gzip' --data-binary @200kb.json.gz
  HTTP/1.1 413 Payload Too Large
  {"errors":[{"message":"La petición supera el tamaño máximo de 100 KB.","extensions":{"code":"BAD_REQUEST"}}]}

  $ curl … --data-binary '{"query": '
  HTTP/1.1 400 Bad Request
  {"errors":[{"message":"El cuerpo de la petición no es un JSON válido.","extensions":{"code":"BAD_REQUEST"}}]}

  $ curl … -H 'Content-Encoding: br' --data-binary '{"query":"query Salud { __typename }"}'
  HTTP/1.1 415 Unsupported Media Type
  {"errors":[{"message":"Solicitud inválida.","extensions":{"code":"BAD_REQUEST"}}]}

  $ curl … --data-binary @90kb.json
  HTTP/1.1 200 OK
  {"data":{"__typename":"Query"}}
  ```

  Ninguna respuesta contiene `PayloadTooLargeError`, `entity.too.large` ni `102400`. El log del servidor registra solo el tipo y el status, por ejemplo `[graphql] cuerpo rechazado { type: 'entity.too.large', status: 413 }`. La API REST todavía existía cuando se hizo esta prueba, y no cambió: un JSON roto a `/api/comentarios` seguía dando 400 `{"error":"Solicitud inválida."}`. Esa ruta se eliminó después, en `f3-limpieza-rest`.

- **Cómo se corrigió** — En `src/graphql/seguridad.ts` y `src/graphql/servidor.ts`.
  1. La constante `LIMITE_CUERPO_GRAPHQL = '100kb'` y `express.json({ limit: LIMITE_CUERPO_GRAPHQL })` en `montarGraphQL()`. El límite queda explícito y en un solo lugar. Se mide después de descomprimir, así que un gzip chico que se expande no lo esquiva.
  2. `manejarErroresCuerpo`, un manejador de errores de Express (cuatro parámetros) al final de la cadena de `/graphql`. Reconoce los errores de body-parser con un type guard sin `any` (`type` string y `status` 4xx):
     - `entity.too.large` → 413 con «La petición supera el tamaño máximo de 100 KB.».
     - `entity.parse.failed` → 400 con «El cuerpo de la petición no es un JSON válido.».
     - Cualquier otro error del parser → su status 4xx con «Solicitud inválida.».

     Todos responden con `responderErrorGraphQL` y `BAD_REQUEST`, el mismo formato que los rechazos de origen y de lotes. Lo que no es un error del parser sigue con `next(err)` al manejador global. Ese manejador (`src/middleware/errores.ts`), que atiende los errores fuera de `/graphql`, no se tocó.

  La cadena de `/graphql` queda así: `verificarOrigenGraphQL` → `express.json({ limit })` → `rechazarLotes` → Apollo → `manejarErroresCuerpo`.

- **Test que la cubre** — `tests/integracion/tamano.test.ts`, por HTTP contra la app. El CA-1 también está en `tests/seguridad/falla-32-tamano.test.ts`, que corre con `npm run test:seguridad`.
  - CA-1 y CA-2: 200 KB y 5 MB reciben 413 con el mensaje del límite.
  - CA-3: un gzip de menos de 1 KB que se expande a 200 KB recibe 413. Se manda crudo con `.serialize((cuerpo) => cuerpo)`, porque si Supertest lo serializa como JSON el descompresor falla y la respuesta es un 400 que no prueba nada.
  - CA-4 y CA-5: 90 KB se ejecuta, y el servidor sigue respondiendo después de un rechazo de 5 MB.
  - CA-6 y CA-7: JSON roto (400) y `Content-Encoding: br` (415) con formato GraphQL.
  - CA-8: los rechazos no contienen nombres internos, el límite en bytes ni eco del cuerpo, y `extensions` solo trae `code`.

  En el rojo fallaban CA-1, CA-2, CA-3, CA-6, CA-7 y CA-8 por el formato `{"error": …}`. CA-4 y CA-5 ya pasaban.

- **Qué cambiaríamos en un proyecto real** — Pondríamos el límite también en el proxy inverso (por ejemplo, `client_max_body_size 100k` en nginx), para que un cuerpo enorme se corte antes de llegar a Node. Además:
  - Rechazaríamos `Content-Encoding` si ningún cliente propio comprime. Hoy el servidor descomprime hasta llegar a los 100 KB antes de cortar, un trabajo que no hace falta.
  - Con persisted queries, el cliente manda solo un hash y las variables, y el límite podría bajar mucho.
  - Mediríamos en los logs los 413, porque un pico suele indicar un intento de saturar el servidor.
