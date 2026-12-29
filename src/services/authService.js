import { getAuthClient, isSupabaseReady } from '../config/firebase.js';
import { config, isAdminEmail } from '../config/env.js';
import * as userRepo from '../repositories/userRepository.js';
import { getDemoState } from '../repositories/demoStore.js';

/* ------------------------------------------------------------------ */
/* MESSAGES D'ERREUR (FR)                                              */
/* ------------------------------------------------------------------ */

const EMAIL_EXISTS_MSG = 'Un compte existe déjà avec cette adresse email.';
const INVALID_CREDENTIALS_MSG = 'Email ou mot de passe incorrect.';
const WEAK_PASSWORD_MSG = 'Le mot de passe doit contenir au moins 6 caractères.';
const EMAIL_NOT_CONFIRMED_MSG =
  'Votre adresse email n’est pas encore confirmée. Vérifiez votre boîte de réception.';
const OPERATION_NOT_ALLOWED_MSG =
  'La connexion par email / mot de passe n’est pas activée dans la console Supabase.';
const TOO_MANY_ATTEMPTS_MSG = 'Trop de tentatives. Réessayez dans quelques minutes.';
const USER_DISABLED_MSG = 'Ce compte a été désactivé.';
const GENERIC_MSG = 'Une erreur d\'authentification est survenue.';

/**
 * Traduit un AuthError Supabase en message français clair.
 * Supabase v2 renvoie { message, name, status, code }.
 * On utilise d'abord `error.code`, puis `error.status`, puis `error.message`.
 */
function authErrorMessage(error) {
  if (!error) return GENERIC_MSG;

  // Toujours journaliser la vraie cause côté serveur pour le diagnostic.
  try {
    console.error('[Supabase Auth]', JSON.stringify({
      name: error.name,
      message: error.message,
      status: error.status,
      code: error.code,
    }));
  } catch {
    console.error('[Supabase Auth]', error?.message || error);
  }

  const code = String(error.code || error.message || '').toLowerCase();

  /* ---- codes stables Supabase v2 ---- */
  switch (code) {
    case 'user_already_exists':
    case 'email_exists':
    case 'email_address_exists':
    case 'user_already_registered':
      return EMAIL_EXISTS_MSG;
    case 'invalid_credentials':
    case 'invalid_login_credentials':
    case 'email_not_found':
    case 'invalid_password':
      return INVALID_CREDENTIALS_MSG;
    case 'weak_password':
      return WEAK_PASSWORD_MSG;
    case 'email_not_confirmed':
      return EMAIL_NOT_CONFIRMED_MSG;
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Indiquez une adresse email valide.';
    case 'signup_disabled':
    case 'provider_disabled':
    case 'operation_not_allowed':
      return OPERATION_NOT_ALLOWED_MSG;
    case 'over_email_send_rate_limit':
    case 'too_many_attempts_try_later':
    case 'rate_limit':
      return TOO_MANY_ATTEMPTS_MSG;
    case 'user_disabled':
    case 'user_banned':
      return USER_DISABLED_MSG;
    default:
      break;
  }

  /* ---- repli par statut HTTP ---- */
  const status = Number(error.status);
  if (status === 422 || status === 409) return EMAIL_EXISTS_MSG;
  if (status === 429) return TOO_MANY_ATTEMPTS_MSG;
  if (status === 400) return INVALID_CREDENTIALS_MSG;

  /* ---- repli par contenu du message ---- */
  const msg = String(error.message || '').toLowerCase();
  if (msg.includes('already registered') || msg.includes('already exists')) return EMAIL_EXISTS_MSG;
  if (msg.includes('invalid login credentials') || msg.includes('invalid credentials'))
    return INVALID_CREDENTIALS_MSG;
  if (msg.includes('weak password') || msg.includes('password should be')) return WEAK_PASSWORD_MSG;
  if (msg.includes('not confirmed') || msg.includes('confirm')) return EMAIL_NOT_CONFIRMED_MSG;
  if (msg.includes('rate limit') || msg.includes('too many')) return TOO_MANY_ATTEMPTS_MSG;

  /* Honnêteté : on remonte le vrai message plutôt qu'un générique opaque. */
  return error.message ? `Une erreur d'authentification est survenue : ${error.message}` : GENERIC_MSG;
}

/** L’authentification est-elle utilisable ? */
export function isAuthReady() {
  return isSupabaseReady() ? Boolean(config.supabase.anonKey) : true;
}

export function isDemo() {
  return !isSupabaseReady();
}

/* ------------------------------------------------------------------ */
/* MODE DÉMO                                                          */
/* ------------------------------------------------------------------ */

function demoRegister({ name, email, password }) {
  const state = getDemoState();
  const normalizedEmail = String(email).toLowerCase();
  if (state.users.some((user) => user.email === normalizedEmail)) {
    throw new Error(EMAIL_EXISTS_MSG);
  }

  state.counters.user += 1;
  const user = {
    uid: `demo-${state.counters.user}`,
    name,
    email: normalizedEmail,
    password,
    role: isAdminEmail(normalizedEmail) ? 'admin' : 'customer',
    createdAt: new Date(),
  };
  state.users.push(user);

  return { uid: user.uid, email: user.email, name: user.name, role: user.role };
}

