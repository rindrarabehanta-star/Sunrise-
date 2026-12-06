import { CALCULATORS_0_TO_B } from './calculatorsCatalog0toB';
import { CALCULATORS_C_TO_D } from './calculatorsCatalogCtoD';
import { CALCULATORS_E_TO_G } from './calculatorsCatalogEtoG';
import { CALCULATORS_H_TO_L } from './calculatorsCatalogHtoL';
import { CALCULATORS_M_TO_T } from './calculatorsCatalogMtoT';
import { CALCULATORS_METAB_HEMAT } from './calculatorsCatalogMetabHemat';
import { CALCULATORS_PNEUMO_PEDIA } from './calculatorsCatalogPneumoPedia';
import { CALCULATORS_URG_NEURO_CARDIO, parseNum, roundNum } from './calculatorsCatalogUrgNeuroCardio';
import type {
  CalculatorCategoryId,
  CalculatorCategoryMeta,
  CalculatorDefinition,
  CalculatorInputValues,
  ParsedVitalSigns,
  RiskLevel,
  VitalSignLiveSummary,
  VitalSignScoreItem,
} from './calculatorsTypes';
import { getValue } from './utils';

export const CALCULATOR_CATEGORIES: CalculatorCategoryMeta[] = [
  { id: 'all', label: 'Toutes catégories', shortLabel: 'Tout', icon: 'fa-layer-group' },
  { id: 'acces_veineux', label: 'Accès veineux et gestes techniques', shortLabel: 'Accès veineux', icon: 'fa-syringe' },
  { id: 'urgences_rea', label: 'Urgences, choc, trauma et réa', shortLabel: 'Urgences / Réa', icon: 'fa-truck-medical' },
  { id: 'sedation_neuro_psy', label: 'Sédation, neurologie et psychiatrie', shortLabel: 'Neuro / Psy', icon: 'fa-brain' },
  { id: 'cardio_vasculaire', label: 'Cardiovasculaire, thromboembolie & vasculaire', shortLabel: 'Cardio / Vasc.', icon: 'fa-heart-pulse' },
  { id: 'pneumo_sommeil', label: 'Pneumologie, ventilation et sommeil', shortLabel: 'Pneumo / Sommeil', icon: 'fa-lungs' },
  { id: 'pediatrie_obstetrique', label: 'Pédiatrie, obstétrique et périnatalité', shortLabel: 'Pédia / Obst.', icon: 'fa-baby' },
  { id: 'metabolisme_nephro_hepato', label: 'Métabolisme, néphro, hépato & nutrition', shortLabel: 'Métab / Néphro', icon: 'fa-flask-vial' },
  { id: 'hemato_infectio_rhumato_divers', label: 'Hémato, infectio, rhumato, onco & divers', shortLabel: 'Hémato / Divers', icon: 'fa-notes-medical' },
];

export const ALL_CALCULATORS: CalculatorDefinition[] = [
  ...CALCULATORS_0_TO_B,
  ...CALCULATORS_C_TO_D,
  ...CALCULATORS_E_TO_G,
  ...CALCULATORS_H_TO_L,
  ...CALCULATORS_M_TO_T,
  ...CALCULATORS_URG_NEURO_CARDIO,
  ...CALCULATORS_PNEUMO_PEDIA,
  ...CALCULATORS_METAB_HEMAT,
];

export interface BioReferenceItem {
  group: string;
  name: string;
  range: string;
  unit: string;
  note?: string;
}

