import type { CalculatorDefinition, RiskLevel } from './calculatorsTypes';
import { invalidResult, isChecked, parseNum, roundNum } from './calculatorsCatalogUrgNeuroCardio';

function formatDateFr(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export const CALCULATORS_C_TO_D: CalculatorDefinition[] = [
  // =========================================================================
  // C (38)
  // =========================================================================
  {
    id: 'cage_deta',
    title: 'Questionnaire CAGE / DETA (Dépistage mésusage d’alcool)',
    shortTitle: 'CAGE-DETA',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Questionnaire rapide en 4 questions pour le repérage d’une consommation problématique ou dépendance à l’alcool.',
    keywords: ['cage', 'deta', 'alcool', 'addictologie', 'sevrage', 'dépistage'],
    fields: [
      { id: 'd_diminuer', label: '1. Avez-vous déjà ressenti le besoin de Diminuer votre consommation de boissons alcoolisées ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'e_entourage', label: '2. Votre Entourage vous a-t-il déjà fait des remarques au sujet de votre consommation ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 't_trop', label: '3. Avez-vous déjà eu l’impression que vous buviez Trop ? (+1)', type: 'checkbox', defaultValue: false },
      { id: 'a_alcool', label: '4. Avez-vous déjà eu besoin d’Alcool dès le matin pour vous sentir en forme ? (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score = somme des 4 réponses positives (0 à 4).',
    thresholdsText: '0–1 : Faible probabilité | ≥ 2 : Mésusage / dépendance alcoolique très probable (Se ≈ 77 %, Sp ≈ 94 %).',
    referenceText: 'Ewing JA. Detecting alcoholism. The CAGE questionnaire. JAMA. 1984;252(14):1905-1907.',
    calculate: (inputs) => {
      const s =
        (isChecked(inputs.d_diminuer) ? 1 : 0) +
        (isChecked(inputs.e_entourage) ? 1 : 0) +
        (isChecked(inputs.t_trop) ? 1 : 0) +
        (isChecked(inputs.a_alcool) ? 1 : 0);
      const riskLevel: RiskLevel = s >= 2 ? 'high' : s === 1 ? 'moderate' : 'low';
      const interp =
        s >= 2
          ? 'Test DETA POSITIF (≥ 2) — Consommation à risque ou dépendance probable (évaluation addictologique recommandée)'
          : s === 1
          ? 'Score 1/4 — À réévaluer avec AUDIT-C / consommation hebdomadaire'
          : 'Score 0/4 — Pas d’argument en faveur d’un mésusage sur le DETA';
      return {
        valid: true,
        primaryValue: `${s} / 4`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Questionnaire DETA (CAGE) : ${s}/4 (${s >= 2 ? 'positif' : 'négatif'})`,
      };
    },
  },
  {
    id: 'calcemie_corrigee',
    title: 'Calcémie corrigée (selon Albuminémie ou Protidémie)',
    shortTitle: 'Calcémie corrigée',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Correction de la calcémie totale en fonction de l’albuminémie ou de la protidémie (en mmol/L ou mg/L).',
    keywords: ['calcémie', 'calcium', 'albumine', 'protides', 'hypercalcémie', 'hypocalcémie'],
    variants: [
      { value: 'albumine', label: 'Selon l’Albuminémie (Payne / formule usuelle)' },
      { value: 'protides', label: 'Selon la Protidémie (Parfitt)' },
    ],
    fields: [
      { id: 'ca', label: 'Calcémie totale mesurée', type: 'number', unit: 'mmol/L', min: 0.5, max: 6, step: 0.01, defaultValue: 2.15 },
      { id: 'alb', label: 'Albuminémie (si variante Albumine)', type: 'number', unit: 'g/L', min: 5, max: 70, step: 0.5, defaultValue: 28 },
      { id: 'prot', label: 'Protidémie (si variante Protides)', type: 'number', unit: 'g/L', min: 20, max: 120, step: 0.5, defaultValue: 62 },
    ],
    formulaText: 'Formule Albumine : Ca_corr (mmol/L) = Ca_mesurée + 0,02 × (40 − Albuminémie g/L) | Formule Protides : Ca_corr = Ca_mesurée / (0,55 + Protides g/L / 160).',
    thresholdsText: 'Normale : 2,20 – 2,60 mmol/L (88 – 104 mg/L) | < 2,20 : Hypocalcémie vraie | > 2,60 : Hypercalcémie vraie (> 3,00 sévère).',
    referenceText: 'Payne RB et al. Interpretation of serum calcium in patients with abnormal serum proteins. BMJ. 1973;4:643-646.',
    calculate: (inputs, variant = 'albumine') => {
      const ca = parseNum(inputs.ca);
      if (ca === null || ca <= 0) return invalidResult('Renseigner une calcémie mesurée valide.');
      let caCorr = ca;
      if (variant === 'protides') {
        const prot = parseNum(inputs.prot);
        if (prot === null || prot <= 0) return invalidResult('Renseigner la protidémie.');
        caCorr = ca / (0.55 + prot / 160);
      } else {
        const alb = parseNum(inputs.alb);
        if (alb === null || alb <= 0) return invalidResult('Renseigner l’albuminémie.');
        caCorr = ca + 0.02 * (40 - alb);
      }
      const mgL = caCorr * 40.08;
      let riskLevel: RiskLevel = 'normal';
      let interp = 'Calcémie corrigée normale (2,20 – 2,60 mmol/L)';
      if (caCorr < 1.8) {
        riskLevel = 'high';
        interp = 'Hypocalcémie corrigée sévère (< 1,80 mmol/L)';
      } else if (caCorr < 2.2) {
        riskLevel = 'moderate';
        interp = 'Hypocalcémie corrigée vraie (< 2,20 mmol/L)';
      } else if (caCorr > 3.0) {
        riskLevel = 'high';
        interp = 'Hypercalcémie corrigée sévère (> 3,00 mmol/L — urgence métabolique)';
      } else if (caCorr > 2.6) {
        riskLevel = 'moderate';
        interp = 'Hypercalcémie corrigée vraie (> 2,60 mmol/L)';
      }
      return {
        valid: true,
        primaryValue: `${roundNum(caCorr, 2)} mmol/L`,
        unit: 'mmol/L',
        interpretation: interp,
        riskLevel,
        metrics: [
          { label: 'Équivalent mg/L', value: `${roundNum(mgL, 1)} mg/L` },
          { label: 'Ca mesurée', value: `${roundNum(ca, 2)} mmol/L` },
        ],
        clinicalSummaryLine: `Calcémie corrigée (${variant}) : ${roundNum(caCorr, 2)} mmol/L (${roundNum(mgL, 0)} mg/L) — ${interp}`,
      };
    },
  },
  {
    id: 'calcium_grio',
    title: 'Calcium — Apports et Besoins (Questionnaire GRIO simplifié)',
    shortTitle: 'Calcium (GRIO)',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Estimation des apports calciques alimentaires quotidiens (mg/j) et évaluation du déficit par rapport aux besoins.',
    keywords: ['calcium', 'grio', 'ostéoporose', 'apports calciques', 'nutrition', 'produits laitiers'],
    fields: [
      { id: 'lait_verres', label: 'Verres de lait (150 mL = 180 mg)', type: 'number', min: 0, max: 15, defaultValue: 1 },
      { id: 'yaourts', label: 'Yaourts / fromages blancs (1 pot = 150 mg)', type: 'number', min: 0, max: 15, defaultValue: 1 },
      { id: 'fromages', label: 'Portions de fromage pâte dure/molle (~200 mg)', type: 'number', min: 0, max: 15, defaultValue: 1 },
      { id: 'eau_calcique', label: 'Eau riche en calcium (ex. Courmayeur, Hépar, Contrex : verres 200 mL = 95 mg)', type: 'number', min: 0, max: 20, defaultValue: 2 },
      { id: 'base_non_lait', label: 'Apports alimentaires hors produits laitiers (forfait 250–300 mg/j)', type: 'number', unit: 'mg/j', min: 0, max: 1000, defaultValue: 280 },
      { id: 'besoin', label: 'Cible quotidienne selon profil', type: 'select', defaultValue: '1000', options: [{ value: '900', label: 'Adulte standard (900 mg/j)' }, { value: '1000', label: 'Grossesse / Allaitement / > 55 ans (1000 mg/j)' }, { value: '1200', label: 'Ostéoporose / > 65 ans / Ménopause (1200 mg/j)' }] },
    ],
    formulaText: 'Apport = Lait×180 + Yaourts×150 + Fromages×200 + Eau calcique×95 + Base alimentaire.',
    thresholdsText: 'Couverture satisfaisante ≥ 100 % des besoins (1000–1200 mg/j chez le sujet à risque d’ostéoporose).',
    referenceText: 'Fardellone P et al. GRIO (Groupe de Recherche et d’Information sur les Ostéoporoses). Questionnaire fréquentiel calcique.',
    calculate: (inputs) => {
      const lait = parseNum(inputs.lait_verres) ?? 0;
      const yaourt = parseNum(inputs.yaourts) ?? 0;
      const from = parseNum(inputs.fromages) ?? 0;
      const eau = parseNum(inputs.eau_calcique) ?? 0;
      const base = parseNum(inputs.base_non_lait) ?? 280;
      const cible = parseNum(inputs.besoin) ?? 1000;
      const total = Math.round(lait * 180 + yaourt * 150 + from * 200 + eau * 95 + base);
      const diff = cible - total;
      const riskLevel: RiskLevel = diff > 400 ? 'high' : diff > 100 ? 'moderate' : 'normal';
      const interp =
        diff <= 0
          ? `Apports calciques suffisants (cible ${cible} mg/j atteinte, excédent +${Math.abs(diff)} mg/j)`
          : `Déficit calcique estimé à ${diff} mg/j par rapport à l’objectif de ${cible} mg/j`;
      return {
        valid: true,
        primaryValue: `${total} mg/j`,
        unit: 'mg/j',
        interpretation: interp,
        riskLevel,
        metrics: [
          { label: 'Objectif quotidien', value: `${cible} mg/j` },
          { label: 'Déficit à supplémenter', value: diff > 0 ? `${diff} mg/j` : '0 mg/j' },
        ],
        clinicalSummaryLine: `Apports calciques estimés (GRIO) : ${total} mg/j (objectif ${cible} mg/j → ${diff > 0 ? `déficit ${diff} mg/j` : 'couvert'})`,
      };
    },
  },
  {
    id: 'calendrier_grossesse',
    title: 'Calendrier de grossesse (Terme SA, DDR / DDG)',
    shortTitle: 'Calendrier grossesse',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Calcul de l’âge gestationnel en SA + jours, de la date d’accouchement prévue (41 SA France / 40 SA OMS) et des dates clés des 3 échographies.',
    keywords: ['grossesse', 'calendrier', 'ddr', 'ddg', 'terme', 'sa', 'obstétrique', 'accouchement', 'échographie'],
    variants: [
      { value: 'ddr', label: 'À partir de la Date des Dernières Règles (DDR)' },
      { value: 'ddg', label: 'À partir de la Date de Début de Grossesse (DDG)' },
    ],
    fields: [
      { id: 'ref_date', label: 'Date de référence (DDR ou DDG selon variante)', type: 'date' },
      { id: 'eval_date', label: 'Date du jour / consultation (laisser vide = aujourd’hui)', type: 'date' },
      { id: 'cycle', label: 'Durée habituelle du cycle (si DDR)', type: 'number', unit: 'jours', min: 21, max: 45, defaultValue: 28 },
    ],
    formulaText: 'DDG = DDR + (Cycle − 14) jours (14 j pour un cycle de 28 j). Terme théorique France = DDG + 273 j (41 SA) ; OMS/Naegele = DDG + 266 j (40 SA).',
    thresholdsText: 'T1 (11–13 SA+6) | T2 (20–25 SA) | T3 (30–35 SA) | Prématurité < 37 SA | Terme : 37–41 SA+6.',
    referenceText: 'CNGOF / HAS. Suivi et orientation des femmes enceintes. Datation de la grossesse.',
    calculate: (inputs, variant = 'ddr') => {
      const refStr = String(inputs.ref_date || '').trim();
      if (!refStr) return invalidResult('Sélectionner la date de référence (DDR ou DDG).');
      const ref = new Date(`${refStr}T12:00:00`);
      if (Number.isNaN(ref.getTime())) return invalidResult('Date de référence invalide.');

      const evalStr = String(inputs.eval_date || '').trim();
      const evalDate = evalStr ? new Date(`${evalStr}T12:00:00`) : new Date();
      evalDate.setHours(12, 0, 0, 0);

      const cycle = parseNum(inputs.cycle) ?? 28;
      const ddg = variant === 'ddg' ? ref : addDays(ref, Math.round(cycle - 14));
      const ddrTheo = addDays(ddg, -14);

      const diffDays = Math.floor((evalDate.getTime() - ddrTheo.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays < 0 || diffDays > 320) {
        return invalidResult('La date calculée sort de la plage gestationnelle cohérente (0–45 SA).');
      }
      const sa = Math.floor(diffDays / 7);
      const jours = diffDays % 7;

      const dpaFrance = addDays(ddg, 273); // 41 SA
      const dpa40 = addDays(ddg, 266); // 40 SA
      const echo1Start = addDays(ddrTheo, 11 * 7);
      const echo1End = addDays(ddrTheo, 13 * 7 + 6);
      const echo2Start = addDays(ddrTheo, 22 * 7);
      const echo3Start = addDays(ddrTheo, 32 * 7);

      const riskLevel: RiskLevel = sa >= 41 ? 'moderate' : sa < 37 && sa >= 22 ? 'info' : 'normal';
      return {
        valid: true,
        primaryValue: `${sa} SA + ${jours} j`,
        interpretation: `DDG estimée : ${formatDateFr(ddg)} | DPA (41 SA France) : ${formatDateFr(dpaFrance)}`,
        riskLevel,
        metrics: [
          { label: 'Terme (41 SA France)', value: formatDateFr(dpaFrance) },
          { label: 'Terme (40 SA OMS)', value: formatDateFr(dpa40) },
          { label: 'Écho T1 (11–13 SA+6)', value: `${formatDateFr(echo1Start)} → ${formatDateFr(echo1End)}` },
        ],
        details: [
          `Écho T2 recommandée autour de 22 SA : dès le ${formatDateFr(echo2Start)}`,
          `Écho T3 recommandée autour de 32 SA : dès le ${formatDateFr(echo3Start)}`,
        ],
        clinicalSummaryLine: `Grossesse à ${sa} SA + ${jours} j (DDG ${formatDateFr(ddg)}, DPA 41 SA : ${formatDateFr(dpaFrance)})`,
      };
    },
  },
  {
    id: 'call_covid',
    title: 'Score CALL (Risque de progression COVID-19)',
    shortTitle: 'Score CALL',
    category: 'pneumo_sommeil',
    type: 'criteria',
    description: 'Prédiction du risque d’évolution vers une forme sévère de pneumonie COVID-19 (Ji et al. 2020).',
    keywords: ['call', 'covid', 'sars-cov-2', 'pneumonie', 'ldh', 'lymphocytes'],
    fields: [
      { id: 'comorb', label: 'C — Comorbidité (HTA, diabète, CV, pneumopathie, néoplasie…)', type: 'radio', defaultValue: '1', options: [{ value: '1', label: 'Absente (+1 pt)' }, { value: '4', label: 'Présente (+4 pts)' }] },
      { id: 'age', label: 'A — Âge (≤ 60 ans : +1 pt | > 60 ans : +3 pts)', type: 'number', unit: 'ans', min: 15, max: 110, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'lympho', label: 'L — Lymphocytes (> 1,0 G/L : +1 pt | ≤ 1,0 G/L : +3 pts)', type: 'number', unit: 'G/L', min: 0.05, max: 20, step: 0.05, defaultValue: 1.2 },
      { id: 'ldh', label: 'L — LDH (≤ 250 : +1 pt | 250–500 : +2 pts | > 500 : +3 pts)', type: 'number', unit: 'UI/L', min: 50, max: 5000, defaultValue: 220 },
    ],
    formulaText: 'Score = Comorbidités (1 ou 4) + Âge (1 ou 3) + Lymphocytes (1 ou 3) + LDH (1, 2 ou 3) ; total de 4 à 13.',
    thresholdsText: '4–6 (Classe A) : Risque faible (< 10 %) | 7–9 (Classe B) : Risque modéré (10–40 %) | 10–13 (Classe C) : Risque élevé (> 50 %).',
    referenceText: 'Ji D et al. Prediction for Progression Risk in Patients With COVID-19 Pneumonia: The CALL Score. Clin Infect Dis. 2020;71(6):1393-1399.',
    calculate: (inputs) => {
      const c = Number(inputs.comorb || 1);
      const age = parseNum(inputs.age) ?? 55;
      const lympho = parseNum(inputs.lympho) ?? 1.2;
      const ldh = parseNum(inputs.ldh) ?? 220;
      const a = age > 60 ? 3 : 1;
      const l1 = lympho <= 1.0 ? 3 : 1;
      const l2 = ldh > 500 ? 3 : ldh > 250 ? 2 : 1;
      const total = c + a + l1 + l2;
      let riskLevel: RiskLevel = 'low';
      let interp = 'Classe A (4–6 pts) — Risque faible de progression (< 10 %)';
      if (total >= 10) {
        riskLevel = 'high';
        interp = 'Classe C (10–13 pts) — Risque ÉLEVÉ de progression sévère (> 50 %)';
      } else if (total >= 7) {
        riskLevel = 'moderate';
        interp = 'Classe B (7–9 pts) — Risque MODÉRÉ de progression (10–40 %)';
      }
      return {
        valid: true,
        primaryValue: `${total} / 13`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score CALL : ${total}/13 (${interp})`,
      };
    },
  },
  {
    id: 'canadian_syncope',
    title: 'Canadian Syncope Risk Score (CSRS)',
    shortTitle: 'CSRS (Syncope)',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Stratification du risque d’événement grave à 30 jours après une syncope aux urgences (Thiruganasambandamoorthy 2016).',
    keywords: ['csrs', 'syncope', 'malaise', 'troponine', 'ecg', 'canada'],
    fields: [
      { id: 'vasovagal_predisp', label: 'Prédisposition aux syncopes vasovagales (−1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'atcd_cardio', label: 'Antécédent de cardiopathie (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'pas_extremes', label: 'PAS aux urgences < 90 ou > 180 mmHg (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'tropo', label: 'Élévation de la troponine (> 99e percentile) (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'axe_qrs', label: 'Axe QRS anormal (< −30° ou > +100°) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'qrs_130', label: 'Durée QRS > 130 ms (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'qtc_480', label: 'QTc > 480 ms (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'diag_urg', label: 'Diagnostic clinique aux urgences', type: 'select', defaultValue: '0', options: [{ value: '-2', label: 'Syncope vasovagale (−2 pts)' }, { value: '0', label: 'Indéterminée / autre (0 pt)' }, { value: '2', label: 'Syncope cardiaque (+2 pts)' }] },
    ],
    formulaText: 'Score algébrique de −3 à +11 points.',
    thresholdsText: '−3 à −2 : Très faible (< 1 %) | −1 à 0 : Faible (~1–2 %) | 1 à 3 : Modéré (~8 %) | 4 à 5 : Élevé (~20 %) | ≥ 6 : Très élevé (> 50 %).',
    referenceText: 'Thiruganasambandamoorthy V et al. Development of the Canadian Syncope Risk Score. CMAJ. 2016;188(12):E289-E298.',
    calculate: (inputs) => {
      let s = 0;
      if (isChecked(inputs.vasovagal_predisp)) s -= 1;
      if (isChecked(inputs.atcd_cardio)) s += 1;
      if (isChecked(inputs.pas_extremes)) s += 2;
      if (isChecked(inputs.tropo)) s += 2;
      if (isChecked(inputs.axe_qrs)) s += 1;
      if (isChecked(inputs.qrs_130)) s += 1;
      if (isChecked(inputs.qtc_480)) s += 2;
      s += Number(inputs.diag_urg || 0);
      let riskLevel: RiskLevel = 'low';
      let interp = 'Risque très faible (< 1 % d’événement grave à 30 j)';
      if (s >= 6) {
        riskLevel = 'high';
        interp = 'Risque TRÈS ÉLEVÉ (≥ 6) — Surveillance télémétrée / hospitalisation cardiologique';
      } else if (s >= 4) {
        riskLevel = 'high';
        interp = 'Risque ÉLEVÉ (4–5) — Bilan hospitalier et monitorage';
      } else if (s >= 1) {
        riskLevel = 'moderate';
        interp = 'Risque MODÉRÉ (1–3) — Décision au cas par cas, bilan ciblé';
      } else if (s >= -1) {
        riskLevel = 'low';
        interp = 'Risque FAIBLE (−1 à 0)';
      }
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Canadian Syncope Risk Score (CSRS) : ${s} pts (${interp})`,
      };
    },
  },
  {
    id: 'caprini_2005',
    title: 'Score de Caprini (version 2005 — Risque MTEV péri-opératoire)',
    shortTitle: 'Caprini 2005',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Évaluation du risque thromboembolique veineux (TVP/EP) chez le patient chirurgical.',
    keywords: ['caprini', 'mtev', 'tvp', 'chirurgie', 'prophylaxie', 'hbpm', 'thrombose'],
    fields: [
      { id: 'age_grp', label: 'Âge du patient', type: 'select', defaultValue: '0', options: [{ value: '0', label: '≤ 40 ans (0)' }, { value: '1', label: '41–60 ans (+1)' }, { value: '2', label: '61–74 ans (+2)' }, { value: '3', label: '≥ 75 ans (+3)' }] },
      { id: 'chir', label: 'Type d’intervention / alitement', type: 'select', defaultValue: '1', options: [{ value: '1', label: 'Chirurgie mineure (+1)' }, { value: '2', label: 'Chirurgie majeure > 45 min / cœlioscopie > 45 min / arthroscopie (+2)' }, { value: '5', label: 'Prothèse hanche/genou, fracture bassin/hanche/jambe (+5)' }] },
      { id: 'imc25', label: 'IMC > 25 kg/m² (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'varices', label: 'Varices ou œdème des membres inférieurs (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'immo_platre', label: 'Patient alité > 72 h ou plâtre immobilisant (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'cancer', label: 'Cancer actuel ou antécédent (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'ktc', label: 'Voie veineuse centrale (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'atcd_mtev', label: 'Antécédent personnel ou familial de TVP/EP (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'thrombophilie', label: 'Thrombophilie connue (Facteur V Leiden, SAPL, déficit…) (+3 pts)', type: 'checkbox', defaultValue: false },
      { id: 'avc_polytrauma', label: 'AVC < 1 mois, polytraumatisme ou lésion médullaire aiguë (+5 pts)', type: 'checkbox', defaultValue: false },
      { id: 'autre_1pt', label: 'Autre facteur +1 pt (BPCO, IC < 1 mois, sepsis < 1 mois, contraception/THS)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme des points de risque (0 à > 15).',
    thresholdsText: '0 : Très faible (< 0,5 %) | 1–2 : Faible (~1,5 %) | 3–4 : Modéré (~3 % — prophylaxie) | ≥ 5 : Élevé (~6 % — prophylaxie mécanique + HBPM).',
    referenceText: 'Caprini JA. Thrombosis risk assessment as a guide to quality patient care. Dis Mon. 2005;51(2-3):70-78.',
    calculate: (inputs) => {
      let s = Number(inputs.age_grp || 0) + Number(inputs.chir || 0);
      if (isChecked(inputs.imc25)) s += 1;
      if (isChecked(inputs.varices)) s += 1;
      if (isChecked(inputs.immo_platre)) s += 2;
      if (isChecked(inputs.cancer)) s += 2;
      if (isChecked(inputs.ktc)) s += 2;
      if (isChecked(inputs.atcd_mtev)) s += 3;
      if (isChecked(inputs.thrombophilie)) s += 3;
      if (isChecked(inputs.avc_polytrauma)) s += 5;
      if (isChecked(inputs.autre_1pt)) s += 1;

      let riskLevel: RiskLevel = 'low';
      let interp = 'Risque très faible (lever précoce)';
      if (s >= 5) {
        riskLevel = 'high';
        interp = 'Risque ÉLEVÉ (≥ 5) — Prophylaxie pharmacologique (HBPM/HNF) + bas de contention / CPI';
      } else if (s >= 3) {
        riskLevel = 'moderate';
        interp = 'Risque MODÉRÉ (3–4) — Prophylaxie anticoagulante ou mécanique recommandée';
      } else if (s >= 1) {
        riskLevel = 'low';
        interp = 'Risque FAIBLE (1–2) — Prophylaxie mécanique (bas de contention) + mobilisation précoce';
      }
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Caprini (2005) : ${s} pts (${interp})`,
      };
    },
  },
  {
    id: 'cash_melanome',
    title: 'Algorithme CASH (Aide au diagnostic dermatoscopique des mélanomes)',
    shortTitle: 'CASH (Mélanome)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Score dermatoscopique sur 4 critères : Color, Architecture, Symmetry, Homogeneity (Henning et al. 2007).',
    keywords: ['cash', 'mélanome', 'dermatoscopie', 'dermatologie', 'naevus', 'peau'],
    fields: [
      { id: 'c_colors', label: 'C — Couleurs présentes (1 pt par couleur : brun clair, brun foncé, noir, rouge, blanc, bleu ; 1 à 6)', type: 'number', min: 1, max: 6, defaultValue: 2 },
      { id: 'a_arch', label: 'A — Désorganisation architecturale', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucune (0 pt)' }, { value: '1', label: 'Modérée (+1 pt)' }, { value: '2', label: 'Marquée (+2 pts)' }] },
      { id: 's_sym', label: 'S — Symétrie (en 2 axes)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Symétrie selon 2 axes (0 pt)' }, { value: '1', label: 'Symétrie selon 1 seul axe (+1 pt)' }, { value: '2', label: 'Asymétrie complète (+2 pts)' }] },
      { id: 'h_homog', label: 'H — Homogénéité (structures présentes : réseau, points/globules, stries, voile bleu-blanc, pseudopodes, etc. ; 1 à 7)', type: 'number', min: 1, max: 7, defaultValue: 2 },
    ],
    formulaText: 'Score CASH = C (1–6) + A (0–2) + S (0–2) + H (1–7) ; total de 2 à 17.',
    thresholdsText: '< 8 : Lésion probablement bénigne | ≥ 8 : Suspicion de mélanome (Se ~98 %, exérèse-biopsie recommandée).',
    referenceText: 'Henning JS et al. The CASH (color, architecture, symmetry, and homogeneity) algorithm for dermoscopy. J Am Acad Dermatol. 2007;56(1):45-52.',
    calculate: (inputs) => {
      const c = parseNum(inputs.c_colors) ?? 1;
      const a = Number(inputs.a_arch || 0);
      const s = Number(inputs.s_sym || 0);
      const h = parseNum(inputs.h_homog) ?? 1;
      const total = c + a + s + h;
      const riskLevel: RiskLevel = total >= 8 ? 'high' : total >= 6 ? 'moderate' : 'low';
      const interp =
        total >= 8
          ? 'Score ≥ 8 — Suspicion forte de MÉLANOME (exérèse chirurgicale anatomopathologique indiquée)'
          : 'Score < 8 — En faveur d’une lésion bénigne (surveillance clinique selon contexte)';
      return {
        valid: true,
        primaryValue: `${total} / 17`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Algorithme CASH : ${total}/17 (${total >= 8 ? 'suspect de mélanome' : 'non suspect'})`,
      };
    },
  },
  {
    id: 'cauchoix_duparc',
    title: 'Classification de Cauchoix et Duparc (Fractures ouvertes)',
    shortTitle: 'Cauchoix-Duparc',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Classification française de l’ouverture cutanée dans les fractures ouvertes (Type I, II, III).',
    keywords: ['cauchoix', 'duparc', 'fracture ouverte', 'orthopédie', 'traumatologie', 'peau'],
    fields: [
      {
        id: 'type',
        label: 'Aspect de la plaie et délabrement cutané',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Type I — Plaie ponctiforme ou linéaire, sans décollement ni contusion, suture sans tension possible' },
          { value: '2', label: 'Type II — Plaie à berges contuses ou décollement cutané, risque de nécrose secondaire, suture sous tension' },
          { value: '3', label: 'Type III — Perte de substance cutanée non suturable en regard du foyer fracturaire (couverture par lambeau)' },
        ],
      },
    ],
    formulaText: 'Classification descriptive anatomoclinique en 3 stades de gravité croissante.',
    thresholdsText: 'Type I : pronostic favorable | Type II : risque infectieux et nécrose cutanée | Type III : haut risque infectieux et couverture complexe.',
    referenceText: 'Cauchoix J, Duparc J, Boulez P. Traitement des fractures ouvertes de jambe. Mem Acad Chir. 1957;83:811-822.',
    calculate: (inputs) => {
      const t = String(inputs.type || '1');
      const map: Record<string, { val: string; interp: string; risk: RiskLevel }> = {
        '1': { val: 'Type I', interp: 'Ouverture ponctiforme/linéaire simple sans décollement, suturable sans tension', risk: 'low' },
        '2': { val: 'Type II', interp: 'Plaie à berges contuses/décollées avec risque de nécrose secondaire', risk: 'moderate' },
        '3': { val: 'Type III', interp: 'Perte de substance cutanée mettant à nu le foyer osseux (non suturable)', risk: 'high' },
      };
      const cur = map[t] || map['1'];
      return {
        valid: true,
        primaryValue: cur.val,
        interpretation: cur.interp,
        riskLevel: cur.risk,
        clinicalSummaryLine: `Fracture ouverte Cauchoix-Duparc : ${cur.val} (${cur.interp})`,
      };
    },
  },
  {
    id: 'ccmu',
    title: 'Classification CCMU (Classification Clinique des Malades aux Urgences)',
    shortTitle: 'CCMU',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Échelle standardisée de gravité clinique et pronostique à l’issue du passage aux urgences (7 classes).',
    keywords: ['ccmu', 'urgences', 'sfmu', 'gravité', 'triage', 'codage'],
    fields: [
      {
        id: 'classe',
        label: 'Niveau CCMU',
        type: 'radio',
        defaultValue: '2',
        options: [
          { value: '1', label: 'CCMU 1 — État lésionnel stable, aucun acte diagnostique ou thérapeutique requis' },
          { value: 'P', label: 'CCMU P — Problème psychiatrique ou psychologique dominant isolé ou associé' },
          { value: '2', label: 'CCMU 2 — État lésionnel stable, décision d’acte diagnostique ou thérapeutique' },
          { value: '3', label: 'CCMU 3 — État susceptible de s’aggraver aux urgences sans mise en jeu du pronostic vital' },
          { value: '4', label: 'CCMU 4 — Pronostic vital engagé sans manœuvre de réanimation immédiate' },
          { value: '5', label: 'CCMU 5 — Pronostic vital engagé nécessitant manœuvres de réanimation immédiate' },
          { value: 'D', label: 'CCMU D — Patient décédé à l’arrivée aux urgences sans réanimation possible' },
        ],
      },
    ],
    formulaText: 'Cotée par le médecin urgentiste selon l’état clinique et les actes effectués.',
    thresholdsText: 'CCMU 1–2 : faible gravité | CCMU 3 : risque d’aggravation | CCMU 4–5 : urgence vitale.',
    referenceText: 'SFMU — Classification Clinique des Malades aux Urgences (CCMU), circulaire DHOS.',
    calculate: (inputs) => {
      const c = String(inputs.classe || '2');
      const labels: Record<string, { t: string; r: RiskLevel }> = {
        '1': { t: 'Stable, sans acte diagnostique ni thérapeutique', r: 'low' },
        'P': { t: 'Problème psychiatrique prédominant', r: 'info' },
        '2': { t: 'Stable, avec décision d’acte diagnostique/thérapeutique', r: 'low' },
        '3': { t: 'Susceptible d’aggravation sans pronostic vital engagé', r: 'moderate' },
        '4': { t: 'Pronostic vital engagé sans réanimation immédiate', r: 'high' },
        '5': { t: 'Pronostic vital engagé avec réanimation immédiate', r: 'high' },
        'D': { t: 'Décédé à l’arrivée', r: 'high' },
      };
      const item = labels[c] || labels['2'];
      return {
        valid: true,
        primaryValue: `CCMU ${c}`,
        interpretation: item.t,
        riskLevel: item.r,
        clinicalSummaryLine: `Classification CCMU : CCMU ${c} (${item.t})`,
      };
    },
  },
  {
    id: 'centor_modifie',
    title: 'Score de Centor modifié (McIsaac — Angine aiguë)',
    shortTitle: 'Centor modifié',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Probabilité d’angine à Streptocoque bêta-hémolytique du groupe A (SGA) chez l’enfant et l’adulte.',
    keywords: ['centor', 'angine', 'streptocoque', 'tdr', 'trod', 'gorge', 'amygdale'],
    fields: [
      { id: 'fievre', label: 'Fièvre > 38 °C (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'absence_toux', label: 'Absence de toux (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'adp', label: 'Adénopathies cervicales antérieures douloureuses (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'amygdale', label: 'Exsudat ou hypertrophie amygdalienne (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Âge (3–14 ans : +1 | 15–44 ans : 0 | ≥ 45 ans : −1)', type: 'select', defaultValue: '0', options: [{ value: '1', label: '3 à 14 ans (+1 pt)' }, { value: '0', label: '15 à 44 ans (0 pt)' }, { value: '-1', label: '≥ 45 ans (−1 pt)' }] },
    ],
    formulaText: 'Score de −1 à +5 (McIsaac).',
    thresholdsText: '≤ 1 : Risque très faible (< 10 %, pas de TDR ni ATB) | 2–3 : TDR angine recommandé | ≥ 4 : TDR ou antibiothérapie selon âge/contexte.',
    referenceText: 'Centor RM et al. Med Decis Making. 1981; McIsaac WJ et al. CMAJ. 1998.',
    calculate: (inputs) => {
      const s =
        (isChecked(inputs.fievre) ? 1 : 0) +
        (isChecked(inputs.absence_toux) ? 1 : 0) +
        (isChecked(inputs.adp) ? 1 : 0) +
        (isChecked(inputs.amygdale) ? 1 : 0) +
        Number(inputs.age || 0);
      const riskLevel: RiskLevel = s >= 4 ? 'high' : s >= 2 ? 'moderate' : 'low';
      const interp =
        s >= 4
          ? 'Score ≥ 4 — Probabilité SGA ~50 % : réaliser TDR (ou antibiothérapie amoxicilline si positif)'
          : s >= 2
          ? 'Score 2–3 — Probabilité intermédiaire : TROD/TDR angine indiqué avant toute antibiothérapie'
          : 'Score ≤ 1 — Angine virale probable : ni TDR ni antibiotique';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Centor modifié : ${s} pts (${interp})`,
      };
    },
  },
  {
    id: 'cha2ds2_va',
    title: 'Score CHA2DS2-VA (ESC 2024 — Risque embolique FA sans critère sexe)',
    shortTitle: 'CHA2DS2-VA',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Version actualisée ESC 2024 du score thromboembolique dans la fibrillation atriale (score 0–8 sans pondération du sexe féminin).',
    keywords: ['cha2ds2-va', 'fa', 'acfa', 'fibrillation atriale', 'esc 2024', 'avc', 'anticoagulant'],
    fields: [
      { id: 'c_ic', label: 'C — Insuffisance cardiaque / dysfonction VG (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'h_hta', label: 'H — Hypertension artérielle (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'A — Âge (65–74 ans : +1 pt | ≥ 75 ans : +2 pts)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 68, patientPrefillKey: 'age' },
      { id: 'd_diabete', label: 'D — Diabète sucré (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 's2_avc', label: 'S2 — Antécédent d’AVC / AIT / embolie systémique (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'v_vasc', label: 'V — Maladie vasculaire (IDM, AOMI, plaque aortique) (+1 pt)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'C(1) + H(1) + A2(2 si ≥75) + D(1) + S2(2) + V(1) + A(1 si 65–74), maximum 8 points.',
    thresholdsText: '0 : Risque faible (pas d’anticoagulation) | 1 : À envisager (Classe IIa) | ≥ 2 : Anticoagulation orale recommandée (Classe I, AOD en 1re intention).',
    referenceText: 'Van Gelder IC et al. 2024 ESC Guidelines for the management of atrial fibrillation. Eur Heart J. 2024.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      let s = 0;
      if (isChecked(inputs.c_ic)) s += 1;
      if (isChecked(inputs.h_hta)) s += 1;
      if (age >= 75) s += 2;
      else if (age >= 65) s += 1;
      if (isChecked(inputs.d_diabete)) s += 1;
      if (isChecked(inputs.s2_avc)) s += 2;
      if (isChecked(inputs.v_vasc)) s += 1;
      const riskLevel: RiskLevel = s >= 2 ? 'high' : s === 1 ? 'moderate' : 'low';
      const interp =
        s >= 2
          ? 'Score ≥ 2 — Anticoagulation orale recommandée (Classe I ESC 2024)'
          : s === 1
          ? 'Score 1 — Anticoagulation orale à envisager (Classe IIa ESC 2024)'
          : 'Score 0 — Risque thromboembolique faible, pas d’anticoagulation au long cours';
      return {
        valid: true,
        primaryValue: `${s} / 8`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score CHA2DS2-VA (ESC 2024) : ${s}/8 (${interp})`,
      };
    },
  },
  {
    id: 'cha2ds2_vasc',
    title: 'Score CHA2DS2-VASc (Risque d’AVC dans la Fibrillation Atriale)',
    shortTitle: 'CHA2DS2-VASc',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Évaluation classique du risque thromboembolique artériel dans la fibrillation atriale non valvulaire (0–9).',
    keywords: ['cha2ds2-vasc', 'fa', 'acfa', 'avc', 'aod', 'avk'],
    fields: [
      { id: 'c_ic', label: 'C — Insuffisance cardiaque / FEVG ≤ 40 % (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'h_hta', label: 'H — Hypertension artérielle (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'A — Âge (65–74 ans : +1 pt | ≥ 75 ans : +2 pts)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 68, patientPrefillKey: 'age' },
      { id: 'd_diabete', label: 'D — Diabète sucré (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 's2_avc', label: 'S2 — Antécédent d’AVC / AIT / embolie systémique (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'v_vasc', label: 'V — Atteinte vasculaire (coronaropathie, AOMI, plaque aortique) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'sexe', label: 'Sc — Sexe féminin (+1 pt)', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (0 pt)' }, { value: 'F', label: 'Femme (+1 pt)' }], patientPrefillKey: 'sexe' },
    ],
    formulaText: 'Score de 0 à 9 points.',
    thresholdsText: 'Homme 0 / Femme 1 : risque faible | Homme 1 / Femme 2 : anticoagulation à discuter | Homme ≥ 2 / Femme ≥ 3 : anticoagulation orale formelle.',
    referenceText: 'Lip GYH et al. Refining clinical risk stratification for predicting stroke and thromboembolism in atrial fibrillation. Chest. 2010.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      const isF = inputs.sexe === 'F';
      let s = isF ? 1 : 0;
      if (isChecked(inputs.c_ic)) s += 1;
      if (isChecked(inputs.h_hta)) s += 1;
      if (age >= 75) s += 2;
      else if (age >= 65) s += 1;
      if (isChecked(inputs.d_diabete)) s += 1;
      if (isChecked(inputs.s2_avc)) s += 2;
      if (isChecked(inputs.v_vasc)) s += 1;

      const high = (!isF && s >= 2) || (isF && s >= 3);
      const mod = (!isF && s === 1) || (isF && s === 2);
      const riskLevel: RiskLevel = high ? 'high' : mod ? 'moderate' : 'low';
      const interp = high
        ? `Risque élevé (${s}/9) — Anticoagulation orale recommandée`
        : mod
        ? `Risque intermédiaire (${s}/9) — Anticoagulation orale à envisager`
        : `Risque faible (${s}/9) — Pas d’anticoagulation indiquée`;
      return {
        valid: true,
        primaryValue: `${s} / 9`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score CHA2DS2-VASc : ${s}/9 (${interp})`,
      };
    },
  },
  {
    id: 'chads2',
    title: 'Score CHADS2 (Fibrillation Atriale — version historique)',
    shortTitle: 'CHADS2',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Score historique à 5 critères (0–6) pour le risque d’AVC en cas de fibrillation atriale.',
    keywords: ['chads2', 'fa', 'avc', 'fibrillation atriale'],
    fields: [
      { id: 'c', label: 'C — Insuffisance cardiaque congestive (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'h', label: 'H — Hypertension artérielle (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'a', label: 'A — Âge ≥ 75 ans (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'd', label: 'D — Diabète (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 's2', label: 'S2 — Antécédent d’AVC ou d’AIT (+2 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme des points de 0 à 6.',
    thresholdsText: '0 : Faible (~1,9 %/an) | 1 : Modéré (~2,8 %/an) | ≥ 2 : Élevé (≥ 4 %/an — anticoagulation).',
    referenceText: 'Gage BF et al. Validation of clinical classification schemes for predicting stroke. JAMA. 2001.',
    calculate: (inputs) => {
      const s =
        (isChecked(inputs.c) ? 1 : 0) +
        (isChecked(inputs.h) ? 1 : 0) +
        (isChecked(inputs.a) ? 1 : 0) +
        (isChecked(inputs.d) ? 1 : 0) +
        (isChecked(inputs.s2) ? 2 : 0);
      const riskLevel: RiskLevel = s >= 2 ? 'high' : s === 1 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 6`,
        interpretation: s >= 2 ? 'Risque élevé — Anticoagulation recommandée (utiliser CHA2DS2-VA / VASc en priorité)' : s === 1 ? 'Risque modéré' : 'Risque faible',
        riskLevel,
        clinicalSummaryLine: `Score CHADS2 : ${s}/6`,
      };
    },
  },
  {
    id: 'charlson',
    title: 'Index de comorbidités de Charlson (CCI)',
    shortTitle: 'Charlson (CCI)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Indice pondéré de comorbidités estimant la survie à 10 ans (Charlson 1987).',
    keywords: ['charlson', 'comorbidité', 'survie', 'gériatrie', 'mortalité'],
    fields: [
      { id: 'age', label: 'Âge (+1 pt par décennie au-delà de 40 ans : 50–59 = +1, 60–69 = +2, 70–79 = +3, ≥80 = +4)', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 65, patientPrefillKey: 'age' },
      { id: 'idm', label: 'Infarctus du myocarde (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'ic', label: 'Insuffisance cardiaque congestive (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'aomi', label: 'Artériopathie périphérique (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'avc', label: 'AVC / AIT sans séquelle (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'demence', label: 'Démence (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'bpco', label: 'Bronchopneumopathie chronique (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'connectivite', label: 'Connectivite / maladie rhumatismale (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'ulcere', label: 'Ulcère gastroduodénal (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'hepatopathie', label: 'Hépatopathie chronique', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucune (0)' }, { value: '1', label: 'Légère sans HTAP (+1 pt)' }, { value: '3', label: 'Modérée à sévère (+3 pts)' }] },
      { id: 'diabete', label: 'Diabète', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucun (0)' }, { value: '1', label: 'Non compliqué (+1 pt)' }, { value: '2', label: 'Avec atteinte d’organe cible (+2 pts)' }] },
      { id: 'hemiplegie', label: 'Hémiplégie (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'irc', label: 'Insuffisance rénale modérée à sévère (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'cancer', label: 'Néoplasie / Hémopathie', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucune (0)' }, { value: '2', label: 'Tumeur solide localisée / leucémie / lymphome (+2 pts)' }, { value: '6', label: 'Tumeur solide métastatique (+6 pts)' }] },
      { id: 'sida', label: 'SIDA avéré (+6 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score = Σ poids des comorbidités + points d’âge. Survie estimée à 10 ans = 0,983^(e^(0,9×Score)).',
    thresholdsText: '0 : Survie 10 ans ≈ 98 % | 1–2 : 90–96 % | 3–4 : 53–77 % | ≥ 5 : ≤ 21 %.',
    referenceText: 'Charlson ME et al. A new method of classifying prognostic comorbidity in longitudinal studies. J Chronic Dis. 1987.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 65;
      const agePts = age >= 80 ? 4 : age >= 70 ? 3 : age >= 60 ? 2 : age >= 50 ? 1 : 0;
      let s = agePts;
      ['idm', 'ic', 'aomi', 'avc', 'demence', 'bpco', 'connectivite', 'ulcere'].forEach((k) => {
        if (isChecked(inputs[k])) s += 1;
      });
      if (isChecked(inputs.hemiplegie)) s += 2;
      if (isChecked(inputs.irc)) s += 2;
      if (isChecked(inputs.sida)) s += 6;
      s += Number(inputs.hepatopathie || 0) + Number(inputs.diabete || 0) + Number(inputs.cancer || 0);
      const surv10 = Math.pow(0.983, Math.exp(Math.min(s, 10) * 0.9)) * 100;
      const riskLevel: RiskLevel = s >= 5 ? 'high' : s >= 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: `Survie estimée à 10 ans ≈ ${roundNum(surv10, 0)} % (dont ${agePts} pts liés à l’âge)`,
        riskLevel,
        clinicalSummaryLine: `Index de Charlson : ${s} pts (survie estimée 10 ans ≈ ${roundNum(surv10, 0)} %)`,
      };
    },
  },
  {
    id: 'cheville_bras_ips',
    title: 'Index de Pression Systolique (IPS / Index Cheville-Bras)',
    shortTitle: 'IPS (Cheville-Bras)',
    category: 'cardio_vasculaire',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Dépistage et gradation de l’artériopathie oblitérante des membres inférieurs (AOMI) par Doppler.',
    keywords: ['ips', 'index pression systolique', 'aomi', 'doppler', 'cheville', 'bras', 'artérite'],
    fields: [
      { id: 'pas_bras', label: 'PAS humérale maximale (bras droit ou gauche)', type: 'number', unit: 'mmHg', min: 40, max: 280, defaultValue: 130, patientPrefillKey: 'pas' },
      { id: 'pas_cheville', label: 'PAS maximale à la cheville (pédieuse ou tibiale postérieure)', type: 'number', unit: 'mmHg', min: 20, max: 320, defaultValue: 120 },
    ],
    formulaText: 'IPS = PAS cheville / PAS humérale la plus élevée.',
    thresholdsText: '> 1,30 : Médiacalcose (artères incompressibles) | 0,90–1,30 : Normal | 0,75–0,89 : AOMI modérée | 0,40–0,74 : AOMI significative | < 0,40 : Ischémie critique.',
    referenceText: 'HAS / ESC Guidelines on Peripheral Arterial Diseases.',
    calculate: (inputs) => {
      const bras = parseNum(inputs.pas_bras);
      const chev = parseNum(inputs.pas_cheville);
      if (!bras || !chev || bras <= 0) return invalidResult('Renseigner les pressions systoliques humérale et cheville.');
      const ips = chev / bras;
      let riskLevel: RiskLevel = 'normal';
      let interp = 'IPS normal (0,90 – 1,30) — Pas d’argument pour une AOMI';
      if (ips > 1.3) {
        riskLevel = 'moderate';
        interp = 'IPS > 1,30 — Artères incompressibles / médiacalcose (mesurer pression gros orteil)';
      } else if (ips < 0.4) {
        riskLevel = 'high';
        interp = 'IPS < 0,40 — AOMI sévère / ischémie critique chronique';
      } else if (ips < 0.75) {
        riskLevel = 'high';
        interp = 'IPS 0,40 – 0,74 — AOMI moyennement sévère, avis vasculaire indiqué';
      } else if (ips < 0.9) {
        riskLevel = 'moderate';
        interp = 'IPS 0,75 – 0,89 — AOMI bien compensée / débutante';
      }
      return {
        valid: true,
        primaryValue: roundNum(ips, 2),
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `IPS (Cheville/Bras) : ${roundNum(ips, 2)} (${interp})`,
      };
    },
  },
  {
    id: 'child_pugh',
    title: 'Score de Child-Pugh (Gravité de la cirrhose)',
    shortTitle: 'Child-Pugh',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Classification pronostique de la cirrhose hépatique en stades A, B et C (5 à 15 points).',
    keywords: ['child', 'pugh', 'cirrhose', 'foie', 'ascite', 'tp', 'bilirubine', 'encéphalopathie'],
    fields: [
      { id: 'enceph', label: 'Encéphalopathie hépatique', type: 'select', defaultValue: '1', options: [{ value: '1', label: 'Absente (+1 pt)' }, { value: '2', label: 'Grade I–II : astérixis, confusion modérée (+2 pts)' }, { value: '3', label: 'Grade III–IV : stupeur ou coma (+3 pts)' }] },
      { id: 'ascite', label: 'Ascite', type: 'select', defaultValue: '1', options: [{ value: '1', label: 'Absente (+1 pt)' }, { value: '2', label: 'Minime / contrôlée par diurétiques (+2 pts)' }, { value: '3', label: 'Tendue / réfractaire (+3 pts)' }] },
      { id: 'bili', label: 'Bilirubine totale (< 35 : +1 | 35–50 : +2 | > 50 : +3)', type: 'number', unit: 'µmol/L', min: 1, max: 1000, defaultValue: 18 },
      { id: 'alb', label: 'Albuminémie (> 35 : +1 | 28–35 : +2 | < 28 : +3)', type: 'number', unit: 'g/L', min: 10, max: 60, defaultValue: 38 },
      { id: 'tp', label: 'TP (> 50 % : +1 | 40–50 % : +2 | < 40 % : +3)', type: 'number', unit: '%', min: 5, max: 120, defaultValue: 80 },
    ],
    formulaText: 'Somme des 5 paramètres (5 à 15 points). INR équivalents : < 1,7 (+1), 1,7–2,3 (+2), > 2,3 (+3).',
    thresholdsText: '5–6 : Classe A (survie 1 an 100 %) | 7–9 : Classe B (survie 1 an ~80 %) | 10–15 : Classe C (survie 1 an ~45 %).',
    referenceText: 'Pugh RN et al. Transection of the oesophagus for bleeding oesophageal varices. Br J Surg. 1973;60(8):646-649.',
    calculate: (inputs) => {
      const bili = parseNum(inputs.bili) ?? 18;
      const alb = parseNum(inputs.alb) ?? 38;
      const tp = parseNum(inputs.tp) ?? 80;
      const pBili = bili > 50 ? 3 : bili >= 35 ? 2 : 1;
      const pAlb = alb < 28 ? 3 : alb <= 35 ? 2 : 1;
      const pTp = tp < 40 ? 3 : tp <= 50 ? 2 : 1;
      const total = Number(inputs.enceph || 1) + Number(inputs.ascite || 1) + pBili + pAlb + pTp;
      const classe = total <= 6 ? 'A' : total <= 9 ? 'B' : 'C';
      const riskLevel: RiskLevel = classe === 'C' ? 'high' : classe === 'B' ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `Child ${classe} (${total}/15)`,
        interpretation: `Cirrhose Child-Pugh ${classe} (${total} pts)`,
        riskLevel,
        clinicalSummaryLine: `Score de Child-Pugh : ${classe} (${total}/15)`,
      };
    },
  },
  {
    id: 'chumlea',
    title: 'Équation de Chumlea (Estimation taille chez le sujet âgé / alité)',
    shortTitle: 'Chumlea',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation de la taille à partir de la hauteur talon-genou (HG) en cm lorsque la toise debout est impossible.',
    keywords: ['chumlea', 'taille', 'talon-genou', 'gériatrie', 'dénutrition', 'imc'],
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 78, patientPrefillKey: 'age' },
      { id: 'hg', label: 'Distance talon-genou (jambe fléchie à 90°)', type: 'number', unit: 'cm', min: 25, max: 75, step: 0.5, defaultValue: 50 },
    ],
    formulaText: 'Homme : 64,19 − 0,04×Âge + 2,02×HG | Femme : 84,88 − 0,24×Âge + 1,83×HG.',
    thresholdsText: 'Permet le calcul fiable de l’IMC et du MNA chez le patient âgé alité ou cyphotique.',
    referenceText: 'Chumlea WC et al. Prediction of stature from knee height for black and white adults and children. J Am Diet Assoc. 1994.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const hg = parseNum(inputs.hg);
      if (age === null || hg === null || hg <= 0) return invalidResult('Renseigner âge et hauteur talon-genou.');
      const taille = inputs.sexe === 'F' ? 84.88 - 0.24 * age + 1.83 * hg : 64.19 - 0.04 * age + 2.02 * hg;
      return {
        valid: true,
        primaryValue: `${roundNum(taille, 1)} cm`,
        unit: 'cm',
        interpretation: `Taille estimée par Chumlea : ${roundNum(taille / 100, 2)} m`,
        riskLevel: 'info',
        clinicalSummaryLine: `Taille estimée (Chumlea) : ${roundNum(taille, 1)} cm`,
      };
    },
  },
  {
    id: 'cirs',
    title: 'Score CIRS (Cumulative Illness Rating Scale — Gériatrie)',
    shortTitle: 'CIRS',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Évaluation globale de la charge de morbidité sur 14 systèmes d’organes (cotation de 0 à 4 par système).',
    keywords: ['cirs', 'cirs-g', 'gériatrie', 'comorbidités', 'oncogériatrie'],
    fields: [
      { id: 'cardio', label: '1. Cœur (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'vasc', label: '2. Vasculaire (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'hemato', label: '3. Hématopoïèse (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'resp', label: '4. Respiratoire (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'orl', label: '5. ORL / Ophtalmo (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'dig_sup', label: '6. Digestif haut (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'dig_inf', label: '7. Digestif bas (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'foie', label: '8. Foie / Pancréas / Voies biliaires (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'rein', label: '9. Rénal (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'uro_gen', label: '10. Génito-urinaire (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'musc', label: '11. Ostéo-articulaire / Téguments (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'neuro', label: '12. Neurologique (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'endoc', label: '13. Endocrinien / Métabolique (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'psy', label: '14. Psychiatrique (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
    ],
    formulaText: 'Total CIRS = somme des 14 items (0 à 56). Indice de sévérité = Total / nb systèmes > 0.',
    thresholdsText: 'Total > 10 ou présence d’au moins 1 item coté 3–4 : fragilité poly-pathologique significative.',
    referenceText: 'Miller MD et al. Rating chronic medical illness burden in geropsychiatric practice and research (CIRS-G). Psychiatry Res. 1992.',
    calculate: (inputs) => {
      const keys = ['cardio', 'vasc', 'hemato', 'resp', 'orl', 'dig_sup', 'dig_inf', 'foie', 'rein', 'uro_gen', 'musc', 'neuro', 'endoc', 'psy'];
      let total = 0;
      let atteints = 0;
      let sev34 = 0;
      keys.forEach((k) => {
        const v = Math.min(4, Math.max(0, Math.round(parseNum(inputs[k]) ?? 0)));
        total += v;
        if (v > 0) atteints++;
        if (v >= 3) sev34++;
      });
      const idx = atteints > 0 ? total / atteints : 0;
      const riskLevel: RiskLevel = sev34 > 0 || total >= 15 ? 'high' : total >= 7 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${total} / 56`,
        interpretation: `${atteints} système(s) atteint(s) | ${sev34} item(s) grade ≥ 3 | Indice de sévérité : ${roundNum(idx, 2)}`,
        riskLevel,
        clinicalSummaryLine: `Score CIRS-G : ${total}/56 (${atteints} systèmes atteints, ${sev34} grade ≥ 3)`,
      };
    },
  },
  {
    id: 'ciwa_ar',
    title: 'Score CIWA-Ar (Sévérité du sevrage alcoolique)',
    shortTitle: 'CIWA-Ar',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Échelle de quantification et de titration des benzodiazépines dans le syndrome de sevrage éthylique (0 à 67).',
    keywords: ['ciwa', 'ciwa-ar', 'sevrage', 'alcool', 'delirium tremens', 'benzodiazépines'],
    fields: [
      { id: 'nausees', label: 'Nausées / Vomissements (0–7)', type: 'number', min: 0, max: 7, defaultValue: 0 },
      { id: 'tremblements', label: 'Tremblements (0–7)', type: 'number', min: 0, max: 7, defaultValue: 1 },
      { id: 'sueurs', label: 'Sueurs profuses (0–7)', type: 'number', min: 0, max: 7, defaultValue: 0 },
      { id: 'anxiete', label: 'Anxiété (0–7)', type: 'number', min: 0, max: 7, defaultValue: 1 },
      { id: 'agitation', label: 'Agitation (0–7)', type: 'number', min: 0, max: 7, defaultValue: 0 },
      { id: 'hallu_tact', label: 'Troubles tactiles (0–7)', type: 'number', min: 0, max: 7, defaultValue: 0 },
      { id: 'hallu_aud', label: 'Troubles auditifs (0–7)', type: 'number', min: 0, max: 7, defaultValue: 0 },
      { id: 'hallu_vis', label: 'Troubles visuels (0–7)', type: 'number', min: 0, max: 7, defaultValue: 0 },
      { id: 'cephalees', label: 'Céphalées / sensation de tête pleine (0–7)', type: 'number', min: 0, max: 7, defaultValue: 0 },
      { id: 'desorientation', label: 'Désorientation / Obnubilation (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
    ],
    formulaText: 'Somme des 10 items (9 items 0–7 + 1 item 0–4) = 0 à 67.',
    thresholdsText: '< 8–10 : Sevrage léger (surveillance, hydratation, B1) | 10–18 : Modéré (benzodiazépines) | ≥ 19 : Sévère / risque de Delirium Tremens.',
    referenceText: 'Sullivan JT et al. Assessment of alcohol withdrawal: the revised CIWA-Ar scale. Br J Addict. 1989;84(11):1353-1357.',
    calculate: (inputs) => {
      const keys7 = ['nausees', 'tremblements', 'sueurs', 'anxiete', 'agitation', 'hallu_tact', 'hallu_aud', 'hallu_vis', 'cephalees'];
      let s = 0;
      keys7.forEach((k) => {
        s += Math.min(7, Math.max(0, Math.round(parseNum(inputs[k]) ?? 0)));
      });
      s += Math.min(4, Math.max(0, Math.round(parseNum(inputs.desorientation) ?? 0)));
      const riskLevel: RiskLevel = s >= 19 ? 'high' : s >= 10 ? 'moderate' : 'low';
      const interp =
        s >= 19
          ? 'Sevrage SÉVÈRE (≥ 19) — Risque majeur de Delirium Tremens / crise convulsive, protocole BZD IV/PO rapproché'
          : s >= 10
          ? 'Sevrage MODÉRÉ (10–18) — Traitement par benzodiazépines + vitaminothérapie B1'
          : 'Sevrage léger (< 10) — Surveillance, hydratation et vitamine B1';
      return {
        valid: true,
        primaryValue: `${s} / 67`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score CIWA-Ar : ${s}/67 (${interp})`,
      };
    },
  },
  {
    id: 'ckd_epi_2009',
    title: 'Débit de Filtration Glomérulaire — CKD-EPI 2009',
    shortTitle: 'CKD-EPI 2009',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation du DFG selon l’équation CKD-EPI 2009 (Levey et al.) avec unité µmol/L ou mg/dL.',
    keywords: ['ckd-epi', 'dfg', 'clairance', 'créatinine', 'rein', 'irc'],
    fields: [
      { id: 'creat', label: 'Créatininémie (µmol/L)', type: 'number', unit: 'µmol/L', min: 15, max: 2000, defaultValue: 85 },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'afro', label: 'Origine africaine / afro-américaine (×1,159 historique)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'DFG = 141 × min(Scr/κ, 1)^α × max(Scr/κ, 1)^(−1,209) × 0,993^Âge × (1,018 si F) × (1,159 si facteur ethnique).',
    thresholdsText: '≥ 90 : Normal (G1) | 60–89 : G2 | 45–59 : G3a | 30–44 : G3b | 15–29 : G4 | < 15 : G5 (IRC terminale).',
    referenceText: 'Levey AS et al. A new equation to estimate glomerular filtration rate. Ann Intern Med. 2009;150(9):604-612.',
    calculate: (inputs) => {
      const creatUmol = parseNum(inputs.creat);
      const age = parseNum(inputs.age);
      if (!creatUmol || !age || creatUmol <= 0 || age < 18) return invalidResult('Renseigner créatinine (µmol/L) et âge ≥ 18 ans.');
      const scr = creatUmol / 88.4; // mg/dL
      const isF = inputs.sexe === 'F';
      const kappa = isF ? 0.7 : 0.9;
      const alpha = isF ? -0.329 : -0.411;
      const ratio = scr / kappa;
      let dfg = 141 * Math.pow(Math.min(ratio, 1), alpha) * Math.pow(Math.max(ratio, 1), -1.209) * Math.pow(0.993, age);
      if (isF) dfg *= 1.018;
      if (isChecked(inputs.afro)) dfg *= 1.159;
      const riskLevel: RiskLevel = dfg < 30 ? 'high' : dfg < 60 ? 'moderate' : 'normal';
      const stage = dfg >= 90 ? 'G1' : dfg >= 60 ? 'G2' : dfg >= 45 ? 'G3a' : dfg >= 30 ? 'G3b' : dfg >= 15 ? 'G4' : 'G5';
      return {
        valid: true,
        primaryValue: `${roundNum(dfg, 1)} mL/min/1,73m²`,
        unit: 'mL/min/1,73m²',
        interpretation: `Stade KDIGO ${stage} (DFG estimé CKD-EPI 2009)`,
        riskLevel,
        clinicalSummaryLine: `DFG (CKD-EPI 2009) : ${roundNum(dfg, 1)} mL/min/1,73m² (Stade ${stage})`,
      };
    },
  },
  {
    id: 'ckd_epi_2021',
    title: 'Débit de Filtration Glomérulaire — CKD-EPI 2021 (sans critère ethnique)',
    shortTitle: 'CKD-EPI 2021',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Équation CKD-EPI actualisée (Inker et al. NEJM 2021) sans facteur racial.',
    keywords: ['ckd-epi 2021', 'dfg', 'clairance', 'créatinine', 'kdigo', 'rein'],
    fields: [
      { id: 'creat', label: 'Créatininémie (µmol/L)', type: 'number', unit: 'µmol/L', min: 15, max: 2000, defaultValue: 85 },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 55, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
    ],
    formulaText: 'DFG = 142 × min(Scr/κ, 1)^α × max(Scr/κ, 1)^(−1,200) × 0,9938^Âge × (1,012 si Femme) ; κ=0,7/0,9 ; α=−0,241/−0,302.',
    thresholdsText: 'Stades KDIGO : G1 ≥ 90 | G2 60–89 | G3a 45–59 | G3b 30–44 | G4 15–29 | G5 < 15 mL/min/1,73m².',
    referenceText: 'Inker LA et al. New Creatinine- and Cystatin C-Based Equations to Estimate GFR without Race. N Engl J Med. 2021;385:1737-1749.',
    calculate: (inputs) => {
      const creatUmol = parseNum(inputs.creat);
      const age = parseNum(inputs.age);
      if (!creatUmol || !age || creatUmol <= 0 || age < 18) return invalidResult('Renseigner créatinine (µmol/L) et âge ≥ 18 ans.');
      const scr = creatUmol / 88.4;
      const isF = inputs.sexe === 'F';
      const kappa = isF ? 0.7 : 0.9;
      const alpha = isF ? -0.241 : -0.302;
      const ratio = scr / kappa;
      let dfg = 142 * Math.pow(Math.min(ratio, 1), alpha) * Math.pow(Math.max(ratio, 1), -1.2) * Math.pow(0.9938, age);
      if (isF) dfg *= 1.012;
      const riskLevel: RiskLevel = dfg < 30 ? 'high' : dfg < 60 ? 'moderate' : 'normal';
      const stage = dfg >= 90 ? 'G1' : dfg >= 60 ? 'G2' : dfg >= 45 ? 'G3a' : dfg >= 30 ? 'G3b' : dfg >= 15 ? 'G4' : 'G5';
      return {
        valid: true,
        primaryValue: `${roundNum(dfg, 1)} mL/min/1,73m²`,
        unit: 'mL/min/1,73m²',
        interpretation: `Stade KDIGO ${stage} (DFG estimé CKD-EPI 2021)`,
        riskLevel,
        clinicalSummaryLine: `DFG (CKD-EPI 2021) : ${roundNum(dfg, 1)} mL/min/1,73m² (Stade ${stage})`,
      };
    },
  },
  {
    id: 'cockcroft',
    title: 'Clairance de la créatinine — Formule de Cockcroft et Gault',
    shortTitle: 'Cockcroft & Gault',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation historique de la clairance de la créatinine (mL/min) utilisée pour l’adaptation posologique de nombreux médicaments.',
    keywords: ['cockcroft', 'gault', 'clairance', 'créatinine', 'posologie', 'adaptation'],
    fields: [
      { id: 'creat', label: 'Créatininémie (µmol/L)', type: 'number', unit: 'µmol/L', min: 15, max: 2000, defaultValue: 85 },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 60, patientPrefillKey: 'age' },
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 25, max: 250, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (k = 1,23)' }, { value: 'F', label: 'Femme (k = 1,04)' }], patientPrefillKey: 'sexe' },
    ],
    formulaText: 'ClCr (mL/min) = k × (140 − Âge) × Poids (kg) / Créatininémie (µmol/L), avec k = 1,23 (H) ou 1,04 (F).',
    thresholdsText: 'Référence historique d’adaptation posologique (AOD, aminosides, metformine…). Non ajustée à la surface corporelle.',
    referenceText: 'Cockcroft DW, Gault MH. Prediction of creatinine clearance from serum creatinine. Nephron. 1976;16(1):31-41.',
    calculate: (inputs) => {
      const creat = parseNum(inputs.creat);
      const age = parseNum(inputs.age);
      const poids = parseNum(inputs.poids);
      if (!creat || !age || !poids || creat <= 0) return invalidResult('Renseigner créatinine, âge et poids.');
      const k = inputs.sexe === 'F' ? 1.04 : 1.23;
      const cl = (k * (140 - age) * poids) / creat;
      const riskLevel: RiskLevel = cl < 30 ? 'high' : cl < 60 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(cl, 1)} mL/min`,
        unit: 'mL/min',
        interpretation: cl < 30 ? 'Insuffisance rénale sévère (< 30 mL/min) — Adaptation posologique majeure' : cl < 60 ? 'Insuffisance rénale modérée (30–59 mL/min)' : 'Clairance ≥ 60 mL/min',
        riskLevel,
        clinicalSummaryLine: `Clairance Cockcroft & Gault : ${roundNum(cl, 1)} mL/min`,
      };
    },
  },
  {
    id: 'mdrd',
    title: 'Débit de Filtration Glomérulaire — Formule MDRD simplifiée',
    shortTitle: 'MDRD simplifiée',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation du DFG indexé à la surface corporelle selon Levey et al. (MDRD à 4 variables).',
    keywords: ['mdrd', 'dfg', 'clairance', 'créatinine', 'levey'],
    fields: [
      { id: 'creat', label: 'Créatininémie (µmol/L)', type: 'number', unit: 'µmol/L', min: 15, max: 2000, defaultValue: 90 },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 18, max: 115, defaultValue: 62, patientPrefillKey: 'age' },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme (×0,742)' }], patientPrefillKey: 'sexe' },
      { id: 'afro', label: 'Facteur ethnique historique (×1,212)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'DFG = 175 × (Créat µmol/L / 88,4)^(−1,154) × Âge^(−0,203) × (0,742 si F) × (1,212 si critère).',
    thresholdsText: 'Moins précise au-delà de 60 mL/min/1,73m² que CKD-EPI.',
    referenceText: 'Levey AS et al. Expressing the MDRD Study Equation for Estimating GFR with IDMS Traceable Serum Creatinine. JASN. 2007.',
    calculate: (inputs) => {
      const creat = parseNum(inputs.creat);
      const age = parseNum(inputs.age);
      if (!creat || !age || creat <= 0 || age <= 0) return invalidResult('Renseigner créatinine et âge.');
      let dfg = 175 * Math.pow(creat / 88.4, -1.154) * Math.pow(age, -0.203);
      if (inputs.sexe === 'F') dfg *= 0.742;
      if (isChecked(inputs.afro)) dfg *= 1.212;
      const riskLevel: RiskLevel = dfg < 30 ? 'high' : dfg < 60 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(dfg, 1)} mL/min/1,73m²`,
        unit: 'mL/min/1,73m²',
        interpretation: dfg >= 60 ? 'DFG ≥ 60 mL/min/1,73m²' : dfg >= 30 ? 'DFG modérément diminué (30–59)' : 'DFG sévèrement abaissé (< 30)',
        riskLevel,
        clinicalSummaryLine: `DFG (MDRD) : ${roundNum(dfg, 1)} mL/min/1,73m²`,
      };
    },
  },
  {
    id: 'clairance_mesuree',
    title: 'Clairance de la créatinine mesurée (UV / P sur 24h)',
    shortTitle: 'Clairance UV/P',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Calcul de la clairance mesurée de la créatinine sur recueil urinaire des 24 heures (ou durée donnée).',
    keywords: ['clairance mesurée', 'uv/p', 'créatininurie', 'diurèse', '24h'],
    fields: [
      { id: 'creat_u', label: 'Créatininurie (U)', type: 'number', unit: 'mmol/L', min: 0.1, max: 50, step: 0.1, defaultValue: 8.5 },
      { id: 'diurese', label: 'Volume urinaire recueilli (V)', type: 'number', unit: 'mL', min: 50, max: 15000, defaultValue: 1500 },
      { id: 'duree_h', label: 'Durée du recueil', type: 'number', unit: 'heures', min: 1, max: 72, defaultValue: 24 },
      { id: 'creat_p', label: 'Créatininémie (P)', type: 'number', unit: 'µmol/L', min: 15, max: 2000, defaultValue: 85 },
    ],
    formulaText: 'ClCr (mL/min) = [U (mmol/L) × 1000 × V (mL)] / [P (µmol/L) × Durée (min)].',
    thresholdsText: 'Normale adulte : 90 – 140 mL/min.',
    referenceText: 'Néphrologie clinique — Mesure directe UV/P.',
    calculate: (inputs) => {
      const u = parseNum(inputs.creat_u);
      const v = parseNum(inputs.diurese);
      const h = parseNum(inputs.duree_h);
      const p = parseNum(inputs.creat_p);
      if (!u || !v || !h || !p || h <= 0 || p <= 0) return invalidResult('Tous les champs doivent être strictement positifs.');
      const cl = (u * 1000 * v) / (p * h * 60);
      const riskLevel: RiskLevel = cl < 30 ? 'high' : cl < 60 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(cl, 1)} mL/min`,
        unit: 'mL/min',
        interpretation: `Clairance mesurée UV/P sur ${h} h`,
        riskLevel,
        clinicalSummaryLine: `Clairance créatinine mesurée (UV/P) : ${roundNum(cl, 1)} mL/min`,
      };
    },
  },
  {
    id: 'schwartz_pedia',
    title: 'Clairance créatinine pédiatrique — Formule de Schwartz révisée',
    shortTitle: 'Schwartz (Pédia)',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Estimation du DFG chez l’enfant et l’adolescent (1 à 17 ans) par la formule de Schwartz 2009 (0,413 × Taille / Créat mg/dL).',
    keywords: ['schwartz', 'pédiatrie', 'clairance', 'dfg', 'enfant', 'créatinine'],
    fields: [
      { id: 'taille', label: 'Taille de l’enfant', type: 'number', unit: 'cm', min: 40, max: 200, defaultValue: 115 },
      { id: 'creat_umol', label: 'Créatininémie (µmol/L)', type: 'number', unit: 'µmol/L', min: 10, max: 1200, defaultValue: 42 },
    ],
    formulaText: 'DFG (mL/min/1,73m²) = 36,5 × Taille (cm) / Créatininémie (µmol/L)  [soit 0,413 × Taille / Créat mg/dL].',
    thresholdsText: 'Enfant > 2 ans : DFG normal ≈ 90–140 mL/min/1,73m².',
    referenceText: 'Schwartz GJ et al. New equations to estimate GFR in children with CKD. J Am Soc Nephrol. 2009;20(3):629-637.',
    calculate: (inputs) => {
      const taille = parseNum(inputs.taille);
      const creat = parseNum(inputs.creat_umol);
      if (!taille || !creat || taille <= 0 || creat <= 0) return invalidResult('Renseigner taille et créatininémie.');
      const dfg = (36.5 * taille) / creat;
      const riskLevel: RiskLevel = dfg < 30 ? 'high' : dfg < 60 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(dfg, 1)} mL/min/1,73m²`,
        unit: 'mL/min/1,73m²',
        interpretation: dfg >= 90 ? 'DFG pédiatrique normal' : dfg >= 60 ? 'Diminution légère (60–89)' : 'Insuffisance rénale pédiatrique (< 60)',
        riskLevel,
        clinicalSummaryLine: `DFG pédiatrique (Schwartz) : ${roundNum(dfg, 1)} mL/min/1,73m²`,
      };
    },
  },
  {
    id: 'clif_sofa',
    title: 'Score CLIF-SOFA (Acute-on-Chronic Liver Failure chez le cirrhotique)',
    shortTitle: 'CLIF-SOFA',
    category: 'metabolisme_nephro_hepato',
    type: 'criteria',
    description: 'Adaptation du score SOFA à la cirrhose décompensée (Moreau et al. CANONIC 2013) sur 6 défaillances d’organes (0 à 24).',
    keywords: ['clif-sofa', 'aclf', 'cirrhose', 'sofa', 'réanimation', 'foie'],
    fields: [
      { id: 'foie', label: '1. Foie — Bilirubine totale', type: 'select', defaultValue: '0', options: [{ value: '0', label: '< 20 µmol/L (0)' }, { value: '1', label: '20–34 µmol/L (+1)' }, { value: '2', label: '35–102 µmol/L (+2)' }, { value: '3', label: '103–204 µmol/L (+3)' }, { value: '4', label: '> 204 µmol/L [défaillance ≥3] (+4)' }] },
      { id: 'rein', label: '2. Rein — Créatinine ou dialyse', type: 'select', defaultValue: '0', options: [{ value: '0', label: '< 106 µmol/L (0)' }, { value: '1', label: '106–176 µmol/L (+1)' }, { value: '2', label: '177–308 µmol/L (+2)' }, { value: '3', label: '309–440 µmol/L [défaillance] (+3)' }, { value: '4', label: '> 440 µmol/L ou EER (+4)' }] },
      { id: 'cerveau', label: '3. Cerveau — Encéphalopathie (West Haven)', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'Aucune (0)' }, { value: '1', label: 'Grade 1 (+1)' }, { value: '2', label: 'Grade 2 (+2)' }, { value: '3', label: 'Grade 3 [défaillance] (+3)' }, { value: '4', label: 'Grade 4 [défaillance] (+4)' }] },
      { id: 'coag', label: '4. Coagulation — INR', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'INR < 1,1 (0)' }, { value: '1', label: '1,1–1,24 (+1)' }, { value: '2', label: '1,25–1,49 (+2)' }, { value: '3', label: '1,5–2,49 (+3)' }, { value: '4', label: '≥ 2,5 ou Plaquettes ≤ 20 G/L [défaillance] (+4)' }] },
      { id: 'circ', label: '5. Circulation — PAM / Vasopresseurs', type: 'select', defaultValue: '0', options: [{ value: '0', label: 'PAM ≥ 70 mmHg (0)' }, { value: '1', label: 'PAM < 70 mmHg (+1)' }, { value: '2', label: 'Dopamine ≤ 5 ou Dobutamine (+2)' }, { value: '3', label: 'Noradrénaline ≤ 0,1 µg/kg/min (+3)' }, { value: '4', label: 'Noradrénaline > 0,1 µg/kg/min [défaillance] (+4)' }] },
      { id: 'resp', label: '6. Poumon — PaO2/FiO2 (ou SpO2/FiO2)', type: 'select', defaultValue: '0', options: [{ value: '0', label: '> 400 (0)' }, { value: '1', label: '301–400 (+1)' }, { value: '2', label: '201–300 (+2)' }, { value: '3', label: '101–200 [défaillance] (+3)' }, { value: '4', label: '≤ 100 [défaillance] (+4)' }] },
    ],
    formulaText: 'Somme des 6 sous-scores (0 à 24). Chaque défaillance d’organe est définie selon les seuils CLIF-C.',
    thresholdsText: 'Score élevé corrélé directement à la mortalité à J28 et J90 en réanimation hépatologique.',
    referenceText: 'Moreau R et al. Acute-on-chronic liver failure is a distinct syndrome that develops in patients with acute decompensation of cirrhosis. Gastroenterology. 2013.',
    calculate: (inputs) => {
      const vals = [inputs.foie, inputs.rein, inputs.cerveau, inputs.coag, inputs.circ, inputs.resp].map((v) => Number(v || 0));
      const total = vals.reduce((a, b) => a + b, 0);
      const organFailures =
        (vals[0] >= 4 ? 1 : 0) +
        (vals[1] >= 2 ? 1 : 0) +
        (vals[2] >= 3 ? 1 : 0) +
        (vals[3] >= 4 ? 1 : 0) +
        (vals[4] >= 3 ? 1 : 0) +
        (vals[5] >= 3 ? 1 : 0);
      const riskLevel: RiskLevel = organFailures >= 2 || total >= 11 ? 'high' : organFailures === 1 || total >= 6 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${total} / 24`,
        interpretation: `${organFailures} défaillance(s) d’organe CLIF-SOFA`,
        riskLevel,
        clinicalSummaryLine: `Score CLIF-SOFA : ${total}/24 (${organFailures} défaillance(s) d’organe)`,
      };
    },
  },
  {
    id: 'contenu_av_o2',
    title: 'Contenus artériel & veineux en O2 (CaO2, CvO2, DavO2, Extraction O2)',
    shortTitle: 'CaO2 / CvO2 / EO2',
    category: 'urgences_rea',
    type: 'numeric',
    description: 'Calcul complet de l’oxygénation tissulaire en réanimation : CaO2, CvO2, différence artério-veineuse et extraction d’O2.',
    keywords: ['cao2', 'cvo2', 'davo2', 'extraction o2', 'transport oxygène', 'réanimation'],
    fields: [
      { id: 'hb', label: 'Hémoglobine', type: 'number', unit: 'g/dL', min: 2, max: 22, step: 0.1, defaultValue: 12 },
      { id: 'sao2', label: 'SaO2 (artérielle)', type: 'number', unit: '%', min: 30, max: 100, defaultValue: 97 },
      { id: 'pao2', label: 'PaO2 (artérielle)', type: 'number', unit: 'mmHg', min: 20, max: 600, defaultValue: 90 },
      { id: 'svo2', label: 'SvO2 / ScvO2 (veineuse mêlée)', type: 'number', unit: '%', min: 15, max: 98, defaultValue: 72 },
      { id: 'pvo2', label: 'PvO2 (veineuse)', type: 'number', unit: 'mmHg', min: 10, max: 100, defaultValue: 40 },
    ],
    formulaText: 'CxO2 (mL O2/dL) = 1,34 × Hb × (SxO2/100) + 0,0031 × PxO2 | DavO2 = CaO2 − CvO2 | EO2 = (CaO2 − CvO2)/CaO2.',
    thresholdsText: 'CaO2 normale : 17–20 mL/dL | DavO2 normale : 4–5 mL/dL | Extraction O2 normale : 22–30 %.',
    referenceText: 'Physiologie respiratoire et hémodynamique en réanimation.',
    calculate: (inputs) => {
      const hb = parseNum(inputs.hb);
      const sao2 = parseNum(inputs.sao2);
      const pao2 = parseNum(inputs.pao2);
      const svo2 = parseNum(inputs.svo2);
      const pvo2 = parseNum(inputs.pvo2);
      if (!hb || sao2 === null || pao2 === null || svo2 === null || pvo2 === null) {
        return invalidResult('Renseigner tous les gazométriques et Hb.');
      }
      const cao2 = 1.34 * hb * (sao2 / 100) + 0.0031 * pao2;
      const cvo2 = 1.34 * hb * (svo2 / 100) + 0.0031 * pvo2;
      const davo2 = cao2 - cvo2;
      const eo2 = cao2 > 0 ? (davo2 / cao2) * 100 : 0;
      const riskLevel: RiskLevel = eo2 > 35 || cao2 < 12 ? 'high' : eo2 > 30 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `CaO2 ${roundNum(cao2, 1)} mL/dL`,
        interpretation: `DavO2 : ${roundNum(davo2, 1)} mL/dL | Extraction O2 : ${roundNum(eo2, 1)} %`,
        riskLevel,
        metrics: [
          { label: 'CaO2', value: `${roundNum(cao2, 2)} mL/dL` },
          { label: 'CvO2', value: `${roundNum(cvo2, 2)} mL/dL` },
          { label: 'EO2', value: `${roundNum(eo2, 1)} %` },
        ],
        clinicalSummaryLine: `Oxygénation : CaO2 ${roundNum(cao2, 1)} mL/dL, CvO2 ${roundNum(cvo2, 1)} mL/dL, DavO2 ${roundNum(davo2, 1)}, EO2 ${roundNum(eo2, 1)} %`,
      };
    },
  },
  {
    id: 'convergences_pp',
    title: 'Score Convergences PP (Sensibilisation pelvienne chronique)',
    shortTitle: 'Convergences PP',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Dépistage d’une hypersensibilisation pelvi-périnéale centrale dans les douleurs pelviennes chroniques (10 items).',
    keywords: ['convergences pp', 'douleur pelvienne', 'endométriose', 'pudendal', 'sensibilisation'],
    fields: [
      { id: 'c1', label: '1. Douleurs aggravées en fin de journée ou à la fatigue (+1)', type: 'checkbox', defaultValue: false },
      { id: 'c2', label: '2. Douleurs aggravées par des vêtements serrés / contact (+1)', type: 'checkbox', defaultValue: false },
      { id: 'c3', label: '3. Douleurs urinaires ou post-mictionnelles (+1)', type: 'checkbox', defaultValue: false },
      { id: 'c4', label: '4. Douleurs post-défécatoires (+1)', type: 'checkbox', defaultValue: false },
      { id: 'c5', label: '5. Dyspareunie profonde ou post-coïtale prolongée (+1)', type: 'checkbox', defaultValue: false },
      { id: 'c6', label: '6. Sensation de corps étranger / pesanteur pelvienne (+1)', type: 'checkbox', defaultValue: false },
      { id: 'c7', label: '7. Douleurs influencées par le stress ou les émotions (+1)', type: 'checkbox', defaultValue: false },
      { id: 'c8', label: '8. Allodynie ou intolérance à la palpation pelvienne (+1)', type: 'checkbox', defaultValue: false },
      { id: 'c9', label: '9. Syndrome douloureux diffus associé (fibromyalgie, SII, migraine…) (+1)', type: 'checkbox', defaultValue: false },
      { id: 'c10', label: '10. Inefficacité des antalgiques périphériques usuels (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Somme de 0 à 10 items positifs.',
    thresholdsText: '≥ 5 / 10 : Sensibilisation pelvienne centrale très probable (Se ≈ 95 %, Sp ≈ 87 %).',
    referenceText: 'Levesque A et al. The Convergences PP Criteria: A Clinical Screening Tool for Pelvic Central Sensitization. Pain Physician. 2018.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 10; i++) if (isChecked(inputs[`c${i}`])) s++;
      const riskLevel: RiskLevel = s >= 5 ? 'high' : s >= 3 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: s >= 5 ? 'Score ≥ 5 — Sensibilisation pelvi-périnéale très probable' : 'Score < 5 — Sensibilisation centrale peu probable',
        riskLevel,
        clinicalSummaryLine: `Score Convergences PP : ${s}/10 (${s >= 5 ? 'sensibilisation probable' : 'négatif'})`,
      };
    },
  },
  {
    id: 'conversion_unites',
    title: 'Conversion d’Unités biologiques & physiologiques',
    shortTitle: 'Conversion unités',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    description: 'Convertisseur bidirectionnel pour les principaux paramètres usuels (SI ↔ conventionnelles) : glycémie, créatinine, bilirubine, calcium, urée, pression, température.',
    keywords: ['conversion', 'unités', 'mmol', 'mg/dl', 'kpa', 'mmhg', 'fahrenheit', 'celsius'],
    variants: [
      { value: 'gly_mmol_gl', label: 'Glycémie : mmol/L → g/L (÷ 5,55)' },
      { value: 'gly_gl_mmol', label: 'Glycémie : g/L → mmol/L (× 5,55)' },
      { value: 'creat_umol_mgdl', label: 'Créatinine : µmol/L → mg/dL (÷ 88,4)' },
      { value: 'creat_mgdl_umol', label: 'Créatinine : mg/dL → µmol/L (× 88,4)' },
      { value: 'bili_umol_mgdl', label: 'Bilirubine : µmol/L → mg/dL (÷ 17,1)' },
      { value: 'ca_mmol_mgl', label: 'Calcium : mmol/L → mg/L (× 40,08)' },
      { value: 'mmhg_kpa', label: 'Pression : mmHg → kPa (× 0,1333)' },
      { value: 'kpa_mmhg', label: 'Pression : kPa → mmHg (× 7,5006)' },
      { value: 'c_f', label: 'Température : °C → °F' },
      { value: 'f_c', label: 'Température : °F → °C' },
    ],
    fields: [
      { id: 'val', label: 'Valeur à convertir', type: 'number', step: 'any', defaultValue: 5.5 },
    ],
    formulaText: 'Facteurs molaires SI internationaux : Glycémie MM=180,16 ; Créatinine MM=113,12 ; Bilirubine MM=584,66 ; Calcium MM=40,08.',
    thresholdsText: 'Utiliser l’onglet Variante pour choisir la grandeur et le sens de conversion.',
    referenceText: 'Système International d’Unités (SI) — Biologie médicale.',
    calculate: (inputs, variant = 'gly_mmol_gl') => {
      const v = parseNum(inputs.val);
      if (v === null) return invalidResult('Saisir une valeur numérique.');
      let res = v;
      let unit = '';
      switch (variant) {
        case 'gly_mmol_gl': res = v / 5.55; unit = 'g/L'; break;
        case 'gly_gl_mmol': res = v * 5.55; unit = 'mmol/L'; break;
        case 'creat_umol_mgdl': res = v / 88.4; unit = 'mg/dL'; break;
        case 'creat_mgdl_umol': res = v * 88.4; unit = 'µmol/L'; break;
        case 'bili_umol_mgdl': res = v / 17.1; unit = 'mg/dL'; break;
        case 'ca_mmol_mgl': res = v * 40.08; unit = 'mg/L'; break;
        case 'mmhg_kpa': res = v * 0.133322; unit = 'kPa'; break;
        case 'kpa_mmhg': res = v * 7.50062; unit = 'mmHg'; break;
        case 'c_f': res = v * 1.8 + 32; unit = '°F'; break;
        case 'f_c': res = (v - 32) / 1.8; unit = '°C'; break;
      }
      return {
        valid: true,
        primaryValue: `${roundNum(res, 2)} ${unit}`,
        unit,
        interpretation: `Résultat converti : ${roundNum(res, 3)} ${unit}`,
        riskLevel: 'info',
        clinicalSummaryLine: `Conversion (${variant}) : ${v} → ${roundNum(res, 2)} ${unit}`,
      };
    },
  },
  {
    id: 'cormack_lehane',
    title: 'Classification de Cormack et Lehane (Vision laryngoscopique)',
    shortTitle: 'Cormack-Lehane',
    category: 'urgences_rea',
    type: 'scale',
    description: 'Gradation de l’exposition de la glotte lors de la laryngoscopie directe (Grades I à IV).',
    keywords: ['cormack', 'lehane', 'intubation', 'laryngoscopie', 'glotte', 'anesthésie'],
    fields: [
      {
        id: 'grade',
        label: 'Visibilité glottique en laryngoscopie directe',
        type: 'radio',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Grade I — Glotte vue en totalité (cordes vocales entièrement visibles)' },
          { value: '2a', label: 'Grade IIa — Seule la partie postérieure des cordes vocales est visible' },
          { value: '2b', label: 'Grade IIb — Seuls les aryténoïdes ou l’extrémité postérieure des cordes sont visibles' },
          { value: '3', label: 'Grade III — Seule l’épiglotte est visible (glotte non vue) — intubation difficile probable' },
          { value: '4', label: 'Grade IV — Ni la glotte ni l’épiglotte ne sont visibles — intubation très difficile' },
        ],
      },
    ],
    formulaText: 'Grades I à IV (+ subdivision IIa / IIb de Yentis).',
    thresholdsText: 'Grades I–IIa : intubation aisée | IIb–III : recours mandrin d’Eschmann / vidéolaryngoscope | IV : algorithme intubation difficile.',
    referenceText: 'Cormack RS, Lehane J. Difficult tracheal intubation in obstetrics. Anaesthesia. 1984;39(11):1105-1111.',
    calculate: (inputs) => {
      const g = String(inputs.grade || '1');
      const riskLevel: RiskLevel = g === '3' || g === '4' ? 'high' : g === '2b' ? 'moderate' : 'low';
      const interp =
        g === '4'
          ? 'Grade IV — Aucune structure glottique visible (intubation très difficile, algorithme SFAR)'
          : g === '3'
          ? 'Grade III — Épiglotte seule visible (intubation difficile probable, mandrin long / vidéolaryngoscope)'
          : g === '2b'
          ? 'Grade IIb — Exposition limitée aux aryténoïdes'
          : `Grade ${g.toUpperCase()} — Exposition glottique satisfaisante`;
      return {
        valid: true,
        primaryValue: `Grade ${g.toUpperCase()}`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Exposition glottique Cormack-Lehane : Grade ${g.toUpperCase()}`,
      };
    },
  },
  {
    id: 'cornell_depression',
    title: 'Échelle de dépression de Cornell (Sujet dément)',
    shortTitle: 'Cornell (Démence)',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Évaluation des symptômes dépressifs chez le patient présentant des troubles neurocognitifs majeurs (19 items cotés 0 à 2).',
    keywords: ['cornell', 'dépression', 'démence', 'alzheimer', 'gériatrie', 'psychiatrie'],
    fields: [
      { id: 'humeur', label: 'A. Signes liés à l’humeur (anxiété, tristesse, anhédonie, irritabilité) — sous-total (0 à 8)', type: 'number', min: 0, max: 8, defaultValue: 2 },
      { id: 'comp', label: 'B. Troubles du comportement (agitation, ralentissement, plaintes somatiques, perte d’intérêt) — sous-total (0 à 8)', type: 'number', min: 0, max: 8, defaultValue: 2 },
      { id: 'phys', label: 'C. Signes physiques (perte d’appétit, perte de poids, asthénie) — sous-total (0 à 6)', type: 'number', min: 0, max: 6, defaultValue: 1 },
      { id: 'cycl', label: 'D. Fonctions cycliques (variations diurnes, insomnie d’endormissement, réveils, réveil précoce) — sous-total (0 à 8)', type: 'number', min: 0, max: 8, defaultValue: 1 },
      { id: 'idees', label: 'E. Troubles idéatoires (suicide, autodépréciation, pessimisme, idées délirantes congruentes) — sous-total (0 à 8)', type: 'number', min: 0, max: 8, defaultValue: 0 },
    ],
    formulaText: '19 items cotés 0 (absent), 1 (léger/intermittent) ou 2 (sévère) ; score total 0 à 38.',
    thresholdsText: '< 8 : Pas de dépression | 8–11 : Dépression possible/légère | ≥ 12 : Dépression probable (≥ 18 : dépression majeure sévère).',
    referenceText: 'Alexopoulos GS et al. Cornell Scale for Depression in Dementia. Biol Psychiatry. 1988;23(3):271-284.',
    calculate: (inputs) => {
      const s =
        Math.min(8, Math.max(0, Math.round(parseNum(inputs.humeur) ?? 0))) +
        Math.min(8, Math.max(0, Math.round(parseNum(inputs.comp) ?? 0))) +
        Math.min(6, Math.max(0, Math.round(parseNum(inputs.phys) ?? 0))) +
        Math.min(8, Math.max(0, Math.round(parseNum(inputs.cycl) ?? 0))) +
        Math.min(8, Math.max(0, Math.round(parseNum(inputs.idees) ?? 0)));
      const riskLevel: RiskLevel = s >= 12 ? 'high' : s >= 8 ? 'moderate' : 'low';
      const interp =
        s >= 18
          ? 'Dépression majeure sévère probable (≥ 18)'
          : s >= 12
          ? 'Épisode dépressif probable sur terrain démentiel (≥ 12)'
          : s >= 8
          ? 'Symptomatologie dépressive mineure / à surveiller (8–11)'
          : 'Absence d’argument pour une dépression (< 8)';
      return {
        valid: true,
        primaryValue: `${s} / 38`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Échelle de Cornell (dépression/démence) : ${s}/38 (${interp})`,
      };
    },
  },
  {
    id: 'cornell_ecg',
    title: 'Indice et Produit de Cornell ECG (Hypertrophie Ventriculaire Gauche)',
    shortTitle: 'Cornell (HVG)',
    category: 'cardio_vasculaire',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Critères électrocardiographiques de voltage et produit durée×voltage pour le dépistage de l’HVG.',
    keywords: ['cornell', 'ecg', 'hvg', 'hypertrophie ventriculaire gauche', 'voltage'],
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (seuil > 28 mm)' }, { value: 'F', label: 'Femme (seuil > 20 mm)' }], patientPrefillKey: 'sexe' },
      { id: 'r_avl', label: 'Amplitude onde R en aVL (mm, 1 mV = 10 mm)', type: 'number', unit: 'mm', min: 0, max: 50, step: 0.5, defaultValue: 10 },
      { id: 's_v3', label: 'Amplitude onde S en V3 (mm)', type: 'number', unit: 'mm', min: 0, max: 60, step: 0.5, defaultValue: 14 },
      { id: 'qrs_ms', label: 'Durée du QRS (pour Produit de Cornell)', type: 'number', unit: 'ms', min: 50, max: 220, defaultValue: 96 },
    ],
    formulaText: 'Indice de Cornell = R(aVL) + S(V3). Produit de Cornell = [R(aVL) + S(V3) (+ 6 mm si Femme)] × Durée QRS (ms).',
    thresholdsText: 'Indice positif si > 28 mm (H) ou > 20 mm (F). Produit de Cornell positif si > 2440 mm·ms.',
    referenceText: 'Casale PN et al. Electrocardiographic detection of left ventricular hypertrophy: development and prospective validation of improved criteria. JACC. 1985.',
    calculate: (inputs) => {
      const rAvl = parseNum(inputs.r_avl);
      const sV3 = parseNum(inputs.s_v3);
      const qrs = parseNum(inputs.qrs_ms) ?? 90;
      if (rAvl === null || sV3 === null) return invalidResult('Renseigner R(aVL) et S(V3).');
      const isF = inputs.sexe === 'F';
      const indice = rAvl + sV3;
      const produit = (indice + (isF ? 6 : 0)) * qrs;
      const posInd = isF ? indice > 20 : indice > 28;
      const posProd = produit > 2440;
      const riskLevel: RiskLevel = posInd || posProd ? 'high' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(indice, 1)} mm`,
        interpretation: `${posInd ? 'Indice HVG POSITIF' : 'Indice normal'} | Produit de Cornell : ${Math.round(produit)} mm·ms (${posProd ? 'POSITIF > 2440' : 'normal'})`,
        riskLevel,
        metrics: [
          { label: 'Indice de Cornell', value: `${roundNum(indice, 1)} mm` },
          { label: 'Produit de Cornell', value: `${Math.round(produit)} mm·ms` },
        ],
        clinicalSummaryLine: `ECG Cornell HVG : Indice ${roundNum(indice, 1)} mm (${posInd ? '+' : '−'}), Produit ${Math.round(produit)} mm·ms (${posProd ? '+' : '−'})`,
      };
    },
  },
  {
    id: 'correction_leuco_lcr',
    title: 'Correction des leucocytes dans le LCR (Ponction lombaire traumatique)',
    shortTitle: 'Leucocytes LCR corr.',
    category: 'sedation_neuro_psy',
    type: 'numeric',
    description: 'Estimation du nombre réel de leucocytes dans le LCR en soustrayant la contamination sanguine lors d’une ponction lombaire hémorragique.',
    keywords: ['lcr', 'ponction lombaire', 'méningite', 'leucocytes', 'hématies', 'traumatique'],
    fields: [
      { id: 'lcr_gb', label: 'Leucocytes mesurés dans le LCR', type: 'number', unit: '/mm³', min: 0, max: 100000, defaultValue: 45 },
      { id: 'lcr_gr', label: 'Hématies mesurées dans le LCR', type: 'number', unit: '/mm³', min: 0, max: 5000000, defaultValue: 15000 },
      { id: 'sang_gb', label: 'Leucocytes sanguins (NFS du jour)', type: 'number', unit: '/mm³ (ex: 7500)', min: 100, max: 300000, defaultValue: 8000 },
      { id: 'sang_gr', label: 'Hématies sanguines (NFS du jour)', type: 'number', unit: 'M/mm³ (ex: 4.5)', min: 1, max: 8, step: 0.1, defaultValue: 4.5 },
    ],
    formulaText: 'GB_LCR_corrigés = GB_LCR − [(GR_LCR × GB_sang) / (GR_sang × 10⁶)] (ou règle simplifiée 1 GB pour 500–1000 GR).',
    thresholdsText: 'LCR normal adulte < 5 leucocytes/mm³. Si GB corrigés ≥ 5–10/mm³ : pléiocytose vraie (méningite/encéphalite à ne pas méconnaître).',
    referenceText: 'Bonsu BK, Harper MB. Corrections for leukocytes and protein in cerebrospinal fluid in traumatic lumbar punctures. Pediatr Infect Dis J. 2006.',
    calculate: (inputs) => {
      const lcrGb = parseNum(inputs.lcr_gb);
      const lcrGr = parseNum(inputs.lcr_gr);
      const sangGb = parseNum(inputs.sang_gb);
      const sangGrM = parseNum(inputs.sang_gr);
      if (lcrGb === null || lcrGr === null || !sangGb || !sangGrM) return invalidResult('Renseigner les éléments LCR et NFS.');
      const attendu = (lcrGr * sangGb) / (sangGrM * 1_000_000);
      const corr = Math.max(0, lcrGb - attendu);
      const ratioSimple = lcrGb - lcrGr / 500;
      const riskLevel: RiskLevel = corr >= 10 ? 'high' : corr >= 5 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(corr, 1)} /mm³`,
        unit: '/mm³',
        interpretation:
          corr >= 5
            ? `Pléiocytose vraie persistante après correction (contamination sanguine estimée : ${roundNum(attendu, 1)} GB/mm³)`
            : `Compatible avec une contamination sanguine pure (${roundNum(attendu, 1)} GB/mm³ attendus)`,
        riskLevel,
        metrics: [
          { label: 'Contamination attendue', value: `${roundNum(attendu, 1)} /mm³` },
          { label: 'Règle 1 GB / 500 GR', value: `${roundNum(Math.max(0, ratioSimple), 1)} /mm³` },
        ],
        clinicalSummaryLine: `LCR corrigé (PL traumatique) : ${roundNum(corr, 1)} leucocytes/mm³ (attendu sang ${roundNum(attendu, 1)})`,
      };
    },
  },
  {
    id: 'corticoides_conversion',
    title: 'Équivalences et Conversion des Corticoïdes',
    shortTitle: 'Corticoïdes (équiv.)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Calculateur d’équivalence anti-inflammatoire glucocorticoïde entre Hydrocortisone, Prednisone, Méthylprednisolone, Dexaméthasone, Bétaméthasone et Triamcinolone.',
    keywords: ['corticoïdes', 'prednisone', 'cortancyl', 'solumédrol', 'dexaméthasone', 'hydrocortisone', 'conversion'],
    fields: [
      {
        id: 'source',
        label: 'Corticoïde de départ',
        type: 'select',
        defaultValue: 'prednisone',
        options: [
          { value: 'hydrocortisone', label: 'Hydrocortisone (équiv. 20 mg)' },
          { value: 'prednisone', label: 'Prednisone / Prednisolone [Cortancyl / Solupred] (équiv. 5 mg)' },
          { value: 'methylpred', label: 'Méthylprednisolone [Solu-Médrol] (équiv. 4 mg)' },
          { value: 'triamcinolone', label: 'Triamcinolone [Kenacort] (équiv. 4 mg)' },
          { value: 'dexamethasone', label: 'Dexaméthasone (équiv. 0,75 mg)' },
          { value: 'betamethasone', label: 'Bétaméthasone [Célestène] (équiv. 0,75 mg)' },
        ],
      },
      { id: 'dose', label: 'Dose quotidienne administrée', type: 'number', unit: 'mg', min: 0.1, max: 2000, step: 0.25, defaultValue: 40 },
    ],
    formulaText: 'Équivalence anti-inflammatoire : Hydrocortisone 20 mg = Prednisone/Prednisolone 5 mg = Méthylprednisolone 4 mg = Dexaméthasone/Bétaméthasone 0,75 mg.',
    thresholdsText: 'Attention : l’activité minéralocorticoïde diffère (hydrocortisone élevée ; dexaméthasone/bétaméthasone nulle).',
    referenceText: 'ANSM / Vidal — Table d’équivalence des glucocorticoïdes systémiques.',
    calculate: (inputs) => {
      const dose = parseNum(inputs.dose);
      if (!dose || dose <= 0) return invalidResult('Renseigner une dose positive.');
      const eqFactors: Record<string, number> = {
        hydrocortisone: 20,
        prednisone: 5,
        methylpred: 4,
        triamcinolone: 4,
        dexamethasone: 0.75,
        betamethasone: 0.75,
      };
      const src = String(inputs.source || 'prednisone');
      const baseUnits = dose / (eqFactors[src] || 5);
      const predMg = baseUnits * 5;
      const methylMg = baseUnits * 4;
      const dexaMg = baseUnits * 0.75;
      const hydroMg = baseUnits * 20;
      return {
        valid: true,
        primaryValue: `${roundNum(predMg, 1)} mg équiv. Prednisone`,
        interpretation: `Équivalence anti-inflammatoire calculée sur la base de ${dose} mg de ${src}`,
        riskLevel: 'info',
        metrics: [
          { label: 'Méthylprednisolone', value: `${roundNum(methylMg, 1)} mg` },
          { label: 'Dexaméthasone / Béta.', value: `${roundNum(dexaMg, 2)} mg` },
          { label: 'Hydrocortisone', value: `${roundNum(hydroMg, 0)} mg` },
        ],
        clinicalSummaryLine: `Équivalence corticoïdes (${dose} mg ${src}) = ${roundNum(predMg, 1)} mg Prednisone / ${roundNum(methylMg, 1)} mg Méthylprednisolone / ${roundNum(dexaMg, 2)} mg Dexaméthasone`,
      };
    },
  },
  {
    id: 'crb65_curb65',
    title: 'Scores CRB-65 et CURB-65 (Gravité Pneumonie Communautaire)',
    shortTitle: 'CRB-65 / CURB-65',
    category: 'pneumo_sommeil',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Orientation ambulatoire vs hospitalière d’une pneumonie aiguë communautaire (avec ou sans dosage d’urée).',
    keywords: ['crb65', 'curb65', 'pneumonie', 'pac', 'spilf', 'hospitalisation'],
    variants: [
      { value: 'crb65', label: 'CRB-65 (Médecine générale / sans biologie, 0–4)' },
      { value: 'curb65', label: 'CURB-65 (Urgences / avec Urée > 7 mmol/L, 0–5)' },
    ],
    fields: [
      { id: 'c_conf', label: 'C — Confusion mentale d’apparition récente (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'u_uree', label: 'U — Urée > 7 mmol/L [0,42 g/L] (CURB-65 uniquement) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'fr', label: 'R — Fréquence respiratoire (≥ 30 cpm : +1 pt)', type: 'number', unit: 'cpm', min: 6, max: 70, defaultValue: 20, patientPrefillKey: 'fr' },
      { id: 'pas', label: 'B — PAS (< 90 mmHg : +1 pt)', type: 'number', unit: 'mmHg', min: 40, max: 250, defaultValue: 120, patientPrefillKey: 'pas' },
      { id: 'pad', label: 'B — PAD (≤ 60 mmHg : +1 pt sur le critère B)', type: 'number', unit: 'mmHg', min: 20, max: 160, defaultValue: 75, patientPrefillKey: 'pad' },
      { id: 'age', label: '65 — Âge (≥ 65 ans : +1 pt)', type: 'number', unit: 'ans', min: 15, max: 115, defaultValue: 55, patientPrefillKey: 'age' },
    ],
    formulaText: 'CRB-65 = C + R(FR≥30) + B(PAS<90 ou PAD≤60) + Age≥65. CURB-65 ajoute U(Urée > 7 mmol/L).',
    thresholdsText: 'CRB-65 = 0 : Traitement ambulatoire possible | ≥ 1 : Avis/hospitalisation. CURB-65 : 0–1 (ambulatoire), 2 (hospitalisation), ≥ 3 (PAC grave / USI-réa).',
    referenceText: 'Lim WS et al. Defining community acquired pneumonia severity on presentation to hospital (CURB-65). Thorax. 2003.',
    calculate: (inputs, variant = 'crb65') => {
      const fr = parseNum(inputs.fr) ?? 20;
      const pas = parseNum(inputs.pas) ?? 120;
      const pad = parseNum(inputs.pad) ?? 75;
      const age = parseNum(inputs.age) ?? 55;
      const isCurb = variant === 'curb65';
      const s =
        (isChecked(inputs.c_conf) ? 1 : 0) +
        (isCurb && isChecked(inputs.u_uree) ? 1 : 0) +
        (fr >= 30 ? 1 : 0) +
        (pas < 90 || pad <= 60 ? 1 : 0) +
        (age >= 65 ? 1 : 0);
      const maxS = isCurb ? 5 : 4;
      const riskLevel: RiskLevel = s >= 3 ? 'high' : s >= (isCurb ? 2 : 1) ? 'moderate' : 'low';
      const interp = isCurb
        ? s >= 3
          ? 'CURB-65 ≥ 3 — Pneumonie sévère (discutée pour soins critiques / réa, mortalité 15–40 %)'
          : s === 2
          ? 'CURB-65 = 2 — Hospitalisation en médecine recommandée'
          : 'CURB-65 0–1 — Traitement ambulatoire envisageable'
        : s >= 1
        ? `CRB-65 = ${s}/4 — Évaluation hospitalière / bilan biologique recommandé`
        : 'CRB-65 = 0/4 — Traitement ambulatoire possible en l’absence d’autre critère de gravité';
      return {
        valid: true,
        primaryValue: `${s} / ${maxS}`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score ${isCurb ? 'CURB-65' : 'CRB-65'} : ${s}/${maxS} (${interp})`,
      };
    },
  },
  {
    id: 'crusade',
    title: 'Score CRUSADE (Risque hémorragique hospitalier sur SCA non ST+)',
    shortTitle: 'CRUSADE',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Prédiction du risque d’hémorragie majeure intrahospitalière au cours d’un syndrome coronarien aigu sans sus-décalage ST (Subherwal 2009).',
    keywords: ['crusade', 'sca', 'nstemi', 'hémorragie', 'saignement', 'antiagrégant'],
    fields: [
      { id: 'hte', label: 'Hématocrite basal (%)', type: 'number', unit: '%', min: 15, max: 65, defaultValue: 40 },
      { id: 'clcr', label: 'Clairance créatinine (Cockcroft mL/min)', type: 'number', unit: 'mL/min', min: 5, max: 200, defaultValue: 75 },
      { id: 'fc', label: 'Fréquence cardiaque à l’admission', type: 'number', unit: 'bpm', min: 30, max: 220, defaultValue: 80, patientPrefillKey: 'fc' },
      { id: 'pas', label: 'Pression artérielle systolique à l’admission', type: 'number', unit: 'mmHg', min: 50, max: 260, defaultValue: 130, patientPrefillKey: 'pas' },
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme (0)' }, { value: 'F', label: 'Femme (+8)' }], patientPrefillKey: 'sexe' },
      { id: 'ic', label: 'Signes d’insuffisance cardiaque à l’admission (+7 pts)', type: 'checkbox', defaultValue: false },
      { id: 'vasc', label: 'Antécédent vasculaire (AOMI ou AVC) (+6 pts)', type: 'checkbox', defaultValue: false },
      { id: 'diab', label: 'Diabète (+6 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score pondéré à 8 variables (1 à 100 points).',
    thresholdsText: '≤ 20 : Très faible (3,1 %) | 21–30 : Faible (5,5 %) | 31–40 : Modéré (8,6 %) | 41–50 : Élevé (11,9 %) | > 50 : Très élevé (19,5 %).',
    referenceText: 'Subherwal S et al. Baseline risk of major bleeding in non-ST-segment-elevation myocardial infarction: the CRUSADE Bleeding Score. Circulation. 2009.',
    calculate: (inputs) => {
      const hte = parseNum(inputs.hte) ?? 40;
      const cl = parseNum(inputs.clcr) ?? 75;
      const fc = parseNum(inputs.fc) ?? 80;
      const pas = parseNum(inputs.pas) ?? 130;

      let s = 0;
      if (hte < 31) s += 9;
      else if (hte <= 33.9) s += 7;
      else if (hte <= 36.9) s += 3;
      else if (hte <= 39.9) s += 2;

      if (cl <= 15) s += 39;
      else if (cl <= 30) s += 35;
      else if (cl <= 60) s += 28;
      else if (cl <= 90) s += 17;
      else if (cl <= 120) s += 7;

      if (fc >= 121) s += 11;
      else if (fc >= 111) s += 10;
      else if (fc >= 101) s += 8;
      else if (fc >= 91) s += 6;
      else if (fc >= 81) s += 3;
      else if (fc >= 71) s += 1;

      if (pas <= 90) s += 10;
      else if (pas <= 100) s += 8;
      else if (pas <= 120) s += 5;
      else if (pas <= 180) s += 1;
      else if (pas <= 200) s += 3;
      else s += 5;

      if (inputs.sexe === 'F') s += 8;
      if (isChecked(inputs.ic)) s += 7;
      if (isChecked(inputs.vasc)) s += 6;
      if (isChecked(inputs.diab)) s += 6;

      let riskLevel: RiskLevel = 'low';
      let interp = 'Risque très faible (≤ 20 — hémorragie ~3,1 %)';
      if (s > 50) { riskLevel = 'high'; interp = 'Risque TRÈS ÉLEVÉ (> 50 — hémorragie ~19,5 %)'; }
      else if (s >= 41) { riskLevel = 'high'; interp = 'Risque ÉLEVÉ (41–50 — hémorragie ~11,9 %)'; }
      else if (s >= 31) { riskLevel = 'moderate'; interp = 'Risque MODÉRÉ (31–40 — hémorragie ~8,6 %)'; }
      else if (s >= 21) { riskLevel = 'low'; interp = 'Risque FAIBLE (21–30 — hémorragie ~5,5 %)'; }

      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score CRUSADE : ${s} pts (${interp})`,
      };
    },
  },
  {
    id: 'cushman',
    title: 'Score de Cushman (Surveillance clinique du sevrage alcoolique)',
    shortTitle: 'Cushman',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Score clinique rapide utilisé en service hospitalier pour adapter les doses de benzodiazépines durant le sevrage éthylique (0 à 21).',
    keywords: ['cushman', 'sevrage', 'alcool', 'dt', 'tremblement', 'benzodiazépines'],
    fields: [
      { id: 'fc', label: 'Fréquence cardiaque (< 80 = 0, 80–100 = 1, 101–120 = 2, > 120 = 3)', type: 'number', unit: 'bpm', min: 35, max: 220, defaultValue: 85, patientPrefillKey: 'fc' },
      { id: 'fr', label: 'Fréquence respiratoire (< 16 = 0, 16–25 = 1, 26–35 = 2, > 35 = 3)', type: 'number', unit: 'cpm', min: 6, max: 60, defaultValue: 18, patientPrefillKey: 'fr' },
      { id: 'pas', label: 'PAS (≤ 135 = 0, 136–145 = 1, 146–155 = 2, > 155 = 3)', type: 'number', unit: 'mmHg', min: 50, max: 260, defaultValue: 125, patientPrefillKey: 'pas' },
      { id: 'trembl', label: 'Tremblements', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Aucun' }, { value: '1', label: '1 — Extrémités' }, { value: '2', label: '2 — Membres supérieurs' }, { value: '3', label: '3 — Généralisés' }] },
      { id: 'sueurs', label: 'Sueurs', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Aucune' }, { value: '1', label: '1 — Paumes des mains' }, { value: '2', label: '2 — Paumes et front' }, { value: '3', label: '3 — Profuses généralisées' }] },
      { id: 'agitation', label: 'Agitation', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Aucune' }, { value: '1', label: '1 — Discrète' }, { value: '2', label: '2 — Modérée' }, { value: '3', label: '3 — Incontrôlable / Délirante' }] },
      { id: 'sensoriel', label: 'Troubles sensoriels (hallucinations / angoisse)', type: 'select', defaultValue: '0', options: [{ value: '0', label: '0 — Aucun' }, { value: '1', label: '1 — Gêne bruit / lumière / prurit' }, { value: '2', label: '2 — Hallucinations critiquées' }, { value: '3', label: '3 — Hallucinations non critiquées / confusion' }] },
    ],
    formulaText: '7 paramètres cotés de 0 à 3 (score total de 0 à 21).',
    thresholdsText: '≤ 7 : Sevrage contrôlé | 8–14 : Sevrage modéré (majorer benzodiazépine) | ≥ 15 : Sevrage sévère / pré-DT (protocole IV / surveillance continue).',
    referenceText: 'Cushman P Jr et al. Alcohol withdrawal syndrome: clinical management with lofexidine. Alcohol Clin Exp Res. 1985.',
    calculate: (inputs) => {
      const fc = parseNum(inputs.fc) ?? 80;
      const fr = parseNum(inputs.fr) ?? 16;
      const pas = parseNum(inputs.pas) ?? 125;
      const pFc = fc > 120 ? 3 : fc > 100 ? 2 : fc >= 80 ? 1 : 0;
      const pFr = fr > 35 ? 3 : fr >= 26 ? 2 : fr >= 16 ? 1 : 0;
      const pPas = pas > 155 ? 3 : pas >= 146 ? 2 : pas >= 136 ? 1 : 0;
      const s =
        pFc +
        pFr +
        pPas +
        Number(inputs.trembl || 0) +
        Number(inputs.sueurs || 0) +
        Number(inputs.agitation || 0) +
        Number(inputs.sensoriel || 0);
      const riskLevel: RiskLevel = s >= 15 ? 'high' : s >= 8 ? 'moderate' : 'low';
      const interp =
        s >= 15
          ? 'Score ≥ 15 — Sevrage SÉVÈRE (risque majeur de Delirium Tremens)'
          : s >= 8
          ? 'Score 8–14 — Sevrage modéré (dose supplémentaire de benzodiazépine)'
          : 'Score ≤ 7 — Sevrage bien contrôlé';
      return {
        valid: true,
        primaryValue: `${s} / 21`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Cushman : ${s}/21 (${interp})`,
      };
    },
  },

  // =========================================================================
  // D (25)
  // =========================================================================
  {
    id: 'dakar_tetanos',
    title: 'Score de Dakar (Gravité et pronostic du tétanos)',
    shortTitle: 'Score de Dakar',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Score pronostique de mortalité du tétanos généralisé sur 6 critères simples (0 à 6).',
    keywords: ['dakar', 'tétanos', 'trismus', 'infectiologie', 'réanimation'],
    fields: [
      { id: 'incub', label: '1. Durée d’incubation < 7 jours (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'invas', label: '2. Durée d’invasion (trismus → spasmes) < 2 jours (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'porte', label: '3. Porte d’entrée : ombilicale, utérine, brûlure, fracture ouverte, injection IM (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'parox', label: '4. Paroxysmes généralisés présents (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'temp', label: '5. Température > 38,4 °C (+1 pt)', type: 'number', unit: '°C', min: 34, max: 43, step: 0.1, defaultValue: 37.5, patientPrefillKey: 'temp' },
      { id: 'fc', label: '6. Tachycardie > 120 bpm adulte (> 150 bpm nouveau-né) (+1 pt)', type: 'number', unit: 'bpm', min: 30, max: 240, defaultValue: 95, patientPrefillKey: 'fc' },
    ],
    formulaText: '1 point par critère péjoratif (0 à 6).',
    thresholdsText: '0–1 : Forme fruste (mortalité < 10 %) | 2–3 : Gravité modérée (mortalité 10–50 %) | 4–6 : Forme gravissime (mortalité > 50–80 %).',
    referenceText: 'Veronesi R et al. / Conférence internationale sur le tétanos, Dakar 1975.',
    calculate: (inputs) => {
      const temp = parseNum(inputs.temp) ?? 37.5;
      const fc = parseNum(inputs.fc) ?? 95;
      const s =
        (isChecked(inputs.incub) ? 1 : 0) +
        (isChecked(inputs.invas) ? 1 : 0) +
        (isChecked(inputs.porte) ? 1 : 0) +
        (isChecked(inputs.parox) ? 1 : 0) +
        (temp > 38.4 ? 1 : 0) +
        (fc > 120 ? 1 : 0);
      const riskLevel: RiskLevel = s >= 4 ? 'high' : s >= 2 ? 'moderate' : 'low';
      const interp =
        s >= 4
          ? 'Score 4–6 — Tétanos GRAVISSIME (admission réanimation, sérothérapie, contrôle voies aériennes)'
          : s >= 2
          ? 'Score 2–3 — Gravité modérée à sévère (mortalité ~10–50 %)'
          : 'Score 0–1 — Forme fruste (mortalité < 10 %)';
      return {
        valid: true,
        primaryValue: `${s} / 6`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score de Dakar (Tétanos) : ${s}/6 (${interp})`,
      };
    },
  },
  {
    id: 'dapt',
    title: 'Score DAPT (Prolongation de la bithérapie antiplaquettaire > 12 mois)',
    shortTitle: 'Score DAPT',
    category: 'cardio_vasculaire',
    type: 'criteria',
    supportsVitalAutoFill: true,
    description: 'Balance bénéfice ischémique / risque hémorragique pour décider la poursuite d’une DAPT de 12 à 30 mois post-stent.',
    keywords: ['dapt', 'stent', 'angioplastie', 'bithérapie', 'antiplaquettaire', 'clopidogrel', 'ticagrelor'],
    fields: [
      { id: 'age', label: 'Âge (< 65 : 0 | 65–74 : −1 | ≥ 75 : −2)', type: 'number', unit: 'ans', min: 18, max: 110, defaultValue: 62, patientPrefillKey: 'age' },
      { id: 'tabac', label: 'Tabagisme actif ou récent (< 2 ans) (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'diab', label: 'Diabète sucré (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'idm_pres', label: 'IDM lors de l’angioplastie index (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'idm_atcd', label: 'Antécédent d’IDM ou d’angioplastie (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'paclitaxel', label: 'Stent à élution de paclitaxel (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'diam3', label: 'Diamètre du stent < 3 mm (+1 pt)', type: 'checkbox', defaultValue: false },
      { id: 'ic', label: 'Insuffisance cardiaque ou FEVG < 30 % (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'pont_veineux', label: 'Angioplastie sur greffon veineux saphène (+2 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de −2 à +10 points.',
    thresholdsText: '< 2 : Arrêt DAPT à 12 mois préférable (risque hémorragique > bénéfice ischémique) | ≥ 2 : Bénéfice net en faveur de la prolongation à 30 mois.',
    referenceText: 'Yeh RW et al. Development and Validation of a Prediction Rule for Benefit and Harm of Dual Antiplatelet Therapy Beyond 1 Year After PCI. JAMA. 2016.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age) ?? 62;
      let s = age >= 75 ? -2 : age >= 65 ? -1 : 0;
      ['tabac', 'diab', 'idm_pres', 'idm_atcd', 'paclitaxel', 'diam3'].forEach((k) => {
        if (isChecked(inputs[k])) s += 1;
      });
      if (isChecked(inputs.ic)) s += 2;
      if (isChecked(inputs.pont_veineux)) s += 2;
      const riskLevel: RiskLevel = s >= 2 ? 'normal' : 'moderate';
      return {
        valid: true,
        primaryValue: `${s} pts`,
        interpretation: s >= 2 ? 'Score ≥ 2 — Bénéfice net favorable à la prolongation de la DAPT au-delà de 12 mois' : 'Score < 2 — Arrêt de la bithérapie à 12 mois généralement préféré (risque hémorragique supérieur)',
        riskLevel,
        clinicalSummaryLine: `Score DAPT : ${s} pts (${s >= 2 ? 'prolongation > 12 mois favorable' : 'arrêt à 12 mois préféré'})`,
      };
    },
  },
  {
    id: 'das28',
    title: 'Score DAS 28 (Activité de la Polyarthrite Rhumatoïde — VS ou CRP)',
    shortTitle: 'DAS 28',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Calcul de l’activité inflammatoire de la polyarthrite rhumatoïde sur 28 articulations (NAD, NAG, EVA patient, VS ou CRP).',
    keywords: ['das28', 'polyarthrite rhumatoïde', 'rhumatologie', 'crp', 'vs', 'nad', 'nag'],
    variants: [
      { value: 'crp', label: 'DAS28-CRP' },
      { value: 'vs', label: 'DAS28-VS' },
    ],
    fields: [
      { id: 'nad', label: 'Nombre d’articulations douloureuses (NAD sur 28)', type: 'number', min: 0, max: 28, defaultValue: 4 },
      { id: 'nag', label: 'Nombre d’articulations gonflées (NAG sur 28)', type: 'number', min: 0, max: 28, defaultValue: 2 },
      { id: 'eva', label: 'Évaluation globale par le patient (EVA 0–100 mm)', type: 'number', unit: 'mm', min: 0, max: 100, defaultValue: 35 },
      { id: 'bio', label: 'CRP (mg/L) si DAS28-CRP  OU  VS 1re heure (mm) si DAS28-VS', type: 'number', min: 0.1, max: 300, step: 0.1, defaultValue: 12 },
    ],
    formulaText: 'DAS28-VS = 0,56×√NAD + 0,28×√NAG + 0,70×ln(VS) + 0,014×EVA | DAS28-CRP = 0,56×√NAD + 0,28×√NAG + 0,36×ln(CRP+1) + 0,014×EVA + 0,96.',
    thresholdsText: '< 2,6 : Rémission | 2,6–3,2 : Activité faible | > 3,2–5,1 : Activité modérée | > 5,1 : Activité élevée.',
    referenceText: 'Prevoo ML et al. Modified disease activity scores that include twenty-eight-joint counts. Arthritis Rheum. 1995.',
    calculate: (inputs, variant = 'crp') => {
      const nad = parseNum(inputs.nad);
      const nag = parseNum(inputs.nag);
      const eva = parseNum(inputs.eva);
      const bio = parseNum(inputs.bio);
      if (nad === null || nag === null || eva === null || !bio || bio <= 0) return invalidResult('Renseigner NAD, NAG, EVA et VS/CRP.');
      const das =
        variant === 'vs'
          ? 0.56 * Math.sqrt(nad) + 0.28 * Math.sqrt(nag) + 0.7 * Math.log(bio) + 0.014 * eva
          : 0.56 * Math.sqrt(nad) + 0.28 * Math.sqrt(nag) + 0.36 * Math.log(bio + 1) + 0.014 * eva + 0.96;
      const riskLevel: RiskLevel = das > 5.1 ? 'high' : das > 3.2 ? 'moderate' : das >= 2.6 ? 'low' : 'normal';
      const interp =
        das > 5.1
          ? 'Activité ÉLEVÉE (> 5,1)'
          : das > 3.2
          ? 'Activité MODÉRÉE (3,2 – 5,1)'
          : das >= 2.6
          ? 'Activité FAIBLE (2,6 – 3,2)'
          : 'Rémission (< 2,6)';
      return {
        valid: true,
        primaryValue: roundNum(das, 2),
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `DAS28-${variant.toUpperCase()} : ${roundNum(das, 2)} (${interp})`,
      };
    },
  },
  {
    id: 'dasi',
    title: 'Index DASI (Duke Activity Status Index — Capacité fonctionnelle / METs)',
    shortTitle: 'DASI (METs)',
    category: 'cardio_vasculaire',
    type: 'criteria',
    description: 'Estimation de la capacité fonctionnelle cardiovasculaire pré-opératoire et de la VO2max en METs (Hlatky 1989).',
    keywords: ['dasi', 'mets', 'vo2', 'capacité fonctionnelle', 'préopératoire', 'cardiologie'],
    fields: [
      { id: 'i1', label: '1. Prendre soin de soi (manger, s’habiller, toilette) (+2,75)', type: 'checkbox', defaultValue: true },
      { id: 'i2', label: '2. Marcher à l’intérieur de la maison (+1,75)', type: 'checkbox', defaultValue: true },
      { id: 'i3', label: '3. Marcher 100–200 m en terrain plat (+2,75)', type: 'checkbox', defaultValue: true },
      { id: 'i4', label: '4. Monter 1 étage d’escaliers ou marcher en côte (+5,50)', type: 'checkbox', defaultValue: true },
      { id: 'i5', label: '5. Courir sur une courte distance (+8,00)', type: 'checkbox', defaultValue: false },
      { id: 'i6', label: '6. Travaux ménagers légers (poussière, vaisselle) (+2,70)', type: 'checkbox', defaultValue: true },
      { id: 'i7', label: '7. Travaux ménagers moyens (aspirateur, balayer, courses) (+3,50)', type: 'checkbox', defaultValue: true },
      { id: 'i8', label: '8. Travaux ménagers lourds (frotter sols, porter meubles) (+8,00)', type: 'checkbox', defaultValue: false },
      { id: 'i9', label: '9. Jardinage léger/moyen (tondre, ramasser feuilles) (+4,50)', type: 'checkbox', defaultValue: false },
      { id: 'i10', label: '10. Avoir des relations sexuelles (+5,25)', type: 'checkbox', defaultValue: false },
      { id: 'i11', label: '11. Loisirs modérés (golf, danse, tennis double) (+6,00)', type: 'checkbox', defaultValue: false },
      { id: 'i12', label: '12. Sports intenses (natation, tennis simple, foot, course) (+7,50)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'DASI (0–58,2) = Σ poids. VO2pic = 0,43 × DASI + 9,6 (mL/kg/min). METs = VO2pic / 3,5.',
    thresholdsText: 'DASI ≥ 34 (ou ≥ 4 METs) : bonne tolérance à l’effort pré-opératoire (< 4 METs = risque cardiovasculaire péri-opératoire accru).',
    referenceText: 'Hlatky MA et al. A brief self-administered questionnaire to determine functional capacity (DASI). Am J Cardiol. 1989.',
    calculate: (inputs) => {
      const weights = [2.75, 1.75, 2.75, 5.5, 8.0, 2.7, 3.5, 8.0, 4.5, 5.25, 6.0, 7.5];
      let dasi = 0;
      weights.forEach((w, idx) => {
        if (isChecked(inputs[`i${idx + 1}`])) dasi += w;
      });
      const vo2 = 0.43 * dasi + 9.6;
      const mets = vo2 / 3.5;
      const riskLevel: RiskLevel = mets < 4 ? 'high' : dasi < 34 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(mets, 1)} METs`,
        unit: 'METs',
        interpretation: `DASI : ${roundNum(dasi, 2)} / 58,2 | VO2pic estimée : ${roundNum(vo2, 1)} mL/kg/min (${mets >= 4 ? '≥ 4 METs : capacité conservée' : '< 4 METs : tolérance limitée'})`,
        riskLevel,
        metrics: [
          { label: 'Score DASI', value: `${roundNum(dasi, 2)} / 58,2` },
          { label: 'VO2pic estimée', value: `${roundNum(vo2, 1)} mL/kg/min` },
        ],
        clinicalSummaryLine: `Index DASI : ${roundNum(dasi, 1)} pts → ${roundNum(mets, 1)} METs (VO2 ${roundNum(vo2, 1)} mL/kg/min)`,
      };
    },
  },
  {
    id: 'datation_lcc',
    title: 'Datation de la grossesse par la Longueur Cranio-Caudale (LCC — Robinson)',
    shortTitle: 'Datation LCC',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Estimation de l’âge gestationnel au 1er trimestre (7 à 14 SA) par la formule échographique de Robinson & Fleming à partir de la LCC.',
    keywords: ['lcc', 'robinson', 'datation', 'grossesse', 'échographie', 't1', 'obstétrique'],
    fields: [
      { id: 'lcc', label: 'Longueur cranio-caudale (LCC)', type: 'number', unit: 'mm', min: 5, max: 100, step: 0.5, defaultValue: 55 },
    ],
    formulaText: 'Âge gestationnel (jours) = 8,052 × √(LCC × 1,037) + 23,73 (Robinson & Fleming 1975).',
    thresholdsText: 'Validée entre 45 mm et 84 mm (11 à 13 SA+6, précision ± 3–5 jours). Référence CFEF / CNGOF.',
    referenceText: 'Robinson HP, Fleming JE. A critical evaluation of sonar crown-rump length measurements. Br J Obstet Gynaecol. 1975.',
    calculate: (inputs) => {
      const lcc = parseNum(inputs.lcc);
      if (!lcc || lcc < 5 || lcc > 100) return invalidResult('Saisir une LCC comprise entre 5 et 100 mm.');
      const joursTotal = Math.round(8.052 * Math.sqrt(lcc * 1.037) + 23.73);
      const sa = Math.floor(joursTotal / 7);
      const j = joursTotal % 7;
      return {
        valid: true,
        primaryValue: `${sa} SA + ${j} j`,
        interpretation: `Âge gestationnel estimé (Robinson) pour LCC = ${lcc} mm (${joursTotal} jours d’aménorrhée)`,
        riskLevel: lcc >= 45 && lcc <= 84 ? 'normal' : 'info',
        clinicalSummaryLine: `Datation échographique (LCC ${lcc} mm, Robinson) : ${sa} SA + ${j} j`,
      };
    },
  },
  {
    id: 'debit_perfusion',
    title: 'Débit de Perfusion IV (gouttes/min ↔ mL/h)',
    shortTitle: 'Débit perfusion',
    category: 'acces_veineux',
    type: 'numeric',
    description: 'Calcul rapide du débit horaire et du nombre de gouttes par minute selon le perfuseur (standard 20 gttes/mL, pédiatrique 60, transfusion 15).',
    keywords: ['débit', 'perfusion', 'gouttes', 'ml/h', 'perfuseur', 'infirmier'],
    fields: [
      { id: 'vol', label: 'Volume à perfuser', type: 'number', unit: 'mL', min: 10, max: 10000, defaultValue: 500 },
      { id: 'duree_h', label: 'Durée prévue', type: 'number', unit: 'heures', min: 0.25, max: 72, step: 0.25, defaultValue: 4 },
      { id: 'calibre', label: 'Calibre du perfuseur', type: 'select', defaultValue: '20', options: [{ value: '20', label: 'Standard solutés (20 gouttes/mL)' }, { value: '60', label: 'Micro-perfuseur pédiatrique (60 gouttes/mL)' }, { value: '15', label: 'Transfuseur sang (15 gouttes/mL)' }] },
    ],
    formulaText: 'Débit (mL/h) = Volume / Durée (h). Gouttes/min = (Volume × Facteur gouttes) / (Durée_h × 60).',
    thresholdsText: 'Arrondir au nombre entier de gouttes par minute le plus proche.',
    referenceText: 'Soins infirmiers et calculs de doses hospitaliers.',
    calculate: (inputs) => {
      const vol = parseNum(inputs.vol);
      const h = parseNum(inputs.duree_h);
      const fac = Number(inputs.calibre || 20);
      if (!vol || !h || vol <= 0 || h <= 0) return invalidResult('Volume et durée doivent être > 0.');
      const mlh = vol / h;
      const gttes = (vol * fac) / (h * 60);
      return {
        valid: true,
        primaryValue: `${Math.round(gttes)} gttes/min`,
        unit: 'gttes/min',
        interpretation: `Soit ${roundNum(mlh, 1)} mL/h sur perfuseur ${fac} gttes/mL (${roundNum(gttes, 1)} gttes/min)`,
        riskLevel: 'info',
        metrics: [
          { label: 'Pompe / Volumétrique', value: `${roundNum(mlh, 1)} mL/h` },
          { label: 'Par excès/défaut', value: `${Math.round(gttes)} gttes/min` },
        ],
        clinicalSummaryLine: `Débit perfusion (${vol} mL sur ${h} h) : ${roundNum(mlh, 1)} mL/h = ${Math.round(gttes)} gttes/min`,
      };
    },
  },
  {
    id: 'debit_transfusion',
    title: 'Débit de Transfusion (CGR / PFC / Concentrés plaquettaires)',
    shortTitle: 'Débit transfusion',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Calcul du débit initial de surveillance (15 premières minutes) puis du débit d’entretien pour une poche PSL (CGR ~280 mL, PFC ~220 mL).',
    keywords: ['transfusion', 'cgr', 'pfc', 'plaquettes', 'débit', 'gouttes', 'psl'],
    fields: [
      { id: 'vol', label: 'Volume de la poche PSL', type: 'number', unit: 'mL', min: 20, max: 600, defaultValue: 280 },
      { id: 'duree_min', label: 'Durée totale souhaitée (max 3–4 h pour CGR)', type: 'number', unit: 'min', min: 15, max: 240, defaultValue: 120 },
      { id: 'facteur', label: 'Transfuseur (standard 15 gouttes/mL)', type: 'number', unit: 'gttes/mL', min: 10, max: 60, defaultValue: 15 },
    ],
    formulaText: 'Débit initial 15 min : ≤ 2 mL/min (~30 gttes/min, à adapter). Débit restant = Volume_restant / (Durée − 15 min).',
    thresholdsText: 'Ne jamais dépasser 4 heures de passage pour un CGR. Surveillance rapprochée TA/FC/T° à T0, T+15 min, fin de poche.',
    referenceText: 'HAS — Transfusion de globules rouges homologues : produits, indications, modalités pratiques.',
    calculate: (inputs) => {
      const vol = parseNum(inputs.vol);
      const dur = parseNum(inputs.duree_min);
      const fac = parseNum(inputs.facteur) ?? 15;
      if (!vol || !dur || dur < 20) return invalidResult('Renseigner un volume et une durée ≥ 20 min.');
      const volInit = Math.min(vol * 0.2, 2 * 15); // 2 mL/min x 15 min = 30 mL
      const gttesInit = (volInit / 15) * fac;
      const volRest = Math.max(0, vol - volInit);
      const durRest = dur - 15;
      const mlhRest = (volRest / durRest) * 60;
      const gttesRest = (volRest / durRest) * fac;
      return {
        valid: true,
        primaryValue: `${Math.round(gttesRest)} gttes/min`,
        unit: 'gttes/min',
        interpretation: `15 premières min : ~${Math.round(gttesInit)} gttes/min (${roundNum(volInit / 15, 1)} mL/min) puis ${Math.round(gttesRest)} gttes/min (${roundNum(mlhRest, 0)} mL/h)`,
        riskLevel: 'info',
        clinicalSummaryLine: `Débit transfusion (${vol} mL en ${dur} min) : ${Math.round(gttesInit)} gttes/min (15 min) puis ${Math.round(gttesRest)} gttes/min (${roundNum(mlhRest, 0)} mL/h)`,
      };
    },
  },
  {
    id: 'peak_flow_adulte',
    title: 'Débit Expiratoire de Pointe (Peak-Flow théorique Adulte — Nunn & Gregg)',
    shortTitle: 'DEP Adulte',
    category: 'pneumo_sommeil',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul du DEP théorique adulte et comparaison avec le DEP mesuré (asthme aigu grave si < 30–50 %).',
    keywords: ['dep', 'peak flow', 'débit expiratoire de pointe', 'asthme', 'nunn', 'gregg'],
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 15, max: 95, defaultValue: 35, patientPrefillKey: 'age' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 130, max: 215, defaultValue: 175 },
      { id: 'mesure', label: 'DEP mesuré au débitmètre (optionnel)', type: 'number', unit: 'L/min', min: 30, max: 900, defaultValue: 450 },
    ],
    formulaText: 'Formules de Nunn & Gregg (1989) : Homme = exp(0,544×ln(Âge) − 0,0151×Âge − 74,7/Taille_cm + 5,48) | Femme = exp(0,376×ln(Âge) − 0,0120×Âge − 58,8/Taille_cm + 5,63) [ou équivalents standardisés L/min].',
    thresholdsText: '≥ 80 % théorique : zone verte | 50–79 % : zone orange (crise modérée) | < 50 % (ou < 150 L/min) : Asthme aigu grave.',
    referenceText: 'Nunn AJ, Gregg I. New regression equations for predicting peak expiratory flow in adults. BMJ. 1989;298(6680):1068-1070.',
    calculate: (inputs) => {
      const age = parseNum(inputs.age);
      const taille = parseNum(inputs.taille);
      const mesure = parseNum(inputs.mesure);
      if (!age || !taille || age < 15 || taille < 120) return invalidResult('Renseigner âge (≥ 15 ans) et taille (cm).');
      const isF = inputs.sexe === 'F';
      const theo = isF
        ? Math.exp(0.376 * Math.log(age) - 0.012 * age - 58.8 / taille + 5.63)
        : Math.exp(0.544 * Math.log(age) - 0.0151 * age - 74.7 / taille + 5.48);
      if (!mesure) {
        return {
          valid: true,
          primaryValue: `${Math.round(theo)} L/min`,
          unit: 'L/min',
          interpretation: `DEP théorique Nunn & Gregg : ${Math.round(theo)} L/min`,
          riskLevel: 'info',
          clinicalSummaryLine: `DEP théorique adulte : ${Math.round(theo)} L/min`,
        };
      }
      const pct = (mesure / theo) * 100;
      const riskLevel: RiskLevel = pct < 50 ? 'high' : pct < 80 ? 'moderate' : 'normal';
      const interp =
        pct < 33
          ? `${roundNum(pct, 0)} % de la théorique — Asthme aigu GRAVISSIME (< 33 %)`
          : pct < 50
          ? `${roundNum(pct, 0)} % de la théorique — Asthme aigu GRAVE (< 50 %)`
          : pct < 80
          ? `${roundNum(pct, 0)} % de la théorique — Exacerbation modérée (50–79 %)`
          : `${roundNum(pct, 0)} % de la théorique — DEP satisfaisant (≥ 80 %)`;
      return {
        valid: true,
        primaryValue: `${roundNum(pct, 0)} % (${Math.round(mesure)} / ${Math.round(theo)})`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `DEP : ${Math.round(mesure)} L/min soit ${roundNum(pct, 0)} % du théorique (${Math.round(theo)} L/min)`,
      };
    },
  },
  {
    id: 'peak_flow_pedia',
    title: 'Débit Expiratoire de Pointe Pédiatrique (Peak-Flow Enfant — Godfrey)',
    shortTitle: 'DEP Enfant',
    category: 'pediatrie_obstetrique',
    type: 'numeric',
    description: 'Estimation du DEP théorique chez l’enfant selon la taille (formule de Godfrey / Polgar).',
    keywords: ['dep', 'peak flow', 'pédiatrie', 'enfant', 'asthme', 'godfrey'],
    fields: [
      { id: 'taille', label: 'Taille de l’enfant', type: 'number', unit: 'cm', min: 90, max: 185, defaultValue: 130 },
      { id: 'mesure', label: 'DEP mesuré (optionnel)', type: 'number', unit: 'L/min', min: 30, max: 700, defaultValue: 220 },
    ],
    formulaText: 'DEP théorique (L/min) = 5,3 × Taille (cm) − 433 (Godfrey, valide 100–175 cm).',
    thresholdsText: '< 50 % du théorique ou du meilleur DEP personnel : crise d’asthme grave.',
    referenceText: 'Godfrey S et al. Peak expiratory flow rate in children (Br J Dis Chest 1970).',
    calculate: (inputs) => {
      const taille = parseNum(inputs.taille);
      const mesure = parseNum(inputs.mesure);
      if (!taille || taille < 90) return invalidResult('Taille minimale recommandée : 90 cm.');
      const theo = Math.max(60, 5.3 * taille - 433);
      if (!mesure) {
        return {
          valid: true,
          primaryValue: `${Math.round(theo)} L/min`,
          unit: 'L/min',
          interpretation: `DEP théorique pédiatrique : ${Math.round(theo)} L/min`,
          riskLevel: 'info',
          clinicalSummaryLine: `DEP théorique enfant (${taille} cm) : ${Math.round(theo)} L/min`,
        };
      }
      const pct = (mesure / theo) * 100;
      const riskLevel: RiskLevel = pct < 50 ? 'high' : pct < 80 ? 'moderate' : 'normal';
      return {
        valid: true,
        primaryValue: `${roundNum(pct, 0)} % (${Math.round(mesure)} / ${Math.round(theo)})`,
        interpretation: pct < 50 ? 'Crise sévère (< 50 % théorique)' : pct < 80 ? 'Crise modérée (50–79 %)' : 'DEP normal (≥ 80 %)',
        riskLevel,
        clinicalSummaryLine: `DEP enfant : ${Math.round(mesure)} L/min (${roundNum(pct, 0)} % théorique ${Math.round(theo)} L/min)`,
      };
    },
  },
  {
    id: 'debit_pse',
    title: 'Débit P.S.E. Standard (mg/h ↔ mL/h)',
    shortTitle: 'Débit PSE',
    category: 'acces_veineux',
    type: 'numeric',
    description: 'Calcul du débit d’un pousse-seringue électrique (mL/h) à partir de la quantité diluée dans la seringue et de la posologie prescrite.',
    keywords: ['pse', 'pousse-seringue', 'débit', 'ml/h', 'dilution', 'morphine', 'insuline', 'héparine'],
    fields: [
      { id: 'qte_seringue', label: 'Quantité de principe actif dans la seringue', type: 'number', unit: 'mg / UI', min: 0.1, max: 100000, step: 'any', defaultValue: 50 },
      { id: 'vol_seringue', label: 'Volume total de la seringue', type: 'number', unit: 'mL', min: 5, max: 100, defaultValue: 50 },
      { id: 'poso_h', label: 'Posologie prescrite par heure', type: 'number', unit: 'mg/h ou UI/h', min: 0.01, max: 50000, step: 'any', defaultValue: 2 },
    ],
    formulaText: 'Concentration (C) = Quantité / Volume_seringue (mg/mL). Débit (mL/h) = Posologie_horaire / C.',
    thresholdsText: 'Vérifier systématiquement la concordance d’unités (mg vs µg vs UI) entre la seringue et la prescription.',
    referenceText: 'Protocoles de dilution en réanimation et anesthésie.',
    calculate: (inputs) => {
      const q = parseNum(inputs.qte_seringue);
      const v = parseNum(inputs.vol_seringue);
      const p = parseNum(inputs.poso_h);
      if (!q || !v || !p || q <= 0 || v <= 0 || p <= 0) return invalidResult('Toutes les valeurs doivent être strictement positives.');
      const conc = q / v;
      const mlh = p / conc;
      const dureeH = v / mlh;
      return {
        valid: true,
        primaryValue: `${roundNum(mlh, 2)} mL/h`,
        unit: 'mL/h',
        interpretation: `Concentration : ${roundNum(conc, 3)} unité/mL | Autonomie de la seringue : ${roundNum(dureeH, 1)} h`,
        riskLevel: 'info',
        metrics: [
          { label: 'Concentration', value: `${roundNum(conc, 3)} /mL` },
          { label: 'Durée seringue', value: `${roundNum(dureeH, 1)} h` },
        ],
        clinicalSummaryLine: `PSE (${q} dans ${v} mL à ${p}/h) : débit ${roundNum(mlh, 2)} mL/h`,
      };
    },
  },
  {
    id: 'debit_pse_vasoactive',
    title: 'Débit P.S.E. Drogue Vasoactive (µg/kg/min ↔ mL/h)',
    shortTitle: 'PSE Vasoactive',
    category: 'urgences_rea',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Conversion entre posologie pondérale (µg/kg/min ou mg/h) et vitesse de seringue électrique (mL/h) pour Noradrénaline, Adrénaline, Dopamine, Dobutamine.',
    keywords: ['noradrénaline', 'adrénaline', 'dobutamine', 'pse', 'vasopresseur', 'catécholamine', 'réanimation'],
    variants: [
      { value: 'dose_to_mlh', label: 'Calculer vitesse (mL/h) depuis posologie (µg/kg/min)' },
      { value: 'mlh_to_dose', label: 'Calculer posologie (µg/kg/min) depuis vitesse (mL/h)' },
    ],
    fields: [
      { id: 'poids', label: 'Poids du patient', type: 'number', unit: 'kg', min: 2, max: 250, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'mg_seringue', label: 'Quantité de drogue dans la seringue (mg)', type: 'number', unit: 'mg', min: 0.5, max: 1000, step: 0.5, defaultValue: 16 },
      { id: 'vol_seringue', label: 'Volume total de la seringue', type: 'number', unit: 'mL', min: 10, max: 100, defaultValue: 48 },
      { id: 'input_val', label: 'Valeur connue (µg/kg/min OU mL/h selon variante)', type: 'number', step: 'any', min: 0.01, max: 500, defaultValue: 0.2 },
    ],
    formulaText: 'mg/h = (µg/kg/min × Poids × 60) / 1000. Débit (mL/h) = mg/h / Concentration (mg/mL).',
    thresholdsText: 'Vérifier tartrate vs base pour la noradrénaline selon les protocoles locaux (ex. 16 mg/48 mL = 0,333 mg/mL ou 8 mg/50 mL).',
    referenceText: 'SRLF / SFAR — Administration des catécholamines en réanimation.',
    calculate: (inputs, variant = 'dose_to_mlh') => {
      const poids = parseNum(inputs.poids);
      const mg = parseNum(inputs.mg_seringue);
      const vol = parseNum(inputs.vol_seringue);
      const val = parseNum(inputs.input_val);
      if (!poids || !mg || !vol || !val || val <= 0) return invalidResult('Toutes les valeurs doivent être strictement positives.');
      const concMgMl = mg / vol;
      if (variant === 'mlh_to_dose') {
        const mgH = val * concMgMl;
        const ugKgMin = (mgH * 1000) / (poids * 60);
        return {
          valid: true,
          primaryValue: `${roundNum(ugKgMin, 3)} µg/kg/min`,
          unit: 'µg/kg/min',
          interpretation: `Équivaut à ${roundNum(mgH, 2)} mg/h (concentration ${roundNum(concMgMl, 3)} mg/mL)`,
          riskLevel: ugKgMin >= 0.5 ? 'high' : ugKgMin >= 0.2 ? 'moderate' : 'info',
          clinicalSummaryLine: `PSE vasoactive (${val} mL/h, ${mg} mg/${vol} mL, ${poids} kg) : ${roundNum(ugKgMin, 3)} µg/kg/min (${roundNum(mgH, 2)} mg/h)`,
        };
      }
      const mgH = (val * poids * 60) / 1000;
      const mlh = mgH / concMgMl;
      return {
        valid: true,
        primaryValue: `${roundNum(mlh, 2)} mL/h`,
        unit: 'mL/h',
        interpretation: `Soit ${roundNum(mgH, 2)} mg/h (concentration ${roundNum(concMgMl, 3)} mg/mL)`,
        riskLevel: val >= 0.5 ? 'high' : val >= 0.2 ? 'moderate' : 'info',
        clinicalSummaryLine: `PSE vasoactive (${val} µg/kg/min, ${poids} kg, ${mg} mg/${vol} mL) : ${roundNum(mlh, 2)} mL/h (${roundNum(mgH, 2)} mg/h)`,
      };
    },
  },
  {
    id: 'debit_pse_poids_temps',
    title: 'Débit P.S.E. Poids & Temps (mg/kg/h, µg/kg/h ou µg/kg/min)',
    shortTitle: 'PSE Poids/Temps',
    category: 'acces_veineux',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calculateur universel de débit PSE pondéral pour antalgiques, sédation, héparine ou antibiotiques continus.',
    keywords: ['pse', 'poids', 'temps', 'mg/kg/h', 'µg/kg/h', 'sédation', 'sufentanil'],
    fields: [
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 1, max: 250, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'qte_mg', label: 'Quantité totale dans la seringue (mg)', type: 'number', unit: 'mg', min: 0.01, max: 50000, step: 'any', defaultValue: 250 },
      { id: 'vol_ml', label: 'Volume total seringue (mL)', type: 'number', unit: 'mL', min: 5, max: 100, defaultValue: 50 },
      { id: 'unite_poso', label: 'Unité de la posologie prescrite', type: 'select', defaultValue: 'mg_kg_h', options: [{ value: 'mg_kg_h', label: 'mg / kg / heure' }, { value: 'ug_kg_h', label: 'µg / kg / heure' }, { value: 'mg_kg_j', label: 'mg / kg / 24h' }] },
      { id: 'poso', label: 'Posologie prescrite', type: 'number', step: 'any', min: 0.001, max: 10000, defaultValue: 1 },
    ],
    formulaText: 'Débit (mL/h) = [Dose horaire totale (mg/h)] / [Concentration (mg/mL)].',
    thresholdsText: 'Vérifier l’unité (mg vs µg) et le volume final après dilution.',
    referenceText: 'Calculs de débit hospitaliers et réanimation.',
    calculate: (inputs) => {
      const p = parseNum(inputs.poids);
      const q = parseNum(inputs.qte_mg);
      const v = parseNum(inputs.vol_ml);
      const poso = parseNum(inputs.poso);
      if (!p || !q || !v || !poso) return invalidResult('Renseigner tous les paramètres.');
      const conc = q / v; // mg/mL
      let mgH = poso * p;
      if (inputs.unite_poso === 'ug_kg_h') mgH = (poso * p) / 1000;
      else if (inputs.unite_poso === 'mg_kg_j') mgH = (poso * p) / 24;
      const mlh = mgH / conc;
      return {
        valid: true,
        primaryValue: `${roundNum(mlh, 2)} mL/h`,
        unit: 'mL/h',
        interpretation: `Dose horaire : ${roundNum(mgH, 3)} mg/h | Autonomie seringue : ${roundNum(v / mlh, 1)} h`,
        riskLevel: 'info',
        clinicalSummaryLine: `PSE pondéral : ${roundNum(mlh, 2)} mL/h (${roundNum(mgH, 2)} mg/h)`,
      };
    },
  },
  {
    id: 'deficit_eau_libre',
    title: 'Déficit en Eau Libre (Hypernatrémie)',
    shortTitle: 'Déficit eau libre',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Estimation du déficit hydrique pur au cours d’une hypernatrémie pour planifier la correction lente.',
    keywords: ['eau libre', 'hypernatrémie', 'natrémie', 'déshydratation', 'réanimation'],
    fields: [
      { id: 'na', label: 'Natrémie actuelle', type: 'number', unit: 'mmol/L', min: 135, max: 200, defaultValue: 158 },
      { id: 'na_cible', label: 'Natrémie cible (140 ou 145)', type: 'number', unit: 'mmol/L', min: 135, max: 150, defaultValue: 140 },
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 3, max: 220, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'coef', label: 'Fraction d’eau corporelle totale', type: 'select', defaultValue: '0.6', options: [{ value: '0.6', label: 'Homme adulte / enfant (0,6)' }, { value: '0.5', label: 'Femme adulte / homme âgé (0,5)' }, { value: '0.45', label: 'Femme âgée (0,45)' }] },
    ],
    formulaText: 'Déficit (L) = Eau corporelle totale (k × Poids) × [(Na_actuelle / Na_cible) − 1].',
    thresholdsText: 'Ne pas baisser la natrémie de plus de 8 à 10 mmol/L par 24 heures (risque d’œdème cérébral dans les formes chroniques).',
    referenceText: 'Adrogué HJ, Madias NE. Hypernatremia. N Engl J Med. 2000.',
    calculate: (inputs) => {
      const na = parseNum(inputs.na);
      const naC = parseNum(inputs.na_cible) ?? 140;
      const poids = parseNum(inputs.poids);
      const k = Number(inputs.coef || 0.6);
      if (!na || !poids || na <= naC) return invalidResult('La natrémie actuelle doit être supérieure à la natrémie cible.');
      const ect = k * poids;
      const def = ect * (na / naC - 1);
      const riskLevel: RiskLevel = na >= 160 ? 'high' : na >= 150 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${roundNum(def, 2)} L`,
        unit: 'L',
        interpretation: `Déficit en eau libre estimé à ${roundNum(def * 1000, 0)} mL (correction lente sur 48–72 h : max 8–10 mmol/L/24 h)`,
        riskLevel,
        clinicalSummaryLine: `Déficit en eau libre (Na ${na} → ${naC} mmol/L) : ${roundNum(def, 2)} L`,
      };
    },
  },
  {
    id: 'deficit_fer',
    title: 'Déficit total en Fer (Formule de Ganzoni — Fer injectable)',
    shortTitle: 'Déficit en fer (Ganzoni)',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul de la dose totale de fer à administrer par voie IV (fer-saccharose, carboxymaltose) selon Ganzoni.',
    keywords: ['ganzoni', 'fer', 'anémie ferriprive', 'ferinject', 'vénofer', 'hémoglobine'],
    fields: [
      { id: 'poids', label: 'Poids (ou poids idéal si surpoids)', type: 'number', unit: 'kg', min: 10, max: 200, defaultValue: 65, patientPrefillKey: 'poids' },
      { id: 'hb_act', label: 'Hémoglobine actuelle', type: 'number', unit: 'g/dL', min: 2, max: 16, step: 0.1, defaultValue: 8.5 },
      { id: 'hb_cible', label: 'Hémoglobine cible (15 si ≥35 kg, 13 si <35 kg)', type: 'number', unit: 'g/dL', min: 10, max: 16, step: 0.5, defaultValue: 13 },
      { id: 'reserves', label: 'Réserves en fer (500 mg si ≥35 kg, 15 mg/kg si <35 kg)', type: 'number', unit: 'mg', min: 0, max: 1000, defaultValue: 500 },
    ],
    formulaText: 'Déficit en fer (mg) = Poids (kg) × (Hb cible − Hb actuelle) × 2,4 + Réserves (500 mg).',
    thresholdsText: 'Arrondir au palier de flacon disponible ; vérifier la dose maximale hebdomadaire selon la spécialité (ex. 1000 mg/semaine pour carboxymaltose).',
    referenceText: 'Ganzoni AM. Intravenous iron-dextran: therapeutic and experimental possibilities. Schweiz Med Wochenschr. 1970.',
    calculate: (inputs) => {
      const p = parseNum(inputs.poids);
      const hbA = parseNum(inputs.hb_act);
      const hbC = parseNum(inputs.hb_cible);
      const res = parseNum(inputs.reserves) ?? 500;
      if (!p || !hbA || !hbC || hbA >= hbC) return invalidResult('Hb actuelle doit être inférieure à l’Hb cible.');
      const def = p * (hbC - hbA) * 2.4 + res;
      return {
        valid: true,
        primaryValue: `${Math.round(def)} mg`,
        unit: 'mg',
        interpretation: `Besoin cumulé de fer élémentaire ≈ ${Math.round(def)} mg (dont ${res} mg pour reconstitution des réserves)`,
        riskLevel: def > 1500 ? 'high' : def > 800 ? 'moderate' : 'info',
        clinicalSummaryLine: `Déficit en fer (Ganzoni, Hb ${hbA}→${hbC} g/dL, ${p} kg) : ${Math.round(def)} mg`,
      };
    },
  },
  {
    id: 'deficit_sodium',
    title: 'Déficit en Sodium (Hyponatrémie)',
    shortTitle: 'Déficit en sodium',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul du déficit sodé total en mmol lors d’une hyponatrémie vraie avec déshydratation.',
    keywords: ['sodium', 'hyponatrémie', 'nacl', 'déficit sodé', 'ionogramme'],
    fields: [
      { id: 'na', label: 'Natrémie actuelle', type: 'number', unit: 'mmol/L', min: 90, max: 136, defaultValue: 120 },
      { id: 'na_cible', label: 'Natrémie cible à 24h (max +8 mmol/L/24h)', type: 'number', unit: 'mmol/L', min: 100, max: 145, defaultValue: 128 },
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 5, max: 220, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'coef', label: 'Eau totale (0,6 H / 0,5 F)', type: 'number', min: 0.4, max: 0.7, step: 0.05, defaultValue: 0.6 },
    ],
    formulaText: 'Déficit en Na+ (mmol) = (Na_cible − Na_actuelle) × Poids × k ; 1 g de NaCl = 17,1 mmol de Na+.',
    thresholdsText: 'Ne JAMAIS dépasser +8 à +10 mmol/L par 24 h (risque de myélinolyse centropontine).',
    referenceText: 'Spasovski G et al. Clinical practice guideline on diagnosis and treatment of hyponatraemia. Eur J Endocrinol. 2014.',
    calculate: (inputs) => {
      const na = parseNum(inputs.na);
      const naC = parseNum(inputs.na_cible);
      const p = parseNum(inputs.poids);
      const k = parseNum(inputs.coef) ?? 0.6;
      if (!na || !naC || !p || naC <= na) return invalidResult('La natrémie cible doit être supérieure à l’actuelle.');
      const delta = naC - na;
      const mmol = delta * p * k;
      const grammesNaCl = mmol / 17.1;
      const riskLevel: RiskLevel = delta > 10 ? 'high' : na < 120 ? 'high' : 'moderate';
      return {
        valid: true,
        primaryValue: `${Math.round(mmol)} mmol`,
        unit: 'mmol',
        interpretation: `Soit ≈ ${roundNum(grammesNaCl, 1)} g de NaCl${delta > 10 ? ' — ATTENTION : ΔNa > 10 mmol/L, réduire la cible de 24 h !' : ''}`,
        riskLevel,
        clinicalSummaryLine: `Déficit en Na+ (${na}→${naC} mmol/L, ${p} kg) : ${Math.round(mmol)} mmol (≈ ${roundNum(grammesNaCl, 1)} g NaCl)`,
      };
    },
  },
  {
    id: 'delta_pp',
    title: 'Delta PP (Variation respiratoire de la Pression Pulsée)',
    shortTitle: 'Delta PP (ΔPP)',
    category: 'urgences_rea',
    type: 'numeric',
    description: 'Indice dynamique prédictif de la réponse au remplissage vasculaire chez le patient sous ventilation mécanique contrôlée en rythme sinusal.',
    keywords: ['delta pp', 'remplissage', 'pression pulsée', 'précharge-dépendance', 'réanimation'],
    fields: [
      { id: 'pp_max', label: 'Pression pulsée maximale (PASmax − PADmax sur cycle ventilatoire)', type: 'number', unit: 'mmHg', min: 5, max: 150, defaultValue: 48 },
      { id: 'pp_min', label: 'Pression pulsée minimale (PASmin − PADmin sur cycle ventilatoire)', type: 'number', unit: 'mmHg', min: 5, max: 150, defaultValue: 38 },
    ],
    formulaText: 'ΔPP (%) = 100 × (PPmax − PPmin) / [(PPmax + PPmin) / 2] (Michard et al. 2000).',
    thresholdsText: '≥ 13 % : Précharge-dépendance (réponse probable au remplissage) | 9–12 % : Zone grise | < 9 % : Non-répondeur probable.',
    referenceText: 'Michard F et al. Relation between respiratory changes in arterial pulse pressure and fluid responsiveness in septic patients. AJRCCM. 2000.',
    calculate: (inputs) => {
      const max = parseNum(inputs.pp_max);
      const min = parseNum(inputs.pp_min);
      if (!max || !min || max < min) return invalidResult('PPmax doit être ≥ PPmin (> 0).');
      const dpp = (100 * (max - min)) / ((max + min) / 2);
      const riskLevel: RiskLevel = dpp >= 13 ? 'high' : dpp >= 9 ? 'moderate' : 'normal';
      const interp =
        dpp >= 13
          ? 'ΔPP ≥ 13 % — Patient précharge-dépendant (réponse probable à une épreuve de remplissage)'
          : dpp >= 9
          ? 'ΔPP 9–12 % — Zone grise (compléter par test de lever de jambes passif / ETT)'
          : 'ΔPP < 9 % — Peu probable répondeur au remplissage vasculaire';
      return {
        valid: true,
        primaryValue: `${roundNum(dpp, 1)} %`,
        unit: '%',
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Delta PP (ΔPP) : ${roundNum(dpp, 1)} % (${interp})`,
      };
    },
  },
  {
    id: 'depense_energetique',
    title: 'Dépense Énergétique de Repos & Besoins Caloriques (DER)',
    shortTitle: 'Dépense énergétique',
    category: 'metabolisme_nephro_hepato',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Calcul du métabolisme de base et de la dépense énergétique totale selon Harris-Benedict révisée, Mifflin-St Jeor ou Black.',
    keywords: ['dépense énergétique', 'métabolisme base', 'harris benedict', 'mifflin', 'nutrition', 'calories'],
    variants: [
      { value: 'mifflin', label: 'Mifflin-St Jeor (référence adulte / obésité)' },
      { value: 'hb', label: 'Harris & Benedict révisée (Roza & Shizgal)' },
      { value: 'black', label: 'Black et al. (sujet âgé / général)' },
    ],
    fields: [
      { id: 'sexe', label: 'Sexe', type: 'radio', defaultValue: 'M', options: [{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }], patientPrefillKey: 'sexe' },
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', min: 15, max: 110, defaultValue: 45, patientPrefillKey: 'age' },
      { id: 'poids', label: 'Poids', type: 'number', unit: 'kg', min: 25, max: 250, defaultValue: 70, patientPrefillKey: 'poids' },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', min: 110, max: 220, defaultValue: 173 },
      { id: 'facteur', label: 'Facteur d’activité / d’agression (NAP)', type: 'select', defaultValue: '1.2', options: [{ value: '1.0', label: 'Repos strict / alité (×1,0)' }, { value: '1.2', label: 'Sédentaire / hospitalisé calme (×1,2)' }, { value: '1.35', label: 'Activité légère / agression modérée (×1,35)' }, { value: '1.55', label: 'Activité modérée / hypermétabolisme (×1,55)' }, { value: '1.75', label: 'Activité intense / grand brûlé (×1,75)' }] },
    ],
    formulaText: 'Mifflin : 10×P + 6,25×T − 5×Âge + (+5 H / −161 F). DET = DER × Facteur d’activité/agression.',
    thresholdsText: 'En réanimation, cible calorique usuelle 20–25 kcal/kg/j en phase aiguë puis 25–30 kcal/kg/j.',
    referenceText: 'Mifflin MD et al. Am J Clin Nutr. 1990 ; Black AE et al. Eur J Clin Nutr. 1996.',
    calculate: (inputs, variant = 'mifflin') => {
      const age = parseNum(inputs.age);
      const p = parseNum(inputs.poids);
      const t = parseNum(inputs.taille);
      const nap = Number(inputs.facteur || 1.2);
      if (!age || !p || !t) return invalidResult('Renseigner âge, poids et taille.');
      const isF = inputs.sexe === 'F';
      let der = 0;
      if (variant === 'hb') {
        der = isF ? 447.593 + 9.247 * p + 3.098 * t - 4.33 * age : 88.362 + 13.397 * p + 4.799 * t - 5.677 * age;
      } else if (variant === 'black') {
        const k = isF ? 0.963 : 1.083;
        const kcalPerMj = 239.006;
        der = k * Math.pow(p, 0.48) * Math.pow(t / 100, 0.5) * Math.pow(age, -0.13) * kcalPerMj;
      } else {
        der = 10 * p + 6.25 * t - 5 * age + (isF ? -161 : 5);
      }
      const det = der * nap;
      return {
        valid: true,
        primaryValue: `${Math.round(der)} kcal/j (DER)`,
        unit: 'kcal/j',
        interpretation: `Dépense Énergétique Totale (×${nap}) : ${Math.round(det)} kcal/j (${roundNum(det / p, 1)} kcal/kg/j)`,
        riskLevel: 'info',
        metrics: [
          { label: 'DER (repos)', value: `${Math.round(der)} kcal/j` },
          { label: 'DET (avec facteur)', value: `${Math.round(det)} kcal/j` },
        ],
        clinicalSummaryLine: `Besoins énergétiques (${variant}) : DER ${Math.round(der)} kcal/j | DET ${Math.round(det)} kcal/j`,
      };
    },
  },
  {
    id: 'depression_hamilton',
    title: 'Échelle de dépression de Hamilton (HDRS / HAM-D 17 items)',
    shortTitle: 'Hamilton Dépression',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Échelle hétéro-évaluée de référence pour quantifier la sévérité d’un épisode dépressif caractérisé (17 items, 0 à 52).',
    keywords: ['hamilton', 'hdrs', 'ham-d', 'dépression', 'psychiatrie', 'mélancolie'],
    fields: [
      { id: 'humeur', label: '1. Humeur dépressive (0–4)', type: 'number', min: 0, max: 4, defaultValue: 2 },
      { id: 'culpabilite', label: '2. Sentiments de culpabilité (0–4)', type: 'number', min: 0, max: 4, defaultValue: 1 },
      { id: 'suicide', label: '3. Suicide (0–4)', type: 'number', min: 0, max: 4, defaultValue: 0 },
      { id: 'insomnie', label: '4–6. Insomnies (début, milieu, réveil précoce) (0–6)', type: 'number', min: 0, max: 6, defaultValue: 2 },
      { id: 'travail', label: '7. Travail et activités (0–4)', type: 'number', min: 0, max: 4, defaultValue: 2 },
      { id: 'ralentiss', label: '8–9. Ralentissement psychomoteur + Agitation (0–8)', type: 'number', min: 0, max: 8, defaultValue: 1 },
      { id: 'anxiete', label: '10–11. Anxiété psychique et somatique (0–8)', type: 'number', min: 0, max: 8, defaultValue: 2 },
      { id: 'somatique', label: '12–14. Symptômes gastro-intestinaux, généraux et génitaux (0–6)', type: 'number', min: 0, max: 6, defaultValue: 1 },
      { id: 'hypocondrie', label: '15–17. Hypocondrie, perte de poids, prise de conscience (0–8)', type: 'number', min: 0, max: 8, defaultValue: 1 },
    ],
    formulaText: 'Score global de 0 à 52 (version classique 17 items).',
    thresholdsText: '0–7 : Normal / rémission | 8–13 : Dépression légère | 14–18 : Modérée | 19–22 : Sévère | ≥ 23 : Très sévère.',
    referenceText: 'Hamilton M. A rating scale for depression. J Neurol Neurosurg Psychiatry. 1960;23:56-62.',
    calculate: (inputs) => {
      const caps: Record<string, number> = { humeur: 4, culpabilite: 4, suicide: 4, insomnie: 6, travail: 4, ralentiss: 8, anxiete: 8, somatique: 6, hypocondrie: 8 };
      let s = 0;
      Object.entries(caps).forEach(([k, max]) => {
        s += Math.min(max, Math.max(0, Math.round(parseNum(inputs[k]) ?? 0)));
      });
      const riskLevel: RiskLevel = s >= 19 ? 'high' : s >= 8 ? 'moderate' : 'low';
      const interp =
        s >= 23
          ? 'Dépression TRÈS SÉVÈRE (≥ 23)'
          : s >= 19
          ? 'Dépression SÉVÈRE (19–22)'
          : s >= 14
          ? 'Dépression MODÉRÉE (14–18)'
          : s >= 8
          ? 'Dépression LÉGÈRE (8–13)'
          : 'Pas de syndrome dépressif significatif (0–7)';
      return {
        valid: true,
        primaryValue: `${s} / 52`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `HDRS Hamilton Dépression (17 items) : ${s}/52 (${interp})`,
      };
    },
  },
  {
    id: 'dissection_aortique',
    title: 'Classifications des Dissections Aortiques (Stanford & DeBakey)',
    shortTitle: 'Dissection aortique',
    category: 'cardio_vasculaire',
    type: 'scale',
    description: 'Classifications anatomiques guidant l’indication chirurgicale d’urgence vs traitement médical dans le syndrome aortique aigu.',
    keywords: ['dissection aortique', 'stanford', 'debakey', 'aorte', 'chirurgie cardiaque'],
    fields: [
      {
        id: 'atteinte',
        label: 'Extension anatomique de la dissection',
        type: 'radio',
        defaultValue: 'type_a_1',
        options: [
          { value: 'type_a_1', label: 'Stanford A / DeBakey I — Aorte ascendante + crosse + aorte descendante' },
          { value: 'type_a_2', label: 'Stanford A / DeBakey II — Limitée à l’aorte ascendante' },
          { value: 'type_b_3a', label: 'Stanford B / DeBakey IIIa — Aorte descendante thoracique uniquement' },
          { value: 'type_b_3b', label: 'Stanford B / DeBakey IIIb — Aorte descendante thoraco-abdominale' },
        ],
      },
    ],
    formulaText: 'Stanford A = atteinte de l’aorte ascendante (quelle que soit la porte d’entrée). Stanford B = épargne l’aorte ascendante.',
    thresholdsText: 'Stanford A : Urgence chirurgicale absolue | Stanford B : Traitement médical hypotenseur ± TEVAR si compliquée.',
    referenceText: 'ESC Guidelines on the Diagnosis and Treatment of Aortic Diseases.',
    calculate: (inputs) => {
      const v = String(inputs.atteinte || 'type_a_1');
      const isA = v.startsWith('type_a');
      const map: Record<string, string> = {
        type_a_1: 'Stanford A / DeBakey I',
        type_a_2: 'Stanford A / DeBakey II',
        type_b_3a: 'Stanford B / DeBakey IIIa',
        type_b_3b: 'Stanford B / DeBakey IIIb',
      };
      return {
        valid: true,
        primaryValue: map[v] || 'Stanford A',
        interpretation: isA
          ? 'Atteinte de l’aorte ascendante — URGENCE CHIRURGICALE CARDIO-THORACIQUE immédiate'
          : 'Aorte ascendante épargnée — Contrôle strict PAS (< 110–120 mmHg) et FC ; TEVAR si malperfusion/rupture',
        riskLevel: isA ? 'high' : 'moderate',
        clinicalSummaryLine: `Dissection aortique : ${map[v]}`,
      };
    },
  },
  {
    id: 'diurese_horaire',
    title: 'Diurèse horaire pondérée (mL/kg/h)',
    shortTitle: 'Diurèse (mL/kg/h)',
    category: 'urgences_rea',
    type: 'numeric',
    supportsVitalAutoFill: true,
    description: 'Surveillance horaire de la fonction rénale et de l’état volémique en réanimation / pédiatrie.',
    keywords: ['diurèse', 'oligurie', 'anurie', 'kdigo', 'réanimation'],
    fields: [
      { id: 'vol', label: 'Volume urinaire recueilli', type: 'number', unit: 'mL', min: 0, max: 20000, defaultValue: 350 },
      { id: 'duree_h', label: 'Durée du recueil', type: 'number', unit: 'heures', min: 0.5, max: 48, step: 0.5, defaultValue: 6 },
      { id: 'poids', label: 'Poids du patient', type: 'number', unit: 'kg', min: 1, max: 220, defaultValue: 70, patientPrefillKey: 'poids' },
    ],
    formulaText: 'Diurèse (mL/kg/h) = Volume (mL) / [Durée (h) × Poids (kg)].',
    thresholdsText: '< 0,3 mL/kg/h (≥ 24h) ou anurie ≥ 12h : KDIGO 3 | < 0,5 mL/kg/h ≥ 12h : KDIGO 2 | < 0,5 mL/kg/h 6–12h : KDIGO 1 | ≥ 0,5 (adulte) / ≥ 1 (enfant) : normale.',
    referenceText: 'KDIGO Clinical Practice Guideline for Acute Kidney Injury. 2012.',
    calculate: (inputs) => {
      const vol = parseNum(inputs.vol);
      const dur = parseNum(inputs.duree_h);
      const p = parseNum(inputs.poids);
      if (vol === null || !dur || !p || dur <= 0 || p <= 0) return invalidResult('Renseigner volume, durée et poids.');
      const d = vol / (dur * p);
      const riskLevel: RiskLevel = d < 0.3 ? 'high' : d < 0.5 ? 'moderate' : 'normal';
      const interp =
        d < 0.1
          ? 'Anurie (< 0,1 mL/kg/h)'
          : d < 0.3
          ? 'Oligurie sévère (< 0,3 mL/kg/h)'
          : d < 0.5
          ? 'Oligurie (< 0,5 mL/kg/h — critère KDIGO si ≥ 6 h)'
          : d > 3
          ? 'Polyurie (> 3 mL/kg/h)'
          : 'Diurèse horaire conservée (≥ 0,5 mL/kg/h)';
      return {
        valid: true,
        primaryValue: `${roundNum(d, 2)} mL/kg/h`,
        unit: 'mL/kg/h',
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Diurèse horaire : ${roundNum(d, 2)} mL/kg/h (${interp})`,
      };
    },
  },
  {
    id: 'diva_pediatrie',
    title: 'Score DIVA (Difficult Intravenous Access en pédiatrie)',
    shortTitle: 'Score DIVA (Pédia)',
    category: 'acces_veineux',
    type: 'criteria',
    description: 'Prédiction d’échec de pose de voie veineuse périphérique au 1er essai chez l’enfant (Yen et al. 2008).',
    keywords: ['diva', 'voie veineuse', 'pédiatrie', 'enfant', 'cathéter', 'perfusion'],
    fields: [
      { id: 'vis', label: 'Veine NON visible après pose du garrot (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'palp', label: 'Veine NON palpable après pose du garrot (+2 pts)', type: 'checkbox', defaultValue: false },
      { id: 'age', label: 'Tranche d’âge pédiatrique', type: 'select', defaultValue: '0', options: [{ value: '0', label: '≥ 3 ans (0 pt)' }, { value: '1', label: '1 à 2 ans (+1 pt)' }, { value: '3', label: '< 1 an (+3 pts)' }] },
      { id: 'premat', label: 'Antécédent de prématurité (< 38 SA) (+3 pts)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: 'Score de 0 à 10 points.',
    thresholdsText: '0–3 : Faible probabilité d’échec | ≥ 4 : Accès veineux difficile (> 50 % d’échec au 1er essai → transillumination / échoguidage / opérateur expérimenté).',
    referenceText: 'Yen K et al. Derivation of the DIVA score: a clinical prediction rule for the identification of children with difficult intravenous access. Pediatr Emerg Care. 2008.',
    calculate: (inputs) => {
      const s =
        (isChecked(inputs.vis) ? 2 : 0) +
        (isChecked(inputs.palp) ? 2 : 0) +
        Number(inputs.age || 0) +
        (isChecked(inputs.premat) ? 3 : 0);
      const riskLevel: RiskLevel = s >= 4 ? 'high' : s >= 2 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: s >= 4 ? 'Score ≥ 4 — Accès veineux difficile probable (> 50 % échec au 1er essai)' : 'Score < 4 — Pose standard envisageable',
        riskLevel,
        clinicalSummaryLine: `Score DIVA pédiatrique : ${s}/10 (${s >= 4 ? 'accès difficile' : 'standard'})`,
      };
    },
  },
  {
    id: 'dlqi',
    title: 'Questionnaire DLQI (Dermatology Life Quality Index)',
    shortTitle: 'DLQI',
    category: 'hemato_infectio_rhumato_divers',
    type: 'criteria',
    description: 'Évaluation du retentissement sur la qualité de vie des dermatoses chroniques (psoriasis, eczéma, hidradénite) sur les 7 derniers jours (0 à 30).',
    keywords: ['dlqi', 'dermatologie', 'psoriasis', 'eczéma', 'qualité de vie'],
    fields: [
      { id: 'q1', label: '1. Démangeaisons / douleurs / brûlures cutanées (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q2', label: '2. Gêne ou embarras face aux autres (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q3', label: '3. Gêne pour courses, maison, jardin (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q4', label: '4. Influence sur le choix des vêtements (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
      { id: 'q5', label: '5. Gêne pour activités sociales ou loisirs (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q6', label: '6. Difficulté pour faire du sport (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q7', label: '7. Impact sur travail ou études (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q8', label: '8. Difficultés relationnelles avec partenaire/proches (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q9', label: '9. Gêne pour la vie sexuelle (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'q10', label: '10. Contraintes liées au traitement (0–3)', type: 'number', min: 0, max: 3, defaultValue: 1 },
    ],
    formulaText: '10 questions cotées 0 (Pas du tout) à 3 (Énormément) ; score de 0 à 30.',
    thresholdsText: '0–1 : Aucun effet | 2–5 : Effet léger | 6–10 : Effet modéré | 11–20 : Effet important (> 10 = critère biothérapie dans le psoriasis) | 21–30 : Effet majeur.',
    referenceText: 'Finlay AY, Khan GK. Dermatology Life Quality Index (DLQI). Clin Exp Dermatol. 1994;19(3):210-216.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 10; i++) s += Math.min(3, Math.max(0, Math.round(parseNum(inputs[`q${i}`]) ?? 0)));
      const riskLevel: RiskLevel = s >= 11 ? 'high' : s >= 6 ? 'moderate' : 'low';
      const interp =
        s >= 21
          ? 'Impact EXTRÊME sur la qualité de vie (21–30)'
          : s >= 11
          ? 'Impact IMPORTANT sur la qualité de vie (11–20)'
          : s >= 6
          ? 'Impact MODÉRÉ (6–10)'
          : s >= 2
          ? 'Impact LÉGER (2–5)'
          : 'Aucun impact (0–1)';
      return {
        valid: true,
        primaryValue: `${s} / 30`,
        interpretation: interp,
        riskLevel,
        clinicalSummaryLine: `Score DLQI : ${s}/30 (${interp})`,
      };
    },
  },
  {
    id: 'dn4',
    title: 'Questionnaire DN4 (Dépistage des douleurs neuropathiques)',
    shortTitle: 'DN4',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Outil diagnostique en 10 items (7 d’interrogatoire + 3 d’examen clinique) identifiant une composante neuropathique (Bouhassira 2005).',
    keywords: ['dn4', 'douleur neuropathique', 'brûlure', 'décharges électriques', 'allodynie'],
    fields: [
      { id: 'i1', label: '1. Douleur à type de brûlure (+1)', type: 'checkbox', defaultValue: false },
      { id: 'i2', label: '2. Sensation de froid douloureux (+1)', type: 'checkbox', defaultValue: false },
      { id: 'i3', label: '3. Décharges électriques (+1)', type: 'checkbox', defaultValue: false },
      { id: 'i4', label: '4. Fourmillements (+1)', type: 'checkbox', defaultValue: false },
      { id: 'i5', label: '5. Picotements (+1)', type: 'checkbox', defaultValue: false },
      { id: 'i6', label: '6. Engourdissements (+1)', type: 'checkbox', defaultValue: false },
      { id: 'i7', label: '7. Démangeaisons (+1)', type: 'checkbox', defaultValue: false },
      { id: 'i8', label: '8. Examen : Hypoesthésie au tact (+1)', type: 'checkbox', defaultValue: false },
      { id: 'i9', label: '9. Examen : Hypoesthésie à la piqûre (+1)', type: 'checkbox', defaultValue: false },
      { id: 'i10', label: '10. Examen : Douleur provoquée ou augmentée par le frottement (allodynie) (+1)', type: 'checkbox', defaultValue: false },
    ],
    formulaText: '1 point par item présent (0 à 10).',
    thresholdsText: 'DN4 ≥ 4 / 10 : Douleur neuropathique confirmée (Se 83 %, Sp 90 %).',
    referenceText: 'Bouhassira D et al. Comparison of pain syndromes associated with nervous or somatic lesions and development of a new neuropathic pain diagnostic questionnaire (DN4). Pain. 2005.',
    calculate: (inputs) => {
      let s = 0;
      for (let i = 1; i <= 10; i++) if (isChecked(inputs[`i${i}`])) s++;
      const riskLevel: RiskLevel = s >= 4 ? 'high' : s >= 2 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 10`,
        interpretation: s >= 4 ? 'DN4 POSITIF (≥ 4/10) — Composante neuropathique retenue' : 'DN4 négatif (< 4/10)',
        riskLevel,
        clinicalSummaryLine: `Questionnaire DN4 : ${s}/10 (${s >= 4 ? 'positif : douleur neuropathique' : 'négatif'})`,
      };
    },
  },
  {
    id: 'doloplus',
    title: 'Échelle Doloplus-2 (Douleur chronique du sujet âgé non communicant)',
    shortTitle: 'Doloplus-2',
    category: 'sedation_neuro_psy',
    type: 'criteria',
    description: 'Hétéro-évaluation comportementale de la douleur chez la personne âgée présentant des troubles de la communication (10 items, 0 à 30).',
    keywords: ['doloplus', 'douleur', 'gériatrie', 'personne âgée', 'hétéroévaluation'],
    fields: [
      { id: 'som_plaintes', label: '1. Plaintes somatiques (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'som_pos', label: '2. Positions antalgiques au repos (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'som_prot', label: '3. Protection de zones douloureuses (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'som_mim', label: '4. Mimique douloureuse (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'som_somm', label: '5. Sommeil perturbé (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'psy_toil', label: '6. Retentissement sur la toilette / habillage (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'psy_mouv', label: '7. Retentissement sur les mouvements (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'soc_comm', label: '8. Communication réduite ou refus (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'soc_vie', label: '9. Retentissement vie sociale / repas (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
      { id: 'soc_comp', label: '10. Troubles du comportement (agressivité, agitation, confusion) (0–3)', type: 'number', min: 0, max: 3, defaultValue: 0 },
    ],
    formulaText: '5 items somatiques + 2 psychomoteurs + 3 psychosociaux, cotés 0 à 3 (score total 0 à 30).',
    thresholdsText: '≥ 5 / 30 : Douleur affirmée nécessitant prise en charge antalgique.',
    referenceText: 'Wary B, Collectif Doloplus. Doloplus-2, une échelle pour évaluer la douleur. Soins Gérontol. 1999.',
    calculate: (inputs) => {
      const keys = ['som_plaintes', 'som_pos', 'som_prot', 'som_mim', 'som_somm', 'psy_toil', 'psy_mouv', 'soc_comm', 'soc_vie', 'soc_comp'];
      let s = 0;
      keys.forEach((k) => {
        s += Math.min(3, Math.max(0, Math.round(parseNum(inputs[k]) ?? 0)));
      });
      const riskLevel: RiskLevel = s >= 12 ? 'high' : s >= 5 ? 'moderate' : 'low';
      return {
        valid: true,
        primaryValue: `${s} / 30`,
        interpretation: s >= 5 ? 'Douleur présente (seuil ≥ 5 atteint — prise en charge antalgique indiquée)' : 'Score < 5 — Douleur non affirmée',
        riskLevel,
        clinicalSummaryLine: `Échelle Doloplus-2 : ${s}/30 (${s >= 5 ? 'douleur affirmée' : 'négatif'})`,
      };
    },
  },
  {
    id: 'duree_dates',
    title: 'Calcul de durée entre 2 dates (Âge exact, séjour, délai)',
    shortTitle: 'Durée entre 2 dates',
    category: 'hemato_infectio_rhumato_divers',
    type: 'numeric',
    description: 'Calcul exact de l’intervalle en années, mois, semaines et jours entre deux dates calendaires (durée d’hospitalisation, âge exact, délai post-événement).',
    keywords: ['durée', 'dates', 'jours', 'semaines', 'âge exact', 'séjour', 'calendrier'],
    fields: [
      { id: 'd1', label: 'Date de début (admission / naissance / événement)', type: 'date' },
      { id: 'd2', label: 'Date de fin (laisser vide = aujourd’hui)', type: 'date' },
    ],
    formulaText: 'Différence calendaire exacte en jours, semaines (+ jours) et décomposition années/mois/jours.',
    thresholdsText: 'Pratique pour vérifier durées d’antibiothérapie, d’isolement, ou âge gestationnel/chronologique.',
    referenceText: 'Calcul calendaire grégorien standard.',
    calculate: (inputs) => {
      const s1 = String(inputs.d1 || '').trim();
      if (!s1) return invalidResult('Sélectionner la date de début.');
      const d1 = new Date(`${s1}T12:00:00`);
      const s2 = String(inputs.d2 || '').trim();
      const d2 = s2 ? new Date(`${s2}T12:00:00`) : new Date();
      d2.setHours(12, 0, 0, 0);
      if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return invalidResult('Date invalide.');

      const start = d1 <= d2 ? d1 : d2;
      const end = d1 <= d2 ? d2 : d1;
      const totalDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      const weeks = Math.floor(totalDays / 7);
      const remDays = totalDays % 7;

      let years = end.getFullYear() - start.getFullYear();
      let months = end.getMonth() - start.getMonth();
      let days = end.getDate() - start.getDate();
      if (days < 0) {
        const prevMonth = new Date(end.getFullYear(), end.getMonth(), 0);
        days += prevMonth.getDate();
        months -= 1;
      }
      if (months < 0) {
        months += 12;
        years -= 1;
      }

      return {
        valid: true,
        primaryValue: `${totalDays} jours`,
        unit: 'jours',
        interpretation: `${years} an(s), ${months} mois, ${days} jour(s) | Soit ${weeks} semaine(s) + ${remDays} j`,
        riskLevel: 'info',
        metrics: [
          { label: 'Semaines + jours', value: `${weeks} sem + ${remDays} j` },
          { label: 'Années / mois / j', value: `${years} a ${months} m ${days} j` },
        ],
        clinicalSummaryLine: `Durée (${formatDateFr(start)} → ${formatDateFr(end)}) : ${totalDays} jours (${weeks} sem + ${remDays} j)`,
      };
    },
  },
];
