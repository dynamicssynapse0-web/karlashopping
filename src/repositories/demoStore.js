import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.resolve(__dirname, '..', '..', 'data', 'products.json');

let state = null;

/**
 * Base de données de démonstration en mémoire.
 * Elle est initialisée au premier accès à partir de data/products.json.
 * Toutes les modifications sont perdues au redémarrage du serveur.
 */
export function getDemoState() {
  if (!state) {
    const products = JSON.parse(fs.readFileSync(dataFile, 'utf8')).map((product) => ({
      ...product,
      id: String(product.id),
      createdAt: product.createdAt ? new Date(product.createdAt) : new Date(),
    }));

    state = {
      products,
      orders: [],
      users: [
        {
          uid: 'demo-admin',
          name: 'Admin MAISON IYANNA',
          email: config.adminEmail,
          password: 'admin1234',
          role: 'admin',
          createdAt: new Date(),
        },
        ...(config.adminEmails || [])
          .filter((e) => e !== config.adminEmail)
          .map((email, i) => ({
            uid: `demo-admin-${i + 2}`,
            name: 'Admin MAISON IYANNA',
            email,
            password: 'admin1234',
            role: 'admin',
            createdAt: new Date(),
          })),
      ],
      counters: { order: 0, user: 0, product: products.length },
    };
  }
  return state;
}
