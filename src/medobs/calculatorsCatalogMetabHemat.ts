import type { CalculatorDefinition, RiskLevel } from './calculatorsTypes';
import { invalidResult, isChecked, parseNum, roundNum } from './calculatorsCatalogUrgNeuroCardio';

export const CALCULATORS_METAB_HEMAT: CalculatorDefinition[] = [
  // =========================================================================
  // 7. MÉTABOLISME, NÉPHROLOGIE, HÉPATO-GASTRO ET NUTRITION
  // =========================================================================
  {
    id: 'trou_anionique_plasma',
    title: 'Trou anionique plasmatique (TA)',
    shortTitle: 'Trou anionique plasma',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Orientation étiologique d’une acidose métabolique (avec correction optionnelle sur l’albuminémie).',
    keywords: ['trou anionique', 'acidose', 'métabolique', 'sodium', 'chlore', 'bicarbonates', 'figge'],
    fields: [
      { id: 'na', label: 'Natrémie (Na+)', type: 'number', unit: 'mmol/L', min: 100, max: 185, defaultValue: 140 },
      { id: 'cl', label: 'Chlorémie (Cl−)', type: 'number', unit: 'mmol/L', min: 60, max: 150, defaultValue: 104 },
      { id: 'hco3', label: 'Bicarbonatémie (HCO3−)', type: 'number', unit: 'mmol/L', min: 2, max: 55, defaultValue: 24 },
      { id: 'k', label: 'Kaliémie (K+, optionnel si inclusion K+)', type: 'number', unit: 'mmol/L', min: 1.5, max: 10, step: 0.1 },
      { id: 'alb', label: 'Albuminémie (g/L, optionnel pour TA corrigé Figge)', type: 'number', unit: 'g/L', min: 5, max: 65, defaultValue: 40 },
    ],
    formulaText: 'TA = Na+ − (Cl− + HCO3−) | TA corrigé (Figge) = TA + 0,25 × (40 − Albumine g/L).',
    thresholdsText: 'Normal (sans K+) : 8 à 16 mmol/L (12 ± 4 mmol/L) | > 16 mmol/L : Acidose à trou anionique élevé (lactates, cétones, toxiques, IR) | Normal avec acidose : Acidose hyperchlorémique (digestive/tubulaire).',
    referenceText: 'Emmett M, Narins RG. Clinical use of the anion gap. Medicine (Baltimore). 1977 ; Figge J et al. Anion gap and hypoalbuminemia. Crit Care Med. 1998;26:1807-1810.',
    calculate: (inputs) => {
      const na = parseNum(inputs.na);
      const cl = parseNum(inputs.cl);
      const hco3 = parseNum(inputs.hco3);
      const k = parseNum(inputs.k);
      const alb = parseNum(inputs.alb);
      if (na === null || cl === null || hco3 === null) return invalidResult('Renseignez Na+, Cl− et HCO3−.');
      const ta = na - (cl + hco3);
      const taCorr = alb !== null ? ta + 0.25 * (40 - alb) : ta;
      const metrics = [{ label: 'TA brut', value: `${roundNum(ta, 1)} mmol/L` }];
      if (alb !== null && alb !== 40) metrics.push({ label: 'TA corrigé (Figge)', value: `${roundNum(taCorr, 1)} mmol/L` });
      if (k !== null) metrics.push({ label: 'TA avec K+', value: `${roundNum(ta + k, 1)} mmol/L` });

      const refVal = alb !== null ? taCorr : ta;
      let riskLevel: RiskLevel = 'normal';
      let interp = 'Trou anionique normal (8–16 mmol/L)';
      if (refVal > 20) {
        riskLevel = 'high';
        interp = 'Trou anionique nettement élevé (> 20 mmol/L) — Rechercher acidose lactique, acidocétose, intoxication (éthylène glycol, méthanol, salicylés) ou IRC avancée';
      } else if (refVal > 16) {
        riskLevel = 'moderate';
        interp = 'Trou anionique modérément élevé (> 16 mmol/L)';
      } else if (refVal < 6) {
        riskLevel = 'moderate';
        interp = 'Trou anionique bas (< 6 mmol/L) — Hypoalbuminémie sévère, gammapathie IgG, hypercalcémie ou erreur de dosage';
      }
      return {
        valid: true,
        primaryValue: `${roundNum(refVal, 1)} mmol/L`,
        interpretation: interp,
        riskLevel,
        metrics,
        clinicalSummaryLine: `Trou anionique plasmatique : ${roundNum(ta, 1)} mmol/L${alb !== null && alb !== 40 ? ` (corrigé ${roundNum(taCorr, 1)})` : ''}`,
      };
    },
  },
  {
    id: 'trou_anionique_urinaire',
    title: 'Trou anionique urinaire (TAU)',
    shortTitle: 'Trou anionique urinaire',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Distinction entre perte digestive de bicarbonates et acidose tubulaire rénale (acidose hyperchlorémique).',
    keywords: ['trou anionique urinaire', 'tau', 'acidose tubulaire', 'diarrhée', 'néphrologie'],
    fields: [
      { id: 'nau', label: 'Natriurèse (Na+ u)', type: 'number', unit: 'mmol/L', min: 0, max: 350, defaultValue: 60 },
      { id: 'ku', label: 'Kaliurèse (K+ u)', type: 'number', unit: 'mmol/L', min: 0, max: 250, defaultValue: 35 },
      { id: 'clu', label: 'Chlorurie (Cl− u)', type: 'number', unit: 'mmol/L', min: 0, max: 400, defaultValue: 110 },
    ],
    formulaText: 'TAU = (Na+ u + K+ u) − Cl− u (en mmol/L). Reflet indirect de l’excrétion urinaire de NH4+.',
    thresholdsText: 'TAU négatif (< 0 mmol/L) : Excrétion adaptée de NH4+ → Origine extrarénale (diarrhée, fistule) | TAU positif ou nul (≥ 0 mmol/L) : Défaut d’ammoniurie → Acidose tubulaire rénale (ATR) ou hypoaldostéronisme.',
    referenceText: 'Batlle DC, Hizon M, Cohen E, Gutterman C, Gupta R. The use of the urinary anion gap in the diagnosis of hyperchloremic metabolic acidosis. N Engl J Med. 1988;318:594-599.',
    calculate: (inputs) => {
      const na = parseNum(inputs.nau);
      const k = parseNum(inputs.ku);
      const cl = parseNum(inputs.clu);
      if (na === null || k === null || cl === null) return invalidResult('Renseignez Na+u, K+u et Cl−u.');
      const tau = na + k - cl;
      const riskLevel: RiskLevel = tau >= 0 ? 'moderate' : 'low';
      const interp =
        tau < 0
          ? 'TAU négatif (< 0) : Réponse rénale adaptée (excrétion élevée de NH4+) — Oriente vers une perte digestive de HCO3− (diarrhée)'
          : 'TAU positif ou nul (≥ 0) : Défaut d’acidification rénale — Oriente vers une acidose tubulaire rénale (distale/type 4)';
      return {
        valid: true,
        primaryValue: `${tau >= 0 ? '+' : ''}${roundNum(tau, 1)} mmol/L`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Trou anionique urinaire : ${tau >= 0 ? '+' : ''}${roundNum(tau, 1)} mmol/L`,
      };
    },
  },
  {
    id: 'winter',
    title: 'Formule de Winter (Compensation respiratoire)',
    shortTitle: 'Formule de Winter',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Calcul de la PaCO2 attendue pour évaluer la compensation d’une acidose métabolique.',
    keywords: ['winter', 'paco2', 'acidose métabolique', 'compensation', 'gazométrie'],
    fields: [
      { id: 'hco3', label: 'Bicarbonates (HCO3−)', type: 'number', unit: 'mmol/L', min: 1, max: 35, step: 0.1, defaultValue: 14 },
      { id: 'paco2_mes', label: 'PaCO2 mesurée (optionnel pour comparaison directe)', type: 'number', unit: 'mmHg', min: 10, max: 110, step: 0.5 },
    ],
    formulaText: 'PaCO2 attendue = (1,5 × HCO3−) + 8 ± 2 mmHg.',
    thresholdsText: 'PaCO2 dans l’intervalle ± 2 : Acidose métabolique pure compensée | PaCO2 > borne haute : Acidose respiratoire associée | PaCO2 < borne basse : Alcalose respiratoire associée.',
    referenceText: 'Albert MS, Dell RB, Winters RW. Quantitative displacement of acid-base equilibrium in metabolic acidosis. Ann Intern Med. 1967;66(2):312-322.',
    calculate: (inputs) => {
      const hco3 = parseNum(inputs.hco3);
      const mes = parseNum(inputs.paco2_mes);
      if (hco3 === null || hco3 <= 0) return invalidResult('Saisissez une valeur valide de HCO3−.');
      const exp = 1.5 * hco3 + 8;
      const low = exp - 2;
      const high = exp + 2;
      let interp = `PaCO2 attendue entre ${roundNum(low, 1)} et ${roundNum(high, 1)} mmHg.`;
      let riskLevel: RiskLevel = 'info';
      if (mes !== null) {
        if (mes > high) {
          riskLevel = 'high';
          interp = `PaCO2 mesurée (${mes} mmHg) > ${roundNum(high, 1)} : Acidose respiratoire associée (hypoventilation / épuisement)`;
        } else if (mes < low) {
          riskLevel = 'moderate';
          interp = `PaCO2 mesurée (${mes} mmHg) < ${roundNum(low, 1)} : Alcalose respiratoire associée`;
        } else {
          riskLevel = 'low';
          interp = `PaCO2 mesurée (${mes} mmHg) dans l’intervalle attendu (${roundNum(low, 1)}–${roundNum(high, 1)}) : Compensation respiratoire adaptée`;
        }
      }
      return {
        valid: true,
        primaryValue: `${roundNum(exp, 1)} ± 2 mmHg`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Formule de Winter : PaCO2 attendue ${roundNum(low, 1)}–${roundNum(high, 1)} mmHg`,
      };
    },
  },
  {
    id: 'ratio_pu_cr',
    title: 'Ratio Protéinurie / Créatininurie (RPC / UPCR)',
    shortTitle: 'Protéinurie / Créat',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Estimation fiable sur échantillon urinaire de la protéinurie des 24 heures (KDIGO).',
    keywords: ['protéinurie', 'créatininurie', 'rpc', 'upcr', 'néphrotique', 'kdigo'],
    variants: [
      { value: 'g_mmol', label: 'Protéinurie (g/L) & Créatininurie (mmol/L)' },
      { value: 'mg_mg', label: 'Protéinurie (mg/dL) & Créatininurie (mg/dL)' },
    ],
    fields: [
      { id: 'pu', label: 'Protéinurie urinaire', type: 'number', min: 0, max: 10000, step: 0.01, defaultValue: 0.5 },
      { id: 'cru', label: 'Créatininurie', type: 'number', min: 0.1, max: 10000, step: 0.1, defaultValue: 8.0 },
    ],
    formulaText: '1 g de créatinine ≈ 8,84 mmol. RPC (g/g) = (PU g/L / (CrU mmol/L × 0,1131)) | RPC (mg/mmol) = (PU g/L × 1000) / CrU mmol/L.',
    thresholdsText: 'Normal : < 150 mg/g (< 15 mg/mmol) | Protéinurie modérée : 150–500 mg/g | Importante : > 500 mg/g | Syndrome néphrotique : ≥ 3 g/g (≥ 300 mg/mmol).',
    referenceText: 'KDIGO Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease (2024) ; HAS Néphropathies.',
    calculate: (inputs, variant = 'g_mmol') => {
      const pu = parseNum(inputs.pu);
      const cru = parseNum(inputs.cru);
      if (pu === null || cru === null || pu < 0 || cru <= 0) return invalidResult('Vérifiez les valeurs saisies (créatininurie > 0).');
      let mgPerMmol = 0;
      let gPerG = 0;
      if (variant === 'mg_mg') {
        gPerG = pu / cru;
        mgPerMmol = gPerG * 113.12;
      } else {
        mgPerMmol = (pu * 1000) / cru;
        gPerG = mgPerMmol / 113.12;
      }
      let riskLevel: RiskLevel = 'normal';
      let interp = 'Protéinurie physiologique (< 150 mg/g / < 15 mg/mmol)';
      if (gPerG >= 3) {
        riskLevel = 'high';
        interp = 'Protéinurie de rang NÉPHROTIQUE (≥ 3 g/g ou ≥ 300 mg/mmol) — Bilan néphrologique urgent';
      } else if (gPerG >= 0.5) {
        riskLevel = 'high';
        interp = 'Protéinurie significative (≥ 0,5 g/g) — Exploration glomérulaire/tubulaire';
      } else if (gPerG >= 0.15) {
        riskLevel = 'moderate';
        interp = 'Protéinurie modérée (150–499 mg/g)';
      }
      return {
        valid: true,
        primaryValue: `${roundNum(gPerG, 2)} g/g`,
        interpretation: interp,
        riskLevel,
        metrics: [
          { label: 'Équivalent mg/mmol', value: `${roundNum(mgPerMmol, 1)} mg/mmol` },
          { label: 'Estimation / 24h', value: `≈ ${roundNum(gPerG, 2)} g/24h` },
        ],
        clinicalSummaryLine: `Ratio Protéinurie/Créatininurie : ${roundNum(gPerG, 2)} g/g (${roundNum(mgPerMmol, 1)} mg/mmol)`,
      };
    },
  },
  {
    id: 'poids_ideal',
    title: 'Poids idéal théorique (IBW) & Poids ajusté (ABW)',
    shortTitle: 'Poids idéal (IBW/ABW)',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul du poids idéal (Lorentz / Devine) et du poids ajusté en pharmacologie/nutrition.',
    keywords: ['poids idéal', 'ibw', 'abw', 'lorentz', 'devine', 'nutrition', 'posologie'],
    variants: [
      { value: 'lorentz', label: 'Formule de Lorentz (clinique/nutrition)' },
      { value: 'devine', label: 'Formule de Devine (pharmacologie/ventilation)' },
    ],
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 120, max: 230, defaultValue: 172 },
      { id: 'poids_reel', label: 'Poids réel actuel (pour calcul du Poids ajusté ABW)', type: 'number', unit: 'kg', min: 25, max: 300, defaultValue: 85, patientPrefillKey: 'poids' },
    ],
    formulaText: 'Lorentz H = T − 100 − (T−150)/4 | F = T − 100 − (T−150)/2,5. Devine H = 50 + 0,905×(T−152,4) | F = 45,5 + 0,905×(T−152,4). ABW = IBW + 0,4 × (Poids réel − IBW).',
    thresholdsText: 'Utiliser ABW chez le patient obèse (Poids réel > 120–130 % IBW) pour aminosides, nutrition et certaines posologies.',
    referenceText: 'Lorentz FH. Klin Wochenschr. 1929 ; Devine BJ. Gentamicin therapy. Drug Intell Clin Pharm. 1974;8:650-655.',
    calculate: (inputs, variant = 'lorentz') => {
      const t = parseNum(inputs.taille);
      const pr = parseNum(inputs.poids_reel);
      if (t === null || t < 120) return invalidResult('Saisissez une taille ≥ 120 cm.');
      const isF = inputs.sexe === 'F';
      const lorentz = isF ? t - 100 - (t - 150) / 2.5 : t - 100 - (t - 150) / 4;
      const devine = (isF ? 45.5 : 50) + 0.905 * (t - 152.4);
      const ibw = variant === 'devine' ? devine : lorentz;
      const abw = pr !== null ? ibw + 0.4 * (pr - ibw) : null;
      return {
        valid: true,
        primaryValue: `IBW ${roundNum(ibw, 1)} kg`,
        interpretation:
          abw !== null && pr !== null && pr > ibw * 1.2
            ? `Patient > 120 % du poids idéal → Poids ajusté (ABW) recommandé : ${roundNum(abw, 1)} kg.`
            : `Poids idéal (${variant === 'devine' ? 'Devine' : 'Lorentz'}) = ${roundNum(ibw, 1)} kg.`,
        riskLevel: 'info',
        metrics: [
          { label: 'Lorentz', value: `${roundNum(lorentz, 1)} kg` },
          { label: 'Devine', value: `${roundNum(devine, 1)} kg` },
          ...(abw !== null ? [{ label: 'Poids ajusté (ABW 0,4)', value: `${roundNum(abw, 1)} kg` }] : []),
        ],
        clinicalSummaryLine: `IBW (${variant}) : ${roundNum(ibw, 1)} kg${abw !== null ? ` | ABW : ${roundNum(abw, 1)} kg` : ''}`,
      };
    },
  },
  {
    id: 'vauthey',
    title: 'Volume hépatique total (Formule de Vauthey)',
    shortTitle: 'Volume hépatique (Vauthey)',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation du volume hépatique standard avant hépatectomie majeure selon la surface corporelle.',
    keywords: ['vauthey', 'foie', 'volume hépatique', 'hépatectomie', 'chirurgie digestive'],
    fields: [
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 25, max: 250, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 100, max: 230, defaultValue: 172 },
    ],
    formulaText: 'SC (Mosteller, m²) = √((Taille × Poids) / 3600) | Volume hépatique total (VHT, cm³) = −794,41 + 1267,28 × SC.',
    thresholdsText: 'En chirurgie hépatique : un futur foie restant (FFR / VHT) ≥ 25–30 % sur foie sain (≥ 40 % si hépatopathie/chimiothérapie) est requis.',
    referenceText: 'Vauthey JN et al. Body surface area and body weight predict total liver volume in Western adults. Liver Transpl. 2002;8(3):233-240.',
    calculate: (inputs) => {
      const p = parseNum(inputs.poids);
      const t = parseNum(inputs.taille);
      if (p === null || t === null || p <= 0 || t <= 0) return invalidResult('Renseignez poids et taille > 0.');
      const sc = Math.sqrt((t * p) / 3600);
      const vht = Math.max(200, -794.41 + 1267.28 * sc);
      return {
        valid: true,
        primaryValue: `${Math.round(vht)} cm³`,
        interpretation: `Pour SC = ${roundNum(sc, 2)} m², volume hépatique standard estimé à ${Math.round(vht)} mL (seuil 30 % foie restant = ${Math.round(vht * 0.3)} mL).`,
        riskLevel: 'info',
        metrics: [
          { label: 'Surface corporelle', value: `${roundNum(sc, 2)} m²` },
          { label: 'FFR minimal 30 % (foie sain)', value: `${Math.round(vht * 0.3)} cm³` },
          { label: 'FFR minimal 40 % (foie lésé)', value: `${Math.round(vht * 0.4)} cm³` },
        ],
        clinicalSummaryLine: `Volume hépatique Vauthey : ${Math.round(vht)} cm³ (SC ${roundNum(sc, 2)} m²)`,
      };
    },
  },
  {
    id: 'perlas',
    title: 'Volume gastrique échographique (Formule de Perlas)',
    shortTitle: 'Volume gastrique (Perlas)',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Évaluation échographique pré-anesthésique du risque d’inhalation gastrique en décubitus latéral droit.',
    keywords: ['perlas', 'volume gastrique', 'échographie', 'anesthésie', 'estomac plein', 'inhalation'],
    fields: [
      { id: 'surface_antrale', label: 'Surface de section antrale en DLD (CSA)', type: 'number', unit: 'cm²', min: 1, max: 60, step: 0.1, defaultValue: 5.0 },
      { id: 'age', label: 'Âge du patient', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 45, patientPrefillKey: 'age' },
      { id: 'poids', label: 'Poids (pour volume en mL/kg)', type: 'number', unit: 'kg', min: 30, max: 220, defaultValue: 70, patientPrefillKey: 'poids' },
    ],
    formulaText: 'Volume gastrique (mL) = 27,0 + (14,6 × Surface antrale DLD cm²) − (1,28 × Âge ans).',
    thresholdsText: '≤ 1,5 mL/kg : Estomac à faible risque (sécrétions basales) | > 1,5 mL/kg (ou contenu solide) : Estomac plein — Risque d’inhalation bronchique (induction séquence rapide / report).',
    referenceText: 'Perlas A et al. Validation of a mathematical model for ultrasound assessment of gastric volume by gastroscopic examination. Anesth Analg. 2013;116(2):357-363.',
    calculate: (inputs) => {
      const csa = parseNum(inputs.surface_antrale);
      const age = parseNum(inputs.age);
      const poids = parseNum(inputs.poids);
      if (csa === null || age === null || csa <= 0 || age < 18) return invalidResult('Saisissez une surface antrale > 0 et un âge ≥ 18 ans.');
      const vol = Math.max(0, 27.0 + 14.6 * csa - 1.28 * age);
      const perKg = poids && poids > 0 ? vol / poids : null;
      const full = perKg !== null && perKg > 1.5;
      return {
        valid: true,
        primaryValue: `${Math.round(vol)} mL`,
        interpretation:
          perKg !== null
            ? full
              ? `${roundNum(perKg, 2)} mL/kg (> 1,5 mL/kg) : ESTOMAC PLEIN — Risque élevé d’inhalation`
              : `${roundNum(perKg, 2)} mL/kg (≤ 1,5 mL/kg) : Contenu liquide basal à faible risque`
            : 'Renseignez le poids pour vérifier le seuil critique de 1,5 mL/kg.',
        riskLevel: full ? 'high' : 'low',
        metrics: perKg !== null ? [{ label: 'Volume / kg', value: `${roundNum(perKg, 2)} mL/kg` }] : undefined,
        clinicalSummaryLine: `Volume gastrique Perlas : ${Math.round(vol)} mL${perKg !== null ? ` (${roundNum(perKg, 2)} mL/kg)` : ''}`,
      };
    },
  },
  {
    id: 'ranson',
    title: 'Score de Ranson (Pancréatite aiguë)',
    shortTitle: 'Ranson',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Pronostic de gravité de la pancréatite aiguë (5 critères à l’admission + 6 critères à 48h).',
    keywords: ['ranson', 'pancréatite', 'lipase', 'réanimation', 'ldh', 'asat', 'calcémie'],
    variants: [
      { value: 'non_biliaire', label: 'Pancréatite non biliaire (alcoolique / autre)' },
      { value: 'biliaire', label: 'Pancréatite biliaire (seuils modifiés)' },
    ],
    fields: [
      { id: 'r_age', label: 'Admission : Âge > 55 ans (non biliaire) ou > 70 ans (biliaire)', type: 'checkbox', defaultValue: false },
      { id: 'r_gb', label: 'Admission : Leucocytes > 16 G/L (non biliaire) ou > 18 G/L (biliaire)', type: 'checkbox', defaultValue: false },
      { id: 'r_gly', label: 'Admission : Glycémie > 11 mmol/L (> 2 g/L, hors diabète) [biliaire : > 12,2 mmol/L]', type: 'checkbox', defaultValue: false },
      { id: 'r_ldh', label: 'Admission : LDH > 350 UI/L (non biliaire) ou > 400 UI/L (biliaire)', type: 'checkbox', defaultValue: false },
      { id: 'r_asat', label: 'Admission : ASAT > 250 UI/L', type: 'checkbox', defaultValue: false },
      { id: 'r_hte', label: '48h : Chute hématocrite > 10 points', type: 'checkbox', defaultValue: false },
      { id: 'r_uree', label: '48h : Élévation urée sanguine > 1,8 mmol/L (non biliaire) ou > 0,7 mmol/L (biliaire)', type: 'checkbox', defaultValue: false },
      { id: 'r_ca', label: '48h : Calcémie < 2,0 mmol/L (< 80 mg/L)', type: 'checkbox', defaultValue: false },
      { id: 'r_pao2', label: '48h : PaO2 < 60 mmHg (non biliaire)', type: 'checkbox', defaultValue: false },
      { id: 'r_bd', label: '48h : Déficit en bases > 4 mEq/L (non biliaire) ou > 5 mEq/L (biliaire)', type: 'checkbox', defaultValue: false },
      { id: 'r_seq', label: '48h : Séquestration liquidienne > 6 L (non biliaire) ou > 4 L (biliaire)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par critère positif (0–11 non biliaire ; 0–10 biliaire sans PaO2).',
    thresholdsText: '0–2 : Pancréatite bénigne (~1 % mortalité) | 3–4 : Pancréatite sévère (~15 %) | 5–6 (~40 %) | ≥ 7 (> 80–100 % — soins critiques).',
    referenceText: 'Ranson JH et al. Prognostic signs and the role of operative management in acute pancreatitis. Surg Gynecol Obstet. 1974;139(1):69-81.',
    calculate: (inputs, variant = 'non_biliaire') => {
      const keys = ['r_age', 'r_gb', 'r_gly', 'r_ldh', 'r_asat', 'r_hte', 'r_uree', 'r_ca', ...(variant === 'biliaire' ? [] : ['r_pao2']), 'r_bd', 'r_seq'];
      const s = keys.filter((k) => isChecked(inputs[k])).length;
      const maxS = keys.length;
      const riskLevel: RiskLevel = s >= 5 ? 'high' : s >= 3 ? 'moderate' : 'low';
      const interp =
        s >= 5
          ? 'Pancréatite aiguë TRÈS SÉVÈRE (mortalité > 40 %) — Réanimation'
          : s >= 3
          ? 'Pancréatite aiguë SÉVÈRE (≥ 3 critères) — Surveillance soins intensifs'
          : 'Pancréatite non sévère sur Ranson (< 3 critères)';
      return {
        valid: true,
        primaryValue: `${s} / ${maxS}`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Ranson (${variant === 'biliaire' ? 'biliaire' : 'non biliaire'}) : ${s}/${maxS}`,
      };
    },
  },
  {
    id: 'truelove_witts',
    title: 'Critères de Truelove et Witts (RCH sévère)',
    shortTitle: 'Truelove & Witts',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Diagnostic de poussée aiguë grave (colite aiguë grave) de rectocolite hémorragique.',
    keywords: ['truelove', 'witts', 'rch', 'colite aiguë grave', 'rectocolite', 'mici'],
    fields: [
      { id: 'selles', label: 'Selles sanglantes ≥ 6 par 24 heures (critère obligatoire)', type: 'checkbox', defaultValue: true },
      { id: 'fc', label: 'Fréquence cardiaque (> 90 bpm = positif)', type: 'number', unit: 'bpm', min: 20, max: 250, defaultValue: 96, patientPrefillKey: 'fc' },
      { id: 'temp', label: 'Température (> 37,8 °C = positif)', type: 'number', unit: '°C', min: 34, max: 43, step: 0.1, defaultValue: 38.0, patientPrefillKey: 'temp' },
      { id: 'hb', label: 'Hémoglobine < 10,5 g/dL', type: 'checkbox', defaultValue: false },
      { id: 'crp', label: 'VS > 30 mm/h ou CRP > 30 mg/L', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Colite aiguë grave (CAG) = ≥ 6 selles sanglantes/24h + au moins 1 critère de toxicité systémique (FC > 90, T° > 37,8°C, Hb < 10,5 g/dL, VS/CRP > 30).',
    thresholdsText: 'CAG avérée : Hospitalisation urgente, corticoïdes IV (méthylprednisolone), prophylaxie thromboembolique, surveillance médico-chirurgicale (score Lichtiger / Oxford à J3).',
    referenceText: 'Truelove SC, Witts LJ. Cortisone in ulcerative colitis; final report on a therapeutic trial. BMJ. 1955;2:1041-1048 ; ECCO Guidelines 2022.',
    calculate: (inputs) => {
      const selles = isChecked(inputs.selles);
      const fc = parseNum(inputs.fc);
      const temp = parseNum(inputs.temp);
      let sys = 0;
      if (fc !== null && fc > 90) sys++;
      if (temp !== null && temp > 37.8) sys++;
      if (isChecked(inputs.hb)) sys++;
      if (isChecked(inputs.crp)) sys++;
      const severe = selles && sys >= 1;
      return {
        valid: true,
        primaryValue: severe ? `CAG (Selles ≥6 + ${sys} critère(s))` : `Pas de CAG (${sys} crit. systémique)`,
        interpretation: severe
          ? 'Poussée SÉVÈRE (Colite Aiguë Grave) — Hospitalisation + Corticoïdes IV + avis médico-chirurgical'
          : 'Critères complets de colite aiguë grave non réunis (évaluer sévérité modérée/légère)',
        riskLevel: severe ? 'high' : sys >= 1 || selles ? 'moderate' : 'low',
        clinicalSummaryLine: `Truelove & Witts : ${severe ? 'Colite aiguë grave' : 'Critères CAG incomplets'} (${sys} critère(s) systémique(s))`,
      };
    },
  },
  {
    id: 'toronto_brules',
    title: 'Formule de Toronto (Besoins énergétiques du grand brûlé)',
    shortTitle: 'Formule de Toronto',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation dynamique de la dépense énergétique journalière (kcal/24h) chez le patient brûlé.',
    keywords: ['toronto', 'brûlure', 'brûlé', 'calories', 'nutrition', 'harris-benedict'],
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 15, max: 110, defaultValue: 35, patientPrefillKey: 'age' },
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 30, max: 220, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 120, max: 220, defaultValue: 172 },
      { id: 'tbsa', label: 'Surface cutanée brûlée (% SCB)', type: 'number', unit: '%', min: 1, max: 100, defaultValue: 30 },
      { id: 'temp', label: 'Température corporelle moyenne', type: 'number', unit: '°C', min: 34, max: 42, step: 0.1, defaultValue: 37.5, patientPrefillKey: 'temp' },
      { id: 'jours', label: 'Nombre de jours post-brûlure', type: 'number', unit: 'j', min: 1, max: 180, defaultValue: 5 },
      { id: 'apports_j1', label: 'Apports caloriques reçus la veille', type: 'number', unit: 'kcal', min: 0, max: 8000, defaultValue: 1800 },
    ],
    formulaText: 'DEE = −4343 + 10,5×(%SCB) + 0,23×(Apports veille) + 0,84×(Harris-Benedict) + 114×T°(°C) − 4,5×(Jours post-brûlure).',
    thresholdsText: 'Permet d’ajuster la nutrition entérale/parentérale quotidienne sans hyperalimentation excessive (objectif protéique 1,5–2 g/kg/j).',
    referenceText: 'Allard JP et al. Validation of a new formula for calculating the energy requirements of burn patients. JPEN J Parenter Enteral Nutr. 1990;14(2):115-118.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const p = parseNum(inputs.poids);
      const t = parseNum(inputs.taille);
      const tbsa = parseNum(inputs.tbsa);
      const temp = parseNum(inputs.temp);
      const j = parseNum(inputs.jours);
      const cal = parseNum(inputs.apports_j1);
      if (age === null || p === null || t === null || tbsa === null || temp === null || j === null || cal === null) {
        return invalidResult('Renseignez tous les paramètres.');
      }
      const hb =
        inputs.sexe === 'F'
          ? 655.1 + 9.563 * p + 1.85 * t - 4.676 * age
          : 66.47 + 13.75 * p + 5.003 * t - 6.755 * age;
      const dee = -4343 + 10.5 * tbsa + 0.23 * cal + 0.84 * hb + 114 * temp - 4.5 * j;
      const finalKcal = Math.max(Math.round(hb), Math.round(dee));
      return {
        valid: true,
        primaryValue: `${finalKcal} kcal/j`,
        interpretation: `Besoins énergétiques estimés à ${finalKcal} kcal/24h (soit ${roundNum(finalKcal / p, 1)} kcal/kg/j ; Métabolisme basal H-B = ${Math.round(hb)} kcal/j).`,
        riskLevel: 'info',
        metrics: [
          { label: 'Harris-Benedict basal', value: `${Math.round(hb)} kcal/j` },
          { label: 'Apport / kg', value: `${roundNum(finalKcal / p, 1)} kcal/kg/j` },
        ],
        clinicalSummaryLine: `Besoins énergétiques (Toronto, SCB ${tbsa}%) : ${finalKcal} kcal/24h`,
      };
    },
  },
  {
    id: 'lund_browder',
    title: 'Surface brûlée — Table de Lund et Browder',
    shortTitle: 'Lund & Browder',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Calcul précis de la surface cutanée brûlée (% SCB) ajustée à l’âge par zones anatomiques.',
    keywords: ['lund', 'browder', 'brûlure', 'scb', 'pédiatrie', 'parkland'],
    fields: [
      {
        id: 'age_tranche',
        label: 'Tranche d’âge (ajuste Tête, Cuisses et Jambes)',
        type: 'select',
        defaultValue: 'adult',
        options: [
          { value: '0', label: '< 1 an (Tête 19 %, Cuisse 5,5 %, Jambe 5 %)' },
          { value: '1', label: '1 à 4 ans (Tête 17 %, Cuisse 6,5 %, Jambe 5 %)' },
          { value: '5', label: '5 à 9 ans (Tête 13 %, Cuisse 8 %, Jambe 5,5 %)' },
          { value: '10', label: '10 à 14 ans (Tête 11 %, Cuisse 8,5 %, Jambe 6 %)' },
          { value: '15', label: '15 ans (Tête 9 %, Cuisse 9 %, Jambe 6,5 %)' },
          { value: 'adult', label: 'Adulte ≥ 16 ans (Tête 7 %, Cuisse 9,5 %, Jambe 7 %)' },
        ],
      },
      { id: 'tete_pct', label: 'Fraction brûlée : Tête (0 à 100 % de la zone)', type: 'number', unit: '%', min: 0, max: 100, defaultValue: 0 },
      { id: 'cou_pct', label: 'Cou (max 2 % SCB) — % atteint', type: 'number', unit: '%', min: 0, max: 100, defaultValue: 0 },
      { id: 'tronc_ant', label: 'Tronc antérieur (max 13 %) — % atteint', type: 'number', unit: '%', min: 0, max: 100, defaultValue: 0 },
      { id: 'tronc_post', label: 'Tronc postérieur (max 13 %) — % atteint', type: 'number', unit: '%', min: 0, max: 100, defaultValue: 0 },
      { id: 'fesses', label: 'Fesses (2 × 2,5 % = max 5 %) — % atteint', type: 'number', unit: '%', min: 0, max: 100, defaultValue: 0 },
      { id: 'oge', label: 'Organes génitaux / périnée (max 1 %) — % atteint', type: 'number', unit: '%', min: 0, max: 100, defaultValue: 0 },
      { id: 'bras', label: 'Membres supérieurs complets (2 × 9,5 % = max 19 %) — % atteint', type: 'number', unit: '%', min: 0, max: 100, defaultValue: 0 },
      { id: 'cuisses', label: 'Cuisses (2 cuisses) — % atteint', type: 'number', unit: '%', min: 0, max: 100, defaultValue: 0 },
      { id: 'jambes', label: 'Jambes + Pieds (2 jambes + 2×3,5 % pieds) — % atteint', type: 'number', unit: '%', min: 0, max: 100, defaultValue: 0 },
    ],
    formulaText: 'Somme des pourcentages atteints × poids anatomique de Lund & Browder selon l’âge (hors érythème simple 1er degré).',
    thresholdsText: 'SCB > 10 % (enfant/sujet âgé) ou > 15–20 % (adulte) : Brûlure grave → Réanimation / Centre de traitement des brûlés (remplissage Parkland 4 mL/kg/%SCB sur 24h).',
    referenceText: 'Lund CC, Browder NC. The estimation of areas of burns. Surg Gynecol Obstet. 1944;79:352-358 ; SFETB.',
    calculate: (inputs) => {
      const ageMap: Record<string, { t: number; c: number; j: number }> = {
        '0': { t: 19, c: 11, j: 17 },
        '1': { t: 17, c: 13, j: 17 },
        '5': { t: 13, c: 16, j: 18 },
        '10': { t: 11, c: 17, j: 19 },
        '15': { t: 9, c: 18, j: 20 },
        adult: { t: 7, c: 19, j: 21 },
      };
      const w = ageMap[String(inputs.age_tranche || 'adult')] || ageMap.adult;
      const pct = (id: string) => Math.min(100, Math.max(0, parseNum(inputs[id]) ?? 0)) / 100;
      const total =
        pct('tete_pct') * w.t +
        pct('cou_pct') * 2 +
        pct('tronc_ant') * 13 +
        pct('tronc_post') * 13 +
        pct('fesses') * 5 +
        pct('oge') * 1 +
        pct('bras') * 19 +
        pct('cuisses') * w.c +
        pct('jambes') * w.j;
      const riskLevel: RiskLevel = total >= 20 ? 'high' : total >= 10 ? 'moderate' : 'low';
      const interp =
        total >= 20
          ? 'Brûlure étendue grave (≥ 20 % SCB) — Remplissage vasculaire (Parkland) & Centre des Grands Brûlés'
          : total >= 10
          ? 'Brûlure modérée à grave (10–19 % SCB) — Avis Centre de Brûlés (surtout enfant/âgé/zones fonctionnelles)'
          : 'Surface brûlée limitée (< 10 % SCB)';
      return {
        valid: true,
        primaryValue: `${roundNum(total, 1)} % SCB`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Surface brûlée (Lund & Browder) : ${roundNum(total, 1)} % SCB`,
      };
    },
  },
  {
    id: 'wallace',
    title: 'Surface brûlée — Règle des 9 de Wallace',
    shortTitle: 'Règle de Wallace',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Estimation rapide préhospitalière de la surface cutanée brûlée chez l’adulte (multiples de 9 %).',
    keywords: ['wallace', 'règle des 9', 'brûlure', 'scb', 'urgences'],
    fields: [
      { id: 'tete', label: 'Tête et cou (9 %)', type: 'checkbox', defaultValue: false },
      { id: 'tronc_ant', label: 'Face antérieure du tronc (18 %)', type: 'checkbox', defaultValue: false },
      { id: 'tronc_post', label: 'Face postérieure du tronc (18 %)', type: 'checkbox', defaultValue: false },
      { id: 'ms_d', label: 'Membre supérieur droit (9 %)', type: 'checkbox', defaultValue: false },
      { id: 'ms_g', label: 'Membre supérieur gauche (9 %)', type: 'checkbox', defaultValue: false },
      { id: 'mi_d', label: 'Membre inférieur droit (18 %)', type: 'checkbox', defaultValue: false },
      { id: 'mi_g', label: 'Membre inférieur gauche (18 %)', type: 'checkbox', defaultValue: false },
      { id: 'perinee', label: 'Périnée / Organes génitaux (1 %)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Adulte : Tête/cou 9% + Tronc ant. 18% + Tronc post. 18% + 2×MS 9% + 2×MI 18% + Périnée 1% = 100 % (main du patient = ~1 %).',
    thresholdsText: '> 15–20 % chez l’adulte : Remplissage IV selon Parkland (4 mL × kg × %SCB sur 24h, moitié sur les 8 premières heures).',
    referenceText: 'Wallace AB. The exposure treatment of burns. Lancet. 1951;1(6653):501-504.',
    calculate: (inputs) => {
      const total =
        (isChecked(inputs.tete) ? 9 : 0) +
        (isChecked(inputs.tronc_ant) ? 18 : 0) +
        (isChecked(inputs.tronc_post) ? 18 : 0) +
        (isChecked(inputs.ms_d) ? 9 : 0) +
        (isChecked(inputs.ms_g) ? 9 : 0) +
        (isChecked(inputs.mi_d) ? 18 : 0) +
        (isChecked(inputs.mi_g) ? 18 : 0) +
        (isChecked(inputs.perinee) ? 1 : 0);
      const riskLevel: RiskLevel = total >= 20 ? 'high' : total >= 10 ? 'moderate' : 'low';
      const interp =
        total >= 20
          ? 'Brûlure grave (≥ 20 %) — Réanimation volémique & transfert Centre des Brûlés'
          : total >= 10
          ? 'Surface significative (10–19 %)'
          : 'Surface < 10 %';
      return {
        valid: true,
        primaryValue: `${total} % SCB`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Surface brûlée (Wallace) : ${total} % SCB`,
      };
    },
  },
  {
    id: 'sc_adulte',
    title: 'Surface corporelle adulte (Mosteller / Du Bois)',
    shortTitle: 'Surface corporelle adulte',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul de la surface corporelle adulte (m²) pour chimiothérapie, index cardiaque et DFG.',
    keywords: ['surface corporelle', 'mosteller', 'dubois', 'du bois', 'chimiothérapie', 'index'],
    variants: [
      { value: 'mosteller', label: 'Mosteller (recommandée en routine)' },
      { value: 'dubois', label: 'Du Bois & Du Bois (historique)' },
    ],
    fields: [
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 20, max: 300, step: 0.1, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 100, max: 240, defaultValue: 172 },
    ],
    formulaText: 'Mosteller = √((Taille_cm × Poids_kg) / 3600) | Du Bois = 0,007184 × Poids^0,425 × Taille^0,725.',
    thresholdsText: 'Référence standard adulte : 1,73 m² (indexation DFG) ; moyenne adulte ~1,6 à 2,0 m².',
    referenceText: 'Mosteller RD. N Engl J Med. 1987;317:1098 ; Du Bois D, Du Bois EF. Arch Intern Med. 1916;17:863-871.',
    calculate: (inputs, variant = 'mosteller') => {
      const p = parseNum(inputs.poids);
      const t = parseNum(inputs.taille);
      if (p === null || t === null || p <= 0 || t <= 0) return invalidResult('Saisissez poids et taille > 0.');
      const most = Math.sqrt((t * p) / 3600);
      const dub = 0.007184 * Math.pow(p, 0.425) * Math.pow(t, 0.725);
      const val = variant === 'dubois' ? dub : most;
      return {
        valid: true,
        primaryValue: `${roundNum(val, 2)} m²`,
        interpretation: `Surface corporelle (${variant === 'dubois' ? 'Du Bois' : 'Mosteller'}) = ${roundNum(val, 2)} m².`,
        riskLevel: 'info',
        metrics: [
          { label: 'Mosteller', value: `${roundNum(most, 3)} m²` },
          { label: 'Du Bois', value: `${roundNum(dub, 3)} m²` },
        ],
        clinicalSummaryLine: `Surface corporelle (${variant}) : ${roundNum(val, 2)} m²`,
      };
    },
  },

  // =========================================================================
  // 8. HÉMATOLOGIE, INFECTIOLOGIE, RHUMATOLOGIE, ONCOLOGIE ET DIVERS
  // =========================================================================
  {
    id: 'volume_cgr',
    title: 'Volume à transfuser (Culots Globulaires — CGR)',
    shortTitle: 'Transfusion CGR',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul du volume et du nombre de culots globulaires nécessaires pour atteindre l’hémoglobine cible.',
    keywords: ['transfusion', 'cgr', 'hémoglobine', 'hématologie', 'anémie', 'culot'],
    fields: [
      { id: 'poids', label: 'Poids du patient', type: 'number', unit: 'kg', min: 2, max: 220, defaultValue: 65, patientPrefillKey: 'poids' },
      { id: 'hb_act', label: 'Hémoglobine actuelle', type: 'number', unit: 'g/dL', min: 2, max: 18, step: 0.1, defaultValue: 7.0 },
      { id: 'hb_cible', label: 'Hémoglobine cible souhaitée', type: 'number', unit: 'g/dL', min: 6, max: 16, step: 0.1, defaultValue: 9.0 },
      { id: 'facteur', label: 'Facteur transfusionnel (3–4 mL/kg par g/dL selon Hte CGR)', type: 'number', unit: 'mL/kg', min: 3, max: 5, step: 0.5, defaultValue: 3.5 },
    ],
    formulaText: 'Volume à transfuser (mL) = (Hb cible − Hb actuelle) × Poids (kg) × k (3 à 4 mL/kg) ; 1 CGR adulte ≈ 260 mL (augmente Hb d’environ 1 g/dL chez un adulte de 70 kg).',
    thresholdsText: 'Transfuser culot par culot avec contrôle clinique et biologique (seuils HAS/SFAR : 7 g/dL général, 8–10 g/dL si cardiopathie ischémique).',
    referenceText: 'HAS / ANSM — Transfusion de globules rouges homologues : produits, indications, alternatives.',
    calculate: (inputs) => {
      const p = parseNum(inputs.poids);
      const hbA = parseNum(inputs.hb_act);
      const hbC = parseNum(inputs.hb_cible);
      const k = parseNum(inputs.facteur) ?? 3.5;
      if (p === null || hbA === null || hbC === null || p <= 0) return invalidResult('Saisissez poids et hémoglobines valides.');
      if (hbC <= hbA) return invalidResult('L’hémoglobine cible doit être supérieure à l’hémoglobine actuelle.');
      const vol = (hbC - hbA) * p * k;
      const units = Math.max(1, Math.round((vol / 260) * 2) / 2);
      return {
        valid: true,
        primaryValue: `${Math.round(vol)} mL`,
        interpretation: `Soit environ ${units} CGR adulte(s) (~260 mL/CGR) pour passer de ${hbA} à ${hbC} g/dL.`,
        riskLevel: 'info',
        metrics: [{ label: 'Équivalent en CGR (~260 mL)', value: `≈ ${units} poche(s)` }],
        clinicalSummaryLine: `Volume CGR à transfuser : ${Math.round(vol)} mL (≈ ${units} CGR) pour Hb ${hbA}→${hbC} g/dL`,
      };
    },
  },
  {
    id: 'rtp_cci',
    title: 'Rendement Transfusionnel Plaquettaire (RTP & CCI)',
    shortTitle: 'RTP & CCI (Plaquettes)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Évaluation de l’efficacité d’une transfusion plaquettaire et dépistage d’un état réfractaire.',
    keywords: ['rtp', 'cci', 'plaquettes', 'transfusion', 'réfractaire', 'hématologie'],
    fields: [
      { id: 'plq_pre', label: 'Plaquettes pré-transfusion', type: 'number', unit: '×10⁹/L (G/L)', min: 0, max: 300, defaultValue: 10 },
      { id: 'plq_post', label: 'Plaquettes post-transfusion (1h ou 24h)', type: 'number', unit: '×10⁹/L (G/L)', min: 0, max: 500, defaultValue: 35 },
      { id: 'dose', label: 'Quantité de plaquettes transfusées', type: 'number', unit: '×10¹¹', min: 0.5, max: 20, step: 0.1, defaultValue: 4.0 },
      { id: 'poids', label: 'Poids (pour RTP %)', type: 'number', unit: 'kg', min: 3, max: 220, defaultValue: 70 },
      { id: 'sc', label: 'Surface corporelle (pour CCI)', type: 'number', unit: 'm²', min: 0.2, max: 3.5, step: 0.05, defaultValue: 1.75 },
    ],
    formulaText: 'RTP (%) = ((Plq_post − Plq_pre) × Poids × 0,075 × 100) / (Dose × 100) = ((ΔPlq × Poids × 0,075) / Dose) × 10 | CCI = (ΔPlq [G/L] × SC [m²]) / Dose [10¹¹].',
    thresholdsText: 'Transfusion efficace : RTP > 20 % (à 24h) / > 30 % (à 1h) | CCI ≥ 7,5 à 1h ou ≥ 4,5 à 24h. En dessous à 2 reprises = état réfractaire (recherche Ac anti-HLA).',
    referenceText: 'HAS / SFTS — Transfusion de plaquettes : produits, indications et suivi (RTP / CCI).',
    calculate: (inputs) => {
      const pre = parseNum(inputs.plq_pre);
      const post = parseNum(inputs.plq_post);
      const dose = parseNum(inputs.dose);
      const poids = parseNum(inputs.poids);
      const sc = parseNum(inputs.sc);
      if (pre === null || post === null || dose === null || poids === null || sc === null || dose <= 0 || poids <= 0 || sc <= 0) {
        return invalidResult('Renseignez tous les champs (> 0 pour dose, poids et SC).');
      }
      const delta = post - pre;
      // ΔPlq (G/L = 10^9/L) * VST (0.075 L/kg * Poids kg) = 10^9 unités; divisé par Dose (10^11 = 100 * 10^9) -> * 100% = * 1
      const rtp = (delta * 0.075 * poids) / dose;
      const cci = (delta * sc) / dose;
      const ineff = cci < 7.5 || rtp < 20;
      return {
        valid: true,
        primaryValue: `CCI ${roundNum(cci, 1)} | RTP ${roundNum(rtp, 1)} %`,
        interpretation:
          cci >= 7.5 && rtp >= 20
            ? 'Rendement transfusionnel plaquettaire SATISFAISANT'
            : cci >= 4.5 && rtp >= 20
            ? 'Rendement acceptable à 24h (limite à 1h : < 7,5)'
            : 'Rendement INSUFFISANT (CCI < 4,5 ou RTP < 20 %) — Rechercher sepsis/splénomégalie/CIVD ou allo-immunisation anti-HLA si répété',
        riskLevel: ineff ? 'high' : 'low',
        metrics: [
          { label: 'CCI (Corrected Count Increment)', value: roundNum(cci, 2) },
          { label: 'RTP (%)', value: `${roundNum(rtp, 1)} %` },
        ],
        clinicalSummaryLine: `Rendement plaquettaire : CCI ${roundNum(cci, 1)} | RTP ${roundNum(rtp, 1)} %`,
      };
    },
  },
  {
    id: 'khellaf_pti',
    title: 'Score hémorragique de Khellaf (PTI)',
    shortTitle: 'Khellaf (PTI)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Indication aux immunoglobulines IV (IgIV) en urgence devant un purpura thrombopénique immunologique.',
    keywords: ['khellaf', 'pti', 'thrombopénie', 'purpura', 'igiv', 'hémorragie', 'hématologie'],
    fields: [
      { id: 'age', label: 'Âge (> 65 ans = +2 pts ; > 75 ans = +5 pts)', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 45, patientPrefillKey: 'age' },
      { id: 'cutane', label: 'Purpura cutané ecchymotique étendu (+2 pts) ou localisé (+1 pt)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucun (0 pt)' }, { value: '1', label: 'Purpura pétéchial localisé (+1 pt)' }, { value: '2', label: 'Ecchymoses / purpura généralisé (+2 pts)' }] },
      { id: 'muq', label: 'Bulles hémorragiques buccales / épistaxis / gingivorragies', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucun (0 pt)' }, { value: '2', label: 'Épistaxis unilatérale / gingivorragie modérée (+2 pts)' }, { value: '5', label: 'Bulles hémorragiques buccales ou épistaxis bilatérale (+5 pts)' }] },
      { id: 'visc', label: 'Hémorragie viscérale (digestive, hématurie macroscopique, ménorragies sévères) (+4 à +8 pts)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucune (0 pt)' }, { value: '4', label: 'Hématurie / méléna / ménorragie sans anémie (+4 pts)' }, { value: '8', label: 'Hémorragie digestive/urinaire/gynéco avec déglobulisation (+8 pts)' }] },
      { id: 'fo_snc', label: 'Hémorragie rétinienne au fond d’œil ou hémorragie du SNC (+10/+15 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de Khellaf = Âge (>65: +2 ; >75: +5) + Score cutané + Score muqueux + Score viscéral + SNC/FO (+15).',
    thresholdsText: '< 8 : Corticothérapie seule en règle générale | ≥ 8 : Hémorragie menaçante → Corticothérapie + Immunoglobulines IV (IgIV) en urgence (et transfusion plaquettaire si pronostic vital).',
    referenceText: 'Khellaf M et al. Assessment of a therapeutic strategy for adults with severe autoimmune thrombocytopenic purpura based on a bleeding score rather than platelet count. Haematologica. 2005;90(6):829-832 ; PNDS PTI (HAS).',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 40;
      const pAge = age > 75 ? 5 : age > 65 ? 2 : 0;
      const s = pAge + Number(inputs.cutane ?? 0) + Number(inputs.muq ?? 0) + Number(inputs.visc ?? 0) + (isChecked(inputs.fo_snc) ? 15 : 0);
      const riskLevel: RiskLevel = s >= 8 ? 'high' : s >= 4 ? 'moderate' : 'low';
      const interp =
        s >= 8
          ? 'Score de Khellaf ≥ 8 : Indication urgente aux IgIV + Corticothérapie (risque hémorragique sévère)'
          : 'Score < 8 : Traitement standard (corticothérapie sans IgIV systématiques)';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Khellaf (PTI) : ${s} pts (${s >= 8 ? 'Indication IgIV' : '< 8'})`,
      };
    },
  },
  {
    id: 'presev',
    title: 'Score PRESEV (Syndrome thoracique aigu / Drépanocytose)',
    shortTitle: 'PRESEV',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Prédiction précoce d’évolution vers un syndrome thoracique aigu (STA) lors d’une CVO.',
    keywords: ['presev', 'drépanocytose', 'sta', 'syndrome thoracique aigu', 'cvo'],
    fields: [
      { id: 'rachis', label: 'Douleur rachidienne et/ou thoracique intense à l’admission (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'fr', label: 'Fréquence respiratoire (≥ 20 cpm = +1 pt)', type: 'number', unit: 'cpm', min: 6, max: 70, defaultValue: 18, patientPrefillKey: 'fr' },
      { id: 'temp', label: 'Fièvre ≥ 38 °C (+1 pt)', type: 'number', unit: '°C', min: 34, max: 43, step: 0.1, defaultValue: 37.0, patientPrefillKey: 'temp' },
      { id: 'hb', label: 'Chute d’hémoglobine ≥ 1 g/dL ou réticulopénie / hyperleucocytose (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par facteur prédictif présent à l’admission pour CVO drépanocytaire (score 0 à 4).',
    thresholdsText: '0–1 : Risque faible de STA | ≥ 2 : Risque élevé de syndrome thoracique aigu secondaire → Hospitalisation, kinésithérapie incitative, oxymétrie continue et contrôle Rx thorax.',
    referenceText: 'Bartolucci P et al. PRESEV score: predicting acute chest syndrome in adults with sickle cell disease hospitalized for vaso-occlusive crisis. Hematol / PNDS Drépanocytose.',
    calculate: (inputs) => {
      const fr = parseNum(inputs.fr);
      const temp = parseNum(inputs.temp);
      const s =
        (isChecked(inputs.rachis) ? 1 : 0) +
        (fr !== null && fr >= 20 ? 1 : 0) +
        (temp !== null && temp >= 38 ? 1 : 0) +
        (isChecked(inputs.hb) ? 1 : 0);
      const riskLevel: RiskLevel = s >= 2 ? 'high' : s === 1 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 4`,
        interpretation: s >= 2 ? 'Risque élevé de Syndrome Thoracique Aigu — Surveillance rapprochée & spirométrie incitative' : 'Risque faible à modéré de STA',
        riskLevel,
        clinicalSummaryLine: `Score PRESEV : ${s}/4`,
      };
    },
  },
  {
    id: 'utid',
    title: 'Score UTI_D (Infection urinaire chez le diabétique)',
    shortTitle: 'UTI_D',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Estimation de la probabilité d’infection urinaire bactérienne chez le patient diabétique.',
    keywords: ['uti_d', 'infection urinaire', 'diabète', 'bu', 'ecbu'],
    fields: [
      { id: 'sexe', label: 'Sexe féminin (+1 pt)', type: 'radio', defaultValue: 'F', options: [{ value: 'F', label: 'Femme (+1)' }, { value: 'M', label: 'Homme (0)' }], patientPrefillKey: 'sexe' },
      { id: 'age', label: 'Âge ≥ 60 ans (+1 pt)', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 62, patientPrefillKey: 'age' },
      { id: 'sympt', label: 'Brûlures mictionnelles / pollakiurie / fièvre (+2 pts)', type: 'checkbox', defaultValue: true },
      { id: 'leuco', label: 'Bandelette urinaire : Leucocytes positifs (+2 pts)', type: 'checkbox', defaultValue: true },
      { id: 'nitrites', label: 'Bandelette urinaire : Nitrites positifs (+3 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score pondérant sexe, âge, symptomatologie clinique, leucocyturie et nitrites positifs à la BU (0 à 9).',
    thresholdsText: '0–2 : Probabilité faible (éviter antibiothérapie probabiliste sur bactériurie asymptomatique) | 3–5 : Probabilité intermédiaire (ECBU) | ≥ 6 : Probabilité élevée d’IU.',
    referenceText: 'SPILF / Recommandations Infections urinaires communautaires chez le diabétique.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 50;
      const s =
        (inputs.sexe === 'F' ? 1 : 0) +
        (age >= 60 ? 1 : 0) +
        (isChecked(inputs.sympt) ? 2 : 0) +
        (isChecked(inputs.leuco) ? 2 : 0) +
        (isChecked(inputs.nitrites) ? 3 : 0);
      const riskLevel: RiskLevel = s >= 6 ? 'high' : s >= 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 9`,
        interpretation: s >= 6 ? 'Probabilité élevée d’infection urinaire — ECBU et traitement adapté si symptomatique' : s >= 3 ? 'Probabilité intermédiaire — Réaliser ECBU' : 'Probabilité faible (ne pas traiter une bactériurie asymptomatique)',
        riskLevel,
        clinicalSummaryLine: `Score UTI_D : ${s}/9`,
      };
    },
  },
  {
    id: 'sida_oms',
    title: 'Classification VIH / SIDA — Stades cliniques OMS (1 à 4)',
    shortTitle: 'SIDA Stades OMS',
    category: 'hemato_infectio_rhumato_divers',
    type: 'scale',
    description: 'Classification clinique OMS de l’infection par le VIH chez l’adulte et l’adolescent.',
    keywords: ['sida', 'vih', 'oms', 'stade', 'opportuniste', 'infectiologie'],
    fields: [
      {
        id: 'stade',
        label: 'Stade clinique OMS le plus élevé observé',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Stade 1 — Asymptomatique ou lymphadénopathie généralisée persistante (LGP)' },
          { value: '2', label: 'Stade 2 — Perte de poids modérée (<10 %), infections ORL récurrentes, zona, chéilite angulaire, ulcérations buccales, dermatite séborrhéique' },
          { value: '3', label: 'Stade 3 — Perte de poids sévère (>10 %), diarrhée/fièvre inexpliquée >1 mois, candidose orale, leucoplasie chevelue, tuberculose pulmonaire, pneumopathie bactérienne sévère' },
          { value: '4', label: 'Stade 4 (SIDA) — Syndrome cachectique VIH, pneumocystose, toxoplasmose cérébrale, cryptococcose, tuberculose extrapulmonaire, Kaposi, CMV, LEMP, œsophagite candidosique' },
        ],
      },
    ],
    formulaText: 'Classification OMS en 4 stades hiérarchiques (le stade clinique le plus sévère présenté détermine la catégorie).',
    thresholdsText: 'Stades 1–2 : Prise en charge ARV précoce | Stade 3 : Maladie avancée | Stade 4 : SIDA maladie — Prophylaxies (cotrimoxazole) et bilan d’infections opportunistes.',
    referenceText: 'Organisation Mondiale de la Santé (OMS / WHO). Case definitions of HIV for surveillance and revised clinical staging and immunological classification. 2007 / Consolidated Guidelines 2021.',
    calculate: (inputs) => {
      const s = Number(inputs.stade ?? 1);
      const riskLevel: RiskLevel = s >= 4 ? 'high' : s >= 2 ? 'moderate' : 'low';
      const labels: Record<number, string> = {
        1: 'Stade 1 OMS — Infection VIH asymptomatique / LGP',
        2: 'Stade 2 OMS — Manifestations cutanéo-muqueuses / ORL mineures',
        3: 'Stade 3 OMS — Maladie VIH avancée (tuberculose pulm., perte poids > 10 %...)',
        4: 'Stade 4 OMS (SIDA avéré) — Infection opportuniste / néoplasie classante',
      };
      return {
        valid: true,
        primaryValue: `Stade ${s} OMS`,
        interpretation: labels[s],
        riskLevel,
        clinicalSummaryLine: labels[s],
      };
    },
  },
  {
    id: 'acr_eular_pr',
    title: 'Polyarthrite rhumatoïde — Critères ACR/EULAR 2010',
    shortTitle: 'ACR/EULAR PR',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Critères de classification diagnostique de la polyarthrite rhumatoïde (≥ 6/10, avec au moins 1 synovite clinique).',
    keywords: ['acr', 'eular', 'polyarthrite rhumatoïde', 'pr', 'acpa', 'fr', 'synovite', 'rhumatologie'],
    fields: [
      {
        id: 'art',
        label: 'A. Atteinte articulaire (nombre et taille des articulations gonflées/douloureuses)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — 1 grosse articulation (0 pt)' },
          { value: '1', label: '1 — 2 à 10 grosses articulations (+1 pt)' },
          { value: '2', label: '2 — 1 à 3 petites articulations (+2 pts)' },
          { value: '3', label: '3 — 4 à 10 petites articulations (+3 pts)' },
          { value: '5', label: '5 — > 10 articulations dont au moins 1 petite (+5 pts)' },
        ],
      },
      {
        id: 'sero',
        label: 'B. Sérologie (Facteur Rhumatoïde et/ou anti-CCP/ACPA)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — FR et ACPA négatifs (0 pt)' },
          { value: '2', label: '2 — Faible positivité (1 à 3 × N) (+2 pts)' },
          { value: '3', label: '3 — Forte positivité (> 3 × N) (+3 pts)' },
        ],
      },
      {
        id: 'inflam',
        label: 'C. Syndrome inflammatoire biologique (CRP et/ou VS)',
        type: 'select',
        defaultValue: '0',
        options: [{ value: '0', label: '0 — CRP et VS normales (0 pt)' }, { value: '1', label: '1 — CRP ou VS anormale (+1 pt)' }],
      },
      {
        id: 'duree',
        label: 'D. Durée d’évolution des symptômes',
        type: 'select',
        defaultValue: '0',
        options: [{ value: '0', label: '0 — < 6 semaines (0 pt)' }, { value: '1', label: '1 — ≥ 6 semaines (+1 pt)' }],
      },
    ],
    formulaText: 'Somme des 4 domaines (A 0–5 + B 0–3 + C 0–1 + D 0–1) sur un maximum de 10 points (prérequis : ≥ 1 synovite clinique non expliquée par un autre diagnostic).',
    thresholdsText: '≥ 6 / 10 : Polyarthrite rhumatoïde certaine (critères ACR/EULAR 2010) | < 6 : PR non confirmée sur ces critères (réévaluer érosions radiologiques ou évolution).',
    referenceText: 'Aletaha D et al. 2010 Rheumatoid arthritis classification criteria: an American College of Rheumatology/European League Against Rheumatism collaborative initiative. Arthritis Rheum. 2010;62(9):2569-2581.',
    calculate: (inputs) => {
      const s = Number(inputs.art ?? 0) + Number(inputs.sero ?? 0) + Number(inputs.inflam ?? 0) + Number(inputs.duree ?? 0);
      const riskLevel: RiskLevel = s >= 6 ? 'high' : s >= 4 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: s >= 6 ? 'Score ≥ 6/10 : Critères ACR/EULAR de Polyarthrite Rhumatoïde remplis' : 'Score < 6/10 : Critères de classification PR non atteints',
        riskLevel,
        clinicalSummaryLine: `Critères ACR/EULAR PR : ${s}/10 (${s >= 6 ? 'PR probable/certaine' : '< 6'})`,
      };
    },
  },
  {
    id: 'sdai',
    title: 'Score SDAI (Activité de la Polyarthrite Rhumatoïde)',
    shortTitle: 'SDAI',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Simplified Disease Activity Index pour le suivi de l’activité de la polyarthrite rhumatoïde.',
    keywords: ['sdai', 'polyarthrite', 'pr', 'activité', 'rémission', 'crp', 'rhumatologie'],
    fields: [
      { id: 'nad', label: 'NAD28 — Nombre d’articulations douloureuses (0 à 28)', type: 'number', min: 0, max: 28, defaultValue: 2 },
      { id: 'nag', label: 'NAG28 — Nombre d’articulations gonflées (0 à 28)', type: 'number', min: 0, max: 28, defaultValue: 2 },
      { id: 'eva_pat', label: 'EVA globale Patient (0 à 10 cm)', type: 'number', unit: 'cm', min: 0, max: 10, step: 0.1, defaultValue: 3.0 },
      { id: 'eva_med', label: 'EVA globale Médecin (0 à 10 cm)', type: 'number', unit: 'cm', min: 0, max: 10, step: 0.1, defaultValue: 3.0 },
      { id: 'crp', label: 'CRP sérique (en mg/dL ; 10 mg/L = 1 mg/dL)', type: 'number', unit: 'mg/dL', min: 0, max: 50, step: 0.1, defaultValue: 0.8 },
    ],
    formulaText: 'SDAI = NAD28 + NAG28 + EVA_Patient (0–10) + EVA_Médecin (0–10) + CRP (mg/dL) | CDAI = somme sans CRP.',
    thresholdsText: '≤ 3,3 : Rémission | 3,4 à 11 : Activité faible | 11,1 à 26 : Activité modérée | > 26 : Forte activité.',
    referenceText: 'Smolen JS et al. A simplified disease activity index for rheumatoid arthritis for use in clinical practice. Rheumatology. 2003;42(2):244-257.',
    calculate: (inputs) => {
      const nad = parseNum(inputs.nad);
      const nag = parseNum(inputs.nag);
      const ep = parseNum(inputs.eva_pat);
      const em = parseNum(inputs.eva_med);
      const crp = parseNum(inputs.crp);
      if (nad === null || nag === null || ep === null || em === null || crp === null) return invalidResult('Renseignez les 5 composantes SDAI.');
      if (nad < 0 || nad > 28 || nag < 0 || nag > 28 || ep < 0 || ep > 10 || em < 0 || em > 10 || crp < 0) {
        return invalidResult('Vérifiez les bornes (NAD/NAG ≤ 28, EVA ≤ 10, CRP ≥ 0).');
      }
      const sdai = nad + nag + ep + em + crp;
      const cdai = nad + nag + ep + em;
      let riskLevel: RiskLevel = 'low';
      let interp = 'Rémission clinique (SDAI ≤ 3,3)';
      if (sdai > 26) {
        riskLevel = 'high';
        interp = 'Forte activité de la PR (SDAI > 26) — Adaptation du traitement de fond (DMARD)';
      } else if (sdai > 11) {
        riskLevel = 'moderate';
        interp = 'Activité modérée (11,1–26)';
      } else if (sdai > 3.3) {
        riskLevel = 'low';
        interp = 'Faible niveau d’activité (3,4–11)';
      }
      return {
        valid: true,
        primaryValue: roundNum(sdai, 1),
        interpretation: interp,
        riskLevel,
        metrics: [{ label: 'CDAI (sans CRP)', value: roundNum(cdai, 1) }],
        clinicalSummaryLine: `SDAI : ${roundNum(sdai, 1)} (${interp}) | CDAI : ${roundNum(cdai, 1)}`,
      };
    },
  },
  {
    id: 'asas_axiale',
    title: 'Spondylarthrite axiale — Critères ASAS 2009',
    shortTitle: 'ASAS Axiale',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Critères de classification des spondyloarthrites axiales (lombalgie ≥ 3 mois, début < 45 ans).',
    keywords: ['asas', 'spondylarthrite', 'axiale', 'sacro-iliite', 'hla-b27', 'rhumatologie'],
    fields: [
      { id: 'entree', label: 'Critère d’entrée : Lombalgie chronique ≥ 3 mois ET âge au début < 45 ans', type: 'checkbox', defaultValue: true },
      { id: 'sacro', label: 'Imagerie : Sacro-iliite avérée à l’IRM (inflammation active) ou à la radiographie (critères New York)', type: 'checkbox', defaultValue: false },
      { id: 'b27', label: 'HLA-B27 positif', type: 'checkbox', defaultValue: false },
      { id: 'nb_spa', label: 'Nombre d’autres critères SpA présents (lombalgie inflammatoire, arthrite, enthésite calcanéenne, uvéite, dactylite, psoriasis, MICI, bonne réponse AINS, ATCD familial SpA, CRP élevée)', type: 'number', min: 0, max: 11, defaultValue: 1 },
    ],
    formulaText: 'Lombalgie ≥3 mois + début <45 ans + [Bras Imagerie (Sacro-iliite + ≥ 1 critère SpA) OU Bras Clinique (HLA-B27 + ≥ 2 autres critères SpA)].',
    thresholdsText: 'Critères validés si l’un des deux bras (Imagerie ou Clinique) est satisfait.',
    referenceText: 'Rudwaleit M et al. The development of Assessment of SpondyloArthritis international Society classification criteria for axial spondyloarthritis. Ann Rheum Dis. 2009;68:777-783.',
    calculate: (inputs) => {
      const entree = isChecked(inputs.entree);
      const sacro = isChecked(inputs.sacro);
      const b27 = isChecked(inputs.b27);
      const nb = parseNum(inputs.nb_spa) ?? 0;
      const brasImg = entree && sacro && nb >= 1;
      const brasClin = entree && b27 && nb >= 2;
      const pos = brasImg || brasClin;
      return {
        valid: true,
        primaryValue: pos ? 'ASAS Axiale POSITIF' : 'Critères non remplis',
        interpretation: pos
          ? `Classification Spondyloarthrite axiale remplie (${brasImg ? 'Bras Imagerie' : 'Bras Clinique HLA-B27'}).`
          : 'Critères ASAS axiaux non réunis.',
        riskLevel: pos ? 'high' : 'low',
        clinicalSummaryLine: `Critères ASAS SpA axiale : ${pos ? 'Positifs' : 'Négatifs'}`,
      };
    },
  },
  {
    id: 'asas_peripherique',
    title: 'Spondylarthrite périphérique — Critères ASAS 2011',
    shortTitle: 'ASAS Périphérique',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Classification des spondyloarthrites à prédominance périphérique (arthrite, enthésite, dactylite).',
    keywords: ['asas', 'spondylarthrite', 'périphérique', 'arthrite', 'enthésite', 'dactylite'],
    fields: [
      { id: 'entree', label: 'Manifestation périphérique actuelle : Arthrite OU Enthésite OU Dactylite', type: 'checkbox', defaultValue: true },
      { id: 'majeurs', label: 'Nombre de critères majeurs SpA (Uvéite, Psoriasis, MICI/Crohn-RCH, Infection déclenchante, HLA-B27, Sacro-iliite imagerie)', type: 'number', min: 0, max: 6, defaultValue: 1 },
      { id: 'mineurs', label: 'Nombre de critères additionnels (Arthrite, Enthésite, Dactylite, Lombalgie inflammatoire, ATCD familial SpA)', type: 'number', min: 0, max: 5, defaultValue: 0 },
    ],
    formulaText: 'Arthrite/Enthésite/Dactylite + (≥ 1 critère SpA majeur OU ≥ 2 autres critères SpA).',
    thresholdsText: 'Positif si critère d’entrée + (majeurs ≥ 1 ou mineurs ≥ 2).',
    referenceText: 'Rudwaleit M et al. The Assessment of SpondyloArthritis international Society classification criteria for peripheral spondyloarthritis. Ann Rheum Dis. 2011;70(1):25-31.',
    calculate: (inputs) => {
      const ok = isChecked(inputs.entree) && ((parseNum(inputs.majeurs) ?? 0) >= 1 || (parseNum(inputs.mineurs) ?? 0) >= 2);
      return {
        valid: true,
        primaryValue: ok ? 'ASAS Périphérique POSITIF' : 'Critères non remplis',
        interpretation: ok ? 'Critères ASAS de Spondyloarthrite périphérique remplis' : 'Critères ASAS périphériques non atteints',
        riskLevel: ok ? 'high' : 'low',
        clinicalSummaryLine: `Critères ASAS SpA périphérique : ${ok ? 'Positifs' : 'Négatifs'}`,
      };
    },
  },
  {
    id: 'amor_spa',
    title: 'Critères d’Amor (Spondyloarthrites)',
    shortTitle: 'Critères d’Amor',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Grille de 12 critères cliniques, biologiques, radiologiques et thérapeutiques (seuil ≥ 6 points).',
    keywords: ['amor', 'spondylarthrite', 'spondyloarthrite', 'b27', 'ains', 'rhumatologie'],
    fields: [
      { id: 'a1', label: '1. Douleurs nocturnes lombaires/dorsales et/ou raideur matinale > 30 min (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'a2', label: '2. Oligoarthrite asymétrique (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'a3', label: '3. Douleur fessière (+1 pt ; ou à bascule +2 pts)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Absente (0)' }, { value: '1', label: 'Fessialgie (+1)' }, { value: '2', label: 'Fessialgie à bascule (+2)' }] },
      { id: 'a4', label: '4. Doigt ou orteil en saucisse (dactylite) (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'a5', label: '5. Talalgie ou autre enthésopathie (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'a6', label: '6. Iritis / uvéite antérieure (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'a7', label: '7. Urétrite ou cervicite non gonococcique < 1 mois avant l’arthrite (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'a8', label: '8. Diarrhée < 1 mois avant l’arthrite (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'a9', label: '9. Psoriasis, balanite ou entérocolopathie chronique (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'a10', label: '10. Sacro-iliite radiologique (stade ≥ 2 bilatéral ou ≥ 3 unilatéral) (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'a11', label: '11. Antigène HLA-B27 présent et/ou ATCD familial SpA/psoriasis/MICI/uvéite (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'a12', label: '12. Amélioration nette en 48h sous AINS ou rechute rapide à l’arrêt (+2 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme des points des 12 items (total max 21 points).',
    thresholdsText: '≥ 6 points : Spondyloarthrite certaine (critères d’Amor) | 4–5 : Spondyloarthrite probable.',
    referenceText: 'Amor B, Dougados M, Mijiyawa M. Critères de classification des spondylarthropathies. Rev Rhum Mal Osteoartic. 1990;57(2):85-89.',
    calculate: (inputs) => {
      const s =
        (isChecked(inputs.a1) ? 1 : 0) +
        (isChecked(inputs.a2) ? 2 : 0) +
        Number(inputs.a3 ?? 0) +
        (isChecked(inputs.a4) ? 2 : 0) +
        (isChecked(inputs.a5) ? 2 : 0) +
        (isChecked(inputs.a6) ? 2 : 0) +
        (isChecked(inputs.a7) ? 1 : 0) +
        (isChecked(inputs.a8) ? 1 : 0) +
        (isChecked(inputs.a9) ? 2 : 0) +
        (isChecked(inputs.a10) ? 3 : 0) +
        (isChecked(inputs.a11) ? 2 : 0) +
        (isChecked(inputs.a12) ? 2 : 0);
      const riskLevel: RiskLevel = s >= 6 ? 'high' : s >= 4 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: s >= 6 ? 'Score ≥ 6 : Spondyloarthrite affirmée selon Amor' : s >= 4 ? 'Score 4–5 : Forme probable / suspecte' : 'Score < 4 : Critères d’Amor non remplis',
        riskLevel,
        clinicalSummaryLine: `Critères d’Amor : ${s} pts (${s >= 6 ? 'Positif ≥ 6' : '< 6'})`,
      };
    },
  },
  {
    id: 'essg_spa',
    title: 'Critères ESSG (Spondyloarthrite)',
    shortTitle: 'ESSG',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'European Spondyloarthropathy Study Group : 1 critère majeur + ≥ 1 critère mineur.',
    keywords: ['essg', 'spondylarthrite', 'synovite', 'lombalgie inflammatoire'],
    fields: [
      { id: 'm1', label: 'Critère majeur 1 : Douleur rachidienne inflammatoire', type: 'checkbox', defaultValue: false },
      { id: 'm2', label: 'Critère majeur 2 : Synovite asymétrique ou prédominant aux membres inférieurs', type: 'checkbox', defaultValue: false },
      { id: 'n_min', label: 'Nombre de critères mineurs (ATCD familial, psoriasis, MICI, urétrite/diarrhée <1 mois, fessialgie à bascule, enthésopathie, sacro-iliite)', type: 'number', min: 0, max: 7, defaultValue: 1 },
    ],
    formulaText: 'Positif si (Douleur rachidienne inflammatoire OU Synovite asymétrique/MI) ET ≥ 1 critère mineur.',
    thresholdsText: 'Positif = Critères ESSG de spondyloarthrite remplis.',
    referenceText: 'Dougados M et al. The European Spondylarthropathy Study Group preliminary criteria for the classification of spondylarthropathy. Arthritis Rheum. 1991;34:1218-1227.',
    calculate: (inputs) => {
      const maj = isChecked(inputs.m1) || isChecked(inputs.m2);
      const min = parseNum(inputs.n_min) ?? 0;
      const ok = maj && min >= 1;
      return {
        valid: true,
        primaryValue: ok ? 'ESSG POSITIF' : 'ESSG Négatif',
        interpretation: ok ? 'Critères ESSG remplis' : 'Nécessite ≥ 1 critère majeur ET ≥ 1 critère mineur',
        riskLevel: ok ? 'high' : 'low',
        clinicalSummaryLine: `Critères ESSG : ${ok ? 'Positifs' : 'Négatifs'}`,
      };
    },
  },
  {
    id: 'wpi_sss',
    title: 'Scores WPI et SSS (Fibromyalgie ACR 2010/2016)',
    shortTitle: 'WPI & SSS (Fibromyalgie)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Critères diagnostiques actualisés de la fibromyalgie (Widespread Pain Index + Symptom Severity Scale).',
    keywords: ['wpi', 'sss', 'fibromyalgie', 'acr', 'douleur diffuse', 'fatigue'],
    fields: [
      { id: 'wpi', label: 'WPI — Nombre de régions corporelles douloureuses sur les 7 derniers jours (0 à 19)', type: 'number', min: 0, max: 19, defaultValue: 8 },
      { id: 'sss', label: 'SSS — Échelle de sévérité des symptômes (fatigue, sommeil non réparateur, cognition, céphalées/abdo/dépression) (0 à 12)', type: 'number', min: 0, max: 12, defaultValue: 6 },
      { id: 'gen_4', label: 'Douleur généralisée dans ≥ 4 des 5 régions anatomiques (hors mâchoire, poitrine, abdomen)', type: 'checkbox', defaultValue: true },
      { id: 'duree_3m', label: 'Symptômes présents à un niveau similaire depuis ≥ 3 mois', type: 'checkbox', defaultValue: true },
    ],
    formulaText: 'Fibromyalgie ACR 2016 si : [(WPI ≥ 7 et SSS ≥ 5) OU (WPI 4–6 et SSS ≥ 9)] + Douleur ≥ 4/5 régions + Durée ≥ 3 mois.',
    thresholdsText: 'Score polysymptomatique PSD = WPI + SSS (0 à 31 ; seuil diagnostic généralement ≥ 12–13 avec distribution généralisée).',
    referenceText: 'Wolfe F et al. 2016 Revisions to the 2010/2011 fibromyalgia diagnostic criteria. Semin Arthritis Rheum. 2016;46(3):319-329.',
    calculate: (inputs) => {
      const wpi = parseNum(inputs.wpi);
      const sss = parseNum(inputs.sss);
      if (wpi === null || sss === null || wpi < 0 || wpi > 19 || sss < 0 || sss > 12) {
        return invalidResult('WPI doit être entre 0 et 19 et SSS entre 0 et 12.');
      }
      const gen = isChecked(inputs.gen_4);
      const dur = isChecked(inputs.duree_3m);
      const core = (wpi >= 7 && sss >= 5) || (wpi >= 4 && wpi <= 6 && sss >= 9);
      const diag = core && gen && dur;
      return {
        valid: true,
        primaryValue: `WPI ${wpi} | SSS ${sss} (PSD ${wpi + sss})`,
        interpretation: diag
          ? 'Critères diagnostiques ACR 2016 de Fibromyalgie REMPLIS (après élimination des diagnostics différentiels)'
          : 'Critères complets ACR 2016 de Fibromyalgie non réunis',
        riskLevel: diag ? 'moderate' : 'low',
        metrics: [{ label: 'Score de détresse polysymptomatique (PSD)', value: `${wpi + sss} / 31` }],
        clinicalSummaryLine: `Fibromyalgie ACR 2016 : WPI ${wpi}/19, SSS ${sss}/12 (PSD ${wpi + sss}) — ${diag ? 'Critères remplis' : 'Non remplis'}`,
      };
    },
  },
  {
    id: 'tnm',
    title: 'Classifications T.N.M. (Principes UICC / AJCC)',
    shortTitle: 'T.N.M.',
    category: 'hemato_infectio_rhumato_divers',
    type: 'reference',
    description: 'Constructeur et référentiel des préfixes et stades anatomo-cliniques T, N, M en oncologie.',
    keywords: ['tnm', 'oncologie', 'cancer', 'tumeur', 'métastase', 'ganglion', 'uicc', 'ajcc'],
    fields: [
      {
        id: 'prefix',
        label: 'Préfixe de classification',
        type: 'select',
        defaultValue: 'c',
        options: [
          { value: 'c', label: 'cTNM — Évaluation clinique et paraclinique initiale' },
          { value: 'p', label: 'pTNM — Évaluation anatomopathologique post-chirurgicale' },
          { value: 'yp', label: 'ypTNM — Pathologique après traitement néoadjuvant' },
          { value: 'r', label: 'rTNM — Récidive après intervalle libre' },
        ],
      },
      {
        id: 't',
        label: 'T — Tumeur primitive',
        type: 'select',
        defaultValue: 'T2',
        options: [
          { value: 'Tx', label: 'Tx — Tumeur primitive non évaluable' },
          { value: 'T0', label: 'T0 — Pas de tumeur primitive décelable' },
          { value: 'Tis', label: 'Tis — Carcinome in situ' },
          { value: 'T1', label: 'T1 — Tumeur de petite taille / limitée' },
          { value: 'T2', label: 'T2 — Tumeur de taille intermédiaire / extension locale modérée' },
          { value: 'T3', label: 'T3 — Tumeur volumineuse ou extension locale étendue' },
          { value: 'T4', label: 'T4 — Extension aux structures de voisinage' },
        ],
      },
      {
        id: 'n',
        label: 'N — Ganglions lymphatiques régionaux',
        type: 'select',
        defaultValue: 'N0',
        options: [
          { value: 'Nx', label: 'Nx — Ganglions non évaluables' },
          { value: 'N0', label: 'N0 — Absence d’envahissement ganglionnaire régional' },
          { value: 'N1', label: 'N1 — Envahissement ganglionnaire régional limité' },
          { value: 'N2', label: 'N2 — Envahissement ganglionnaire régional multiple/fixé' },
          { value: 'N3', label: 'N3 — Envahissement ganglionnaire régional étendu' },
        ],
      },
      {
        id: 'm',
        label: 'M — Métastases à distance',
        type: 'select',
        defaultValue: 'M0',
        options: [
          { value: 'M0', label: 'M0 — Absence de métastase à distance' },
          { value: 'M1', label: 'M1 — Présence de métastase(s) à distance' },
        ],
      },
    ],
    formulaText: 'T (extension tumorale primitive) + N (adénopathies régionales) + M (métastases à distance) ; les définitions millimétriques exactes varient selon chaque organe (UICC 8e éd.).',
    thresholdsText: 'M1 classe quasi systématiquement au Stade IV métastatique (à confirmer en RCP selon la localisation primitive).',
    referenceText: 'Brierley JD, Gospodarowicz MK, Wittekind C. TNM Classification of Malignant Tumours, 8th Edition (UICC / AJCC).',
    calculate: (inputs) => {
      const code = `${inputs.prefix || 'c'}${inputs.t || 'T2'}${inputs.n || 'N0'}${inputs.m || 'M0'}`;
      const isMet = inputs.m === 'M1';
      return {
        valid: true,
        primaryValue: code,
        interpretation: isMet
          ? `${code} — Maladie métastatique à distance (M1) : discuter prise en charge systémique en RCP`
          : `${code} — Maladie localisée ou localement avancée (M0) : préciser la stadification spécifique d’organe en RCP`,
        riskLevel: isMet ? 'high' : inputs.n !== 'N0' ? 'moderate' : 'info',
        clinicalSummaryLine: `Stadification TNM : ${code}`,
      };
    },
  },
  {
    id: 'rockall',
    title: 'Score de Rockall (Hémorragie digestive haute)',
    shortTitle: 'Rockall',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Risque de récidive hémorragique et de mortalité après hématémèse / méléna (pré et post-endoscopique).',
    keywords: ['rockall', 'hématémèse', 'méléna', 'hémorragie digestive', 'endoscopie', 'ulcère'],
    fields: [
      { id: 'age', label: '1. Âge (<60 = 0, 60–79 = +1, ≥80 = +2)', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 62, patientPrefillKey: 'age' },
      { id: 'pas', label: '2. État de choc — PAS (<100 mmHg = +2 si choc)', type: 'number', unit: 'mmHg', min: 30, max: 260, defaultValue: 115, patientPrefillKey: 'pas' },
      { id: 'fc', label: '2b. État de choc — FC (>100 bpm = +1 si PAS ≥100)', type: 'number', unit: 'bpm', min: 20, max: 250, defaultValue: 88, patientPrefillKey: 'fc' },
      {
        id: 'comorb',
        label: '3. Comorbidités majeures',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Aucune comorbidité majeure' },
          { value: '2', label: '2 — Insuffisance cardiaque, coronaropathie ou autre comorbidité majeure (+2)' },
          { value: '3', label: '3 — Insuffisance rénale, insuffisance hépatique ou cancer métastatique (+3)' },
        ],
      },
      {
        id: 'diag_endo',
        label: '4. Diagnostic endoscopique (optionnel pour Rockall complet)',
        type: 'select',
        defaultValue: 'none',
        options: [
          { value: 'none', label: 'Endoscopie non encore réalisée (Rockall clinique pré-endoscopique)' },
          { value: '0', label: '0 — Mallory-Weiss ou aucune lésion / pas de stigmate (+0)' },
          { value: '1', label: '1 — Tous autres diagnostics (ulcère, œsophagite, gastrite) (+1)' },
          { value: '2', label: '2 — Néoplasie digestive haute (+2)' },
        ],
      },
      {
        id: 'stig',
        label: '5. Stigmates majeurs d’hémorragie récente (si endoscopie faite)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 — Aucun ou simple tache pigmentée plate (0)' },
          { value: '2', label: '2 — Sang dans le tractus haut, caillot adhérent, vaisseau visible ou jet actif (+2)' },
        ],
      },
    ],
    formulaText: 'Rockall clinique (0–7) = Âge (0–2) + Choc (0–2) + Comorbidités (0, 2, 3). Rockall complet (0–11) ajoute Diagnostic endoscopique (0–2) + Stigmates (0 ou 2).',
    thresholdsText: 'Pré-endoscopique = 0 ou Complet ≤ 2 : Risque très faible de récidive/décès | Complet 3–5 : Risque intermédiaire | ≥ 6 : Haut risque de récidive hémorragique et mortalité.',
    referenceText: 'Rockall TA et al. Risk assessment after acute upper gastrointestinal haemorrhage. Gut. 1996;38(3):316-321.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 50;
      const pas = parseNum(inputs.pas) ?? 120;
      const fc = parseNum(inputs.fc) ?? 80;
      const pAge = age >= 80 ? 2 : age >= 60 ? 1 : 0;
      const pShock = pas < 100 ? 2 : fc > 100 ? 1 : 0;
      const pre = pAge + pShock + Number(inputs.comorb ?? 0);
      const hasEndo = inputs.diag_endo !== 'none';
      const total = hasEndo ? pre + Number(inputs.diag_endo ?? 0) + Number(inputs.stig ?? 0) : pre;
      const maxS = hasEndo ? 11 : 7;
      const riskLevel: RiskLevel = (hasEndo ? total >= 6 : pre >= 4) ? 'high' : total >= 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${total} / ${maxS}`,
        interpretation: hasEndo
          ? total <= 2
            ? 'Rockall complet ≤ 2 : Risque très faible de récidive hémorragique'
            : total <= 5
            ? 'Rockall complet 3–5 : Risque intermédiaire'
            : 'Rockall complet ≥ 6 : Haut risque de récidive et de mortalité — Surveillance soins continus'
          : `Score pré-endoscopique ${pre}/7 (${pre === 0 ? 'risque faible' : pre >= 3 ? 'haut risque' : 'modéré'})`,
        riskLevel,
        clinicalSummaryLine: `Score de Rockall ${hasEndo ? 'complet' : 'clinique'} : ${total}/${maxS}`,
      };
    },
  },
  {
    id: 'stone',
    title: 'Score STONE (Colique néphrétique / Lithiase urétérale)',
    shortTitle: 'STONE',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Probabilité de lithiase urétérale devant une douleur lombaire ou abdominale (0 à 13).',
    keywords: ['stone', 'colique néphrétique', 'lithiase', 'calcul', 'hématurie', 'scanner'],
    fields: [
      { id: 'sexe', label: 'S (Sex) — Sexe masculin (+2 pts)', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (+2 pts)' }, { value: 'F', label: 'Femme (0 pt)' }], patientPrefillKey: 'sexe' },
      { id: 'timing', label: 'T (Timing) — Durée avant consultation', type: 'select', defaultValue: '1', options: [{ value: '3', label: '< 6 heures (+3 pts)' }, { value: '1', label: '6 à 24 heures (+1 pt)' }, { value: '0', label: '> 24 heures (0 pt)' }] },
      { id: 'origin', label: 'O (Origin) — Origine non afro-descendante (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'nausea', label: 'N (Nausea) — Nausées / Vomissements', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucun (0 pt)' }, { value: '1', label: 'Nausées isolées (+1 pt)' }, { value: '2', label: 'Vomissements (+2 pts)' }] },
      { id: 'erythrocytes', label: 'E (Erythrocytes) — Hématurie à la bandelette urinaire (+3 pts)', type: 'checkbox', defaultValue: true },
    ],
    formulaText: 'S (+2) + T (0/1/3) + O (+3) + N (0/1/2) + E (+3). Total 0 à 13.',
    thresholdsText: '0–5 : Probabilité faible (~9 %) | 6–9 : Probabilité modérée (~51 %) | 10–13 : Probabilité élevée (~89 % de lithiase urétérale).',
    referenceText: 'Moore CL et al. Derivation and validation of a clinical prediction rule for uncomplicated ureteral stone — the STONE score. BMJ. 2014;348:g2191.',
    calculate: (inputs) => {
      const s =
        (inputs.sexe !== 'F' ? 2 : 0) +
        Number(inputs.timing ?? 0) +
        (isChecked(inputs.origin) ? 3 : 0) +
        Number(inputs.nausea ?? 0) +
        (isChecked(inputs.erythrocytes) ? 3 : 0);
      const riskLevel: RiskLevel = s >= 10 ? 'high' : s >= 6 ? 'moderate' : 'low';
      const interp =
        s >= 10
          ? 'Probabilité ÉLEVÉE (~89 %) de calcul urétéral'
          : s >= 6
          ? 'Probabilité MODÉRÉE (~51 %) — Imagerie (écho/TDM basse dose) selon contexte'
          : 'Probabilité FAIBLE (~9 %) — Évoquer un diagnostic alternatif';
      return {
        valid: true,
        primaryValue: `${s} / 13`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score STONE : ${s}/13 (${interp})`,
      };
    },
  },
  {
    id: 'ring_messmer',
    title: 'Classification de Ring et Messmer (Anaphylaxie)',
    shortTitle: 'Ring & Messmer',
    category: 'hemato_infectio_rhumato_divers',
    type: 'scale',
    description: 'Gradation clinique de la sévérité d’une réaction anaphylactique (Grades I à IV).',
    keywords: ['ring', 'messmer', 'anaphylaxie', 'allergie', 'choc anaphylactique', 'adrénaline'],
    fields: [
      {
        id: 'grade',
        label: 'Grade clinique observé',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Grade I — Signes cutanéomuqueux généralisés (érythème, urticaire, œdème sans menace vitale)' },
          { value: '2', label: 'Grade II — Atteinte multiviscérale modérée (cutanéomuqueux + hypotension modérée, tachycardie, hyperréactivité bronchique, signes digestifs)' },
          { value: '3', label: 'Grade III — Atteinte mono ou multiviscérale menaçant le pronostic vital (collapsus/choc, tachycardie ou bradycardie, trouble du rythme, bronchospasme sévère, œdème laryngé)' },
          { value: '4', label: 'Grade IV — Arrêt cardiorespiratoire (inefficacité circulatoire / arrêt respiratoire)' },
        ],
      },
    ],
    formulaText: 'Classification clinique en 4 grades de sévérité croissante.',
    thresholdsText: 'Grade I : Anti-H1 ± corticoïdes | Grades II–III : ADRÉNALINE IM (ou IV titrée si choc en bloc/réa) + remplissage vasculaire en urgence | Grade IV : Réanimation cardio-pulmonaire + Adrénaline IV.',
    referenceText: 'Ring J, Messmer K. Incidence and severity of anaphylactoid reactions to colloid volume substitutes. Lancet. 1977;1(8009):466-469 ; SFAR / WAO.',
    calculate: (inputs) => {
      const g = Number(inputs.grade ?? 1);
      const riskLevel: RiskLevel = g >= 3 ? 'high' : g === 2 ? 'moderate' : 'low';
      const interp =
        g === 1
          ? 'Grade I — Réaction cutanéomuqueuse isolée (surveillance, anti-H1)'
          : g === 2
          ? 'Grade II — Anaphylaxie modérée (Adrénaline IM si détresse respiratoire/hypotension + surveillance)'
          : g === 3
          ? 'Grade III — CHOC ANAPHYLACTIQUE / MENACE VITALE — Adrénaline IM/IV urgente + remplissage cristalloïdes'
          : 'Grade IV — ARRÊT CARDIORESPIRATOIRE — RCP immédiate + Adrénaline IV';
      return {
        valid: true,
        primaryValue: `Grade ${g} / IV`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Anaphylaxie (Ring & Messmer) : Grade ${g}/IV`,
      };
    },
  },
  {
    id: 'wast',
    title: 'Questionnaire WAST (Dépistage des violences conjugales)',
    shortTitle: 'WAST',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Woman Abuse Screening Tool : dépistage structuré des violences conjugales (8 items).',
    keywords: ['wast', 'violences conjugales', 'dépistage', 'médecine générale', 'psychiatrie'],
    fields: [
      { id: 'q1', label: '1. Comment décrivez-vous votre relation de couple ? (1 = aucune tension, 2 = quelques tensions, 3 = beaucoup de tensions)', type: 'select', defaultValue: '1', options: [{ value: '1', label: '1 — Aucune tension' }, { value: '2', label: '2 — Quelques tensions' }, { value: '3', label: '3 — Beaucoup de tensions' }] },
      { id: 'q2', label: '2. Avec quelle difficulté résolvez-vous les disputes ? (1 = sans difficulté, 2 = quelque difficulté, 3 = grande difficulté)', type: 'select', defaultValue: '1', options: [{ value: '1', label: '1 — Sans difficulté' }, { value: '2', label: '2 — Avec quelque difficulté' }, { value: '3', label: '3 — Avec grande difficulté' }] },
      { id: 'q3', label: '3. Les disputes vous laissent-elles déprimée ou mal dans votre peau ?', type: 'select', defaultValue: '1', options: [{ value: '1', label: '1 — Jamais' }, { value: '2', label: '2 — Parfois' }, { value: '3', label: '3 — Souvent' }] },
      { id: 'q4', label: '4. Les disputes aboutissent-elles à des coups, bousculades ou giffles ?', type: 'select', defaultValue: '1', options: [{ value: '1', label: '1 — Jamais' }, { value: '2', label: '2 — Parfois' }, { value: '3', label: '3 — Souvent' }] },
      { id: 'q5', label: '5. Ressentez-vous de la peur vis-à-vis de ce que votre partenaire dit ou fait ?', type: 'select', defaultValue: '1', options: [{ value: '1', label: '1 — Jamais' }, { value: '2', label: '2 — Parfois' }, { value: '3', label: '3 — Souvent' }] },
      { id: 'q6', label: '6. Votre partenaire vous a-t-il déjà maltraitée physiquement ?', type: 'select', defaultValue: '1', options: [{ value: '1', label: '1 — Jamais' }, { value: '2', label: '2 — Parfois' }, { value: '3', label: '3 — Souvent' }] },
      { id: 'q7', label: '7. Votre partenaire vous a-t-il déjà maltraitée psychologiquement / verbalement ?', type: 'select', defaultValue: '1', options: [{ value: '1', label: '1 — Jamais' }, { value: '2', label: '2 — Parfois' }, { value: '3', label: '3 — Souvent' }] },
      { id: 'q8', label: '8. Votre partenaire vous a-t-il déjà maltraitée sexuellement ?', type: 'select', defaultValue: '1', options: [{ value: '1', label: '1 — Jamais' }, { value: '2', label: '2 — Parfois' }, { value: '3', label: '3 — Souvent' }] },
    ],
    formulaText: 'Score total de 8 à 24 points (1 à 3 par question). WAST-Short = somme des questions 1 et 2.',
    thresholdsText: '≥ 13 / 24 (ou ≥ 4 sur WAST-Short Q1+Q2, ou toute réponse > 1 aux items 4–8) : Dépistage POSITIF → Entretien protégé, certificat médical descriptif et orientation (3919 / assistante sociale).',
    referenceText: 'Brown JB, Lent B, Schmidt G, Sas G. Application of the Woman Abuse Screening Tool (WAST) and WAST-short in the family practice setting. J Fam Pract. 2000;49(10):896-903 ; HAS Repérage des violences.',
    calculate: (inputs) => {
      const qs = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'].map((k) => Number(inputs[k] ?? 1));
      const total = qs.reduce((a, b) => a + b, 0);
      const abuseDirect = qs.slice(3).some((v) => v >= 2);
      const shortPos = qs[0] + qs[1] >= 4;
      const pos = total >= 13 || abuseDirect;
      return {
        valid: true,
        primaryValue: `${total} / 24`,
        interpretation: pos
          ? 'Dépistage WAST POSITIF — Conduite d’écoute bienveillante, évaluation sécurité immédiate, certificat et orientation'
          : shortPos
          ? 'WAST-Short (Q1+Q2 ≥ 4) positif — Explorer avec tact le vécu relationnel'
          : 'Dépistage négatif (score < 13)',
        riskLevel: pos ? 'high' : shortPos ? 'moderate' : 'low',
        clinicalSummaryLine: `Questionnaire WAST : ${total}/24 (${pos ? 'Dépistage positif' : 'Négatif'})`,
      };
    },
  },
  {
    id: 'pomi',
    title: 'Questionnaire POMI (Mésusage des antalgiques opioïdes)',
    shortTitle: 'POMI',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Prescription Opioid Misuse Index : dépistage du mésusage des opioïdes antalgiques (0 à 6).',
    keywords: ['pomi', 'opioïdes', 'mésusage', 'addiction', 'douleur', 'antalgiques'],
    fields: [
      { id: 'p1', label: '1. Prenez-vous parfois vos médicaments opioïdes en plus grande quantité que prescrit ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'p2', label: '2. Prenez-vous parfois le médicament plus souvent que prescrit ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'p3', label: '3. Avez-vous besoin de renouveler l’ordonnance avant la date prévue ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'p4', label: '4. Vous sentez-vous parfois planant / euphorique ou au contraire abattu après la prise ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'p5', label: '5. Avez-vous déjà pris ce médicament pour calmer un stress, anxiété ou insomnie plutôt que la douleur ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'p6', label: '6. Avez-vous consulté plusieurs médecins pour obtenir le même traitement antalgique ? (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par réponse Oui (score de 0 à 6).',
    thresholdsText: '0–1 : Faible probabilité de mésusage | ≥ 2 : Mésusage probable / risque de trouble d’usage des opioïdes → Réévaluation antalgique & avis addictologie/douleur.',
    referenceText: 'Knisely JS, Wunsch MJ, Cropsey KL, Campbell ED. Prescription Opioid Misuse Index: a brief questionnaire to assess misuse. J Subst Abuse Treat. 2008;35(4):380-386 ; HAS Bon usage des opioïdes 2022.',
    calculate: (inputs) => {
      const s = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].filter((k) => isChecked(inputs[k])).length;
      return {
        valid: true,
        primaryValue: `${s} / 6`,
        interpretation: s >= 2 ? 'POMI ≥ 2 : Suspicion de mésusage d’opioïdes — Réévaluation thérapeutique et prise en charge pluridisciplinaire' : 'POMI < 2 : Pas de critère de mésusage',
        riskLevel: s >= 2 ? 'high' : s === 1 ? 'moderate' : 'low',
        clinicalSummaryLine: `Score POMI : ${s}/6 (${s >= 2 ? 'Mésusage suspecté' : 'Négatif'})`,
      };
    },
  },
  {
    id: 'scoff',
    title: 'Questionnaire SCOFF / SCOFF-F (Troubles du comportement alimentaire)',
    shortTitle: 'SCOFF',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Dépistage rapide des TCA (anorexie mentale, boulimie, hyperphagie) en 5 questions (0 à 5).',
    keywords: ['scoff', 'tca', 'anorexie', 'boulimie', 'alimentation', 'psychiatrie'],
    fields: [
      { id: 's1', label: 'S — Vous faites-vous vomir parce que vous vous sentez mal d’avoir trop mangé ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 's2', label: 'C — Craignez-vous de perdre le contrôle sur la quantité que vous mangez ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 's3', label: 'O — Avez-vous récemment perdu plus de 6 kg en 3 mois ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 's4', label: 'F — Pensez-vous être trop gros(se) alors que d’autres vous trouvent trop mince ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 's5', label: 'F — Diriez-vous que la nourriture domine votre vie ? (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par réponse « Oui » (0 à 5).',
    thresholdsText: '0–1 : Dépistage négatif | ≥ 2 : Dépistage POSITIF de trouble des conduites alimentaires (sensibilité ~85–95 %) → Bilan nutritionnel, psychiatrique et somatique.',
    referenceText: 'Morgan JF, Reid F, Lacey JH. The SCOFF questionnaire: assessment of a new screening tool for eating disorders. BMJ. 1999;319:1467-1468 ; Garcia FD et al. Validation française SCOFF-F (2010) ; HAS.',
    calculate: (inputs) => {
      const s = ['s1', 's2', 's3', 's4', 's5'].filter((k) => isChecked(inputs[k])).length;
      return {
        valid: true,
        primaryValue: `${s} / 5`,
        interpretation: s >= 2 ? 'SCOFF ≥ 2 : Dépistage POSITIF de TCA — Bilan clinique et nutritionnel approfondi' : 'SCOFF < 2 : Dépistage négatif',
        riskLevel: s >= 2 ? 'high' : s === 1 ? 'moderate' : 'low',
        clinicalSummaryLine: `Questionnaire SCOFF : ${s}/5 (${s >= 2 ? 'Dépistage TCA positif' : 'Négatif'})`,
      };
    },
  },
  {
    id: 'schwab_england',
    title: 'Échelle de Schwab et England (AVQ — Parkinson)',
    shortTitle: 'Schwab & England',
    category: 'hemato_infectio_rhumato_divers',
    type: 'scale',
    description: 'Évaluation globale de l’autonomie dans les activités de la vie quotidienne (100 % à 0 %).',
    keywords: ['schwab', 'england', 'parkinson', 'autonomie', 'avq', 'neurologie'],
    fields: [
      {
        id: 'pct',
        label: 'Niveau d’autonomie évalué',
        type: 'select',
        defaultValue: '90',
        options: [
          { value: '100', label: '100 % — Totalement indépendant, aucune lenteur ni difficulté (normal)' },
          { value: '90', label: '90 % — Totalement indépendant, lenteur/difficulté légère (peut prendre 2× plus de temps)' },
          { value: '80', label: '80 % — Indépendant pour la majorité des tâches, prend 2× plus de temps, conscient des difficultés' },
          { value: '70', label: '70 % — Pas totalement indépendant, certaines tâches prennent 3–4× plus de temps' },
          { value: '60', label: '60 % — Quelque dépendance, fait la majorité des tâches très lentement et avec effort' },
          { value: '50', label: '50 % — Plus dépendant, besoin d’aide pour environ la moitié des tâches' },
          { value: '40', label: '40 % — Très dépendant, participe à quelques tâches uniquement' },
          { value: '30', label: '30 % — Ne fait que quelques tâches avec effort, beaucoup d’aide nécessaire' },
          { value: '20', label: '20 % — Ne fait rien seul, peut aider légèrement, invalide sévère' },
          { value: '10', label: '10 % — Totalement dépendant, incapable d’aider, invalide complet' },
          { value: '0', label: '0 % — Fonctions végétatives altérées, alité permanent' },
        ],
      },
    ],
    formulaText: 'Pourcentage d’autonomie de 100 % (normal) à 0 % (alitement complet) par paliers de 10 %.',
    thresholdsText: '80–100 % : Autonomie préservée | 50–70 % : Dépendance partielle | ≤ 40 % : Dépendance majeure.',
    referenceText: 'Schwab RS, England AC. Projection technique for evaluating surgery in Parkinson’s disease. 1969.',
    calculate: (inputs) => {
      const pct = Number(inputs.pct ?? 90);
      const riskLevel: RiskLevel = pct <= 40 ? 'high' : pct <= 70 ? 'moderate' : 'low';
      const interp = pct >= 80 ? 'Autonomie fonctionnelle conservée' : pct >= 50 ? 'Dépendance modérée pour les AVQ' : 'Dépendance sévère dans la vie quotidienne';
      return {
        valid: true,
        primaryValue: `${pct} %`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Échelle de Schwab & England : ${pct} % (${interp})`,
      };
    },
  },
  {
    id: 'schema_dentaire',
    title: 'Schéma dentaire (Numérotation FDI adulte & temporaire)',
    shortTitle: 'Schéma dentaire (FDI)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'reference',
    description: 'Sélecteur interactif des 32 dents permanentes (11–48) et 20 dents temporaires (51–85) selon la norme FDI.',
    keywords: ['schéma dentaire', 'fdi', 'dent', 'stomatologie', 'odf', 'molaire', 'incisive'],
    fields: [
      { id: 'selected_teeth', label: 'Sélectionnez les dents concernées sur le schéma FDI', type: 'tooth_chart', defaultValue: '' },
    ],
    formulaText: 'Notation internationale FDI (2 chiffres) : 1er chiffre = Quadrant (1–4 permanent : HD/HG/BG/BD ; 5–8 temporaire : HD/HG/BG/BD) ; 2e chiffre = Dent depuis la ligne médiane (1=Incisive centrale à 8=3e molaire).',
    thresholdsText: 'Quadrant 1 : Maxillaire droit (11–18) | Q2 : Maxillaire gauche (21–28) | Q3 : Mandibulaire gauche (31–38) | Q4 : Mandibulaire droit (41–48) | Temporaires : Q5–Q8 (51–85).',
    referenceText: 'Fédération Dentaire Internationale (FDI) — ISO 3950 Two-Digit Dental Notation.',
    calculate: (inputs) => {
      const raw = String(inputs.selected_teeth || '').trim();
      const teeth = raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : [];
      if (teeth.length === 0) {
        return {
          valid: true,
          primaryValue: '0 dent sélectionnée',
          interpretation: 'Cliquez sur une ou plusieurs dents du schéma FDI ci-dessus pour générer le relevé dentaire.',
          riskLevel: 'info',
          clinicalSummaryLine: 'Schéma dentaire FDI : aucune dent sélectionnée',
        };
      }
      return {
        valid: true,
        primaryValue: `${teeth.length} dent(s) : ${teeth.join(', ')}`,
        interpretation: `Dents sélectionnées selon la notation FDI : ${teeth.join(', ')}.`,
        riskLevel: 'info',
        clinicalSummaryLine: `Relevé dentaire FDI : ${teeth.join(', ')}`,
      };
    },
  },
  {
    id: 'valeurs_bio',
    title: 'Valeurs biologiques usuelles (Référentiel adulte)',
    shortTitle: 'Valeurs bio. usuelles',
    category: 'hemato_infectio_rhumato_divers',
    type: 'reference',
    description: 'Tableau consultable et filtrable des normes biologiques courantes (NFS, ionogramme, hépatique, hémostase, gaz).',
    keywords: ['valeurs biologiques', 'normes', 'biologie', 'nfs', 'ionogramme', 'bilan hépatique', 'crp', 'hémostase'],
    fields: [
      { id: 'bio_filter', label: 'Rechercher un paramètre biologique', type: 'bio_reference', defaultValue: '' },
    ],
    formulaText: 'Valeurs usuelles de laboratoire chez l’adulte (peuvent varier légèrement selon les automates et le sexe).',
    thresholdsText: 'Toujours vérifier les intervalles de référence imprimés sur le compte rendu du laboratoire local.',
    referenceText: 'Collège National de Biochimie des Hôpitaux / SFMU / Harrison’s Principles of Internal Medicine.',
    calculate: () => ({
      valid: true,
      primaryValue: 'Référentiel consulté',
      interpretation: 'Utilisez la barre de filtre ci-dessus pour retrouver rapidement la norme d’un paramètre biologique.',
      riskLevel: 'info',
      clinicalSummaryLine: 'Référentiel des valeurs biologiques usuelles consulté',
    }),
  },
];
