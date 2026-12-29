/**
 * Rubriques admin : onglets nommés pointant vers une table Supabase
 * dont on affiche les éléments. (Stockage mémoire + tables connues.)
 */

const KNOWN_TABLES = [
  'products_karlashooping',
  'users_karlashooping',
  'orders_karlashooping',
];

let rubriques = [
  { id: 'r-produits', label: 'Produits', table: 'products_karlashooping' },
  { id: 'r-utilisateurs', label: 'Utilisateurs', table: 'users_karlashooping' },
  { id: 'r-commandes', label: 'Commandes', table: 'orders_karlashooping' },
  { id: 'r-admins', label: 'Admins', table: 'users_karlashooping', filter: { col: 'role', val: 'admin' } },
];

let counter = 0;

/** Nettoie un nom de table Supabase (anti-injection). */
function safeTableName(name) {
  return String(name || '')
    .trim()
    .replace(/[^a-zA-Z0-9_]/g, '');
}

export function knownTables() {
  return KNOWN_TABLES;
}

export function listRubriques() {
  return [...rubriques];
}

export function findRubrique(id) {
  return rubriques.find((r) => r.id === id) || null;
}

export function addRubrique({ label, table, filterCol = '', filterVal = '' }) {
  const cleanLabel = String(label || '').trim();
  const cleanTable = safeTableName(table);
  if (!cleanLabel) throw new Error('Le libellé de la rubrique est requis.');
  if (!cleanTable) throw new Error('Le nom de table Supabase est requis.');

  counter += 1;
  const rubrique = { id: `r-${Date.now()}-${counter}`, label: cleanLabel, table: cleanTable };
  const col = safeTableName(filterCol);
  const val = String(filterVal || '').trim();
  if (col && val !== '') rubrique.filter = { col, val };
  rubriques.push(rubrique);
  return rubrique;
}

export function removeRubrique(id) {
  const before = rubriques.length;
  rubriques = rubriques.filter((r) => r.id !== id);
  return rubriques.length !== before;
}

export function safeTable(name) {
  return safeTableName(name);
}