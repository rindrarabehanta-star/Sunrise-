# Cahier des charges : Gestion dynamique et sécurisée de l'API Gemini (MedObs)

## 1. Objectif du module
Déplacer tous les appels à l'API Google Gemini du navigateur (client) vers un **endpoint serveur sécurisé** (route API Vercel `/api/gemini` ou Cloud Function Firebase) afin de :
1. **Protéger la clé API (`GEMINI_API_KEY`)** : ne jamais la stocker dans le code source GitHub ni l'exposer côté navigateur.
2. **Changer la clé à chaud sans redéployer** : lire la clé dynamiquement depuis Firestore (`server_config/gemini`), permettant de basculer entre une clé gratuite et une clé payante (Pay-as-you-go) ou de renouveler la clé en quelques secondes.
3. **Contrôler l'accès par utilisateur** : n'autoriser les appels IA qu'aux utilisateurs authentifiés via Firebase ayant le statut `approved` et le droit IA activé (`aiEnabled: true`), ou aux administrateurs.

---

## 2. Structure de données Firestore

### 2.1. Collection `server_config` (strictement serveur)
* **Document :** `server_config/gemini`
* **Champs :**
  * `apiKey` (`string`) : clé API Google AI Studio (gratuite ou payante).
  * `defaultModel` (`string`, optionnel, ex. `"gemini-2.5-flash"`) : modèle utilisé par défaut.
  * `updatedAt` (`string`, ISO 8601) : date de dernière mise à jour.
  * `updatedBy` (`string`) : UID de l'administrateur ayant modifié la clé.

### 2.2. Collection `users/{uid}` (extension du schéma existant)
* Ajouter le champ booléen :
  * `aiEnabled` (`boolean`, défaut : `false`) : indique si l'utilisateur est autorisé à consommer les fonctionnalités IA (transcription vocale, traduction MG ↔ FR, tri HDM/ATCD).

---

## 3. Règles de sécurité Firestore (`firestore.rules`)

Mettre à jour les règles existantes pour :
1. **Verrouiller `server_config`** : interdire tout accès direct (`read`, `write`) depuis le client web (`allow read, write: if false;`). Seul le SDK Admin Firebase côté serveur peut y accéder.
2. **Protéger le champ `aiEnabled` dans `users/{uid}`** :
   * Dans `isValidUserSelfUpdate(uid)` : empêcher un utilisateur de modifier lui-même `aiEnabled` :
     ```javascript
     !('aiEnabled' in d) || d.aiEnabled == resource.data.get('aiEnabled', false)
     ```
   * Dans `isValidAdminUserUpdate()` : autoriser l'administrateur (`isAdmin()`) à modifier `aiEnabled` :
     ```javascript
     !('aiEnabled' in d) || d.aiEnabled is bool
     ```

### Extrait à intégrer dans `firestore.rules`
```javascript
    function isValidUserSelfUpdate(uid) {
      let d = request.resource.data;
      return (!('uid' in d) || d.uid == uid)
        && d.role == resource.data.role
        && d.status == resource.data.status
        && (!('aiEnabled' in d) || d.aiEnabled == resource.data.get('aiEnabled', false))
        && (!('email' in d) || (d.email is string && d.email.size() <= 200))
        && (!('matricule' in d) || (d.matricule is string && d.matricule.size() <= 40))
        && (!('pseudo' in d) || (d.pseudo is string && d.pseudo.size() <= 80))
        && (!('nom' in d) || (d.nom is string && d.nom.size() <= 120))
        && (!('studentOrigin' in d) || d.studentOrigin in ['malagasy', 'etranger']);
    }

    function isValidAdminUserUpdate() {
      let d = request.resource.data;
      return (!('uid' in resource.data) || d.uid == resource.data.uid)
        && d.role is string && isValidRole(d.role)
        && d.status is string && isValidStatus(d.status)
        && (!('aiEnabled' in d) || d.aiEnabled is bool)
        && (!('reviewedBy' in d) || (d.reviewedBy is string && d.reviewedBy.size() <= 160))
        && (!('reviewedAt' in d) || (d.reviewedAt is string && d.reviewedAt.size() <= 64));
    }

    // Configuration sensible côté serveur uniquement (jamais accessible au client)
    match /server_config/{docId} {
      allow read, write: if false;
    }
```

