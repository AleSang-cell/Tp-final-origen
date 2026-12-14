# Design

## Context

`servidor.ts` concatena el SDL de pruebas y `resolvers/index.ts` agrega los resolvers de test solo en el entorno de pruebas. `src/db.ts` distingue pg-mem de PostgreSQL con `enMemoria`. `src/server.ts` ya inicializa datos al arrancar. Los scripts de Vitest y Playwright están instalados en el proyecto.

## Goals / Non-Goals

**Goals** — Poder ejecutar cada recorrido por separado, cambiar su orden o repetirlo sin compartir sesiones ni pedidos.

**Non-Goals** — Exponer herramientas administrativas en producción, alterar los scripts compartidos, reemplazar el backend en los E2E o eliminar los tests heredados.

## Decisions

Implementar primero el aislamiento tras la aprobación. Comprobar los módulos en procesos independientes o con caché de módulos aislada para que `config.nodeEnv` se lea de nuevo. Los dos resolvers comprueban el entorno y `enMemoria` antes de acceder a datos. Usar `prohibido()` para el rechazo. Las mutaciones carecen de argumentos y no necesitan un esquema Zod nuevo.

`resetear` usa `restaurarBaseEnMemoria()` y `sembrar` espera `inicializarBase()`. La restauración recupera el esquema inicial. Confirmar con Kloster que las mesas 1 a 12 están presentes al integrar #7. Verificar sesiones anteriores con una cookie del ciclo previo. Si la sesión se guarda fuera de la base, coordinar la invalidación con Gian en `src/middleware/sesion.ts`.

Configurar `webServer` de Playwright con `npm start`, `NODE_ENV=test`, `DB_EN_MEMORIA=1`, puerto exclusivo, URL local y `reuseExistingServer: false`. Usar un solo trabajador para la base compartida. Limitar `testDir` a `tests/e2e/` y elegir `testMatch` para `*.e2e.ts` de modo que Vitest no los recolecte como `*.test.ts` o `*.spec.ts`.

Antes de cada recorrido enviar por HTTP dos operaciones nombradas separadas, primero reset y luego siembra. Verificar HTTP, ausencia de `errors` y booleanos. Crear contextos limpios y usar selectores por rol, nombre y número confirmado. Esperar estados observables con margen para el refresco de diez segundos, sin pausas fijas ni ID constante. El segundo recorrido crea su propio pedido desde el sitio. Los datos de login de prueba nunca se copian al frontend.

Gian provee catálogo, precio y sesión (#12). Kloster provee pedidos, mesa y loaders (#7 a #10). Usar los servicios reales. `BAD_USER_INPUT`, `UNAUTHENTICATED`, `FORBIDDEN` o `NOT_FOUND` no constituyen éxito aunque la respuesta traiga datos parciales.

## Risks / Trade-offs

El servidor de desarrollo puede estar usando el puerto elegido. Si el puerto está ocupado, abortar el arranque antes de intentar preparar datos. No apuntar los helpers a una URL externa.

Mantener separados los tests de seguridad del código público y los dos recorridos Playwright. Coordinar con Alejo cualquier ajuste a la configuración compartida. Evitar incluir cookies o contraseñas en informes.
