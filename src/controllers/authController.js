import { login as loginUser, register as registerUser } from '../services/authService.js';
import { validateCredentials } from '../utils/validators.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { setFlash } from '../utils/flash.js';

function establishSession(req, user) {
  return new Promise((resolve, reject) => {
    const cart = req.session.cart || {};
    const returnTo = req.session.returnTo || '/';

    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.cart = cart;
      req.session.user = user;
      return resolve(returnTo);
    });
  });
}

export const showLogin = (req, res) => {
  res.render('auth/login', {
    title: 'Connexion',
    errors: {},
    values: { email: '' },
    redirectTo: typeof req.query.redirect === 'string' ? req.query.redirect : '',
  });
};

export const login = asyncHandler(async (req, res) => {
  const values = {
    email: String(req.body.email || '').trim(),
    password: String(req.body.password || ''),
  };
  const { errors, isValid } = validateCredentials(values);

  const renderForm = (status = 400) =>
    res.status(status).render('auth/login', {
      title: 'Connexion',
      errors,
      values,
      redirectTo: '',
    });

  if (!isValid) return renderForm();

  try {
    const user = await loginUser(values);
    const target = await establishSession(req, user);
    setFlash(req, 'success', `Ravi de vous revoir, ${user.name} !`);
    return res.redirect(target);
  } catch (error) {
    errors.global = error.message;
    return renderForm(401);
  }
});

export const showRegister = (req, res) => {
  res.render('auth/register', {
    title: 'Créer un compte',
    errors: {},
    values: { name: '', email: '' },
  });
};

export const register = asyncHandler(async (req, res) => {
  const values = {
    name: String(req.body.name || '').trim(),
    email: String(req.body.email || '').trim(),
    password: String(req.body.password || ''),
    confirmPassword: String(req.body.confirmPassword || ''),
  };
  const { errors, isValid } = validateCredentials(values, { withName: true });

  const renderForm = (status = 400) =>
    res.status(status).render('auth/register', {
      title: 'Créer un compte',
      errors,
      values,
    });

  if (!isValid) return renderForm();

  try {
    const user = await registerUser(values);
    const target = await establishSession(req, user);
    setFlash(req, 'success', `Bienvenue chez MAISON IYANNA, ${user.name} !`);
    return res.redirect(target);
  } catch (error) {
    errors.global = error.message;
    return renderForm(409);
  }
});

export const logout = (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('karla.sid');
    res.redirect('/');
  });
};
