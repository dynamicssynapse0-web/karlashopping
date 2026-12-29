import {
  getProductBySlug,
  listCategories,
  listProducts,
  listRelatedProducts,
} from '../services/productService.js';
import { findSearchSuggestions } from '../services/searchSuggestions.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const category = String(req.query.categorie || '').trim();
  const q = String(req.query.q || '').trim();
  const sort = String(req.query.tri || 'newest');
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);

  const [result, categories] = await Promise.all([
    listProducts({ category, q, sort, page, perPage: 9 }),
    listCategories(),
  ]);

  const params = new URLSearchParams();
  if (category) params.set('categorie', category);
  if (q) params.set('q', q);
  if (sort && sort !== 'newest') params.set('tri', sort);

  res.render('shop', {
    title: category ? category : 'Toute la boutique',
    products: result.items,
    categories,
    filters: { category, q, sort },
    page: result.page,
    pageCount: result.pageCount,
    total: result.total,
    queryBase: params.toString(),
  });
});

export const detail = asyncHandler(async (req, res, next) => {
  const product = await getProductBySlug(req.params.slug);

  if (!product) return next();

  const related = await listRelatedProducts(product);

  return res.render('product', {
    title: product.name,
    product,
    related,
  });
});

export const suggestions = asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const items = q ? await findSearchSuggestions(q) : [];
  res.set('Cache-Control', 'no-store').json({ items });
});