export const BIO_REFERENCE_VALUES: BioReferenceItem[] = [
  { group: 'NFS / Hématologie', name: 'Hémoglobine (Hb)', range: 'H: 13–17 | F: 12–16', unit: 'g/dL' },
  { group: 'NFS / Hématologie', name: 'Leucocytes (GB)', range: '4,0 – 10,0', unit: 'G/L (×10⁹/L)' },
  { group: 'NFS / Hématologie', name: 'Polynucléaires neutrophiles (PNN)', range: '1,8 – 7,5', unit: 'G/L' },
  { group: 'NFS / Hématologie', name: 'Lymphocytes', range: '1,0 – 4,0', unit: 'G/L' },
  { group: 'NFS / Hématologie', name: 'Plaquettes', range: '150 – 400', unit: 'G/L' },
  { group: 'NFS / Hématologie', name: 'VGM', range: '80 – 100', unit: 'fL' },
  { group: 'Hémostase', name: 'TP / INR', range: 'TP > 70 % | INR 0,8–1,2', unit: '% / ratio' },
  { group: 'Hémostase', name: 'TCA (ratio malade/témoin)', range: '0,8 – 1,2', unit: 'ratio' },
  { group: 'Hémostase', name: 'Fibrinogène', range: '2,0 – 4,0', unit: 'g/L' },
  { group: 'Hémostase', name: 'D-Dimères', range: '< 500 (ou Âge×10 si ≥50 ans)', unit: 'µg/L (ng/mL)' },
  { group: 'Ionogramme / Rénal', name: 'Natrémie (Na+)', range: '135 – 145', unit: 'mmol/L' },
  { group: 'Ionogramme / Rénal', name: 'Kaliémie (K+)', range: '3,5 – 5,0', unit: 'mmol/L' },
  { group: 'Ionogramme / Rénal', name: 'Chlorémie (Cl−)', range: '98 – 107', unit: 'mmol/L' },
  { group: 'Ionogramme / Rénal', name: 'Bicarbonates (HCO3− / RA)', range: '22 – 28', unit: 'mmol/L' },
  { group: 'Ionogramme / Rénal', name: 'Calcémie totale (corrigée)', range: '2,20 – 2,60', unit: 'mmol/L' },
  { group: 'Ionogramme / Rénal', name: 'Créatininémie', range: 'H: 60–110 | F: 45–90', unit: 'µmol/L' },
  { group: 'Ionogramme / Rénal', name: 'Urée plasmatique', range: '2,5 – 7,5', unit: 'mmol/L' },
  { group: 'Ionogramme / Rénal', name: 'Glycémie à jeun', range: '3,9 – 5,5 (0,70–1,00 g/L)', unit: 'mmol/L' },
  { group: 'Hépato-pancréatique', name: 'ASAT / ALAT', range: '< 35 – 40', unit: 'UI/L' },
  { group: 'Hépato-pancréatique', name: 'Gamma-GT (GGT)', range: 'H < 55 | F < 38', unit: 'UI/L' },
  { group: 'Hépato-pancréatique', name: 'Phosphatases alcalines (PAL)', range: '40 – 130', unit: 'UI/L' },
  { group: 'Hépato-pancréatique', name: 'Bilirubine totale', range: '< 17 (< 1,0 mg/dL)', unit: 'µmol/L' },
  { group: 'Hépato-pancréatique', name: 'Albuminémie', range: '35 – 50', unit: 'g/L' },
  { group: 'Hépato-pancréatique', name: 'Lipasémie', range: '< 60 (pathologique si ≥ 3N)', unit: 'UI/L' },
  { group: 'Inflammation / Cardiaque', name: 'CRP', range: '< 5', unit: 'mg/L' },
  { group: 'Inflammation / Cardiaque', name: 'Procalcitonine (PCT)', range: '< 0,1 (sepsis > 0,5–2)', unit: 'ng/mL' },
  { group: 'Inflammation / Cardiaque', name: 'Lactates artériels / veineux', range: '0,5 – 2,0', unit: 'mmol/L' },
  { group: 'Gazométrie artérielle', name: 'pH artériel', range: '7,35 – 7,45', unit: 'unités pH' },
  { group: 'Gazométrie artérielle', name: 'PaO2', range: '80 – 100', unit: 'mmHg' },
  { group: 'Gazométrie artérielle', name: 'PaCO2', range: '35 – 45', unit: 'mmHg' },
  { group: 'Gazométrie artérielle', name: 'SaO2', range: '95 – 100', unit: '%' },
];

export function getCalculatorById(id: string): CalculatorDefinition | undefined {
  return ALL_CALCULATORS.find((c) => c.id === id);
}

export function getCategoryMeta(id: CalculatorCategoryId): CalculatorCategoryMeta {
  return CALCULATOR_CATEGORIES.find((c) => c.id === id) || CALCULATOR_CATEGORIES[0];
}

export function filterCalculators(
  search: string,
  category: CalculatorCategoryId,
  sortAlpha = false
): CalculatorDefinition[] {
  const q = search
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const list = ALL_CALCULATORS.filter((calc) => {
    if (category !== 'all' && calc.category !== category) return false;
    if (!q) return true;
    const hay = [calc.title, calc.shortTitle || '', calc.description, ...calc.keywords]
      .join(' ')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return hay.includes(q);
  });

  if (sortAlpha) {
    return [...list].sort((a, b) => a.title.localeCompare(b.title, 'fr'));
  }
  return list;
}

export function parseBloodPressure(rawTa: string): { pas: number | null; pad: number | null } {
  const clean = String(rawTa || '').trim();
  if (!clean) return { pas: null, pad: null };
  const slash = clean.match(/(\d+(?:[.,]\d+)?)\s*[/\\-]\s*(\d+(?:[.,]\d+)?)/);
  if (slash) {
    let pas = parseNum(slash[1]);
    let pad = parseNum(slash[2]);
    // Si saisie en cmHg ex: 12/8
    if (pas !== null && pad !== null && pas <= 30 && pad <= 20) {
      pas = Math.round(pas * 10);
      pad = Math.round(pad * 10);
    }
    return { pas, pad };
  }
  const single = parseNum(clean.replace(/[^\d.,]/g, ''));
  if (single !== null && single > 30) {
    return { pas: single, pad: null };
  }
  return { pas: null, pad: null };
}

