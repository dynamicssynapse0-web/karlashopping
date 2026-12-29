# Karla Shopping

Boutique e-commerce complète construite avec **Node.js (Express)**, **EJS** et **Firebase (Firestore + Auth)**.

> Le site fonctionne immédiatement en **mode démo** (données en mémoire) : aucun compte Firebase n’est nécessaire pour le découvrir. Branchez Firebase quand vous êtes prêt.

## Fonctionnalités

- Catalogue produits avec recherche, filtres par catégorie, tri et pagination
- Fiche produit, stock en temps réel
- Panier persistant en session, livraison offerte paramétrable
- Tunnel de commande (invité ou connecté) avec validation serveur
- Comptes clients : inscription, connexion, historique des commandes
- Administration : tableau de bord, CRUD produits, gestion des stocks, statuts de commande
- Espace admin protégé par rôle (`admin`)
- Design responsive, pages 404 / 403 / 500

## Démarrage rapide (mode démo)

```bash
npm install
copy .env.example .env      # Windows
# cp .env.example .env      # macOS / Linux
npm run build:client        # compile le bundle Firebase du navigateur
npm run dev
```

Ouvrez http://localhost:3200 (ou le port défini par `PORT` dans `.env`).

**Compte admin de démonstration** (uniquement en mode démo) :

- Email : `admin@karlashopping.test`
- Mot de passe : `admin1234`

> En mode démo, les données vivent en mémoire : elles sont réinitialisées à chaque redémarrage.
> Le paiement n’est pas encaissé (paiement à la livraison uniquement).

## Brancher Firebase (production)

