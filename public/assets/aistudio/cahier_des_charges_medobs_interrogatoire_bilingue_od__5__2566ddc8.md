# Cahier des Charges — Module d'Aide à l'Interrogatoire Bilingue, Orientation Diagnostique et Saisie Clinique (MedObs)

**Version :** 3.5 (Brouillon libre + injection propre, question ponctuelle à la demande, zéro champ obligatoire bloquant)

**Projet :** MedObs (Application Web Progressive / PWA — React, Vite, TypeScript, Firebase, API Gemini)

**Hébergement :** Vercel (Plan Hobby, déploiement continu via GitHub)

## 1. Contexte, Problématique et Objectifs

### 1.1 Contexte terrain

L'application **MedObs** est utilisée en milieu clinique pour le recueil et la rédaction des observations médicales. Sur le terrain, les utilisateurs non-malgachophones rencontrent des difficultés récurrentes lors de l'échange avec des patients malgachophones :

* Comprendre les propos du patient en salle (bruit ambiant, débit rapide, variantes régionales, digressions).
* Enchaîner ou déclencher ponctuellement une question d'**Orientation Diagnostique (OD)** sans maîtriser le malgache courant (*teny gasy*), sans être enfermé dans un formulaire rigide.
* Adapter une question lorsque le patient ne la comprend pas ou demande qu'on la dise autrement.
* Rédiger, relire et corriger librement l'observation clinique (notamment l'**Histoire de la Maladie — HDM** et les **Antécédents**) sans contrainte de champs obligatoires, puis l'injecter proprement dans le modèle d'observation médicale sans saturer l'écran ni le stockage.

### 1.2 Objectifs du module

