# Design

## Context

El TP4 usa `app.js` como script clásico, llama a REST y persiste `origen.carrito`. El SDL del PR #6 y los cambios #7, #8 y #12 definen los formatos. En `e57762b` los resolvers de dominio están vacíos.

## Goals / Non-Goals

**Goals** — Migrar cada flujo cuando responda su operación real. Conservar navegación, filtros, resumen del carrito y devolución visible del pedido.

**Non-Goals** — Cambios al SDL, reglas de precios, autorización, SQL y validación Zod.

## Decisions

Pasar `index.html` a módulo y usar `consultar` de `graphql.js` (#14). Mantener documentos constantes con nombre para menú, sesión, ingreso, salida, reseñas, publicación, creación y seguimiento. Probar con Vitest y jsdom simulando el transporte. Antes de retirar una llamada REST comprobar el flujo contra el resolver integrado, sin reintentos por REST.

Adaptar `espresso` a `EXPRESO`, `filtrado` a `FILTRADO`, `pasteleria` a `PASTELERIA`, `variedad` a `origen` y `q` a `texto`. Omitir filtros vacíos. Ignorar respuestas antiguas tras otra búsqueda. Indicar el número devuelto dentro del límite de 50. `variedad.descripcion` describe el origen. El SDL carece de la descripción propia de cada producto. Confirmar esa diferencia con Gian antes de retirar la tarjeta anterior.

Kloster define `mesaId` como número de mesa (1 a 12) y retiro con `null`. `NuevoPedidoInput` excluye `cliente`. Se propone a Kloster y Alejo reemplazar ese campo obligatorio por el usuario de la sesión cuando exista y permitir pedido anónimo. El servidor resuelve la identidad, valida entre 1 y 20 renglones con cantidades de 1 a 20 y calcula el total. El seguimiento por número no expone datos personales.

Gian resuelve `yo`, `login`, `logout`, `resenas` y `crearResena`. Reemplazar el autor editable por la identidad de sesión. Conservar el borrador mientras se inicia sesión. El servidor valida texto y puntaje. Los servicios, los loaders de pedidos y la validación de dominio quedan con sus dueños.

## Risks / Trade-offs

Tratar datos de almacenamiento, mensajes y contenido de usuarios como texto con `textContent`. Bloquear el doble envío mientras la mutación está en curso. Una falla de red deja el resultado incierto. Ofrecer consulta antes de repetir.

Si el grupo requiere datos que falten, acordar con Gian un PR de contrato separado antes de conectar ese flujo. El catálogo y la compra no dependen del alta de reseñas.
