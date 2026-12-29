import { createClient } from '@supabase/supabase-js';
import { config } from './env.js';

let supabase = null; // client DB "admin" (service_role si fourni, sinon anon)
let authClient = null; // client anon pour les flux d'authentification

const AUTH_OPTS = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

/**
 * Initialise les clients Supabase (côté serveur).
 * Retourne null si aucune configuration fournie : le site bascule
 * alors en mode démo (données en mémoire, aucun compte requis).
 */
export function initSupabase() {
  if (supabase) return supabase;

  const { url, anonKey, serviceRoleKey } = config.supabase;

  if (!url || !anonKey) {
    console.warn(
      '\n[Supabase] Aucune configuration trouvée -> MODE DÉMO (données en mémoire).\n' +
        '           Configurez SUPABASE_URL et SUPABASE_ANON_KEY dans votre fichier .env.\n',
    );
    return null;
  }

  // Client DB serveur : privilégie service_role pour écrire sans être bloqué par RLS.
  supabase = createClient(url, serviceRoleKey || anonKey, { auth: AUTH_OPTS });
  // Client dédié aux flux d'authentification (ne persiste aucune session).
  authClient = createClient(url, anonKey, { auth: AUTH_OPTS });

  console.log(`[Supabase] Connecté au projet "${url}"`);
  return supabase;
}

/** Client DB serveur. */
export function getSupabase() {
  return supabase;
}

/** Client d'authentification anon (signUp / signIn). */
export function getAuthClient() {
  return authClient || supabase;
}

/** Vérifie si Supabase est prêt (configuration présente). */
export function isSupabaseReady() {
  return Boolean(supabase);
}