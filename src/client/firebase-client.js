/**
 * SDK Supabase (navigateur) — Karla Shopping
 *
 * Rôle :
 *  - initialise le client Supabase avec la configuration publique injectée
 *    par le serveur (balise #supabase-config) ;
 *  - met à jour le stock en temps réel via Supabase Realtime (postgres_changes)
 *    sur la table `products_karlashooping`.
 *
 * Remplace l'ancien SDK Firebase. Compilé avec esbuild : npm run build:client
 */
import { createClient } from '@supabase/supabase-js';

const PRODUCTS_TABLE = 'products_karlashooping';

const configElement = document.getElementById('supabase-config');

let supabaseClient = null;

if (configElement) {
  let config = null;
  try {
    config = JSON.parse(configElement.textContent || '{}');
  } catch (error) {
    console.warn('[Supabase] Configuration illisible.', error);
  }

  const supabaseUrl = config?.supabaseUrl;
  const supabaseAnonKey = config?.supabaseAnonKey || config?.apiKey;

  if (supabaseUrl && supabaseAnonKey) {
    start(supabaseUrl, supabaseAnonKey);
  } else {
    console.info('[Supabase] Configuration client incomplète, temps réel désactivé.');
  }
}

function start(supabaseUrl, supabaseAnonKey) {
  supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });

  // Exposé pour usage futur (auth client, storage...).
  window.karlaSupabase = supabaseClient;

  watchProductStock(supabaseClient);
}

/** Met à jour l'UI de stock d'un produit à partir de sa valeur de stock. */
function renderStock(stockElement, stock) {
  const textElement = stockElement.querySelector('[data-live-stock-text]');
  const indicator = document.querySelector('[data-live-indicator]');
  const form = document.querySelector('[data-add-form]');
  const qtyInput = form ? form.querySelector('[data-qty-input]') : null;
  const addButton = form ? form.querySelector('[data-add-button]') : null;

  const out = stock <= 0;
  const low = stock > 0 && stock <= 5;

  stockElement.classList.toggle('stock-pill--out', out);
  stockElement.classList.toggle('stock-pill--low', low);

  const label = out
    ? 'Épuisé — bientôt de retour'
    : low
      ? `Plus que ${stock} en stock`
      : 'En stock — expédié sous 48h';

  if (textElement) textElement.textContent = label;
  else stockElement.textContent = label;

  if (qtyInput) {
    qtyInput.max = String(Math.max(1, stock));
    if (Number(qtyInput.value) > stock) qtyInput.value = String(Math.max(1, stock));
  }
  if (addButton) {
    addButton.disabled = out;
    addButton.classList.toggle('btn--accent', !out);
    addButton.classList.toggle('btn--soft', out);
    addButton.textContent = out ? 'Produit épuisé' : 'Ajouter au panier';
  }
  if (form) form.classList.toggle('is-unavailable', out);
  if (indicator) indicator.hidden = false;
}

function watchProductStock(supabase) {
  const stockElement = document.querySelector('[data-live-stock]');
  if (!stockElement) return;

  const productId = stockElement.getAttribute('data-product-id');
  if (!productId) return;

  const indicator = document.querySelector('[data-live-indicator]');

  // Chargement initial du stock
  supabase
    .from(PRODUCTS_TABLE)
    .select('stock')
    .eq('id', productId)
    .single()
    .then(({ data, error }) => {
      if (error) {
        if (indicator) indicator.hidden = true;
        return;
      }
      if (data) renderStock(stockElement, Number(data.stock) || 0);
    });

  // Temps réel Supabase v2
  supabase
    .channel(`product-stock-${productId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: PRODUCTS_TABLE,
        filter: `id=eq.${productId}`,
      },
      (payload) => {
        const stock = Number(payload?.new?.stock ?? payload?.old?.stock ?? 0) || 0;
        renderStock(stockElement, stock);
      },
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED' && indicator) indicator.hidden = false;
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        // Temps réel indisponible : on garde le stock initial, on masque l'indicateur.
        if (indicator) indicator.hidden = true;
      }
    });
}