import { getCartDetails } from '../services/cartService.js';
import { getProductById } from '../services/productService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { setFlash, safeRedirect } from '../utils/flash.js';

export const show = asyncHandler(async (req, res) => {
  const cart = await getCartDetails(req);
  res.render('cart', { title: 'Mon panier', cart });
});

export const add = asyncHandler(async (req, res) => {
  const productId = String(req.body.productId || '');
  const quantity = Math.max(1, Number.parseInt(req.body.quantity, 10) || 1);
  const back = safeRedirect(req, '/panier');

  const product = await getProductById(productId);
  if (!product) {
    setFlash(req, 'error', 'Ce produit n’existe plus.');
    return res.redirect('/boutique');
  }

  if (product.stock <= 0) {
    setFlash(req, 'error', `« ${product.name} » est actuellement épuisé.`);
    return res.redirect(back);
  }

  req.session.cart = req.session.cart || {};
  const current = Number(req.session.cart[productId]) || 0;
  req.session.cart[productId] = Math.min(current + quantity, product.stock);

  if (req.body.checkout === 'now') return res.redirect(303, '/commande');

  setFlash(req, 'success', `« ${product.name} » a été ajouté à votre panier.`);
  return res.redirect(back);
});

export const update = asyncHandler(async (req, res) => {
  const productId = String(req.body.productId || '');
  const requested = Number.parseInt(req.body.quantity, 10);
  const cart = req.session.cart || {};

  if (!cart[productId]) {
    setFlash(req, 'error', 'Ce produit ne figure pas dans votre panier.');
    return res.redirect('/panier');
  }

  if (!Number.isFinite(requested) || requested <= 0) {
    delete cart[productId];
    req.session.cart = { ...cart };
    setFlash(req, 'info', 'Article retiré du panier.');
    return res.redirect('/panier');
  }

  const product = await getProductById(productId);
  if (!product) {
    delete cart[productId];
    req.session.cart = { ...cart };
    setFlash(req, 'error', 'Ce produit n’est plus disponible.');
    return res.redirect('/panier');
  }

  cart[productId] = Math.min(requested, product.stock);
  req.session.cart = { ...cart };

  if (requested > product.stock) {
    setFlash(req, 'info', `Quantité ajustée au stock disponible (${product.stock}).`);
  }

  return res.redirect('/panier');
});

export const remove = asyncHandler(async (req, res) => {
  const productId = String(req.body.productId || '');
  const cart = req.session.cart || {};

  delete cart[productId];
  req.session.cart = { ...cart };
  setFlash(req, 'info', 'Article retiré du panier.');
  return res.redirect('/panier');
});

export const clear = asyncHandler(async (req, res) => {
  req.session.cart = {};
  setFlash(req, 'info', 'Votre panier a été vidé.');
  res.redirect('/panier');
});
