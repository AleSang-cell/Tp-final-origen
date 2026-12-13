# Design

## Context

En `main` (`c88e038`), el TP4 todavía usa `app.js` como script clásico y persiste `origen.carrito`. La [guía de Gian](https://github.com/AleSang-cell/Tp-final-origen/blob/c88e03883e19876fab58c71fdebb85159b94a720/docs/operaciones/catalogo-sesion-admin.md) y los resolvers de producto, sesión y reseñas ya concuerdan con el SDL. `pedido.resolvers.ts` y `mesa.resolvers.ts` siguen vacíos. El carrito y los flujos REST de pedidos pueden convivir con las secciones migradas mientras Kloster completa el backend.

## Goals / Non-Goals

**Goals** — Migrar cada flujo cuando responda su operación real. Conservar navegación, filtros, resumen del carrito y devolución visible del pedido.

**Non-Goals** — Cambios al SDL, reglas de precios, autorización, SQL y validación Zod.

## Decisions

Pasar `index.html` a módulo y usar `consultar` de `graphql.js` (#14). Mantener documentos constantes con nombre para menú, sesión, ingreso, salida, reseñas, publicación, creación y seguimiento. Probar con Vitest y jsdom simulando el transporte. Antes de retirar una llamada REST comprobar el flujo contra el resolver integrado, sin reintentos por REST.

Adaptar `espresso` a `EXPRESO`, `filtrado` a `FILTRADO`, `pasteleria` a `PASTELERIA`, `variedad` a `origen` y `q` a `texto`. Omitir filtros vacíos. El servidor acepta Brasil, Colombia y Etiopía, quita los espacios de los extremos de la búsqueda y admite hasta 60 caracteres. `precioMax` es opcional, en pesos enteros no negativos. El TP4 no tiene ese control. Usar el límite por defecto de 50 y contar las tarjetas recibidas. `variedad.descripcion` describe el origen. El SDL no incluye la descripción propia del producto.

Kloster define `mesaId` como número de mesa (1 a 12) y retiro con `null`. `NuevoPedidoInput` excluye `cliente`. Se propone a Kloster y Alejo reemplazar ese campo obligatorio por el usuario de la sesión cuando exista y permitir pedido anónimo. El servidor resuelve la identidad, valida entre 1 y 20 renglones con cantidades de 1 a 20 y calcula el total. El seguimiento por número no expone datos personales.

Reutilizar la cookie `sid` HttpOnly con las credenciales del mismo origen del cliente #14. El servidor recorta `usuario` y conserva los espacios de `contrasena`. `yo: null` es una sesión ausente. El límite de intentos de login se informa sin reintentar. No exigir sesión para ver el menú, comprar ni leer reseñas.

En `crearResena`, el resolver obtiene el autor de la sesión y valida la entrada con Zod. Reemplazar el autor editable por la identidad de sesión. Mantener el borrador mientras se inicia sesión y no repetir la publicación automáticamente. Usar el autor que devuelve la API para cada reseña.

## Risks / Trade-offs

Tratar datos de almacenamiento, mensajes y contenido de usuarios como texto con `textContent`. Bloquear el doble envío mientras la mutación está en curso. Una falla de red deja el resultado incierto. Ofrecer consulta antes de repetir.

Si el grupo requiere datos que falten, acordar con Gian un PR de contrato separado antes de conectar ese flujo. El catálogo y la compra no dependen del alta de reseñas.
