# Design

## Context

`pedidos.service.ts` (TP4) crea el pedido con `crear({ mesa, cliente, items })`, sin validar tipos ni rangos: la validación del TP4 vive en la ruta REST, que desaparece en el cierre. El esquema GraphQL (pieza 0.B) ya declara `crearPedido`. La base tiene `pedidos.mesa` como texto y estado interno `abierto`; `resolvers/enums.ts` traduce `PENDIENTE` ↔ `abierto`.

## Goals / Non-Goals

**Goals:**

- `crearPedido` con validación completa, total del dominio y todo-o-nada.
- No romper REST: `crear()` conserva su firma y comportamiento hasta el cierre.

**Non-Goals:**

- `pedido(id)` (spec `f1-pedidos-seguir`), `pedidos(estado)` y `cambiarEstadoPedido` (`f1-cola-barra`), DataLoaders (`f1-sin-n-mas-1`) y autorización por campo (`f1-falla-30`).
- Límites de profundidad, costo y alias: son de Alejo (`seguridad.ts`).

## Decisions

**Validación con Zod** en `src/graphql/validaciones/pedidos.ts`:

```ts
const MSG_CANTIDAD = 'La cantidad debe estar entre 1 y 20';
const itemSchema = z.object({
  productoId: z.string().regex(/^\d+$/, 'Uno de los productos del pedido no existe'), // ID llega como string
  cantidad: z.number().int(MSG_CANTIDAD).min(1, MSG_CANTIDAD).max(20, MSG_CANTIDAD),
});
export const nuevoPedidoSchema = z.object({
  mesaId: z.number().int().positive('La mesa indicada no existe').nullish(),
  items: z.array(itemSchema).min(1, MSG_ITEMS).max(20, MSG_ITEMS), // MSG_ITEMS = 'El pedido debe tener entre 1 y 20 ítems'
});
```

El resolver llama a `validar(nuevoPedidoSchema, input)` (helper de la pieza 0.B), que convierte el error de Zod en `BAD_USER_INPUT` usando el mensaje de la **primera** regla que falla (`issues[0].message`). Por eso cada regla lleva su mensaje fijo en castellano, nunca con el valor recibido (fallas 5 a 7): sin mensaje propio, Zod usaría el genérico de su locale. El mensaje de cantidad es «La cantidad debe estar entre 1 y 20», como en la consigna.

**Resolver delgado.** `crearPedido` valida y llama a `pedidosService.crearDesdeGraphQL(entrada, usuario)`. No controla rol: es público.

**Service.** Se agrega `crearDesdeGraphQL` en `pedidos.service.ts`; `crear()` no se toca. La función nueva:

1. Si hay `mesaId`, busca la mesa con `mesas.service.ts` (`SELECT … WHERE numero = $1`) y falla con `errorEntrada` si no existe.
2. Busca los productos de **todos** los ítems antes de escribir; si falta alguno, falla con `errorEntrada`. Así un renglón inválido nunca deja un pedido a medias.
3. Calcula el total con `calcularPrecio()` (no se recalcula en ningún otro lado).
4. Inserta el pedido y los ítems con consultas parametrizadas, dentro de una transacción (`BEGIN`/`COMMIT`, `ROLLBACK` ante cualquier error).
5. Devuelve la fila para que los field resolvers resuelvan `items` y `mesa`.

`cliente` (columna de texto existente) se completa con el `username` de la sesión si hay usuario; si no, queda `null`. No viene del input.

**Mesas.** `docker/initdb/01-esquema.sql` agrega `CREATE TABLE IF NOT EXISTS mesas (id SERIAL PRIMARY KEY, numero INTEGER NOT NULL UNIQUE)` con las mesas 1 a 12 sembradas, y `ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS mesa_id INTEGER REFERENCES mesas(id)`. Se **expande**, no se renombra: `pedidos.mesa` queda hasta el cierre. `mesaId` del input es el **número** de mesa (1 a 12), no el id de fila; se documenta en el README.

**Estado.** El pedido se inserta con el estado interno `abierto` (valor del mapeo de enums para `PENDIENTE`); el resolver traduce con `enums.ts`.

**Campos del tipo.** `Pedido.mesa` se resuelve en `mesa.resolvers.ts` buscando por `mesa_id` (null si no hay). `Pedido.items` y `ItemPedido.producto` se resuelven con consultas simples por ahora; los loaders de la spec `f1-sin-n-mas-1` los reemplazan sin cambiar el contrato.

## Risks / Trade-offs

- **Transacciones en pg-mem:** `BEGIN`/`ROLLBACK` sobre el adaptador de pg-mem puede comportarse distinto del PostgreSQL real. Mitigación: validar todo antes de escribir (paso 2), de modo que el `ROLLBACK` sea la segunda línea de defensa, y correr CA-14 también con `DB_EN_MEMORIA=0`.
- **`ALTER TABLE ADD COLUMN IF NOT EXISTS` en pg-mem:** puede no estar soportado. Si falla, la columna se declara directamente en el `CREATE TABLE` del esquema y se anota en el PR.
- **Resultado:** `ADD COLUMN IF NOT EXISTS` funciona en pg-mem. `ROLLBACK` no: pg-mem deja la fila insertada. Los tests no cubren el `ROLLBACK`; la validación previa (paso 2) evita escrituras parciales por entrada inválida.
- **IDs seed no estables:** los tests buscan productos por nombre, nunca por id fijo (los «5» y «19» de la consigna dependen del seed).
- **Errores de tipo (CA-10):** los rechaza el propio GraphQL antes del resolver; la forma exacta del mensaje la define Apollo, por eso el test comprueba el código y no el texto.
- **Productos inactivos:** `productos.activo` existe en la base, pero el service del TP4 no lo filtra. Esta spec **no** cambia ese comportamiento; si el catálogo (Gian) decide ocultar inactivos, se coordina en su spec.
