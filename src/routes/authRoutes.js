import { Router } from 'express';
import { login, logout, register, showLogin, showRegister } from '../controllers/authController.js';
import { redirectIfAuthenticated } from '../middleware/auth.js';

const router = Router();

router.get('/connexion', redirectIfAuthenticated, showLogin);
router.post('/connexion', redirectIfAuthenticated, login);
router.get('/inscription', redirectIfAuthenticated, showRegister);
router.post('/inscription', redirectIfAuthenticated, register);
router.post('/deconnexion', logout);

export default router;
