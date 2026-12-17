## Why

La API REST del TP4 se borró en `f3-limpieza-rest`, pero `pedidos.service.ts` sigue con las funciones que solo usaba REST (`crear`, `listar`, `obtenerConItems` y `cambiarEstado`). Nadie las llama, salvo un test: el CA-18 de `f1-pedidos-crear` («REST sigue creando pedidos»). Ese criterio ya no tiene sentido sin REST, y hay que corregir la spec antes de borrar el código.

## What Changes

- Se reemplaza el CA-18 de `f1-pedidos-crear` («REST sigue creando pedidos») por uno de GraphQL, y se quita la frase «se conserva para REST hasta el cierre» del requisito «Mesas de la base».
- Se borran de `pedidos.service.ts` las cuatro funciones de REST, y los tipos `NuevoPedido` y `Id`.
- Se agrega un test que fija qué funciones expone el servicio.

No cambia el SDL, ni ninguna operación de GraphQL, ni el esquema SQL. La columna `pedidos.mesa` (texto) se conserva: borrarla es otro cambio.

## Capabilities

### Modified Capabilities

- `pedidos`: el requisito «Mesas de la base» se reemplaza por «Mesas sembradas» y se agrega «El servicio de pedidos solo expone GraphQL».

## Impact

- **Responsable**: Kloster (Fase 1). Revisa Naza.
- **Archivos**: `src/services/pedidos.service.ts`, `tests/unit/mesas.test.ts` y `tests/unit/pedidos-service.test.ts`.
- **Comportamiento que se pierde a propósito**: crear pedidos con la mesa en texto, que solo hacía REST.
