# CAHIER DES CHARGES — APPLICATION WEB DE CALCULATEURS CLINIQUES & SCORES MÉDICAUX

## 1. Objectif du projet

Créer une application web rapide, complète et modulaire regroupant des **indices cliniques, scores médicaux, échelles et formules de calcul** (sans dépendre d'aucun outil externe ni de scraping), structurée par **catégories cliniques** et par **recherche / ordre alphabétique**, avec :

* **Implémentation fonctionnelle et interactive des calculs** pour le **Score A-DIVA** ainsi que pour **l'ensemble des scores, échelles et formules cliniques standard listés en section 7** (sections P à W).

* **Conformité scientifique stricte :** toutes les formules mathématiques, pondérations de points, unités et seuils d'interprétation doivent être rigoureusement conformes aux **références scientifiques médicales actuelles** (publications originales validées et recommandations cliniques internationales en vigueur).

* Une interface homogène permettant de saisir les paramètres (champs numériques avec unités explicites ou critères à cocher/radio), d'obtenir immédiatement le résultat, son interprétation clinique, la formule utilisée et la référence bibliographique.

* Une architecture extensible permettant d'ajouter facilement d'autres lettres (A à O, X à Z) par la suite.

## 2. Utilisateurs cibles et contexte d'usage

* **Utilisateurs :** étudiants en médecine, internes, infirmiers, médecins et professionnels de santé en consultation, garde, urgence ou révision.

* **Usage :** consultation rapide sur mobile, tablette ou ordinateur, avec une lecture immédiate des résultats et des seuils d'interprétation.

* **Mention médicale obligatoire :** afficher clairement un bandeau global et une note sous chaque résultat indiquant que l'application est un outil d'aide au calcul et à la révision, qui ne remplace pas le jugement clinique ni la vérification des référentiels en vigueur.

## 3. Périmètre fonctionnel

### A. Navigation et organisation des indices

1. **Barre de recherche instantanée** : filtrer les scores et formules par nom, sigle ou mot-clé clinique (ex. : *sepsis*, *embolie*, *sédation*, *pédiatrie*, *veine*).

2. **Filtre par catégorie clinique** :

   * *Accès veineux et gestes techniques*

   * *Urgences, choc, traumatologie et réanimation*

   * *Sédation, neurologie et psychiatrie*

   * *Cardiovasculaire, thromboembolie et vasculaire*

   * *Pneumologie, ventilation et sommeil*

   * *Pédiatrie, obstétrique et périnatalité*

   * *Métabolisme, néphrologie, hépato-gastro et nutrition*

   * *Hématologie, infectiologie, rhumatologie, oncologie et divers*

3. **Vue catalogue / alphabétique** : afficher l'ensemble des indices de la section 7 avec leur description courte, leur spécialité et un badge indiquant leur type (*Calculateur numérique*, *Score à critères*, *Échelle / Classification* ou *Référentiel*).

### B. Faculté de calcul intégrée et conformité scientifique (Section 7)

Gemini Build doit **implémenter directement la logique de calcul, les critères et les grilles d'interprétation** pour tous les scores, indices et formules médicales reconnus de la section 7, en respectant les règles suivantes :

1. **Exigence de rigueur et de sources médicales actuelles :**

   * Chaque formule, barème de points, conversion d'unité et seuil décisionnel doit correspondre aux **références scientifiques médicales actuelles** (publications Princeps validées ou recommandations des sociétés savantes reconnues : ESC, ERS, ATS, SSC/SEPSIS-3, ACR/EULAR, HAS, SFAR, etc.).

   * Lorsqu'un indice possède plusieurs formules reconnues (ex. : *QT corrigé* avec Bazett, Fridericia et Framingham ; *Surface corporelle* avec Mosteller et Du Bois ; *Poids idéal théorique* avec Lorentz et Devine), proposer un sélecteur de variante ou préciser explicitement la formule de référence retenue.

   * **Traçabilité obligatoire :** chaque fiche calculateur doit afficher :
     - La **formule mathématique exacte** ou le **barème détaillé** utilisé.
     - Les **seuils d'interprétation** conformes aux recommandations actuelles.
     - La **référence bibliographique scientifique** (auteurs principaux, revue, année ou société savante).

2. **Calculateur de référence détaillé — Score A-DIVA** (*Adult Difficult Intravenous Access Score*) :

   * **5 critères** avec boutons radio (`0` ou `1` point chacun) :

     1. **Palpabilité** (*Est-il impossible de palper la veine ciblée au niveau du membre supérieur ?*) : `0 - Palpable` / `1 - Non Palpable`.

     2. **Historique d'accès intraveineux difficile** (*A-t-il été difficile d'insérer un cathéter veineux périphérique par le passé ?*) : `0 - Non` / `1 - Oui`.

     3. **Visibilité** (*Est-il impossible de visualiser la veine ciblée au niveau du membre supérieur ?*) : `0 - Visible` / `1 - Non visible`.

     4. **Indication à une chirurgie non planifiée** (*Le patient a-t-il une indication à se faire opérer en urgence ?*) : `0 - Non` / `1 - Oui`.

     5. **Diamètre de la veine ≤ 2 millimètres** (*Est-ce que la veine a un diamètre inférieur ou égal à 2 millimètres ?*) : `0 - Non` / `1 - Oui`.

   * **Score total (0 à 5)** et **interprétation** :

     * `0 ou 1` : **Risque faible**

     * `2 ou 3` : **Risque modéré**

     * `≥ 4` : **Risque élevé**

   * **Référence :** *Van Loon FHJ, Puijn LAPM, Houterman S, Bouwman ARA. Development of the A-DIVA Scale: A Clinical Predictive Scale to Identify Difficult Intravenous Access in Adult Patients Based on Clinical Observations. Medicine (Baltimore). 2016 Apr; 95(16) : e3428.*