---

## 4. Spécifications Backend (Endpoints serveur)

Le backend utilise **Firebase Admin SDK** (initialisé via les variables d'environnement serveur Vercel) :

### 4.1. Route `POST /api/gemini` (Exécution des requêtes IA)
* **Étape 1 – Authentification :** Lire le header `Authorization: Bearer <firebase_id_token>` et vérifier le jeton avec `admin.auth().verifyIdToken(token)`. Si absent ou invalide, retourner `401 Unauthorized`.
* **Étape 2 – Autorisation :** Lire le document `users/{uid}` dans Firestore. Vérifier que :
  * soit l'utilisateur est administrateur (`role === 'admin' && status === 'approved'` ou e-mail bootstrap admin vérifié),
  * soit `status === 'approved' && aiEnabled === true`.
  * Sinon, retourner `403 Forbidden` avec un message clair (« Accès IA non autorisé pour ce compte »).
* **Étape 3 – Lecture dynamique de la clé :** Lire `server_config/gemini` via Firebase Admin. Si `apiKey` est vide ou manquant, retourner `503 Service Unavailable` (« Clé API Gemini non configurée côté serveur »).
* **Étape 4 – Appel Gemini :** Transmettre le payload (audio base64 / texte / prompt système) à l'API REST Google Gemini (`generativelanguage.googleapis.com/v1beta/models/...:generateContent`) en utilisant la clé récupérée, puis renvoyer la réponse JSON au client.

### 4.2. Route `POST /api/admin/gemini-key` (Mise à jour de la clé depuis l'interface Admin)
* **Sécurité :** Vérifier le `Bearer <firebase_id_token>` et s'assurer que l'appelant est administrateur (`isAdmin` dans `users/{uid}` ou e-mail admin vérifié).
* **Action :** Valider que `apiKey` est une chaîne non vide, puis enregistrer `{ apiKey, defaultModel, updatedAt, updatedBy }` dans `server_config/gemini` via `admin.firestore()` (en masquant la clé dans la réponse renvoyée au client, ex. `AIzaSy...XXXX`).

---

## 5. Spécifications Frontend (Interface MedObs)

### 5.1. Client IA (Module micro, traduction MG ↔ FR & tri HDM/ATCD)
* Remplacer tout appel direct à Gemini ou lecture de variable locale par un appel `fetch('/api/gemini', ...)` incluant automatiquement le jeton Firebase de l'utilisateur connecté (`await auth.currentUser.getIdToken()`).
* Conserver la sauvegarde locale **IndexedDB** existante en cas d'erreur réseau ou si l'utilisateur n'a pas encore `aiEnabled: true`.
* Afficher un message explicite si le serveur renvoie `403` (« Votre compte n'a pas encore l'autorisation IA. Contactez l'administrateur ou utilisez le mode sans serveur »).

### 5.2. Panneau Administrateur (Onglet `Param.` / Gestion des utilisateurs)
* **Section « Configuration API Gemini » (visible uniquement si `isAdmin`) :**
  * Champ mot de passe pour saisir la nouvelle clé API Gemini (gratuite ou payante).
  * Sélecteur de modèle par défaut (ex. `gemini-2.5-flash`, `gemini-2.5-pro`).
  * Bouton **« Enregistrer la clé »** appelant `POST /api/admin/gemini-key` + affichage du statut actuel (clé configurée / date de dernière mise à jour, sans réafficher la clé complète).
* **Gestion des utilisateurs (`users`) :**
  * Ajouter un interrupteur (toggle) **« Accès IA (`aiEnabled`) »** à côté de chaque utilisateur approuvé dans la liste d'administration afin d'activer ou couper l'accès IA en un clic.

---

## 6. Critères d'acceptation
* Aucune clé `GEMINI_API_KEY` n'apparaît dans le dépôt GitHub ni dans les requêtes réseau visibles dans l'inspecteur du navigateur.
* La modification de la clé API via l'interface Admin (ou directement dans Firestore `server_config/gemini`) prend effet dès la requête suivante sans redéployer sur Vercel.
* Un utilisateur avec `status: 'approved'` mais `aiEnabled: false` est bloqué par le serveur (`403`), tandis qu'un utilisateur avec `aiEnabled: true` accède normalement à la dictée et à l'analyse IA.