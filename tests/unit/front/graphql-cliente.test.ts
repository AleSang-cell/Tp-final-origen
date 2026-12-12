// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Operacion = { query: string; operationName: string };
type Consultar = (operacion: Operacion, variables?: Record<string, unknown>) => Promise<unknown>;

const sesion = { query: 'query Sesion { yo { usuario } }', operationName: 'Sesion' };
const peticion = vi.fn<typeof fetch>();
let consultar: Consultar;

beforeEach(async () => {
  vi.stubGlobal('fetch', peticion);
  // El módulo del navegador está fuera del proyecto TypeScript.
  const cliente = await vi.importActual<{ consultar: Consultar }>('../../../src/public/js/graphql.js');
  consultar = cliente.consultar;
});

afterEach(() => {
  vi.unstubAllGlobals();
  peticion.mockReset();
});

async function esperarError(
  resultado: Promise<unknown>,
  tipo: string,
  status: number | null,
  message: string,
  errores: unknown[] = []
) {
  await expect(resultado).rejects.toBeInstanceOf(Error);
  await expect(resultado).rejects.toMatchObject({ tipo, status, message });
  await expect(resultado).rejects.toHaveProperty('errores', errores);
}

describe('F4 · Cliente GraphQL', () => {
  it('CA-1: envía una operación nombrada con variables y credenciales del mismo origen', async () => {
    const query = 'query Sesion($incluir: Boolean!) { yo @include(if: $incluir) { usuario } }';
    peticion.mockResolvedValueOnce(Response.json({ data: {} }));

    await consultar({ query, operationName: 'Sesion' }, { incluir: false });

    expect(peticion).toHaveBeenCalledTimes(1);
    const [url, opciones] = peticion.mock.calls[0];
    expect(url).toBe('/graphql');
    expect(opciones).toMatchObject({ method: 'POST', credentials: 'same-origin' });
    expect(new Headers(opciones?.headers).get('Content-Type')).toBe('application/json');
    expect(JSON.parse(String(opciones?.body))).toEqual({
      query, operationName: 'Sesion', variables: { incluir: false },
    });
  });

  it('CA-2: devuelve data con valores nulos y envía variables vacías por defecto', async () => {
    peticion.mockResolvedValueOnce(Response.json({ data: { yo: null } }));

    await expect(consultar(sesion)).resolves.toEqual({ yo: null });
    expect(JSON.parse(String(peticion.mock.calls[0][1]?.body))).toEqual({ ...sesion, variables: {} });
  });

  it('CA-3: conserva el mensaje y el código de cada error GraphQL del contrato', async () => {
    for (const [code, message] of [
      ['BAD_USER_INPUT', 'Cantidad inválida.'],
      ['NOT_FOUND', 'Pedido inexistente.'],
      ['UNAUTHENTICATED', 'Necesitás iniciar sesión.'],
      ['FORBIDDEN', 'No tenés permisos para esta operación.'],
      ['TOO_MANY_REQUESTS', 'Demasiados intentos. Probá de nuevo más tarde.'],
    ]) {
      const errors = [{ message, extensions: { code } }];
      peticion.mockResolvedValueOnce(Response.json({ errors }));
      await esperarError(consultar(sesion), 'graphql', 200, message, errors);
    }
  });

  it('CA-4: rechaza data parcial y conserva los errores en orden', async () => {
    const errors = [
      { message: 'Pedido inexistente.', path: ['pedido'], extensions: { code: 'NOT_FOUND' } },
      { message: 'Producto no disponible.', path: ['producto'] },
    ];
    const data = { yo: { usuario: 'Naza' }, pedido: null, producto: null };
    peticion.mockResolvedValueOnce(Response.json({ data, errors }));
    const consulta = {
      operationName: 'Detalle',
      query: 'query Detalle { yo { usuario } pedido(id: "1") { id } producto(id: "2") { id } }',
    };

    await esperarError(consultar(consulta), 'graphql', 200, errors[0].message, errors);
  });

  it('CA-5: informa el estado y el mensaje del error HTTP de Apollo o Express', async () => {
    const errors = [{ message: 'Syntax Error: Unexpected EOF.', extensions: { code: 'GRAPHQL_PARSE_FAILED' } }];
    peticion.mockResolvedValueOnce(Response.json({ errors }, { status: 400 }));
    await esperarError(consultar(sesion), 'http', 400, errors[0].message, errors);

    const error = 'Solicitud inválida.';
    peticion.mockResolvedValueOnce(Response.json({ error }, { status: 400 }));
    await esperarError(consultar(sesion), 'http', 400, error);
  });

  it('CA-6: usa el estado HTTP cuando el cuerpo es HTML', async () => {
    peticion.mockResolvedValueOnce(new Response('<h1>Bad Gateway</h1>', {
      status: 502, headers: { 'Content-Type': 'text/html' },
    }));
    await esperarError(consultar(sesion), 'http', 502, 'Error HTTP 502.');
  });

  it('CA-7: informa la falla de red tras un solo intento', async () => {
    peticion.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const salir = { query: 'mutation Salir { logout }', operationName: 'Salir' };

    await esperarError(consultar(salir), 'red', null, 'No pudimos conectarnos al servidor.');
    expect(peticion).toHaveBeenCalledTimes(1);
  });

  it('CA-8: informa una respuesta 200 inválida', async () => {
    for (const respuesta of [new Response('{'), Response.json({ ok: true })]) {
      peticion.mockResolvedValueOnce(respuesta);
      await esperarError(consultar(sesion), 'respuesta-invalida', 200, 'La respuesta del servidor no es válida.');
    }
  });
});
