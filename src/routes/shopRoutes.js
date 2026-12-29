import { Router } from 'express';
import { home } from '../controllers/homeController.js';
import { detail, list, suggestions } from '../controllers/shopController.js';

const router = Router();

router.get('/', home);
router.get('/a-propos', (req, res) => res.render('about', { title: 'À propos' }));
router.get('/boutique', list);
router.get('/api/suggestions', suggestions);
router.get('/produit/:slug', detail);

export default router;
