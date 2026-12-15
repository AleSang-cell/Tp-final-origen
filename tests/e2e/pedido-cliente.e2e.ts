import { test } from './preparar';
import { confirmar, crearPedido } from './pedidos';

test('CA-4: El cliente crea y consulta un pedido', async ({ page, request }) => {
  const id = await crearPedido(page);
  await confirmar(page, request, id, 'PENDIENTE');
});
