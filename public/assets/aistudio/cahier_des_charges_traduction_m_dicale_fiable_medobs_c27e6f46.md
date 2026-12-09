# Cahier des charges — Traduction médicale fiable et anti-hallucination (MedObs)

## 1. Objectif et périmètre

Garantir une traduction fidèle des échanges cliniques (notamment du malgache vers le français médical) dans **MedObs**, en éliminant les inventions, extrapolations et incohérences lors de la restitution de l'anamnèse ou des consignes médicales.

### Principes directeurs

* **Zéro invention :** ne jamais déduire un symptôme, une durée, une localisation, une posologie ou un antécédent absent de la source.
* **Traçabilité complète :** permettre au clinicien ou à l'interprète de vérifier chaque phrase traduite face au contenu brut d'origine.
* **Exclusion du modèle Flash :** ne pas utiliser les modèles Flash pour ce flux de traduction clinique ; réserver ce traitement à un modèle plus rigoureux.

## 2. Paramètres d'inférence et cadrage du modèle

### 2.1 Paramètres techniques

* **Modèle :** utiliser uniquement un modèle de gamme supérieure (type Gemini Pro) pour la traduction et l'analyse des échanges cliniques.
* **Température (`temperature`) :** fixer entre `0.0` et `0.2` pour supprimer les reformulations créatives et stabiliser la sortie.
* **Sortie structurée :** privilégier un format structuré (JSON ou blocs clairement séparés) distinguant la source brute, la traduction et les alertes d'ambiguïté.

### 2.2 Règles de l'instruction système (`systemInstruction`)

* Interdire strictement toute interprétation diagnostique, complétion logique ou reformulation qui modifierait le sens clinique.
* Exiger le respect exact de la chronologie, des négations (« ne prend pas », « n'a pas eu ») et des degrés d'incertitude exprimés par le locuteur.
* En cas de doute sur un mot dialectal, une abréviation ou un passage coupé, interdire de deviner.

## 3. Pipeline de traitement en deux étapes

### Étape 1 — Extraction / transcription brute fidèle

* Produire d'abord le texte source exact tel qu'il a été saisi ou prononcé (y compris les tournures familiales, dialectales ou abréviations courantes), sans correction ni interprétation médicale.

### Étape 2 — Traduction française contrôlée

* Traduire segment par segment à partir du texte brut validé à l'étape 1.
* Conserver un alignement clair entre chaque segment source et sa traduction française afin de repérer immédiatement tout glissement de sens.

## 4. Gestion des ambiguïtés et lexique de référence

### 4.1 Marqueurs obligatoires d'incertitude

* `[inaudible]` : segment audio coupé, bruité ou illisible.
* `[ambigu : sens A / sens B]` : mot ou tournure pouvant avoir plusieurs significations cliniques distinctes.
* `[terme original : "..."]` : expression locale sans équivalent direct exact, conservée telle quelle entre parenthèses après une traduction littérale prudente.

### 4.2 Glossaire médical malgache – français

* Injecter dans le contexte de la requête un lexique de référence des expressions fréquentes en consultation (localisations anatomiques, types de douleurs, signes généraux, habitudes de prise médicamenteuse, unités de temps) afin d'éviter les faux amis.

## 5. Validation humaine et intégration dans le dossier

* Afficher clairement les marqueurs `[ambigu]` et `[inaudible]` dans l'interface MedObs avant toute insertion dans l'observation médicale.
* Exiger une relecture humaine (médecin, étudiant ou interprète) avant validation définitive dans le dossier patient.

## 6. Critères d'acceptation

* Aucun ajout d'information absente du message d'origine sur un jeu de test de 10 consultations réelles ou simulées.
* Présence systématique des balises `[ambigu]` ou `[inaudible]` sur les passages volontairement flous.
* Conservation fidèle des négations, durées et posologies mentionnées par le patient.