function demoLogin({ email, password }) {
  const normalizedEmail = String(email).toLowerCase();
  const user = getDemoState().users.find((item) => item.email === normalizedEmail);
  if (!user || user.password !== password) {
    throw new Error(INVALID_CREDENTIALS_MSG);
  }
  return { uid: user.uid, email: user.email, name: user.name, role: user.role };
}

/* ------------------------------------------------------------------ */
/* API PUBLIQUE                                                       */
/* ------------------------------------------------------------------ */

export async function register({ name, email, password }) {
  if (isDemo()) return demoRegister({ name, email, password });

  const supabase = getAuthClient();
  if (!supabase) {
    console.error('[Supabase Auth] getAuthClient() renvoie null (Supabase non initialisé).');
    throw new Error(GENERIC_MSG + ' (client Supabase non initialisé).');
  }

  const normalizedEmail = String(email || '').trim().toLowerCase();

  // Garde-fous côté serveur (ne pas faire confiance au formulaire).
  if (String(password || '').length < 6) throw new Error(WEAK_PASSWORD_MSG);

  let result;
  try {
    result = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { data: { name: name || '' } },
    });
  } catch (thrown) {
    throw new Error(authErrorMessage(thrown));
  }

  // Diagnostic complet côté serveur.
  try { console.log('[Supabase Auth] signUp result:', JSON.stringify(result)); }
  catch { console.log('[Supabase Auth] signUp result (non-sérialisable):', result); }

  const { data, error } = result || {};
  if (error) throw new Error(authErrorMessage(error));

  const user = data?.user;
  if (!user) {
    // Cas rare : pas d'erreur mais pas de user. On renvoie un message honnête.
    throw new Error(
      'Aucune donnée utilisateur retournée par Supabase. ' +
        'Vérifiez Authentication > Providers (Email password ON), "Enable email confirmations" (OFF pour tester), ' +
        '"Allow signups" (Yes), et vos clés SUPABASE_URL / SUPABASE_ANON_KEY.',
    );
  }

  // Cas Supabase "email confirmations" activé : pas encore de session, mais on crée le profil.
  return ensureProfile({ uid: user.id, email: user.email || normalizedEmail, name });
}

export async function login({ email, password }) {
  if (isDemo()) return demoLogin({ email, password });

  const supabase = getAuthClient();
  if (!supabase) {
    console.error('[Supabase Auth] getAuthClient() renvoie null (Supabase non initialisé).');
    throw new Error(GENERIC_MSG + ' (client Supabase non initialisé).');
  }

  const normalizedEmail = String(email || '').trim().toLowerCase();

  let result;
  try {
    result = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: String(password || ''),
    });
  } catch (thrown) {
    throw new Error(authErrorMessage(thrown));
  }

  try { console.log('[Supabase Auth] signInWithPassword result:', JSON.stringify(result)); }
  catch { console.log('[Supabase Auth] signInWithPassword result (non-sérialisable):', result); }

  const { data, error } = result || {};
  if (error) throw new Error(authErrorMessage(error));

  const user = data?.user;
  if (!user) throw new Error(INVALID_CREDENTIALS_MSG);

  return ensureProfile({ uid: user.id, email: user.email || normalizedEmail });
}

export async function sendPasswordReset(email) {
  if (isDemo()) {
    throw new Error('La réinitialisation par email est disponible uniquement avec Supabase.');
  }
  const supabase = getAuthClient();
  if (!supabase) throw new Error(GENERIC_MSG);

  // Supabase : resetPasswordForEmail envoie le lien de récupération (pas un OTP de connexion).
  const redirectTo = `${process.env.SUPABASE_RESET_REDIRECT_URL || ''}`.trim();
  const { error } = await supabase.auth.resetPasswordForEmail(
    String(email || '').trim().toLowerCase(),
    redirectTo ? { redirectTo } : undefined,
  );

  if (error) throw new Error(authErrorMessage(error));
}

/* ------------------------------------------------------------------ */
/* GESTION DU PROFIL                                                    */
/* ------------------------------------------------------------------ */

async function ensureProfile({ uid, email, name = '' }) {
  let existing = null;
  try {
    existing = await userRepo.getProfile(uid);
  } catch {
    existing = null; // la connexion ne doit pas échouer si le profil n'est pas encore lisible
  }

  // Un admin (email dans ADMIN_EMAILS) a toujours le rôle admin, même si profil existant.
  const role = isAdminEmail(email) ? 'admin' : (existing?.role || 'customer');

  if (!existing) {
    try {
      await userRepo.upsertProfile({ uid, email, name, role });
    } catch (error) {
      console.error('[Supabase] Impossible de créer le profil :', error?.message || error);
    }
  } else if (existing.role !== role || (name && !existing.name)) {
    try {
      await userRepo.upsertProfile({
        uid,
        email,
        name: name || existing.name,
        role,
      });
    } catch (error) {
      console.error('[Supabase] Impossible de mettre à jour le profil :', error?.message || error);
    }
  }

  let profile = null;
  try {
    profile = await userRepo.getProfile(uid);
  } catch {
    profile = null;
  }

  return {
    uid: String(uid),
    email: profile?.email || email,
    name: profile?.name || name || String(email || '').split('@')[0],
    role: profile?.role || role,
  };
}