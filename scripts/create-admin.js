import 'dotenv/config';
import { config } from '../src/config/env.js';
import { getDb, initFirebase, isFirebaseReady } from '../src/config/firebase.js';

/**
 * Crée (ou promeut) un compte administrateur dans Firebase Auth + Firestore.
 *
 * Usage :
 *   npm run create-admin -- email@exemple.com motdepasse "Prénom Nom"
 * ou via .env :
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... ADMIN_NAME=...
 */

initFirebase();

if (!isFirebaseReady()) {
  console.error(
    '\n[create-admin] Firebase n’est pas configuré.\n' +
      '               Renseignez les identifiants du compte de service dans .env.\n',
  );
  process.exit(1);
}

const args = process.argv.slice(2);
const email = (args[0] || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = args[1] || process.env.ADMIN_PASSWORD || '';
const name = args[2] || process.env.ADMIN_NAME || 'Administrateur';

if (!email || !password) {
  console.error(
    '\nUsage : npm run create-admin -- email@exemple.com motdepasse "Prénom Nom"\n',
  );
  process.exit(1);
}

if (password.length < 6) {
  console.error('\n[create-admin] Le mot de passe doit contenir au moins 6 caractères.\n');
  process.exit(1);
}

const db = getDb();
let user;

const { getAuth } = await import('firebase-admin/auth');
const auth = getAuth();

try {
  user = await auth.getUserByEmail(email);
  console.log(`[create-admin] Compte existant trouvé (uid: ${user.uid}).`);
} catch (error) {
  if (error.code !== 'auth/user-not-found') {
    console.error('[create-admin] Erreur Firebase Auth :', error.message);
    process.exit(1);
  }

  user = await auth.createUser({ email, password, displayName: name });
  console.log(`[create-admin] Compte créé (uid: ${user.uid}).`);
}

await db.collection('users').doc(user.uid).set(
  {
    uid: user.uid,
    email,
    name,
    role: 'admin',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  { merge: true },
);

console.log(
  `[create-admin] ${email} est désormais administrateur de ${config.storeName} Shopping.\n` +
    '              Connectez-vous sur /connexion puis ouvrez /admin.\n',
);

process.exit(0);
