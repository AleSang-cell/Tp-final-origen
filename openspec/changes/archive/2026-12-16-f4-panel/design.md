# Design

## Context

En `main` (`c88e038`) el panel aún usa REST. La [guía de Gian](https://github.com/AleSang-cell/Tp-final-origen/blob/c88e03883e19876fab58c71fdebb85159b94a720/docs/operaciones/catalogo-sesion-admin.md) documenta la sesión, los usuarios, el reporte, la conexión y las imágenes ya integrados. Gian confirmó además el alcance de `f2-panel` en el [PR #26](https://github.com/AleSang-cell/Tp-final-origen/pull/26). Su [guía del panel](https://github.com/AleSang-cell/Tp-final-origen/blob/ebb54c2839ea81876126bb6b48bfbfd0b7f947bc/docs/operaciones/catalogo-sesion-admin.md#panel-rol-admin) y los resolvers de `ebb54c2` implementan las cinco operaciones declaradas en el SDL. Verificar su merge antes de conectarlas. Los mapas de pedidos y mesas de Kloster siguen vacíos en esta base.

## Goals / Non-Goals

**Goals** — Conservar la navegación, el ingreso por cookie, la actualización de filas y los mensajes del panel del TP4.

**Non-Goals** — Modificar `schema.graphql`, el montaje de Express, los servicios o la política de permisos. La toma de capturas está en `f4-medicion`.

## Decisions

Pasar `admin.html` a módulo, importar `consultar` del cliente #14 y agregar `subirImagen` a `graphql.js`. Mantener operaciones fijas y nombradas, entre ellas `SesionPanel`, `PedidosPanel` y `CambiarEstadoPanel`. Simular respuestas en Vitest y jsdom, incluidas las parciales con `errors`. Mantener REST por flujo hasta comprobar su reemplazo y nunca reintentar una mutación fallida por otro transporte.

ADMIN accede al panel completo. BARISTA puede leer y cambiar pedidos, MOZO solo leerlos y CLIENTE no entra al listado. Ocultar controles sin permiso y dejar la autorización definitiva al resolver. Permitir PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO y cancelación solo desde PENDIENTE. Tras la mutación usar el pedido devuelto para actualizar ambas vistas. Si la fila quedó obsoleta, volver a consultar.

Kloster ordena por antigüedad y limita a 50. Ordenar la página visible de más reciente a más antiguo para conservar la vista TP4. El resumen muestra hasta cinco recientes de esa página. Confirmar con Kloster el caso de más de 50 antes de afirmar que son los últimos globales. El SDL carece de `Pedido.cliente` y `Usuario.nombre`. Revisar con Gian y Kloster si se acepta mostrar solo los campos disponibles o se necesita un PR de contrato.

`reportePorOrigen` acepta fechas opcionales y agrupa por origen. El reporte REST incluía producto y el SDL carece de ese desglose. Identificar las filas como totales por origen. `probarConexion` devuelve un booleano. Mantener en el servidor las validaciones de host y fechas. Usar `textContent` para datos y mensajes, incluso ante errores HTTP 200.

`subirImagen` lee el archivo y obtiene el token de la sesión actual. `src/app.ts` ya monta `imagenes.routes.ts` antes del parser global. La ruta valida cookie, rol, CSRF, extensión, contenido y tamaño (PNG, JPG, GIF o WEBP de hasta 2 MB). Probar el JSON y las cabeceras con `fetch` simulado y luego contra la ruta real.

Validar el mapeo del TP4 al SDL de #26 al construir `input`. Traducir `espresso` a `EXPRESO`, `filtrado` a `FILTRADO` y `pasteleria` a `PASTELERIA`. Enviar `nombre` (2 a 80 caracteres), `precioBase` y `precioPorGramo` (enteros de 0 a 1.000.000) y `descripcion` (hasta 300 caracteres). En café, `origen` admite Brasil, Colombia y Etiopía, `tamanio` exige de 1 a 30 caracteres y `gramosCafe` de 1 a 100. Evitar convertir un campo vacío en cero. Gian mantiene el esquema Zod y las reglas del servicio.

## Risks / Trade-offs

`Producto` devuelve `precio`, pero carece de `precioBase`, `precioPorGramo` y `descripcion` del producto. `variedad.descripcion` pertenece al origen. El validador del #26 convierte los opcionales ausentes en cero o texto vacío. Por eso CA-15 requiere una decisión explícita del operador. Para precargar esos datos desde el servidor, coordinar con Gian un PR de contrato separado en `src/graphql/schema.graphql` y `producto.resolvers.ts`, con los permisos necesarios.

Nunca incluir credenciales, cookies, Base64 ni tokens en mensajes, capturas o registros. Un fallo de una sección no debe borrar otra ya cargada.
