# Tasks

Orden: spec → test en rojo → código en verde. El commit de la spec va primero y solo.

## 1. Spec

- [x] 1.1 Commit `spec: f1-limpieza-pedidos, reemplaza el CA-18 de REST`

## 2. Test en rojo

- [x] 2.1 `tests/unit/mesas.test.ts`: el CA-18 pasa a probar `crearPedido` por GraphQL (lo dice la spec del punto 1)
- [x] 2.2 `tests/unit/pedidos-service.test.ts`: CA-19. El CA-20 son los tests de GraphQL que ya existen

## 3. Implementación en verde

- [x] 3.1 `pedidos.service.ts`: borrar `crear`, `listar`, `obtenerConItems`, `cambiarEstado`, `NuevoPedido` e `Id`, y los imports que queden sin uso (CA-19)

## 4. Cierre

- [x] 4.1 `npm test`, `npm run typecheck` y `npm run check:security` en verde
- [x] 4.2 Archivar el cambio (en el mismo PR, como último commit)