3. **Implémentation complète des autres calculateurs numériques et scores cliniques de la section 7** :

   * **Formules numériques :** coder la formule exacte avec sélection ou affichage explicite des unités (ex. : *Shock Index*, *Pression artérielle moyenne (PAM)*, *QT corrigé (Bazett, Fridericia, Framingham)*, *Rapport PaO2/FiO2*, *Trou anionique plasmatique et urinaire*, *Formule de Winter*, *Rapport Bilirubine/Albumine*, *Ratio Protéinurie/Créatininurie*, *Poids idéal théorique (Lorentz/Devine) et ajusté (IBW/ABW)*, *Surface corporelle adulte et pédiatrique (Mosteller/Du Bois)*, *Surface brûlée (Wallace / Lund et Browder)*, *Volume courant de ventilation adulte*, *Volume à transfuser CGR*, *Rendement transfusionnel plaquettaire (RTP & CCI)*, *Volume hépatique total (Vauthey)*, *Volume gastrique (Perlas)*, *Formule de Toronto*, *VO2max théorique*, *Taille cible*, *Pourcentage de perte de poids du nourrisson*, *Surface valvulaire*, *Ruffier-Dickson*).

   * **Scores à critères et questionnaires :** coder les grilles de points interactives (cases à cocher ou boutons radio) avec somme automatique et interprétation des seuils (ex. : *qSOFA*, *SOFA*, *SRIS*, *Wells EP*, *Wells Phlébite*, *St André TVP*, *STOP-BANG*, *SMART-COP*, *ROX Index*, *Ranson*, *Rockall*, *STONE*, *TIMI SCA non ST+*, *TIMI hémorragies*, *TIMI coronarographique*, *PRECISE-DAPT*, *RIETE*, *TRiP(cast)*, *Silverman*, *Wang*, *PRAM*, *Wood*, *Westley*, *PUQE*, *SDAI*, *SCOFF*, *WAST*, *POMI*, *STESS*, *Villalta*).

   * **Échelles, classifications et référentiels :** afficher une sélection interactive par stade/niveau ou un tableau structuré lisible avec signification clinique (ex. : *Ramsay*, *RASS*, *Rudkin*, *Rankin modifiée*, *Sadoul*, *West-Haven*, *Ring et Messmer*, *Salter et Harris*, *SIDA stades OMS*, *WIfI*, *Truelove et Witts*, *Critères de Vittel*, *SEPSIS 3*, *ACR/EULAR Polyarthrite*, *ASAS / Amor / ESSG Spondylarthrite*, *WPI et SSS Fibromyalgie*, *SAFE-MARCHE-RYAN*, *Valeurs biologiques usuelles*, *Schéma dentaire*).

### C. Architecture modulaire des moteurs de calcul

