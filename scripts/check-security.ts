/**
 * =============================================================================
 * CHECKLIST DE SEGURIDAD EN CÓDIGO WEB — Cafetería Origen
 * =============================================================================
 *
 * Recorre el código del proyecto y evalúa, punto por punto, los ítems de las
 * planillas de seguridad del apunte "Redes y Seguridad" (OWASP Top 10).
 *
 *   npm run check:security
 *
 * Salida:
 *   ✔ PASA   el control está cubierto
 *   ✘ FALLA  el control se está violando
 *   ○ AVISO  control recomendado (no afecta la aprobación)
 *
 * El código de salida del proceso es 1 si falla algún control crítico.
 * Solo se ejecuta como programa: al importarlo (tests) no imprime nada.
 *
 * Los controles revisan el código que queda después de borrar la API REST.
 * Spec: openspec/changes/f3-check-security
 *
 * NOTA IMPORTANTE: este script NO explota nada. Sólo analiza el código
 * estáticamente, igual que las planillas de revisión del apunte.
 * =============================================================================
 */

import fs from 'fs';
import path from 'path';

const RAIZ = path.join(__dirname, '..');

/** Un ítem de la planilla de seguridad. */
export interface Control {
  id: string;
  categoria: string;
  titulo: string;
  detalle: string;
  /** 'ausente': el patrón NO debe aparecer · 'presente': el patrón debe aparecer. */
  tipo: 'ausente' | 'presente';
  /** Archivos o carpetas (relativos a la raíz del proyecto) a revisar. Tienen que existir todos. */
  archivos: string[];
  patron: RegExp;
  /** Si el archivo coincide con esta expresión, se saltea. */
  excepcion?: RegExp;
  /** Archivos (relativos a la raíz) que no se revisan. */
  excluir?: string[];
  /** Con 'presente': el patrón tiene que estar en cada ruta de `archivos`, no en una sola. */
  enCadaUno?: boolean;
  /** Regla propia, para lo que no entra en un patrón. Reemplaza a la evaluación común. */
  evaluarPropio?: (raiz: string) => Resultado;
  critico: boolean;
}

interface Hallazgo {
  archivo: string;
  linea: number;
  frase: string;
}

export interface Resultado {
  ok: boolean;
  resumen: string;
  ejemplos: string[];
  /** El control pasa, pero el resumen se muestra igual. */
  aviso?: boolean;
}

/* ============================== utilidades ============================== */

/**
 * Enmascara los comentarios (los reemplaza por espacios) sin alterar la
 * longitud del texto, para que las líneas reportadas sean las reales y la
 * documentación no se confunda con código ejecutable.
 */