1. Créez un projet sur [console.firebase.google.com](https://console.firebase.google.com).
2. Activez **Firestore** (mode production) et **Authentication > Email/Mot de passe**.
3. Dans **Paramètres du projet > Comptes de service**, générez une clé privée JSON et
   enregistrez le fichier `serviceAccountKey.json` à la racine du projet.
4. Dans **Paramètres du projet > Vos applications**, récupérez la **configuration du SDK web**
   (elle est déjà renseignée pour le projet `karlashopping-f69d5` dans `.env`).
5. Complétez `.env` :

```dotenv
SESSION_SECRET=une-longue-cle-aleatoire
FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json
FIREBASE_PROJECT_ID=karlashopping-f69d5
FIREBASE_API_KEY=votre-cle-api-web
FIREBASE_AUTH_DOMAIN=karlashopping-f69d5.firebaseapp.com
FIREBASE_APP_ID=1:722508828776:web:83d60dd668993130482bdd
ADMIN_EMAIL=votre-email@exemple.com
```

6. Importez le catalogue de démonstration et créez votre administrateur :

```bash
npm run seed
npm run create-admin -- votre-email@exemple.com "MotDePasseSolide" "Votre Nom"
```

7. Relancez `npm run dev`. Les données sont désormais stockées dans Firestore.

> Alternative à `FIREBASE_SERVICE_ACCOUNT_PATH` : renseignez `FIREBASE_PROJECT_ID`,
> `FIREBASE_CLIENT_EMAIL` et `FIREBASE_PRIVATE_KEY` directement dans `.env`.
> L’email défini dans `ADMIN_EMAIL` est automatiquement promu administrateur à l’inscription.

### SDK web Firebase (navigateur)

Le SDK web est branché via npm et compilé en un bundle local (aucun CDN, pas de bundler à installer côté vous) :

- Analytics : activé automatiquement si `FIREBASE_MEASUREMENT_ID` est présent ;
- Stock en temps réel : la fiche produit écoute le document Firestore du produit
  et met à jour le badge de stock, sans rechargement ;
- Le stock n’est écouté qu’une fois Firebase Admin connecté (le mode démo n’a pas de base).

La configuration publique est injectée dans la page depuis `.env` :

```dotenv
FIREBASE_AUTH_DOMAIN=karlashopping-f69d5.firebaseapp.com
FIREBASE_STORAGE_BUCKET=karlashopping-f69d5.firebasestorage.app
FIREBASE_MESSAGING_SENDER_ID=722508828776
FIREBASE_APP_ID=1:722508828776:web:83d60dd668993130482bdd
FIREBASE_MEASUREMENT_ID=G-83FMYBYYLS
```

Après une modification de `src/client/firebase-client.js`, recompilez le bundle :

```bash
npm run build:client   # ou npm run watch:client pendant le développement
```

**Règles Firestore** : le stock en direct nécessite la lecture publique de `products`.
Le fichier `firebase/firestore.rules` est prêt. Déployez-le soit en le collant dans
**Firestore → Règles**, soit avec la CLI :

```bash
npx firebase-tools deploy --only firestore:rules
```

Pour désactiver Analytics, supprimez simplement `FIREBASE_MEASUREMENT_ID` du `.env`.

## Variables d’environnement

| Variable | Description | Défaut |
| --- | --- | --- |
| `PORT` | Port HTTP | `3000` |
| `NODE_ENV` | `development` / `production` | `development` |
| `SESSION_SECRET` | Secret de signature des sessions | valeur de dev |
| `STORE_NAME` | Nom affiché de la boutique | `Karla` |
| `CURRENCY` | Devise ISO 4217 | `EUR` |
| `FREE_SHIPPING_THRESHOLD` | Seuil de livraison offerte | `60` |
| `SHIPPING_FEE` | Frais de port | `4.90` |
| `ADMIN_EMAIL` | Email promu administrateur | `admin@karlashopping.test` |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Chemin du JSON de compte de service | — |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | Identifiants Admin alternatifs | — |
| `FIREBASE_API_KEY` | Clé API web (Auth REST) | — |

## Structure du projet

```
karlashopping/
├── data/products.json          # Catalogue du mode démo
├── public/                     # CSS, JS, images
├── scripts/
│   ├── seed.js                 # Import du catalogue vers Firestore
│   └── create-admin.js         # Création / promotion d'un admin
├── src/
│   ├── server.js               # Point d'entrée Express
│   ├── config/                 # env + Firebase Admin
│   ├── controllers/            # Logique des pages
│   ├── middleware/             # Auth, locals, erreurs
│   ├── repositories/           # Accès données (Firestore / démo)
│   ├── routes/                 # Déclaration des URLs
│   ├── services/               # Métier (panier, commandes, auth…)
│   └── utils/                  # Helpers (dates, prix, validation…)
├── views/                      # Templates EJS
│   ├── layouts/ partials/
│   ├── admin/
│   └── auth/
└── .env.example
```

## URLs principales

| URL | Description |
| --- | --- |
| `/` | Accueil |
| `/boutique` | Catalogue (filtres `?categorie=`, `?q=`, `?tri=`, `?page=`) |
| `/produit/:slug` | Fiche produit |
| `/panier` | Panier |
| `/commande` | Tunnel de commande |
| `/confirmation/:id` | Confirmation de commande |
| `/mes-commandes` | Historique (connecté) |
| `/connexion`, `/inscription` | Authentification |
| `/admin` | Tableau de bord administrateur |

## Modèle de données Firestore

- `products/{id}` : `name`, `slug`, `description`, `price`, `compareAtPrice`, `category`,
  `stock`, `image`, `featured`, `createdAt`, `updatedAt`
- `orders/{id}` : `reference`, `userId`, `customer`, `shipping`, `items[]`,
  `subtotal`, `shippingFee`, `total`, `paymentMethod`, `status`, `notes`, `createdAt`
- `users/{uid}` : `uid`, `email`, `name`, `role` (`customer` | `admin`)

Les statuts de commande : `pending`, `confirmed`, `shipped`, `delivered`, `cancelled`.

## Aller plus loin

- **Paiement** : brancher Stripe ou PayPal dans `checkoutController` / le service commande.
- **Images** : remplacer le champ URL par un upload Firebase Storage (via `multer`).
- **Sessions** : utiliser un store persistant (`connect-firestore`, Redis…) en production ;
  `MemoryStore` ne convient pas à plusieurs instances.
- **Sécurité** : réactiver la CSP Helmet en listant Google Fonts et Unsplash, ajouter un
  rate-limit sur `/connexion` et `/inscription`, activer HTTPS (cookies `secure` déjà
  conditionnés à `NODE_ENV=production`).
- **Emails** : envoyer les confirmations de commande via un service transactionnel.

## Scripts npm

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur avec rechargement automatique |
| `npm start` | Serveur de production |
| `npm run seed` | Importe `data/products.json` dans Firestore |
| `npm run create-admin` | Crée / promeut un administrateur |
| `npm run build:client` | Compile le bundle Firebase du navigateur |
| `npm run watch:client` | Recompile le bundle à chaque modification |

---

Fait avec soin — Node.js, Express & Firebase.
#   k a r l a s h o p p i n g  
 