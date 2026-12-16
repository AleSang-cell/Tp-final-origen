# medicion-de-pedidos Specification

## Purpose

Para comparar la carga del listado y el cambio de estado se necesita repetir en el panel migrado las mismas acciones que se midieron en el TP4, con evidencia separada por acción.

### Contrato

Campos del SDL de producción que identifican el flujo. El conteo usa solicitudes HTTP observadas en el panel, aunque una operación incluya varios campos.

```graphql
type Query {
  yo: Usuario
  pedidos(mesaId: Int, estado: EstadoPedido, limite: Int): [Pedido!]!
}
type Mutation {
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!
}
```

La referencia es `/admin.html?vista=pedidos` con rol `admin` del TP4, equivalente a `ADMIN`. El cambio `abierto → preparando` corresponde a `PENDIENTE → EN_PREPARACION`.

## Requirements

### Requirement: Mediciones comparables

La comparación MUST separar las dos acciones en el mismo panel con sesión ya iniciada. Cada petición HTTP de API atribuible a la acción SHALL contar una vez.

#### Scenario: CA-1 · Conserva la referencia del TP4

- **GIVEN** Dado el registro REST de `431a478`.
- **WHEN** Cuando se incorporan los resultados GraphQL.
- **THEN** Entonces se conservan las dos filas REST con sus capturas originales, 2 solicitudes de carga y 3 de cambio, sus rutas, métodos y estados HTTP.

#### Scenario: CA-2 · Aísla la carga del listado

- **GIVEN** Dada la URL de pedidos, sesión ADMIN activa y la carga posterior al ingreso terminada.
- **WHEN** Cuando se limpia Network justo antes de recargar esa misma URL y se espera a ver la lista.
- **THEN** Entonces el registro de carga incluye la comprobación de sesión y los pedidos. Una solicitud combinada cuenta una vez. Se excluyen login, navegación, estáticos y solicitudes independientes de resumen, productos, reportes y usuarios.

#### Scenario: CA-3 · Aísla un único cambio de estado

- **GIVEN** Dado el listado visible, la red de la recarga en reposo y un pedido PENDIENTE.
- **WHEN** Cuando se limpia Network justo antes de pasarlo a EN_PREPARACION y se espera al estado confirmado y al fin de sus solicitudes.
- **THEN** Entonces el registro de cambio incluye la mutación y todos los refrescos, tokens o reintentos que origine. Se excluyen la carga anterior y el tráfico independiente. Si la fila se actualiza con la mutación, no se fuerza una recarga.

### Requirement: Evidencia y conclusiones

Cada medición SHALL estar respaldada por su propia captura y un registro que permita reconstruir el total sin exponer datos privados.

#### Scenario: CA-4 · Relaciona cada conteo con una captura distinta

- **GIVEN** Dadas las dos ejecuciones reales.
- **WHEN** Cuando se contrastan los registros, las filas y las imágenes.
- **THEN** Entonces cada fila incluye commit probado, rol, acción, cantidad, método, ruta, estado HTTP y nombre de operación si existe. La cantidad coincide con las peticiones incluidas y cada enlace apunta a su propia imagen legible.

#### Scenario: CA-5 · Explica diferencias verificables por acción

- **GIVEN** Dados resultados válidos de ambas acciones.
- **WHEN** Cuando se completa la comparación técnica.
- **THEN** Entonces se informan por separado las diferencias de conteo de carga y cambio, las cabeceras de caché observadas, la semántica de errores HTTP y GraphQL y el contrato de imágenes. Se distinguen observaciones, límites y decisiones de diseño.
