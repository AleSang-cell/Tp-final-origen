# limite-login Specification

## Purpose

Asegurar que el límite de intentos de `login` de `f2-sesion` (5 fallos por cuenta y 30 por IP, cada 15 minutos) no se pueda esquivar con peticiones simultáneas. No cambia el SDL, los topes ni los mensajes.

## Requirements

### Requirement: El límite cuenta los intentos simultáneos

Cada `login` que pasa la validación MUST ocupar un lugar del cupo antes de comparar la contraseña, y MUST devolverlo si el login es correcto. Aunque lleguen muchas peticiones a la vez, el servidor MUST NOT comparar más de 5 contraseñas incorrectas por cuenta ni más de 30 por IP en cada ventana. Las demás MUST recibir `TOO_MANY_REQUESTS`.

#### Scenario: CA-11 · Sesenta intentos a la vez contra una cuenta

- **WHEN** (Dada una cuenta sin fallos, Cuando llegan a la vez 60 `POST /graphql` con `login` de esa cuenta y contraseñas equivocadas)
- **THEN** (Entonces el servidor compara exactamente 5 contraseñas: 5 respuestas son `UNAUTHENTICATED` y 55 son `TOO_MANY_REQUESTS`)

#### Scenario: CA-12 · Sesenta intentos a la vez contra cuentas distintas

- **WHEN** (Dada una IP sin fallos, Cuando llegan a la vez 60 `login` equivocados desde esa IP, cada uno con otro usuario)
- **THEN** (Entonces el servidor compara exactamente 30 contraseñas: 30 respuestas son `UNAUTHENTICATED` y 30 son `TOO_MANY_REQUESTS`)

#### Scenario: CA-13 · Un login correcto devuelve su lugar

- **WHEN** (Dados 4 fallos de una cuenta, Cuando esa cuenta inicia sesión bien 3 veces seguidas, después falla una vez y después intenta con la contraseña correcta)
- **THEN** (Entonces los 3 logins correctos funcionan, el fallo recibe `UNAUTHENTICATED` y el último intento recibe `TOO_MANY_REQUESTS`)

### Requirement: Un intento devuelto no deja rastro

Devolver un intento MUST restar 1 en el contador de la cuenta y en el de la IP solo si el contador sigue vigente y es mayor que 0. Si el contador queda en 0, MUST borrarse, para que la ventana de 15 minutos arranque con el primer fallo real.

#### Scenario: CA-14 · La ventana arranca con el primer fallo, no con un login correcto

- **WHEN** (Dada una cuenta sin fallos, Cuando en el minuto 0 se registra y se devuelve un intento, y en el minuto 14 hay 5 fallos)
- **THEN** (Entonces la cuenta sigue bloqueada en el minuto 16 y hasta el minuto 29, cuando vence. Lo mismo vale para la IP con 30 fallos. Devolver un intento que no existe o que ya venció no cambia el tope: hacen falta 5 fallos para bloquear la cuenta y 30 para bloquear la IP)
