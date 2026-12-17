## Context

El TP4 expone una API REST sobre Express con services ya seguros (consultas parametrizadas, contraseñas con bcrypt, sesión con cookie). El final reemplaza las rutas por un único endpoint GraphQL y reutiliza los mismos services. Los cuatro integrantes implementan sus resolvers en paralelo, así que el esquema, los errores, el control de rol y la validación tienen que existir antes y ser iguales para todos.

Hechos observados en el código del TP4:

- La base guarda los estados `abierto`, `preparando`, `listo` y `entregado`, los roles en minúscula y el tipo `espresso`.
- Las columnas de dinero son `NUMERIC` y `pg` las devuelve como texto (`"2500.00"`).
- `UsuarioSesion` (`src/tipos.ts`) tiene `id`, `username`, `rol` y `nombre`.
- El middleware `requiereRol` de REST responde `Necesitás iniciar sesión.` (401) y `No tenés permisos para esta operación.` (403).
- El panel usa operaciones que el esquema de referencia no trae: ABM de productos, cambio de contraseña y los indicadores de facturación, ticket promedio, producto más vendido y unidades por tipo.

## Goals / Non-Goals

**Goals:**

- Un esquema SDL completo y estable, que no haga falta tocar durante las fases 1 a 4.
- Helpers chicos, puros y con tests, que usan todos los resolvers.
- Tipos generados que relacionan cada tipo GraphQL con su fila de la base.

**Non-Goals:**

- Montar Apollo en Express, el contexto, los loaders y el índice de resolvers: ya están en la pieza 0.C (Kloster).
- Implementar resolvers de dominio: son las fases 1 a 4.
- Las reglas de profundidad, costo, alias y `formatError`: son de la Fase 3 (Alejo).
- El esquema de prueba con `resetear` y `sembrar`: es de la Fase 4 (Naza), en `schema.test.graphql`.

## Decisions

### Esquema

- Se parte del esquema de referencia de la consigna sin cambiar nombres de campos.
- Se agrega `limite: Int` en `Query.productos` y `Query.pedidos`. El máximo (50) lo valida con Zod el dueño de cada resolver: la consigna pide paginación con un límite máximo como parte de la falla 28.
- Para que el panel siga funcionando igual que en el TP4 se agregan `crearProducto`, `actualizarProducto`, `eliminarProducto`, `cambiarContrasena` y `resumenVentas`, todos de rol ADMIN, como estaban en las rutas `/api/admin/*` y `/api/reportes/*`. Es una decisión del grupo pendiente de confirmar con la cátedra. Si se descarta, se quitan en un PR propio antes de la Fase 2.
- El reporte por variedad del panel se reemplaza por `reportePorOrigen`. El diagnóstico no tiene equivalente (fallas 21 y 22).
- Los montos son `Int` en pesos: los precios del catálogo son enteros. Los resolvers convierten el `NUMERIC` con `Number()`. `ticketPromedio` se redondea al entero más cercano.
- Las fechas son `String` en ISO 8601 (`creadoEn`, `creadaEn`), convertidas con `toISOString()`.
- Los roles de cada operación se documentan con un comentario `#` en el SDL. El control real se hace en cada resolver.

### Enums con valores internos

| Enum | Valor en GraphQL | Valor interno |
| --- | --- | --- |
| EstadoPedido | PENDIENTE · EN_PREPARACION · LISTO · ENTREGADO · CANCELADO | abierto · preparando · listo · entregado · cancelado |
| Rol | ADMIN · BARISTA · MOZO · CLIENTE | admin · barista · mozo · cliente |
| TipoProducto | EXPRESO · FILTRADO · PASTELERIA | espresso · filtrado · pasteleria |

Apollo Server acepta un objeto de resolvers por enum que asocia cada valor del esquema con su valor interno. Se define una vez en `src/graphql/resolvers/enums.ts`, completando la exportación `resolversEnums` que la pieza 0.C ya incluye en el índice de resolvers. Por eso no hace falta tocar `index.ts`. Con eso no hay migración de datos y los services siguen recibiendo los valores de la base. La alternativa (migrar la base a mayúsculas) obligaba a tocar los services y los tests de REST durante la etapa en paralelo.

### Errores

| Constructor | extensions.code | Mensaje por defecto |
| --- | --- | --- |
| `errorEntrada(mensaje)` | BAD_USER_INPUT | (obligatorio) |
| `noEncontrado(mensaje)` | NOT_FOUND | (obligatorio) |
| `noAutenticado(mensaje?)` | UNAUTHENTICATED | Necesitás iniciar sesión. |
| `prohibido(mensaje?)` | FORBIDDEN | No tenés permisos para esta operación. |
| `demasiadosIntentos(mensaje?)` | TOO_MANY_REQUESTS | Demasiados intentos. Probá de nuevo más tarde. |