function parseLeadingNumber(raw: string): number | null {
  const m = String(raw || '').trim().match(/-?\d+(?:[.,]\d+)?/);
  return m ? parseNum(m[0]) : null;
}

export function parseVitalSignsFromForm(): ParsedVitalSigns {
  const taRaw = getValue('om-vital-ta');
  const { pas, pad } = parseBloodPressure(taRaw);
  const fc = parseLeadingNumber(getValue('om-vital-fc'));
  const fr = parseLeadingNumber(getValue('om-vital-fr'));
  const temp = parseLeadingNumber(getValue('om-vital-temp'));
  const spo2 = parseLeadingNumber(getValue('om-vital-spo2'));
  const poids = parseLeadingNumber(getValue('om-vital-poids'));
  const imc = parseLeadingNumber(getValue('om-vital-imc'));
  const ips = getValue('om-vital-ips');
  const age = parseLeadingNumber(getValue('field-age'));
  const sexe = getValue('field-sexe') === 'F' ? 'F' : 'M';

  return { pas, pad, fc, fr, temp, spo2, poids, imc, ips, age, sexe };
}

export function buildPrefillInputsForCalculator(
  calc: CalculatorDefinition,
  parsed: ParsedVitalSigns
): CalculatorInputValues {
  const values: CalculatorInputValues = {};
  calc.fields.forEach((f) => {
    if (f.defaultValue !== undefined) {
      values[f.id] = f.defaultValue;
    }
    if (!f.patientPrefillKey) return;
    const map: Record<NonNullable<typeof f.patientPrefillKey>, string | number | null> = {
      pas: parsed.pas,
      pad: parsed.pad,
      fc: parsed.fc,
      fr: parsed.fr,
      temp: parsed.temp,
      spo2: parsed.spo2,
      poids: parsed.poids,
      imc: parsed.imc,
      age: parsed.age,
      sexe: parsed.sexe,
    };
    const v = map[f.patientPrefillKey];
    if (v !== null && v !== '') {
      values[f.id] = v;
    }
  });
  return values;
}

