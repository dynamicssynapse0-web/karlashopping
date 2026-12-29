import { getOrder, getOrdersByUser, paymentLabel } from '../services/orderService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const confirmation = asyncHandler(async (req, res, next) => {
  const order = await getOrder(req.params.id);
  if (!order) return next();

  const user = req.session.user;
  const isOwner = order.userId && user && order.userId === user.uid;
  const isAdmin = user?.role === 'admin';
  const isJustPlaced = req.session.lastOrderId === order.id;

  if (order.userId && !isOwner && !isAdmin && !isJustPlaced) {
    return res.status(403).render('errors/403', {
      title: 'Accès refusé',
      message: 'Vous n’avez pas accès à cette commande.',
    });
  }

  return res.render('order-confirmation', {
    title: 'Commande confirmée',
    order,
    paymentLabel: paymentLabel(order.paymentMethod),
  });
});

export const myOrders = asyncHandler(async (req, res) => {
  const orders = await getOrdersByUser(req.session.user.uid);
  res.render('account/orders', { title: 'Mes commandes', orders });
});
