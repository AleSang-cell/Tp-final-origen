# pedidos Specification

## Purpose

Pedidos por GraphQL: crear un pedido, seguirlo por id, listar la cola de la barra y cambiar su estado, resolviendo las relaciones por lotes y con autorización en `Mesa.pedidos`.

El esquema declara estas piezas en la pieza 0.B; estas funcionalidades no agregan ni cambian SDL.

## Requirements

### Requirement: Crear un pedido

El sistema MUST aceptar `crearPedido` sin sesión. `mesaId` es opcional: si falta o es `null`, el pedido es para retirar en la barra y `Pedido.mesa` vale `null`. El total MUST calcularse en el servidor con `calcularPrecio()` por la cantidad de cada ítem, y el estado inicial MUST ser `PENDIENTE`.

#### Scenario: CA-1 · Un cliente sin sesión crea el pedido de ejemplo de la consigna

- **WHEN** (Dado un cliente sin sesión, la mesa 4 y los productos «Espresso Mediano Colombia» y «Muffin de chocolate», Cuando ejecuta `crearPedido` con `mesaId: 4` y dos expresos medianos de Colombia más un muffin)
- **THEN** (Entonces recibe `estado` igual a `PENDIENTE`, `total` igual a 17220 y `mesa.numero` igual a 4)

#### Scenario: CA-2 · El total sale del dominio y no de la entrada

- **WHEN** (Dado un producto cuyo `calcularPrecio()` vale 7360, Cuando se crea un pedido con 3 unidades)
- **THEN** (Entonces `total` vale 22080 y cada `items[].subtotal` vale `calcularPrecio()` por la cantidad)

#### Scenario: CA-3 · Un pedido sin mesa es para retirar en la barra

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `crearPedido` sin `mesaId`)
- **THEN** (Entonces el pedido se crea con `estado` `PENDIENTE` y `mesa` vale `null`)

#### Scenario: CA-4 · El pedido queda guardado con sus ítems

- **WHEN** (Dado un `crearPedido` exitoso con dos renglones, Cuando se consulta la base)
- **THEN** (Entonces existe una fila en `pedidos` con el estado interno `abierto` y dos filas en `pedido_items` con el precio unitario del momento)

### Requirement: Validación de la cantidad de ítems

El sistema MUST rechazar con `BAD_USER_INPUT` un pedido con menos de 1 o más de 20 ítems, sin crear ningún pedido.

#### Scenario: CA-5 · Un pedido sin ítems se rechaza

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `crearPedido` con `items: []`)
- **THEN** (Entonces recibe un error con `extensions.code` `BAD_USER_INPUT` y no se crea ningún pedido)

#### Scenario: CA-6 · Un pedido con 21 ítems se rechaza y con 20 se acepta

- **WHEN** (Dados dos pedidos, uno con 21 renglones y otro con 20, Cuando se ejecuta `crearPedido` con cada uno)
- **THEN** (Entonces el de 21 recibe `BAD_USER_INPUT` y no se crea, y el de 20 se crea con `estado` `PENDIENTE`)

### Requirement: Validación de la cantidad por ítem

El sistema MUST rechazar con `BAD_USER_INPUT` cualquier cantidad que no sea un entero entre 1 y 20, sin crear ningún pedido (falla 9 del TP4).

#### Scenario: CA-7 · Cantidad cero se rechaza

- **WHEN** (Dado un pedido con un ítem de cantidad 0, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` con el mensaje «La cantidad debe estar entre 1 y 20» y no se crea ningún pedido)

#### Scenario: CA-8 · Cantidad negativa se rechaza

- **WHEN** (Dado un pedido con un ítem de cantidad -3, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT`, no se crea ningún pedido y la tabla `pedidos` conserva la misma cantidad de filas)

#### Scenario: CA-9 · Cantidad mayor al máximo se rechaza y el máximo se acepta

- **WHEN** (Dados dos pedidos con un ítem de cantidad 21 y otro de cantidad 20, Cuando se ejecuta `crearPedido` con cada uno)
- **THEN** (Entonces el de 21 recibe `BAD_USER_INPUT` y el de 20 se crea)

#### Scenario: CA-10 · Una cantidad no entera o de otro tipo no llega al resolver

- **WHEN** (Dado un pedido con `cantidad: 1.5` o con `cantidad: "2"` en las variables, Cuando se ejecuta `crearPedido`)
- **THEN** (Entonces la respuesta trae un error de GraphQL por tipo inválido, con `extensions.code` `BAD_USER_INPUT`, y no se crea ningún pedido)

