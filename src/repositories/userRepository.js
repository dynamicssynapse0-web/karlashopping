import { getSupabase } from '../config/firebase.js';
import { getDemoState } from './demoStore.js';

const COLLECTION = 'users_karlashooping';

function publicProfile(user) {
  if (!user) return null;
  const { password, ...profile } = user;
  return profile;
}

export async function getProfile(uid) {
  if (!uid) return null;
  if (!getSupabase()) {
    const user = getDemoState().users.find((item) => item.uid === uid);
    return user ? publicProfile(user) : null;
  }

  const { data, error } = await getSupabase()
    .from(COLLECTION)
    .select('*')
    .eq('id', String(uid))
    .single();

  if (error) {
    // "no rows" n'est pas une erreur fatale pour un profil pas encore créé.
    if (error.code !== 'PGRST116') console.error('[Supabase] Erreur getProfile :', error);
    return null;
  }

  return data ? { uid: String(uid), ...publicProfile(data) } : null;
}

export async function upsertProfile({ uid, email, name = '', role = 'customer' }) {
  const profile = {
    id: String(uid),
    email: String(email || '').toLowerCase(),
    name: name || '',
    role,
    updatedAt: new Date(),
  };

  if (!getSupabase()) {
    const users = getDemoState().users;
    const existing = users.find((item) => item.uid === uid);
    if (existing) Object.assign(existing, { ...profile, uid: String(uid) });
    else users.push({ ...profile, uid: String(uid), createdAt: new Date() });
    return getProfile(uid);
  }

  const { error } = await getSupabase().from(COLLECTION).upsert(profile);

  if (error) {
    console.error('[Supabase] Erreur upsertProfile :', error);
    return null;
  }

  return getProfile(uid);
}

export async function setRole(uid, role) {
  if (!['customer', 'admin'].includes(role)) throw new Error('Rôle invalide.');

  if (!getSupabase()) {
    const user = getDemoState().users.find((item) => item.uid === uid);
    if (!user) return null;
    user.role = role;
    return getProfile(uid);
  }

  const { error } = await getSupabase()
    .from(COLLECTION)
    .update({ role, updatedAt: new Date() })
    .eq('id', String(uid));

  if (error) {
    console.error('[Supabase] Erreur setRole :', error);
    return null;
  }

  const { data } = await getSupabase()
    .from(COLLECTION)
    .select('*')
    .eq('id', String(uid))
    .single();

  return data ? { uid: String(uid), ...publicProfile(data), role } : null;
}

export async function countUsers() {
  if (!getSupabase()) return getDemoState().users.length;

  const { count, error } = await getSupabase()
    .from(COLLECTION)
    .select('*', { count: 'exact', head: true });

  if (error) {
    console.error('[Supabase] Erreur countUsers :', error);
    return getDemoState().users.length;
  }

  return count || 0;
}