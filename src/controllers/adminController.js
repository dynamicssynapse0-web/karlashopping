import {
  createProduct,
  deleteProduct,
  getLowStockProducts,
  getProductById,
  listCategories,
  listCategoryOptions,
  listProducts,
  setSecondaryImages,
  updateProduct,
} from '../services/productService.js';
import {
  getDashboardStats,
  getOrders,
  ORDER_STATUSES,
  updateOrderStatus,
} from '../services/orderService.js';
import { validateProduct } from '../utils/validators.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { setFlash } from '../utils/flash.js';
import { getSupabase } from '../config/firebase.js';
import * as rubriqueRepo from '../repositories/rubriqueRepository.js';
import { slugify, randomSuffix } from '../utils/slugify.js';

const IMAGE_BUCKET = 'product-images';

const emptyValues = {
  name: '',
  slug: '',
  description: '',
  price: '',
  compareAtPrice: '',
  category: '',
  stock: '10',
  image: '',
  featured: false,
};

/**
 * Upload une image (fichier) vers Supabase Storage (bucket product-images)
 * et renvoie son URL publique. Nécessite service_role + bucket public.
 */
async function uploadProductImage(file) {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Supabase non connecté : impossible d’uploader l’image.');

  const original = String(file.originalname || 'image');
  const dot = original.lastIndexOf('.');
  const ext = (dot >= 0 ? original.slice(dot + 1) : '').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const safeBase = slugify(dot >= 0 ? original.slice(0, dot) : original) || 'image';
  const path = `${Date.now()}-${randomSuffix(8)}-${safeBase}.${ext}`;

  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file.buffer, {
    contentType: file.mimetype || 'application/octet-stream',
    upsert: false,
  });

  if (error) throw new Error(`Upload image échoué : ${error.message}`);

  const { data } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/** Upload plusieurs images et renvoie leurs URLs publiques. */
async function uploadProductImages(files = []) {
  const urls = [];
  for (const file of files) {
    urls.push(await uploadProductImage(file));
  }
  return urls;
}

/** Récupère les fichiers multer (upload.fields). */
function pickFiles(req, name) {
  return (req.files && req.files[name]) || [];
}

export const dashboard = asyncHandler(async (req, res) => {
  const stats = await getDashboardStats();
  res.render('admin/dashboard', {
    title: 'Tableau de bord',
    stats,
  });
});

export const products = asyncHandler(async (req, res) => {
  const [result, categories] = await Promise.all([
    listProducts({ page: 1, perPage: 200, sort: 'newest' }),
    listCategories(),
  ]);

  res.render('admin/products', {
    title: 'Produits',
    products: result.items,
    categories,
  });
});

export const newProduct = asyncHandler(async (req, res) => {
  const categories = await listCategoryOptions();
  res.render('admin/product-form', {
    title: 'Nouveau produit',
    isEdit: false,
    product: null,
    values: { ...emptyValues, category: categories[0]?.name || '' },
    categories,
    errors: {},
  });
});

export const create = asyncHandler(async (req, res) => {
  const { errors, isValid, values } = validateProduct(req.body);
  const categories = await listCategoryOptions();

  if (!isValid) {
    return res.status(400).render('admin/product-form', {
      title: 'Nouveau produit',
      isEdit: false,
      product: null,
      values: req.body,
      categories,
      errors,
    });
  }

  // Image principale : upload fichier prioritaire, sinon URL saisie, sinon défaut.
  let secondaryUrls = [];
  try {
    const mainFile = pickFiles(req, 'imageFile')[0];
    if (mainFile) values.image = await uploadProductImage(mainFile);
    secondaryUrls = await uploadProductImages(pickFiles(req, 'imageFiles'));
  } catch (error) {
    return res.status(400).render('admin/product-form', {
      title: 'Nouveau produit',
      isEdit: false,
      product: null,
      values,
      categories,
      errors: { ...errors, image: error.message },
    });
  }
  if (!values.image) values.image = '/img/placeholder.svg';

  const product = await createProduct(values);
  if (secondaryUrls.length) await setSecondaryImages(product.id, secondaryUrls);
  setFlash(req, 'success', `« ${product.name} » a été ajouté au catalogue.`);
  return res.redirect('/admin/produits');
});

export const editProduct = asyncHandler(async (req, res, next) => {
  const product = await getProductById(req.params.id);
  if (!product) return next();

  const categories = await listCategoryOptions();

  return res.render('admin/product-form', {
    title: `Modifier ${product.name}`,
    isEdit: true,
    product,
    values: product,
    categories,
    errors: {},
  });
});

