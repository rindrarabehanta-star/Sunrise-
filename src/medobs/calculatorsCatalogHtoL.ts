import type { CalculatorDefinition, RiskLevel } from './calculatorsTypes';
import { invalidResult, isChecked, parseNum, roundNum } from './calculatorsCatalogUrgNeuroCardio';

export const CALCULATORS_H_TO_L: CalculatorDefinition[] = [
  // =========================================================================
  // H (20)
  // =========================================================================
  {
    id: 'haps',
    title: 'Score HAPS (Harmless Acute Pancreatitis Score)',
    shortTitle: 'HAPS (Pancréatite)',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Identification précoce (< 1 h) des pancréatites aiguës bénignes ne nécessitant pas de soins intensifs (Lankisch 2009).',
    keywords: ['haps', 'pancréatite aiguë', 'bénigne', 'hématocrite', 'créatinine'],
    fields: [
      { id: 'def_abdo', label: 'Absence de défense abdominale ni signe péritonéal', type: 'checkbox', defaultValue: true },
      { id: 'hte_ok', label: 'Hématocrite normal (≤ 43 % Homme ou ≤ 39,6 % Femme)', type: 'checkbox', defaultValue: true },
      { id: 'creat_ok', label: 'Créatininémie normale (< 177 µmol/L ou < 2 mg/dL)', type: 'checkbox', defaultValue: true },
    ],
    formulaText: 'Les 3 critères négatifs/normaux à l’admission = HAPS favorable (0 anomalie).',
    thresholdsText: '3/3 critères favorables : évolution bénigne probable (VPN 98 % contre pancréatite nécrosante/sévère).',
    referenceText: 'Lankisch PG et al. Harmless acute pancreatitis score (HAPS). Clin Gastroenterol Hepatol. 2009.',
    calculate: (inputs) => {
      const ok = isChecked(inputs.def_abdo) && isChecked(inputs.hte_ok) && isChecked(inputs.creat_ok);
      return {
        valid: true,
        primaryValue: ok ? 'HAPS Favorable (0 anomalie)' : 'HAPS Défavorable (≥ 1 anomalie)',
        interpretation: ok ? 'Pancréatite aiguë probablement bénigne (non sévère, VPN ~98 %)' : 'Critères HAPS non réunis — Risque d’évolution sévère, surveillance standard',
        riskLevel: ok ? 'low' : 'moderate',
        clinicalSummaryLine: `Score HAPS : ${ok ? 'favorable (pancréatite bénigne probable)' : '≥ 1 anomalie'}`,
      };
    },
  },
  {
    id: 'harvey_bradshaw',
    title: 'Indice de Harvey-Bradshaw (Activité de la Maladie de Crohn)',
    shortTitle: 'Harvey-Bradshaw',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Score clinique simplifié d’évaluation de l’activité d’une maladie de Crohn (remplace le CDAI au lit du malade).',
    keywords: ['harvey-bradshaw', 'crohn', 'mici', 'gastroentérologie', 'poussée'],
    fields: [
      { id: 'etat_gen', label: '1. État général la veille (0 = très bon → 4 = terrible)', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Très bon' }, { value: '1', label: '1 — Moyen' }, { value: '2', label: '2 — Médiocre' }, { value: '3', label: '3 — Mauvais' }, { value: '4', label: '4 — Très mauvais' }] },
      { id: 'douleurs', label: '2. Douleurs abdominales la veille (0–3)', type: 'select', defaultValue: '1', options: [{ value: '0', label: '0 — Aucune' }, { value: '1', label: '1 — Légères' }, { value: '2', label: '2 — Modérées' }, { value: '3', label: '3 — Sévères' }] },
      { id: 'selles', label: '3. Nombre de selles liquides/molles la veille (+1 par selle)', type: 'number', min: 0, max: 30, defaultValue: 2 },
      { id: 'masse', label: '4. Masse abdominale palpée', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Absente' }, { value: '1', label: '1 — Douteuse' }, { value: '2', label: '2 — Nette' }, { value: '3', label: '3 — Nette et douloureuse' }] },
      { id: 'comp', label: '5. Nombre de complications extra-digestives (+1 chacune : arthralgies, uvéite, érythème noueux, aphtes, pyoderma, fissure, fistule, abcès)', type: 'number', min: 0, max: 8, defaultValue: 0 },
    ],
    formulaText: 'Score = État général (0–4) + Douleurs (0–3) + Selles + Masse (0–3) + Complications.',
    thresholdsText: '< 5 : Rémission | 5–7 : Poussée légère | 8–16 : Poussée modérée | > 16 : Poussée sévère.',
    referenceText: 'Harvey RF, Bradshaw JM. A simple index of Crohn’s-disease activity. Lancet. 1980.',
    calculate: (inputs) => {
      const s =
        Number(inputs.etat_gen || 0) +
        Number(inputs.douleurs || 0) +
        Math.max(0, Math.round(parseNum(inputs.selles) ?? 0)) +
        Number(inputs.masse || 0) +
        Math.max(0, Math.round(parseNum(inputs.comp) ?? 0));
      const riskLevel: RiskLevel = s > 16 ? 'high' : s >= 8 ? 'moderate' : s >= 5 ? 'low' : 'normal';
      const interp = s > 16 ? 'Poussée SÉVÈRE (> 16)' : s >= 8 ? 'Poussée MODÉRÉE (8–16)' : s >= 5 ? 'Poussée LÉGÈRE (5–7)' : 'Rémission clinique (< 5)';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Indice Harvey-Bradshaw (Crohn) : ${s} pts (${interp})`,
      };
    },
  },
  {
    id: 'haq',
    title: 'Questionnaire HAQ (Health Assessment Questionnaire — Handicap PR)',
    shortTitle: 'HAQ (Rhumato)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Mesure du retentissement fonctionnel dans la polyarthrite rhumatoïde sur 8 domaines (score moyen de 0 à 3).',
    keywords: ['haq', 'polyarthrite rhumatoïde', 'handicap', 'rhumatologie'],
    fields: [
      { id: 'd1', label: '1. S’habiller et soins corporels (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'd2', label: '2. Se lever d’une chaise / du lit (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'd3', label: '3. Manger / couper la viande / porter un verre (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'd4', label: '4. Marcher en terrain plat / monter 5 marches (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'd5', label: '5. Hygiène / se laver / utiliser les WC (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'd6', label: '6. Attraper un objet en hauteur / se baisser (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'd7', label: '7. Préhension (ouvrir porte voiture, bocal, robinet) (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'd8', label: '8. Activités extérieures / courses / ménage (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
    ],
    formulaText: 'Score HAQ-DI = moyenne des 8 scores maximaux par domaine (0 = sans difficulté, 3 = impossible).',
    thresholdsText: '0–1 : Handicap léger à modéré | 1–2 : Modéré à sévère | 2–3 : Handicap sévère à très sévère.',
    referenceText: 'Fries JF et al. Measurement of patient outcome in arthritis. Arthritis Rheum. 1980.',
    calculate: (inputs) => {
      let sum = 0;
      for (let i = 1; i <= 8; i++) sum += Math.min(3, Math.max(0, parseNum(inputs[`d${i}`]) ?? 0));
      const haq = sum / 8;
      const riskLevel: RiskLevel = haq >= 2 ? 'high' : haq >= 1 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(haq, 2)} / 3`,
        interpretation: haq >= 2 ? 'Incapacité fonctionnelle SÉVÈRE' : haq >= 1 ? 'Incapacité modérée à sévère' : 'Handicap léger ou absent',
        riskLevel,
        clinicalSummaryLine: `Score HAQ-DI : ${roundNum(haq, 2)}/3`,
      };
    },
  },
  {
    id: 'has_bled',
    title: 'Score HAS-BLED (Risque hémorragique sous anticoagulation dans la FA)',
    shortTitle: 'HAS-BLED',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Identification des facteurs modifiables de risque hémorragique majeur chez les patients sous anticoagulants pour fibrillation atriale (0 à 9).',
    keywords: ['has-bled', 'hémorragie', 'anticoagulant', 'fa', 'avk', 'aod'],
    fields: [
      { id: 'h', label: 'H — HTA non contrôlée (PAS > 160 mmHg) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'a_rein', label: 'A — Fonction rénale altérée (dialyse, greffe, créatinine > 200 µmol/L) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'a_foie', label: 'A — Fonction hépatique altérée (cirrhose ou bili > 2N et ASAT/ALAT > 3N) (+1)', type: 'checkbox', defaultValue: false },
      { id: 's', label: 'S — Antécédent d’AVC (+1)', type: 'checkbox', defaultValue: false },
      { id: 'b', label: 'B — Antécédent ou prédisposition hémorragique (anémie, thrombopénie) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'l', label: 'L — INR labile (TTR < 60 % si AVK) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'E — Âge (> 65 ans : +1 pt)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 68, patientPrefillKey: 'age' },
      { id: 'd_meds', label: 'D — Médicaments favorisant le saignement (antiagrégants, AINS) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'd_alcool', label: 'D — Consommation excessive d’alcool (≥ 8 verres/semaine) (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par critère présent (0 à 9).',
    thresholdsText: '0–2 : Faible risque | ≥ 3 : Risque hémorragique ÉLEVÉ (ne contre-indique pas l’anticoagulation mais impose contrôle des facteurs modifiables et suivi rapproché).',
    referenceText: 'Pisters R et al. A novel user-friendly score (HAS-BLED) to assess 1-year risk of major bleeding in patients with atrial fibrillation. Chest. 2010.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      let s = age > 65 ? 1 : 0;
      ['h', 'a_rein', 'a_foie', 's', 'b', 'l', 'd_meds', 'd_alcool'].forEach((k) => {
        if (isChecked(inputs[k])) s++;
      });
      const riskLevel: RiskLevel = s >= 3 ? 'high' : s === 2 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 9`,
        interpretation: s >= 3 ? 'Risque hémorragique ÉLEVÉ (≥ 3) — Corriger HTA/AINS/alcool/INR et surveiller étroitement (ne pas contre-indiquer seul les ACO)' : 'Risque hémorragique faible à modéré (< 3)',
        riskLevel,
        clinicalSummaryLine: `Score HAS-BLED : ${s}/9 (${s >= 3 ? 'haut risque hémorragique' : 'risque modéré/faible'})`,
      };
    },
  },
  {
    id: 'hba1c_glycemie',
    title: 'Conversion HbA1c ↔ Glycémie moyenne estimée (ADAG)',
    shortTitle: 'HbA1c ↔ Glycémie',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Estimation de la glycémie moyenne quotidienne sur 3 mois à partir de l’HbA1c (%) selon l’étude internationale ADAG (Nathan 2008).',
    keywords: ['hba1c', 'glycémie', 'diabète', 'adag', 'conversion'],
    variants: [
      { value: 'hba1c_to_gly', label: 'HbA1c (%) → Glycémie moyenne estimée (g/L & mmol/L)' },
      { value: 'gly_to_hba1c', label: 'Glycémie moyenne (g/L) → HbA1c estimée (%)' },
    ],
    fields: [
      { id: 'val', label: 'Valeur (HbA1c en % OU Glycémie moyenne en g/L)', type: 'number', step: 0.1, min: 0.3, max: 20, defaultValue: 7.5 },
    ],
    formulaText: 'ADAG : Glycémie moyenne (mg/dL) = 28,7 × HbA1c (%) − 46,7.',
    thresholdsText: 'Cible usuelle DT2 < 7,0 % (~1,54 g/L) | Diagnostic diabète si HbA1c ≥ 6,5 %. IFCC (mmol/mol) = (HbA1c − 2,15) × 10,929.',
    referenceText: 'Nathan DM et al. Translating the A1C assay into estimated average glucose values (ADAG). Diabetes Care. 2008.',
    calculate: (inputs, variant = 'hba1c_to_gly') => {
      const v = parseNum(inputs.val);
      if (!v || v <= 0) return invalidResult('Renseigner une valeur positive.');
      if (variant === 'gly_to_hba1c') {
        const mgDl = v * 100;
        const hba1c = (mgDl + 46.7) / 28.7;
        const ifcc = (hba1c - 2.15) * 10.929;
        return {
          valid: true,
          primaryValue: `HbA1c ≈ ${roundNum(hba1c, 1)} %`,
          unit: '%',
          interpretation: `Équivalent IFCC : ${Math.round(ifcc)} mmol/mol`,
          riskLevel: hba1c >= 8 ? 'high' : hba1c >= 7 ? 'moderate' : 'normal',
          clinicalSummaryLine: `Glycémie moy. ${v} g/L → HbA1c estimée ${roundNum(hba1c, 1)} %`,
        };
      }
      const mgDl = 28.7 * v - 46.7;
      const gL = mgDl / 100;
      const mmol = mgDl / 18.016;
      const ifcc = (v - 2.15) * 10.929;
      return {
        valid: true,
        primaryValue: `${roundNum(gL, 2)} g/L (${roundNum(mmol, 1)} mmol/L)`,
        interpretation: `IFCC : ${Math.round(ifcc)} mmol/mol | Soit ${Math.round(mgDl)} mg/dL`,
        riskLevel: v >= 8 ? 'high' : v >= 7 ? 'moderate' : 'normal',
        clinicalSummaryLine: `HbA1c ${v} % → Glycémie moyenne estimée ${roundNum(gL, 2)} g/L (${roundNum(mmol, 1)} mmol/L)`,
      };
    },
  },
  {
    id: 'heart_score',
    title: 'Score HEART (Douleur thoracique aux urgences — Risque MACE à 6 semaines)',
    shortTitle: 'Score HEART',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Tri rapide de la douleur thoracique non traumatique aux urgences (History, ECG, Age, Risk factors, Troponin ; 0–10).',
    keywords: ['heart', 'douleur thoracique', 'sca', 'troponine', 'urgences', 'mace'],
    fields: [
      { id: 'h', label: 'H — Anamnèse / caractère suspect de la douleur', type: 'select', defaultValue: '1', options: [{ value: '0', label: '0 — Peu suspecte' }, { value: '1', label: '1 — Modérément suspecte' }, { value: '2', label: '2 — Très suspecte (typique angineuse)' }] },
      { id: 'e', label: 'E — ECG initial', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Normal' }, { value: '1', label: '1 — Trouble de repolarisation non spécifique (BBG, HVG, pace-maker…)' }, { value: '2', label: '2 — Sous-décalage ST significatif (≥ 1 mm)' }] },
      { id: 'age', label: 'A — Âge (< 45 : 0 | 45–64 : +1 | ≥ 65 : +2)', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 54, patientPrefillKey: 'age' },
      { id: 'r', label: 'R — Facteurs de risque CV (HTA, diabète, dyslipidémie, tabac, obésité, hérédité, athérome)', type: 'select', defaultValue: '1', options: [{ value: '0', label: '0 — Aucun facteur de risque' }, { value: '1', label: '1 — 1 ou 2 facteurs de risque' }, { value: '2', label: '2 — ≥ 3 facteurs de risque OU antécédent d’athérosclérose' }] },
      { id: 't', label: 'T — Troponine initiale', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — ≤ Limite normale (N)' }, { value: '1', label: '1 — > 1 à 3× N' }, { value: '2', label: '2 — > 3× N' }] },
    ],
    formulaText: 'Score HEART = H + E + A + R + T (0 à 10 points).',
    thresholdsText: '0–3 : Faible risque (MACE ~1,7 % — sortie rapide envisageable) | 4–6 : Risque intermédiaire (~16 % — UHCD/bilan) | 7–10 : Haut risque (~50–65 % — cardiologie/coro).',
    referenceText: 'Six AJ et al. Chest pain in the emergency room: value of the HEART score. Neth Heart J. 2008.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 54;
      const pAge = age >= 65 ? 2 : age >= 45 ? 1 : 0;
      const s = Number(inputs.h || 0) + Number(inputs.e || 0) + pAge + Number(inputs.r || 0) + Number(inputs.t || 0);
      const riskLevel: RiskLevel = s >= 7 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp =
        s >= 7 ? 'HAUT RISQUE (7–10, MACE ~50 %) — Hospitalisation cardiologique / stratégie invasive' : s >= 4 ? 'Risque INTERMÉDIAIRE (4–6, MACE ~12–17 %) — Surveillance et troponines répétées / imagerie' : 'Risque FAIBLE (0–3, MACE ~1,7 %) — Sortie avec suivi ambulatoire envisageable';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score HEART : ${s}/10 (${interp})`,
      };
    },
  },
  {
    id: 'hemorr2hages',
    title: 'Score HEMORR2HAGES (Risque hémorragique sous AVK)',
    shortTitle: 'HEMORR2HAGES',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Évaluation complète du risque hémorragique annuel sous warfarine/AVK intégrant le risque de chute et les antécédents hémorragiques (+2) (Gage 2006).',
    keywords: ['hemorr2hages', 'avk', 'warfarine', 'hémorragie', 'chute', 'fa'],
    fields: [
      { id: 'hep_ren', label: 'Insuffisance hépatique ou rénale (+1)', type: 'checkbox', defaultValue: false },
      { id: 'ethanol', label: 'Éthylisme chronique (+1)', type: 'checkbox', defaultValue: false },
      { id: 'malignite', label: 'Cancer actif (+1)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Âge > 75 ans (+1)', type: 'checkbox', defaultValue: false },
      { id: 'plaq', label: 'Thrombopénie ou dysfonction plaquettaire (+1)', type: 'checkbox', defaultValue: false },
      { id: 'rebleed', label: 'Antécédent d’hémorragie majeure (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'hta', label: 'Hypertension artérielle non contrôlée (+1)', type: 'checkbox', defaultValue: false },
      { id: 'anemie', label: 'Anémie (+1)', type: 'checkbox', defaultValue: false },
      { id: 'genetique', label: 'Facteur génétique CYP2C9 connu (+1)', type: 'checkbox', defaultValue: false },
      { id: 'chute', label: 'Risque élevé de chute ou pathologie neuropsychiatrique (+1)', type: 'checkbox', defaultValue: false },
      { id: 'avc', label: 'Antécédent d’AVC (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par facteur sauf antécédent hémorragique (+2) ; maximum 12 points.',
    thresholdsText: '0–1 : Faible (~2 %/an) | 2–3 : Intermédiaire (~5–8 %/an) | ≥ 4 : Élevé (≥ 10 %/an).',
    referenceText: 'Gage BF et al. Clinical classification schemes for predicting hemorrhage: results from the National Registry of Atrial Fibrillation. Am Heart J. 2006.',
    calculate: (inputs) => {
      let s = isChecked(inputs.rebleed) ? 2 : 0;
      ['hep_ren', 'ethanol', 'malignite', 'age', 'plaq', 'hta', 'anemie', 'genetique', 'chute', 'avc'].forEach((k) => {
        if (isChecked(inputs[k])) s += 1;
      });
      const riskLevel: RiskLevel = s >= 4 ? 'high' : s >= 2 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 12`,
        interpretation: s >= 4 ? 'Risque hémorragique ÉLEVÉ (≥ 4)' : s >= 2 ? 'Risque intermédiaire (2–3)' : 'Risque hémorragique faible (0–1)',
        riskLevel,
        clinicalSummaryLine: `Score HEMORR2HAGES : ${s}/12`,
      };
    },
  },
  {
    id: 'herdoo2',
    title: 'Score HERDOO2 (Arrêt ou poursuite des anticoagulants après MTEV non provoquée chez la femme)',
    shortTitle: 'HERDOO2',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Identification des femmes à faible risque de récidive après 5–12 mois d’anticoagulation pour TVP/EP idiopathique (Rodger et al. 2017).',
    keywords: ['herdoo2', 'mtev', 'tvp', 'ep', 'anticoagulant', 'récidive', 'femme'],
    fields: [
      { id: 'her', label: 'Hyperpigmentation, œdème (Edema) ou rougeur (Redness) d’un MI (+1)', type: 'checkbox', defaultValue: false },
      { id: 'd_dim', label: 'D-Dimères ≥ 250 µg/L sous anticoagulant (+1)', type: 'checkbox', defaultValue: false },
      { id: 'imc', label: 'Obésité : IMC ≥ 30 kg/m² (+1)', type: 'number', unit: 'kg/m²', min: 14, max: 70, step: 0.1, defaultValue: 25, patientPrefillKey: 'imc' },
      { id: 'age', label: 'Âge ≥ 65 ans (+1)', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 52, patientPrefillKey: 'age' },
    ],
    formulaText: 'Applicable uniquement chez la femme après 5–12 mois d’anticoagulation (chez l’homme, le risque reste élevé quel que soit le score).',
    thresholdsText: '0–1 point chez la femme : Faible risque de récidive (< 3 %/an) → arrêt de l’anticoagulation envisageable | ≥ 2 points : Poursuite au long cours recommandée.',
    referenceText: 'Rodger MA et al. Validating the HERDOO2 rule to guide treatment duration for women with unprovoked venous thrombosis. BMJ. 2017.',
    calculate: (inputs) => {
      const imc = parseNum(inputs.imc) ?? 25;
      const age = parseNum(inputs.age) ?? 52;
      const s =
        (isChecked(inputs.her) ? 1 : 0) +
        (isChecked(inputs.d_dim) ? 1 : 0) +
        (imc >= 30 ? 1 : 0) +
        (age >= 65 ? 1 : 0);
      const riskLevel: RiskLevel = s >= 2 ? 'high' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 4`,
        interpretation: s <= 1 ? 'Femme avec HERDOO2 ≤ 1 — Faible risque de récidive : arrêt des anticoagulants envisageable' : 'HERDOO2 ≥ 2 — Risque élevé de récidive : maintien d’une anticoagulation prolongée recommandé',
        riskLevel,
        clinicalSummaryLine: `Score HERDOO2 : ${s}/4 (${s <= 1 ? 'arrêt envisageable chez la femme' : 'poursuite recommandée'})`,
      };
    },
  },
  {
    id: 'hestia',
    title: 'Critères Hestia (Traitement ambulatoire d’une Embolie Pulmonaire)',
    shortTitle: 'Hestia (EP ambulatoire)',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Liste de 11 contre-indications cliniques et sociales excluant une prise en charge ambulatoire d’une EP aiguë (Zondag et al. 2011).',
    keywords: ['hestia', 'embolie pulmonaire', 'ambulatoire', 'ep', 'sortie'],
    fields: [
      { id: 'c1', label: '1. Instabilité hémodynamique (PAS < 100, FC > 100, thrombolyse ou USI requise)', type: 'checkbox', defaultValue: false },
      { id: 'c2', label: '2. Thrombolyse ou embolectomie nécessaire', type: 'checkbox', defaultValue: false },
      { id: 'c3', label: '3. Hémorragie active ou haut risque hémorragique (chirurgie < 2 sem, AVC < 1 mois, plaq < 75 G/L…)', type: 'checkbox', defaultValue: false },
      { id: 'c4', label: '4. Oxygénothérapie nécessaire > 24 h pour SpO2 > 90 %', type: 'checkbox', defaultValue: false },
      { id: 'c5', label: '5. EP survenue sous traitement anticoagulant efficace', type: 'checkbox', defaultValue: false },
      { id: 'c6', label: '6. Douleur sévère nécessitant morphiniques IV > 24 h', type: 'checkbox', defaultValue: false },
      { id: 'c7', label: '7. Raison médicale ou sociale imposant l’hospitalisation > 24 h', type: 'checkbox', defaultValue: false },
      { id: 'c8', label: '8. Clairance créatinine < 30 mL/min (Cockcroft)', type: 'checkbox', defaultValue: false },
      { id: 'c9', label: '9. Insuffisance hépatique sévère', type: 'checkbox', defaultValue: false },
      { id: 'c10', label: '10. Grossesse en cours', type: 'checkbox', defaultValue: false },
      { id: 'c11', label: '11. Antécédent documenté de thrombopénie induite par l’héparine (TIH)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score = nombre de critères positifs (0 à 11).',
    thresholdsText: '0 critère : Éligible au traitement ambulatoire | ≥ 1 critère : Hospitalisation recommandée.',
    referenceText: 'Zondag W et al. Outpatient treatment in patients with acute pulmonary embolism: the Hestia Study. J Thromb Haemost. 2011.',
    calculate: (inputs) => {
      let n = 0;
      for (let i = 1; i <= 11; i++) if (isChecked(inputs[`c${i}`])) n++;
      return {
        valid: true,
        primaryValue: n === 0 ? '0 critère (Éligible)' : `${n} critère(s) présent(s)`,
        interpretation: n === 0 ? 'HESTIA NÉGATIF (0/11) — Traitement ambulatoire de l’EP possible sous réserve de filière organisée' : `HESTIA POSITIF (${n}/11) — Hospitalisation recommandée`,
        riskLevel: n === 0 ? 'normal' : 'high',
        clinicalSummaryLine: `Critères Hestia (EP) : ${n}/11 (${n === 0 ? 'ambulatoire possible' : 'hospitalisation'})`,
      };
    },
  },
  {
    id: 'higham',
    title: 'Score de Higham (Quantification des ménorragies)',
    shortTitle: 'Score de Higham',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Évaluation semi-quantitative de l’abondance des saignements menstruels sur un cycle (Higham et al. 1990).',
    keywords: ['higham', 'ménorragies', 'règles abondantes', 'gynécologie', 'anémie'],
    fields: [
      { id: 'serv_leg', label: 'Serviettes hygiéniques légèrement tachées (×1 pt)', type: 'number', min: 0, max: 100, defaultValue: 4 },
      { id: 'serv_moy', label: 'Serviettes moyennement tachées (×5 pts)', type: 'number', min: 0, max: 100, defaultValue: 6 },
      { id: 'serv_sat', label: 'Serviettes complètement saturées (×20 pts)', type: 'number', min: 0, max: 100, defaultValue: 2 },
      { id: 'tamp_leg', label: 'Tampons légèrement tachés (×1 pt)', type: 'number', min: 0, max: 100, defaultValue: 0 },
      { id: 'tamp_moy', label: 'Tampons moyennement tachés (×5 pts)', type: 'number', min: 0, max: 100, defaultValue: 0 },
      { id: 'tamp_sat', label: 'Tampons complètement saturés (×10 pts)', type: 'number', min: 0, max: 100, defaultValue: 0 },
      { id: 'caillots_petits', label: 'Petits caillots / débordements (~pièce 1€) (×1 pt)', type: 'number', min: 0, max: 50, defaultValue: 0 },
      { id: 'caillots_gros', label: 'Gros caillots / débordements majeurs (×5 pts)', type: 'number', min: 0, max: 50, defaultValue: 0 },
    ],
    formulaText: 'Score = Σ (protections × pondération) + caillots.',
    thresholdsText: '< 100 : Flux menstruel normal (< 80 mL) | ≥ 100 : Ménorragies confirmées (> 80 mL/cycle) | > 150 : Ménorragies sévères.',
    referenceText: 'Higham JM et al. Assessment of menstrual blood loss using a pictorial chart. Br J Obstet Gynaecol. 1990.',
    calculate: (inputs) => {
      const s =
        1 * (parseNum(inputs.serv_leg) ?? 0) +
        5 * (parseNum(inputs.serv_moy) ?? 0) +
        20 * (parseNum(inputs.serv_sat) ?? 0) +
        1 * (parseNum(inputs.tamp_leg) ?? 0) +
        5 * (parseNum(inputs.tamp_moy) ?? 0) +
        10 * (parseNum(inputs.tamp_sat) ?? 0) +
        1 * (parseNum(inputs.caillots_petits) ?? 0) +
        5 * (parseNum(inputs.caillots_gros) ?? 0);
      const riskLevel: RiskLevel = s >= 150 ? 'high' : s >= 100 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${Math.round(s)} pts`,
        interpretation: s >= 100 ? 'Score ≥ 100 — Ménorragies objectivées (> 80 mL/cycle, rechercher anémie / cause organique ou hémostase)' : 'Score < 100 — Flux menstruel normal',
        riskLevel,
        clinicalSummaryLine: `Score de Higham : ${Math.round(s)} pts (${s >= 100 ? 'ménorragies ≥ 100' : 'normal'})`,
      };
    },
  },
  {
    id: 'hlh_2004',
    title: 'Critères HLH-2004 (Lymphohistiocytose hémophagocytaire / SAM)',
    shortTitle: 'HLH-2004',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Critères diagnostiques internationaux (Henter et al. 2007) de la lymphohistiocytose hémophagocytaire / syndrome d’activation macrophagique (≥ 5/8 requis).',
    keywords: ['hlh', 'sam', 'hémophagocytose', 'ferritine', 'splénomégalie', 'hématologie'],
    fields: [
      { id: 'c1', label: '1. Fièvre ≥ 38,5 °C prolongée', type: 'checkbox', defaultValue: false },
      { id: 'c2', label: '2. Splénomégalie', type: 'checkbox', defaultValue: false },
      { id: 'c3', label: '3. Cytopénies ≥ 2 lignées (Hb < 9 g/dL, Plaq < 100 G/L, PNN < 1,0 G/L)', type: 'checkbox', defaultValue: false },
      { id: 'c4', label: '4. Hypertriglycéridémie (≥ 3 mmol/L) ET/OU Hypofibrinogénémie (≤ 1,5 g/L)', type: 'checkbox', defaultValue: false },
      { id: 'c5', label: '5. Hémophagocytose (moelle osseuse, rate ou ganglion) sans signe de malignité', type: 'checkbox', defaultValue: false },
      { id: 'c6', label: '6. Activité des cellules NK basse ou nulle', type: 'checkbox', defaultValue: false },
      { id: 'c7', label: '7. Ferritinémie ≥ 500 µg/L', type: 'checkbox', defaultValue: false },
      { id: 'c8', label: '8. CD25 soluble (sIL-2Rα) ≥ 2400 U/mL', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Nombre de critères clinico-biologiques positifs sur 8.',
    thresholdsText: '≥ 5 / 8 critères (ou mutation génétique familiale PRF1/UNC13D…) : Diagnostic de HLH retenu.',
    referenceText: 'Henter JI et al. HLH-2004: Diagnostic and therapeutic guidelines for hemophagocytic lymphohistiocytosis. Pediatr Blood Cancer. 2007.',
    calculate: (inputs) => {
      let n = 0;
      for (let i = 1; i <= 8; i++) if (isChecked(inputs[`c${i}`])) n++;
      const riskLevel: RiskLevel = n >= 5 ? 'high' : n >= 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${n} / 8 critères`,
        interpretation: n >= 5 ? '≥ 5/8 critères — Diagnostic de HLH / SAM positif (avis hémato/réanimation urgent)' : 'Critères HLH-2004 incomplets (< 5/8 — comparer avec HScore)',
        riskLevel,
        clinicalSummaryLine: `Critères HLH-2004 : ${n}/8`,
      };
    },
  },
  {
    id: 'hoehn_yahr',
    title: 'Stades de Hoehn et Yahr modifiés (Maladie de Parkinson)',
    shortTitle: 'Hoehn & Yahr',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Stadification évolutive globale de la maladie de Parkinson idiopathique (Stades 0 à 5).',
    keywords: ['hoehn', 'yahr', 'parkinson', 'neurologie', 'handicap'],
    fields: [
      {
        id: 'stade',
        label: 'Stade clinique moteur',
        type: 'radio',
        defaultValue: '2',
        options: [
          { value: '0', label: 'Stade 0 — Aucun signe parkinsonien' },
          { value: '1', label: 'Stade 1 — Atteinte strictement unilatérale' },
          { value: '1.5', label: 'Stade 1,5 — Atteinte unilatérale et axiale' },
          { value: '2', label: 'Stade 2 — Atteinte bilatérale sans trouble de l’équilibre' },
          { value: '2.5', label: 'Stade 2,5 — Bilatérale légère avec récupération au test de rétropulsion (pull test)' },
          { value: '3', label: 'Stade 3 — Bilatérale légère à modérée avec instabilité posturale, autonome' },
          { value: '4', label: 'Stade 4 — Handicap sévère ; marche ou station debout encore possibles sans aide' },
          { value: '5', label: 'Stade 5 — Confinement au fauteuil roulant ou au lit sans aide' },
        ],
      },
    ],
    formulaText: 'Échelle ordinale de 0 à 5.',
    thresholdsText: 'Stades 1–2 : Débutant | Stade 3 : Instabilité posturale (risque de chute) | Stades 4–5 : Dépendance avancée.',
    referenceText: 'Hoehn MM, Yahr MD. Parkinsonism: onset, progression and mortality. Neurology. 1967.',
    calculate: (inputs) => {
      const s = String(inputs.stade || '2');
      const num = Number(s);
      const riskLevel: RiskLevel = num >= 4 ? 'high' : num >= 2.5 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `Stade ${s}`,
        interpretation: num >= 4 ? 'Stade avancé — Dépendance motrice sévère' : num >= 3 ? 'Apparition de l’instabilité posturale (risque de chutes)' : 'Atteinte sans trouble de l’équilibre',
        riskLevel,
        clinicalSummaryLine: `Parkinson — Stade de Hoehn & Yahr : ${s}`,
      };
    },
  },
  {
    id: 'hoen_meningite',
    title: 'Score de Hoen (Distinction méningite bactérienne vs virale)',
    shortTitle: 'Hoen (Méningite)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Modèle logistique de Hoen et al. (1995) estimant la probabilité d’étiologie bactérienne devant une méningite aiguë.',
    keywords: ['hoen', 'méningite', 'lcr', 'bactérienne', 'virale', 'ponction lombaire'],
    fields: [
      { id: 'pnn_lcr', label: 'Polynucléaires neutrophiles dans le LCR (/mm³)', type: 'number', unit: '/mm³', min: 0, max: 100000, defaultValue: 180 },
      { id: 'prot_lcr', label: 'Protéinorachie', type: 'number', unit: 'g/L', min: 0.1, max: 15, step: 0.05, defaultValue: 1.4 },
      { id: 'gly_rapport', label: 'Rapport Glycorachie / Glycémie', type: 'number', min: 0.01, max: 1.5, step: 0.05, defaultValue: 0.35 },
      { id: 'gb_sang', label: 'Leucocytes sanguins (G/L)', type: 'number', unit: 'G/L', min: 0.5, max: 100, step: 0.5, defaultValue: 14 },
    ],
    formulaText: 'L = 2,29×10⁻³ × PNN_LCR + 2,79×Protéinorachie − 3,48×(Glycorachie/Glycémie) + 0,11×GB_sang − 3,52 ; p = e^L / (1 + e^L).',
    thresholdsText: 'p ≥ 10 % (0,10) : Méningite bactérienne possible → antibiothérapie probabiliste immédiate (sans délai).',
    referenceText: 'Hoen B et al. Multivariate approach to differential diagnosis of acute meningitis. Eur J Clin Microbiol Infect Dis. 1995.',
    calculate: (inputs) => {
      const pnn = parseNum(inputs.pnn_lcr);
      const prot = parseNum(inputs.prot_lcr);
      const ratio = parseNum(inputs.gly_rapport);
      const gb = parseNum(inputs.gb_sang);
      if (pnn === null || prot === null || ratio === null || gb === null) return invalidResult('Renseigner les 4 paramètres LCR/sang.');
      const l = 0.00229 * pnn + 2.79 * prot - 3.48 * ratio + 0.11 * gb - 3.52;
      const p = (Math.exp(l) / (1 + Math.exp(l))) * 100;
      const riskLevel: RiskLevel = p >= 50 ? 'high' : p >= 10 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(p, 1)} %`,
        unit: '%',
        interpretation: p >= 10 ? 'Probabilité ≥ 10 % — Ne pas récuser une méningite bactérienne (antibiothérapie urgente si tableau compatible)' : 'Probabilité < 10 % (en faveur d’une méningite virale)',
        riskLevel,
        clinicalSummaryLine: `Score de Hoen (méningite bactérienne) : p = ${roundNum(p, 1)} %`,
      };
    },
  },
  {
    id: 'homa_ir',
    title: 'Indice HOMA-IR (Évaluation de l’insulinorésistance)',
    shortTitle: 'HOMA-IR',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Quantification de l’insulinorésistance basale à jeun à partir de la glycémie et de l’insulinémie (Matthews et al. 1985).',
    keywords: ['homa-ir', 'insulinorésistance', 'insuline', 'glycémie', 'sopk', 'diabète'],
    fields: [
      { id: 'glyc_mmol', label: 'Glycémie à jeun (mmol/L ; ex: 5,5 mmol/L = 1,0 g/L)', type: 'number', unit: 'mmol/L', min: 1.5, max: 30, step: 0.1, defaultValue: 5.4 },
      { id: 'insuline', label: 'Insulinémie à jeun (mUI/L ou µUI/mL)', type: 'number', unit: 'mUI/L', min: 0.5, max: 250, step: 0.5, defaultValue: 12 },
    ],
    formulaText: 'HOMA-IR = [Glycémie (mmol/L) × Insulinémie (mUI/L)] / 22,5.',
    thresholdsText: '< 2,0 : Sensibilité normale à l’insuline | 2,0–2,5 : Zone limite | > 2,5 : Insulinorésistance significative.',
    referenceText: 'Matthews DR et al. Homeostasis model assessment: insulin resistance and beta-cell function. Diabetologia. 1985.',
    calculate: (inputs) => {
      const g = parseNum(inputs.glyc_mmol);
      const ins = parseNum(inputs.insuline);
      if (!g || !ins) return invalidResult('Renseigner glycémie et insulinémie.');
      const homa = (g * ins) / 22.5;
      const riskLevel: RiskLevel = homa > 2.5 ? 'high' : homa >= 2 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: roundNum(homa, 2),
        interpretation: homa > 2.5 ? 'Insulinorésistance affirmée (> 2,5)' : homa >= 2 ? 'Zone limite (2,0–2,5)' : 'Sensibilité normale à l’insuline (< 2,0)',
        riskLevel,
        clinicalSummaryLine: `Indice HOMA-IR : ${roundNum(homa, 2)}`,
      };
    },
  },
  {
    id: 'hope_score',
    title: 'Score HOPE (Survie arrêt cardiaque hypothermique avant ECLS / ECMO)',
    shortTitle: 'Score HOPE (ECLS)',
    category: 'urgences_rea',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation de la probabilité de survie hospitalière avec réchauffement par circulation extracorporelle (ECMO/ECLS) après arrêt cardiaque en hypothermie accidentelle (Pasquier 2018).',
    keywords: ['hope', 'hypothermie', 'ecmo', 'ecls', 'avalanche', 'noyade', 'arrêt cardiaque'],
    fields: [
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 1, max: 100, defaultValue: 40, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'asphyxie', label: 'Mécanisme lié à une asphyxie (avalanche avec voies obstruées / noyade par immersion)', type: 'checkbox', defaultValue: false },
      { id: 'rcp_min', label: 'Durée de RCP avant démarrage ECLS', type: 'number', unit: 'min', min: 1, max: 400, defaultValue: 60 },
      { id: 'temp', label: 'Température centrale à l’admission', type: 'number', unit: '°C', min: 12, max: 35, step: 0.1, defaultValue: 26, patientPrefillKey: 'temp' },
      { id: 'k', label: 'Kaliémie à l’admission', type: 'number', unit: 'mmol/L', min: 1.5, max: 18, step: 0.1, defaultValue: 4.5 },
    ],
    formulaText: 'x = 2,44 − 1,55×(Homme) − 1,95×(Asphyxie) − 0,0191×Âge − 2,07×ln(K+) − 0,573×ln(Durée_RCP) + 0,937×Temp_°C − 0,0247×Temp_°C² ; Survie = e^x / (1 + e^x).',
    thresholdsText: 'Survie HOPE ≥ 10 % : Poursuite du réchauffement extracorporel par ECMO fortement justifiée | < 10 % : Pronostic très péjoratif.',
    referenceText: 'Pasquier M et al. Hypothermia outcome prediction after extracorporeal life support for hypothermic cardiac arrest patients: The HOPE score. Resuscitation. 2018.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const rcp = parseNum(inputs.rcp_min);
      const temp = parseNum(inputs.temp);
      const k = parseNum(inputs.k);
      if (!age || !rcp || !temp || !k) return invalidResult('Renseigner toutes les variables.');
      const male = inputs.sexe !== 'F' ? 1 : 0;
      const asph = isChecked(inputs.asphyxie) ? 1 : 0;
      const x =
        2.44 -
        1.55 * male -
        1.95 * asph -
        0.0191 * age -
        2.07 * Math.log(k) -
        0.573 * Math.log(rcp) +
        0.937 * temp -
        0.0247 * temp * temp;
      const p = (Math.exp(x) / (1 + Math.exp(x))) * 100;
      const riskLevel: RiskLevel = p < 10 ? 'high' : p < 30 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(p, 1)} % survie`,
        unit: '%',
        interpretation: p >= 10 ? 'Probabilité de survie HOPE ≥ 10 % — Indication retenue pour ECLS / ECMO' : 'Probabilité de survie HOPE < 10 % — Pronostic très défavorable',
        riskLevel,
        clinicalSummaryLine: `Score HOPE (ECLS hypothermie) : survie estimée ${roundNum(p, 1)} %`,
      };
    },
  },
  {
    id: 'had_scale',
    title: 'Échelle HAD (Hospital Anxiety and Depression Scale — Zigmond & Snaith)',
    shortTitle: 'Échelle HAD',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Auto-questionnaire en 14 items (7 Anxiété + 7 Dépression) validé en médecine somatique et psychiatrie (0–21 par sous-score).',
    keywords: ['had', 'hads', 'anxiété', 'dépression', 'psychiatrie', 'zigmond'],
    fields: [
      { id: 'a1', label: 'A1. Je me sens tendu(e) ou énervé(e) (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'a2', label: 'A2. J’ai une sensation de peur comme si quelque chose d’horrible allait arriver (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'a3', label: 'A3. Je me fais du souci (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'a4', label: 'A4. Difficulté à rester tranquillement assis(e) et me sentir détendu(e) (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'a5', label: 'A5. Sensation de peur / estomac noué (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'a6', label: 'A6. J’ai la bougeotte et n’arrive pas à tenir en place (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'a7', label: 'A7. Sensations soudaines de panique (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'd1', label: 'D1. Perte de plaisir pour ce qui me plaisait avant (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'd2', label: 'D2. Difficulté à rire et voir le bon côté des choses (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'd3', label: 'D3. Manque de bonne humeur (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'd4', label: 'D4. Impression de fonctionner au ralenti (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'd5', label: 'D5. Perte d’intérêt pour mon apparence (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'd6', label: 'D6. Moins de joie à l’idée de faire certaines choses (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'd7', label: 'D7. Difficulté à apprécier un bon livre/émission/radio (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
    ],
    formulaText: 'Sous-score Anxiété (A : 0–21) et sous-score Dépression (D : 0–21) ; Total 0–42.',
    thresholdsText: 'Par sous-score : ≤ 7 Absence | 8–10 Symptomatologie douteuse | ≥ 11 Symptomatologie certaine.',
    referenceText: 'Zigmond AS, Snaith RP. The hospital anxiety and depression scale. Acta Psychiatr Scand. 1983.',
    calculate: (inputs) => {
      let a = 0;
      let d = 0;
      for (let i = 1; i <= 7; i++) {
        a += Math.min(3, Math.max(0, Math.round(parseNum(inputs[`a${i}`]) ?? 0)));
        d += Math.min(3, Math.max(0, Math.round(parseNum(inputs[`d${i}`]) ?? 0)));
      }
      const maxSub = Math.max(a, d);
      const riskLevel: RiskLevel = maxSub >= 11 ? 'high' : maxSub >= 8 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `A = ${a}/21 | D = ${d}/21`,
        interpretation: `Anxiété : ${a >= 11 ? 'certaine' : a >= 8 ? 'douteuse' : 'absente'} | Dépression : ${d >= 11 ? 'certaine' : d >= 8 ? 'douteuse' : 'absente'}`,
        riskLevel,
        clinicalSummaryLine: `Échelle HAD : Anxiété ${a}/21, Dépression ${d}/21 (Total ${a + d}/42)`,
      };
    },
  },
  {
    id: 'house_brackmann',
    title: 'Classification de House et Brackmann (Paralysie faciale périphérique)',
    shortTitle: 'House-Brackmann',
    category: 'sedation_neuro_psy',
    type: 'scale',
    description: 'Gradation clinique de la sévérité d’une paralysie faciale (Grades I à VI).',
    keywords: ['house-brackmann', 'paralysie faciale', 'orl', 'neurologie', 'lagophtalmie'],
    fields: [
      {
        id: 'grade',
        label: 'Degré d’atteinte motrice faciale',
        type: 'radio',
        defaultValue: 'III',
        options: [
          { value: 'I', label: 'Grade I — Fonction faciale normale et symétrique' },
          { value: 'II', label: 'Grade II — Dysfonction légère : asymétrie discrète à l’effort, fermeture palpébrale complète sans effort' },
          { value: 'III', label: 'Grade III — Dysfonction modérée : asymétrie nette non défigurante, fermeture oculaire complète avec effort' },
          { value: 'IV', label: 'Grade IV — Dysfonction moyennement sévère : asymétrie évidente, fermeture palpébrale incomplète (risque cornéen)' },
          { value: 'V', label: 'Grade V — Dysfonction sévère : mouvements à peine perceptibles, asymétrie au repos' },
          { value: 'VI', label: 'Grade VI — Paralysie totale (aucun mouvement, hypotonie majeure)' },
        ],
      },
    ],
    formulaText: 'Grades I à VI.',
    thresholdsText: 'Grades IV–VI : Protection oculaire systématique (larmes artificielles, pommade vitamine A, pansement occlusif nocturne) pour éviter la kératite d’exposition.',
    referenceText: 'House JW, Brackmann DE. Facial nerve grading system. Otolaryngol Head Neck Surg. 1985.',
    calculate: (inputs) => {
      const g = String(inputs.grade || 'III');
      const high = ['IV', 'V', 'VI'].includes(g);
      return {
        valid: true,
        primaryValue: `Grade ${g}`,
        interpretation: high ? 'Fermeture palpébrale incomplète / paralysie sévère — Protection cornéenne urgente requise' : `Paralysie faciale Grade ${g} (occlusion palpébrale possible)`,
        riskLevel: high ? 'high' : g === 'III' ? 'moderate' : 'low',
        clinicalSummaryLine: `Paralysie faciale (House-Brackmann) : Grade ${g}`,
      };
    },
  },
  {
    id: 'hscore',
    title: 'HScore (Probabilité de Syndrome d’Activation Macrophagique — Fardet 2014)',
    shortTitle: 'HScore (SAM)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Calcul de la probabilité diagnostique d’un syndrome hémophagocytaire réactionnel / SAM chez l’adulte (Fardet et al. 2014).',
    keywords: ['hscore', 'sam', 'hlh', 'activation macrophagique', 'ferritine', 'triglycérides'],
    fields: [
      { id: 'immuno', label: 'Immunodépression connue (VIH, chimiothérapie, greffe…) (+18)', type: 'checkbox', defaultValue: false },
      { id: 'fievre', label: 'Température maximale', type: 'select', defaultValue: '33', options: [{ value: '0', label: '< 38,4 °C (0)' }, { value: '33', label: '38,4–39,4 °C (+33)' }, { value: '49', label: '> 39,4 °C (+49)' }] },
      { id: 'organo', label: 'Organomégalie (hépatomégalie / splénomégalie)', type: 'select', defaultValue: '23', options: [{ value: '0', label: 'Aucune (0)' }, { value: '23', label: 'Hépatomégalie OU splénomégalie (+23)' }, { value: '38', label: 'Hépatomégalie ET splénomégalie (+38)' }] },
      { id: 'cytop', label: 'Nombre de cytopénies (Hb ≤ 9,2, GB ≤ 5,0, Plaq ≤ 110)', type: 'select', defaultValue: '24', options: [{ value: '0', label: '1 lignée (0)' }, { value: '24', label: '2 lignées (+24)' }, { value: '34', label: '3 lignées (+34)' }] },
      { id: 'ferrit', label: 'Ferritinémie', type: 'select', defaultValue: '35', options: [{ value: '0', label: '< 2000 µg/L (0)' }, { value: '35', label: '2000–6000 µg/L (+35)' }, { value: '50', label: '> 6000 µg/L (+50)' }] },
      { id: 'tg', label: 'Triglycérides', type: 'select', defaultValue: '44', options: [{ value: '0', label: '< 1,5 mmol/L (0)' }, { value: '44', label: '1,5–4,0 mmol/L (+44)' }, { value: '64', label: '> 4,0 mmol/L (+64)' }] },
      { id: 'fibri', label: 'Fibrinogène (≤ 2,5 g/L : +30)', type: 'radio', defaultValue: '0', options: [{ value: '0', label: '> 2,5 g/L (0)' }, { value: '30', label: '≤ 2,5 g/L (+30)' }] },
      { id: 'asat', label: 'ASAT (≥ 30 UI/L : +19)', type: 'radio', defaultValue: '19', options: [{ value: '0', label: '< 30 UI/L (0)' }, { value: '19', label: '≥ 30 UI/L (+19)' }] },
      { id: 'hemophago', label: 'Images d’hémophagocytose au myélogramme (+35)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de 0 à 337 points ; seuil optimal diagnostique = 169.',
    thresholdsText: '< 140 : Probabilité faible (< 15 %) | 169 : Seuil diagnostic (Se 93 %, Sp 86 %, prob. ~50 %) | ≥ 200 : Probabilité > 88 % | ≥ 250 : > 99 %.',
    referenceText: 'Fardet L et al. Development and validation of the HScore for the diagnosis of reactive hemophagocytic syndrome. Arthritis Rheumatol. 2014.',
    calculate: (inputs) => {
      const s =
        (isChecked(inputs.immuno) ? 18 : 0) +
        Number(inputs.fievre || 0) +
        Number(inputs.organo || 0) +
        Number(inputs.cytop || 0) +
        Number(inputs.ferrit || 0) +
        Number(inputs.tg || 0) +
        Number(inputs.fibri || 0) +
        Number(inputs.asat || 0) +
        (isChecked(inputs.hemophago) ? 35 : 0);
      const prob = (1 / (1 + Math.exp(-(0.068 * s - 11.4)))) * 100;
      const riskLevel: RiskLevel = s >= 169 ? 'high' : s >= 130 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} pts (prob. ~${roundNum(prob, 0)} %)`,
        interpretation: s >= 169 ? 'HScore ≥ 169 — Forte probabilité de SAM / HLH réactionnel' : 'HScore < 169 — Probabilité plus modérée ou faible de SAM',
        riskLevel,
        clinicalSummaryLine: `HScore (SAM) : ${s}/337 (probabilité ~${roundNum(prob, 0)} %)`,
      };
    },
  },
  {
    id: 'hypothermie_classif',
    title: 'Classifications des Hypothermies (Stade Suisse I–V)',
    shortTitle: 'Hypothermie (Stades)',
    category: 'urgences_rea',
    type: 'scale',
    supportsVitalAutoFill: true,
    description: 'Classification clinique suisse de l’hypothermie accidentelle permettant de classer la gravité même en l’absence de thermomètre central fiable.',
    keywords: ['hypothermie', 'stade suisse', 'froid', 'réanimation', 'avalanche'],
    fields: [
      { id: 'temp', label: 'Température centrale (°C, si mesurée)', type: 'number', unit: '°C', min: 12, max: 37, step: 0.5, defaultValue: 31, patientPrefillKey: 'temp' },
      {
        id: 'clin',
        label: 'Tableau clinique (Stade Suisse)',
        type: 'radio',
        defaultValue: '2',
        options: [
          { value: '1', label: 'Stade HT I — Conscient, frissons intenses (35 à 32 °C)' },
          { value: '2', label: 'Stade HT II — Troubles de conscience, disparition des frissons (32 à 28 °C)' },
          { value: '3', label: 'Stade HT III — Inconscient, signes vitaux présents mais très ralentis (28 à 24 °C)' },
          { value: '4', label: 'Stade HT IV — Mort apparente, arrêt cardiorespiratoire (< 24 °C)' },
          { value: '5', label: 'Stade HT V — Décès par hypothermie irréversible (< 13,7 °C / K+ > 12 mmol/L / thorax gelé)' },
        ],
      },
    ],
    formulaText: 'Stades suisses HT I à HT V (Durrer / Pasquier).',
    thresholdsText: 'HT I : réchauffement externe actif | HT II : réchauffement mini-invasif, manipuler prudemment (risque FV) | HT III–IV : ECMO/ECLS si disponible.',
    referenceText: 'Brown DJ et al. Accidental hypothermia. N Engl J Med. 2012 ; Paal P et al. Resuscitation.',
    calculate: (inputs) => {
      const st = String(inputs.clin || '2');
      const riskLevel: RiskLevel = Number(st) >= 3 ? 'high' : st === '2' ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `Stade Suisse HT ${st}`,
        interpretation: Number(st) >= 3 ? 'Hypothermie sévère / ACR — Manipulation douce, transfert vers centre avec ECLS / ECMO' : st === '2' ? 'Hypothermie modérée (HT II) — Risque d’arythmie ventriculaire au réchauffement' : 'Hypothermie légère (HT I) — Réchauffement externe actif',
        riskLevel,
        clinicalSummaryLine: `Hypothermie : Stade Suisse HT ${st} (T° ${inputs.temp ?? 'NC'} °C)`,
      };
    },
  },
  {
    id: 'hypothermie_vitaux',
    title: 'Hypothermie — Signes vitaux & Conduite selon Température',
    shortTitle: 'Hypothermie (Vitaux)',
    category: 'urgences_rea',
    type: 'reference',
    supportsVitalAutoFill: true,
    description: 'Aide à l’interprétation de la fréquence cardiaque, ECG (onde J d’Osborn) et constantes en fonction de l’hypothermie centrale.',
    keywords: ['hypothermie', 'osborn', 'bradycardie', 'température', 'réanimation'],
    fields: [
      { id: 'temp', label: 'Température centrale', type: 'number', unit: '°C', min: 14, max: 37, step: 0.1, defaultValue: 30, patientPrefillKey: 'temp' },
      { id: 'fc', label: 'Fréquence cardiaque constatée', type: 'number', unit: 'bpm', min: 5, max: 200, defaultValue: 48, patientPrefillKey: 'fc' },
    ],
    formulaText: 'En hypothermie, la FC physiologique diminue d’environ 50 % à 28 °C (bradycardie sinusale adaptative ne nécessitant pas d’atropine ni d’entraînement).',
    thresholdsText: '< 32 °C : apparition onde J d’Osborn à l’ECG ; < 28 °C : risque majeur de fibrillation ventriculaire (FV) ; < 30 °C : espacer adrénaline et max 3 CEE avant réchauffement.',
    referenceText: 'ERC Guidelines 2021 — Cardiac arrest in special circumstances (Hypothermia).',
    calculate: (inputs) => {
      const t = parseNum(inputs.temp) ?? 30;
      const fc = parseNum(inputs.fc) ?? 48;
      const riskLevel: RiskLevel = t < 28 ? 'high' : t < 32 ? 'moderate' : 'low';
      const notes = [
        t < 32 ? 'Onde J d’Osborn fréquente à l’ECG' : 'Onde J rare > 32 °C',
        t < 30 ? 'Myocarde irritable : limiter les manœuvres brusques, pas de drogues vasoactives répétées sous 30 °C si ACR' : 'Réponse conservée aux catécholamines',
        `FC mesurée ${fc} bpm : bradycardie attendue si hypothermie (ne pas traiter par atropine si bien tolérée)`,
      ];
      return {
        valid: true,
        primaryValue: `${roundNum(t, 1)} °C`,
        interpretation: t < 28 ? 'Hypothermie sévère (< 28 °C) — Risque majeur de FV spontanée, réchauffement actif invasif / ECMO' : t < 32 ? 'Hypothermie modérée (28–32 °C)' : 'Hypothermie légère (32–35 °C)',
        riskLevel,
        details: notes,
        clinicalSummaryLine: `Hypothermie ${roundNum(t, 1)} °C, FC ${fc} bpm`,
      };
    },
  },

  // =========================================================================
  // I (19)
  // =========================================================================
  {
    id: 'iadl_lawton',
    title: 'Échelle IADL de Lawton (Activités instrumentales de la vie quotidienne)',
    shortTitle: 'IADL (Lawton)',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Évaluation de l’autonomie instrumentale gériatrique sur 4 items simplifiés (PAQUID) ou 8 items complets (Lawton & Brody).',
    keywords: ['iadl', 'lawton', 'paquid', 'gériatrie', 'autonomie', 'démence'],
    fields: [
      { id: 'tel', label: '1. Utiliser le téléphone (autonome = 1)', type: 'checkbox', defaultValue: true },
      { id: 'transp', label: '2. Utiliser les moyens de transport (autonome = 1)', type: 'checkbox', defaultValue: true },
      { id: 'meds', label: '3. Gérer ses médicaments (autonome = 1)', type: 'checkbox', defaultValue: true },
      { id: 'finances', label: '4. Gérer son budget / finances (autonome = 1)', type: 'checkbox', defaultValue: true },
      { id: 'courses', label: '5. Faire ses courses (autonome = 1)', type: 'checkbox', defaultValue: true },
      { id: 'repas', label: '6. Préparer les repas (autonome = 1)', type: 'checkbox', defaultValue: true },
      { id: 'menage', label: '7. Entretien ménager (autonome = 1)', type: 'checkbox', defaultValue: true },
      { id: 'linge', label: '8. Faire la lessive (autonome = 1)', type: 'checkbox', defaultValue: true },
    ],
    formulaText: 'Score complet de 0 à 8 ; score simplifié PAQUID sur les 4 premiers items (0 à 4).',
    thresholdsText: '4-IADL < 4/4 (dépendance sur ≥ 1 item parmi téléphone, transports, médicaments, budget) : marqueur précoce de trouble cognitif / perte d’autonomie.',
    referenceText: 'Lawton MP, Brody EM. Assessment of older people: self-maintaining and instrumental activities of daily living. Gerontologist. 1969.',
    calculate: (inputs) => {
      const paquid = ['tel', 'transp', 'meds', 'finances'].filter((k) => isChecked(inputs[k])).length;
      const total = paquid + ['courses', 'repas', 'menage', 'linge'].filter((k) => isChecked(inputs[k])).length;
      const riskLevel: RiskLevel = paquid <= 2 ? 'high' : total < 8 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${total} / 8 (4-IADL: ${paquid}/4)`,
        interpretation: total === 8 ? 'Autonomie instrumentale complète' : `Dépendance sur ${8 - total} domaine(s) (4-IADL PAQUID = ${paquid}/4)`,
        riskLevel,
        clinicalSummaryLine: `IADL de Lawton : ${total}/8 (4-IADL : ${paquid}/4)`,
      };
    },
  },
  {
    id: 'ich_score',
    title: 'Score ICH (Pronostic Hémorragie Intracérébrale — Hemphill)',
    shortTitle: 'ICH Score',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Estimation de la mortalité à 30 jours après hématome intracérébral spontané (0 à 6).',
    keywords: ['ich', 'hémorragie cérébrale', 'avc hémorragique', 'hemphill', 'neurologie'],
    fields: [
      { id: 'gcs', label: 'Score de Glasgow initial', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'GCS 13–15 (0)' }, { value: '1', label: 'GCS 5–12 (+1)' }, { value: '2', label: 'GCS 3–4 (+2)' }] },
      { id: 'vol', label: 'Volume de l’hématome ≥ 30 mL (ABC/2) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'hiv', label: 'Hémorragie intraventriculaire associée (+1)', type: 'checkbox', defaultValue: false },
      { id: 'infra', label: 'Origine sous-tentorielle (fosse postérieure) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Âge (≥ 80 ans : +1)', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 68, patientPrefillKey: 'age' },
    ],
    formulaText: 'Score de 0 à 6 points.',
    thresholdsText: 'Mortalité à 30 j : 0 (0 %) | 1 (13 %) | 2 (26 %) | 3 (72 %) | 4 (97 %) | 5–6 (~100 %).',
    referenceText: 'Hemphill JC 3rd et al. The ICH score: a simple, reliable grading scale for intracerebral hemorrhage. Stroke. 2001.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 68;
      const s =
        Number(inputs.gcs || 0) +
        (isChecked(inputs.vol) ? 1 : 0) +
        (isChecked(inputs.hiv) ? 1 : 0) +
        (isChecked(inputs.infra) ? 1 : 0) +
        (age >= 80 ? 1 : 0);
      const mortMap = ['0 %', '13 %', '26 %', '72 %', '97 %', '100 %', '100 %'];
      const riskLevel: RiskLevel = s >= 3 ? 'high' : s >= 1 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 6`,
        interpretation: `Mortalité estimée à 30 jours : ~${mortMap[s] || '100 %'}`,
        riskLevel,
        clinicalSummaryLine: `Score ICH : ${s}/6 (mortalité 30 j ~${mortMap[s]})`,
      };
    },
  },
  {
    id: 'idsa_ats_2007',
    title: 'Critères IDSA / ATS 2007 (Pneumonie sévère — Indication Réanimation)',
    shortTitle: 'IDSA/ATS (PAC Réa)',
    category: 'pneumo_sommeil',
    type: 'criteria',
    description: 'Critères majeurs et mineurs posant l’indication d’admission en soins intensifs / réanimation pour pneumonie communautaire grave.',
    keywords: ['idsa', 'ats', 'pneumonie', 'réanimation', 'choc septique', 'ventilation'],
    fields: [
      { id: 'maj_choc', label: 'Critère MAJEUR : Choc septique nécessitant vasopresseurs', type: 'checkbox', defaultValue: false },
      { id: 'maj_vm', label: 'Critère MAJEUR : Détresse respiratoire nécessitant ventilation mécanique invasive', type: 'checkbox', defaultValue: false },
      { id: 'min1', label: 'Mineur : FR ≥ 30 cpm', type: 'checkbox', defaultValue: false },
      { id: 'min2', label: 'Mineur : PaO2/FiO2 ≤ 250', type: 'checkbox', defaultValue: false },
      { id: 'min3', label: 'Mineur : Atteinte radiologique multilobaire', type: 'checkbox', defaultValue: false },
      { id: 'min4', label: 'Mineur : Confusion / désorientation', type: 'checkbox', defaultValue: false },
      { id: 'min5', label: 'Mineur : Urémie ≥ 7 mmol/L (BUN ≥ 20 mg/dL)', type: 'checkbox', defaultValue: false },
      { id: 'min6', label: 'Mineur : Leucopénie < 4,0 G/L', type: 'checkbox', defaultValue: false },
      { id: 'min7', label: 'Mineur : Thrombopénie < 100 G/L', type: 'checkbox', defaultValue: false },
      { id: 'min8', label: 'Mineur : Hypothermie < 36 °C', type: 'checkbox', defaultValue: false },
      { id: 'min9', label: 'Mineur : Hypotension nécessitant remplissage vasculaire agressif', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Positif si ≥ 1 critère majeur OU ≥ 3 critères mineurs.',
    thresholdsText: '≥ 1 critère majeur ou ≥ 3 mineurs : Pneumonie aiguë communautaire SÉVÈRE → admission en réanimation / soins critiques.',
    referenceText: 'Mandell LA et al. Infectious Diseases Society of America/American Thoracic Society consensus guidelines on CAP. Clin Infect Dis. 2007.',
    calculate: (inputs) => {
      const maj = (isChecked(inputs.maj_choc) ? 1 : 0) + (isChecked(inputs.maj_vm) ? 1 : 0);
      let min = 0;
      for (let i = 1; i <= 9; i++) if (isChecked(inputs[`min${i}`])) min++;
      const icu = maj >= 1 || min >= 3;
      return {
        valid: true,
        primaryValue: `${maj} maj. | ${min} min.`,
        interpretation: icu ? 'CRITÈRES RÉUNIS — PAC sévère : indication d’admission en Réanimation / USC' : 'Critères d’admission en réanimation non réunis',
        riskLevel: icu ? 'high' : min >= 2 ? 'moderate' : 'low',
        clinicalSummaryLine: `Critères IDSA/ATS 2007 : ${maj} majeur(s), ${min} mineur(s) (${icu ? 'indication réanimation' : 'hors réa'})`,
      };
    },
  },
  {
    id: 'igs_ii',
    title: 'Score IGS II / SAPS II (Indice de Gravité Simplifié en Réanimation)',
    shortTitle: 'IGS II / SAPS II',
    category: 'urgences_rea',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Score pronostique de mortalité hospitalière des patients admis en réanimation pendant les 24 premières heures (Le Gall 1993).',
    keywords: ['igs ii', 'saps ii', 'réanimation', 'mortalité', 'gravité', 'le gall'],
    fields: [
      { id: 'age', label: 'Âge (<40:0, 40–59:+7, 60–69:+12, 70–74:+15, 75–79:+16, ≥80:+18)', type: 'number', unit: 'ans', min: 15, max: 110, defaultValue: 62, patientPrefillKey: 'age' },
      { id: 'fc', label: 'Fréquence cardiaque extrême sur 24h', type: 'number', unit: 'bpm', min: 15, max: 240, defaultValue: 95, patientPrefillKey: 'fc' },
      { id: 'pas', label: 'PAS extrême sur 24h', type: 'number', unit: 'mmHg', min: 30, max: 260, defaultValue: 110, patientPrefillKey: 'pas' },
      { id: 'temp', label: 'Température ≥ 39 °C (+3 pts)', type: 'number', unit: '°C', min: 25, max: 43, step: 0.1, defaultValue: 37.5, patientPrefillKey: 'temp' },
      { id: 'gcs', label: 'Score de Glasgow (<6:+26, 6–8:+13, 9–10:+7, 11–13:+5, 14–15:0)', type: 'number', min: 3, max: 15, defaultValue: 15 },
      { id: 'vm_pao2', label: 'Oxygénation sous VM/CPAP (PaO2/FiO2)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Non ventilé (0)' }, { value: '6', label: 'VM et PaO2/FiO2 ≥ 200 (+6)' }, { value: '9', label: 'VM et PaO2/FiO2 100–199 (+9)' }, { value: '11', label: 'VM et PaO2/FiO2 < 100 (+11)' }] },
      { id: 'diurese', label: 'Diurèse des 24h', type: 'select', defaultValue: '0', options: [{ value: '0', label: '≥ 1,0 L/24h (0)' }, { value: '4', label: '0,5–0,99 L/24h (+4)' }, { value: '11', label: '< 0,5 L/24h (+11)' }] },
      { id: 'bio_other', label: 'Autres points biologiques cumulés (Urée, GB, K+, Na+, HCO3−, Bilirubine) (0 à 47)', type: 'number', min: 0, max: 47, defaultValue: 5 },
      { id: 'chronique', label: 'Maladie chronique (Cancer métastatique +9, Hémopathie +10, SIDA +17)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucune (0)' }, { value: '9', label: 'Cancer métastatique (+9)' }, { value: '10', label: 'Hémopathie maligne (+10)' }, { value: '17', label: 'SIDA (+17)' }] },
      { id: 'admiss', label: 'Type d’admission', type: 'select', defaultValue: '6', options: [{ value: '0', label: 'Chirurgie programmée (0)' }, { value: '6', label: 'Médicale (+6)' }, { value: '8', label: 'Chirurgie urgente (+8)' }] },
    ],
    formulaText: 'Logit = −7,7631 + 0,0737×IGSII + 0,9971×ln(IGSII + 1). Mortalité = e^Logit / (1 + e^Logit).',
    thresholdsText: 'Score moyen en réanimation polyvalente ≈ 35–45 pts.',
    referenceText: 'Le Gall JR et al. A new Simplified Acute Physiology Score (SAPS II) based on a European/North American multicenter study. JAMA. 1993.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 62;
      const fc = parseNum(inputs.fc) ?? 95;
      const pas = parseNum(inputs.pas) ?? 110;
      const temp = parseNum(inputs.temp) ?? 37.5;
      const gcs = parseNum(inputs.gcs) ?? 15;
      let s = 0;
      s += age >= 80 ? 18 : age >= 75 ? 16 : age >= 70 ? 15 : age >= 60 ? 12 : age >= 40 ? 7 : 0;
      s += fc < 40 ? 11 : fc >= 160 ? 7 : fc >= 120 ? 4 : fc < 70 ? 2 : 0;
      s += pas < 70 ? 13 : pas < 100 ? 5 : pas >= 200 ? 2 : 0;
      if (temp >= 39) s += 3;
      s += gcs < 6 ? 26 : gcs <= 8 ? 13 : gcs <= 10 ? 7 : gcs <= 13 ? 5 : 0;
      s += Number(inputs.vm_pao2 || 0) + Number(inputs.diurese || 0) + (parseNum(inputs.bio_other) ?? 0) + Number(inputs.chronique || 0) + Number(inputs.admiss || 0);
      const logit = -7.7631 + 0.0737 * s + 0.9971 * Math.log(s + 1);
      const mort = (Math.exp(logit) / (1 + Math.exp(logit))) * 100;
      const riskLevel: RiskLevel = mort >= 40 ? 'high' : mort >= 15 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} pts (mortalité ${roundNum(mort, 1)} %)`,
        interpretation: `Mortalité hospitalière prédite (SAPS II) : ${roundNum(mort, 1)} %`,
        riskLevel,
        clinicalSummaryLine: `IGS II / SAPS II : ${s} pts (mortalité prédite ${roundNum(mort, 1)} %)`,
      };
    },
  },
  {
    id: 'iief5',
    title: 'Score IIEF-5 (Index International de la Fonction Érectile)',
    shortTitle: 'IIEF-5',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Questionnaire simplifié en 5 questions quantifiant la dysfonction érectile (Rosen et al., 5 à 25).',
    keywords: ['iief-5', 'dysfonction érectile', 'urologie', 'andrologie'],
    fields: [
      { id: 'q1', label: '1. Confiance d’obtenir et de maintenir une érection (1–5)', type: 'number', min: 1, max: 5, defaultValue: 4 },
      { id: 'q2', label: '2. Érections suffisamment dures pour pénétration lors de stimulations (1–5)', type: 'number', min: 1, max: 5, defaultValue: 4 },
      { id: 'q3', label: '3. Capacité à maintenir l’érection après pénétration (1–5)', type: 'number', min: 1, max: 5, defaultValue: 4 },
      { id: 'q4', label: '4. Facilité à maintenir l’érection jusqu’à la fin du rapport (1–5)', type: 'number', min: 1, max: 5, defaultValue: 4 },
      { id: 'q5', label: '5. Satisfaction lors des rapports sexuels (1–5)', type: 'number', min: 1, max: 5, defaultValue: 4 },
    ],
    formulaText: 'Somme des 5 items cotés 1 à 5 (score 5 à 25).',
    thresholdsText: '22–25 : Pas de DE | 17–21 : DE légère | 12–16 : DE légère à modérée | 8–11 : DE modérée | 5–7 : DE sévère.',
    referenceText: 'Rosen RC et al. Development and evaluation of an abridged, 5-item version of the International Index of Erectile Function (IIEF-5). Int J Impot Res. 1999.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 5; i++) s += Math.min(5, Math.max(1, Math.round(parseNum(inputs[`q${i}`]) ?? 1)));
      const riskLevel: RiskLevel = s <= 11 ? 'high' : s <= 21 ? 'moderate' : 'normal';
      const interp = s >= 22 ? 'Fonction érectile normale' : s >= 17 ? 'Dysfonction érectile légère' : s >= 12 ? 'DE légère à modérée' : s >= 8 ? 'DE modérée' : 'DE sévère';
      return { valid: true, primaryValue: `${s} / 25`, interpretation: interp, riskLevel, clinicalSummaryLine: `Score IIEF-5 : ${s}/25 (${interp})` };
    },
  },
  {
    id: 'improve_hemo',
    title: 'Score IMPROVE Hémorragie (Risque de saignement en médecine hospitalisée)',
    shortTitle: 'IMPROVE Hémorragie',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Évaluation du risque hémorragique chez le patient hospitalisé en médecine avant instauration d’une thromboprophylaxie (Decousus 2011).',
    keywords: ['improve', 'hémorragie', 'thromboprophylaxie', 'hbpm', 'médecine'],
    fields: [
      { id: 'ulcere', label: 'Ulcère gastroduodénal actif (+4,5)', type: 'checkbox', defaultValue: false },
      { id: 'saign', label: 'Saignement dans les 3 mois précédant l’admission (+4,0)', type: 'checkbox', defaultValue: false },
      { id: 'plaq50', label: 'Plaquettes < 50 G/L (+4,0)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Âge (≥ 85 ans : +3,5)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 65, patientPrefillKey: 'age' },
      { id: 'foie', label: 'Insuffisance hépatique (INR > 1,5) (+2,5)', type: 'checkbox', defaultValue: false },
      { id: 'dfg', label: 'Insuffisance rénale (DFG 30–59 : +1 | < 30 : +2,5)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'DFG ≥ 60 (0)' }, { value: '1', label: 'DFG 30–59 (+1,0)' }, { value: '2.5', label: 'DFG < 30 (+2,5)' }] },
      { id: 'usi', label: 'Admission en USI / Réanimation (+2,5)', type: 'checkbox', defaultValue: false },
      { id: 'ktc', label: 'Cathéter veineux central (+2,0)', type: 'checkbox', defaultValue: false },
      { id: 'rhumato', label: 'Maladie rhumatismale inflammatoire (+2,0)', type: 'checkbox', defaultValue: false },
      { id: 'cancer', label: 'Cancer actif (+2,0)', type: 'checkbox', defaultValue: false },
      { id: 'sexe', label: 'Sexe masculin (+1,0)', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (+1)' }, { value: 'F', label: 'Femme (0)' }], patientPrefillKey: 'sexe' },
    ],
    formulaText: 'Somme pondérée (0 à 30).',
    thresholdsText: '< 7,0 : Risque hémorragique faible (~1,5 %) | ≥ 7,0 : Risque hémorragique élevé (~7,9 % — privilégier prophylaxie mécanique si besoin).',
    referenceText: 'Decousus H et al. Factors at admission associated with bleeding risk in medical patients (IMPROVE). Chest. 2011.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      let s = (inputs.sexe !== 'F' ? 1 : 0) + Number(inputs.dfg || 0);
      if (age >= 85) s += 3.5;
      if (isChecked(inputs.ulcere)) s += 4.5;
      if (isChecked(inputs.saign)) s += 4.0;
      if (isChecked(inputs.plaq50)) s += 4.0;
      if (isChecked(inputs.foie)) s += 2.5;
      if (isChecked(inputs.usi)) s += 2.5;
      if (isChecked(inputs.ktc)) s += 2.0;
      if (isChecked(inputs.rhumato)) s += 2.0;
      if (isChecked(inputs.cancer)) s += 2.0;
      const riskLevel: RiskLevel = s >= 7 ? 'high' : s >= 4 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(s, 1)} pts`,
        interpretation: s >= 7 ? 'IMPROVE Hémorragie ≥ 7 — Haut risque hémorragique (privilégier contention mécanique)' : 'IMPROVE < 7 — Risque hémorragique acceptable pour prophylaxie',
        riskLevel,
        clinicalSummaryLine: `Score IMPROVE Hémorragie : ${roundNum(s, 1)} pts`,
      };
    },
  },
  {
    id: 'improve_thrombose',
    title: 'Score IMPROVE Thrombose (Risque MTEV patient médical hospitalisé)',
    shortTitle: 'IMPROVE Thrombose',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Estimation du risque de maladie thromboembolique veineuse symptomatique à 3 mois chez le patient hospitalisé en médecine (Spyropoulos 2011).',
    keywords: ['improve', 'mtev', 'tvp', 'thromboprophylaxie', 'médecine'],
    fields: [
      { id: 'atcd_mtev', label: 'Antécédent de TVP/EP (+3)', type: 'checkbox', defaultValue: false },
      { id: 'thrombophilie', label: 'Thrombophilie connue (+2)', type: 'checkbox', defaultValue: false },
      { id: 'paralysie', label: 'Paralysie / parésie des membres inférieurs (+2)', type: 'checkbox', defaultValue: false },
      { id: 'cancer', label: 'Cancer actif ou antécédent (< 5 ans) (+2)', type: 'checkbox', defaultValue: false },
      { id: 'immo7', label: 'Immobilisation ≥ 7 jours (+1)', type: 'checkbox', defaultValue: false },
      { id: 'usi', label: 'Séjour en réanimation / USI (+1)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Âge (> 60 ans : +1)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 65, patientPrefillKey: 'age' },
    ],
    formulaText: 'Score de 0 à 12 points.',
    thresholdsText: '0–1 : Risque faible (< 1 %) | 2–3 : Risque modéré (~1,5–2 % — prophylaxie si +D-dimères > 2N ou facteurs associés) | ≥ 4 : Risque élevé (~5–6 % — thromboprophylaxie recommandée).',
    referenceText: 'Spyropoulos AC et al. Predictive and associative models to identify hospitalized medical patients at risk for VTE (IMPROVE). Chest. 2011.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      const s =
        (isChecked(inputs.atcd_mtev) ? 3 : 0) +
        (isChecked(inputs.thrombophilie) ? 2 : 0) +
        (isChecked(inputs.paralysie) ? 2 : 0) +
        (isChecked(inputs.cancer) ? 2 : 0) +
        (isChecked(inputs.immo7) ? 1 : 0) +
        (isChecked(inputs.usi) ? 1 : 0) +
        (age > 60 ? 1 : 0);
      const riskLevel: RiskLevel = s >= 4 ? 'high' : s >= 2 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 12`,
        interpretation: s >= 4 ? 'Risque MTEV ÉLEVÉ (≥ 4) — Thromboprophylaxie indiquée' : s >= 2 ? 'Risque MTEV modéré (2–3)' : 'Risque MTEV faible (0–1)',
        riskLevel,
        clinicalSummaryLine: `Score IMPROVE Thrombose : ${s}/12`,
      };
    },
  },
  {
    id: 'imrie_glasgow',
    title: 'Score d’Imrie / Glasgow / Osborne (Gravité Pancréatite aiguë)',
    shortTitle: 'Imrie-Glasgow',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Score à 8 paramètres (PANCREAS) à 48 heures prédictif de la gravité d’une pancréatite aiguë (quelle qu’en soit l’étiologie, Imrie / Blamey / Osborne).',
    keywords: ['imrie', 'glasgow', 'osborne', 'blamey', 'pancréatite aiguë', 'gravité'],
    fields: [
      { id: 'pao2', label: 'P — PaO2 < 60 mmHg (< 8 kPa) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'A — Âge (> 55 ans : +1)', type: 'number', unit: 'ans', min: 15, max: 110, defaultValue: 50, patientPrefillKey: 'age' },
      { id: 'gb', label: 'N — Leucocytes > 15 G/L (+1)', type: 'checkbox', defaultValue: false },
      { id: 'ca', label: 'C — Calcémie < 2,0 mmol/L (< 80 mg/L) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'uree', label: 'R — Urée > 16 mmol/L (> 0,96 g/L) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'ldh', label: 'E — LDH > 600 UI/L (+1)', type: 'checkbox', defaultValue: false },
      { id: 'alb', label: 'A — Albuminémie < 32 g/L (+1)', type: 'checkbox', defaultValue: false },
      { id: 'gly', label: 'S — Glycémie > 10 mmol/L (> 1,80 g/L hors diabète) (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par critère présent durant les 48 premières heures (0 à 8).',
    thresholdsText: '< 3 : Pancréatite probablement bénigne | ≥ 3 : Pancréatite aiguë GRAVE (surveillance USC/réanimation).',
    referenceText: 'Imrie CW et al. A single-centre double-blind trial of Trasylol therapy in primary acute pancreatitis. Br J Surg. 1978 ; Blamey SL et al. Gut. 1984.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 50;
      const s =
        (age > 55 ? 1 : 0) +
        ['pao2', 'gb', 'ca', 'uree', 'ldh', 'alb', 'gly'].filter((k) => isChecked(inputs[k])).length;
      const riskLevel: RiskLevel = s >= 3 ? 'high' : s === 2 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 8`,
        interpretation: s >= 3 ? 'Score ≥ 3 — Pancréatite aiguë SÉVÈRE' : 'Score < 3 — Forme probablement modérée',
        riskLevel,
        clinicalSummaryLine: `Score d’Imrie-Glasgow (pancréatite) : ${s}/8`,
      };
    },
  },
  {
    id: 'inhalation_fumees',
    title: 'Score diagnostique clinique d’inhalation de fumées d’incendie',
    shortTitle: 'Inhalation fumées',
    category: 'urgences_rea',
    type: 'criteria',
    description: 'Critères cliniques d’orientation diagnostique et d’intubation / hydroxocobalamine après exposition aux fumées en milieu clos.',
    keywords: ['inhalation fumées', 'incendie', 'cyanure', 'co', 'cyanokit', 'brûlure'],
    fields: [
      { id: 'clos', label: 'Incendie en espace clos (+1)', type: 'checkbox', defaultValue: false },
      { id: 'suies', label: 'Suies dans l’oropharynx / narines ou expectorations noirâtres (+1)', type: 'checkbox', defaultValue: false },
      { id: 'brul_visage', label: 'Brûlures cervicofaciales / vibrisses nasales roussies (+1)', type: 'checkbox', defaultValue: false },
      { id: 'voix', label: 'Dysphonie, stridor, toux rauque ou bronchospasme (+1)', type: 'checkbox', defaultValue: false },
      { id: 'neuro_lact', label: 'Troubles de conscience, lactates > 5–10 mmol/L ou collapsus (intoxication cyanure/CO) (+2)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de suspicion clinique (0 à 6).',
    thresholdsText: '≥ 2 signes ORL/suies en milieu clos : risque majeur d’œdème laryngé et d’intoxication CO/CN− → O2 haut débit, fibroscopie ORL/bronchique et Cyanokit si critères de gravité.',
    referenceText: 'SFAR / SFMU — Prise en charge de l’inhalation de fumées d’incendie.',
    calculate: (inputs) => {
      const s =
        (isChecked(inputs.clos) ? 1 : 0) +
        (isChecked(inputs.suies) ? 1 : 0) +
        (isChecked(inputs.brul_visage) ? 1 : 0) +
        (isChecked(inputs.voix) ? 1 : 0) +
        (isChecked(inputs.neuro_lact) ? 2 : 0);
      const riskLevel: RiskLevel = isChecked(inputs.neuro_lact) || s >= 3 ? 'high' : s >= 1 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 6`,
        interpretation: isChecked(inputs.neuro_lact) ? 'Suspicion forte d’intoxication CN−/CO — Hydroxocobalamine (Cyanokit) + O2 100 % + discuter IOT préventive' : s >= 2 ? 'Risque élevé d’inhalation / œdème des VAS — Surveillance rapprochée et bilan gazométrique/HbCO' : 'Risque faible',
        riskLevel,
        clinicalSummaryLine: `Score clinique inhalation de fumées : ${s}/6`,
      };
    },
  },
  {
    id: 'ira_stades',
    title: 'Stades Insuffisance Rénale Aiguë — KDIGO 2012',
    shortTitle: 'IRA (Stades KDIGO)',
    category: 'metabolisme_nephro_hepato',
    type: 'scale',
    description: 'Classification KDIGO (unifiant RIFLE et AKIN) de l’insuffisance rénale aiguë en Stades 1, 2 et 3 selon créatinine et diurèse.',
    keywords: ['ira', 'kdigo', 'rifle', 'akin', 'insuffisance rénale aiguë', 'diurèse'],
    fields: [
      {
        id: 'stade',
        label: 'Critère le plus sévère (Créatinine ou Diurèse)',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '0', label: 'Pas d’IRA (créatinine stable < 1,5× base et diurèse ≥ 0,5 mL/kg/h)' },
          { value: '1', label: 'Stade 1 — Créat ×1,5–1,9 (ou +26,5 µmol/L en 48h) OU diurèse < 0,5 mL/kg/h pendant 6–12 h' },
          { value: '2', label: 'Stade 2 — Créat ×2,0–2,9 OU diurèse < 0,5 mL/kg/h pendant ≥ 12 h' },
          { value: '3', label: 'Stade 3 — Créat ≥ ×3,0 (ou ≥ 354 µmol/L, ou EER) OU diurèse < 0,3 mL/kg/h ≥ 24 h / anurie ≥ 12 h' },
        ],
      },
    ],
    formulaText: 'Retenir le stade le plus élevé entre le critère créatininémie et le critère diurèse.',
    thresholdsText: 'Stade 1 à 3 : arrêt des néphrotoxiques, adaptation posologique, évaluation volémie et obstacle.',
    referenceText: 'KDIGO Acute Kidney Injury Work Group. Kidney Int Suppl. 2012;2:1-138.',
    calculate: (inputs) => {
      const st = String(inputs.stade || '1');
      const riskLevel: RiskLevel = st === '3' ? 'high' : st === '2' ? 'high' : st === '1' ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: st === '0' ? 'Pas d’IRA' : `IRA KDIGO Stade ${st}`,
        interpretation: st === '0' ? 'Fonction rénale stable' : `Insuffisance rénale aiguë KDIGO Stade ${st}`,
        riskLevel,
        clinicalSummaryLine: st === '0' ? 'IRA KDIGO : absente' : `IRA KDIGO : Stade ${st}`,
      };
    },
  },
  {
    id: 'ira_indices',
    title: 'Indices plasmatiques et urinaires de l’IRA (Fonctionnelle vs Organique)',
    shortTitle: 'Indices IRA',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Calcul simultané des principaux ratios diagnostiques (Na/K urinaire, U/P urée, U/P créatinine, Urée/Créat plasmatique, FENa) pour différencier IRA pré-rénale et NTA.',
    keywords: ['ira', 'fonctionnelle', 'organique', 'natriurèse', 'na/k', 'u/p urée'],
    fields: [
      { id: 'na_u', label: 'Na+ urinaire (U)', type: 'number', unit: 'mmol/L', min: 1, max: 300, defaultValue: 15 },
      { id: 'k_u', label: 'K+ urinaire (U)', type: 'number', unit: 'mmol/L', min: 1, max: 200, defaultValue: 45 },
      { id: 'ur_u', label: 'Urée urinaire (U)', type: 'number', unit: 'mmol/L', min: 1, max: 1500, defaultValue: 350 },
      { id: 'ur_p', label: 'Urée plasmatique (P)', type: 'number', unit: 'mmol/L', min: 1, max: 120, step: 0.5, defaultValue: 22 },
      { id: 'cr_u', label: 'Créatinine urinaire (U)', type: 'number', unit: 'mmol/L', min: 0.5, max: 40, step: 0.1, defaultValue: 11 },
      { id: 'cr_p', label: 'Créatinine plasmatique (P)', type: 'number', unit: 'µmol/L', min: 20, max: 2000, defaultValue: 210 },
    ],
    formulaText: 'IRA fonctionnelle : Na/K_u < 1, U/P urée > 10, U/P créat > 40, Urée_p/Créat_p > 0,1 (en mmol/µmol ×1000 > 100).',
    thresholdsText: 'Comparer la concordance des indices (hors diurétiques / néphropathie chronique sous-jacente).',
    referenceText: 'CUEN — Collège Universitaire des Enseignants de Néphrologie.',
    calculate: (inputs) => {
      const nau = parseNum(inputs.na_u);
      const ku = parseNum(inputs.k_u);
      const uru = parseNum(inputs.ur_u);
      const urp = parseNum(inputs.ur_p);
      const cru = parseNum(inputs.cr_u);
      const crp = parseNum(inputs.cr_p);
      if (!nau || !ku || !uru || !urp || !cru || !crp) return invalidResult('Renseigner les 6 dosages.');
      const nak = nau / ku;
      const upUree = uru / urp;
      const upCreat = (cru * 1000) / crp;
      const upRatioPlasma = (urp * 1000) / crp; // > 100 fonctionnelle
      let fonctPts = 0;
      if (nau < 20) fonctPts++;
      if (nak < 1) fonctPts++;
      if (upUree > 10) fonctPts++;
      if (upCreat > 40) fonctPts++;
      if (upRatioPlasma > 100) fonctPts++;
      const interp = fonctPts >= 4 ? 'Profil fortement en faveur d’une IRA FONCTIONNELLE' : fonctPts <= 1 ? 'Profil en faveur d’une IRA ORGANIQUE (NTA)' : 'Profil mixte / intermédiaire';
      return {
        valid: true,
        primaryValue: `${fonctPts}/5 indices fonctionnels`,
        interpretation: interp,
        riskLevel: fonctPts >= 4 ? 'low' : fonctPts <= 1 ? 'high' : 'moderate',
        metrics: [
          { label: 'Na/K urinaire (<1)', value: roundNum(nak, 2) },
          { label: 'U/P Urée (>10)', value: roundNum(upUree, 1) },
          { label: 'U/P Créat (>40)', value: roundNum(upCreat, 1) },
        ],
        clinicalSummaryLine: `Indices IRA : Na/K=${roundNum(nak, 2)}, U/P Urée=${roundNum(upUree, 1)}, U/P Créat=${roundNum(upCreat, 1)} → ${interp}`,
      };
    },
  },
  {
    id: 'irc_stades',
    title: 'Stades Insuffisance Rénale Chronique — KDIGO (DFG G1–G5 & Albuminurie A1–A3)',
    shortTitle: 'IRC (Stades KDIGO)',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Classification KDIGO de la maladie rénale chronique croisant le DFG (G1–G5) et le ratio albuminurie/créatininurie (A1–A3).',
    keywords: ['irc', 'kdigo', 'mrc', 'dfg', 'albuminurie', 'néphrologie'],
    fields: [
      { id: 'dfg', label: 'DFG estimé (CKD-EPI)', type: 'number', unit: 'mL/min/1,73m²', min: 2, max: 160, defaultValue: 48 },
      { id: 'rac', label: 'Albuminurie / créatininurie (RAC)', type: 'select', defaultValue: 'A2', options: [{ value: 'A1', label: 'A1 — Normale à modérément augmentée (< 30 mg/g ou < 3 mg/mmol)' }, { value: 'A2', label: 'A2 — Modérément augmentée (30–300 mg/g ou 3–30 mg/mmol)' }, { value: 'A3', label: 'A3 — Sévèrement augmentée (> 300 mg/g ou > 30 mg/mmol)' }] },
    ],
    formulaText: 'Stade G (G1≥90, G2 60–89, G3a 45–59, G3b 30–44, G4 15–29, G5 <15) × Stade A (A1, A2, A3).',
    thresholdsText: 'Risque pronostique KDIGO : Vert (faible) | Jaune (modéré) | Orange (élevé) | Rouge (très élevé → suivi néphrologique spécialisé).',
    referenceText: 'KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease.',
    calculate: (inputs) => {
      const dfg = parseNum(inputs.dfg);
      if (dfg === null || dfg <= 0) return invalidResult('Renseigner le DFG.');
      const g = dfg >= 90 ? 'G1' : dfg >= 60 ? 'G2' : dfg >= 45 ? 'G3a' : dfg >= 30 ? 'G3b' : dfg >= 15 ? 'G4' : 'G5';
      const a = String(inputs.rac || 'A1');
      const high = g === 'G4' || g === 'G5' || (g === 'G3b' && a !== 'A1') || (g === 'G3a' && a === 'A3');
      const mod = !high && (g === 'G3b' || g === 'G3a' || a === 'A3' || a === 'A2');
      const riskLevel: RiskLevel = high ? 'high' : mod ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `MRC ${g} ${a}`,
        interpretation: high ? 'Risque de progression TRÈS ÉLEVÉ (suivi néphrologique spécialisé indiqué)' : mod ? 'Risque modéré à élevé (néphroprotection IEC/ARA2 ± iSGLT2)' : 'Risque faible / surveillance annuelle',
        riskLevel,
        clinicalSummaryLine: `Maladie rénale chronique KDIGO : ${g} ${a} (DFG ${dfg} mL/min/1,73m²)`,
      };
    },
  },
  {
    id: 'intensite_souffle',
    title: 'Gradation d’intensité d’un souffle cardiaque (Échelle de Levine 1–6/6)',
    shortTitle: 'Souffle (Levine)',
    category: 'cardio_vasculaire',
    type: 'scale',
    description: 'Classification auscultatoire standardisée de l’intensité d’un souffle systolique ou diastolique en 6 degrés.',
    keywords: ['levine', 'souffle cardiaque', 'auscultation', 'cardiologie', 'frémissement'],
    fields: [
      {
        id: 'degre',
        label: 'Intensité auscultatoire du souffle',
        type: 'radio',
        defaultValue: '2',
        options: [
          { value: '1', label: '1/6 — Très faible, perçu seulement après attention soutenue dans le calme' },
          { value: '2', label: '2/6 — Faible mais immédiatement audible au stéthoscope' },
          { value: '3', label: '3/6 — Moyennement intense, bien audible sans frémissement palpable' },
          { value: '4', label: '4/6 — Intense, accompagné d’un frémissement cataire (thrill) palpable' },
          { value: '5', label: '5/6 — Très intense avec thrill, audible avec le stéthoscope à peine posé sur le thorax' },
          { value: '6', label: '6/6 — Extrêmement intense avec thrill, audible stéthoscope décollé du thorax' },
        ],
      },
    ],
    formulaText: 'Échelle de Levine de 1/6 à 6/6.',
    thresholdsText: 'Tout souffle ≥ 3/6, diastolique, ou associé à un frémissement (≥ 4/6) est quasiment toujours organique (ETT indiquée).',
    referenceText: 'Levine SA. The systolic murmur: its clinical significance. JAMA. 1933.',
    calculate: (inputs) => {
      const d = Number(inputs.degre || 2);
      return {
        valid: true,
        primaryValue: `Intensité ${d}/6`,
        interpretation: d >= 4 ? 'Souffle avec frémissement palpable (organique — ETT indiquée)' : d === 3 ? 'Souffle intense sans thrill (ETT recommandée)' : 'Souffle d’intensité faible (1–2/6)',
        riskLevel: d >= 4 ? 'high' : d === 3 ? 'moderate' : 'low',
        clinicalSummaryLine: `Souffle cardiaque : intensité ${d}/6 (Levine)`,
      };
    },
  },
  {
    id: 'beck_pierce',
    title: 'Échelle d’intentionalité suicidaire de Beck et Pierce (SIS — 15 items)',
    shortTitle: 'Beck-Pierce (SIS)',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Évaluation de la gravité de l’intentionnalité suicidaire après une tentative de suicide (circonstances objectives + vécu subjectif, 0 à 30).',
    keywords: ['beck', 'pierce', 'sis', 'suicide', 'tentative de suicide', 'psychiatrie'],
    fields: [
      { id: 'obj_isolement', label: '1. Isolement lors du geste (0 = quelqu’un présent → 2 = isolé)', type: 'number', min: 0, max: 2, defaultValue: 1 },
      { id: 'obj_moment', label: '2. Moment choisi (0 = intervention probable → 2 = improbable)', type: 'number', min: 0, max: 2, defaultValue: 1 },
      { id: 'obj_precaution', label: '3. Précautions contre la découverte (0 = aucune → 2 = actives)', type: 'number', min: 0, max: 2, defaultValue: 0 },
      { id: 'obj_aide', label: '4. Appel à l’aide après le geste (0 = oui → 2 = non)', type: 'number', min: 0, max: 2, defaultValue: 0 },
      { id: 'obj_dispos', label: '5. Dispositions anticipées / testament / rangement (0–2)', type: 'number', min: 0, max: 2, defaultValue: 0 },
      { id: 'obj_prepa', label: '6. Préparation active du geste (0–2)', type: 'number', min: 0, max: 2, defaultValue: 1 },
      { id: 'obj_lettre', label: '7. Lettre d’adieu (0 = non, 1 = pensée/écrite détruite, 2 = écrite)', type: 'number', min: 0, max: 2, defaultValue: 0 },
      { id: 'obj_comm', label: '8. Communication préalable de l’intention (0–2)', type: 'number', min: 0, max: 2, defaultValue: 0 },
      { id: 'subj_but', label: '9. But recherché (0 = manipuler/changer autrui → 2 = fuir/mourir)', type: 'number', min: 0, max: 2, defaultValue: 1 },
      { id: 'subj_letalite', label: '10. Attente quant à la létalité (0 = pensait survie → 2 = mort certaine)', type: 'number', min: 0, max: 2, defaultValue: 1 },
      { id: 'subj_conception', label: '11. Conception de la létalité du moyen utilisé (0–2)', type: 'number', min: 0, max: 2, defaultValue: 1 },
      { id: 'subj_serieux', label: '12. Gravité ressentie de la tentative (0–2)', type: 'number', min: 0, max: 2, defaultValue: 1 },
      { id: 'subj_ambiv', label: '13. Attitude face à la vie/mort (0 = ne voulait pas mourir → 2 = voulait mourir)', type: 'number', min: 0, max: 2, defaultValue: 1 },
      { id: 'subj_secours', label: '14. Conception d’une possibilité de sauvetage (0–2)', type: 'number', min: 0, max: 2, defaultValue: 1 },
      { id: 'subj_premed', label: '15. Degré de préméditation (0 = impulsif → 2 = > 3 h)', type: 'number', min: 0, max: 2, defaultValue: 0 },
    ],
    formulaText: '15 items cotés 0, 1 ou 2 (score total de 0 à 30 : sous-score objectif 0–16 + subjectif 0–14).',
    thresholdsText: '0–10 : Intentionnalité faible | 11–20 : Intentionnalité moyenne | 21–30 : Intentionnalité élevée (haut risque de récidive létale, hospitalisation psychiatrique).',
    referenceText: 'Beck AT, Schuyler D, Herman I. Development of suicidal intent scales (SIS). In: The Prediction of Suicide. 1974.',
    calculate: (inputs) => {
      const objKeys = ['obj_isolement', 'obj_moment', 'obj_precaution', 'obj_aide', 'obj_dispos', 'obj_prepa', 'obj_lettre', 'obj_comm'];
      const subjKeys = ['subj_but', 'subj_letalite', 'subj_conception', 'subj_serieux', 'subj_ambiv', 'subj_secours', 'subj_premed'];
      let obj = 0;
      let subj = 0;
      objKeys.forEach((k) => { obj += Math.min(2, Math.max(0, Math.round(parseNum(inputs[k]) ?? 0))); });
      subjKeys.forEach((k) => { subj += Math.min(2, Math.max(0, Math.round(parseNum(inputs[k]) ?? 0))); });
      const total = obj + subj;
      const riskLevel: RiskLevel = total >= 21 ? 'high' : total >= 11 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${total} / 30`,
        interpretation: `${total >= 21 ? 'Intentionnalité ÉLEVÉE (≥ 21)' : total >= 11 ? 'Intentionnalité MOYENNE (11–20)' : 'Intentionnalité faible (≤ 10)'} (Objectif ${obj}/16 + Subjectif ${subj}/14)`,
        riskLevel,
        clinicalSummaryLine: `Échelle d’intentionnalité suicidaire (Beck-Pierce) : ${total}/30 (Obj ${obj}/16, Subj ${subj}/14)`,
      };
    },
  },
  {
    id: 'irls',
    title: 'Échelle IRLS (Sévérité du Syndrome des Jambes Sans Repos)',
    shortTitle: 'IRLS (SJSR)',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Échelle internationale (10 items cotés 0–4) évaluant la sévérité et le retentissement du syndrome des jambes sans repos (0 à 40).',
    keywords: ['irls', 'jambes sans repos', 'impatience', 'sommeil', 'neurologie'],
    fields: [
      { id: 'q1', label: '1. Gêne dans les jambes ou les bras (0–4)', type: 'number', min: 0, max: 4, defaultValue: 2 },
      { id: 'q2', label: '2. Besoin impérieux de bouger (0–4)', type: 'number', min: 0, max: 4, defaultValue: 2 },
      { id: 'q3', label: '3. Soulagement de la gêne par le mouvement (0–4)', type: 'number', min: 0, max: 4, defaultValue: 1 },
      { id: 'q4', label: '4. Troubles du sommeil dus au SJSR (0–4)', type: 'number', min: 0, max: 4, defaultValue: 2 },
      { id: 'q5', label: '5. Fatigue ou somnolence diurne due au SJSR (0–4)', type: 'number', min: 0, max: 4, defaultValue: 1 },
      { id: 'q6', label: '6. Sévérité globale ressentie (0–4)', type: 'number', min: 0, max: 4, defaultValue: 2 },
      { id: 'q7', label: '7. Fréquence des symptômes par semaine (0–4)', type: 'number', min: 0, max: 4, defaultValue: 2 },
      { id: 'q8', label: '8. Durée quotidienne moyenne des symptômes (0–4)', type: 'number', min: 0, max: 4, defaultValue: 1 },
      { id: 'q9', label: '9. Retentissement sur les activités quotidiennes (0–4)', type: 'number', min: 0, max: 4, defaultValue: 1 },
      { id: 'q10', label: '10. Retentissement sur l’humeur (0–4)', type: 'number', min: 0, max: 4, defaultValue: 1 },
    ],
    formulaText: '10 items cotés de 0 à 4 (score total 0 à 40).',
    thresholdsText: '1–10 : Léger | 11–20 : Modéré | 21–30 : Sévère | 31–40 : Très sévère.',
    referenceText: 'Walters AS et al. Validation of the International Restless Legs Syndrome Study Group rating scale. Sleep Med. 2003.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 10; i++) s += Math.min(4, Math.max(0, Math.round(parseNum(inputs[`q${i}`]) ?? 0)));
      const riskLevel: RiskLevel = s >= 21 ? 'high' : s >= 11 ? 'moderate' : 'low';
      const interp = s >= 31 ? 'Très sévère' : s >= 21 ? 'Sévère' : s >= 11 ? 'Modéré' : s >= 1 ? 'Léger' : 'Absent';
      return { valid: true, primaryValue: `${s} / 40`, interpretation: `SJSR ${interp}`, riskLevel, clinicalSummaryLine: `Échelle IRLS (SJSR) : ${s}/40 (${interp})` };
    },
  },
  {
    id: 'isis_epaule',
    title: 'Score ISIS (Instability Severity Index Score — Instabilité d’épaule)',
    shortTitle: 'Score ISIS (Épaule)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Score décisionnel chirurgical (Bankart arthroscopique vs butée de Latarjet) devant une instabilité antérieure chronique de l’épaule (Balg & Boileau 2007, 0–10).',
    keywords: ['isis', 'épaule', 'luxation', 'boileau', 'bankart', 'latarjet', 'orthopédie'],
    fields: [
      { id: 'age', label: 'Âge à la chirurgie (≤ 20 ans : +2 pts)', type: 'number', unit: 'ans', min: 12, max: 80, defaultValue: 24, patientPrefillKey: 'age' },
      { id: 'sport_niveau', label: 'Niveau de pratique sportive', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Loisir ou aucun (0)' }, { value: '2', label: 'Compétition (+2)' }] },
      { id: 'sport_type', label: 'Type de sport (contact ou armé forcé)', type: 'radio', defaultValue: '0', options: [{ value: '0', label: 'Autre (0)' }, { value: '1', label: 'Sport de contact ou lancer/armé forcé (+1)' }] },
      { id: 'hyperlax', label: 'Hyperlaxité de l’épaule (RE1 > 85° ou Gagey > 105°) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'hill_sachs', label: 'Encoche de Hill-Sachs visible sur radiographie de face en rotation externe (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'glene', label: 'Perte de contour / érosion du bord inférieur de la glène sur radio de face (+2 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de 0 à 10 points.',
    thresholdsText: '≤ 3 : Intervention de Bankart arthroscopique possible (taux récidive ~5–10 %) | > 3 (et surtout > 6) : Butée coracoïdienne (Latarjet) recommandée.',
    referenceText: 'Balg F, Boileau P. The instability severity index score. J Bone Joint Surg Br. 2007;89(11):1470-1477.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 24;
      const s =
        (age <= 20 ? 2 : 0) +
        Number(inputs.sport_niveau || 0) +
        Number(inputs.sport_type || 0) +
        (isChecked(inputs.hyperlax) ? 1 : 0) +
        (isChecked(inputs.hill_sachs) ? 2 : 0) +
        (isChecked(inputs.glene) ? 2 : 0);
      const riskLevel: RiskLevel = s > 6 ? 'high' : s > 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: s > 6 ? 'ISIS > 6 — Indication formelle de butée osseuse (Latarjet)' : s > 3 ? 'ISIS 4–6 — Risque élevé de récidive sous Bankart isolé (discuter Latarjet)' : 'ISIS ≤ 3 — Bon candidat à une stabilisation arthroscopique type Bankart',
        riskLevel,
        clinicalSummaryLine: `Score ISIS (épaule) : ${s}/10`,
      };
    },
  },
  {
    id: 'ipss',
    title: 'Score IPSS (International Prostate Symptom Score — HBP)',
    shortTitle: 'Score IPSS',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Auto-questionnaire en 7 questions (+1 qualité de vie) quantifiant les symptômes du bas appareil urinaire liés à l’HBP (0–35).',
    keywords: ['ipss', 'prostate', 'hbp', 'dysurie', 'pollakiurie', 'urologie'],
    fields: [
      { id: 'q1', label: '1. Sensation de vidange incomplète de la vessie (0–5)', type: 'number', min: 0, max: 5, defaultValue: 1 },
      { id: 'q2', label: '2. Besoin d’uriner à nouveau < 2 h après miction (0–5)', type: 'number', min: 0, max: 5, defaultValue: 2 },
      { id: 'q3', label: '3. Jet intermittent (arrêt et reprise) (0–5)', type: 'number', min: 0, max: 5, defaultValue: 1 },
      { id: 'q4', label: '4. Difficulté à retenir une envie urgente (impériosités) (0–5)', type: 'number', min: 0, max: 5, defaultValue: 1 },
      { id: 'q5', label: '5. Faiblesse du jet urinaire (0–5)', type: 'number', min: 0, max: 5, defaultValue: 2 },
      { id: 'q6', label: '6. Nécessité de pousser pour commencer à uriner (0–5)', type: 'number', min: 0, max: 5, defaultValue: 1 },
      { id: 'q7', label: '7. Nycturie : nombre de levers nocturnes (0–5)', type: 'number', min: 0, max: 5, defaultValue: 2 },
      { id: 'qdv', label: '8. Qualité de vie si troubles actuels persistaient (0 = ravi → 6 = intolérable)', type: 'number', min: 0, max: 6, defaultValue: 3 },
    ],
    formulaText: 'Somme des 7 items symptomatiques (0 à 35) ; item 8 séparé (QdV 0–6).',
    thresholdsText: '0–7 : Symptômes légers | 8–19 : Symptômes modérés | 20–35 : Symptômes sévères.',
    referenceText: 'Barry MJ et al. The American Urological Association symptom index for benign prostatic hyperplasia. J Urol. 1992.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 7; i++) s += Math.min(5, Math.max(0, Math.round(parseNum(inputs[`q${i}`]) ?? 0)));
      const qdv = Math.min(6, Math.max(0, Math.round(parseNum(inputs.qdv) ?? 0)));
      const riskLevel: RiskLevel = s >= 20 ? 'high' : s >= 8 ? 'moderate' : 'low';
      const interp = s >= 20 ? 'Symptomatologie SÉVÈRE (20–35)' : s >= 8 ? 'Symptomatologie MODÉRÉE (8–19)' : 'Symptomatologie légère (0–7)';
      return {
        valid: true,
        primaryValue: `${s} / 35 (QdV ${qdv}/6)`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score IPSS (prostate) : ${s}/35, QdV ${qdv}/6 (${interp})`,
      };
    },
  },
  {
    id: 'iss_rts_triss',
    title: 'Scores ISS, RTS et TRISS (Polytraumatisé — Gravité et Survie)',
    shortTitle: 'ISS / RTS / TRISS',
    category: 'urgences_rea',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul des scores traumatologiques de référence : Injury Severity Score (ISS = A² + B² + C²), Revised Trauma Score (RTS) et probabilité de survie TRISS.',
    keywords: ['iss', 'rts', 'triss', 'polytraumatisé', 'ais', 'survie', 'traumatologie'],
    fields: [
      { id: 'ais1', label: 'AIS maximal — Région la plus touchée (1 à 6)', type: 'number', min: 0, max: 6, defaultValue: 3 },
      { id: 'ais2', label: 'AIS maximal — 2e région (1 à 6)', type: 'number', min: 0, max: 6, defaultValue: 2 },
      { id: 'ais3', label: 'AIS maximal — 3e région (1 à 6)', type: 'number', min: 0, max: 6, defaultValue: 2 },
      { id: 'gcs', label: 'Score de Glasgow (3–15)', type: 'number', min: 3, max: 15, defaultValue: 14 },
      { id: 'pas', label: 'PAS (mmHg)', type: 'number', unit: 'mmHg', min: 20, max: 250, defaultValue: 105, patientPrefillKey: 'pas' },
      { id: 'fr', label: 'FR (cpm)', type: 'number', unit: 'cpm', min: 0, max: 60, defaultValue: 24, patientPrefillKey: 'fr' },
      { id: 'age', label: 'Âge (pour TRISS : ≤ 54 ans = 0, > 54 ans = 1)', type: 'number', unit: 'ans', min: 1, max: 110, defaultValue: 38, patientPrefillKey: 'age' },
      { id: 'meca', label: 'Mécanisme traumatique', type: 'radio', defaultValue: 'ferme', options: [{ value: 'ferme', label: 'Traumatisme fermé' }, { value: 'penetrant', label: 'Traumatisme pénétrant' }] },
    ],
    formulaText: 'ISS = AIS1² + AIS2² + AIS3² (75 si un AIS=6) | RTS = 0,9368×GCS_c + 0,7326×PAS_c + 0,2908×FR_c | TRISS = 1 / (1 + e^−b).',
    thresholdsText: 'ISS > 15 (≥ 16) : Définition internationale du traumatisé grave (polytraumatisme majeur). RTS < 4 ou < 11 : pronostic sévère.',
    referenceText: 'Baker SP et al. The Injury Severity Score. J Trauma. 1974 ; Champion HR et al. J Trauma. 1989 ; Boyd CR et al. (TRISS).',
    calculate: (inputs) => {
      const a1 = Math.min(6, Math.max(0, Math.round(parseNum(inputs.ais1) ?? 0)));
      const a2 = Math.min(6, Math.max(0, Math.round(parseNum(inputs.ais2) ?? 0)));
      const a3 = Math.min(6, Math.max(0, Math.round(parseNum(inputs.ais3) ?? 0)));
      const iss = a1 === 6 || a2 === 6 || a3 === 6 ? 75 : a1 * a1 + a2 * a2 + a3 * a3;

      const gcs = parseNum(inputs.gcs) ?? 15;
      const pas = parseNum(inputs.pas) ?? 120;
      const fr = parseNum(inputs.fr) ?? 18;
      const age = parseNum(inputs.age) ?? 35;

      const gcsC = gcs >= 13 ? 4 : gcs >= 9 ? 3 : gcs >= 6 ? 2 : gcs >= 4 ? 1 : 0;
      const pasC = pas > 89 ? 4 : pas >= 76 ? 3 : pas >= 50 ? 2 : pas >= 1 ? 1 : 0;
      const frC = fr >= 10 && fr <= 29 ? 4 : fr > 29 ? 3 : fr >= 6 ? 2 : fr >= 1 ? 1 : 0;
      const rts = 0.9368 * gcsC + 0.7326 * pasC + 0.2908 * frC;

      const ageFlag = age > 54 ? 1 : 0;
      const b =
        inputs.meca === 'penetrant'
          ? -2.5355 + 0.9934 * rts - 0.0651 * iss - 1.136 * ageFlag
          : -0.4499 + 0.8085 * rts - 0.0835 * iss - 1.743 * ageFlag;
      const survie = (1 / (1 + Math.exp(-b))) * 100;

      const riskLevel: RiskLevel = iss >= 25 || survie < 75 ? 'high' : iss > 15 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `ISS ${iss} | Survie ${roundNum(survie, 1)} %`,
        interpretation: `${iss > 15 ? 'Traumatisme grave (ISS > 15)' : 'ISS ≤ 15'} | RTS = ${roundNum(rts, 2)}/7,84 | Survie prédite TRISS = ${roundNum(survie, 1)} %`,
        riskLevel,
        metrics: [
          { label: 'ISS (0–75)', value: String(iss) },
          { label: 'RTS (0–7,84)', value: roundNum(rts, 2) },
          { label: 'Survie TRISS', value: `${roundNum(survie, 1)} %` },
        ],
        clinicalSummaryLine: `Traumatologie : ISS = ${iss}, RTS = ${roundNum(rts, 2)}, Survie TRISS = ${roundNum(survie, 1)} %`,
      };
    },
  },
  {
    id: 'isth_civd',
    title: 'Score ISTH pour CIVD (Coagulation Intravasculaire Disséminée)',
    shortTitle: 'ISTH (CIVD)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Critères diagnostiques de CIVD avérée (overt DIC) de l’International Society on Thrombosis and Haemostasis (0 à 8).',
    keywords: ['isth', 'civd', 'dic', 'coagulation', 'd-dimères', 'fibrinogène', 'tp'],
    fields: [
      { id: 'plaq', label: 'Plaquettes (> 100 : 0 | 50–100 : +1 | < 50 : +2)', type: 'select', defaultValue: '1', options: [{ value: '0', label: '> 100 G/L (0)' }, { value: '1', label: '50 à 100 G/L (+1)' }, { value: '2', label: '< 50 G/L (+2)' }] },
      { id: 'ddim', label: 'Marqueur de fibrine (D-Dimères / PDF)', type: 'select', defaultValue: '2', options: [{ value: '0', label: 'Normaux (0)' }, { value: '2', label: 'Augmentation modérée (+2)' }, { value: '3', label: 'Augmentation forte (> 5× N / > 2500–4000 µg/L) (+3)' }] },
      { id: 'tp_allong', label: 'Allongement du TQ (ou baisse du TP)', type: 'select', defaultValue: '1', options: [{ value: '0', label: '< 3 sec (INR < 1,3 / TP > 60 %) (0)' }, { value: '1', label: '3 à 6 sec (TP ~40–60 %) (+1)' }, { value: '2', label: '> 6 sec (TP < 40 %) (+2)' }] },
      { id: 'fibri', label: 'Fibrinogène (≥ 1,0 g/L : 0 | < 1,0 g/L : +1)', type: 'select', defaultValue: '0', options: [{ value: '0', label: '≥ 1,0 g/L (0)' }, { value: '1', label: '< 1,0 g/L (+1)' }] },
    ],
    formulaText: 'Score de 0 à 8 (nécessite la présence d’une pathologie sous-jacente connue pour induire une CIVD).',
    thresholdsText: '≥ 5 : CIVD avérée (compatible overt DIC — répéter bilan quotidiennement) | < 5 : CIVD non avérée / débutante (recontrôler).',
    referenceText: 'Taylor FB Jr et al. Towards definition, clinical and laboratory criteria, and a scoring system for disseminated intravascular coagulation (ISTH). Thromb Haemost. 2001.',
    calculate: (inputs) => {
      const s = Number(inputs.plaq || 0) + Number(inputs.ddim || 0) + Number(inputs.tp_allong || 0) + Number(inputs.fibri || 0);
      const riskLevel: RiskLevel = s >= 5 ? 'high' : s >= 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 8`,
        interpretation: s >= 5 ? 'Score ≥ 5 — CIVD AVÉRÉE (prise en charge étiologique urgente + support hémostatique)' : 'Score < 5 — CIVD non avérée à ce stade (surveiller cinétique)',
        riskLevel,
        clinicalSummaryLine: `Score ISTH (CIVD) : ${s}/8 (${s >= 5 ? 'CIVD avérée' : 'non avérée'})`,
      };
    },
  },

  // =========================================================================
  // J (1)
  // =========================================================================
  {
    id: 'jones_raa',
    title: 'Critères révisés de Jones (Rhumatisme Articulaire Aigu — RAA)',
    shortTitle: 'Jones (RAA)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Critères diagnostiques actualisés (AHA 2015) du rhumatisme articulaire aigu post-streptococcique.',
    keywords: ['jones', 'raa', 'rhumatisme articulaire aigu', 'streptocoque', 'cardite', 'chorée'],
    fields: [
      { id: 'risque', label: 'Niveau d’endémie de la population', type: 'radio', defaultValue: 'mod_high', options: [{ value: 'low', label: 'Population à faible risque' }, { value: 'mod_high', label: 'Population à risque modéré à élevé' }] },
      { id: 'm_cardite', label: 'MAJEUR — Cardite clinique et/ou infraclinique (échocardiographique)', type: 'checkbox', defaultValue: false },
      { id: 'm_arthrite', label: 'MAJEUR — Polyarthrite (ou monoarthrite/polyarthralgies si risque mod/élevé)', type: 'checkbox', defaultValue: false },
      { id: 'm_choree', label: 'MAJEUR — Chorée de Sydenham', type: 'checkbox', defaultValue: false },
      { id: 'm_erytheme', label: 'MAJEUR — Érythème marginé', type: 'checkbox', defaultValue: false },
      { id: 'm_nodules', label: 'MAJEUR — Nodules sous-cutanés de Meynet', type: 'checkbox', defaultValue: false },
      { id: 'min_poly', label: 'MINEUR — Polyarthralgies (ou monoarthralgie si risque mod/élevé)', type: 'checkbox', defaultValue: false },
      { id: 'min_fievre', label: 'MINEUR — Fièvre (≥ 38,5 °C risque faible / ≥ 38 °C risque mod-élevé)', type: 'checkbox', defaultValue: false },
      { id: 'min_infl', label: 'MINEUR — Syndrome inflammatoire (VS ≥ 60/30 ou CRP ≥ 30 mg/L)', type: 'checkbox', defaultValue: false },
      { id: 'min_pr', label: 'MINEUR — Allongement du PR à l’ECG (en l’absence de cardite majeure)', type: 'checkbox', defaultValue: false },
      { id: 'strepto', label: 'Preuve d’infection streptococcique récente (ASLO, anti-DNase B, prélèvement gorge/TDR)', type: 'checkbox', defaultValue: true },
    ],
    formulaText: 'Premier épisode de RAA : preuve d’infection SGA + (≥ 2 critères majeurs OU 1 critère majeur + ≥ 2 critères mineurs).',
    thresholdsText: 'La chorée isolée peut suffire au diagnostic après exclusion des autres causes.',
    referenceText: 'Gewitz MH et al. Revision of the Jones Criteria for the Diagnosis of Acute Rheumatic Fever in the Era of Doppler Echocardiography (AHA). Circulation. 2015.',
    calculate: (inputs) => {
      const maj = ['m_cardite', 'm_arthrite', 'm_choree', 'm_erytheme', 'm_nodules'].filter((k) => isChecked(inputs[k])).length;
      const min = ['min_poly', 'min_fievre', 'min_infl', 'min_pr'].filter((k) => isChecked(inputs[k])).length;
      const sga = isChecked(inputs.strepto);
      const diag = sga && (maj >= 2 || (maj === 1 && min >= 2));
      return {
        valid: true,
        primaryValue: `${maj} Maj. + ${min} Min.`,
        interpretation: diag ? 'CRITÈRES DE JONES RÉUNIS — Diagnostic de RAA positif' : !sga ? 'Preuve d’infection streptococcique requise' : 'Critères incomplets pour le diagnostic de RAA',
        riskLevel: diag ? 'high' : maj >= 1 ? 'moderate' : 'low',
        clinicalSummaryLine: `Critères de Jones (RAA) : ${maj} majeur(s), ${min} mineur(s), SGA ${sga ? '+' : '−'} → ${diag ? 'RAA positif' : 'non réunis'}`,
      };
    },
  },

  // =========================================================================
  // K (5)
  // =========================================================================
  {
    id: 'kaliemie_corrigee',
    title: 'Kaliémie corrigée selon le pH (Transferts acidose/alcalose)',
    shortTitle: 'Kaliémie corrigée',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Estimation de la kaliémie réelle corrigée pour un pH normal à 7,40 (en acidose métabolique minérale, le K+ s’élève d’environ 0,5 mmol/L pour ΔpH = −0,1).',
    keywords: ['kaliémie corrigée', 'potassium', 'ph', 'acidocétose', 'hypokaliémie', 'hyperkaliémie'],
    fields: [
      { id: 'k', label: 'Kaliémie mesurée', type: 'number', unit: 'mmol/L', min: 1.0, max: 12.0, step: 0.1, defaultValue: 4.2 },
      { id: 'ph', label: 'pH artériel / veineux mesuré', type: 'number', min: 6.7, max: 7.75, step: 0.01, defaultValue: 7.15 },
    ],
    formulaText: 'K+_corrigée ≈ K+_mesurée − 5 × (7,40 − pH)  [soit −0,5 mmol/L par tranche de 0,10 unité de pH sous 7,40].',
    thresholdsText: 'Indispensable en acidocétose diabétique : une kaliémie normale en acidose sévère masque une déplétion potassique majeure !',
    referenceText: 'Adrogué HJ, Madias NE. Changes in plasma potassium concentration during acute acid-base disturbances. Am J Med. 1981.',
    calculate: (inputs) => {
      const k = parseNum(inputs.k);
      const ph = parseNum(inputs.ph);
      if (!k || !ph) return invalidResult('Renseigner kaliémie et pH.');
      const kCorr = k - 5 * (7.4 - ph);
      const riskLevel: RiskLevel = kCorr < 3.0 || kCorr > 5.5 ? 'high' : kCorr < 3.5 || kCorr > 5.0 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(kCorr, 2)} mmol/L`,
        unit: 'mmol/L',
        interpretation: kCorr < 3.5 ? `Hypokaliémie réelle masquée (${roundNum(kCorr, 2)} mmol/L à pH 7,40 — supplémenter dès correction du pH !)` : kCorr > 5.0 ? 'Hyperkaliémie vraie persistante après correction du pH' : 'Kaliémie corrigée dans la norme (3,5–5,0 mmol/L)',
        riskLevel,
        clinicalSummaryLine: `Kaliémie corrigée (pH ${roundNum(ph, 2)}) : ${roundNum(kCorr, 2)} mmol/L (mesurée ${k})`,
      };
    },
  },
  {
    id: 'karnofsky',
    title: 'Indice de Karnofsky (Performance Status en oncologie 0–100 %)',
    shortTitle: 'Karnofsky',
    category: 'hemato_infectio_rhumato_divers',
    type: 'scale',
    description: 'Échelle fonctionnelle de 0 à 100 % évaluant la capacité d’un patient à accomplir les gestes de la vie quotidienne.',
    keywords: ['karnofsky', 'ips', 'performance status', 'oncologie', 'autonomie'],
    fields: [
      {
        id: 'score',
        label: 'Niveau d’autonomie (0 à 100 %)',
        type: 'select',
        defaultValue: '90',
        options: [
          { value: '100', label: '100 % — Normal, aucune plainte ni signe de maladie' },
          { value: '90', label: '90 % — Activité normale, signes/symptômes mineurs' },
          { value: '80', label: '80 % — Activité normale avec effort, quelques symptômes' },
          { value: '70', label: '70 % — Autonome pour soins personnels mais incapable de travailler' },
          { value: '60', label: '60 % — Nécessite aide occasionnelle, gère la plupart de ses besoins' },
          { value: '50', label: '50 % — Nécessite aide importante et soins médicaux fréquents' },
          { value: '40', label: '40 % — Handicapé, soins spécialisés nécessaires' },
          { value: '30', label: '30 % — Gravement handicapé, hospitalisation indiquée' },
          { value: '20', label: '20 % — Très malade, hospitalisation et soins de soutien actifs' },
          { value: '10', label: '10 % — Moribond, évolution fatale rapide' },
          { value: '0', label: '0 % — Décès' },
        ],
      },
    ],
    formulaText: 'Cotation par paliers de 10 % de 100 % à 0 %.',
    thresholdsText: '80–100 % : Autonome (OMS 0–1) | 50–70 % : Aide partielle (OMS 2) | ≤ 40 % : Dépendant / alité (OMS 3–4).',
    referenceText: 'Karnofsky DA, Burchenal JH. The clinical evaluation of chemotherapeutic agents in cancer. Columbia Univ Press. 1949.',
    calculate: (inputs) => {
      const k = Number(inputs.score || 90);
      const riskLevel: RiskLevel = k <= 40 ? 'high' : k <= 70 ? 'moderate' : 'normal';
      return { valid: true, primaryValue: `${k} %`, interpretation: k >= 80 ? 'Autonomie conservée (ECOG/OMS 0–1)' : k >= 50 ? 'Autonomie réduite (ECOG/OMS 2)' : 'Dépendance majeure (ECOG/OMS 3–4)', riskLevel, clinicalSummaryLine: `Indice de Karnofsky : ${k} %` };
    },
  },
  {
    id: 'kfre',
    title: 'Score KFRE (Kidney Failure Risk Equation — Risque d’IRC terminale à 2 et 5 ans)',
    shortTitle: 'Score KFRE',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Équation de Tangri à 4 variables estimant la probabilité d’évolution vers la dialyse ou transplantation à 2 et 5 ans chez les patients MRC G3–G5.',
    keywords: ['kfre', 'tangri', 'irc', 'dialyse', 'albuminurie', 'dfg', 'néphrologie'],
    fields: [
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 18, max: 105, defaultValue: 65, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'dfg', label: 'DFG estimé (< 60 mL/min/1,73m²)', type: 'number', unit: 'mL/min/1,73m²', min: 5, max: 65, defaultValue: 35 },
      { id: 'rac', label: 'Albuminurie / Créatininurie (mg/g ; ex. 300 mg/g = 34 mg/mmol)', type: 'number', unit: 'mg/g', min: 1, max: 10000, defaultValue: 250 },
    ],
    formulaText: 'Modèle de Cox calibré non-nord-américain (Tangri et al. JAMA 2016) à 4 variables : Âge, Sexe, DFG, ln(RAC).',
    thresholdsText: 'Risque KFRE à 5 ans ≥ 3–5 % : suivi néphrologique recommandé | Risque à 2 ans ≥ 10–20 % : préparation parcours suppléance (abord vasculaire / greffe).',
    referenceText: 'Tangri N et al. Multinational Assessment of Accuracy of Equations for Predicting Risk of Kidney Failure: A Meta-analysis. JAMA. 2016.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const dfg = parseNum(inputs.dfg);
      const rac = parseNum(inputs.rac);
      if (!age || !dfg || !rac) return invalidResult('Renseigner âge, DFG et albuminurie (RAC).');
      const male = inputs.sexe !== 'F' ? 1 : 0;
      const lp =
        -0.2201 * (age / 10 - 7.036) +
        0.2467 * (male - 0.5642) -
        0.5567 * (dfg / 5 - 7.222) +
        0.451 * (Math.log(rac) - 5.137);
      // Calibration non-North American (Tangri 2016)
      const r2 = (1 - Math.pow(0.9832, Math.exp(lp))) * 100;
      const r5 = (1 - Math.pow(0.9365, Math.exp(lp))) * 100;
      const riskLevel: RiskLevel = r5 >= 15 || r2 >= 10 ? 'high' : r5 >= 5 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `2 ans: ${roundNum(r2, 1)} % | 5 ans: ${roundNum(r5, 1)} %`,
        interpretation: r2 >= 10 ? 'Risque élevé d’IRC terminale — Préparation parcours suppléance / greffe préemptive' : r5 >= 5 ? 'Risque ≥ 5 % à 5 ans — Suivi néphrologique spécialisé recommandé' : 'Risque faible (< 5 % à 5 ans)',
        riskLevel,
        metrics: [
          { label: 'Risque à 2 ans', value: `${roundNum(r2, 1)} %` },
          { label: 'Risque à 5 ans', value: `${roundNum(r5, 1)} %` },
        ],
        clinicalSummaryLine: `Score KFRE (IRC terminale) : ${roundNum(r2, 1)} % à 2 ans, ${roundNum(r5, 1)} % à 5 ans`,
      };
    },
  },
  {
    id: 'khorana',
    title: 'Score de Khorana (Risque MTEV sous chimiothérapie ambulatoire)',
    shortTitle: 'Khorana (Cancer)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Évaluation du risque thromboembolique veineux chez le patient cancéreux ambulatoire débutant une chimiothérapie (0 à 6).',
    keywords: ['khorana', 'cancer', 'mtev', 'chimiothérapie', 'thromboprophylaxie'],
    fields: [
      { id: 'site', label: 'Localisation tumorale primitive', type: 'select', defaultValue: '1', options: [{ value: '2', label: 'Très haut risque : Estomac ou Pancréas (+2)' }, { value: '1', label: 'Haut risque : Poumon, Lymphome, Gynéco, Vessie, Testicule (+1)' }, { value: '0', label: 'Autre localisation (sein, côlon, prostate…) (0)' }] },
      { id: 'plaq', label: 'Plaquettes pré-chimio ≥ 350 G/L (+1)', type: 'checkbox', defaultValue: false },
      { id: 'hb', label: 'Hémoglobine < 10 g/dL ou utilisation d’EPO (+1)', type: 'checkbox', defaultValue: false },
      { id: 'gb', label: 'Leucocytes > 11 G/L (+1)', type: 'checkbox', defaultValue: false },
      { id: 'imc', label: 'IMC (≥ 35 kg/m² : +1)', type: 'number', unit: 'kg/m²', min: 14, max: 70, step: 0.1, defaultValue: 24, patientPrefillKey: 'imc' },
    ],
    formulaText: 'Site (0–2) + Plaquettes≥350 (+1) + Hb<10/EPO (+1) + GB>11 (+1) + IMC≥35 (+1).',
    thresholdsText: '0 : Faible (~0,5 %) | 1 : Intermédiaire (~2 %) | ≥ 2 : Haut risque (~6–11 % — thromboprophylaxie primaire par apixaban/rivaroxaban ou HBPM à discuter).',
    referenceText: 'Khorana AA et al. Development and validation of a predictive model for chemotherapy-associated thrombosis. Blood. 2008.',
    calculate: (inputs) => {
      const imc = parseNum(inputs.imc) ?? 24;
      const s =
        Number(inputs.site || 0) +
        (isChecked(inputs.plaq) ? 1 : 0) +
        (isChecked(inputs.hb) ? 1 : 0) +
        (isChecked(inputs.gb) ? 1 : 0) +
        (imc >= 35 ? 1 : 0);
      const riskLevel: RiskLevel = s >= 2 ? 'high' : s === 1 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 6`,
        interpretation: s >= 2 ? 'Score ≥ 2 — Haut risque de MTEV (thromboprophylaxie ambulatoire à discuter selon risque hémorragique)' : s === 1 ? 'Risque intermédiaire' : 'Risque faible',
        riskLevel,
        clinicalSummaryLine: `Score de Khorana : ${s}/6`,
      };
    },
  },
  {
    id: 'killip',
    title: 'Classification de Killip (Insuffisance cardiaque au cours de l’IDM)',
    shortTitle: 'Killip (IDM)',
    category: 'cardio_vasculaire',
    type: 'scale',
    description: 'Classification clinique pronostique de la décompensation cardiaque aiguë à la phase initiale de l’infarctus du myocarde (I à IV).',
    keywords: ['killip', 'idm', 'oap', 'choc cardiogénique', 'sca', 'cardiologie'],
    fields: [
      {
        id: 'stade',
        label: 'Examen clinique cardio-pulmonaire',
        type: 'radio',
        defaultValue: 'I',
        options: [
          { value: 'I', label: 'Killip I — Pas de signes d’insuffisance cardiaque (auscultation pulmonaire libre)' },
          { value: 'II', label: 'Killip II — Râles crépitants < 50 % des champs pulmonaires, galop B3, turgescence jugulaire' },
          { value: 'III', label: 'Killip III — Œdème aigu du poumon (râles crépitants > 50 % des champs pulmonaires)' },
          { value: 'IV', label: 'Killip IV — Choc cardiogénique (PAS < 90 mmHg et hypoperfusion périphérique)' },
        ],
      },
    ],
    formulaText: 'Classes I à IV.',
    thresholdsText: 'Mortalité à 30 j croissante de ~5 % (Killip I) à > 40–60 % (Killip IV).',
    referenceText: 'Killip T 3rd, Kimball JT. Treatment of myocardial infarction in a coronary care unit. Am J Cardiol. 1967.',
    calculate: (inputs) => {
      const k = String(inputs.stade || 'I');
      const riskLevel: RiskLevel = k === 'III' || k === 'IV' ? 'high' : k === 'II' ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `Killip ${k}`,
        interpretation: k === 'IV' ? 'Choc cardiogénique — Urgence réanimatoire + revascularisation immédiate' : k === 'III' ? 'OAP massif — Oxygénothérapie/VNI, diurétiques/dérivés nitrés et revascularisation' : k === 'II' ? 'Insuffisance cardiaque modérée' : 'Pas d’insuffisance cardiaque clinique',
        riskLevel,
        clinicalSummaryLine: `Classification de Killip : ${k}`,
      };
    },
  },

  // =========================================================================
  // L (10)
  // =========================================================================
  {
    id: 'lagrange_rigault',
    title: 'Classification de Lagrange et Rigault (Fractures supracondyliennes coude enfant)',
    shortTitle: 'Lagrange-Rigault',
    category: 'pediatrie_obstetrique',
    type: 'scale',
    description: 'Classification pédiatrique des fractures supracondyliennes en extension de l’humérus distal selon le déplacement (Stades I à IV).',
    keywords: ['lagrange', 'rigault', 'coude', 'supracondylienne', 'pédiatrie', 'orthopédie'],
    fields: [
      {
        id: 'stade',
        label: 'Déplacement fracturaire radiologique',
        type: 'radio',
        defaultValue: '2',
        options: [
          { value: '1', label: 'Stade I — Fracture non déplacée (trait antérieur isolé, périoste postérieur intact)' },
          { value: '2', label: 'Stade II — Bascule postérieure modérée, corticale postérieure intacte' },
          { value: '3', label: 'Stade III — Déplacement important avec persistance d’un contact entre les fragments' },
          { value: '4', label: 'Stade IV — Déplacement total sans aucun contact osseux (risque vasculo-nerveux majeur)' },
        ],
      },
    ],
    formulaText: 'Stades I à IV de Lagrange et Rigault.',
    thresholdsText: 'Stade I : BABP | Stade II : réduction ± embrochage (méthode de Blount ou brochage) | Stades III–IV : réduction urgente et embrochage percutané.',
    referenceText: 'Lagrange J, Rigault P. Fractures supracondyliennes. Rev Chir Orthop. 1962.',
    calculate: (inputs) => {
      const s = String(inputs.stade || '2');
      const riskLevel: RiskLevel = s === '4' || s === '3' ? 'high' : s === '2' ? 'moderate' : 'low';
      return { valid: true, primaryValue: `Stade ${s}`, interpretation: Number(s) >= 3 ? 'Fracture très déplacée — Vérifier pouls radial et nerfs (médian/interosseux ant./radial) et réduction chirurgicale urgente' : `Stade ${s}`, riskLevel, clinicalSummaryLine: `Fracture supracondylienne Lagrange-Rigault : Stade ${s}` };
    },
  },
  {
    id: 'landry_lansky',
    title: 'Échelle de Landry / Lansky (Play-Performance Status Pédiatrique)',
    shortTitle: 'Lansky (Pédia)',
    category: 'pediatrie_obstetrique',
    type: 'scale',
    description: 'Équivalent pédiatrique (1–16 ans) de l’indice de Karnofsky évaluant l’activité ludique et quotidienne de l’enfant (0 à 100).',
    keywords: ['lansky', 'landry', 'pédiatrie', 'oncopédiatrie', 'performance status'],
    fields: [
      {
        id: 'score',
        label: 'Niveau d’activité ludique de l’enfant (0–100)',
        type: 'select',
        defaultValue: '90',
        options: [
          { value: '100', label: '100 — Pleinement actif, normal' },
          { value: '90', label: '90 — Restriction minime lors d’efforts physiques intenses' },
          { value: '80', label: '80 — Actif, mais se fatigue plus vite' },
          { value: '70', label: '70 — Moins de jeux actifs et moins de temps passé à jouer' },
          { value: '60', label: '60 — Debout mais peu actif ; jeux calmes le plus souvent' },
          { value: '50', label: '50 — S’habille mais reste allongé une grande partie du jour ; jeux calmes' },
          { value: '40', label: '40 — Principalement alité ; participe à des activités calmes' },
          { value: '30', label: '30 — Alité ; a besoin d’aide même pour des jeux calmes' },
          { value: '20', label: '20 — Souvent endormi ; jeux très limités passifs' },
          { value: '10', label: '10 — Ne joue pas, ne se lève pas du lit' },
          { value: '0', label: '0 — Aréactif' },
        ],
      },
    ],
    formulaText: 'Score de 0 à 100 par tranches de 10 (Lansky et al. 1987).',
    thresholdsText: '80–100 : Bon état général | 50–70 : Limitation modérée | ≤ 40 : État général altéré.',
    referenceText: 'Lansky SB et al. The measurement of performance in childhood cancer patients. Cancer. 1987.',
    calculate: (inputs) => {
      const s = Number(inputs.score || 90);
      return { valid: true, primaryValue: `${s} / 100`, interpretation: s >= 80 ? 'Activité pédiatrique subnormale' : s >= 50 ? 'Restriction modérée de l’activité' : 'Altération sévère de l’état général', riskLevel: s <= 40 ? 'high' : s <= 70 ? 'moderate' : 'normal', clinicalSummaryLine: `Score de Lansky : ${s}/100` };
    },
  },
  {
    id: 'ldl_friedewald',
    title: 'Calcul du LDL-Cholestérol (Formule de Friedewald)',
    shortTitle: 'LDL (Friedewald)',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Calcul du LDL-cholestérol à partir du cholestérol total, HDL et triglycérides (valide si TG < 4,0 g/L ou < 4,5 mmol/L).',
    keywords: ['ldl', 'friedewald', 'cholestérol', 'triglycérides', 'dyslipidémie'],
    variants: [
      { value: 'gl', label: 'Unités conventionnelles (g/L)' },
      { value: 'mmol', label: 'Unités SI (mmol/L)' },
    ],
    fields: [
      { id: 'ct', label: 'Cholestérol total', type: 'number', step: 0.05, min: 0.5, max: 15, defaultValue: 2.1 },
      { id: 'hdl', label: 'HDL-Cholestérol', type: 'number', step: 0.05, min: 0.1, max: 5, defaultValue: 0.5 },
      { id: 'tg', label: 'Triglycérides', type: 'number', step: 0.05, min: 0.2, max: 20, defaultValue: 1.5 },
    ],
    formulaText: 'En g/L : LDL = CT − HDL − (TG / 5) [si TG < 4,0 g/L] | En mmol/L : LDL = CT − HDL − (TG / 2,2) [si TG < 4,5 mmol/L].',
    thresholdsText: 'Cibles ESC selon risque CV : < 1,16 g/L (faible), < 1,0 g/L (modéré), < 0,70 g/L (élevé), < 0,55 g/L (très élevé).',
    referenceText: 'Friedewald WT et al. Estimation of the concentration of low-density lipoprotein cholesterol in plasma. Clin Chem. 1972.',
    calculate: (inputs, variant = 'gl') => {
      const ct = parseNum(inputs.ct);
      const hdl = parseNum(inputs.hdl);
      const tg = parseNum(inputs.tg);
      if (!ct || !hdl || !tg) return invalidResult('Renseigner CT, HDL et TG.');
      const isMmol = variant === 'mmol';
      const maxTg = isMmol ? 4.5 : 4.0;
      if (tg >= maxTg) {
        return invalidResult(`Triglycérides ≥ ${maxTg} ${isMmol ? 'mmol/L' : 'g/L'} : formule de Friedewald non valide (dosage direct LDL ou ApoB nécessaire).`);
      }
      const ldl = isMmol ? ct - hdl - tg / 2.2 : ct - hdl - tg / 5;
      const nonHdl = ct - hdl;
      const ldlGl = isMmol ? ldl * 0.3867 : ldl;
      const riskLevel: RiskLevel = ldlGl > 1.9 ? 'high' : ldlGl > 1.3 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(ldl, 2)} ${isMmol ? 'mmol/L' : 'g/L'}`,
        unit: isMmol ? 'mmol/L' : 'g/L',
        interpretation: `Non-HDL cholestérol : ${roundNum(nonHdl, 2)} ${isMmol ? 'mmol/L' : 'g/L'}`,
        riskLevel,
        clinicalSummaryLine: `LDL-c (Friedewald) : ${roundNum(ldl, 2)} ${isMmol ? 'mmol/L' : 'g/L'} (Non-HDL ${roundNum(nonHdl, 2)})`,
      };
    },
  },
  {
    id: 'le_fort',
    title: 'Classification de Le Fort (Fractures complexes du massif facial)',
    shortTitle: 'Le Fort (Face)',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Classification des fractures disjonctions cranio-faciales de René Le Fort (Types I, II, III).',
    keywords: ['le fort', 'maxillo-facial', 'fracture face', 'orbite', 'malocculsion'],
    fields: [
      {
        id: 'type',
        label: 'Trait de disjonction maxillo-faciale',
        type: 'radio',
        defaultValue: 'II',
        options: [
          { value: 'I', label: 'Le Fort I (Guerin) — Disjonction transversale basse détachant le plateau palato-alvéolaire (sous-nasale)' },
          { value: 'II', label: 'Le Fort II (Pyramidal) — Disjonction passant par les os propres du nez, parois internes/planchers orbitaires et maxillaires' },
          { value: 'III', label: 'Le Fort III — Disjonction cranio-faciale haute passant par la suture fronto-malaire, planchers orbitaires et arcades zygomatiques' },
        ],
      },
    ],
    formulaText: 'Types I, II et III.',
    thresholdsText: 'Rechercher systématiquement : trouble d’articulé dentaire, diplopie/incarcération oculaire, rhinorrhée cérébrospinale (brèche ostéo-méningée) et épistaxis massive.',
    referenceText: 'Le Fort R. Étude expérimentale sur les fractures de la mâchoire supérieure. Rev Chir. 1901.',
    calculate: (inputs) => {
      const t = String(inputs.type || 'II');
      return {
        valid: true,
        primaryValue: `Le Fort ${t}`,
        interpretation: t === 'III' ? 'Disjonction cranio-faciale complète — Risque élevé d’atteinte orbitaire, VAS et brèche méningée' : t === 'II' ? 'Fracture pyramidale avec atteinte orbitaire/infra-orbitaire (V2)' : 'Fracture transversale basse du maxillaire (trouble d’articulé dentaire)',
        riskLevel: t === 'III' ? 'high' : 'moderate',
        clinicalSummaryLine: `Fracture du massif facial : Le Fort ${t}`,
      };
    },
  },
  {
    id: 'lee_rcri',
    title: 'Score de Lee / RCRI (Risque cardiaque en chirurgie non cardiaque)',
    shortTitle: 'Score de Lee (RCRI)',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Revised Cardiac Risk Index évaluant le risque d’événement cardiaque majeur péri-opératoire sur 6 facteurs (0 à 6).',
    keywords: ['lee', 'rcri', 'chirurgie non cardiaque', 'anesthésie', 'risque cardiaque'],
    fields: [
      { id: 'chir', label: '1. Chirurgie à haut risque (intrapéritonéale, intrathoracique ou vasculaire sus-inguinale) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'coro', label: '2. Antécédent de cardiopathie ischémique (IDM, angor, onde Q, test positif) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'ic', label: '3. Antécédent d’insuffisance cardiaque congestive (+1)', type: 'checkbox', defaultValue: false },
      { id: 'avc', label: '4. Antécédent d’AVC ou d’AIT (+1)', type: 'checkbox', defaultValue: false },
      { id: 'ins', label: '5. Diabète insulinotraité (+1)', type: 'checkbox', defaultValue: false },
      { id: 'creat', label: '6. Créatininémie pré-opératoire > 177 µmol/L (> 2,0 mg/dL) (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par facteur de risque (0 à 6).',
    thresholdsText: '0 : Très faible (~0,4–3,9 %) | 1 : Faible (~1–6 %) | 2 : Modéré (~7–10 %) | ≥ 3 : Élevé (> 11–15 % — bilan cardiologique / troponine post-op).',
    referenceText: 'Lee TH et al. Derivation and prospective validation of a simple index for prediction of cardiac risk of major noncardiac surgery. Circulation. 1999.',
    calculate: (inputs) => {
      const s = ['chir', 'coro', 'ic', 'avc', 'ins', 'creat'].filter((k) => isChecked(inputs[k])).length;
      const riskLevel: RiskLevel = s >= 3 ? 'high' : s >= 2 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 6`,
        interpretation: s >= 3 ? 'Haut risque cardiaque péri-opératoire (≥ 3)' : s === 2 ? 'Risque intermédiaire (2)' : 'Risque faible (0–1)',
        riskLevel,
        clinicalSummaryLine: `Score de Lee (RCRI) : ${s}/6`,
      };
    },
  },
  {
    id: 'lequesne_genou',
    title: 'Indice algo-fonctionnel de Lequesne — Genou (Gonarthrose)',
    shortTitle: 'Lequesne Genou',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Évaluation de la douleur, du périmètre de marche et des difficultés quotidiennes dans la gonarthrose (0 à 24).',
    keywords: ['lequesne', 'gonarthrose', 'genou', 'arthrose', 'prothèse', 'rhumatologie'],
    fields: [
      { id: 'douleur', label: 'I. Douleur / Gêne (nocturne + dérochage + station debout + marche + se relever) — sous-score (0–8)', type: 'number', min: 0, max: 8, step: 0.5, defaultValue: 3 },
      { id: 'marche', label: 'II. Périmètre de marche maximal (0 = illimité → 6 = < 100 m ; +1 si 1 canne, +2 si 2 cannes) — sous-score (0–8)', type: 'number', min: 0, max: 8, step: 0.5, defaultValue: 2 },
      { id: 'avq', label: 'III. Difficultés vie quotidienne (escaliers monter/descendre, s’accroupir, terrain irrégulier) — sous-score (0–8)', type: 'number', min: 0, max: 8, step: 0.5, defaultValue: 3 },
    ],
    formulaText: 'Somme des 3 sections (0 à 24).',
    thresholdsText: '1–4 : Léger | 5–7 : Modéré | 8–10 : Sévère | 11–13 : Très sévère | ≥ 14 : Extrêmement sévère (discussion arthroplastie dès 10–12).',
    referenceText: 'Lequesne MG et al. Indexes of severity for osteoarthritis of the hip and knee. Scand J Rheumatol Suppl. 1987.',
    calculate: (inputs) => {
      const s =
        Math.min(8, Math.max(0, parseNum(inputs.douleur) ?? 0)) +
        Math.min(8, Math.max(0, parseNum(inputs.marche) ?? 0)) +
        Math.min(8, Math.max(0, parseNum(inputs.avq) ?? 0));
      const riskLevel: RiskLevel = s >= 11 ? 'high' : s >= 8 ? 'moderate' : 'low';
      const interp = s >= 14 ? 'Handicap EXTRÊMEMENT sévère' : s >= 11 ? 'Handicap TRÈS SÉVÈRE (indication chirurgicale à discuter)' : s >= 8 ? 'Handicap sévère' : s >= 5 ? 'Handicap modéré' : 'Handicap léger';
      return { valid: true, primaryValue: `${roundNum(s, 1)} / 24`, interpretation: interp, riskLevel, clinicalSummaryLine: `Indice de Lequesne (Genou) : ${roundNum(s, 1)}/24 (${interp})` };
    },
  },
  {
    id: 'lequesne_hanche',
    title: 'Indice algo-fonctionnel de Lequesne — Hanche (Coxarthrose)',
    shortTitle: 'Lequesne Hanche',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Évaluation de la douleur et du handicap fonctionnel dans la coxarthrose (0 à 24).',
    keywords: ['lequesne', 'coxarthrose', 'hanche', 'arthrose', 'pth', 'rhumatologie'],
    fields: [
      { id: 'douleur', label: 'I. Douleur / Gêne (nocturne, dérochage matinal, station debout, marche, position assise) — sous-score (0–8)', type: 'number', min: 0, max: 8, step: 0.5, defaultValue: 3 },
      { id: 'marche', label: 'II. Périmètre de marche (+1 ou +2 si cannes) — sous-score (0–8)', type: 'number', min: 0, max: 8, step: 0.5, defaultValue: 2 },
      { id: 'avq', label: 'III. Vie quotidienne (mettre chaussettes, ramasser objet, escaliers, sortir voiture) — sous-score (0–8)', type: 'number', min: 0, max: 8, step: 0.5, defaultValue: 3 },
    ],
    formulaText: 'Somme des 3 sections (0 à 24).',
    thresholdsText: '≥ 10–12 : Handicap sévère à très sévère (indication classique de prothèse totale de hanche si échec du traitement médical).',
    referenceText: 'Lequesne MG et al. Scand J Rheumatol Suppl. 1987.',
    calculate: (inputs) => {
      const s =
        Math.min(8, Math.max(0, parseNum(inputs.douleur) ?? 0)) +
        Math.min(8, Math.max(0, parseNum(inputs.marche) ?? 0)) +
        Math.min(8, Math.max(0, parseNum(inputs.avq) ?? 0));
      const riskLevel: RiskLevel = s >= 11 ? 'high' : s >= 8 ? 'moderate' : 'low';
      const interp = s >= 14 ? 'Handicap EXTRÊMEMENT sévère' : s >= 11 ? 'Handicap TRÈS SÉVÈRE (discussion PTH)' : s >= 8 ? 'Handicap sévère' : s >= 5 ? 'Handicap modéré' : 'Handicap léger';
      return { valid: true, primaryValue: `${roundNum(s, 1)} / 24`, interpretation: interp, riskLevel, clinicalSummaryLine: `Indice de Lequesne (Hanche) : ${roundNum(s, 1)}/24 (${interp})` };
    },
  },
  {
    id: 'lichtiger',
    title: 'Score de Lichtiger (Suivi Colite Aiguë Grave / RCH)',
    shortTitle: 'Lichtiger (CAG)',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Score quotidien d’évaluation clinique de la réponse thérapeutique (corticoïdes IV, ciclosporine, infliximab) dans la colite aiguë grave (0–21).',
    keywords: ['lichtiger', 'colite aiguë grave', 'rch', 'rectocolite hémorragique', 'gastroentérologie'],
    fields: [
      { id: 'selles', label: '1. Nombre de selles/jour (0–2: 0 | 3–4: 1 | 5–6: 2 | 7–9: 3 | ≥10: 4)', type: 'select', defaultValue: '2', options: [{ value: '0', label: '0–2 (0)' }, { value: '1', label: '3–4 (+1)' }, { value: '2', label: '5–6 (+2)' }, { value: '3', label: '7–9 (+3)' }, { value: '4', label: '≥ 10 (+4)' }] },
      { id: 'diarrhee_noct', label: '2. Diarrhée nocturne (+1)', type: 'checkbox', defaultValue: false },
      { id: 'rectorragie', label: '3. Rectorragies (% de selles sanglantes)', type: 'select', defaultValue: '1', options: [{ value: '0', label: '0 % (0)' }, { value: '1', label: '< 50 % (+1)' }, { value: '2', label: '≥ 50 % (+2)' }, { value: '3', label: '100 % (+3)' }] },
      { id: 'incont', label: '4. Incontinence fécale (+1)', type: 'checkbox', defaultValue: false },
      { id: 'douleurs', label: '5. Douleurs abdominales (0–3)', type: 'select', defaultValue: '1', options: [{ value: '0', label: 'Aucune (0)' }, { value: '1', label: 'Légères (+1)' }, { value: '2', label: 'Modérées (+2)' }, { value: '3', label: 'Sévères (+3)' }] },
      { id: 'etat_gen', label: '6. État général (0 = parfait → 5 = très mauvais)', type: 'number', min: 0, max: 5, defaultValue: 2 },
      { id: 'palp', label: '7. Douleur abdominale provoquée à la palpation (0–3)', type: 'select', defaultValue: '1', options: [{ value: '0', label: 'Absente (0)' }, { value: '1', label: 'Légère (+1)' }, { value: '2', label: 'Modérée (+2)' }, { value: '3', label: 'Sévère / défense (+3)' }] },
      { id: 'antidiarrh', label: '8. Besoin d’antidiarrhéiques (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de 0 à 21 (Lichtiger et al. 1994).',
    thresholdsText: '≥ 10 : Colite aiguë grave active | Réponse définie par score < 10 avec baisse ≥ 3 points sur 2 jours consécutifs (échec si persistante > 10 à J3–J5 → 2e ligne).',
    referenceText: 'Lichtiger S et al. Cyclosporine in severe ulcerative colitis refractory to steroid therapy. N Engl J Med. 1994.',
    calculate: (inputs) => {
      const s =
        Number(inputs.selles || 0) +
        (isChecked(inputs.diarrhee_noct) ? 1 : 0) +
        Number(inputs.rectorragie || 0) +
        (isChecked(inputs.incont) ? 1 : 0) +
        Number(inputs.douleurs || 0) +
        Math.min(5, Math.max(0, Math.round(parseNum(inputs.etat_gen) ?? 0))) +
        Number(inputs.palp || 0) +
        (isChecked(inputs.antidiarrh) ? 1 : 0);
      const riskLevel: RiskLevel = s >= 10 ? 'high' : s >= 6 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 21`,
        interpretation: s >= 10 ? 'Colite aiguë grave active (≥ 10) — Surveillance médico-chirurgicale étroite' : 'Score < 10 (amélioration / poussée modérée)',
        riskLevel,
        clinicalSummaryLine: `Score de Lichtiger (CAG) : ${s}/21`,
      };
    },
  },
  {
    id: 'liege_score',
    title: 'Score de Glasgow-Liège (Coma + Réflexes du tronc cérébral)',
    shortTitle: 'Glasgow-Liège',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Association du score de Glasgow (3–15) et de la cotation hiérarchique des réflexes du tronc cérébral (0–5) = score total 3 à 20 (Born 1982).',
    keywords: ['glasgow-liège', 'liège', 'coma', 'tronc cérébral', 'réflexes', 'réanimation'],
    fields: [
      { id: 'gcs', label: 'Score de Glasgow (3 à 15)', type: 'number', min: 3, max: 15, defaultValue: 8 },
      {
        id: 'refl',
        label: 'Meilleur réflexe du tronc cérébral présent (0–5)',
        type: 'select',
        defaultValue: '5',
        options: [
          { value: '5', label: '5 — Fronto-orbiculaire présent (+5)' },
          { value: '4', label: '4 — Oculocéphalique vertical présent (+4)' },
          { value: '3', label: '3 — Photomoteur présent (+3)' },
          { value: '2', label: '2 — Oculocéphalique horizontal présent (+2)' },
          { value: '1', label: '1 — Oculocardiaque présent (+1)' },
          { value: '0', label: '0 — Aucun réflexe du tronc présent (0)' },
        ],
      },
    ],
    formulaText: 'Score = GCS (3–15) + Réflexes du tronc (0–5), de 3 à 20.',
    thresholdsText: 'Score = 3 : Abolition de toute réactivité corticale et du tronc cérébral (compatible état de mort encéphalique clinique).',
    referenceText: 'Born JD et al. The Glasgow-Liège scale in severe head injury. Acta Neurochir. 1982.',
    calculate: (inputs) => {
      const gcs = Math.min(15, Math.max(3, Math.round(parseNum(inputs.gcs) ?? 8)));
      const refl = Number(inputs.refl || 0);
      const total = gcs + refl;
      const riskLevel: RiskLevel = total <= 8 ? 'high' : total <= 14 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${total} / 20`,
        interpretation: total === 3 ? 'Score minimal 3/20 — Abolition complète des réflexes du tronc' : `GCS ${gcs} + Tronc ${refl}`,
        riskLevel,
        clinicalSummaryLine: `Score de Glasgow-Liège : ${total}/20 (GCS ${gcs}, tronc ${refl})`,
      };
    },
  },
  {
    id: 'lille_score',
    title: 'Score de Lille (Réponse aux corticoïdes à J7 — Hépatite Alcoolique Aiguë)',
    shortTitle: 'Score de Lille',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Évaluation à J7 (ou J4) de la réponse biologique à la corticothérapie dans l’hépatite alcoolique aiguë sévère (Louvet et al. 2007).',
    keywords: ['lille', 'hépatite alcoolique aiguë', 'corticoïdes', 'bilirubine', 'foie'],
    fields: [
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 18, max: 95, defaultValue: 52, patientPrefillKey: 'age' },
      { id: 'alb', label: 'Albuminémie à J0', type: 'number', unit: 'g/L', min: 10, max: 55, defaultValue: 26 },
      { id: 'bili0', label: 'Bilirubine totale à J0 (µmol/L)', type: 'number', unit: 'µmol/L', min: 10, max: 900, defaultValue: 240 },
      { id: 'bili7', label: 'Bilirubine totale à J7 (µmol/L)', type: 'number', unit: 'µmol/L', min: 10, max: 900, defaultValue: 150 },
      { id: 'tp0', label: 'TP à J0 (%) ou INR — saisir TQ patient ou % (ici TP %)', type: 'number', unit: '%', min: 10, max: 110, defaultValue: 38 },
      { id: 'ir', label: 'Insuffisance rénale (Créatinine > 115 µmol/L / > 1,3 mg/dL) à J0', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'R = 3,19 − 0,101×Âge + 0,147×Alb_g/L + 0,0165×(Bili0 − Bili7) − 0,206×IR − 0,0065×Bili0 − 0,0096×TP_sec (converti via TP%). Lille = e^−R / (1 + e^−R).',
    thresholdsText: '< 0,45 : Répondeur (survie 6 mois ~85 % — poursuivre prednisolone 28 j) | ≥ 0,45 : Non-répondeur (survie 6 mois ~25 % — arrêt corticoïdes, discuter greffe précoce).',
    referenceText: 'Louvet A et al. The Lille model: a new tool for therapeutic strategy in patients with severe alcoholic hepatitis treated with steroids. Hepatology. 2007.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const alb = parseNum(inputs.alb);
      const b0 = parseNum(inputs.bili0);
      const b7 = parseNum(inputs.bili7);
      const tp = parseNum(inputs.tp0);
      if (!age || !alb || !b0 || !b7 || !tp) return invalidResult('Renseigner toutes les variables.');
      const ir = isChecked(inputs.ir) ? 1 : 0;
      const ptSec = 12 * (100 / Math.max(10, tp));
      const r = 3.19 - 0.101 * age + 0.147 * alb + 0.0165 * (b0 - b7) - 0.206 * ir - 0.0065 * b0 - 0.0096 * ptSec;
      const lille = Math.exp(-r) / (1 + Math.exp(-r));
      const riskLevel: RiskLevel = lille >= 0.45 ? 'high' : 'low';
      return {
        valid: true,
        primaryValue: roundNum(lille, 3),
        interpretation: lille >= 0.45 ? 'Score ≥ 0,45 — NON-RÉPONDEUR aux corticoïdes (arrêt prednisolone recommandé)' : 'Score < 0,45 — RÉPONDEUR aux corticoïdes (poursuivre traitement 28 jours)',
        riskLevel,
        clinicalSummaryLine: `Score de Lille (HAA) : ${roundNum(lille, 3)} (${lille >= 0.45 ? 'non-répondeur ≥ 0,45' : 'répondeur < 0,45'})`,
      };
    },
  },
];