export function computeVitalSignsLiveScores(parsed: ParsedVitalSigns): VitalSignLiveSummary {
  const { pas, pad, fc, fr, temp, spo2, poids, imc } = parsed;
  const hasAnyVital = [pas, pad, fc, fr, temp, spo2, poids, imc].some((v) => v !== null);
  const scores: VitalSignScoreItem[] = [];

  // 1. PAM (Pression artérielle moyenne)
  if (pas !== null && pad !== null && pas > pad && pad > 0) {
    const pam = (pas + 2 * pad) / 3;
    const riskLevel: RiskLevel = pam < 65 ? 'high' : pam < 70 || pam > 110 ? 'moderate' : 'normal';
    const interpretation =
      pam < 65
        ? 'Hypoperfusion (< 65 mmHg)'
        : pam < 70
        ? 'Limite basse (65–69 mmHg)'
        : pam > 110
        ? 'Élevée (> 110 mmHg)'
        : 'Normale (70–100 mmHg)';
    scores.push({
      id: 'vital_pam',
      calculatorId: 'pam',
      name: 'PAM',
      valueText: `${roundNum(pam, 1)} mmHg`,
      interpretation,
      riskLevel,
      complete: true,
    });
  } else {
    scores.push({
      id: 'vital_pam',
      calculatorId: 'pam',
      name: 'PAM',
      valueText: '—',
      interpretation: 'Saisir TA (ex: 120/80)',
      riskLevel: 'info',
      complete: false,
    });
  }

  // 2. Shock Index (FC / PAS)
  if (fc !== null && pas !== null && pas > 0 && fc > 0) {
    const si = fc / pas;
    const riskLevel: RiskLevel = si >= 1.0 ? 'high' : si >= 0.8 ? 'moderate' : si < 0.5 ? 'low' : 'normal';
    const interpretation =
      si >= 1.4
        ? 'Choc sévère (≥ 1,4)'
        : si >= 1.0
        ? 'Choc probable (≥ 1,0)'
        : si >= 0.8
        ? 'Vigilance (0,8–0,99)'
        : 'Normal (0,5–0,7)';
    scores.push({
      id: 'vital_si',
      calculatorId: 'shock_index',
      name: 'Shock Index',
      valueText: roundNum(si, 2),
      interpretation,
      riskLevel,
      complete: true,
    });
  } else {
    scores.push({
      id: 'vital_si',
      calculatorId: 'shock_index',
      name: 'Shock Index',
      valueText: '—',
      interpretation: 'Saisir TA syst. + FC',
      riskLevel: 'info',
      complete: false,
    });
  }

  // 3. qSOFA (FR ≥ 22, PAS ≤ 100 + note GCS)
  if (fr !== null || pas !== null) {
    const pFr = fr !== null && fr >= 22 ? 1 : 0;
    const pPas = pas !== null && pas <= 100 ? 1 : 0;
    const total = pFr + pPas;
    const riskLevel: RiskLevel = total >= 2 ? 'high' : total === 1 ? 'moderate' : 'low';
    const interpretation =
      total >= 2
        ? '≥ 2/3 (Sepsis/risque élevé)'
        : total === 1
        ? '1/2 vitaux (+1 si confusion/GCS<15)'
        : '0/2 vitaux (hors GCS)';
    scores.push({
      id: 'vital_qsofa',
      calculatorId: 'qsofa',
      name: 'qSOFA (vitaux)',
      valueText: `${total}/3`,
      interpretation,
      riskLevel,
      complete: fr !== null && pas !== null,
    });
  } else {
    scores.push({
      id: 'vital_qsofa',
      calculatorId: 'qsofa',
      name: 'qSOFA (vitaux)',
      valueText: '—',
      interpretation: 'Saisir FR + TA',
      riskLevel: 'info',
      complete: false,
    });
  }

  // 4. SRIS (T°, FC, FR)
  if (temp !== null || fc !== null || fr !== null) {
    let sris = 0;
    if (temp !== null && (temp > 38 || temp < 36)) sris++;
    if (fc !== null && fc > 90) sris++;
    if (fr !== null && fr > 20) sris++;
    const riskLevel: RiskLevel = sris >= 2 ? 'high' : sris === 1 ? 'moderate' : 'low';
    const interpretation =
      sris >= 2
        ? `SRIS positif (${sris}/3 cliniques)`
        : `${sris}/3 cliniques (+GB si bio)`;
    scores.push({
      id: 'vital_sris',
      calculatorId: 'sris_sepsis12',
      name: 'SRIS (clinique)',
      valueText: `${sris}/4`,
      interpretation,
      riskLevel,
      complete: temp !== null && fc !== null && fr !== null,
    });
  } else {
    scores.push({
      id: 'vital_sris',
      calculatorId: 'sris_sepsis12',
      name: 'SRIS (clinique)',
      valueText: '—',
      interpretation: 'Saisir T°, FC, FR',
      riskLevel: 'info',
      complete: false,
    });
  }

  // 5. Index ROX en air ambiant (FiO2 21% par défaut)
  if (spo2 !== null && fr !== null && fr > 0) {
    const roxAir = (spo2 / 0.21) / fr;
    const riskLevel: RiskLevel = roxAir < 10 ? 'high' : roxAir < 16 ? 'moderate' : 'normal';
    const interpretation = `FiO2 21 % (ajuster si O2/OHD)`;
    scores.push({
      id: 'vital_rox',
      calculatorId: 'rox',
      name: 'ROX (AA 21%)',
      valueText: roundNum(roxAir, 1),
      interpretation,
      riskLevel,
      complete: true,
    });
  } else {
    scores.push({
      id: 'vital_rox',
      calculatorId: 'rox',
      name: 'ROX (AA 21%)',
      valueText: '—',
      interpretation: 'Saisir SpO2 + FR',
      riskLevel: 'info',
      complete: false,
    });
  }

  // 6. IMC interprétation rapide si renseigné
  if (imc !== null && imc > 0) {
    const riskLevel: RiskLevel = imc < 16.5 || imc >= 35 ? 'high' : imc < 18.5 || imc >= 25 ? 'moderate' : 'normal';
    const interpretation =
      imc < 18.5
        ? 'Dénutrition / maigreur'
        : imc < 25
        ? 'Corpulence normale'
        : imc < 30
        ? 'Surpoids'
        : imc < 35
        ? 'Obésité grade I'
        : imc < 40
        ? 'Obésité grade II'
        : 'Obésité massive (grade III)';
    scores.push({
      id: 'vital_imc',
      calculatorId: 'poids_ideal',
      name: 'Statut IMC',
      valueText: `${roundNum(imc, 1)} kg/m²`,
      interpretation,
      riskLevel,
      complete: true,
    });
  }

  const completedParts = scores
    .filter((s) => s.complete)
    .map((s) => `${s.name} : ${s.valueText} (${s.interpretation})`);

  return {
    parsed,
    scores,
    hasAnyVital,
    formattedSummary: completedParts.length
      ? `Scores calculés sur constantes : ${completedParts.join(' ; ')}.`
      : '',
  };
}
