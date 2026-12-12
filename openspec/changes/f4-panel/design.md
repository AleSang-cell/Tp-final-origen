# Design

## Context

En `e57762b`, `admin.js` lanza varias solicitudes REST después del ingreso. El PR #12 define los formatos de Gian y deja `f2-panel` sujeto a decisión del grupo. El PR #9 especifica las transiciones y el orden. Aún faltan los resolvers de negocio y la ruta de imágenes.

## Goals / Non-Goals

**Goals** — Conservar la navegación, el ingreso por cookie, la actualización de filas y los mensajes del panel del TP4.

**Non-Goals** — Modificar `schema.graphql`, el montaje de Express, los servicios o la política de permisos. La toma de capturas está en `f4-medicion`.

## Decisions

Importar `consultar` y `subirImagen` desde `graphql.js`. Pasar `admin.html` a módulo. Usar documentos fijos con nombres distinguibles (`SesionPanel`, `PedidosPanel`, `CambiarEstadoPanel`, entre otros). Simular respuestas en Vitest y jsdom, incluidas las parciales con `errors`. Mantener los flujos REST aún sin migrar hasta comprobar su reemplazo. Evitar repetir una acción por otra vía ante un error.

ADMIN accede al panel completo. BARISTA puede leer y cambiar pedidos, MOZO solo leerlos y CLIENTE no entra al listado. Ocultar controles sin permiso y dejar la autorización definitiva al resolver. Permitir PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO y cancelación solo desde PENDIENTE. Tras la mutación usar el pedido devuelto para actualizar ambas vistas. Si la fila quedó obsoleta, volver a consultar.

Kloster ordena por antigüedad y limita a 50. Ordenar la página visible de más reciente a más antiguo para conservar la vista TP4. El resumen muestra hasta cinco recientes de esa página. Confirmar con Kloster el caso de más de 50 antes de afirmar que son los últimos globales. El SDL carece de `Pedido.cliente` y `Usuario.nombre`. Revisar con Gian y Kloster si se acepta mostrar solo los campos disponibles o se necesita un PR de contrato.

`reportePorOrigen` agrupa por origen y acepta fechas ISO de calendario. El reporte REST incluía producto y el SDL carece de ese desglose. Confirmar esa diferencia con Gian. `probarConexion` devuelve un booleano. Mantener del lado servidor las validaciones de host y fechas. `textContent` para datos o mensajes, incluso ante errores HTTP 200.

Para la imagen, leer el archivo y pedir el token de la sesión actual dentro de `graphql.js`. La ruta de Gian en `src/routes/imagenes.routes.ts` valida formato y límite de 2 MB. Gian coordina con Alejo su montaje en `src/app.ts` antes del parser global. Probar JSON y cabeceras con `fetch` simulado y verificar luego contra la ruta real.

Para `f2-panel`, mapear los campos del formulario a `tipo`, `nombre`, `origen`, `tamanio`, `gramosCafe`, `precioBase`, `precioPorGramo` y `descripcion`. El precio calculado no sustituye al precio base. Gian mantiene validación Zod y servicios. No inferir valores de edición ausentes en `Producto`.

## Risks / Trade-offs

Si el grupo retira un campo o exige el desglose anterior, acordar el ajuste con Gian y corregir la spec en un commit propio antes de escribir esos tests. Los bloques de pedidos e imágenes se pueden revisar independientemente.

Nunca incluir credenciales, cookies, Base64 ni tokens en mensajes, capturas o registros. Un fallo de una sección no debe borrar otra ya cargada.
