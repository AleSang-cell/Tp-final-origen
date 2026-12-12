import * as comentarios from '../../services/comentarios.service';
import { requiereSesion } from '../autorizacion';
import type { MutationResolvers, QueryResolvers, ResenaResolvers } from '../generado';
import { validar } from '../validar';
import { esquemaResena } from '../validaciones/resenas';
import type { ResolversDeDominio } from './tipos';

/**
 * Resolvers del dominio "reseña".
 * Dueño: Gian (Fase 2). Spec: openspec/changes/f2-resenas
 *
 * El padre de cada campo de Resena es la fila de la tabla comentarios
 * (mapper ResenaModelo). El texto se guarda tal como llega (recortado): el
 * sitio lo pinta con textContent, que es la defensa contra el XSS almacenado.
 */

const Query: Pick<QueryResolvers, 'resenas'> = {
  /** Las 50 reseñas más nuevas, sin sesión. */
  resenas: () => comentarios.listarRecientes(),
};

const Mutation: Pick<MutationResolvers, 'crearResena'> = {
  crearResena: (_padre, args, ctx) => {
    const usuario = requiereSesion(ctx);
    const { texto, puntaje } = validar(esquemaResena, args);
    // El autor sale de la sesión: nadie puede firmar con el nombre de otro.
    return comentarios.crear({
      autor: usuario.nombre ?? usuario.username,
      texto,
      calificacion: puntaje,
    });
  },
};

/** Las filas viejas del TP4 pueden tener columnas nulas; el esquema las declara no nulas. */
const Resena: Pick<ResenaResolvers, 'autor' | 'texto' | 'puntaje' | 'creadaEn'> = {
  autor: (padre) => padre.autor ?? '',
  texto: (padre) => padre.texto ?? '',
  puntaje: (padre) => padre.calificacion ?? 0,
  creadaEn: (padre) => new Date(padre.creado_en).toISOString(),
};

export const resolversResena: ResolversDeDominio = { Query, Mutation, Resena };
