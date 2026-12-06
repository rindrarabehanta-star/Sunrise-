import type { CalculatorDefinition, RiskLevel } from './calculatorsTypes';
import { invalidResult, isChecked, parseNum, roundNum } from './calculatorsCatalogUrgNeuroCardio';

export const CALCULATORS_0_TO_B: CalculatorDefinition[] = [
  // =========================================================================
  // 0...9
  // =========================================================================
  {
    id: '4peps',
    title: 'Score 4PEPS (Probabilité Embolie Pulmonaire)',
    shortTitle: '4PEPS',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Score à 4 niveaux permettant d’écarter l’EP cliniquement ou d’ajuster le seuil de D-dimères (Roy et al. 2021).',
    keywords: ['4peps', 'ep', 'embolie pulmonaire', 'd-dimères', 'dyspnée', 'urgences'],
    fields: [
      { id: 'age', label: 'Âge (< 50 = −2, 50–64 = −1, ≥ 65 = 0)', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe masculin (+2 pts)', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (+2)' }, { value: 'F', label: 'Femme (0)' }], patientPrefillKey: 'sexe' },
      { id: 'resp_chr', label: 'Pathologie respiratoire chronique (−1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'fc', label: 'Fréquence cardiaque (< 80 bpm = −1 pt)', type: 'number', unit: 'bpm', min: 25, max: 240, defaultValue: 92, patientPrefillKey: 'fc' },
      { id: 'thorax', label: 'Douleur thoracique ET dyspnée (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'oestro', label: 'Traitement œstrogénique (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'atcd_mtev', label: 'Antécédent personnel de MTEV (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'syncope', label: 'Syncope (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'immo', label: 'Immobilisation ≤ 4 semaines (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'spo2', label: 'SpO2 < 95 % (+3 pts)', type: 'number', unit: '%', min: 40, max: 100, defaultValue: 97, patientPrefillKey: 'spo2' },
      { id: 'mollet', label: 'Douleur unilatérale du mollet / œdème MI (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'diag_ep', label: 'Embolie pulmonaire diagnostic le plus probable (+5 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme algébrique de −4 à +20 selon les 12 variables cliniques de Roy et al. (2021).',
    thresholdsText: '< 0 : Très faible (< 2 % → EP exclue sans D-dimères) | 0–5 : Faible (< 20 % → D-dimères < 1000 µg/L ou ajusté âge) | 6–12 : Modéré (D-dimères < 500 µg/L) | ≥ 13 : Élevé → Angioscanner d’emblée.',
    referenceText: 'Roy PM et al. Derivation and Validation of a 4-Level Clinical Pretest Probability Score for Suspected Pulmonary Embolism to Safely Decrease Imaging Testing (4PEPS). JAMA Cardiol. 2021;6(6):669-677.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 55;
      const fc = parseNum(inputs.fc) ?? 85;
      const spo2 = parseNum(inputs.spo2) ?? 98;
      let s = 0;
      if (age < 50) s -= 2;
      else if (age <= 64) s -= 1;
      if (inputs.sexe !== 'F') s += 2;
      if (isChecked(inputs.resp_chr)) s -= 1;
      if (fc < 80) s -= 1;
      if (isChecked(inputs.thorax)) s += 1;
      if (isChecked(inputs.oestro)) s += 2;
      if (isChecked(inputs.atcd_mtev)) s += 2;
      if (isChecked(inputs.syncope)) s += 2;
      if (isChecked(inputs.immo)) s += 2;
      if (spo2 < 95) s += 3;
      if (isChecked(inputs.mollet)) s += 3;
      if (isChecked(inputs.diag_ep)) s += 5;
      let riskLevel: RiskLevel = 'low';
      let interp = 'Très faible (< 0) — EP cliniquement exclue sans dosage de D-dimères';
      if (s >= 13) {
        riskLevel = 'high';
        interp = 'Probabilité ÉLEVÉE (≥ 13) — Imagerie thoracique (angioscanner / scintigraphie) d’emblée';
      } else if (s >= 6) {
        riskLevel = 'moderate';
        interp = 'Probabilité MODÉRÉE (6–12) — D-dimères (seuil 500 µg/L ou ajusté à l’âge)';
      } else if (s >= 0) {
        riskLevel = 'low';
        interp = 'Probabilité FAIBLE (0–5) — D-dimères avec seuil relevé à 1000 µg/L';
      }
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score 4PEPS : ${s} pts (${interp})`,
      };
    },
  },
  {
    id: '4t_tih',
    title: 'Score 4T (Thrombopénie Induite par l’Héparine — TIH)',
    shortTitle: 'Score 4T (TIH)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Estimation de la probabilité pré-test d’une thrombopénie induite par l’héparine (0 à 8).',
    keywords: ['4t', 'tih', 'thrombopénie', 'héparine', 'plaquettes', 'anti-pf4'],
    fields: [
      {
        id: 'thrombopenie',
        label: '1. Thrombopénie (ampleur et nadir)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '2', label: '2 — Chute > 50 % et nadir ≥ 20 G/L (+2 pts)' },
          { value: '1', label: '1 — Chute 30–50 % ou nadir 10–19 G/L (+1 pt)' },
          { value: '0', label: '0 — Chute < 30 % ou nadir < 10 G/L (0 pt)' },
        ],
      },
      {
        id: 'timing',
        label: '2. Timing (délai d’apparition après début héparine)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '2', label: '2 — J5–J10 (ou ≤ J1 si exposition récente < 30 jours) (+2 pts)' },
          { value: '1', label: '1 — > J10 ou délai incertain (ou ≤ J1 si exposition 30–100 j) (+1 pt)' },
          { value: '0', label: '0 — ≤ J4 sans exposition récente (0 pt)' },
        ],
      },
      {
        id: 'thrombose',
        label: '3. Thrombose ou autre séquelle',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '2', label: '2 — Nouvelle thrombose confirmée, nécrose cutanée ou réaction anaphylactoïde post-bolus (+2 pts)' },
          { value: '1', label: '1 — Thrombose progressive/récidivante, lésion cutanée érythémateuse ou thrombose suspectée (+1 pt)' },
          { value: '0', label: '0 — Aucune (0 pt)' },
        ],
      },
      {
        id: 'autre_cause',
        label: '4. Autres causes de thrombopénie',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '2', label: '2 — Aucune autre cause apparente (+2 pts)' },
          { value: '1', label: '1 — Autre cause possible (sepsis, médicaments, CEC...) (+1 pt)' },
          { value: '0', label: '0 — Autre cause certaine (0 pt)' },
        ],
      },
    ],
    formulaText: 'Thrombopénie (0–2) + Timing (0–2) + Thrombose (0–2) + Autre cause (0–2) = 0 à 8.',
    thresholdsText: '0–3 : Probabilité faible (< 5 %, VPN > 99 % — TIH très improbable) | 4–5 : Probabilité intermédiaire (dosage Ac anti-PF4 + relais non héparinique selon contexte) | 6–8 : Probabilité forte (arrêt immédiat héparine + danaparoïde/argatroban + Ac anti-PF4).',
    referenceText: 'Lo GK et al. Evaluation of pretest clinical score (4 T’s) for the diagnosis of heparin-induced thrombocytopenia in two clinical settings. J Thromb Haemost. 2006;4(4):759-765.',
    calculate: (inputs) => {
      const s = ['thrombopenie', 'timing', 'thrombose', 'autre_cause'].reduce((a, k) => a + Number(inputs[k] ?? 0), 0);
      const riskLevel: RiskLevel = s >= 6 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp =
        s >= 6
          ? 'Probabilité FORTE de TIH (6–8) — Arrêt immédiat de toute héparine, substitution (argatroban/danaparoïde) et dosage anti-PF4'
          : s >= 4
          ? 'Probabilité INTERMÉDIAIRE (4–5) — Dosage Ac anti-PF4 & discuter substitution'
          : 'Probabilité FAIBLE (0–3) — TIH très peu probable (< 5 %)';
      return {
        valid: true,
        primaryValue: `${s} / 8`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score 4T (TIH) : ${s}/8 (${interp})`,
      };
    },
  },

  // =========================================================================
  // A
  // =========================================================================
  {
    id: 'abaques_pedia',
    title: 'Abaques Normes Pédiatriques (Constantes selon l’âge)',
    shortTitle: 'Normes Pédiatriques',
    category: 'pediatrie_obstetrique',
    type: 'reference',
    supportsVitalAutoFill: true,
    description: 'Valeurs normales de fréquence cardiaque, fréquence respiratoire, PA systolique et poids estimé chez l’enfant.',
    keywords: ['abaques', 'normes pédiatriques', 'enfant', 'fc', 'fr', 'pas', 'poids théorique', 'pédiatrie'],
    fields: [
      { id: 'age_mois', label: 'Âge de l’enfant (en mois ; ex: 0 = nouveau-né, 24 = 2 ans, 120 = 10 ans)', type: 'number', unit: 'mois', min: 0, max: 216, defaultValue: 24 },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Garçon' }, { value: 'F', label: 'Fille' }], patientPrefillKey: 'sexe' },
    ],
    formulaText: 'Formules pédiatriques PALS / APLS : Poids estimé (1–10 ans) ≈ (Âge_ans + 4) × 2 | PAS minimale (5e percentile, ≥ 1 an) = 70 + 2 × Âge_ans (mmHg).',
    thresholdsText: 'PAS < 70 + 2 × Âge (ans) définit l’hypotension décompensée chez l’enfant de 1 à 10 ans (60 mmHg chez nouveau-né à terme, 70 mmHg chez nourrisson 1–12 mois).',
    referenceText: 'AHA PALS Guidelines 2020 / APLS Advanced Paediatric Life Support / Fleming S et al. Lancet 2011.',
    calculate: (inputs) => {
      const m = parseNum(inputs.age_mois);
      if (m === null || m < 0) return invalidResult('Saisissez un âge en mois ≥ 0.');
      const ans = m / 12;
      let fcRange = '70 – 110 bpm';
      let frRange = '16 – 22 cpm';
      let pasRange = '100 – 120 mmHg';
      let pasMin = Math.round(70 + 2 * Math.min(ans, 10));
      let poidsEst = '';
      if (m < 1) {
        fcRange = '110 – 160 bpm';
        frRange = '30 – 60 cpm';
        pasRange = '65 – 85 mmHg';
        pasMin = 60;
        poidsEst = '3,3 – 3,5 kg';
      } else if (m < 12) {
        fcRange = '100 – 160 bpm';
        frRange = '25 – 45 cpm';
        pasRange = '75 – 100 mmHg';
        pasMin = 70;
        poidsEst = `${roundNum((m + 9) / 2, 1)} kg`;
      } else if (m < 36) {
        fcRange = '90 – 140 bpm';
        frRange = '22 – 34 cpm';
        pasRange = '85 – 105 mmHg';
        poidsEst = `${roundNum((ans + 4) * 2, 1)} kg`;
      } else if (m < 72) {
        fcRange = '80 – 120 bpm';
        frRange = '20 – 28 cpm';
        pasRange = '90 – 110 mmHg';
        poidsEst = `${roundNum((ans + 4) * 2, 1)} kg`;
      } else if (m < 144) {
        fcRange = '70 – 110 bpm';
        frRange = '18 – 24 cpm';
        pasRange = '95 – 115 mmHg';
        poidsEst = m <= 120 ? `${roundNum((ans + 4) * 2, 1)} kg` : `${roundNum(ans * 3, 1)} kg`;
      } else {
        fcRange = '60 – 100 bpm';
        frRange = '12 – 20 cpm';
        pasRange = '105 – 125 mmHg';
        pasMin = 90;
        poidsEst = `${roundNum(ans * 3.3, 1)} kg`;
      }
      return {
        valid: true,
        primaryValue: `${m} mois (${roundNum(ans, 1)} an${ans >= 2 ? 's' : ''})`,
        interpretation: `Normes attendues : FC ${fcRange} | FR ${frRange} | PAS ${pasRange} (seuil hypotension < ${pasMin} mmHg).`,
        riskLevel: 'info',
        metrics: [
          { label: 'FC normale', value: fcRange },
          { label: 'FR normale', value: frRange },
          { label: 'PAS (seuil mini)', value: `${pasRange} (min ${pasMin})` },
          { label: 'Poids théorique moyen', value: poidsEst },
        ],
        clinicalSummaryLine: `Normes pédiatriques (${m} mois) : FC ${fcRange}, FR ${frRange}, PAS min ${pasMin} mmHg`,
      };
    },
  },
  {
    id: 'abc_transfusion',
    title: 'Score ABC (Transfusion massive en traumatologie)',
    shortTitle: 'ABC Transfusion',
    category: 'urgences_rea',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Assessment of Blood Consumption : prédiction précoce du besoin de transfusion massive (0 à 4).',
    keywords: ['abc', 'transfusion massive', 'choc hémorragique', 'polytraumatisé', 'fast', 'pas', 'fc'],
    fields: [
      { id: 'penetrant', label: 'Mécanisme pénétrant (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'pas', label: 'PAS à l’admission (≤ 90 mmHg = +1 pt)', type: 'number', unit: 'mmHg', min: 30, max: 260, defaultValue: 110, patientPrefillKey: 'pas' },
      { id: 'fc', label: 'FC à l’admission (≥ 120 bpm = +1 pt)', type: 'number', unit: 'bpm', min: 20, max: 250, defaultValue: 95, patientPrefillKey: 'fc' },
      { id: 'fast', label: 'Échographie e-FAST positive (épanchement péritonéal/péricardique) (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par critère : Trauma pénétrant + PAS ≤ 90 mmHg + FC ≥ 120 bpm + FAST positive (score 0 à 4).',
    thresholdsText: '0–1 : Faible probabilité de transfusion massive | ≥ 2 : Risque élevé → Activer le protocole de transfusion massive (ratio CGR:PFC:CP 1:1:1 + acide tranexamique).',
    referenceText: 'Nunez TC et al. Early prediction of massive transfusion in trauma: simple as ABC (assessment of blood consumption)? J Trauma. 2009;66(2):346-352.',
    calculate: (inputs) => {
      const pas = parseNum(inputs.pas);
      const fc = parseNum(inputs.fc);
      const s =
        (isChecked(inputs.penetrant) ? 1 : 0) +
        (pas !== null && pas <= 90 ? 1 : 0) +
        (fc !== null && fc >= 120 ? 1 : 0) +
        (isChecked(inputs.fast) ? 1 : 0);
      return {
        valid: true,
        primaryValue: `${s} / 4`,
        interpretation: s >= 2 ? 'ABC ≥ 2 : Activer immédiatement le protocole de transfusion massive (VPP ~55 %, sensibilité ~75 %)' : 'ABC < 2 : Pas d’activation systématique du protocole sur ce score seul',
        riskLevel: s >= 2 ? 'high' : s === 1 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score ABC (Transfusion massive) : ${s}/4`,
      };
    },
  },
  {
    id: 'abcd2',
    title: 'Score ABCD² (Risque d’AVC après AIT)',
    shortTitle: 'ABCD² (AIT)',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Stratification du risque précoce d’AVC ischémique à J2, J7 et J90 après un AIT (0 à 7).',
    keywords: ['abcd2', 'ait', 'avc', 'accident ischémique transitoire', 'neurologie'],
    fields: [
      { id: 'age', label: 'A — Âge ≥ 60 ans (+1 pt)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 62, patientPrefillKey: 'age' },
      { id: 'pas', label: 'B — PAS ≥ 140 mmHg (+1 pt avec PAD ≥ 90)', type: 'number', unit: 'mmHg', min: 50, max: 280, defaultValue: 135, patientPrefillKey: 'pas' },
      { id: 'pad', label: 'B — PAD ≥ 90 mmHg', type: 'number', unit: 'mmHg', min: 30, max: 180, defaultValue: 80, patientPrefillKey: 'pad' },
      {
        id: 'clinique',
        label: 'C — Présentation clinique',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '2', label: 'Déficit moteur unilatéral (+2 pts)' },
          { value: '1', label: 'Trouble du langage sans déficit moteur (+1 pt)' },
          { value: '0', label: 'Autres symptômes (0 pt)' },
        ],
      },
      {
        id: 'duree',
        label: 'D — Durée des symptômes',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '2', label: '≥ 60 minutes (+2 pts)' },
          { value: '1', label: '10 à 59 minutes (+1 pt)' },
          { value: '0', label: '< 10 minutes (0 pt)' },
        ],
      },
      { id: 'diabete', label: 'D — Diabète connu (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Age ≥60 (+1) + HTA ≥140/90 (+1) + Clinique (0–2) + Durée (0–2) + Diabète (+1). Total 0 à 7.',
    thresholdsText: '0–3 : Risque faible (1 % à J2) | 4–5 : Risque modéré (4,1 % à J2 — bilan neurovasculaire rapide < 24h) | 6–7 : Risque élevé (8,1 % à J2 — UNV / hospitalisation urgente).',
    referenceText: 'Johnston SC et al. Validation and refinement of scores to predict very early stroke risk after transient ischaemic attack. Lancet. 2007;369(9558):283-292.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 50;
      const pas = parseNum(inputs.pas) ?? 120;
      const pad = parseNum(inputs.pad) ?? 80;
      const s =
        (age >= 60 ? 1 : 0) +
        (pas >= 140 || pad >= 90 ? 1 : 0) +
        Number(inputs.clinique ?? 0) +
        Number(inputs.duree ?? 0) +
        (isChecked(inputs.diabete) ? 1 : 0);
      const riskLevel: RiskLevel = s >= 6 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp =
        s >= 6
          ? 'Risque ÉLEVÉ d’AVC précoce (8,1 % à J2) — Prise en charge urgente en UNV / imagerie immédiate'
          : s >= 4
          ? 'Risque MODÉRÉ (4,1 % à J2) — Imagerie cérébrale & vasculaire rapide (< 24h) + antiagrégant'
          : 'Risque FAIBLE (1,0 % à J2) — Bilan étiologique rapide en filière AIT';
      return {
        valid: true,
        primaryValue: `${s} / 7`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score ABCD² (AIT) : ${s}/7 (${interp})`,
      };
    },
  },
  {
    id: 'absi',
    title: 'Score ABSI (Abbreviated Burn Severity Index — Grands brûlés)',
    shortTitle: 'ABSI',
    category: 'urgences_rea',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation de la probabilité de survie chez le patient brûlé (Tobiasen 1982).',
    keywords: ['absi', 'brûlure', 'brûlé', 'survie', 'pronostic', 'inhalation'],
    fields: [
      { id: 'sexe', label: 'Sexe (Femme = +1 pt)', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (0)' }, { value: 'F', label: 'Femme (+1)' }], patientPrefillKey: 'sexe' },
      { id: 'age', label: 'Âge (+1 pt par tranche de 20 ans)', type: 'number', unit: 'ans', min: 0, max: 115, defaultValue: 35, patientPrefillKey: 'age' },
      { id: 'inhalation', label: 'Lésion d’inhalation de fumées (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'profond', label: 'Brûlure du 3e degré présente (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'scb', label: 'Surface cutanée brûlée (% SCB ; +1 pt par tranche de 10 %)', type: 'number', unit: '%', min: 1, max: 100, defaultValue: 20 },
    ],
    formulaText: 'Sexe F (+1) + Âge (0–20: +1, 21–40: +2, 41–60: +3, 61–80: +4, >80: +5) + Inhalation (+1) + 3e degré (+1) + Tranches de 10 % SCB (1–10%: +1 jusqu’à 91–100%: +10).',
    thresholdsText: '2–3 : Survie > 99 % | 4–5 : 98 % | 6–7 : 80–90 % | 8–9 : 50–70 % | 10–11 : 20–40 % | ≥ 12 : Survie < 10 %.',
    referenceText: 'Tobiasen J, Hiebert JM, Edlich RF. The abbreviated burn severity index. Ann Emerg Med. 1982;11(5):260-262.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const scb = parseNum(inputs.scb);
      if (age === null || scb === null || age < 0 || scb <= 0) return invalidResult('Saisissez un âge et un % SCB valides.');
      const pAge = age <= 20 ? 1 : age <= 40 ? 2 : age <= 60 ? 3 : age <= 80 ? 4 : 5;
      const pScb = Math.min(10, Math.max(1, Math.ceil(scb / 10)));
      const s = (inputs.sexe === 'F' ? 1 : 0) + pAge + (isChecked(inputs.inhalation) ? 1 : 0) + (isChecked(inputs.profond) ? 1 : 0) + pScb;
      let surv = '> 99 %';
      let riskLevel: RiskLevel = 'low';
      if (s >= 12) { surv = '< 10 %'; riskLevel = 'high'; }
      else if (s >= 10) { surv = '20 – 40 %'; riskLevel = 'high'; }
      else if (s >= 8) { surv = '50 – 70 %'; riskLevel = 'high'; }
      else if (s >= 6) { surv = '80 – 90 %'; riskLevel = 'moderate'; }
      else if (s >= 4) { surv = '≈ 98 %'; riskLevel = 'low'; }
      return {
        valid: true,
        primaryValue: `ABSI ${s}`,
        interpretation: `Probabilité de survie estimée : ${surv}.`,
        riskLevel,
        metrics: [{ label: 'Survie estimée', value: surv }],
        clinicalSummaryLine: `Score ABSI : ${s} (survie estimée ${surv})`,
      };
    },
  },
  {
    id: 'aclf',
    title: 'Grades ACLF (Décompensation cirrhotique aiguë — EASL-CLIF)',
    shortTitle: 'ACLF Grades',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Stadification de l’Acute-on-Chronic Liver Failure (0 à 3) selon le nombre de défaillances d’organes.',
    keywords: ['aclf', 'cirrhose', 'décompensation', 'clif', 'hépatologie', 'défaillance'],
    fields: [
      { id: 'nb_def', label: 'Nombre de défaillances d’organes (selon critères CLIF-OF : Foie, Rein, Cerveau, Coagulation, Circulation, Poumon)', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 défaillance (ou 1 défaillance hors rein avec créat < 1,5 mg/dL sans EH)' }, { value: '1r', label: '1 défaillance rénale isolée (créat ≥ 2 mg/dL / 177 µmol/L)' }, { value: '1o', label: '1 défaillance d’un autre organe + créat 1,5–1,9 mg/dL et/ou encéphalopathie grade I–II' }, { value: '2', label: '2 défaillances d’organes' }, { value: '3', label: '≥ 3 défaillances d’organes' }] },
    ],
    formulaText: 'Grades EASL-CLIF CANONIC : Grade 0 (pas d’ACLF), Grade 1 (défaillance rénale isolée ou autre organe avec dysfonction rénale/neuro), Grade 2 (2 défaillances), Grade 3 (≥ 3 défaillances).',
    thresholdsText: 'Mortalité à J28 : Pas d’ACLF (~4,7 %) | Grade 1 (~22 %) | Grade 2 (~32 %) | Grade 3 (~77 % — discuter réanimation & transplantation hépatique).',
    referenceText: 'Moreau R et al. Acute-on-chronic liver failure is a distinct syndrome that develops in patients with acute decompensation of cirrhosis (CANONIC). Gastroenterology. 2013;144(7):1426-1437.',
    calculate: (inputs) => {
      const v = String(inputs.nb_def || '0');
      let grade = 0;
      let mort = '~4,7 %';
      let riskLevel: RiskLevel = 'low';
      if (v === '1r' || v === '1o') { grade = 1; mort = '~22 %'; riskLevel = 'moderate'; }
      else if (v === '2') { grade = 2; mort = '~32 %'; riskLevel = 'high'; }
      else if (v === '3') { grade = 3; mort = '~77 %'; riskLevel = 'high'; }
      return {
        valid: true,
        primaryValue: grade === 0 ? 'Pas d’ACLF (Grade 0)' : `ACLF Grade ${grade}`,
        interpretation: `Mortalité à 28 jours estimée : ${mort}.`,
        riskLevel,
        clinicalSummaryLine: grade === 0 ? 'ACLF : Grade 0 (absent)' : `ACLF : Grade ${grade} (mortalité J28 ${mort})`,
      };
    },
  },
  {
    id: 'adl_katz',
    title: 'Échelle ADL de Katz (Autonomie de base)',
    shortTitle: 'ADL (Katz)',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Évaluation de l’indépendance pour 6 activités de base de la vie quotidienne (0 à 6).',
    keywords: ['adl', 'katz', 'autonomie', 'gériatrie', 'dépendance', 'avq'],
    fields: [
      { id: 'hygiene', label: '1. Hygiène corporelle (se laver seul)', type: 'radio', defaultValue: '1', options: [{ value: '1', label: 'Indépendant (1 pt)' }, { value: '0.5', label: 'Aide partielle (0,5)' }, { value: '0', label: 'Dépendant (0)' }] },
      { id: 'habillage', label: '2. Habillage', type: 'radio', defaultValue: '1', options: [{ value: '1', label: 'Indépendant (1 pt)' }, { value: '0.5', label: 'Aide partielle (0,5)' }, { value: '0', label: 'Dépendant (0)' }] },
      { id: 'toilettes', label: '3. Aller aux toilettes', type: 'radio', defaultValue: '1', options: [{ value: '1', label: 'Indépendant (1 pt)' }, { value: '0.5', label: 'Aide partielle (0,5)' }, { value: '0', label: 'Dépendant (0)' }] },
      { id: 'locomotion', label: '4. Locomotion / Transferts', type: 'radio', defaultValue: '1', options: [{ value: '1', label: 'Indépendant (1 pt)' }, { value: '0.5', label: 'Aide partielle (0,5)' }, { value: '0', label: 'Dépendant (0)' }] },
      { id: 'continence', label: '5. Continence urinaire et fécale', type: 'radio', defaultValue: '1', options: [{ value: '1', label: 'Continent (1 pt)' }, { value: '0.5', label: 'Incontinence occasionnelle (0,5)' }, { value: '0', label: 'Incontinent (0)' }] },
      { id: 'repas', label: '6. Alimentation (prise des repas)', type: 'radio', defaultValue: '1', options: [{ value: '1', label: 'Indépendant (1 pt)' }, { value: '0.5', label: 'Aide partielle (0,5)' }, { value: '0', label: 'Dépendant (0)' }] },
    ],
    formulaText: 'Somme des 6 items (0 : dépendance totale à 6 : indépendance complète).',
    thresholdsText: '6 : Autonomie complète | 4–5 : Dépendance modérée | ≤ 3 : Dépendance sévère.',
    referenceText: 'Katz S et al. Studies of illness in the aged. The index of ADL. JAMA. 1963;185:914-919.',
    calculate: (inputs) => {
      const s = ['hygiene', 'habillage', 'toilettes', 'locomotion', 'continence', 'repas'].reduce((a, k) => a + Number(inputs[k] ?? 1), 0);
      const riskLevel: RiskLevel = s <= 3 ? 'high' : s < 6 ? 'moderate' : 'low';
      const interp = s >= 6 ? 'Autonomie complète pour les actes de base' : s > 3 ? 'Dépendance partielle / modérée' : 'Dépendance sévère (≤ 3/6)';
      return {
        valid: true,
        primaryValue: `${roundNum(s, 1)} / 6`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `ADL de Katz : ${roundNum(s, 1)}/6 (${interp})`,
      };
    },
  },
  {
    id: 'adrogue_madias',
    title: 'Formule d’Adrogué et Madias (Correction dysnatrémie)',
    shortTitle: 'Adrogué-Madias',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation de la variation de natrémie (ΔNa+) induite par 1 litre de soluté perfusé.',
    keywords: ['adrogue', 'madias', 'hyponatrémie', 'hypernatrémie', 'natrémie', 'perfusion'],
    fields: [
      { id: 'na_pat', label: 'Natrémie du patient (Na+ mesurée)', type: 'number', unit: 'mmol/L', min: 95, max: 185, defaultValue: 118 },
      { id: 'na_perf', label: 'Concentration en Na+ + K+ du soluté perfusé (ex: NaCl 0,9% = 154 ; NaCl 3% = 513 ; G5% = 0)', type: 'number', unit: 'mmol/L', min: 0, max: 1000, defaultValue: 513 },
      { id: 'poids', label: 'Poids du patient', type: 'number', unit: 'kg', min: 10, max: 220, defaultValue: 70, patientPrefillKey: 'poids' },
      {
        id: 'eau_totale',
        label: 'Coefficient d’eau corporelle totale (ECT)',
        type: 'select',
        defaultValue: '0.6',
        options: [
          { value: '0.6', label: '0,6 — Homme adulte / Enfant' },
          { value: '0.5', label: '0,5 — Femme adulte / Homme âgé' },
          { value: '0.45', label: '0,45 — Femme âgée' },
        ],
      },
    ],
    formulaText: 'ΔNa+ par litre = ([Na+ + K+] perfusé − Na+ patient) / (Eau corporelle totale + 1), avec ECT = Poids × k.',
    thresholdsText: 'Ne pas dépasser une correction de +8 à +10 mmol/L par 24 heures (et +4 à +6 mmol/L les 6 premières heures en urgence) pour éviter la myélinolyse centropontine.',
    referenceText: 'Adrogué HJ, Madias NE. Hyponatremia / Hypernatremia. N Engl J Med. 2000;342:1493-1499 / 1581-1589.',
    calculate: (inputs) => {
      const naP = parseNum(inputs.na_pat);
      const naS = parseNum(inputs.na_perf);
      const p = parseNum(inputs.poids);
      const k = parseNum(inputs.eau_totale) ?? 0.6;
      if (naP === null || naS === null || p === null || p <= 0) return invalidResult('Saisissez les paramètres.');
      const ect = p * k;
      const delta = (naS - naP) / (ect + 1);
      const volFor8 = Math.abs(delta) > 0.01 ? (8 / Math.abs(delta)) * 1000 : null;
      return {
        valid: true,
        primaryValue: `${delta >= 0 ? '+' : ''}${roundNum(delta, 2)} mmol/L par L`,
        interpretation: `1 litre de ce soluté modifiera la natrémie d’environ ${delta >= 0 ? '+' : ''}${roundNum(delta, 2)} mmol/L.${volFor8 ? ` Volume maximal/24h pour Δ ≤ 8 mmol/L : ≈ ${Math.round(volFor8)} mL.` : ''}`,
        riskLevel: 'info',
        metrics: [
          { label: 'Eau totale estimée', value: `${roundNum(ect, 1)} L` },
          ...(volFor8 ? [{ label: 'Volume max / 24h (8 mmol/L)', value: `${Math.round(volFor8)} mL` }] : []),
        ],
        clinicalSummaryLine: `Adrogué-Madias : ΔNa+ ${delta >= 0 ? '+' : ''}${roundNum(delta, 2)} mmol/L/L perfusé`,
      };
    },
  },
  {
    id: 'afc_colorectal',
    title: 'Score AFC (Mortalité résection colorectale)',
    shortTitle: 'Score AFC',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Prédiction de la mortalité post-opératoire après chirurgie colorectale (Association Française de Chirurgie).',
    keywords: ['afc', 'colorectal', 'chirurgie digestive', 'mortalité opératoire', 'cancer'],
    fields: [
      { id: 'urgence', label: 'Intervention en urgence (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'perte_poids', label: 'Perte de poids > 10 % dans les 6 derniers mois (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'neuro', label: 'Antécédent neurologique (AVC, déficit, confusion) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Âge > 70 ans (+1 pt)', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 65, patientPrefillKey: 'age' },
    ],
    formulaText: '1 point par facteur : Urgence + Perte de poids > 10 % + Antécédent neurologique + Âge > 70 ans (0 à 4).',
    thresholdsText: 'Mortalité post-opératoire : 0 (~0,5 %), 1 (~1,6 %), 2 (~7,2 %), 3 (~46,8 %), 4 (~70 %).',
    referenceText: 'Alves A et al.; Association Française de Chirurgie (AFC). Factors predicting mortality after colorectal resection. Arch Surg. 2005;140(3):278-283.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 55;
      const s =
        (isChecked(inputs.urgence) ? 1 : 0) +
        (isChecked(inputs.perte_poids) ? 1 : 0) +
        (isChecked(inputs.neuro) ? 1 : 0) +
        (age > 70 ? 1 : 0);
      const mort = ['0,5 %', '1,6 %', '7,2 %', '46,8 %', '70 %'][s];
      return {
        valid: true,
        primaryValue: `${s} / 4`,
        interpretation: `Mortalité post-opératoire estimée : ${mort}.`,
        riskLevel: s >= 3 ? 'high' : s === 2 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score AFC colorectal : ${s}/4 (mortalité estimée ${mort})`,
      };
    },
  },
  {
    id: 'afsr_endometriose',
    title: 'Score AFSr / rASRM (Endométriose)',
    shortTitle: 'AFSr Endométriose',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Stadification opératoire de l’endométriose pelvienne (Stades I à IV).',
    keywords: ['afsr', 'rasrm', 'endométriose', 'gynécologie', 'coelioscopie'],
    fields: [
      { id: 'peritoine', label: 'Score implants péritonéaux (0 à 6)', type: 'number', min: 0, max: 6, defaultValue: 2 },
      { id: 'ovaires', label: 'Score implants / endométriomes ovariens (0 à 40)', type: 'number', min: 0, max: 40, defaultValue: 0 },
      { id: 'cul_de_sac', label: 'Oblitération du cul-de-sac de Douglas (0 = non, 4 = partielle, 40 = complète)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Absente (0)' }, { value: '4', label: 'Partielle (+4)' }, { value: '40', label: 'Complète (+40)' }] },
      { id: 'adherences', label: 'Score adhérences ovariennes et tubaires (0 à 64)', type: 'number', min: 0, max: 64, defaultValue: 0 },
    ],
    formulaText: 'Score rASRM = Péritoine + Ovaires + Douglas + Adhérences.',
    thresholdsText: '1–5 : Stade I (Minime) | 6–15 : Stade II (Légère) | 16–40 : Stade III (Modérée) | > 40 : Stade IV (Sévère).',
    referenceText: 'American Society for Reproductive Medicine. Revised ASRM classification of endometriosis: 1996. Fertil Steril. 1997;67(5):817-821.',
    calculate: (inputs) => {
      const tot = (parseNum(inputs.peritoine) ?? 0) + (parseNum(inputs.ovaires) ?? 0) + Number(inputs.cul_de_sac ?? 0) + (parseNum(inputs.adherences) ?? 0);
      const stade = tot > 40 ? 'Stade IV (Sévère)' : tot >= 16 ? 'Stade III (Modérée)' : tot >= 6 ? 'Stade II (Légère)' : 'Stade I (Minime)';
      return {
        valid: true,
        primaryValue: `${tot} pts — ${stade}`,
        interpretation: `Classification rASRM : ${stade}.`,
        riskLevel: tot > 40 ? 'high' : tot >= 16 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score AFSr/rASRM : ${tot} pts (${stade})`,
      };
    },
  },
  {
    id: 'age_corrige',
    title: 'Âge corrigé du prématuré',
    shortTitle: 'Âge corrigé',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Calcul de l’âge corrigé d’un enfant né prématuré (< 37 SA) pour le suivi du développement et de la croissance.',
    keywords: ['âge corrigé', 'prématuré', 'néonatologie', 'terme', 'sa', 'pédiatrie'],
    fields: [
      { id: 'terme_sa', label: 'Terme de naissance', type: 'number', unit: 'SA', min: 22, max: 42, step: 0.5, defaultValue: 32 },
      { id: 'age_chrono_sem', label: 'Âge chronologique depuis la naissance', type: 'number', unit: 'semaines', min: 0, max: 160, step: 1, defaultValue: 20 },
    ],
    formulaText: 'Semaines de prématurité = 40 − Terme_SA. Âge corrigé (semaines) = Âge chronologique − (40 − Terme_SA).',
    thresholdsText: 'L’âge corrigé s’utilise jusqu’à 2 ans pour évaluer le développement psychomoteur et les courbes staturo-pondérales (vaccination : toujours selon l’âge chronologique).',
    referenceText: 'Société Française de Pédiatrie (SFP) / HAS — Suivi du prématuré ; AAP Policy Statement on Age Terminology.',
    calculate: (inputs) => {
      const sa = parseNum(inputs.terme_sa);
      const chrono = parseNum(inputs.age_chrono_sem);
      if (sa === null || chrono === null || sa < 22 || chrono < 0) return invalidResult('Vérifiez le terme (≥ 22 SA) et l’âge chronologique.');
      const prema = Math.max(0, 40 - sa);
      const corrSem = chrono - prema;
      const corrMois = corrSem / 4.345;
      return {
        valid: true,
        primaryValue: corrSem >= 0 ? `${roundNum(corrSem, 1)} semaines (${roundNum(corrMois, 1)} mois)` : `${roundNum(40 + chrono, 1)} SA (âge post-menstruel)`,
        interpretation: corrSem >= 0 ? `Retard lié à la prématurité : ${roundNum(prema, 1)} sem. Âge corrigé ≈ ${roundNum(corrMois, 1)} mois.` : `L’enfant n’a pas encore atteint son terme théorique de 40 SA (âge post-menstruel actuel : ${roundNum(sa + chrono, 1)} SA).`,
        riskLevel: 'info',
        clinicalSummaryLine: `Âge corrigé : ${corrSem >= 0 ? `${roundNum(corrMois, 1)} mois (${roundNum(corrSem, 1)} sem.)` : `${roundNum(sa + chrono, 1)} SA`} [né à ${sa} SA]`,
      };
    },
  },
  {
    id: 'age_gest_hu',
    title: 'Âge gestationnel selon la Hauteur Utérine (McDonald)',
    shortTitle: 'Âge gest. / HU',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Estimation approximative du terme de grossesse en SA à partir de la hauteur utérine (entre 16 et 36 SA).',
    keywords: ['hauteur utérine', 'hu', 'mcdonald', 'grossesse', 'terme', 'obstétrique'],
    fields: [
      { id: 'hu', label: 'Hauteur utérine mesurée (bord supérieur symphyse → fond utérin)', type: 'number', unit: 'cm', min: 10, max: 45, step: 0.5, defaultValue: 28 },
    ],
    formulaText: 'Règle de McDonald : Âge gestationnel (SA) ≈ HU (cm) + 4 (valable approximativement entre 20 et 34–36 SA) ; terme en mois ≈ (HU × 8) / 7 semaines.',
    thresholdsText: 'Entre 20 et 32 SA : HU (cm) ≈ Âge gestationnel (SA) − 4 (ex: 24 cm à 28 SA, 28 cm à 32 SA). À terme (39–41 SA) : HU normale 32–35 cm.',
    referenceText: 'CNGOF / Collège National des Gynécologues et Obstétriciens Français — Examen obstétrical.',
    calculate: (inputs) => {
      const hu = parseNum(inputs.hu);
      if (hu === null || hu <= 0) return invalidResult('Saisissez une hauteur utérine en cm.');
      const sa = Math.min(42, Math.max(12, hu + 4));
      return {
        valid: true,
        primaryValue: `≈ ${roundNum(sa, 1)} SA`,
        interpretation: `Estimation clinique par règle de McDonald : environ ${roundNum(sa, 1)} semaines d’aménorrhée (à confronter impérativement à la datation échographique T1 / LCC).`,
        riskLevel: 'info',
        clinicalSummaryLine: `Terme estimé selon HU (${hu} cm) : ≈ ${roundNum(sa, 1)} SA`,
      };
    },
  },
  {
    id: 'aggir_calcul',
    title: 'AGGIR : Calcul du GIR (Autonomie gériatrique)',
    shortTitle: 'AGGIR Calcul GIR',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Évaluation de la perte d’autonomie selon les variables discriminantes AGGIR (A : seul, B : partiellement, C : ne fait pas).',
    keywords: ['aggir', 'gir', 'apa', 'gériatrie', 'autonomie', 'dépendance'],
    fields: [
      { id: 'coherence', label: '1. Cohérence (converser et/ou se comporter de façon sensée)', type: 'select', defaultValue: 'A', options: [{ value: 'A', label: 'A — Fait seul totalement' }, { value: 'B', label: 'B — Fait partiellement / incitation' }, { value: 'C', label: 'C — Ne fait pas' }] },
      { id: 'orientation', label: '2. Orientation (dans le temps et l’espace)', type: 'select', defaultValue: 'A', options: [{ value: 'A', label: 'A — Orienté' }, { value: 'B', label: 'B — Partiellement' }, { value: 'C', label: 'C — Désorienté' }] },
      { id: 'toilette', label: '3. Toilette', type: 'select', defaultValue: 'A', options: [{ value: 'A', label: 'A — Autonome' }, { value: 'B', label: 'B — Partielle' }, { value: 'C', label: 'C — Dépendante' }] },
      { id: 'habillage', label: '4. Habillage', type: 'select', defaultValue: 'A', options: [{ value: 'A', label: 'A — Autonome' }, { value: 'B', label: 'B — Partiel' }, { value: 'C', label: 'C — Dépendant' }] },
      { id: 'alimentation', label: '5. Alimentation (se servir et manger)', type: 'select', defaultValue: 'A', options: [{ value: 'A', label: 'A — Autonome' }, { value: 'B', label: 'B — Aide partielle' }, { value: 'C', label: 'C — Dépendante' }] },
      { id: 'elimination', label: '6. Élimination (urinaire et fécale)', type: 'select', defaultValue: 'A', options: [{ value: 'A', label: 'A — Autonome' }, { value: 'B', label: 'B — Aide partielle' }, { value: 'C', label: 'C — Dépendante' }] },
      { id: 'transferts', label: '7. Transferts (se lever, se coucher, s’asseoir)', type: 'select', defaultValue: 'A', options: [{ value: 'A', label: 'A — Autonome' }, { value: 'B', label: 'B — Aide partielle' }, { value: 'C', label: 'C — Dépendant' }] },
      { id: 'deplacement_int', label: '8. Déplacements à l’intérieur', type: 'select', defaultValue: 'A', options: [{ value: 'A', label: 'A — Autonome' }, { value: 'B', label: 'B — Aide technique/humaine' }, { value: 'C', label: 'C — Grabataire/dépendant' }] },
    ],
    formulaText: 'Algorithme officiel AGGIR pondérant les 8 premières variables discriminantes (+ déplacements extérieurs et alerter) vers les groupes iso-ressources GIR 1 à 6.',
    thresholdsText: 'GIR 1 à 4 : Ouvre droit à l’APA (Allocation Personnalisée d’Autonomie) | GIR 5–6 : Autonomie conservée / aide légère.',
    referenceText: 'Décret n° 97-427 / Grille nationale AGGIR (Autonomie Gérontologique Groupes Iso-Ressources).',
    calculate: (inputs) => {
      const vals = ['coherence', 'orientation', 'toilette', 'habillage', 'alimentation', 'elimination', 'transferts', 'deplacement_int'].map((k) => String(inputs[k] || 'A'));
      const cCount = vals.filter((v) => v === 'C').length;
      const bCount = vals.filter((v) => v === 'B').length;
      const mentalC = inputs.coherence === 'C' && inputs.orientation === 'C';
      const physC = ['toilette', 'habillage', 'alimentation', 'elimination', 'transferts', 'deplacement_int'].filter((k) => inputs[k] === 'C').length;
      let gir = 6;
      if (mentalC && physC >= 4) gir = 1;
      else if (cCount >= 6 || (inputs.transferts === 'C' && inputs.deplacement_int === 'C' && inputs.alimentation === 'C')) gir = 1;
      else if (cCount >= 4 || (mentalC && physC >= 1)) gir = 2;
      else if (cCount >= 2 || (inputs.toilette === 'C' && inputs.habillage === 'C')) gir = 3;
      else if (cCount >= 1 || bCount >= 3) gir = 4;
      else if (bCount >= 1) gir = 5;
      const riskLevel: RiskLevel = gir <= 2 ? 'high' : gir <= 4 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `GIR ${gir}`,
        interpretation: gir <= 4 ? `GIR ${gir} — Éligible à l’APA (${cCount} cotation(s) C, ${bCount} B)` : `GIR ${gir} — Autonomie globalement préservée`,
        riskLevel,
        clinicalSummaryLine: `Grille AGGIR : GIR ${gir} (${cCount} C, ${bCount} B)`,
      };
    },
  },
  {
    id: 'aggir_groupes',
    title: 'AGGIR : Groupes Iso-Ressources (GIR 1 à 6)',
    shortTitle: 'Groupes GIR',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Descriptif et correspondance médico-sociale des 6 Groupes Iso-Ressources.',
    keywords: ['aggir', 'gir 1', 'gir 2', 'gir 4', 'apa', 'ehpad'],
    fields: [
      {
        id: 'gir',
        label: 'Sélectionnez le GIR',
        type: 'radio',
        defaultValue: '4',
        options: [
          { value: '1', label: 'GIR 1 — Personnes confinées au lit/fauteuil dont les fonctions mentales sont gravement altérées (présence indispensable et continue)' },
          { value: '2', label: 'GIR 2 — Confinées au lit/fauteuil avec fonctions mentales non totalement altérées OU altération mentale avec conservation locomotion' },
          { value: '3', label: 'GIR 3 — Autonomie mentale conservée, autonomie locomotrice partielle, mais besoin d’aide quotidienne pour autonomie corporelle' },
          { value: '4', label: 'GIR 4 — Besoin d’aide pour les transferts ou activités corporelles (toilette/habillage) ou les repas' },
          { value: '5', label: 'GIR 5 — Déplacements autonomes à l’intérieur, aide ponctuelle (toilette, repas, ménage)' },
          { value: '6', label: 'GIR 6 — Autonome pour tous les actes discriminants de la vie courante' },
        ],
      },
    ],
    formulaText: 'Classification réglementaire française en 6 niveaux de perte d’autonomie.',
    thresholdsText: 'GIR 1–4 : Éligibilité APA à domicile ou en EHPAD | GIR 5–6 : Caisses de retraite / aide ménagère.',
    referenceText: 'Code de l’Action Sociale et des Familles — Annexe 2-1 (Grille AGGIR).',
    calculate: (inputs) => {
      const g = Number(inputs.gir ?? 4);
      return {
        valid: true,
        primaryValue: `GIR ${g} / 6`,
        interpretation: g <= 4 ? `Dépendance ouvrant droit à l’APA (GIR ${g})` : `Autonomie conservée (GIR ${g}, hors APA)`,
        riskLevel: g <= 2 ? 'high' : g <= 4 ? 'moderate' : 'low',
        clinicalSummaryLine: `Groupe Iso-Ressources : GIR ${g}`,
      };
    },
  },
  {
    id: 'albi',
    title: 'Score ALBI (Albumin-Bilirubin Grade — Fonction hépatique)',
    shortTitle: 'Score ALBI',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Évaluation objective de la réserve fonctionnelle hépatique (notamment CHC / cirrhose).',
    keywords: ['albi', 'albumine', 'bilirubine', 'chc', 'cirrhose', 'foie'],
    fields: [
      { id: 'bili', label: 'Bilirubine totale', type: 'number', unit: 'µmol/L', min: 1, max: 900, defaultValue: 20 },
      { id: 'alb', label: 'Albuminémie', type: 'number', unit: 'g/L', min: 10, max: 60, defaultValue: 38 },
    ],
    formulaText: 'ALBI = (log10(Bilirubine [µmol/L]) × 0,66) + (Albumine [g/L] × −0,085).',
    thresholdsText: 'Grade 1 (≤ −2,60) : Bonne fonction hépatique | Grade 2 (> −2,60 à −1,39) : Altération intermédiaire | Grade 3 (> −1,39) : Dysfonction sévère.',
    referenceText: 'Johnson PJ et al. Assessment of liver function in patients with hepatocellular carcinoma: a new evidence-based approach—the ALBI grade. J Clin Oncol. 2015;33(6):550-558.',
    calculate: (inputs) => {
      const b = parseNum(inputs.bili);
      const a = parseNum(inputs.alb);
      if (b === null || a === null || b <= 0 || a <= 0) return invalidResult('Saisissez bilirubine (µmol/L) et albumine (g/L) > 0.');
      const albi = Math.log10(b) * 0.66 + a * -0.085;
      const grade = albi <= -2.6 ? 1 : albi <= -1.39 ? 2 : 3;
      const riskLevel: RiskLevel = grade === 3 ? 'high' : grade === 2 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(albi, 2)} (Grade ${grade})`,
        interpretation: grade === 1 ? 'ALBI Grade 1 : Fonction hépatique préservée' : grade === 2 ? 'ALBI Grade 2 : Réserve hépatique modérément altérée' : 'ALBI Grade 3 : Insuffisance hépatique sévère',
        riskLevel,
        clinicalSummaryLine: `Score ALBI : ${roundNum(albi, 2)} (Grade ${grade})`,
      };
    },
  },
  {
    id: 'albumine_corrigee_crp',
    title: 'Albuminémie corrigée selon la CRP',
    shortTitle: 'Albumine / CRP',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Estimation de l’albuminémie nutritionnelle corrigée en présence d’un syndrome inflammatoire (CRP élevée).',
    keywords: ['albumine', 'crp', 'dénutrition', 'inflammation', 'nutrition'],
    fields: [
      { id: 'alb', label: 'Albuminémie mesurée', type: 'number', unit: 'g/L', min: 10, max: 60, step: 0.5, defaultValue: 29 },
      { id: 'crp', label: 'CRP sérique', type: 'number', unit: 'mg/L', min: 0, max: 600, defaultValue: 80 },
    ],
    formulaText: 'Formule indicative usuelle : Albumine corrigée (g/L) ≈ Albumine mesurée + (CRP / 25) [dérivation clinique sur baisse ~4 g/L par 100 mg/L de CRP].',
    thresholdsText: 'Attention : La HAS (2019/2021) rappelle qu’une hypoalbuminémie en présence de CRP > 15 mg/L reflète surtout l’inflammation ; le diagnostic de dénutrition repose sur les critères phénotypiques (perte poids, IMC, sarcopénie) + étiologiques.',
    referenceText: 'HAS Recommandations Diagnostic de la dénutrition (2019 / 2021) ; Eckart A et al. Crit Care 2020.',
    calculate: (inputs) => {
      const alb = parseNum(inputs.alb);
      const crp = parseNum(inputs.crp);
      if (alb === null || crp === null || alb <= 0 || crp < 0) return invalidResult('Saisissez albumine > 0 et CRP ≥ 0.');
      const corr = alb + crp / 25;
      return {
        valid: true,
        primaryValue: `${roundNum(corr, 1)} g/L`,
        interpretation: crp > 15 ? `Syndrome inflammatoire présent (CRP ${crp} mg/L) : albumine corrigée indicative ${roundNum(corr, 1)} g/L.` : 'CRP normale/basse : l’albuminémie mesurée est directement interprétable.',
        riskLevel: corr < 30 ? 'high' : corr < 35 ? 'moderate' : 'low',
        clinicalSummaryLine: `Albumine corrigée (CRP ${crp} mg/L) : ${roundNum(corr, 1)} g/L (mesurée ${alb} g/L)`,
      };
    },
  },
  {
    id: 'alcoolemie_widmark',
    title: 'Alcoolémie théorique (Formule de Widmark)',
    shortTitle: 'Alcoolémie (Widmark)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation du pic d’alcoolémie (g/L) selon la quantité d’alcool pur ingérée, le sexe et le poids.',
    keywords: ['alcoolémie', 'widmark', 'éthanol', 'ivresse', 'toxicologie'],
    fields: [
      { id: 'verres', label: 'Nombre de verres standard (1 verre = 10 g d’éthanol pur)', type: 'number', min: 0.5, max: 40, step: 0.5, defaultValue: 3 },
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 30, max: 200, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'sexe', label: 'Sexe (coefficient r : 0,7 H / 0,6 F)', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (r = 0,70)' }, { value: 'F', label: 'Femme (r = 0,60)' }], patientPrefillKey: 'sexe' },
      { id: 'heures', label: 'Temps écoulé depuis le début de consommation (élimination ~0,15 g/L/h)', type: 'number', unit: 'heures', min: 0, max: 24, step: 0.5, defaultValue: 1 },
    ],
    formulaText: 'Pic théorique (g/L) = Masse alcool (g) / (Poids × r) | Alcoolémie à t = max(0, Pic − 0,15 × heures).',
    thresholdsText: 'Seuil légal conduite France : 0,5 g/L (0,2 g/L jeune conducteur) | Toxicité sévère / coma éthylique : > 2,5–3 g/L.',
    referenceText: 'Widmark EMP. Die theoretischen Grundlagen und die praktische Verwendbarkeit der gerichtlich-medizinischen Alkoholbestimmung. 1932.',
    calculate: (inputs) => {
      const v = parseNum(inputs.verres);
      const p = parseNum(inputs.poids);
      const h = parseNum(inputs.heures) ?? 0;
      if (v === null || p === null || p <= 0) return invalidResult('Saisissez nombre de verres et poids > 0.');
      const r = inputs.sexe === 'F' ? 0.6 : 0.7;
      const peak = (v * 10) / (p * r);
      const current = Math.max(0, peak - 0.15 * Math.max(0, h));
      return {
        valid: true,
        primaryValue: `${roundNum(current, 2)} g/L`,
        interpretation: `Pic théorique ≈ ${roundNum(peak, 2)} g/L ; taux estimé à H+${h} ≈ ${roundNum(current, 2)} g/L (${roundNum(current / 2, 2)} mg/L air expiré).`,
        riskLevel: current >= 2 ? 'high' : current >= 0.5 ? 'moderate' : 'low',
        metrics: [{ label: 'Pic maximal théorique', value: `${roundNum(peak, 2)} g/L` }],
        clinicalSummaryLine: `Alcoolémie Widmark : ${roundNum(current, 2)} g/L (pic ${roundNum(peak, 2)} g/L)`,
      };
    },
  },
  {
    id: 'ald_30',
    title: 'ALD 30 — Liste des Affections de Longue Durée [France]',
    shortTitle: 'ALD 30 [France]',
    category: 'hemato_infectio_rhumato_divers',
    type: 'reference',
    description: 'Liste officielle des 30 affections ouvrant droit à la prise en charge à 100 % (Assurance Maladie).',
    keywords: ['ald', 'ald 30', '100%', 'sécurité sociale', 'assurance maladie', 'france'],
    fields: [
      {
        id: 'ald_item',
        label: 'Rechercher / Sélectionner une ALD 30',
        type: 'select',
        defaultValue: '8',
        options: [
          { value: '1', label: 'ALD 1 — Accident vasculaire cérébral invalidant' },
          { value: '2', label: 'ALD 2 — Insuffisances médullaires et autres cytopénies chroniques' },
          { value: '3', label: 'ALD 3 — Artériopathies chroniques avec manifestations ischémiques' },
          { value: '4', label: 'ALD 4 — Bilharziose compliquée' },
          { value: '5', label: 'ALD 5 — Insuffisance cardiaque grave, troubles du rythme, cardiopathies valvulaires/congénitales' },
          { value: '6', label: 'ALD 6 — Maladies chroniques actives du foie et cirrhoses' },
          { value: '7', label: 'ALD 7 — Déficit immunitaire primitif grave / Infection par le VIH' },
          { value: '8', label: 'ALD 8 — Diabète de type 1 et diabète de type 2' },
          { value: '9', label: 'ALD 9 — Formes graves des affections neurologiques et musculaires (épilepsie grave...)' },
          { value: '10', label: 'ALD 10 — Hémoglobinopathies, hémolyses, chroniques constitutionnelles et acquises sévères' },
          { value: '11', label: 'ALD 11 — Hémophilies et affections constitutionnelles de l’hémostase graves' },
          { value: '12', label: 'ALD 12 — HTA sévère (supprimée du décret en 2011 — hors ALD 31/32)' },
          { value: '13', label: 'ALD 13 — Maladie coronaire' },
          { value: '14', label: 'ALD 14 — Insuffisance respiratoire chronique grave' },
          { value: '15', label: 'ALD 15 — Maladie d’Alzheimer et autres démences' },
          { value: '16', label: 'ALD 16 — Maladie de Parkinson' },
          { value: '17', label: 'ALD 17 — Maladies métaboliques héréditaires nécessitant un traitement prolongé spécialisé' },
          { value: '18', label: 'ALD 18 — Mucoviscidose' },
          { value: '19', label: 'ALD 19 — Néphropathie chronique grave et syndrome néphrotique primitif' },
          { value: '20', label: 'ALD 20 — Paraplégie' },
          { value: '21', label: 'ALD 21 — Vascularites, lupus érythémateux systémique, sclérodermie systémique' },
          { value: '22', label: 'ALD 22 — Polyarthrite rhumatoïde évolutive' },
          { value: '23', label: 'ALD 23 — Affections psychiatriques de longue durée' },
          { value: '24', label: 'ALD 24 — Rectocolite hémorragique et maladie de Crohn évolutives' },
          { value: '25', label: 'ALD 25 — Sclérose en plaques' },
          { value: '26', label: 'ALD 26 — Scoliose idiopathique structurale évolutive' },
          { value: '27', label: 'ALD 27 — Spondylarthrite grave' },
          { value: '28', label: 'ALD 28 — Suites de transplantation d’organe' },
          { value: '29', label: 'ALD 29 — Tuberculose active, lèpre' },
          { value: '30', label: 'ALD 30 — Tumeur maligne, affection maligne du tissu lymphatique ou hématopoïétique' },
        ],
      },
    ],
    formulaText: 'Article D.160-4 du Code de la Sécurité Sociale (France) — Exonération du ticket modérateur pour les soins en rapport avec l’affection.',
    thresholdsText: 'Hors liste : ALD 31 (affection grave hors liste) et ALD 32 (polypathologie invalidante).',
    referenceText: 'Assurance Maladie (Ameli) / HAS — Guide ALD 30.',
    calculate: (inputs) => {
      const n = String(inputs.ald_item || '8');
      return {
        valid: true,
        primaryValue: `ALD n° ${n}`,
        interpretation: n === '12' ? 'Attention : l’HTA sévère (ALD 12) a été retirée de la liste des ALD 30 par décret du 24 juin 2011.' : `Affection inscrite sur la liste ALD 30 ouvrant droit au protocole de soins à 100 % (médecin traitant).`,
        riskLevel: 'info',
        clinicalSummaryLine: `Protocole ALD 30 : ALD n° ${n}`,
      };
    },
  },
  {
    id: 'aldrete',
    title: 'Score d’Aldrete modifié (Sortie SSPI / Réveil)',
    shortTitle: 'Aldrete',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Évaluation de la récupération post-anesthésique avant sortie de salle de réveil (0 à 10).',
    keywords: ['aldrete', 'sspi', 'réveil', 'anesthésie', 'sortie'],
    fields: [
      { id: 'activite', label: '1. Activité motrice (4 membres = 2, 2 membres = 1, 0 = 0)', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — Bouge 4 membres sur ordre (+2)' }, { value: '1', label: '1 — Bouge 2 membres (+1)' }, { value: '0', label: '0 — Immobile (0)' }] },
      { id: 'resp', label: '2. Respiration', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — Respire profondément et tousse (+2)' }, { value: '1', label: '1 — Dyspnée ou respiration limitée (+1)' }, { value: '0', label: '0 — Apnée (0)' }] },
      { id: 'circ', label: '3. Circulation (PA vs pré-anesthésie)', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — PA ± 20 % de la valeur pré-op (+2)' }, { value: '1', label: '1 — PA ± 20–49 % (+1)' }, { value: '0', label: '0 — PA ± 50 % ou plus (0)' }] },
      { id: 'consc', label: '4. Conscience', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — Complètement éveillé (+2)' }, { value: '1', label: '1 — Réveillable à l’appel (+1)' }, { value: '0', label: '0 — Ne répond pas (0)' }] },
      { id: 'spo2', label: '5. Saturation en O2 (SpO2)', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — SpO2 > 92 % en air ambiant (+2)' }, { value: '1', label: '1 — O2 nécessaire pour SpO2 > 90 % (+1)' }, { value: '0', label: '0 — SpO2 < 90 % même sous O2 (0)' }] },
    ],
    formulaText: 'Somme des 5 critères cotés de 0 à 2 (score 0 à 10).',
    thresholdsText: '≥ 9 / 10 (avec douleur/NVPO contrôlés et absence de saignement) : Patient éligible à la sortie de SSPI vers le service d’hospitalisation.',
    referenceText: 'Aldrete JA. The post-anesthesia recovery score revisited. J Clin Anesth. 1995;7(1):89-91 ; SFAR.',
    calculate: (inputs) => {
      const s = ['activite', 'resp', 'circ', 'consc', 'spo2'].reduce((a, k) => a + Number(inputs[k] ?? 2), 0);
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: s >= 9 ? 'Aldrete ≥ 9 : Critères de sortie de SSPI satisfaits (sous réserve analgésie/hémostase)' : 'Aldrete < 9 : Poursuivre la surveillance en salle de réveil (SSPI)',
        riskLevel: s >= 9 ? 'low' : s >= 7 ? 'moderate' : 'high',
        clinicalSummaryLine: `Score d’Aldrete : ${s}/10`,
      };
    },
  },
  {
    id: 'algoplus',
    title: 'Échelle Algoplus (Douleur aiguë — Personne âgée)',
    shortTitle: 'Algoplus',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Échelle comportementale rapide d’évaluation de la douleur aiguë chez le sujet âgé non communicant (0 à 5).',
    keywords: ['algoplus', 'douleur', 'gériatrie', 'démence', 'non communicant'],
    fields: [
      { id: 'visage', label: '1. Visage (froncement sourcils, grimace, crispation, regard fixe) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'regard', label: '2. Regard (inattentif, fixe, lointain ou suppliant, pleurs, yeux fermés) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'plaintes', label: '3. Plaintes orales (« aïe », « j’ai mal », gémissements, cris) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'corps', label: '4. Corps (retrait ou protection d’une zone, refus de mobilisation, attitudes figées) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'comp', label: '5. Comportements (agitation, agressivité, agrippement) (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par item observé (0 à 5).',
    thresholdsText: '0–1 : Pas de douleur aiguë détectée | ≥ 2 : Douleur aiguë certaine → Instaurer/majorer le traitement antalgique et réévaluer.',
    referenceText: 'Rat P et al. Validation of an acute pain-behavior scale for older persons with inability to communicate verbally: Algoplus. Eur J Pain. 2011;15(2):198.e1-10.',
    calculate: (inputs) => {
      const s = ['visage', 'regard', 'plaintes', 'corps', 'comp'].filter((k) => isChecked(inputs[k])).length;
      return {
        valid: true,
        primaryValue: `${s} / 5`,
        interpretation: s >= 2 ? 'Algoplus ≥ 2 : Douleur aiguë avérée — Traitement antalgique indiqué' : 'Algoplus < 2 : Absence de douleur aiguë comportementale significative',
        riskLevel: s >= 2 ? 'high' : 'low',
        clinicalSummaryLine: `Échelle Algoplus : ${s}/5 (${s >= 2 ? 'Douleur présente' : '< 2'})`,
      };
    },
  },
  {
    id: 'altemeier',
    title: 'Classification d’Altemeier (Contamination chirurgicale)',
    shortTitle: 'Altemeier',
    category: 'hemato_infectio_rhumato_divers',
    type: 'scale',
    description: 'Classification des interventions chirurgicales selon le risque infectieux post-opératoire (Classes I à IV).',
    keywords: ['altemeier', 'chirurgie', 'antibioprophylaxie', 'iso', 'asepsie', 'infection'],
    fields: [
      {
        id: 'classe',
        label: 'Classe de contamination d’Altemeier',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Classe I — Chirurgie propre (pas de traumatisme, pas d’inflammation, pas d’ouverture viscérale)' },
          { value: '2', label: 'Classe II — Chirurgie propre-contaminée (ouverture tractus digestif/respiratoire/urinaire/génital sans fuite majeure)' },
          { value: '3', label: 'Classe III — Chirurgie contaminée (plaie traumatique < 4h, inflammation aiguë non purulente, fuite digestive modérée)' },
          { value: '4', label: 'Classe IV — Chirurgie sale ou infectée (plaie > 4h avec dévitalisation, pus franc, perforation viscérale)' },
        ],
      },
    ],
    formulaText: 'Classes I à IV selon le degré de contamination bactérienne per-opératoire.',
    thresholdsText: 'Classes I–II : Risque ISO ~1–10 % (antibioprophylaxie selon acte SFAR) | Classes III–IV : Risque élevé ~15–40 % (antibiothérapie curative précoce).',
    referenceText: 'Altemeier WA et al. Manual on Control of Infection in Surgical Patients (ACS) ; SFAR Antibioprophylaxie.',
    calculate: (inputs) => {
      const c = Number(inputs.classe ?? 1);
      const texts: Record<number, string> = {
        1: 'Classe I (Propre) — Risque ISO < 2 %',
        2: 'Classe II (Propre-contaminée) — Antibioprophylaxie selon protocole SFAR',
        3: 'Classe III (Contaminée) — Risque infectieux élevé',
        4: 'Classe IV (Sale/Infectée) — Antibiothérapie curative indispensable',
      };
      return {
        valid: true,
        primaryValue: `Altemeier Classe ${c}`,
        interpretation: texts[c],
        riskLevel: c >= 4 ? 'high' : c >= 3 ? 'moderate' : 'low',
        clinicalSummaryLine: `Altemeier : ${texts[c]}`,
      };
    },
  },
  {
    id: 'alvarado',
    title: 'Score d’Alvarado / MANTRELS (Appendicite aiguë)',
    shortTitle: 'Alvarado',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Probabilité diagnostique d’appendicite aiguë devant une douleur de fosse iliaque droite (0 à 10).',
    keywords: ['alvarado', 'mantrels', 'appendicite', 'fid', 'chirurgie digestive', 'douleur abdominale'],
    fields: [
      { id: 'm', label: 'M — Migration de la douleur (péri-ombilicale → FID) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'a', label: 'A — Anorexie ou cétonurie (+1)', type: 'checkbox', defaultValue: false },
      { id: 'n', label: 'N — Nausées ou vomissements (+1)', type: 'checkbox', defaultValue: false },
      { id: 't', label: 'T — Sensibilité / douleur provoquée en FID (+2)', type: 'checkbox', defaultValue: true },
      { id: 'r', label: 'R — Défense / signe de Blumberg (décompression douloureuse) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'temp', label: 'E — Température (> 37,3 °C = +1 pt)', type: 'number', unit: '°C', min: 34, max: 42, step: 0.1, defaultValue: 37.2, patientPrefillKey: 'temp' },
      { id: 'l', label: 'L — Hyperleucocytose > 10 G/L (+2)', type: 'checkbox', defaultValue: false },
      { id: 's', label: 'S — Déviation à gauche / PNN > 75 % (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'M (+1) + A (+1) + N (+1) + T (+2) + R (+1) + E (>37,3°C: +1) + L (+2) + S (+1) = 0 à 10.',
    thresholdsText: '1–4 : Appendicite peu probable | 5–6 : Équivoque (imagerie écho/TDM) | 7–10 : Appendicite très probable → Avis chirurgical & imagerie.',
    referenceText: 'Alvarado A. A practical score for the early diagnosis of acute appendicitis. Ann Emerg Med. 1986;15(5):557-564.',
    calculate: (inputs) => {
      const t = parseNum(inputs.temp);
      const s =
        (isChecked(inputs.m) ? 1 : 0) +
        (isChecked(inputs.a) ? 1 : 0) +
        (isChecked(inputs.n) ? 1 : 0) +
        (isChecked(inputs.t) ? 2 : 0) +
        (isChecked(inputs.r) ? 1 : 0) +
        (t !== null && t > 37.3 ? 1 : 0) +
        (isChecked(inputs.l) ? 2 : 0) +
        (isChecked(inputs.s) ? 1 : 0);
      const riskLevel: RiskLevel = s >= 7 ? 'high' : s >= 5 ? 'moderate' : 'low';
      const interp = s >= 7 ? 'Appendicite très probable (7–10) — Avis chirurgical' : s >= 5 ? 'Doute diagnostique (5–6) — Échographie / TDM abdominale' : 'Appendicite peu probable (< 5)';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score d’Alvarado (MANTRELS) : ${s}/10 (${interp})`,
      };
    },
  },
  {
    id: 'angine_ccs',
    title: 'Angor : Échelle de gradation CCS (Canadian Cardiovascular Society)',
    shortTitle: 'Angor CCS',
    category: 'cardio_vasculaire',
    type: 'scale',
    description: 'Classification fonctionnelle de la sévérité de l’angine de poitrine stable (Classes I à IV).',
    keywords: ['ccs', 'angor', 'angine de poitrine', 'coronaropathie', 'cardiologie'],
    fields: [
      {
        id: 'classe',
        label: 'Classe CCS',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Classe I — Activité physique ordinaire (marche, escaliers) non limitée ; angor uniquement à l’effort intense/prolongé' },
          { value: '2', label: 'Classe II — Limitation discrète (marche > 200 m ou montée > 1 étage à allure normale, ou au froid/après repas)' },
          { value: '3', label: 'Classe III — Limitation marquée : angor dès < 100–200 m en terrain plat ou 1 étage' },
          { value: '4', label: 'Classe IV — Incapacité d’effectuer toute activité sans douleur, ou angor de repos' },
        ],
      },
    ],
    formulaText: 'Échelle fonctionnelle de sévérité en 4 classes (Campeau 1976).',
    thresholdsText: 'Classes I–II : Angor léger/modéré | Classes III–IV : Angor invalidant ou instable (bilan coronarographique rapide).',
    referenceText: 'Campeau L. Grading of angina pectoris. Circulation. 1976;54(3):522-523 ; ESC CCS Guidelines.',
    calculate: (inputs) => {
      const c = Number(inputs.classe ?? 1);
      return {
        valid: true,
        primaryValue: `CCS Classe ${c}`,
        interpretation: c >= 3 ? 'Angor sévère / invalidant (Classe III–IV)' : 'Angor léger à modéré (Classe I–II)',
        riskLevel: c >= 4 ? 'high' : c >= 3 ? 'moderate' : 'low',
        clinicalSummaryLine: `Angor CCS : Classe ${c}/IV`,
      };
    },
  },
  {
    id: 'ann_arbor',
    title: 'Classification d’Ann Arbor (Lymphomes)',
    shortTitle: 'Ann Arbor',
    category: 'hemato_infectio_rhumato_divers',
    type: 'scale',
    description: 'Stadification anatomique des lymphomes hodgkiniens et non hodgkiniens (Stades I à IV + modificateurs A/B).',
    keywords: ['ann arbor', 'lymphome', 'hodgkin', 'hématologie', 'oncologie'],
    fields: [
      {
        id: 'stade',
        label: 'Extension anatomique',
        type: 'radio',
        defaultValue: 'I',
        options: [
          { value: 'I', label: 'Stade I — Atteinte d’une seule aire ganglionnaire (I) ou d’un seul organe extraganglionnaire (IE)' },
          { value: 'II', label: 'Stade II — ≥ 2 aires ganglionnaires du même côté du diaphragme' },
          { value: 'III', label: 'Stade III — Aires ganglionnaires situées de part et d’autre du diaphragme' },
          { value: 'IV', label: 'Stade IV — Atteinte viscérale diffuse ou disséminée (moelle osseuse, foie, poumon multifocal...)' },
        ],
      },
      { id: 'sympt_b', label: 'Symptômes généraux B (fièvre > 38°C, sueurs nocturnes abondantes, amaigrissement > 10 % en 6 mois)', type: 'checkbox', defaultValue: false },
      { id: 'bulky', label: 'Masse tumorale volumineuse (Bulky / X, ≥ 10 cm ou ratio médiastinal > 1/3)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Stade anatomique (I à IV) complété de A (asymptomatique) ou B (symptômes B) et X (masse bulky).',
    thresholdsText: 'Stades I–II : Formes localisées | Stades III–IV : Formes étendues / avancées (adaptées par IPS/IPI et TEP-TDM).',
    referenceText: 'Carbone PP et al. Report of the Committee on Hodgkin’s Disease Staging Classification. Cancer Res. 1971 ; Lugano Classification (Cheson BD et al. J Clin Oncol 2014).',
    calculate: (inputs) => {
      const st = String(inputs.stade || 'I');
      const ab = isChecked(inputs.sympt_b) ? 'B' : 'A';
      const x = isChecked(inputs.bulky) ? ' X' : '';
      const code = `Stade ${st}${ab}${x}`;
      return {
        valid: true,
        primaryValue: code,
        interpretation: st === 'III' || st === 'IV' ? `${code} — Lymphome étendu / avancé` : `${code} — Forme localisée`,
        riskLevel: st === 'IV' || ab === 'B' ? 'high' : st === 'III' ? 'moderate' : 'low',
        clinicalSummaryLine: `Classification Ann Arbor : ${code}`,
      };
    },
  },
  {
    id: 'antidotes',
    title: 'Antidotes des intoxications aiguës (Référentiel)',
    shortTitle: 'Antidotes',
    category: 'urgences_rea',
    type: 'reference',
    description: 'Sélecteur rapide des principaux toxiques et de leur antidote spécifique avec posologie usuelle.',
    keywords: ['antidote', 'intoxication', 'paracétamol', 'nac', 'naloxone', 'flumazénil', 'atropine', 'toxicologie'],
    fields: [
      {
        id: 'toxique',
        label: 'Toxique suspecté ou confirmé',
        type: 'select',
        defaultValue: 'paracetamol',
        options: [
          { value: 'paracetamol', label: 'Paracétamol → N-acétylcystéine (NAC)' },
          { value: 'opioides', label: 'Opioïdes / Morphine → Naloxone' },
          { value: 'bzd', label: 'Benzodiazépines → Flumazénil (Anexate — prudence si épilepsie/tricycliques)' },
          { value: 'avk', label: 'AVK / Surdosage INR → Vitamine K1 ± CCP (Kaskadil/Octaplex)' },
          { value: 'dabigatran', label: 'Dabigatran (Pradaxa) → Idarucizumab (Praxbind)' },
          { value: 'anti_xa', label: 'Rivaroxaban / Apixaban → Andexanet alfa ou CCP' },
          { value: 'betabloquants', label: 'Bêtabloquants → Glucagon IV + catécholamines / insuline euglycémique' },
          { value: 'inhib_calc', label: 'Inhibiteurs calciques → Gluconate/Chlorure de Calcium + Insuline euglycémique' },
          { value: 'organophosphores', label: 'Organophosphorés / Carbamates → Atropine + Pralidoxime' },
          { value: 'co', label: 'Monoxyde de carbone (CO) → Oxygène normobare FiO2 100 % / Caisson hyperbare' },
          { value: 'cyanures', label: 'Cyanures (fumées d’incendie) → Hydroxocobalamine (Cyanokit 5 g IV)' },
          { value: 'methanol', label: 'Méthanol / Éthylène glycol → Fomépizole (ou Éthanol)' },
          { value: 'digoxine', label: 'Digitaliques (Digoxine) → Fragments Fab antidigoxine (Digifab)' },
          { value: 'fer', label: 'Fer → Déféroxamine (Desféral)' },
          { value: 'metformine', label: 'Metformine (acidose lactique) → Épuration extrarénale (hémodialyse)' },
        ],
      },
    ],
    formulaText: 'En intoxication aiguë : le traitement symptomatique (ABCDE) et l’appel au Centre Antipoison (CAPTV) priment avant l’administration ciblée.',
    thresholdsText: 'Vérifier systématiquement les contre-indications (ex: flumazénil contre-indiqué en poly-intoxication avec antidépresseurs tricycliques ou épilepsie).',
    referenceText: 'SRLF / SFMU / Centres Antipoison et de Toxicovigilance (CAPTV) — Référentiel des antidotes.',
    calculate: (inputs) => {
      const map: Record<string, { ant: string; poso: string }> = {
        paracetamol: { ant: 'N-acétylcystéine (NAC)', poso: 'Protocole 21h IV (150 mg/kg en 1h, puis 50 mg/kg/4h, puis 100 mg/kg/16h) selon nomogramme de Rumack-Matthew.' },
        opioides: { ant: 'Naloxone (Narcan)', poso: 'Titration IV 0,04 à 0,4 mg toutes les 2–3 min jusqu’à FR ≥ 12/min (durée d’action courte, surveiller récidive).' },
        bzd: { ant: 'Flumazénil (Anexate)', poso: '0,2 mg IV lent puis 0,1 mg/min (max 1–2 mg). CI absolue si co-ingestion tricycliques / QRS larges / convulsions.' },
        avk: { ant: 'Vitamine K1 + CCP', poso: 'Hémorragie grave : CCP 25 UI/kg + Vitamine K1 10 mg IVL.' },
        dabigatran: { ant: 'Idarucizumab (Praxbind)', poso: '5 g IV (2 flacons de 2,5 g en bolus/perfusion courte).' },
        anti_xa: { ant: 'CCP (ou Andexanet alfa)', poso: 'CCP 25 à 50 UI/kg en urgence si hémorragie grave sous anti-Xa.' },
        betabloquants: { ant: 'Glucagon + Catécholamines', poso: 'Glucagon 5–10 mg IVL puis 1–5 mg/h + insuline haute dose euglycémique si choc réfractaire.' },
        inhib_calc: { ant: 'Calcium IV + Insuline haute dose', poso: 'Chlorure de calcium 10 % 10–20 mL IVL + Insuline 1 UI/kg/h sous G30 %.' },
        organophosphores: { ant: 'Atropine + Pralidoxime', poso: 'Atropine 2 mg IV toutes les 5 min jusqu’à assèchement bronchique + Pralidoxime (Contrathion).' },
        co: { ant: 'Oxygénothérapie haut débit / OHB', poso: 'O2 MHC 15 L/min d’emblée ; discuter OHB si grossesse, perte de connaissance ou signes neuro/cardio.' },
        cyanures: { ant: 'Hydroxocobalamine (Cyanokit)', poso: '5 g IV en 15 min chez l’adulte (70 mg/kg chez l’enfant), renouvelable une fois.' },
        methanol: { ant: 'Fomépizole (Antizol)', poso: 'Dose de charge 15 mg/kg IV puis 10 mg/kg/12h (+ hémodialyse si acidose sévère).' },
        digoxine: { ant: 'Fragments Fab anti-digoxine', poso: 'Neutralisation équimolaire selon posologie ingérée ou digoxinémie.' },
        fer: { ant: 'Déféroxamine (Desféral)', poso: '15 mg/kg/h IVSE si sidérémie > 500 µg/dL ou signes systémiques.' },
        metformine: { ant: 'Hémodialyse en urgence', poso: 'Pas d’antidote spécifique : épuration extrarénale urgente si lactates > 15 mmol/L ou pH < 7,1.' },
      };
      const item = map[String(inputs.toxique || 'paracetamol')] || map.paracetamol;
      return {
        valid: true,
        primaryValue: item.ant,
        interpretation: item.poso,
        riskLevel: 'info',
        clinicalSummaryLine: `Antidote : ${item.ant} (${item.poso})`,
      };
    },
  },
  {
    id: 'anxiete_hamilton',
    title: 'Échelle d’Anxiété de Hamilton (HAM-A)',
    shortTitle: 'Hamilton Anxiété',
    category: 'sedation_neuro_psy',
    type: 'numeric',
    description: 'Évaluation hétéro-cotée de la sévérité de l’anxiété psychique et somatique (14 items, 0 à 56).',
    keywords: ['hamilton', 'ham-a', 'anxiété', 'psychiatrie', 'échelle'],
    fields: [
      { id: 'h1', label: '1. Humeur anxieuse (inquiétude, attente du pire) (0–4)', type: 'number', min: 0, max: 4, defaultValue: 1 },
      { id: 'h2', label: '2. Tension (tension motrice, fatigabilité, tremblements) (0–4)', type: 'number', min: 0, max: 4, defaultValue: 1 },
      { id: 'h3', label: '3. Peurs (noir, foule, solitude...) (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'h4', label: '4. Insomnie (difficultés d’endormissement, réveils) (0–4)', type: 'number', min: 0, max: 4, defaultValue: 1 },
      { id: 'h5', label: '5. Fonctions intellectuelles / concentration / mémoire (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'h6', label: '6. Humeur dépressive (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'h7', label: '7. Symptômes somatiques musculaires (douleurs, crispations) (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'h8', label: '8. Symptômes somatiques sensoriels (acouphènes, vision floue) (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'h9', label: '9. Symptômes cardiovasculaires (tachycardie, palpitations) (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'h10', label: '10. Symptômes respiratoires (oppression, soupirs) (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'h11', label: '11. Symptômes gastro-intestinaux (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'h12', label: '12. Symptômes génito-urinaires (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'h13', label: '13. Symptômes neurovégétatifs (bouche sèche, sueurs, céphalées) (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'h14', label: '14. Comportement lors de l’entretien (agitation, crispation) (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
    ],
    formulaText: 'Somme des 14 items cotés de 0 (absent) à 4 (invalidant) = 0 à 56 (Anxiété psychique : items 1–6 + 14 ; Somatique : items 7–13).',
    thresholdsText: '< 17 : Anxiété légère | 18–24 : Anxiété légère à modérée | 25–30 : Modérée à sévère | > 30 : Anxiété sévère.',
    referenceText: 'Hamilton M. The assessment of anxiety states by rating. Br J Med Psychol. 1959;32(1):50-55.',
    calculate: (inputs) => {
      let tot = 0;
      for (let i = 1; i <= 14; i++) {
        const v = parseNum(inputs[`h${i}`]) ?? 0;
        if (v < 0 || v > 4) return invalidResult('Chaque item doit être coté entre 0 et 4.');
        tot += v;
      }
      const riskLevel: RiskLevel = tot >= 25 ? 'high' : tot >= 18 ? 'moderate' : 'low';
      const interp = tot > 30 ? 'Anxiété très sévère' : tot >= 25 ? 'Anxiété modérée à sévère' : tot >= 18 ? 'Anxiété légère à modérée' : 'Anxiété absente ou légère (< 18)';
      return {
        valid: true,
        primaryValue: `${tot} / 56`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `HAM-A (Anxiété de Hamilton) : ${tot}/56 (${interp})`,
      };
    },
  },
  {
    id: 'apache_ii',
    title: 'Score APACHE II (Gravité en réanimation)',
    shortTitle: 'APACHE II',
    category: 'urgences_rea',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Acute Physiology And Chronic Health Evaluation II : score pronostique à l’admission en réanimation (0 à 71).',
    keywords: ['apache', 'apache ii', 'réanimation', 'mortalité', 'soins intensifs'],
    fields: [
      { id: 'age', label: 'Âge (<45: 0, 45–54: +2, 55–64: +3, 65–74: +5, ≥75: +6)', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 60, patientPrefillKey: 'age' },
      { id: 'temp', label: 'Température rectale/centrale', type: 'number', unit: '°C', min: 25, max: 44, step: 0.1, defaultValue: 37.5, patientPrefillKey: 'temp' },
      { id: 'pam', label: 'PAM (mmHg)', type: 'number', unit: 'mmHg', min: 20, max: 220, defaultValue: 85 },
      { id: 'fc', label: 'Fréquence cardiaque', type: 'number', unit: 'bpm', min: 20, max: 240, defaultValue: 95, patientPrefillKey: 'fc' },
      { id: 'fr', label: 'Fréquence respiratoire', type: 'number', unit: 'cpm', min: 4, max: 80, defaultValue: 20, patientPrefillKey: 'fr' },
      { id: 'gcs', label: 'Score de Glasgow (points ajoutés = 15 − GCS)', type: 'number', min: 3, max: 15, defaultValue: 15 },
      { id: 'bio_pts', label: 'Sous-score biologique (Oxygénation, pH, Na+, K+, Créatinine x2 si IRA, Hte, GB) (0 à 28)', type: 'number', unit: 'pts', min: 0, max: 28, defaultValue: 4 },
      { id: 'chronique', label: 'Insuffisance d’organe chronique sévère ou immunodépression', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucune (0 pt)' }, { value: '2', label: 'Post-chirurgie programmée (+2 pts)' }, { value: '5', label: 'Patient médical ou post-chirurgie urgente (+5 pts)' }] },
    ],
    formulaText: 'APACHE II = Points physiologiques aigus (APS : T°, PAM, FC, FR, Oxygénation, pH, Na, K, Créatinine, Hte, GB, 15−GCS) + Points Âge (0–6) + Points Chroniques (0, 2, 5).',
    thresholdsText: 'Mortalité hospitalière indicative : 0–9 (< 10 %) | 10–19 (~15–25 %) | 20–29 (~40–55 %) | ≥ 30 (> 70–85 %).',
    referenceText: 'Knaus WA et al. APACHE II: a severity of disease classification system. Crit Care Med. 1985;13(10):818-829.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 55;
      const t = parseNum(inputs.temp) ?? 37;
      const pam = parseNum(inputs.pam) ?? 85;
      const fc = parseNum(inputs.fc) ?? 80;
      const fr = parseNum(inputs.fr) ?? 18;
      const gcs = parseNum(inputs.gcs) ?? 15;
      const bio = parseNum(inputs.bio_pts) ?? 0;
      const pAge = age >= 75 ? 6 : age >= 65 ? 5 : age >= 55 ? 3 : age >= 45 ? 2 : 0;
      const pT = t >= 41 || t < 30 ? 4 : t >= 39 || t < 32 ? 3 : t < 34 ? 2 : t >= 38.5 || t < 36 ? 1 : 0;
      const pPam = pam >= 160 || pam < 50 ? 4 : pam >= 130 ? 3 : pam >= 110 || pam < 70 ? 2 : 0;
      const pFc = fc >= 180 || fc < 40 ? 4 : fc >= 140 || fc < 55 ? 3 : fc >= 110 || fc < 70 ? 2 : 0;
      const pFr = fr >= 50 || fr < 6 ? 4 : fr >= 35 ? 3 : fr < 10 ? 2 : fr >= 25 || fr < 12 ? 1 : 0;
      const pGcs = Math.max(0, 15 - Math.min(15, Math.max(3, gcs)));
      const tot = pAge + pT + pPam + pFc + pFr + pGcs + bio + Number(inputs.chronique ?? 0);
      const riskLevel: RiskLevel = tot >= 25 ? 'high' : tot >= 15 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${tot} / 71`,
        interpretation: tot >= 25 ? 'Gravité sévère (mortalité prédite élevée ≥ 50 %)' : tot >= 15 ? 'Gravité intermédiaire à sévère' : 'Gravité modérée à faible',
        riskLevel,
        clinicalSummaryLine: `APACHE II : ${tot}/71`,
      };
    },
  },
  {
    id: 'apfel',
    title: 'Score d’Apfel (Risque NVPO post-opératoire)',
    shortTitle: 'Apfel (NVPO)',
    category: 'urgences_rea',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Prédiction des nausées et vomissements post-opératoires chez l’adulte (0 à 4).',
    keywords: ['apfel', 'nvpo', 'nausées', 'vomissements', 'anesthésie', 'prophylaxie'],
    fields: [
      { id: 'sexe', label: 'Sexe féminin (+1 pt)', type: 'radio', defaultValue: 'F', options: [{ value: 'F', label: 'Femme (+1)' }, { value: 'M', label: 'Homme (0)' }], patientPrefillKey: 'sexe' },
      { id: 'non_fumeur', label: 'Non-fumeur (+1 pt)', type: 'checkbox', defaultValue: true },
      { id: 'atcd', label: 'Antécédent de NVPO ou de mal des transports (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'opioides', label: 'Utilisation prévue d’opioïdes en post-opératoire (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par facteur : Sexe féminin + Non-fumeur + ATCD NVPO/mal des transports + Opioïdes post-opératoires (0 à 4).',
    thresholdsText: 'Risque NVPO : 0 (10 %), 1 (21 %), 2 (39 % — bithérapie préventive), 3 (61 % — 2–3 antiémétiques), 4 (79 % — prophylaxie multimodale maximale).',
    referenceText: 'Apfel CC et al. A simplified risk score for predicting postoperative nausea and vomiting. Anesthesiology. 1999;91(3):693-700 ; SFAR.',
    calculate: (inputs) => {
      const s = (inputs.sexe === 'F' ? 1 : 0) + (isChecked(inputs.non_fumeur) ? 1 : 0) + (isChecked(inputs.atcd) ? 1 : 0) + (isChecked(inputs.opioides) ? 1 : 0);
      const pct = ['10 %', '21 %', '39 %', '61 %', '79 %'][s];
      return {
        valid: true,
        primaryValue: `${s} / 4 (Risque ${pct})`,
        interpretation: s >= 3 ? 'Risque élevé de NVPO — Prophylaxie multimodale (dexaméthasone + sétron ± dropéridol)' : s === 2 ? 'Risque modéré — Prophylaxie recommandée' : 'Risque faible de NVPO',
        riskLevel: s >= 3 ? 'high' : s === 2 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score d’Apfel (NVPO) : ${s}/4 (risque ${pct})`,
      };
    },
  },
  {
    id: 'apgar',
    title: 'Score d’Apgar (Adaptation néonatale)',
    shortTitle: 'Apgar',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Évaluation de l’adaptation du nouveau-né à la vie extra-utérine à M1, M5 et M10 (0 à 10).',
    keywords: ['apgar', 'nouveau-né', 'naissance', 'néonatologie', 'réanimation néonatale'],
    fields: [
      { id: 'fc', label: 'A — Fréquence cardiaque (Pouls)', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — ≥ 100 bpm (+2)' }, { value: '1', label: '1 — < 100 bpm (+1)' }, { value: '0', label: '0 — Absente (0)' }] },
      { id: 'resp', label: 'B — Respiration (Cri)', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — Régulière, cri vigoureux (+2)' }, { value: '1', label: '1 — Lente, irrégulière, geignement (+1)' }, { value: '0', label: '0 — Absente (0)' }] },
      { id: 'tonus', label: 'C — Tonus musculaire', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — Mouvements actifs, quadriflexion (+2)' }, { value: '1', label: '1 — Légère flexion des extrémités (+1)' }, { value: '0', label: '0 — Hypotonie globale / flasque (0)' }] },
      { id: 'react', label: 'D — Réactivité à la stimulation', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — Cri, toux, éternuement (+2)' }, { value: '1', label: '1 — Grimace (+1)' }, { value: '0', label: '0 — Aucune réponse (0)' }] },
      { id: 'col', label: 'E — Coloration', type: 'select', defaultValue: '1', options: [{ value: '2', label: '2 — Complètement rose (+2)' }, { value: '1', label: '1 — Corps rose, extrémités bleues (acrocyanose) (+1)' }, { value: '0', label: '0 — Pâle ou cyanosé diffus (0)' }] },
    ],
    formulaText: 'Somme des 5 items cotés 0, 1 ou 2 (0 à 10) évalués à 1 min, 5 min et 10 min de vie.',
    thresholdsText: '7–10 : Normal | 4–6 : Souffrance modérée (désobstruction/ventilation au masque) | 0–3 : État critique / réanimation néonatale immédiate (ILCOR/ERC).',
    referenceText: 'Apgar V. A proposal for a new method of evaluation of the newborn infant. Curr Res Anesth Analg. 1953;32(4):260-267.',
    calculate: (inputs) => {
      const s = ['fc', 'resp', 'tonus', 'react', 'col'].reduce((a, k) => a + Number(inputs[k] ?? 0), 0);
      const riskLevel: RiskLevel = s <= 3 ? 'high' : s <= 6 ? 'moderate' : 'low';
      const interp = s >= 7 ? 'Bonne adaptation à la vie extra-utérine' : s >= 4 ? 'Adaptation modérément altérée — Support ventilatoire / stimulation' : 'Détresse néonatale sévère — Réanimation immédiate';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score d’Apgar : ${s}/10 (${interp})`,
      };
    },
  },
  {
    id: 'apgar_chirurgical',
    title: 'Score Apgar Chirurgical (SAS — Gawande)',
    shortTitle: 'Apgar Chirurgical',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Score per-opératoire simple prédictif des complications majeures et décès à J30 (0 à 10).',
    keywords: ['apgar chirurgical', 'sas', 'gawande', 'chirurgie', 'pertes sanguines'],
    fields: [
      { id: 'pertes', label: '1. Pertes sanguines per-opératoires estimées', type: 'select', defaultValue: '3', options: [{ value: '3', label: '≤ 100 mL (+3)' }, { value: '2', label: '101 à 600 mL (+2)' }, { value: '1', label: '601 à 1000 mL (+1)' }, { value: '0', label: '> 1000 mL (0)' }] },
      { id: 'pam_min', label: '2. PAM la plus basse per-opératoire', type: 'select', defaultValue: '2', options: [{ value: '3', label: '≥ 70 mmHg (+3)' }, { value: '2', label: '55 à 69 mmHg (+2)' }, { value: '1', label: '40 à 54 mmHg (+1)' }, { value: '0', label: '< 40 mmHg (0)' }] },
      { id: 'fc_min', label: '3. FC la plus basse per-opératoire', type: 'select', defaultValue: '3', options: [{ value: '4', label: '≤ 55 bpm (+4)' }, { value: '3', label: '56 à 65 bpm (+3)' }, { value: '2', label: '66 à 75 bpm (+2)' }, { value: '1', label: '76 à 85 bpm (+1)' }, { value: '0', label: '> 85 bpm (0)' }] },
    ],
    formulaText: 'Pertes sanguines (0–3) + PAM minimale (0–3) + FC minimale (0–4) = 0 à 10.',
    thresholdsText: '9–10 : Risque très faible (< 5 %) | 7–8 : Faible | 5–6 : Modéré | 0–4 : Risque élevé de complication majeure/décès (orientation USI/USC).',
    referenceText: 'Gawande AA et al. An Apgar score for surgery. J Am Coll Surg. 2007;204(2):201-208.',
    calculate: (inputs) => {
      const s = Number(inputs.pertes ?? 3) + Number(inputs.pam_min ?? 2) + Number(inputs.fc_min ?? 3);
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: s <= 4 ? 'Risque élevé de complications post-opératoires majeures — Surveillance en soins continus/réa' : s <= 6 ? 'Risque modéré' : 'Bon pronostic post-opératoire immédiat',
        riskLevel: s <= 4 ? 'high' : s <= 6 ? 'moderate' : 'low',
        clinicalSummaryLine: `Apgar chirurgical (SAS) : ${s}/10`,
      };
    },
  },
  {
    id: 'apri',
    title: 'Score APRI (Fibrose hépatique non invasive)',
    shortTitle: 'APRI',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'AST to Platelet Ratio Index : estimation non invasive de la fibrose significative et de la cirrhose.',
    keywords: ['apri', 'fibrose hépatique', 'cirrhose', 'asat', 'plaquettes', 'hépatite'],
    fields: [
      { id: 'asat', label: 'ASAT (TGO)', type: 'number', unit: 'UI/L', min: 1, max: 5000, defaultValue: 65 },
      { id: 'asat_lsn', label: 'Limite supérieure normale (LSN) des ASAT du labo', type: 'number', unit: 'UI/L', min: 10, max: 100, defaultValue: 40 },
      { id: 'plaquettes', label: 'Plaquettes', type: 'number', unit: 'G/L (×10⁹/L)', min: 5, max: 1200, defaultValue: 130 },
    ],
    formulaText: 'APRI = ((ASAT / LSN_ASAT) / Plaquettes [G/L]) × 100.',
    thresholdsText: '< 0,5 : Fibrose significative peu probable | 0,5–1,5 : Zone indéterminée | > 1,5 : Fibrose significative probable | > 2,0 : Cirrhose probable (seuils OMS/EASL).',
    referenceText: 'Wai CT et al. A simple noninvasive index can predict both significant fibrosis and cirrhosis in patients with chronic hepatitis C. Hepatology. 2003;38(2):518-526.',
    calculate: (inputs) => {
      const a = parseNum(inputs.asat);
      const l = parseNum(inputs.asat_lsn);
      const p = parseNum(inputs.plaquettes);
      if (a === null || l === null || p === null || l <= 0 || p <= 0) return invalidResult('Valeurs > 0 requises.');
      const apri = ((a / l) / p) * 100;
      const riskLevel: RiskLevel = apri >= 1.5 ? 'high' : apri >= 0.5 ? 'moderate' : 'low';
      const interp = apri >= 2 ? 'Cirrhose probable (APRI ≥ 2,0)' : apri >= 1.5 ? 'Fibrose hépatique significative probable (≥ 1,5)' : apri >= 0.5 ? 'Zone grise (élastométrie / FIB-4 recommandé)' : 'Absence de fibrose significative (< 0,5)';
      return {
        valid: true,
        primaryValue: roundNum(apri, 2),
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score APRI : ${roundNum(apri, 2)} (${interp})`,
      };
    },
  },
  {
    id: 'aquitain_tvp',
    title: 'Score Aquitain (Probabilité clinique de TVP)',
    shortTitle: 'Score Aquitain',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Score français de prédiction clinique de thrombose veineuse profonde des membres inférieurs (Constans et al.).',
    keywords: ['aquitain', 'tvp', 'phlébite', 'constans', 'mollet', 'vasculaire'],
    fields: [
      { id: 'immo', label: 'Alitement / immobilisation > 3 jours ou paralysie (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'douleur_trajet', label: 'Douleur provoquée le long d’un trajet veineux profond (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'oedeme', label: 'Œdème de tout le membre ou asymétrie mollet > 2 cm (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'cancer', label: 'Cancer évolutif (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'alt', label: 'Autre diagnostic moins probable (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par critère présent (0 à 5).',
    thresholdsText: '0–1 : Probabilité faible | 2 : Probabilité intermédiaire | ≥ 3 : Probabilité forte → Écho-Doppler veineux.',
    referenceText: 'Constans J et al. A clinical prediction score for deep vein thrombosis in hospitalized patients / SFMV.',
    calculate: (inputs) => {
      const s = ['immo', 'douleur_trajet', 'oedeme', 'cancer', 'alt'].filter((k) => isChecked(inputs[k])).length;
      return {
        valid: true,
        primaryValue: `${s} / 5`,
        interpretation: s >= 3 ? 'Probabilité forte de TVP — Écho-Doppler veineux' : s === 2 ? 'Probabilité intermédiaire — D-dimères / Doppler' : 'Probabilité faible de TVP',
        riskLevel: s >= 3 ? 'high' : s === 2 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score Aquitain (TVP) : ${s}/5`,
      };
    },
  },
  {
    id: 'ariscat',
    title: 'Score ARISCAT (Complication respiratoire post-opératoire)',
    shortTitle: 'ARISCAT',
    category: 'pneumo_sommeil',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Prédiction du risque de complications pulmonaires post-opératoires (CPP).',
    keywords: ['ariscat', 'complication respiratoire', 'post-opératoire', 'anesthésie', 'spo2'],
    fields: [
      { id: 'age', label: 'Âge (≤50: 0, 51–80: +3, >80: +16)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'spo2', label: 'SpO2 pré-opératoire en air ambiant (≥96%: 0, 91–95%: +8, ≤90%: +24)', type: 'number', unit: '%', min: 50, max: 100, defaultValue: 97, patientPrefillKey: 'spo2' },
      { id: 'inf_resp', label: 'Infection respiratoire dans le dernier mois (+17 pts)', type: 'checkbox', defaultValue: false },
      { id: 'anemie', label: 'Anémie pré-opératoire (Hb ≤ 10 g/dL) (+11 pts)', type: 'checkbox', defaultValue: false },
      { id: 'site', label: 'Site d’incision chirurgicale', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Périphérique (0)' }, { value: '15', label: 'Abdominale sus-mésocolique (+15)' }, { value: '24', label: 'Intrathoracique (+24)' }] },
      { id: 'duree', label: 'Durée prévue de l’intervention', type: 'select', defaultValue: '0', options: [{ value: '0', label: '≤ 2 heures (0)' }, { value: '16', label: '2 à 3 heures (+16)' }, { value: '23', label: '> 3 heures (+23)' }] },
      { id: 'urgence', label: 'Chirurgie en urgence (+8 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme pondérée Âge + SpO2 + Infection récente + Anémie + Incision + Durée + Urgence (0 à 123).',
    thresholdsText: '< 26 : Risque faible (1,6 %) | 26–44 : Risque intermédiaire (13,3 %) | ≥ 45 : Risque élevé (42,1 %) — Kinésithérapie, VNI/OHD préventive, ventilation protectrice.',
    referenceText: 'Canet J et al. Prediction of postoperative pulmonary complications in a population-based surgical cohort (ARISCAT). Anesthesiology. 2010;113(6):1338-1350.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 50;
      const spo2 = parseNum(inputs.spo2) ?? 98;
      const pAge = age > 80 ? 16 : age >= 51 ? 3 : 0;
      const pSpo2 = spo2 <= 90 ? 24 : spo2 <= 95 ? 8 : 0;
      const s =
        pAge +
        pSpo2 +
        (isChecked(inputs.inf_resp) ? 17 : 0) +
        (isChecked(inputs.anemie) ? 11 : 0) +
        Number(inputs.site ?? 0) +
        Number(inputs.duree ?? 0) +
        (isChecked(inputs.urgence) ? 8 : 0);
      const riskLevel: RiskLevel = s >= 45 ? 'high' : s >= 26 ? 'moderate' : 'low';
      const interp = s >= 45 ? 'Risque ÉLEVÉ (≥ 45, ~42 % de CPP) — Préhabilitation et stratégie ventilatoire protectrice' : s >= 26 ? 'Risque INTERMÉDIAIRE (26–44, ~13 % de CPP)' : 'Risque FAIBLE (< 26, ~1,6 % de CPP)';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score ARISCAT : ${s} pts (${interp})`,
      };
    },
  },
  {
    id: 'asa',
    title: 'Classification A.S.A. (État physique pré-anesthésique)',
    shortTitle: 'Score ASA',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Classification de l’état de santé global avant anesthésie (ASA I à VI, + suffixe U si urgence).',
    keywords: ['asa', 'anesthésie', 'pré-opératoire', 'consultation anesthésie'],
    fields: [
      {
        id: 'asa',
        label: 'Classe ASA',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'ASA I — Patient sain, sans pathologie organique ni métabolique' },
          { value: '2', label: 'ASA II — Affection systémique modérée sans limitation fonctionnelle (HTA équilibrée, diabète non compliqué, tabac, grossesse)' },
          { value: '3', label: 'ASA III — Affection systémique sévère limitant l’activité sans incapacité (angor, BPCO, IRC dialysée, obésité morbide)' },
          { value: '4', label: 'ASA IV — Affection systémique sévère mettant en jeu le pronostic vital en permanence (IC décompensée, choc, SCA récent)' },
          { value: '5', label: 'ASA V — Patient moribond dont la survie est improbable sans l’intervention (rupture anévrisme aorte...)' },
          { value: '6', label: 'ASA VI — Patient en état de mort encéphalique en vue de prélèvement d’organes' },
        ],
      },
      { id: 'urgence', label: 'Intervention réalisée en urgence (ajoute le suffixe « U » / « E »)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Échelle ordinale I à VI (+ U/E en cas d’urgence vitale ou chirurgicale).',
    thresholdsText: 'ASA I–II : Risque anesthésique faible | ASA III : Risque intermédiaire/élevé | ASA IV–V : Haut risque péri-opératoire.',
    referenceText: 'American Society of Anesthesiologists (ASA) Physical Status Classification System (2020) ; SFAR.',
    calculate: (inputs) => {
      const c = Number(inputs.asa ?? 1);
      const u = isChecked(inputs.urgence) ? 'U' : '';
      return {
        valid: true,
        primaryValue: `ASA ${c}${u}`,
        interpretation: c >= 4 ? 'Risque péri-opératoire majeur (ASA IV–VI)' : c === 3 ? 'Terrain fragile avec limitation fonctionnelle (ASA III)' : 'Terrain sain ou pathologie modérée équilibrée (ASA I–II)',
        riskLevel: c >= 4 ? 'high' : c === 3 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score ASA : ASA ${c}${u}`,
      };
    },
  },
  {
    id: 'asdas',
    title: 'Score ASDAS-CRP / ASDAS-VS (Spondylarthrite ankylosante)',
    shortTitle: 'ASDAS',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Ankylosing Spondylitis Disease Activity Score intégrant clinique et syndrome inflammatoire.',
    keywords: ['asdas', 'spondylarthrite', 'spa', 'crp', 'vs', 'rhumatologie'],
    variants: [
      { value: 'crp', label: 'ASDAS-CRP (recommandé en 1re intention)' },
      { value: 'vs', label: 'ASDAS-VS' },
    ],
    fields: [
      { id: 'rachis', label: 'Douleur rachidienne (EVA 0–10)', type: 'number', min: 0, max: 10, step: 0.1, defaultValue: 4 },
      { id: 'raideur', label: 'Durée raideur matinale (0–10)', type: 'number', min: 0, max: 10, step: 0.1, defaultValue: 4 },
      { id: 'globale', label: 'Évaluation globale patient (0–10)', type: 'number', min: 0, max: 10, step: 0.1, defaultValue: 4 },
      { id: 'periph', label: 'Douleur/gonflement articulations périphériques (0–10)', type: 'number', min: 0, max: 10, step: 0.1, defaultValue: 2 },
      { id: 'bio', label: 'CRP (en mg/L) ou VS (en mm/h)', type: 'number', min: 0, max: 400, step: 0.5, defaultValue: 12 },
    ],
    formulaText: 'ASDAS-CRP = 0,121×Rachis + 0,058×Raideur + 0,110×Globale + 0,073×Périph + 0,579×ln(CRP+1).',
    thresholdsText: '< 1,3 : Maladie inactive | 1,3 à < 2,1 : Activité modérée | 2,1 à 3,5 : Forte activité | > 3,5 : Très forte activité.',
    referenceText: 'Lukas C et al. Development of an ASAS-endorsed disease activity score (ASDAS) in patients with ankylosing spondylitis. Ann Rheum Dis. 2009;68(1):18-24.',
    calculate: (inputs, variant = 'crp') => {
      const r = parseNum(inputs.rachis);
      const ra = parseNum(inputs.raideur);
      const g = parseNum(inputs.globale);
      const p = parseNum(inputs.periph);
      const b = parseNum(inputs.bio);
      if (r === null || ra === null || g === null || p === null || b === null) return invalidResult('Renseignez les 5 champs.');
      const val =
        variant === 'vs'
          ? 0.079 * r + 0.069 * ra + 0.113 * g + 0.086 * p + 0.293 * Math.sqrt(Math.max(0, b))
          : 0.121 * r + 0.058 * ra + 0.11 * g + 0.073 * p + 0.579 * Math.log(Math.max(2, b) + 1);
      const riskLevel: RiskLevel = val >= 2.1 ? 'high' : val >= 1.3 ? 'moderate' : 'low';
      const interp = val > 3.5 ? 'Très forte activité (> 3,5)' : val >= 2.1 ? 'Forte activité (≥ 2,1 — discuter biothérapie)' : val >= 1.3 ? 'Activité modérée' : 'Maladie inactive (< 1,3)';
      return {
        valid: true,
        primaryValue: roundNum(val, 2),
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `ASDAS-${variant === 'vs' ? 'VS' : 'CRP'} : ${roundNum(val, 2)} (${interp})`,
      };
    },
  },
  {
    id: 'asthma_control_test',
    title: 'Asthma Control Test (ACT — ≥ 12 ans)',
    shortTitle: 'ACT (Asthme)',
    category: 'pneumo_sommeil',
    type: 'criteria',
    description: 'Auto-évaluation du contrôle de l’asthme sur les 4 dernières semaines (5 à 25).',
    keywords: ['act', 'asthme', 'contrôle asthme', 'pneumologie', 'dyspnée'],
    fields: [
      { id: 'q1', label: '1. Limitation des activités quotidiennes à cause de l’asthme (1 = tout le temps ... 5 = jamais)', type: 'select', defaultValue: '4', options: [{ value: '1', label: '1 — Tout le temps' }, { value: '2', label: '2 — La plupart du temps' }, { value: '3', label: '3 — Parfois' }, { value: '4', label: '4 — Rarement' }, { value: '5', label: '5 — Jamais' }] },
      { id: 'q2', label: '2. Essoufflement au cours des 4 dernières semaines', type: 'select', defaultValue: '4', options: [{ value: '1', label: '1 — > 1 fois/jour' }, { value: '2', label: '2 — 1 fois/jour' }, { value: '3', label: '3 — 3 à 6 fois/semaine' }, { value: '4', label: '4 — 1 à 2 fois/semaine' }, { value: '5', label: '5 — Jamais' }] },
      { id: 'q3', label: '3. Réveils nocturnes ou précoces liés à l’asthme', type: 'select', defaultValue: '5', options: [{ value: '1', label: '1 — ≥ 4 nuits/semaine' }, { value: '2', label: '2 — 2 à 3 nuits/semaine' }, { value: '3', label: '3 — 1 fois/semaine' }, { value: '4', label: '4 — 1 à 2 fois/mois' }, { value: '5', label: '5 — Jamais' }] },
      { id: 'q4', label: '4. Recours au traitement de secours (bronchodilatateur)', type: 'select', defaultValue: '4', options: [{ value: '1', label: '1 — ≥ 3 fois/jour' }, { value: '2', label: '2 — 1 à 2 fois/jour' }, { value: '3', label: '3 — 2 à 3 fois/semaine' }, { value: '4', label: '4 — ≤ 1 fois/semaine' }, { value: '5', label: '5 — Jamais' }] },
      { id: 'q5', label: '5. Auto-évaluation globale du contrôle de votre asthme', type: 'select', defaultValue: '4', options: [{ value: '1', label: '1 — Pas du tout contrôlé' }, { value: '2', label: '2 — Peu contrôlé' }, { value: '3', label: '3 — Moyennement contrôlé' }, { value: '4', label: '4 — Bien contrôlé' }, { value: '5', label: '5 — Totalement contrôlé' }] },
    ],
    formulaText: 'Somme des 5 questions cotées de 1 à 5 (total 5 à 25).',
    thresholdsText: '25 : Contrôle optimal | 20–24 : Asthme bien contrôlé | ≤ 19 : Asthme NON contrôlé (≤ 15 : très mal contrôlé → majorer palier GINA / vérifier observance).',
    referenceText: 'Nathan RA et al. Development of the asthma control test: a survey for assessing asthma control. J Allergy Clin Immunol. 2004;113(1):59-65 ; GINA 2024.',
    calculate: (inputs) => {
      const s = ['q1', 'q2', 'q3', 'q4', 'q5'].reduce((a, k) => a + Number(inputs[k] ?? 4), 0);
      const riskLevel: RiskLevel = s <= 15 ? 'high' : s <= 19 ? 'moderate' : 'low';
      const interp = s >= 20 ? 'Asthme bien contrôlé (≥ 20)' : s >= 16 ? 'Asthme partiellement/insuffisamment contrôlé (16–19)' : 'Asthme NON contrôlé (≤ 15) — Réévaluation urgente du traitement de fond';
      return {
        valid: true,
        primaryValue: `${s} / 25`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Asthma Control Test (ACT) : ${s}/25 (${interp})`,
      };
    },
  },
  {
    id: 'autonomie_oxygene',
    title: 'Autonomie en Oxygène (Bouteille d’O2)',
    shortTitle: 'Autonomie O2',
    category: 'pneumo_sommeil',
    type: 'numeric',
    description: 'Calcul du temps d’autonomie restant d’une bouteille d’oxygène médicale selon volume, pression et débit.',
    keywords: ['oxygène', 'bouteille o2', 'autonomie', 'transport', 'smur', 'débit'],
    fields: [
      { id: 'vol', label: 'Volume en eau de la bouteille (ex: B2 = 2 L, B5 = 5 L, B15 = 15 L)', type: 'number', unit: 'L', min: 0.5, max: 50, step: 0.5, defaultValue: 5 },
      { id: 'pression', label: 'Pression affichée au manomètre', type: 'number', unit: 'bar', min: 0, max: 300, defaultValue: 180 },
      { id: 'debit', label: 'Débit administré (ou consommation minute respirateur)', type: 'number', unit: 'L/min', min: 0.5, max: 40, step: 0.5, defaultValue: 9 },
      { id: 'securite', label: 'Pression résiduelle de sécurité (bar)', type: 'number', unit: 'bar', min: 0, max: 50, defaultValue: 20 },
    ],
    formulaText: 'Autonomie (minutes) = ((Pression − Sécurité) × Volume bouteille) / Débit (L/min).',
    thresholdsText: 'Toujours garder une marge de sécurité (20–30 bar) pour le transport inter-hospitalier.',
    referenceText: 'Loi de Boyle-Mariotte / Référentiel transport sanitaire SMUR-SAMU.',
    calculate: (inputs) => {
      const vol = parseNum(inputs.vol);
      const p = parseNum(inputs.pression);
      const d = parseNum(inputs.debit);
      const sec = parseNum(inputs.securite) ?? 20;
      if (vol === null || p === null || d === null || vol <= 0 || d <= 0) return invalidResult('Saisissez volume et débit > 0.');
      const usableBar = Math.max(0, p - sec);
      const litO2 = usableBar * vol;
      const mins = Math.floor(litO2 / d);
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return {
        valid: true,
        primaryValue: h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${mins} min`,
        interpretation: `Volume d’O2 utilisable : ${Math.round(litO2)} L (après marge de ${sec} bar).`,
        riskLevel: mins < 20 ? 'high' : mins < 45 ? 'moderate' : 'low',
        metrics: [{ label: 'O2 utilisable', value: `${Math.round(litO2)} L` }],
        clinicalSummaryLine: `Autonomie O2 (B${vol}, ${p} bar, ${d} L/min) : ${h > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${mins} min`}`,
      };
    },
  },

  // =========================================================================
  // B
  // =========================================================================
  {
    id: 'balthazar',
    title: 'Score de Balthazar (CTSI — TDM Pancréatite aiguë)',
    shortTitle: 'Balthazar (CTSI)',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Gravité scanographique de la pancréatite aiguë (Grade A–E + Nécrose pancréatique, 0 à 10).',
    keywords: ['balthazar', 'ctsi', 'pancréatite', 'scanner', 'nécrose', 'tdm'],
    fields: [
      {
        id: 'grade',
        label: '1. Grade morphologique TDM (Grades A à E)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Grade A — Pancréas normal (0 pt)' },
          { value: '1', label: 'Grade B — Élargissement focal ou diffus du pancréas (+1 pt)' },
          { value: '2', label: 'Grade C — Infiltration de la graisse péripancréatique (+2 pts)' },
          { value: '3', label: 'Grade D — Une coulée de nécrose / collection liquide (+3 pts)' },
          { value: '4', label: 'Grade E — ≥ 2 coulées ou présence de gaz pancréatique/rétropéritonéal (+4 pts)' },
        ],
      },
      {
        id: 'necrose',
        label: '2. Pourcentage de nécrose pancréatique',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Aucune nécrose (0 pt)' },
          { value: '2', label: '< 30 % de nécrose (+2 pts)' },
          { value: '4', label: '30 à 50 % de nécrose (+4 pts)' },
          { value: '6', label: '> 50 % de nécrose (+6 pts)' },
        ],
      },
    ],
    formulaText: 'CTSI = Points Grade (0–4) + Points Nécrose (0, 2, 4, 6) = 0 à 10 (TDM idéalement réalisée à 48–72h).',
    thresholdsText: '0–3 : Pancréatite bénigne (~3 % mortalité) | 4–6 : Modérée (~6 % mortalité) | 7–10 : Sévère (~17 % mortalité, > 90 % morbidité).',
    referenceText: 'Balthazar EJ et al. Acute pancreatitis: value of CT in establishing prognosis. Radiology. 1990;174(2):331-336.',
    calculate: (inputs) => {
      const s = Number(inputs.grade ?? 0) + Number(inputs.necrose ?? 0);
      const riskLevel: RiskLevel = s >= 7 ? 'high' : s >= 4 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: s >= 7 ? 'CTSI ≥ 7 : Pancréatite nécrotico-hémorragique SÉVÈRE' : s >= 4 ? 'CTSI 4–6 : Gravité scanographique modérée' : 'CTSI 0–3 : Forme scanographique bénigne',
        riskLevel,
        clinicalSummaryLine: `Score de Balthazar (CTSI) : ${s}/10`,
      };
    },
  },
  {
    id: 'balthazar_modifie',
    title: 'Score de Balthazar modifié (MCTSI — Mortele)',
    shortTitle: 'Balthazar modifié',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Modified CT Severity Index intégrant les complications extrapancréatiques (0 à 10).',
    keywords: ['balthazar modifié', 'mctsi', 'mortele', 'pancréatite', 'tdm'],
    fields: [
      { id: 'inflam', label: '1. Inflammation pancréatique', type: 'select', defaultValue: '2', options: [{ value: '0', label: 'Pancréas normal (0)' }, { value: '2', label: 'Anomalies intrinsèques ± infiltration graisse péripancréatique (+2)' }, { value: '4', label: 'Collection liquidienne pancréatique ou péripancréatique (+4)' }] },
      { id: 'necrose', label: '2. Nécrose pancréatique', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Absente (0)' }, { value: '2', label: '≤ 30 % (+2)' }, { value: '4', label: '> 30 % (+4)' }] },
      { id: 'extra', label: '3. Complications extrapancréatiques (épanchement pleural, ascite, thrombose/pseudo-anévrisme, atteinte digestive) (+2)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Inflammation (0/2/4) + Nécrose (0/2/4) + Complications extrapancréatiques (0/2) = 0 à 10.',
    thresholdsText: '0–2 : Légère | 4–6 : Modérée | 8–10 : Sévère.',
    referenceText: 'Mortele KJ et al. A modified CT severity index for evaluating acute pancreatitis. AJR Am J Roentgenol. 2004;183(5):1261-1265.',
    calculate: (inputs) => {
      const s = Number(inputs.inflam ?? 0) + Number(inputs.necrose ?? 0) + (isChecked(inputs.extra) ? 2 : 0);
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: s >= 8 ? 'MCTSI 8–10 : Pancréatite sévère' : s >= 4 ? 'MCTSI 4–6 : Pancréatite modérée' : 'MCTSI 0–2 : Pancréatite légère',
        riskLevel: s >= 8 ? 'high' : s >= 4 ? 'moderate' : 'low',
        clinicalSummaryLine: `Balthazar modifié (MCTSI) : ${s}/10`,
      };
    },
  },
  {
    id: 'bangui_sida',
    title: 'Définition clinique de Bangui (OMS — SIDA)',
    shortTitle: 'Bangui (SIDA)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Critères cliniques historiques de l’OMS pour le diagnostic de SIDA en l’absence d’accès sérologique immédiat.',
    keywords: ['bangui', 'sida', 'vih', 'oms', 'infectiologie'],
    fields: [
      { id: 'maj1', label: 'Majeur 1 : Amaigrissement > 10 % du poids corporel', type: 'checkbox', defaultValue: false },
      { id: 'maj2', label: 'Majeur 2 : Diarrhée chronique > 1 mois', type: 'checkbox', defaultValue: false },
      { id: 'maj3', label: 'Majeur 3 : Fièvre prolongée > 1 mois (intermittente ou constante)', type: 'checkbox', defaultValue: false },
      { id: 'min_nb', label: 'Nombre de signes mineurs (toux >1 mois, dermatite prurigineuse, zona récidivant, candidose oropharyngée, herpès chronique, lymphadénopathie généralisée)', type: 'number', min: 0, max: 6, defaultValue: 0 },
      { id: 'kaposi_crypto', label: 'Sarcome de Kaposi généralisé OU méningite à cryptocoques (suffit à lui seul)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'SIDA clinique (Bangui) = (≥ 2 signes majeurs ET ≥ 1 signe mineur) OU sarcome de Kaposi généralisé / méningite cryptococcique.',
    thresholdsText: 'En pratique actuelle, confirmer systématiquement par sérologie VIH (test rapide/ELISA + Western Blot) et initier traitement ARV.',
    referenceText: 'WHO Workshop on AIDS in Central Africa, Bangui 1985 (Wkly Epidemiol Rec. 1986;61:69-73).',
    calculate: (inputs) => {
      const maj = ['maj1', 'maj2', 'maj3'].filter((k) => isChecked(inputs[k])).length;
      const min = parseNum(inputs.min_nb) ?? 0;
      const direct = isChecked(inputs.kaposi_crypto);
      const pos = direct || (maj >= 2 && min >= 1);
      return {
        valid: true,
        primaryValue: pos ? 'Critères de Bangui POSITIFS' : 'Critères non atteints',
        interpretation: pos ? 'Définition clinique de Bangui remplie — Confirmer par test VIH et initier bilan infectieux' : 'Critères cliniques insuffisants',
        riskLevel: pos ? 'high' : 'low',
        clinicalSummaryLine: `Critères de Bangui : ${pos ? 'Positifs' : 'Négatifs'} (${maj} maj, ${min} min)`,
      };
    },
  },
  {
    id: 'barthel',
    title: 'Index de Barthel (Autonomie fonctionnelle)',
    shortTitle: 'Barthel',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Mesure de l’indépendance fonctionnelle sur 10 activités quotidiennes (score 0 à 100).',
    keywords: ['barthel', 'autonomie', 'rééducation', 'avc', 'gériatrie', 'dépendance'],
    fields: [
      { id: 'repas', label: '1. Alimentation', type: 'select', defaultValue: '10', options: [{ value: '10', label: '10 — Indépendant' }, { value: '5', label: '5 — Aide partielle' }, { value: '0', label: '0 — Dépendant' }] },
      { id: 'bain', label: '2. Bain / Douche', type: 'select', defaultValue: '5', options: [{ value: '5', label: '5 — Indépendant' }, { value: '0', label: '0 — Dépendant' }] },
      { id: 'soins', label: '3. Soins personnels (visage, cheveux, rasage, dents)', type: 'select', defaultValue: '5', options: [{ value: '5', label: '5 — Indépendant' }, { value: '0', label: '0 — Dépendant' }] },
      { id: 'hab', label: '4. Habillage', type: 'select', defaultValue: '10', options: [{ value: '10', label: '10 — Indépendant' }, { value: '5', label: '5 — Aide partielle' }, { value: '0', label: '0 — Dépendant' }] },
      { id: 'selles', label: '5. Contrôle anal', type: 'select', defaultValue: '10', options: [{ value: '10', label: '10 — Continent' }, { value: '5', label: '5 — Accidents occasionnels' }, { value: '0', label: '0 — Incontinent' }] },
      { id: 'urine', label: '6. Contrôle vésical', type: 'select', defaultValue: '10', options: [{ value: '10', label: '10 — Continent' }, { value: '5', label: '5 — Accidents occasionnels' }, { value: '0', label: '0 — Incontinent/sonde' }] },
      { id: 'wc', label: '7. Utilisation des toilettes', type: 'select', defaultValue: '10', options: [{ value: '10', label: '10 — Indépendant' }, { value: '5', label: '5 — Aide partielle' }, { value: '0', label: '0 — Dépendant' }] },
      { id: 'transf', label: '8. Transferts (lit ↔ fauteuil)', type: 'select', defaultValue: '15', options: [{ value: '15', label: '15 — Indépendant' }, { value: '10', label: '10 — Aide minime' }, { value: '5', label: '5 — Assis seul mais aide majeure' }, { value: '0', label: '0 — Dépendant' }] },
      { id: 'marche', label: '9. Mobilité (marche 50 m)', type: 'select', defaultValue: '15', options: [{ value: '15', label: '15 — Indépendant > 50 m' }, { value: '10', label: '10 — Marche avec aide' }, { value: '5', label: '5 — Fauteuil roulant autonome' }, { value: '0', label: '0 — Immobile' }] },
      { id: 'escaliers', label: '10. Escaliers', type: 'select', defaultValue: '10', options: [{ value: '10', label: '10 — Indépendant' }, { value: '5', label: '5 — Aide/surveillance' }, { value: '0', label: '0 — Incapable' }] },
    ],
    formulaText: 'Somme des 10 items par paliers de 5 points (0 à 100).',
    thresholdsText: '100 : Indépendance totale | 60–95 : Dépendance légère à modérée | 20–55 : Dépendance sévère | < 20 : Dépendance totale.',
    referenceText: 'Mahoney FI, Barthel DW. Functional evaluation: the Barthel Index. Md State Med J. 1965;14:61-65.',
    calculate: (inputs) => {
      const s = ['repas', 'bain', 'soins', 'hab', 'selles', 'urine', 'wc', 'transf', 'marche', 'escaliers'].reduce((a, k) => a + Number(inputs[k] ?? 0), 0);
      const riskLevel: RiskLevel = s < 40 ? 'high' : s < 80 ? 'moderate' : 'low';
      const interp = s === 100 ? 'Autonomie complète (100/100)' : s >= 60 ? 'Dépendance légère à modérée' : s >= 20 ? 'Dépendance sévère' : 'Dépendance totale';
      return {
        valid: true,
        primaryValue: `${s} / 100`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Index de Barthel : ${s}/100 (${interp})`,
      };
    },
  },
  {
    id: 'basdai',
    title: 'Score BASDAI (Activité Spondylarthrite Ankylosante)',
    shortTitle: 'BASDAI',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Bath Ankylosing Spondylitis Disease Activity Index : 6 EVA de 0 à 10.',
    keywords: ['basdai', 'spondylarthrite', 'spa', 'biothérapie', 'rhumatologie'],
    fields: [
      { id: 'q1', label: 'Q1. Fatigue / asthénie générale (0–10)', type: 'number', min: 0, max: 10, step: 0.1, defaultValue: 4 },
      { id: 'q2', label: 'Q2. Douleurs cervicales, dorsales ou lombaires (0–10)', type: 'number', min: 0, max: 10, step: 0.1, defaultValue: 5 },
      { id: 'q3', label: 'Q3. Douleur/gonflement articulations périphériques (0–10)', type: 'number', min: 0, max: 10, step: 0.1, defaultValue: 2 },
      { id: 'q4', label: 'Q4. Douleur aux enthèses / points sensibles à la pression (0–10)', type: 'number', min: 0, max: 10, step: 0.1, defaultValue: 3 },
      { id: 'q5', label: 'Q5. Intensité du dérouillage matinal (0–10)', type: 'number', min: 0, max: 10, step: 0.1, defaultValue: 4 },
      { id: 'q6', label: 'Q6. Durée du dérouillage matinal (0 = 0 min, 5 = 1h, 10 = ≥ 2h)', type: 'number', min: 0, max: 10, step: 0.1, defaultValue: 4 },
    ],
    formulaText: 'BASDAI = (Q1 + Q2 + Q3 + Q4 + (Q5 + Q6) / 2) / 5 (score de 0 à 10).',
    thresholdsText: '< 4 / 10 : Maladie peu active | ≥ 4 / 10 : SpA ACTIVE (critère usuel d’initiation / réévaluation d’anti-TNF ou biothérapie après échec AINS).',
    referenceText: 'Garrett S et al. A new approach to defining disease status in ankylosing spondylitis: the Bath Ankylosing Spondylitis Disease Activity Index. J Rheumatol. 1994;21(12):2286-2291.',
    calculate: (inputs) => {
      const vals = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'].map((k) => parseNum(inputs[k]));
      if (vals.some((v) => v === null || v < 0 || v > 10)) return invalidResult('Saisissez 6 valeurs entre 0 et 10.');
      const [q1, q2, q3, q4, q5, q6] = vals as number[];
      const basdai = (q1 + q2 + q3 + q4 + (q5 + q6) / 2) / 5;
      return {
        valid: true,
        primaryValue: `${roundNum(basdai, 2)} / 10`,
        interpretation: basdai >= 4 ? 'BASDAI ≥ 4 : Spondylarthrite ACTIVE (discuter adaptation / biothérapie selon SFR)' : 'BASDAI < 4 : Maladie faiblement active',
        riskLevel: basdai >= 4 ? 'high' : 'low',
        clinicalSummaryLine: `Score BASDAI : ${roundNum(basdai, 2)}/10`,
      };
    },
  },
  {
    id: 'basfi',
    title: 'Score BASFI (Retentissement fonctionnel SpA)',
    shortTitle: 'BASFI',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Bath Ankylosing Spondylitis Functional Index : moyenne de 10 tâches fonctionnelles (0 à 10).',
    keywords: ['basfi', 'spondylarthrite', 'spa', 'handicap', 'rhumatologie'],
    fields: [
      { id: 'somme_10', label: 'Somme (ou moyenne × 10) des 10 questions EVA 0–10 (chaussettes, ramasser stylo, étagère, se relever chaise/sol, debout 10 min, marches, regarder épaule, efforts physiques, vie quotidienne)', type: 'number', min: 0, max: 100, step: 0.5, defaultValue: 30 },
    ],
    formulaText: 'BASFI = Moyenne arithmétique des 10 items EVA (0 : facile à 10 : impossible) = Somme / 10.',
    thresholdsText: 'Score de 0 à 10 : plus le score est élevé, plus le retentissement fonctionnel est sévère (seuil fréquent ≥ 4).',
    referenceText: 'Calin A et al. A new approach to defining functional ability in ankylosing spondylitis: the development of the Bath Ankylosing Spondylitis Functional Index. J Rheumatol. 1994;21(12):2281-2285.',
    calculate: (inputs) => {
      const s = parseNum(inputs.somme_10);
      if (s === null || s < 0 || s > 100) return invalidResult('Saisissez la somme entre 0 et 100.');
      const basfi = s / 10;
      return {
        valid: true,
        primaryValue: `${roundNum(basfi, 1)} / 10`,
        interpretation: basfi >= 6 ? 'Retentissement fonctionnel sévère' : basfi >= 4 ? 'Retentissement fonctionnel modéré à significatif' : 'Retentissement fonctionnel léger',
        riskLevel: basfi >= 6 ? 'high' : basfi >= 4 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score BASFI : ${roundNum(basfi, 1)}/10`,
      };
    },
  },
  {
    id: 'baumgarten_gruber',
    title: 'Index de Baumgarten & Grüber (Tocolyse / MAP)',
    shortTitle: 'Baumgarten & Grüber',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Évaluation de la sévérité d’une menace d’accouchement prématuré (MAP) et succès de la tocolyse (0 à 10).',
    keywords: ['baumgarten', 'grüber', 'tocolyse', 'map', 'obstétrique', 'contractions'],
    fields: [
      { id: 'cu', label: '1. Contractions utérines', type: 'select', defaultValue: '2', options: [{ value: '0', label: '0 — Absentes (0)' }, { value: '1', label: '1 — Irrégulières (+1)' }, { value: '2', label: '2 — Régulières (+2)' }] },
      { id: 'membranes', label: '2. État des membranes (Poche des eaux)', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Intactes (0)' }, { value: '2', label: '2 — Rupture haute / fissuration (+2)' }, { value: '4', label: '4 — Rupture franche des membranes (+4)' }] },
      { id: 'metrorragie', label: '3. Métrorragies', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Absentes (0)' }, { value: '1', label: '1 — Spotting / minimes (+1)' }, { value: '2', label: '2 — Saignement franc (+2)' }] },
      { id: 'dilat', label: '4. Dilatation cervicale', type: 'select', defaultValue: '1', options: [{ value: '0', label: '0 — Col fermé (0)' }, { value: '1', label: '1 — 1 cm (+1)' }, { value: '2', label: '2 — 2 cm (+2)' }, { value: '3', label: '3 — 3 cm (+3)' }, { value: '4', label: '4 — ≥ 4 cm (+4)' }] },
    ],
    formulaText: 'Contractions (0–2) + Membranes (0/2/4) + Métrorragies (0–2) + Dilatation (0–4). Score maximum usuel ~10–12.',
    thresholdsText: '≤ 3 : Tocolyse souvent efficace (> 80 % de succès) | 4–5 : Efficacité intermédiaire | ≥ 6 : Échec fréquent de tocolyse (maturation pulmonaire urgente).',
    referenceText: 'Baumgarten K, Gruber W. Tocolyseindex. 1974.',
    calculate: (inputs) => {
      const s = Number(inputs.cu ?? 0) + Number(inputs.membranes ?? 0) + Number(inputs.metrorragie ?? 0) + Number(inputs.dilat ?? 0);
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: s >= 6 ? 'MAP sévère (≥ 6) — Tocolyse difficile, préparer corticothérapie & maternité adaptée' : s >= 4 ? 'MAP modérée — Tocolyse & maturation pulmonaire' : 'MAP débutante / pronostic favorable sous tocolyse',
        riskLevel: s >= 6 ? 'high' : s >= 4 ? 'moderate' : 'low',
        clinicalSummaryLine: `Index de tocolyse Baumgarten & Grüber : ${s} pts`,
      };
    },
  },
  {
    id: 'bdi13_beck',
    title: 'Échelle de dépression de Beck abrégée (BDI-13)',
    shortTitle: 'BDI-13 (Beck)',
    category: 'sedation_neuro_psy',
    type: 'numeric',
    description: 'Auto-questionnaire rapide d’évaluation de l’intensité de la symptomatologie dépressive (13 items, 0 à 39).',
    keywords: ['beck', 'bdi', 'bdi-13', 'dépression', 'psychiatrie'],
    fields: [
      { id: 'score_total', label: 'Somme des 13 items (cotés 0 à 3 chacun : tristesse, pessimisme, échec, insatisfaction, culpabilité, dégoût de soi, suicide, retrait social, indécision, image de soi, difficulté au travail, fatigue, anorexie)', type: 'number', min: 0, max: 39, defaultValue: 6 },
      { id: 'item_suicide', label: 'Item g (Idées suicidaires ≥ 1 : « j’ai des idées de me tuer »)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme des 13 items de 0 à 3 (total 0 à 39).',
    thresholdsText: '0–3 : Pas de dépression | 4–7 : Dépression légère | 8–15 : Dépression modérée | ≥ 16 : Dépression sévère. Toute cotation positive à l’item suicide impose une évaluation urgente.',
    referenceText: 'Beck AT, Beamesderfer A. Assessment of depression: the depression inventory. Mod Probl Pharmacopsychiatry. 1974;7:151-169.',
    calculate: (inputs) => {
      const s = parseNum(inputs.score_total);
      if (s === null || s < 0 || s > 39) return invalidResult('Saisissez un score total BDI-13 entre 0 et 39.');
      const suic = isChecked(inputs.item_suicide);
      const riskLevel: RiskLevel = suic || s >= 16 ? 'high' : s >= 8 ? 'moderate' : 'low';
      const interp = s >= 16 ? 'Dépression SÉVÈRE (≥ 16)' : s >= 8 ? 'Dépression MODÉRÉE (8–15)' : s >= 4 ? 'Dépression LÉGÈRE (4–7)' : 'Absence de syndrome dépressif (< 4)';
      return {
        valid: true,
        primaryValue: `${s} / 39`,
        interpretation: `${interp}${suic ? ' — ALERTE : Idéation suicidaire signalée !' : ''}`,
        riskLevel,
        clinicalSummaryLine: `BDI-13 (Beck) : ${s}/39 (${interp})${suic ? ' [Idées suicidaires]' : ''}`,
      };
    },
  },
  {
    id: 'bisap',
    title: 'Score BISAP (Pronostic Pancréatite aiguë)',
    shortTitle: 'BISAP',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Bedside Index for Severity in Acute Pancreatitis à l’admission (< 24h, 0 à 5).',
    keywords: ['bisap', 'pancréatite aiguë', 'urée', 'sris', 'épanchement pleural'],
    fields: [
      { id: 'bun', label: 'B — Urée sanguine > 8,9 mmol/L (> 25 mg/dL BUN) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'imp', label: 'I — Altération conscience (Glasgow < 15) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'sirs', label: 'S — Syndrome de réponse inflammatoire systémique (SRIS ≥ 2) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'A — Âge (> 60 ans = +1)', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'pleural', label: 'P — Épanchement pleural à l’imagerie (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par critère dans les 24 premières heures : BUN/Urée + Impaired mental status + SIRS + Age > 60 + Pleural effusion (0 à 5).',
    thresholdsText: '0–2 : Mortalité faible (< 2 %) | ≥ 3 : Pancréatite potentiellement sévère (mortalité ~5–22 %, risque défaillance d’organe).',
    referenceText: 'Wu BU et al. The early prediction of mortality in acute pancreatitis: a large population-based study (BISAP). Gut. 2008;57(12):1698-1703.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 50;
      const s =
        (isChecked(inputs.bun) ? 1 : 0) +
        (isChecked(inputs.imp) ? 1 : 0) +
        (isChecked(inputs.sirs) ? 1 : 0) +
        (age > 60 ? 1 : 0) +
        (isChecked(inputs.pleural) ? 1 : 0);
      return {
        valid: true,
        primaryValue: `${s} / 5`,
        interpretation: s >= 3 ? 'BISAP ≥ 3 : Haut risque de forme sévère et de défaillance d’organes' : 'BISAP < 3 : Risque initial faible de mortalité',
        riskLevel: s >= 3 ? 'high' : s === 2 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score BISAP : ${s}/5`,
      };
    },
  },
  {
    id: 'berlin_sas',
    title: 'Questionnaire de Berlin (Dépistage Apnée du Sommeil)',
    shortTitle: 'Berlin SAS',
    category: 'pneumo_sommeil',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Dépistage du SAOS en 3 catégories (ronflements/apnées, somnolence diurne, HTA/obésité).',
    keywords: ['berlin', 'saos', 'apnée du sommeil', 'ronflement', 'hta', 'imc'],
    fields: [
      { id: 'cat1', label: 'Catégorie 1 POSITIVE : Ronflements fréquents/bruyants et/ou apnées observées ≥ 3–4 fois/semaine', type: 'checkbox', defaultValue: false },
      { id: 'cat2', label: 'Catégorie 2 POSITIVE : Fatigue au réveil / somnolence diurne fréquente (ou endormissement au volant)', type: 'checkbox', defaultValue: false },
      { id: 'hta', label: 'Catégorie 3a : Hypertension artérielle connue/traitée', type: 'checkbox', defaultValue: false },
      { id: 'imc', label: 'Catégorie 3b : IMC (> 30 kg/m² rend la catégorie 3 positive)', type: 'number', unit: 'kg/m²', min: 14, max: 75, defaultValue: 26, patientPrefillKey: 'imc' },
    ],
    formulaText: 'Chaque catégorie (1, 2, 3) est cotée positive ou négative (Cat. 3 positive si HTA ou IMC > 30 kg/m²).',
    thresholdsText: '0–1 catégorie positive : Risque faible de SAOS | ≥ 2 catégories positives : Haut risque de SAOS → Indication à polygraphie/polysomnographie.',
    referenceText: 'Netzer NC et al. Using the Berlin Questionnaire to identify patients at risk for the sleep apnea syndrome. Ann Intern Med. 1999;131(7):485-491.',
    calculate: (inputs) => {
      const imc = parseNum(inputs.imc) ?? 25;
      const c1 = isChecked(inputs.cat1) ? 1 : 0;
      const c2 = isChecked(inputs.cat2) ? 1 : 0;
      const c3 = isChecked(inputs.hta) || imc > 30 ? 1 : 0;
      const tot = c1 + c2 + c3;
      return {
        valid: true,
        primaryValue: `${tot} / 3 catégories positives`,
        interpretation: tot >= 2 ? 'Haut risque de SAOS (≥ 2 catégories) — Exploration du sommeil indiquée' : 'Risque faible de SAOS',
        riskLevel: tot >= 2 ? 'high' : 'low',
        clinicalSummaryLine: `Questionnaire de Berlin : ${tot}/3 catégories positives (${tot >= 2 ? 'Haut risque SAOS' : 'Faible risque'})`,
      };
    },
  },
  {
    id: 'binet_llc',
    title: 'Classification de Binet (Leucémie Lymphoïde Chronique)',
    shortTitle: 'Binet (LLC)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Stadification pronostique et décisionnelle de la LLC selon les aires ganglionnaires et cytopénies.',
    keywords: ['binet', 'llc', 'leucémie lymphoïde chronique', 'hématologie', 'adénopathies'],
    fields: [
      { id: 'hb', label: 'Hémoglobine < 10 g/dL (anémie)', type: 'checkbox', defaultValue: false },
      { id: 'plq', label: 'Plaquettes < 100 G/L (thrombopénie)', type: 'checkbox', defaultValue: false },
      { id: 'aires', label: 'Nombre d’aires lymphoïdes atteintes (cervicale, axillaire, inguinale, rate, foie — 0 à 5)', type: 'number', min: 0, max: 5, defaultValue: 1 },
    ],
    formulaText: 'Stade C = Hb < 10 g/dL OU Plaquettes < 100 G/L | Stade B = Pas d’anémie/thrombopénie et ≥ 3 aires | Stade A = Pas d’anémie/thrombopénie et < 3 aires.',
    thresholdsText: 'Stade A : Surveillance simple (abstention thérapeutique sauf symptômes B/doublement rapide) | Stades B–C : Discuter traitement (iwCLL).',
    referenceText: 'Binet JL et al. A new prognostic classification of chronic lymphocytic leukemia derived from a multivariate survival analysis. Cancer. 1981;48(1):198-206.',
    calculate: (inputs) => {
      const c = isChecked(inputs.hb) || isChecked(inputs.plq);
      const aires = parseNum(inputs.aires) ?? 0;
      const stade = c ? 'Stade C' : aires >= 3 ? 'Stade B' : 'Stade A';
      return {
        valid: true,
        primaryValue: `Binet ${stade}`,
        interpretation: stade === 'Stade C' ? 'Stade C (cytopénie) — Indication thérapeutique hématologique' : stade === 'Stade B' ? 'Stade B (≥ 3 aires lymphoïdes) — Bilan d’évolutivité / traitement selon symptômes' : 'Stade A — Surveillance clinique et biologique régulière',
        riskLevel: stade === 'Stade C' ? 'high' : stade === 'Stade B' ? 'moderate' : 'low',
        clinicalSummaryLine: `Classification de Binet (LLC) : ${stade}`,
      };
    },
  },
  {
    id: 'bishop',
    title: 'Score de Bishop (Maturation cervicale / Déclenchement)',
    shortTitle: 'Bishop',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Évaluation de la maturité du col utérin avant déclenchement artificiel du travail (0 à 13).',
    keywords: ['bishop', 'col utérin', 'déclenchement', 'accouchement', 'obstétrique'],
    fields: [
      { id: 'dilat', label: '1. Dilatation (cm)', type: 'select', defaultValue: '1', options: [{ value: '0', label: '0 — Fermé (0)' }, { value: '1', label: '1 — 1 à 2 cm (+1)' }, { value: '2', label: '2 — 3 à 4 cm (+2)' }, { value: '3', label: '3 — ≥ 5 cm (+3)' }] },
      { id: 'effac', label: '2. Effacement (%) / Longueur', type: 'select', defaultValue: '1', options: [{ value: '0', label: '0 — 0–30 % / col long (0)' }, { value: '1', label: '1 — 40–50 % / mi-long (+1)' }, { value: '2', label: '2 — 60–70 % / court (+2)' }, { value: '3', label: '3 — ≥ 80 % / effacé (+3)' }] },
      { id: 'cons', label: '3. Consistance du col', type: 'select', defaultValue: '1', options: [{ value: '0', label: '0 — Ferme (0)' }, { value: '1', label: '1 — Moyenne (+1)' }, { value: '2', label: '2 — Molle (+2)' }] },
      { id: 'pos', label: '4. Position du col', type: 'select', defaultValue: '1', options: [{ value: '0', label: '0 — Postérieur (0)' }, { value: '1', label: '1 — Intermédiaire (+1)' }, { value: '2', label: '2 — Antérieur / centré (+2)' }] },
      { id: 'pres', label: '5. Hauteur de la présentation (épines sciatiques)', type: 'select', defaultValue: '1', options: [{ value: '0', label: '0 — Mobile / −3 (0)' }, { value: '1', label: '1 — Amorcée / −2 (+1)' }, { value: '2', label: '2 — Fixée / −1 à 0 (+2)' }, { value: '3', label: '3 — Engagée / +1 à +2 (+3)' }] },
    ],
    formulaText: 'Somme des 5 paramètres cervicaux (0 à 13).',
    thresholdsText: '< 6 : Col défavorable (maturation cervicale par prostaglandines / ballonnet avant ocytocine) | ≥ 6 (ou ≥ 7) : Col favorable (déclenchement par ocytocine/amniotomie).',
    referenceText: 'Bishop EH. Pelvic scoring for elective induction. Obstet Gynecol. 1964;24:266-268 ; HAS / CNGOF.',
    calculate: (inputs) => {
      const s = ['dilat', 'effac', 'cons', 'pos', 'pres'].reduce((a, k) => a + Number(inputs[k] ?? 0), 0);
      return {
        valid: true,
        primaryValue: `${s} / 13`,
        interpretation: s >= 6 ? 'Col favorable (≥ 6) pour déclenchement direct' : 'Col défavorable (< 6) — Maturation cervicale préalable indiquée',
        riskLevel: s >= 6 ? 'low' : 'moderate',
        clinicalSummaryLine: `Score de Bishop : ${s}/13 (${s >= 6 ? 'Col favorable' : 'Col défavorable'})`,
      };
    },
  },
  {
    id: 'bits_test',
    title: 'Questionnaire BITS-Test (Risque suicidaire adolescent)',
    shortTitle: 'BITS-Test',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Bully-Insecurity-Tension-Sadness / Repérage précoce de la souffrance psychique et du risque suicidaire chez l’adolescent.',
    keywords: ['bits', 'bits-test', 'suicide', 'adolescent', 'pédopsychiatrie', 'dépistage'],
    fields: [
      { id: 'sommeil', label: 'Difficultés fréquentes de sommeil / insomnie', type: 'checkbox', defaultValue: false },
      { id: 'tristesse', label: 'Tristesse intense, irritabilité ou isolement scolaire/familial', type: 'checkbox', defaultValue: false },
      { id: 'harcelement', label: 'Vécu de harcèlement, rejet ou insécurité', type: 'checkbox', defaultValue: false },
      { id: 'desespoir', label: 'Idées noires, sentiment d’impasse ou auto-agression', type: 'checkbox', defaultValue: false },
      { id: 'passage_acte', label: 'Idéation suicidaire explicite ou antécédent de tentative de suicide', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Repérage structuré des facteurs de vulnérabilité et signaux d’alerte suicidaire chez l’adolescent (0 à 5).',
    thresholdsText: '≥ 2 signes de souffrance : Entretien psychiatrique / psychologique recommandé | Idéation suicidaire explicite : Évaluation urgente du RUD (Risque-Urgence-Dangerosité).',
    referenceText: 'HAS — Idées et conduites suicidaires chez l’enfant et l’adolescent : repérage et prise en charge.',
    calculate: (inputs) => {
      const s = ['sommeil', 'tristesse', 'harcelement', 'desespoir', 'passage_acte'].filter((k) => isChecked(inputs[k])).length;
      const urgent = isChecked(inputs.desespoir) || isChecked(inputs.passage_acte);
      return {
        valid: true,
        primaryValue: `${s} / 5`,
        interpretation: urgent ? 'ALERTE ROUGE — Idées noires / suicidaires : évaluation psychiatrique urgente (RUD) & mise en sécurité' : s >= 2 ? 'Souffrance psychique significative — Orientation pédopsychiatrique' : 'Pas d’alerte majeure cochée',
        riskLevel: urgent ? 'high' : s >= 2 ? 'moderate' : 'low',
        clinicalSummaryLine: `BITS-Test (risque suicidaire ado) : ${s}/5${urgent ? ' [ALERTE]' : ''}`,
      };
    },
  },
  {
    id: 'blamey',
    title: 'Score de Blamey (Origine biliaire d’une pancréatite)',
    shortTitle: 'Blamey',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Orientation vers une étiologie biliaire dès l’admission d’une pancréatite aiguë (0 à 5).',
    keywords: ['blamey', 'pancréatite biliaire', 'lithiase', 'alat', 'pal', 'femme'],
    fields: [
      { id: 'sexe', label: 'Sexe féminin (+1)', type: 'radio', defaultValue: 'F', options: [{ value: 'F', label: 'Femme (+1)' }, { value: 'M', label: 'Homme (0)' }], patientPrefillKey: 'sexe' },
      { id: 'age', label: 'Âge (> 50 ans = +1)', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'amylase', label: 'Amylasémie > 4 000 UI/L (ou Lipasémie très élevée > 10N) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'alat', label: 'ALAT (TGP) > 2 × N (ou > 100 UI/L) (+1)', type: 'checkbox', defaultValue: true },
      { id: 'pal', label: 'Phosphatases alcalines (PAL) > 2,5 × N (ou > 300 UI/L) (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par facteur : Femme + Âge > 50 ans + Amylase élevée + ALAT > 2N + PAL > 2,5N (0 à 5).',
    thresholdsText: '≥ 3 / 5 : Origine biliaire très probable → Échographie des voies biliaires en urgence.',
    referenceText: 'Blamey SL et al. Prediction of gallstones in patients with acute pancreatitis. Br J Surg. 1983.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 50;
      const s = (inputs.sexe === 'F' ? 1 : 0) + (age > 50 ? 1 : 0) + (isChecked(inputs.amylase) ? 1 : 0) + (isChecked(inputs.alat) ? 1 : 0) + (isChecked(inputs.pal) ? 1 : 0);
      return {
        valid: true,
        primaryValue: `${s} / 5`,
        interpretation: s >= 3 ? 'Origine biliaire très probable (≥ 3) — Échographie hépato-biliaire urgente' : 'Origine biliaire moins probable (< 3, explorer alcool/métabolique)',
        riskLevel: s >= 3 ? 'high' : s === 2 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score de Blamey (Pancréatite biliaire) : ${s}/5`,
      };
    },
  },
  {
    id: 'blantyre',
    title: 'Score de Blantyre (Coma palustre pédiatrique)',
    shortTitle: 'Blantyre',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Échelle simplifiée de conscience chez l’enfant atteint de paludisme grave (0 à 5).',
    keywords: ['blantyre', 'paludisme', 'neuropaludisme', 'pédiatrie', 'coma', 'conscience'],
    fields: [
      { id: 'moteur', label: '1. Meilleure réponse motrice', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — Localise la stimulation douloureuse (+2)' }, { value: '1', label: '1 — Retrait du membre à la douleur (+1)' }, { value: '0', label: '0 — Aucune réponse ou réponse stéréotypée (0)' }] },
      { id: 'verbal', label: '2. Meilleure réponse verbale', type: 'select', defaultValue: '2', options: [{ value: '2', label: '2 — Cri adapté ou parle (+2)' }, { value: '1', label: '1 — Gémissement ou cri inapproprié (+1)' }, { value: '0', label: '0 — Aucune réponse (0)' }] },
      { id: 'yeux', label: '3. Mouvements oculaires', type: 'select', defaultValue: '1', options: [{ value: '1', label: '1 — Dirigés (suit le visage de la mère / un objet) (+1)' }, { value: '0', label: '0 — Non dirigés / fixes (0)' }] },
    ],
    formulaText: 'Réponse motrice (0–2) + Réponse verbale (0–2) + Mouvements oculaires (0–1) = 0 à 5.',
    thresholdsText: '5 : Normal | 3–4 : Obnubilation / somnolence | ≤ 2 : Coma profond (neuropaludisme grave → Artésunate IV urgent).',
    referenceText: 'Molyneux ME et al. Clinical features and prognostic indicators in paediatric cerebral malaria: a study of 131 comatose Malawian children. Q J Med. 1989;71:441-459.',
    calculate: (inputs) => {
      const s = Number(inputs.moteur ?? 2) + Number(inputs.verbal ?? 2) + Number(inputs.yeux ?? 1);
      return {
        valid: true,
        primaryValue: `${s} / 5`,
        interpretation: s <= 2 ? 'Coma profond (≤ 2/5) — Critère OMS de paludisme grave / réanimation & artésunate IV' : s <= 4 ? 'Altération de conscience (3–4/5)' : 'Conscience normale (5/5)',
        riskLevel: s <= 2 ? 'high' : s <= 4 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score de Blantyre : ${s}/5`,
      };
    },
  },
  {
    id: 'blatchford',
    title: 'Score de Glasgow-Blatchford (GBS — Hémorragie digestive haute)',
    shortTitle: 'Blatchford (GBS)',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Prédiction pré-endoscopique du besoin d’intervention (transfusion, endoscopie, chirurgie) (0 à 23).',
    keywords: ['blatchford', 'glasgow-blatchford', 'gbs', 'hématémèse', 'méléna', 'hémorragie digestive'],
    fields: [
      { id: 'uree', label: 'Urée sanguine', type: 'select', defaultValue: '0', options: [{ value: '0', label: '< 6,5 mmol/L (0)' }, { value: '2', label: '6,5 à 7,9 mmol/L (+2)' }, { value: '3', label: '8,0 à 9,9 mmol/L (+3)' }, { value: '4', label: '10,0 à 24,9 mmol/L (+4)' }, { value: '6', label: '≥ 25,0 mmol/L (+6)' }] },
      { id: 'hb', label: 'Hémoglobine (selon sexe)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'H ≥ 13 ou F ≥ 12 g/dL (0)' }, { value: '1', label: 'H 12–12,9 (+1)' }, { value: '3', label: 'H 10–11,9 (+3)' }, { value: '1f', label: 'F 10–11,9 (+1)' }, { value: '6', label: 'H ou F < 10 g/dL (+6)' }] },
      { id: 'pas', label: 'PAS (mmHg)', type: 'number', unit: 'mmHg', min: 40, max: 260, defaultValue: 120, patientPrefillKey: 'pas' },
      { id: 'fc', label: 'FC (≥ 100 bpm = +1)', type: 'number', unit: 'bpm', min: 20, max: 250, defaultValue: 85, patientPrefillKey: 'fc' },
      { id: 'melena', label: 'Méléna (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'syncope', label: 'Syncope / malaise (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'foie', label: 'Hépatopathie chronique / cirrhose (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'ic', label: 'Insuffisance cardiaque (+2 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de 0 à 23 combinant Urée, Hémoglobine, PAS (<90:+3, 90–99:+2, 100–109:+1), FC ≥100 (+1), méléna (+1), syncope (+2), hépatopathie (+2), IC (+2).',
    thresholdsText: '0–1 : Très faible risque (ambulatoire envisageable selon ESGE) | ≥ 2 : Hospitalisation & endoscopie digestive haute < 24h | ≥ 6–7 : Haut risque d’intervention urgente.',
    referenceText: 'Blatchford O et al. A risk score to predict need for treatment for upper-gastrointestinal haemorrhage. Lancet. 2000;356(9238):1318-1321 ; ESGE Guidelines 2021.',
    calculate: (inputs) => {
      const pas = parseNum(inputs.pas) ?? 120;
      const fc = parseNum(inputs.fc) ?? 80;
      const pPas = pas < 90 ? 3 : pas < 100 ? 2 : pas < 110 ? 1 : 0;
      const pHb = inputs.hb === '1f' ? 1 : Number(inputs.hb ?? 0);
      const s =
        Number(inputs.uree ?? 0) +
        pHb +
        pPas +
        (fc >= 100 ? 1 : 0) +
        (isChecked(inputs.melena) ? 1 : 0) +
        (isChecked(inputs.syncope) ? 2 : 0) +
        (isChecked(inputs.foie) ? 2 : 0) +
        (isChecked(inputs.ic) ? 2 : 0);
      return {
        valid: true,
        primaryValue: `${s} / 23`,
        interpretation: s <= 1 ? 'GBS ≤ 1 : Risque très faible — Sortie ambulatoire discutée avec endoscopie programmée' : s >= 6 ? 'GBS ≥ 6 : Haut risque d’intervention urgente — Hospitalisation & endoscopie rapide' : 'GBS 2–5 : Hospitalisation & endoscopie < 24h',
        riskLevel: s >= 6 ? 'high' : s >= 2 ? 'moderate' : 'low',
        clinicalSummaryLine: `Glasgow-Blatchford (GBS) : ${s}/23`,
      };
    },
  },
  {
    id: 'imc_bmi',
    title: 'Index de Masse Corporelle (IMC / Body Mass Index — BMI)',
    shortTitle: 'IMC / BMI',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul de l’IMC (Poids / Taille²) et classification OMS de la corpulence.',
    keywords: ['imc', 'bmi', 'body mass index', 'index masse corporelle', 'obésité', 'dénutrition', 'surpoids'],
    fields: [
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 10, max: 350, step: 0.1, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 60, max: 240, defaultValue: 172 },
    ],
    formulaText: 'IMC = Poids (kg) / (Taille (m))².',
    thresholdsText: '< 16,5 : Dénutrition sévère / maigreur | 16,5–18,4 : Insuffisance pondérale | 18,5–24,9 : Normal | 25–29,9 : Surpoids | 30–34,9 : Obésité classe I | 35–39,9 : Classe II | ≥ 40 : Obésité morbide (classe III).',
    referenceText: 'Organisation Mondiale de la Santé (OMS) — Obesity: preventing and managing the global epidemic.',
    calculate: (inputs) => {
      const p = parseNum(inputs.poids);
      const t = parseNum(inputs.taille);
      if (p === null || t === null || p <= 0 || t <= 0) return invalidResult('Renseignez poids (kg) et taille (cm) > 0.');
      const imc = p / Math.pow(t / 100, 2);
      let riskLevel: RiskLevel = 'normal';
      let interp = 'Corpulence normale (18,5 – 24,9 kg/m²)';
      if (imc < 16.5) { riskLevel = 'high'; interp = 'Maigreur / dénutrition sévère (< 16,5)'; }
      else if (imc < 18.5) { riskLevel = 'moderate'; interp = 'Insuffisance pondérale / dénutrition (< 18,5)'; }
      else if (imc >= 40) { riskLevel = 'high'; interp = 'Obésité massive / morbide (Classe III ≥ 40)'; }
      else if (imc >= 35) { riskLevel = 'high'; interp = 'Obésité sévère (Classe II : 35–39,9)'; }
      else if (imc >= 30) { riskLevel = 'moderate'; interp = 'Obésité modérée (Classe I : 30–34,9)'; }
      else if (imc >= 25) { riskLevel = 'moderate'; interp = 'Surpoids (25–29,9)'; }
      return {
        valid: true,
        primaryValue: `${roundNum(imc, 1)} kg/m²`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `IMC (BMI) : ${roundNum(imc, 1)} kg/m² (${interp})`,
      };
    },
  },
  {
    id: 'bpco_depistage',
    title: 'BPCO — Auto-questionnaire de dépistage (HAS)',
    shortTitle: 'Dépistage BPCO',
    category: 'pneumo_sommeil',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Repérage précoce d’une bronchopneumopathie chronique obstructive en soins primaires (5 questions).',
    keywords: ['bpco', 'dépistage', 'tabac', 'toux', 'expectoration', 'spirométrie', 'has'],
    fields: [
      { id: 'q1', label: '1. Toussez-vous souvent (la plupart des jours) ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q2', label: '2. Avez-vous souvent des crachats (expectorations) ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'q3', label: '3. Êtes-vous plus facilement essoufflé(e) que les personnes de votre âge ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: '4. Âge (> 40 ans = +1)', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 50, patientPrefillKey: 'age' },
      { id: 'q5', label: '5. Êtes-vous fumeur, ancien fumeur ou exposé professionnellement à des poussières/fumées ? (+1)', type: 'checkbox', defaultValue: true },
    ],
    formulaText: '1 point par réponse positive (0 à 5).',
    thresholdsText: '≥ 3 réponses positives : Prescription d’une spirométrie avec test de réversibilité aux bronchodilatateurs (VEMS/CVF < 0,70 après BD).',
    referenceText: 'HAS / SPLF — Parcours de soins BPCO ; GOLD Screening Questionnaire.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 40;
      const s = (isChecked(inputs.q1) ? 1 : 0) + (isChecked(inputs.q2) ? 1 : 0) + (isChecked(inputs.q3) ? 1 : 0) + (age > 40 ? 1 : 0) + (isChecked(inputs.q5) ? 1 : 0);
      return {
        valid: true,
        primaryValue: `${s} / 5`,
        interpretation: s >= 3 ? 'Dépistage positif (≥ 3) — Réaliser une spirométrie avec test aux bronchodilatateurs' : 'Dépistage négatif (< 3)',
        riskLevel: s >= 3 ? 'moderate' : 'low',
        clinicalSummaryLine: `Dépistage BPCO : ${s}/5`,
      };
    },
  },
  {
    id: 'braden',
    title: 'Échelle de Braden (Risque d’escarre)',
    shortTitle: 'Braden',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Évaluation du risque de survenue d’escarre (6 sous-échelles, score total 6 à 23).',
    keywords: ['braden', 'escarre', 'prévention', 'nursing', 'alitement', 'gériatrie'],
    fields: [
      { id: 'sens', label: '1. Perception sensorielle (1 = complètement limitée ... 4 = aucune atteinte)', type: 'select', defaultValue: '4', options: [{ value: '1', label: '1 — Complètement limitée' }, { value: '2', label: '2 — Très limitée' }, { value: '3', label: '3 — Légèrement limitée' }, { value: '4', label: '4 — Aucune atteinte' }] },
      { id: 'hum', label: '2. Humidité (1 = constamment humide ... 4 = rarement humide)', type: 'select', defaultValue: '4', options: [{ value: '1', label: '1 — Constamment humide' }, { value: '2', label: '2 — Très humide' }, { value: '3', label: '3 — Parfois humide' }, { value: '4', label: '4 — Rarement humide' }] },
      { id: 'act', label: '3. Activité (1 = alité ... 4 = marche fréquemment)', type: 'select', defaultValue: '4', options: [{ value: '1', label: '1 — Alité' }, { value: '2', label: '2 — Confiné au fauteuil' }, { value: '3', label: '3 — Marche occasionnellement' }, { value: '4', label: '4 — Marche fréquemment' }] },
      { id: 'mob', label: '4. Mobilité (1 = complètement immobile ... 4 = sans limitation)', type: 'select', defaultValue: '4', options: [{ value: '1', label: '1 — Complètement immobile' }, { value: '2', label: '2 — Très limitée' }, { value: '3', label: '3 — Légèrement limitée' }, { value: '4', label: '4 — Sans limitation' }] },
      { id: 'nutr', label: '5. Nutrition (1 = très pauvre ... 4 = excellente)', type: 'select', defaultValue: '3', options: [{ value: '1', label: '1 — Très pauvre' }, { value: '2', label: '2 — Probablement inadéquate' }, { value: '3', label: '3 — Adéquate' }, { value: '4', label: '4 — Excellente' }] },
      { id: 'fric', label: '6. Friction et cisaillement (1 = problème ... 3 = aucun problème)', type: 'select', defaultValue: '3', options: [{ value: '1', label: '1 — Problème avéré' }, { value: '2', label: '2 — Problème potentiel' }, { value: '3', label: '3 — Aucun problème' }] },
    ],
    formulaText: 'Somme des 6 items (6 : risque maximal à 23 : risque nul).',
    thresholdsText: '≤ 9 : Très haut risque | 10–12 : Haut risque | 13–14 : Risque modéré | 15–18 : Risque faible (mesures préventives : matelas adapté, changements de position) | ≥ 19 : Pas de risque.',
    referenceText: 'Bergstrom N et al. The Braden Scale for Predicting Pressure Sore Risk. Nurs Res. 1987;36(4):205-210.',
    calculate: (inputs) => {
      const s = ['sens', 'hum', 'act', 'mob', 'nutr', 'fric'].reduce((a, k) => a + Number(inputs[k] ?? 3), 0);
      const riskLevel: RiskLevel = s <= 12 ? 'high' : s <= 18 ? 'moderate' : 'low';
      const interp = s <= 9 ? 'Risque TRÈS ÉLEVÉ d’escarre (≤ 9)' : s <= 12 ? 'Haut risque d’escarre (10–12)' : s <= 14 ? 'Risque modéré (13–14)' : s <= 18 ? 'Risque faible (15–18)' : 'Pas de risque significatif (≥ 19)';
      return {
        valid: true,
        primaryValue: `${s} / 23`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Échelle de Braden : ${s}/23 (${interp})`,
      };
    },
  },
  {
    id: 'bref_fab',
    title: 'BREF (Batterie Rapide d’Efficience Frontale / FAB)',
    shortTitle: 'BREF (FAB)',
    category: 'sedation_neuro_psy',
    type: 'numeric',
    description: 'Évaluation rapide des fonctions exécutives frontales en 6 sous-tests (0 à 18).',
    keywords: ['bref', 'fab', 'frontal', 'démence', 'neurologie', 'gériatrie', 'dubois'],
    fields: [
      { id: 'sim', label: '1. Similitudes / Conceptualisation (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
      { id: 'flu', label: '2. Fluence verbale lexicale (lettre S en 1 min) (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
      { id: 'seq', label: '3. Séquence motrice de Luria (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
      { id: 'cons', label: '4. Consignes conflictuelles (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
      { id: 'gonogo', label: '5. Go / No-Go (contrôle inhibiteur) (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
      { id: 'preh', label: '6. Comportement de préhension / autonomie (0–3)', type: 'number', min: 0, max: 3, defaultValue: 3 },
    ],
    formulaText: 'Somme des 6 subtests cotés de 0 à 3 chacun (0 à 18).',
    thresholdsText: '≥ 16/18 : Normal (≥ 15 chez le sujet âgé / faible niveau scolaire) | ≤ 12–14 : Dysfonctionnement exécutif frontal (DFT, Parkinson, vasculaire).',
    referenceText: 'Dubois B et al. The FAB: a Frontal Assessment Battery at bedside. Neurology. 2000;55(11):1621-1626.',
    calculate: (inputs) => {
      const vals = ['sim', 'flu', 'seq', 'cons', 'gonogo', 'preh'].map((k) => parseNum(inputs[k]) ?? 0);
      if (vals.some((v) => v < 0 || v > 3)) return invalidResult('Chaque subtest est coté entre 0 et 3.');
      const tot = vals.reduce((a, b) => a + b, 0);
      return {
        valid: true,
        primaryValue: `${tot} / 18`,
        interpretation: tot <= 12 ? 'Atteinte exécutive frontale marquée (≤ 12/18)' : tot <= 15 ? 'Score limite — À interpréter selon l’âge et le niveau socio-éducatif' : 'Fonctions frontales préservées (≥ 16/18)',
        riskLevel: tot <= 12 ? 'high' : tot <= 15 ? 'moderate' : 'low',
        clinicalSummaryLine: `BREF (FAB) : ${tot}/18`,
      };
    },
  },
  {
    id: 'brest',
    title: 'Score de Brest (Probabilité d’OAP devant une dyspnée)',
    shortTitle: 'Score de Brest',
    category: 'urgences_rea',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Orientation diagnostique rapide d’une insuffisance cardiaque aiguë / OAP devant une dyspnée aiguë (0 à 15).',
    keywords: ['brest', 'oap', 'dyspnée', 'insuffisance cardiaque', 'bnp', 'urgences'],
    fields: [
      { id: 'age', label: 'Âge (> 65 ans = +1)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 70, patientPrefillKey: 'age' },
      { id: 'atcd_ic', label: 'Antécédent d’insuffisance cardiaque (+3)', type: 'checkbox', defaultValue: false },
      { id: 'coron', label: 'Coronaropathie connue (+1)', type: 'checkbox', defaultValue: false },
      { id: 'bpco', label: 'ATCD BPCO / Asthme (−1)', type: 'checkbox', defaultValue: false },
      { id: 'noct', label: 'Dyspnée d’installation nocturne / orthopnée (+2)', type: 'checkbox', defaultValue: false },
      { id: 'crep', label: 'Crépitants pulmonaires (+2)', type: 'checkbox', defaultValue: false },
      { id: 'omi', label: 'Œdèmes des membres inférieurs (+1)', type: 'checkbox', defaultValue: false },
      { id: 'rx_stase', label: 'Stase / surcharge vasculaire à la radiographie thoracique (+2)', type: 'checkbox', defaultValue: false },
      { id: 'ecg_fa', label: 'Fibrillation auriculaire ou anomalies ECG aiguës (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score clinique + radiologique + ECG pondéré de −1 à +13.',
    thresholdsText: '≤ 3 : OAP peu probable (< 15 %) | 4–8 : Probabilité intermédiaire (BNP/NT-proBNP & ETT) | ≥ 9 : OAP très probable (> 85–90 % — traitement diurétique/vasodilatateur immédiat).',
    referenceText: 'Basset A et al. The Brest score for diagnosing acute heart failure in dyspnoeic emergency department patients (Eur J Emerg Med / CHU Brest).',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      const s =
        (age > 65 ? 1 : 0) +
        (isChecked(inputs.atcd_ic) ? 3 : 0) +
        (isChecked(inputs.coron) ? 1 : 0) -
        (isChecked(inputs.bpco) ? 1 : 0) +
        (isChecked(inputs.noct) ? 2 : 0) +
        (isChecked(inputs.crep) ? 2 : 0) +
        (isChecked(inputs.omi) ? 1 : 0) +
        (isChecked(inputs.rx_stase) ? 2 : 0) +
        (isChecked(inputs.ecg_fa) ? 1 : 0);
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: s >= 9 ? 'Probabilité FORTE d’OAP / insuffisance cardiaque aiguë' : s >= 4 ? 'Probabilité intermédiaire — Doser BNP / NT-proBNP & échographie' : 'OAP peu probable (explorer autre étiologie de dyspnée)',
        riskLevel: s >= 9 ? 'high' : s >= 4 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score de Brest (OAP) : ${s} pts`,
      };
    },
  },
  {
    id: 'brules_adultes_remplissage',
    title: 'Brûlés graves (Adultes) : Remplissage (Parkland)',
    shortTitle: 'Remplissage Brûlé Adulte',
    category: 'urgences_rea',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul des volumes de cristalloïdes sur les 24 premières heures chez l’adulte brûlé (Formule de Parkland).',
    keywords: ['parkland', 'brûlés', 'remplissage', 'ringer lactate', 'scb', 'réanimation'],
    fields: [
      { id: 'poids', label: 'Poids du patient', type: 'number', unit: 'kg', min: 30, max: 220, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'scb', label: 'Surface cutanée brûlée (% SCB ≥ 20 %)', type: 'number', unit: '%', min: 1, max: 100, defaultValue: 30 },
      { id: 'coeff', label: 'Coefficient (Parkland standard = 4 mL/kg/% ; modifié = 2–3 mL/kg/%)', type: 'number', unit: 'mL/kg/%', min: 2, max: 6, step: 0.5, defaultValue: 4 },
    ],
    formulaText: 'Volume 24h (Ringer Lactate, mL) = Coeff (4 mL) × Poids (kg) × % SCB. 50 % passés sur les 8 premières heures (depuis l’heure de la brûlure) et 50 % sur les 16 heures suivantes.',
    thresholdsText: 'Adapter ensuite les débits horaires à la diurèse cible (0,5 à 1 mL/kg/h chez l’adulte) et aux lactates.',
    referenceText: 'Baxter CR, Shires T. Physiological response to crystalloid resuscitation of severe burns. Ann N Y Acad Sci. 1968 ; SFETB.',
    calculate: (inputs) => {
      const p = parseNum(inputs.poids);
      const scb = parseNum(inputs.scb);
      const c = parseNum(inputs.coeff) ?? 4;
      if (p === null || scb === null || p <= 0 || scb <= 0) return invalidResult('Saisissez poids et % SCB > 0.');
      const total24 = Math.round(c * p * scb);
      const h8 = Math.round(total24 / 2);
      const rate8 = Math.round(h8 / 8);
      const rate16 = Math.round(h8 / 16);
      return {
        valid: true,
        primaryValue: `${total24} mL / 24h`,
        interpretation: `Ringer Lactate : ${h8} mL sur H0–H8 (${rate8} mL/h) puis ${h8} mL sur H8–H24 (${rate16} mL/h). Objectif diurèse : ${Math.round(p * 0.5)}–${Math.round(p)} mL/h.`,
        riskLevel: 'info',
        metrics: [
          { label: '0–8h (50 %)', value: `${h8} mL (${rate8} mL/h)` },
          { label: '8–24h (50 %)', value: `${h8} mL (${rate16} mL/h)` },
        ],
        clinicalSummaryLine: `Remplissage Parkland (${c} mL/kg/%, ${scb}% SCB) : ${total24} mL/24h (${rate8} mL/h H0-H8)`,
      };
    },
  },
  {
    id: 'brules_enfants_remplissage',
    title: 'Brûlés graves (Enfants) : Remplissage (Parkland + Base)',
    shortTitle: 'Remplissage Brûlé Enfant',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul du remplissage par Parkland + apports hydriques d’entretien (Holliday-Segar) chez l’enfant brûlé.',
    keywords: ['parkland enfant', 'brûlés pédiatrie', 'carvajal', 'holliday-segar', 'remplissage'],
    fields: [
      { id: 'poids', label: 'Poids de l’enfant', type: 'number', unit: 'kg', min: 2, max: 70, step: 0.5, defaultValue: 18, patientPrefillKey: 'poids' },
      { id: 'scb', label: 'Surface cutanée brûlée (% SCB)', type: 'number', unit: '%', min: 1, max: 100, defaultValue: 20 },
    ],
    formulaText: 'Parkland (Ringer Lactate) = 4 mL × Poids × % SCB (50 % H0–H8, 50 % H8–H24) + Entretien journalier Holliday-Segar (100 mL/kg ≤10 kg + 50 mL/kg 11–20 kg + 20 mL/kg >20 kg en glucosé/polyionique).',
    thresholdsText: 'Objectif diurèse pédiatrique : ≥ 1 mL/kg/h (2 mL/kg/h chez le nourrisson < 10 kg). Surveiller la glycémie.',
    referenceText: 'SFETB / Carvajal / Holliday-Segar — Réanimation de l’enfant brûlé grave.',
    calculate: (inputs) => {
      const p = parseNum(inputs.poids);
      const scb = parseNum(inputs.scb);
      if (p === null || scb === null || p <= 0 || scb <= 0) return invalidResult('Saisissez poids et % SCB > 0.');
      const park = Math.round(4 * p * scb);
      const maint = Math.round(
        p <= 10 ? p * 100 : p <= 20 ? 1000 + (p - 10) * 50 : 1500 + (p - 20) * 20
      );
      const tot = park + maint;
      const rateH0_8 = Math.round(park / 2 / 8 + maint / 24);
      const rateH8_24 = Math.round(park / 2 / 16 + maint / 24);
      return {
        valid: true,
        primaryValue: `${tot} mL / 24h`,
        interpretation: `Parkland ${park} mL + Entretien ${maint} mL. Débit total estimé : ${rateH0_8} mL/h (H0–H8) puis ${rateH8_24} mL/h (H8–H24).`,
        riskLevel: 'info',
        metrics: [
          { label: 'Parkland (RL)', value: `${park} mL` },
          { label: 'Entretien (G5%+électr.)', value: `${maint} mL` },
          { label: 'Débit H0–H8 / H8–H24', value: `${rateH0_8} / ${rateH8_24} mL/h` },
        ],
        clinicalSummaryLine: `Remplissage brûlé enfant (${p} kg, ${scb}%) : ${tot} mL/24h (${rateH0_8} mL/h initial)`,
      };
    },
  },
  {
    id: 'burch_wartofsky',
    title: 'Score de Burch-Wartofsky (Crise aiguë thyrotoxique)',
    shortTitle: 'Burch-Wartofsky',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Critères diagnostiques de la crise aiguë thyrotoxique / thyrotoxicose sévère (0 à 140).',
    keywords: ['burch-wartofsky', 'thyrotoxicose', 'orage thyroïdien', 'hyperthyroïdie', 'endocrinologie'],
    fields: [
      { id: 'temp', label: 'Température corporelle', type: 'number', unit: '°C', min: 34, max: 43, step: 0.1, defaultValue: 38.5, patientPrefillKey: 'temp' },
      { id: 'snc', label: 'Troubles neuropsychiques (SNC)', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Absents' }, { value: '10', label: '10 — Légers (agitation)' }, { value: '20', label: '20 — Modérés (délire, psychose, léthargie)' }, { value: '30', label: '30 — Sévères (convulsions, coma)' }] },
      { id: 'dig', label: 'Signes digestifs / hépatiques', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Absents' }, { value: '10', label: '10 — Modérés (diarrhée, nausées, douleurs abdo)' }, { value: '20', label: '20 — Sévères (ictère inexpliqué)' }] },
      { id: 'fc', label: 'Tachycardie (FC)', type: 'number', unit: 'bpm', min: 40, max: 250, defaultValue: 115, patientPrefillKey: 'fc' },
      { id: 'ic', label: 'Insuffisance cardiaque', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Absente' }, { value: '5', label: '5 — Légère (OMI)' }, { value: '10', label: '10 — Modérée (crépitants bases)' }, { value: '15', label: '15 — Sévère (OAP)' }] },
      { id: 'fa', label: 'Fibrillation auriculaire (+10 pts)', type: 'checkbox', defaultValue: false },
      { id: 'fact', label: 'Facteur déclenchant identifié (infection, chirurgie, arrêt ATS) (+10 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Température (0–30) + SNC (0–30) + Digestif (0–20) + FC (0–25) + IC (0–15) + FA (+10) + Facteur déclenchant (+10).',
    thresholdsText: '< 25 : Crise thyrotoxique improbable | 25–44 : Crise imminente | ≥ 45 : Crise aiguë thyrotoxique hautement probable (Réanimation + Propranolol + ATS + Iode + Corticoïdes).',
    referenceText: 'Burch HB, Wartofsky L. Life-threatening thyrotoxicosis. Thyroid storm. Endocrinol Metab Clin North Am. 1993;22(2):263-277.',
    calculate: (inputs) => {
      const t = parseNum(inputs.temp) ?? 37;
      const fc = parseNum(inputs.fc) ?? 80;
      const pT = t >= 40 ? 30 : t >= 39.4 ? 25 : t >= 38.9 ? 20 : t >= 38.3 ? 15 : t >= 37.8 ? 10 : t >= 37.2 ? 5 : 0;
      const pFc = fc >= 140 ? 25 : fc >= 130 ? 20 : fc >= 120 ? 15 : fc >= 110 ? 10 : fc >= 99 ? 5 : 0;
      const s = pT + Number(inputs.snc ?? 0) + Number(inputs.dig ?? 0) + pFc + Number(inputs.ic ?? 0) + (isChecked(inputs.fa) ? 10 : 0) + (isChecked(inputs.fact) ? 10 : 0);
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: s >= 45 ? 'Burch-Wartofsky ≥ 45 : Crise aiguë thyrotoxique hautement probable — Réanimation & traitement urgent' : s >= 25 ? 'Score 25–44 : Crise thyrotoxique imminente' : 'Score < 25 : Crise thyrotoxique peu probable',
        riskLevel: s >= 45 ? 'high' : s >= 25 ? 'moderate' : 'low',
        clinicalSummaryLine: `Burch-Wartofsky : ${s} pts`,
      };
    },
  },
  {
    id: 'bvas_wg',
    title: 'Score BVAS / WG (Vascularite — Granulomatose / Wegener)',
    shortTitle: 'BVAS / WG',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Birmingham Vasculitis Activity Score spécifique de la granulomatose avec polyangéite (GPA).',
    keywords: ['bvas', 'wegner', 'gpa', 'vascularite', 'anca', 'rhumatologie'],
    fields: [
      { id: 'mineurs', label: 'Nombre d’items mineurs actifs (+1 pt chacun : fièvre/arthralgies, épistaxis, lésions cutanées, épisclérite...)', type: 'number', min: 0, max: 20, defaultValue: 2 },
      { id: 'majeurs', label: 'Nombre d’items majeurs actifs (+3 pts chacun : hémorragie alvéolaire, glomérulonéphrite, sclérite, neuropathie périphérique, sténose sous-glottique...)', type: 'number', min: 0, max: 14, defaultValue: 0 },
    ],
    formulaText: 'BVAS/WG = (Nombre d’items mineurs actifs × 1) + (Nombre d’items majeurs actifs × 3).',
    thresholdsText: '0 : Rémission complète | ≥ 1 : Maladie active (≥ 1 item majeur = poussée sévère justifiant cyclophosphamide/rituximab + corticoïdes).',
    referenceText: 'Stone JH et al. A disease-specific activity index for Wegener’s granulomatosis: modification of the Birmingham Vasculitis Activity Score. Arthritis Rheum. 2001;44(4):912-920.',
    calculate: (inputs) => {
      const min = parseNum(inputs.mineurs) ?? 0;
      const maj = parseNum(inputs.majeurs) ?? 0;
      if (min < 0 || maj < 0) return invalidResult('Les valeurs doivent être ≥ 0.');
      const tot = min + 3 * maj;
      return {
        valid: true,
        primaryValue: `${tot} pts`,
        interpretation: maj >= 1 ? 'Poussée SÉVÈRE (≥ 1 item majeur) — Traitement immunosuppresseur d’induction indiqué' : tot >= 1 ? 'Vascularite active (items mineurs uniquement)' : 'Rémission clinique (BVAS/WG = 0)',
        riskLevel: maj >= 1 ? 'high' : tot >= 1 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score BVAS/WG : ${tot} pts (${maj} majeur(s), ${min} mineur(s))`,
      };
    },
  },
];