1. **Privilégier la fluidité et le brouillon libre :** Permettre une saisie libre et rapide (texte ou dictée vocale) sans imposer de cases obligatoires ni de remplissage exhaustif.
2. **Offrir des questions OD ponctuelles à la demande :** Permettre de poser une question ciblée en malgache courant + français (avec reformulation en cas d'incompréhension) et de noter sa réponse sans bloquer le reste de l'entretien ni la validation globale.
3. **Séparer clairement la saisie texte et la saisie vocale :** Proposer deux onglets dédiés au sein de l'observation partageant la même fiche clinique en cours, afin d'alléger l'écran et d'éviter les fausses manipulations.
4. **Absorber les imprévus et structurer les antécédents sans lourdeur :** Trier automatiquement les propos hors sujet ou imprévus, filtrer le bruit sans valeur clinique et proposer les antécédents pertinents détectés en amont en mode « À confirmer » (uniquement ce qui est pertinent, sans forcer à remplir le reste).
5. **Garantir une injection finale propre, la confidentialité et la résilience :** Permettre l'injection contrôlée du contenu rédigé et corrigé dans le modèle d'observation médicale en mode normal/partiel, imposer la purge des saisies vocales après validation finale, sécuriser l'accès aux données et gérer proprement les pannes réseau ou IA.

## 2. Principes Fondamentaux : Zéro Champ Obligatoire et Remplissage Non Bloquant

* **Aucun champ obligatoire bloquant :** Aucun champ, aucune rubrique d'antécédent, aucune question OD ni aucune note n'est obligatoire pour avancer ou valider l'observation. L'utilisateur peut ne poser aucune question OD ou n'en poser qu'une seule, laisser des rubriques vides et valider l'observation en mode normal.
* **Remplissage partiel par défaut :** Les informations non abordées ou non précisées restent absentes ou discrètes (jamais de « Non » inventé ni d'alerte bloquante).
* **Découplage capture / question ponctuelle / injection :** Poser une question ou valider une réponse ponctuelle n'impose pas de soumettre toute l'observation ; inversement, la validation/injection finale fonctionne même si l'utilisateur a principalement utilisé le brouillon libre.

## 3. Architecture Technique, Modèles de Données et Sécurité

### 3.1 Packaging Mobile (PWA)

* **Format :** Progressive Web App (PWA) hébergée sur **Vercel** (`display: standalone`, manifeste web configuré, icônes `192x192` et `512x512`).
* **Avantages :** Déploiement continu via GitHub sans recompilation d'APK ; fonctionnement plein écran fluide sur smartphone.

### 3.2 Référentiel Statique Embarqué (`od_protocols.json`) et Périmètre du Cahier des Charges

Les fiches d'OD maison (ex. *Fièvre aiguë*, *Douleur abdominale*, etc.) sont stockées et maintenues dans un fichier de données structuré dédié (`od_protocols.json` ou dossier d'OD structurées), afin de ne pas alourdir le cahier des charges avec l'intégralité des protocoles. Le cahier des charges fixe les règles de fonctionnement et n'inclut que de courts exemples illustratifs.

Chaque fiche OD est découpée en blocs cliniques d'interrogatoire, garantissant un accès immédiat et hors ligne aux trames de questions (français + malgache). Les sections de référence (signes physiques, bilans paracliniques, diagnostics étiologiques) restent séparées en aide-mémoire clinique afin de ne pas encombrer le flux d'interrogatoire.

* **Schéma type d'une fiche OD :**
  * `id` : identifiant unique de l'OD (ex. `"od_fievre_aigue"`).
  * `motif` : libellé du motif d'entrée en français et mots-clés malgaches associés.
  * `blocs[]` : regroupement logique (ex. `chronologie`, `signes_associes`, `gravite_drapeaux_rouges`, `antecedents_expositions`).
  * `questions[]` : liste ordonnée d'objets `{ id, bloc, ordre, axe_clinique, texte_mg, texte_fr, reformulations_mg[], questions_decoupees[], reponses_types[], est_drapeau_rouge }`.
  * `drapeaux_rouges[]` : signes d'alerte prioritaires à surveiller.

### 3.3 Modèle de Données d'une Observation et Modèle d'Observation Médicale Cible

L'objet d'observation distingue clairement le brouillon libre, les questions ponctuelles notées, les propositions d'antécédents à confirmer, le texte relu/corrigé et l'injection finale dans le modèle d'observation médicale :

* `id`, `auteurId`, `dateCreation`, `statut` (`"en_cours" | "a_injecter" | "validee"`).
* `motifEntree` : texte ou motif sélectionné (optionnel si saisi directement dans le brouillon).
* `odActiveId` et `historiqueOdIds[]` : OD courante et éventuelles OD précédentes en cas de changement de motif.
* `brouillonLibre` : texte ou dictée continue librement éditable par l'utilisateur.
* `questionsPonctuelles[]` : questions OD consultées ou posées à la demande `{ questionId, statut ("notee" | "passee" | "consultee"), nbReformulations, valeurFr, notesBrutes, injecteeDansBrouillon }`.
* `hdm` : `{ brouillonTexte, texteCorrige, texteInjecte }`.
* `antecedents` : rubriques structurées (`medicaux`, `chirurgicaux_hospitalisations`, `traitements_recents`, `allergies_intolerances`, `terrain_mode_de_vie`), chacune contenant uniquement les éléments pertinents détectés ou ajoutés `{ id, categorie, libelleFr, statut ("valide" | "a_verifier"), source ("question_ponctuelle" | "hors_propos" | "brouillon_libre") }`. Les éléments non abordés n'exigent aucun remplissage obligatoire.
* `notesHorsCadre[]` : éléments secondaires ou hors sujet conservés à part `{ id, texte, categorieTri ("note_secondaire" | "anecdote_ignoree"), valide }`.
* `modeleObservationCible` : structure/document final d'observation médicale dans lequel les éléments rédigés et corrigés sont injectés proprement en mode partiel/normal.

### 3.4 Authentification, Règles Firestore et Confidentialité Médicale

* **Authentification et isolation :** L'accès à l'application et aux observations Firestore est restreint aux utilisateurs authentifiés ; les règles Firestore limitent la lecture/écriture aux observations autorisées selon le rôle ou l'identifiant de l'utilisateur (`request.auth != null`).
* **Séparation brouillon / validé / injecté :** Les brouillons vocaux ou propositions IA non confirmées ne sont pas inscrits comme des faits médicaux acquis. L'injection dans le modèle d'observation médicale s'appuie sur les contenus rédigés et corrigés par l'utilisateur.

### 3.5 Cycle de Vie et Purge Obligatoire des Saisies Vocales

* **Contrôle utilisateur :** Un interrupteur global permet d'activer ou de désactiver l'usage du microphone à tout moment.
* **Stockage temporaire uniquement :** Les enregistrements vocaux courts restent uniquement en mémoire vive du navigateur (ou tampon éphémère de session) le temps de la transcription/traduction et de la validation. Aucun stockage audio permanent n'est conservé dans Firebase Storage.
* **Purge obligatoire après validation :**
  * Dès la validation finale de l'observation (et après l'injection dans le modèle d'observation médicale), une boîte de dialogue obligatoire s'affiche pour confirmer l'enregistrement de la fiche et imposer le clic sur **« Effacer les saisies vocales maintenant »**.
  * Cette action supprime définitivement les blobs audio et transcriptions temporaires de la mémoire/session, et vérifie qu'aucun flux audio actif ne reste ouvert.
  * Un nettoyage automatique est également exécuté lors de la fermeture de l'onglet, de l'expiration de session ou de l'abandon d'une fiche.

## 4. Spécifications Fonctionnelles Détaillées

### 4.1 Approche « Brouillon Libre + Question Ponctuelle + Injection Propre »

1. **Brouillon libre central :** L'utilisateur dispose d'un espace de saisie libre et direct où il peut écrire ou dicter ce qu'il veut à tout moment, sans être obligé de remplir des cases prédéfinies.
2. **Poser une question ponctuelle à la demande :** À tout moment, l'utilisateur peut cliquer sur un bouton **« Poser une question »** (ou ouvrir le tiroir/liste des questions de l'OD) pour sélectionner une question ciblée en **malgache courant + français**, éventuellement la reformuler si le patient ne comprend pas, capturer ou noter la réponse obtenue (ou passer), puis l'intégrer dans son brouillon ou la garder notée pour l'injection.
3. **Validation normale / partielle et injection propre :** L'utilisateur peut valider l'observation en mode normal à tout moment, même si toutes les questions OD ou toutes les rubriques d'antécédents n'ont pas été remplies. L'action **« Structurer & Injecter »** range proprement le contenu validé/corrigé dans le modèle d'observation médicale sans forcer le remplissage des champs vides.

