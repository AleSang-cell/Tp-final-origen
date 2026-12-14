function fallo(tipo, status, mensaje, errores = []) {
  return Object.assign(new Error(mensaje), { tipo, status, errores });
}

function normalizarError({ message, path, extensions }) {
  const error = { message };
  if (Array.isArray(path)) error.path = path;
  if (typeof extensions?.code === 'string') error.extensions = { code: extensions.code };
  return error;
}

/**
 * La pantalla aporta el documento fijo y el nombre de la operación.
 * Los valores del usuario viajan únicamente en variables.
 */
export async function consultar({ query, operationName }, variables = {}) {
  const body = JSON.stringify({ query, operationName, variables });
  let respuesta;
  try {
    respuesta = await fetch('/graphql', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
  } catch {
    // Reintentar una mutación automáticamente podría duplicar el pedido.
    throw fallo('red', null, 'No pudimos conectarnos al servidor.');
  }

  const { status } = respuesta;
  const cuerpo = await respuesta.json().catch(() => null);
  const lista = cuerpo?.errors ?? [];
  const listaValida = Array.isArray(lista) && lista.every(e => typeof e?.message === 'string');
  const errores = listaValida ? lista.map(normalizarError) : [];

  if (!respuesta.ok) {
    const mensaje = typeof cuerpo?.error === 'string' ? cuerpo.error : '';
    throw fallo('http', status, errores[0]?.message || mensaje || `Error HTTP ${status}.`, errores);
  }

  // Un resultado parcial no confirma el éxito de la operación completa.
  if (errores.length) {
    throw fallo('graphql', status, errores[0].message, errores);
  }

  const data = cuerpo?.data;
  if (!listaValida || !data || typeof data !== 'object' || Array.isArray(data)) {
    throw fallo('respuesta-invalida', status, 'La respuesta del servidor no es válida.');
  }
  return data;
}

function leerImagen(archivo) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = lector.onabort = () => reject(new Error('No se pudo leer la imagen.'));
    lector.onload = () => resolve(lector.result.split(',')[1]);
    lector.readAsDataURL(archivo);
  });
}

async function solicitarJSON(ruta, opciones) {
  let respuesta;
  try {
    respuesta = await fetch(ruta, { credentials: 'same-origin', ...opciones });
  } catch {
    throw fallo('red', null, 'No pudimos conectarnos al servidor.');
  }
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    throw fallo('http', respuesta.status, datos?.error || `Error HTTP ${respuesta.status}.`);
  }
  return datos;
}

// Excepción REST del panel. El token pertenece a la sesión actual y no se reutiliza.
export async function subirImagen(archivo) {
  if (!/\.(png|jpe?g|gif|webp)$/i.test(archivo.name) || archivo.size > 2 * 1024 * 1024) {
    throw new Error('Elegí una imagen PNG, JPG, GIF o WEBP de hasta 2 MB.');
  }
  const contenidoBase64 = await leerImagen(archivo);
  const csrf = await solicitarJSON('/api/csrf-token');
  if (typeof csrf?.token !== 'string' || !csrf.token.trim()) {
    throw new Error('No se pudo obtener el token de la sesión.');
  }
  const datos = await solicitarJSON('/api/admin/imagenes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf.token },
    body: JSON.stringify({ nombre: archivo.name, contenidoBase64 }),
  });
  if (!datos?.url || !Number.isInteger(datos.bytes)) {
    throw new Error('El servidor no confirmó la subida.');
  }
  return datos;
}
