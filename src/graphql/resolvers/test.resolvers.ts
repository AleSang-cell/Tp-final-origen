import config from '../../config';
import { enMemoria, restaurarBaseEnMemoria } from '../../db';
import { inicializarBase } from '../../inicializar';
import { sesiones } from '../../middleware/sesion';
import { reiniciarIntentos } from '../../services/intentos.service';
import { prohibido } from '../errores';
import type { ResolversDeDominio } from './tipos';

function exigirBaseAislada(): void {
  if (config.nodeEnv !== 'test' || !enMemoria) throw prohibido();
}

export const resolversTest = {
  Mutation: {
    resetear(): boolean {
      exigirBaseAislada();
      restaurarBaseEnMemoria();
      // Las cookies y los límites de ingreso se validan contra registros fuera de pg-mem.
      sesiones.clear();
      reiniciarIntentos();
      return true;
    },
    async sembrar(): Promise<boolean> {
      exigirBaseAislada();
      await inicializarBase();
      return true;
    },
  },
} satisfies ResolversDeDominio;
