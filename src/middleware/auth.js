import { setFlash } from '../utils/flash.js';

export function requireAuth(req, res, next) {
  if (req.session?.user) return next();

  req.session.returnTo = req.originalUrl;
  setFlash(req, 'info', 'Connectez-vous pour accéder à cette page.');
  return res.redirect('/connexion');
}

export function requireAdmin(req, res, next) {
  const user = req.session?.user;

  if (!user) {
    req.session.returnTo = req.originalUrl;
    setFlash(req, 'info', 'Connectez-vous avec un compte administrateur.');
    return res.redirect('/connexion');
  }

  if (user.role !== 'admin') {
    return res.status(403).render('errors/403', {
      title: 'Accès refusé',
      message: 'Cet espace est réservé à l’administration de la boutique.',
    });
  }

  return next();
}

export function redirectIfAuthenticated(req, res, next) {
  if (req.session?.user) return res.redirect('/');
  return next();
}
