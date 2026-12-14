# Operaciones de pedidos

Todas van a `POST /graphql` con `Content-Type: application/json`, en un cuerpo `{ "query": "...", "variables": { ... } }`.

## `crearPedido`

Pública: se puede pedir con o sin sesión.

```graphql
mutation CrearPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) {
    id
    estado
    total
    mesa { numero }
    items { cantidad subtotal producto { nombre } }
  }
}
```

Variables: dos expresos medianos de Colombia y un muffin en la mesa 4. Los `productoId` dependen de la carga inicial; se consultan con `productos { id nombre }`.

```json
{
  "input": {
    "mesaId": 4,
    "items": [
      { "productoId": "5", "cantidad": 2 },
      { "productoId": "19", "cantidad": 1 }
    ]
  }
}
```

Respuesta:

```json
{
  "data": {
    "crearPedido": {
      "id": "31",
      "estado": "PENDIENTE",
      "total": 17220,
      "mesa": { "numero": 4 },
      "items": [
        { "cantidad": 2, "subtotal": 14720, "producto": { "nombre": "Espresso Mediano Colombia" } },
        { "cantidad": 1, "subtotal": 2500, "producto": { "nombre": "Muffin de chocolate" } }
      ]
    }
  }
}
```

- `mesaId` es el número de mesa (1 a 12). Sin `mesaId`, el pedido es para retirar en la barra y `mesa` vale `null`.
- Entre 1 y 20 ítems, con cantidades enteras de 1 a 20.
- El total lo calcula el servidor; la entrada no lleva precios.

Errores (`extensions.code`: `BAD_USER_INPUT`):

| `message` | Cuándo |
| --- | --- |
| La cantidad debe estar entre 1 y 20 | Cantidad fuera de rango |
| El pedido debe tener entre 1 y 20 ítems | Sin ítems o más de 20 |
| La mesa indicada no existe | Número de mesa inexistente |
| Uno de los productos del pedido no existe | `productoId` inexistente o no numérico |

Con una base de Docker creada antes de la tabla `mesas`, hay que recrearla con `docker compose down -v` y `docker compose up -d --build` (borra los datos).

## `pedido`

Pública: conocer el id alcanza.

```graphql
query SeguirPedido($id: ID!) {
  pedido(id: $id) {
    estado
    total
    items { cantidad subtotal producto { nombre precio } }
  }
}
```

Variables: `{ "id": "31" }`

Respuesta:

```json
{
  "data": {
    "pedido": {
      "estado": "PENDIENTE",
      "total": 17220,
      "items": [
        { "cantidad": 2, "subtotal": 14720, "producto": { "nombre": "Espresso Mediano Colombia", "precio": 7360 } },
        { "cantidad": 1, "subtotal": 2500, "producto": { "nombre": "Muffin de chocolate", "precio": 2500 } }
      ]
    }
  }
}
```

Si el pedido no existe, o el id no es un número, `pedido` vale `null` y no hay `errors`.
