# Cahier des charges — Configuration serveur Gemini (MedObs)

## 1. Contexte et objectif
Mettre en place une gestion sécurisée et dynamique de l'API Gemini côté serveur pour l'application **MedObs** (`hippocrate-flame.vercel.app`), hébergée sur **Vercel** avec **Firebase Authentication** et **Cloud Firestore**.

### Objectifs principaux
- Stocker et mettre à jour la clé API Gemini (gratuite ou payante) et le modèle par défaut sans redéployer l'application.
- Exécuter les appels Gemini et la gestion de configuration côté serveur afin de ne jamais exposer la clé API dans le navigateur.
- Contrôler l'accès aux fonctionnalités IA et à l'administration selon le profil et les droits de l'utilisateur.

---

## 2. Architecture et stockage des données

### 2.1 Configuration serveur dans Firestore
- **Emplacement exact :** collection `server_config` à la racine de la base Firestore, document `gemini` (`server_config/gemini`).
- **Interdiction de sous-collection :** ne pas placer `server_config/gemini` à l'intérieur d'une autre collection (par exemple sous `conversations/...`).
- **Champs attendus dans `server_config/gemini` :**
  - `apiKey` (`string`) : clé API Gemini active utilisée par le serveur.
  - `defaultModel` (`string`, optionnel) : identifiant du modèle Gemini par défaut (ex. `gemini-2.5-flash` ou modèle configuré dans l'interface).

### 2.2 Droits utilisateurs dans Firestore
- **Collection :** `users/{uid}` (où `{uid}` correspond à l'UID Firebase Authentication).
- **Champs de contrôle :**
  - `role` (`string`) : ex. `admin` pour les administrateurs.
  - `status` (`string`) : ex. `approved` pour les comptes validés.
  - `aiEnabled` (`boolean`) : `true` pour autoriser l'utilisation de l'IA, `false` pour la bloquer.

---

## 3. Sécurité et règles d'accès

### 3.1 Règles Firestore (`firestore.rules`)
- Verrouiller totalement `server_config/{docId}` côté client (`allow read, write: if false;`) afin que seuls les appels serveur privilégiés (Firebase Admin SDK) puissent lire ou écrire la configuration.
- Protéger les champs sensibles de `users/{uid}` (tels que `role`, `status` et `aiEnabled`) contre toute auto-modification non autorisée par l'utilisateur standard.

### 3.2 Contrôle côté serveur
- Vérifier l'identité de l'appelant sur les routes d'administration (telles que `/api/admin/gemini-key`).
- Refuser tout accès non autorisé (`401` / `403`).
- Refuser ou bloquer les appels IA si `aiEnabled` n'est pas actif sur le profil de l'utilisateur.

---

## 4. Environnement Vercel et exécution serveur

### 4.1 Variables d'environnement Vercel
Configurer les variables suivantes dans l'environnement cible (notamment **Production** et, si besoin, **Preview** / **Development**) :
- `FIREBASE_PROJECT_ID` : identifiant du projet Firebase (ex. `pulse-77283`).
- `FIREBASE_CLIENT_EMAIL` : adresse e-mail du compte de service Firebase Admin.
- `FIREBASE_PRIVATE_KEY` : clé privée du compte de service (`-----BEGIN PRIVATE KEY----- ... -----END PRIVATE KEY-----`), sans guillemets superflus ni virgule finale, avec gestion correcte des sauts de ligne (`\n`).

*Note :* après tout ajout ou modification de variable d'environnement sur Vercel, déclencher un **Redeploy** et attendre le statut **Ready**.

### 4.2 Compatibilité des modules (ESM / CommonJS)
- Éviter les erreurs de chargement de modules au démarrage de la fonction serverless (notamment `ERR_REQUIRE_ESM` lors d'un `require()` sur un module ES comme `jose` depuis `jwks-rsa` sous Node.js).
- Maintenir des versions compatibles des dépendances d'authentification/JWT et un mode de build/bundle cohérent entre le serveur et l'environnement d'exécution Vercel.

---

## 5. Scénarios de test et critères de validation

1. **Initialisation serveur & santé des routes :**
   - L'appel à `/api/admin/gemini-key` ne produit plus d'erreur `FUNCTION_INVOCATION_FAILED` ni `ERR_REQUIRE_ESM` dans les logs Vercel.
   - L'état du SDK Firebase Admin dans l'interface **Configuration API Gemini** reflète bien une configuration active côté serveur.
2. **Enregistrement et lecture de la clé :**
   - L'enregistrement ou la mise à jour de `apiKey` depuis l'interface admin met à jour `server_config/gemini` à la racine de Firestore sans exposer la clé côté client.
3. **Contrôle d'accès IA par utilisateur :**
   - Un compte avec `aiEnabled: true` peut exécuter les fonctions IA de MedObs.
   - Un compte avec `aiEnabled: false` est rejeté proprement.
4. **Rôle administrateur :**
   - Un compte configuré avec `role: "admin"` dans `users/{uid}` accède aux réglages d'administration après reconnexion.

---

## 6. Journal de suivi rapide
- [ ] Variables d'environnement Firebase Admin enregistrées sur Vercel et redéploiement `Ready`.
- [ ] Document `server_config/gemini` créé à la racine de Firestore avec `apiKey`.
- [ ] Règles Firestore publiées.
- [ ] Conflit `ERR_REQUIRE_ESM` corrigé et redéployé sur Vercel.
- [ ] Tests d'enregistrement de clé, rôle `admin` et accès IA (`aiEnabled`) validés sur MedObs.