import { expect } from '@playwright/test';
import { test } from './preparar';
import { USUARIOS_INICIALES } from '../../src/inicializar';
import { confirmar, crearPedido, espresso, muffin } from './pedidos';

test('CA-5: La barista lleva a LISTO el pedido del cliente', async ({ browser, page, request, baseURL }) => {
  const personal = await browser.newContext({ baseURL });
  try {
    const barra = await personal.newPage();
    const cuenta = USUARIOS_INICIALES.find(u => u.rol === 'barista')!;
    await barra.goto('/barra.html');
    await barra.getByLabel('Usuario').fill(cuenta.username);
    await barra.getByLabel('Contraseña').fill(cuenta.password);
    await barra.getByRole('button', { name: 'Ingresar' }).click();
    await expect(barra.locator('#cola')).toContainText('Sin pedidos');

    const id = await crearPedido(page);
    const tarjeta = barra.getByRole('article').filter({ has: barra.getByRole('heading', { name: '#' + id + ' · Mesa 4', exact: true }) });
    await expect(tarjeta).toContainText('PENDIENTE', { timeout: 22000 });
    await expect(tarjeta).toContainText('2 × ' + espresso);
    await expect(tarjeta).toContainText('1 × ' + muffin);
    await tarjeta.getByRole('button', { name: 'Preparar' }).click();
    await expect(tarjeta).toContainText('EN_PREPARACION');
    await confirmar(page, request, id, 'EN_PREPARACION');
    await tarjeta.getByRole('button', { name: 'Marcar listo' }).click();
    await expect(tarjeta).toHaveCount(0);
    await confirmar(page, request, id, 'LISTO');
  } finally {
    await personal.close();
  }
});