### Requirement: Mesa y producto deben existir

El sistema MUST rechazar con `BAD_USER_INPUT` una mesa o un producto inexistente. Ningún error esperado puede terminar como `INTERNAL_SERVER_ERROR`.

#### Scenario: CA-11 · Mesa inexistente

- **WHEN** (Dado un pedido con `mesaId: 99`, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` con el mensaje «La mesa indicada no existe» y no se crea ningún pedido)

#### Scenario: CA-12 · Producto inexistente

- **WHEN** (Dado un pedido con un `productoId` que no existe, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` con el mensaje «Uno de los productos del pedido no existe» y no se crea ningún pedido)

#### Scenario: CA-13 · Un id de producto que no es un número se rechaza sin error interno

- **WHEN** (Dado un pedido con `productoId: "abc"`, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` y el código no es `INTERNAL_SERVER_ERROR`)

#### Scenario: CA-14 · Un renglón inválido no deja un pedido a medias

- **WHEN** (Dado un pedido con un primer ítem válido y un segundo ítem con producto inexistente, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` y no queda ninguna fila nueva en `pedidos` ni en `pedido_items`)

### Requirement: Seguridad de la entrada (fallas 1 a 4 y 5 a 7 del TP4)

Los valores del `input` MUST llegar a SQL solo como parámetros, y los mensajes de error MUST NOT reflejar la entrada del usuario.

#### Scenario: CA-15 · Una cadena maliciosa como id no ejecuta SQL

