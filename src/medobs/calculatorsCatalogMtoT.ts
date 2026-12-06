import type { CalculatorDefinition, RiskLevel } from './calculatorsTypes';
import { invalidResult, isChecked, parseNum, roundNum } from './calculatorsCatalogUrgNeuroCardio';

export const CALCULATORS_M_TO_T: CalculatorDefinition[] = [
  // =========================================================================
  // M (25)
  // =========================================================================
  {
    id: 'mac_cabe',
    title: 'Classification de McCabe et Jackson',
    shortTitle: 'McCabe',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Classification pronostique de la gravité de la pathologie sous-jacente (infections nosocomiales, réanimation).',
    keywords: ['mccabe', 'mac cabe', 'pronostic', 'comorbidité', 'réanimation'],
    fields: [
      {
        id: 'stade',
        label: 'Catégorie pronostique sous-jacente',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Pathologie non fatale (espérance de vie > 5 ans)' },
          { value: '1', label: '1 — Pathologie ultimement fatale (décès prévisible entre 1 et 5 ans)' },
          { value: '2', label: '2 — Pathologie rapidement fatale (décès prévisible < 1 an)' },
        ],
      },
    ],
    formulaText: '3 stades (0, 1, 2) évaluant le pronostic vital intrinsèque hors épisode aigu.',
    thresholdsText: 'Stade 2 : facteur de mortalité majeur indépendant en réanimation et infection grave.',
    referenceText: 'McCabe WR, Jackson GG. Gram-negative bacteremia. Arch Intern Med. 1962.',
    calculate: (inputs) => {
      const s = String(inputs.stade || '0');
      const map: Record<string, { label: string; desc: string; risk: RiskLevel }> = {
        '0': { label: 'McCabe 0', desc: 'Maladie non fatale (survie attendue > 5 ans)', risk: 'normal' },
        '1': { label: 'McCabe 1', desc: 'Maladie ultimement fatale (1 à 5 ans)', risk: 'moderate' },
        '2': { label: 'McCabe 2', desc: 'Maladie rapidement fatale (< 1 an)', risk: 'high' },
      };
      const m = map[s] || map['0'];
      return {
        valid: true,
        primaryValue: m.label,
        interpretation: m.desc,
        riskLevel: m.risk,
        clinicalSummaryLine: `${m.label} : ${m.desc}`,
      };
    },
  },
  {
    id: 'mac_isaac',
    title: 'Score de MacIsaac (Angine aiguë)',
    shortTitle: 'MacIsaac',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Probabilité d’angine à streptocoque β-hémolytique du groupe A (SGA) chez l’enfant et l’adulte.',
    keywords: ['macisaac', 'angine', 'streptocoque', 'tdr', 'gorge'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'fievre', label: 'Fièvre > 38 °C (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'no_toux', label: 'Absence de toux (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'adp', label: 'Adénopathies cervicales antérieures douloureuses (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'amygdale', label: 'Atteinte amygdalienne : exsudat ou hypertrophie (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Âge du patient (3–14 ans = +1 | 15–44 ans = 0 | ≥ 45 ans = −1)', type: 'number', unit: 'ans', min: 1, max: 110, defaultValue: 25, patientPrefillKey: 'age' },
    ],
    formulaText: 'Score de Centor ajusté selon l’âge (total possible −1 à 5).',
    thresholdsText: '≤ 1 : pas de TDR/ATB (sauf contexte). 2–3 : réaliser un TDR. ≥ 4 : TDR (ou ATB si indisponible).',
    referenceText: 'McIsaac WJ et al. A clinical score to reduce unnecessary antibiotic use in patients with sore throat. CMAJ. 1998.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      if (age === null) return invalidResult('Renseigner l’âge.');
      let pts = (isChecked(inputs.fievre) ? 1 : 0) + (isChecked(inputs.no_toux) ? 1 : 0) + (isChecked(inputs.adp) ? 1 : 0) + (isChecked(inputs.amygdale) ? 1 : 0);
      if (age >= 3 && age <= 14) pts += 1;
      else if (age >= 45) pts -= 1;
      const risk: RiskLevel = pts >= 4 ? 'high' : pts >= 2 ? 'moderate' : 'low';
      const interp = pts >= 4 ? 'Probabilité élevée de SGA — TDR recommandé (antibiothérapie si TDR+)' : pts >= 2 ? 'Probabilité intermédiaire — TDR indiqué' : 'Probabilité faible de SGA — Pas de TDR ni d’antibiothérapie';
      return {
        valid: true,
        primaryValue: `${pts} pt(s)`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Score de MacIsaac : ${pts} pt(s) — ${interp}`,
      };
    },
  },
  {
    id: 'mac_nair',
    title: 'Échelle de Mac Nair (Plainte cognitive)',
    shortTitle: 'Mac Nair',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Auto-questionnaire d’évaluation des difficultés cognitives subjectives de la vie quotidienne (version 15 items).',
    keywords: ['mac nair', 'mémoire', 'plainte cognitive', 'attention', 'neuro'],
    fields: [
      { id: 'att', label: 'Troubles de l’attention / concentration (4 items, 0 à 12)', type: 'number', unit: 'pts', min: 0, max: 12, defaultValue: 0 },
      { id: 'mem', label: 'Oublis mnésiques récents / rendez-vous (5 items, 0 à 15)', type: 'number', unit: 'pts', min: 0, max: 15, defaultValue: 0 },
      { id: 'lang', label: 'Manque du mot / difficultés de langage (3 items, 0 à 9)', type: 'number', unit: 'pts', min: 0, max: 9, defaultValue: 0 },
      { id: 'prax', label: 'Gestes / orientation / objets égarés (3 items, 0 à 9)', type: 'number', unit: 'pts', min: 0, max: 9, defaultValue: 0 },
    ],
    formulaText: 'Somme des 15 items cotés de 0 (jamais) à 3 (très souvent) → total 0 à 45.',
    thresholdsText: '> 15/45 : plainte cognitive significative justifiant un bilan neuropsychologique (MMSE, BREF).',
    referenceText: 'McNair DM, Kahn RJ. Self-assessment of cognitive deficits. Assessment in Geriatric Psychopharmacology. 1983.',
    calculate: (inputs) => {
      const a = parseNum(inputs.att) ?? 0;
      const m = parseNum(inputs.mem) ?? 0;
      const l = parseNum(inputs.lang) ?? 0;
      const p = parseNum(inputs.prax) ?? 0;
      const tot = a + m + l + p;
      const risk: RiskLevel = tot >= 25 ? 'high' : tot > 15 ? 'moderate' : 'low';
      const interp = tot > 15 ? 'Plainte cognitive significative (> 15/45)' : 'Plainte cognitive modérée ou dans les limites usuelles (≤ 15/45)';
      return {
        valid: true,
        primaryValue: `${roundNum(tot, 0)} / 45`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Échelle de Mac Nair (15 items) : ${roundNum(tot, 0)}/45 (${interp})`,
      };
    },
  },
  {
    id: 'macocha',
    title: 'Score MACOCHA (Intubation difficile en réanimation)',
    shortTitle: 'MACOCHA',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Prédiction de l’intubation difficile chez le patient de réanimation (De Jong 2013).',
    keywords: ['macocha', 'intubation difficile', 'mallampati', 'réanimation', 'voies aériennes'],
    fields: [
      { id: 'mall', label: 'Mallampati III ou IV (+5 pts)', type: 'checkbox', defaultValue: false },
      { id: 'saos', label: 'Syndrome d’apnées obstructives du sommeil (SAOS) (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'cerv', label: 'Mobilité du rachis cervical réduite (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'bouche', label: 'Ouverture de bouche < 3 cm (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'coma', label: 'Coma (Glasgow < 8) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'hypox', label: 'Hypoxémie sévère (SpO2 < 80 %) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'non_anesth', label: 'Opérateur non anesthésiste (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme de 0 à 12 points (facteurs patient, pathologie et opérateur).',
    thresholdsText: '0–2 : risque faible. ≥ 3 : risque élevé d’intubation difficile (préparer vidéolaryngoscope / aide).',
    referenceText: 'De Jong A et al. Early identification of patients at risk for difficult intubation in the ICU (MACOCHA score). AJRCCM. 2013.',
    calculate: (inputs) => {
      const pts =
        (isChecked(inputs.mall) ? 5 : 0) +
        (isChecked(inputs.saos) ? 2 : 0) +
        (isChecked(inputs.cerv) ? 1 : 0) +
        (isChecked(inputs.bouche) ? 1 : 0) +
        (isChecked(inputs.coma) ? 1 : 0) +
        (isChecked(inputs.hypox) ? 1 : 0) +
        (isChecked(inputs.non_anesth) ? 1 : 0);
      const risk: RiskLevel = pts >= 3 ? 'high' : pts >= 1 ? 'moderate' : 'low';
      const interp = pts >= 3 ? 'Risque élevé d’intubation difficile (≥ 3) — Stratégie sécurisée requise' : 'Risque faible d’intubation difficile (< 3)';
      return {
        valid: true,
        primaryValue: `${pts} / 12`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Score MACOCHA : ${pts}/12 — ${interp}`,
      };
    },
  },
  {
    id: 'maddrey',
    title: 'Score discriminant de Maddrey (Hépatite alcoolique)',
    shortTitle: 'Maddrey',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Évaluation de la sévérité d’une hépatite alcoolique aiguë et de l’indication à une corticothérapie.',
    keywords: ['maddrey', 'hépatite alcoolique', 'bilirubine', 'tp', 'cirrhose'],
    fields: [
      { id: 'tp_pat', label: 'Temps de Quick (TQ) du patient', type: 'number', unit: 'sec', min: 8, max: 120, step: 0.1, defaultValue: 18 },
      { id: 'tp_tem', label: 'Temps de Quick (TQ) témoin', type: 'number', unit: 'sec', min: 8, max: 20, step: 0.1, defaultValue: 12 },
      { id: 'bili', label: 'Bilirubine totale', type: 'number', unit: 'µmol/L', min: 1, max: 1200, step: 1, defaultValue: 120 },
    ],
    formulaText: 'DF = 4,6 × (TQ patient − TQ témoin) + (Bilirubine µmol/L / 17,1).',
    thresholdsText: '≥ 32 : hépatite alcoolique aiguë sévère (corticothérapie discutée, évaluation Lille à J7).',
    referenceText: 'Maddrey WC et al. Corticosteroid therapy of alcoholic hepatitis. Gastroenterology. 1978.',
    calculate: (inputs) => {
      const p = parseNum(inputs.tp_pat);
      const t = parseNum(inputs.tp_tem);
      const b = parseNum(inputs.bili);
      if (p === null || t === null || b === null || b <= 0) return invalidResult('Saisir TQ patient, TQ témoin et bilirubine.');
      const df = 4.6 * (p - t) + b / 17.1;
      const risk: RiskLevel = df >= 32 ? 'high' : df >= 20 ? 'moderate' : 'low';
      const interp = df >= 32 ? 'Hépatite alcoolique aiguë SÉVÈRE (≥ 32) — Mortalité élevée, corticothérapie à discuter' : 'Hépatite alcoolique non sévère (< 32)';
      return {
        valid: true,
        primaryValue: roundNum(df, 1),
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Score de Maddrey : ${roundNum(df, 1)} (${df >= 32 ? 'forme sévère ≥ 32' : 'non sévère < 32'})`,
      };
    },
  },
  {
    id: 'mdo_france',
    title: 'Maladies à Déclaration Obligatoire (MDO France)',
    shortTitle: 'MDO France',
    category: 'hemato_infectio_rhumato_divers',
    type: 'reference',
    description: 'Référentiel des 38 maladies à déclaration obligatoire auprès de l’ARS (signalement urgent + notification).',
    keywords: ['mdo', 'déclaration obligatoire', 'ars', 'santé publique', 'méningite', 'tuberculose'],
    fields: [
      {
        id: 'patho',
        label: 'Pathologie suspectée ou confirmée',
        type: 'select',
        defaultValue: 'iim',
        options: [
          { value: 'iim', label: 'Infection invasive à méningocoque (IIM) — Signalement sans délai' },
          { value: 'rougeole', label: 'Rougeole — Signalement sans délai' },
          { value: 'tb', label: 'Tuberculose — Notification ARS' },
          { value: 'tiac', label: 'TIAC (Toxi-infection alimentaire collective) — Sans délai' },
          { value: 'legio', label: 'Légionellose — Sans délai' },
          { value: 'vhb_a', label: 'Hépatite A aiguë / Hépatite B aiguë' },
          { value: 'vih', label: 'Infection VIH / SIDA — Notification anonyme' },
          { value: 'fievre_hemo', label: 'Fièvres hémorragiques / Arboviroses (Dengue, Chik, Zika, West Nile)' },
          { value: 'botulisme', label: 'Botulisme / Charbon / Peste / Tularémie / Rage — Sans délai' },
          { value: 'saturnisme', label: 'Saturnisme chez l’enfant mineur' },
          { value: 'autre_mdo', label: 'Listériose / Diphtérie / Tétanos / Brucellose / Poliomyélite / Leptospirose' },
        ],
      },
      { id: 'urgent', label: 'Cas groupés ou risque épidémique immédiat (appel astreinte ARS)', type: 'checkbox', defaultValue: true },
    ],
    formulaText: '2 temps réglementaires : signalement immédiat (téléphone/fax ARS) pour prévention urgente + fiche de notification.',
    thresholdsText: 'MDO : obligation légale de tout médecin ou biologiste constatant le cas (Code de la santé publique).',
    referenceText: 'Santé publique France — Liste officielle des Maladies à Déclaration Obligatoire (MDO).',
    calculate: (inputs) => {
      const p = String(inputs.patho || 'iim');
      const urg = isChecked(inputs.urgent);
      const urgentSet = new Set(['iim', 'rougeole', 'tiac', 'legio', 'fievre_hemo', 'botulisme', 'autre_mdo']);
      const isUrg = urgentSet.has(p) || urg;
      return {
        valid: true,
        primaryValue: isUrg ? 'Signalement ARS SANS DÉLAI + Notification' : 'Fiche de notification ARS obligatoire',
        interpretation: isUrg
          ? 'Contacter immédiatement l’astreinte ARS (mesures prophylactiques autour du cas : antibioprophylaxie, vaccination, isolement) puis adresser la fiche Cerfa.'
          : 'Adresser la fiche de notification MDO (Cerfa dédié) à l’ARS.',
        riskLevel: isUrg ? 'high' : 'info',
        clinicalSummaryLine: `MDO (${p}) : ${isUrg ? 'signalement immédiat ARS + fiche de notification' : 'notification ARS'}`,
      };
    },
  },
  {
    id: 'malinas',
    title: 'Score de Malinas (Imminence d’accouchement)',
    shortTitle: 'Malinas',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Aide à la décision de transport vs accouchement sur place en régulation / SMUR.',
    keywords: ['malinas', 'accouchement', 'obstétrique', 'smur', 'contractions'],
    fields: [
      {
        id: 'parite',
        label: 'Parité (nombre d’accouchements antérieurs)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Primipare (1er enfant)' },
          { value: '1', label: '1 — Deuxième pare' },
          { value: '2', label: '2 — Multipare (≥ 3e enfant)' },
        ],
      },
      {
        id: 'travail',
        label: 'Durée du travail',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — < 3 heures' },
          { value: '1', label: '1 — 3 à 5 heures' },
          { value: '2', label: '2 — ≥ 6 heures' },
        ],
      },
      {
        id: 'duree_cu',
        label: 'Durée des contractions',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — < 1 minute' },
          { value: '1', label: '1 — 1 minute' },
          { value: '2', label: '2 — > 1 minute' },
        ],
      },
      {
        id: 'intervalle_cu',
        label: 'Intervalle entre les contractions',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — > 5 minutes' },
          { value: '1', label: '1 — 3 à 5 minutes' },
          { value: '2', label: '2 — < 3 minutes' },
        ],
      },
      {
        id: 'pde',
        label: 'Perte des eaux',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Non (poche intacte)' },
          { value: '1', label: '1 — Récente (< 1 heure)' },
          { value: '2', label: '2 — Ancienne (> 1 heure)' },
        ],
      },
      { id: 'poussee', label: 'Envie de pousser / présentation visible (Malinas +)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme des 5 items cotés 0 à 2 (score 0–10) + signe d’expulsion imminente.',
    thresholdsText: '≤ 5 : transport possible si délai court. ≥ 6 ou envie de pousser : accouchement imminent sur place.',
    referenceText: 'Malinas Y, Bourbon JL. Régulation obstétricale préhospitalière. SAMU de France.',
    calculate: (inputs) => {
      const pts =
        Number(inputs.parite || 0) +
        Number(inputs.travail || 0) +
        Number(inputs.duree_cu || 0) +
        Number(inputs.intervalle_cu || 0) +
        Number(inputs.pde || 0);
      const poussee = isChecked(inputs.poussee);
      const risk: RiskLevel = pts >= 6 || poussee ? 'high' : pts >= 4 ? 'moderate' : 'low';
      const interp = poussee || pts >= 6 ? 'Accouchement IMMINENT — Préparer accouchement sur place' : pts >= 4 ? 'Travail avancé — Évaluer délai maternité' : 'Transport envisageable vers la maternité';
      return {
        valid: true,
        primaryValue: `${pts} / 10${poussee ? ' (+ envie de pousser)' : ''}`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Score de Malinas : ${pts}/10${poussee ? ' + envie de pousser' : ''} — ${interp}`,
      };
    },
  },
  {
    id: 'mallampati',
    title: 'Classification de Mallampati (modifiée Samsoon & Young)',
    shortTitle: 'Mallampati',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Évaluation anatomique de la visibilité oropharyngée prédictive de difficulté d’intubation.',
    keywords: ['mallampati', 'intubation', 'anesthésie', 'voies aériennes'],
    fields: [
      {
        id: 'classe',
        label: 'Visibilité bouche ouverte, langue tirée, sans phonation',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Classe I — Luette, piliers du voile et palais mou entièrement visibles' },
          { value: '2', label: 'Classe II — Palais mou et luette visibles (base piliers masquée)' },
          { value: '3', label: 'Classe III — Seul le palais mou et la base de la luette sont visibles' },
          { value: '4', label: 'Classe IV — Seul le palais dur est visible (luette invisible)' },
        ],
      },
    ],
    formulaText: '4 classes anatomiques (I à IV) examinées patient assis.',
    thresholdsText: 'Classes III et IV : facteur prédictif d’intubation et de ventilation au masque difficiles.',
    referenceText: 'Mallampati SR et al. A clinical sign to predict difficult tracheal intubation. Can Anaesth Soc J. 1985.',
    calculate: (inputs) => {
      const c = String(inputs.classe || '1');
      const map: Record<string, { label: string; desc: string; risk: RiskLevel }> = {
        '1': { label: 'Mallampati I', desc: 'Intubation prévue facile', risk: 'normal' },
        '2': { label: 'Mallampati II', desc: 'Exposition habituellement favorable', risk: 'low' },
        '3': { label: 'Mallampati III', desc: 'Risque accru d’intubation difficile', risk: 'moderate' },
        '4': { label: 'Mallampati IV', desc: 'Risque élevé d’intubation difficile', risk: 'high' },
      };
      const m = map[c] || map['1'];
      return {
        valid: true,
        primaryValue: m.label,
        interpretation: m.desc,
        riskLevel: m.risk,
        clinicalSummaryLine: `${m.label} (${m.desc})`,
      };
    },
  },
  {
    id: 'mannheim_peritonitis',
    title: 'Index de Péritonite de Mannheim (MPI)',
    shortTitle: 'Mannheim (MPI)',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Pronostic de mortalité post-opératoire des péritonites aiguës.',
    keywords: ['mannheim', 'mpi', 'péritonite', 'chirurgie digestive', 'mortalité'],
    fields: [
      { id: 'age50', label: 'Âge > 50 ans (+5 pts)', type: 'checkbox', defaultValue: false },
      { id: 'femme', label: 'Sexe féminin (+5 pts)', type: 'checkbox', defaultValue: false },
      { id: 'defaillance', label: 'Défaillance d’organe (rein, choc, occlusion > 24 h, PaO2/FiO2) (+7 pts)', type: 'checkbox', defaultValue: false },
      { id: 'malignite', label: 'Néoplasie maligne (+4 pts)', type: 'checkbox', defaultValue: false },
      { id: 'duree24', label: 'Évolution pré-opératoire > 24 h (+4 pts)', type: 'checkbox', defaultValue: false },
      { id: 'non_colique', label: 'Origine NON colique de la péritonite (+4 pts)', type: 'checkbox', defaultValue: false },
      { id: 'diffuse', label: 'Péritonite généralisée / diffuse (+6 pts)', type: 'checkbox', defaultValue: false },
      {
        id: 'exsudat',
        label: 'Aspect de l’exsudat péritonéal',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Clair (0 pt)' },
          { value: '6', label: 'Trouble / purulent (+6 pts)' },
          { value: '12', label: 'Fécaloïde (+12 pts)' },
        ],
      },
    ],
    formulaText: 'Score de 0 à 47 points.',
    thresholdsText: '< 21 : mortalité < 5 %. 21–29 : mortalité ~29 %. > 29 (ou ≥ 26) : mortalité élevée (> 50 %).',
    referenceText: 'Linder MM et al. The Mannheim peritonitis index. Chirurg. 1987.',
    calculate: (inputs) => {
      const pts =
        (isChecked(inputs.age50) ? 5 : 0) +
        (isChecked(inputs.femme) ? 5 : 0) +
        (isChecked(inputs.defaillance) ? 7 : 0) +
        (isChecked(inputs.malignite) ? 4 : 0) +
        (isChecked(inputs.duree24) ? 4 : 0) +
        (isChecked(inputs.non_colique) ? 4 : 0) +
        (isChecked(inputs.diffuse) ? 6 : 0) +
        Number(inputs.exsudat || 0);
      const risk: RiskLevel = pts > 29 ? 'high' : pts >= 21 ? 'moderate' : 'low';
      const interp = pts > 29 ? 'Risque majeur de mortalité (> 50 %)' : pts >= 21 ? 'Risque intermédiaire (mortalité ~29 %)' : 'Risque faible de mortalité (< 5 %)';
      return {
        valid: true,
        primaryValue: `${pts} / 47`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `MPI (Mannheim) : ${pts}/47 — ${interp}`,
      };
    },
  },
  {
    id: 'manning',
    title: 'Critères de Manning (Syndrome de l’intestin irritable)',
    shortTitle: 'Manning',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Critères cliniques historiques d’aide au diagnostic positif du syndrome de l’intestin irritable (SII).',
    keywords: ['manning', 'sii', 'intestin irritable', 'colopathie', 'gastro'],
    fields: [
      { id: 'm1', label: 'Douleur abdominale soulagée par la défécation (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'm2', label: 'Selles plus fréquentes lors de la douleur (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'm3', label: 'Selles plus molles lors de la douleur (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'm4', label: 'Distension / ballonnement abdominal visible (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'm5', label: 'Émission de glaires / mucus (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'm6', label: 'Sensation d’évacuation rectale incomplète (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme des 6 critères (0 à 6).',
    thresholdsText: '≥ 3 critères : forte probabilité de syndrome de l’intestin irritable (en l’absence de signes d’alarme).',
    referenceText: 'Manning AP et al. Towards positive diagnosis of the irritable bowel. BMJ. 1978.',
    calculate: (inputs) => {
      const pts = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].reduce((acc, k) => acc + (isChecked(inputs[k]) ? 1 : 0), 0);
      const risk: RiskLevel = pts >= 3 ? 'moderate' : 'low';
      const interp = pts >= 3 ? 'Critères de Manning positifs (≥ 3/6) — Évocateur de SII' : 'Moins de 3 critères — SII moins typique';
      return {
        valid: true,
        primaryValue: `${pts} / 6`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Critères de Manning : ${pts}/6 (${pts >= 3 ? 'évocateur de SII' : 'non concluant'})`,
      };
    },
  },
  {
    id: 'mascc',
    title: 'Score MASCC (Neutropénie fébrile)',
    shortTitle: 'MASCC',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Identification des patients à faible risque de complications lors d’une neutropénie fébrile post-chimiothérapie.',
    keywords: ['mascc', 'neutropénie fébrile', 'oncologie', 'hématologie', 'fièvre'],
    supportsVitalAutoFill: true,
    fields: [
      {
        id: 'symptomes',
        label: 'Gravité des symptômes à l’admission',
        type: 'select',
        defaultValue: '5',
        options: [
          { value: '5', label: 'Asymptomatique ou symptômes légers (+5 pts)' },
          { value: '3', label: 'Symptômes modérés (+3 pts)' },
          { value: '0', label: 'Symptômes sévères (0 pt)' },
        ],
      },
      { id: 'no_hypo', label: 'Absence d’hypotension (PAS > 90 mmHg) (+5 pts)', type: 'checkbox', defaultValue: true },
      { id: 'no_bpco', label: 'Absence de BPCO (+4 pts)', type: 'checkbox', defaultValue: true },
      { id: 'tumeur', label: 'Tumeur solide OU hémopathie sans antécédent d’infection fongique (+4 pts)', type: 'checkbox', defaultValue: true },
      { id: 'no_desh', label: 'Absence de déshydratation nécessitant perfusion IV (+3 pts)', type: 'checkbox', defaultValue: true },
      { id: 'externe', label: 'Patient non hospitalisé lors du début de la fièvre (+3 pts)', type: 'checkbox', defaultValue: true },
      { id: 'age', label: 'Âge du patient (< 60 ans = +2 pts)', type: 'number', unit: 'ans', min: 15, max: 110, defaultValue: 55, patientPrefillKey: 'age' },
    ],
    formulaText: 'Score de 0 à 26 points (score élevé = pronostic favorable).',
    thresholdsText: '≥ 21 : faible risque de complication (< 5 %) — Traitement oral / ambulatoire envisageable. < 21 : haut risque (hospitalisation + ATB IV).',
    referenceText: 'Klastersky J et al. The Multinational Association for Supportive Care in Cancer risk index. J Clin Oncol. 2000.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      if (age === null) return invalidResult('Renseigner l’âge.');
      const pts =
        Number(inputs.symptomes || 0) +
        (isChecked(inputs.no_hypo) ? 5 : 0) +
        (isChecked(inputs.no_bpco) ? 4 : 0) +
        (isChecked(inputs.tumeur) ? 4 : 0) +
        (isChecked(inputs.no_desh) ? 3 : 0) +
        (isChecked(inputs.externe) ? 3 : 0) +
        (age < 60 ? 2 : 0);
      const risk: RiskLevel = pts >= 21 ? 'low' : 'high';
      const interp = pts >= 21 ? 'Faible risque de complication (MASCC ≥ 21) — Prise en charge ambulatoire discutable' : 'Haut risque de complication (MASCC < 21) — Hospitalisation et ATB IV urgente';
      return {
        valid: true,
        primaryValue: `${pts} / 26`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Score MASCC : ${pts}/26 — ${pts >= 21 ? 'faible risque (≥ 21)' : 'haut risque (< 21)'}`,
      };
    },
  },
  {
    id: 'masse_grasse_durnin',
    title: 'Masse grasse corporelle (Durnin & Womersley)',
    shortTitle: 'Masse grasse',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Estimation du pourcentage de masse grasse par la méthode des 4 plis cutanés et équation de Siri.',
    keywords: ['masse grasse', 'durnin', 'womersley', 'plis cutanés', 'siri', 'nutrition'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'select', defaultValue: 'M', patientPrefillKey: 'sexe', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }] },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 16, max: 90, defaultValue: 35, patientPrefillKey: 'age' },
      { id: 'poids', label: 'Poids (optionnel pour masse en kg)', type: 'number', unit: 'kg', min: 25, max: 250, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'biceps', label: 'Pli bicipital', type: 'number', unit: 'mm', min: 1, max: 80, step: 0.5, defaultValue: 8 },
      { id: 'triceps', label: 'Pli tricipital', type: 'number', unit: 'mm', min: 1, max: 80, step: 0.5, defaultValue: 12 },
      { id: 'subscap', label: 'Pli sous-scapulaire', type: 'number', unit: 'mm', min: 1, max: 80, step: 0.5, defaultValue: 14 },
      { id: 'suprail', label: 'Pli supra-iliaque', type: 'number', unit: 'mm', min: 1, max: 80, step: 0.5, defaultValue: 16 },
    ],
    formulaText: 'D = C − M × log10(Σ4 plis) selon âge et sexe (Durnin & Womersley 1974), puis %MG = (4,95 / D − 4,50) × 100 (Siri).',
    thresholdsText: 'Normes adultes indicatives : Homme 10–20 % | Femme 18–28 %.',
    referenceText: 'Durnin JV, Womersley J. Body fat assessed from total body density and its estimation from skinfold thickness. Br J Nutr. 1974.',
    calculate: (inputs) => {
      const sexe = String(inputs.sexe || 'M') === 'F' ? 'F' : 'M';
      const age = parseNum(inputs.age);
      const poids = parseNum(inputs.poids);
      const b = parseNum(inputs.biceps);
      const t = parseNum(inputs.triceps);
      const ss = parseNum(inputs.subscap);
      const si = parseNum(inputs.suprail);
      if (age === null || b === null || t === null || ss === null || si === null) return invalidResult('Renseigner âge et 4 plis cutanés.');
      const sum = b + t + ss + si;
      if (sum <= 0) return invalidResult('Somme des plis invalide.');
      const logS = Math.log10(sum);
      let c = 1.1631;
      let m = 0.0632;
      if (sexe === 'M') {
        if (age < 20) { c = 1.162; m = 0.063; }
        else if (age < 30) { c = 1.1631; m = 0.0632; }
        else if (age < 40) { c = 1.1422; m = 0.0544; }
        else if (age < 50) { c = 1.162; m = 0.07; }
        else { c = 1.1715; m = 0.0779; }
      } else {
        if (age < 20) { c = 1.1549; m = 0.0678; }
        else if (age < 30) { c = 1.1599; m = 0.0717; }
        else if (age < 40) { c = 1.1423; m = 0.0632; }
        else if (age < 50) { c = 1.1333; m = 0.0612; }
        else { c = 1.1339; m = 0.0645; }
      }
      const dens = c - m * logS;
      const pct = (4.95 / dens - 4.5) * 100;
      const mgKg = poids && poids > 0 ? (poids * pct) / 100 : null;
      return {
        valid: true,
        primaryValue: `${roundNum(pct, 1)} %`,
        interpretation: `Densité corporelle : ${roundNum(dens, 4)} g/mL${mgKg !== null ? ` — Masse grasse ≈ ${roundNum(mgKg, 1)} kg` : ''}`,
        riskLevel: 'info',
        clinicalSummaryLine: `Masse grasse (Durnin-Womersley) : ${roundNum(pct, 1)} %${mgKg !== null ? ` (${roundNum(mgKg, 1)} kg)` : ''}`,
      };
    },
  },
  {
    id: 'masse_maigre',
    title: 'Masse maigre (Formules de Boer, James & Hume)',
    shortTitle: 'Masse maigre',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Estimation de la masse non grasse (Lean Body Mass) utilisée en pharmacologie et anesthésie (propofol, morphiniques).',
    keywords: ['masse maigre', 'lean body mass', 'boer', 'james', 'hume', 'pharmacologie'],
    supportsVitalAutoFill: true,
    variants: [
      { value: 'boer', label: 'Formule de Boer (1984)' },
      { value: 'james', label: 'Formule de James (1976)' },
      { value: 'hume', label: 'Formule de Hume (1966)' },
    ],
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'select', defaultValue: 'M', patientPrefillKey: 'sexe', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }] },
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 20, max: 300, defaultValue: 75, patientPrefillKey: 'poids' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 100, max: 230, defaultValue: 175 },
    ],
    formulaText: 'Boer H : 0,407×P + 0,267×T − 19,2 ; F : 0,252×P + 0,473×T − 48,3.',
    thresholdsText: 'Utile pour ajustement posologique chez le sujet obèse (attention : formule de James plafonne/baisse aux obésités extrêmes).',
    referenceText: 'Boer P. Estimated lean body mass as an index for normalization of body fluid volumes. Am J Physiol. 1984.',
    calculate: (inputs, variant = 'boer') => {
      const sexe = String(inputs.sexe || 'M') === 'F' ? 'F' : 'M';
      const p = parseNum(inputs.poids);
      const t = parseNum(inputs.taille);
      if (p === null || t === null || p <= 0 || t <= 0) return invalidResult('Renseigner poids et taille.');
      let lbm = 0;
      if (variant === 'james') {
        lbm = sexe === 'M' ? 1.1 * p - 128 * Math.pow(p / t, 2) : 1.07 * p - 148 * Math.pow(p / t, 2);
      } else if (variant === 'hume') {
        lbm = sexe === 'M' ? 0.3281 * p + 0.33929 * t - 29.5336 : 0.29569 * p + 0.41813 * t - 43.2933;
      } else {
        lbm = sexe === 'M' ? 0.407 * p + 0.267 * t - 19.2 : 0.252 * p + 0.473 * t - 48.3;
      }
      const pct = (lbm / p) * 100;
      return {
        valid: true,
        primaryValue: `${roundNum(lbm, 1)} kg`,
        interpretation: `Soit ${roundNum(pct, 1)} % du poids total (formule de ${variant.charAt(0).toUpperCase() + variant.slice(1)})`,
        riskLevel: 'info',
        clinicalSummaryLine: `Masse maigre (${variant}) : ${roundNum(lbm, 1)} kg (${roundNum(pct, 1)} % du poids)`,
      };
    },
  },
  {
    id: 'masters_tc',
    title: 'Règle de Masters (Traumatisme crânien)',
    shortTitle: 'Masters (TC)',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Stratification clinique du risque de lésion intracrânienne après traumatisme crânien et indication d’imagerie.',
    keywords: ['masters', 'traumatisme crânien', 'tc', 'scanner', 'tdm'],
    fields: [
      { id: 'focal', label: 'Signes neurologiques focaux, anisocorie ou trouble conscience (GCS < 15)', type: 'checkbox', defaultValue: false },
      { id: 'embarrure', label: 'Plaie pénétrante, embarrure ou signe de fracture de base du crâne', type: 'checkbox', defaultValue: false },
      { id: 'pc', label: 'Perte de connaissance initiale ou amnésie des faits', type: 'checkbox', defaultValue: false },
      { id: 'vom', label: 'Céphalées progressives, vomissements (≥ 2) ou convulsions post-TC', type: 'checkbox', defaultValue: false },
      { id: 'atcd', label: 'Trouble coagulation / AVK-AOD / intoxication / enfant < 2 ans / polytraumatisme', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Classification en 3 groupes de risque (Groupe 1 faible, Groupe 2 modéré, Groupe 3 élevé).',
    thresholdsText: 'Groupe 1 (aucun signe) : retour avec consignes. Groupe 2 (PC, vomissements, anticoagulants...) : TDM ou surveillance. Groupe 3 (déficit focal/GCS<15/embarrure) : TDM immédiat + avis neurochir.',
    referenceText: 'Masters SJ et al. Skull x-ray examinations after head trauma. N Engl J Med. 1987.',
    calculate: (inputs) => {
      const g3 = isChecked(inputs.focal) || isChecked(inputs.embarrure);
      const g2 = isChecked(inputs.pc) || isChecked(inputs.vom) || isChecked(inputs.atcd);
      if (g3) {
        return {
          valid: true,
          primaryValue: 'Groupe 3 — Risque ÉLEVÉ',
          interpretation: 'TDM cérébral en urgence immédiate + surveillance neurochirurgicale',
          riskLevel: 'high',
          clinicalSummaryLine: 'Règle de Masters : Groupe 3 (risque élevé — TDM cérébral urgent)',
        };
      }
      if (g2) {
        return {
          valid: true,
          primaryValue: 'Groupe 2 — Risque MODÉRÉ',
          interpretation: 'TDM cérébral sans injection indiqué (ou surveillance hospitalière stricte)',
          riskLevel: 'moderate',
          clinicalSummaryLine: 'Règle de Masters : Groupe 2 (risque modéré — TDM cérébral recommandé)',
        };
      }
      return {
        valid: true,
        primaryValue: 'Groupe 1 — Risque FAIBLE',
        interpretation: 'Pas d’indication systématique de TDM — Surveillance à domicile avec consignes écrites',
        riskLevel: 'low',
        clinicalSummaryLine: 'Règle de Masters : Groupe 1 (risque faible)',
      };
    },
  },
  {
    id: 'meds_score',
    title: 'Score MEDS (Mortality in Emergency Department Sepsis)',
    shortTitle: 'MEDS',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Estimation du risque de mortalité à 28 jours chez les patients admis aux urgences pour sepsis suspecté.',
    keywords: ['meds', 'sepsis', 'urgences', 'mortalité', 'infection'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'terminale', label: 'Pathologie rapidement fatale (< 30 jours) (+6 pts)', type: 'checkbox', defaultValue: false },
      { id: 'tachyp', label: 'Tachypnée (> 20/min) ou hypoxie (SpO2 < 90 %) (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'choc', label: 'Choc septique (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'plaq', label: 'Plaquettes < 150 G/L (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'immature', label: 'Polynucléaires neutrophiles immatures (myélémie > 5 %) (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Âge (> 65 ans = +3 pts)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 60, patientPrefillKey: 'age' },
      { id: 'pnp', label: 'Infection respiratoire basse / pneumopathie (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'ehpad', label: 'Résident d’institution / EHPAD (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'consc', label: 'Troubles de conscience (+2 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de 0 à 27 points.',
    thresholdsText: '0–4 : très faible (1,1 %). 5–7 : faible (4,4 %). 8–12 : modéré (9,3 %). 13–15 : élevé (16,1 %). > 15 : très élevé (39 %).',
    referenceText: 'Shapiro NI et al. Mortality in Emergency Department Sepsis (MEDS) score. Crit Care Med. 2003.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 60;
      const pts =
        (isChecked(inputs.terminale) ? 6 : 0) +
        (isChecked(inputs.tachyp) ? 3 : 0) +
        (isChecked(inputs.choc) ? 3 : 0) +
        (isChecked(inputs.plaq) ? 3 : 0) +
        (isChecked(inputs.immature) ? 3 : 0) +
        (age > 65 ? 3 : 0) +
        (isChecked(inputs.pnp) ? 2 : 0) +
        (isChecked(inputs.ehpad) ? 2 : 0) +
        (isChecked(inputs.consc) ? 2 : 0);
      const risk: RiskLevel = pts > 12 ? 'high' : pts >= 8 ? 'moderate' : 'low';
      const mort = pts > 15 ? '~39 %' : pts >= 13 ? '~16 %' : pts >= 8 ? '~9 %' : pts >= 5 ? '~4 %' : '~1 %';
      return {
        valid: true,
        primaryValue: `${pts} / 27`,
        interpretation: `Mortalité estimée à 28 jours : ${mort}`,
        riskLevel: risk,
        clinicalSummaryLine: `Score MEDS : ${pts}/27 (mortalité J28 estimée ${mort})`,
      };
    },
  },
  {
    id: 'meld',
    title: 'Scores MELD & MELD-Na (Cirrhose / Transplantation)',
    shortTitle: 'MELD / MELD-Na',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Pronostic à 3 mois des cirrhoses avancées et score d’attribution des greffons hépatiques.',
    keywords: ['meld', 'meld-na', 'cirrhose', 'greffe hépatique', 'bilirubine', 'inr'],
    fields: [
      { id: 'bili', label: 'Bilirubine totale', type: 'number', unit: 'µmol/L', min: 1, max: 1500, step: 1, defaultValue: 34 },
      { id: 'inr', label: 'INR', type: 'number', unit: 'ratio', min: 0.7, max: 15, step: 0.05, defaultValue: 1.4 },
      { id: 'creat', label: 'Créatininémie', type: 'number', unit: 'µmol/L', min: 15, max: 1200, step: 1, defaultValue: 90 },
      { id: 'na', label: 'Natrémie (pour MELD-Na)', type: 'number', unit: 'mmol/L', min: 105, max: 165, step: 1, defaultValue: 136 },
      { id: 'dialyse', label: '≥ 2 séances d’hémodialyse la semaine passée (créatinine plafonnée à 4 mg/dL)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'MELD = 9,57×ln(Créat mg/dL) + 3,78×ln(Bili mg/dL) + 11,2×ln(INR) + 6,43 (borné 6–40). MELD-Na ajuste selon Na ∈ [125–137].',
    thresholdsText: '< 10 : faible (< 2 %). 10–19 : modéré (~6 %). 20–29 : élevé (~20 %). 30–39 : très élevé (~53 %). ≥ 40 : > 71 %.',
    referenceText: 'Kamath PS et al. A model to predict survival in patients with end-stage liver disease. Hepatology. 2001 ; Kim WR et al. NEJM 2008.',
    calculate: (inputs) => {
      const bUmol = parseNum(inputs.bili);
      const inr = parseNum(inputs.inr);
      const cUmol = parseNum(inputs.creat);
      const na = parseNum(inputs.na);
      if (bUmol === null || inr === null || cUmol === null) return invalidResult('Renseigner bilirubine, INR et créatinine.');
      const bMg = Math.max(1, bUmol / 17.1);
      const inrClamped = Math.max(1, inr);
      let cMg = Math.max(1, cUmol / 88.4);
      if (isChecked(inputs.dialyse) || cMg > 4) cMg = 4;
      const meldRaw = 9.57 * Math.log(cMg) + 3.78 * Math.log(bMg) + 11.2 * Math.log(inrClamped) + 6.43;
      const meld = Math.min(40, Math.max(6, Math.round(meldRaw)));
      let meldNa = meld;
      if (na !== null && meld > 11) {
        const naC = Math.min(137, Math.max(125, na));
        meldNa = Math.round(meld + 1.32 * (137 - naC) - 0.033 * meld * (137 - naC));
        meldNa = Math.min(40, Math.max(6, meldNa));
      }
      const risk: RiskLevel = meldNa >= 20 ? 'high' : meldNa >= 10 ? 'moderate' : 'low';
      const mort = meldNa >= 40 ? '> 71 %' : meldNa >= 30 ? '~53 %' : meldNa >= 20 ? '~20 %' : meldNa >= 10 ? '~6 %' : '< 2 %';
      return {
        valid: true,
        primaryValue: `MELD ${meld} | MELD-Na ${meldNa}`,
        interpretation: `Mortalité estimée à 3 mois : ${mort}`,
        riskLevel: risk,
        metrics: [
          { label: 'MELD classique', value: `${meld}` },
          { label: 'MELD-Na', value: `${meldNa}` },
        ],
        clinicalSummaryLine: `Score MELD : ${meld} | MELD-Na : ${meldNa} (mortalité à 3 mois ${mort})`,
      };
    },
  },
  {
    id: 'mercuriali',
    title: 'Formule de Mercuriali (Pertes sanguines péri-opératoires)',
    shortTitle: 'Mercuriali',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Estimation du volume sanguin perdu en chirurgie orthopédique ou majeure à partir de l’hématocrite pré/post-opératoire.',
    keywords: ['mercuriali', 'pertes sanguines', 'hématocrite', 'chirurgie', 'transfusion'],
    fields: [
      { id: 'vst', label: 'Volume sanguin total du patient (VST)', type: 'number', unit: 'mL', min: 1000, max: 10000, step: 50, defaultValue: 4800 },
      { id: 'ht_pre', label: 'Hématocrite pré-opératoire', type: 'number', unit: '%', min: 15, max: 65, step: 0.5, defaultValue: 42 },
      { id: 'ht_post', label: 'Hématocrite post-opératoire (J3–J5)', type: 'number', unit: '%', min: 10, max: 60, step: 0.5, defaultValue: 32 },
      { id: 'cgr', label: 'Volume de GR transfusés (≈ 200 mL GR purs / CGR)', type: 'number', unit: 'mL GR', min: 0, max: 5000, step: 50, defaultValue: 0 },
    ],
    formulaText: 'Pertes GR purs (mL) = VST × (Hte_pré − Hte_post)/100 + GR_transfusés ; Sang total ≈ Pertes GR / Hte_moyen.',
    thresholdsText: 'Outil d’évaluation des pertes sanguines réelles (occultes + visibles) en chirurgie.',
    referenceText: 'Mercuriali F, Inghilleri G. Proposal of an algorithm to help the choice of the best transfusion strategy. Curr Med Res Opin. 1996.',
    calculate: (inputs) => {
      const vst = parseNum(inputs.vst);
      const pre = parseNum(inputs.ht_pre);
      const post = parseNum(inputs.ht_post);
      const cgr = parseNum(inputs.cgr) ?? 0;
      if (!vst || pre === null || post === null) return invalidResult('Saisir VST, Hte pré-op et Hte post-op.');
      const rbcLoss = vst * ((pre - post) / 100) + cgr;
      const htAvg = (pre + post) / 200;
      const wholeBloodLoss = htAvg > 0 ? rbcLoss / htAvg : 0;
      return {
        valid: true,
        primaryValue: `${roundNum(rbcLoss, 0)} mL GR (${roundNum(wholeBloodLoss, 0)} mL sang)`,
        interpretation: `Pertes érythrocytaires estimées à ${roundNum(rbcLoss, 0)} mL (≈ ${roundNum(wholeBloodLoss, 0)} mL de sang total)`,
        riskLevel: wholeBloodLoss >= 1500 ? 'high' : wholeBloodLoss >= 750 ? 'moderate' : 'info',
        clinicalSummaryLine: `Pertes sanguines (Mercuriali) : ${roundNum(rbcLoss, 0)} mL de GR (~${roundNum(wholeBloodLoss, 0)} mL de sang)`,
      };
    },
  },
  {
    id: 'mews',
    title: 'Score MEWS (Modified Early Warning Score)',
    shortTitle: 'MEWS',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Score d’alerte précoce de dégradation clinique en hospitalisation et aux urgences (Subbe 2001).',
    keywords: ['mews', 'alerte précoce', 'réanimation', 'constantes', 'sepsis'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'pas', label: 'PAS', type: 'number', unit: 'mmHg', min: 30, max: 300, defaultValue: 120, patientPrefillKey: 'pas' },
      { id: 'fc', label: 'FC', type: 'number', unit: 'bpm', min: 15, max: 250, defaultValue: 78, patientPrefillKey: 'fc' },
      { id: 'fr', label: 'FR', type: 'number', unit: '/min', min: 4, max: 70, defaultValue: 16, patientPrefillKey: 'fr' },
      { id: 'temp', label: 'Température', type: 'number', unit: '°C', min: 30, max: 43, step: 0.1, defaultValue: 37, patientPrefillKey: 'temp' },
      {
        id: 'avpu',
        label: 'Conscience (AVPU)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'A — Alerte / éveillé (0 pt)' },
          { value: '1', label: 'V — Réponse à la voix (+1 pt)' },
          { value: '2', label: 'P — Réponse à la douleur (+2 pts)' },
          { value: '3', label: 'U — Aréactif (+3 pts)' },
        ],
      },
    ],
    formulaText: 'Somme de 5 constantes physiologiques (0 à 14 points).',
    thresholdsText: '0–2 : stable. 3–4 : surveillance rapprochée. ≥ 5 : risque critique (appel réanimation / médecin urgent).',
    referenceText: 'Subbe CP et al. Validation of a modified Early Warning Score in medical admissions. QJM. 2001.',
    calculate: (inputs) => {
      const pas = parseNum(inputs.pas);
      const fc = parseNum(inputs.fc);
      const fr = parseNum(inputs.fr);
      const temp = parseNum(inputs.temp);
      if (pas === null || fc === null || fr === null || temp === null) return invalidResult('Renseigner PAS, FC, FR et T°.');
      const pPas = pas <= 70 ? 3 : pas <= 80 ? 2 : pas <= 100 ? 1 : pas >= 200 ? 2 : 0;
      const pFc = fc <= 40 ? 2 : fc <= 50 ? 1 : fc <= 100 ? 0 : fc <= 110 ? 1 : fc <= 129 ? 2 : 3;
      const pFr = fr < 9 ? 2 : fr <= 14 ? 0 : fr <= 20 ? 1 : fr <= 29 ? 2 : 3;
      const pTemp = temp < 35 ? 2 : temp >= 38.5 ? 2 : 0;
      const tot = pPas + pFc + pFr + pTemp + Number(inputs.avpu || 0);
      const risk: RiskLevel = tot >= 5 ? 'high' : tot >= 3 ? 'moderate' : 'low';
      const interp = tot >= 5 ? 'Score critique (≥ 5) — Risque élevé de transfert en réanimation / décès' : tot >= 3 ? 'Score d’alerte modéré (3–4) — Réévaluation médicale rapprochée' : 'Patient cliniquement stable (0–2)';
      return {
        valid: true,
        primaryValue: `${tot} / 14`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Score MEWS : ${tot}/14 — ${interp}`,
      };
    },
  },
  {
    id: 'mgap',
    title: 'Score MGAP (Pronostic traumatisé sévère)',
    shortTitle: 'MGAP',
    category: 'urgences_rea',
    type: 'numeric',
    description: 'Score préhospitalier de mortalité des traumatisés sévères (Mécanisme, Glasgow, Âge, PAS — Sartorius 2010).',
    keywords: ['mgap', 'traumatisme', 'polytraumatisé', 'glasgow', 'samu'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'meca', label: 'Mécanisme du traumatisme', type: 'select', defaultValue: '4', options: [{ value: '4', label: 'Traumatisme fermé (+4 pts)' }, { value: '0', label: 'Traumatisme pénétrant (0 pt)' }] },
      { id: 'gcs', label: 'Score de Glasgow (3 à 15)', type: 'number', unit: 'pts', min: 3, max: 15, defaultValue: 15 },
      { id: 'age', label: 'Âge (< 60 ans = +5 pts)', type: 'number', unit: 'ans', min: 0, max: 115, defaultValue: 40, patientPrefillKey: 'age' },
      { id: 'pas', label: 'Pression artérielle systolique', type: 'number', unit: 'mmHg', min: 20, max: 280, defaultValue: 125, patientPrefillKey: 'pas' },
    ],
    formulaText: 'MGAP = Mécanisme (4/0) + GCS (3–15) + Âge<60 (5/0) + PAS (>120:+5, 60–120:+3, <60:0). Total 3–29.',
    thresholdsText: '23–29 : risque faible (< 5 %). 18–22 : risque modéré (~15 %). < 18 : risque élevé (> 45 % mortalité).',
    referenceText: 'Sartorius D et al. Mechanism, Glasgow Coma Scale, Age, and Arterial Pressure (MGAP). Crit Care Med. 2010.',
    calculate: (inputs) => {
      const gcs = parseNum(inputs.gcs);
      const age = parseNum(inputs.age);
      const pas = parseNum(inputs.pas);
      if (gcs === null || age === null || pas === null) return invalidResult('Saisir GCS, âge et PAS.');
      const pPas = pas > 120 ? 5 : pas >= 60 ? 3 : 0;
      const tot = Number(inputs.meca || 0) + Math.min(15, Math.max(3, gcs)) + (age < 60 ? 5 : 0) + pPas;
      const risk: RiskLevel = tot < 18 ? 'high' : tot <= 22 ? 'moderate' : 'low';
      const interp = tot < 18 ? 'Risque élevé de mortalité (< 18)' : tot <= 22 ? 'Risque intermédiaire (18–22)' : 'Risque faible (23–29)';
      return {
        valid: true,
        primaryValue: `${roundNum(tot, 0)} / 29`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Score MGAP : ${roundNum(tot, 0)}/29 (${interp})`,
      };
    },
  },
  {
    id: 'mms_mmse',
    title: 'MMSE / MMS (Mini-Mental State Examination de Folstein)',
    shortTitle: 'MMSE (Folstein)',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Dépistage standardisé des troubles cognitifs et suivi évolutif des démences (GRECO / Folstein).',
    keywords: ['mmse', 'mms', 'folstein', 'démence', 'alzheimer', 'cognitif'],
    fields: [
      { id: 'orient_t', label: 'Orientation temporelle (0–5)', type: 'number', unit: '/5', min: 0, max: 5, defaultValue: 5 },
      { id: 'orient_s', label: 'Orientation spatiale (0–5)', type: 'number', unit: '/5', min: 0, max: 5, defaultValue: 5 },
      { id: 'app', label: 'Apprentissage / 3 mots (0–3)', type: 'number', unit: '/3', min: 0, max: 3, defaultValue: 3 },
      { id: 'att', label: 'Attention et calcul (100−7 ou MONDE) (0–5)', type: 'number', unit: '/5', min: 0, max: 5, defaultValue: 5 },
      { id: 'rap', label: 'Rappel des 3 mots (0–3)', type: 'number', unit: '/3', min: 0, max: 3, defaultValue: 3 },
      { id: 'lang', label: 'Langage et praxies constructives (0–9)', type: 'number', unit: '/9', min: 0, max: 9, defaultValue: 9 },
    ],
    formulaText: 'Total de 0 à 30 points (interpréter selon niveau socio-culturel / scolarisation).',
    thresholdsText: '27–30 : normal. 21–26 : trouble léger. 10–20 : démence modérée. < 10 : démence sévère (seuil pathologique usuel < 24).',
    referenceText: 'Folstein MF et al. "Mini-mental state". A practical method for grading the cognitive state. J Psychiatr Res. 1975.',
    calculate: (inputs) => {
      const tot =
        (parseNum(inputs.orient_t) ?? 0) +
        (parseNum(inputs.orient_s) ?? 0) +
        (parseNum(inputs.app) ?? 0) +
        (parseNum(inputs.att) ?? 0) +
        (parseNum(inputs.rap) ?? 0) +
        (parseNum(inputs.lang) ?? 0);
      const risk: RiskLevel = tot < 18 ? 'high' : tot < 24 ? 'moderate' : 'normal';
      const interp = tot < 10 ? 'Altération cognitive sévère (< 10)' : tot <= 20 ? 'Altération modérée (10–20)' : tot <= 26 ? 'Altération légère / à confronter au niveau culturel (21–26)' : 'Fonctions cognitives préservées (27–30)';
      return {
        valid: true,
        primaryValue: `${roundNum(tot, 0)} / 30`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `MMSE : ${roundNum(tot, 0)}/30 — ${interp}`,
      };
    },
  },
  {
    id: 'mna',
    title: 'MNA — Mini Nutritional Assessment (Dépistage MNA-SF)',
    shortTitle: 'MNA-SF',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Dépistage de la dénutrition chez la personne âgée (≥ 65 ans) — Version courte MNA-SF sur 14 points.',
    keywords: ['mna', 'dénutrition', 'gériatrie', 'personne âgée', 'nutrition'],
    supportsVitalAutoFill: true,
    fields: [
      {
        id: 'appetit',
        label: 'Diminution de la prise alimentaire (3 derniers mois)',
        type: 'select',
        defaultValue: '2',
        options: [
          { value: '2', label: '2 — Aucune diminution' },
          { value: '1', label: '1 — Diminution modérée' },
          { value: '0', label: '0 — Diminution sévère' },
        ],
      },
      {
        id: 'perte_poids',
        label: 'Perte de poids récente (< 3 mois)',
        type: 'select',
        defaultValue: '3',
        options: [
          { value: '3', label: '3 — Pas de perte de poids' },
          { value: '2', label: '2 — Ne sait pas' },
          { value: '1', label: '1 — Perte de 1 à 3 kg' },
          { value: '0', label: '0 — Perte > 3 kg' },
        ],
      },
      {
        id: 'mobilite',
        label: 'Motricité',
        type: 'select',
        defaultValue: '2',
        options: [
          { value: '2', label: '2 — Sort du domicile' },
          { value: '1', label: '1 — Autonome à l’intérieur mais ne sort pas' },
          { value: '0', label: '0 — Lit ou fauteuil' },
        ],
      },
      { id: 'stress', label: 'Maladie aiguë ou stress psychologique (< 3 mois) (Non=+2, Oui=0)', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — Non' }, { value: '0', label: '0 — Oui' }] },
      {
        id: 'neuro',
        label: 'Problèmes neuropsychologiques',
        type: 'select',
        defaultValue: '2',
        options: [
          { value: '2', label: '2 — Pas de trouble' },
          { value: '1', label: '1 — Démence modérée' },
          { value: '0', label: '0 — Démence ou dépression sévère' },
        ],
      },
      { id: 'imc', label: 'IMC (≥23 = +3 | 21–22,9 = +2 | 19–20,9 = +1 | <19 = 0)', type: 'number', unit: 'kg/m²', min: 10, max: 60, step: 0.1, defaultValue: 23.5, patientPrefillKey: 'imc' },
    ],
    formulaText: 'Score MNA-SF de 0 à 14 points.',
    thresholdsText: '12–14 : état nutritionnel normal. 8–11 : risque de dénutrition. 0–7 : dénutrition avérée.',
    referenceText: 'Kaiser MJ et al. Validation of the Mini Nutritional Assessment short-form (MNA-SF). J Nutr Health Aging. 2009.',
    calculate: (inputs) => {
      const imc = parseNum(inputs.imc) ?? 23;
      const pImc = imc >= 23 ? 3 : imc >= 21 ? 2 : imc >= 19 ? 1 : 0;
      const tot = Number(inputs.appetit || 0) + Number(inputs.perte_poids || 0) + Number(inputs.mobilite || 0) + Number(inputs.stress || 0) + Number(inputs.neuro || 0) + pImc;
      const risk: RiskLevel = tot <= 7 ? 'high' : tot <= 11 ? 'moderate' : 'normal';
      const interp = tot <= 7 ? 'Dénutrition avérée (0–7)' : tot <= 11 ? 'À risque de dénutrition (8–11)' : 'État nutritionnel normal (12–14)';
      return {
        valid: true,
        primaryValue: `${tot} / 14`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `MNA-SF : ${tot}/14 — ${interp}`,
      };
    },
  },
  {
    id: 'mrc_musculaire',
    title: 'Échelle MRC (Testing musculaire & MRC Sum Score)',
    shortTitle: 'MRC musculaire',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Cotation analytique de la force musculaire (0–5) et score somme de réanimation (/60).',
    keywords: ['mrc', 'force musculaire', 'neuromyopathie', 'déficit moteur', 'testing'],
    fields: [
      {
        id: 'cotation',
        label: 'Cotation du groupe musculaire testé (0 à 5)',
        type: 'radio',
        defaultValue: '5',
        options: [
          { value: '0', label: '0 — Aucune contraction visible ni palpable' },
          { value: '1', label: '1 — Contraction visible/palpable sans mouvement' },
          { value: '2', label: '2 — Mouvement actif en apesanteur (sans gravité)' },
          { value: '3', label: '3 — Mouvement actif contre la pesanteur (sans résistance)' },
          { value: '4', label: '4 — Mouvement actif contre pesanteur et résistance modérée' },
          { value: '5', label: '5 — Force musculaire normale' },
        ],
      },
      { id: 'sum_score', label: 'MRC Sum Score optionnel (6 groupes bilatéraux, 0–60 ; < 48 = faiblesse acquise en réa)', type: 'number', unit: '/60', min: 0, max: 60, defaultValue: 60 },
    ],
    formulaText: 'Échelle MRC analytique 0–5 ; MRC-SS = somme de 12 groupes musculaires (0–60).',
    thresholdsText: 'MRC-SS < 48/60 : faiblesse musculaire acquise en réanimation (< 36 = forme sévère).',
    referenceText: 'Medical Research Council. Aids to the Examination of the Peripheral Nervous System. 1976 ; Kleyweg RP et al. Muscle Nerve. 1991.',
    calculate: (inputs) => {
      const c = String(inputs.cotation || '5');
      const ss = parseNum(inputs.sum_score);
      const risk: RiskLevel = Number(c) <= 2 || (ss !== null && ss < 36) ? 'high' : Number(c) <= 4 || (ss !== null && ss < 48) ? 'moderate' : 'normal';
      const ssTxt = ss !== null ? ` | MRC Sum Score : ${roundNum(ss, 0)}/60 (${ss < 48 ? 'faiblesse acquise < 48' : 'normal'})` : '';
      return {
        valid: true,
        primaryValue: `MRC ${c}/5${ss !== null ? ` (SS ${roundNum(ss, 0)}/60)` : ''}`,
        interpretation: `Force segmentaire cotée ${c}/5${ssTxt}`,
        riskLevel: risk,
        clinicalSummaryLine: `Testing MRC : ${c}/5${ssTxt}`,
      };
    },
  },
  {
    id: 'mmrc_dyspnee',
    title: 'Échelle de dyspnée mMRC (Modified Medical Research Council)',
    shortTitle: 'mMRC (Dyspnée)',
    category: 'pneumo_sommeil',
    type: 'scale',
    description: 'Quantification fonctionnelle de la dyspnée d’effort, utilisée dans la classification GOLD de la BPCO.',
    keywords: ['mmrc', 'dyspnée', 'bpco', 'gold', 'essoufflement'],
    fields: [
      {
        id: 'grade',
        label: 'Stade de dyspnée mMRC (0 à 4)',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '0', label: '0 — Dyspnée uniquement lors d’efforts importants' },
          { value: '1', label: '1 — Dyspnée en marchant vite à plat ou en montant une pente légère' },
          { value: '2', label: '2 — Marche plus lentement que les personnes du même âge à plat, ou s’arrête à son propre rythme' },
          { value: '3', label: '3 — S’arrête pour respirer après ~100 m ou quelques minutes à plat' },
          { value: '4', label: '4 — Trop essoufflé pour quitter la maison ou en s’habillant' },
        ],
      },
    ],
    formulaText: '5 stades de 0 à 4.',
    thresholdsText: 'mMRC ≥ 2 : symptomatologie dyspnéique importante (seuil GOLD B / E).',
    referenceText: 'Bestall JC et al. Usefulness of the MRC dyspnoea scale as a measure of disability in patients with COPD. Thorax. 1999.',
    calculate: (inputs) => {
      const g = Number(inputs.grade || 0);
      const risk: RiskLevel = g >= 3 ? 'high' : g >= 2 ? 'moderate' : 'low';
      const interp = g >= 2 ? `Dyspnée invalidante (mMRC ${g} ≥ 2)` : `Dyspnée absente ou modérée (mMRC ${g})`;
      return {
        valid: true,
        primaryValue: `mMRC stade ${g}`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Dyspnée mMRC : stade ${g}/4`,
      };
    },
  },
  {
    id: 'moore_rate',
    title: 'Classification de Moore (Traumatisme de la rate — AAST)',
    shortTitle: 'Moore (Rate)',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Gradation scanographique (AAST / Moore) des traumatismes spléniques guidant le traitement conservateur ou radio-chirurgical.',
    keywords: ['moore', 'rate', 'aast', 'splénique', 'traumatisme'],
    fields: [
      {
        id: 'grade',
        label: 'Grade lésionnel splénique',
        type: 'radio',
        defaultValue: '2',
        options: [
          { value: '1', label: 'Grade I — Hématome sous-capsulaire < 10 % surface ou lacération capsulaire < 1 cm' },
          { value: '2', label: 'Grade II — Hématome 10–50 % surface (< 5 cm intraparench.) ou lacération 1–3 cm' },
          { value: '3', label: 'Grade III — Hématome > 50 % ou expansif (> 5 cm) ou lacération > 3 cm' },
          { value: '4', label: 'Grade IV — Lacération vaisseaux segmentaires/hilaires avec dévascularisation > 25 %' },
          { value: '5', label: 'Grade V — Rate fracturée/éclatée ou lésion vasculaire hilaire dévascularisant la rate' },
        ],
      },
      { id: 'blush', label: 'Fuite active de produit de contraste (blush) au scanner', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Grades I à V (AAST Organ Injury Scale de Moore).',
    thresholdsText: 'Grades III–V ou blush actif : discussion embolisation artérielle splénique (ou splénectomie si instabilité hémodynamique).',
    referenceText: 'Moore EE et al. Organ injury scaling: spleen and liver (1994 revision). J Trauma. 1995.',
    calculate: (inputs) => {
      const g = Number(inputs.grade || 1);
      const blush = isChecked(inputs.blush);
      const risk: RiskLevel = g >= 4 || blush ? 'high' : g === 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `Grade ${g}/V${blush ? ' + Blush' : ''}`,
        interpretation: g >= 4 || blush ? 'Risque hémorragique élevé — Embolisation / chirurgie selon hémodynamique' : 'Traitement conservateur envisageable si hémodynamique stable',
        riskLevel: risk,
        clinicalSummaryLine: `Traumatisme splénique (Moore/AAST) : Grade ${g}/V${blush ? ' avec fuite active' : ''}`,
      };
    },
  },
  {
    id: 'myasthenique_garche',
    title: 'Score myasthénique de Garches (Évaluation fonctionnelle)',
    shortTitle: 'Score de Garches',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Score clinique quantitatif français de suivi de la myasthénie auto-immune sur 100 points.',
    keywords: ['garches', 'myasthénie', 'déficit', 'bulbaire', 'neuro'],
    fields: [
      { id: 'ms', label: 'Membres supérieurs (bras tendus devant soi — 0 à 15)', type: 'number', unit: '/15', min: 0, max: 15, defaultValue: 15 },
      { id: 'mi', label: 'Membres inférieurs (Mingazzini / accroupissement — 0 à 15)', type: 'number', unit: '/15', min: 0, max: 15, defaultValue: 15 },
      { id: 'tete', label: 'Relevé de la tête et tronc (0 à 20)', type: 'number', unit: '/20', min: 0, max: 20, defaultValue: 20 },
      { id: 'ocu', label: 'Oculomotricité & ptosis (0 à 20)', type: 'number', unit: '/20', min: 0, max: 20, defaultValue: 20 },
      { id: 'bulb', label: 'Mastication, déglutition & phonation (0 à 30)', type: 'number', unit: '/30', min: 0, max: 30, defaultValue: 30 },
    ],
    formulaText: 'Score de 0 (déficit majeur) à 100 (force musculaire normale).',
    thresholdsText: '< 50 ou baisse rapide / troubles bulbaires : poussée sévère / risque de crise myasthénique.',
    referenceText: 'Gajdos P et al. Score clinique de Garches dans la myasthénie. Rev Neurol (Paris).',
    calculate: (inputs) => {
      const tot =
        (parseNum(inputs.ms) ?? 0) +
        (parseNum(inputs.mi) ?? 0) +
        (parseNum(inputs.tete) ?? 0) +
        (parseNum(inputs.ocu) ?? 0) +
        (parseNum(inputs.bulb) ?? 0);
      const risk: RiskLevel = tot < 50 ? 'high' : tot < 80 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(tot, 0)} / 100`,
        interpretation: tot < 50 ? 'Atteinte sévère (< 50/100) — Risque respiratoire/bulbaire' : tot < 80 ? 'Atteinte modérée (50–79/100)' : 'Score satisfaisant (≥ 80/100)',
        riskLevel: risk,
        clinicalSummaryLine: `Score myasthénique de Garches : ${roundNum(tot, 0)}/100`,
      };
    },
  },

  // =========================================================================
  // N (14)
  // =========================================================================
  {
    id: 'nafld_score',
    title: 'NAFLD Fibrosis Score (NFS)',
    shortTitle: 'NAFLD Fibrosis',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Évaluation non invasive de la fibrose hépatique avancée dans la stéatopathie métabolique (MASLD/NAFLD).',
    keywords: ['nafld', 'masld', 'nash', 'fibrose hépatique', 'foie', 'stéatose'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'imc', label: 'IMC', type: 'number', unit: 'kg/m²', min: 14, max: 70, step: 0.1, defaultValue: 30, patientPrefillKey: 'imc' },
      { id: 'diab', label: 'Diabète ou hyperglycémie à jeun (≥ 6,1 mmol/L)', type: 'checkbox', defaultValue: true },
      { id: 'asat', label: 'ASAT', type: 'number', unit: 'UI/L', min: 5, max: 2000, defaultValue: 45 },
      { id: 'alat', label: 'ALAT', type: 'number', unit: 'UI/L', min: 5, max: 2000, defaultValue: 55 },
      { id: 'plaq', label: 'Plaquettes', type: 'number', unit: 'G/L', min: 20, max: 1000, defaultValue: 190 },
      { id: 'alb', label: 'Albuminémie', type: 'number', unit: 'g/L', min: 15, max: 60, step: 0.5, defaultValue: 40 },
    ],
    formulaText: 'NFS = −1,675 + 0,037×Âge + 0,094×IMC + 1,13×IFG/Diabète + 0,99×(ASAT/ALAT) − 0,013×Plaquettes(G/L) − 0,66×Albumine(g/dL).',
    thresholdsText: '< −1,455 : absence de fibrose avancée (VPN 93 %). −1,455 à 0,675 : indéterminé (FibroScan). > 0,675 : fibrose avancée F3–F4 probable.',
    referenceText: 'Angulo P et al. The NAFLD fibrosis score: a noninvasive system that identifies liver fibrosis. Hepatology. 2007.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const imc = parseNum(inputs.imc);
      const asat = parseNum(inputs.asat);
      const alat = parseNum(inputs.alat);
      const plaq = parseNum(inputs.plaq);
      const albGl = parseNum(inputs.alb);
      if (age === null || imc === null || !asat || !alat || !plaq || !albGl) return invalidResult('Renseigner tous les paramètres.');
      const albGdL = albGl / 10;
      const diab = isChecked(inputs.diab) ? 1 : 0;
      const nfs = -1.675 + 0.037 * age + 0.094 * imc + 1.13 * diab + 0.99 * (asat / alat) - 0.013 * plaq - 0.66 * albGdL;
      const risk: RiskLevel = nfs > 0.675 ? 'high' : nfs >= -1.455 ? 'moderate' : 'low';
      const interp = nfs > 0.675 ? 'Forte probabilité de fibrose avancée F3–F4 (> 0,675)' : nfs >= -1.455 ? 'Zone indéterminée (−1,455 à 0,675) — Élastométrie (FibroScan) conseillée' : 'Fibrose avancée peu probable (< −1,455)';
      return {
        valid: true,
        primaryValue: roundNum(nfs, 2),
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `NAFLD Fibrosis Score : ${roundNum(nfs, 2)} (${interp})`,
      };
    },
  },
  {
    id: 'natremie_corrigee',
    title: 'Natrémie corrigée (Hyperglycémie)',
    shortTitle: 'Natrémie corrigée',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Correction de la fausse hyponatrémie osmotique induite par l’hyperglycémie (formules de Katz et de Hillier).',
    keywords: ['natrémie corrigée', 'katz', 'hillier', 'hyperglycémie', 'acidocétose'],
    fields: [
      { id: 'na', label: 'Natrémie mesurée', type: 'number', unit: 'mmol/L', min: 95, max: 180, step: 0.5, defaultValue: 130 },
      { id: 'gly', label: 'Glycémie (mmol/L)', type: 'number', unit: 'mmol/L', min: 2, max: 100, step: 0.5, defaultValue: 25 },
    ],
    formulaText: 'Katz : Na + 0,288 × (Gly_mmol − 5,5) | Hillier (glycémies très élevées) : Na + 0,432 × (Gly_mmol − 5,5).',
    thresholdsText: 'Normale vraie : 135–145 mmol/L.',
    referenceText: 'Katz MA. Hyperglycemia-induced hyponatremia. N Engl J Med. 1973 ; Hillier TA et al. Am J Med. 1999.',
    calculate: (inputs) => {
      const na = parseNum(inputs.na);
      const gly = parseNum(inputs.gly);
      if (na === null || gly === null) return invalidResult('Saisir Na+ et glycémie.');
      const katz = na + 0.288 * Math.max(0, gly - 5.5);
      const hillier = na + 0.432 * Math.max(0, gly - 5.5);
      const risk: RiskLevel = katz < 130 || katz > 150 ? 'high' : katz < 135 || katz > 145 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(katz, 1)} mmol/L (Katz)`,
        interpretation: `Katz : ${roundNum(katz, 1)} mmol/L | Hillier : ${roundNum(hillier, 1)} mmol/L`,
        riskLevel: risk,
        metrics: [
          { label: 'Katz (1,6 / 1 g/L)', value: `${roundNum(katz, 1)} mmol/L` },
          { label: 'Hillier (2,4 / 1 g/L)', value: `${roundNum(hillier, 1)} mmol/L` },
        ],
        clinicalSummaryLine: `Natrémie corrigée : ${roundNum(katz, 1)} mmol/L (Katz) / ${roundNum(hillier, 1)} (Hillier)`,
      };
    },
  },
  {
    id: 'news',
    title: 'Score NEWS (National Early Warning Score 2012)',
    shortTitle: 'NEWS',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Score britannique d’alerte précoce de gravité clinique chez l’adulte (RCP 2012).',
    keywords: ['news', 'alerte précoce', 'urgences', 'réanimation', 'rcp'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'fr', label: 'Fréquence respiratoire', type: 'number', unit: '/min', min: 4, max: 70, defaultValue: 16, patientPrefillKey: 'fr' },
      { id: 'spo2', label: 'SpO2', type: 'number', unit: '%', min: 50, max: 100, defaultValue: 98, patientPrefillKey: 'spo2' },
      { id: 'o2', label: 'Oxygénothérapie supplémentaire (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'temp', label: 'Température', type: 'number', unit: '°C', min: 30, max: 43, step: 0.1, defaultValue: 37, patientPrefillKey: 'temp' },
      { id: 'pas', label: 'PAS', type: 'number', unit: 'mmHg', min: 40, max: 280, defaultValue: 120, patientPrefillKey: 'pas' },
      { id: 'fc', label: 'FC', type: 'number', unit: 'bpm', min: 20, max: 250, defaultValue: 75, patientPrefillKey: 'fc' },
      { id: 'avpu', label: 'Conscience (A = 0 | V/P/U = +3)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'A — Alerte (0 pt)' }, { value: '3', label: 'V, P ou U — Altération (+3 pts)' }] },
    ],
    formulaText: 'Score de 0 à 20 points.',
    thresholdsText: '0–4 : risque faible (3 si un paramètre = 3). 5–6 : risque modéré (réponse urgente). ≥ 7 : haut risque (réanimation).',
    referenceText: 'Royal College of Physicians. National Early Warning Score (NEWS). London, 2012.',
    calculate: (inputs) => {
      const fr = parseNum(inputs.fr);
      const spo2 = parseNum(inputs.spo2);
      const temp = parseNum(inputs.temp);
      const pas = parseNum(inputs.pas);
      const fc = parseNum(inputs.fc);
      if (fr === null || spo2 === null || temp === null || pas === null || fc === null) return invalidResult('Renseigner FR, SpO2, T°, PAS et FC.');
      const pFr = fr <= 8 ? 3 : fr <= 11 ? 1 : fr <= 20 ? 0 : fr <= 24 ? 2 : 3;
      const pSp = spo2 <= 91 ? 3 : spo2 <= 93 ? 2 : spo2 <= 95 ? 1 : 0;
      const pO2 = isChecked(inputs.o2) ? 2 : 0;
      const pT = temp <= 35 ? 3 : temp <= 36 ? 1 : temp <= 38 ? 0 : temp <= 39 ? 1 : 2;
      const pPas = pas <= 90 ? 3 : pas <= 100 ? 2 : pas <= 110 ? 1 : pas <= 219 ? 0 : 3;
      const pFc = fc <= 40 ? 3 : fc <= 50 ? 1 : fc <= 90 ? 0 : fc <= 110 ? 1 : fc <= 130 ? 2 : 3;
      const pC = Number(inputs.avpu || 0);
      const tot = pFr + pSp + pO2 + pT + pPas + pFc + pC;
      const any3 = [pFr, pSp, pT, pPas, pFc, pC].some((x) => x === 3);
      const risk: RiskLevel = tot >= 7 ? 'high' : tot >= 5 || any3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${tot} / 20`,
        interpretation: tot >= 7 ? 'Risque élevé (≥ 7) — Équipe réanimation / soins critiques immédiats' : tot >= 5 || any3 ? 'Risque modéré ou paramètre à 3 — Avis médical urgent' : 'Risque faible (0–4)',
        riskLevel: risk,
        clinicalSummaryLine: `Score NEWS : ${tot}/20`,
      };
    },
  },
  {
    id: 'news2',
    title: 'Score NEWS2 (National Early Warning Score 2 — 2017)',
    shortTitle: 'NEWS2',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Mise à jour 2017 du score NEWS incluant l’échelle SpO2 hypercapnique (BPCO) et le paramètre C (confusion aiguë).',
    keywords: ['news2', 'alerte précoce', 'hypercapnie', 'bpco', 'sepsis', 'urgences'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'fr', label: 'Fréquence respiratoire', type: 'number', unit: '/min', min: 4, max: 70, defaultValue: 16, patientPrefillKey: 'fr' },
      { id: 'hypercap', label: 'Patient hypercapnique chronique (utiliser échelle SpO2 n°2 : cible 88–92 %)', type: 'checkbox', defaultValue: false },
      { id: 'spo2', label: 'SpO2', type: 'number', unit: '%', min: 50, max: 100, defaultValue: 98, patientPrefillKey: 'spo2' },
      { id: 'o2', label: 'Air ambiant (0) ou Oxygénothérapie (+2)', type: 'checkbox', defaultValue: false },
      { id: 'temp', label: 'Température', type: 'number', unit: '°C', min: 30, max: 43, step: 0.1, defaultValue: 37, patientPrefillKey: 'temp' },
      { id: 'pas', label: 'PAS', type: 'number', unit: 'mmHg', min: 40, max: 280, defaultValue: 120, patientPrefillKey: 'pas' },
      { id: 'fc', label: 'FC', type: 'number', unit: 'bpm', min: 20, max: 250, defaultValue: 75, patientPrefillKey: 'fc' },
      { id: 'acvpu', label: 'Conscience ACVPU (A=0 | Confusion aiguë ou V/P/U = +3)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'A — Alerte sans confusion nouvelle (0 pt)' }, { value: '3', label: 'C, V, P ou U — Confusion nouvelle ou trouble conscience (+3 pts)' }] },
    ],
    formulaText: 'NEWS2 (0–20) avec double échelle SpO2 (Échelle 1 standard vs Échelle 2 hypercapnique).',
    thresholdsText: '0–4 : faible. 3 sur un seul item : faible-modéré. 5–6 : seuil urgent (penser sepsis). ≥ 7 : réponse d’urgence critique.',
    referenceText: 'Royal College of Physicians. National Early Warning Score (NEWS) 2. London, 2017.',
    calculate: (inputs) => {
      const fr = parseNum(inputs.fr);
      const spo2 = parseNum(inputs.spo2);
      const temp = parseNum(inputs.temp);
      const pas = parseNum(inputs.pas);
      const fc = parseNum(inputs.fc);
      if (fr === null || spo2 === null || temp === null || pas === null || fc === null) return invalidResult('Renseigner FR, SpO2, T°, PAS et FC.');
      const o2 = isChecked(inputs.o2);
      const hyper = isChecked(inputs.hypercap);
      const pFr = fr <= 8 ? 3 : fr <= 11 ? 1 : fr <= 20 ? 0 : fr <= 24 ? 2 : 3;
      let pSp = 0;
      if (!hyper) {
        pSp = spo2 <= 91 ? 3 : spo2 <= 93 ? 2 : spo2 <= 95 ? 1 : 0;
      } else {
        if (spo2 <= 83) pSp = 3;
        else if (spo2 <= 85) pSp = 2;
        else if (spo2 <= 87) pSp = 1;
        else if (spo2 <= 92) pSp = 0;
        else if (!o2) pSp = 0;
        else if (spo2 <= 94) pSp = 1;
        else if (spo2 <= 96) pSp = 2;
        else pSp = 3;
      }
      const pO2 = o2 ? 2 : 0;
      const pT = temp <= 35 ? 3 : temp <= 36 ? 1 : temp <= 38 ? 0 : temp <= 39 ? 1 : 2;
      const pPas = pas <= 90 ? 3 : pas <= 100 ? 2 : pas <= 110 ? 1 : pas <= 219 ? 0 : 3;
      const pFc = fc <= 40 ? 3 : fc <= 50 ? 1 : fc <= 90 ? 0 : fc <= 110 ? 1 : fc <= 130 ? 2 : 3;
      const pC = Number(inputs.acvpu || 0);
      const tot = pFr + pSp + pO2 + pT + pPas + pFc + pC;
      const any3 = [pFr, pSp, pT, pPas, pFc, pC].some((x) => x === 3);
      const risk: RiskLevel = tot >= 7 ? 'high' : tot >= 5 || any3 ? 'moderate' : 'low';
      const interp = tot >= 7 ? 'Risque critique (NEWS2 ≥ 7) — Réanimation / soins critiques' : tot >= 5 ? 'Risque moyen-élevé (NEWS2 5–6) — Avis médical urgent (dépister sepsis)' : any3 ? 'Paramètre unique coté 3 — Surveillance horaire + avis médical' : 'Risque clinique faible (0–4)';
      return {
        valid: true,
        primaryValue: `${tot} / 20`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Score NEWS2 : ${tot}/20 — ${interp}`,
      };
    },
  },
  {
    id: 'nice_renutrition',
    title: 'Critères NICE (Risque de syndrome de renutrition inappropriée)',
    shortTitle: 'NICE Renutrition',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Dépistage du risque de syndrome de renutrition inappropriée (SRI) avant reprise alimentaire ou nutrition artificielle.',
    keywords: ['nice', 'renutrition', 'sri', 'hypophosphorémie', 'dénutrition', 'anorexie'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'maj_imc', label: 'Critère majeur : IMC < 16 kg/m²', type: 'checkbox', defaultValue: false },
      { id: 'maj_poids', label: 'Critère majeur : Perte de poids > 15 % en 3–6 mois', type: 'checkbox', defaultValue: false },
      { id: 'maj_jeune', label: 'Critère majeur : Jeûne ou apport très faible > 10 jours', type: 'checkbox', defaultValue: false },
      { id: 'maj_iono', label: 'Critère majeur : K+, PO4 ou Mg2+ bas AVANT renutrition', type: 'checkbox', defaultValue: false },
      { id: 'min_imc', label: 'Critère mineur : IMC < 18,5 kg/m²', type: 'checkbox', defaultValue: false },
      { id: 'min_poids', label: 'Critère mineur : Perte de poids > 10 % en 3–6 mois', type: 'checkbox', defaultValue: false },
      { id: 'min_jeune', label: 'Critère mineur : Jeûne ou apport très faible > 5 jours', type: 'checkbox', defaultValue: false },
      { id: 'min_atcd', label: 'Critère mineur : Alcoolisme, chimiothérapie, insuline, diurétiques ou antiacides', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Haut risque SRI = ≥ 1 critère majeur OU ≥ 2 critères mineurs.',
    thresholdsText: 'Si haut risque : débuter à 10 kcal/kg/j (5 kcal/kg/j si IMC < 14 ou jeûne > 15 j), vitamine B1 (thiamine) + supplémentation K/PO4/Mg.',
    referenceText: 'NICE Clinical Guideline CG32. Nutrition support for adults. 2006.',
    calculate: (inputs) => {
      const maj = ['maj_imc', 'maj_poids', 'maj_jeune', 'maj_iono'].reduce((a, k) => a + (isChecked(inputs[k]) ? 1 : 0), 0);
      const min = ['min_imc', 'min_poids', 'min_jeune', 'min_atcd'].reduce((a, k) => a + (isChecked(inputs[k]) ? 1 : 0), 0);
      const high = maj >= 1 || min >= 2;
      return {
        valid: true,
        primaryValue: high ? 'Haut risque de SRI' : 'Risque faible de SRI',
        interpretation: high
          ? `${maj} critère(s) majeur(s), ${min} mineur(s) — Débuter renutrition très progressive (≤ 10 kcal/kg/j) + thiamine + iono quotidien`
          : 'Critères NICE de haut risque non réunis',
        riskLevel: high ? 'high' : 'low',
        clinicalSummaryLine: `Critères NICE (SRI) : ${high ? 'HAUT RISQUE' : 'risque faible'} (${maj} majeur, ${min} mineur)`,
      };
    },
  },
  {
    id: 'nihss',
    title: 'Score NIHSS (National Institutes of Health Stroke Scale)',
    shortTitle: 'NIHSS (AVC)',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Évaluation standardisée de la gravité d’un accident vasculaire cérébral (indication thrombolyse / thrombectomie).',
    keywords: ['nihss', 'avc', 'thrombolyse', 'thrombectomie', 'neurologie'],
    fields: [
      { id: 'vigil', label: '1a. Vigilance (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'quest', label: '1b–1c. Orientation & ordres simples (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'ocul', label: '2. Oculomotricité (0–2)', type: 'number', min: 0, max: 2, defaultValue: 0 },
      { id: 'cv', label: '3. Champ visuel (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'pf', label: '4. Paralysie faciale (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'msg', label: '5a. Motricité Membre Supérieur G (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'msd', label: '5b. Motricité Membre Supérieur D (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'mig', label: '6a. Motricité Membre Inférieur G (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'mid', label: '6b. Motricité Membre Inférieur D (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'atax', label: '7. Ataxie des membres (0–2)', type: 'number', min: 0, max: 2, defaultValue: 0 },
      { id: 'sens', label: '8. Sensibilité (0–2)', type: 'number', min: 0, max: 2, defaultValue: 0 },
      { id: 'lang', label: '9. Langage / aphasie (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'dys', label: '10. Dysarthrie (0–2)', type: 'number', min: 0, max: 2, defaultValue: 0 },
      { id: 'negl', label: '11. Extinction / négligence (0–2)', type: 'number', min: 0, max: 2, defaultValue: 0 },
    ],
    formulaText: 'Somme de 15 items sur un total de 0 à 42 points.',
    thresholdsText: '0 : aucun déficit. 1–4 : AVC mineur. 5–15 : AVC modéré. 16–20 : modéré à sévère. 21–42 : AVC sévère.',
    referenceText: 'Brott T et al. Measurements of acute cerebral infarction: a clinical examination scale (NIHSS). Stroke. 1989.',
    calculate: (inputs) => {
      const keys = ['vigil', 'quest', 'ocul', 'cv', 'pf', 'msg', 'msd', 'mig', 'mid', 'atax', 'sens', 'lang', 'dys', 'negl'];
      const tot = keys.reduce((acc, k) => acc + Math.max(0, parseNum(inputs[k]) ?? 0), 0);
      const risk: RiskLevel = tot >= 16 ? 'high' : tot >= 5 ? 'moderate' : tot >= 1 ? 'low' : 'normal';
      const interp = tot === 0 ? 'Aucun déficit mesurable (0)' : tot <= 4 ? 'AVC mineur (1–4)' : tot <= 15 ? 'AVC modéré (5–15)' : tot <= 20 ? 'AVC modéré à sévère (16–20)' : 'AVC sévère (21–42)';
      return {
        valid: true,
        primaryValue: `${roundNum(tot, 0)} / 42`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Score NIHSS : ${roundNum(tot, 0)}/42 (${interp})`,
      };
    },
  },
  {
    id: 'nijmegen_goutte',
    title: 'Score diagnostique de la goutte (Janssens / Nijmegen)',
    shortTitle: 'Nijmegen (Goutte)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Score clinique diagnostique de crise de goutte aiguë sans ponction articulaire (Janssens 2010).',
    keywords: ['goutte', 'janssens', 'nijmegen', 'arthrite', 'mtp1', 'uricémie'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'sexe', label: 'Sexe masculin (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'atcd', label: 'Antécédent d’épisode d’arthrite similaire (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'aigu', label: 'Début brutal en moins de 24 h (+0,5 pt)', type: 'checkbox', defaultValue: false },
      { id: 'erytheme', label: 'Érythème articulaire en regard (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'mtp1', label: 'Atteinte de la 1re articulation métatarso-phalangienne (MTP1) (+2,5 pts)', type: 'checkbox', defaultValue: false },
      { id: 'cv', label: 'HTA ou ≥ 1 maladie cardiovasculaire (+1,5 pt)', type: 'checkbox', defaultValue: false },
      { id: 'urik', label: 'Uricémie > 350 µmol/L (> 5,88 mg/dL) (+3,5 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Total de 0 à 13 points.',
    thresholdsText: '≤ 4 : goutte très peu probable. 4,5–7,5 : intermédiaire (ponction recommandée). ≥ 8 : forte probabilité de goutte (> 80 %).',
    referenceText: 'Janssens HJ et al. A diagnostic rule for acute gouty arthritis in primary care without joint fluid analysis. Arch Intern Med. 2010.',
    calculate: (inputs) => {
      const pts =
        (isChecked(inputs.sexe) ? 2 : 0) +
        (isChecked(inputs.atcd) ? 2 : 0) +
        (isChecked(inputs.aigu) ? 0.5 : 0) +
        (isChecked(inputs.erytheme) ? 1 : 0) +
        (isChecked(inputs.mtp1) ? 2.5 : 0) +
        (isChecked(inputs.cv) ? 1.5 : 0) +
        (isChecked(inputs.urik) ? 3.5 : 0);
      const risk: RiskLevel = pts >= 8 ? 'high' : pts > 4 ? 'moderate' : 'low';
      const interp = pts >= 8 ? 'Forte probabilité de goutte (≥ 8)' : pts > 4 ? 'Probabilité intermédiaire (> 4 à 7,5) — Ponction articulaire utile' : 'Goutte peu probable (≤ 4)';
      return {
        valid: true,
        primaryValue: `${roundNum(pts, 1)} / 13`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Score de goutte (Nijmegen/Janssens) : ${roundNum(pts, 1)}/13 — ${interp}`,
      };
    },
  },
  {
    id: 'nijmegen_hyperventilation',
    title: 'Questionnaire de Nijmegen (Syndrome d’hyperventilation)',
    shortTitle: 'Nijmegen (SHV)',
    category: 'pneumo_sommeil',
    type: 'scale',
    description: 'Dépistage du syndrome d’hyperventilation chronique ou dysfonctionnel (16 symptômes cotés de 0 à 4).',
    keywords: ['nijmegen', 'hyperventilation', 'shv', 'dyspnée', 'paresthésies'],
    fields: [
      { id: 'thorax', label: 'Symptômes thoraciques & respiratoires (douleur, oppression, souffle court, respiration profonde/rapide : 5 items, 0–20)', type: 'number', unit: '/20', min: 0, max: 20, defaultValue: 0 },
      { id: 'neuro', label: 'Symptômes neurosensoriels (étourdissements, confusion, vision floue, fourmillements doigts/lèvres : 5 items, 0–20)', type: 'number', unit: '/20', min: 0, max: 20, defaultValue: 0 },
      { id: 'periph', label: 'Symptômes périphériques & digestifs (raideur doigts/bouche, mains/pieds froids, ballonnement : 4 items, 0–16)', type: 'number', unit: '/16', min: 0, max: 16, defaultValue: 0 },
      { id: 'anx', label: 'Symptômes neurovégétatifs (palpitations, anxiété/tension : 2 items, 0–8)', type: 'number', unit: '/8', min: 0, max: 8, defaultValue: 0 },
    ],
    formulaText: '16 items cotés 0 (jamais), 1 (rarement), 2 (parfois), 3 (souvent), 4 (très souvent) → total 0 à 64.',
    thresholdsText: '≥ 23 / 64 : syndrome d’hyperventilation très probable (Se 91 %, Sp 95 %).',
    referenceText: 'van Dixhoorn J, Duivenvoorden HJ. Efficacy of Nijmegen Questionnaire in recognition of the hyperventilation syndrome. J Psychosom Res. 1985.',
    calculate: (inputs) => {
      const tot = (parseNum(inputs.thorax) ?? 0) + (parseNum(inputs.neuro) ?? 0) + (parseNum(inputs.periph) ?? 0) + (parseNum(inputs.anx) ?? 0);
      const pos = tot >= 23;
      return {
        valid: true,
        primaryValue: `${roundNum(tot, 0)} / 64`,
        interpretation: pos ? 'Questionnaire positif (≥ 23/64) — Syndrome d’hyperventilation probable' : 'Score inférieur au seuil diagnostique (< 23/64)',
        riskLevel: pos ? 'moderate' : 'low',
        clinicalSummaryLine: `Questionnaire de Nijmegen (SHV) : ${roundNum(tot, 0)}/64 (${pos ? 'positif ≥ 23' : 'négatif'})`,
      };
    },
  },
  {
    id: 'nir_cle',
    title: 'Calcul de la clé du NIR (Numéro de Sécurité Sociale)',
    shortTitle: 'Clé NIR',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Calcul et vérification de la clé à 2 chiffres d’un numéro de Sécurité sociale français (13 caractères, Corse 2A/2B gérée).',
    keywords: ['nir', 'sécurité sociale', 'clé', 'administratif', 'patient'],
    fields: [
      { id: 'nir13', label: '13 premiers chiffres du NIR (ex: 1850575114123 ou 280012A...)', type: 'text', placeholder: '13 caractères (sans espaces)', defaultValue: '1850575114123' },
    ],
    formulaText: 'Clé = 97 − (NIR_13 mod 97), avec 2A → 19 et 2B → 18.',
    thresholdsText: 'Résultat entre 01 et 97 permettant de valider la cohérence de saisie du numéro.',
    referenceText: 'INSEE / Assurance Maladie — Spécification du Numéro d’Inscription au Répertoire (NIR).',
    calculate: (inputs) => {
      const raw = String(inputs.nir13 || '').replace(/\s+/g, '').toUpperCase();
      if (raw.length < 13) return invalidResult('Saisir au moins les 13 premiers caractères du NIR.');
      const first13 = raw.slice(0, 13).replace('2A', '19').replace('2B', '18');
      if (!/^\d{13}$/.test(first13)) return invalidResult('Format NIR invalide (13 chiffres attendus, 2A/2B autorisé pour la Corse).');
      const val = BigInt(first13);
      const keyNum = Number(97n - (val % 97n));
      const keyStr = String(keyNum).padStart(2, '0');
      const full15 = `${raw.slice(0, 13)} ${keyStr}`;
      return {
        valid: true,
        primaryValue: `Clé : ${keyStr}`,
        interpretation: `NIR complet : ${full15}`,
        riskLevel: 'info',
        clinicalSummaryLine: `NIR vérifié : ${full15}`,
      };
    },
  },
  {
    id: 'nomenclatures_anat',
    title: 'Nomenclatures anatomiques usuelles (Foie, Poumon, Couronne)',
    shortTitle: 'Nomenclatures anat.',
    category: 'hemato_infectio_rhumato_divers',
    type: 'reference',
    description: 'Aide-mémoire des segmentations anatomiques cliniques : Couinaud (foie), segments pulmonaires et coronaires.',
    keywords: ['anatomie', 'couinaud', 'segments', 'foie', 'poumon', 'coronaire'],
    fields: [
      {
        id: 'organe',
        label: 'Système anatomique',
        type: 'select',
        defaultValue: 'foie',
        options: [
          { value: 'foie', label: 'Foie — Segmentation de Couinaud (I à VIII)' },
          { value: 'poumon', label: 'Poumons — Lobes et 18 segments broncho-pulmonaires' },
          { value: 'coro', label: 'Artères coronaires & territoires ECG' },
          { value: 'neuro', label: 'Territoires vasculaires cérébraux' },
        ],
      },
    ],
    formulaText: 'Référentiel anatomo-radiologique standardisé pour comptes rendus.',
    thresholdsText: 'Permet la localisation précise en imagerie et chirurgie.',
    referenceText: 'Couinaud C. Le foie : études anatomiques et chirurgicales. Masson ; Terminologia Anatomica.',
    calculate: (inputs) => {
      const o = String(inputs.organe || 'foie');
      const detailsMap: Record<string, string[]> = {
        foie: [
          'Segment I : lobe caudé (Spiegel) — drainage direct VCI',
          'Foie gauche : II (latéral sup.), III (latéral inf.), IVa/IVb (médian / carré)',
          'Foie droit : V (antéro-inf.), VI (postéro-inf.), VII (postéro-sup.), VIII (antéro-sup.)',
        ],
        poumon: [
          'Poumon droit (3 lobes, 10 segments) : LSD (1 apical, 2 postérieur, 3 antérieur), LM (4 latéral, 5 médial), LID (6 Fowler, 7–10 pyramide basale)',
          'Poumon gauche (2 lobes, 8 segments) : LSG culmen (1+2, 3) + lingula (4, 5), LIG (6 Fowler, 7+8 antéro-médial, 9 latéral, 10 postérieur)',
        ],
        coro: [
          'IVA : antérieur (V1–V4), septal (V1–V2), apical (V3–V4)',
          'Circonflexe (Cx) : latéral (V5–V6, DI, aVL) et postérieur/basal',
          'Coronaire droite (CD) : inférieur (DII, DIII, aVF), ventricule droit (V3R–V4R)',
        ],
        neuro: [
          'ACA : membre inférieur controlatéral, syndrome frontal',
          'ACM (sylvienne) : déficit brachio-facial controlatéral, aphasie (H. dominant) ou héminégligence',
          'ACP : hémianopsie latérale homonyme (HLH) controlatérale',
        ],
      };
      const det = detailsMap[o] || detailsMap.foie;
      return {
        valid: true,
        primaryValue: 'Repères anatomiques',
        interpretation: det[0],
        riskLevel: 'info',
        details: det,
        clinicalSummaryLine: `Nomenclature anatomique (${o}) : ${det.join(' | ')}`,
      };
    },
  },
  {
    id: 'norton',
    title: 'Échelle de Norton (Risque d’escarre)',
    shortTitle: 'Norton',
    category: 'hemato_infectio_rhumato_divers',
    type: 'scale',
    description: 'Évaluation du risque d’escarre chez le patient âgé ou alité (5 dimensions cotées de 1 à 4).',
    keywords: ['norton', 'escarre', 'gériatrie', 'alitement', 'prévention'],
    fields: [
      { id: 'phys', label: 'Condition physique', type: 'select', defaultValue: '4', options: [{ value: '4', label: '4 — Bonne' }, { value: '3', label: '3 — Moyenne' }, { value: '2', label: '2 — Pauvre' }, { value: '1', label: '1 — Très mauvaise' }] },
      { id: 'ment', label: 'État mental', type: 'select', defaultValue: '4', options: [{ value: '4', label: '4 — Alerte' }, { value: '3', label: '3 — Apathique' }, { value: '2', label: '2 — Confus' }, { value: '1', label: '1 — Stuporeux' }] },
      { id: 'act', label: 'Activité', type: 'select', defaultValue: '4', options: [{ value: '4', label: '4 — Ambulant' }, { value: '3', label: '3 — Marche avec aide' }, { value: '2', label: '2 — Fauteuil' }, { value: '1', label: '1 — Alité' }] },
      { id: 'mob', label: 'Mobilité', type: 'select', defaultValue: '4', options: [{ value: '4', label: '4 — Totale' }, { value: '3', label: '3 — Légèrement diminuée' }, { value: '2', label: '2 — Très limitée' }, { value: '1', label: '1 — Immobile' }] },
      { id: 'inc', label: 'Incontinence', type: 'select', defaultValue: '4', options: [{ value: '4', label: '4 — Absente' }, { value: '3', label: '3 — Occasionnelle' }, { value: '2', label: '2 — Urinaire habituelle' }, { value: '1', label: '1 — Double incontinence' }] },
    ],
    formulaText: 'Score de 5 à 20 points (plus le score est bas, plus le risque est élevé).',
    thresholdsText: '> 14 : risque faible. 12–14 : risque modéré. ≤ 12 : risque élevé d’escarre.',
    referenceText: 'Norton D et al. An Investigation of Geriatric Nursing Problems in Hospital. 1962.',
    calculate: (inputs) => {
      const tot = Number(inputs.phys || 0) + Number(inputs.ment || 0) + Number(inputs.act || 0) + Number(inputs.mob || 0) + Number(inputs.inc || 0);
      const risk: RiskLevel = tot <= 12 ? 'high' : tot <= 14 ? 'moderate' : 'low';
      const interp = tot <= 12 ? 'Risque élevé d’escarre (≤ 12)' : tot <= 14 ? 'Risque modéré d’escarre (12–14)' : 'Risque faible (> 14)';
      return {
        valid: true,
        primaryValue: `${tot} / 20`,
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `Échelle de Norton : ${tot}/20 — ${interp}`,
      };
    },
  },
  {
    id: 'nri_buzby',
    title: 'Index de Risque Nutritionnel (NRI de Buzby)',
    shortTitle: 'NRI (Buzby)',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Évaluation biologique et pondérale de la dénutrition (recommandations SFNCM / HAS).',
    keywords: ['nri', 'buzby', 'dénutrition', 'albumine', 'poids usuel'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'alb', label: 'Albuminémie', type: 'number', unit: 'g/L', min: 10, max: 60, step: 0.5, defaultValue: 38 },
      { id: 'poids_act', label: 'Poids actuel', type: 'number', unit: 'kg', min: 20, max: 250, step: 0.5, defaultValue: 65, patientPrefillKey: 'poids' },
      { id: 'poids_usuel', label: 'Poids usuel (avant perte)', type: 'number', unit: 'kg', min: 20, max: 250, step: 0.5, defaultValue: 70 },
    ],
    formulaText: 'NRI = 1,519 × Albumine (g/L) + 41,7 × (Poids actuel / Poids usuel).',
    thresholdsText: '> 100 : pas de dénutrition. 97,5–100 : dénutrition légère. 83,5–97,4 : dénutrition modérée. < 83,5 : dénutrition sévère.',
    referenceText: 'Buzby GP et al. Study protocol: a randomized clinical trial of total parenteral nutrition in malnourished surgical patients. Am J Clin Nutr. 1988.',
    calculate: (inputs) => {
      const alb = parseNum(inputs.alb);
      const pa = parseNum(inputs.poids_act);
      const pu = parseNum(inputs.poids_usuel);
      if (alb === null || !pa || !pu) return invalidResult('Saisir albuminémie, poids actuel et poids usuel.');
      const nri = 1.519 * alb + 41.7 * (pa / pu);
      const risk: RiskLevel = nri < 83.5 ? 'high' : nri < 97.5 ? 'moderate' : nri <= 100 ? 'low' : 'normal';
      const interp = nri < 83.5 ? 'Dénutrition SÉVÈRE (< 83,5)' : nri < 97.5 ? 'Dénutrition MODÉRÉE (83,5–97,4)' : nri <= 100 ? 'Dénutrition légère (97,5–100)' : 'État nutritionnel normal (> 100)';
      return {
        valid: true,
        primaryValue: roundNum(nri, 1),
        interpretation: interp,
        riskLevel: risk,
        clinicalSummaryLine: `NRI (Buzby) : ${roundNum(nri, 1)} — ${interp}`,
      };
    },
  },
  {
    id: 'nrs_2002',
    title: 'Score NRS-2002 (Nutritional Risk Screening)',
    shortTitle: 'NRS-2002',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Dépistage du risque nutritionnel chez le patient hospitalisé (ESPEN).',
    keywords: ['nrs 2002', 'dénutrition', 'espen', 'hospitalisation', 'nutrition'],
    supportsVitalAutoFill: true,
    fields: [
      {
        id: 'nut',
        label: 'Altération de l’état nutritionnel (0 à 3)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — État nutritionnel normal' },
          { value: '1', label: '1 — Perte > 5 % en 3 mois ou apports 50–75 %' },
          { value: '2', label: '2 — Perte > 5 % en 2 mois ou IMC 18,5–20,5 avec AEG ou apports 25–50 %' },
          { value: '3', label: '3 — Perte > 5 % en 1 mois (> 15 %/3 mois) ou IMC < 18,5 ou apports < 25 %' },
        ],
      },
      {
        id: 'sev',
        label: 'Gravité de la maladie aiguë (0 à 3)',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '0', label: '0 — Besoins nutritionnels normaux' },
          { value: '1', label: '1 — Légère (col du fémur, pathologie chronique décompensée)' },
          { value: '2', label: '2 — Modérée (chirurgie abdominale majeure, AVC, pneumopathie sévère)' },
          { value: '3', label: '3 — Sévère (traumatisme crânien, greffe moelle, patient de réanimation APACHE > 10)' },
        ],
      },
      { id: 'age', label: 'Âge du patient (≥ 70 ans = +1 pt)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 65, patientPrefillKey: 'age' },
    ],
    formulaText: 'Score = État nutritionnel (0–3) + Gravité maladie (0–3) + 1 si âge ≥ 70 ans (total 0–7).',
    thresholdsText: '≥ 3 : patient à risque nutritionnel — Mettre en place un plan de prise en charge nutritionnelle.',
    referenceText: 'Kondrup J et al. Nutritional risk screening (NRS 2002). Clin Nutr. 2003.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      const tot = Number(inputs.nut || 0) + Number(inputs.sev || 0) + (age >= 70 ? 1 : 0);
      const risk: RiskLevel = tot >= 5 ? 'high' : tot >= 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${tot} / 7`,
        interpretation: tot >= 3 ? 'Patient à risque nutritionnel (NRS ≥ 3) — Support nutritionnel indiqué' : 'Pas de risque nutritionnel immédiat (< 3) — Réévaluation hebdomadaire',
        riskLevel: risk,
        clinicalSummaryLine: `NRS-2002 : ${tot}/7 (${tot >= 3 ? 'à risque nutritionnel' : 'faible risque'})`,
      };
    },
  },
  {
    id: 'nyha',
    title: 'Classification NYHA (Insuffisance cardiaque)',
    shortTitle: 'NYHA',
    category: 'cardio_vasculaire',
    type: 'scale',
    description: 'Classification fonctionnelle de la sévérité des symptômes d’insuffisance cardiaque (I à IV).',
    keywords: ['nyha', 'insuffisance cardiaque', 'dyspnée', 'cardiologie'],
    fields: [
      {
        id: 'classe',
        label: 'Stade fonctionnel NYHA',
        type: 'radio',
        defaultValue: '2',
        options: [
          { value: '1', label: 'Classe I — Aucune limitation de l’activité physique habituelle' },
          { value: '2', label: 'Classe II — Limitation discrète (asymptomatique au repos, dyspnée/fatigue à l’effort usuel)' },
          { value: '3', label: 'Classe III — Limitation marquée (symptômes pour des efforts modérés < habituels)' },
          { value: '4', label: 'Classe IV — Incapacité à tout effort sans symptômes, ou symptômes présents au repos' },
        ],
      },
    ],
    formulaText: '4 classes fonctionnelles (I à IV).',
    thresholdsText: 'Classes III–IV : insuffisance cardiaque sévère symptomatique.',
    referenceText: 'The Criteria Committee of the New York Heart Association. Nomenclature and Criteria for Diagnosis. 1994.',
    calculate: (inputs) => {
      const c = String(inputs.classe || '2');
      const risk: RiskLevel = c === '4' ? 'high' : c === '3' ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `NYHA Classe ${c}`,
        interpretation: c === '4' ? 'Symptômes au repos (stade IV)' : c === '3' ? 'Limitation marquée aux efforts modérés (stade III)' : c === '2' ? 'Limitation légère à l’effort habituel (stade II)' : 'Aucune limitation fonctionnelle (stade I)',
        riskLevel: risk,
        clinicalSummaryLine: `Stade NYHA : Classe ${c}`,
      };
    },
  },

  // =========================================================================
  // O (7)
  // =========================================================================
  {
    id: 'obstacle_medicolegal',
    title: 'Obstacle médico-légal (Certificat de décès)',
    shortTitle: 'Obstacle médico-légal',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Aide à la décision juridique et médico-légale pour cocher l’obstacle médico-légal (OML) sur le certificat de décès.',
    keywords: ['obstacle médico-légal', 'certificat de décès', 'décès', 'procureur', 'légiste'],
    fields: [
      { id: 'violente', label: 'Mort violente avérée ou suspectée (accident, homicide, suicide, intoxication)', type: 'checkbox', defaultValue: false },
      { id: 'inconnue', label: 'Cause du décès totalement inconnue / mort subite inexpliquée sur la voie publique', type: 'checkbox', defaultValue: false },
      { id: 'identite', label: 'Identité du défunt non établie', type: 'checkbox', defaultValue: false },
      { id: 'detention', label: 'Décès en garde à vue, détention ou sous contrainte', type: 'checkbox', defaultValue: false },
      { id: 'tiers', label: 'Contexte suspect / plainte familiale / accident de travail mortel douteux', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Cochage OML si présence d’au moins 1 critère médico-légal.',
    thresholdsText: 'Si OML coché : alerter immédiatement OPJ / Procureur de la République, ne pas déplacer le corps sans accord, suspension des soins funéraires.',
    referenceText: 'Code de procédure pénale art. 74 ; Code général des collectivités territoriales art. R2213.',
    calculate: (inputs) => {
      const oml = ['violente', 'inconnue', 'identite', 'detention', 'tiers'].some((k) => isChecked(inputs[k]));
      return {
        valid: true,
        primaryValue: oml ? 'OBSTACLE MÉDICO-LÉGAL À COCHER' : 'Pas d’obstacle médico-légal identifié',
        interpretation: oml
          ? 'Cocher « Obstacle médico-légal », prévenir les forces de l’ordre / Procureur et préserver les constatations.'
          : 'Vérifier également les autres mentions du certificat (mise en bière immédiate si maladie contagieuse, prothèse à pile).',
        riskLevel: oml ? 'high' : 'normal',
        clinicalSummaryLine: `Certificat de décès : ${oml ? 'Obstacle médico-légal (OML) retenu' : 'absence d’obstacle médico-légal'}`,
      };
    },
  },
  {
    id: 'opioides_equivalences',
    title: 'Équivalences antalgiques des opioïdes (Équivalent Morphine Orale)',
    shortTitle: 'Équiv. Opioïdes',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Conversion posologique entre morphiniques vers la dose équivalente de morphine orale sur 24 heures (EMD).',
    keywords: ['opioïdes', 'morphine', 'oxycodone', 'fentanyl', 'tramadol', 'rotation'],
    fields: [
      {
        id: 'molecule',
        label: 'Opioïde administré actuellement',
        type: 'select',
        defaultValue: 'oxy_po',
        options: [
          { value: 'morph_po', label: 'Morphine orale (ratio 1:1)' },
          { value: 'morph_iv', label: 'Morphine IV / SC (ratio ×3 vers oral)' },
          { value: 'oxy_po', label: 'Oxycodone orale (ratio ×2 vers morphine orale)' },
          { value: 'oxy_iv', label: 'Oxycodone IV / SC (ratio ×3 à ×4 vers morphine orale)' },
          { value: 'hydro_po', label: 'Hydromorphone orale (ratio ×7,5 vers morphine orale)' },
          { value: 'fent_td', label: 'Fentanyl transdermique patch (µg/h × 2,4 → mg/j morphine)' },
          { value: 'codeine', label: 'Codéine orale (ratio /6 → mg morphine)' },
          { value: 'tramadol', label: 'Tramadol oral (ratio /5 → mg morphine)' },
        ],
      },
      { id: 'dose24', label: 'Dose quotidienne actuelle (mg/24h ou µg/h pour patch fentanyl)', type: 'number', unit: 'mg/j ou µg/h', min: 1, max: 5000, step: 0.5, defaultValue: 40 },
    ],
    formulaText: 'Conversion vers Équivalent Morphine Orale (EMO mg/24h). Lors d’une rotation d’opioïde pour effets indésirables, réduire la dose calculée de 25–50 % (tolérance croisée incomplète).',
    thresholdsText: 'Toujours réévaluer l’efficacité et prévoir des interdoses (1/10 à 1/6 de la dose de fond).',
    referenceText: 'SFAP / SFETD — Recommandations pratiques sur la rotation des opioïdes chez l’adulte.',
    calculate: (inputs) => {
      const mol = String(inputs.molecule || 'oxy_po');
      const d = parseNum(inputs.dose24);
      if (!d || d <= 0) return invalidResult('Saisir une posologie positive.');
      const factors: Record<string, number> = {
        morph_po: 1,
        morph_iv: 3,
        oxy_po: 2,
        oxy_iv: 3.5,
        hydro_po: 7.5,
        fent_td: 2.4,
        codeine: 1 / 6,
        tramadol: 1 / 5,
      };
      const emo = d * (factors[mol] ?? 1);
      return {
        valid: true,
        primaryValue: `${roundNum(emo, 1)} mg/24h EMO`,
        interpretation: `Équivalent morphine orale ≈ ${roundNum(emo, 1)} mg/j (morphine IV/SC ≈ ${roundNum(emo / 3, 1)} mg/j | oxycodone PO ≈ ${roundNum(emo / 2, 1)} mg/j)`,
        riskLevel: 'info',
        metrics: [
          { label: 'Morphine orale', value: `${roundNum(emo, 1)} mg/24h` },
          { label: 'Morphine IV/SC', value: `${roundNum(emo / 3, 1)} mg/24h` },
          { label: 'En rotation (−30%)', value: `${roundNum(emo * 0.7, 1)} mg/24h` },
        ],
        clinicalSummaryLine: `Équivalence opioïde : ${roundNum(emo, 1)} mg/24h d’équivalent morphine orale`,
      };
    },
  },
  {
    id: 'osmolarite_plasma',
    title: 'Osmolarité plasmatique calculée & Trou osmolaire',
    shortTitle: 'Osmolarité plasma',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Calcul de l’osmolarité plasmatique totale et efficace, avec calcul du trou osmolaire si osmolarité mesurée.',
    keywords: ['osmolarité', 'osmolalité', 'trou osmolaire', 'intoxication', 'méthanol', 'éthylène glycol'],
    fields: [
      { id: 'na', label: 'Natrémie', type: 'number', unit: 'mmol/L', min: 90, max: 190, step: 0.5, defaultValue: 140 },
      { id: 'gly', label: 'Glycémie', type: 'number', unit: 'mmol/L', min: 1, max: 100, step: 0.1, defaultValue: 5.5 },
      { id: 'uree', label: 'Urée plasmatique', type: 'number', unit: 'mmol/L', min: 0.5, max: 100, step: 0.5, defaultValue: 5 },
      { id: 'mes', label: 'Osmolalité mesurée (optionnel pour trou osmolaire)', type: 'number', unit: 'mOsm/kg', min: 150, max: 600, step: 1, defaultValue: 0 },
    ],
    formulaText: 'Osm totale = 2 × Na + Gly + Urée ; Osm efficace (tonicité) = 2 × Na + Gly.',
    thresholdsText: 'Normale : 280–295 mOsm/L. Trou osmolaire > 10 mOsm/kg : suspecter alcool, méthanol, éthylène glycol ou mannitol.',
    referenceText: 'Purssell RA et al. Derivation and validation of a formula to calculate the contribution of ethanol to the osmolal gap. Ann Emerg Med. 2001.',
    calculate: (inputs) => {
      const na = parseNum(inputs.na);
      const gly = parseNum(inputs.gly);
      const uree = parseNum(inputs.uree);
      const mes = parseNum(inputs.mes);
      if (na === null || gly === null || uree === null) return invalidResult('Saisir Na+, glycémie et urée.');
      const tot = 2 * na + gly + uree;
      const eff = 2 * na + gly;
      const gap = mes && mes > 0 ? mes - tot : null;
      const risk: RiskLevel = (gap !== null && gap > 10) || eff > 320 || eff < 260 ? 'high' : eff > 295 || eff < 275 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(tot, 1)} mOsm/L`,
        interpretation: `Osmolarité efficace : ${roundNum(eff, 1)} mOsm/L${gap !== null ? ` | Trou osmolaire : ${roundNum(gap, 1)} mOsm/kg` : ''}`,
        riskLevel: risk,
        metrics: [
          { label: 'Osm. totale', value: `${roundNum(tot, 1)} mOsm/L` },
          { label: 'Osm. efficace', value: `${roundNum(eff, 1)} mOsm/L` },
          ...(gap !== null ? [{ label: 'Trou osmolaire', value: `${roundNum(gap, 1)} mOsm` }] : []),
        ],
        clinicalSummaryLine: `Osmolarité plasmatique : ${roundNum(tot, 1)} mOsm/L (efficace ${roundNum(eff, 1)})${gap !== null ? `, trou osmolaire ${roundNum(gap, 1)}` : ''}`,
      };
    },
  },
  {
    id: 'osmolarite_urine',
    title: 'Osmolarité urinaire estimée',
    shortTitle: 'Osmolarité urine',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Calcul de l’osmolarité urinaire à partir de l’ionogramme urinaire et de l’urée (bilan de dysnatrémie / SIADH).',
    keywords: ['osmolarité urinaire', 'siadh', 'hyponatrémie', 'ionogramme urinaire'],
    fields: [
      { id: 'nau', label: 'Natriurèse (Na+ u)', type: 'number', unit: 'mmol/L', min: 1, max: 350, step: 1, defaultValue: 60 },
      { id: 'ku', label: 'Kaliurèse (K+ u)', type: 'number', unit: 'mmol/L', min: 1, max: 200, step: 1, defaultValue: 35 },
      { id: 'ureeu', label: 'Urée urinaire', type: 'number', unit: 'mmol/L', min: 5, max: 1200, step: 5, defaultValue: 250 },
    ],
    formulaText: 'Osm_u ≈ 2 × (Na_u + K_u) + Urée_u (en mmol/L).',
    thresholdsText: '< 100 mOsm/L : urines diluées (potomanie). > 100–300 en hyponatrémie : défaut de dilution (SIADH, hypovolémie).',
    referenceText: 'Verbalis JG et al. Diagnosis, evaluation, and treatment of hyponatremia. Am J Med. 2013.',
    calculate: (inputs) => {
      const na = parseNum(inputs.nau);
      const k = parseNum(inputs.ku);
      const ur = parseNum(inputs.ureeu);
      if (na === null || k === null || ur === null) return invalidResult('Renseigner Na_u, K_u et urée urinaire.');
      const osm = 2 * (na + k) + ur;
      return {
        valid: true,
        primaryValue: `${roundNum(osm, 0)} mOsm/L`,
        interpretation: osm < 100 ? 'Urines très diluées (< 100 mOsm/L)' : osm > 300 ? 'Urines concentrées (> 300 mOsm/L)' : 'Concentration urinaire intermédiaire (100–300 mOsm/L)',
        riskLevel: 'info',
        clinicalSummaryLine: `Osmolarité urinaire estimée : ${roundNum(osm, 0)} mOsm/L`,
      };
    },
  },
  {
    id: 'ottawa_cephalee',
    title: 'Règle d’Ottawa pour les céphalées (Hémorragie méningée)',
    shortTitle: 'Ottawa Céphalée',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Règle de décision clinique pour écarter une hémorragie sous-arachnoïdienne devant une céphalée aiguë non traumatique.',
    keywords: ['ottawa', 'céphalée', 'hsa', 'hémorragie méningée', 'scanner'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'age', label: 'Âge ≥ 40 ans', type: 'number', unit: 'ans', min: 15, max: 110, defaultValue: 35, patientPrefillKey: 'age' },
      { id: 'nuque', label: 'Douleur ou raideur de nuque', type: 'checkbox', defaultValue: false },
      { id: 'pc', label: 'Perte de connaissance constatée par témoin', type: 'checkbox', defaultValue: false },
      { id: 'effort', label: 'Début au cours d’un effort physique', type: 'checkbox', defaultValue: false },
      { id: 'tonnerre', label: 'Céphalée en coup de tonnerre (intensité maximale immédiate)', type: 'checkbox', defaultValue: false },
      { id: 'flex', label: 'Limitation de la flexion du cou à l’examen clinique', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Règle positive si ≥ 1 des 6 critères est présent (sensibilité ~100 % chez le patient conscient sans déficit).',
    thresholdsText: '0 critère : HSA exclue (si examen normal, début < 14j). ≥ 1 critère : investigations (TDM cérébral ± PL).',
    referenceText: 'Perry JJ et al. Clinical decision rules to rule out subarachnoid hemorrhage for acute headache. JAMA. 2013.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 35;
      const pos = age >= 40 || isChecked(inputs.nuque) || isChecked(inputs.pc) || isChecked(inputs.effort) || isChecked(inputs.tonnerre) || isChecked(inputs.flex);
      return {
        valid: true,
        primaryValue: pos ? 'Critère(s) présent(s) — Exploration requise' : '0/6 critère — Règle négative',
        interpretation: pos ? 'TDM cérébral sans injection indiqué (puis PL si TDM négatif > 6h)' : 'Règle d’Ottawa négative : risque d’hémorragie sous-arachnoïdienne quasi nul',
        riskLevel: pos ? 'high' : 'low',
        clinicalSummaryLine: `Règle d’Ottawa (Céphalée) : ${pos ? 'positive — TDM cérébral indiqué' : 'négative (0/6)'}`,
      };
    },
  },
  {
    id: 'ottawa_cheville',
    title: 'Critères d’Ottawa pour la cheville et le médio-pied',
    shortTitle: 'Ottawa Cheville',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Décision de radiographie après traumatisme aigu de la cheville ou du médio-pied (âge ≥ 18 ans ou grand enfant).',
    keywords: ['ottawa', 'cheville', 'entorse', 'radiographie', 'malléole'],
    fields: [
      { id: 'age55', label: 'Âge > 55 ans (ou < 18 ans selon protocole pédiatrique)', type: 'checkbox', defaultValue: false },
      { id: 'marche', label: 'Incapacité de faire 4 pas (immédiatement ET aux urgences)', type: 'checkbox', defaultValue: false },
      { id: 'mal_ext', label: 'Douleur osseuse bord postérieur / pointe malléole externe (sur 6 cm)', type: 'checkbox', defaultValue: false },
      { id: 'mal_int', label: 'Douleur osseuse bord postérieur / pointe malléole interne (sur 6 cm)', type: 'checkbox', defaultValue: false },
      { id: 'm5_nav', label: 'Douleur à la base du 5e métatarsien OU sur l’os naviculaire (scaphoïde tarsien)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Radiographie de cheville ou pied indiquée dès 1 critère positif.',
    thresholdsText: 'Sensibilité proche de 99 % pour détecter une fracture significative.',
    referenceText: 'Stiell IG et al. Implementation of the Ottawa ankle rules. JAMA. 1994.',
    calculate: (inputs) => {
      const radio = ['age55', 'marche', 'mal_ext', 'mal_int', 'm5_nav'].some((k) => isChecked(inputs[k]));
      return {
        valid: true,
        primaryValue: radio ? 'Radiographie INDIQUÉE' : 'Pas d’indication de radio',
        interpretation: radio ? '≥ 1 critère d’Ottawa présent — Réaliser radiographie ciblée (cheville et/ou pied)' : 'Aucun critère d’Ottawa — Entorse probable sans fracture',
        riskLevel: radio ? 'moderate' : 'low',
        clinicalSummaryLine: `Critères d’Ottawa (Cheville) : ${radio ? 'radiographie indiquée' : 'négatifs (pas de radio)'}`,
      };
    },
  },
  {
    id: 'ottawa_genou',
    title: 'Critères d’Ottawa pour le genou',
    shortTitle: 'Ottawa Genou',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Décision de radiographie du genou après traumatisme aigu.',
    keywords: ['ottawa', 'genou', 'traumatisme', 'radiographie', 'patella'],
    fields: [
      { id: 'age55', label: 'Âge ≥ 55 ans', type: 'checkbox', defaultValue: false },
      { id: 'patella', label: 'Douleur isolée de la patella (rotule) à la palpation', type: 'checkbox', defaultValue: false },
      { id: 'fibula', label: 'Douleur de la tête de la fibula (péroné)', type: 'checkbox', defaultValue: false },
      { id: 'flex90', label: 'Incapacité de fléchir le genou à 90°', type: 'checkbox', defaultValue: false },
      { id: 'marche', label: 'Incapacité de faire 4 pas immédiatement ET à l’examen', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Radiographie du genou indiquée dès ≥ 1 critère présent.',
    thresholdsText: '0/5 : absence de fracture avec sensibilité > 98 %.',
    referenceText: 'Stiell IG et al. Derivation of a decision rule for the use of radiography in acute knee injuries. Ann Emerg Med. 1995.',
    calculate: (inputs) => {
      const radio = ['age55', 'patella', 'fibula', 'flex90', 'marche'].some((k) => isChecked(inputs[k]));
      return {
        valid: true,
        primaryValue: radio ? 'Radiographie INDIQUÉE' : 'Pas d’indication de radio',
        interpretation: radio ? '≥ 1 critère positif — Radiographie du genou F+P recommandée' : '0/5 critère — Pas de radiographie nécessaire en urgence',
        riskLevel: radio ? 'moderate' : 'low',
        clinicalSummaryLine: `Critères d’Ottawa (Genou) : ${radio ? 'radiographie indiquée' : 'négatifs (0/5)'}`,
      };
    },
  },

  // =========================================================================
  // P (11 manquants avant PaO2/FiO2)
  // =========================================================================
  {
    id: 'padoue',
    title: 'Score de Padoue (Risque MTEV en médecine)',
    shortTitle: 'Padoue',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Évaluation du risque de thrombose veineuse chez le patient hospitalisé en service de médecine (Barbar 2010).',
    keywords: ['padoue', 'mtev', 'tvp', 'thromboprophylaxie', 'hbpm', 'médecine'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'cancer', label: 'Cancer actif (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'atcd_mtev', label: 'Antécédent de MTEV (hors thrombose superficielle) (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'mob', label: 'Mobilité réduite ≥ 3 jours (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'thromboph', label: 'Thrombophilie connue (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'trauma_chir', label: 'Traumatisme ou chirurgie récente (≤ 1 mois) (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Âge (≥ 70 ans = +1 pt)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 65, patientPrefillKey: 'age' },
      { id: 'ic_ir', label: 'Insuffisance cardiaque et/ou respiratoire (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'idm_avc', label: 'IDM ou AVC ischémique aigu (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'infect_rhum', label: 'Infection aiguë et/ou rhumatisme inflammatoire (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'imc', label: 'IMC (≥ 30 kg/m² = +1 pt)', type: 'number', unit: 'kg/m²', min: 14, max: 70, step: 0.1, defaultValue: 25, patientPrefillKey: 'imc' },
      { id: 'hormo', label: 'Traitement hormonal en cours (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de 0 à 20 points.',
    thresholdsText: '< 4 : faible risque (~0,3 %). ≥ 4 : haut risque de MTEV (~11 %) — Thromboprophylaxie recommandée (hors contre-indication).',
    referenceText: 'Barbar S et al. A risk assessment model for the identification of hospitalized medical patients at risk for VTE: the Padua Prediction Score. JTH. 2010.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      const imc = parseNum(inputs.imc) ?? 25;
      const pts =
        (isChecked(inputs.cancer) ? 3 : 0) +
        (isChecked(inputs.atcd_mtev) ? 3 : 0) +
        (isChecked(inputs.mob) ? 3 : 0) +
        (isChecked(inputs.thromboph) ? 3 : 0) +
        (isChecked(inputs.trauma_chir) ? 2 : 0) +
        (age >= 70 ? 1 : 0) +
        (isChecked(inputs.ic_ir) ? 1 : 0) +
        (isChecked(inputs.idm_avc) ? 1 : 0) +
        (isChecked(inputs.infect_rhum) ? 1 : 0) +
        (imc >= 30 ? 1 : 0) +
        (isChecked(inputs.hormo) ? 1 : 0);
      const risk: RiskLevel = pts >= 4 ? 'high' : 'low';
      return {
        valid: true,
        primaryValue: `${pts} / 20`,
        interpretation: pts >= 4 ? 'Haut risque de MTEV (≥ 4) — Thromboprophylaxie indiquée' : 'Faible risque de MTEV (< 4)',
        riskLevel: risk,
        clinicalSummaryLine: `Score de Padoue : ${pts}/20 (${pts >= 4 ? 'haut risque MTEV' : 'faible risque'})`,
      };
    },
  },
  {
    id: 'paludisme_gravite',
    title: 'Critères de gravité du paludisme (OMS / SPILF)',
    shortTitle: 'Paludisme grave',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Critères cliniques et biologiques définissant un accès palustre grave à Plasmodium falciparum (réanimation + artésunate IV).',
    keywords: ['paludisme', 'malaria', 'falciparum', 'artésunate', 'réanimation'],
    fields: [
      { id: 'neuro', label: 'Troubles conscience (Glasgow < 11), prostration ou convulsions répétées', type: 'checkbox', defaultValue: false },
      { id: 'choc', label: 'Défaillance circulatoire / état de choc (PAS < 80 mmHg)', type: 'checkbox', defaultValue: false },
      { id: 'resp', label: 'Détresse respiratoire / SDRA / OAP', type: 'checkbox', defaultValue: false },
      { id: 'saign', label: 'Hémorragie spontanée clinique ou CIVD', type: 'checkbox', defaultValue: false },
      { id: 'ictere', label: 'Ictère clinique ou bilirubine totale > 50 µmol/L', type: 'checkbox', defaultValue: false },
      { id: 'anemie', label: 'Anémie sévère (Hb < 7 g/dL adulte ou < 5 g/dL enfant)', type: 'checkbox', defaultValue: false },
      { id: 'rein', label: 'Insuffisance rénale aiguë (créat > 265 µmol/L ou oligo-anurie)', type: 'checkbox', defaultValue: false },
      { id: 'hypogly', label: 'Hypoglycémie (< 2,2 mmol/L), acidose (HCO3− < 15 / lactates > 5 mmol/L) ou hyperparasitémie (> 4 %)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Paludisme grave dès la présence d’au moins 1 critère OMS / SPILF.',
    thresholdsText: '≥ 1 critère : urgence vitale → Réanimation + Artésunate IV immédiat.',
    referenceText: 'SPILF — Prise en charge et prévention du paludisme d’importation (2017) ; OMS Guidelines for Malaria.',
    calculate: (inputs) => {
      const n = ['neuro', 'choc', 'resp', 'saign', 'ictere', 'anemie', 'rein', 'hypogly'].reduce((a, k) => a + (isChecked(inputs[k]) ? 1 : 0), 0);
      return {
        valid: true,
        primaryValue: n >= 1 ? `PALUDISME GRAVE (${n} critère(s))` : 'Paludisme non compliqué (0 critère)',
        interpretation: n >= 1 ? 'Indication formelle d’hospitalisation en réanimation / USC et d’artésunate IV' : 'Aucun critère de gravité retenu',
        riskLevel: n >= 1 ? 'high' : 'low',
        clinicalSummaryLine: `Critères paludisme grave (OMS/SPILF) : ${n} critère(s) — ${n >= 1 ? 'accès grave (artésunate IV)' : 'forme simple'}`,
      };
    },
  },
  {
    id: 'paquets_annees',
    title: 'Tabagisme cumulé en Paquets-Années (PA)',
    shortTitle: 'Paquets-Années',
    category: 'pneumo_sommeil',
    type: 'numeric',
    description: 'Quantification de l’exposition tabagique cumulée (1 paquet = 20 cigarettes).',
    keywords: ['paquets années', 'tabac', 'tabagisme', 'bpco', 'sevrage'],
    fields: [
      { id: 'cig', label: 'Nombre moyen de cigarettes / jour (ou grammes de tabac à rouler)', type: 'number', unit: 'cig/j', min: 0, max: 120, defaultValue: 20 },
      { id: 'ans', label: 'Durée totale du tabagisme', type: 'number', unit: 'ans', min: 0, max: 90, step: 0.5, defaultValue: 15 },
    ],
    formulaText: 'PA = (Cigarettes/jour ÷ 20) × Années de tabagisme.',
    thresholdsText: '≥ 10 PA : facteur de risque significatif de BPCO. ≥ 20–30 PA : seuil usuel de dépistage cancer bronchique selon recommandations.',
    referenceText: 'HAS / SPLF — Sevrage tabagique et repérage BPCO.',
    calculate: (inputs) => {
      const c = parseNum(inputs.cig);
      const a = parseNum(inputs.ans);
      if (c === null || a === null) return invalidResult('Renseigner consommation quotidienne et durée.');
      const pa = (c / 20) * a;
      const risk: RiskLevel = pa >= 20 ? 'high' : pa >= 10 ? 'moderate' : pa > 0 ? 'low' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(pa, 1)} PA`,
        interpretation: pa >= 20 ? 'Tabagisme cumulé élevé (≥ 20 PA)' : pa >= 10 ? 'Tabagisme significatif (10–19 PA)' : 'Exposition < 10 PA',
        riskLevel: risk,
        clinicalSummaryLine: `Tabagisme cumulé : ${roundNum(pa, 1)} Paquets-Années`,
      };
    },
  },
  {
    id: 'parc_appendicite',
    title: 'Score pARC (Pediatric Appendicitis Risk Calculator)',
    shortTitle: 'pARC (Appendicite)',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Probabilité d’appendicite aiguë chez l’enfant de 5 à 18 ans (Kharbanda 2018).',
    keywords: ['parc', 'appendicite', 'pédiatrie', 'enfant', 'douleur abdominale'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'select', defaultValue: 'M', patientPrefillKey: 'sexe', options: [{ value: 'M', label: 'Garçon' }, { value: 'F', label: 'Fille' }] },
      { id: 'age', label: 'Âge (5–18 ans)', type: 'number', unit: 'ans', min: 5, max: 18, defaultValue: 11, patientPrefillKey: 'age' },
      { id: 'duree', label: 'Durée douleur (<24h / 24-48h / >48h)', type: 'select', defaultValue: 'lt24', options: [{ value: 'lt24', label: '< 24 heures' }, { value: '24_48', label: '24 à 48 heures' }, { value: 'gt48', label: '> 48 heures' }] },
      { id: 'marche', label: 'Douleur à la marche / saut / toux', type: 'checkbox', defaultValue: true },
      { id: 'migration', label: 'Migration de la douleur en FID', type: 'checkbox', defaultValue: true },
      { id: 'defense', label: 'Défense en fosse iliaque droite', type: 'checkbox', defaultValue: true },
      { id: 'gb', label: 'Leucocytes (GB)', type: 'number', unit: 'G/L', min: 1, max: 60, step: 0.1, defaultValue: 13 },
      { id: 'pnn_pct', label: 'Proportion de PNN', type: 'number', unit: '%', min: 10, max: 98, defaultValue: 76 },
    ],
    formulaText: 'Modèle logistique pondéré (sexe, âge, durée, signes péritonéaux, migration, GB et % PNN).',
    thresholdsText: '< 15 % : risque faible. 15–84 % : risque intermédiaire (échographie abdominale). ≥ 85 % : risque élevé (avis chirurgical).',
    referenceText: 'Kharbanda AB et al. Validation and refinement of a prediction rule to identify children at low risk for acute appendicitis (pARC). Pediatrics. 2018.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const gb = parseNum(inputs.gb);
      const pnn = parseNum(inputs.pnn_pct);
      if (age === null || gb === null || pnn === null) return invalidResult('Saisir âge, GB et % PNN.');
      const male = String(inputs.sexe || 'M') === 'M';
      let lp = -4.35;
      lp += male ? 0.65 : 0;
      if (male && age >= 14) lp += 0.35;
      if (inputs.duree === '24_48') lp += 0.45;
      else if (inputs.duree === 'gt48') lp += 0.1;
      if (isChecked(inputs.marche)) lp += 0.7;
      if (isChecked(inputs.migration)) lp += 0.65;
      if (isChecked(inputs.defense)) lp += 1.15;
      lp += 0.11 * Math.min(25, gb);
      lp += 0.03 * pnn - 1.8;
      const prob = Math.round((1 / (1 + Math.exp(-lp))) * 100);
      const risk: RiskLevel = prob >= 85 ? 'high' : prob >= 15 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${prob} %`,
        interpretation: prob >= 85 ? 'Risque élevé (≥ 85 %) — Avis chirurgical pédiatrique' : prob >= 15 ? 'Risque intermédiaire (15–84 %) — Échographie abdominale' : 'Risque faible (< 15 %)',
        riskLevel: risk,
        clinicalSummaryLine: `Score pARC : probabilité estimée d’appendicite ${prob} %`,
      };
    },
  },
  {
    id: 'pas_appendicite',
    title: 'Score PAS (Pediatric Appendicitis Score de Samuel)',
    shortTitle: 'PAS (Appendicite)',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Score clinique d’aide au diagnostic d’appendicite aiguë chez l’enfant de 4 à 15 ans.',
    keywords: ['pas', 'samuel', 'appendicite', 'pédiatrie', 'enfant'],
    fields: [
      { id: 'toux', label: 'Douleur FID à la toux, percussion ou saut (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'anorexie', label: 'Anorexie (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'fievre', label: 'Fièvre ≥ 38 °C (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'naus', label: 'Nausées ou vomissements (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'fid', label: 'Sensibilité en fosse iliaque droite (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'gb', label: 'Hyperleucocytose > 10 G/L (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'pnn', label: 'Polynucléose neutrophile > 75 % (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'mig', label: 'Migration de la douleur en FID (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score total sur 10 points.',
    thresholdsText: '≤ 3 : appendicite improbable. 4–7 : zone intermédiaire (imagerie/surveillance). ≥ 8 : forte probabilité (avis chirurgical).',
    referenceText: 'Samuel M. Pediatric appendicitis score. J Pediatr Surg. 2002.',
    calculate: (inputs) => {
      const pts =
        (isChecked(inputs.toux) ? 2 : 0) +
        (isChecked(inputs.anorexie) ? 1 : 0) +
        (isChecked(inputs.fievre) ? 1 : 0) +
        (isChecked(inputs.naus) ? 1 : 0) +
        (isChecked(inputs.fid) ? 2 : 0) +
        (isChecked(inputs.gb) ? 1 : 0) +
        (isChecked(inputs.pnn) ? 1 : 0) +
        (isChecked(inputs.mig) ? 1 : 0);
      const risk: RiskLevel = pts >= 8 ? 'high' : pts >= 4 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${pts} / 10`,
        interpretation: pts >= 8 ? 'Forte probabilité d’appendicite (≥ 8)' : pts >= 4 ? 'Probabilité intermédiaire (4–7) — Échographie / réévaluation' : 'Appendicite peu probable (≤ 3)',
        riskLevel: risk,
        clinicalSummaryLine: `Score PAS (Samuel) : ${pts}/10`,
      };
    },
  },
  {
    id: 'pasi',
    title: 'Score PASI (Psoriasis Area and Severity Index)',
    shortTitle: 'PASI (Psoriasis)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Quantification standardisée de l’étendue et de la sévérité du psoriasis en plaques (0 à 72).',
    keywords: ['pasi', 'psoriasis', 'dermatologie', 'sévérité'],
    fields: [
      { id: 't_sev', label: 'Tête — Somme Érythème + Infiltration + Desquamation (0–12)', type: 'number', min: 0, max: 12, defaultValue: 0 },
      { id: 't_surf', label: 'Tête — Indice surface (0=0%, 1=<10%, 2=10-29%, 3=30-49%, 4=50-69%, 5=70-89%, 6=≥90%)', type: 'number', min: 0, max: 6, defaultValue: 0 },
      { id: 'ms_sev', label: 'Membres sup. — Somme E+I+D (0–12)', type: 'number', min: 0, max: 12, defaultValue: 3 },
      { id: 'ms_surf', label: 'Membres sup. — Indice surface (0–6)', type: 'number', min: 0, max: 6, defaultValue: 2 },
      { id: 'tr_sev', label: 'Tronc — Somme E+I+D (0–12)', type: 'number', min: 0, max: 12, defaultValue: 4 },
      { id: 'tr_surf', label: 'Tronc — Indice surface (0–6)', type: 'number', min: 0, max: 6, defaultValue: 2 },
      { id: 'mi_sev', label: 'Membres inf. — Somme E+I+D (0–12)', type: 'number', min: 0, max: 12, defaultValue: 4 },
      { id: 'mi_surf', label: 'Membres inf. — Indice surface (0–6)', type: 'number', min: 0, max: 6, defaultValue: 2 },
    ],
    formulaText: 'PASI = 0,1×(T_sev×T_surf) + 0,2×(MS_sev×MS_surf) + 0,3×(Tr_sev×Tr_surf) + 0,4×(MI_sev×MI_surf).',
    thresholdsText: '< 10 : psoriasis léger. ≥ 10 : psoriasis modéré à sévère (éligible biothérapie / traitement systémique avec DLQI ≥ 10).',
    referenceText: 'Fredriksson T, Pettersson U. Severe psoriasis — oral therapy with a new retinoid. Dermatologica. 1978.',
    calculate: (inputs) => {
      const pasi =
        0.1 * ((parseNum(inputs.t_sev) ?? 0) * (parseNum(inputs.t_surf) ?? 0)) +
        0.2 * ((parseNum(inputs.ms_sev) ?? 0) * (parseNum(inputs.ms_surf) ?? 0)) +
        0.3 * ((parseNum(inputs.tr_sev) ?? 0) * (parseNum(inputs.tr_surf) ?? 0)) +
        0.4 * ((parseNum(inputs.mi_sev) ?? 0) * (parseNum(inputs.mi_surf) ?? 0));
      const risk: RiskLevel = pasi >= 20 ? 'high' : pasi >= 10 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(pasi, 1)} / 72`,
        interpretation: pasi >= 10 ? 'Psoriasis modéré à sévère (PASI ≥ 10)' : 'Psoriasis léger (< 10)',
        riskLevel: risk,
        clinicalSummaryLine: `Score PASI : ${roundNum(pasi, 1)}/72`,
      };
    },
  },
  {
    id: 'pdq39',
    title: 'Questionnaire PDQ-39 (Qualité de vie — Parkinson)',
    shortTitle: 'PDQ-39',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Calcul du Summary Index (PDQ-39 SI) à partir des 8 dimensions (%) évaluant la qualité de vie dans la maladie de Parkinson.',
    keywords: ['pdq39', 'parkinson', 'qualité de vie', 'neurologie'],
    fields: [
      { id: 'd1', label: 'Mobilité (%)', type: 'number', min: 0, max: 100, defaultValue: 20 },
      { id: 'd2', label: 'Activités vie quotidienne (%)', type: 'number', min: 0, max: 100, defaultValue: 20 },
      { id: 'd3', label: 'Bien-être émotionnel (%)', type: 'number', min: 0, max: 100, defaultValue: 15 },
      { id: 'd4', label: 'Stigmatisation (%)', type: 'number', min: 0, max: 100, defaultValue: 10 },
      { id: 'd5', label: 'Soutien social (%)', type: 'number', min: 0, max: 100, defaultValue: 10 },
      { id: 'd6', label: 'Cognition (%)', type: 'number', min: 0, max: 100, defaultValue: 15 },
      { id: 'd7', label: 'Communication (%)', type: 'number', min: 0, max: 100, defaultValue: 10 },
      { id: 'd8', label: 'Inconfort corporel (%)', type: 'number', min: 0, max: 100, defaultValue: 20 },
    ],
    formulaText: 'PDQ-39 SI = Moyenne arithmétique des 8 scores dimensionnels (0 % = meilleure qualité de vie, 100 % = altération maximale).',
    thresholdsText: 'Score de suivi longitudinal (aucun seuil universel ; une hausse de > 1,6 pt reflète une dégradation ressentie).',
    referenceText: 'Peto V et al. The development and validation of a short measure of functioning and well being for individuals with Parkinson’s disease. Qual Life Res. 1995.',
    calculate: (inputs) => {
      const vals = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8'].map((k) => parseNum(inputs[k]) ?? 0);
      const si = vals.reduce((a, b) => a + b, 0) / 8;
      const risk: RiskLevel = si >= 50 ? 'high' : si >= 25 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(si, 1)} %`,
        interpretation: si >= 50 ? 'Altération marquée de la qualité de vie (≥ 50 %)' : si >= 25 ? 'Altération modérée (25–49 %)' : 'Qualité de vie globalement préservée (< 25 %)',
        riskLevel: risk,
        clinicalSummaryLine: `PDQ-39 Summary Index : ${roundNum(si, 1)} %`,
      };
    },
  },
  {
    id: 'perc_ep',
    title: 'Règle PERC (Exclusion de l’embolie pulmonaire)',
    shortTitle: 'PERC (EP)',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: '8 critères permettant d’exclure une embolie pulmonaire sans D-dimères ni imagerie lorsque la probabilité clinique pré-test est faible (Kline 2004).',
    keywords: ['perc', 'embolie pulmonaire', 'ep', 'd-dimères', 'urgences'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'age', label: 'Âge du patient (< 50 ans requis pour PERC négatif)', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 35, patientPrefillKey: 'age' },
      { id: 'fc', label: 'FC (< 100 bpm requis)', type: 'number', unit: 'bpm', min: 30, max: 240, defaultValue: 78, patientPrefillKey: 'fc' },
      { id: 'spo2', label: 'SpO2 en air ambiant (≥ 95 % requis)', type: 'number', unit: '%', min: 60, max: 100, defaultValue: 98, patientPrefillKey: 'spo2' },
      { id: 'hemoptysie', label: 'Hémoptysie', type: 'checkbox', defaultValue: false },
      { id: 'oestro', label: 'Traitement œstrogénique (pilule OP, THS)', type: 'checkbox', defaultValue: false },
      { id: 'chir', label: 'Chirurgie ou traumatisme récent (< 4 semaines) nécessitant anesthésie générale', type: 'checkbox', defaultValue: false },
      { id: 'atcd_mtev', label: 'Antécédent personnel de TVP ou d’EP', type: 'checkbox', defaultValue: false },
      { id: 'mi_oedeme', label: 'Œdème unilatéral d’un membre inférieur', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'PERC négatif (0/8 critère positif) + probabilité clinique faible (< 15 %) → EP exclue (< 2 % de risque).',
    thresholdsText: 'Si ≥ 1 critère présent : PERC non applicable → Doser D-dimères (ou angioscanner si forte probabilité).',
    referenceText: 'Kline JA et al. Clinical criteria to prevent unnecessary diagnostic testing in emergency department patients with suspected PE. JTH. 2004.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 35;
      const fc = parseNum(inputs.fc) ?? 78;
      const spo2 = parseNum(inputs.spo2) ?? 98;
      const fails =
        (age >= 50 ? 1 : 0) +
        (fc >= 100 ? 1 : 0) +
        (spo2 < 95 ? 1 : 0) +
        (isChecked(inputs.hemoptysie) ? 1 : 0) +
        (isChecked(inputs.oestro) ? 1 : 0) +
        (isChecked(inputs.chir) ? 1 : 0) +
        (isChecked(inputs.atcd_mtev) ? 1 : 0) +
        (isChecked(inputs.mi_oedeme) ? 1 : 0);
      return {
        valid: true,
        primaryValue: fails === 0 ? 'PERC NÉGATIF (0/8)' : `PERC POSITIF (${fails}/8)`,
        interpretation: fails === 0 ? 'EP exclue sans D-dimères SI probabilité clinique pré-test faible' : 'Exclusion impossible par PERC — Poursuivre démarche diagnostique (D-dimères / imagerie)',
        riskLevel: fails === 0 ? 'low' : 'moderate',
        clinicalSummaryLine: `Règle PERC : ${fails === 0 ? 'négative (0/8)' : `positive (${fails}/8)`}`,
      };
    },
  },
  {
    id: 'pss_stress',
    title: 'Échelle de stress perçu (PSS-10 de Cohen)',
    shortTitle: 'PSS-10 (Stress)',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Évaluation du niveau de stress perçu au cours du dernier mois (10 items cotés de 0 à 4).',
    keywords: ['pss', 'pss10', 'stress', 'psychiatrie', 'cohen'],
    fields: [
      { id: 'neg', label: '6 items négatifs (imprévu, perte contrôle, nervosité, contrariété, débordement, colère — 0 à 24)', type: 'number', min: 0, max: 24, defaultValue: 8 },
      { id: 'pos', label: '4 items positifs INVERSÉS déjà cotés (confiance, maîtrise, choses favorables, surmonter — 0 à 16)', type: 'number', min: 0, max: 16, defaultValue: 6 },
    ],
    formulaText: 'Score PSS-10 total de 0 à 40 points.',
    thresholdsText: '0–13 : stress faible. 14–26 : stress modéré. 27–40 : stress élevé.',
    referenceText: 'Cohen S, Kamarck T, Mermelstein R. A global measure of perceived stress. J Health Soc Behav. 1983.',
    calculate: (inputs) => {
      const tot = (parseNum(inputs.neg) ?? 0) + (parseNum(inputs.pos) ?? 0);
      const risk: RiskLevel = tot >= 27 ? 'high' : tot >= 14 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(tot, 0)} / 40`,
        interpretation: tot >= 27 ? 'Stress perçu élevé (27–40)' : tot >= 14 ? 'Stress perçu modéré (14–26)' : 'Stress perçu faible (0–13)',
        riskLevel: risk,
        clinicalSummaryLine: `PSS-10 : ${roundNum(tot, 0)}/40`,
      };
    },
  },
  {
    id: 'pertes_sanguines_acceptables',
    title: 'Pertes sanguines maximales acceptables (MABL)',
    shortTitle: 'Pertes sang. accept.',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Calcul du volume sanguin pouvant être perdu en per-opératoire avant d’atteindre le seuil transfusionnel (Gross).',
    keywords: ['mabl', 'pertes sanguines acceptables', 'anesthésie', 'transfusion', 'vst'],
    fields: [
      { id: 'vst', label: 'Volume sanguin estimé (VST)', type: 'number', unit: 'mL', min: 200, max: 10000, step: 50, defaultValue: 4800 },
      { id: 'ht_init', label: 'Hématocrite (ou Hb) initial(e)', type: 'number', unit: '% ou g/dL', min: 5, max: 65, step: 0.5, defaultValue: 40 },
      { id: 'ht_cible', label: 'Hématocrite (ou Hb) minimal(e) acceptable', type: 'number', unit: '% ou g/dL', min: 5, max: 50, step: 0.5, defaultValue: 27 },
    ],
    formulaText: 'Formule de Gross : MABL = VST × (Hte_init − Hte_cible) / Hte_moyen ; Formule linéaire : VST × (Hte_init − Hte_cible) / Hte_init.',
    thresholdsText: 'Permet d’anticiper la stratégie d’épargne sanguine et la commande de CGR.',
    referenceText: 'Gross JB. Estimating allowable blood loss: corrected for dilution. Anesthesiology. 1983.',
    calculate: (inputs) => {
      const vst = parseNum(inputs.vst);
      const hi = parseNum(inputs.ht_init);
      const hc = parseNum(inputs.ht_cible);
      if (!vst || !hi || !hc || hi <= hc) return invalidResult('Vérifier VST et valeurs initiales > cibles.');
      const gross = vst * ((hi - hc) / ((hi + hc) / 2));
      const linear = vst * ((hi - hc) / hi);
      return {
        valid: true,
        primaryValue: `${roundNum(gross, 0)} mL (Gross)`,
        interpretation: `Linéaire : ${roundNum(linear, 0)} mL — Compensation volémique par cristalloïdes/colloïdes jusqu’à ce seuil`,
        riskLevel: 'info',
        clinicalSummaryLine: `Pertes sanguines acceptables (MABL Gross) : ${roundNum(gross, 0)} mL`,
      };
    },
  },
  {
    id: 'pesi',
    title: 'Scores PESI & sPESI (Embolie pulmonaire)',
    shortTitle: 'PESI / sPESI',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Stratification pronostique à 30 jours d’une embolie pulmonaire aiguë (Aujesky 2005 & Jiménez 2010).',
    keywords: ['pesi', 'spesi', 'embolie pulmonaire', 'mortalité', 'ambulatoire'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'age', label: 'Âge (+1 pt/an pour PESI ; ≥ 80 ans = +1 pt pour sPESI)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 62, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe (Homme = +10 pts PESI)', type: 'select', defaultValue: 'M', patientPrefillKey: 'sexe', options: [{ value: 'M', label: 'Homme (+10)' }, { value: 'F', label: 'Femme (0)' }] },
      { id: 'cancer', label: 'Cancer actif (+30 PESI / +1 sPESI)', type: 'checkbox', defaultValue: false },
      { id: 'ic', label: 'Insuffisance cardiaque chronique (+10 PESI / +1 sPESI*)', type: 'checkbox', defaultValue: false },
      { id: 'bpco', label: 'Maladie respiratoire chronique (+10 PESI / +1 sPESI*)', type: 'checkbox', defaultValue: false },
      { id: 'fc', label: 'Fréquence cardiaque (≥ 110 bpm = +20 PESI / +1 sPESI)', type: 'number', unit: 'bpm', min: 30, max: 240, defaultValue: 88, patientPrefillKey: 'fc' },
      { id: 'pas', label: 'PAS (< 100 mmHg = +30 PESI / +1 sPESI)', type: 'number', unit: 'mmHg', min: 40, max: 260, defaultValue: 120, patientPrefillKey: 'pas' },
      { id: 'fr', label: 'FR (≥ 30/min = +20 PESI)', type: 'number', unit: '/min', min: 6, max: 70, defaultValue: 18, patientPrefillKey: 'fr' },
      { id: 'temp', label: 'Température (< 36 °C = +20 PESI)', type: 'number', unit: '°C', min: 30, max: 43, step: 0.1, defaultValue: 37, patientPrefillKey: 'temp' },
      { id: 'consc', label: 'Altération de l’état mental (+60 PESI)', type: 'checkbox', defaultValue: false },
      { id: 'spo2', label: 'SpO2 (< 90 % = +20 PESI / +1 sPESI)', type: 'number', unit: '%', min: 50, max: 100, defaultValue: 96, patientPrefillKey: 'spo2' },
    ],
    formulaText: 'PESI = Âge + items pondérés (Classes I ≤65, II 66–85, III 86–105, IV 106–125, V >125). sPESI = 0 à 6 pts.',
    thresholdsText: 'PESI I–II ou sPESI = 0 : risque faible (mortalité 30j ≈ 1 %). PESI ≥ III ou sPESI ≥ 1 : risque intermédiaire/élevé (hospitalisation, rechercher dysfonction VD/troponine).',
    referenceText: 'Aujesky D et al. AJRCCM 2005 ; Jiménez D et al. Arch Intern Med. 2010 ; ESC PE Guidelines.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 62;
      const fc = parseNum(inputs.fc) ?? 88;
      const pas = parseNum(inputs.pas) ?? 120;
      const fr = parseNum(inputs.fr) ?? 18;
      const temp = parseNum(inputs.temp) ?? 37;
      const spo2 = parseNum(inputs.spo2) ?? 96;
      const cancer = isChecked(inputs.cancer);
      const cardResp = isChecked(inputs.ic) || isChecked(inputs.bpco);

      const pesi =
        age +
        (String(inputs.sexe || 'M') === 'M' ? 10 : 0) +
        (cancer ? 30 : 0) +
        (isChecked(inputs.ic) ? 10 : 0) +
        (isChecked(inputs.bpco) ? 10 : 0) +
        (fc >= 110 ? 20 : 0) +
        (pas < 100 ? 30 : 0) +
        (fr >= 30 ? 20 : 0) +
        (temp < 36 ? 20 : 0) +
        (isChecked(inputs.consc) ? 60 : 0) +
        (spo2 < 90 ? 20 : 0);

      const spesi =
        (age > 80 ? 1 : 0) +
        (cancer ? 1 : 0) +
        (cardResp ? 1 : 0) +
        (fc >= 110 ? 1 : 0) +
        (pas < 100 ? 1 : 0) +
        (spo2 < 90 ? 1 : 0);

      const cls = pesi <= 65 ? 'I' : pesi <= 85 ? 'II' : pesi <= 105 ? 'III' : pesi <= 125 ? 'IV' : 'V';
      const risk: RiskLevel = cls === 'V' || cls === 'IV' ? 'high' : cls === 'III' || spesi >= 1 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `PESI ${roundNum(pesi, 0)} (Cl. ${cls}) | sPESI ${spesi}`,
        interpretation: spesi === 0 && (cls === 'I' || cls === 'II') ? 'EP à faible risque — Sortie précoce / ambulatoire discutée si Hestia négatif' : 'EP à risque intermédiaire ou élevé — Hospitalisation & évaluation VD/troponine',
        riskLevel: risk,
        metrics: [
          { label: 'PESI', value: `${roundNum(pesi, 0)} (Classe ${cls})` },
          { label: 'sPESI', value: `${spesi} / 6` },
        ],
        clinicalSummaryLine: `PESI : ${roundNum(pesi, 0)} (Classe ${cls}) | sPESI : ${spesi}/6`,
      };
    },
  },

  // =========================================================================
  // T (1 manquant dans section T : Test de Marche 6 minutes)
  // =========================================================================
  {
    id: 'test_marche_6min',
    title: 'Test de Marche de 6 minutes (TM6 / 6MWT — Enright)',
    shortTitle: 'Test Marche 6 min',
    category: 'pneumo_sommeil',
    type: 'numeric',
    description: 'Évaluation de la capacité fonctionnelle sous-maximale (BPCO, HTAP, insuffisance cardiaque) et comparaison aux valeurs théoriques d’Enright.',
    keywords: ['tm6', '6mwt', 'marche 6 minutes', 'enright', 'bpco', 'htap'],
    supportsVitalAutoFill: true,
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'select', defaultValue: 'M', patientPrefillKey: 'sexe', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }] },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 18, max: 100, defaultValue: 60, patientPrefillKey: 'age' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 120, max: 220, defaultValue: 172 },
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 30, max: 220, defaultValue: 74, patientPrefillKey: 'poids' },
      { id: 'dist', label: 'Distance parcourue en 6 minutes', type: 'number', unit: 'm', min: 0, max: 1200, defaultValue: 450 },
      { id: 'spo2_min', label: 'SpO2 minimale en fin de test (optionnel)', type: 'number', unit: '%', min: 50, max: 100, defaultValue: 95 },
    ],
    formulaText: 'Enright H : (7,57 × Taille_cm) − (5,02 × Âge) − (1,76 × Poids_kg) − 309 ; F : (2,11 × Taille_cm) − (2,29 × Poids_kg) − (5,78 × Âge) + 667.',
    thresholdsText: 'Distance < 80 % de la théorique ou < 350 m (et/ou désaturation ≥ 4 % avec SpO2 < 90 %) : altération fonctionnelle significative.',
    referenceText: 'Enright PL, Sherrill DL. Reference equations for the six-minute walk in healthy adults. AJRCCM. 1998 ; ATS Statement 2002.',
    calculate: (inputs) => {
      const sexe = String(inputs.sexe || 'M') === 'F' ? 'F' : 'M';
      const age = parseNum(inputs.age);
      const t = parseNum(inputs.taille);
      const p = parseNum(inputs.poids);
      const d = parseNum(inputs.dist);
      const sp = parseNum(inputs.spo2_min);
      if (age === null || !t || !p || d === null) return invalidResult('Renseigner âge, taille, poids et distance parcourue.');
      const theo = sexe === 'M' ? 7.57 * t - 5.02 * age - 1.76 * p - 309 : 2.11 * t - 2.29 * p - 5.78 * age + 667;
      const pct = theo > 0 ? (d / theo) * 100 : 0;
      const desat = sp !== null && sp < 90;
      const risk: RiskLevel = d < 350 || pct < 65 || desat ? 'high' : pct < 80 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(d, 0)} m (${roundNum(pct, 0)} % théorique)`,
        interpretation: `Distance théorique (Enright) : ${roundNum(theo, 0)} m${sp !== null ? ` | SpO2 fin : ${roundNum(sp, 0)} %` : ''}`,
        riskLevel: risk,
        metrics: [
          { label: 'Distance parcourue', value: `${roundNum(d, 0)} m` },
          { label: 'Théorique (Enright)', value: `${roundNum(theo, 0)} m` },
          { label: '% théorique', value: `${roundNum(pct, 1)} %` },
        ],
        clinicalSummaryLine: `TM6 (6MWT) : ${roundNum(d, 0)} m (${roundNum(pct, 0)} % de la théorique ${roundNum(theo, 0)} m${sp !== null ? `, SpO2 min ${roundNum(sp, 0)}%` : ''})`,
      };
    },
  },
];