`src/graphql/errores.ts` exporta un constructor por código que devuelve un `GraphQLError` (no lo lanza), para escribir `throw errorEntrada('...')`. Los códigos se exportan también como constantes para que los tests no repitan textos sueltos. El código `INTERNAL_SERVER_ERROR` no tiene constructor: lo asigna `formatError` (Fase 3) a todo error no previsto.

### Autorización

`src/graphql/autorizacion.ts` recibe solo lo que necesita del contexto (`Pick<Contexto, 'usuario'>`), así se puede testear sin Express ni Apollo. `requiereRol` usa el tipo `Rol` de `src/tipos.ts` (valores internos). Los resolvers de campos sensibles (falla 30) usan el mismo helper.

### Validación con Zod

`validar(esquema, entrada)` usa `safeParse`. Si falla, toma el primer `issue` y lanza `errorEntrada(issue.message)`. Cada regla de Zod del proyecto MUST definir su mensaje en castellano. Como red de seguridad se activan los mensajes en castellano de Zod 4, la versión que instaló la pieza 0.A (`z.config(z.locales.es())`). Ningún mensaje se arma concatenando la entrada del usuario.

### Contexto

0.B crea `src/graphql/contexto.ts` solo con la interfaz `Contexto` (`req`, `res`, `usuario`), porque codegen y `autorizacion.ts` necesitan el tipo. La 0.C (Kloster) agrega en ese archivo el campo `loaders` y la función que arma el contexto por petición.

### Tipos generados

`codegen.ts` usa los plugins `typescript` y `typescript-resolvers` y genera `src/graphql/generado.ts`. Configuración:

- `contextType`: `./contexto#Contexto`.
- `mappers` en `src/graphql/modelos.ts`: `Producto` a `ProductoConPrecio`, `Pedido` a la fila de pedidos, `ItemPedido` a la fila de `pedido_items`, `Mesa` a `{ id, numero }`, `Resena` a `Comentario` y `Usuario` a `UsuarioSesion`. Así cada field resolver recibe la fila de la base como padre.
- `enumValues` con los mismos valores internos que `enums.ts`, para que los argumentos lleguen tipados con los valores de la base.
- `scalars.ID`: entrada `string`, salida `string | number` (la base devuelve ids numéricos).
- `useTypeImports: true`: los resolvers importan los tipos generados con `import type`, así `tsx` no necesita el archivo en tiempo de ejecución ni dentro de Docker.

El archivo generado va al `.gitignore` (lo agrega 0.A) y se regenera con `pretest` y `pretypecheck`. Si se versionara, cada cambio de esquema produciría conflictos en un archivo de miles de líneas.

### Ubicación de los tests

| Test | Nivel | Criterios |
| --- | --- | --- |
| `tests/unit/esquema.test.ts` | unitario | CA-1 a CA-5 |
| `tests/resolvers/enums.test.ts` | resolvers (un ApolloServer de prueba con el esquema real, `resolversEnums` y resolvers de prueba, y `executeOperation`) | CA-6 a CA-9 |
| `tests/unit/errores.test.ts` | unitario | CA-10 a CA-14 |
| `tests/unit/autorizacion.test.ts` | unitario | CA-15 a CA-19 |
| `tests/unit/validar.test.ts` | unitario | CA-20 a CA-23 |
| `npm run codegen` y `npm run typecheck` | verificación por comando | CA-24 |

## Risks / Trade-offs

- **Cambios al esquema después del congelamiento** → se hacen en un PR propio y chico (`schema/<que-cambia>`) y todos traen `main` a su rama. Por eso esta spec incluye todo lo previsible: operaciones del panel y argumento `limite`.
- **Mensajes de Zod por defecto en inglés o con la entrada** → reglas con mensaje propio, mensajes de Zod 4 en castellano como red de seguridad y CA-22 en los tests.
- **Tipado de los enums con valores internos en codegen** → si `enumValues` genera tipos incómodos, se ajusta la configuración en el mismo PR, sin cambiar el contrato.
- **Operaciones del panel no previstas por la consigna** → si la cátedra las rechaza, se quitan antes de que la Fase 2 las implemente.
- **Apollo Server 4 está fuera de soporte** → la consigna lo exige. Se fija la versión y se acepta el aviso de npm.
- **Orden de merge con 0.C** → la 0.C crea un esquema provisorio y un `enums.ts` vacío. Si las dos ramas los crearan desde cero, chocarían. Por eso la implementación de esta pieza arranca desde `main` con la 0.C ya mergeada y edita esos archivos.
- **Los tests de la 0.C usan el esquema provisorio** (`yo` y `logout`) → los dos campos siguen en el esquema completo, así que esos tests no cambian.
