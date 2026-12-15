import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const espresso = 'Espresso Mediano Colombia';
export const muffin = 'Muffin de chocolate';

export async function crearPedido(page: Page) {
  await page.goto('/');
  const agregar = (nombre: string) => page.getByRole('article')
    .filter({ has: page.getByRole('heading', { name: nombre, exact: true }) })
    .getByRole('button', { name: 'Agregar' }).click();
  await agregar(espresso);
  await agregar(espresso);
  await agregar(muffin);
  await page.getByRole('spinbutton', { name: /Mesa/ }).fill('4');
  await page.getByRole('button', { name: 'Enviar pedido a la barra' }).click();
  const mensaje = page.locator('#pedido-feedback');
  await expect(mensaje).toContainText(/#\d+.*17\.?220.*Mesa 4/i);
  const ids = (await mensaje.innerText()).match(/#\d+/g);
  expect(ids).toHaveLength(1);
  await expect(page.locator('#carrito')).toContainText('carrito está vacío');
  const id = ids![0].slice(1);
  await expect(page.getByLabel('Número de pedido')).toHaveValue(id);
  return id;
}

export async function confirmar(page: Page, request: APIRequestContext, id: string, estado: string) {
  await page.getByRole('button', { name: 'Consultar estado' }).click();
  const detalle = page.locator('#detalle-pedido');
  await expect(detalle).toContainText('#' + id + ' · ' + estado);
  await expect(detalle).toContainText('Mesa 4');
  await expect(detalle).toContainText('2 × ' + espresso);
  await expect(detalle).toContainText('1 × ' + muffin);
  await expect(detalle).toContainText(/Total.*17\.?220/);
  const respuesta = await request.post('/graphql', { data: {
    query: `query Confirmar($id: ID!) {
      pedido(id: $id) { id estado total mesa { numero } items { cantidad producto { nombre } } }
    }`,
    variables: { id },
  } });
  expect(respuesta.status()).toBe(200);
  const cuerpo = await respuesta.json();
  expect(cuerpo.errors).toBeUndefined();
  expect(cuerpo.data.pedido).toEqual({
    id, estado, total: 17220, mesa: { numero: 4 },
    items: expect.arrayContaining([
      { cantidad: 2, producto: { nombre: espresso } },
      { cantidad: 1, producto: { nombre: muffin } },
    ]),
  });
}
