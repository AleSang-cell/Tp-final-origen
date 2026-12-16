# Design

## Context

El PR #9 de Kloster ordena cada lista por `creado_en ASC, id ASC`, con máximo de 50 por campo. Los resolvers de usuario, pedido y mesa aún faltan en `e57762b`.

## Goals / Non-Goals

**Goals** — Mostrar el siguiente trabajo de la barra y evitar regresiones de estado ante acciones concurrentes.

**Non-Goals** — Modificar el listado administrativo, las transiciones del servicio o los permisos de servidor.

## Decisions

Usar un módulo de navegador y `consultar` para sesión, cola y avances. Los dos alias resuelven la restricción de un solo estado por campo. Validar el documento contra el SDL y contrastar el costo con Alejo. Kloster resuelve `Pedido.mesa`, `Pedido.items` e `ItemPedido.producto` con los servicios y loaders de #10. La pantalla evita navegar a `Mesa.pedidos`.

Unir por ID, descartar estados ajenos a la cola y ordenar por instante ISO convertido a tiempo y después por ID numérico ascendente. El ID es una cadena GraphQL y el servicio usa enteros. Concatenar las listas sin ordenarlas dejaría pedidos antiguos detrás de otros nuevos.

Iniciar una lectura al verificar el rol y usar un reloj de 10 segundos, probado con temporizadores simulados en Vitest y jsdom. Omitir ciclos si otra lectura sigue abierta. Invalidar lecturas anteriores a una mutación confirmada o a la salida. Al cerrar sesión o abandonar la página, cancelar el reloj y evitar volver a dibujar datos privados.

Bloquear el botón del pedido en curso. Aplicar el estado devuelto y reconciliar con la cola. El servidor valida la entrada con Zod y las transiciones según #9, controla permisos y resuelve conflictos. Renderizar con nodos y `textContent`.

## Risks / Trade-offs

La vista representa hasta los 50 más antiguos por estado. Acordar paginación con Kloster y Gian si hace falta ampliar el alcance, en un PR de esquema separado.

Un fallo al enviar una mutación puede dejar su resultado incierto. Consultar de nuevo antes de ofrecer otro avance. Un error en uno de los alias invalida toda la lectura según #5.
