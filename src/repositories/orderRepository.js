import { getSupabase } from '../config/firebase.js';
import { getDemoState } from './demoStore.js';
import { toDate } from '../utils/dates.js';

const COLLECTION = 'orders_karlashooping';
const PRODUCTS = 'products_karlashooping';

export const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export const STATUS_LABELS = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  shipped: 'Expédiée',
  delivered: 'Livrée',
  cancelled: 'Annulée',
};

function normalizeOrder(id, data) {
  return {
    id: String(id),
    reference: data.reference || String(id),
    userId: data.userId || null,
    customer: data.customer || { name: '', email: '', phone: '' },
    shipping: data.shipping || {},
    items: Array.isArray(data.items) ? data.items : [],
    subtotal: Number(data.subtotal) || 0,
    shippingFee: Number(data.shippingFee) || 0,
    total: Number(data.total) || 0,
    paymentMethod: data.paymentMethod || 'cod',
    status: data.status || 'pending',
    notes: data.notes || '',
    createdAt: toDate(data.createdAt) || new Date(0),
  };
}

function sortByDateDesc(a, b) {
  return b.createdAt - a.createdAt;
}

/**
 * Crée la commande et décrémente le stock.
 * (Vérification du stock + décrémentation + insertion ; transactionnel autant que possible.)
 */
export async function createOrder(data) {
  if (!getSupabase()) {
    const state = getDemoState();

    for (const item of data.items) {
      const product = state.products.find((p) => String(p.id) === String(item.productId));
      if (!product) throw new Error(`Le produit « ${item.name} » n’est plus disponible.`);
      if (Number(product.stock) < item.quantity) {
        throw new Error(`Stock insuffisant pour « ${item.name} » (reste ${product.stock}).`);
      }
    }

    for (const item of data.items) {
      const product = state.products.find((p) => String(p.id) === String(item.productId));
      product.stock = Number(product.stock) - item.quantity;
      product.updatedAt = new Date();
    }

    state.counters.order += 1;
    const order = {
      ...data,
      id: `cmd-${state.counters.order}`,
      status: 'pending',
      createdAt: new Date(),
    };
    state.orders.unshift(order);
    return normalizeOrder(order.id, order);
  }

  const supabase = getSupabase();

  // 1. Vérifier les stocks
  const productIds = data.items.map((item) => String(item.productId));
  const { data: products, error: prodError } = await supabase
    .from(PRODUCTS)
    .select('*')
    .in('id', productIds);

  if (prodError) {
    console.error('[Supabase] Erreur vérification stock :', prodError);
    throw new Error('Erreur lors de la vérification des stocks.');
  }

  const productStockMap = new Map();
  (products || []).forEach((p) => productStockMap.set(String(p.id), Number(p.stock) || 0));

  for (const item of data.items) {
    const stock = productStockMap.get(String(item.productId)) ?? 0;
    if (!productStockMap.has(String(item.productId))) {
      throw new Error(`Le produit « ${item.name} » n’est plus disponible.`);
    }
    if (stock < item.quantity) {
      throw new Error(`Stock insuffisant pour « ${item.name} » (reste ${stock}).`);
    }
  }

  // 2. Décrémenter le stock
  for (const item of data.items) {
    const current = productStockMap.get(String(item.productId)) ?? 0;
    const newStock = current - item.quantity;
    const { error: updateError } = await supabase
      .from(PRODUCTS)
      .update({ stock: newStock, updatedAt: new Date() })
      .eq('id', String(item.productId));

    if (updateError) {
      console.error('[Supabase] Erreur mise à jour stock :', updateError);
      throw new Error(`Erreur lors de la mise à jour du stock pour ${item.name}.`);
    }
    productStockMap.set(String(item.productId), newStock);
  }

  // 3. Créer la commande
  const { data: orderData, error: orderError } = await supabase
    .from(COLLECTION)
    .insert({
      ...data,
      status: 'pending',
      createdAt: new Date(),
    })
    .select()
    .single();

  if (orderError) {
    console.error('[Supabase] Erreur création commande :', orderError);
    throw new Error('Erreur lors de la création de la commande.');
  }

  return normalizeOrder(orderData.id, orderData);
}

export async function listOrders({ limit = null } = {}) {
  if (!getSupabase()) {
    return getDemoState()
      .orders.map((order) => normalizeOrder(order.id, order))
      .sort(sortByDateDesc)
      .slice(0, limit || undefined);
  }

  const { data, error } = await getSupabase()
    .from(COLLECTION)
    .select('*')
    .order('createdAt', { ascending: false });

  if (error) {
    console.error('[Supabase] Erreur listOrders :', error);
    return getDemoState().orders.map((order) => normalizeOrder(order.id, order)).sort(sortByDateDesc);
  }

  const orders = (data || []).map((order) => normalizeOrder(order.id, order)).sort(sortByDateDesc);
  return limit ? orders.slice(0, limit) : orders;
}

export async function listOrdersByUser(userId) {
  if (!userId) return [];

  if (!getSupabase()) {
    return getDemoState()
      .orders.filter((order) => order.userId === userId)
      .map((order) => normalizeOrder(order.id, order))
      .sort(sortByDateDesc);
  }

  const { data, error } = await getSupabase()
    .from(COLLECTION)
    .select('*')
    .eq('userId', userId)
    .order('createdAt', { ascending: false });

  if (error) {
    console.error('[Supabase] Erreur listOrdersByUser :', error);
    return getDemoState()
      .orders.filter((order) => order.userId === userId)
      .map((order) => normalizeOrder(order.id, order))
      .sort(sortByDateDesc);
  }

  return (data || []).map((order) => normalizeOrder(order.id, order)).sort(sortByDateDesc);
}

export async function findOrderById(id) {
  if (!id) return null;
  if (!getSupabase()) {
    const order = getDemoState().orders.find((item) => String(item.id) === String(id));
    return order ? normalizeOrder(order.id, order) : null;
  }

  const { data, error } = await getSupabase()
    .from(COLLECTION)
    .select('*')
    .eq('id', String(id))
    .single();

  if (error) {
    if (error.code !== 'PGRST116') console.error('[Supabase] Erreur findOrderById :', error);
    return null;
  }

  return data ? normalizeOrder(data.id, data) : null;
}

export async function updateOrderStatus(id, status) {
  if (!ORDER_STATUSES.includes(status)) {
    throw new Error('Statut de commande invalide.');
  }

  if (!getSupabase()) {
    const order = getDemoState().orders.find((item) => String(item.id) === String(id));
    if (!order) return null;
    order.status = status;
    return normalizeOrder(order.id, order);
  }

  const { error } = await getSupabase()
    .from(COLLECTION)
    .update({ status, updatedAt: new Date() })
    .eq('id', String(id));

  if (error) {
    console.error('[Supabase] Erreur updateOrderStatus :', error);
    return null;
  }

  const { data } = await getSupabase()
    .from(COLLECTION)
    .select('*')
    .eq('id', String(id))
    .single();

  return data ? normalizeOrder(data.id, data) : null;
}

export async function countOrders() {
  if (!getSupabase()) return getDemoState().orders.length;

  const { count, error } = await getSupabase()
    .from(COLLECTION)
    .select('*', { count: 'exact', head: true });

  if (error) {
    console.error('[Supabase] Erreur countOrders :', error);
    return getDemoState().orders.length;
  }

  return count || 0;
}