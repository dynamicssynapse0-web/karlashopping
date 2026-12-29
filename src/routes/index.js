import { Router } from 'express';
import accountRoutes from './accountRoutes.js';
import adminRoutes from './adminRoutes.js';
import authRoutes from './authRoutes.js';
import cartRoutes from './cartRoutes.js';
import shopRoutes from './shopRoutes.js';

const router = Router();

router.use(authRoutes);
router.use(shopRoutes);
router.use(cartRoutes);
router.use(accountRoutes);
router.use('/admin', adminRoutes);

export default router;
