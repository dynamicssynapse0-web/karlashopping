import { Router } from 'express';
import multer from 'multer';
import * as admin from '../controllers/adminController.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

// Upload d'image produit (mémoire -> Supabase Storage bucket "product-images").
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 Mo
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      return cb(new Error('Seules les images sont acceptées.'));
    }
    cb(null, true);
  },
});

router.use(requireAdmin);

router.get('/', admin.dashboard);
router.get('/produits', admin.products);
router.get('/produits/nouveau', admin.newProduct);
router.post(
  '/produits',
  upload.fields([{ name: 'imageFile', maxCount: 1 }, { name: 'imageFiles', maxCount: 10 }]),
  admin.create,
);
router.get('/produits/:id/modifier', admin.editProduct);
router.post(
  '/produits/:id',
  upload.fields([{ name: 'imageFile', maxCount: 1 }, { name: 'imageFiles', maxCount: 10 }]),
  admin.update,
);
router.post('/produits/:id/supprimer', admin.remove);
router.get('/commandes', admin.orders);
router.post('/commandes/:id/statut', admin.updateStatus);
router.get('/stocks', admin.lowStock);

/* Rubriques admin : onglets chargés sur des tables Supabase */
router.get('/rubriques', admin.rubriques);
router.post('/rubriques', admin.createRubrique);
router.post('/rubriques/:id/supprimer', admin.removeRubrique);
router.get('/rubriques/:id', admin.viewRubrique);

export default router;
