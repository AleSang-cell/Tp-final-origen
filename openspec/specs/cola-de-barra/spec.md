# cola-de-barra Specification

## Purpose

La barista necesita ver qué preparar primero sin cambiar de pestaña ni perder la posición de los pedidos en curso. El panel del TP4 no ofrece una cola con ítems y refresco automático.

### Contrato

Extracto del SDL de #6 y documentos de la pantalla. La sesión es la misma del sitio y el panel.

```graphql
enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }
type Query {
  yo: Usuario
  pedidos(mesaId: Int, estado: EstadoPedido, limite: Int): [Pedido!]!
}
type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!
}
```

```graphql
query ColaBarra {
  pendientes: pedidos(estado: PENDIENTE, limite: 50) { ...FichaBarra }
  enPreparacion: pedidos(estado: EN_PREPARACION, limite: 50) { ...FichaBarra }
}
fragment FichaBarra on Pedido {
  id estado creadoEn mesa { numero } items { cantidad producto { nombre } }
}
mutation AvanzarPedido($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}
```

## Requirements

### Requirement: Acceso del personal

La pantalla SHALL comprobar la sesión antes de pedir la cola y respetar los roles de #9.

#### Scenario: CA-1 · Exige sesión del personal

- **GIVEN** Dado `yo: null` o un usuario CLIENTE.
- **WHEN** Cuando se entra a `/barra.html`.
- **THEN** Entonces sin sesión se ofrece iniciar sesión y con CLIENTE se informa falta de permiso. En ambos casos se omiten cola y temporizador.

#### Scenario: CA-2 · Distingue consulta de operación

- **GIVEN** Dado un ingreso válido o una cookie activa.
- **WHEN** Cuando se reconoce el rol.
- **THEN** Entonces MOZO puede leer sin botones de avance. BARISTA y ADMIN ven los controles permitidos. Al salir se vacía la vista y se detiene el refresco.

### Requirement: Cola unificada

Cada actualización MUST solicitar los dos estados en una única operación y mostrar una sola cola con el orden del PR #9.

#### Scenario: CA-3 · Obtiene ambas listas con dos alias

- **GIVEN** Dada una sesión habilitada.
- **WHEN** Cuando se carga `ColaBarra`.
- **THEN** Entonces un único POST contiene `pendientes` y `enPreparacion`. Cada tarjeta muestra número, estado, hora, productos con cantidades y mesa o «Retiro en barra» si es nula. No hay peticiones por ítem.

#### Scenario: CA-4 · Ordena por fecha e ID en toda la cola

- **GIVEN** Dados el pendiente 10 de las 10:00 y los pedidos en preparación 2 de las 10:00 y 8 de las 09:59 del mismo día.
- **WHEN** Cuando se unen ambas listas.
- **THEN** Entonces aparecen 8, 2 y 10 en ese orden aunque el servidor entregue primero pendientes. Un pedido que pasa a preparación conserva su antigüedad.

#### Scenario: CA-5 · Refresca sin superponer lecturas

- **GIVEN** Dada la primera lectura completa sin pedidos.
- **WHEN** Cuando transcurren 9 segundos, luego 1 y luego 10 más con la segunda lectura aún pendiente.
- **THEN** Entonces primero se ve el aviso de cola vacía, a los 10 segundos se solicita otra lectura y a los 20 no se duplica la pendiente. Al abandonar la pantalla cesan las actualizaciones.

### Requirement: Avances y concurrencia

La barra MUST permitir solo los avances de preparación y basarse en el estado confirmado por el servidor.

#### Scenario: CA-6 · Avanza hasta LISTO y retira la tarjeta

- **GIVEN** Dado un pedido PENDIENTE y personal con permiso.
- **WHEN** Cuando se pulsa preparar y tras el éxito se pulsa marcar listo.
- **THEN** Entonces cada paso envía una sola `AvanzarPedido` con el mismo ID y el siguiente estado. Se ve EN_PREPARACION tras el primer éxito y la tarjeta sale tras LISTO. La barra no ofrece cancelar, entregar ni saltar pasos.

#### Scenario: CA-7 · Evita duplicados y respuestas obsoletas

- **GIVEN** Dado un refresco en curso y un doble clic sobre la misma acción.
- **WHEN** Cuando se confirma el avance antes de que vuelva el refresco anterior.
- **THEN** Entonces se cursa una sola mutación y la lectura vieja no revierte el estado ni reinserta un pedido listo.

#### Scenario: CA-8 · Recupera la cola tras un conflicto o error

- **GIVEN** Dada una cola ya cargada.
- **WHEN** Cuando un avance falla con `BAD_USER_INPUT` o `NOT_FOUND`, o el refresco falla por red o por datos parciales con `errors`.
- **THEN** Entonces se muestra el mensaje como texto y se conserva la última cola confirmada hasta una lectura válida. Tras el conflicto se solicita una lectura nueva sin reenviar la mutación.

#### Scenario: CA-9 · Interrumpe el trabajo si vence el permiso

- **GIVEN** Dada una sesión de personal en uso.
- **WHEN** Cuando la API responde `UNAUTHENTICATED` o `FORBIDDEN`.
- **THEN** Entonces se detienen las acciones y el temporizador, se descartan resultados tardíos y se ocultan los pedidos hasta comprobar de nuevo sesión y rol.
