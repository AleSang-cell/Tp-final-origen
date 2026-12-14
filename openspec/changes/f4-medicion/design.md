# Design

## Context

`REST-VS-GRAPHQL.md` distingue diez peticiones de API durante la recarga REST de las dos necesarias para sesión y pedidos. El cambio registró token, PATCH y actualización. Los resultados de GraphQL siguen pendientes. La UI del panel inicia la carga al recuperar la sesión.

## Goals / Non-Goals

**Goals** — Repetir el procedimiento de 0.D con datos de prueba, el mismo rol y dos registros independientes. Comparar también los costos y límites de la migración.

**Non-Goals** — Cambiar el panel para reducir el conteo, medir la cola de barra, usar mocks o atribuir una mejora de latencia al número de peticiones.

## Decisions

Usar Chromium, DevTools → Network con Fetch/XHR, Disable cache y Preserve log, o el registro equivalente de Playwright como en 0.D. Preparar un pedido de prueba visible y dejar cerrada la barra. Registrar el SHA de la aplicación medida. Tras el login ya hay pedidos cargados, por eso cambiar de pestaña no sirve como medición de carga.

Aplicar CA-2 y CA-3 en orden. Conservar los nombres de operación y los estados HTTP visibles o asociados a cada fila. Guardar `docs/mediciones/graphql-carga-pedidos.png` y `docs/mediciones/graphql-cambio-estado.png`. Mantener `rest-carga-pedidos.png` y `rest-cambio-estado.png`. No guardar cookies, contraseñas, valores de tokens, cuerpos completos ni archivos HAR sin depurar.

Comparar los conteos observados con 2 y 3 respectivamente. Describir el uso de GET y POST, cabeceras reales de caché y las limitaciones de medir con caché deshabilitada. Comparar el PATCH REST con la mutación y su posible HTTP 200 con `errors`. Para archivos contrastar `/api/admin/subir-archivo` con `POST /api/admin/imagenes`, Base64 y CSRF de #12. Mantener el resumen en una página.

Las pruebas de evidencia de Vitest verifican los registros documentados, la suma de peticiones detalladas, las dos rutas PNG y la presencia de los temas comparados. La revisión visual comprueba el momento de limpieza, la correspondencia con la acción, los filtros y la legibilidad. Evitar fijar cifras esperadas de GraphQL en los tests.

## Risks / Trade-offs

Si hay errores HTTP o GraphQL, incluso `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED` o `FORBIDDEN`, conservar el diagnóstico aparte y repetir con un pedido y una sesión válidos. No contar una operación rechazada como transición confirmada.

El panel depende de la sesión de Gian y de los resolvers de Kloster. Medir solo tras integrarlos con el panel. Si cambia el commit entre capturas, repetir ambas para que sean comparables.