* Séparer strictement **le moteur de calcul (logique pure)** de **l'interface utilisateur** :

  1. Un registre centralisé (`calculatorsData`) décrivant chaque outil (ID, titre, catégorie, type d'entrée, champs avec unités et bornes min/max, fonction `calculate(inputs)`, seuils d'interprétation, formule affichée et référence scientifique).

  2. Un composant générique de rendu de formulaire capable d'afficher automatiquement tout calculateur enregistré (champs numériques, sélecteurs d'unités, boutons radio, cases à cocher) ainsi qu'un bouton *Réinitialiser*.

  3. Validation stricte des entrées (blocage des divisions par zéro, valeurs négatives impossibles, champs vides, aucun affichage `NaN`).

## 4. Exigences techniques et design (UX / UI)

* **Stack recommandée :** application web moderne (React / TypeScript / Tailwind CSS) générée dans Gemini Build, structurée en fichiers modulaires clairs (`data/`, `calculators/`, `components/`).

* **Ergonomie :**

  * Design médical épuré, fort contraste, typographie lisible, cartes bien espacées.

  * Responsive (mobile-first pour usage au lit du patient ou en déplacement, confortable sur tablette et ordinateur).

  * Calcul en temps réel ou au clic avec retour visuel clair (badge de couleur selon le niveau de risque : faible / modéré / élevé).

  * Fonctionnement 100 % local et instantané sans dépendance réseau externe.

## 5. Livrables attendus de Gemini Build

1. Une application web complète et fonctionnelle intégrant :

   * La recherche instantanée et le filtrage par catégories cliniques.

   * **Tous les calculateurs, scores, échelles et classifications listés en section 7 implémentés de manière interactive**, basés sur les **références scientifiques médicales actuelles**.

   * Le **Score A-DIVA** conforme au détail de la section 3.B.

   * L'affichage systématique de la formule/barème utilisé, de la référence scientifique et de l'avertissement médical.

2. Un code propre, typé, commenté et modulaire permettant d'ajouter facilement d'autres lettres (A à O) dans le registre centralisé.

## 6. Prompt court prêt à coller dans Gemini Build

> « Construis l'application web décrite dans ce cahier des charges : une interface médicale claire, rapide et responsive organisée par catégories cliniques avec recherche instantanée. Implémente de manière interactive les calculs, grilles de points et interprétations de **tous les indices, scores, échelles et formules listés en section 7** (en commençant par le **Score A-DIVA** détaillé en section 3.B), en veillant à ce que **chaque formule, barème et seuil soit strictement conforme aux références scientifiques médicales actuelles**. Utilise une architecture modulaire (registre de calculateurs + moteur de formulaire générique), une validation stricte des entrées, l'affichage systématique de la formule et de la référence bibliographique pour chaque calcul, ainsi qu'un avertissement médical. »

## 7. Catalogue complet des indices à implémenter (Sections P à W + A-DIVA)

### Accès veineux et gestes techniques

* **Score A-DIVA** : prédiction de la difficulté d'accès intraveineux périphérique chez l'adulte *(5 critères, score 0–5)*.

### Urgences, choc, traumatologie et réanimation

* **Vittel (Critères)** : triage des patients traumatisés sévères.

* **Shock Index** : gravité de l'état de choc et du polytraumatisé ($\text{FC} / \text{PAS}$).

* **Sepsis (Critères SEPSIS 3)** : définition et classification des états septiques.

* **SRIS et Sepsis (Critères SEPSIS 1-2)** : classification des états de sepsis.

