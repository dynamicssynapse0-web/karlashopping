import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { getDb, initFirebase, isFirebaseReady } from '../src/config/firebase.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.join(__dirname, '..', 'data', 'products.json');

initFirebase();

if (!isFirebaseReady()) {
  console.error(
    '\n[seed] Firebase n’est pas configuré.\n' +
      '       Renseignez FIREBASE_SERVICE_ACCOUNT_PATH (ou les variables FIREBASE_*) dans .env,\n' +
      '       puis relancez : npm run seed\n',
  );
  process.exit(1);
}

const products = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
const db = getDb();
const batch = db.batch();

products.forEach((product) => {
  const ref = db.collection('products').doc(String(product.id));
  batch.set(
    ref,
    {
      ...product,
      createdAt: product.createdAt ? new Date(product.createdAt) : new Date(),
      updatedAt: new Date(),
    },
    { merge: true },
  );
});

await batch.commit();

console.log(`[seed] ${products.length} produits importés dans Firestore (collection "products").`);
process.exit(0);
