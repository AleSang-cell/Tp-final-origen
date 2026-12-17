## Decisiones

- **Qué se borra.** Las funciones que ningún resolver llama: `crear`, `listar`, `obtenerConItems` (solo la usaba `crear`) y `cambiarEstado`. Con ellas se van los tipos `NuevoPedido` y `Id`, los imports que quedan sin uso y el bloque de comentario de la falla de validación del TP4, que describía `crear`.
- **Qué se conserva.** `buscarProducto` (la usa `crearDesdeGraphQL`), `crearDesdeGraphQL`, `obtenerParaSeguimiento`, `listarCola` y `cambiarEstadoValidando`, con `ItemPedido` y `PedidoGraphQL`, que usa `crearDesdeGraphQL`.
- **Cómo se verifica.** Un test compara los nombres exportados del servicio con esas cuatro funciones. Los tests de GraphQL existentes prueban que nada del comportamiento cambió.
- **Fuera de alcance.** La columna `pedidos.mesa` y los tipos `PedidoConItems` y `PedidoItem` de `tipos.ts`. Quedan sin uso en el código, pero se tocan en otro cambio.

## Riesgos

- Un archivo fuera de `src/services` que llame a una de las funciones borradas. `npm run typecheck` lo detecta.
