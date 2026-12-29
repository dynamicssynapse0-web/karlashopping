import { allProducts } from '../repositories/productRepository.js';

const normalize = (value) => String(value || '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

export function rankSuggestions(products, query) {
  const q = normalize(query);
  if (!q) return [];
  const words = q.split(/\s+/);
  return products.map((product) => {
    const name = normalize(product.name);
    const terms = (name + ' ' + normalize(product.category)).split(/\s+/);
    let score = name.startsWith(q) ? 0 : name.includes(q) ? 1 : 0;
    if (!name.includes(q)) {
      for (const word of words) {
        const best = Math.min(...terms.map((term) => term.startsWith(word) ? 0 :
          word.length >= 3 && Math.abs(term.length - word.length) <= 2 ? distance(word, term) : 99));
        if (best > (word.length >= 6 ? 2 : word.length >= 3 ? 1 : 0)) return { product, score: Infinity };
        score += best + 2;
      }
    }
    return { product, score };
  }).filter((item) => Number.isFinite(item.score))
    .sort((a, b) => a.score - b.score || a.product.name.localeCompare(b.product.name, 'fr'))
    .slice(0, 6)
    .map(({ product }) => ({ name: product.name, slug: product.slug, image: product.image }));
}

let cachedProducts;
let expiresAt = 0;
let pending;
export async function findSearchSuggestions(query) {
  if (!cachedProducts || Date.now() >= expiresAt) {
    if (!pending) {
      pending = allProducts().then((products) => {
        cachedProducts = products.map(({ name, slug, image, category }) => ({ name, slug, image, category }));
        expiresAt = Date.now() + 30000;
      }).finally(() => { pending = null; });
    }
    await pending;
  }
  return rankSuggestions(cachedProducts, query);
}