function enmascararComentarios(texto: string): string {
  let salida = texto.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  salida = salida.replace(/(?<![:'"\w\/])\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '));
  return salida;
}

/** Lee un archivo sin sus comentarios. En el SDL de GraphQL empiezan con #. */
function leerCodigo(rutaAbsoluta: string): string {
  const texto = fs.readFileSync(rutaAbsoluta, 'utf8');
  if (rutaAbsoluta.endsWith('.graphql')) return texto.replace(/#[^\n]*/g, (m) => ' '.repeat(m.length));
  return enmascararComentarios(texto);
}

/** Ruta relativa a la raíz, siempre con / (también en Windows). */
function relativa(raiz: string, rutaAbsoluta: string): string {
  return path.relative(raiz, rutaAbsoluta).split(path.sep).join('/');
}

/** Devuelve la lista de archivos de una ruta (archivo o carpeta). */
function listarArchivos(raiz: string, rel: string): string[] {
  const absoluto = path.join(raiz, rel);
  if (!fs.existsSync(absoluto)) return [];
  if (fs.statSync(absoluto).isFile()) return [absoluto];

  const salida: string[] = [];
  (function recorrer(dir: string) {
    for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
      const completo = path.join(dir, entrada.name);
      if (entrada.isDirectory()) {
        if (entrada.name === 'node_modules') continue;
        recorrer(completo);
      } else if (/\.(ts|js|html|sql|yml|yaml)$/.test(entrada.name)) {
        salida.push(completo);
      }
    }
  })(absoluto);
  return salida;
}

/** Busca un patrón en un archivo y devuelve el primer hallazgo. */
function buscarEnArchivo(raiz: string, rutaAbsoluta: string, patron: RegExp): Hallazgo | null {
  const texto = leerCodigo(rutaAbsoluta);
  const m = patron.exec(texto);
  if (!m) return null;
  const linea = texto.slice(0, m.index).split(/\r?\n/).length;
  return {
    archivo: relativa(raiz, rutaAbsoluta),
    linea,
    frase: m[0].replace(/\s+/g, ' ').trim().slice(0, 90),
  };
}

/* ======================== diagnóstico (CFG-03) ======================== */

const RUTA_DIAGNOSTICO = 'src/routes/debug.routes.ts';
/** El import de debug.routes o el montaje de /api/_diagnostico. */
const RASTRO_DIAGNOSTICO = /debug\.routes|_diagnostico/;

/** Quedan rutas REST si src/routes tiene algo más que la subida de imágenes y el diagnóstico. */
function quedanRutasRest(raiz: string): boolean {
  const conocidas = ['src/routes/imagenes.routes.ts', RUTA_DIAGNOSTICO];
  return listarArchivos(raiz, 'src/routes').some((archivo) => !conocidas.includes(relativa(raiz, archivo)));
}

/**
 * El diagnóstico no puede existir. Mientras queden rutas REST se tolera el del
 * TP4, si exige el rol admin y no lee process.env: se borra con la limpieza.
 */
function evaluarDiagnostico(raiz: string): Resultado {
  const diagnostico = path.join(raiz, RUTA_DIAGNOSTICO);
  const existe = fs.existsSync(diagnostico);
  const rastros = listarArchivos(raiz, 'src')
    .filter((archivo) => archivo !== diagnostico)
    .map((archivo) => buscarEnArchivo(raiz, archivo, RASTRO_DIAGNOSTICO))
    .filter((hallazgo) => hallazgo !== null)
    .map((h) => `${h.archivo}:${h.linea}`);
  if (existe) rastros.unshift(RUTA_DIAGNOSTICO);

  if (rastros.length === 0) return { ok: true, resumen: '', ejemplos: [] };

  const lugares = rastros.join(', ');
  if (!quedanRutasRest(raiz)) {
    return { ok: false, resumen: `quedan restos del diagnóstico en ${lugares}`, ejemplos: [] };
  }

  const codigo = existe ? leerCodigo(diagnostico) : '';
  if (!/\brequiereRol\s*\(\s*['"]admin['"]\s*\)/.test(codigo)) {
    return { ok: false, resumen: `el diagnóstico no exige el rol admin (${lugares})`, ejemplos: [] };
  }
  if (/process\.env/.test(codigo)) {
    return { ok: false, resumen: `el diagnóstico lee process.env (${lugares})`, ejemplos: [] };
  }
  return {
    ok: true,
    aviso: true,
    resumen: `el diagnóstico sigue en ${lugares}: se retira con la limpieza de REST`,
    ejemplos: [],
  };
}

/* ============================== controles ============================== */

export const CONTROLES: Control[] = [
  // -------------------------------------------------------------------------
  // 1. INYECCIÓN SQL
  // -------------------------------------------------------------------------
  {
    id: 'SQLI-01',
    categoria: 'Inyección SQL',
    titulo: 'Ninguna consulta SQL interpola la entrada del usuario',
    detalle:
      'No debe aparecer SQL con ${...} dentro. Usar consultas parametrizadas ($1, $2, ...) y valores por separado. ' +
      'Excepción: la lista de columnas de un UPDATE puede armarse con .join() si cada campo sale de una lista blanca.',
    tipo: 'ausente',
    archivos: ['src/services', 'src/routes'],
    // Las palabras clave van con \b para no confundir "AND" dentro de "randomUUID"
    // y la excepción de .join() cubre las listas de columnas con lista blanca.
    patron:
      /`[^`]*(?:\bSELECT|\bINSERT|\bUPDATE|\bDELETE|\bFROM|\bWHERE|\bVALUES|\bSET|\bAND|\bOR|\bLIKE|\bORDER BY|\bGROUP BY|\bLIMIT)[^`]*?(?<!\$)\$\{(?![^}]*\.join\()/i,
    critico: true,
  },
  {
    id: 'SQLI-02',
    categoria: 'Inyección SQL',
    titulo: 'La capa de servicios usa consultas parametrizadas',
    detalle: 'Deben existir consultas con marcadores posicionales ($1, $2, ...) en src/services.',
    tipo: 'presente',
    archivos: ['src/services'],
    patron: /\$\d/,
    critico: true,
  },
  {
    id: 'SQLI-03',
    categoria: 'Inyección SQL',
    titulo: 'La base de datos no acepta conexiones sin contraseña',
    detalle:
      'En docker-compose.yml no debe estar POSTGRES_HOST_AUTH_METHOD: trust (acepta cualquier conexión sin clave).',
    tipo: 'ausente',
    archivos: ['docker-compose.yml'],
    patron: /POSTGRES_HOST_AUTH_METHOD\s*:\s*trust/i,
    critico: true,
  },
  {
    id: 'SQLI-04',
    categoria: 'Inyección SQL',
    titulo: 'El puerto de la base de datos no está publicado al host',
    detalle:
      'La base sólo debe ser accesible desde la red interna de Docker. No publicar su puerto en "ports".',
    tipo: 'ausente',
    archivos: ['docker-compose.yml'],
    patron: /["']?\d{2,5}:5432["']?/,
    critico: true,
  },
  {
    id: 'SQLI-05',
    categoria: 'Inyección SQL',
    titulo: 'La aplicación no se conecta con el superusuario',
    detalle:
      'DB_USER no debe ser "postgres". Usar el usuario de aplicación con permisos reducidos (origen_app).',
    tipo: 'ausente',
    archivos: ['docker-compose.yml', 'src/config.ts'],
    patron: /DB_USER\s*[:=]\s*["']?postgres\b/i,
    critico: true,
  },

  // -------------------------------------------------------------------------
  // 2. CROSS-SITE SCRIPTING (XSS)
  // -------------------------------------------------------------------------
  {
    id: 'XSS-01',
    categoria: 'XSS',
    titulo: 'El cliente no inyecta datos con innerHTML',
    detalle:
      'Usar textContent / document.createElement en lugar de innerHTML. Si se usa una librería sanitizadora (DOMPurify), el innerHTML se acepta.',
    tipo: 'ausente',
    archivos: ['src/public/js'],
    patron: /\binnerHTML\b/,
    excepcion: /DOMPurify/i,
    critico: true,
  },
  {
    id: 'XSS-02',
    categoria: 'XSS',
    titulo: 'Los mensajes de error del servidor no reflejan la entrada',
    detalle:
      'Un mensaje de error que incluye lo que mandó el cliente es un vector de XSS reflejado. Usar mensajes genéricos.',
    tipo: 'ausente',
    archivos: ['src/routes', 'src/middleware'],
    patron: /error\s*:\s*`[^`]*\$\{/,
    critico: true,
  },
  {
    id: 'XSS-03',
    categoria: 'XSS',
    titulo: 'Hay una Content Security Policy configurada',
    detalle:
      'Configurar helmet con contentSecurityPolicy (script-src, object-src "none", etc.) como capa extra frente al XSS.',
    tipo: 'presente',
    archivos: ['src/app.ts'],
    patron: /contentSecurityPolicy/i,
    critico: true,
  },
  {
    id: 'XSS-04',
    categoria: 'XSS',
    titulo: 'El contenido enviado por el usuario se acota en el servidor',
    detalle: 'El texto de las reseñas debe tener un máximo de 500 caracteres antes de guardarlo.',
    tipo: 'presente',
    archivos: ['src/graphql/validaciones/resenas.ts'],
    patron: /\.max\s*\(\s*500\b/,
    critico: false,
  },

  // -------------------------------------------------------------------------
  // 3. CSRF
  // -------------------------------------------------------------------------
  {
    id: 'CSRF-01',
    categoria: 'CSRF',
    titulo: 'Existe un token anti-CSRF',
    detalle:
      'Generar un token aleatorio por sesión, incluirlo en los formularios y validarlo en el servidor (cabecera X-CSRF-Token o campo _csrf).',
    tipo: 'presente',
    archivos: ['src'],
    patron: /csrf/i,
    critico: true,
  },
  {
    id: 'CSRF-02',
    categoria: 'CSRF',
    titulo: 'La cookie de sesión usa SameSite',
    detalle: 'Configurar sameSite: "lax" (o "strict") en la cookie de sesión.',
    tipo: 'presente',
    archivos: ['src/middleware/sesion.ts', 'src/app.ts'],
    patron: /sameSite/i,
    critico: true,
  },
  {
    id: 'CSRF-03',
    categoria: 'CSRF',
    titulo: 'Se verifica el origen de las peticiones que cambian estado',
    detalle: 'Comprobar la cabecera Origin o Referer de las peticiones POST/PUT/PATCH/DELETE.',
    tipo: 'presente',
    archivos: ['src'],
    patron: /['"]origin['"]|headers\.origin|referer/i,
    critico: false,
  },
  {
    id: 'CSRF-04',
    categoria: 'CSRF',
    titulo: 'Las operaciones que cambian estado no se hacen con GET',
    detalle: 'Usar POST / PUT / PATCH / DELETE para crear, modificar y borrar.',
    tipo: 'presente',
    archivos: ['src/routes'],
    patron: /router\.(post|put|patch|delete)\(/,
    critico: true,
  },

  // -------------------------------------------------------------------------
  // 4. VALIDACIÓN DE ENTRADA
  // -------------------------------------------------------------------------
  {
    id: 'VAL-01',
    categoria: 'Validación de entrada',
    titulo: 'Los ids se validan como enteros',
    detalle:
      'Cada módulo de validación que recibe ids debe aceptar solo dígitos, con .regex() y hasta 9 cifras.',
    tipo: 'presente',
    archivos: [
      'src/graphql/validaciones/admin.ts',
      'src/graphql/validaciones/catalogo.ts',
      'src/graphql/validaciones/pedidos.ts',
    ],
    patron: /\.regex\(\s*\/\^(?:\[1-9\]\\d\{0,8\}|\\d\{1,9\})\$\//,
    enCadaUno: true,
    critico: true,
  },
  {
    id: 'VAL-02',
    categoria: 'Validación de entrada',
    titulo: 'Se validan tipo, longitud y rango de las entradas',
    detalle:
      'La validación tiene que estar en el servidor (no sólo en el HTML). Se recomienda un módulo src/validacion.ts con funciones de validación.',
    tipo: 'presente',
    archivos: ['src'],
    patron: /validac|validar|sanitiz/i,
    critico: true,
  },
  {
    id: 'VAL-03',
    categoria: 'Validación de entrada',
    titulo: 'Se usan listas blancas de valores permitidos',
    detalle:
      'Definir exactamente qué valores se aceptan (tipo de café, origen, estado del pedido, rol) en lugar de rechazar los prohibidos.',
    tipo: 'presente',
    archivos: ['src'],
    patron: /whitelist|lista blanca|permitidos|valoresValidos|ALLOWED|ENUM/i,
    critico: true,
  },
  {
    id: 'VAL-04',
    categoria: 'Validación de entrada',
    titulo: 'La carga de archivos valida la extensión',
    detalle: 'Comparar la extensión con la lista blanca EXTENSIONES_PERMITIDAS.',
    tipo: 'presente',
    archivos: ['src/routes/imagenes.routes.ts'],
    patron: /EXTENSIONES_PERMITIDAS\.includes\s*\(/,
    critico: true,
  },
  {
    id: 'VAL-05',
    categoria: 'Validación de entrada',
    titulo: 'La carga de archivos limita el tamaño',
    detalle: 'Comparar el tamaño del archivo con TAMANO_MAX antes de escribirlo en disco.',
    tipo: 'presente',
    archivos: ['src/routes/imagenes.routes.ts'],
    patron: /\.length\s*>\s*TAMANO_MAX\b/,
    critico: true,
  },
  {
    id: 'VAL-06',
    categoria: 'Validación de entrada',
    titulo: 'No se filtran stack traces al cliente',
    detalle:
      'El manejador de errores debe responder con un mensaje genérico y dejar el detalle real en el log del servidor.',
    tipo: 'ausente',
    archivos: ['src/middleware/errores.ts', 'src/app.ts'],
    patron: /stack\s*:\s*(err|error)\.stack/,
    critico: true,
  },

  // -------------------------------------------------------------------------
  // 5. AUTENTICACIÓN Y GESTIÓN DE SESIONES
  // -------------------------------------------------------------------------
  {
    id: 'AUTH-01',
    categoria: 'Autenticación y sesiones',
    titulo: 'Las contraseñas se hashean con bcrypt y salt',
    detalle: 'Usar bcryptjs (ya instalado) para hashear y comparar contraseñas. Nunca guardar el texto plano.',
    tipo: 'presente',
    archivos: ['src'],
    patron: /from\s+['"]bcryptjs['"]|require\(['"]bcryptjs['"]\)|bcrypt\./,
    critico: true,
  },
  {
    id: 'AUTH-02',
    categoria: 'Autenticación y sesiones',
    titulo: 'La carga inicial de usuarios hashea las contraseñas',
    detalle:
      'Los usuarios de ejemplo deben guardarse con la contraseña hasheada (bcrypt.hash) y no en texto plano.',
    tipo: 'presente',
    archivos: ['src/inicializar.ts'],
    patron: /bcrypt\.hash|hashSync|hashPassword/i,
    critico: true,
  },
  {
    id: 'AUTH-03',
    categoria: 'Autenticación y sesiones',
    titulo: 'El login compara la contraseña con bcrypt',
    detalle: 'Usar bcrypt.compare(contraseñaIngresada, hashGuardado).',
    tipo: 'presente',
    archivos: ['src/services/usuarios.service.ts'],
    patron: /compare\s*\(/,
    critico: true,
  },
  {
    id: 'AUTH-04',
    categoria: 'Autenticación y sesiones',
    titulo: 'Hay protección contra fuerza bruta',
    detalle: 'Limitar los logins fallidos por cuenta (LIMITE_POR_CUENTA) y por IP (LIMITE_POR_IP).',
    tipo: 'presente',
    archivos: ['src/services/intentos.service.ts'],
    patron: />=\s*LIMITE_POR_CUENTA\b[\s\S]*>=\s*LIMITE_POR_IP\b/,
    critico: true,
  },
  {
    id: 'AUTH-05',
    categoria: 'Autenticación y sesiones',
    titulo: 'La cookie de sesión es HttpOnly',
    detalle: 'res.cookie("sid", id, { httpOnly: true, secure: true, sameSite: "lax", ... }).',
    tipo: 'presente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /httpOnly/i,
    critico: true,
  },
  {
    id: 'AUTH-06',
    categoria: 'Autenticación y sesiones',
    titulo: 'La cookie de sesión es Secure y SameSite',
    detalle:
      'Agregar secure y sameSite a la configuración de la cookie. La bandera Secure puede activarse por entorno (por ejemplo secure: process.env.NODE_ENV === "production"), para que la demo local sobre HTTP siga funcionando.',
    tipo: 'presente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /secure\s*:/i,
    critico: true,
  },
  {
    id: 'AUTH-07',
    categoria: 'Autenticación y sesiones',
    titulo: 'El identificador de sesión no es un contador',
    detalle:
      'Un id incremental (sesion_1, sesion_2...) se adivina al instante. Usar crypto.randomUUID() o crypto.randomBytes().',
    tipo: 'ausente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /sesion_\$\{|contadorSesiones|session_\$\{/,
    critico: true,
  },
  {
    id: 'AUTH-08',
    categoria: 'Autenticación y sesiones',
    titulo: 'El identificador de sesión es aleatorio',
    detalle: 'Generar el id con crypto.randomUUID() o crypto.randomBytes().',
    tipo: 'presente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /randomUUID|randomBytes/i,
    critico: true,
  },
  {
    id: 'AUTH-09',
    categoria: 'Autenticación y sesiones',
    titulo: 'Las sesiones tienen fecha de vencimiento',
    detalle: 'No dejar la expiración en null: definir un TTL (por inactividad y absoluto).',
    tipo: 'ausente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /expiraEn\s*[:=]\s*null/i,
    critico: true,
  },
  {
    id: 'AUTH-10',
    categoria: 'Autenticación y sesiones',
    titulo: 'La expiración de la sesión está calculada',
    detalle: 'Calcular el vencimiento (Date.now() + TTL) y rechazar las sesiones vencidas.',
    tipo: 'presente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /Date\.now\(\)\s*\+|TTL|TIEMPO_SESION|MAX_VIDA|maxAge/i,
    critico: true,
  },
  {
    id: 'AUTH-11',
    categoria: 'Autenticación y sesiones',
    titulo: 'El logout invalida la sesión en el servidor',
    detalle:
      'Al cerrar sesión hay que borrar la sesión del almacén del servidor, no sólo la cookie del navegador.',
    tipo: 'presente',
    archivos: ['src/graphql/resolvers/usuario.resolvers.ts'],
    patron: /\bdestruirSesion\s*\(/,
    critico: true,
  },
  {
    id: 'AUTH-12',
    categoria: 'Autenticación y sesiones',
    titulo: 'Los mensajes de login son genéricos',
    detalle:
      'No distinguir entre "usuario inexistente" y "contraseña incorrecta": responder siempre lo mismo.',
    tipo: 'ausente',
    archivos: ['src/graphql/resolvers/usuario.resolvers.ts', 'src/graphql/validaciones/sesion.ts'],
    patron: /no existe en el sistema|La contraseña es incorrecta|contraseña incorrecta/i,
    critico: true,
  },
  {
    id: 'AUTH-13',
    categoria: 'Autenticación y sesiones',
    titulo: 'No hay credenciales triviales de fábrica',
    detalle:
      'Las cuentas de ejemplo no deberían usar contraseñas triviales (admin/admin, cliente/cliente...) ni quedar activadas por defecto en producción.',
    tipo: 'ausente',
    archivos: ['src/inicializar.ts', 'src/config.ts'],
    patron: /password\s*:\s*['"](admin|cliente|barista|mozo|password|123456)['"]/i,
    critico: false,
  },
  {
    id: 'AUTH-14',
    categoria: 'Autenticación y sesiones',
    titulo: 'Los resolvers de administración exigen el rol admin',
    detalle:
      'Llamar a requiereRol(ctx, "admin") en los resolvers de administración, productos y contraseña: si no, cualquier usuario autenticado los usa.',
    tipo: 'presente',
    archivos: [
      'src/graphql/resolvers/admin.resolvers.ts',
      'src/graphql/resolvers/producto.resolvers.ts',
      'src/graphql/resolvers/usuario.resolvers.ts',
    ],
    patron: /\brequiereRol\s*\(\s*ctx\s*,\s*'admin'\s*\)/,
    enCadaUno: true,
    critico: true,
  },
  {
    id: 'AUTH-15',
    categoria: 'Autenticación y sesiones',
    titulo: 'Nadie cambia su propio rol',
    detalle:
      'cambiarRol debe rechazar el pedido si el usuario es el mismo que lo hace (escalada de privilegios).',
    tipo: 'presente',
    archivos: ['src/graphql/resolvers/admin.resolvers.ts'],
    patron: /usuarioId\s*===\s*admin\.id/,
    critico: false,
  },
  {
    id: 'AUTH-16',
    categoria: 'Autenticación y sesiones',
    titulo: 'El login de GraphQL usa el límite de intentos',
    detalle:
      'El resolver de login debe llamar a estaBloqueado() y a registrarFallo() antes de comparar la contraseña, y devolver el intento si es correcta.',
    tipo: 'presente',
    archivos: ['src/graphql/resolvers/usuario.resolvers.ts'],
    patron: /\bestaBloqueado\s*\([\s\S]*\bregistrarFallo\s*\(/,
    critico: true,
  },

  // -------------------------------------------------------------------------
  // 6. INYECCIÓN DE COMANDOS
  // -------------------------------------------------------------------------
  {
    id: 'CMD-01',
    categoria: 'Inyección de comandos',
    titulo: 'No se ejecutan comandos con la entrada del usuario',
    detalle:
      'No usar child_process.exec() con datos del usuario: usar spawn() con argumentos separados y shell: false.',
    tipo: 'ausente',
    archivos: ['src'],
    patron: /\bexec\s*\(|shell\s*:\s*true/,
    critico: true,
  },
  {
    id: 'CMD-02',
    categoria: 'Inyección de comandos',
    titulo: 'El comando se ejecuta sin shell y con argumentos separados',
    detalle: 'Usar spawn("ping", ["-c", "3", host], { shell: false }).',
    tipo: 'presente',
    archivos: ['src/services/conexion.service.ts'],
    patron: /spawn\s*\(|execFile\s*\(/,
    critico: true,
  },
  {
    id: 'CMD-03',
    categoria: 'Inyección de comandos',
    titulo: 'El host se valida contra una lista blanca',
    detalle: 'Comparar el host con HOSTS_PERMITIDOS antes de ejecutar el comando: el resto se rechaza.',
    tipo: 'presente',
    archivos: ['src/services/conexion.service.ts'],
    patron: /HOSTS_PERMITIDOS\.includes\s*\(/,
    critico: true,
  },

  // -------------------------------------------------------------------------
  // 7. AJUSTES DE CONFIGURACIÓN Y EXPOSICIÓN DE INFORMACIÓN
  // -------------------------------------------------------------------------
  {
    id: 'CFG-01',
    categoria: 'Configuración',
    titulo: 'Se usan cabeceras de seguridad (helmet)',
    detalle: 'helmet ya está instalado: app.use(helmet({ contentSecurityPolicy: {...} })).',
    tipo: 'presente',
    archivos: ['src/app.ts'],
    patron: /helmet/i,
    critico: true,
  },
  {
    id: 'CFG-02',
    categoria: 'Configuración',
    titulo: 'No hay secretos escritos en el código',
    detalle:
      'El secreto de sesión y la contraseña de la base deben venir de process.env, sin valores por defecto escritos a mano.',
    tipo: 'ausente',
    archivos: ['src/config.ts'],
    patron: /sessionSecret\s*:\s*['"]|\|\|\s*['"](postgres|origen123)['"]/,
    critico: true,
  },
  {
    id: 'CFG-03',
    categoria: 'Configuración',
    titulo: 'No hay un diagnóstico REST expuesto',
    detalle:
      'Borrar src/routes/debug.routes.ts, su import y el montaje de /api/_diagnostico. Mientras queden rutas REST, debe exigir el rol admin y no leer process.env.',
    tipo: 'ausente',
    archivos: ['src'],
    patron: RASTRO_DIAGNOSTICO,
    evaluarPropio: evaluarDiagnostico,
    critico: true,
  },
  {
    id: 'CFG-04',
    categoria: 'Configuración',
    titulo: 'GraphQL no tiene operaciones de diagnóstico',
    detalle: 'El esquema y los resolvers no deben exponer datos del servidor ni de su configuración.',
    tipo: 'ausente',
    archivos: ['src/graphql/schema.graphql', 'src/graphql/resolvers'],
    patron: /diagn[oó]stic|debug/i,
    critico: true,
  },
  {
    id: 'CFG-05',
    categoria: 'Configuración',
    titulo: 'El contenedor no corre como root',
    detalle: 'Crear un usuario sin privilegios en el Dockerfile y usarlo con USER.',
    tipo: 'presente',
    archivos: ['Dockerfile'],
    patron: /^\s*USER\s+\w+/m,
    critico: false,
  },

  // -------------------------------------------------------------------------
  // 8. GRAPHQL Y SU CLIENTE
  // -------------------------------------------------------------------------
  {
    id: 'GQL-01',
    categoria: 'GraphQL',
    titulo: 'La introspección está apagada en producción',
    detalle: 'Crear el ApolloServer con introspection: entorno !== "production".',
    tipo: 'presente',
    archivos: ['src/graphql/servidor.ts'],
    patron: /introspection\s*:\s*entorno\s*!==\s*['"]production['"]/,
    critico: true,
  },
  {
    id: 'GQL-02',
    categoria: 'GraphQL',
    titulo: 'El código GraphQL no usa any',
    detalle: 'Usar los tipos generados o unknown: any desactiva el control de tipos.',
    tipo: 'ausente',
    archivos: ['src/graphql'],
    patron: /\bany\b/,
    excluir: ['src/graphql/generado.ts'],
    critico: true,
  },
  {
    id: 'GQL-03',
    categoria: 'GraphQL',
    titulo: 'El sitio accede a la red solo desde graphql.js',
    detalle:
      'Las páginas deben usar las funciones de src/public/js/graphql.js, que manejan la sesión, el token CSRF y los errores.',
    tipo: 'ausente',
    archivos: ['src/public'],
    patron: /\bfetch\b|\bXMLHttpRequest\b|\bsendBeacon\b/,
    excluir: ['src/public/js/graphql.js'],
    critico: true,
  },
];

/* ============================== evaluación ============================== */

/** Primer hallazgo del patrón en cada archivo de una ruta, sin los que el control no revisa. */
function buscarEnRuta(control: Control, raiz: string, rel: string, excluidos: string[]): Hallazgo[] {
  return listarArchivos(raiz, rel)
    .filter((absoluto) => !excluidos.includes(absoluto))
    .filter((absoluto) => !control.excepcion?.test(fs.readFileSync(absoluto, 'utf8')))
    .map((absoluto) => buscarEnArchivo(raiz, absoluto, control.patron))
    .filter((hallazgo) => hallazgo !== null);
}

/** Evalúa un control sobre el proyecto que está en `raiz`. */
export function evaluar(control: Control, raiz: string = RAIZ): Resultado {
  if (control.evaluarPropio) return control.evaluarPropio(raiz);

  // Si falta algo de lo que hay que revisar, el control NO puede darse por
  // cumplido, aunque las demás rutas existan: sería un falso positivo.
  const faltantes = control.archivos.filter((rel) => listarArchivos(raiz, rel).length === 0);
  if (faltantes.length > 0) {
    return { ok: false, resumen: `no se encontró ${faltantes.join(', ')} para revisar`, ejemplos: [] };
  }

  const excluidos = (control.excluir ?? []).map((rel) => path.join(raiz, rel));
  const hallazgos: Hallazgo[] = [];
  const rutasSinPatron: string[] = [];

  for (const rel of control.archivos) {
    const enRuta = buscarEnRuta(control, raiz, rel, excluidos);
    if (enRuta.length === 0) rutasSinPatron.push(rel);
    hallazgos.push(...enRuta);
  }

  if (control.tipo === 'ausente') {
    return {
      ok: hallazgos.length === 0,
      resumen: hallazgos.length
        ? 'se encontró en ' + hallazgos.map((h) => `${h.archivo}:${h.linea}`).join(', ')
        : '',
      ejemplos: hallazgos.slice(0, 3).map((h) => `${h.archivo}:${h.linea}  ${h.frase}`),
    };
  }

  if (control.enCadaUno && rutasSinPatron.length > 0) {
    return { ok: false, resumen: `falta la implementación en ${rutasSinPatron.join(', ')}`, ejemplos: [] };
  }

  return {
    ok: hallazgos.length > 0,
    resumen: hallazgos.length
      ? 'implementado en ' + hallazgos.map((h) => `${h.archivo}:${h.linea}`).join(', ')
      : 'no se encontró la implementación',
    ejemplos: [],
  };
}

/* ============================== salida ============================== */

function color(texto: string, codigo: string): string {
  return process.stdout.isTTY ? `\x1b[${codigo}m${texto}\x1b[0m` : texto;
}

/** Imprime el checklist y devuelve el código de salida: 1 si falla algún control crítico. */
export function ejecutar(raiz: string = RAIZ): number {
  console.log('');
  console.log(color('  CHECKLIST DE SEGURIDAD — CAFETERÍA ORIGEN', '1;33'));
  console.log(color('  ────────────────────────────────────────────────────────────', '33'));
  console.log('');

  const categorias: string[] = [];
  for (const control of CONTROLES) {
    if (!categorias.includes(control.categoria)) categorias.push(control.categoria);
  }

  let criticosFallados = 0;
  let criticosTotales = 0;
  let avisos = 0;

  for (const categoria of categorias) {
    console.log(color(`  ${categoria.toUpperCase()}`, '1'));

    for (const control of CONTROLES.filter((c) => c.categoria === categoria)) {
      const r = evaluar(control, raiz);
      const icono = r.ok ? color('✔', '32') : control.critico ? color('✘', '31') : color('○', '33');

      if (control.critico) {
        criticosTotales += 1;
        if (!r.ok) criticosFallados += 1;
      } else if (!r.ok) {
        avisos += 1;
      }

      console.log(`    ${icono} ${control.id.padEnd(9)} ${control.titulo}`);

      if (!r.ok) {
        console.log(color(`               → ${r.resumen || control.detalle}`, '90'));
        r.ejemplos.forEach((e) => console.log(color(`                 ${e}`, '90')));
        console.log(color(`               Qué hacer: ${control.detalle}`, '90'));
      } else if (r.aviso) {
        console.log(color(`               ○ ${r.resumen}`, '33'));
      }
    }
    console.log('');
  }

  const aprobados = criticosTotales - criticosFallados;
  console.log(color('  ────────────────────────────────────────────────────────────', '33'));

  if (criticosFallados === 0) {
    console.log(color(`  ✔ Todos los controles críticos están cubiertos (${aprobados}/${criticosTotales}).`, '32'));
  } else {
    console.log(
      color(`  ✘ Faltan ${criticosFallados} control(es) crítico(s): ${aprobados}/${criticosTotales}.`, '31')
    );
  }
  if (avisos > 0) {
    console.log(color(`  ○ ${avisos} control(es) recomendado(s) pendientes.`, '33'));
  }
  console.log('');
  console.log(color('  Recordá: este script sólo analiza el código. No explotás nada,', '90'));
  console.log(color('  observás los síntomas desde la interfaz y recién ahí corregís.', '90'));
  console.log('');

  return criticosFallados > 0 ? 1 : 0;
}

if (require.main === module) process.exitCode = ejecutar();
