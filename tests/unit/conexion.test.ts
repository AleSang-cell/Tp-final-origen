import { describe, it, expect, vi } from 'vitest';

import { probarConexion, type Ejecutor } from '../../src/services/conexion.service';

/**
 * F2 · Administración: prueba de conexión con un ejecutor falso (sin ping real).
 * Spec: openspec/changes/f2-admin (CA-13, CA-14 y CA-15).
 */

function ejecutorFalso(codigo: number) {
  return vi.fn<Ejecutor>(async () => codigo);
}

describe('F2 · Administración: probar conexión', () => {
  it('CA-15: con un host permitido llama a ping sin shell y con los argumentos separados', async () => {
    const ejecutar = ejecutorFalso(0);

    const resultado = await probarConexion('localhost', ejecutar);

    expect(resultado).toBe(true);
    expect(ejecutar).toHaveBeenCalledWith('ping', ['-c', '3', 'localhost'], { shell: false });
  });

  it('CA-15: si ping termina con error, el resultado es false', async () => {
    expect(await probarConexion('127.0.0.1', ejecutorFalso(1))).toBe(false);
  });

  it('CA-13 y CA-14: un host fuera de la lista no ejecuta nada', async () => {
    for (const host of ['google.com', 'localhost; cat /etc/passwd', 'localhost && whoami']) {
      const ejecutar = ejecutorFalso(0);

      await expect(probarConexion(host, ejecutar)).rejects.toMatchObject({
        message: 'Servidor no permitido.',
        extensions: { code: 'BAD_USER_INPUT' },
      });
      expect(ejecutar).not.toHaveBeenCalled();
    }
  });
});
