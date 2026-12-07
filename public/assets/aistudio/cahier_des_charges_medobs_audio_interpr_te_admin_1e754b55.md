# Cahier des charges — Module Audio, Interprétation & Contrôle d'accès (MedObs)

**Date :** 7 décembre 2026  
**Statut global :** En cours — Anomalie critique active sur la transcription audio IA

---

## 1. Objectif principal & État actuel (Anomalie critique en cours)

Permettre la capture d'extraits vocaux courts (interrogatoire bilingue malgache $\leftrightarrow$ français, orientation diagnostique) et leur transformation fiable en texte exploitable (transcription brute + synthèse/traduction éditable), en combinant :
1. **L'IA en première ligne** pour le traitement automatique rapide.
2. **Un recours à un interprète humain en différé et cloisonné** uniquement sur les extraits incertains ou non résolus par l'IA.
3. **Un contrôle d'accès avec approbation administrateur** pour tous les nouveaux comptes (praticiens et interprètes).

> **ALERTE / ANOMALIE ACTIVE :** À ce stade, **la transcription audio par IA ne fonctionne toujours pas et génère toujours des erreurs** (notamment l'erreur réseau/IA avec réponse non-JSON de type `Unexpected token 'T', "The page c"... is not valid JSON`). La résolution de cette erreur sur l'appel API et la route serveur/proxy constitue la **priorité n° 1**.

---

## 2. Périmètre fonctionnel

### A. Capture et protection de l'audio
* **Enregistrement segmenté :** capture de segments vocaux courts (ex. jusqu'à 20 secondes) avec affichage immédiat du lecteur audio.
* **Sauvegarde locale immédiate :** stockage temporaire de l'audio en local dans le navigateur (mémoire vive / IndexedDB) dès la fin de l'enregistrement afin de garantir **zéro perte de données** en cas de coupure réseau ou d'échec de l'IA.
* **Édition manuelle toujours active :** les champs *Transcription brute (MG/FR)* et *Traduction / Synthèse FR éditable* restent accessibles et modifiables à tout moment, même lorsque l'IA renvoie une erreur.

### B. Traitement par IA (voie principale — actuellement en erreur)
* **Statut technique :** la transcription audio génère toujours des erreurs ; il faut corriger la route serveur/proxy, le format de réponse JSON et la configuration du modèle IA (`gemini-3.6-flash` ou `gemini-3.8-flash`).
* **Flux cible :** envoi de l'audio (MP3, WAV, OGG/WebM valide) accompagné d'une consigne stricte pour obtenir :
  1. La **transcription brute** fidèle (conservant le malgache, le français et les termes techniques d'origine).
  2. La **traduction / synthèse** claire, ponctuée et exploitable dans l'observation.
* **Gestion des erreurs et quotas :** réessai automatique (retry) sur erreur temporaire (`429`, `502`, `503`), vérification stricte du format JSON avant affichage, et bouton **Réessayer** sans effacer la saisie en cours.

### C. Recours à un interprète humain (voie secondaire, différée et cloisonnée)
* **Fonctionnement en différé (pas de présence H24 exigée) :** l'interprète traite une file d'attente à son propre rythme uniquement sur les extraits non résolus par l'IA ou envoyés manuellement.
* **Interface dédiée et strictement isolée (`interprete.html`) :**
  * Accessible uniquement aux comptes approuvés ayant le rôle `interprete`.
  * **Aucun accès aux comptes utilisateurs, patients ni dossiers médicaux complets.**
  * L'interprète voit uniquement des tickets anonymisés (`interpretation_tasks`) contenant :
    * Le lecteur audio (avec réglage de vitesse : `0.75x`, `1.0x`, `1.25x`).
    * Le contexte ou la question posée (sans donnée nominative).
    * Un formulaire simple : *Transcription brute*, *Traduction / Synthèse claire*, *Notes de nuance/dialecte* et bouton de validation.

### D. Approbation administrateur & Notifications (Firebase + Application)
* **Statut initial à l'inscription :** tout nouveau compte créé via Firebase Authentication reçoit automatiquement le statut `pending` (en attente) dans Firestore (`users/{uid}`).
* **Blocage effectif avant validation :** tant que `status != "approved"`, l'utilisateur est bloqué sur un écran d'attente et les règles de sécurité Firestore (`firestore.rules`) interdisent toute lecture ou écriture des données de l'application.
* **Notifications de nouvelle demande :**
  * Compteur / badge en temps réel dans l'onglet **Admin** de l'application dès qu'un compte passe en `pending`.
  * Notification e-mail ou push (selon configuration/plan) pour alerter l'administrateur sans surveiller l'application en permanence.
* **Deux modes de validation pour l'administrateur :**
  * **Dans l'application (usage quotidien) :** vue *Demandes d'accès* permettant d'**Approuver** (avec attribution du rôle : `praticien`, `interprete` ou `admin`) ou de **Refuser** (`rejected`) en un clic.
  * **Dans Firebase Console (contrôle / secours) :** vérification et modification directe des documents dans la collection `users` et de l'état des comptes dans Firebase Authentication.

---

## 3. Architecture de données & Sécurité (Firebase)

### Collections Firestore prévues
* **`users/{uid}`** : `email`, `nom`, `role` (`praticien` | `interprete` | `admin`), `status` (`pending` | `approved` | `rejected`), `createdAt`.
* **`observations/{obsId}`** : dossiers et observations cliniques, accessibles **uniquement** aux rôles `praticien` et `admin` approuvés.
* **`interpretation_tasks/{taskId}`** : file d'attente anonymisée des extraits audio à traiter en différé (`audioUrl`, `questionContext`, `rawTranscript`, `translation`, `nuanceNotes`, `status`, `createdAt`, `completedBy`, `completedAt`).

### Contraintes de sécurité et coûts
* **Application réelle côté serveur (`firestore.rules`) :** le cloisonnement entre praticiens, interprètes et comptes en attente est verrouillé dans les règles Firestore, et pas uniquement dans l'interface visuelle.
* **Confidentialité :** les tickets envoyés à l'interprète sont anonymisés et les fichiers audio temporaires doivent être nettoyés après validation.
* **Modèle économique maîtrisé :** l'IA à l'usage absorbe la majorité des demandes courtes ; l'intervention humaine reste ciblée en différé afin d'éviter le coût fixe d'une permanence 24h/24.

---

## 4. Critères de validation (Recette)

1. **[Prioritaire] Correction de l'anomalie audio IA :** un appel audio réussi remplit la transcription et la synthèse sans générer d'erreur réseau/IA ni d'erreur `is not valid JSON`.
2. **Protection de l'enregistrement :** un audio enregistré reste écoutable localement même si l'IA ou le réseau échoue.
3. **Continuité d'usage :** en cas d'échec IA, l'utilisateur peut **Réessayer**, **éditer manuellement** ou **envoyer l'extrait anonymisé dans la file de l'interprète**.
4. **Cloisonnement interprète :** un compte `interprete` accède uniquement à `interprete.html` et ne peut consulter ni les comptes demandeurs ni les observations patients.
5. **Validation administrateur :** tout nouveau compte reste bloqué en `pending` jusqu'à approbation dans l'application ou dans Firebase Console, avec notification de l'administrateur.