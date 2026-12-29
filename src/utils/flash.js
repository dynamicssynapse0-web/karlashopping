/**
 * Messages flash stockés en session et consommés au rendu suivant.
 */
export function setFlash(req, type, message) {
  req.session.flash = { type, message };
}

export function redirectWithFlash(req, res, type, message, url) {
  setFlash(req, type, message);
  return res.redirect(url);
}

/**
 * Redirige vers une URL interne sûre (évite les redirections ouvertes).
 */
export function safeRedirect(req, fallback = '/') {
  const target = req.body?.redirect || req.query?.redirect;
  if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')) {
    return target;
  }
  return fallback;
}