### 4.2 Organisation en Deux Onglets (« Saisie texte » et « Saisie vocale »)

Au sein de l'observation, la saisie est divisée en deux onglets distincts reliés à la même observation en cours (sans perte de données lors du passage de l'un à l'autre) :

* **Onglet « Saisie texte » :** Dédié au brouillon libre, à l'accès aux questions bilingues (MG + FR) de l'OD active, aux réponses rapides en 1 clic, à la saisie manuelle ou par mots-clés, aux suggestions d'antécédents à confirmer, ainsi qu'à la relecture, la correction et l'injection dans le modèle d'observation médicale.
* **Onglet « Saisie vocale » :** Dédié au contrôle explicite du microphone (`Micro actif` / `Micro coupé`), à la dictée libre ou à l'enregistrement court sur la question sélectionnée, à l'affichage de la transcription/traduction brute à vérifier et au bouton de purge des saisies vocales.

### 4.3 Flux Séquentiel Optionnel : Motif d'Entrée → Question Ponctuelle OD

1. **Étape 1 — Recueil du Motif d'Entrée (Optionnel / Rapide) :**
   * L'utilisateur saisit ou sélectionne le motif principal pour charger l'OD correspondante depuis `od_protocols.json`, ou démarre directement dans le brouillon libre.
2. **Étape 2 — Sélection Ponctuelle d'une Question (Liste en Bas d'Écran ou Tiroir) :**
   * Les questions de l'OD peuvent être consultées en bas d'écran ou à la demande avec la formulation en **malgache courant** et la signification en **français**.
   * **Parade anti-faux clic :** Cliquer sur une question **sélectionne et met en avant** la question active sans démarrer l'enregistrement automatiquement.
