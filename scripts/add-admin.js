/**
 * Ajoute un admin dans Supabase (Auth + profil users_karlashooping role=admin).
 *
 * Usage :
 *   node scripts/add-admin.js bilderfassung@gmail.com "Admin MAISON IYANNA" un-mot-de-passe-6+
 *
 * Requiert SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (ou SUPABASE_ANON_KEY) dans .env.
 */
import { initSupabase, getSupabase } from '../src/config/firebase.js';

const USERS_TABLE = 'users_karlashooping';

async function main() {
  const email = String(process.argv[2] || 'bilderfassung@gmail.com').trim().toLowerCase();
  const name = process.argv[3] || 'Admin MAISON IYANNA';
  const password = process.argv[4] || process.env.ADMIN_PASSWORD || null;

  initSupabase();
  const supabase = getSupabase();
  if (!supabase) {
    console.error('[add-admin] Supabase non configuré. Vérifiez SUPABASE_URL + clé.');
    process.exit(1);
  }

  // 1) S'assurer qu'un compte auth existe (service_role -> admin API).
  let uid = null;
  try {
    const { data: list } = await supabase.auth.admin.listUsers();
    const existing = (list?.users || []).find((u) => String(u.email || '').toLowerCase() === email);
    uid = existing?.id || null;
  } catch (e) {
    console.warn('[add-admin] listUsers échoué (clé service_role ?):', e?.message || e);
  }

  if (!uid) {
    // Créer le compte auth si absent (email déjà confirmé pour pouvoir se connecter).
    const created = await supabase.auth.admin.createUser({
      email,
      ...(password ? { password } : {}),
      email_confirm: true,
      user_metadata: { name },
    });
    if (created.error) {
      console.error('[add-admin] createUser échoué :', created.error.message);
      // fallback: on tente quand même le profil si on a un id
    } else {
      uid = created.data.user.id;
    }
  }

  if (!uid) {
    console.error(
      '[add-admin] Aucun UID auth. Créez d’abord le compte dans Supabase Auth, puis relancez, ou renseignez le UID.',
    );
    process.exit(1);
  }

  // 2) Profil applicatif admin.
  const { error } = await supabase
    .from(USERS_TABLE)
    .upsert({
      id: uid,
      email,
      name,
      role: 'admin',
      updatedAt: new Date(),
    });

  if (error) {
    console.error('[add-admin] upsert profil échoué :', error.message);
    process.exit(1);
  }

  console.log(`[add-admin] OK : ${email} (${uid}) -> role='admin' dans ${USERS_TABLE}`);
  console.log('[add-admin] Côté app, isAdminEmail() force déjà ce compte comme admin.');
}

main().catch((e) => {
  console.error('[add-admin]', e?.message || e);
  process.exit(1);
});