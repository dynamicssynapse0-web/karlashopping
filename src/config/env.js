import dotenv from 'dotenv';

// Ordre : .env (base) puis .env.local (surcharges locales non commitées, prioritaire).
// Sur Vercel, les variables d'environnement du dashboard sont déjà dans process.env
// et ne sont pas écrasées (dotenv ne remplace pas l'existant sauf `override`,
// ici `override` ne s'applique qu'au fichier .env.local local, absent en production).
dotenv.config(); // .env
dotenv.config({ path: '.env.local', override: true }); // .env.local

const number = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseEmails = (value) =>
  String(value || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

/* Admins : ADMIN_EMAILS (virgule) + ADMIN_EMAIL + ces comptes toujours inclus. */
const ALWAYS_ADMINS = ['kaigomaubin@gmail.com', 'bilderfassung@gmail.com'];
const adminEmails = [
  ...new Set([
    ...parseEmails(process.env.ADMIN_EMAILS),
    ...parseEmails(process.env.ADMIN_EMAIL),
    ...ALWAYS_ADMINS,
  ]),
];

export const config = {
  port: number(process.env.PORT, 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  sessionSecret: process.env.SESSION_SECRET || 'karlashopping-dev-secret-a-changer',

  storeName: process.env.STORE_NAME || 'MAISON IYANNA',
  currency: process.env.CURRENCY || 'EUR',
  locale: 'fr-FR',
  shippingFee: number(process.env.SHIPPING_FEE, 4.9),
  freeShippingThreshold: number(process.env.FREE_SHIPPING_THRESHOLD, 60),
  adminEmail: adminEmails[0] || 'admin@karlashopping.test',
  adminEmails,

  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    // Clé service_role (secrète, serveur uniquement) : bypass RLS comme Firebase Admin.
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  },
};

/** Dérive le hostname de l'URL Supabase sans planter si l'URL est vide. */
function supabaseHost(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

/**
 * Configuration publique du SDK web Supabase (navigateur).
 * Volontairement limitée aux valeurs non sensibles.
 */
export const supabaseWebConfig = {
  apiKey: config.supabase.anonKey,
  authDomain: config.supabase.url.replace('https://', '').replace('http://', ''),
  projectId: supabaseHost(config.supabase.url),
  supabaseUrl: config.supabase.url,
  supabaseAnonKey: config.supabase.anonKey,
  storageBucket: 'product-images',
  messagingSenderId: '',
  appId: '',
  measurementId: '',
};

/** Un email correspond-il à un admin ? */
export function isAdminEmail(email) {
  return adminEmails.includes(String(email || '').trim().toLowerCase());
}

supabaseWebConfig.enabled = Boolean(
  supabaseWebConfig.apiKey &&
    supabaseWebConfig.authDomain &&
    supabaseWebConfig.projectId,
);
