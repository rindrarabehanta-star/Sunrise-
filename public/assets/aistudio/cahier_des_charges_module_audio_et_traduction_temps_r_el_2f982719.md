# Cahier des charges — Module Audio & Traduction Vocale en Temps Réel

## 1. Contexte et objectifs du module
* **Contexte** : Améliorer la fiabilité de la reconnaissance vocale (ASR) et de la traduction vocale dans l'application, notamment lorsque la voix de l'utilisateur est faible, irrégulière ou captée dans un environnement bruyant, tout en réduisant le temps d'attente entre la prise de parole et l'affichage/la restitution de la traduction.
* **Objectifs principaux** :
  1. **Optimiser la qualité du signal audio** avant son envoi aux modèles d'IA afin de limiter les mots manquants ou mal transcrits.
  2. **Permettre un traitement en continu (« à chaud »)** pour afficher et/ou restituer la transcription et la traduction au fil de la parole, sans attendre la fin d'un long enregistrement.

---

## 2. Périmètre fonctionnel

### 2.1 Mode 1 : Pré-traitement d'un enregistrement audio existant (différé)
* **Entrée** : Fichier audio enregistré par l'utilisateur ou importé dans l'application.
* **Traitement automatique** :
  * Conversion vers un format standardisé adapté à la reconnaissance vocale (**mono, 16 kHz, 16 bits**).
  * Filtrage des bruits graves parasites (filtre passe-haut autour de 80–100 Hz).
  * Débruitage léger préservant l'intelligibilité des consonnes.
  * Compression dynamique douce pour rapprocher le volume des passages faibles et forts.
  * Normalisation du niveau sonore global (cible -16 à -14 LUFS) avec limiteur de crête (-1 dBFS) pour éviter toute saturation.
* **Sortie** : Audio optimisé transmis automatiquement à l'API de transcription/IA, puis affichage du texte transcrit ou traduit.

### 2.2 Mode 2 : Capture et traduction vocale en temps réel (« à chaud »)
* **Entrée** : Flux microphone en direct capté depuis l'interface de l'application.
* **Traitement en continu** :
  * Activation des traitements natifs du navigateur/appareil (annulation d'écho, réduction de bruit, contrôle automatique de gain borné).
  * Détection d'activité vocale (VAD) avec marge avant/après la parole (200–300 ms) pour éviter d'envoyer des silences vides ou de couper le début des mots.
  * Découpage et envoi du flux audio par petits segments réguliers (ex. paquets PCM 16-bit mono à 16 kHz toutes les ~100 ms ou segments courts cohérents).
* **Sortie** :
  * Réception et affichage progressif du texte transcrit et/ou traduit au fil de l'eau.
  * Option de restitution vocale (synthèse vocale) selon la configuration choisie par l'utilisateur.

### 2.3 Paramètres utilisateur
* Sélection de la **langue source** (ou détection automatique si supportée) et de la **langue cible**.
* Choix du mode de fonctionnement : **Enregistrement classique (fichier)** ou **Interprète en direct (temps réel)**.
* Indicateur visuel du niveau sonore (vumètre simple) pour aider l'utilisateur à vérifier que le micro capte bien sa voix.

---

## 3. Spécifications techniques

### 3.1 Chaîne de traitement audio (Frontend / Client)
* **Capture et traitement Web Audio** :
  * Utilisation de `navigator.mediaDevices.getUserMedia` avec activation de `echoCancellation`, `noiseSuppression` et `autoGainControl`.
  * Passage du flux dans un `AudioContext` intégrant un `DynamicsCompressorNode` (stabilisation des écarts de volume) et un `GainNode` (amplification maîtrisée sans écrêtage).
* **Encodage et transport** :
  * Flux temps réel : conversion en **PCM 16-bit mono 16 kHz** et transmission via **WebSocket** vers la session IA temps réel.
  * Fichiers différés : normalisation et export en WAV/FLAC mono 16 kHz avant envoi via requête HTTPS.

### 3.2 Intégration des modèles IA
* **Transcription et traduction différées** : envoi de l'audio pré-traité vers l'API IA configurée avec une instruction explicite de fidélité (transcrire uniquement ce qui est audible sans inventer les passages inaudibles).
* **Session temps réel (« à chaud »)** :
  * Ouverture d'une session streaming bidirectionnelle (WebSocket) avec configuration initiale de la langue cible et du rôle de traduction/transcription.
  * Gestion du cycle de vie de la session : fermeture propre à l'arrêt du micro, gestion des délais d'inactivité et reconnexion automatique en cas de coupure réseau ou de limite de durée de session.

---

## 4. Contraintes non fonctionnelles et gestion des erreurs

| Critère | Exigence attendue |
| :--- | :--- |
| **Latence (mode temps réel)** | Affichage des premiers segments de texte en quelques centaines de millisecondes à ~1–2 secondes selon la qualité du réseau. |
| **Qualité audio** | Aucune saturation (clipping) introduite par l'amplification ; pas de montée brusque du souffle dans les silences. |
| **Résilience réseau** | Affichage d'un état clair (« Connexion en cours », « Hors ligne », « Reconnexion ») et bascule possible vers l'enregistrement différé si la connexion est instable. |
| **Compatibilité** | Fonctionnement sur navigateurs mobiles et desktop récents (Android, iOS, Windows, macOS) avec demande explicite d'autorisation microphone. |
| **Confidentialité** | Les flux audio ne sont utilisés que pour le traitement demandé par l'utilisateur ; nettoyage des tampons mémoire après envoi. |

---

## 5. Critères de validation (recette)
1. **Test voix faible** : un enregistrement parlé à voix basse est amplifié et normalisé sans saturation, et le taux de mots reconnus s'améliore par rapport à l'audio brut.
2. **Test environnement bruyant** : le filtre passe-haut et le VAD évitent les transcriptions parasites pendant les silences.
3. **Test temps réel (« à chaud »)** : la traduction s'affiche progressivement pendant la prise de parole sans attendre la fin complète de l'intervention.
4. **Test coupure réseau** : en cas de perte temporaire de connexion, l'application informe l'utilisateur et rétablit la session sans blocage de l'interface.