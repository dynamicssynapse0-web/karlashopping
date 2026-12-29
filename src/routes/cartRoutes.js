import { Router } from 'express';
import * as cart from '../controllers/cartController.js';

const router = Router();

router.get('/panier', cart.show);
router.post('/panier/ajouter', cart.add);
router.post('/panier/mettre-a-jour', cart.update);
router.post('/panier/supprimer', cart.remove);
router.post('/panier/vider', cart.clear);

export default router;