* **SOFA (Score)** : gravité du sepsis (défaillance d'organes).

* **qSOFA (Score)** : gravité du sepsis simplifiée (FR, PAS, Glasgow).

* **RISSC (Score)** : aggravation d'un sepsis en réanimation.

* **ROX (Index)** : échec du traitement d'une détresse respiratoire par haut débit nasal ($(\text{SpO}_2 / \text{FiO}_2) / \text{FR}$).

* **SAFE-MARCHE-RYAN (Procédure)** : prise en charge d'un blessé au combat ou sur tuerie de masse.

### Sédation, neurologie et psychiatrie

* **Ramsay (Échelle)** : niveau de sédation (1 à 6).

* **RASS (Échelle)** : niveau de sédation et d'agitation (-5 à +4).

* **Rudkin (Échelle)** : niveau de sédation (1 à 5).

* **Rankin modifiée (Échelle)** : évaluation globale du handicap (0 à 6).

* **UPDRS (Échelle)** : *Unified Parkinson Disease Rating Scale*, suivi de l'évolution du patient parkinsonien.

* **STESS (Score)** : gravité des crises convulsives (état de mal épileptique).

* **West-Haven (Classification)** : classification des encéphalopathies hépatiques (stades 0 à 4).

* **Procédures d'Hospitalisations Psychiatriques \[France\]** : cadre des soins psychiatriques sans consentement.

### Cardiovasculaire, thromboembolie et vasculaire

* **SCORE, risque cardiovasculaire** : décès par maladie cardiovasculaire à 10 ans.

* **SCORE 2, risque cardiovasculaire** : risque d'événement cardiovasculaire à 10 ans (recommandations ESC actuelles).

* **PRECISE-DAPT (Score)** : risque hémorragique sous bithérapie antiplaquettaire.

* **Pression artérielle moyenne** : calcul de la PAM ($(\text{PAS} + 2 \times \text{PAD}) / 3$).

* **QT corrigé** : calcul du QT corrigé (formules de Bazett, Fridericia, Framingham).

* **T.V. (Score)** : tachycardie à QRS large : TV ou BBG (critères de Brugada / Vereckei).

* **TIMI coronarographique (Score)** : flux de produit de contraste (grades 0 à 3).

* **TIMI hémorragies (Classification)** : risque hémorragique sur SCA non ST+.

* **TIMI SCA non ST+ (Score)** : mortalité et événements ischémiques sur SCA non ST+ (0 à 7).

* **Surface valvulaire selon diamètre et inversement** : calcul des surfaces des valves cardiaques ($S = \pi \times (D/2)^2$).

* **Wells, E.P. (Score)** : probabilité d'embolie pulmonaire.

* **Wells, Phlébite (Score)** : probabilité de thrombose veineuse profonde.

* **St André, TVP (Score)** : probabilité de phlébite proximale ou distale.

* **Villalta (Score)** : syndrome post-thrombotique.

* **RIETE (Score)** : risque hémorragique sous anticoagulant pour thrombose.

* **TRiP(cast) (Score)** : aide à l'anticoagulation pour immobilisation.

* **WIfI (Classification)** : classification des plaies chroniques ischémiques (Wound, Ischemia, foot Infection).

* **Skene (Indice)** : retard de cicatrisation d'un ulcère veineux.

### Pneumologie, ventilation et sommeil

* **Rapport PaO2/FiO2** : sévérité de l'hypoxie ($\text{PaO}_2 / \text{FiO}_2$).

* **Volume courant de ventilation (adulte)** : paramétrage respiratoire (6 à 8 mL/kg de poids idéal théorique).

* **VO2max théorique** : calcul de la $\text{VO}_2\text{max}$ en fonction du poids, de la taille, de l'âge et du sexe.

* **SMART-COP (Score)** : risque de ventilation et d'amines sur pneumopathie.

* **STOP-BANG (Score)** : dépistage du syndrome d'apnée du sommeil (0 à 8).

* **Sadoul (Échelle)** : quantification d'une dyspnée (stades 1 à 5).

* **Ruffier-Dickson (Test)** : adaptation cardiaque à l'effort.

### Pédiatrie, obstétrique et périnatalité

* **Taille cible** : estimation de la taille adulte d'un enfant selon les tailles des parents.

* **Pourcentage perte poids (nourrisson)** : variation pondérale du nourrisson ($(\text{Poids naissance} - \text{Poids actuel}) / \text{Poids naissance} \times 100$).

* **Surface corporelle (pédiatrique)** : calcul de la surface corporelle pédiatrique (Mosteller / Haycock).

* **Rapport Bilirubine/Albumine** : ictère du nouveau-né.

* **Silverman (Score)** : détresse respiratoire du nouveau-né (0 à 10).

* **Wang (Score)** : sévérité de la bronchiolite (0 à 12).

* **PRAM (Score)** : sévérité de la crise d'asthme pédiatrique (0 à 12).

* **Wood (Score)** : sévérité de la crise d'asthme.

* **Westley (Score)** : gravité de la laryngite aiguë (0 à 17).

* **Salter et Harris (Classification)** : fractures pédiatriques (types I à V).

* **PUQE (Score)** : évaluation de la sévérité des vomissements de grossesse (3 à 15).

* **Premat-SPIA, T. < 33SA (Score)** : risque d'accouchement précoce, terme < 33 SA.

* **SPIA, T. ≥ 33SA (Score)** : risque d'accouchement précoce, terme ≥ 33 SA.

### Métabolisme, néphrologie, hépato-gastro et nutrition

* **Trou anionique plasmatique** : équilibre acido-basique plasmatique ($\text{Na}^+ - (\text{Cl}^- + \text{HCO}_3^-)$).

* **Trou anionique urinaire** : exploration des acidoses métaboliques ($\text{Na}^+_u + \text{K}^+_u - \text{Cl}^-_u$).

* **Winter (Formule)** : compensation respiratoire d'une acidose métabolique ($\text{PaCO}_2 = 1,5 \times \text{HCO}_3^- + 8 \pm 2$).

* **Ratio Protéinurie/Créatininurie** : estimation de la protéinurie.

* **Poids idéal théorique** : calcul du poids idéal (Lorentz / Devine) et poids ajusté (IBW / ABW).

* **Volume hépatique total (Vauthey)** : calcul du volume du foie du patient selon la surface corporelle.

* **Volume gastrique (Perlas)** : calcul du volume gastrique à l'échographie par la formule de Perlas.

* **Ranson (Score)** : gravité d'une pancréatite aiguë (à l'admission et à 48h).

