## Why

La migración de REST a GraphQL necesita un contrato común antes de que los cuatro integrantes trabajen en paralelo. Si cada uno escribe su parte del esquema, los helpers de errores o el control de roles en su propia rama, los pull requests chocan en los mismos archivos. La pieza 0.B de la Fase 0 fija ese contrato una sola vez y lo deja congelado para las fases 1 a 4.

## What Changes

- Se agrega el esquema SDL completo en `src/graphql/schema.graphql`: el esquema de referencia de la consigna, más el argumento `limite` en las listas (falla 28) y las operaciones que necesita el panel de administración para seguir funcionando igual que en el TP4 (ABM de productos, cambio de contraseña y resumen de ventas).
- Se agregan los valores internos de los enums (`src/graphql/resolvers/enums.ts`), para que GraphQL publique `PENDIENTE`, `ADMIN` o `EXPRESO` mientras la base conserva `abierto`, `admin` y `espresso`. No se migran datos.
- Se agregan helpers compartidos con tests unitarios:
  - `src/graphql/errores.ts`: un constructor por cada `extensions.code` esperado.
  - `src/graphql/autorizacion.ts`: `requiereSesion` y `requiereRol`.
  - `src/graphql/validar.ts`: convierte un error de Zod en `BAD_USER_INPUT` con un mensaje legible.
- Se agrega la configuración de GraphQL Code Generator (`codegen.ts`) con los mappers hacia los tipos de la base (`src/graphql/modelos.ts`) y el tipo `Contexto` que ya define la pieza 0.C.
- El esquema provisorio de la pieza 0.C se reemplaza completo por el esquema de esta spec.
- No cambia el comportamiento de la API REST: sigue funcionando hasta el cierre.

## Capabilities

### New Capabilities

- `contrato-graphql`: esquema SDL, valores internos de los enums, errores con `extensions.code`, control de sesión y rol, y validación de entrada con Zod.

### Modified Capabilities

Ninguna.

## Impact

- **Responsable**: Gian (pieza 0.B de la Fase 0). Revisa Alejo.
- **Depende de**: las piezas 0.A (Alejo) y 0.D (Naza), ya en `main`, y la pieza 0.C (Kloster, rama `base/servidor`). La 0.C se mergea primero porque ya trae el montaje de Apollo, el contexto, el índice de resolvers y un esqueleto de `enums.ts` y de `schema.graphql` que esta pieza completa. Así las dos ramas no crean los mismos archivos.
- **Desbloquea**: las fases 1 a 4, que implementan los resolvers sobre este contrato.
- **Comportamiento del TP4 que se conserva**:
  - los mensajes de sesión y permisos del middleware de autorización (`Necesitás iniciar sesión.` y `No tenés permisos para esta operación.`);
  - los roles y estados guardados en la base, sin migración de datos;
  - la regla de no reflejar la entrada del usuario en los mensajes de error (fallas 5 a 7);
  - la ausencia de cualquier operación de diagnóstico (fallas 21 y 22).
- **Archivos que quedan congelados al mergear**: `src/graphql/schema.graphql`, `src/graphql/resolvers/enums.ts`, `src/graphql/errores.ts`, `src/graphql/autorizacion.ts`, `src/graphql/validar.ts`, `src/graphql/modelos.ts` y `codegen.ts`. Después, un cambio a cualquiera de ellos va en un PR propio y chico.