3. **Étape 3 — Reformulation en Cas d'Incompréhension, Capture et Note Rapide :**
   * **Bouton « Incompréhension / Reformuler » :** Action ciblée sur la question active lorsque le patient ne comprend pas ou demande de reformuler. Elle propose immédiatement (sans appel réseau si déjà présent dans la fiche OD, ou via adaptation courte si besoin) :
     * une formulation plus simple et directe en **malgache courant** avec sa traduction en **français** ;
     * un **découpage** en questions plus courtes si la question initiale combinait plusieurs éléments ;
     * une option **fermée / guidée** (*oui / non* ou repères concrets) pour débloquer la réponse.
   * L'enregistrement vocal (durée courte de proximité, 15–20 s max, avec minuteur et bouton **« Annuler »**) ne démarre que sur un bouton explicite **« Enregistrer la réponse »**.
   * L'utilisateur dispose également d'alternatives immédiates : **réponses types en 1 clic**, **saisie de repères courts / mots-clés** ou **« Passer »**.
   * Après capture ou transcription/traduction, l'utilisateur peut **Noter dans le brouillon**, **Modifier** ou **Passer**, sans que cela bloque la suite ni la validation globale.

### 4.4 Structuration des Antécédents et Pré-remplissage depuis les Hors-Propos

* **Rubriques cliniques ciblées (sans obligation de tout remplir) :**
  * **Médicaux :** pathologies chroniques connues, épisodes similaires antérieurs.
  * **Chirurgicaux et hospitalisations :** interventions chirurgicales, séjours hospitaliers notables.
  * **Traitements en cours / récents :** médicaments réguliers ou récents (incluant automédication, plantes ou remèdes traditionnels / *fanafody*).
  * **Allergies et intolérances :** allergies médicamenteuses, alimentaires ou autres réactions connues.
  * **Terrain / mode de vie pertinent :** éléments de contexte clinique pertinents selon la situation (ex. tabac, alcool, grossesse/allaitement).
* **Filtre anti-bruit, pertinence uniquement et statut « À confirmer » :**
  * L'IA écarte les anecdotes ou propos sans valeur clinique.
  * Tout élément d'antécédent repéré dans une digression lors d'une autre question ou dans le brouillon libre est proposé dans la rubrique correspondante avec le statut **`a_verifier`** (badge *« Détecté — À confirmer »*) et des actions simples (**« Garder »** / **« Écarter »**).
  * Seuls les éléments pertinents détectés ou ajoutés sont mis en avant : l'absence d'information n'impose ni saisie obligatoire ni « Non » inventé.

### 4.5 Gestion des Imprévus, Changement de Motif et Résilience Réseau/IA

* **Tri automatique par l'IA :**
  * *Pertinent pour l'OD active / observation :* alimente l'HDM ou le brouillon structuré.
  * *Antécédent détecté dans un hors-propos :* proposé dans la rubrique d'antécédents correspondante en statut `a_verifier`.
  * *Autre donnée clinique hors sujet :* placé dans **« Notes secondaires »** sans interrompre la question courante ni le brouillon.
  * *Bruit / anecdote sans intérêt clinique :* écarté de la synthèse médicale.
