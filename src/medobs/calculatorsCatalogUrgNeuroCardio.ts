import type {
  CalculatorDefinition,
  CalculatorInputValues,
  CalculatorResult,
  RiskLevel,
} from './calculatorsTypes';

export function parseNum(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(',', '.');
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function isChecked(val: unknown): boolean {
  return val === true || val === 'true' || val === 1 || val === '1';
}

export function roundNum(val: number, decimals = 2): string {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(val * factor) / factor;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(decimals).replace(/\.?0+$/, '');
}

export function invalidResult(error: string): CalculatorResult {
  return {
    valid: false,
    error,
    primaryValue: '—',
    interpretation: error,
    riskLevel: 'info',
    clinicalSummaryLine: '',
  };
}

export const CALCULATORS_URG_NEURO_CARDIO: CalculatorDefinition[] = [
  // =========================================================================
  // 1. ACCÈS VEINEUX ET GESTES TECHNIQUES
  // =========================================================================
  {
    id: 'adiva',
    title: 'Score A-DIVA (Adult Difficult Intravenous Access)',
    shortTitle: 'Score A-DIVA',
    category: 'acces_veineux',
    type: 'criteria',
    description: 'Prédiction de la difficulté d’accès intraveineux périphérique chez l’adulte (5 critères, score 0–5).',
    keywords: ['adiva', 'a-diva', 'veine', 'cathéter', 'perfusion', 'vvp', 'accès veineux', 'ponction'],
    fields: [
      {
        id: 'palpabilite',
        label: '1. Palpabilité — Est-il impossible de palper la veine ciblée au membre supérieur ?',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Palpable (0 pt)', points: 0 },
          { value: '1', label: '1 — Non palpable (+1 pt)', points: 1 },
        ],
      },
      {
        id: 'historique',
        label: '2. Historique d’accès IV difficile — A-t-il été difficile d’insérer un cathéter IV par le passé ?',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Non (0 pt)', points: 0 },
          { value: '1', label: '1 — Oui (+1 pt)', points: 1 },
        ],
      },
      {
        id: 'visibilite',
        label: '3. Visibilité — Est-il impossible de visualiser la veine ciblée au membre supérieur ?',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Visible (0 pt)', points: 0 },
          { value: '1', label: '1 — Non visible (+1 pt)', points: 1 },
        ],
      },
      {
        id: 'chirurgie_urgence',
        label: '4. Indication à une chirurgie non planifiée — Le patient doit-il être opéré en urgence ?',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Non (0 pt)', points: 0 },
          { value: '1', label: '1 — Oui (+1 pt)', points: 1 },
        ],
      },
      {
        id: 'diametre_veine',
        label: '5. Diamètre de la veine ≤ 2 mm — La veine a-t-elle un diamètre ≤ 2 millimètres ?',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Non (> 2 mm) (0 pt)', points: 0 },
          { value: '1', label: '1 — Oui (≤ 2 mm) (+1 pt)', points: 1 },
        ],
      },
    ],
    formulaText: 'Somme des 5 critères (0 ou 1 point chacun) : Palpabilité + Historique VVP difficile + Visibilité + Chirurgie non planifiée + Diamètre veineux ≤ 2 mm (Total 0 à 5).',
    thresholdsText: '0–1 : Risque faible (taux de succès élevé au 1er essai) | 2–3 : Risque modéré | ≥ 4 : Risque élevé (prévoir échoguidage / opérateur expérimenté).',
    referenceText: 'Van Loon FHJ, Puijn LAPM, Houterman S, Bouwman ARA. Development of the A-DIVA Scale: A Clinical Predictive Scale to Identify Difficult Intravenous Access in Adult Patients Based on Clinical Observations. Medicine (Baltimore). 2016;95(16):e3428.',
    calculate: (inputs) => {
      const keys = ['palpabilite', 'historique', 'visibilite', 'chirurgie_urgence', 'diametre_veine'];
      const score = keys.reduce((acc, k) => acc + (Number(inputs[k] ?? 0) === 1 ? 1 : 0), 0);
      let interpretation = 'Risque faible d’accès intraveineux difficile';
      let riskLevel: RiskLevel = 'low';
      if (score >= 4) {
        interpretation = 'Risque élevé de VVP difficile — Privilégier le guidage échographique ou un opérateur expert dès la 1re tentative';
        riskLevel = 'high';
      } else if (score >= 2) {
        interpretation = 'Risque modéré d’accès intraveineux difficile — Préparer un repérage soigneux / aide échographique';
        riskLevel = 'moderate';
      }
      return {
        valid: true,
        primaryValue: `${score} / 5`,
        interpretation,
        riskLevel,
        clinicalSummaryLine: `Score A-DIVA : ${score}/5 (${score >= 4 ? 'Risque élevé' : score >= 2 ? 'Risque modéré' : 'Risque faible'})`,
      };
    },
  },

  // =========================================================================
  // 2. URGENCES, CHOC, TRAUMATOLOGIE ET RÉANIMATION
  // =========================================================================
  {
    id: 'vittel',
    title: 'Critères de Vittel (Traumatisé sévère)',
    shortTitle: 'Vittel',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Triage préhospitalier et hospitalier des patients traumatisés graves (5 étapes).',
    keywords: ['vittel', 'traumatisme', 'polytraumatisé', 'triage', 'avp', 'urgences'],
    fields: [
      { id: 'v_glasgow', label: 'Variables physiologiques : Glasgow < 13', type: 'checkbox', defaultValue: false },
      { id: 'v_pas', label: 'Variables physiologiques : PAS < 90 mmHg', type: 'checkbox', defaultValue: false },
      { id: 'v_spo2', label: 'Variables physiologiques : SpO2 < 90 %', type: 'checkbox', defaultValue: false },
      { id: 'v_cinetique', label: 'Cinétique violente (éjection, décès autre passager, chute > 6 m, victime projetée/écrasée, déformation sévère, blast)', type: 'checkbox', defaultValue: false },
      { id: 'v_anat', label: 'Lésion anatomique grave (trauma pénétrant tête/cou/thorax/abdomen/bassin, volet thoracique, brûlure sévère, fracture bassin/≥2 os longs, amputation/ischémie membre, déficit médullaire)', type: 'checkbox', defaultValue: false },
      { id: 'v_rea', label: 'Réanimation préhospitalière (ventilation assistée, remplissage > 1000 mL colloïdes / catécholamines, pantalon antichoc)', type: 'checkbox', defaultValue: false },
      { id: 'v_terrain', label: 'Terrain à évaluer (âge > 65 ans, insuffisance cardiaque/coronarienne, respiratoire, grossesse, trouble de la crase)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'La présence d’un seul critère parmi les 4 premières étapes (physiologique, cinétique, anatomique, réanimation) définit un traumatisé grave ; la 5e étape (terrain) justifie une évaluation médicale vers un centre spécialisé.',
    thresholdsText: '≥ 1 critère majeur (étapes 1–4) : Traumatisé grave — Orientation directe vers salle de déchoquage / Trauma Center | Terrain isolé : Discuter orientation spécialisée.',
    referenceText: 'Riou B, Thicoïpé M, Atain-Kouadio P, Carli P. Comment évaluer la gravité d’un traumatisé grave ? SFAR / SAMU de France (Critères de Vittel, 2002).',
    calculate: (inputs) => {
      const majorKeys = ['v_glasgow', 'v_pas', 'v_spo2', 'v_cinetique', 'v_anat', 'v_rea'];
      const majorCount = majorKeys.filter((k) => isChecked(inputs[k])).length;
      const terrain = isChecked(inputs.v_terrain);
      if (majorCount >= 1) {
        return {
          valid: true,
          primaryValue: `${majorCount} critère(s) majeur(s)`,
          interpretation: 'Traumatisé grave confirmé — Activation filière déchoquage / Trauma Center de niveau 1',
          riskLevel: 'high',
          details: terrain ? ['Facteur de terrain aggravant également présent.'] : undefined,
          clinicalSummaryLine: `Critères de Vittel : Positif (${majorCount} critère(s) majeur(s)${terrain ? ' + terrain' : ''})`,
        };
      }
      if (terrain) {
        return {
          valid: true,
          primaryValue: 'Terrain à risque uniquement',
          interpretation: 'Aucun critère majeur, mais terrain vulnérable — Évaluation médicale spécialisée requise',
          riskLevel: 'moderate',
          clinicalSummaryLine: 'Critères de Vittel : Terrain à risque isolé',
        };
      }
      return {
        valid: true,
        primaryValue: '0 critère',
        interpretation: 'Aucun critère de gravité de Vittel coché — Poursuivre la surveillance clinique',
        riskLevel: 'low',
        clinicalSummaryLine: 'Critères de Vittel : 0 critère',
      };
    },
  },
  {
    id: 'shock_index',
    title: 'Shock Index (Indice de Choc)',
    shortTitle: 'Shock Index',
    category: 'urgences_rea',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Évaluation rapide de la gravité hémodynamique et du choc (FC / PAS).',
    keywords: ['shock index', 'choc', 'hémorragie', 'polytraumatisé', 'fc', 'pas', 'tachycardie', 'hypotension'],
    fields: [
      { id: 'fc', label: 'Fréquence cardiaque (FC)', type: 'number', unit: 'bpm', min: 20, max: 260, placeholder: 'ex: 95', patientPrefillKey: 'fc' },
      { id: 'pas', label: 'Pression artérielle systolique (PAS)', type: 'number', unit: 'mmHg', min: 30, max: 300, placeholder: 'ex: 110', patientPrefillKey: 'pas' },
      { id: 'pad', label: 'Pression artérielle diastolique (PAD, optionnel pour SI modifié)', type: 'number', unit: 'mmHg', min: 15, max: 200, placeholder: 'ex: 70', patientPrefillKey: 'pad' },
    ],
    formulaText: 'Shock Index (SI) = FC / PAS | Shock Index modifié (MSI) = FC / PAM avec PAM = (PAS + 2×PAD)/3.',
    thresholdsText: 'SI normal : 0,5 – 0,7 | ≥ 0,8–0,9 : Suspect d’hypovolémie occulte | ≥ 1,0 : État de choc probable / risque transfusionnel | ≥ 1,4 : Choc sévère (mortalité élevée). MSI > 1,3 anormal.',
    referenceText: 'Allgöwer M, Burri C. Shock index. Dtsch Med Wochenschr. 1967;92(43):1947-1950 ; Liu YC et al. Modified shock index. Am J Emerg Med. 2012.',
    calculate: (inputs) => {
      const fc = parseNum(inputs.fc);
      const pas = parseNum(inputs.pas);
      const pad = parseNum(inputs.pad);
      if (fc === null || pas === null) return invalidResult('Renseignez la FC et la PAS.');
      if (fc <= 0 || pas <= 0) return invalidResult('La FC et la PAS doivent être strictement positives.');
      if (pad !== null && pad <= 0) return invalidResult('La PAD doit être strictement positive.');
      const si = fc / pas;
      const metrics = [{ label: 'Shock Index (SI)', value: roundNum(si, 2) }];
      let msiText = '';
      if (pad !== null) {
        const pam = (pas + 2 * pad) / 3;
        const msi = fc / pam;
        metrics.push({ label: 'PAM estimée', value: `${roundNum(pam, 1)} mmHg` });
        metrics.push({ label: 'Shock Index modifié', value: roundNum(msi, 2) });
        msiText = ` ; MSI ${roundNum(msi, 2)}`;
      }
      let riskLevel: RiskLevel = 'normal';
      let interpretation = 'Normovolémie / hémodynamique stable (0,5 – 0,7)';
      if (si >= 1.4) {
        riskLevel = 'high';
        interpretation = 'État de choc sévère — Risque vital élevé, réanimation urgente';
      } else if (si >= 1.0) {
        riskLevel = 'high';
        interpretation = 'État de choc probable (SI ≥ 1,0) — Remplissage / recherche saignement ou sepsis';
      } else if (si >= 0.8) {
        riskLevel = 'moderate';
        interpretation = 'Zone de vigilance (0,8 – 0,99) — Choc compensé ou hypovolémie débutante possible';
      } else if (si < 0.5) {
        riskLevel = 'low';
        interpretation = 'SI < 0,5 (bradycardie relative ou HTA marquée)';
      }
      return {
        valid: true,
        primaryValue: roundNum(si, 2),
        interpretation,
        riskLevel,
        metrics,
        clinicalSummaryLine: `Shock Index : ${roundNum(si, 2)}${msiText} (${si >= 1 ? 'Choc probable' : si >= 0.8 ? 'Vigilance' : 'Stable'})`,
      };
    },
  },
  {
    id: 'sepsis3',
    title: 'Sepsis & Choc septique (Critères SEPSIS-3)',
    shortTitle: 'SEPSIS-3',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Définition internationale et classification du sepsis et du choc septique (2016).',
    keywords: ['sepsis', 'sepsis-3', 'choc septique', 'sofa', 'lactates', 'infection', 'vasopresseurs'],
    fields: [
      { id: 'infection', label: 'Infection suspectée ou documentée', type: 'checkbox', defaultValue: false },
      { id: 'delta_sofa', label: 'Augmentation aiguë du score SOFA ≥ 2 points (dysfonction d’organe)', type: 'checkbox', defaultValue: false },
      { id: 'vasopresseurs', label: 'Nécessité de vasopresseurs pour maintenir PAM ≥ 65 mmHg malgré remplissage adéquat', type: 'checkbox', defaultValue: false },
      { id: 'lactates', label: 'Lactates sériques > 2 mmol/L (18 mg/dL) en l’absence d’hypovolémie', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Sepsis = Infection suspectée/documentée + ΔSOFA ≥ 2. Choc septique = Sepsis + Vasopresseurs pour PAM ≥ 65 mmHg + Lactatémie > 2 mmol/L.',
    thresholdsText: 'Pas de sepsis : critère incomplet | Sepsis (mortalité ~10 %) : Infection + ΔSOFA ≥ 2 | Choc septique (mortalité >40 %) : Sepsis + vasopresseurs + lactates > 2 mmol/L.',
    referenceText: 'Singer M, Deutschman CS, Seymour CW, et al. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016;315(8):801-810.',
    calculate: (inputs) => {
      const inf = isChecked(inputs.infection);
      const sofa = isChecked(inputs.delta_sofa);
      const vaso = isChecked(inputs.vasopresseurs);
      const lact = isChecked(inputs.lactates);
      if (inf && sofa && vaso && lact) {
        return {
          valid: true,
          primaryValue: 'Choc septique (SEPSIS-3)',
          interpretation: 'Choc septique avéré — Antibiothérapie urgente < 1h, contrôle foyer infectieux, hémodynamique',
          riskLevel: 'high',
          clinicalSummaryLine: 'SEPSIS-3 : Choc septique (ΔSOFA ≥ 2 + vasopresseurs + lactates > 2 mmol/L)',
        };
      }
      if (inf && sofa) {
        return {
          valid: true,
          primaryValue: 'Sepsis (SEPSIS-3)',
          interpretation: 'Sepsis confirmé (dysfonction d’organe aiguë liée à une infection) — Surveillance lactates & réanimation précoce',
          riskLevel: 'high',
          details: vaso || lact ? ['Un des critères de choc septique est présent : réévaluer la volémie et la lactatémie.'] : undefined,
          clinicalSummaryLine: 'SEPSIS-3 : Sepsis confirmé (Infection + ΔSOFA ≥ 2)',
        };
      }
      if (inf) {
        return {
          valid: true,
          primaryValue: 'Infection sans critères SEPSIS-3',
          interpretation: 'Infection sans dysfonction d’organe (ΔSOFA < 2) — Surveiller l’apparition d’un qSOFA/SOFA ≥ 2',
          riskLevel: 'moderate',
          clinicalSummaryLine: 'SEPSIS-3 : Infection simple (critères de sepsis non atteints)',
        };
      }
      return {
        valid: true,
        primaryValue: 'Critères SEPSIS-3 non réunis',
        interpretation: 'Cochez une infection suspectée/prouvée et la dysfonction d’organe associée.',
        riskLevel: 'low',
        clinicalSummaryLine: 'SEPSIS-3 : Critères non réunis',
      };
    },
  },
  {
    id: 'sris_sepsis12',
    title: 'SRIS et Sepsis (Critères SEPSIS 1-2)',
    shortTitle: 'SRIS / SEPSIS 1-2',
    category: 'urgences_rea',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Syndrome de Réponse Inflammatoire Systémique (SRIS) et ancienne gradation Sepsis 1-2.',
    keywords: ['sris', 'sirs', 'sepsis 1', 'sepsis 2', 'température', 'leucocytes', 'fr', 'fc'],
    fields: [
      { id: 'temp_c', label: 'Température corporelle (T° > 38 °C ou < 36 °C)', type: 'number', unit: '°C', min: 25, max: 44, step: 0.1, placeholder: 'ex: 38.5', patientPrefillKey: 'temp' },
      { id: 'fc', label: 'Fréquence cardiaque (> 90 bpm)', type: 'number', unit: 'bpm', min: 20, max: 260, placeholder: 'ex: 98', patientPrefillKey: 'fc' },
      { id: 'fr', label: 'Fréquence respiratoire (> 20 cpm)', type: 'number', unit: 'cpm', min: 4, max: 80, placeholder: 'ex: 22', patientPrefillKey: 'fr' },
      { id: 'paco2_bas', label: 'Ou PaCO2 < 32 mmHg (hyperventilation)', type: 'checkbox', defaultValue: false },
      { id: 'gb_abn', label: 'Leucocytes > 12 000/mm³ ou < 4 000/mm³ ou > 10 % de formes immatures', type: 'checkbox', defaultValue: false },
      { id: 'infection_doc', label: 'Foyer infectieux suspecté ou documenté', type: 'checkbox', defaultValue: false },
      { id: 'dysfonction', label: 'Dysfonction d’organe, hypoperfusion ou hypotension (PAS < 90)', type: 'checkbox', defaultValue: false },
      { id: 'hypotension_refractaire', label: 'Hypotension réfractaire au remplissage vasculaire', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'SRIS = ≥ 2 critères parmi : T° (>38 ou <36°C), FC >90/min, FR >20/min ou PaCO2 <32 mmHg, GB (>12 G/L, <4 G/L ou >10% immatures).',
    thresholdsText: 'SRIS < 2 : Pas de SRIS | SRIS ≥ 2 + Infection = Sepsis (1-2) | + Dysfonction = Sepsis sévère | + Hypotension réfractaire = Choc septique.',
    referenceText: 'Bone RC et al. Chest 1992;101:1644-1655 ; Levy MM et al. 2001 SCCM/ESICM/ACCP/ATS/SIS International Sepsis Definitions Conference (Crit Care Med 2003).',
    calculate: (inputs) => {
      const t = parseNum(inputs.temp_c);
      const fc = parseNum(inputs.fc);
      const fr = parseNum(inputs.fr);
      let sris = 0;
      const hit: string[] = [];
      if (t !== null && (t > 38 || t < 36)) {
        sris++;
        hit.push(`T° ${t}°C`);
      }
      if (fc !== null && fc > 90) {
        sris++;
        hit.push(`FC ${fc} bpm`);
      }
      if ((fr !== null && fr > 20) || isChecked(inputs.paco2_bas)) {
        sris++;
        hit.push(fr !== null && fr > 20 ? `FR ${fr} cpm` : 'PaCO2 < 32');
      }
      if (isChecked(inputs.gb_abn)) {
        sris++;
        hit.push('GB anormaux');
      }
      const inf = isChecked(inputs.infection_doc);
      const dysf = isChecked(inputs.dysfonction);
      const refrac = isChecked(inputs.hypotension_refractaire);

      let stage = sris >= 2 ? 'SRIS positif' : 'Pas de SRIS';
      let riskLevel: RiskLevel = sris >= 2 ? 'moderate' : 'low';
      if (sris >= 2 && inf && refrac) {
        stage = 'Choc septique (SEPSIS 1-2)';
        riskLevel = 'high';
      } else if (sris >= 2 && inf && dysf) {
        stage = 'Sepsis sévère (SEPSIS 1-2)';
        riskLevel = 'high';
      } else if (sris >= 2 && inf) {
        stage = 'Sepsis (SEPSIS 1-2)';
        riskLevel = 'moderate';
      }
      return {
        valid: true,
        primaryValue: `${sris} / 4 critères SRIS`,
        interpretation: stage,
        riskLevel,
        details: hit.length ? [`Critères positifs : ${hit.join(', ')}`] : ['Aucun critère SRIS atteint sur les valeurs saisies.'],
        clinicalSummaryLine: `SRIS : ${sris}/4 — ${stage}`,
      };
    },
  },
  {
    id: 'sofa',
    title: 'Score SOFA (Sequential Organ Failure Assessment)',
    shortTitle: 'SOFA',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Évaluation de la défaillance multiviscérale (6 systèmes, score de 0 à 24).',
    keywords: ['sofa', 'sepsis', 'réanimation', 'organes', 'plaquettes', 'bilirubine', 'créatinine', 'glasgow'],
    fields: [
      {
        id: 'resp',
        label: '1. Respiration — PaO2 / FiO2 (mmHg)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '≥ 400 (0 pt)' },
          { value: '1', label: '< 400 (1 pt)' },
          { value: '2', label: '< 300 (2 pts)' },
          { value: '3', label: '< 200 avec support respiratoire (3 pts)' },
          { value: '4', label: '< 100 avec support respiratoire (4 pts)' },
        ],
      },
      {
        id: 'coag',
        label: '2. Coagulation — Plaquettes (×10³/mm³ ou G/L)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '≥ 150 (0 pt)' },
          { value: '1', label: '< 150 (1 pt)' },
          { value: '2', label: '< 100 (2 pts)' },
          { value: '3', label: '< 50 (3 pts)' },
          { value: '4', label: '< 20 (4 pts)' },
        ],
      },
      {
        id: 'foie',
        label: '3. Foie — Bilirubine totale',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '< 20 µmol/L (< 1,2 mg/dL) (0 pt)' },
          { value: '1', label: '20–32 µmol/L (1,2–1,9 mg/dL) (1 pt)' },
          { value: '2', label: '33–101 µmol/L (2,0–5,9 mg/dL) (2 pts)' },
          { value: '3', label: '102–204 µmol/L (6,0–11,9 mg/dL) (3 pts)' },
          { value: '4', label: '> 204 µmol/L (≥ 12,0 mg/dL) (4 pts)' },
        ],
      },
      {
        id: 'cardio',
        label: '4. Cardiovasculaire — PAM et amines vasopressives (µg/kg/min)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'PAM ≥ 70 mmHg sans amines (0 pt)' },
          { value: '1', label: 'PAM < 70 mmHg (1 pt)' },
          { value: '2', label: 'Dopamine ≤ 5 ou Dobutamine quelle que soit la dose (2 pts)' },
          { value: '3', label: 'Dopamine > 5 ou Noradrénaline/Adrénaline ≤ 0,1 (3 pts)' },
          { value: '4', label: 'Dopamine > 15 ou Noradrénaline/Adrénaline > 0,1 (4 pts)' },
        ],
      },
      {
        id: 'snc',
        label: '5. Système nerveux central — Score de Glasgow',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '15 (0 pt)' },
          { value: '1', label: '13–14 (1 pt)' },
          { value: '2', label: '10–12 (2 pts)' },
          { value: '3', label: '6–9 (3 pts)' },
          { value: '4', label: '< 6 (4 pts)' },
        ],
      },
      {
        id: 'rein',
        label: '6. Rein — Créatinine ou Diurèse',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '< 110 µmol/L (< 1,2 mg/dL) (0 pt)' },
          { value: '1', label: '110–170 µmol/L (1,2–1,9 mg/dL) (1 pt)' },
          { value: '2', label: '171–299 µmol/L (2,0–3,4 mg/dL) (2 pts)' },
          { value: '3', label: '300–440 µmol/L (3,5–4,9 mg/dL) ou Diurèse < 500 mL/j (3 pts)' },
          { value: '4', label: '> 440 µmol/L (≥ 5,0 mg/dL) ou Diurèse < 200 mL/j (4 pts)' },
        ],
      },
    ],
    formulaText: 'Somme des 6 sous-scores (0 à 4 chacun) : Respiration + Coagulation + Foie + Cardiovasculaire + SNC + Rein (0 à 24).',
    thresholdsText: 'ΔSOFA ≥ 2 : Critère de Sepsis (SEPSIS-3). Mortalité hospitalière croissante : 0–6 (<10 %), 7–9 (~15–20 %), 10–12 (~40–50 %), >12 (>50–80 %).',
    referenceText: 'Vincent JL et al. The SOFA (Sepsis-related Organ Failure Assessment) score to describe organ dysfunction/failure. Intensive Care Med. 1996;22(7):707-710.',
    calculate: (inputs) => {
      const keys = ['resp', 'coag', 'foie', 'cardio', 'snc', 'rein'];
      const score = keys.reduce((acc, k) => acc + Number(inputs[k] ?? 0), 0);
      let riskLevel: RiskLevel = 'low';
      let interpretation = 'Défaillance d’organe absente ou mineure';
      if (score >= 11) {
        riskLevel = 'high';
        interpretation = 'Défaillance multiviscérale sévère (mortalité élevée > 40–80 %)';
      } else if (score >= 6) {
        riskLevel = 'high';
        interpretation = 'Défaillance multiviscérale significative (mortalité ~15–40 %)';
      } else if (score >= 2) {
        riskLevel = 'moderate';
        interpretation = 'Score ≥ 2 : Si augmentation aiguë ≥ 2 liée à une infection, définit un Sepsis (SEPSIS-3)';
      }
      return {
        valid: true,
        primaryValue: `${score} / 24`,
        interpretation,
        riskLevel,
        clinicalSummaryLine: `Score SOFA : ${score}/24`,
      };
    },
  },
  {
    id: 'qsofa',
    title: 'Score qSOFA (Quick SOFA)',
    shortTitle: 'qSOFA',
    category: 'urgences_rea',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Dépistage rapide hors réanimation des patients infectés à risque d’évolution défavorable.',
    keywords: ['qsofa', 'sepsis', 'fr', 'pas', 'glasgow', 'conscience', 'triage'],
    fields: [
      { id: 'fr', label: 'Fréquence respiratoire (seuil ≥ 22 cpm)', type: 'number', unit: 'cpm', min: 4, max: 80, placeholder: 'ex: 24', patientPrefillKey: 'fr' },
      { id: 'pas', label: 'Pression artérielle systolique (seuil ≤ 100 mmHg)', type: 'number', unit: 'mmHg', min: 30, max: 300, placeholder: 'ex: 95', patientPrefillKey: 'pas' },
      { id: 'alt_conscience', label: 'Altération de l’état mental (Glasgow < 15)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par critère : FR ≥ 22/min + PAS ≤ 100 mmHg + Altération de conscience (GCS < 15). Total 0 à 3.',
    thresholdsText: '0–1 : Risque faible (ne dispense pas d’une surveillance clinique ni du calcul du SOFA si suspicion d’infection) | ≥ 2 : Haut risque de mortalité hospitalière et de séjour en réanimation.',
    referenceText: 'Singer M, Deutschman CS, Seymour CW, et al. JAMA. 2016;315(8):801-810 (SEPSIS-3) ; Evans L et al. Surviving Sepsis Campaign 2021.',
    calculate: (inputs) => {
      const fr = parseNum(inputs.fr);
      const pas = parseNum(inputs.pas);
      const alt = isChecked(inputs.alt_conscience);
      const pFr = fr !== null && fr >= 22 ? 1 : 0;
      const pPas = pas !== null && pas <= 100 ? 1 : 0;
      const pAlt = alt ? 1 : 0;
      const total = pFr + pPas + pAlt;
      const riskLevel: RiskLevel = total >= 2 ? 'high' : total === 1 ? 'moderate' : 'low';
      const interpretation =
        total >= 2
          ? 'qSOFA ≥ 2 : Risque élevé d’issue défavorable — Évaluation rapide d’un Sepsis (SOFA, lactates) et prise en charge urgente'
          : total === 1
          ? 'qSOFA = 1 : Risque intermédiaire — Réévaluer régulièrement si suspicion infectieuse'
          : 'qSOFA = 0 : Risque immédiat faible sur ces 3 critères';
      return {
        valid: true,
        primaryValue: `${total} / 3`,
        interpretation,
        riskLevel,
        details: [
          `FR ≥ 22 cpm : ${pFr ? 'Oui (+1)' : 'Non (0)'}`,
          `PAS ≤ 100 mmHg : ${pPas ? 'Oui (+1)' : 'Non (0)'}`,
          `Altération conscience (GCS < 15) : ${pAlt ? 'Oui (+1)' : 'Non (0)'}`,
        ],
        clinicalSummaryLine: `qSOFA : ${total}/3 (${total >= 2 ? 'Risque élevé' : 'Faible/Modéré'})`,
      };
    },
  },
  {
    id: 'rissc',
    title: 'Score RISSC (Risque d’aggravation du sepsis)',
    shortTitle: 'RISSC',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Identification précoce des patients septiques à haut risque d’aggravation en réanimation ou décès.',
    keywords: ['rissc', 'sepsis', 'aggravation', 'réanimation', 'lactates', 'hypotension'],
    fields: [
      { id: 'r_age', label: 'Âge ≥ 65 ans (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'r_immunodep', label: 'Immunodépression / comorbidité sévère (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'r_lactates', label: 'Hyperlactatémie > 2 mmol/L (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'r_hypo', label: 'Hypotension persistante (PAS < 90 ou PAM < 65 mmHg) (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'r_resp', label: 'Détresse respiratoire (FR ≥ 25 ou SpO2 < 92 %) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'r_neuro', label: 'Encéphalopathie / confusion aiguë (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score pondéré selon âge/terrain (+1/+1), hyperlactatémie (+2), instabilité hémodynamique (+2), détresse respiratoire (+1) et encéphalopathie (+1) (0 à 8).',
    thresholdsText: '0–1 : Risque faible | 2–3 : Risque intermédiaire (surveillance rapprochée) | ≥ 4 : Risque élevé d’aggravation vers choc septique ou réanimation.',
    referenceText: 'Critères clinico-biologiques d’alerte précoce d’aggravation septique (Surviving Sepsis Campaign / SRLF-SFMU).',
    calculate: (inputs) => {
      const score =
        (isChecked(inputs.r_age) ? 1 : 0) +
        (isChecked(inputs.r_immunodep) ? 1 : 0) +
        (isChecked(inputs.r_lactates) ? 2 : 0) +
        (isChecked(inputs.r_hypo) ? 2 : 0) +
        (isChecked(inputs.r_resp) ? 1 : 0) +
        (isChecked(inputs.r_neuro) ? 1 : 0);
      const riskLevel: RiskLevel = score >= 4 ? 'high' : score >= 2 ? 'moderate' : 'low';
      const interpretation =
        score >= 4
          ? 'Risque élevé d’aggravation en réanimation — Avis réanimateur et monitorage continu'
          : score >= 2
          ? 'Risque modéré d’aggravation — Contrôle lactates et constantes rapproché'
          : 'Risque faible sur cette grille';
      return {
        valid: true,
        primaryValue: `${score} / 8`,
        interpretation,
        riskLevel,
        clinicalSummaryLine: `Score RISSC : ${score}/8 (${score >= 4 ? 'Risque élevé' : score >= 2 ? 'Modéré' : 'Faible'})`,
      };
    },
  },
  {
    id: 'rox',
    title: 'Index ROX (Oxygénothérapie à Haut Débit Nasal)',
    shortTitle: 'Index ROX',
    category: 'urgences_rea',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Prédiction du succès ou de l’échec de l’OHD nasal dans l’insuffisance respiratoire aiguë hypoxémique.',
    keywords: ['rox', 'ohd', 'optiflow', 'intubation', 'spo2', 'fio2', 'fr', 'détresse respiratoire'],
    fields: [
      { id: 'spo2', label: 'Saturation pulsée en O2 (SpO2)', type: 'number', unit: '%', min: 30, max: 100, placeholder: 'ex: 94', patientPrefillKey: 'spo2' },
      { id: 'fio2', label: 'Fraction inspirée en O2 (FiO2 en %)', type: 'number', unit: '%', min: 21, max: 100, defaultValue: 60, placeholder: 'ex: 60' },
      { id: 'fr', label: 'Fréquence respiratoire (FR)', type: 'number', unit: 'cpm', min: 4, max: 80, placeholder: 'ex: 26', patientPrefillKey: 'fr' },
    ],
    formulaText: 'Index ROX = (SpO2 / (FiO2 / 100)) / FR.',
    thresholdsText: '≥ 4,88 (à H2, H6 ou H12) : Faible risque d’échec / intubation | Zone grise : surveiller et réévaluer | < 2,85 à H2, < 3,47 à H6 ou < 3,85 à H12 : Risque élevé d’échec de l’OHD (discuter intubation).',
    referenceText: 'Roca O, Caralt B, Messika J, et al. An Index Combining Respiratory Rate and Oxygenation to Predict Outcome of Nasal High-Flow Therapy. Am J Respir Crit Care Med. 2019;199(11):1368-1376.',
    calculate: (inputs) => {
      const spo2 = parseNum(inputs.spo2);
      const fio2Pct = parseNum(inputs.fio2);
      const fr = parseNum(inputs.fr);
      if (spo2 === null || fio2Pct === null || fr === null) return invalidResult('Renseignez SpO2, FiO2 et FR.');
      if (fio2Pct < 21 || fio2Pct > 100) return invalidResult('La FiO2 doit être comprise entre 21 % et 100 %.');
      if (fr <= 0) return invalidResult('La fréquence respiratoire doit être > 0.');
      const sfRatio = spo2 / (fio2Pct / 100);
      const rox = sfRatio / fr;
      let riskLevel: RiskLevel = 'moderate';
      let interpretation = 'Zone intermédiaire — Réévaluation rapprochée à H2, H6 et H12 indispensable';
      if (rox >= 4.88) {
        riskLevel = 'low';
        interpretation = 'ROX ≥ 4,88 : Bonne réponse probable à l’OHD nasal (faible risque d’intubation)';
      } else if (rox < 2.85) {
        riskLevel = 'high';
        interpretation = 'ROX < 2,85 : Risque très élevé d’échec de l’OHD dès H2 — Anticiper une intubation';
      } else if (rox < 3.85) {
        riskLevel = 'high';
        interpretation = 'ROX < 3,85 : Risque d’échec élevé à H6/H12 — Surveillance continue en soins critiques';
      }
      return {
        valid: true,
        primaryValue: roundNum(rox, 2),
        interpretation,
        riskLevel,
        metrics: [{ label: 'Rapport SpO2 / FiO2', value: roundNum(sfRatio, 1) }],
        clinicalSummaryLine: `Index ROX : ${roundNum(rox, 2)} (SpO2 ${spo2}%, FiO2 ${fio2Pct}%, FR ${fr}/min)`,
      };
    },
  },
  {
    id: 'safe_marche_ryan',
    title: 'Procédure SAFE-MARCHE-RYAN',
    shortTitle: 'SAFE-MARCHE-RYAN',
    category: 'urgences_rea',
    type: 'reference',
    description: 'Algorithme séquentiel de prise en charge d’un blessé de guerre, attentat ou tuerie de masse.',
    keywords: ['safe', 'marche', 'ryan', 'combat', 'tactique', 'attentat', 'garrot', 'triage'],
    fields: [
      { id: 'sm_safe', label: 'SAFE — Stop burning / Assess scene / Free from danger / Evaluate (sécurisation de zone)', type: 'checkbox', defaultValue: true },
      { id: 'sm_m', label: 'M — Massive bleeding : Garrot tactique / pansement hémostatique', type: 'checkbox', defaultValue: false },
      { id: 'sm_a', label: 'A — Airways : Libération VAS / canule naso-pharyngée / PLS', type: 'checkbox', defaultValue: false },
      { id: 'sm_r', label: 'R — Respiration : Pansement 3 côtés si plaie soufflante / exsufflation si PNO compressif', type: 'checkbox', defaultValue: false },
      { id: 'sm_c', label: 'C — Choc : Voie veineuse/IO, acide tranexamique précoce (<3h), prévention hypothermie', type: 'checkbox', defaultValue: false },
      { id: 'sm_h', label: 'H — Head & Hypothermia : Évaluation neuro (GCS/pupilles), couverture isothermique', type: 'checkbox', defaultValue: false },
      { id: 'sm_e', label: 'E — Evacuation : Priorisation MEDEVAC / damage control chirurgical', type: 'checkbox', defaultValue: false },
      { id: 'sm_ryan', label: 'RYAN — Réévaluation, Yeux/ORL, Analgésie/Antibioprophylaxie, Nettoyage/Conditionnement', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Séquence structurée SAFE → MARCHE → RYAN (Tactical Combat Casualty Care adapté par le SSA français).',
    thresholdsText: 'Priorité absolue : arrêt des hémorragies massives (M) avant tout geste non vital, puis A-R-C-H-E et réévaluation RYAN.',
    referenceText: 'Service de Santé des Armées (SSA) / Société Française de Médecine de Catastrophe (SFMC) — Protocole SAFE-MARCHE-RYAN.',
    calculate: (inputs) => {
      const done = ['sm_safe', 'sm_m', 'sm_a', 'sm_r', 'sm_c', 'sm_h', 'sm_e', 'sm_ryan'].filter((k) =>
        isChecked(inputs[k])
      ).length;
      return {
        valid: true,
        primaryValue: `${done} / 8 étapes validées`,
        interpretation:
          done === 8
            ? 'Séquence complète SAFE-MARCHE-RYAN vérifiée et prête pour l’évacuation'
            : 'Suivre l’ordre strict M → A → R → C → H → E puis RYAN',
        riskLevel: 'info',
        clinicalSummaryLine: `SAFE-MARCHE-RYAN : ${done}/8 séquences validées`,
      };
    },
  },

  // =========================================================================
  // 3. SÉDATION, NEUROLOGIE ET PSYCHIATRIE
  // =========================================================================
  {
    id: 'ramsay',
    title: 'Échelle de Ramsay',
    shortTitle: 'Ramsay',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Évaluation clinique du niveau de sédation (stades 1 à 6).',
    keywords: ['ramsay', 'sédation', 'réanimation', 'vigilance', 'coma'],
    fields: [
      {
        id: 'stade',
        label: 'Niveau observé',
        type: 'radio',
        defaultValue: '2',
        options: [
          { value: '1', label: '1 — Patient anxieux, agité ou impatient' },
          { value: '2', label: '2 — Patient coopérant, orienté et calme' },
          { value: '3', label: '3 — Patient endormi, répond uniquement aux ordres simples' },
          { value: '4', label: '4 — Endormi, réponse vive à la percussion glabellaire ou stimulation sonore forte' },
          { value: '5', label: '5 — Endormi, réponse lente à la percussion glabellaire ou stimulation sonore forte' },
          { value: '6', label: '6 — Endormi, aucune réponse aux stimulations' },
        ],
      },
    ],
    formulaText: 'Échelle ordinale à 6 degrés (1 : agitation à 6 : absence totale de réponse).',
    thresholdsText: '1 : Sédation insuffisante | 2–3 : Sédation légère / cible usuelle en ventilation | 4–6 : Sédation profonde (à limiter hors indication spécifique).',
    referenceText: 'Ramsay MA, Savege TM, Simpson BR, Goodwin R. Controlled sedation with alphaxalone-alphadolone. BMJ. 1974;2(5920):656-659.',
    calculate: (inputs) => {
      const val = Number(inputs.stade ?? 2);
      const riskLevel: RiskLevel = val === 1 ? 'moderate' : val >= 5 ? 'high' : 'low';
      const interp =
        val === 1
          ? 'Sédation insuffisante (patient agité/anxieux)'
          : val <= 3
          ? 'Sédation adaptée / coopérant (objectif standard 2–3)'
          : val === 4
          ? 'Sédation modérée à profonde'
          : 'Sédation très profonde / absence de réponse';
      return {
        valid: true,
        primaryValue: `Ramsay ${val} / 6`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Échelle de Ramsay : ${val}/6 (${interp})`,
      };
    },
  },
  {
    id: 'rass',
    title: 'Échelle RASS (Richmond Agitation-Sedation Scale)',
    shortTitle: 'RASS',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Échelle standardisée d’agitation et de sédation de -5 à +4.',
    keywords: ['rass', 'sédation', 'agitation', 'délirium', 'réanimation'],
    fields: [
      {
        id: 'score',
        label: 'Score RASS observé',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '4', label: '+4 — Combatif, violent, danger immédiat pour l’équipe' },
          { value: '3', label: '+3 — Très agité, tire ou arrache sondes/cathéters, agressif' },
          { value: '2', label: '+2 — Agité, mouvements fréquents sans but, désadapté du respirateur' },
          { value: '1', label: '+1 — Anxieux, craintif mais sans mouvements vigoureux ni agressifs' },
          { value: '0', label: '0 — Éveillé et calme' },
          { value: '-1', label: '-1 — Somnolent, éveil prolongé (> 10 s) à l’appel avec contact visuel' },
          { value: '-2', label: '-2 — Sédation légère, bref contact visuel (< 10 s) à l’appel' },
          { value: '-3', label: '-3 — Sédation modérée, mouvement ou ouverture des yeux à la voix sans contact visuel' },
          { value: '-4', label: '-4 — Sédation profonde, aucune réponse à la voix mais mouvement à la stimulation physique' },
          { value: '-5', label: '-5 — Non réveillable, aucune réponse à la voix ni à la stimulation physique' },
        ],
      },
    ],
    formulaText: 'Score gradué de -5 (non réveillable) à +4 (combatif), 0 = éveillé et calme.',
    thresholdsText: '+1 à +4 : Agitation | -2 à 0 : Cible de sédation légère recommandée (PADIS) | -3 à -5 : Sédation modérée à profonde.',
    referenceText: 'Sessler CN et al. The Richmond Agitation-Sedation Scale: validity and reliability in adult intensive care unit patients. Am J Respir Crit Care Med. 2002;166(10):1338-1344.',
    calculate: (inputs) => {
      const s = Number(inputs.score ?? 0);
      const label = s > 0 ? `+${s}` : `${s}`;
      const riskLevel: RiskLevel = s >= 2 || s <= -4 ? 'high' : s === 1 || s === -3 ? 'moderate' : 'low';
      let interp = 'Éveillé et calme (état basal optimal)';
      if (s >= 2) interp = 'Agitation marquée / risque d’auto-extubation ou dangerosité';
      else if (s === 1) interp = 'Anxiété / agitation légère';
      else if (s === -1 || s === -2) interp = 'Sédation légère (objectif habituel en réanimation : -2 à 0)';
      else if (s === -3) interp = 'Sédation modérée';
      else if (s <= -4) interp = 'Sédation profonde / coma — Réévaluer l’indication';
      return {
        valid: true,
        primaryValue: `RASS ${label}`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score RASS : ${label} (${interp})`,
      };
    },
  },
  {
    id: 'rudkin',
    title: 'Échelle de Rudkin',
    shortTitle: 'Rudkin',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Échelle clinique de profondeur de sédation (1 à 5), utilisée en anesthésie-endoscopie.',
    keywords: ['rudkin', 'sédation', 'anesthésie', 'endoscopie'],
    fields: [
      {
        id: 'stade',
        label: 'Stade de Rudkin',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: '1 — Patient complètement éveillé et orienté' },
          { value: '2', label: '2 — Patient somnolent, yeux ouverts ou clos mais facilement réveillable' },
          { value: '3', label: '3 — Patient yeux clos, répondant aux stimuli verbaux simples' },
          { value: '4', label: '4 — Patient yeux clos, répondant uniquement à une stimulation physique modérée (secousse épaule)' },
          { value: '5', label: '5 — Patient yeux clos, ne répondant pas à la stimulation physique modérée' },
        ],
      },
    ],
    formulaText: 'Échelle ordinale en 5 stades (1 : éveillé à 5 : non réveillable).',
    thresholdsText: '1–2 : Éveillé/somnolent | 3 : Cible sédation vigile | 4–5 : Sédation profonde nécessitant monitorage respiratoire étroit.',
    referenceText: 'Rudkin GE, Osborne GA, Finn BP, Jarvis DA, Vickers D. Intra-operative patient-controlled sedation. Anaesthesia. 1992;47(5):376-381.',
    calculate: (inputs) => {
      const s = Number(inputs.stade ?? 1);
      const riskLevel: RiskLevel = s >= 4 ? 'high' : s === 3 ? 'moderate' : 'low';
      const interp = s <= 2 ? 'Patient éveillé ou légèrement somnolent' : s === 3 ? 'Sédation modérée (répond à la voix)' : 'Sédation profonde (surveillance VAS)';
      return {
        valid: true,
        primaryValue: `Rudkin ${s} / 5`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Échelle de Rudkin : ${s}/5 (${interp})`,
      };
    },
  },
  {
    id: 'rankin_modifiee',
    title: 'Échelle de Rankin modifiée (mRS)',
    shortTitle: 'Rankin (mRS)',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Évaluation globale du handicap fonctionnel neurologique après AVC (0 à 6).',
    keywords: ['rankin', 'mrs', 'avc', 'handicap', 'autonomie', 'neurologie'],
    fields: [
      {
        id: 'mrs',
        label: 'Grade mRS',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Aucun symptôme' },
          { value: '1', label: '1 — Pas de handicap significatif malgré des symptômes ; réalise toutes les activités habituelles' },
          { value: '2', label: '2 — Handicap léger ; incapable d’effectuer certaines activités antérieures mais autonome sans aide' },
          { value: '3', label: '3 — Handicap modéré ; nécessite de l’aide mais marche sans assistance' },
          { value: '4', label: '4 — Handicap modérément sévère ; marche et soins corporels impossibles sans assistance' },
          { value: '5', label: '5 — Handicap sévère ; alité, incontinent, soins infirmiers et attention constants' },
          { value: '6', label: '6 — Décès' },
        ],
      },
    ],
    formulaText: 'Score ordinal de 0 (aucun symptôme) à 6 (décès).',
    thresholdsText: '0–2 : Indépendance fonctionnelle (critère usuel d’évolution favorable post-AVC) | 3–5 : Dépendance | 6 : Décès.',
    referenceText: 'van Swieten JC et al. Stroke. 1988;19:604-607 ; Wilson JT et al. Stroke. 2002.',
    calculate: (inputs) => {
      const mrs = Number(inputs.mrs ?? 0);
      const riskLevel: RiskLevel = mrs >= 4 ? 'high' : mrs >= 2 ? 'moderate' : 'low';
      const interp =
        mrs <= 1
          ? 'Absence de handicap fonctionnel significatif'
          : mrs === 2
          ? 'Autonomie conservée (handicap léger)'
          : mrs <= 5
          ? 'Dépendance fonctionnelle'
          : 'Décès';
      return {
        valid: true,
        primaryValue: `mRS ${mrs} / 6`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Rankin modifié (mRS) : ${mrs}/6 (${interp})`,
      };
    },
  },
  {
    id: 'updrs',
    title: 'Échelle UPDRS (Maladie de Parkinson)',
    shortTitle: 'UPDRS',
    category: 'sedation_neuro_psy',
    type: 'numeric',
    description: 'Suivi multidimensionnel de la maladie de Parkinson (Parties I, II, III et IV).',
    keywords: ['updrs', 'parkinson', 'moteur', 'tremblement', 'akinésie', 'neurologie'],
    fields: [
      { id: 'part1', label: 'Partie I — État mental, comportement et humeur (0 à 16)', type: 'number', unit: 'pts', min: 0, max: 16, defaultValue: 0 },
      { id: 'part2', label: 'Partie II — Activités de la vie quotidienne (0 à 52)', type: 'number', unit: 'pts', min: 0, max: 52, defaultValue: 0 },
      { id: 'part3', label: 'Partie III — Examen moteur (0 à 108)', type: 'number', unit: 'pts', min: 0, max: 108, defaultValue: 0 },
      { id: 'part4', label: 'Partie IV — Complications du traitement (0 à 23)', type: 'number', unit: 'pts', min: 0, max: 23, defaultValue: 0 },
    ],
    formulaText: 'Score total UPDRS classique = Somme Partie I (0–16) + Partie II (0–52) + Partie III (0–108) + Partie IV (0–23), soit 0 à 199 points.',
    thresholdsText: 'Plus le score est élevé, plus le retentissement clinique et moteur est sévère (suivi longitudinal comparatif ON/OFF).',
    referenceText: 'Fahn S, Elton RL; UPDRS Development Committee. Recent Developments in Parkinson’s Disease. 1987;2:153-163 ; Goetz CG et al. MDS-UPDRS. Mov Disord. 2008.',
    calculate: (inputs) => {
      const p1 = parseNum(inputs.part1) ?? 0;
      const p2 = parseNum(inputs.part2) ?? 0;
      const p3 = parseNum(inputs.part3) ?? 0;
      const p4 = parseNum(inputs.part4) ?? 0;
      if (p1 < 0 || p1 > 16 || p2 < 0 || p2 > 52 || p3 < 0 || p3 > 108 || p4 < 0 || p4 > 23) {
        return invalidResult('Vérifiez les bornes de chaque partie UPDRS (I: 0–16, II: 0–52, III: 0–108, IV: 0–23).');
      }
      const total = p1 + p2 + p3 + p4;
      const riskLevel: RiskLevel = total >= 80 ? 'high' : total >= 35 ? 'moderate' : 'low';
      const interp =
        total >= 80
          ? 'Atteinte parkinsonienne sévère / avancée'
          : total >= 35
          ? 'Atteinte modérée — Évaluer l’ajustement dopaminergique'
          : 'Atteinte légère';
      return {
        valid: true,
        primaryValue: `${total} / 199`,
        interpretation: interp,
        riskLevel,
        metrics: [
          { label: 'Partie III (Moteur)', value: `${p3} / 108` },
          { label: 'Parties I+II+IV', value: `${p1 + p2 + p4} / 91` },
        ],
        clinicalSummaryLine: `UPDRS Total : ${total}/199 (I:${p1}, II:${p2}, III:${p3}, IV:${p4})`,
      };
    },
  },
  {
    id: 'stess',
    title: 'Score STESS (Status Epilepticus Severity Score)',
    shortTitle: 'STESS',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Pronostic vital précoce dans l’état de mal épileptique (0 à 6).',
    keywords: ['stess', 'épilepsie', 'état de mal', 'convulsion', 'neurologie'],
    fields: [
      {
        id: 'conscience',
        label: '1. Niveau de conscience avant traitement',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Alerte ou somnolent/confus (0 pt)' },
          { value: '1', label: 'Stupeur ou coma (+1 pt)' },
        ],
      },
      {
        id: 'type_crise',
        label: '2. Pire type de crise observé',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Crise focale simple, focale complexe ou absence / myoclonie sur épilepsie généralisée idiopathique (0 pt)' },
          { value: '1', label: 'Crise tonico-clonique généralisée (+1 pt)' },
          { value: '2', label: 'État de mal non convulsif dans le coma (+2 pts)' },
        ],
      },
      { id: 'age', label: '3. Âge du patient (≥ 65 ans = +2 pts)', type: 'number', unit: 'ans', min: 0, max: 120, defaultValue: 45, patientPrefillKey: 'age' },
      {
        id: 'atcd_epilepsie',
        label: '4. Antécédent de crises d’épilepsie antérieures',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Oui — Épilepsie connue (0 pt)' },
          { value: '1', label: 'Non / Inconnu — Première crise de novo (+1 pt)' },
        ],
      },
    ],
    formulaText: 'Conscience (0–1) + Pire type de crise (0–2) + Âge ≥ 65 ans (0 ou 2) + Absence d’antécédent épileptique (0–1). Total 0 à 6.',
    thresholdsText: '0–2 : Pronostic favorable (faible mortalité hospitalière, forte valeur prédictive négative) | 3–6 : Risque élevé de mortalité / morbidité sévère.',
    referenceText: 'Rossetti AO, Logroscino G, Bromfield EB. A clinical score for prognosis of status epilepticus in adults. Neurology. 2006;66(11):1736-1738.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const pAge = age !== null && age >= 65 ? 2 : 0;
      const total = Number(inputs.conscience ?? 0) + Number(inputs.type_crise ?? 0) + pAge + Number(inputs.atcd_epilepsie ?? 0);
      const riskLevel: RiskLevel = total >= 3 ? 'high' : 'low';
      const interp =
        total >= 3
          ? 'STESS ≥ 3 : Pronostic réservé (mortalité hospitalière accrue) — Prise en charge agressive / réanimation'
          : 'STESS 0–2 : Pronostic hospitalier généralement favorable';
      return {
        valid: true,
        primaryValue: `${total} / 6`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score STESS : ${total}/6 (${total >= 3 ? 'Risque élevé' : 'Pronostic favorable'})`,
      };
    },
  },
  {
    id: 'west_haven',
    title: 'Classification de West-Haven (Encéphalopathie hépatique)',
    shortTitle: 'West-Haven',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Stadification clinique de l’encéphalopathie hépatique (grades 0 à 4).',
    keywords: ['west-haven', 'encéphalopathie', 'hépatique', 'astérixis', 'cirrhose', 'ammoniémie'],
    fields: [
      {
        id: 'grade',
        label: 'Stade clinique de West-Haven',
        type: 'radio',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Grade 0 — Aucune anomalie clinique détectable (ou encéphalopathie minime sur tests psychométriques)' },
          { value: '1', label: 'Grade 1 — Troubles subtils : inversion rythme veille/sommeil, diminution attention, euphorie/anxiété, astérixis possible' },
          { value: '2', label: 'Grade 2 — Léthargie/apathie, désorientation temporelle, troubles du comportement, astérixis (flapping tremor) franc' },
          { value: '3', label: 'Grade 3 — Somnolence marquée à semi-stupeur (répond aux stimuli), confusion sévère, désorientation TS, langage incohérent' },
          { value: '4', label: 'Grade 4 — Coma (aucune réponse aux stimuli verbaux ou nociceptifs)' },
        ],
      },
    ],
    formulaText: 'Grades cliniques 0 à 4 selon la conscience, l’orientation temporo-spatiale, le comportement et l’astérixis.',
    thresholdsText: 'Grades 0–1 : Encéphalopathie cachée (covert) | Grades 2–4 : Encéphalopathie patente (overt) ; Grades 3–4 : Risque respiratoire (discuter protection VAS / soins intensifs).',
    referenceText: 'Conn HO et al. Gastroenterology. 1977 ; Vilstrup H et al. AASLD / EASL Clinical Practice Guidelines on Hepatic Encephalopathy. J Hepatol. 2014.',
    calculate: (inputs) => {
      const g = Number(inputs.grade ?? 0);
      const riskLevel: RiskLevel = g >= 3 ? 'high' : g >= 1 ? 'moderate' : 'low';
      const interp =
        g === 0
          ? 'Absence d’encéphalopathie patente'
          : g === 1
          ? 'Encéphalopathie légère / infraclinique (covert)'
          : g === 2
          ? 'Encéphalopathie patente modérée — Recherche facteur déclenchant + lactulose/rifaximine'
          : 'Encéphalopathie sévère (Grade 3–4) — Soins intensifs & protection des voies aériennes';
      return {
        valid: true,
        primaryValue: `Grade ${g} / 4`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `West-Haven : Grade ${g}/4 (${interp})`,
      };
    },
  },
  {
    id: 'hosp_psy_france',
    title: 'Procédures d’Hospitalisations Psychiatriques [France]',
    shortTitle: 'Soins Psy (France)',
    category: 'sedation_neuro_psy',
    type: 'reference',
    description: 'Cadre médico-légal des soins psychiatriques sans consentement (Loi du 5 juillet 2011 / CSP).',
    keywords: ['psychiatrie', 'spdt', 'sppi', 'spdre', 'jld', 'hospitalisation', 'consentement', 'tiers'],
    fields: [
      {
        id: 'regime',
        label: 'Situation clinique et juridique',
        type: 'radio',
        defaultValue: 'sl',
        options: [
          { value: 'sl', label: 'Soins Psychiatriques Libres (SPL) — Consentement éclairé du patient' },
          { value: 'spdt', label: 'SPDT (Soins à la Demande d’un Tiers — procédure standard) : 2 certificats médicaux + demande d’un tiers' },
          { value: 'spdtu', label: 'SPDT en urgence (risque grave d’atteinte à l’intégrité) : 1 certificat médical possible + demande d’un tiers' },
          { value: 'sppi', label: 'SPPI (Péril Imminent, impossibilité d’obtenir un tiers) : 1 certificat d’un médecin extérieur à l’établissement' },
          { value: 'spdre', label: 'SPDRE (Décision du Représentant de l’État / Préfet) : troubles compromettant la sûreté ou l’ordre public' },
        ],
      },
    ],
    formulaText: 'Code de la Santé Publique (art. L3211-1 à L3213-11) : Certificats des 24h et 72h obligatoires + contrôle du Juge des Libertés et de la Détention (JLD) avant le 12e jour en hospitalisation complète.',
    thresholdsText: 'Délais impératifs : Certificat 24h (médecin psychiatre établissement) → Certificat 72h → Saisine JLD J8 / audience avant J12 → Certificat mensuel.',
    referenceText: 'Loi n° 2011-803 du 5 juillet 2011 modifiée par la loi du 27 septembre 2013 — Code de la Santé Publique (France).',
    calculate: (inputs) => {
      const r = String(inputs.regime || 'sl');
      const map: Record<string, { title: string; detail: string; risk: RiskLevel }> = {
        sl: {
          title: 'Soins Libres (SPL)',
          detail: 'Accord exprès du patient. Aucun contrôle du JLD requis. Droits comparables à une hospitalisation classique.',
          risk: 'low',
        },
        spdt: {
          title: 'SPDT Standard (L3212-1)',
          detail: 'Demande manuscrite d’un tiers + 2 certificats médicaux circonstanciés (1er externe à l’établissement). Période d’observation 24h & 72h + JLD ≤ 12 jours.',
          risk: 'moderate',
        },
        spdtu: {
          title: 'SPDT Urgence (L3212-3)',
          detail: 'Risque grave d’atteinte à l’intégrité du malade : demande d’un tiers + 1 seul certificat médical initial (pouvant émaner d’un médecin de l’établissement). Certificats 24h/72h par deux psychiatres distincts + JLD ≤ 12 jours.',
          risk: 'high',
        },
        sppi: {
          title: 'SPPI — Péril Imminent (L3212-1 II 2°)',
          detail: 'Péril imminent pour la santé + impossibilité avérée de joindre un tiers : 1 certificat médical d’un médecin n’exerçant pas dans l’établissement. Information famille/proches sous 24h + JLD ≤ 12 jours.',
          risk: 'high',
        },
        spdre: {
          title: 'SPDRE — Représentant de l’État (L3213-1)',
          detail: 'Arrêté préfectoral (ou mesure provisoire du maire 48h en danger imminent) sur certificat médical circonstancié (médecin extérieur) lorsque les troubles nécessitent des soins et compromettent la sûreté des personnes ou portent gravement atteinte à l’ordre public. JLD ≤ 12 jours.',
          risk: 'high',
        },
      };
      const item = map[r] || map.sl;
      return {
        valid: true,
        primaryValue: item.title,
        interpretation: item.detail,
        riskLevel: item.risk,
        clinicalSummaryLine: `Cadre d’hospitalisation psychiatrique : ${item.title}`,
      };
    },
  },

  // =========================================================================
  // 4. CARDIOVASCULAIRE, THROMBOEMBOLIE ET VASCULAIRE
  // =========================================================================
  {
    id: 'pam',
    title: 'Pression Artérielle Moyenne (PAM)',
    shortTitle: 'PAM',
    category: 'cardio_vasculaire',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul de la pression de perfusion tissulaire moyenne ((PAS + 2×PAD)/3).',
    keywords: ['pam', 'pression artérielle moyenne', 'ta', 'hypotension', 'perfusion', 'sepsis'],
    fields: [
      { id: 'pas', label: 'Pression artérielle systolique (PAS)', type: 'number', unit: 'mmHg', min: 30, max: 300, placeholder: 'ex: 120', patientPrefillKey: 'pas' },
      { id: 'pad', label: 'Pression artérielle diastolique (PAD)', type: 'number', unit: 'mmHg', min: 15, max: 200, placeholder: 'ex: 80', patientPrefillKey: 'pad' },
    ],
    formulaText: 'PAM = (PAS + 2 × PAD) / 3 (en mmHg) | Pression pulsée (PP) = PAS − PAD.',
    thresholdsText: 'Normale : 70–100 mmHg | < 65 mmHg : Hypoperfusion d’organes (cible minimale ≥ 65 mmHg en choc septique) | > 105 mmHg : HTA.',
    referenceText: 'Surviving Sepsis Campaign 2021 ; ESC/ESH Arterial Hypertension Guidelines 2024.',
    calculate: (inputs) => {
      const pas = parseNum(inputs.pas);
      const pad = parseNum(inputs.pad);
      if (pas === null || pad === null) return invalidResult('Saisissez la PAS et la PAD.');
      if (pas <= 0 || pad <= 0 || pad >= pas) return invalidResult('Valeurs invalides (vérifiez PAS > PAD > 0).');
      const pam = (pas + 2 * pad) / 3;
      const pp = pas - pad;
      let riskLevel: RiskLevel = 'normal';
      let interp = 'PAM dans les valeurs normales (70–100 mmHg)';
      if (pam < 65) {
        riskLevel = 'high';
        interp = 'PAM < 65 mmHg — Risque d’hypoperfusion rénale/cérébrale/myocardique';
      } else if (pam < 70) {
        riskLevel = 'moderate';
        interp = 'PAM limite basse (65–69 mmHg)';
      } else if (pam > 110) {
        riskLevel = 'moderate';
        interp = 'PAM élevée (> 110 mmHg)';
      }
      return {
        valid: true,
        primaryValue: `${roundNum(pam, 1)} mmHg`,
        interpretation: interp,
        riskLevel,
        metrics: [{ label: 'Pression pulsée (différentielle)', value: `${roundNum(pp, 0)} mmHg` }],
        clinicalSummaryLine: `PAM : ${roundNum(pam, 1)} mmHg (TA ${pas}/${pad} mmHg)`,
      };
    },
  },
  {
    id: 'qtc',
    title: 'QT corrigé (QTc)',
    shortTitle: 'QTc',
    category: 'cardio_vasculaire',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Correction de l’intervalle QT selon la fréquence cardiaque (Bazett, Fridericia, Framingham).',
    keywords: ['qt', 'qtc', 'ecg', 'bazett', 'fridericia', 'framingham', 'torsade de pointes', 'neuroleptiques'],
    variants: [
      { value: 'bazett', label: 'Bazett (référence usuelle FC 60–100)' },
      { value: 'fridericia', label: 'Fridericia (recommandée si tachy/bradycardie)' },
      { value: 'framingham', label: 'Framingham (linéaire)' },
    ],
    fields: [
      { id: 'qt', label: 'Intervalle QT mesuré', type: 'number', unit: 'ms', min: 150, max: 900, placeholder: 'ex: 400' },
      { id: 'fc', label: 'Fréquence cardiaque (FC)', type: 'number', unit: 'bpm', min: 20, max: 250, placeholder: 'ex: 75', patientPrefillKey: 'fc' },
      { id: 'sexe', label: 'Sexe (seuils)', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (< 450 ms)' }, { value: 'F', label: 'Femme (< 460 ms)' }], patientPrefillKey: 'sexe' },
    ],
    formulaText: 'RR (s) = 60 / FC. Bazett = QT / √RR | Fridericia = QT / ∛RR | Framingham = QT + 154 × (1 − RR) [QT en ms].',
    thresholdsText: 'Normal : < 450 ms (H), < 460 ms (F) | Allongement modéré : 450–499 ms | ≥ 500 ms : Haut risque de torsades de pointes (contre-indication relative antipsychotiques / QT-allongeants).',
    referenceText: 'Bazett HC. Heart 1920;7:353 ; Fridericia LS. Acta Med Scand 1920 ; Sagie A et al. (Framingham) Am J Cardiol 1992 ; AHA/ACCF/HRS Recommendations.',
    calculate: (inputs, variant = 'bazett') => {
      const qt = parseNum(inputs.qt);
      const fc = parseNum(inputs.fc);
      if (qt === null || fc === null) return invalidResult('Saisissez le QT (ms) et la FC (bpm).');
      if (qt <= 0 || fc <= 0) return invalidResult('Le QT et la FC doivent être > 0.');
      const rr = 60 / fc;
      const bazett = qt / Math.sqrt(rr);
      const fridericia = qt / Math.cbrt(rr);
      const framingham = qt + 154 * (1 - rr);
      const chosen = variant === 'fridericia' ? fridericia : variant === 'framingham' ? framingham : bazett;
      const isFemale = inputs.sexe === 'F';
      const limit = isFemale ? 460 : 450;
      let riskLevel: RiskLevel = 'normal';
      let interp = `QTc normal (< ${limit} ms)`;
      if (chosen >= 500) {
        riskLevel = 'high';
        interp = 'QTc ≥ 500 ms : Allongement critique — Risque majeur de torsades de pointes (arrêter médicaments allongeant le QT, corriger K+/Mg2+)';
      } else if (chosen >= limit) {
        riskLevel = 'moderate';
        interp = `QTc allongé (≥ ${limit} ms) — Prudence avec neuroleptiques, macrolides, antidépresseurs, antiarythmiques`;
      }
      return {
        valid: true,
        primaryValue: `${Math.round(chosen)} ms`,
        interpretation: interp,
        riskLevel,
        metrics: [
          { label: 'Bazett', value: `${Math.round(bazett)} ms` },
          { label: 'Fridericia', value: `${Math.round(fridericia)} ms` },
          { label: 'Framingham', value: `${Math.round(framingham)} ms` },
        ],
        clinicalSummaryLine: `QTc (${variant}) : ${Math.round(chosen)} ms (QT ${qt} ms, FC ${fc} bpm)`,
      };
    },
  },
  {
    id: 'score_cv',
    title: 'SCORE (Risque cardiovasculaire fatal à 10 ans)',
    shortTitle: 'SCORE (ESC)',
    category: 'cardio_vasculaire',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation du risque de décès cardiovasculaire à 10 ans (40–65 ans, sans MCV connue).',
    keywords: ['score', 'risque cardiovasculaire', 'esc', 'cholestérol', 'tabac', 'pas'],
    fields: [
      { id: 'age', label: 'Âge (40 à 70 ans)', type: 'number', unit: 'ans', min: 18, max: 100, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'tabac', label: 'Tabagisme actif', type: 'checkbox', defaultValue: false },
      { id: 'pas', label: 'Pression artérielle systolique (PAS)', type: 'number', unit: 'mmHg', min: 80, max: 240, defaultValue: 135, patientPrefillKey: 'pas' },
      { id: 'chol', label: 'Cholestérol total', type: 'number', unit: 'mmol/L', min: 2, max: 12, step: 0.1, defaultValue: 5.5 },
      {
        id: 'zone',
        label: 'Zone de risque épidémiologique ESC',
        type: 'radio',
        defaultValue: 'low',
        options: [
          { value: 'low', label: 'Pays à faible risque (ex: France, Espagne, Suisse)' },
          { value: 'high', label: 'Pays à risque élevé' },
        ],
      },
    ],
    formulaText: 'Modèle de Weibull proportionnel (Conroy et al., ESC 2003) intégrant âge, sexe, tabagisme, PAS et cholestérol total (risque fatal CV à 10 ans).',
    thresholdsText: '< 1 % : Faible | 1 à < 5 % : Modéré | 5 à < 10 % : Élevé | ≥ 10 % : Très élevé (prévention intensive).',
    referenceText: 'Conroy RM et al. Estimation of ten-year risk of fatal cardiovascular disease in Europe: the SCORE project. Eur Heart J. 2003;24(11):987-1003.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const pas = parseNum(inputs.pas);
      const chol = parseNum(inputs.chol);
      if (age === null || pas === null || chol === null) return invalidResult('Renseignez âge, PAS et cholestérol total.');
      const a = Math.min(Math.max(age, 40), 70);
      const isMale = inputs.sexe !== 'F';
      const smoker = isChecked(inputs.tabac) ? 1 : 0;
      const highRegion = inputs.zone === 'high';
      // Paramètres calibrés Conroy 2003 (CHD + non-CHD CVD survival Weibull)
      const alphaChd = highRegion ? (isMale ? -21.0 : -28.7) : (isMale ? -22.1 : -29.8);
      const pChd = highRegion ? (isMale ? 4.62 : 6.23) : (isMale ? 4.71 : 6.36);
      const alphaNon = highRegion ? (isMale ? -25.7 : -30.0) : (isMale ? -26.7 : -31.0);
      const pNon = highRegion ? (isMale ? 5.47 : 6.42) : (isMale ? 5.64 : 6.62);
      const wChd = 0.24 * (chol - 6) + 0.018 * (pas - 120) + 0.71 * smoker;
      const wNon = 0.02 * (chol - 6) + 0.022 * (pas - 120) + 0.63 * smoker;

      const s0Chd = (t: number) => Math.exp(-Math.exp(alphaChd) * Math.pow(Math.max(t - 20, 1), pChd));
      const s0Non = (t: number) => Math.exp(-Math.exp(alphaNon) * Math.pow(Math.max(t - 20, 1), pNon));
      const sChdA = Math.pow(s0Chd(a), Math.exp(wChd));
      const sChdA10 = Math.pow(s0Chd(a + 10), Math.exp(wChd));
      const sNonA = Math.pow(s0Non(a), Math.exp(wNon));
      const sNonA10 = Math.pow(s0Non(a + 10), Math.exp(wNon));
      const rChd = 1 - sChdA10 / Math.max(sChdA, 1e-9);
      const rNon = 1 - sNonA10 / Math.max(sNonA, 1e-9);
      const totalPct = Math.min(Math.max((rChd + rNon) * 100, 0), 99);

      let riskLevel: RiskLevel = 'low';
      let interp = 'Risque cardiovasculaire fatal à 10 ans faible (< 1 %)';
      if (totalPct >= 10) {
        riskLevel = 'high';
        interp = 'Risque TRÈS ÉLEVÉ (≥ 10 %) — Prise en charge intensive des facteurs de risque';
      } else if (totalPct >= 5) {
        riskLevel = 'high';
        interp = 'Risque ÉLEVÉ (5 à < 10 %)';
      } else if (totalPct >= 1) {
        riskLevel = 'moderate';
        interp = 'Risque MODÉRÉ (1 à < 5 %)';
      }
      return {
        valid: true,
        primaryValue: `${roundNum(totalPct, 1)} %`,
        interpretation: interp,
        riskLevel,
        metrics: [{ label: 'Cholestérol g/L équivalent', value: `${roundNum(chol * 0.3867, 2)} g/L` }],
        clinicalSummaryLine: `SCORE (mortalité CV 10 ans) : ${roundNum(totalPct, 1)} %`,
      };
    },
  },
  {
    id: 'score2',
    title: 'SCORE 2 / SCORE2-OP (ESC 2021 — Événements CV à 10 ans)',
    shortTitle: 'SCORE 2',
    category: 'cardio_vasculaire',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Risque d’événement cardiovasculaire fatal et non fatal à 10 ans (recommandations ESC 2021).',
    keywords: ['score2', 'score 2', 'esc 2021', 'non-hdl', 'cardiovasculaire', 'prévention'],
    fields: [
      { id: 'age', label: 'Âge (40–89 ans)', type: 'number', unit: 'ans', min: 30, max: 95, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'tabac', label: 'Tabagisme actif', type: 'checkbox', defaultValue: false },
      { id: 'pas', label: 'PAS (mmHg)', type: 'number', unit: 'mmHg', min: 80, max: 240, defaultValue: 130, patientPrefillKey: 'pas' },
      { id: 'ct', label: 'Cholestérol total (mmol/L)', type: 'number', unit: 'mmol/L', min: 2, max: 12, step: 0.1, defaultValue: 5.2 },
      { id: 'hdl', label: 'HDL-Cholestérol (mmol/L)', type: 'number', unit: 'mmol/L', min: 0.4, max: 4, step: 0.1, defaultValue: 1.3 },
      {
        id: 'region',
        label: 'Région de risque ESC 2021',
        type: 'select',
        defaultValue: 'low',
        options: [
          { value: 'low', label: 'Risque faible (France, Belgique, Espagne, Suisse...)' },
          { value: 'moderate', label: 'Risque modéré (Allemagne, Italie, Portugal...)' },
          { value: 'high', label: 'Risque élevé (Europe centrale / Maghreb)' },
          { value: 'very_high', label: 'Risque très élevé' },
        ],
      },
    ],
    formulaText: 'Algorithme SCORE2 (40–69 ans) / SCORE2-OP (≥ 70 ans) calibré ESC 2021 sur le cholestérol non-HDL (CT − HDL), PAS, âge, sexe, tabagisme et région.',
    thresholdsText: 'Seuils ESC 2021 d’âge (<50 ans : <2,5% faible/modéré, 2,5–7,4% élevé, ≥7,5% très élevé ; 50–69 ans : <5%, 5–9,9%, ≥10% ; ≥70 ans : <7,5%, 7,5–14,9%, ≥15%).',
    referenceText: 'SCORE2 working group and ESC Cardiovascular risk collaboration. Eur Heart J. 2021;42(25):2439-2454 ; Visseren FLJ et al. ESC Prevention Guidelines. Eur Heart J. 2021.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const pas = parseNum(inputs.pas);
      const ct = parseNum(inputs.ct);
      const hdl = parseNum(inputs.hdl);
      if (age === null || pas === null || ct === null || hdl === null) return invalidResult('Renseignez tous les champs.');
      if (ct <= hdl) return invalidResult('Le cholestérol total doit être supérieur au HDL.');
      const nonHdl = ct - hdl;
      const a = Math.min(Math.max(age, 40), 89);
      const isMale = inputs.sexe !== 'F';
      const smoker = isChecked(inputs.tabac) ? 1 : 0;

      // Équation SCORE2 publiée (Hageman et al., EHJ 2021)
      const cAge = (a - 60) / 5;
      const cSbp = (pas - 120) / 20;
      const cChol = nonHdl - 3.6;
      const lp = isMale
        ? 0.3742 * cAge + 0.6012 * smoker + 0.2777 * cSbp + 0.1458 * cChol - 0.0269 * cAge * smoker - 0.0755 * cAge * cSbp - 0.0255 * cAge * cChol
        : 0.4648 * cAge + 0.7744 * smoker + 0.3131 * cSbp + 0.1002 * cChol - 0.1088 * cAge * smoker - 0.0977 * cAge * cSbp - 0.0426 * cAge * cChol;

      const baseSurv = isMale ? 0.9605 : 0.9776;
      const rawRisk = 1 - Math.pow(baseSurv, Math.exp(lp));
      const scaleMap: Record<string, [number, number]> = isMale
        ? { low: [-0.5699, 0.7476], moderate: [-0.1565, 0.8009], high: [0.3207, 0.936], very_high: [0.5836, 0.8294] }
        : { low: [-0.738, 0.7019], moderate: [-0.3143, 0.7701], high: [0.571, 0.9369], very_high: [0.9412, 0.8329] };
      const [s1, s2] = scaleMap[String(inputs.region || 'low')] || scaleMap.low;
      const calRisk = (1 - Math.exp(-Math.exp(s1 + s2 * Math.log(-Math.log(Math.max(1 - rawRisk, 1e-6)))))) * 100;
      const pct = Math.min(Math.max(calRisk, 0.1), 99);

      const tHigh = a < 50 ? 2.5 : a < 70 ? 5.0 : 7.5;
      const tVeryHigh = a < 50 ? 7.5 : a < 70 ? 10.0 : 15.0;
      let riskLevel: RiskLevel = 'low';
      let interp = `Risque faible à modéré pour l’âge (< ${tHigh} %)`;
      if (pct >= tVeryHigh) {
        riskLevel = 'high';
        interp = `Risque TRÈS ÉLEVÉ (≥ ${tVeryHigh} % pour l’âge) — Traitement hypolipémiant/antihypertenseur fortement recommandé`;
      } else if (pct >= tHigh) {
        riskLevel = 'moderate';
        interp = `Risque ÉLEVÉ (${tHigh} à < ${tVeryHigh} % pour l’âge) — Optimisation facteurs de risque`;
      }
      return {
        valid: true,
        primaryValue: `${roundNum(pct, 1)} %`,
        interpretation: interp,
        riskLevel,
        metrics: [
          { label: 'Non-HDL Cholestérol', value: `${roundNum(nonHdl, 2)} mmol/L` },
          { label: 'Modèle utilisé', value: a >= 70 ? 'SCORE2-OP calibré' : 'SCORE2 ESC 2021' },
        ],
        clinicalSummaryLine: `SCORE2 (ESC 2021) : ${roundNum(pct, 1)} % à 10 ans (Non-HDL ${roundNum(nonHdl, 2)} mmol/L)`,
      };
    },
  },
  {
    id: 'precise_dapt',
    title: 'Score PRECISE-DAPT',
    shortTitle: 'PRECISE-DAPT',
    category: 'cardio_vasculaire',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Évaluation du risque hémorragique sous bithérapie antiplaquettaire (durée optimale DAPT).',
    keywords: ['precise-dapt', 'dapt', 'antiplaquettaire', 'saignement', 'hémorragie', 'sca', 'stent'],
    fields: [
      { id: 'hb', label: 'Hémoglobine', type: 'number', unit: 'g/dL', min: 4, max: 22, step: 0.1, defaultValue: 13.0 },
      { id: 'gb', label: 'Leucocytes (GB)', type: 'number', unit: '×10⁹/L (G/L)', min: 1, max: 50, step: 0.1, defaultValue: 8.0 },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 65, patientPrefillKey: 'age' },
      { id: 'crcl', label: 'Clairance de la créatinine', type: 'number', unit: 'mL/min', min: 5, max: 180, defaultValue: 75 },
      { id: 'atcd_saign', label: 'Antécédent de saignement spontané', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Nomogramme de Costa et al. (Lancet 2017) pondérant Âge, Clairance créatinine, Hémoglobine, Leucocytes et Antécédent hémorragique (score 0 à 100).',
    thresholdsText: '< 17 : Risque très faible | 17–24 : Risque faible/modéré (DAPT standard 12 mois) | ≥ 25 : Haut risque hémorragique (discuter DAPT courte 3–6 mois).',
    referenceText: 'Costa F, van Klaveren D, James S, et al. Derivation and validation of the predicting bleeding complications in patients undergoing stent implantation and subsequent dual antiplatelet therapy (PRECISE-DAPT) score. Lancet. 2017;389(10073):1025-1034.',
    calculate: (inputs) => {
      const hb = parseNum(inputs.hb);
      const gb = parseNum(inputs.gb);
      const age = parseNum(inputs.age);
      const crcl = parseNum(inputs.crcl);
      if (hb === null || gb === null || age === null || crcl === null) return invalidResult('Renseignez les 4 paramètres biologiques/cliniques.');
      const bleed = isChecked(inputs.atcd_saign);

      // Approximation fidèle du nomogramme publié Costa et al. (2017)
      const pAge = Math.max(0, Math.min(25, (Math.min(age, 90) - 50) * 0.56));
      const pCrcl = Math.max(0, Math.min(25, (100 - Math.min(crcl, 100)) * 0.25));
      const pHb = Math.max(0, Math.min(18, (15 - Math.min(hb, 15)) * 3.0));
      const pGb = Math.max(0, Math.min(15, (Math.min(gb, 20) - 5) * 0.8));
      const pBleed = bleed ? 26 : 0;
      const score = Math.min(100, Math.round(pAge + pCrcl + pHb + pGb + pBleed));

      const riskLevel: RiskLevel = score >= 25 ? 'high' : score >= 17 ? 'moderate' : 'low';
      const interp =
        score >= 25
          ? 'PRECISE-DAPT ≥ 25 : Haut risque hémorragique — Envisager une bithérapie courte (3 à 6 mois) selon le risque ischémique'
          : 'PRECISE-DAPT < 25 : Risque hémorragique faible/modéré — Durée standard de DAPT (12 mois) envisageable';
      return {
        valid: true,
        primaryValue: `${score} / 100`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `PRECISE-DAPT : ${score}/100 (${score >= 25 ? 'Haut risque hémorragique' : 'Risque standard'})`,
      };
    },
  },
  {
    id: 'tv_brugada',
    title: 'Score T.V. (Critères de Brugada / Vereckei — QRS larges)',
    shortTitle: 'Score T.V. (Brugada)',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Algorithme ECG de différenciation entre tachycardie ventriculaire (TV) et TSV avec aberration.',
    keywords: ['tv', 'tachycardie ventriculaire', 'brugada', 'vereckei', 'qrs large', 'ecg'],
    fields: [
      { id: 'b1', label: 'Brugada étape 1 : Absence de complexe RS dans toutes les précordiales (V1 à V6)', type: 'checkbox', defaultValue: false },
      { id: 'b2', label: 'Brugada étape 2 : Intervalle R–S > 100 ms dans au moins une dérivation précordiale', type: 'checkbox', defaultValue: false },
      { id: 'b3', label: 'Brugada étape 3 : Dissociation auriculo-ventriculaire (ondes P indépendantes, captures ou fusions)', type: 'checkbox', defaultValue: false },
      { id: 'b4', label: 'Brugada étape 4 : Critères morphologiques de TV en V1–V2 et V6', type: 'checkbox', defaultValue: false },
      { id: 'v1', label: 'Vereckei (aVR) : Onde R initiale en aVR / R ou Q > 40 ms / encoche branche descendante négative / Vi/Vt ≤ 1', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Algorithme séquentiel de Brugada en 4 étapes + critère aVR de Vereckei : la présence d’au moins 1 critère oriente vers une Tachycardie Ventriculaire.',
    thresholdsText: '≥ 1 critère positif : Tachycardie Ventriculaire jusqu’à preuve du contraire (sensibilité ~98 %) | 0 critère : TSV avec aberration probable.',
    referenceText: 'Brugada P et al. Circulation. 1991;83(5):1649-1659 ; Vereckei A et al. Heart Rhythm. 2008;5(1):89-98.',
    calculate: (inputs) => {
      const count = ['b1', 'b2', 'b3', 'b4', 'v1'].filter((k) => isChecked(inputs[k])).length;
      if (count >= 1) {
        return {
          valid: true,
          primaryValue: `TV probable (${count} critère(s))`,
          interpretation: 'Critères en faveur d’une Tachycardie Ventriculaire — Traiter en urgence comme une TV',
          riskLevel: 'high',
          clinicalSummaryLine: `Tachycardie QRS large (Brugada/Vereckei) : En faveur d’une TV (${count} critère(s))`,
        };
      }
      return {
        valid: true,
        primaryValue: '0 critère de TV',
        interpretation: 'Aucun critère de Brugada/Vereckei coché — TSV avec trouble conductif probable (rester prudent si cardiopathie structurelle)',
        riskLevel: 'low',
        clinicalSummaryLine: 'Tachycardie QRS large (Brugada/Vereckei) : 0 critère de TV',
      };
    },
  },
  {
    id: 'timi_coro',
    title: 'Flux TIMI coronarographique (Grades 0 à 3)',
    shortTitle: 'TIMI Coro',
    category: 'cardio_vasculaire',
    type: 'scale',
    description: 'Évaluation angiographique de la perfusion coronaire après angioplastie ou fibrinolyse.',
    keywords: ['timi', 'coronarographie', 'flux', 'stemi', 'angioplastie'],
    fields: [
      {
        id: 'grade',
        label: 'Grade de flux TIMI observé',
        type: 'radio',
        defaultValue: '3',
        options: [
          { value: '0', label: 'TIMI 0 — Absence totale de perfusion (aucun flux antérograde au-delà de l’occlusion)' },
          { value: '1', label: 'TIMI 1 — Pénétration sans perfusion (le produit franchit partiellement la lésion mais n’opacifie pas le lit distal)' },
          { value: '2', label: 'TIMI 2 — Perfusion partielle (opacification complète du lit distal mais plus lente que dans une artère normale)' },
          { value: '3', label: 'TIMI 3 — Perfusion complète et normale (remplissage et clairance identiques à une artère saine)' },
        ],
      },
    ],
    formulaText: 'Classification angiographique TIMI 0 à 3.',
    thresholdsText: 'TIMI 3 : Objectif thérapeutique de revascularisation | TIMI 0–2 : Flux altéré / no-reflow ou occlusion résiduelle.',
    referenceText: 'TIMI Study Group. The Thrombolysis in Myocardial Infarction (TIMI) trial. N Engl J Med. 1985;312:932-936.',
    calculate: (inputs) => {
      const g = Number(inputs.grade ?? 3);
      return {
        valid: true,
        primaryValue: `TIMI ${g}`,
        interpretation: g === 3 ? 'Flux coronaire normal (revascularisation optimale)' : g === 2 ? 'Reperfusion partielle / flux ralenti' : 'Absence de reperfusion efficace (TIMI 0–1)',
        riskLevel: g === 3 ? 'low' : g === 2 ? 'moderate' : 'high',
        clinicalSummaryLine: `Flux TIMI coronarographique : Grade ${g}`,
      };
    },
  },
  {
    id: 'timi_hemo',
    title: 'Classification TIMI des hémorragies',
    shortTitle: 'TIMI Hémorragies',
    category: 'cardio_vasculaire',
    type: 'scale',
    description: 'Classification standardisée de la gravité des saignements en cardiologie.',
    keywords: ['timi', 'hémorragie', 'saignement', 'hémoglobine', 'sca'],
    fields: [
      {
        id: 'cat',
        label: 'Critères hémorragiques observés',
        type: 'radio',
        defaultValue: 'minime',
        options: [
          { value: 'majeure', label: 'Hémorragie Majeure — Hémorragie intracrânienne OU baisse Hb ≥ 5 g/dL (ou Hte ≥ 15 %) OU saignement fatal' },
          { value: 'mineure', label: 'Hémorragie Mineure — Saignement extériorisé avec baisse Hb 3 à < 5 g/dL (ou Hte 9 à < 15 %) ; ou baisse ≥ 4 g/dL sans foyer retrouvé' },
          { value: 'minime', label: 'Hémorragie Minimale — Saignement cliniquement manifeste avec baisse Hb < 3 g/dL (ou Hte < 9 %)' },
        ],
      },
    ],
    formulaText: 'Gradation basée sur la localisation (intracrânienne) et l’amplitude de la chute d’hémoglobine/hématocrite.',
    thresholdsText: 'Majeure : Urgence vitale / réévaluation antithrombotiques | Mineure : Surveillance rapprochée | Minimale : Bilan étiologique.',
    referenceText: 'Bovill EG et al. Ann Intern Med. 1991;115(4):256-265 ; Mehran R et al. BARC / TIMI Bleeding Definitions. Circulation. 2011.',
    calculate: (inputs) => {
      const cat = String(inputs.cat || 'minime');
      const map: Record<string, { val: string; interp: string; risk: RiskLevel }> = {
        majeure: { val: 'Hémorragie TIMI Majeure', interp: 'Saignement grave — Suspension des antithrombotiques / hémostase et transfusion selon contexte', risk: 'high' },
        mineure: { val: 'Hémorragie TIMI Mineure', interp: 'Saignement significatif — Contrôle NFS et adaptation thérapeutique', risk: 'moderate' },
        minime: { val: 'Hémorragie TIMI Minimale', interp: 'Saignement minime — Éviter l’arrêt prématuré injustifié des antiplaquettaires si haut risque ischémique', risk: 'low' },
      };
      const item = map[cat] || map.minime;
      return {
        valid: true,
        primaryValue: item.val,
        interpretation: item.interp,
        riskLevel: item.risk,
        clinicalSummaryLine: `Classification hémorragique : ${item.val}`,
      };
    },
  },
  {
    id: 'timi_nstemi',
    title: 'Score TIMI (SCA sans sus-décalage ST / Angor instable)',
    shortTitle: 'TIMI SCA non ST+',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Stratification du risque de décès, infarctus ou revascularisation urgente à J14 (0 à 7).',
    keywords: ['timi', 'nstemi', 'sca', 'angor', 'troponine', 'infarctus'],
    fields: [
      { id: 'age', label: 'Âge du patient (≥ 65 ans = +1 pt)', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 60, patientPrefillKey: 'age' },
      { id: 'fdr', label: '≥ 3 facteurs de risque CV (HTA, dyslipidémie, diabète, tabac, ATCD familial) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'cad', label: 'Coronaropathie connue (sténose ≥ 50 %) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'asa', label: 'Prise d’aspirine dans les 7 derniers jours (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'angor', label: '≥ 2 épisodes d’angor sévère dans les dernières 24 heures (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'st', label: 'Modification du segment ST ≥ 0,5 mm à l’ECG (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'tropo', label: 'Élévation des marqueurs cardiaques (Troponine) (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par critère présent : Âge ≥ 65 ans + ≥ 3 FdR CV + Sténose ≥ 50 % + Aspirine < 7j + ≥ 2 angors/24h + Décalage ST ≥ 0,5 mm + Troponine élevée (0 à 7).',
    thresholdsText: '0–2 : Risque faible (4,7–8,3 % à J14) | 3–4 : Risque intermédiaire (13,2–19,9 %) | 5–7 : Haut risque (26,2–40,9 % — stratégie invasive précoce).',
    referenceText: 'Antman EM, Cohen M, Bernink PJ, et al. The TIMI risk score for unstable angina/non-ST elevation MI. JAMA. 2000;284(7):835-842.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const pAge = age !== null && age >= 65 ? 1 : 0;
      const score =
        pAge +
        (['fdr', 'cad', 'asa', 'angor', 'st', 'tropo'].filter((k) => isChecked(inputs[k])).length);
      const riskTable = ['4,7 %', '4,7 %', '8,3 %', '13,2 %', '19,9 %', '26,2 %', '40,9 %', '40,9 %'];
      const riskLevel: RiskLevel = score >= 5 ? 'high' : score >= 3 ? 'moderate' : 'low';
      const interp =
        score >= 5
          ? `Risque élevé à J14 (${riskTable[score]}) — Coronarographie / stratégie invasive recommandée`
          : score >= 3
          ? `Risque intermédiaire à J14 (${riskTable[score]})`
          : `Risque faible à J14 (${riskTable[score]})`;
      return {
        valid: true,
        primaryValue: `${score} / 7`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score TIMI NSTEMI : ${score}/7 (risque J14 : ${riskTable[score]})`,
      };
    },
  },
  {
    id: 'surface_valvulaire',
    title: 'Surface valvulaire cardiaque (Diamètre ↔ Surface)',
    shortTitle: 'Surface valvulaire',
    category: 'cardio_vasculaire',
    type: 'numeric',
    description: 'Conversion bidirectionnelle entre diamètre valvulaire/anneau (mm) et surface (cm²).',
    keywords: ['surface valvulaire', 'valve', 'échocardiographie', 'ett', 'anneau aortique', 'diamètre'],
    variants: [
      { value: 'd_to_s', label: 'Diamètre (mm) → Surface (cm²)' },
      { value: 's_to_d', label: 'Surface (cm²) → Diamètre (mm)' },
    ],
    fields: [
      { id: 'diametre_mm', label: 'Diamètre (si mode Diamètre → Surface)', type: 'number', unit: 'mm', min: 1, max: 80, step: 0.1, defaultValue: 22 },
      { id: 'surface_cm2', label: 'Surface (si mode Surface → Diamètre)', type: 'number', unit: 'cm²', min: 0.1, max: 30, step: 0.01, defaultValue: 3.8 },
    ],
    formulaText: 'S (cm²) = π × (D_cm / 2)² = π × (D_mm / 20)² | D (mm) = 20 × √(S / π).',
    thresholdsText: 'Rétrécissement aortique serré : < 1,0 cm² (< 0,6 cm²/m²) | Rétrécissement mitral serré : < 1,5 cm².',
    referenceText: 'Baumgartner H et al. Echocardiographic assessment of valve stenosis: EAE/ASE recommendations. Eur J Echocardiogr. 2009;10(1):1-25.',
    calculate: (inputs, variant = 'd_to_s') => {
      if (variant === 's_to_d') {
        const s = parseNum(inputs.surface_cm2);
        if (s === null || s <= 0) return invalidResult('Saisissez une surface strictement positive (cm²).');
        const dMm = 20 * Math.sqrt(s / Math.PI);
        return {
          valid: true,
          primaryValue: `${roundNum(dMm, 2)} mm`,
          interpretation: `Un orifice circulaire de ${roundNum(s, 2)} cm² correspond à un diamètre de ${roundNum(dMm, 2)} mm.`,
          riskLevel: 'info',
          clinicalSummaryLine: `Surface valvulaire ${roundNum(s, 2)} cm² ↔ Diamètre ${roundNum(dMm, 2)} mm`,
        };
      }
      const d = parseNum(inputs.diametre_mm);
      if (d === null || d <= 0) return invalidResult('Saisissez un diamètre strictement positif (mm).');
      const sCm2 = Math.PI * Math.pow(d / 20, 2);
      return {
        valid: true,
        primaryValue: `${roundNum(sCm2, 2)} cm²`,
        interpretation: `Un anneau/orifice circulaire de ${roundNum(d, 1)} mm correspond à une surface de ${roundNum(sCm2, 2)} cm².`,
        riskLevel: 'info',
        clinicalSummaryLine: `Diamètre ${roundNum(d, 1)} mm ↔ Surface valvulaire ${roundNum(sCm2, 2)} cm²`,
      };
    },
  },
  {
    id: 'wells_ep',
    title: 'Score de Wells — Embolie Pulmonaire (EP)',
    shortTitle: 'Wells E.P.',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Probabilité clinique pré-test d’embolie pulmonaire.',
    keywords: ['wells', 'ep', 'embolie pulmonaire', 'd-dimères', 'angioscanner', 'tachycardie', 'hémoptysie'],
    fields: [
      { id: 'tvp', label: 'Signes cliniques de TVP (œdème, douleur palpation veineuse) (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'diag_alt', label: 'Diagnostic alternatif moins probable que l’EP (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'fc', label: 'Fréquence cardiaque (> 100 bpm = +1,5 pt)', type: 'number', unit: 'bpm', min: 20, max: 250, placeholder: 'ex: 105', patientPrefillKey: 'fc' },
      { id: 'immo', label: 'Immobilisation ≥ 3 jours ou chirurgie dans les 4 dernières semaines (+1,5 pt)', type: 'checkbox', defaultValue: false },
      { id: 'atcd', label: 'Antécédent d’EP ou de TVP objectivée (+1,5 pt)', type: 'checkbox', defaultValue: false },
      { id: 'hemoptysie', label: 'Hémoptysie (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'cancer', label: 'Cancer actif (traité < 6 mois ou palliatif) (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Signes TVP (+3) + Diag. alternatif moins probable (+3) + FC >100 (+1,5) + Immo/Chir (+1,5) + ATCD EP/TVP (+1,5) + Hémoptysie (+1) + Cancer (+1). Total 0 à 12,5.',
    thresholdsText: 'Dichotomique : ≤ 4 (EP peu probable → D-dimères) | > 4 (EP probable → Angioscanner thoracique d’emblée). Trichotomique : < 2 faible | 2–6 modérée | > 6 forte.',
    referenceText: 'Wells PS et al. Derivation of a simple clinical model to categorize patients probability of pulmonary embolism. Thromb Haemost. 2000;83(3):416-420 ; ESC PE Guidelines 2019.',
    calculate: (inputs) => {
      const fc = parseNum(inputs.fc);
      let s = 0;
      if (isChecked(inputs.tvp)) s += 3;
      if (isChecked(inputs.diag_alt)) s += 3;
      if (fc !== null && fc > 100) s += 1.5;
      if (isChecked(inputs.immo)) s += 1.5;
      if (isChecked(inputs.atcd)) s += 1.5;
      if (isChecked(inputs.hemoptysie)) s += 1;
      if (isChecked(inputs.cancer)) s += 1;

      const riskLevel: RiskLevel = s > 6 ? 'high' : s > 4 || s >= 2 ? 'moderate' : 'low';
      const dicho = s > 4 ? 'EP probable (> 4) → Imagerie (angioscanner / scintigraphie) directe' : 'EP peu probable (≤ 4) → Dosage des D-dimères haute sensibilité';
      const tri = s > 6 ? 'Probabilité forte' : s >= 2 ? 'Probabilité intermédiaire' : 'Probabilité faible';
      return {
        valid: true,
        primaryValue: `${roundNum(s, 1)} pts`,
        interpretation: `${dicho} (${tri})`,
        riskLevel,
        clinicalSummaryLine: `Score de Wells EP : ${roundNum(s, 1)} pts (${tri} — ${s > 4 ? 'EP probable' : 'EP peu probable'})`,
      };
    },
  },
  {
    id: 'wells_tvp',
    title: 'Score de Wells — Phlébite / TVP',
    shortTitle: 'Wells TVP',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Probabilité clinique de thrombose veineuse profonde des membres inférieurs.',
    keywords: ['wells', 'tvp', 'phlébite', 'thrombose', 'échographie doppler', 'mollet'],
    fields: [
      { id: 'w1', label: 'Cancer actif (traitement en cours, < 6 mois ou palliatif) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'w2', label: 'Paralysie, parésie ou immobilisation plâtrée récente d’un membre inférieur (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'w3', label: 'Alitement > 3 jours ou chirurgie majeure < 12 semaines (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'w4', label: 'Douleur localisée sur le trajet des veines profondes (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'w5', label: 'Œdème de tout le membre inférieur (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'w6', label: 'Asymétrie de circonférence du mollet > 3 cm par rapport au côté sain (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'w7', label: 'Œdème prenant le godet (plus marqué au membre symptomatique) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'w8', label: 'Circulation veineuse collatérale superficielle non variqueuse (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'w9', label: 'Antécédent documenté de TVP (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'alt', label: 'Diagnostic alternatif au moins aussi probable que la TVP (−2 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme des 9 critères (+1 pt chacun) − 2 points si diagnostic alternatif au moins aussi probable (score de −2 à +9).',
    thresholdsText: 'Dichotomique : < 2 (TVP improbable → D-dimères) | ≥ 2 (TVP probable → Écho-Doppler veineux). Trichotomique : ≤ 0 faible | 1–2 modérée | ≥ 3 forte.',
    referenceText: 'Wells PS et al. Value of assessment of pretest probability of deep-vein thrombosis in clinical management. Lancet. 1997;350(9094):1795-1798 ; N Engl J Med. 2003.',
    calculate: (inputs) => {
      const plus = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9'].filter((k) => isChecked(inputs[k])).length;
      const minus = isChecked(inputs.alt) ? 2 : 0;
      const score = plus - minus;
      const riskLevel: RiskLevel = score >= 3 ? 'high' : score >= 1 ? 'moderate' : 'low';
      const interp =
        score >= 2
          ? `TVP probable (score ≥ 2) — Écho-Doppler veineux des membres inférieurs indiqué`
          : `TVP improbable (score < 2) — D-dimères (si négatifs, TVP exclue)`;
      return {
        valid: true,
        primaryValue: `${score} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Wells TVP : ${score} pts (${score >= 2 ? 'TVP probable' : 'TVP improbable'})`,
      };
    },
  },
  {
    id: 'st_andre_tvp',
    title: 'Score de St André — Probabilité de TVP',
    shortTitle: 'St André TVP',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Score clinique d’orientation diagnostique devant une suspicion de phlébite (proximale ou distale).',
    keywords: ['st andre', 'saint andre', 'tvp', 'phlébite', 'membre inférieur'],
    fields: [
      { id: 'sa1', label: 'Alitement prolongé / immobilisation récente (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'sa2', label: 'Chirurgie récente (< 3 mois) ou néoplasie évolutive (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'sa3', label: 'Antécédent personnel de MTEV (TVP ou EP) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'sa4', label: 'Œdème unilatéral prenant le godet / augmentation périmètre mollet (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'sa5', label: 'Douleur provoquée le long du cordon veineux ou signe de Homans (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'sa6', label: 'Absence d’autre étiologie évidente (érysipèle, rupture kyste poplité...) (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par facteur de risque et signe clinique compatible (score 0 à 6).',
    thresholdsText: '0–1 : Probabilité faible | 2–3 : Probabilité intermédiaire | ≥ 4 : Probabilité forte → Écho-Doppler urgent.',
    referenceText: 'Score clinique hospitalier d’orientation devant une suspicion de TVP (médecine vasculaire francophone / SFMV).',
    calculate: (inputs) => {
      const score = ['sa1', 'sa2', 'sa3', 'sa4', 'sa5', 'sa6'].filter((k) => isChecked(inputs[k])).length;
      const riskLevel: RiskLevel = score >= 4 ? 'high' : score >= 2 ? 'moderate' : 'low';
      const interp =
        score >= 4 ? 'Probabilité forte — Écho-Doppler veineux rapide' : score >= 2 ? 'Probabilité intermédiaire — D-dimères / Écho-Doppler' : 'Probabilité faible';
      return {
        valid: true,
        primaryValue: `${score} / 6`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de St André (TVP) : ${score}/6 (${interp})`,
      };
    },
  },
  {
    id: 'villalta',
    title: 'Score de Villalta (Syndrome Post-Thrombotique)',
    shortTitle: 'Villalta',
    category: 'cardio_vasculaire',
    type: 'numeric',
    description: 'Diagnostic et gradation de sévérité du syndrome post-thrombotique (0 à 33).',
    keywords: ['villalta', 'syndrome post-thrombotique', 'spt', 'tvp', 'ulcère veineux'],
    fields: [
      { id: 'v_sympt', label: 'Somme des 5 symptômes (Douleur, Crampes, Lourdeur, Prurit, Paresthésies — 0 à 3 chacun → max 15)', type: 'number', unit: 'pts', min: 0, max: 15, defaultValue: 0 },
      { id: 'v_signes', label: 'Somme des 6 signes cliniques (Œdème prétibial, Induration, Hyperpigmentation, Rougeur, Ectasie veineuse, Douleur compression mollet — 0 à 3 chacun → max 18)', type: 'number', unit: 'pts', min: 0, max: 18, defaultValue: 0 },
      { id: 'ulcere', label: 'Présence d’un ulcère veineux (classe directement en SPT sévère)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score = Somme des 5 symptômes (0–15) + Somme des 6 signes (0–18), soit 0 à 33 points (ou présence d’ulcère veineux = sévère d’emblée).',
    thresholdsText: '0–4 : Absence de SPT | 5–9 : SPT léger | 10–14 : SPT modéré | ≥ 15 OU ulcère veineux : SPT sévère.',
    referenceText: 'Villalta S et al. Assessment of validity and reproducibility of a clinical scale for the post-thrombotic syndrome. Haemostasis. 1994;24:158a ; Kahn SR et al. ISTH Subcommittee.',
    calculate: (inputs) => {
      const sym = parseNum(inputs.v_sympt);
      const sig = parseNum(inputs.v_signes);
      if (sym === null || sig === null || sym < 0 || sym > 15 || sig < 0 || sig > 18) {
        return invalidResult('Saisissez des sous-scores valides (symptômes 0–15, signes 0–18).');
      }
      const ulc = isChecked(inputs.ulcere);
      const total = sym + sig;
      let riskLevel: RiskLevel = 'low';
      let interp = 'Absence de syndrome post-thrombotique (score < 5)';
      if (ulc || total >= 15) {
        riskLevel = 'high';
        interp = ulc ? 'SPT SÉVÈRE (ulcère veineux présent)' : 'SPT SÉVÈRE (score ≥ 15)';
      } else if (total >= 10) {
        riskLevel = 'moderate';
        interp = 'SPT MODÉRÉ (score 10–14)';
      } else if (total >= 5) {
        riskLevel = 'moderate';
        interp = 'SPT LÉGER (score 5–9)';
      }
      return {
        valid: true,
        primaryValue: `${total} / 33`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Villalta : ${total}/33${ulc ? ' + ulcère' : ''} — ${interp}`,
      };
    },
  },
  {
    id: 'riete',
    title: 'Score RIETE (Risque hémorragique sous anticoagulant)',
    shortTitle: 'RIETE',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Prédiction du risque d’hémorragie majeure dans les 3 mois suivant une MTEV anticoagulée.',
    keywords: ['riete', 'anticoagulant', 'hémorragie', 'mtev', 'tvp', 'ep'],
    fields: [
      { id: 'hemo_rec', label: 'Hémorragie majeure récente (< 15 jours) (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'creat', label: 'Créatininémie > 106 µmol/L (> 1,2 mg/dL) (+1,5 pt)', type: 'checkbox', defaultValue: false },
      { id: 'anemie', label: 'Anémie (Hb < 13 g/dL H ou < 12 g/dL F) (+1,5 pt)', type: 'checkbox', defaultValue: false },
      { id: 'cancer', label: 'Cancer actif (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'ep_sympt', label: 'Embolie pulmonaire cliniquement patente (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Âge du patient (> 75 ans = +1 pt)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 65, patientPrefillKey: 'age' },
    ],
    formulaText: 'Hémorragie récente (+2) + Créatinine >1,2 mg/dL (+1,5) + Anémie (+1,5) + Cancer (+1) + EP symptomatique (+1) + Âge >75 ans (+1). Total 0 à 8.',
    thresholdsText: '0 : Risque faible (~0,3 %) | 1–4 : Risque intermédiaire (~2,6 %) | > 4 : Risque élevé (~7,3 % d’hémorragie majeure à 3 mois).',
    referenceText: 'Ruiz-Giménez N et al.; RIETE Investigators. A predictive model for major bleeding in patients presenting with venous thromboembolism. Thromb Haemost. 2008;100(1):26-31.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      let s = 0;
      if (isChecked(inputs.hemo_rec)) s += 2;
      if (isChecked(inputs.creat)) s += 1.5;
      if (isChecked(inputs.anemie)) s += 1.5;
      if (isChecked(inputs.cancer)) s += 1;
      if (isChecked(inputs.ep_sympt)) s += 1;
      if (age !== null && age > 75) s += 1;
      const riskLevel: RiskLevel = s > 4 ? 'high' : s >= 1 ? 'moderate' : 'low';
      const interp =
        s > 4
          ? 'Risque hémorragique ÉLEVÉ (> 4 pts, ~7,3 % à 3 mois) — Surveillance biologique & clinique étroite'
          : s >= 1
          ? 'Risque hémorragique INTERMÉDIAIRE (1–4 pts, ~2,6 %)'
          : 'Risque hémorragique FAIBLE (0 pt, ~0,3 %)';
      return {
        valid: true,
        primaryValue: `${roundNum(s, 1)} / 8`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score RIETE : ${roundNum(s, 1)}/8 (${interp})`,
      };
    },
  },
  {
    id: 'trip_cast',
    title: 'Score TRiP(cast) (Immobilisation membre inférieur)',
    shortTitle: 'TRiP(cast)',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Aide à la décision de thromboprophylaxie lors d’une immobilisation par plâtre/orthèse du MI.',
    keywords: ['trip', 'trip(cast)', 'plâtre', 'immobilisation', 'thromboprophylaxie', 'hbpm', 'entorse', 'fracture'],
    fields: [
      {
        id: 'trauma',
        label: 'Sévérité du traumatisme / chirurgie',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Traumatisme mineur / entorse / contusion (+1 pt)' },
          { value: '2', label: 'Fracture isolée cheville/pied / rupture tendon d’Achille (+2 pts)' },
          { value: '3', label: 'Polytraumatisme ou fracture complexe membre inférieur (+3 pts)' },
        ],
      },
      {
        id: 'immo',
        label: 'Type d’immobilisation',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Attelle amovible / botte avec appui autorisé (+1 pt)' },
          { value: '2', label: 'Botte plâtrée sans appui (+2 pts)' },
          { value: '3', label: 'Plâtre cruro-pédieux complet (+3 pts)' },
        ],
      },
      { id: 'age', label: 'Âge du patient (≥ 35 ans = +1, ≥ 55 ans = +2, ≥ 75 ans = +3)', type: 'number', unit: 'ans', min: 15, max: 110, defaultValue: 40, patientPrefillKey: 'age' },
      { id: 'imc', label: 'IMC (≥ 25 = +1, ≥ 35 = +2)', type: 'number', unit: 'kg/m²', min: 14, max: 65, defaultValue: 24, patientPrefillKey: 'imc' },
      { id: 'oestro', label: 'Contraception œstroprogestative ou THS (+4 pts)', type: 'checkbox', defaultValue: false },
      { id: 'atcd_mtev', label: 'ATCD personnel ou familial 1er degré de MTEV / thrombophilie (+4 pts)', type: 'checkbox', defaultValue: false },
      { id: 'cancer', label: 'Cancer actif / chirurgie récente / grossesse (+3 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score TRiP(cast) additionnant Trauma (1–3) + Immobilisation (1–3) + Facteurs patient (Âge, IMC, Œstrogènes, ATCD MTEV, Cancer).',
    thresholdsText: '< 7 points : Risque MTEV faible (thromboprophylaxie non systématique) | ≥ 7 points : Risque élevé → Thromboprophylaxie (HBPM / fondaparinux) pendant l’immobilisation.',
    referenceText: 'Nemeth B et al. Thrombosis risk assessment for patients with cast immobilization of the lower extremity (TRiP(cast) score). Sci Transl Med. 2020;12(560):eabb5809.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 30;
      const imc = parseNum(inputs.imc) ?? 23;
      const pAge = age >= 75 ? 3 : age >= 55 ? 2 : age >= 35 ? 1 : 0;
      const pImc = imc >= 35 ? 2 : imc >= 25 ? 1 : 0;
      const score =
        Number(inputs.trauma ?? 1) +
        Number(inputs.immo ?? 1) +
        pAge +
        pImc +
        (isChecked(inputs.oestro) ? 4 : 0) +
        (isChecked(inputs.atcd_mtev) ? 4 : 0) +
        (isChecked(inputs.cancer) ? 3 : 0);
      const riskLevel: RiskLevel = score >= 7 ? 'high' : score >= 5 ? 'moderate' : 'low';
      const interp =
        score >= 7
          ? 'TRiP(cast) ≥ 7 : Risque thromboembolique élevé — Anticoagulation préventive recommandée'
          : 'TRiP(cast) < 7 : Risque faible — Mobilisation précoce, pas d’anticoagulation systématique hors avis spécialisé';
      return {
        valid: true,
        primaryValue: `${score} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score TRiP(cast) : ${score} pts (${score >= 7 ? 'Thromboprophylaxie indiquée' : 'Risque faible'})`,
      };
    },
  },
  {
    id: 'wifi',
    title: 'Classification WIfI (Wound, Ischemia, foot Infection)',
    shortTitle: 'WIfI',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Risque d’amputation majeure à 1 an et bénéfice potentiel de revascularisation (membre menacé).',
    keywords: ['wifi', 'plaie', 'ischémie', 'infection', 'pied diabétique', 'aomi', 'amputation'],
    fields: [
      {
        id: 'w',
        label: 'W — Wound (Plaie)',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '0', label: '0 — Aucun ulcère (douleur de repos ischémique uniquement)' },
          { value: '1', label: '1 — Ulcère petit/superficiel (orteil ou pied distal), pas d’atteinte osseuse' },
          { value: '2', label: '2 — Ulcère profond exposant os/articulation/tendon ou gangrène limitée aux orteils' },
          { value: '3', label: '3 — Ulcère étendu/profond avant-pied ou médio-pied / talon complet / gangrène étendue' },
        ],
      },
      {
        id: 'i',
        label: 'I — Ischemia (IPS / Pression cheville / TcPO2)',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '0', label: '0 — IPS ≥ 0,80 ; Pression cheville > 100 mmHg ; Pression orteil ≥ 60 mmHg' },
          { value: '1', label: '1 — IPS 0,60–0,79 ; Pression cheville 70–100 ; orteil 40–59 mmHg' },
          { value: '2', label: '2 — IPS 0,40–0,59 ; Pression cheville 50–70 ; orteil 30–39 mmHg' },
          { value: '3', label: '3 — IPS ≤ 0,39 ; Pression cheville < 50 ; orteil < 30 mmHg' },
        ],
      },
      {
        id: 'fi',
        label: 'fI — foot Infection (Infection du pied)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Aucun symptôme ni signe d’infection' },
          { value: '1', label: '1 — Infection locale légère (érythème 0,5–2 cm, tissu sous-cutané superficiel)' },
          { value: '2', label: '2 — Infection modérée (érythème > 2 cm ou atteinte profonde fasciite/abcès/ostéite)' },
          { value: '3', label: '3 — Infection sévère avec syndrome inflammatoire systémique (SRIS)' },
        ],
      },
    ],
    formulaText: 'Matrice SVS WIfI combinant W (0–3), I (0–3) et fI (0–3) pour déterminer le stade clinique 1 (très faible) à 4 (risque élevé d’amputation).',
    thresholdsText: 'Stade 1 : Très faible risque | Stade 2 : Risque faible | Stade 3 : Risque modéré | Stade 4 : Risque élevé d’amputation à 1 an (avis chirurgical vasculaire urgent).',
    referenceText: 'Mills JL Sr et al. The Society for Vascular Surgery Lower Extremity Threatened Limb Classification System: Risk stratification based on Wound, Ischemia, and foot Infection (WIfI). J Vasc Surg. 2014;59(1):220-234.',
    calculate: (inputs) => {
      const w = Number(inputs.w ?? 0);
      const i = Number(inputs.i ?? 0);
      const fi = Number(inputs.fi ?? 0);
      const sum = w + i + fi;
      // Attribution fidèle aux stades cliniques SVS
      let stage = 1;
      if (sum >= 5 || (w === 3 && (i >= 2 || fi >= 2)) || (i === 3 && (w >= 2 || fi >= 2)) || (fi === 3 && w >= 2)) {
        stage = 4;
      } else if (sum >= 3 || w === 3 || i === 3 || fi === 3) {
        stage = 3;
      } else if (sum >= 2) {
        stage = 2;
      }
      const riskLevel: RiskLevel = stage >= 4 ? 'high' : stage >= 2 ? 'moderate' : 'low';
      const labels: Record<number, string> = {
        1: 'Stade 1 — Risque d’amputation très faible',
        2: 'Stade 2 — Risque d’amputation faible',
        3: 'Stade 3 — Risque d’amputation modéré (bénéfice revascularisation à discuter)',
        4: 'Stade 4 — Risque d’amputation ÉLEVÉ (prise en charge vasculaire et infectieuse urgente)',
      };
      return {
        valid: true,
        primaryValue: `W${w} I${i} fI${fi} (Stade ${stage})`,
        interpretation: labels[stage],
        riskLevel,
        clinicalSummaryLine: `Classification WIfI : W${w}I${i}fI${fi} — ${labels[stage]}`,
      };
    },
  },
  {
    id: 'skene',
    title: 'Indice de Skene (Cicatrisation d’ulcère veineux)',
    shortTitle: 'Skene',
    category: 'cardio_vasculaire',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Pronostic de non-cicatrisation d’un ulcère veineux à 4 mois.',
    keywords: ['skene', 'ulcère veineux', 'cicatrisation', 'vasculaire', 'plaie'],
    fields: [
      { id: 'surface', label: 'Surface initiale de l’ulcère', type: 'number', unit: 'cm²', min: 0.1, max: 500, step: 0.1, defaultValue: 6 },
      { id: 'duree', label: 'Ancienneté de l’ulcère', type: 'number', unit: 'mois', min: 0, max: 300, step: 0.5, defaultValue: 3 },
      { id: 'age', label: 'Âge du patient', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 68, patientPrefillKey: 'age' },
      { id: 'tvp', label: 'Antécédent de thrombose veineuse profonde (TVP)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de Skene = 13 × ln(surface cm² + 1) + 21 × ln(durée mois + 1) + 0,5 × âge + 16 (si ATCD TVP).',
    thresholdsText: '< 75 : Bon pronostic de cicatrisation sous contention (~70–85 % à 4 mois) | ≥ 75 : Retard probable de cicatrisation (avis spécialisé / greffe / bilan étiologique).',
    referenceText: 'Skene AI et al. Venous leg ulcers: a prognostic index to predict time to healing. BMJ. 1992;305(6862):1119-1121.',
    calculate: (inputs) => {
      const surf = parseNum(inputs.surface);
      const dur = parseNum(inputs.duree);
      const age = parseNum(inputs.age);
      if (surf === null || dur === null || age === null) return invalidResult('Saisissez la surface, la durée et l’âge.');
      if (surf < 0 || dur < 0 || age <= 0) return invalidResult('Valeurs numériques négatives invalides.');
      const tvp = isChecked(inputs.tvp) ? 16 : 0;
      const idx = 13 * Math.log(surf + 1) + 21 * Math.log(dur + 1) + 0.5 * age + tvp;
      const rounded = Math.round(idx);
      const riskLevel: RiskLevel = rounded >= 95 ? 'high' : rounded >= 75 ? 'moderate' : 'low';
      const interp =
        rounded >= 75
          ? 'Risque élevé de retard de cicatrisation à 4 mois — Optimiser compression, détersion et bilan étiologique'
          : 'Pronostic favorable de cicatrisation à 4 mois sous compression bien conduite';
      return {
        valid: true,
        primaryValue: `${rounded} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Indice de Skene : ${rounded} pts (${interp})`,
      };
    },
  },
];