export const update = asyncHandler(async (req, res, next) => {
  const product = await getProductById(req.params.id);
  if (!product) return next();

  const { errors, isValid, values } = validateProduct(req.body);
  const categories = await listCategoryOptions();

  if (!isValid) {
    return res.status(400).render('admin/product-form', {
      title: `Modifier ${product.name}`,
      isEdit: true,
      product,
      values: { ...product, ...req.body, featured: req.body.featured === 'on' },
      categories,
      errors,
    });
  }

  // Image : upload fichier prioritaire, sinon URL saisie, sinon image existante.
  let secondaryUrls = null;
  try {
    const mainFile = pickFiles(req, 'imageFile')[0];
    if (mainFile) values.image = await uploadProductImage(mainFile);
    const uploadedSecondary = await uploadProductImages(pickFiles(req, 'imageFiles'));
    // secondaires : retirer celles marquées (removedSecondary) + conserver + ajouter nouvelles
    const removedSecondary = String(req.body.removedSecondary || '')
      .split('\n').map((s) => s.trim()).filter(Boolean);
    const existing = (product.secondaryImages || []).filter((u) => !removedSecondary.includes(u));
    if (uploadedSecondary.length || removedSecondary.length) {
      secondaryUrls = [...existing, ...uploadedSecondary];
    }
  } catch (error) {
    return res.status(400).render('admin/product-form', {
      title: `Modifier ${product.name}`,
      isEdit: true,
      product,
      values: { ...product, ...values },
      categories,
      errors: { ...errors, image: error.message },
    });
  }
  if (!values.image) values.image = product.image || '/img/placeholder.svg';
  // slug : valeur du formulaire, sinon conserver l'existant
  values.slug = values.slug || product.slug;

  await updateProduct(product.id, values);
  if (secondaryUrls) await setSecondaryImages(product.id, secondaryUrls);
  setFlash(req, 'success', `« ${values.name} » a été mis à jour.`);
  return res.redirect('/admin/produits');
});

export const remove = asyncHandler(async (req, res) => {
  await deleteProduct(req.params.id);
  setFlash(req, 'success', 'Produit supprimé du catalogue.');
  res.redirect('/admin/produits');
});

export const orders = asyncHandler(async (req, res) => {
  const orders = await getOrders();
  res.render('admin/orders', {
    title: 'Commandes',
    orders,
    statuses: ORDER_STATUSES,
  });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const status = String(req.body.status || '');

  try {
    await updateOrderStatus(req.params.id, status);
    setFlash(req, 'success', 'Le statut de la commande a été mis à jour.');
  } catch (error) {
    setFlash(req, 'error', error.message);
  }

  res.redirect('/admin/commandes');
});

export const lowStock = asyncHandler(async (req, res) => {
  const products = await getLowStockProducts(10);
  res.render('admin/low-stock', { title: 'Stocks faibles', products });
});

/* ------------------------------------------------------------------ */
/* RUBRIQUES ADMIN : tables Supabase                                    */
/* ------------------------------------------------------------------ */

export const rubriques = asyncHandler(async (req, res) => {
  res.render('admin/rubriques', {
    title: 'Rubriques',
    rubriques: rubriqueRepo.listRubriques(),
    knownTables: rubriqueRepo.knownTables(),
    errors: {},
  });
});

export const createRubrique = asyncHandler(async (req, res) => {
  try {
    const rubrique = rubriqueRepo.addRubrique({
      label: req.body.label,
      table: req.body.table,
      filterCol: req.body.filterCol,
      filterVal: req.body.filterVal,
    });
    setFlash(req, 'success', `Rubrique « ${rubrique.label} » ajoutée.`);
  } catch (error) {
    setFlash(req, 'error', error.message);
  }
  res.redirect('/admin/rubriques');
});

export const removeRubrique = asyncHandler(async (req, res) => {
  rubriqueRepo.removeRubrique(req.params.id);
  setFlash(req, 'info', 'Rubrique retirée.');
  res.redirect('/admin/rubriques');
});

export const viewRubrique = asyncHandler(async (req, res) => {
  const rubrique = rubriqueRepo.findRubrique(req.params.id);
  if (!rubrique) return res.redirect('/admin/rubriques');

  const table = rubriqueRepo.safeTable(rubrique.table);
  let rows = [];
  let columns = [];
  let tableError = null;

  const supabase = getSupabase();
  if (!supabase) {
    tableError = 'Supabase non connecté (mode démo). Aucune table à charger.';
  } else if (!table) {
    tableError = 'Nom de table invalide.';
  } else {
    let query = supabase.from(table).select('*').limit(200);
    // Filtre optionnel (ex. Admins -> role='admin'), colonne sécurisée.
    if (rubrique.filter && rubrique.filter.col) {
      query = query.eq(rubriqueRepo.safeTable(rubrique.filter.col), rubrique.filter.val);
    }
    const { data, error } = await query;
    if (error) {
      tableError = `Impossible de charger la table « ${table} » : ${error.message}`;
    } else {
      rows = Array.isArray(data) ? data : [];
      const set = new Set();
      rows.forEach((row) => Object.keys(row || {}).forEach((k) => set.add(k)));
      columns = [...set];
    }
  }

  return res.render('admin/rubrique-table', {
    title: rubrique.label,
    rubrique,
    table,
    rows,
    columns,
    tableError,
    rubriques: rubriqueRepo.listRubriques(),
  });
});
