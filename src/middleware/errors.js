import { config } from '../config/env.js';

export function notFound(req, res) {
  res.status(404).render('errors/404', { title: 'Page introuvable' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  console.error('[Erreur]', error);

  if (res.headersSent) return next(error);

  const status = error.status && error.status >= 400 ? error.status : 500;

  res.status(status).render('errors/500', {
    title: 'Une erreur est survenue',
    message: config.isProduction ? null : error.message,
    stack: config.isProduction ? null : error.stack,
  });
}