* **Truelove et Witts (Critères)** : poussée sévère dans la rectocolite hémorragique.

* **Toronto (Formule)** : évaluation des besoins énergétiques chez le patient brûlé.

* **Surface brûlée (Lund et Browder)** : calcul précis de la surface brûlée selon l'âge.

* **Surface brûlée (Wallace)** : calcul rapide de la surface brûlée (règle des 9).

* **Surface corporelle** : calcul de la surface corporelle adulte (Mosteller / Du Bois).

### Hématologie, infectiologie, rhumatologie, oncologie et divers

* **Volume à transfuser, CGR** : quantité à transfuser pour atteindre un taux d'hémoglobine cible.

* **Rendement Transfusionnel Plaquettaire (RTP & CCI)** : efficacité d'une transfusion plaquettaire.

* **PTI, Hémorragique Khellaf (Score)** : décision de traitement d'un PTI par IgG.

* **PRESEV (Score)** : prédiction du syndrome thoracique aigu sur crise vaso-occlusive.

* **UTI_D (Score)** : probabilité d'infection urinaire chez le diabétique.

* **SIDA, stades OMS** : classification SIDA sur critères cliniques (stades 1 à 4).

* **Polyarthrite rhumatoïde, ACR/EULAR (Critères)** : aide au diagnostic de la polyarthrite rhumatoïde.

* **SDAI (Score)** : activité de la polyarthrite rhumatoïde.

* **Spondylarthrite axiale, ASAS (Critères)** : définition de la spondylarthrite axiale.

* **Spondylarthrite périphérique, ASAS (Critères)** : définition de la spondylarthrite périphérique.

* **Spondylarthrite, Amor (Critères)** : aide au diagnostic de spondylarthrite.

* **Spondylarthrite, ESSG (Critères)** : aide au diagnostic de spondylarthrite.

* **WPI et SSS (Scores)** : critères diagnostiques de la fibromyalgie.

* **T.N.M. (Classifications)** : principes et classifications des tumeurs cancéreuses (UICC/AJCC).

* **Rockall (Score)** : risque de récidive d'hématémèse.

* **STONE (Score)** : probabilité de colique néphrétique sur douleur abdominale (0 à 13).

* **Ring et Messmer (Classification)** : classification de l'anaphylaxie (grades I à IV).

* **WAST (Questionnaire)** : dépistage des violences conjugales.

* **POMI (Questionnaire)** : dépistage du mésusage antalgique opioïde.

* **SCOFF (Questionnaire)** : dépistage des troubles alimentaires (0 à 5).

* **Schwab et England (Échelle)** : évaluation de la capacité fonctionnelle du patient parkinsonien (0 % à 100 %).

* **Schéma dentaire** : numérotation des dents (FDI adulte et temporaire).

* **Valeurs biologiques usuelles** : référentiel des normes biologiques courantes.