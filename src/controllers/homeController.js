import { listCategories, listProducts } from '../services/productService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const home = asyncHandler(async (req, res) => {
  const [featured, newest, categories] = await Promise.all([
    listProducts({ featuredOnly: true, limit: 8 }),
    listProducts({ sort: 'newest', limit: 4 }),
    listCategories(),
  ]);

  res.render('home', {
    title: 'La boutique de mode',
    featured: featured.items,
    newest: newest.items,
    categories,
  });
});
