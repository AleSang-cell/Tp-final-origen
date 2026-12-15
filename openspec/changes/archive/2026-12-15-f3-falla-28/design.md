# Design

## Context

`crearServidorApollo()` no limita el costo. La paginación ya está especificada por otros integrantes:

| Lista | Tamaño máximo | Spec |
|---|---|---|
| `Query.productos(limite)` | 1 a 50, 50 por defecto | `f2-catalogo` (Gian) |
| `Query.pedidos(limite)` | 1 a 50, 50 por defecto | `f1-cola-barra` (Kloster) |
| `Mesa.pedidos` | 50 por mesa | `f1-sin-n-mas-1` (Kloster) |
| `Pedido.items` | 20 por pedido | `f1-pedidos-crear` (Kloster) |
| `resenas`, `usuarios`, `reportePorOrigen`, `ResumenVentas.unidadesPorTipo` | sin `limite` | — |

Se probó un prototipo con `graphql-query-complexity` 2.0.0, el esquema real y Apollo 4.13. Los costos medidos están en proposal.md. En Apollo, el plugin rechazó con HTTP 400 y `TOO_MANY_REQUESTS` la consulta anidada y los cuatro `pedidos` con alias, sin llamar al resolver, y dejó pasar los cuatro alias con `limite: $l` igual a 5 y los tres alias sin `limite`.

## Goals / Non-Goals

**Goals:**

- Un modelo de costo simple, que se pueda calcular a mano y que siga a la paginación.
- Un tope que deje pasar todas las pantallas con margen y rechace las listas anidadas.
- El rechazo antes de ejecutar, con `TOO_MANY_REQUESTS`.

**Non-Goals:**

- Validar el `limite`: lo hacen con Zod Gian y Kloster en sus resolvers.
- La profundidad (falla 27) y los alias (falla 26). El costo también los penaliza, pero cada uno tiene su propio tope.
- Un costo por usuario o por ventana de tiempo (rate limiting): el tope es por operación.
- Paginar `resenas`, `usuarios` y `reportePorOrigen`: el esquema no tiene `limite` ahí y cambiarlo es de Gian. El modelo los cuenta como 50.

## Decisions

**Modelo de costo.** Un punto por campo resuelto, multiplicado por el tamaño posible de cada lista (ver la spec):

- Las listas toman `n` del `limite` pedido, así la paginación baja el costo (CA-5, CA-12).
- Un `limite` inválido cuenta como 50 (CA-6, CA-13). Si se usara el valor tal cual, `limite: 1000000` saldría como `TOO_MANY_REQUESTS` en vez del `BAD_USER_INPUT` que especificaron Gian y Kloster.
- `Pedido.items` cuenta 20, el máximo de ítems por pedido. Las demás listas sin `limite` cuentan 50, el máximo de la paginación del grupo, aunque en la práctica tengan menos filas.
- La introspección cuesta 0 (CA-2). Si no, la consulta de introspección del Sandbox, que tiene listas anidadas, quedaría rechazada en desarrollo. En producción la apaga la falla 25.

Alternativa descartada: `simpleEstimator` de la librería, que da 1 por campo sin mirar las listas. Con él, `pedidos { mesa { pedidos { … } } }` costaría lo mismo que una consulta de un solo pedido.

**Máximo de 15 000.** Lo define esta spec, como pide AGENTS.md:

- La pantalla más cara es la barra, con 8 600, o 10 700 si suma `total` y `subtotal`. El tope le deja margen.
- Toda lista anidada dentro de otra lista de pedidos cuesta más de 150 000 y queda afuera con mucho margen.
- Tres `pedidos` completos con alias (12 900) entran y cuatro (17 200) no.

En filas, 15 000 equivale a unos 170 pedidos completos (86 cada uno, con mesa e ítems): con los DataLoaders de Kloster, son pocas consultas SQL.

**`graphql-query-complexity` con un estimador propio.** `seguridad.ts` exporta `estimadorCosto`, un `ComplexityEstimator` que aplica el modelo, y `calcularCosto({ schema, document, operationName, variables })`, que llama a `getComplexity` de la librería con ese estimador. La librería ya resuelve los fragmentos, los fragmentos inline, las variables y la elección de la operación por `operationName`.

- `calcularCosto` es la pieza con test unitario (CA-1 a CA-7). Se prueba con el esquema real, con `buildSchema(leerEsquema())`.
- El estimador reconoce `Pedido.items` por tipo y nombre de campo, con una tabla `{ 'Pedido.items': 20 }`, y el `limite` por el nombre del argumento.

**Plugin `pluginLimiteCosto` en `didResolveOperation`**, por los mismos motivos que la falla 26:

- Conserva `TOO_MANY_REQUESTS`, que es el código que la consigna asigna a los límites de costo. Una regla de validación lo cambiaría por `GRAPHQL_VALIDATION_FAILED`.
- Corre después de la validación, con la operación ya elegida, el documento válido y las variables ya recibidas.
- Lanza un `GraphQLError` con «La operación es demasiado costosa.» y `extensions: { code: CODIGOS.DEMASIADOS_INTENTOS, http: { status: 400 } }`. El estado es 400 y no 429, porque repetir la misma operación más tarde nunca va a funcionar.
- Se registra en `crearServidorApollo()` después de `pluginLimiteAlias`. Si una operación supera los dos topes, recibe el mensaje de alias.

**Tests.**

- `tests/unit/costo.test.ts` cubre CA-1 a CA-7 con `calcularCosto`, sin servidor.
- `tests/seguridad/falla-28-costo.test.ts` cubre CA-8 a CA-13:
  - CA-8 por HTTP con `agenteGraphQL()`, con `contadorConsultas` reiniciado antes de la petición.
  - El resto con `ejecutar(…, { como: 'barista' })`.
  - Las operaciones que se aceptan solo verifican que no aparezca `TOO_MANY_REQUESTS`, así no dependen de los resolvers de Kloster.
  - CA-13 depende de la validación de `limite` de Kloster solo para ver el `BAD_USER_INPUT`, y no lo verifica: lo cubre `f1-cola-barra`.

**Validaciones con Zod.** No aplica: no hay argumentos nuevos. El `limite` lo validan Gian y Kloster.

## Risks / Trade-offs

- **[Riesgo] El modelo sobrestima listas chicas.** `reportePorOrigen` tiene pocas filas pero cuenta 50. → Se acepta: ninguna pantalla se acerca al tope por eso. Si hiciera falta, se agrega a la tabla con su tamaño real en un cambio de spec.
- **[Riesgo] Una pantalla futura supera 15 000.** → Con `limite` se baja el costo sin tocar el tope. Si no alcanza, se cambia `LIMITE_COSTO` con un cambio de spec.
- **[Trade-off] El cliente no sabe cuánto costó su operación ni cuánto le sobra.** → El mensaje es fijo a propósito (CA-10). El modelo y el tope quedan documentados en el README para quien escribe el front.
- **[Riesgo] Se agrega una lista al esquema sin `limite` y con más de 50 filas posibles.** → El modelo la cuenta como 50 y la subestima. Por eso la spec del contrato exige `limite` en las listas que pueden crecer, y el cambio de esquema pasa por el protocolo de archivo congelado.
- **[Dependencia] `graphql-query-complexity` tiene que usar la misma instancia de `graphql` que Apollo.** → Hoy hay una sola en `node_modules`, y el prototipo lo confirmó. Un error de «otra instancia de graphql» rompería todos los tests de esta falla.
