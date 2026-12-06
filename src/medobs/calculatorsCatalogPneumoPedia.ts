import type { CalculatorDefinition, RiskLevel } from './calculatorsTypes';
import { invalidResult, isChecked, parseNum, roundNum } from './calculatorsCatalogUrgNeuroCardio';

export const CALCULATORS_PNEUMO_PEDIA: CalculatorDefinition[] = [
  // =========================================================================
  // 5. PNEUMOLOGIE, VENTILATION ET SOMMEIL
  // =========================================================================
  {
    id: 'pao2_fio2',
    title: 'Rapport PaO2 / FiO2 (Index de Horowitz)',
    shortTitle: 'PaO2 / FiO2',
    category: 'pneumo_sommeil',
    type: 'numeric',
    description: 'Quantification de la sévérité de l’hypoxémie et classification du SDRA (Berlin 2012).',
    keywords: ['pao2', 'fio2', 'sdra', 'hypoxie', 'hypoxémie', 'gazométrie', 'ventilation'],
    fields: [
      { id: 'pao2', label: 'PaO2 artérielle', type: 'number', unit: 'mmHg', min: 15, max: 700, placeholder: 'ex: 75' },
      { id: 'fio2', label: 'FiO2', type: 'number', unit: '%', min: 21, max: 100, defaultValue: 40, placeholder: 'ex: 40' },
    ],
    formulaText: 'Rapport P/F = PaO2 (mmHg) / (FiO2 (%) / 100).',
    thresholdsText: '> 400 mmHg : Normal | 300–400 : Hypoxémie légère | 200–300 (avec PEP ≥ 5) : SDRA léger | 100–200 : SDRA modéré | < 100 : SDRA sévère.',
    referenceText: 'ARDS Definition Task Force (Ranieri VM et al.). Acute respiratory distress syndrome: the Berlin Definition. JAMA. 2012;307(23):2526-2533.',
    calculate: (inputs) => {
      const pao2 = parseNum(inputs.pao2);
      const fio2 = parseNum(inputs.fio2);
      if (pao2 === null || fio2 === null) return invalidResult('Renseignez la PaO2 (mmHg) et la FiO2 (%).');
      if (pao2 <= 0 || fio2 < 21 || fio2 > 100) return invalidResult('Vérifiez PaO2 > 0 et FiO2 entre 21 % et 100 %.');
      const pf = pao2 / (fio2 / 100);
      let riskLevel: RiskLevel = 'normal';
      let interp = 'Hématose normale (P/F > 400 mmHg)';
      if (pf < 100) {
        riskLevel = 'high';
        interp = 'Hypoxémie critique — Critère gazométrique de SDRA SÉVÈRE (< 100 mmHg)';
      } else if (pf < 200) {
        riskLevel = 'high';
        interp = 'Hypoxémie sévère — Critère gazométrique de SDRA MODÉRÉ (100–199 mmHg)';
      } else if (pf <= 300) {
        riskLevel = 'moderate';
        interp = 'Hypoxémie modérée — Critère gazométrique de SDRA LÉGER (200–300 mmHg si PEP ≥ 5 cmH2O)';
      } else if (pf <= 400) {
        riskLevel = 'low';
        interp = 'Hypoxémie légère (301–400 mmHg)';
      }
      return {
        valid: true,
        primaryValue: `${Math.round(pf)} mmHg`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Rapport PaO2/FiO2 : ${Math.round(pf)} mmHg (PaO2 ${pao2}, FiO2 ${fio2}%)`,
      };
    },
  },
  {
    id: 'volume_courant',
    title: 'Volume courant de ventilation protectrice (Adulte)',
    shortTitle: 'Volume courant (Vt)',
    category: 'pneumo_sommeil',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul du poids prédit (PBW) et des bornes 6–8 mL/kg en ventilation mécanique.',
    keywords: ['volume courant', 'vt', 'pbw', 'ventilation', 'respirateur', 'sdra', 'ardsnet'],
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'taille', label: 'Taille du patient', type: 'number', unit: 'cm', min: 110, max: 230, defaultValue: 170 },
    ],
    formulaText: 'PBW Homme = 50 + 0,91 × (Taille_cm − 152,4) | PBW Femme = 45,5 + 0,91 × (Taille_cm − 152,4). Vt recommandé : 6 à 8 mL/kg de PBW.',
    thresholdsText: '6 mL/kg PBW : Ventilation protectrice de référence (SDRA / poumon lésé) | 6–8 mL/kg : Poumon sain en péri-opératoire ; maintenir Pression de plateau ≤ 30 cmH2O.',
    referenceText: 'ARDS Network (Brower RG et al.). Ventilation with lower tidal volumes as compared with traditional tidal volumes. N Engl J Med. 2000;342:1301-1308.',
    calculate: (inputs) => {
      const t = parseNum(inputs.taille);
      if (t === null || t <= 100 || t > 240) return invalidResult('Saisissez une taille adulte valide en cm (101–240).');
      const base = inputs.sexe === 'F' ? 45.5 : 50;
      const pbw = Math.max(25, base + 0.91 * (t - 152.4));
      const vt6 = Math.round(pbw * 6);
      const vt7 = Math.round(pbw * 7);
      const vt8 = Math.round(pbw * 8);
      return {
        valid: true,
        primaryValue: `${vt6} – ${vt8} mL`,
        interpretation: `Pour un PBW de ${roundNum(pbw, 1)} kg : régler Vt à ${vt6} mL (6 mL/kg, protecteur) jusqu’à ${vt8} mL (8 mL/kg max).`,
        riskLevel: 'info',
        metrics: [
          { label: 'Poids prédit (PBW)', value: `${roundNum(pbw, 1)} kg` },
          { label: 'Vt 6 mL/kg (SDRA)', value: `${vt6} mL` },
          { label: 'Vt 7 mL/kg', value: `${vt7} mL` },
          { label: 'Vt 8 mL/kg', value: `${vt8} mL` },
        ],
        clinicalSummaryLine: `Vt protecteur (PBW ${roundNum(pbw, 1)} kg) : ${vt6}–${vt8} mL (6–8 mL/kg)`,
      };
    },
  },
  {
    id: 'vo2max',
    title: 'VO2max théorique (Épreuve d’effort)',
    shortTitle: 'VO2max théorique',
    category: 'pneumo_sommeil',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Prédiction de la consommation maximale d’oxygène selon âge, sexe, taille et poids (Wasserman).',
    keywords: ['vo2max', 'efx', 'effort', 'pneumologie', 'cardiologie', 'wasserman', 'mets'],
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 15, max: 100, defaultValue: 40, patientPrefillKey: 'age' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 120, max: 220, defaultValue: 172 },
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 30, max: 220, defaultValue: 70, patientPrefillKey: 'poids' },
    ],
    formulaText: 'Équations de Wasserman/Hansen : Poids idéal (H: 0,79×T−60,7 ; F: 0,65×T−42,8), puis VO2max (mL/min) ajustée à l’âge et au poids.',
    thresholdsText: 'En EFX : VO2pic ≥ 85 % de la théorique = normale ; < 14–15 mL/kg/min (ou < 50 % théo) = limitation sévère (bilan pré-opératoire / IC).',
    referenceText: 'Wasserman K, Hansen JE, Sue DY, Stringer WW, Whipp BJ. Principles of Exercise Testing and Interpretation. 5th ed. Lippincott; 2012.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const t = parseNum(inputs.taille);
      const p = parseNum(inputs.poids);
      if (age === null || t === null || p === null || age <= 0 || t <= 0 || p <= 0) {
        return invalidResult('Renseignez âge, taille et poids valides.');
      }
      const isMale = inputs.sexe !== 'F';
      const idealW = isMale ? 0.79 * t - 60.7 : 0.65 * t - 42.8;
      const vo2Min = isMale
        ? (p <= idealW ? (idealW + p) / 2 : idealW) * (50.72 - 0.372 * age) + (p > idealW ? 6 * (p - idealW) : 0)
        : (idealW + p + 86) / 2 * (22.78 - 0.17 * age) + (p > idealW ? 6 * (p - idealW) : 0);
      const vo2Safe = Math.max(400, vo2Min);
      const vo2Kg = vo2Safe / p;
      const mets = vo2Kg / 3.5;
      return {
        valid: true,
        primaryValue: `${Math.round(vo2Safe)} mL/min`,
        interpretation: `VO2max théorique ≈ ${roundNum(vo2Kg, 1)} mL/kg/min (soit ${roundNum(mets, 1)} METs).`,
        riskLevel: 'info',
        metrics: [
          { label: 'VO2max / kg', value: `${roundNum(vo2Kg, 1)} mL/kg/min` },
          { label: 'METs théoriques', value: `${roundNum(mets, 1)} METs` },
        ],
        clinicalSummaryLine: `VO2max théorique : ${Math.round(vo2Safe)} mL/min (${roundNum(vo2Kg, 1)} mL/kg/min)`,
      };
    },
  },
  {
    id: 'smart_cop',
    title: 'Score SMART-COP (Pneumonie aiguë communautaire)',
    shortTitle: 'SMART-COP',
    category: 'pneumo_sommeil',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Prédiction du besoin de support ventilatoire ou vasopresseur dans les PAC (0 à 11).',
    keywords: ['smart-cop', 'pneumopathie', 'pneumonie', 'pac', 'réanimation', 'ventilation'],
    fields: [
      { id: 'pas', label: 'S — PAS (< 90 mmHg = +2 pts)', type: 'number', unit: 'mmHg', min: 30, max: 280, defaultValue: 115, patientPrefillKey: 'pas' },
      { id: 'multilob', label: 'M — Atteinte radiologique multilobaire (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'albumine', label: 'A — Albumine sérique < 35 g/L (3,5 g/dL) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'fr', label: 'R — Fréquence respiratoire (≥ 25 si ≤ 50 ans, ou ≥ 30 si > 50 ans = +1 pt)', type: 'number', unit: 'cpm', min: 4, max: 80, defaultValue: 20, patientPrefillKey: 'fr' },
      { id: 'age', label: 'Âge du patient (module le seuil de FR et d’O2)', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'fc', label: 'T — Tachycardie (FC ≥ 125 bpm = +1 pt)', type: 'number', unit: 'bpm', min: 20, max: 250, defaultValue: 90, patientPrefillKey: 'fc' },
      { id: 'confusion', label: 'C — Confusion aiguë (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'oxygene', label: 'O — Hypoxémie sévère (≤ 50 ans : PaO2 < 70 / SpO2 ≤ 93% ; > 50 ans : PaO2 < 60 / SpO2 ≤ 90%) (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'ph', label: 'P — Acidose artérielle : pH < 7,35 (+2 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'S (<90 mmHg: +2) + M (+1) + A (<35 g/L: +1) + R (+1) + T (≥125 bpm: +1) + C (+1) + O (+2) + P (pH <7,35: +2). Total 0 à 11.',
    thresholdsText: '0–2 : Risque faible | 3–4 : Risque modéré (1/8) | 5–6 : Risque élevé (1/3) | ≥ 7 : Risque très élevé (2/3) — Transfert en soins intensifs / réanimation.',
    referenceText: 'Charles PGP et al. SMART-COP: a tool for predicting the need for intensive respiratory or vasopressor support in community-acquired pneumonia. Clin Infect Dis. 2008;47(3):375-384.',
    calculate: (inputs) => {
      const pas = parseNum(inputs.pas);
      const fr = parseNum(inputs.fr);
      const age = parseNum(inputs.age) ?? 55;
      const fc = parseNum(inputs.fc);
      let s = 0;
      if (pas !== null && pas < 90) s += 2;
      if (isChecked(inputs.multilob)) s += 1;
      if (isChecked(inputs.albumine)) s += 1;
      const frThresh = age > 50 ? 30 : 25;
      if (fr !== null && fr >= frThresh) s += 1;
      if (fc !== null && fc >= 125) s += 1;
      if (isChecked(inputs.confusion)) s += 1;
      if (isChecked(inputs.oxygene)) s += 2;
      if (isChecked(inputs.ph)) s += 2;

      const riskLevel: RiskLevel = s >= 5 ? 'high' : s >= 3 ? 'moderate' : 'low';
      const interp =
        s >= 7
          ? 'Risque TRÈS ÉLEVÉ (≥ 7) — Admission directe en réanimation (support ventilatoire/vasopresseur très probable)'
          : s >= 5
          ? 'Risque ÉLEVÉ (5–6) — Avis réanimation indispensable'
          : s >= 3
          ? 'Risque MODÉRÉ (3–4) — Hospitalisation avec surveillance rapprochée'
          : 'Risque FAIBLE (0–2) de recours à un support intensif';
      return {
        valid: true,
        primaryValue: `${s} / 11`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `SMART-COP : ${s}/11 (${interp})`,
      };
    },
  },
  {
    id: 'stop_bang',
    title: 'Score STOP-BANG (Syndrome d’Apnée du Sommeil)',
    shortTitle: 'STOP-BANG',
    category: 'pneumo_sommeil',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Dépistage clinique du SAOS modéré à sévère chez l’adulte (0 à 8).',
    keywords: ['stop-bang', 'saos', 'apnée du sommeil', 'ronflement', 'sommeil', 'imc'],
    fields: [
      { id: 'snore', label: 'S (Snoring) — Ronflements forts (entendus à travers une porte fermée)', type: 'checkbox', defaultValue: false },
      { id: 'tired', label: 'T (Tired) — Fatigue, somnolence diurne fréquente', type: 'checkbox', defaultValue: false },
      { id: 'observed', label: 'O (Observed) — Pauses respiratoires / apnées observées par l’entourage', type: 'checkbox', defaultValue: false },
      { id: 'pressure', label: 'P (Pressure) — Hypertension artérielle traitée ou connue', type: 'checkbox', defaultValue: false },
      { id: 'imc', label: 'B (BMI > 35 kg/m²) — IMC', type: 'number', unit: 'kg/m²', min: 12, max: 80, defaultValue: 25, patientPrefillKey: 'imc' },
      { id: 'age', label: 'A (Age > 50 ans) — Âge', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 45, patientPrefillKey: 'age' },
      { id: 'neck', label: 'N (Neck) — Tour de cou > 40 cm (43 cm H / 41 cm F)', type: 'checkbox', defaultValue: false },
      { id: 'sexe', label: 'G (Gender = Homme)', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (+1 pt)' }, { value: 'F', label: 'Femme (0 pt)' }], patientPrefillKey: 'sexe' },
    ],
    formulaText: '1 point par critère : Snoring + Tired + Observed + Pressure + BMI >35 + Age >50 + Neck >40 cm + Gender M (0 à 8).',
    thresholdsText: '0–2 : Risque faible de SAOS modéré-sévère | 3–4 : Risque intermédiaire | 5–8 : Haut risque de SAOS (ou ≥ 2 critères STOP + sexe masculin / IMC >35 / cou >40 cm) → Polysomnographie / Polygraphie ventilatoire.',
    referenceText: 'Chung F et al. STOP questionnaire: a tool to screen patients for obstructive sleep apnea. Anesthesiology. 2008;108(5):812-821 ; Br J Anaesth. 2012.',
    calculate: (inputs) => {
      const imc = parseNum(inputs.imc) ?? 25;
      const age = parseNum(inputs.age) ?? 40;
      const stop =
        (isChecked(inputs.snore) ? 1 : 0) +
        (isChecked(inputs.tired) ? 1 : 0) +
        (isChecked(inputs.observed) ? 1 : 0) +
        (isChecked(inputs.pressure) ? 1 : 0);
      const b = imc > 35 ? 1 : 0;
      const a = age > 50 ? 1 : 0;
      const n = isChecked(inputs.neck) ? 1 : 0;
      const g = inputs.sexe !== 'F' ? 1 : 0;
      const total = stop + b + a + n + g;

      const highCombo = stop >= 2 && (g === 1 || b === 1 || n === 1);
      const riskLevel: RiskLevel = total >= 5 || highCombo ? 'high' : total >= 3 ? 'moderate' : 'low';
      const interp =
        total >= 5
          ? 'Risque ÉLEVÉ de SAOS modéré à sévère — Indication à polygraphie/polysomnographie'
          : highCombo
          ? 'Risque ÉLEVÉ (≥ 2 critères STOP + sexe M / IMC > 35 / cou > 40 cm)'
          : total >= 3
          ? 'Risque INTERMÉDIAIRE de SAOS'
          : 'Risque FAIBLE de SAOS';
      return {
        valid: true,
        primaryValue: `${total} / 8`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `STOP-BANG : ${total}/8 (${interp})`,
      };
    },
  },
  {
    id: 'sadoul',
    title: 'Échelle de Sadoul (Dyspnée)',
    shortTitle: 'Sadoul',
    category: 'pneumo_sommeil',
    type: 'scale',
    description: 'Quantification clinique du degré de dyspnée d’effort chronique (stades 1 à 5).',
    keywords: ['sadoul', 'dyspnée', 'essoufflement', 'bpco', 'pneumologie'],
    fields: [
      {
        id: 'stade',
        label: 'Stade de dyspnée observé',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Stade 1 — Dyspnée pour des efforts importants (au-delà du 2e étage)' },
          { value: '2', label: 'Stade 2 — Dyspnée à la montée d’un seul étage, à la marche rapide ou en légère côte' },
          { value: '3', label: 'Stade 3 — Dyspnée à la marche normale en terrain plat à l’allure d’un sujet du même âge' },
          { value: '4', label: 'Stade 4 — Dyspnée à la marche lente (obligeant à s’arrêter)' },
          { value: '5', label: 'Stade 5 — Dyspnée au moindre effort (habillage, rasage, parole) ou au repos' },
        ],
      },
    ],
    formulaText: 'Échelle clinique française en 5 stades de sévérité croissante.',
    thresholdsText: 'Stades 1–2 : Dyspnée légère | Stade 3 : Dyspnée modérée retentissant sur la marche courante | Stades 4–5 : Dyspnée sévère / invalidante.',
    referenceText: 'Sadoul P, Polu JM. Aspects cliniques de la bronchite chronique. Rev Prat. 1966 / SPLF.',
    calculate: (inputs) => {
      const s = Number(inputs.stade ?? 1);
      const riskLevel: RiskLevel = s >= 4 ? 'high' : s === 3 ? 'moderate' : 'low';
      const interp = s >= 4 ? 'Dyspnée sévère / invalidante au quotidien' : s === 3 ? 'Dyspnée modérée en terrain plat' : 'Dyspnée légère à modérée uniquement en côte/étage';
      return {
        valid: true,
        primaryValue: `Sadoul Stade ${s} / 5`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Dyspnée Sadoul : Stade ${s}/5`,
      };
    },
  },
  {
    id: 'ruffier_dickson',
    title: 'Test de Ruffier-Dickson (Adaptation cardiaque à l’effort)',
    shortTitle: 'Ruffier-Dickson',
    category: 'pneumo_sommeil',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul de l’indice de Ruffier (IR) et de l’indice de Ruffier-Dickson (IRD) après 30 flexions en 45 s.',
    keywords: ['ruffier', 'dickson', 'effort', 'sport', 'aptitude', 'fc'],
    fields: [
      { id: 'p0', label: 'P0 — FC de repos (assis)', type: 'number', unit: 'bpm', min: 30, max: 180, defaultValue: 70, patientPrefillKey: 'fc' },
      { id: 'p1', label: 'P1 — FC juste après 30 flexions complètes en 45 s', type: 'number', unit: 'bpm', min: 40, max: 240, defaultValue: 120 },
      { id: 'p2', label: 'P2 — FC après 1 minute de récupération', type: 'number', unit: 'bpm', min: 30, max: 220, defaultValue: 82 },
    ],
    formulaText: 'Indice de Ruffier (IR) = (P0 + P1 + P2 − 200) / 10 | Indice de Ruffier-Dickson (IRD) = ((P1 − 70) + 2 × (P2 − P0)) / 10.',
    thresholdsText: 'IR : ≤ 0 très bonne | 0–5 bonne | 5–10 moyenne | 10–15 insuffisante | > 15 mauvaise. IRD : < 0 excellent | 0–2 très bon | 2–4 bon | 4–6 moyen | 6–8 faible | > 8 mauvaise adaptation.',
    referenceText: 'Ruffier JE. Méd Sport. 1951 ; Dickson J. Utilisation de l’indice cardiaque de Ruffier dans le contrôle médico-sportif. Méd Éduc Phys Sport. 1950.',
    calculate: (inputs) => {
      const p0 = parseNum(inputs.p0);
      const p1 = parseNum(inputs.p1);
      const p2 = parseNum(inputs.p2);
      if (p0 === null || p1 === null || p2 === null) return invalidResult('Renseignez P0, P1 et P2.');
      const ir = (p0 + p1 + p2 - 200) / 10;
      const ird = (p1 - 70 + 2 * (p2 - p0)) / 10;
      let riskLevel: RiskLevel = 'low';
      let interp = 'Bonne adaptation cardiaque à l’effort';
      if (ird > 8 || ir > 15) {
        riskLevel = 'high';
        interp = 'Mauvaise adaptation cardiaque à l’effort (désentraînement ou pathologie à explorer)';
      } else if (ird > 6 || ir > 10) {
        riskLevel = 'moderate';
        interp = 'Adaptation insuffisante / faible';
      } else if (ird > 4 || ir > 5) {
        riskLevel = 'moderate';
        interp = 'Adaptation moyenne';
      } else if (ird < 2) {
        interp = 'Très bonne à excellente adaptation à l’effort';
      }
      return {
        valid: true,
        primaryValue: `IRD ${roundNum(ird, 1)} | IR ${roundNum(ir, 1)}`,
        interpretation: interp,
        riskLevel,
        metrics: [
          { label: 'Indice de Ruffier-Dickson (IRD)', value: roundNum(ird, 2) },
          { label: 'Indice de Ruffier (IR)', value: roundNum(ir, 2) },
        ],
        clinicalSummaryLine: `Ruffier-Dickson : IRD ${roundNum(ird, 1)} / IR ${roundNum(ir, 1)} (${interp})`,
      };
    },
  },

  // =========================================================================
  // 6. PÉDIATRIE, OBSTÉTRIQUE ET PÉRINATALITÉ
  // =========================================================================
  {
    id: 'taille_cible',
    title: 'Taille cible génétique (Formule de Tanner)',
    shortTitle: 'Taille cible',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Estimation de la taille adulte attendue d’un enfant à partir de celle de ses parents (± 8,5 cm).',
    keywords: ['taille cible', 'tanner', 'croissance', 'pédiatrie', 'endocrinologie'],
    fields: [
      { id: 'sexe', label: 'Sexe de l’enfant', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Garçon (+13 cm)' }, { value: 'F', label: 'Fille (−13 cm)' }] },
      { id: 'pere', label: 'Taille du père', type: 'number', unit: 'cm', min: 120, max: 230, defaultValue: 175 },
      { id: 'mere', label: 'Taille de la mère', type: 'number', unit: 'cm', min: 120, max: 220, defaultValue: 162 },
    ],
    formulaText: 'Garçon : ((Taille père + Taille mère + 13) / 2) ± 8,5 cm | Fille : ((Taille père + Taille mère − 13) / 2) ± 8,5 cm.',
    thresholdsText: 'Un écart > 1,5 à 2 DS par rapport au couloir de taille cible justifie un bilan endocrinien/pédiatrique.',
    referenceText: 'Tanner JM, Goldstein H, Whitehouse RH. Standards for children’s height at ages 2–9 years allowing for height of parents. Arch Dis Child. 1970;45:755-762.',
    calculate: (inputs) => {
      const p = parseNum(inputs.pere);
      const m = parseNum(inputs.mere);
      if (p === null || m === null || p <= 0 || m <= 0) return invalidResult('Saisissez la taille du père et de la mère en cm.');
      const target = inputs.sexe === 'F' ? (p + m - 13) / 2 : (p + m + 13) / 2;
      return {
        valid: true,
        primaryValue: `${roundNum(target, 1)} cm`,
        interpretation: `Couloir génétique attendu : ${roundNum(target - 8.5, 1)} à ${roundNum(target + 8.5, 1)} cm (± 8,5 cm).`,
        riskLevel: 'info',
        clinicalSummaryLine: `Taille cible génétique : ${roundNum(target, 1)} cm [${roundNum(target - 8.5, 1)}–${roundNum(target + 8.5, 1)} cm]`,
      };
    },
  },
  {
    id: 'perte_poids_nourrisson',
    title: 'Pourcentage de perte de poids (Nourrisson)',
    shortTitle: 'Perte poids nourrisson',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Variation pondérale physiologique vs pathologique chez le nouveau-né / nourrisson.',
    keywords: ['nourrisson', 'nouveau-né', 'perte de poids', 'allaitement', 'déshydratation', 'néonatologie'],
    fields: [
      { id: 'p_naissance', label: 'Poids de référence / naissance', type: 'number', unit: 'g', min: 400, max: 15000, defaultValue: 3300 },
      { id: 'p_actuel', label: 'Poids actuel', type: 'number', unit: 'g', min: 400, max: 15000, defaultValue: 3050 },
    ],
    formulaText: 'Perte (%) = ((Poids naissance − Poids actuel) / Poids naissance) × 100.',
    thresholdsText: '< 7 % : Perte physiologique des premiers jours | 7 à < 10 % : Vigilance, évaluer l’allaitement/hydratation | ≥ 10 % : Perte excessive / risque déshydratation hypernatrémique (avis pédiatrique).',
    referenceText: 'HAS / Société Française de Néonatologie (SFN) — Recommandations surveillance du nouveau-né à la maternité ; AAP Breastfeeding Guidelines.',
    calculate: (inputs) => {
      const pn = parseNum(inputs.p_naissance);
      const pa = parseNum(inputs.p_actuel);
      if (pn === null || pa === null || pn <= 0 || pa <= 0) return invalidResult('Saisissez des poids valides > 0.');
      const loss = ((pn - pa) / pn) * 100;
      const diffG = pn - pa;
      let riskLevel: RiskLevel = 'low';
      let interp = 'Variation pondérale physiologique (< 7 %)';
      if (loss < 0) {
        interp = `Prise de poids de +${roundNum(Math.abs(loss), 1)} % (+${Math.round(Math.abs(diffG))} g)`;
      } else if (loss >= 10) {
        riskLevel = 'high';
        interp = 'Perte ≥ 10 % : Pathologique — Rechercher déshydratation, trouble de succion ou infection néonatale';
      } else if (loss >= 7) {
        riskLevel = 'moderate';
        interp = 'Perte 7–9,9 % : Zone de surveillance — Évaluer tétées, diurèse et pesée à 12–24h';
      }
      return {
        valid: true,
        primaryValue: `${loss >= 0 ? '-' : '+'}${roundNum(Math.abs(loss), 1)} %`,
        interpretation: interp,
        riskLevel,
        metrics: [{ label: 'Écart absolu', value: `${diffG >= 0 ? '-' : '+'}${Math.round(Math.abs(diffG))} g` }],
        clinicalSummaryLine: `Perte pondérale nourrisson : ${roundNum(loss, 1)} % (${Math.round(diffG)} g)`,
      };
    },
  },
  {
    id: 'sc_pediatrique',
    title: 'Surface corporelle (Pédiatrique — Mosteller / Haycock)',
    shortTitle: 'SC Pédiatrique',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul de la surface corporelle en pédiatrie et néonatologie (m²).',
    keywords: ['surface corporelle', 'pédiatrie', 'mosteller', 'haycock', 'posologie'],
    variants: [
      { value: 'mosteller', label: 'Mosteller (standard pédiatrique)' },
      { value: 'haycock', label: 'Haycock (validée dès le nouveau-né)' },
    ],
    fields: [
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 0.4, max: 120, step: 0.1, defaultValue: 14, patientPrefillKey: 'poids' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 25, max: 200, defaultValue: 95 },
    ],
    formulaText: 'Mosteller = √((Taille_cm × Poids_kg) / 3600) | Haycock = 0,024265 × Taille^0,3964 × Poids^0,5378.',
    thresholdsText: 'Utilisée pour l’adaptation posologique pédiatrique (chimiothérapies, apports hydro-électrolytiques, fonction rénale indexée).',
    referenceText: 'Mosteller RD. N Engl J Med. 1987;317:1098 ; Haycock GB et al. Geometric method for measuring body surface area: a height-weight formula validated in infants, children, and adults. J Pediatr. 1978;93(1):62-66.',
    calculate: (inputs, variant = 'mosteller') => {
      const p = parseNum(inputs.poids);
      const t = parseNum(inputs.taille);
      if (p === null || t === null || p <= 0 || t <= 0) return invalidResult('Saisissez poids (kg) et taille (cm) > 0.');
      const mosteller = Math.sqrt((t * p) / 3600);
      const haycock = 0.024265 * Math.pow(t, 0.3964) * Math.pow(p, 0.5378);
      const val = variant === 'haycock' ? haycock : mosteller;
      return {
        valid: true,
        primaryValue: `${roundNum(val, 3)} m²`,
        interpretation: `Surface corporelle pédiatrique estimée selon ${variant === 'haycock' ? 'Haycock' : 'Mosteller'}.`,
        riskLevel: 'info',
        metrics: [
          { label: 'Mosteller', value: `${roundNum(mosteller, 3)} m²` },
          { label: 'Haycock', value: `${roundNum(haycock, 3)} m²` },
        ],
        clinicalSummaryLine: `SC pédiatrique (${variant}) : ${roundNum(val, 3)} m²`,
      };
    },
  },
  {
    id: 'bili_albumine',
    title: 'Rapport Bilirubine / Albumine (Ictère du nouveau-né)',
    shortTitle: 'Bili / Albumine',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Évaluation de la fraction libre potentiellement neurotoxique dans l’ictère néonatal.',
    keywords: ['bilirubine', 'albumine', 'ictère', 'nouveau-né', 'kernictère', 'photothérapie', 'exsanguinotransfusion'],
    variants: [
      { value: 'si', label: 'Unités SI : Bilirubine (µmol/L) et Albumine (g/L)' },
      { value: 'conv', label: 'Unités conv. : Bilirubine (mg/dL) et Albumine (g/dL)' },
    ],
    fields: [
      { id: 'bili', label: 'Bilirubine totale', type: 'number', min: 1, max: 900, defaultValue: 300 },
      { id: 'alb', label: 'Albuminémie', type: 'number', min: 5, max: 70, step: 0.1, defaultValue: 35 },
      {
        id: 'ag',
        label: 'Âge gestationnel / Catégorie de risque (seuils AAP)',
        type: 'select',
        defaultValue: 'terme_sans',
        options: [
          { value: 'terme_sans', label: '≥ 38 SA sans facteur de risque (seuil B/A ≥ 8,0 mg/g)' },
          { value: 'terme_avec', label: '≥ 38 SA avec FdR ou 35–37 SA sans FdR (seuil B/A ≥ 7,2 mg/g)' },
          { value: 'prem_avec', label: '35–37 SA avec facteur de risque (seuil B/A ≥ 6,8 mg/g)' },
        ],
      },
    ],
    formulaText: 'Rapport B/A (mg/g) = Bilirubine (mg/dL) / Albumine (g/dL). Conversions : 1 mg/dL Bilirubine = 17,1 µmol/L ; 1 g/dL Albumine = 10 g/L.',
    thresholdsText: 'Seuils AAP pour discuter une exsanguinotransfusion en complément de la bilirubine totale : ≥ 8,0 mg/g (≥ 38 SA sans FdR), ≥ 7,2 (risque intermédiaire), ≥ 6,8 (risque élevé) [équiv. molaire ≈ 0,94–1,1].',
    referenceText: 'American Academy of Pediatrics (AAP) Subcommittee on Hyperbilirubinemia. Pediatrics. 2004;114:297-316 ; Kemper AR et al. Pediatrics. 2022.',
    calculate: (inputs, variant = 'si') => {
      const b = parseNum(inputs.bili);
      const a = parseNum(inputs.alb);
      if (b === null || a === null || b <= 0 || a <= 0) return invalidResult('Renseignez bilirubine et albumine > 0.');
      const bMgDl = variant === 'si' ? b / 17.1 : b;
      const aGdl = variant === 'si' ? a / 10 : a;
      const ratioMgG = bMgDl / aGdl;
      const molarRatio = (bMgDl * 17.1) / (aGdl * 150.38); // albumine MW ~66.5 kDa -> g/dL * 150.38 = µmol/L

      const ag = String(inputs.ag || 'terme_sans');
      const thresh = ag === 'prem_avec' ? 6.8 : ag === 'terme_avec' ? 7.2 : 8.0;
      const riskLevel: RiskLevel = ratioMgG >= thresh ? 'high' : ratioMgG >= thresh - 1 ? 'moderate' : 'low';
      const interp =
        ratioMgG >= thresh
          ? `Rapport B/A ≥ ${thresh} mg/g : Seuil d’alerte atteint — Photothérapie intensive / discuter exsanguinotransfusion`
          : `Rapport B/A < ${thresh} mg/g : En dessous du seuil critique (à interpréter avec la courbe de bilirubine selon l’âge horaire)`;
      return {
        valid: true,
        primaryValue: `${roundNum(ratioMgG, 2)} mg/g`,
        interpretation: interp,
        riskLevel,
        metrics: [
          { label: 'Ratio molaire B/A', value: roundNum(molarRatio, 2) },
          { label: 'Bilirubine conv.', value: `${roundNum(bMgDl, 1)} mg/dL (${Math.round(bMgDl * 17.1)} µmol/L)` },
        ],
        clinicalSummaryLine: `Rapport Bili/Albumine : ${roundNum(ratioMgG, 2)} mg/g (ratio molaire ${roundNum(molarRatio, 2)})`,
      };
    },
  },
  {
    id: 'silverman',
    title: 'Score de Silverman (Détresse respiratoire du nouveau-né)',
    shortTitle: 'Silverman',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Évaluation de la gravité de la détresse respiratoire néonatale (0 à 10).',
    keywords: ['silverman', 'nouveau-né', 'néonatologie', 'détresse respiratoire', 'tirage', 'geignement'],
    fields: [
      {
        id: 'balancement',
        label: '1. Balancement thoraco-abdominal',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Respiration synchrone (thorax et abdomen s’élèvent ensemble)' },
          { value: '1', label: '1 — Thorax immobile, abdomen seul se soulève' },
          { value: '2', label: '2 — Respiration paradoxale (balancement franc)' },
        ],
      },
      {
        id: 'tirage',
        label: '2. Tirage (intercostal / sous-sternal)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absent' },
          { value: '1', label: '1 — Modéré (intercostal discret)' },
          { value: '2', label: '2 — Intense et généralisé' },
        ],
      },
      {
        id: 'entonnoir',
        label: '3. Entonnoir xiphoïdien',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absent' },
          { value: '1', label: '1 — Modéré' },
          { value: '2', label: '2 — Intense' },
        ],
      },
      {
        id: 'ban',
        label: '4. Battement des ailes du nez',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absent' },
          { value: '1', label: '1 — Modéré' },
          { value: '2', label: '2 — Intense' },
        ],
      },
      {
        id: 'geignement',
        label: '5. Geignement expiratoire',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absent' },
          { value: '1', label: '1 — Audible uniquement au stéthoscope' },
          { value: '2', label: '2 — Audible à l’oreille / à distance' },
        ],
      },
    ],
    formulaText: 'Somme des 5 items cotés 0, 1 ou 2 chacun (0 à 10).',
    thresholdsText: '0 : Aucune détresse | 1–3 : Détresse légère | 4–6 : Détresse modérée (discuter CPAP / O2) | ≥ 7 : Détresse respiratoire sévère.',
    referenceText: 'Silverman WA, Andersen DH. A controlled clinical trial of effects of water mist on obstructive respiratory signs, death rate and necropsy findings among premature infants. Pediatrics. 1956;17(1):1-10.',
    calculate: (inputs) => {
      const s = ['balancement', 'tirage', 'entonnoir', 'ban', 'geignement'].reduce(
        (acc, k) => acc + Number(inputs[k] ?? 0),
        0
      );
      const riskLevel: RiskLevel = s >= 7 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp =
        s === 0
          ? 'Absence de signes de lutte respiratoire'
          : s <= 3
          ? 'Détresse respiratoire légère'
          : s <= 6
          ? 'Détresse respiratoire modérée — Envisager PPC/CPAP et bilan étiologique'
          : 'Détresse respiratoire SÉVÈRE — Prise en charge réanimatoire néonatale urgente';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Silverman : ${s}/10 (${interp})`,
      };
    },
  },
  {
    id: 'wang',
    title: 'Score de Wang (Bronchiolite du nourrisson)',
    shortTitle: 'Wang (Bronchiolite)',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Évaluation clinique de la gravité de la bronchiolite (0 à 12).',
    keywords: ['wang', 'bronchiolite', 'nourrisson', 'vrs', 'pédiatrie', 'tirage'],
    fields: [
      {
        id: 'fr',
        label: '1. Fréquence respiratoire',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — < 30 cpm' },
          { value: '1', label: '1 — 31 à 45 cpm' },
          { value: '2', label: '2 — 46 à 60 cpm' },
          { value: '3', label: '3 — > 60 cpm' },
        ],
      },
      {
        id: 'sifflement',
        label: '2. Sibilants / Wheezing',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absents' },
          { value: '1', label: '1 — En fin d’expiration uniquement ou au stéthoscope' },
          { value: '2', label: '2 — Toute l’expiration ou audible sans stéthoscope' },
          { value: '3', label: '3 — Inspiratoire et expiratoire sans stéthoscope' },
        ],
      },
      {
        id: 'tirage',
        label: '3. Signes de lutte / Tirage',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absents' },
          { value: '1', label: '1 — Intercostal uniquement' },
          { value: '2', label: '2 — Trachéo-sternal' },
          { value: '3', label: '3 — Sévère avec battement des ailes du nez' },
        ],
      },
      {
        id: 'etat',
        label: '4. État général',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Normal' },
          { value: '3', label: '3 — Irritable, léthargique, difficulté à s’alimenter' },
        ],
      },
    ],
    formulaText: 'FR (0–3) + Sifflements (0–3) + Tirage (0–3) + État général (0 ou 3) = 0 à 12.',
    thresholdsText: '0–3 : Bronchiolite légère | 4–8 : Forme modérée | 9–12 : Forme sévère (hospitalisation / support ventilatoire).',
    referenceText: 'Wang EE, Milner RA, Navas L, Maj H. Observer agreement for respiratory signs and oximetry in infants hospitalized with lower respiratory infections. Am Rev Respir Dis. 1992;145:106-109.',
    calculate: (inputs) => {
      const s = Number(inputs.fr ?? 0) + Number(inputs.sifflement ?? 0) + Number(inputs.tirage ?? 0) + Number(inputs.etat ?? 0);
      const riskLevel: RiskLevel = s >= 9 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp = s >= 9 ? 'Bronchiolite sévère — Hospitalisation & surveillance continue' : s >= 4 ? 'Bronchiolite modérée' : 'Bronchiolite légère';
      return {
        valid: true,
        primaryValue: `${s} / 12`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Wang (Bronchiolite) : ${s}/12 (${interp})`,
      };
    },
  },
  {
    id: 'pram',
    title: 'Score PRAM (Asthme aigu pédiatrique)',
    shortTitle: 'PRAM',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Pediatric Respiratory Assessment Measure : sévérité de l’exacerbation asthmatique (0 à 12).',
    keywords: ['pram', 'asthme', 'pédiatrie', 'enfant', 'sibilants', 'spo2'],
    fields: [
      {
        id: 'spo2',
        label: '1. Saturation en air ambiant (SpO2)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — ≥ 95 %' },
          { value: '1', label: '1 — 92 à 94 %' },
          { value: '2', label: '2 — < 92 %' },
        ],
      },
      {
        id: 'sussternal',
        label: '2. Tirage sus-sternal',
        type: 'select',
        defaultValue: '0',
        options: [{ value: '0', label: '0 — Absent' }, { value: '2', label: '2 — Présent (+2 pts)' }],
      },
      {
        id: 'scalenes',
        label: '3. Contraction des muscles scalènes',
        type: 'select',
        defaultValue: '0',
        options: [{ value: '0', label: '0 — Absente' }, { value: '2', label: '2 — Présente (+2 pts)' }],
      },
      {
        id: 'mv',
        label: '4. Entrée d’air / Murmure vésiculaire',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Normal' },
          { value: '1', label: '1 — Diminué aux bases' },
          { value: '2', label: '2 — Diminué de façon diffuse' },
          { value: '3', label: '3 — Absent ou très diminué (silence auscultatoire)' },
        ],
      },
      {
        id: 'sib',
        label: '5. Sibilants',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absents' },
          { value: '1', label: '1 — Expiratoires uniquement' },
          { value: '2', label: '2 — Inspiratoires et expiratoires' },
          { value: '3', label: '3 — Audibles sans stéthoscope ou absents car silence thoracique' },
        ],
      },
    ],
    formulaText: 'SpO2 (0–2) + Tirage sus-sternal (0 ou 2) + Scalènes (0 ou 2) + Entrée d’air (0–3) + Sibilants (0–3). Total 0 à 12.',
    thresholdsText: '0–3 : Crise légère | 4–7 : Crise modérée (nébulisations répétées + corticoïdes) | 8–12 : Crise sévère (hospitalisation / sulfate de magnésium IV).',
    referenceText: 'Chalut DS, Ducharme FM, Davis GM. The Preschool Respiratory Assessment Measure (PRAM): a responsive index of acute asthma severity. J Pediatr. 2000;137(6):762-768.',
    calculate: (inputs) => {
      const s =
        Number(inputs.spo2 ?? 0) +
        Number(inputs.sussternal ?? 0) +
        Number(inputs.scalenes ?? 0) +
        Number(inputs.mv ?? 0) +
        Number(inputs.sib ?? 0);
      const riskLevel: RiskLevel = s >= 8 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp = s >= 8 ? 'Crise d’asthme SÉVÈRE (8–12)' : s >= 4 ? 'Crise d’asthme MODÉRÉE (4–7)' : 'Crise d’asthme LÉGÈRE (0–3)';
      return {
        valid: true,
        primaryValue: `${s} / 12`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score PRAM : ${s}/12 (${interp})`,
      };
    },
  },
  {
    id: 'wood',
    title: 'Score de Wood (Wood-Downes — Asthme aigu)',
    shortTitle: 'Wood (Asthme)',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Évaluation de l’état de mal asthmatique pédiatrique (0 à 10).',
    keywords: ['wood', 'wood-downes', 'asthme', 'pédiatrie', 'cyanose'],
    fields: [
      {
        id: 'cy',
        label: '1. Cyanose / PaO2',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absente, PaO2 ≥ 70 mmHg en air ambiant' },
          { value: '1', label: '1 — Cyanose en air ambiant, PaO2 < 70 mmHg' },
          { value: '2', label: '2 — Cyanose sous FiO2 40 %, PaO2 < 70 mmHg' },
        ],
      },
      {
        id: 'mv',
        label: '2. Murmure vésiculaire inspiratoire',
        type: 'select',
        defaultValue: '0',
        options: [{ value: '0', label: '0 — Normal' }, { value: '1', label: '1 — Inégal' }, { value: '2', label: '2 — Diminué ou absent' }],
      },
      {
        id: 'ma',
        label: '3. Utilisation des muscles accessoires',
        type: 'select',
        defaultValue: '0',
        options: [{ value: '0', label: '0 — Aucune' }, { value: '1', label: '1 — Modérée' }, { value: '2', label: '2 — Maximale' }],
      },
      {
        id: 'sib',
        label: '4. Sibilants expiratoires',
        type: 'select',
        defaultValue: '0',
        options: [{ value: '0', label: '0 — Absents' }, { value: '1', label: '1 — Modérés' }, { value: '2', label: '2 — Intenses' }],
      },
      {
        id: 'cer',
        label: '5. Fonction cérébrale',
        type: 'select',
        defaultValue: '0',
        options: [{ value: '0', label: '0 — Normale' }, { value: '1', label: '1 — Agitation / dépression' }, { value: '2', label: '2 — Coma' }],
      },
    ],
    formulaText: 'Somme des 5 critères cotés 0 à 2 (Total 0 à 10).',
    thresholdsText: '1–3 : Crise légère | 4–6 : Crise modérée | ≥ 7 : Insuffisance respiratoire imminente / réanimation.',
    referenceText: 'Wood DW, Downes JJ, Lecks HI. A clinical scoring system for the diagnosis of respiratory failure. Am J Dis Child. 1972;123(3):227-228.',
    calculate: (inputs) => {
      const s = ['cy', 'mv', 'ma', 'sib', 'cer'].reduce((a, k) => a + Number(inputs[k] ?? 0), 0);
      const riskLevel: RiskLevel = s >= 7 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp = s >= 7 ? 'Asthme aigu grave / menace d’épuisement (≥ 7)' : s >= 4 ? 'Crise modérée à surveiller étroitement' : 'Crise légère';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Wood : ${s}/10 (${interp})`,
      };
    },
  },
  {
    id: 'westley',
    title: 'Score de Westley (Laryngite aiguë / Croup)',
    shortTitle: 'Westley',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Gravité clinique de la laryngite aiguë sous-glottique de l’enfant (0 à 17).',
    keywords: ['westley', 'laryngite', 'croup', 'stridor', 'pédiatrie'],
    fields: [
      {
        id: 'stridor',
        label: '1. Stridor inspiratoire',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absent' },
          { value: '1', label: '1 — Uniquement à l’agitation (+1)' },
          { value: '2', label: '2 — Présent au repos (+2)' },
        ],
      },
      {
        id: 'tirage',
        label: '2. Tirage',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absent' },
          { value: '1', label: '1 — Léger (+1)' },
          { value: '2', label: '2 — Modéré (+2)' },
          { value: '3', label: '3 — Sévère (+3)' },
        ],
      },
      {
        id: 'entree',
        label: '3. Entrée d’air (murmure vésiculaire)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Normale' },
          { value: '1', label: '1 — Diminuée (+1)' },
          { value: '2', label: '2 — Très diminuée (+2)' },
        ],
      },
      {
        id: 'cyanose',
        label: '4. Cyanose',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Absente' },
          { value: '4', label: '4 — À l’agitation (+4)' },
          { value: '5', label: '5 — Au repos (+5)' },
        ],
      },
      {
        id: 'conscience',
        label: '5. Niveau de conscience',
        type: 'select',
        defaultValue: '0',
        options: [{ value: '0', label: '0 — Normal (y compris sommeil)' }, { value: '5', label: '5 — Désorienté / léthargique (+5)' }],
      },
    ],
    formulaText: 'Stridor (0–2) + Tirage (0–3) + Entrée d’air (0–2) + Cyanose (0, 4, 5) + Conscience (0, 5) = 0 à 17.',
    thresholdsText: '≤ 2 : Laryngite légère | 3–7 : Modérée (corticoïdes ± adrénaline nébulisée) | ≥ 8 : Sévère (nébulisation adrénaline urgente & soins intensifs).',
    referenceText: 'Westley CR, Cotton EK, Brooks JG. Nebulized racemic epinephrine by IPPB for the treatment of croup. Am J Dis Child. 1978;132(5):484-487.',
    calculate: (inputs) => {
      const s = ['stridor', 'tirage', 'entree', 'cyanose', 'conscience'].reduce((a, k) => a + Number(inputs[k] ?? 0), 0);
      const riskLevel: RiskLevel = s >= 8 ? 'high' : s >= 3 ? 'moderate' : 'low';
      const interp = s >= 8 ? 'Laryngite SÉVÈRE (≥ 8) — Adrénaline nébulisée + Dexaméthasone + avis réanimation' : s >= 3 ? 'Laryngite MODÉRÉE (3–7)' : 'Laryngite LÉGÈRE (≤ 2)';
      return {
        valid: true,
        primaryValue: `${s} / 17`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Westley : ${s}/17 (${interp})`,
      };
    },
  },
  {
    id: 'salter_harris',
    title: 'Classification de Salter et Harris (Fractures pédiatriques)',
    shortTitle: 'Salter & Harris',
    category: 'pediatrie_obstetrique',
    type: 'scale',
    description: 'Classification des fractures touchant le cartilage de croissance (physe) chez l’enfant (Types I à V).',
    keywords: ['salter', 'harris', 'fracture', 'enfant', 'cartilage de croissance', 'orthopédie'],
    fields: [
      {
        id: 'type',
        label: 'Type radiologique (Mnémotechnique SALTER)',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Type I (S — Straight across / Slip) : Décollement épiphysaire pur sans trait métaphysaire ni épiphysaire' },
          { value: '2', label: 'Type II (A — Above) : Décollement + trait métaphysaire (le plus fréquent ~75 %, bon pronostic)' },
          { value: '3', label: 'Type III (L — Lower) : Décollement + trait épiphysaire articulaire' },
          { value: '4', label: 'Type IV (TE — Through Everything) : Trait traversant métaphyse, physe et épiphyse' },
          { value: '5', label: 'Type V (R — Rammed / Crush) : Écrasement/compression de la physe (risque majeur d’épiphysiodèse)' },
        ],
      },
    ],
    formulaText: 'Types I à V de gravité croissante vis-à-vis du cartilage de croissance et de l’articulation.',
    thresholdsText: 'Types I–II : Traitement souvent orthopédique, faible risque de trouble de croissance | Types III–IV : Réduction anatomique souvent chirurgicale | Type V : Risque élevé d’épiphysiodèse.',
    referenceText: 'Salter RB, Harris WR. Injuries involving the epiphyseal plate. J Bone Joint Surg Am. 1963;45:587-622.',
    calculate: (inputs) => {
      const t = Number(inputs.type ?? 1);
      const riskLevel: RiskLevel = t >= 4 ? 'high' : t === 3 ? 'moderate' : 'low';
      const labels: Record<number, string> = {
        1: 'Type I — Décollement épiphysaire pur (bon pronostic)',
        2: 'Type II — Décollement + coin métaphysaire (bon pronostic)',
        3: 'Type III — Fracture épiphysaire articulaire (réduction précise requise)',
        4: 'Type IV — Transfixiant métaphyse-physe-épiphyse (risque de pont d’épiphysiodèse)',
        5: 'Type V — Écrasement physaire (haut risque d’arrêt de croissance / épiphysiodèse)',
      };
      return {
        valid: true,
        primaryValue: `Salter-Harris Type ${t}`,
        interpretation: labels[t],
        riskLevel,
        clinicalSummaryLine: `Fracture Salter-Harris : ${labels[t]}`,
      };
    },
  },
  {
    id: 'puqe',
    title: 'Score PUQE (Nausées et Vomissements de Grossesse)',
    shortTitle: 'PUQE',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Quantification de la sévérité des vomissements gravidiques sur 24h (3 à 15).',
    keywords: ['puqe', 'grossesse', 'vomissements', 'hyperemesis gravidarum', 'obstétrique'],
    fields: [
      {
        id: 'nausees',
        label: '1. Durée des nausées / haut-le-cœur au cours des 24 dernières heures',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '1', label: '1 — Jamais (1 pt)' },
          { value: '2', label: '2 — ≤ 1 heure (2 pts)' },
          { value: '3', label: '3 — 2 à 3 heures (3 pts)' },
          { value: '4', label: '4 — 4 à 6 heures (4 pts)' },
          { value: '5', label: '5 — > 6 heures (5 pts)' },
        ],
      },
      {
        id: 'vomissements',
        label: '2. Nombre de vomissements au cours des 24 dernières heures',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '1', label: '1 — Aucun (1 pt)' },
          { value: '2', label: '2 — 1 à 2 fois (2 pts)' },
          { value: '3', label: '3 — 3 à 4 fois (3 pts)' },
          { value: '4', label: '4 — 5 à 6 fois (4 pts)' },
          { value: '5', label: '5 — ≥ 7 fois (5 pts)' },
        ],
      },
      {
        id: 'efforts',
        label: '3. Nombre de haut-le-cœur / efforts de vomissement à vide sur 24h',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '1', label: '1 — Aucun (1 pt)' },
          { value: '2', label: '2 — 1 à 2 fois (2 pts)' },
          { value: '3', label: '3 — 3 à 4 fois (3 pts)' },
          { value: '4', label: '4 — 5 à 6 fois (4 pts)' },
          { value: '5', label: '5 — ≥ 7 fois (5 pts)' },
        ],
      },
    ],
    formulaText: 'Somme des 3 items sur 24h (score minimum 3, maximum 15).',
    thresholdsText: '3–6 : Forme légère | 7–12 : Forme modérée (antiémétiques, surveillance poids/cétonurie) | 13–15 : Hyperemesis gravidarum sévère (hospitalisation / réhydratation IV / vitamine B1).',
    referenceText: 'Koren G et al. Motherisk-PUQE (pregnancy-unique quantification of emesis and nausea) scoring system. Am J Obstet Gynecol. 2002;186:S228-231 ; CNGOF.',
    calculate: (inputs) => {
      const s = Number(inputs.nausees ?? 1) + Number(inputs.vomissements ?? 1) + Number(inputs.efforts ?? 1);
      const riskLevel: RiskLevel = s >= 13 ? 'high' : s >= 7 ? 'moderate' : 'low';
      const interp =
        s >= 13
          ? 'Forme SÉVÈRE (13–15) — Hyperemesis gravidarum sévère : réhydratation IV, thiamine (B1) et bilan hydro-électrolytique'
          : s >= 7
          ? 'Forme MODÉRÉE (7–12) — Traitement antiémétique adapté et surveillance perte de poids'
          : 'Forme LÉGÈRE (≤ 6)';
      return {
        valid: true,
        primaryValue: `${s} / 15`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score PUQE : ${s}/15 (${interp})`,
      };
    },
  },
  {
    id: 'premat_spia',
    title: 'Score Premat-SPIA (Terme < 33 SA)',
    shortTitle: 'Premat-SPIA <33SA',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Évaluation du risque d’accouchement prématuré spontané chez les patientes < 33 SA (MAP).',
    keywords: ['premat-spia', 'spia', 'prématurité', 'map', 'grossesse', 'obstétrique', 'col'],
    fields: [
      { id: 'sa', label: 'Terme actuel (entre 22 et 32+6 SA)', type: 'number', unit: 'SA', min: 20, max: 32.9, step: 0.5, defaultValue: 29 },
      { id: 'col_mm', label: 'Longueur cervicale échographique (< 15 mm = +3, 15–25 mm = +2)', type: 'number', unit: 'mm', min: 0, max: 60, defaultValue: 20 },
      { id: 'contractions', label: 'Contractions utérines régulières et douloureuses (+2 pts)', type: 'checkbox', defaultValue: true },
      { id: 'metrorragies', label: 'Métrorragies ou rupture/fissuration des membranes (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'atcd_map', label: 'Antécédent d’accouchement prématuré ou grossesse multiple (+2 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score pondérant la longueur cervicale échographique (<15 mm +3 ; 15–25 mm +2), la dynamique utérine (+2), les saignements/RPM (+2) et les antécédents obstétricaux (+2) avant 33 SA.',
    thresholdsText: 'Score < 4 : Risque faible (repos/surveillance) | 4–5 : Risque modéré (corticothérapie anténatale / tocolyse à discuter) | ≥ 6 : Haut risque d’accouchement < 33 SA (transfert maternité type III).',
    referenceText: 'Modèle clinique SPIA / Recommandations CNGOF Menace d’Accouchement Prématuré (MAP < 33 SA).',
    calculate: (inputs) => {
      const col = parseNum(inputs.col_mm) ?? 25;
      const pCol = col < 15 ? 3 : col <= 25 ? 2 : 0;
      const s = pCol + (isChecked(inputs.contractions) ? 2 : 0) + (isChecked(inputs.metrorragies) ? 2 : 0) + (isChecked(inputs.atcd_map) ? 2 : 0);
      const riskLevel: RiskLevel = s >= 6 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp =
        s >= 6
          ? 'Risque ÉLEVÉ avant 33 SA — Transfert in utero maternité niveau III, corticothérapie + tocolyse + sulfate de Mg neuroprotecteur si < 32 SA'
          : s >= 4
          ? 'Risque MODÉRÉ — Tocolyse et maturation pulmonaire fœtale à discuter'
          : 'Risque FAIBLE sur ces critères';
      return {
        valid: true,
        primaryValue: `${s} / 9`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Premat-SPIA (<33 SA) : ${s}/9 (col ${col} mm)`,
      };
    },
  },
  {
    id: 'spia',
    title: 'Score SPIA (Terme ≥ 33 SA)',
    shortTitle: 'SPIA ≥33SA',
    category: 'pediatrie_obstetrique',
    type: 'criteria',
    description: 'Évaluation du risque d’accouchement précoce / imminent à partir de 33 SA.',
    keywords: ['spia', 'obstétrique', 'accouchement', '33 sa', 'col', 'maturation'],
    fields: [
      { id: 'sa', label: 'Terme actuel (≥ 33 SA)', type: 'number', unit: 'SA', min: 33, max: 42, step: 0.5, defaultValue: 35 },
      { id: 'col_mm', label: 'Longueur cervicale (< 15 mm = +3, 15–25 mm = +2)', type: 'number', unit: 'mm', min: 0, max: 60, defaultValue: 22 },
      { id: 'cu', label: 'Contractions utérines régulières (+2 pts)', type: 'checkbox', defaultValue: true },
      { id: 'dilat', label: 'Modification / ouverture cervicale ≥ 2 cm (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'saign', label: 'Métrorragies ou perte de liquide (+2 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score pondérant longueur cervicale (<15/+3, 15–25/+2), contractions (+2), dilatation cervicale (+2) et perte liquidienne/saignements (+2) à ≥ 33 SA.',
    thresholdsText: '< 4 : Risque faible | 4–5 : Risque modéré | ≥ 6 : Accouchement imminent probable (orientation salle de naissance selon niveau maternité).',
    referenceText: 'Protocole obstétrical SPIA ≥ 33 SA / CNGOF Prise en charge de la MAP tardive.',
    calculate: (inputs) => {
      const col = parseNum(inputs.col_mm) ?? 25;
      const pCol = col < 15 ? 3 : col <= 25 ? 2 : 0;
      const s = pCol + (isChecked(inputs.cu) ? 2 : 0) + (isChecked(inputs.dilat) ? 2 : 0) + (isChecked(inputs.saign) ? 2 : 0);
      const riskLevel: RiskLevel = s >= 6 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp =
        s >= 6
          ? 'Risque ÉLEVÉ d’accouchement imminent ≥ 33 SA — Hospitalisation en salle de naissance / maternité adaptée'
          : s >= 4
          ? 'Risque MODÉRÉ — Surveillance obstétricale rapprochée'
          : 'Risque FAIBLE';
      return {
        valid: true,
        primaryValue: `${s} / 9`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score SPIA (≥33 SA) : ${s}/9 (col ${col} mm)`,
      };
    },
  },
];
