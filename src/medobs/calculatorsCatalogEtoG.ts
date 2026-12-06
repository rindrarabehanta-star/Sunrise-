import type { CalculatorDefinition, RiskLevel } from './calculatorsTypes';
import { invalidResult, isChecked, parseNum, roundNum } from './calculatorsCatalogUrgNeuroCardio';

export const CALCULATORS_E_TO_G: CalculatorDefinition[] = [
  // =========================================================================
  // E (17)
  // =========================================================================
  {
    id: 'ebs_alimentaire',
    title: 'Échelle EBS (Eating Behavior Scale — Comportement alimentaire)',
    shortTitle: 'Échelle EBS',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Évaluation de l’autonomie lors des repas chez le patient atteint de démence ou de troubles cognitifs (Tully et al., 0 à 18).',
    keywords: ['ebs', 'eating behavior scale', 'alimentation', 'repas', 'gériatrie', 'démence'],
    fields: [
      { id: 'i1', label: '1. Initier le repas de façon autonome (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
      { id: 'i2', label: '2. Maintenir l’attention durant le repas (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
      { id: 'i3', label: '3. Localiser tous les aliments présents sur le plateau (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
      { id: 'i4', label: '4. Utiliser correctement les couverts (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
      { id: 'i5', label: '5. Mâcher et déglutir sans fausse route ni rétention (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
      { id: 'i6', label: '6. Terminer le repas de manière appropriée (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
    ],
    formulaText: '6 items cotés 3 (autonome), 2 (incitation verbale), 1 (aide physique partielle) ou 0 (dépendance totale) ; score 0 à 18.',
    thresholdsText: '18 : Autonomie complète | 12–17 : Besoin d’aide/stimulation partielle | < 12 : Dépendance alimentaire sévère (risque de dénutrition).',
    referenceText: 'Tully MW et al. The Eating Behavior Scale. J Gerontol Nurs. 1997;23(7):9-15.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 6; i++) s += Math.min(3, Math.max(0, Math.round(parseNum(inputs[`i${i}`]) ?? 0)));
      const riskLevel: RiskLevel = s < 12 ? 'high' : s < 18 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${s} / 18`,
        interpretation: s === 18 ? 'Autonomie alimentaire complète' : s >= 12 ? 'Autonomie partielle (stimulation/aide requise)' : 'Dépendance alimentaire majeure (risque de dénutrition)',
        riskLevel,
        clinicalSummaryLine: `Échelle EBS (alimentation) : ${s}/18`,
      };
    },
  },
  {
    id: 'eva_adulte',
    title: 'Échelle Visuelle Analogique (EVA / EN Douleur Adulte + Paliers OMS)',
    shortTitle: 'EVA Douleur Adulte',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Auto-évaluation de l’intensité de la douleur aiguë ou chronique de 0 à 10 avec orientation thérapeutique OMS.',
    keywords: ['eva', 'en', 'douleur', 'antalgique', 'oms', 'morphine'],
    fields: [
      { id: 'eva', label: 'Intensité de la douleur (0 = aucune, 10 = maximale imaginable)', type: 'number', unit: '/ 10', min: 0, max: 10, step: 0.5, defaultValue: 4 },
    ],
    formulaText: 'Échelle numérique ou visuelle de 0 à 10 (ou 0 à 100 mm).',
    thresholdsText: '0 : Aucune | 1–3 : Douleur faible (Palier 1) | 4–6 : Douleur modérée (Palier 2) | ≥ 7 : Douleur intense/sévère (Palier 3 / morphine).',
    referenceText: 'OMS / SFETD — Évaluation et prise en charge de la douleur chez l’adulte.',
    calculate: (inputs) => {
      const v = parseNum(inputs.eva);
      if (v === null || v < 0 || v > 10) return invalidResult('Saisir une EVA entre 0 et 10.');
      const riskLevel: RiskLevel = v >= 7 ? 'high' : v >= 4 ? 'moderate' : v > 0 ? 'low' : 'normal';
      const interp =
        v >= 7
          ? 'Douleur INTENSE / SÉVÈRE (≥ 7/10) — Palier 3 OMS (titration morphinique si douleur aiguë)'
          : v >= 4
          ? 'Douleur MODÉRÉE (4–6/10) — Palier 2 OMS (tramadol, codéine, ou opioïde faible + paracétamol)'
          : v > 0
          ? 'Douleur FAIBLE (1–3/10) — Palier 1 OMS (paracétamol, AINS si absence de CI)'
          : 'Absence de douleur (0/10)';
      return {
        valid: true,
        primaryValue: `${roundNum(v, 1)} / 10`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Douleur (EVA/EN) : ${roundNum(v, 1)}/10 (${interp})`,
      };
    },
  },
  {
    id: 'eva_enfant',
    title: 'Échelle EVA / Visages FPS-R (Douleur Enfant)',
    shortTitle: 'EVA / FPS-R Enfant',
    category: 'pediatrie_obstetrique',
    type: 'scale',
    description: 'Auto-évaluation de la douleur chez l’enfant à partir de 4–5 ans via l’échelle des visages (FPS-R : 0, 2, 4, 6, 8, 10).',
    keywords: ['eva', 'fps-r', 'visages', 'douleur', 'pédiatrie', 'enfant'],
    fields: [
      {
        id: 'visage',
        label: 'Visage choisi par l’enfant (Faces Pain Scale — Revised)',
        type: 'radio',
        defaultValue: '2',
        options: [
          { value: '0', label: '0 — Visage serein (aucune douleur)' },
          { value: '2', label: '2 — Légèrement gêné (douleur faible)' },
          { value: '4', label: '4 — Maussade (douleur modérée)' },
          { value: '6', label: '6 — Froncement des sourcils (douleur importante)' },
          { value: '8', label: '8 — Grimace marquée (douleur très intense)' },
          { value: '10', label: '10 — Pleurs / souffrance maximale' },
        ],
      },
    ],
    formulaText: '6 visages cotés 0, 2, 4, 6, 8, 10 (Hicks et al. 2001).',
    thresholdsText: '0–2 : Faible | 4–6 : Modérée | 8–10 : Sévère.',
    referenceText: 'Hicks CL et al. The Faces Pain Scale-Revised: toward a common metric in pediatric pain measurement. Pain. 2001.',
    calculate: (inputs) => {
      const s = Number(inputs.visage || 0);
      const riskLevel: RiskLevel = s >= 8 ? 'high' : s >= 4 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: s >= 8 ? 'Douleur SÉVÈRE (8–10/10)' : s >= 4 ? 'Douleur MODÉRÉE (4–6/10)' : 'Douleur faible ou absente (0–2/10)',
        riskLevel,
        clinicalSummaryLine: `Douleur pédiatrique (FPS-R) : ${s}/10`,
      };
    },
  },
  {
    id: 'ecog_zubrod',
    title: 'Échelle ECOG / OMS / Zubrod (Indice de Performance Status — IPS)',
    shortTitle: 'ECOG / OMS (IPS)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'scale',
    description: 'Échelle standardisée de l’état général et de l’autonomie physique (0 à 5) utilisée en oncologie et médecine interne.',
    keywords: ['ecog', 'oms', 'zubrod', 'ips', 'performance status', 'oncologie', 'état général'],
    fields: [
      {
        id: 'grade',
        label: 'Niveau d’activité et d’autonomie',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: 'OMS 0 — Pleinement actif, capable de toutes les activités sans restriction' },
          { value: '1', label: 'OMS 1 — Limité pour efforts intenses, ambulatoire, capable d’activités légères/sédentaires' },
          { value: '2', label: 'OMS 2 — Ambulatoire, autonome pour soins personnels, incapable de travailler, levé > 50 % du temps' },
          { value: '3', label: 'OMS 3 — Autonomie limitée, alité ou au fauteuil > 50 % du temps de veille' },
          { value: '4', label: 'OMS 4 — Totalement dépendant, confiné au lit ou au fauteuil en permanence' },
          { value: '5', label: 'OMS 5 — Décédé' },
        ],
      },
    ],
    formulaText: 'Score de 0 (normal) à 5 (décès).',
    thresholdsText: 'OMS 0–1 : éligibilité usuelle aux chimiothérapies intensives | OMS ≥ 2 : fragilité / adaptation | OMS 3–4 : soins de support prioritaires.',
    referenceText: 'Oken MM et al. Toxicity and response criteria of the Eastern Cooperative Oncology Group (ECOG). Am J Clin Oncol. 1982.',
    calculate: (inputs) => {
      const g = Number(inputs.grade || 0);
      const riskLevel: RiskLevel = g >= 3 ? 'high' : g === 2 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `OMS ${g}`,
        interpretation: `Indice de Performance Status ECOG/OMS = ${g} (≈ Karnofsky ${g === 0 ? '90–100' : g === 1 ? '70–80' : g === 2 ? '50–60' : g === 3 ? '30–40' : g === 4 ? '10–20' : '0'} %)`,
        riskLevel,
        clinicalSummaryLine: `Statut de performance (ECOG/OMS) : PS ${g}`,
      };
    },
  },
  {
    id: 'ecpa',
    title: 'Échelle ECPA (Douleur de la personne âgée non communicante)',
    shortTitle: 'ECPA',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Échelle comportementale d’évaluation de la douleur en deux temps : avant les soins (4 items) et pendant les soins (4 items), score 0 à 32.',
    keywords: ['ecpa', 'douleur', 'soins', 'gériatrie', 'personne âgée'],
    fields: [
      { id: 'avant1', label: 'Avant soins — 1. Expression du visage (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'avant2', label: 'Avant soins — 2. Position spontanée au repos (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'avant3', label: 'Avant soins — 3. Mouvements du patient (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'avant4', label: 'Avant soins — 4. Relation à autrui (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'pendant5', label: 'Pendant soins — 5. Anticipation anxieuse aux soins (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'pendant6', label: 'Pendant soins — 6. Réactions pendant la mobilisation (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'pendant7', label: 'Pendant soins — 7. Réactions lors des soins des zones douloureuses (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'pendant8', label: 'Pendant soins — 8. Plaintes exprimées pendant les soins (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
    ],
    formulaText: '8 items cotés 0 à 4 (score total 0 à 32).',
    thresholdsText: '0 : Aucune douleur | 1–6 : Douleur légère | ≥ 7–15 : Douleur modérée | > 15 : Douleur intense.',
    referenceText: 'Morello R et al. ECPA, une échelle comportementale de la douleur pour personnes âgées non communicantes. 1998.',
    calculate: (inputs) => {
      const keys = ['avant1', 'avant2', 'avant3', 'avant4', 'pendant5', 'pendant6', 'pendant7', 'pendant8'];
      let s = 0;
      keys.forEach((k) => {
        s += Math.min(4, Math.max(0, Math.round(parseNum(inputs[k]) ?? 0)));
      });
      const riskLevel: RiskLevel = s > 15 ? 'high' : s >= 7 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 32`,
        interpretation: s > 15 ? 'Douleur INTENSE (> 15)' : s >= 7 ? 'Douleur MODÉRÉE (7–15)' : s > 0 ? 'Douleur légère (1–6)' : 'Absence de douleur',
        riskLevel,
        clinicalSummaryLine: `Échelle ECPA : ${s}/32`,
      };
    },
  },
  {
    id: 'edimbourg_epds',
    title: 'Échelle d’Édimbourg (EPDS — Dépression postnatale / du post-partum)',
    shortTitle: 'Édimbourg (EPDS)',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Auto-questionnaire en 10 items dépistant la dépression périnatale et du post-partum (Cox et al. 1987, score 0–30).',
    keywords: ['epds', 'édimbourg', 'post-partum', 'dépression', 'grossesse', 'obstétrique', 'psychiatrie'],
    fields: [
      { id: 'q1', label: '1. Capable de rire et voir le bon côté des choses (0 = autant qu’avant → 3 = plus du tout)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q2', label: '2. Envisager l’avenir avec plaisir (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q3', label: '3. Se faire des reproches inutiles quand les choses vont mal (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q4', label: '4. Anxiété ou inquiétude sans raison valable (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q5', label: '5. Sentiments de peur ou de panique sans raison (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q6', label: '6. Sensation d’être débordée par les événements (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q7', label: '7. Malheureuse au point d’avoir des difficultés à dormir (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q8', label: '8. Sensation de tristesse ou d’être peu heureuse (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q9', label: '9. Malheureuse au point d’en pleurer (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q10', label: '10. Idées de se faire du mal (0 = jamais, 1 = très rarement, 2 = parfois, 3 = oui assez souvent)', type: 'number', min: 0, max: 3, defaultValue: 0 },
    ],
    formulaText: '10 items cotés 0 à 3 (score 0 à 30). Tout score > 0 à l’item 10 impose une évaluation immédiate du risque suicidaire.',
    thresholdsText: '< 10 : Faible risque | 10–12 : Risque modéré (réévaluation à 2 sem) | ≥ 13 : Dépression du post-partum très probable.',
    referenceText: 'Cox JL et al. Detection of postnatal depression: development of the 10-item Edinburgh Postnatal Depression Scale. Br J Psychiatry. 1987.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 10; i++) s += Math.min(3, Math.max(0, Math.round(parseNum(inputs[`q${i}`]) ?? 0)));
      const q10 = Math.round(parseNum(inputs.q10) ?? 0);
      const riskLevel: RiskLevel = q10 >= 1 || s >= 13 ? 'high' : s >= 10 ? 'moderate' : 'low';
      const interp =
        q10 >= 1
          ? `ALERTE item 10 (${q10}/3 : idées auto-agressives) — Évaluation psychiatrique urgente quel que soit le score (${s}/30)`
          : s >= 13
          ? 'Score ≥ 13 — Dépression périnatale très probable (prise en charge spécialisée)'
          : s >= 10
          ? 'Score 10–12 — Vulnérabilité dépressive (réévaluation rapprochée recommandée)'
          : 'Score < 10 — Dépistage négatif';
      return {
        valid: true,
        primaryValue: `${s} / 30`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score EPDS (Édimbourg) : ${s}/30 (${interp})`,
      };
    },
  },
  {
    id: 'edss',
    title: 'Échelle EDSS de Kurtzke (Handicap dans la Sclérose en Plaques)',
    shortTitle: 'EDSS (SEP)',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Échelle de référence quantifiant le handicap neurologique dans la sclérose en plaques de 0 (normal) à 10 (décès dû à la SEP).',
    keywords: ['edss', 'kurtzke', 'sep', 'sclérose en plaques', 'neurologie', 'marche'],
    fields: [
      {
        id: 'score',
        label: 'Palier EDSS (périmètre de marche & systèmes fonctionnels)',
        type: 'select',
        defaultValue: '2.0',
        options: [
          { value: '0.0', label: '0,0 — Examen neurologique strictement normal' },
          { value: '1.0', label: '1,0 — Pas de handicap, anomalies minimes d’un système fonctionnel (SF)' },
          { value: '1.5', label: '1,5 — Pas de handicap, anomalies minimes de > 1 SF' },
          { value: '2.0', label: '2,0 — Handicap minime dans un SF' },
          { value: '3.0', label: '3,0 — Handicap modéré dans un SF (ou léger dans 3–4 SF), marche illimitée' },
          { value: '4.0', label: '4,0 — Autonome, marche sans aide ≥ 500 m sans repos' },
          { value: '4.5', label: '4,5 — Autonome, marche sans aide ~300 m' },
          { value: '5.0', label: '5,0 — Marche sans aide ~200 m (handicap limitant la vie quotidienne)' },
          { value: '5.5', label: '5,5 — Marche sans aide ~100 m' },
          { value: '6.0', label: '6,0 — Aide unilatérale constante (canne/béquille) pour 100 m' },
          { value: '6.5', label: '6,5 — Aide bilatérale constante pour 20 m sans repos' },
          { value: '7.0', label: '7,0 — Confiné au fauteuil roulant (< 5 m avec aide), transferts autonomes' },
          { value: '7.5', label: '7,5 — Fauteuil roulant, aide nécessaire pour les transferts' },
          { value: '8.0', label: '8,0 — Alité/fauteuil la majeure partie du temps, usage effectif des membres sup.' },
          { value: '8.5', label: '8,5 — Alité presque en permanence, usage partiel des membres sup.' },
          { value: '9.0', label: '9,0 — Alité totalement dépendant, communique et mange encore' },
          { value: '9.5', label: '9,5 — Totalement impotent, dysphagie/dysarthrie sévère' },
          { value: '10.0', label: '10,0 — Décès lié à la SEP' },
        ],
      },
    ],
    formulaText: 'Échelle ordinale par paliers de 0,5 de 0 à 10 basée sur les 7 systèmes fonctionnels + périmètre de marche.',
    thresholdsText: '≤ 3,5 : Handicap léger | 4,0–5,5 : Limitation progressive du périmètre de marche | ≥ 6,0 : Aide à la marche | ≥ 7,0 : Fauteuil.',
    referenceText: 'Kurtzke JF. Rating neurologic impairment in multiple sclerosis: an expanded disability status scale (EDSS). Neurology. 1983.',
    calculate: (inputs) => {
      const val = parseNum(inputs.score) ?? 0;
      const riskLevel: RiskLevel = val >= 6 ? 'high' : val >= 4 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `EDSS ${roundNum(val, 1)}`,
        interpretation: val >= 7 ? 'Perte de la marche (fauteuil/alitement)' : val >= 6 ? 'Nécessité d’une aide technique à la marche' : val >= 4 ? 'Réduction du périmètre de marche' : 'Marche préservée (≥ 500 m)',
        riskLevel,
        clinicalSummaryLine: `Score EDSS (Kurtzke) : ${roundNum(val, 1)}`,
      };
    },
  },
  {
    id: 'ehra',
    title: 'Score EHRA modifié (Retentissement symptomatique de la Fibrillation Atriale)',
    shortTitle: 'EHRA modifié',
    category: 'cardio_vasculaire',
    type: 'scale',
    description: 'Classification symptomatique de la fibrillation atriale guidant la stratégie de contrôle du rythme vs fréquence.',
    keywords: ['ehra', 'fibrillation atriale', 'fa', 'symptômes', 'cardiologie'],
    fields: [
      {
        id: 'classe',
        label: 'Retentissement des symptômes liés à la FA',
        type: 'radio',
        defaultValue: '2a',
        options: [
          { value: '1', label: 'EHRA 1 — Aucun symptôme' },
          { value: '2a', label: 'EHRA 2a — Symptômes légers : activité quotidienne normale, patient non gêné' },
          { value: '2b', label: 'EHRA 2b — Symptômes modérés : activité normale conservée mais patient gêné' },
          { value: '3', label: 'EHRA 3 — Symptômes sévères : activité quotidienne normale affectée' },
          { value: '4', label: 'EHRA 4 — Symptômes invalidants : interruption de l’activité quotidienne normale' },
        ],
      },
    ],
    formulaText: 'Classes 1, 2a, 2b, 3 et 4 (Wynn et al. 2014 / ESC).',
    thresholdsText: 'EHRA ≥ 2b : symptomatologie gênante justifiant contrôle du rythme (antiarythmique / ablation) ou réévaluation du contrôle de fréquence.',
    referenceText: 'Wynn GJ et al. The European Heart Rhythm Association symptom classification for atrial fibrillation (modified EHRA). Europace. 2014.',
    calculate: (inputs) => {
      const c = String(inputs.classe || '2a');
      const riskLevel: RiskLevel = c === '3' || c === '4' ? 'high' : c === '2b' ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `EHRA ${c}`,
        interpretation: c === '2b' || c === '3' || c === '4' ? 'FA symptomatique gênante (≥ 2b) — Envisager stratégie de contrôle du rythme' : 'FA asymptomatique ou non invalidante',
        riskLevel,
        clinicalSummaryLine: `Score EHRA modifié : ${c}`,
      };
    },
  },
  {
    id: 'eisinger',
    title: 'Score d’Eisinger (Indication de consultation d’oncogénétique Sein / Ovaire)',
    shortTitle: 'Score Eisinger',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Score familial permettant de poser l’indication d’une consultation d’oncogénétique (BRCA1/BRCA2) devant des antécédents de cancer du sein ou de l’ovaire.',
    keywords: ['eisinger', 'brca', 'oncogénétique', 'cancer sein', 'cancer ovaire', 'héréditaire'],
    fields: [
      { id: 'nb_brca', label: 'Mutation BRCA1/2 connue dans la famille (indication directe d’emblée)', type: 'checkbox', defaultValue: false },
      { id: 'n_ovaire', label: 'Nombre de cancers de l’ovaire dans la même branche parentale (+5 pts chacun)', type: 'number', min: 0, max: 10, defaultValue: 0 },
      { id: 'n_sein_30', label: 'Cancers du sein diagnostiqués < 30 ans (+4 pts chacun)', type: 'number', min: 0, max: 10, defaultValue: 0 },
      { id: 'n_sein_30_39', label: 'Cancers du sein entre 30 et 39 ans (+3 pts chacun)', type: 'number', min: 0, max: 10, defaultValue: 0 },
      { id: 'n_sein_40_49', label: 'Cancers du sein entre 40 et 49 ans (+2 pts chacun)', type: 'number', min: 0, max: 10, defaultValue: 1 },
      { id: 'n_sein_50_70', label: 'Cancers du sein entre 50 et 70 ans (+1 pt chacun)', type: 'number', min: 0, max: 10, defaultValue: 1 },
      { id: 'n_sein_homme', label: 'Cancers du sein chez l’homme (+4 pts chacun)', type: 'number', min: 0, max: 5, defaultValue: 0 },
    ],
    formulaText: 'Score calculé sur une même branche parentale : Ovaire (+5), Sein homme (+4), Sein <30 ans (+4), 30–39 (+3), 40–49 (+2), 50–70 (+1).',
    thresholdsText: '≤ 2 : Risque non majoré | 3–4 : Utilité possible | ≥ 5 : Indication formelle de consultation d’oncogénétique (INCa / HAS).',
    referenceText: 'Eisinger F et al. Identification and management of hereditary predisposition to cancer of the breast and ovary. Bull Cancer. 2004.',
    calculate: (inputs) => {
      if (isChecked(inputs.nb_brca)) {
        return {
          valid: true,
          primaryValue: 'Indication directe',
          interpretation: 'Mutation familiale BRCA identifiée — Consultation d’oncogénétique formellement indiquée',
          riskLevel: 'high',
          clinicalSummaryLine: 'Score d’Eisinger : indication directe (mutation familiale connue)',
        };
      }
      const s =
        5 * (parseNum(inputs.n_ovaire) ?? 0) +
        4 * (parseNum(inputs.n_sein_30) ?? 0) +
        3 * (parseNum(inputs.n_sein_30_39) ?? 0) +
        2 * (parseNum(inputs.n_sein_40_49) ?? 0) +
        1 * (parseNum(inputs.n_sein_50_70) ?? 0) +
        4 * (parseNum(inputs.n_sein_homme) ?? 0);
      const riskLevel: RiskLevel = s >= 5 ? 'high' : s >= 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: s >= 5 ? 'Score ≥ 5 — Consultation d’oncogénétique RECOMMANDÉE' : s >= 3 ? 'Score 3–4 — Utilité médicale possible (à discuter selon arbre)' : 'Score ≤ 2 — Pas d’indication d’oncogénétique',
        riskLevel,
        clinicalSummaryLine: `Score d’Eisinger : ${s} pts (${s >= 5 ? 'consultation oncogénétique recommandée' : s >= 3 ? 'à discuter' : 'non indiqué'})`,
      };
    },
  },
  {
    id: 'elift',
    title: 'Score eLIFT (Easy Liver Fibrosis Test — Dépistage fibrose hépatique)',
    shortTitle: 'Score eLIFT',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Test biologique simple de dépistage de fibrose hépatique avancée en soins primaires (Boursier et al. 2017).',
    keywords: ['elift', 'fibrose hépatique', 'foie', 'cirrhose', 'nash', 'masld', 'asat', 'ggt'],
    fields: [
      { id: 'age', label: 'Âge (≥ 40 ans : +3 pts)', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 50, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe (Homme : +1 pt)', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (+1)' }, { value: 'F', label: 'Femme (0)' }], patientPrefillKey: 'sexe' },
      { id: 'ggt', label: 'Gamma-GT (< 50 : 0 | 50–89 : +1 | ≥ 90 : +2)', type: 'number', unit: 'UI/L', min: 5, max: 3000, defaultValue: 45 },
      { id: 'asat', label: 'ASAT (< 35 : 0 | 35–69 : +2 | ≥ 70 : +4)', type: 'number', unit: 'UI/L', min: 5, max: 3000, defaultValue: 32 },
      { id: 'plaq', label: 'Plaquettes (≥ 250 : 0 | 170–249 : +1 | < 170 : +4)', type: 'number', unit: 'G/L', min: 10, max: 1000, defaultValue: 220 },
      { id: 'tp', label: 'TP (≥ 97 % : 0 | 84–96 % : +2 | < 84 % : +4)', type: 'number', unit: '%', min: 10, max: 120, defaultValue: 95 },
    ],
    formulaText: 'Score = Âge (0 ou 3) + Sexe (0 ou 1) + GGT (0–2) + ASAT (0, 2 ou 4) + Plaquettes (0, 1 ou 4) + TP (0, 2 ou 4) ; total 0 à 18.',
    thresholdsText: '< 8 : Fibrose avancée peu probable | ≥ 8 : Risque de fibrose hépatique significative → réaliser FibroScan / FibroMètre / ELF.',
    referenceText: 'Boursier J et al. The eLIFT for easy screening of advanced liver fibrosis in primary care. Gastroenterology. 2017.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 50;
      const ggt = parseNum(inputs.ggt) ?? 45;
      const asat = parseNum(inputs.asat) ?? 32;
      const plaq = parseNum(inputs.plaq) ?? 220;
      const tp = parseNum(inputs.tp) ?? 95;
      let s = 0;
      if (age >= 40) s += 3;
      if (inputs.sexe !== 'F') s += 1;
      if (ggt >= 90) s += 2;
      else if (ggt >= 50) s += 1;
      if (asat >= 70) s += 4;
      else if (asat >= 35) s += 2;
      if (plaq < 170) s += 4;
      else if (plaq < 250) s += 1;
      if (tp < 84) s += 4;
      else if (tp < 97) s += 2;
      const riskLevel: RiskLevel = s >= 8 ? 'high' : s >= 5 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 18`,
        interpretation: s >= 8 ? 'eLIFT ≥ 8 — Suspicion de fibrose hépatique avancée (élastométrie / test spécialisé recommandé)' : 'eLIFT < 8 — Fibrose hépatique significative peu probable',
        riskLevel,
        clinicalSummaryLine: `Score eLIFT : ${s}/18 (${s >= 8 ? 'fibrose à explorer' : 'faible risque'})`,
      };
    },
  },
  {
    id: 'smith_st_3var',
    title: 'Élévation ST par Smith — Équation à 3 variables (STEMI vs Repolarisation précoce)',
    shortTitle: 'Smith ST (3 var.)',
    category: 'cardio_vasculaire',
    type: 'numeric',
    description: 'Équation de Smith permettant de différencier un sus-décalage bénin (repolarisation précoce) d’une occlusion coronaire antérieure aiguë (STEMI V2–V4).',
    keywords: ['smith', 'stemi', 'ecg', 'repolarisation précoce', 'sus-décalage st', 'v3', 'qtc'],
    fields: [
      { id: 'ste60_v3', label: 'Sus-décalage ST à J+60 ms en V3 (mm)', type: 'number', unit: 'mm', min: 0, max: 15, step: 0.5, defaultValue: 2 },
      { id: 'qtc_b', label: 'Intervalle QTc (Bazett)', type: 'number', unit: 'ms', min: 300, max: 600, defaultValue: 410 },
      { id: 'r_v4', label: 'Amplitude de l’onde R en V4 (mm)', type: 'number', unit: 'mm', min: 0, max: 35, step: 0.5, defaultValue: 12 },
    ],
    formulaText: 'Score = (1,196 × STE60_V3) + (0,059 × QTc) − (0,326 × R_V4).',
    thresholdsText: '> 23,4 : Occlusion coronaire aiguë antérieure (IVA / STEMI) très probable | ≤ 23,4 : En faveur d’une repolarisation précoce bénigne.',
    referenceText: 'Smith SW et al. Electrocardiographic differentiation of early repolarization from subtle anterior ST-segment elevation myocardial infarction. Ann Emerg Med. 2012.',
    calculate: (inputs) => {
      const st = parseNum(inputs.ste60_v3);
      const qtc = parseNum(inputs.qtc_b);
      const rv4 = parseNum(inputs.r_v4);
      if (st === null || !qtc || rv4 === null) return invalidResult('Renseigner STE60 V3, QTc et R V4.');
      const val = 1.196 * st + 0.059 * qtc - 0.326 * rv4;
      const riskLevel: RiskLevel = val > 23.4 ? 'high' : 'normal';
      return {
        valid: true,
        primaryValue: roundNum(val, 2),
        interpretation: val > 23.4 ? 'Score > 23,4 — Occlusion coronaire IVA (STEMI antérieur) très probable !' : 'Score ≤ 23,4 — Compatible avec repolarisation précoce (si pas d’onde Q/anomalie miroir)',
        riskLevel,
        clinicalSummaryLine: `Équation de Smith (3 var.) : ${roundNum(val, 2)} (${val > 23.4 ? '> 23,4 : STEMI antérieur probable' : '≤ 23,4'})`,
      };
    },
  },
  {
    id: 'smith_st_4var',
    title: 'Élévation ST par Smith — Équation à 4 variables',
    shortTitle: 'Smith ST (4 var.)',
    category: 'cardio_vasculaire',
    type: 'numeric',
    description: 'Version améliorée à 4 variables (incluant l’amplitude totale du QRS en V2) pour distinguer STEMI antérieur subtil vs repolarisation précoce.',
    keywords: ['smith', '4 variables', 'ecg', 'stemi', 'qrs v2', 'iva'],
    fields: [
      { id: 'ste60_v3', label: 'Sus-décalage ST à J+60 ms en V3 (mm)', type: 'number', unit: 'mm', min: 0, max: 15, step: 0.5, defaultValue: 2 },
      { id: 'qtc_b', label: 'Intervalle QTc (Bazett)', type: 'number', unit: 'ms', min: 300, max: 600, defaultValue: 410 },
      { id: 'r_v4', label: 'Amplitude de l’onde R en V4 (mm)', type: 'number', unit: 'mm', min: 0, max: 35, step: 0.5, defaultValue: 12 },
      { id: 'qrs_v2', label: 'Amplitude totale du QRS en V2 (R + S, mm)', type: 'number', unit: 'mm', min: 1, max: 50, step: 0.5, defaultValue: 18 },
    ],
    formulaText: 'Score = (1,062 × STE60_V3) + (0,052 × QTc) − (0,151 × QRS_V2) − (0,268 × R_V4).',
    thresholdsText: '> 18,2 : Occlusion coronaire IVA (STEMI antérieur) très probable | ≤ 18,2 : Repolarisation précoce probable.',
    referenceText: 'Driver BE et al. A new 4-variable formula to differentiate normal variant ST segment elevation in V2-V4 from subtle LAD occlusion. Am J Emerg Med. 2017.',
    calculate: (inputs) => {
      const st = parseNum(inputs.ste60_v3);
      const qtc = parseNum(inputs.qtc_b);
      const rv4 = parseNum(inputs.r_v4);
      const qrsv2 = parseNum(inputs.qrs_v2);
      if (st === null || !qtc || rv4 === null || !qrsv2) return invalidResult('Renseigner les 4 mesures ECG.');
      const val = 1.062 * st + 0.052 * qtc - 0.151 * qrsv2 - 0.268 * rv4;
      const riskLevel: RiskLevel = val > 18.2 ? 'high' : 'normal';
      return {
        valid: true,
        primaryValue: roundNum(val, 2),
        interpretation: val > 18.2 ? 'Score > 18,2 — Occlusion coronaire IVA (STEMI antérieur) très probable !' : 'Score ≤ 18,2 — En faveur d’une repolarisation précoce bénigne',
        riskLevel,
        clinicalSummaryLine: `Équation de Smith (4 var.) : ${roundNum(val, 2)} (${val > 18.2 ? '> 18,2 : STEMI probable' : '≤ 18,2'})`,
      };
    },
  },
  {
    id: 'envenimation_viperine',
    title: 'Grades d’envenimation vipérine (Audebert — Vipères d’Europe)',
    shortTitle: 'Envenimation vipérine',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Gradation clinique et biologique de l’envenimation par morsure de vipère guidant l’indication d’immunothérapie antivenimeuse (Viperfav).',
    keywords: ['vipère', 'envenimation', 'morsure', 'serpent', 'audebert', 'viperfav'],
    fields: [
      {
        id: 'grade',
        label: 'Tableau clinique et biologique',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '0', label: 'Grade 0 — Morsure blanche (traces de crochets, absence d’œdème local ni symptôme)' },
          { value: '1', label: 'Grade 1 — Envenimation minime : œdème local limité autour de la morsure, pas de signes généraux' },
          { value: '2', label: 'Grade 2 — Envenimation modérée : œdème régional étendu au membre et/ou signes généraux modérés (vomissements, hypotension transitoire, leucocytose/thrombopénie modérée)' },
          { value: '3', label: 'Grade 3 — Envenimation sévère : œdème extensif atteignant le tronc et/ou choc, troubles de l’hémostase, IRA, détresse vitale' },
        ],
      },
    ],
    formulaText: 'Classification clinique et biologique d’Audebert et Boels (Grades 0 à 3).',
    thresholdsText: 'Grade 0–1 : Surveillance 4–6 h, soins locaux, pas d’antivenin | Grades 2 et 3 : Hospitalisation + immunothérapie antivenimeuse IV précoce.',
    referenceText: 'Audebert F et al. Envenoming by vipers in France. Hum Exp Toxicol. 1992 ; Boels D et al. SFMU.',
    calculate: (inputs) => {
      const g = String(inputs.grade || '1');
      const riskLevel: RiskLevel = g === '3' ? 'high' : g === '2' ? 'moderate' : 'low';
      const interp =
        g === '3'
          ? 'Grade 3 — Envenimation SÉVÈRE : réanimation + antivenin IV en urgence'
          : g === '2'
          ? 'Grade 2 — Envenimation MODÉRÉE : hospitalisation + immunothérapie IV indiquée'
          : g === '1'
          ? 'Grade 1 — Envenimation minime : antalgie, surveillance d’extension pendant 6–12 h'
          : 'Grade 0 — Morsure blanche : désinfection, vérification tétanos, surveillance 4 h';
      return {
        valid: true,
        primaryValue: `Grade ${g}`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Envenimation vipérine (Audebert) : Grade ${g}`,
      };
    },
  },
  {
    id: 'epices',
    title: 'Score EPICES (Évaluation de la Précarité et des Inégalités de Santé)',
    shortTitle: 'Score EPICES',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Score socio-économique individuel de précarité en 11 questions pondérées (Sass et al. 2006).',
    keywords: ['epices', 'précarité', 'social', 'inégalités', 'pass'],
    fields: [
      { id: 'q1', label: '1. Rencontrez-vous parfois un travailleur social ? (+10,06)', type: 'checkbox', defaultValue: false },
      { id: 'q2', label: '2. Bénéficiez-vous d’une assurance maladie complémentaire ? (cochée = OUI : −11,83)', type: 'checkbox', defaultValue: true },
      { id: 'q3', label: '3. Vivez-vous en couple ? (cochée = OUI : −8,28)', type: 'checkbox', defaultValue: true },
      { id: 'q4', label: '4. Êtes-vous propriétaire de votre logement ? (cochée = OUI : −8,28)', type: 'checkbox', defaultValue: false },
      { id: 'q5', label: '5. Y a-t-il des périodes dans le mois où vous rencontrez de réelles difficultés financières pour vos besoins ? (cochée = OUI : +14,80)', type: 'checkbox', defaultValue: false },
      { id: 'q6', label: '6. Avez-vous fait du sport au cours des 12 derniers mois ? (cochée = OUI : −6,51)', type: 'checkbox', defaultValue: false },
      { id: 'q7', label: '7. Êtes-vous allé au spectacle au cours des 12 derniers mois ? (cochée = OUI : −7,10)', type: 'checkbox', defaultValue: false },
      { id: 'q8', label: '8. Êtes-vous parti en vacances au cours des 12 derniers mois ? (cochée = OUI : −7,10)', type: 'checkbox', defaultValue: false },
      { id: 'q9', label: '9. Au cours des 6 derniers mois, contacts avec famille hors parents/enfants ? (cochée = OUI : −9,47)', type: 'checkbox', defaultValue: true },
      { id: 'q10', label: '10. Entourage sur qui compter pour hébergement en cas de besoin ? (cochée = OUI : −9,47)', type: 'checkbox', defaultValue: true },
      { id: 'q11', label: '11. Entourage sur qui compter pour aide matérielle ? (cochée = OUI : −7,10)', type: 'checkbox', defaultValue: true },
    ],
    formulaText: 'Constante 75,14 + somme algébrique des 11 coefficients (de 0 à 100).',
    thresholdsText: '< 30,17 : Pas de précarité | ≥ 30,17 : Situation de précarité socio-économique (orienter vers assistante sociale / PASS).',
    referenceText: 'Sass C et al. Le score Epices : un score individuel de précarité. BEH. 2006;14:93-96.',
    calculate: (inputs) => {
      let s = 75.14;
      if (isChecked(inputs.q1)) s += 10.06;
      if (isChecked(inputs.q2)) s -= 11.83;
      if (isChecked(inputs.q3)) s -= 8.28;
      if (isChecked(inputs.q4)) s -= 8.28;
      if (isChecked(inputs.q5)) s += 14.8;
      if (isChecked(inputs.q6)) s -= 6.51;
      if (isChecked(inputs.q7)) s -= 7.1;
      if (isChecked(inputs.q8)) s -= 7.1;
      if (isChecked(inputs.q9)) s -= 9.47;
      if (isChecked(inputs.q10)) s -= 9.47;
      if (isChecked(inputs.q11)) s -= 7.1;
      const clamped = Math.max(0, Math.min(100, s));
      const riskLevel: RiskLevel = clamped >= 30.17 ? 'high' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(clamped, 2)} / 100`,
        interpretation: clamped >= 30.17 ? 'Score ≥ 30,17 — Précarité socio-économique avérée (accompagnement social indiqué)' : 'Score < 30,17 — Pas de précarité détectée',
        riskLevel,
        clinicalSummaryLine: `Score EPICES : ${roundNum(clamped, 1)}/100 (${clamped >= 30.17 ? 'précarité' : 'non précaire'})`,
      };
    },
  },
  {
    id: 'epworth',
    title: 'Échelle de somnolence d’Epworth (ESS)',
    shortTitle: 'Epworth',
    category: 'pneumo_sommeil',
    type: 'criteria',
    description: 'Auto-questionnaire mesurant la somnolence diurne excessive dans 8 situations de la vie quotidienne (Johns 1991, 0–24).',
    keywords: ['epworth', 'somnolence', 'apnée du sommeil', 'saos', 'fatigue'],
    fields: [
      { id: 'q1', label: '1. Assis en train de lire (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q2', label: '2. En train de regarder la télévision (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q3', label: '3. Assis inactif dans un lieu public (cinéma, réunion) (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q4', label: '4. Comme passager en voiture pendant 1 heure sans arrêt (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q5', label: '5. Allongé pour se reposer l’après-midi (0–3)', type: 'number', min: 0, max: 3, defaultValue: 2 },
      { id: 'q6', label: '6. Assis en train de parler à quelqu’un (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q7', label: '7. Assis tranquillement après un repas sans alcool (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q8', label: '8. Au volant, immobilisé quelques minutes dans un embouteillage (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
    ],
    formulaText: '8 situations cotées 0 (jamais) à 3 (forte chance de s’endormir) ; score 0 à 24.',
    thresholdsText: '0–10 : Normal | 11–14 : Somnolence diurne modérée | 15–24 : Somnolence diurne sévère (bilan SAOS / polysomnographie).',
    referenceText: 'Johns MW. A new method for measuring daytime sleepiness: the Epworth sleepiness scale. Sleep. 1991;14(6):540-545.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 8; i++) s += Math.min(3, Math.max(0, Math.round(parseNum(inputs[`q${i}`]) ?? 0)));
      const riskLevel: RiskLevel = s >= 15 ? 'high' : s >= 11 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${s} / 24`,
        interpretation: s >= 15 ? 'Somnolence diurne SÉVÈRE (≥ 15)' : s >= 11 ? 'Somnolence diurne modérée (11–14)' : 'Score normal (≤ 10)',
        riskLevel,
        clinicalSummaryLine: `Échelle d’Epworth : ${s}/24`,
      };
    },
  },
  {
    id: 'euroscore_logistique',
    title: 'EuroSCORE Logistique (Mortalité prédictive en chirurgie cardiaque)',
    shortTitle: 'EuroSCORE Log.',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Estimation du risque de mortalité péri-opératoire en chirurgie cardiaque adulte selon le modèle logistique EuroSCORE (Roques et al. 2003).',
    keywords: ['euroscore', 'chirurgie cardiaque', 'tavi', 'valve', 'pontage', 'mortalité'],
    fields: [
      { id: 'age', label: 'Âge (+0,0666354 × max(0, Âge − 59))', type: 'number', unit: 'ans', min: 18, max: 105, defaultValue: 68, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe féminin (+0,3304)', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'bpco', label: 'Bronchopneumopathie chronique (+0,4931)', type: 'checkbox', defaultValue: false },
      { id: 'arterio', label: 'Artériopathie extracardiaque (+0,6559)', type: 'checkbox', defaultValue: false },
      { id: 'neuro', label: 'Dysfonction neurologique (+0,8416)', type: 'checkbox', defaultValue: false },
      { id: 'redo', label: 'Chirurgie cardiaque antérieure (+1,0026)', type: 'checkbox', defaultValue: false },
      { id: 'creat200', label: 'Créatininémie > 200 µmol/L (+0,6522)', type: 'checkbox', defaultValue: false },
      { id: 'endocardite', label: 'Endocardite active (+1,1013)', type: 'checkbox', defaultValue: false },
      { id: 'critique', label: 'État pré-opératoire critique (+0,9058)', type: 'checkbox', defaultValue: false },
      { id: 'angor_instable', label: 'Angor instable (+0,5677)', type: 'checkbox', defaultValue: false },
      { id: 'fevg', label: 'Fonction VG (FEVG)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Normale > 50 % (0)' }, { value: '0.4191643', label: 'Modérée 30–50 % (+0,419)' }, { value: '1.094443', label: 'Sévère < 30 % (+1,094)' }] },
      { id: 'idm_recent', label: 'IDM récent < 90 jours (+0,5460)', type: 'checkbox', defaultValue: false },
      { id: 'htap', label: 'HTAP (PAPs > 60 mmHg) (+0,7677)', type: 'checkbox', defaultValue: false },
      { id: 'urgence', label: 'Intervention en urgence (+0,7128)', type: 'checkbox', defaultValue: false },
      { id: 'non_cabg', label: 'Chirurgie autre qu’un pontage isolé (+0,5420)', type: 'checkbox', defaultValue: false },
      { id: 'aorte_tho', label: 'Chirurgie de l’aorte thoracique (+1,1598)', type: 'checkbox', defaultValue: false },
      { id: 'civ_post_idm', label: 'Rupture septale post-IDM (+1,4620)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Mortalité prédite (%) = 100 × e^B / (1 + e^B), avec B = −4,789594 + Σ(β_i × X_i).',
    thresholdsText: '< 5 % : Faible risque | 5–10 % : Risque intermédiaire | > 10–20 % : Haut risque chirurgical (discussion TAVI / Heart Team).',
    referenceText: 'Roques F et al. The logistic EuroSCORE. Eur Heart J. 2003;24(9):881-882.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 68;
      const ageYearsOver59 = Math.max(1, age - 58);
      let b = -4.789594 + 0.0666354 * ageYearsOver59;
      if (inputs.sexe === 'F') b += 0.3304052;
      if (isChecked(inputs.bpco)) b += 0.4931341;
      if (isChecked(inputs.arterio)) b += 0.6558917;
      if (isChecked(inputs.neuro)) b += 0.841626;
      if (isChecked(inputs.redo)) b += 1.002625;
      if (isChecked(inputs.creat200)) b += 0.6521653;
      if (isChecked(inputs.endocardite)) b += 1.101265;
      if (isChecked(inputs.critique)) b += 0.9058132;
      if (isChecked(inputs.angor_instable)) b += 0.5677075;
      b += Number(inputs.fevg || 0);
      if (isChecked(inputs.idm_recent)) b += 0.5460218;
      if (isChecked(inputs.htap)) b += 0.7676924;
      if (isChecked(inputs.urgence)) b += 0.7127953;
      if (isChecked(inputs.non_cabg)) b += 0.5420364;
      if (isChecked(inputs.aorte_tho)) b += 1.159787;
      if (isChecked(inputs.civ_post_idm)) b += 1.462009;
      const mort = (Math.exp(b) / (1 + Math.exp(b))) * 100;
      const riskLevel: RiskLevel = mort >= 10 ? 'high' : mort >= 5 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(mort, 2)} %`,
        unit: '%',
        interpretation: mort >= 10 ? 'Haut risque opératoire (≥ 10 %)' : mort >= 5 ? 'Risque intermédiaire (5–10 %)' : 'Risque opératoire faible (< 5 %)',
        riskLevel,
        clinicalSummaryLine: `EuroSCORE logistique : mortalité prédite ${roundNum(mort, 2)} %`,
      };
    },
  },
  {
    id: 'excretion_uree_urinaire',
    title: 'Index d’excrétion d’urée urinaire (Sevrage d’épuration extrarénale)',
    shortTitle: 'Excrétion urée (EER)',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Évaluation de la récupération rénale sous dialyse en réanimation : excrétion quotidienne d’urée (mmol/24h) et clairance urinaire de l’urée.',
    keywords: ['urée urinaire', 'sevrage dialyse', 'eer', 'réanimation', 'ira'],
    fields: [
      { id: 'uree_u', label: 'Urée urinaire (U)', type: 'number', unit: 'mmol/L', min: 1, max: 1000, defaultValue: 180 },
      { id: 'vol_24h', label: 'Diurèse des 24 heures (V)', type: 'number', unit: 'L/24h', min: 0.05, max: 15, step: 0.05, defaultValue: 1.5 },
      { id: 'uree_p', label: 'Urée plasmatique (P, optionnelle pour clairance)', type: 'number', unit: 'mmol/L', min: 1, max: 100, step: 0.5, defaultValue: 18 },
    ],
    formulaText: 'Excrétion 24h (mmol/j) = U_urée × V_24h | Clairance urée (mL/min) = (U_urée × V_24h_mL) / (P_urée × 1440).',
    thresholdsText: 'Excrétion urée > 1,35 mmol/kg/24h (~100 mmol/j) ou clairance urée > 15 mL/min avec diurèse > 1 L/j : en faveur d’un sevrage réussi de l’EER.',
    referenceText: 'Aniort J et al. Daily urinary urea excretion to guide intermittent hemodialysis weaning in critically ill patients. Crit Care. 2016.',
    calculate: (inputs) => {
      const uu = parseNum(inputs.uree_u);
      const v = parseNum(inputs.vol_24h);
      const up = parseNum(inputs.uree_p) ?? 18;
      if (!uu || !v) return invalidResult('Renseigner urée urinaire et volume 24h.');
      const exc = uu * v;
      const cl = (uu * v * 1000) / (up * 1440);
      const riskLevel: RiskLevel = exc >= 120 && cl >= 15 ? 'normal' : exc >= 80 ? 'moderate' : 'high';
      return {
        valid: true,
        primaryValue: `${roundNum(exc, 0)} mmol/24h`,
        unit: 'mmol/24h',
        interpretation: `Clairance mesurée de l’urée : ${roundNum(cl, 1)} mL/min (${exc >= 100 && cl >= 15 ? 'récupération compatible avec essai de sevrage EER' : 'récupération encore insuffisante'})`,
        riskLevel,
        clinicalSummaryLine: `Excrétion urée urinaire : ${roundNum(exc, 0)} mmol/24h (Clairance ${roundNum(cl, 1)} mL/min)`,
      };
    },
  },

  // =========================================================================
  // F (19)
  // =========================================================================
  {
    id: 'fagerstrom',
    title: 'Test de Fagerström (Dépendance tabagique à la nicotine)',
    shortTitle: 'Fagerström',
    category: 'pneumo_sommeil',
    type: 'criteria',
    description: 'Évaluation en 6 questions du degré de dépendance physique à la nicotine pour adapter la substitution nicotinique (0 à 10).',
    keywords: ['fagerström', 'tabac', 'nicotine', 'sevrage tabagique', 'addictologie'],
    fields: [
      { id: 'q1', label: '1. Délai entre le réveil et la 1re cigarette', type: 'select', defaultValue: '2', options: [{ value: '3', label: '≤ 5 minutes (+3)' }, { value: '2', label: '6 à 30 minutes (+2)' }, { value: '1', label: '31 à 60 minutes (+1)' }, { value: '0', label: '> 60 minutes (0)' }] },
      { id: 'q2', label: '2. Difficile de s’abstenir dans les lieux interdits ? (+1 si Oui)', type: 'checkbox', defaultValue: false },
      { id: 'q3', label: '3. Cigarette la plus indispensable : la 1re du matin (+1 si Oui)', type: 'checkbox', defaultValue: true },
      { id: 'q4', label: '4. Nombre de cigarettes par jour', type: 'select', defaultValue: '1', options: [{ value: '0', label: '≤ 10/j (0)' }, { value: '1', label: '11–20/j (+1)' }, { value: '2', label: '21–30/j (+2)' }, { value: '3', label: '≥ 31/j (+3)' }] },
      { id: 'q5', label: '5. Fumez-vous plus le matin que l’après-midi ? (+1 si Oui)', type: 'checkbox', defaultValue: false },
      { id: 'q6', label: '6. Fumez-vous même malade/alité ? (+1 si Oui)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de 0 à 10 points.',
    thresholdsText: '0–2 : Pas de dépendance | 3–4 : Faible | 5–6 : Moyenne | 7–8 : Forte | 9–10 : Très forte (substitution nicotinique haute dose patch + forme orale).',
    referenceText: 'Heatherton TF et al. The Fagerström Test for Nicotine Dependence. Br J Addict. 1991;86(9):1119-1127.',
    calculate: (inputs) => {
      const s =
        Number(inputs.q1 || 0) +
        (isChecked(inputs.q2) ? 1 : 0) +
        (isChecked(inputs.q3) ? 1 : 0) +
        Number(inputs.q4 || 0) +
        (isChecked(inputs.q5) ? 1 : 0) +
        (isChecked(inputs.q6) ? 1 : 0);
      const riskLevel: RiskLevel = s >= 7 ? 'high' : s >= 5 ? 'moderate' : 'low';
      const interp =
        s >= 9 ? 'Dépendance TRÈS FORTE (9–10)' : s >= 7 ? 'Dépendance FORTE (7–8)' : s >= 5 ? 'Dépendance MOYENNE (5–6)' : s >= 3 ? 'Dépendance faible (3–4)' : 'Pas de dépendance physique (0–2)';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Test de Fagerström : ${s}/10 (${interp})`,
      };
    },
  },
  {
    id: 'fatigue_fss',
    title: 'Fatigue Severity Scale (FSS — Échelle de sévérité de la fatigue)',
    shortTitle: 'Fatigue (FSS)',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Échelle en 9 items (cotés 1 à 7) évaluant l’impact de la fatigue dans la SEP, le lupus, les pathologies chroniques.',
    keywords: ['fss', 'fatigue', 'sep', 'lupus', 'asthénie'],
    fields: [
      { id: 'i1', label: '1. Ma motivation diminue quand je suis fatigué(e) (1–7)', type: 'number', min: 1, max: 7, defaultValue: 4 },
      { id: 'i2', label: '2. L’exercice physique déclenche ma fatigue (1–7)', type: 'number', min: 1, max: 7, defaultValue: 4 },
      { id: 'i3', label: '3. Je suis facilement fatigué(e) (1–7)', type: 'number', min: 1, max: 7, defaultValue: 4 },
      { id: 'i4', label: '4. La fatigue gêne mon fonctionnement physique (1–7)', type: 'number', min: 1, max: 7, defaultValue: 3 },
      { id: 'i5', label: '5. La fatigue me cause des problèmes fréquents (1–7)', type: 'number', min: 1, max: 7, defaultValue: 3 },
      { id: 'i6', label: '6. Ma fatigue empêche un effort physique soutenu (1–7)', type: 'number', min: 1, max: 7, defaultValue: 3 },
      { id: 'i7', label: '7. La fatigue gêne mes obligations et responsabilités (1–7)', type: 'number', min: 1, max: 7, defaultValue: 3 },
      { id: 'i8', label: '8. La fatigue fait partie de mes 3 symptômes les plus invalidants (1–7)', type: 'number', min: 1, max: 7, defaultValue: 3 },
      { id: 'i9', label: '9. La fatigue gêne mon travail, ma vie familiale ou sociale (1–7)', type: 'number', min: 1, max: 7, defaultValue: 3 },
    ],
    formulaText: 'Score total (9–63) et score moyen (1,0–7,0 = Total / 9).',
    thresholdsText: 'Score moyen ≥ 4,0 (ou total ≥ 36) : Fatigue pathologique significative.',
    referenceText: 'Krupp LB et al. The fatigue severity scale. Arch Neurol. 1989;46(10):1121-1123.',
    calculate: (inputs) => {
      let sum = 0;
      for (let i = 1; i <= 9; i++) sum += Math.min(7, Math.max(1, Math.round(parseNum(inputs[`i${i}`]) ?? 1)));
      const mean = sum / 9;
      const riskLevel: RiskLevel = mean >= 5 ? 'high' : mean >= 4 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(mean, 2)} / 7 (total ${sum}/63)`,
        interpretation: mean >= 4 ? 'Fatigue cliniquement significative (moyenne ≥ 4,0)' : 'Fatigue non significative (< 4,0)',
        riskLevel,
        clinicalSummaryLine: `Fatigue Severity Scale (FSS) : moyenne ${roundNum(mean, 2)}/7 (total ${sum}/63)`,
      };
    },
  },
  {
    id: 'fernandez_geu',
    title: 'Score de Fernandez (Traitement médical par Méthotrexate dans la GEU)',
    shortTitle: 'Fernandez (GEU)',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Score pré-thérapeutique guidant l’indication du méthotrexate dans la grossesse extra-utérine non rompue (6 critères).',
    keywords: ['fernandez', 'geu', 'grossesse extra-utérine', 'méthotrexate', 'hcg', 'gynécologie'],
    fields: [
      { id: 'terme', label: 'Âge gestationnel (> 49 j : +1 | 42–49 j : +2 | ≤ 42 j : +3)', type: 'select', defaultValue: '2', options: [{ value: '1', label: '> 49 jours (+1)' }, { value: '2', label: '42 à 49 jours (+2)' }, { value: '3', label: '≤ 42 jours (+3)' }] },
      { id: 'hcg', label: 'Taux d’hCG (UI/L)', type: 'select', defaultValue: '1', options: [{ value: '1', label: '≤ 1000 UI/L (+1)' }, { value: '2', label: '1001–5000 UI/L (+2)' }, { value: '3', label: '> 5000 UI/L (+3)' }] },
      { id: 'progest', label: 'Progestéronémie (ng/mL)', type: 'select', defaultValue: '1', options: [{ value: '1', label: '≤ 5 ng/mL (+1)' }, { value: '2', label: '6–10 ng/mL (+2)' }, { value: '3', label: '> 10 ng/mL (+3)' }] },
      { id: 'douleur', label: 'Douleurs pelviennes', type: 'select', defaultValue: '1', options: [{ value: '1', label: 'Absentes (+1)' }, { value: '2', label: 'Provoquées (+2)' }, { value: '3', label: 'Spontanées (+3)' }] },
      { id: 'hematosalpinx', label: 'Diamètre hématosalpinx (échographie)', type: 'select', defaultValue: '1', options: [{ value: '1', label: '≤ 1 cm (+1)' }, { value: '2', label: '1,1–3 cm (+2)' }, { value: '3', label: '> 3 cm (+3)' }] },
      { id: 'hemoperitoine', label: 'Hémopéritoine échographique', type: 'select', defaultValue: '1', options: [{ value: '1', label: '0 ou ≤ 10 mL (+1)' }, { value: '2', label: '11–100 mL (+2)' }, { value: '3', label: '> 100 mL (+3)' }] },
    ],
    formulaText: '6 items cotés 1 à 3 (score total de 6 à 18).',
    thresholdsText: '< 13 : Traitement médical par Méthotrexate adapté (> 80 % succès) | ≥ 13 : Traitement chirurgical (cœlioscopie) recommandé.',
    referenceText: 'Fernandez H et al. Non-surgical treatment of ectopic pregnancy: a score for selection. Hum Reprod. 1991.',
    calculate: (inputs) => {
      const s =
        Number(inputs.terme || 1) +
        Number(inputs.hcg || 1) +
        Number(inputs.progest || 1) +
        Number(inputs.douleur || 1) +
        Number(inputs.hematosalpinx || 1) +
        Number(inputs.hemoperitoine || 1);
      const riskLevel: RiskLevel = s >= 13 ? 'high' : s >= 11 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 18`,
        interpretation: s < 13 ? 'Score < 13 — Favorable au traitement médical par Méthotrexate (en l’absence de CI)' : 'Score ≥ 13 — Indication chirurgicale (cœlioscopie) recommandée',
        riskLevel,
        clinicalSummaryLine: `Score de Fernandez (GEU) : ${s}/18 (${s < 13 ? 'méthotrexate possible' : 'chirurgie recommandée'})`,
      };
    },
  },
  {
    id: 'fh_dutch',
    title: 'Score Dutch Lipid Clinic Network (Hypercholestérolémie Familiale)',
    shortTitle: 'Dutch Lipid (HF)',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Critères diagnostiques clinico-biologiques de l’hypercholestérolémie familiale hétérozygote (DLCN).',
    keywords: ['dutch lipid', 'hypercholestérolémie familiale', 'ldl', 'xanthome', 'arc cornéen'],
    fields: [
      { id: 'fam', label: 'Antécédents familiaux (coronaropathie précoce ou LDL > 95e perc. : +1 | xanthomes / enfant LDL > 95e : +2)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucun (0)' }, { value: '1', label: 'Parent 1er degré coronaropathie précoce / LDL élevé (+1)' }, { value: '2', label: 'Parent 1er degré avec xanthome tendineux ou enfant LDL élevé (+2)' }] },
      { id: 'pers', label: 'Antécédents personnels vasculaires précoces (H < 55 ans, F < 60 ans)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucun (0)' }, { value: '1', label: 'Artériopathie cérébrale ou périphérique précoce (+1)' }, { value: '2', label: 'Coronaropathie précoce (+2)' }] },
      { id: 'clin', label: 'Examen clinique (xanthomes tendineux / arc cornéen < 45 ans)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucun (0)' }, { value: '4', label: 'Arc cornéen < 45 ans (+4)' }, { value: '6', label: 'Xanthomes tendineux (+6)' }] },
      { id: 'ldl', label: 'LDL-cholestérol (sans traitement hypolipémiant)', type: 'select', defaultValue: '3', options: [{ value: '0', label: '< 1,55 g/L (< 4,0 mmol/L) (0)' }, { value: '1', label: '1,55–1,89 g/L (4,0–4,9 mmol/L) (+1)' }, { value: '3', label: '1,90–2,49 g/L (5,0–6,4 mmol/L) (+3)' }, { value: '5', label: '2,50–3,29 g/L (6,5–8,4 mmol/L) (+5)' }, { value: '8', label: '≥ 3,30 g/L (≥ 8,5 mmol/L) (+8)' }] },
      { id: 'adn', label: 'Mutation causale identifiée (LDLR, ApoB ou PCSK9) (+8 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Total des points dans les 5 domaines (en prenant la valeur max au sein de chaque groupe).',
    thresholdsText: '< 3 : Improbable | 3–5 : Possible | 6–8 : Probable | > 8 : Hypercholestérolémie familiale CERTAINE.',
    referenceText: 'Nordestgaard BG et al. Familial hypercholesterolaemia is underdiagnosed and undertreated (ESC Consensus). Eur Heart J. 2013.',
    calculate: (inputs) => {
      const s =
        Number(inputs.fam || 0) +
        Number(inputs.pers || 0) +
        Number(inputs.clin || 0) +
        Number(inputs.ldl || 0) +
        (isChecked(inputs.adn) ? 8 : 0);
      const riskLevel: RiskLevel = s > 8 ? 'high' : s >= 6 ? 'high' : s >= 3 ? 'moderate' : 'low';
      const interp =
        s > 8
          ? 'Diagnostic CERTAIN (> 8)'
          : s >= 6
          ? 'Diagnostic PROBABLE (6–8)'
          : s >= 3
          ? 'Diagnostic POSSIBLE (3–5)'
          : 'Hypercholestérolémie familiale improbable (< 3)';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Dutch Lipid Clinic Network : ${s} pts (${interp})`,
      };
    },
  },
  {
    id: 'fibrosis_4',
    title: 'Score FIB-4 (Fibrose hépatique non invasive)',
    shortTitle: 'FIB-4',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Index biologique de première ligne (MASLD/NASH, VHC, VHB) calculé à partir d’âge, ASAT, ALAT et plaquettes.',
    keywords: ['fib-4', 'fib4', 'fibrose', 'foie', 'nash', 'masld', 'cirrhose'],
    fields: [
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 18, max: 105, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'asat', label: 'ASAT (TGO)', type: 'number', unit: 'UI/L', min: 1, max: 5000, defaultValue: 42 },
      { id: 'alat', label: 'ALAT (TGP)', type: 'number', unit: 'UI/L', min: 1, max: 5000, defaultValue: 48 },
      { id: 'plaq', label: 'Plaquettes', type: 'number', unit: 'G/L (10⁹/L)', min: 10, max: 1200, defaultValue: 190 },
    ],
    formulaText: 'FIB-4 = (Âge × ASAT) / (Plaquettes [G/L] × √ALAT).',
    thresholdsText: '< 1,30 (< 2,0 si ≥ 65 ans) : Fibrose avancée exclue (VPN > 90 %) | 1,30–2,67 : Indéterminé | > 2,67 (ou > 3,25) : Fibrose avancée F3–F4 très probable.',
    referenceText: 'Sterling RK et al. Development of a simple noninvasive index to predict significant fibrosis (FIB-4). Hepatology. 2006 ; EASL MASLD 2024.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const asat = parseNum(inputs.asat);
      const alat = parseNum(inputs.alat);
      const plaq = parseNum(inputs.plaq);
      if (!age || !asat || !alat || !plaq) return invalidResult('Tous les champs doivent être > 0.');
      const fib4 = (age * asat) / (plaq * Math.sqrt(alat));
      const lowCut = age >= 65 ? 2.0 : 1.3;
      const riskLevel: RiskLevel = fib4 > 2.67 ? 'high' : fib4 >= lowCut ? 'moderate' : 'low';
      const interp =
        fib4 > 2.67
          ? 'FIB-4 > 2,67 — Risque ÉLEVÉ de fibrose avancée F3–F4 (consultation hépato + élastométrie)'
          : fib4 >= lowCut
          ? `FIB-4 indéterminé (${lowCut}–2,67) — Test de 2e ligne (FibroScan / ELF)`
          : `FIB-4 < ${lowCut} — Fibrose avancée peu probable (répéter tous les 1–3 ans si facteur métabolique)`;
      return {
        valid: true,
        primaryValue: roundNum(fib4, 2),
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score FIB-4 : ${roundNum(fib4, 2)} (${interp})`,
      };
    },
  },
  {
    id: 'figo_fibromes',
    title: 'Classification FIGO des Fibromes / Léiomyomes utérins (0 à 8)',
    shortTitle: 'FIGO Fibromes',
    category: 'pediatrie_obstetrique',
    type: 'scale',
    description: 'Classification topographique PALM-COEIN des myomes utérins (Munro et al. 2011).',
    keywords: ['figo', 'fibrome', 'myome', 'utérus', 'palm-coein', 'gynécologie'],
    fields: [
      {
        id: 'type',
        label: 'Localisation anatomique du fibrome',
        type: 'radio',
        defaultValue: '4',
        options: [
          { value: '0', label: 'Type 0 — Sous-muqueux pédiculé intracavitaire' },
          { value: '1', label: 'Type 1 — Sous-muqueux à développement intracavitaire ≥ 50 %' },
          { value: '2', label: 'Type 2 — Sous-muqueux à développement intramural ≥ 50 %' },
          { value: '3', label: 'Type 3 — Au contact de l’endomètre, 100 % intramural' },
          { value: '4', label: 'Type 4 — Intramural pur (à distance endomètre et séreuse)' },
          { value: '5', label: 'Type 5 — Sous-séreux à composante intramurale ≥ 50 %' },
          { value: '6', label: 'Type 6 — Sous-séreux à composante intramurale < 50 %' },
          { value: '7', label: 'Type 7 — Sous-séreux pédiculé' },
          { value: '8', label: 'Type 8 — Autre localisation (cervical, ligament large, parasite)' },
        ],
      },
    ],
    formulaText: 'Types 0–2 : sous-muqueux | Type 3–4 : intramuraux | Types 5–7 : sous-séreux | Type 8 : ectopique.',
    thresholdsText: 'Types 0–2 : abord hystéroscopique possible | Types 3–7 : abord cœlioscopique/laparotomie/radiologie selon volume et symptômes.',
    referenceText: 'Munro MG et al. FIGO classification system (PALM-COEIN) for causes of abnormal uterine bleeding. Int J Gynaecol Obstet. 2011.',
    calculate: (inputs) => {
      const t = String(inputs.type || '4');
      const grp = Number(t) <= 2 ? 'Sous-muqueux (abord hystéroscopique envisageable)' : Number(t) <= 4 ? 'Intramural' : Number(t) <= 7 ? 'Sous-séreux' : 'Localisation atypique';
      return {
        valid: true,
        primaryValue: `FIGO Type ${t}`,
        interpretation: grp,
        riskLevel: 'info',
        clinicalSummaryLine: `Classification FIGO fibrome utérin : Type ${t} (${grp})`,
      };
    },
  },
  {
    id: 'figo_trophoblastique',
    title: 'Score pronostique FIGO / OMS (Tumeurs Trophoblastiques Gestationnelles)',
    shortTitle: 'FIGO Trophoblastique',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Stratification du risque de résistance à la monochimiothérapie dans les néoplasies trophoblastiques gestationnelles.',
    keywords: ['figo', 'trophoblastique', 'môle', 'choriocarcinome', 'hcg', 'oncologie', 'gynécologie'],
    fields: [
      { id: 'age', label: 'Âge (< 40 : 0 | ≥ 40 : +1)', type: 'select', defaultValue: '0', options: [{ value: '0', label: '< 40 ans (0)' }, { value: '1', label: '≥ 40 ans (+1)' }] },
      { id: 'gross_ant', label: 'Grossesse causale antécédente', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Môle hydatiforme (0)' }, { value: '1', label: 'Fausse couche / IVG (+1)' }, { value: '2', label: 'Grossesse à terme (+2)' }] },
      { id: 'delai', label: 'Intervalle depuis grossesse index (mois)', type: 'select', defaultValue: '0', options: [{ value: '0', label: '< 4 mois (0)' }, { value: '1', label: '4 à 6 mois (+1)' }, { value: '2', label: '7 à 12 mois (+2)' }, { value: '4', label: '≥ 12 mois (+4)' }] },
      { id: 'hcg', label: 'hCG pré-thérapeutique (UI/L)', type: 'select', defaultValue: '1', options: [{ value: '0', label: '< 10³ (0)' }, { value: '1', label: '10³ à 10⁴ (+1)' }, { value: '2', label: '> 10⁴ à 10⁵ (+2)' }, { value: '4', label: '> 10⁵ (+4)' }] },
      { id: 'taille', label: 'Taille tumorale maximale (utérus inclus)', type: 'select', defaultValue: '0', options: [{ value: '0', label: '< 3 cm (0)' }, { value: '1', label: '3 à 4,9 cm (+1)' }, { value: '2', label: '≥ 5 cm (+2)' }] },
      { id: 'site_meta', label: 'Site des métastases', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Poumon uniquement / Aucune (0)' }, { value: '1', label: 'Rate ou rein (+1)' }, { value: '2', label: 'Tube digestif (+2)' }, { value: '4', label: 'Foie ou cerveau (+4)' }] },
      { id: 'nb_meta', label: 'Nombre de métastases identifiées', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 (0)' }, { value: '1', label: '1 à 4 (+1)' }, { value: '2', label: '5 à 8 (+2)' }, { value: '4', label: '> 8 (+4)' }] },
      { id: 'echec_chimio', label: 'Chimiothérapie antérieure en échec', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucune (0)' }, { value: '2', label: '1 molécule (+2)' }, { value: '4', label: '≥ 2 molécules (+4)' }] },
    ],
    formulaText: 'Score de 0 à 25.',
    thresholdsText: '0–6 : Bas risque (monochimiothérapie méthotrexate/actinomycine) | ≥ 7 : Haut risque (polychimiothérapie EMA-CO, centre référent).',
    referenceText: 'FIGO Oncology Committee. FIGO staging for gestational trophoblastic neoplasia. Int J Gynaecol Obstet. 2002.',
    calculate: (inputs) => {
      const s =
        Number(inputs.age || 0) +
        Number(inputs.gross_ant || 0) +
        Number(inputs.delai || 0) +
        Number(inputs.hcg || 0) +
        Number(inputs.taille || 0) +
        Number(inputs.site_meta || 0) +
        Number(inputs.nb_meta || 0) +
        Number(inputs.echec_chimio || 0);
      const riskLevel: RiskLevel = s >= 7 ? 'high' : 'low';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: s >= 7 ? 'Score ≥ 7 — HAUT RISQUE (polychimiothérapie type EMA-CO / centre référent)' : 'Score ≤ 6 — BAS RISQUE (monochimiothérapie)',
        riskLevel,
        clinicalSummaryLine: `Score FIGO TTG : ${s} pts (${s >= 7 ? 'haut risque' : 'bas risque'})`,
      };
    },
  },
  {
    id: 'findrisc',
    title: 'Score FINDRISC (Risque de Diabète de type 2 à 10 ans)',
    shortTitle: 'FINDRISC',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Questionnaire finlandais validé par la HAS pour le dépistage du risque de survenue d’un diabète de type 2 à 10 ans (0 à 26).',
    keywords: ['findrisc', 'diabète', 'prévention', 'tour de taille', 'imc', 'has'],
    fields: [
      { id: 'age', label: 'Âge (<45 : 0 | 45–54 : +2 | 55–64 : +3 | >64 : +4)', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 50, patientPrefillKey: 'age' },
      { id: 'imc', label: 'IMC (<25 : 0 | 25–30 : +1 | >30 : +3)', type: 'number', unit: 'kg/m²', min: 12, max: 70, step: 0.1, defaultValue: 26, patientPrefillKey: 'imc' },
      { id: 'tt', label: 'Tour de taille', type: 'select', defaultValue: '3', options: [{ value: '0', label: 'H < 94 cm / F < 80 cm (0)' }, { value: '3', label: 'H 94–102 cm / F 80–88 cm (+3)' }, { value: '4', label: 'H > 102 cm / F > 88 cm (+4)' }] },
      { id: 'activite', label: 'Activité physique < 30 min/j (+2 pts si insuffisante)', type: 'checkbox', defaultValue: false },
      { id: 'legumes', label: 'Ne mange pas de fruits/légumes tous les jours (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'hta', label: 'Traitement antihypertenseur régulier (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'glyc', label: 'Antécédent d’hyperglycémie (bilan, grossesse) (+5 pts)', type: 'checkbox', defaultValue: false },
      { id: 'fam', label: 'Diabète dans la famille', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Non (0)' }, { value: '3', label: 'Oui : grands-parents, oncle/tante, cousin (+3)' }, { value: '5', label: 'Oui : parent, frère/sœur ou enfant (+5)' }] },
    ],
    formulaText: 'Score de 0 à 26 points.',
    thresholdsText: '< 7 : Très faible (1 %) | 7–11 : Légèrement élevé (4 %) | 12–14 : Modéré (17 % — dépistage glycémie) | 15–20 : Élevé (33 %) | > 20 : Très élevé (50 %).',
    referenceText: 'Lindström J, Tuomilehto J. The diabetes risk score (FINDRISC). Diabetes Care. 2003;26(3):725-731.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 50;
      const imc = parseNum(inputs.imc) ?? 26;
      let s = 0;
      if (age > 64) s += 4;
      else if (age >= 55) s += 3;
      else if (age >= 45) s += 2;
      if (imc > 30) s += 3;
      else if (imc >= 25) s += 1;
      s += Number(inputs.tt || 0);
      if (isChecked(inputs.activite)) s += 2;
      if (isChecked(inputs.legumes)) s += 1;
      if (isChecked(inputs.hta)) s += 2;
      if (isChecked(inputs.glyc)) s += 5;
      s += Number(inputs.fam || 0);
      const riskLevel: RiskLevel = s >= 15 ? 'high' : s >= 12 ? 'moderate' : 'low';
      const interp =
        s > 20 ? 'Risque TRÈS ÉLEVÉ (~50 % à 10 ans)' : s >= 15 ? 'Risque ÉLEVÉ (~33 %)' : s >= 12 ? 'Risque MODÉRÉ (~17 % — dosage glycémie à jeun indiqué)' : s >= 7 ? 'Risque légèrement élevé (~4 %)' : 'Risque très faible (~1 %)';
      return {
        valid: true,
        primaryValue: `${s} / 26`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score FINDRISC : ${s}/26 (${interp})`,
      };
    },
  },
  {
    id: 'fine_psi',
    title: 'Score de Fine / PSI (Pneumonia Severity Index)',
    shortTitle: 'Fine / PSI',
    category: 'pneumo_sommeil',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Stratification pronostique en 5 classes (I à V) de la pneumonie aiguë communautaire guidant l’orientation ambulatoire vs hospitalière.',
    keywords: ['fine', 'psi', 'pneumonie', 'pac', 'mortalité', 'pneumologie'],
    fields: [
      { id: 'age', label: 'Âge (points = âge si Homme, âge − 10 si Femme)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 65, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (+Âge)' }, { value: 'F', label: 'Femme (+Âge − 10)' }], patientPrefillKey: 'sexe' },
      { id: 'ehpad', label: 'Résident en institution / EHPAD (+10)', type: 'checkbox', defaultValue: false },
      { id: 'cancer', label: 'Néoplasie évolutive (+30)', type: 'checkbox', defaultValue: false },
      { id: 'foie', label: 'Hépatopathie (+20)', type: 'checkbox', defaultValue: false },
      { id: 'ic', label: 'Insuffisance cardiaque (+10)', type: 'checkbox', defaultValue: false },
      { id: 'avc', label: 'Maladie cérébrovasculaire (+10)', type: 'checkbox', defaultValue: false },
      { id: 'rein', label: 'Néphropathie chronique (+10)', type: 'checkbox', defaultValue: false },
      { id: 'confusion', label: 'Confusion / altération conscience (+20)', type: 'checkbox', defaultValue: false },
      { id: 'fr30', label: 'FR ≥ 30 cpm (+20)', type: 'checkbox', defaultValue: false },
      { id: 'pas90', label: 'PAS < 90 mmHg (+20)', type: 'checkbox', defaultValue: false },
      { id: 'temp_ext', label: 'Température < 35 °C ou ≥ 40 °C (+15)', type: 'checkbox', defaultValue: false },
      { id: 'fc125', label: 'FC ≥ 125 bpm (+10)', type: 'checkbox', defaultValue: false },
      { id: 'ph735', label: 'pH artériel < 7,35 (+30)', type: 'checkbox', defaultValue: false },
      { id: 'uree11', label: 'Urée ≥ 11 mmol/L (+20)', type: 'checkbox', defaultValue: false },
      { id: 'na130', label: 'Natrémie < 130 mmol/L (+20)', type: 'checkbox', defaultValue: false },
      { id: 'gly14', label: 'Glycémie ≥ 14 mmol/L (2,5 g/L) (+10)', type: 'checkbox', defaultValue: false },
      { id: 'hte30', label: 'Hématocrite < 30 % (+10)', type: 'checkbox', defaultValue: false },
      { id: 'pao2_60', label: 'PaO2 < 60 mmHg ou SpO2 < 90 % (+10)', type: 'checkbox', defaultValue: false },
      { id: 'epanch', label: 'Épanchement pleural (+10)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score = Âge (ou Âge − 10 si F) + somme des comorbidités, signes cliniques et biologiques.',
    thresholdsText: 'I (≤ 50 sans critère) / II (≤ 70) / III (71–90) : Bas risque (ambulatoire ou courte hospitalisation) | IV (91–130) : Hospitalisation | V (> 130) : Gravité majeure / soins intensifs.',
    referenceText: 'Fine MJ et al. A prediction rule to identify low-risk patients with community-acquired pneumonia. N Engl J Med. 1997;336(4):243-250.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      let s = inputs.sexe === 'F' ? Math.max(0, age - 10) : age;
      const weights: Record<string, number> = {
        ehpad: 10, cancer: 30, foie: 20, ic: 10, avc: 10, rein: 10,
        confusion: 20, fr30: 20, pas90: 20, temp_ext: 15, fc125: 10,
        ph735: 30, uree11: 20, na130: 20, gly14: 10, hte30: 10, pao2_60: 10, epanch: 10,
      };
      let hasRiskItem = false;
      Object.entries(weights).forEach(([k, w]) => {
        if (isChecked(inputs[k])) {
          s += w;
          hasRiskItem = true;
        }
      });
      let classe = 'I';
      let riskLevel: RiskLevel = 'low';
      let interp = 'Classe I — Mortalité 0,1 % (Traitement ambulatoire)';
      if (s > 130) { classe = 'V'; riskLevel = 'high'; interp = 'Classe V (> 130) — Mortalité ~27 %, hospitalisation / soins critiques'; }
      else if (s >= 91) { classe = 'IV'; riskLevel = 'high'; interp = 'Classe IV (91–130) — Mortalité ~9 %, hospitalisation recommandée'; }
      else if (s >= 71) { classe = 'III'; riskLevel = 'moderate'; interp = 'Classe III (71–90) — Mortalité ~1–3 %, UHCD / surveillance'; }
      else if (age > 50 || hasRiskItem) { classe = 'II'; riskLevel = 'low'; interp = 'Classe II (≤ 70) — Mortalité ~0,6 %, ambulatoire généralement possible'; }
      return {
        valid: true,
        primaryValue: `Classe ${classe} (${s} pts)`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Fine (PSI) : ${s} pts → Classe ${classe} (${interp})`,
      };
    },
  },
  {
    id: 'first_fibromyalgie',
    title: 'Questionnaire FiRST (Fibromyalgia Rapid Screening Tool)',
    shortTitle: 'FiRST (Fibromyalgie)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Outil de dépistage rapide en 6 questions de la fibromyalgie chez le patient douloureux chronique > 3 mois (Perrot et al. 2010).',
    keywords: ['first', 'fibromyalgie', 'douleur chronique', 'rhumatologie'],
    fields: [
      { id: 'q1', label: '1. Mes douleurs sont localisées partout dans mon corps (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q2', label: '2. Mes douleurs s’accompagnent d’une fatigue générale permanente (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q3', label: '3. Mes douleurs sont comme des brûlures, décharges électriques ou crampes (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q4', label: '4. Mes douleurs s’accompagnent de fourmillements, picotements ou engourdissements (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q5', label: '5. Mes douleurs s’accompagnent d’autres troubles (digestifs, urinaires, céphalées, jambes sans repos) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q6', label: '6. Retentissement majeur sur la vie quotidienne, notamment sommeil et concentration (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par réponse positive (0 à 6).',
    thresholdsText: '≥ 5 / 6 : Dépistage POSITIF en faveur d’une fibromyalgie (Se 90,5 %, Sp 85,7 %).',
    referenceText: 'Perrot S et al. Development and validation of the Fibromyalgia Rapid Screening Tool (FiRST). Pain. 2010;150(2):250-256.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 6; i++) if (isChecked(inputs[`q${i}`])) s++;
      const riskLevel: RiskLevel = s >= 5 ? 'high' : s >= 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 6`,
        interpretation: s >= 5 ? 'FiRST POSITIF (≥ 5/6) — Forte probabilité de fibromyalgie' : 'FiRST négatif (< 5/6)',
        riskLevel,
        clinicalSummaryLine: `Questionnaire FiRST : ${s}/6 (${s >= 5 ? 'positif' : 'négatif'})`,
      };
    },
  },
  {
    id: 'forrest',
    title: 'Classification de Forrest (Hémorragie ulcéreuse gastroduodénale)',
    shortTitle: 'Forrest (FOGD)',
    category: 'metabolisme_nephro_hepato',
    type: 'scale',
    description: 'Classification endoscopique des stigmates de saignement d’un ulcère gastroduodénal guidant le geste d’hémostase et les IPP IV.',
    keywords: ['forrest', 'ulcère', 'hémorragie digestive', 'fogd', 'gastroentérologie'],
    fields: [
      {
        id: 'stade',
        label: 'Aspect endoscopique de l’ulcère',
        type: 'radio',
        defaultValue: 'IIa',
        options: [
          { value: 'Ia', label: 'Ia — Hémorragie active en jet (risque récidive ~55–90 %)' },
          { value: 'Ib', label: 'Ib — Hémorragie active en nappe / suintement (~55 %)' },
          { value: 'IIa', label: 'IIa — Vaisseau visible non hémorragique (~43 %)' },
          { value: 'IIb', label: 'IIb — Caillot adhérent (~22 %)' },
          { value: 'IIc', label: 'IIc — Tache pigmentée / fond hématinique (~10 %)' },
          { value: 'III', label: 'III — Cratère propre à fond fibrineux blanc (< 5 %)' },
        ],
      },
    ],
    formulaText: 'Classification endoscopique de Forrest (Ia à III).',
    thresholdsText: 'Ia, Ib, IIa (et IIb selon décaillotage) : Traitement endoscopique hémostatique + IPP forte dose IV pendant 72 h | IIc et III : IPP oral standard.',
    referenceText: 'Forrest JA, Finlayson ND, Shearman DJ. Endoscopy in gastrointestinal bleeding. Lancet. 1974.',
    calculate: (inputs) => {
      const st = String(inputs.stade || 'IIa');
      const highRisk = ['Ia', 'Ib', 'IIa'].includes(st);
      const riskLevel: RiskLevel = highRisk ? 'high' : st === 'IIb' ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `Forrest ${st}`,
        interpretation: highRisk
          ? 'Haut risque de récidive hémorragique — Hémostase endoscopique + IPP IV forte dose 72 h'
          : st === 'IIb'
          ? 'Caillot adhérent — Envisager lavage/hémostase endoscopique et IPP IV'
          : 'Faible risque de récidive — Traitement médical par IPP',
        riskLevel,
        clinicalSummaryLine: `Ulcère hémorragique Forrest ${st}`,
      };
    },
  },
  {
    id: 'four_score',
    title: 'Score FOUR (Full Outline of UnResponsiveness — Coma en réanimation)',
    shortTitle: 'Score FOUR',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Alternative au score de Glasgow chez le patient intubé ou présentant des réflexes du tronc cérébral altérés (Wijdicks 2005, 0 à 16).',
    keywords: ['four', 'coma', 'intubation', 'tronc cérébral', 'glasgow', 'réanimation'],
    fields: [
      { id: 'e_yeux', label: 'E — Réponse oculaire', type: 'select', defaultValue: '4', options: [{ value: '4', label: '4 — Paupières ouvertes, poursuite ou clignement à l’ordre' }, { value: '3', label: '3 — Paupières ouvertes, pas de poursuite' }, { value: '2', label: '2 — Paupières fermées, ouverture à la voix forte' }, { value: '1', label: '1 — Paupières fermées, ouverture à la douleur' }, { value: '0', label: '0 — Aucune ouverture même à la douleur' }] },
      { id: 'm_moteur', label: 'M — Réponse motrice', type: 'select', defaultValue: '4', options: [{ value: '4', label: '4 — Fait le pouce / poing / signe de paix sur ordre' }, { value: '3', label: '3 — Réponse orientée à la douleur' }, { value: '2', label: '2 — Réponse en flexion à la douleur' }, { value: '1', label: '1 — Réponse en extension à la douleur' }, { value: '0', label: '0 — Aucune réponse motrice ou état de mal myoclonique' }] },
      { id: 'b_tronc', label: 'B — Réflexes du tronc cérébral', type: 'select', defaultValue: '4', options: [{ value: '4', label: '4 — Réflexes photomoteurs et cornéens présents' }, { value: '3', label: '3 — Mydriase unilatérale aréactive' }, { value: '2', label: '2 — Réflexes photomoteurs OU cornéens absents' }, { value: '1', label: '1 — Photomoteurs ET cornéens absents' }, { value: '0', label: '0 — Photomoteurs, cornéens ET réflexe de toux absents' }] },
      { id: 'r_resp', label: 'R — Respiration', type: 'select', defaultValue: '4', options: [{ value: '4', label: '4 — Non intubé, rythme respiratoire régulier' }, { value: '3', label: '3 — Non intubé, respiration de Cheyne-Stokes' }, { value: '2', label: '2 — Non intubé, respiration irrégulière' }, { value: '1', label: '1 — Intubé, déclenche le respirateur' }, { value: '0', label: '0 — Intubé à la fréquence machine ou apnée' }] },
    ],
    formulaText: 'E (0–4) + M (0–4) + B (0–4) + R (0–4) = score de 0 à 16.',
    thresholdsText: 'Score 0 : Mort encéphalique clinique possible (réflexes abolis + apnée) | ≤ 8 : Coma sévère | 16 : Éveil complet normal.',
    referenceText: 'Wijdicks EF et al. Validation of a new coma scale: The FOUR score. Ann Neurol. 2005;58(4):585-593.',
    calculate: (inputs) => {
      const s = Number(inputs.e_yeux || 0) + Number(inputs.m_moteur || 0) + Number(inputs.b_tronc || 0) + Number(inputs.r_resp || 0);
      const riskLevel: RiskLevel = s <= 8 ? 'high' : s <= 12 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${s} / 16`,
        interpretation: s === 0 ? 'FOUR = 0 — Abolition complète des réflexes et de la commande respiratoire' : s <= 8 ? 'Coma sévère (≤ 8/16)' : s <= 12 ? 'Altération modérée de la vigilance' : 'Vigilance conservée / subnormale',
        riskLevel,
        clinicalSummaryLine: `Score FOUR : ${s}/16`,
      };
    },
  },
  {
    id: 'fe_acide_urique',
    title: 'Fraction Excrétée d’Acide Urique (FE Urate)',
    shortTitle: 'FE Acide urique',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Aide au diagnostic étiologique des hyponatrémies (SIADH vs syndrome de perte de sel cérébrale) et des hyperuricémies.',
    keywords: ['fe acide urique', 'siadh', 'hyponatrémie', 'acide urique', 'néphrologie'],
    fields: [
      { id: 'au_u', label: 'Acide urique urinaire (U)', type: 'number', unit: 'µmol/L', min: 10, max: 15000, defaultValue: 2200 },
      { id: 'au_p', label: 'Acide urique plasmatique (P)', type: 'number', unit: 'µmol/L', min: 20, max: 1500, defaultValue: 200 },
      { id: 'cr_u', label: 'Créatinine urinaire (U)', type: 'number', unit: 'mmol/L', min: 0.5, max: 40, step: 0.1, defaultValue: 8.5 },
      { id: 'cr_p', label: 'Créatinine plasmatique (P)', type: 'number', unit: 'µmol/L', min: 15, max: 2000, defaultValue: 75 },
    ],
    formulaText: 'FE_AU (%) = 100 × (AU_u [µmol/L] × Créat_p [µmol/L]) / (AU_p [µmol/L] × Créat_u [µmol/L]).',
    thresholdsText: 'Normale : 7–11 % | > 11–12 % : SIADH ou syndrome de perte de sel (CSW) | < 4 % : Hypovolémie / hypo-excrétion.',
    referenceText: 'Maesaka JK et al. Utility of fractional excretion of urate in hyponatremia. Kidney Int. 2009.',
    calculate: (inputs) => {
      const auU = parseNum(inputs.au_u);
      const auP = parseNum(inputs.au_p);
      const crU = parseNum(inputs.cr_u);
      const crP = parseNum(inputs.cr_p);
      if (!auU || !auP || !crU || !crP) return invalidResult('Renseigner les 4 valeurs.');
      const fe = 100 * ((auU * crP) / (auP * crU * 1000));
      const riskLevel: RiskLevel = fe > 11 ? 'moderate' : fe < 4 ? 'low' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(fe, 1)} %`,
        unit: '%',
        interpretation: fe > 11 ? 'FE Acide urique augmentée (> 11 % — compatible SIADH ou perte de sel)' : fe < 4 ? 'FE diminuée (< 4 %)' : 'FE normale (4–11 %)',
        riskLevel,
        clinicalSummaryLine: `FE Acide urique : ${roundNum(fe, 1)} %`,
      };
    },
  },
  {
    id: 'fe_sodium',
    title: 'Fraction Excrétée du Sodium (FENa — IRA fonctionnelle vs organique)',
    shortTitle: 'FENa',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Distinction entre insuffisance rénale aiguë pré-rénale (< 1 %) et nécrose tubulaire aiguë (> 1–2 %) en l’absence de diurétiques.',
    keywords: ['fena', 'fraction excrétée sodium', 'ira', 'nécrose tubulaire', 'néphrologie'],
    fields: [
      { id: 'na_u', label: 'Natriurèse (Na urinaire)', type: 'number', unit: 'mmol/L', min: 1, max: 300, defaultValue: 18 },
      { id: 'na_p', label: 'Natrémie (Na plasmatique)', type: 'number', unit: 'mmol/L', min: 100, max: 180, defaultValue: 138 },
      { id: 'cr_u', label: 'Créatininurie', type: 'number', unit: 'mmol/L', min: 0.5, max: 40, step: 0.1, defaultValue: 12 },
      { id: 'cr_p', label: 'Créatininémie', type: 'number', unit: 'µmol/L', min: 20, max: 2000, defaultValue: 180 },
    ],
    formulaText: 'FENa (%) = 100 × (Na_u × Créat_p [µmol/L]) / (Na_p × Créat_u [µmol/L]).',
    thresholdsText: '< 1 % : IRA fonctionnelle (pré-rénale) | 1–2 % : Zone intermédiaire | > 2 % : IRA organique / nécrose tubulaire aiguë (utiliser FEUrée si diurétiques).',
    referenceText: 'Espinel CH. The FENa test. Use in the differential diagnosis of acute renal failure. JAMA. 1976.',
    calculate: (inputs) => {
      const naU = parseNum(inputs.na_u);
      const naP = parseNum(inputs.na_p);
      const crU = parseNum(inputs.cr_u);
      const crP = parseNum(inputs.cr_p);
      if (!naU || !naP || !crU || !crP) return invalidResult('Renseigner les 4 dosages.');
      const fena = 100 * ((naU * crP) / (naP * crU * 1000));
      const riskLevel: RiskLevel = fena > 2 ? 'high' : fena >= 1 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(fena, 2)} %`,
        unit: '%',
        interpretation: fena < 1 ? 'FENa < 1 % — En faveur d’une IRA fonctionnelle (pré-rénale)' : fena <= 2 ? 'FENa 1–2 % — Zone indéterminée' : 'FENa > 2 % — En faveur d’une IRA organique (nécrose tubulaire aiguë, hors diurétiques)',
        riskLevel,
        clinicalSummaryLine: `FENa : ${roundNum(fena, 2)} %`,
      };
    },
  },
  {
    id: 'fe_uree',
    title: 'Fraction Excrétée de l’Urée (FEUrée — IRA sous diurétiques)',
    shortTitle: 'FEUrée',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Alternative fiable à la FENa chez le patient recevant des diurétiques pour différencier IRA fonctionnelle et organique.',
    keywords: ['feuree', 'urée', 'ira', 'diurétiques', 'néphrologie'],
    fields: [
      { id: 'ur_u', label: 'Urée urinaire', type: 'number', unit: 'mmol/L', min: 1, max: 1200, defaultValue: 220 },
      { id: 'ur_p', label: 'Urée plasmatique', type: 'number', unit: 'mmol/L', min: 1, max: 120, step: 0.5, defaultValue: 18 },
      { id: 'cr_u', label: 'Créatininurie', type: 'number', unit: 'mmol/L', min: 0.5, max: 40, step: 0.1, defaultValue: 9 },
      { id: 'cr_p', label: 'Créatininémie', type: 'number', unit: 'µmol/L', min: 20, max: 2000, defaultValue: 180 },
    ],
    formulaText: 'FEUrée (%) = 100 × (Urée_u × Créat_p [µmol/L]) / (Urée_p × Créat_u [µmol/L]).',
    thresholdsText: '≤ 35 % : IRA fonctionnelle (pré-rénale, y compris sous diurétiques) | > 50 % : IRA organique / NTA.',
    referenceText: 'Carvounis CP et al. Significance of the fractional excretion of urea in the differential diagnosis of acute renal failure. Kidney Int. 2002.',
    calculate: (inputs) => {
      const urU = parseNum(inputs.ur_u);
      const urP = parseNum(inputs.ur_p);
      const crU = parseNum(inputs.cr_u);
      const crP = parseNum(inputs.cr_p);
      if (!urU || !urP || !crU || !crP) return invalidResult('Renseigner les 4 dosages.');
      const feu = 100 * ((urU * crP) / (urP * crU * 1000));
      const riskLevel: RiskLevel = feu > 50 ? 'high' : feu > 35 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(feu, 1)} %`,
        unit: '%',
        interpretation: feu <= 35 ? 'FEUrée ≤ 35 % — En faveur d’une IRA fonctionnelle' : feu <= 50 ? 'FEUrée 35–50 % — Zone intermédiaire' : 'FEUrée > 50 % — En faveur d’une IRA organique (NTA)',
        riskLevel,
        clinicalSummaryLine: `FEUrée : ${roundNum(feu, 1)} %`,
      };
    },
  },
  {
    id: 'aast_rein',
    title: 'Classification AAST des Traumatismes / Fractures du Rein (Grades I–V)',
    shortTitle: 'AAST Rein',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Classification scannographique des lésions traumatiques rénales de l’American Association for the Surgery of Trauma.',
    keywords: ['aast', 'rein', 'traumatisme rénal', 'fracture rein', 'urologie'],
    fields: [
      {
        id: 'grade',
        label: 'Lésion scannographique rénale',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Grade I — Contusion rénale ou hématome sous-capsulaire non expansif sans lacération' },
          { value: '2', label: 'Grade II — Lacération corticale < 1 cm sans extravasation urinaire, hématome périrénal limité' },
          { value: '3', label: 'Grade III — Lacération corticale > 1 cm sans rupture du système collecteur ni extravasation urinaire' },
          { value: '4', label: 'Grade IV — Lacération atteignant le système collecteur (extravasation urinaire) OU lésion artère/veine rénale segmentaire / thrombose' },
          { value: '5', label: 'Grade V — Rein éclaté / fracturé en multiples fragments OU avulsion du pédicule rénal' },
        ],
      },
    ],
    formulaText: 'Grades I à V (AAST révisée 2018).',
    thresholdsText: 'Grades I–III : traitement conservateur | Grade IV : surveillance armée / sonde JJ / radio-embolisation | Grade V : embolisation ou néphrectomie si instable.',
    referenceText: 'Kozar RA et al. Organ injury scaling 2018 update: Spleen, liver, and kidney. J Trauma Acute Care Surg. 2018.',
    calculate: (inputs) => {
      const g = String(inputs.grade || '1');
      const riskLevel: RiskLevel = g === '4' || g === '5' ? 'high' : g === '3' ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `Grade ${g}`,
        interpretation: g === '5' ? 'Grade V — Lésion majeure (rein détruit / avulsion pédicule)' : g === '4' ? 'Grade IV — Atteinte vasculaire ou des voies excrétrices' : `Grade ${g} — Traitement conservateur habituel si stabilité hémodynamique`,
        riskLevel,
        clinicalSummaryLine: `Traumatisme rénal AAST : Grade ${g}`,
      };
    },
  },
  {
    id: 'framingham',
    title: 'Score de Framingham (Risque cardiovasculaire à 10 ans)',
    shortTitle: 'Framingham (CV)',
    category: 'cardio_vasculaire',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation du risque d’événement cardiovasculaire global à 10 ans (D’Agostino et al. 2008) à partir de l’âge, sexe, cholestérol, PAS, tabac et diabète.',
    keywords: ['framingham', 'risque cardiovasculaire', 'cholestérol', 'prévention', 'hta'],
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'age', label: 'Âge (30–74 ans)', type: 'number', unit: 'ans', min: 30, max: 85, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'ct', label: 'Cholestérol total', type: 'number', unit: 'g/L', min: 1, max: 5, step: 0.05, defaultValue: 2.1 },
      { id: 'hdl', label: 'HDL-Cholestérol', type: 'number', unit: 'g/L', min: 0.15, max: 1.5, step: 0.05, defaultValue: 0.45 },
      { id: 'pas', label: 'Pression artérielle systolique', type: 'number', unit: 'mmHg', min: 80, max: 240, defaultValue: 135, patientPrefillKey: 'pas' },
      { id: 'hta_trt', label: 'Sous traitement antihypertenseur', type: 'checkbox', defaultValue: false },
      { id: 'tabac', label: 'Tabagisme actif', type: 'checkbox', defaultValue: false },
      { id: 'diabete', label: 'Diabète sucré', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Modèle de Cox de D’Agostino (Circulation 2008) : 1 − S0(10)^exp(Σβ·ln(X) − Moyenne).',
    thresholdsText: '< 10 % : Faible risque | 10–19 % : Risque modéré | ≥ 20 % : Haut risque cardiovasculaire à 10 ans.',
    referenceText: 'D’Agostino RB Sr et al. General cardiovascular risk profile for use in primary care: the Framingham Heart Study. Circulation. 2008.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const ctGl = parseNum(inputs.ct);
      const hdlGl = parseNum(inputs.hdl);
      const pas = parseNum(inputs.pas);
      if (!age || !ctGl || !hdlGl || !pas) return invalidResult('Renseigner âge, CT, HDL et PAS.');
      const ctMg = ctGl * 100;
      const hdlMg = hdlGl * 100;
      const trt = isChecked(inputs.hta_trt) ? 1 : 0;
      const tab = isChecked(inputs.tabac) ? 1 : 0;
      const diab = isChecked(inputs.diabete) ? 1 : 0;
      let risk = 0;
      if (inputs.sexe === 'F') {
        const sum =
          2.32888 * Math.log(age) +
          1.20904 * Math.log(ctMg) -
          0.70833 * Math.log(hdlMg) +
          (trt ? 2.82263 : 2.76157) * Math.log(pas) +
          0.52873 * tab +
          0.69154 * diab;
        risk = (1 - Math.pow(0.95012, Math.exp(sum - 26.1931))) * 100;
      } else {
        const sum =
          3.06117 * Math.log(age) +
          1.1237 * Math.log(ctMg) -
          0.93263 * Math.log(hdlMg) +
          (trt ? 1.99881 : 1.93303) * Math.log(pas) +
          0.65451 * tab +
          0.57367 * diab;
        risk = (1 - Math.pow(0.88936, Math.exp(sum - 23.9802))) * 100;
      }
      const clamped = Math.max(0.5, Math.min(99, risk));
      const riskLevel: RiskLevel = clamped >= 20 ? 'high' : clamped >= 10 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(clamped, 1)} % à 10 ans`,
        unit: '%',
        interpretation: clamped >= 20 ? 'Haut risque CV (≥ 20 %)' : clamped >= 10 ? 'Risque CV modéré (10–19 %)' : 'Risque CV faible (< 10 %)',
        riskLevel,
        clinicalSummaryLine: `Score de Framingham : risque CV à 10 ans = ${roundNum(clamped, 1)} %`,
      };
    },
  },
  {
    id: 'french_triage',
    title: 'Grille de triage FRENCH (French Emergency Nurses Classification in Hospital)',
    shortTitle: 'Triage FRENCH',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Échelle française SFMU de tri infirmier d’accueil et d’orientation (IOA) aux urgences en 5 niveaux (Tris 1 à 5).',
    keywords: ['french', 'triage', 'ioa', 'urgences', 'sfmu', 'délai'],
    fields: [
      {
        id: 'tri',
        label: 'Niveau de gravité à l’accueil (IOA)',
        type: 'radio',
        defaultValue: '3',
        options: [
          { value: '1', label: 'Tri 1 — Détresse vitale majeure immédiate (prise en charge immédiate T0)' },
          { value: '2', label: 'Tri 2 — Atteinte patente d’organe ou lésion sévère susceptible d’aggravation rapide (< 20 min)' },
          { value: '3', label: 'Tri 3 — Atteinte fonctionnelle ou lésionnelle nécessitant actes diagnostiques/thérapeutiques (< 60 min)' },
          { value: '4', label: 'Tri 4 — Atteinte fonctionnelle ou lésionnelle stable peu grave (< 120 min)' },
          { value: '5', label: 'Tri 5 — Absence d’atteinte aiguë grave, consultation simple / renouvellement (< 240 min)' },
        ],
      },
    ],
    formulaText: 'Niveaux 1 à 5 définissant le délai maximal recommandé de prise en charge médicale.',
    thresholdsText: 'Tri 1 : Immédiat (SAUV) | Tri 2 : ≤ 20 min | Tri 3 : ≤ 60 min | Tri 4 : ≤ 120 min | Tri 5 : ≤ 240 min.',
    referenceText: 'Taboulet P et al. Triage avec l’échelle FRENCH aux urgences. Ann Fr Med Urgence / SFMU.',
    calculate: (inputs) => {
      const t = String(inputs.tri || '3');
      const riskLevel: RiskLevel = t === '1' || t === '2' ? 'high' : t === '3' ? 'moderate' : 'low';
      const delais: Record<string, string> = {
        '1': 'Prise en charge IMMÉDIATE (SAUV)',
        '2': 'Délai médical cible ≤ 20 min',
        '3': 'Délai médical cible ≤ 60 min',
        '4': 'Délai médical cible ≤ 120 min',
        '5': 'Délai médical cible ≤ 240 min',
      };
      return {
        valid: true,
        primaryValue: `Tri ${t}`,
        interpretation: delais[t] || delais['3'],
        riskLevel,
        clinicalSummaryLine: `Triage FRENCH (IOA) : Tri ${t} (${delais[t]})`,
      };
    },
  },
  {
    id: 'fructosamine_hba1c',
    title: 'Équivalence Fructosamine ↔ HbA1c estimée',
    shortTitle: 'Fructosamine / HbA1c',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Estimation de l’HbA1c équivalente à partir de la fructosamine sérique (utile en cas d’hémoglobinopathie, anémie hémolytique ou insuffisance rénale).',
    keywords: ['fructosamine', 'hba1c', 'diabète', 'équivalence', 'glycémie'],
    fields: [
      { id: 'fructo', label: 'Fructosamine sérique (µmol/L — normale 205–285)', type: 'number', unit: 'µmol/L', min: 100, max: 900, defaultValue: 320 },
    ],
    formulaText: 'HbA1c estimée (%) = 0,017 × Fructosamine (µmol/L) + 1,61 (Cohen et al. 2003).',
    thresholdsText: 'Reflète l’équilibre glycémique sur les 2 à 3 dernières semaines (non interprétable si hypoalbuminémie < 30 g/L).',
    referenceText: 'Cohen RM et al. Discordance between HbA1c and fructosamine. Diabetes Care. 2003;26(1):163-167.',
    calculate: (inputs) => {
      const f = parseNum(inputs.fructo);
      if (!f || f <= 0) return invalidResult('Renseigner la fructosamine.');
      const hba1c = 0.017 * f + 1.61;
      const riskLevel: RiskLevel = hba1c >= 8 ? 'high' : hba1c >= 6.5 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `HbA1c ≈ ${roundNum(hba1c, 1)} %`,
        unit: '%',
        interpretation: hba1c >= 7 ? 'Équilibre glycémique sub-optimal sur les 2–3 dernières semaines' : 'Équilibre glycémique satisfaisant (< 7 %)',
        riskLevel,
        clinicalSummaryLine: `Fructosamine ${f} µmol/L → HbA1c estimée ≈ ${roundNum(hba1c, 1)} %`,
      };
    },
  },

  // =========================================================================
  // G (18)
  // =========================================================================
  {
    id: 'g8_onco',
    title: 'Questionnaire G8 (Dépistage oncogériatrique)',
    shortTitle: 'Score G8',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Outil INCa / SIOG de dépistage de la fragilité chez le patient âgé de ≥ 70 ans atteint de cancer avant traitement (0 à 17).',
    keywords: ['g8', 'oncogériatrie', 'gériatrie', 'cancer', 'fragilité', 'inca'],
    fields: [
      { id: 'appetit', label: 'A — Baisse d’appétit sur les 3 derniers mois', type: 'select', defaultValue: '2', options: [{ value: '0', label: 'Sévère (0)' }, { value: '1', label: 'Modérée (+1)' }, { value: '2', label: 'Pas de baisse (+2)' }] },
      { id: 'perte_poids', label: 'B — Perte de poids récente (< 3 mois)', type: 'select', defaultValue: '3', options: [{ value: '0', label: '> 3 kg (0)' }, { value: '1', label: 'Ne sait pas (+1)' }, { value: '2', label: '1 à 3 kg (+2)' }, { value: '3', label: 'Aucune perte (+3)' }] },
      { id: 'motricite', label: 'C — Motricité', type: 'select', defaultValue: '2', options: [{ value: '0', label: 'Du lit au fauteuil (0)' }, { value: '1', label: 'Autonome à l’intérieur, ne sort pas (+1)' }, { value: '2', label: 'Sort du domicile (+2)' }] },
      { id: 'neuro_psy', label: 'E — Troubles neuropsychologiques', type: 'select', defaultValue: '2', options: [{ value: '0', label: 'Démence ou dépression sévère (0)' }, { value: '1', label: 'Démence ou dépression modérée (+1)' }, { value: '2', label: 'Aucun trouble (+2)' }] },
      { id: 'imc', label: 'F — IMC (< 19 : 0 | 19–20,9 : +1 | 21–22,9 : +2 | ≥ 23 : +3)', type: 'number', unit: 'kg/m²', min: 12, max: 60, step: 0.1, defaultValue: 23.5, patientPrefillKey: 'imc' },
      { id: 'meds', label: 'H — Nombre de médicaments par jour', type: 'radio', defaultValue: '0', options: [{ value: '1', label: '≤ 3 médicaments/j (+1)' }, { value: '0', label: '> 3 médicaments/j (0)' }] },
      { id: 'sante', label: 'P — Auto-perception de son état de santé par rapport aux personnes du même âge', type: 'select', defaultValue: '1', options: [{ value: '0', label: 'Moins bon (0)' }, { value: '0.5', label: 'Ne sait pas (+0,5)' }, { value: '1', label: 'Aussi bon (+1)' }, { value: '2', label: 'Meilleur (+2)' }] },
      { id: 'age', label: 'Âge (> 85 ans : 0 | 80–85 : +1 | < 80 : +2)', type: 'number', unit: 'ans', min: 65, max: 110, defaultValue: 76, patientPrefillKey: 'age' },
    ],
    formulaText: 'Score de 0 à 17 (Bellera et al. 2012).',
    thresholdsText: '> 14 : Patient non fragile (prise en charge oncologique standard) | ≤ 14 : Fragilité suspectée → Évaluation Gériatrique Approfondie (EGA) recommandée.',
    referenceText: 'Bellera CA et al. Screening older cancer patients: first evaluation of the G-8 geriatric screening tool. Ann Oncol. 2012.',
    calculate: (inputs) => {
      const imc = parseNum(inputs.imc) ?? 23.5;
      const age = parseNum(inputs.age) ?? 76;
      const pImc = imc >= 23 ? 3 : imc >= 21 ? 2 : imc >= 19 ? 1 : 0;
      const pAge = age > 85 ? 0 : age >= 80 ? 1 : 2;
      const s =
        Number(inputs.appetit || 0) +
        Number(inputs.perte_poids || 0) +
        Number(inputs.motricite || 0) +
        Number(inputs.neuro_psy || 0) +
        pImc +
        Number(inputs.meds || 0) +
        Number(inputs.sante || 0) +
        pAge;
      const riskLevel: RiskLevel = s <= 14 ? 'high' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(s, 1)} / 17`,
        interpretation: s <= 14 ? 'Score G8 ≤ 14 — Consultation d’oncogériatrie (EGA) recommandée' : 'Score G8 > 14 — Pas d’argument de fragilité gériatrique',
        riskLevel,
        clinicalSummaryLine: `Score G8 (oncogériatrie) : ${roundNum(s, 1)}/17 (${s <= 14 ? 'EGA recommandée' : 'non fragile'})`,
      };
    },
  },
  {
    id: 'garden',
    title: 'Classification de Garden (Fractures cervicales vraies du col fémoral)',
    shortTitle: 'Garden (Col fémur)',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Classification radiologique des fractures intracapsulaires du col du fémur selon le déplacement et le risque de nécrose de la tête fémorale (I–IV).',
    keywords: ['garden', 'col fémoral', 'hanche', 'orthopédie', 'prothèse', 'ostéosynthèse'],
    fields: [
      {
        id: 'stade',
        label: 'Aspect radiologique des travées céphaliques',
        type: 'radio',
        defaultValue: '3',
        options: [
          { value: '1', label: 'Garden I — Fracture engrenée en coxa valga (travées verticalisées, stable)' },
          { value: '2', label: 'Garden II — Fracture complète non déplacée (travées alignées)' },
          { value: '3', label: 'Garden III — Fracture déplacée en coxa vara (travées céphaliques horizontales, encore engrenée en arrière)' },
          { value: '4', label: 'Garden IV — Fracture totalement déplacée (désengrènement complet, travées parallèles mais décalées)' },
        ],
      },
    ],
    formulaText: 'Stades I–II : non déplacées | Stades III–IV : déplacées (haut risque d’ostéonécrose avasculaire de la tête fémorale).',
    thresholdsText: 'Garden I–II : Ostéosynthèse (vis/DHS) quel que soit l’âge | Garden III–IV : Ostéosynthèse si sujet jeune (< 60–65 ans), Arthroplastie (PIH/PTH) si sujet âgé.',
    referenceText: 'Garden RS. Low-angle fixation in fractures of the femoral neck. J Bone Joint Surg Br. 1961.',
    calculate: (inputs) => {
      const g = String(inputs.stade || '3');
      const disp = g === '3' || g === '4';
      return {
        valid: true,
        primaryValue: `Garden ${g}`,
        interpretation: disp ? 'Fracture déplacée — Risque élevé de nécrose céphalique / pseudarthrose (arthroplastie chez sujet âgé)' : 'Fracture non déplacée ou engrenée en valgus',
        riskLevel: disp ? 'high' : 'moderate',
        clinicalSummaryLine: `Fracture du col fémoral : Garden ${g}`,
      };
    },
  },
  {
    id: 'gaz_du_sang',
    title: 'Interprétation des Gaz du Sang Artériels (pH, PaCO2, HCO3−, PaO2)',
    shortTitle: 'Gaz du sang (GDS)',
    category: 'pneumo_sommeil',
    type: 'numeric',
    description: 'Analyse acido-basique complète (acidose/alcalose respiratoire ou métabolique, compensation attendue selon Winter/Henderson) et hématose.',
    keywords: ['gaz du sang', 'gds', 'ph', 'paco2', 'hco3', 'acidose', 'alcalose', 'hypoxémie'],
    fields: [
      { id: 'ph', label: 'pH artériel (N: 7,35–7,45)', type: 'number', min: 6.6, max: 7.8, step: 0.01, defaultValue: 7.31 },
      { id: 'paco2', label: 'PaCO2 (N: 35–45 mmHg)', type: 'number', unit: 'mmHg', min: 10, max: 140, defaultValue: 52 },
      { id: 'hco3', label: 'Bicarbonates HCO3− (N: 22–26 mmol/L)', type: 'number', unit: 'mmol/L', min: 3, max: 60, step: 0.5, defaultValue: 25 },
      { id: 'pao2', label: 'PaO2 (N: 80–100 mmHg en air ambiant)', type: 'number', unit: 'mmHg', min: 20, max: 600, defaultValue: 64 },
    ],
    formulaText: 'Acidose si pH < 7,35 | Alcalose si pH > 7,45. Trouble primitif respiratoire (PaCO2) ou métabolique (HCO3−) + évaluation de la compensation.',
    thresholdsText: 'Hypoxémie si PaO2 < 80 mmHg (< 60 mmHg = insuffisance respiratoire). Hypercapnie si PaCO2 > 45 mmHg.',
    referenceText: 'Adrogué HJ, Madias NE. Secondary responses to altered acid-base status. JASN. 2010.',
    calculate: (inputs) => {
      const ph = parseNum(inputs.ph);
      const paco2 = parseNum(inputs.paco2);
      const hco3 = parseNum(inputs.hco3);
      const pao2 = parseNum(inputs.pao2);
      if (!ph || !paco2 || !hco3) return invalidResult('Renseigner pH, PaCO2 et HCO3−.');
      let ab = 'Équilibre acido-basique normal';
      let riskLevel: RiskLevel = 'normal';
      if (ph < 7.35) {
        riskLevel = ph < 7.2 ? 'high' : 'moderate';
        if (paco2 > 45 && hco3 < 22) ab = 'Acidose MIXTE (respiratoire et métabolique)';
        else if (paco2 > 45) ab = hco3 > 28 ? 'Acidose respiratoire chronique (partiellement compensée)' : 'Acidose respiratoire aiguë';
        else if (hco3 < 22) {
          const expPaco2 = 1.5 * hco3 + 8;
          ab = Math.abs(paco2 - expPaco2) <= 3 ? 'Acidose métabolique compensée (Winter)' : paco2 > expPaco2 + 3 ? 'Acidose métabolique + acidose respiratoire surajoutée' : 'Acidose métabolique + alcalose respiratoire';
        } else ab = 'Acidémie (pH < 7,35)';
      } else if (ph > 7.45) {
        riskLevel = ph > 7.55 ? 'high' : 'moderate';
        if (paco2 < 35 && hco3 > 26) ab = 'Alcalose MIXTE';
        else if (paco2 < 35) ab = 'Alcalose respiratoire';
        else if (hco3 > 26) ab = 'Alcalose métabolique';
        else ab = 'Alcalémie (pH > 7,45)';
      } else if (paco2 > 45 || hco3 < 22 || hco3 > 28 || paco2 < 35) {
        ab = 'Trouble acido-basique compensé (pH dans la norme 7,35–7,45)';
        riskLevel = 'moderate';
      }
      let o2Txt = '';
      if (pao2 !== null) {
        if (pao2 < 60) {
          o2Txt = ` | Hypoxémie sévère (PaO2 ${pao2} mmHg)`;
          riskLevel = 'high';
        } else if (pao2 < 80) {
          o2Txt = ` | Hypoxémie modérée (PaO2 ${pao2} mmHg)`;
          if (riskLevel === 'normal') riskLevel = 'moderate';
        } else o2Txt = ` | Normoxie (PaO2 ${pao2} mmHg)`;
      }
      return {
        valid: true,
        primaryValue: `pH ${roundNum(ph, 2)} — ${ab}`,
        interpretation: `${ab}${o2Txt}`,
        riskLevel,
        clinicalSummaryLine: `GDS : pH ${roundNum(ph, 2)}, PaCO2 ${paco2} mmHg, HCO3− ${hco3} mmol/L${pao2 !== null ? `, PaO2 ${pao2} mmHg` : ''} → ${ab}`,
      };
    },
  },
  {
    id: 'gemsa',
    title: 'Classification GEMSA (Motif et devenir du passage aux Urgences)',
    shortTitle: 'GEMSA',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Codage médico-administratif de l’orientation et du mode d’admission des patients aux urgences (Classes 1 à 6).',
    keywords: ['gemsa', 'urgences', 'codage', 'hospitalisation', 'orientation'],
    fields: [
      {
        id: 'classe',
        label: 'Catégorie GEMSA',
        type: 'radio',
        defaultValue: '2',
        options: [
          { value: '1', label: 'GEMSA 1 — Patient décédé à l’arrivée ou avant toute réanimation' },
          { value: '2', label: 'GEMSA 2 — Patient non convoqué sortant après consultation/soins (retour domicile)' },
          { value: '3', label: 'GEMSA 3 — Patient convoqué pour soins programmés (ex. réfection pansement, plâtre)' },
          { value: '4', label: 'GEMSA 4 — Patient non attendu, admis en hospitalisation dans l’établissement (ou UHCD)' },
          { value: '5', label: 'GEMSA 5 — Patient attendu pour hospitalisation transitant par les urgences' },
          { value: '6', label: 'GEMSA 6 — Patient nécessitant réanimation immédiate (SAUV) ou décédé après soins aux urgences' },
        ],
      },
    ],
    formulaText: 'Nomenclature Groupe d’Étude Multicentrique des Services d’Accueil.',
    thresholdsText: 'Utilisé dans les RPU (Résumés de Passage aux Urgences) conjointement avec CCMU.',
    referenceText: 'ATIH / SFMU — Classification GEMSA (RPU).',
    calculate: (inputs) => {
      const c = String(inputs.classe || '2');
      const riskLevel: RiskLevel = c === '1' || c === '6' ? 'high' : c === '4' ? 'moderate' : 'info';
      return {
        valid: true,
        primaryValue: `GEMSA ${c}`,
        interpretation: `Catégorie de passage GEMSA ${c}`,
        riskLevel,
        clinicalSummaryLine: `Classification GEMSA : ${c}`,
      };
    },
  },
  {
    id: 'geneve_revise',
    title: 'Score de Genève révisé (Probabilité clinique d’Embolie Pulmonaire)',
    shortTitle: 'Genève révisé',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Score purement objectif d’estimation de la probabilité clinique pré-test d’embolie pulmonaire (Le Gal et al. 2006).',
    keywords: ['genève', 'embolie pulmonaire', 'ep', 'probabilité', 'd-dimères'],
    variants: [
      { value: 'original', label: 'Score de Genève révisé original (0–25)' },
      { value: 'simplifie', label: 'Score de Genève révisé simplifié (1 pt/item, 0–9)' },
    ],
    fields: [
      { id: 'age65', label: 'Âge > 65 ans (+1)', type: 'checkbox', defaultValue: false },
      { id: 'atcd_mtev', label: 'Antécédent de TVP ou d’EP (+3 / simplifié +1)', type: 'checkbox', defaultValue: false },
      { id: 'chir_frac', label: 'Chirurgie (AG) ou fracture des MI < 1 mois (+2 / simplifié +1)', type: 'checkbox', defaultValue: false },
      { id: 'cancer', label: 'Cancer actif ou guéri < 1 an (+2 / simplifié +1)', type: 'checkbox', defaultValue: false },
      { id: 'dl_mi', label: 'Douleur spontanée unilatérale d’un membre inférieur (+3 / simplifié +1)', type: 'checkbox', defaultValue: false },
      { id: 'hemoptysie', label: 'Hémoptysie (+2 / simplifié +1)', type: 'checkbox', defaultValue: false },
      { id: 'fc', label: 'Fréquence cardiaque (75–94 bpm : +3 | ≥ 95 bpm : +5 ; simplifié +1/+2)', type: 'number', unit: 'bpm', min: 30, max: 240, defaultValue: 88, patientPrefillKey: 'fc' },
      { id: 'palp_mi', label: 'Douleur à la palpation du trajet veineux et œdème unilatéral (+4 / simplifié +1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Original : somme pondérée (0–25) | Simplifié : 1 point par critère (2 pts possibles si FC ≥ 95, max 9).',
    thresholdsText: 'Original : 0–3 Faible (~8 %) | 4–10 Intermédiaire (~28 %) | ≥ 11 Élevée (~74 %). Simplifié : 0–1 Faible | 2–4 Intermédiaire | ≥ 5 Élevée.',
    referenceText: 'Le Gal G et al. Prediction of pulmonary embolism in the emergency department: the revised Geneva score. Ann Intern Med. 2006.',
    calculate: (inputs, variant = 'original') => {
      const fc = parseNum(inputs.fc) ?? 80;
      if (variant === 'simplifie') {
        const s =
          (isChecked(inputs.age65) ? 1 : 0) +
          (isChecked(inputs.atcd_mtev) ? 1 : 0) +
          (isChecked(inputs.chir_frac) ? 1 : 0) +
          (isChecked(inputs.cancer) ? 1 : 0) +
          (isChecked(inputs.dl_mi) ? 1 : 0) +
          (isChecked(inputs.hemoptysie) ? 1 : 0) +
          (fc >= 95 ? 2 : fc >= 75 ? 1 : 0) +
          (isChecked(inputs.palp_mi) ? 1 : 0);
        const riskLevel: RiskLevel = s >= 5 ? 'high' : s >= 2 ? 'moderate' : 'low';
        const interp = s >= 5 ? 'Probabilité ÉLEVÉE (≥ 5)' : s >= 2 ? 'Probabilité INTERMÉDIAIRE (2–4)' : 'Probabilité FAIBLE (0–1)';
        return {
          valid: true,
          primaryValue: `${s} / 9`,
          interpretation: interp,
          riskLevel,
          clinicalSummaryLine: `Score de Genève simplifié (EP) : ${s}/9 (${interp})`,
        };
      }
      const s =
        (isChecked(inputs.age65) ? 1 : 0) +
        (isChecked(inputs.atcd_mtev) ? 3 : 0) +
        (isChecked(inputs.chir_frac) ? 2 : 0) +
        (isChecked(inputs.cancer) ? 2 : 0) +
        (isChecked(inputs.dl_mi) ? 3 : 0) +
        (isChecked(inputs.hemoptysie) ? 2 : 0) +
        (fc >= 95 ? 5 : fc >= 75 ? 3 : 0) +
        (isChecked(inputs.palp_mi) ? 4 : 0);
      const riskLevel: RiskLevel = s >= 11 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp = s >= 11 ? 'Probabilité ÉLEVÉE (≥ 11 — Angioscanner d’emblée)' : s >= 4 ? 'Probabilité INTERMÉDIAIRE (4–10 — D-dimères)' : 'Probabilité FAIBLE (0–3 — D-dimères ou PERC)';
      return {
        valid: true,
        primaryValue: `${s} / 25`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Genève révisé (EP) : ${s}/25 (${interp})`,
      };
    },
  },
  {
    id: 'gds15',
    title: 'Geriatric Depression Scale — GDS-15 (Dépression du sujet âgé)',
    shortTitle: 'GDS-15',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Échelle de dépistage de la dépression chez la personne âgée en 15 questions Oui/Non (Yesavage, 0–15).',
    keywords: ['gds', 'gds-15', 'yesavage', 'dépression', 'gériatrie', 'personne âgée'],
    fields: [
      { id: 'q1', label: '1. Insatisfait(e) de votre vie ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q2', label: '2. Avez-vous renoncé à beaucoup d’activités/intérêts ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q3', label: '3. Sentez-vous que votre vie est vide ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q4', label: '4. Vous ennuyez-vous souvent ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q5', label: '5. Manquez-vous de bonne humeur la plupart du temps ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q6', label: '6. Craignez-vous qu’il ne vous arrive un malheur ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q7', label: '7. Vous sentez-vous rarement heureux(se) ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q8', label: '8. Vous sentez-vous souvent impuissant(e) ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q9', label: '9. Préférez-vous rester à la maison plutôt que de sortir ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q10', label: '10. Pensez-vous avoir plus de troubles de mémoire que les autres ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q11', label: '11. Pensez-vous qu’il n’est pas merveilleux de vivre actuellement ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q12', label: '12. Vous sentez-vous inutile ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q13', label: '13. Manquez-vous d’énergie ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q14', label: '14. Situation désespérée ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q15', label: '15. Pensez-vous que les autres sont mieux lotis que vous ? (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par réponse dépressive (0 à 15).',
    thresholdsText: '0–4 : Normal | 5–9 : Dépression légère à modérée probable | 10–15 : Dépression sévère très probable.',
    referenceText: 'Sheikh JI, Yesavage JA. Geriatric Depression Scale (GDS): recent evidence and development of a shorter version. Clin Gerontol. 1986.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 15; i++) if (isChecked(inputs[`q${i}`])) s++;
      const riskLevel: RiskLevel = s >= 10 ? 'high' : s >= 5 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 15`,
        interpretation: s >= 10 ? 'Dépression SÉVÈRE très probable (10–15)' : s >= 5 ? 'Probabilité de dépression légère à modérée (5–9)' : 'Score normal (< 5)',
        riskLevel,
        clinicalSummaryLine: `GDS-15 (Yesavage) : ${s}/15`,
      };
    },
  },
  {
    id: 'girerd',
    title: 'Questionnaire d’observance de Girerd (Évaluation de l’observance thérapeutique)',
    shortTitle: 'Girerd (Observance)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Test en 6 questions Oui/Non évaluant l’adhésion médicamenteuse dans les maladies chroniques (HTA, diabète…).',
    keywords: ['girerd', 'observance', 'médicaments', 'adhésion', 'hta'],
    fields: [
      { id: 'q1', label: '1. Avez-vous oublié de prendre votre médicament ce matin ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q2', label: '2. Avez-vous été en panne de médicament depuis la dernière consultation ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q3', label: '3. Vous est-il arrivé de prendre votre traitement avec retard ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q4', label: '4. Vous est-il arrivé de ne pas prendre votre traitement car votre mémoire vous fait défaut ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q5', label: '5. Vous est-il arrivé de ne pas prendre votre traitement car il vous fait du mal ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q6', label: '6. Pensez-vous avoir trop de comprimés à prendre ? (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par réponse « Oui » (0 à 6).',
    thresholdsText: '0 : Bonne observance | 1–2 : Minime problème d’observance | ≥ 3 : Mauvaise observance thérapeutique.',
    referenceText: 'Girerd X et al. Évaluation de l’observance du traitement antihypertenseur par un questionnaire. Arch Mal Coeur Vaiss. 2001.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 6; i++) if (isChecked(inputs[`q${i}`])) s++;
      const riskLevel: RiskLevel = s >= 3 ? 'high' : s >= 1 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${s} / 6`,
        interpretation: s >= 3 ? 'Mauvaise observance (≥ 3) — Éducation thérapeutique / simplification' : s >= 1 ? 'Problème mineur d’observance (1–2)' : 'Bonne observance (0/6)',
        riskLevel,
        clinicalSummaryLine: `Test d’observance de Girerd : ${s}/6`,
      };
    },
  },
  {
    id: 'glasgow',
    title: 'Score de Glasgow Adulte (GCS — Vigilance et coma)',
    shortTitle: 'Glasgow (GCS)',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Échelle universelle de niveau de conscience de Teasdale et Jennett (Ouverture des Yeux + Réponse Verbale + Réponse Motrice = 3 à 15).',
    keywords: ['glasgow', 'gcs', 'coma', 'vigilance', 'neurologie', 'traumatisme crânien', 'réanimation'],
    fields: [
      { id: 'y', label: 'Y — Ouverture des yeux (1–4)', type: 'select', defaultValue: '4', options: [{ value: '4', label: 'Y4 — Spontanée (+4)' }, { value: '3', label: 'Y3 — À la demande verbale (+3)' }, { value: '2', label: 'Y2 — À la douleur (+2)' }, { value: '1', label: 'Y1 — Aucune (+1)' }] },
      { id: 'v', label: 'V — Réponse verbale (1–5)', type: 'select', defaultValue: '5', options: [{ value: '5', label: 'V5 — Orientée (+5)' }, { value: '4', label: 'V4 — Confuse (+4)' }, { value: '3', label: 'V3 — Inappropriée (+3)' }, { value: '2', label: 'V2 — Incompréhensible (+2)' }, { value: '1', label: 'V1 — Aucune (+1)' }] },
      { id: 'm', label: 'M — Réponse motrice (1–6)', type: 'select', defaultValue: '6', options: [{ value: '6', label: 'M6 — Obéit aux ordres (+6)' }, { value: '5', label: 'M5 — Orientée à la douleur (+5)' }, { value: '4', label: 'M4 — Évitement / retrait (+4)' }, { value: '3', label: 'M3 — Flexion stéréotypée / décortication (+3)' }, { value: '2', label: 'M2 — Extension stéréotypée / décérébration (+2)' }, { value: '1', label: 'M1 — Aucune (+1)' }] },
    ],
    formulaText: 'GCS = Y (1–4) + V (1–5) + M (1–6), compris entre 3 et 15.',
    thresholdsText: '15 : Normal | 13–14 : TC léger | 9–12 : TC modéré / obnubilation | ≤ 8 : Coma (indication d’intubation / protection des voies aériennes).',
    referenceText: 'Teasdale G, Jennett B. Assessment of coma and impaired consciousness. Lancet. 1974.',
    calculate: (inputs) => {
      const y = Number(inputs.y || 4);
      const v = Number(inputs.v || 5);
      const m = Number(inputs.m || 6);
      const gcs = y + v + m;
      const riskLevel: RiskLevel = gcs <= 8 ? 'high' : gcs <= 13 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${gcs} / 15 (Y${y} V${v} M${m})`,
        interpretation: gcs <= 8 ? 'COMA (GCS ≤ 8) — Indication d’intubation orotrachéale et réanimation' : gcs <= 12 ? 'Troubles modérés de conscience (9–12)' : gcs < 15 ? 'Altération légère de la vigilance (13–14)' : 'Conscience normale (15/15)',
        riskLevel,
        clinicalSummaryLine: `Score de Glasgow : ${gcs}/15 (Y${y} V${v} M${m})`,
      };
    },
  },
  {
    id: 'glasgow_pedia_lt2',
    title: 'Score de Glasgow Pédiatrique (< 2 ans / Nourrisson)',
    shortTitle: 'Glasgow < 2 ans',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Adaptation pédiatrique du score de Glasgow pour le nourrisson pré-verbal de moins de 2 ans (Reilly / Simpson).',
    keywords: ['glasgow pédiatrique', 'nourrisson', 'coma', 'pédiatrie'],
    fields: [
      { id: 'y', label: 'Y — Ouverture des yeux (1–4)', type: 'select', defaultValue: '4', options: [{ value: '4', label: 'Y4 — Spontanée (+4)' }, { value: '3', label: 'Y3 — Aux cris / bruit (+3)' }, { value: '2', label: 'Y2 — À la douleur (+2)' }, { value: '1', label: 'Y1 — Aucune (+1)' }] },
      { id: 'v', label: 'V — Réponse verbale / cri (1–5)', type: 'select', defaultValue: '5', options: [{ value: '5', label: 'V5 — Gazouillis, babil, sourit (+5)' }, { value: '4', label: 'V4 — Pleurs consolables (+4)' }, { value: '3', label: 'V3 — Pleurs persistants inconsolables (+3)' }, { value: '2', label: 'V2 — Agitation, gémissements (+2)' }, { value: '1', label: 'V1 — Aucune (+1)' }] },
      { id: 'm', label: 'M — Réponse motrice (1–6)', type: 'select', defaultValue: '6', options: [{ value: '6', label: 'M6 — Mouvements spontanés normaux (+6)' }, { value: '5', label: 'M5 — Retrait au toucher (+5)' }, { value: '4', label: 'M4 — Retrait à la douleur (+4)' }, { value: '3', label: 'M3 — Flexion anormale (+3)' }, { value: '2', label: 'M2 — Extension anormale (+2)' }, { value: '1', label: 'M1 — Aucune (+1)' }] },
    ],
    formulaText: 'Y + V + M = 3 à 15.',
    thresholdsText: '≤ 8 : Coma grave chez le nourrisson.',
    referenceText: 'Reilly PL et al. Assessing the conscious level in infants and young children: a paediatric version of the Glasgow Coma Scale. Childs Nerv Syst. 1988.',
    calculate: (inputs) => {
      const y = Number(inputs.y || 4);
      const v = Number(inputs.v || 5);
      const m = Number(inputs.m || 6);
      const gcs = y + v + m;
      const riskLevel: RiskLevel = gcs <= 8 ? 'high' : gcs <= 13 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${gcs} / 15 (Y${y} V${v} M${m})`,
        interpretation: gcs <= 8 ? 'Coma sévère nourrisson (≤ 8/15)' : gcs < 15 ? 'Altération vigilance nourrisson' : 'Normal (15/15)',
        riskLevel,
        clinicalSummaryLine: `Glasgow pédiatrique (< 2 ans) : ${gcs}/15 (Y${y} V${v} M${m})`,
      };
    },
  },
  {
    id: 'glasgow_pedia_2_5',
    title: 'Score de Glasgow Pédiatrique (Enfant 2 à 5 ans)',
    shortTitle: 'Glasgow 2–5 ans',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Adaptation du score de Glasgow à l’enfant d’âge préscolaire (2 à 5 ans).',
    keywords: ['glasgow pédiatrique', 'enfant', '2-5 ans', 'coma'],
    fields: [
      { id: 'y', label: 'Y — Ouverture des yeux (1–4)', type: 'select', defaultValue: '4', options: [{ value: '4', label: 'Y4 — Spontanée (+4)' }, { value: '3', label: 'Y3 — À la voix (+3)' }, { value: '2', label: 'Y2 — À la douleur (+2)' }, { value: '1', label: 'Y1 — Aucune (+1)' }] },
      { id: 'v', label: 'V — Réponse verbale (1–5)', type: 'select', defaultValue: '5', options: [{ value: '5', label: 'V5 — Mots appropriés (+5)' }, { value: '4', label: 'V4 — Mots inappropriés (+4)' }, { value: '3', label: 'V3 — Cris / pleurs (+3)' }, { value: '2', label: 'V2 — Gémissements (+2)' }, { value: '1', label: 'V1 — Aucune (+1)' }] },
      { id: 'm', label: 'M — Réponse motrice (1–6)', type: 'select', defaultValue: '6', options: [{ value: '6', label: 'M6 — Obéit aux ordres simples (+6)' }, { value: '5', label: 'M5 — Localise la douleur (+5)' }, { value: '4', label: 'M4 — Retrait à la douleur (+4)' }, { value: '3', label: 'M3 — Flexion stéréotypée (+3)' }, { value: '2', label: 'M2 — Extension stéréotypée (+2)' }, { value: '1', label: 'M1 — Aucune (+1)' }] },
    ],
    formulaText: 'Y + V + M = 3 à 15.',
    thresholdsText: '≤ 8 : Coma sévère.',
    referenceText: 'Pédiatrie d’urgence / Reilly PL et al.',
    calculate: (inputs) => {
      const y = Number(inputs.y || 4);
      const v = Number(inputs.v || 5);
      const m = Number(inputs.m || 6);
      const gcs = y + v + m;
      const riskLevel: RiskLevel = gcs <= 8 ? 'high' : gcs <= 13 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${gcs} / 15 (Y${y} V${v} M${m})`,
        interpretation: gcs <= 8 ? 'Coma sévère (≤ 8/15)' : gcs < 15 ? 'Altération vigilance' : 'Normal (15/15)',
        riskLevel,
        clinicalSummaryLine: `Glasgow pédiatrique (2–5 ans) : ${gcs}/15 (Y${y} V${v} M${m})`,
      };
    },
  },
  {
    id: 'globe_score',
    title: 'Score GLOBE (Pronostic Cholangite Biliaire Primitive sous AUDC)',
    shortTitle: 'Score GLOBE',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Évaluation de la survie sans transplantation hépatique à 3, 5, 10 et 15 ans après 1 an d’acide ursodésoxycholique (AUDC) dans la CBP.',
    keywords: ['globe', 'cbp', 'cholangite biliaire primitive', 'audc', 'foie', 'pal'],
    fields: [
      { id: 'age', label: 'Âge au début du traitement AUDC', type: 'number', unit: 'ans', min: 18, max: 95, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'bili', label: 'Bilirubine totale à 1 an (× LSN, ex: 0,8)', type: 'number', unit: '× LSN', min: 0.1, max: 25, step: 0.1, defaultValue: 0.8 },
      { id: 'pal', label: 'Phosphatases alcalines à 1 an (× LSN, ex: 1,4)', type: 'number', unit: '× LSN', min: 0.2, max: 20, step: 0.1, defaultValue: 1.4 },
      { id: 'alb', label: 'Albuminémie à 1 an (× LIN, ex: 1,1 pour 40 g/L si LIN 35)', type: 'number', unit: '× LIN', min: 0.3, max: 2, step: 0.05, defaultValue: 1.1 },
      { id: 'plaq', label: 'Plaquettes à 1 an', type: 'number', unit: 'G/L', min: 20, max: 700, defaultValue: 230 },
    ],
    formulaText: 'GLOBE = 0,044378×Âge + 0,93982×ln(Bili/LSN) + 0,335648×ln(PAL/LSN) − 2,266708×(Alb/LIN) − 0,002581×Plaq + 1,216865 (Lammers et al. 2015).',
    thresholdsText: '≤ 0,30 : Réponse biologique satisfaisante | > 0,30 : Répondeur incomplet → traitement de 2e ligne.',
    referenceText: 'Lammers WJ et al. Development and Validation of a Scoring System to Predict Outcomes of Patients With Primary Biliary Cirrhosis Receiving Ursodeoxycholic Acid Therapy. Gastroenterology. 2015.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const bili = parseNum(inputs.bili);
      const pal = parseNum(inputs.pal);
      const alb = parseNum(inputs.alb);
      const plaq = parseNum(inputs.plaq);
      if (!age || !bili || !pal || !alb || !plaq) return invalidResult('Renseigner les 5 variables.');
      const g =
        0.044378 * age +
        0.93982 * Math.log(bili) +
        0.335648 * Math.log(pal) -
        2.266708 * alb -
        0.002581 * plaq +
        1.216865;
      const riskLevel: RiskLevel = g > 0.3 ? 'high' : 'normal';
      return {
        valid: true,
        primaryValue: roundNum(g, 2),
        interpretation: g > 0.3 ? 'Score GLOBE > 0,30 — Réponse insuffisante à l’AUDC (survie diminuée, discuter 2e ligne)' : 'Score GLOBE ≤ 0,30 — Réponse favorable sous AUDC',
        riskLevel,
        clinicalSummaryLine: `Score GLOBE (CBP) : ${roundNum(g, 2)} (${g > 0.3 ? '> 0,30 : réponse incomplète' : '≤ 0,30 : favorable'})`,
      };
    },
  },
  {
    id: 'gold_bpco',
    title: 'Stades spirométriques GOLD 1–4 (Sévérité de l’obstruction BPCO)',
    shortTitle: 'GOLD 1–4 (BPCO)',
    category: 'pneumo_sommeil',
    type: 'numeric',
    description: 'Classification de la sévérité spirométrique de la BPCO (VEMS post-bronchodilatateur en % de la valeur théorique).',
    keywords: ['gold', 'bpco', 'vems', 'efr', 'spirométrie', 'pneumologie'],
    fields: [
      { id: 'tiffeneau', label: 'Rapport VEMS/CVF post-BD (< 0,70 confirme le TVO)', type: 'number', min: 0.2, max: 1.0, step: 0.01, defaultValue: 0.58 },
      { id: 'vems_pct', label: 'VEMS post-bronchodilatateur (% théorique)', type: 'number', unit: '%', min: 10, max: 140, defaultValue: 55 },
    ],
    formulaText: 'GOLD 1 : VEMS ≥ 80 % | GOLD 2 : 50–79 % | GOLD 3 : 30–49 % | GOLD 4 : < 30 % (si VEMS/CVF < 0,70).',
    thresholdsText: 'Diagnostic BPCO requis : VEMS/CVF post-BD < 0,70.',
    referenceText: 'Global Initiative for Chronic Obstructive Lung Disease (GOLD). 2024 Report.',
    calculate: (inputs) => {
      const tiff = parseNum(inputs.tiffeneau) ?? 0.6;
      const vems = parseNum(inputs.vems_pct);
      if (vems === null || vems <= 0) return invalidResult('Renseigner le VEMS (% théorique).');
      if (tiff >= 0.7) {
        return {
          valid: true,
          primaryValue: 'Pas de TVO (VEMS/CVF ≥ 0,70)',
          interpretation: 'Rapport VEMS/CVF ≥ 0,70 : critère spirométrique de BPCO non rempli',
          riskLevel: 'normal',
          clinicalSummaryLine: `EFR : VEMS/CVF ${roundNum(tiff, 2)} (pas de TVO), VEMS ${vems} %`,
        };
      }
      const grade = vems >= 80 ? 'GOLD 1 (Légère)' : vems >= 50 ? 'GOLD 2 (Modérée)' : vems >= 30 ? 'GOLD 3 (Sévère)' : 'GOLD 4 (Très sévère)';
      const riskLevel: RiskLevel = vems < 50 ? 'high' : vems < 80 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: grade,
        interpretation: `Trouble ventilatoire obstructif (VEMS/CVF = ${roundNum(tiff, 2)}) avec VEMS à ${vems} %`,
        riskLevel,
        clinicalSummaryLine: `BPCO ${grade} (VEMS ${vems} %, VEMS/CVF ${roundNum(tiff, 2)})`,
      };
    },
  },
  {
    id: 'gold_abcd',
    title: 'Classification GOLD ABE (ex-ABCD — Choix thérapeutique BPCO)',
    shortTitle: 'GOLD ABE (BPCO)',
    category: 'pneumo_sommeil',
    type: 'criteria',
    description: 'Classification combinée GOLD 2023/2024 (Groupes A, B, E) selon les symptômes (mMRC/CAT) et l’historique d’exacerbations.',
    keywords: ['gold', 'abe', 'abcd', 'bpco', 'exacerbation', 'mmrc', 'cat'],
    fields: [
      { id: 'exac', label: 'Exacerbations dans les 12 derniers mois', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 ou 1 exacerbation modérée (sans hospitalisation)' }, { value: '1', label: '≥ 2 exacerbations modérées OU ≥ 1 hospitalisation pour exacerbation' }] },
      { id: 'sympt', label: 'Charge symptomatique (mMRC et/ou score CAT)', type: 'select', defaultValue: '1', options: [{ value: '0', label: 'Peu symptomatique : mMRC 0–1 et CAT < 10' }, { value: '1', label: 'Symptomatique : mMRC ≥ 2 ou CAT ≥ 10' }] },
    ],
    formulaText: 'Groupe E si ≥ 2 exacerbations modérées ou ≥ 1 hospitalisation ; sinon Groupe A (peu symptomatique) ou B (symptomatique).',
    thresholdsText: 'A : 1 bronchodilatateur (LABA ou LAMA) | B : Double bronchodilatation LABA+LAMA | E : LABA+LAMA (+ CSI si éosinophiles ≥ 300/µL).',
    referenceText: 'GOLD Report 2024 — Assessment tool ABE.',
    calculate: (inputs) => {
      const ex = Number(inputs.exac || 0);
      const sy = Number(inputs.sympt || 0);
      const grp = ex >= 1 ? 'E' : sy >= 1 ? 'B' : 'A';
      const riskLevel: RiskLevel = grp === 'E' ? 'high' : grp === 'B' ? 'moderate' : 'low';
      const trt =
        grp === 'E'
          ? 'LABA + LAMA en 1re intention (ajouter CSI en trithérapie si éosinophiles ≥ 300/mm³)'
          : grp === 'B'
          ? 'Double bronchodilatation LABA + LAMA'
          : 'Un bronchodilatateur (LAMA ou LABA) + sevrage tabagique';
      return {
        valid: true,
        primaryValue: `Groupe GOLD ${grp}`,
        interpretation: trt,
        riskLevel,
        clinicalSummaryLine: `Classification BPCO GOLD : Groupe ${grp} (${trt})`,
      };
    },
  },
  {
    id: 'grace_score',
    title: 'Score GRACE (Mortalité hospitalière & à 6 mois dans le SCA)',
    shortTitle: 'GRACE (SCA)',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Stratification du risque ischémique dans le syndrome coronarien aigu (NSTEMI/STEMI) guidant le délai de coronarographie (Fox et al.).',
    keywords: ['grace', 'sca', 'nstemi', 'infarctus', 'coronarographie', 'cardiologie'],
    fields: [
      { id: 'age', label: 'Âge (ans)', type: 'number', unit: 'ans', min: 20, max: 110, defaultValue: 65, patientPrefillKey: 'age' },
      { id: 'fc', label: 'Fréquence cardiaque', type: 'number', unit: 'bpm', min: 30, max: 230, defaultValue: 85, patientPrefillKey: 'fc' },
      { id: 'pas', label: 'Pression artérielle systolique', type: 'number', unit: 'mmHg', min: 40, max: 250, defaultValue: 130, patientPrefillKey: 'pas' },
      { id: 'creat', label: 'Créatininémie (µmol/L)', type: 'number', unit: 'µmol/L', min: 20, max: 1500, defaultValue: 90 },
      { id: 'killip', label: 'Classe Killip', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Killip I — Pas d’IC (0)' }, { value: '20', label: 'Killip II — Râles / galop (+20)' }, { value: '39', label: 'Killip III — OAP (+39)' }, { value: '59', label: 'Killip IV — Choc cardiogénique (+59)' }] },
      { id: 'acr', label: 'Arrêt cardiaque à l’admission (+39)', type: 'checkbox', defaultValue: false },
      { id: 'st_dev', label: 'Modification du segment ST à l’ECG (+28)', type: 'checkbox', defaultValue: false },
      { id: 'tropo', label: 'Élévation des marqueurs cardiaques / Troponine (+14)', type: 'checkbox', defaultValue: true },
    ],
    formulaText: 'Score pondéré GRACE (Granger / Fox 2006) de 1 à ~370 points.',
    thresholdsText: '≤ 108 : Risque faible (< 1 % mortalité hosp.) | 109–140 : Risque intermédiaire (1–3 %) | > 140 : Haut risque (> 3 % — coronarographie précoce < 24 h).',
    referenceText: 'Fox KA et al. Prediction of risk of death and myocardial infarction in the six months after presentation with acute coronary syndrome (GRACE). BMJ. 2006.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      const fc = parseNum(inputs.fc) ?? 85;
      const pas = parseNum(inputs.pas) ?? 130;
      const creatMg = (parseNum(inputs.creat) ?? 90) / 88.4;

      let s = 0;
      if (age < 30) s += 0;
      else if (age < 40) s += 8;
      else if (age < 50) s += 25;
      else if (age < 60) s += 41;
      else if (age < 70) s += 58;
      else if (age < 80) s += 75;
      else if (age < 90) s += 91;
      else s += 100;

      if (fc < 50) s += 0;
      else if (fc < 70) s += 3;
      else if (fc < 90) s += 9;
      else if (fc < 110) s += 15;
      else if (fc < 150) s += 24;
      else if (fc < 200) s += 38;
      else s += 46;

      if (pas < 80) s += 58;
      else if (pas < 100) s += 53;
      else if (pas < 120) s += 43;
      else if (pas < 140) s += 34;
      else if (pas < 160) s += 24;
      else if (pas < 200) s += 10;

      if (creatMg < 0.4) s += 1;
      else if (creatMg < 0.8) s += 4;
      else if (creatMg < 1.2) s += 7;
      else if (creatMg < 1.6) s += 10;
      else if (creatMg < 2.0) s += 13;
      else if (creatMg < 4.0) s += 21;
      else s += 28;

      s += Number(inputs.killip || 0);
      if (isChecked(inputs.acr)) s += 39;
      if (isChecked(inputs.st_dev)) s += 28;
      if (isChecked(inputs.tropo)) s += 14;

      const riskLevel: RiskLevel = s > 140 ? 'high' : s >= 109 ? 'moderate' : 'low';
      const interp =
        s > 140
          ? 'HAUT RISQUE (> 140) — Stratégie invasive / coronarographie dans les 24 h (ESC)'
          : s >= 109
          ? 'Risque INTERMÉDIAIRE (109–140)'
          : 'Risque FAIBLE (≤ 108)';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score GRACE : ${s} pts (${interp})`,
      };
    },
  },
  {
    id: 'grades_traumatises',
    title: 'Grades A / B / C des Traumatisés Graves (Orientation préhospitalière)',
    shortTitle: 'Grades A/B/C Trauma',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Tri préhospitalier français (référentiel SFAR/SFMU) orientant les blessés graves vers Trauma Center niveau 1, 2 ou 3.',
    keywords: ['grades a b c', 'polytraumatisé', 'samu', 'trauma center', 'vittel'],
    fields: [
      {
        id: 'grade',
        label: 'Catégorie du patient traumatisé',
        type: 'radio',
        defaultValue: 'B',
        options: [
          { value: 'A', label: 'Grade A — Patient instable malgré réanimation préhospitalière (PAS < 90, SpO2 < 90 %, GCS ≤ 8)' },
          { value: 'B', label: 'Grade B — Patient initialement instable puis stabilisé, ou lésion anatomique sévère' },
          { value: 'C', label: 'Grade C — Patient cliniquement stable présentant un critère cinétique violent ou terrain à risque' },
        ],
      },
    ],
    formulaText: 'Grade A (détresse non contrôlée) | Grade B (stabilisé ou lésion grave) | Grade C (cinétique ou terrain).',
    thresholdsText: 'Grades A et B : admission directe en Trauma Center Niveau 1 (déchocage) | Grade C : Trauma Center niveau 1–2–3 selon protocole réseau.',
    referenceText: 'SFAR / SFMU — Référentiel d’orientation des traumatisés sévères (TRENAU / TraumaBase).',
    calculate: (inputs) => {
      const g = String(inputs.grade || 'B');
      const riskLevel: RiskLevel = g === 'A' || g === 'B' ? 'high' : 'moderate';
      return {
        valid: true,
        primaryValue: `Grade ${g}`,
        interpretation: g === 'A' ? 'Grade A — Urgence extrême, alerte Trauma Center Niveau 1 immédiate' : g === 'B' ? 'Grade B — Admission directe en Trauma Center / SAUV' : 'Grade C — Bilan lésionnel / body-scanner selon protocole',
        riskLevel,
        clinicalSummaryLine: `Traumatisé sévère : Grade ${g}`,
      };
    },
  },
  {
    id: 'gradient_aa_o2',
    title: 'Gradient Alvéolo-Artériel en O2 — P(A−a)O2',
    shortTitle: 'Gradient A-a O2',
    category: 'pneumo_sommeil',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Différence entre la pression alvéolaire et artérielle en oxygène, distinguant hypoxémie par hypoventilation pure vs shunt/trouble V/Q.',
    keywords: ['gradient a-a', 'oxygène', 'pao2', 'paco2', 'hypoxémie', 'gaz du sang'],
    fields: [
      { id: 'age', label: 'Âge (normale attendue ≈ Âge/4 + 4)', type: 'number', unit: 'ans', min: 1, max: 110, defaultValue: 45, patientPrefillKey: 'age' },
      { id: 'fio2', label: 'FiO2 (%) (21 % en air ambiant)', type: 'number', unit: '%', min: 21, max: 100, defaultValue: 21 },
      { id: 'pao2', label: 'PaO2 artérielle', type: 'number', unit: 'mmHg', min: 20, max: 600, defaultValue: 72 },
      { id: 'paco2', label: 'PaCO2 artérielle', type: 'number', unit: 'mmHg', min: 10, max: 120, defaultValue: 40 },
    ],
    formulaText: 'PAO2 = FiO2 × (760 − 47) − PaCO2 / 0,8. Gradient P(A−a)O2 = PAO2 − PaO2. Valeur normale ≈ 4 + Âge/4 mmHg.',
    thresholdsText: 'Normal : < (4 + Âge/4) | Augmenté : trouble des échanges gazeux (EP, pneumonie, SDRA, shunt) | Normal malgré hypoxémie : hypoventilation alvéolaire.',
    referenceText: 'Physiologie respiratoire clinique — Équation des gaz alvéolaires.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 45;
      const fio2Pct = parseNum(inputs.fio2);
      const pao2 = parseNum(inputs.pao2);
      const paco2 = parseNum(inputs.paco2);
      if (!fio2Pct || !pao2 || !paco2) return invalidResult('Renseigner FiO2, PaO2 et PaCO2.');
      const pao2Alv = (fio2Pct / 100) * 713 - paco2 / 0.8;
      const grad = pao2Alv - pao2;
      const normMax = 4 + age / 4;
      const riskLevel: RiskLevel = grad > normMax + 15 ? 'high' : grad > normMax ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(grad, 1)} mmHg`,
        unit: 'mmHg',
        interpretation: `Norme attendue pour ${age} ans : ≤ ${roundNum(normMax, 1)} mmHg (${grad > normMax ? 'Gradient ÉLEVÉ : trouble de l’hématose / effet shunt' : 'Gradient normal'})`,
        riskLevel,
        clinicalSummaryLine: `Gradient P(A-a)O2 : ${roundNum(grad, 1)} mmHg (norme ≤ ${roundNum(normMax, 1)} mmHg)`,
      };
    },
  },
  {
    id: 'guarino',
    title: 'Score de Guarino (Déshydratation aiguë par gastro-entérite pédiatrique)',
    shortTitle: 'Score de Guarino',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Score clinique d’évaluation du degré de déshydratation chez le nourrisson et l’enfant (ESPGHAN / Guarino).',
    keywords: ['guarino', 'déshydratation', 'gastro-entérite', 'diarrhée', 'pédiatrie', 'nourrisson'],
    fields: [
      { id: 'etat_gen', label: 'Aspect général', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Normal (0)' }, { value: '1', label: 'Soif, irritable ou léthargique (+1)' }, { value: '2', label: 'Somnolent, hyporéactif, extrémités froides (+2)' }] },
      { id: 'yeux', label: 'Yeux', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Normaux (0)' }, { value: '1', label: 'Légèrement cernés/creux (+1)' }, { value: '2', label: 'Très enfoncés (+2)' }] },
      { id: 'muqueuses', label: 'Muqueuses buccales / larmes', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Humides avec larmes (0)' }, { value: '1', label: 'Pâteuses / sèches (+1)' }, { value: '2', label: 'Très sèches, absence de larmes (+2)' }] },
      { id: 'trc_pli', label: 'TRC / Pli cutané', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'TRC < 2 s, pas de pli cutané (0)' }, { value: '1', label: 'Pli pâteux / TRC 2–3 s (+1)' }, { value: '2', label: 'Pli cutané persistant / TRC > 3 s (+2)' }] },
    ],
    formulaText: '4 domaines cotés de 0 à 2 (score 0 à 8).',
    thresholdsText: '0 : Pas de déshydratation (< 3 %) | 1–4 : Déshydratation légère à modérée (SRO orale) | 5–8 : Déshydratation sévère (≥ 9 % → réhydratation IV / sonde nasogastrique).',
    referenceText: 'Guarino A et al. ESPGHAN/ESPID Evidence-Based Guidelines for the Management of Acute Gastroenteritis in Children in Europe. J Pediatr Gastroenterol Nutr. 2014.',
    calculate: (inputs) => {
      const s = Number(inputs.etat_gen || 0) + Number(inputs.yeux || 0) + Number(inputs.muqueuses || 0) + Number(inputs.trc_pli || 0);
      const riskLevel: RiskLevel = s >= 5 ? 'high' : s >= 1 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${s} / 8`,
        interpretation: s >= 5 ? 'Déshydratation SÉVÈRE (5–8) — Réhydratation IV ou entérale urgente' : s >= 1 ? 'Déshydratation légère à modérée (1–4) — Soluté de réhydratation orale (SRO)' : 'Pas de déshydratation clinique',
        riskLevel,
        clinicalSummaryLine: `Score de Guarino (déshydratation pédiatrique) : ${s}/8`,
      };
    },
  },
  {
    id: 'gustilo_anderson',
    title: 'Classification de Gustilo et Anderson (Fractures ouvertes)',
    shortTitle: 'Gustilo-Anderson',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Classification internationale des fractures ouvertes selon la taille de la plaie, le délabrement des parties molles et l’atteinte vasculaire.',
    keywords: ['gustilo', 'anderson', 'fracture ouverte', 'antibioprophylaxie', 'orthopédie'],
    fields: [
      {
        id: 'grade',
        label: 'Type de fracture ouverte',
        type: 'radio',
        defaultValue: 'II',
        options: [
          { value: 'I', label: 'Type I — Plaie < 1 cm, propre, de dedans en dehors, comminution minime' },
          { value: 'II', label: 'Type II — Plaie 1–10 cm sans délabrement étendu ni lambeau/avulsion' },
          { value: 'IIIA', label: 'Type IIIA — Traumatisme à haute énergie ou plaie > 10 cm, couverture osseuse périostée/musculaire encore possible' },
          { value: 'IIIB', label: 'Type IIIB — Perte de substance étendue avec dénudation osseuse nécessitant un lambeau de couverture' },
          { value: 'IIIC', label: 'Type IIIC — Fracture ouverte avec lésion artérielle nécessitant une revascularisation chirurgicale' },
        ],
      },
    ],
    formulaText: 'Types I, II, IIIA, IIIB, IIIC.',
    thresholdsText: 'Type I : céfazoline 24h | Type II–III : amoxicilline-acide clavulanique ou clindamycine + gentamicine selon protocole SFAR, parage urgent + SAT/VAT.',
    referenceText: 'Gustilo RB, Anderson JT. Prevention of infection in the treatment of one thousand and twenty-five open fractures of long bones. JBJS. 1976.',
    calculate: (inputs) => {
      const g = String(inputs.grade || 'II');
      const riskLevel: RiskLevel = g.startsWith('III') ? 'high' : g === 'II' ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `Gustilo ${g}`,
        interpretation: g === 'IIIC' ? 'Urgence médico-chirurgicale vasculaire et orthopédique (risque d’amputation élevé)' : g.startsWith('III') ? 'Haut risque infectieux et de pseudarthrose — Parage chirurgical et antibiothérapie IV urgents' : `Fracture ouverte Gustilo ${g}`,
        riskLevel,
        clinicalSummaryLine: `Fracture ouverte Gustilo-Anderson : Type ${g}`,
      };
    },
  },
];
