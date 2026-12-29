import { getSupabase } from '../config/firebase.js';
import { getDemoState } from './demoStore.js';

const COLLECTION = 'products_karlashooping';
const IMAGES_TABLE = 'images_karlashopping';

function normalize(id, data) {
  const image = data.image || '/img/placeholder.svg';
  const secondary = Array.isArray(data.images) ? data.images : [];
  return {
    id: String(id),
    name: data.name || '',
    slug: data.slug || String(id),
    description: data.description || '',
    price: Number(data.price) || 0,
    compareAtPrice: data.compareAtPrice ? Number(data.compareAtPrice) : null,
    category: data.category || 'Divers',
    stock: Number.isFinite(Number(data.stock)) ? Number(data.stock) : 0,
    image,
    images: [image, ...secondary].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i),
    secondaryImages: secondary,
    featured: Boolean(data.featured),
    createdAt: data.createdAt ? new Date(data.createdAt) : new Date(0),
    updatedAt: data.updatedAt ? new Date(data.updatedAt) : new Date(),
  };
}

/** Charge les images secondaires (images_karlashopping) et attache `images`. */
async function attachSecondaryImages(product) {
  if (!product) return product;
  if (!getSupabase()) {
    product.images = [product.image].filter(Boolean);
    return product;
  }
  const { data, error } = await getSupabase()
    .from(IMAGES_TABLE)
    .select('*')
    .eq('productId', String(product.id))
    .order('position', { ascending: true });
  const secondary = error ? [] : (data || []).map((d) => d.imageUrl).filter(Boolean);
  const image = product.image || '/img/placeholder.svg';
  product.secondaryImages = secondary;
  product.images = [image, ...secondary].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);
  return product;
}

/** Remplace les images secondaires d'un produit. */
export async function setSecondaryImages(productId, imageUrls = []) {
  if (!getSupabase()) return [];
  const pid = String(productId);
  await getSupabase().from(IMAGES_TABLE).delete().eq('productId', pid);
  const rows = (imageUrls || [])
    .filter(Boolean)
    .map((imageUrl, i) => ({ productId: pid, imageUrl, position: i, alt: '' }));
  if (rows.length) await getSupabase().from(IMAGES_TABLE).insert(rows);
  return rows;
}

export async function allProducts() {
  if (!getSupabase()) {
    return getDemoState().products.map((product) => normalize(product.id, product));
  }

  const { data, error } = await getSupabase()
    .from(COLLECTION)
    .select('*');

  if (error) {
    console.error('[Supabase] Erreur récupération produits :', error);
    return getDemoState().products.map((product) => normalize(product.id, product));
  }

  return (data || []).map((product) => normalize(product.id, product));
}

export async function listProducts(options = {}) {
  const {
    category = '',
    q = '',
    sort = 'newest',
    page = 1,
    perPage = 9,
    featuredOnly = false,
    excludeId = null,
    limit = null,
  } = options;

  let items = await allProducts();

  if (featuredOnly) items = items.filter((product) => product.featured);
  if (category) {
    items = items.filter(
      (product) => product.category.toLowerCase() === String(category).toLowerCase(),
    );
  }
  if (excludeId) items = items.filter((product) => product.id !== String(excludeId));
  if (q) {
    const needle = String(q).toLowerCase();
    items = items.filter((product) =>
      `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(needle),
    );
  }

  const sorters = {
    newest: (a, b) => b.createdAt - a.createdAt,
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    name: (a, b) => a.name.localeCompare(b.name, 'fr'),
  };

  items.sort(sorters[sort] || sorters.newest);

  const total = items.length;
  const pageSize = limit || perPage;
  const pageSafe = Math.max(1, Number(page) || 1);
  const start = (pageSafe - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    total,
    page: pageSafe,
    perPage: pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function findProductById(id) {
  if (!id) return null;
  if (!getSupabase()) {
    const product = getDemoState().products.find((item) => String(item.id) === String(id));
    return product ? normalize(product.id, product) : null;
  }

  const { data, error } = await getSupabase()
    .from(COLLECTION)
    .select('*')
    .eq('id', String(id))
    .single();

  if (error) {
    console.error('[Supabase] Erreur findProductById :', error);
    return null;
  }

  return data ? attachSecondaryImages(normalize(data.id, data)) : null;
}

export async function findProductBySlug(slug) {
  if (!slug) return null;
  if (!getSupabase()) {
    const product = getDemoState().products.find((item) => item.slug === slug);
    return product ? normalize(product.id, product) : null;
  }

  const { data, error } = await getSupabase()
    .from(COLLECTION)
    .select('*')
    .eq('slug', slug)
    .limit(1)
    .single();

  if (error) {
    console.error('[Supabase] Erreur findProductBySlug :', error);
    return null;
  }

  return data ? attachSecondaryImages(normalize(data.id, data)) : null;
}

export async function createProduct(inputData) {
  const now = new Date();
  const payload = { ...inputData, createdAt: now, updatedAt: now };

  if (!getSupabase()) {
    const state = getDemoState();
    state.counters.product += 1;
    const product = { ...payload, id: `p-${state.counters.product}` };
    state.products.unshift(product);
    return normalize(product.id, product);
  }

  const { data, error } = await getSupabase()
    .from(COLLECTION)
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error('[Supabase] Erreur createProduct :', error);
    return null;
  }

  return normalize(data.id, data);
}

export async function updateProduct(id, inputData) {
  const payload = { ...inputData, updatedAt: new Date() };

  if (!getSupabase()) {
    const product = getDemoState().products.find((item) => String(item.id) === String(id));
    if (!product) return null;
    Object.assign(product, payload);
    return normalize(product.id, product);
  }

  const { error } = await getSupabase()
    .from(COLLECTION)
    .update(payload)
    .eq('id', String(id));

  if (error) {
    console.error('[Supabase] Erreur updateProduct :', error);
    return null;
  }

  const { data: updateData } = await getSupabase()
    .from(COLLECTION)
    .select('*')
    .eq('id', String(id))
    .single();

  return updateData ? normalize(updateData.id, updateData) : null;
}

export async function deleteProduct(id) {
  if (!getSupabase()) {
    const state = getDemoState();
    const index = state.products.findIndex((item) => String(item.id) === String(id));
    if (index === -1) return false;
    state.products.splice(index, 1);
    return true;
  }

  const { error } = await getSupabase()
    .from(COLLECTION)
    .delete()
    .eq('id', String(id));

  if (error) {
    console.error('[Supabase] Erreur deleteProduct :', error);
    return false;
  }

  return true;
}

export async function countProducts() {
  if (!getSupabase()) return getDemoState().products.length;

  const { count, error } = await getSupabase()
    .from(COLLECTION)
    .select('*', { count: 'exact', head: true });

  if (error) {
    console.error('[Supabase] Erreur countProducts :', error);
    return getDemoState().products.length;
  }

  return count || 0;
}