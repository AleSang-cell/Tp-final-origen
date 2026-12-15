import { expect, test as base } from '@playwright/test';

// Playwright puede reutilizar el worker entre archivos. La preparación pertenece
// a cada caso, independientemente del orden y de la caché de módulos.
export const test = base.extend<{ prepararBase: void }>({
  prepararBase: [async ({ request, baseURL }, usar) => {
    expect(baseURL).toBe('http://127.0.0.1:4187');
    for (const [campo, query] of [
      ['resetear', 'mutation Resetear { resetear }'],
      ['sembrar', 'mutation Sembrar { sembrar }'],
    ] as const) {
      const respuesta = await request.post('/graphql', { data: { query }, maxRedirects: 0 });
      expect(respuesta.status()).toBe(200);
      const cuerpo = await respuesta.json();
      expect(cuerpo.errors).toBeUndefined();
      expect(cuerpo.data?.[campo]).toBe(true);
    }
    await usar();
  }, { auto: true }],
});
