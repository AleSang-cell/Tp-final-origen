import path from 'path';
import express from 'express';
import helmet from 'helmet';

import config from './config';
import { rutaNoEncontrada, manejadorErrores } from './middleware/errores';
import { entregarTokenCsrf } from './middleware/csrf';
import imagenesRoutes from './routes/imagenes.routes';
import { montarGraphQL } from './graphql/servidor';

const app = express();

/**
 * Cabeceras de seguridad (helmet). Va primero para cubrir también los
 * archivos estáticos y los de /uploads.
 *
 * La Content Security Policy es una capa extra frente al XSS: el navegador
 * sólo ejecuta scripts y estilos servidos por el propio sitio (nada inline,
 * nada de otros dominios), y nadie puede meter la página en un iframe.
 * helmet agrega además X-Content-Type-Options: nosniff, X-Frame-Options,
 * Referrer-Policy y Strict-Transport-Security, entre otras.
 */
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'], // el favicon de los HTML es un data: URI
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        // En local se sirve por HTTP: forzar HTTPS sólo en producción.
        upgradeInsecureRequests: config.nodeEnv === 'production' ? [] : null,
      },
    },
  })
);

// API GraphQL en POST /graphql. Tiene su propio parser, con límite de 100 KB.
montarGraphQL(app);

// Archivos subidos por el panel de administración.
app.use('/uploads', express.static(config.uploadsDir));

// Sitio web estático
app.use(express.static(path.join(__dirname, 'public')));

// --- REST: lo único que queda -----------------------------------------------
// No hay parser ni control anti-CSRF globales. Una ruta nueva que cambie estado
// tiene que montar los suyos (express.json y verificarCsrf), como imagenes.routes.ts.
app.get('/api/salud', (req, res) => {
  res.json({ ok: true, servicio: 'cafeteria-origen', hora: new Date().toISOString() });
});

// Anti-CSRF: el panel pide el token acá y lo manda al subir una imagen.
app.get('/api/csrf-token', entregarTokenCsrf);

// Subida de imágenes del panel.
app.use('/api/admin/imagenes', imagenesRoutes);

app.use('/api', rutaNoEncontrada);

app.use(manejadorErrores);

export default app;
