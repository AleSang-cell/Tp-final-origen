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
