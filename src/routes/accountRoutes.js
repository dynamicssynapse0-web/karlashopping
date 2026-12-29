import { Router } from 'express';
import { confirmation, myOrders } from '../controllers/accountController.js';
import { requireAuth } from '../middleware/auth.js';
import { show, submit } from '../controllers/checkoutController.js';

const router = Router();

router.get('/commande', show);
router.post('/commande', submit);
router.get('/confirmation/:id', confirmation);
router.get('/mes-commandes', requireAuth, myOrders);

export default router;