- **WHEN** (Dado un pedido con `productoId: "1; DROP TABLE pedidos; --"`, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` y la tabla `pedidos` sigue existiendo)

#### Scenario: CA-16 · El mensaje de error no refleja la entrada

- **WHEN** (Dado un pedido con `productoId: "<script>alert(1)</script>"`, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces el `message` del error no contiene el texto `<script>` ni el valor enviado)

### Requirement: Consultar un pedido por id sin sesión

El sistema MUST devolver el estado, los ítems (con producto, cantidad y subtotal) y el total de un pedido existente a cualquier cliente, con o sin sesión. Los estados MUST salir con los nombres del esquema (`PENDIENTE`, no `abierto`).

#### Scenario: CA-1 · Un anónimo ve su pedido recién creado

- **WHEN** (Dado un pedido creado con dos expresos medianos de Colombia y un muffin, Cuando un cliente sin sesión ejecuta `pedido(id)` con ese id)
- **THEN** (Entonces recibe `estado` `PENDIENTE`, `total` igual a 17220 y dos ítems con sus cantidades)

#### Scenario: CA-2 · Los ítems traen producto, cantidad y subtotal

- **WHEN** (Dado ese pedido, Cuando se piden `items { producto { nombre precio } cantidad subtotal }`)
- **THEN** (Entonces el ítem de los expresos tiene `cantidad` 2, `producto.precio` 7360 y `subtotal` 14720)

#### Scenario: CA-3 · El estado se muestra con el nombre del esquema

- **WHEN** (Dado un pedido cuyo estado interno en la base es `preparando`, Cuando se consulta `estado`)
- **THEN** (Entonces el valor es `EN_PREPARACION`)

#### Scenario: CA-4 · Un usuario con rol también puede consultarlo

- **WHEN** (Dados un cliente, un mozo, un barista y un admin con sesión, Cuando cada uno ejecuta `pedido(id)` de un pedido existente)
- **THEN** (Entonces los cuatro reciben el mismo pedido)

### Requirement: Pedido inexistente

El sistema MUST devolver `null` cuando el id no corresponde a ningún pedido, sin error y sin revelar detalles internos.

#### Scenario: CA-5 · Id inexistente devuelve null

- **WHEN** (Dado un id que no existe, Cuando un cliente ejecuta `pedido(id)`)
- **THEN** (Entonces `data.pedido` es `null` y la respuesta no trae `errors`)

#### Scenario: CA-6 · Un id con formato inválido devuelve null y no un error interno

- **WHEN** (Dado `id: "abc"`, Cuando un cliente ejecuta `pedido(id)`)
- **THEN** (Entonces `data.pedido` es `null` y el código de error, si lo hubiera, no es `INTERNAL_SERVER_ERROR`)

### Requirement: Seguridad de la consulta (fallas 1 a 4 del TP4)

El `id` MUST llegar a SQL solo como parámetro.

#### Scenario: CA-7 · Una cadena maliciosa como id no ejecuta SQL

- **WHEN** (Dado `id: "1 OR 1=1"`, Cuando un cliente ejecuta `pedido(id)`)
- **THEN** (Entonces `data.pedido` es `null`, no se devuelve ningún otro pedido y la tabla `pedidos` conserva sus filas)

### Requirement: Cantidad fija de consultas

Al listar pedidos con sus ítems, productos y mesas, el sistema MUST ejecutar como máximo 4 consultas SQL, sin importar la cantidad de pedidos.

#### Scenario: CA-1 · Veinte pedidos en a lo sumo 4 consultas

- **WHEN** (Dados 20 pedidos con varios ítems y mesas distintas y el contador en cero, Cuando un barista ejecuta `pedidos { id mesa { numero } items { cantidad producto { nombre } } }`)
- **THEN** (Entonces recibe los 20 pedidos completos y el contador vale 4 o menos)

#### Scenario: CA-2 · La cantidad no crece con los datos

- **WHEN** (Dada la misma consulta con 5 pedidos y con 20, Cuando se cuenta cada una)
- **THEN** (Entonces ambas hacen la misma cantidad de consultas)

#### Scenario: CA-3 · La relación inversa también va por lote

- **WHEN** (Dados pedidos de varias mesas, Cuando un barista ejecuta `pedidos { mesa { pedidos { id } } }`)
- **THEN** (Entonces se agrega una sola consulta para los pedidos de todas las mesas)

### Requirement: Resultados correctos por clave

Cada loader MUST devolver los resultados en el mismo orden que las claves recibidas.

#### Scenario: CA-4 · Cada pedido recibe sus propios ítems y su mesa

- **WHEN** (Dados pedidos con ítems y mesas distintas, Cuando se listan juntos)
- **THEN** (Entonces ningún pedido recibe ítems ni mesa de otro)

#### Scenario: CA-5 · Sin mesa o sin ítems no rompe el lote

- **WHEN** (Dados un pedido sin mesa y otro con mesa en la misma consulta, Cuando se listan)
- **THEN** (Entonces el primero trae `mesa: null` y el segundo su mesa, sin errores)

#### Scenario: CA-6 · El filtro por estado de la mesa se respeta

- **WHEN** (Dada una mesa con un pedido `PENDIENTE` y uno `LISTO`, Cuando un barista pide `mesa { pedidos(estado: LISTO) }`)
- **THEN** (Entonces recibe solo el pedido `LISTO`)

### Requirement: Caché por petición

Los loaders MUST crearse en cada petición y MUST NOT compartir caché entre peticiones ni usuarios.

#### Scenario: CA-7 · Un cambio se ve en la petición siguiente

- **WHEN** (Dado un pedido ya consultado, Cuando cambia su estado y se consulta en una petición nueva)
- **THEN** (Entonces la respuesta trae el estado nuevo)

### Requirement: Autorización en el campo `Mesa.pedidos`

El sistema MUST permitir `Mesa.pedidos` solo a BARISTA, MOZO y ADMIN, desde cualquier camino que llegue al campo.

#### Scenario: CA-1 · Un anónimo no llega a los pedidos de la mesa

- **WHEN** (Dados dos pedidos de la mesa 4, Cuando un cliente sin sesión ejecuta `pedido(id) { mesa { pedidos { id } } }` con el id de uno)
- **THEN** (Entonces recibe `UNAUTHENTICATED` y la respuesta no contiene el id del otro pedido)

#### Scenario: CA-2 · Un cliente con sesión tampoco

- **WHEN** (Dado un usuario CLIENTE, Cuando ejecuta la misma consulta)
- **THEN** (Entonces recibe `FORBIDDEN` y ningún dato de la lista)

#### Scenario: CA-3 · El personal sí

- **WHEN** (Dados un mozo, un barista y un admin, Cuando cada uno ejecuta la consulta)
- **THEN** (Entonces reciben los pedidos de la mesa sin errores)

#### Scenario: CA-4 · Un alias no saltea el control

- **WHEN** (Dado un anónimo, Cuando pide `pedidos` con dos alias y estados distintos dentro de `mesa`)
- **THEN** (Entonces recibe `UNAUTHENTICATED` y ninguna lista)

### Requirement: La mesa propia sigue siendo pública

El sistema MUST seguir mostrando `Pedido.mesa { numero }` a cualquiera que consulte el pedido.

#### Scenario: CA-5 · Un anónimo ve su número de mesa

- **WHEN** (Dado un pedido de la mesa 4, Cuando un anónimo ejecuta `pedido(id) { mesa { numero } }`)
- **THEN** (Entonces recibe `numero` 4 sin errores)

### Requirement: Listar la cola de pedidos

El sistema MUST permitir `pedidos` solo a BARISTA, MOZO y ADMIN, filtrando por `estado` y por `mesaId` cuando vienen, ordenados del más antiguo al más nuevo.

#### Scenario: CA-1 · Filtrar por estado

- **WHEN** (Dados un pedido `PENDIENTE` y uno `LISTO`, Cuando un barista ejecuta `pedidos(estado: PENDIENTE)`)
- **THEN** (Entonces recibe solo el pedido `PENDIENTE`)

#### Scenario: CA-2 · Dos estados en una sola operación

- **WHEN** (Dados pedidos `PENDIENTE` y `EN_PREPARACION`, Cuando un barista ejecuta una operación con dos alias de `pedidos`, uno por estado)
- **THEN** (Entonces recibe las dos listas en una sola respuesta, con ítems y mesa de cada pedido)

#### Scenario: CA-3 · Filtrar por mesa

- **WHEN** (Dados pedidos de las mesas 4 y 5, Cuando un mozo ejecuta `pedidos(mesaId: 4)`)
- **THEN** (Entonces recibe solo los de la mesa 4)

#### Scenario: CA-4 · El orden es el de una cola

- **WHEN** (Dados tres pedidos creados en orden, Cuando un barista ejecuta `pedidos`)
- **THEN** (Entonces salen en el orden en que se crearon)

#### Scenario: CA-5 · Sin sesión está prohibido

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `pedidos`)
- **THEN** (Entonces recibe `UNAUTHENTICATED` y ningún dato de pedidos)

#### Scenario: CA-6 · Un cliente con sesión no puede

- **WHEN** (Dado un usuario CLIENTE, Cuando ejecuta `pedidos`)
- **THEN** (Entonces recibe `FORBIDDEN` y ningún dato de pedidos)

#### Scenario: CA-7 · Mozo y admin sí pueden

- **WHEN** (Dados un mozo y un admin, Cuando cada uno ejecuta `pedidos`)
- **THEN** (Entonces ambos reciben la lista)

### Requirement: Límite máximo de la lista

El sistema MUST aceptar `limite` entre 1 y 50, con 50 por defecto, y MUST rechazar cualquier otro valor con `BAD_USER_INPUT`.

#### Scenario: CA-8 · Más de 50 se rechaza

- **WHEN** (Dado un barista, Cuando ejecuta `pedidos(limite: 51)`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` con el mensaje «El límite debe estar entre 1 y 50»)