* **Bouton de « Recentrage poli » (MG ↔ FR) :** Phrases courtes prêtes à lire ou montrer pour ramener le patient sur le symptôme en cours si nécessaire.
* **Changement de motif en cours d'interrogatoire :** Si le motif initial change, l'utilisateur peut basculer vers une autre OD en conservant son brouillon et les éléments déjà notés.
* **Gestion des pannes réseau et erreurs IA :**
  * Les fiches OD, le brouillon libre et les réponses rapides restent disponibles même avec un réseau instable.
  * En cas d'échec, d'expiration ou de quota dépassé sur l'API Gemini, **le brouillon libre, les notes brutes et transcriptions locales sont préservés** et l'utilisateur peut réessayer ou valider/injecter manuellement.

### 4.6 Relecture, Correction et Injection Propre dans le Modèle d'Observation Médicale

* **Étape de rédaction et correction :** Avant la finalisation, l'utilisateur peut relire et corriger librement le texte rédigé (brouillon libre, réponses ponctuelles, antécédents retenus, notes secondaires).
* **Injection propre et non bloquante :** Une fois le texte rédigé et corrigé, l'utilisateur déclenche l'injection dans le **modèle d'observation médicale**. Gemini répartit uniquement les informations validées et corrigées dans les rubriques prévues du modèle d'observation, **sans inventer d'informations manquantes** et **sans exiger de remplir les champs non concernés** (les zones non renseignées restent vides ou omises proprement).
* **Validation et purge :** Après vérification de l'observation injectée, l'utilisateur valide la fiche en mode normal et exécute la purge obligatoire des saisies vocales.

## 5. Spécifications Ergonomiques (Interface Légère sur Mobile)

* **Deux onglets clairs et un seul focus à la fois :** L'écran sépare la **Saisie texte** et la **Saisie vocale**, en privilégiant le brouillon libre et l'accès ponctuel aux questions OD sans surcharger l'écran de cases obligatoires.
* **Bouton de reformulation ciblé :** Placé sur la barre d'action de la question sélectionnée pour ne pas dupliquer l'action sur chaque ligne de la liste.
* **Indicateurs d'état explicites :** État du micro (`Micro actif` / `Micro coupé`), état d'enregistrement avec minuteur, distinction claire entre brouillon libre, texte corrigé et observation injectée.

## 6. Plan de Mise en Œuvre et Critères d'Acceptation

| Phase | Livrable | Critères d'Acceptation Mesurables |
| ----- | ----- | ----- |
| **Phase 1 : Référentiel & Modèles** | `od_protocols.json` (hors cahier des charges) + modèles TypeScript d'observation, d'antécédents (`valide`, `a_verifier`) et de modèle d'observation cible. | Chaque motif charge sa liste ordonnée de questions bilingues hors ligne sans erreur de schéma ; aucun champ n'est marqué obligatoire pour la validation. |
| **Phase 2 : Onglets Texte/Vocal & Brouillon + Question Ponctuelle** | Deux onglets (**Saisie texte** / **Saisie vocale**) partageant l'état d'observation + brouillon libre + question ponctuelle à la demande + enregistrement explicite + reformulation + réponses rapides / « Passer ». | Un clic sur une question ne lance pas le micro par erreur ; l'utilisateur peut écrire/dicter librement, poser une seule question (ou aucune) et valider en mode normal sans blocage. |
| **Phase 3 : Tri IA, Antécédents, Injection Propre & Résilience** | Prompt Gemini de tri, suggestion `a_verifier` des antécédents pertinents depuis les hors-propos, injection propre du texte corrigé dans le modèle d'observation médicale, changement d'OD et gestion des erreurs réseau/IA. | Les antécédents pertinents hors sujet apparaissent en statut « À confirmer » sans bruit parasite ni obligation de tout remplir ; l'injection ne crée pas de données inventées ; une panne IA ne fait perdre aucune note brute. |
| **Phase 4 : Sécurité, Purge Vocale & PWA** | Règles Firestore authentifiées, modale obligatoire de purge des saisies vocales après validation finale et injection, déploiement Vercel. | 0 donnée audio ne subsiste après validation ou fermeture de session ; l'accès non authentifié est bloqué ; la PWA se met à jour sur mobile. |