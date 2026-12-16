# recorridos-de-pedidos Specification

## Purpose

El equipo necesita verificar que el pedido enviado desde la página pública llegue a la barra y que el cliente vea el estado confirmado. Las pruebas deben poder repetirse sin alterar datos de desarrollo.

### Contrato

Extensión propuesta únicamente para `src/graphql/schema.test.graphql`.

```graphql
extend type Mutation {
  resetear: Boolean!
  sembrar: Boolean!
}
```

Fragmento de las operaciones de producción usadas por las pantallas.

```graphql
type Query {
  productos(filtro: FiltroProductos, limite: Int): [Producto!]!
  pedido(id: ID!): Pedido
  pedidos(mesaId: Int, estado: EstadoPedido, limite: Int): [Pedido!]!
  yo: Usuario
}
type Mutation {
  crearPedido(input: NuevoPedidoInput!): Pedido!
  login(usuario: String!, contrasena: String!): Usuario!
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!
}
```

Toda respuesta con `errors` durante la preparación o el recorrido interrumpe el paso, incluso con HTTP 200. Registrar el nombre de operación y el código recibido, sin secretos.

## Requirements

### Requirement: Aislamiento de los datos

Las mutaciones de preparación MUST existir únicamente en `NODE_ENV=test` y operar exclusivamente sobre pg-mem.

#### Scenario: CA-1 · Excluye ambas mutaciones fuera de test

- **GIVEN** Dados procesos con entorno de desarrollo o producción.
- **WHEN** Cuando se construyen el esquema efectivo y el mapa de resolvers de cada proceso.
- **THEN** Entonces ninguno expone `resetear` ni `sembrar`. Ambos documentos fallan validación antes de ejecutar y no se modifica la base.

#### Scenario: CA-2 · Impide operar sobre PostgreSQL real

- **GIVEN** Dado `NODE_ENV=test` con `DB_EN_MEMORIA=0` y acceso a base simulado para detectar llamadas.
- **WHEN** Cuando se invoca cada mutación de preparación.
- **THEN** Entonces ambas se rechazan con `FORBIDDEN` antes de cualquier restauración, inicialización o escritura.

#### Scenario: CA-3 · Restablece y siembra datos reproducibles

- **GIVEN** Dada la base de test en memoria con pedidos y sesiones previas.
- **WHEN** Cuando se ejecutan `resetear` y después `sembrar`, y se repite el ciclo.
- **THEN** Entonces cada respuesta devuelve `true` sin errores. Los pedidos y las sesiones previas desaparecen. Tras sembrar se recuperan los mismos usuarios y catálogo sin duplicados, y las mesas de #7 cuando su esquema esté integrado.

### Requirement: Recorridos con la API real

Playwright MUST arrancar un servidor de prueba propio, reiniciar y sembrar antes de cada caso y ejercitar las pantallas sin sustituir respuestas de la API.

#### Scenario: CA-4 · El cliente crea y consulta un pedido

- **GIVEN** Dado un navegador limpio, catálogo sembrado y mesa 4.
- **WHEN** Cuando un visitante agrega dos Espresso Mediano Colombia y un Muffin de chocolate, elige la mesa en el campo numérico con nombre accesible «Mesa» y confirma desde la página.
- **THEN** Entonces aparece un único ID, el total de $17.220 del ejemplo de #7 y el carrito vacío. El seguimiento de ese ID y `pedido(id)` confirman PENDIENTE, mesa 4, cantidades y total.

#### Scenario: CA-5 · La barista lleva a LISTO el pedido del cliente

- **GIVEN** Dados dos contextos de navegador aislados y la barista autenticada con la cola abierta.
- **WHEN** Cuando el cliente crea un pedido nuevo en este mismo caso y la barista espera el refresco, identifica el ID y pulsa preparar y luego marcar listo.
- **THEN** Entonces la tarjeta muestra mesa e ítems correctos y pasa por EN_PREPARACION antes de desaparecer. La consulta real `pedido(id)` y el seguimiento actualizado por el cliente confirman LISTO para ese mismo ID.

### Requirement: Regresiones del frontend del TP4

El frontend migrado MUST usar construcción segura del DOM, un transporte único y documentos GraphQL fijos.

#### Scenario: CA-6 · Renderiza datos y errores como texto

- **GIVEN** Dados contenido de usuario y mensajes con caracteres de marcado.
- **WHEN** Cuando se revisan los scripts públicos y se representan esos valores.
- **THEN** Entonces no hay escrituras con `innerHTML` y los valores se muestran como texto sin crear elementos a partir de ellos.

#### Scenario: CA-7 · Centraliza el acceso a red

- **GIVEN** Dados el sitio, el panel y la barra ya migrados.
- **WHEN** Cuando se revisan las llamadas de los archivos públicos.
- **THEN** Entonces solo `src/public/js/graphql.js` invoca `fetch`, incluso para imágenes y su token CSRF.

#### Scenario: CA-8 · Mantiene las operaciones libres de interpolación

- **GIVEN** Dados los documentos de consulta y mutación del frontend.
- **WHEN** Cuando se analizan los textos y los valores enviados.
- **THEN** Entonces cada operación tiene nombre, sus constantes carecen de `${` y los valores del usuario llegan mediante variables.