#### Scenario: CA-9 · Menos de 1 se rechaza

- **WHEN** (Dado un barista, Cuando ejecuta `pedidos(limite: 0)`)
- **THEN** (Entonces recibe `BAD_USER_INPUT`)

#### Scenario: CA-10 · El límite recorta la lista

- **WHEN** (Dados cinco pedidos, Cuando un barista ejecuta `pedidos(limite: 2)`)
- **THEN** (Entonces recibe los dos más antiguos)

### Requirement: Transiciones de estado válidas

`cambiarEstadoPedido` MUST permitir solo `PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO`, y `CANCELADO` únicamente desde `PENDIENTE`. Cualquier otra transición MUST rechazarse con `BAD_USER_INPUT` sin modificar el pedido.

#### Scenario: CA-11 · Avanzar paso a paso

- **WHEN** (Dado un pedido `PENDIENTE`, Cuando un barista lo pasa a `EN_PREPARACION`, luego a `LISTO` y luego a `ENTREGADO`)
- **THEN** (Entonces cada respuesta trae el estado nuevo y el pedido queda `ENTREGADO`)

#### Scenario: CA-12 · Cancelar solo desde PENDIENTE

- **WHEN** (Dados un pedido `PENDIENTE` y otro `EN_PREPARACION`, Cuando un barista pasa cada uno a `CANCELADO`)
- **THEN** (Entonces el primero queda `CANCELADO`, y el segundo recibe `BAD_USER_INPUT` y conserva su estado)

#### Scenario: CA-13 · Saltar un paso se rechaza

