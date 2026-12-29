import { config } from '../config/env.js';
import * as orderRepo from '../repositories/orderRepository.js';
import { countProducts, getLowStockProducts } from './productService.js';
import { countUsers } from '../repositories/userRepository.js';
import { round2 } from '../utils/money.js';
import { randomSuffix } from '../utils/slugify.js';

export const ORDER_STATUSES = orderRepo.ORDER_STATUSES;
export const STATUS_LABELS = orderRepo.STATUS_LABELS;

function orderReference() {
  const date = new Date();
  const stamp = `${String(date.getFullYear()).slice(-2)}${String(date.getMonth() + 1).padStart(2, '0')}`;
  return `KS-${stamp}-${randomSuffix(5).toUpperCase()}`;
}

export async function placeOrder({
  userId = null,
  customer,
  shipping,
  paymentMethod,
  notes = '',
  cart,
}) {
  if (!cart.items.length) {
    throw new Error('Votre panier est vide.');
  }

  return orderRepo.createOrder({
    reference: orderReference(),
    userId,
    customer,
    shipping,
    paymentMethod,
    notes,
    items: cart.items.map(({ product, quantity }) => ({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      image: product.image,
      quantity,
    })),
    subtotal: cart.subtotal,
    shippingFee: cart.shippingFee,
    total: cart.total,
  });
}

export const getOrder = orderRepo.findOrderById;
export const getOrders = orderRepo.listOrders;
export const getOrdersByUser = orderRepo.listOrdersByUser;
export const updateOrderStatus = orderRepo.updateOrderStatus;

export async function getDashboardStats() {
  const [orders, productCount, userCount, lowStock, recentOrders] = await Promise.all([
    orderRepo.listOrders(),
    countProducts(),
    countUsers(),
    getLowStockProducts(),
    orderRepo.listOrders({ limit: 8 }),
  ]);

  const activeOrders = orders.filter((order) => order.status !== 'cancelled');
  const revenue = round2(activeOrders.reduce((sum, order) => sum + order.total, 0));
  const pending = orders.filter((order) => order.status === 'pending').length;

  return {
    ordersCount: orders.length,
    productCount,
    userCount,
    revenue,
    pending,
    lowStock,
    recentOrders,
  };
}

export function paymentLabel(method) {
  return method === 'card' ? 'Carte bancaire' : 'Paiement à la livraison';
}

export { config };
