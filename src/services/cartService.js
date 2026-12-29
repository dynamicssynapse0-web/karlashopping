import { config } from '../config/env.js';
import { getProductById } from './productService.js';
import { round2 } from '../utils/money.js';

const emptyCart = () => ({
  items: [],
  count: 0,
  subtotal: 0,
  shippingFee: 0,
  total: 0,
  freeShippingThreshold: config.freeShippingThreshold,
});

export function getCartCount(req) {
  const cart = req.session?.cart || {};
  return Object.values(cart).reduce((sum, qty) => sum + (Number(qty) || 0), 0);
}

/**
 * Reconstruit le panier à partir de la session et des produits en base.
 * Nettoie au passage les produits supprimés ou les quantités invalides.
 */
export async function getCartDetails(req) {
  const cart = req.session?.cart || {};
  const productIds = Object.keys(cart);

  if (!productIds.length) return emptyCart();

  const products = await Promise.all(productIds.map((id) => getProductById(id)));
  const items = [];
  let changed = false;

  products.forEach((product, index) => {
    const id = productIds[index];
    if (!product) {
      delete req.session.cart[id];
      changed = true;
      return;
    }

    const requested = Math.max(0, Number(cart[id]) || 0);
    const quantity = Math.min(requested, product.stock);

    if (quantity <= 0) {
      delete req.session.cart[id];
      changed = true;
      return;
    }
    if (quantity !== requested) {
      req.session.cart[id] = quantity;
      changed = true;
    }

    items.push({
      product,
      quantity,
      lineTotal: round2(product.price * quantity),
    });
  });

  if (changed) req.session.cart = { ...req.session.cart };

  const subtotal = round2(items.reduce((sum, item) => sum + item.lineTotal, 0));
  const shippingFee =
    subtotal === 0 || subtotal >= config.freeShippingThreshold ? 0 : config.shippingFee;

  return {
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal,
    shippingFee: round2(shippingFee),
    total: round2(subtotal + shippingFee),
    freeShippingThreshold: config.freeShippingThreshold,
  };
}

export function clearCart(req) {
  req.session.cart = {};
}