- **WHEN** (Dado un pedido `PENDIENTE`, Cuando un barista lo pasa a `LISTO`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` y el pedido sigue `PENDIENTE`)

#### Scenario: CA-14 · Retroceder o repetir se rechaza

- **WHEN** (Dado un pedido `LISTO`, Cuando un barista lo pasa a `PENDIENTE` o a `LISTO`)
- **THEN** (Entonces cada intento recibe `BAD_USER_INPUT` y el pedido sigue `LISTO`)

#### Scenario: CA-15 · Un pedido terminado no se mueve

- **WHEN** (Dados un pedido `ENTREGADO` y otro `CANCELADO`, Cuando un barista intenta cambiar cada uno)
- **THEN** (Entonces ambos reciben `BAD_USER_INPUT` y conservan su estado)

### Requirement: Permisos y errores del cambio de estado

El sistema MUST permitir `cambiarEstadoPedido` solo a BARISTA y ADMIN, y MUST responder `NOT_FOUND` si el pedido no existe.

#### Scenario: CA-16 · Un mozo no puede

- **WHEN** (Dado un usuario MOZO, Cuando ejecuta `cambiarEstadoPedido`)
- **THEN** (Entonces recibe `FORBIDDEN` y el pedido conserva su estado)

#### Scenario: CA-17 · Anónimo y cliente no pueden

- **WHEN** (Dados un anónimo y un cliente, Cuando cada uno ejecuta `cambiarEstadoPedido`)
- **THEN** (Entonces el anónimo recibe `UNAUTHENTICATED` y el cliente `FORBIDDEN`)

#### Scenario: CA-18 · Un admin sí puede

- **WHEN** (Dados un admin y un pedido `PENDIENTE`, Cuando lo pasa a `EN_PREPARACION`)
- **THEN** (Entonces el pedido queda `EN_PREPARACION`)

#### Scenario: CA-19 · Pedido inexistente

- **WHEN** (Dados un barista y un id que no existe, Cuando ejecuta `cambiarEstadoPedido`)
- **THEN** (Entonces recibe `NOT_FOUND` y no `INTERNAL_SERVER_ERROR`)

### Requirement: Seguridad de los filtros (fallas 1 a 4 del TP4)

Los filtros MUST llegar a SQL solo como parámetros.

#### Scenario: CA-20 · El filtro de mesa no permite inyección

- **WHEN** (Dado un barista, Cuando ejecuta `pedidos` con la variable `mesaId` en `"4 OR 1=1"`)
- **THEN** (Entonces recibe un error por tipo inválido y la tabla `pedidos` conserva sus filas)

### Requirement: Mesas sembradas

El sistema MUST tener las mesas 1 a 12 sembradas, y la columna `pedidos.mesa_id` MUST ser nullable con clave foránea a `mesas`. La columna `pedidos.mesa` (texto) se conserva sin uso.

#### Scenario: CA-17 · Las doce mesas existen y la 4 está entre ellas

- **WHEN** (Dada la base recién creada con el esquema, Cuando se consulta la tabla `mesas`)
- **THEN** (Entonces hay 12 filas con `numero` de 1 a 12)

#### Scenario: CA-18 · Un pedido de GraphQL guarda la mesa por id

- **WHEN** (Dada la base con las mesas sembradas, Cuando se ejecuta `crearPedido` con `mesaId: 4`)
- **THEN** (Entonces el pedido queda con `mesa_id` igual al id de la mesa 4 y la columna `mesa` (texto) en nulo)

### Requirement: El servicio de pedidos solo expone GraphQL

`src/services/pedidos.service.ts` MUST exponer únicamente `crearDesdeGraphQL`, `obtenerParaSeguimiento`, `listarCola` y `cambiarEstadoValidando`. No MUST conservar funciones que solo usaba REST.

#### Scenario: CA-19 · Las funciones exportadas son las de GraphQL

- **WHEN** (Dado el módulo `pedidos.service`, Cuando se listan sus funciones exportadas)
- **THEN** (Entonces son exactamente `cambiarEstadoValidando`, `crearDesdeGraphQL`, `listarCola` y `obtenerParaSeguimiento`)

#### Scenario: CA-20 · Las operaciones de GraphQL siguen igual

- **WHEN** (Dadas las operaciones `crearPedido`, `pedido`, `pedidos` y `cambiarEstadoPedido`, Cuando se ejecutan sus tests)
- **THEN** (Entonces todos pasan sin cambios)
