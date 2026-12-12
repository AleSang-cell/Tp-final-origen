import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

import config from '../config';
import { verificarCsrf } from '../middleware/csrf';
import { requiereSesion, requiereRol } from '../middleware/auth';

/**
 * POST /api/admin/imagenes — subida de imágenes del panel, la única ruta REST
 * que queda junto a la de salud (GraphQL no está pensado para enviar archivos).
 * Dueño: Gian (Fase 2). Spec: openspec/changes/f2-imagenes
 *
 * Contrato para el front:
 *   petición  JSON { nombre, contenidoBase64 }, cabecera x-csrf-token y cookie de sesión
 *   respuesta 200 { url: '/uploads/<uuid>.<ext>', bytes } o 4xx { error }
 *
 * Se monta en app.ts ANTES del express.json global (1 MB): este router tiene su
 * propio límite de 3 MB, porque una imagen de 2 MB pesa unos 2,7 MB en base64.
 * Por eso también aplica verificarCsrf por su cuenta: el app.use('/api', verificarCsrf)
 * global está más abajo.
 *
 * Validaciones (las mismas del TP4, falla 20):
 *   1. extensión contra una lista blanca (PNG, JPG, GIF, WEBP; SVG afuera porque puede tener scripts);
 *   2. tamaño máximo de 2 MB;
 *   3. tipo real por los primeros bytes (renombrar un .html a .png no alcanza);
 *   4. nombre generado por el servidor (UUID): el del cliente nunca llega al disco.
 */

const TAMANO_MAX = 2 * 1024 * 1024;
const EXTENSIONES_PERMITIDAS = ['.png', '.jpg', '.jpeg', '.gif', '.webp'];

/** Detecta el tipo real de la imagen por sus primeros bytes (firma), no por el nombre. */
function detectarTipoImagen(buffer: Buffer): string | null {
  const firmaPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(firmaPng)) return 'png';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.length >= 6 && buffer.subarray(0, 4).toString('ascii') === 'GIF8') return 'gif';
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) return 'webp';
  return null;
}

const router = express.Router();

router.use(express.json({ limit: '3mb' }));
router.use(verificarCsrf);
router.use(requiereSesion);
router.use(requiereRol('admin'));

router.post('/', (req, res, next) => {
  try {
    const { nombre, contenidoBase64 } = req.body || {};

    if (typeof nombre !== 'string' || typeof contenidoBase64 !== 'string' || !nombre || !contenidoBase64) {
      return res.status(400).json({ error: 'Falta el archivo.' });
    }

    // 1. Extensión contra lista blanca.
    const extension = path.extname(nombre).toLowerCase();
    if (!EXTENSIONES_PERMITIDAS.includes(extension)) {
      return res.status(400).json({ error: 'Tipo de archivo no permitido. Solo imágenes PNG, JPG, GIF o WEBP.' });
    }

    // 2. Tamaño.
    const buffer = Buffer.from(contenidoBase64, 'base64');
    if (buffer.length === 0) {
      return res.status(400).json({ error: 'El archivo está vacío.' });
    }
    if (buffer.length > TAMANO_MAX) {
      return res.status(413).json({ error: 'El archivo supera los 2 MB.' });
    }

    // 3. Tipo real según el contenido, no según el nombre.
    const tipoReal = detectarTipoImagen(buffer);
    const tipoEsperado = extension === '.jpeg' ? 'jpg' : extension.slice(1);
    if (tipoReal !== tipoEsperado) {
      return res.status(400).json({ error: 'El contenido del archivo no es una imagen válida.' });
    }

    // 4. Nombre aleatorio del servidor: el nombre del cliente nunca llega al disco.
    const nombreFinal = `${crypto.randomUUID()}${extension}`;
    fs.mkdirSync(config.uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(config.uploadsDir, nombreFinal), buffer);

    res.json({ url: `/uploads/${nombreFinal}`, bytes: buffer.length });
  } catch (err) {
    next(err);
  }
});

export default router;
