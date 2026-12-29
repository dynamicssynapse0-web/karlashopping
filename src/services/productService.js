import * as productRepo from '../repositories/productRepository.js';
import { slugify, randomSuffix } from '../utils/slugify.js';

export const listProducts = productRepo.listProducts;
export const getProductById = productRepo.findProductById;
export const getProductBySlug = productRepo.findProductBySlug;
export const deleteProduct = productRepo.deleteProduct;
export const setSecondaryImages = productRepo.setSecondaryImages;
export const countProducts = productRepo.countProducts;

async function uniqueSlug(seed) {
  const base = slugify(seed);
  const existing = await productRepo.findProductBySlug(base);
  if (!existing) return base;
  return `${base}-${randomSuffix()}`;
}

export async function createProduct(input) {
  // slug manuel si fourni, sinon dérivé du nom ; toujours unique.
  const slug = await uniqueSlug(input.slug || input.name);
  return productRepo.createProduct({ ...input, slug });
}

export async function updateProduct(id, input) {
  const data = { ...input };
  if (typeof data.slug === 'string') {
    const slug = slugify(data.slug || data.name);
    // éviter un slug déjà utilisé par un AUTRE produit
    const existing = await productRepo.findProductBySlug(slug);
    if (existing && String(existing.id) !== String(id)) {
      data.slug = `${slug}-${randomSuffix()}`;
    } else {
      data.slug = slug;
    }
  }
  return productRepo.updateProduct(id, data);
}

/**
 * Catégories par défaut proposées à la saisie (même sans produit).
 * Base largement inspirée des grandes rubriques Amazon (FR), adaptée boutique.
 */
export const DEFAULT_CATEGORIES = [
  // Existant Karla
  'Accessoires', 'Beauté', 'Mode', 'Maison', 'Divers',
  // Bagagerie & bijoux
  'Bagagerie', 'Sacs', 'Portefeuilles', 'Ceintures', 'Bijoux', 'Montres', 'Casques & Chapeaux',
  // Mode
  'Vêtements femme', 'Vêtements homme', 'Vêtements enfant', 'Chaussures', 'Lingerie', 'Habits de nuit',
  // Beauté & santé
  'Parfums', 'Cosmétiques', 'Soins', 'Soins cheveux', 'Soins visage', 'Santé', 'Hygiène', 'Maquillage',
  // Maison & cuisine
  'Maison & Cuisine', 'Cuisine', 'Vaisselle', 'Ustensiles de cuisine', 'Décoration', 'Mobilier',
  'Literie', 'Linge de maison', 'Luminaires', 'Rangement', 'Jardin', 'Animalerie', 'Jardin & Animalerie',
  // Bricolage & tech
  'Bricolage', 'Outils', 'Quincaillerie', 'Électroménager', 'High-Tech', 'Électronique', 'Informatique',
  'Téléphonie', 'Accessoires téléphone', 'Audio', 'Vidéo', 'Photo', 'Jeux vidéo', 'Consoles', 'Jeux PC',
  // Sport & loisirs
  'Sport & Loisirs', 'Fitness', 'Musculation', 'Sports d’extérieur', 'Sports d’eau', 'Camping', 'Randonnée',
  'Cyclisme', 'Vélos', 'Running', 'Yoga', 'Ski & Snowboard', 'Pêche',
  // Famille & enfants
  'Bébé & Puériculture', 'Vêtements bébé', 'Puériculture', 'Jouets', 'Jeux de société', 'Jeux enfants', 'Jouets d’éveil',
  // Livres & médias
  'Livres', 'Romans', 'BD & Manga', 'Musique', 'Films & Séries', 'Musique & Instruments', 'Instruments de musique',
  // Auto & moto
  'Auto & Moto', 'Pièces auto', 'Pièces moto', 'Accessoires auto', 'Équipement routier',
  // Bureau & services
  'Fournitures de bureau', 'Papeterie', 'Art & Loisirs créatifs', 'Bricolage créatif',
];

/** Catégories réellement utilisées (boutique). */
export async function listCategories() {
  const products = await productRepo.allProducts();
  const counts = new Map();
  products.forEach((product) => {
    const name = String(product.category || '').trim();
    if (!name) return;
    counts.set(name, (counts.get(name) || 0) + 1);
  });
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/** Catégories réelles + défauts (formulaire admin), défauts count=0. */
export async function listCategoryOptions() {
  const used = await listCategories();
  const names = new Set(used.map((c) => c.name));
  const extra = DEFAULT_CATEGORIES.filter((n) => !names.has(n)).map((name) => ({ name, count: 0 }));
  return [...used, ...extra].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export async function listRelatedProducts(product, limit = 4) {
  const result = await productRepo.listProducts({
    category: product.category,
    excludeId: product.id,
    limit,
  });
  return result.items;
}

export async function getLowStockProducts(threshold = 5) {
  const products = await productRepo.allProducts();
  return products
    .filter((product) => product.stock <= threshold)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 6);
}
