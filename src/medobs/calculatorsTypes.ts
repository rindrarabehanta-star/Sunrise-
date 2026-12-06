export type CalculatorCategoryId =
  | 'all'
  | 'acces_veineux'
  | 'urgences_rea'
  | 'sedation_neuro_psy'
  | 'cardio_vasculaire'
  | 'pneumo_sommeil'
  | 'pediatrie_obstetrique'
  | 'metabolisme_nephro_hepato'
  | 'hemato_infectio_rhumato_divers';

export type CalculatorType =
  | 'numeric'
  | 'criteria'
  | 'scale'
  | 'reference';

export type RiskLevel = 'normal' | 'low' | 'moderate' | 'high' | 'info';

export type CalculatorFieldType =
  | 'number'
  | 'text'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'tooth_chart'
  | 'bio_reference';

export interface CalculatorOption {
  value: string;
  label: string;
  points?: number;
  detail?: string;
}

export interface CalculatorField {
  id: string;
  label: string;
  type: CalculatorFieldType;
  unit?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number | 'any';
  defaultValue?: string | number | boolean;
  required?: boolean;
  helper?: string;
  options?: CalculatorOption[];
  patientPrefillKey?:
    | 'pas'
    | 'pad'
    | 'fc'
    | 'fr'
    | 'temp'
    | 'spo2'
    | 'poids'
    | 'imc'
    | 'age'
    | 'sexe';
}

export interface CalculatorInputValues {
  [fieldId: string]: string | number | boolean | undefined;
}

export interface CalculatorMetricItem {
  label: string;
  value: string;
}

export interface CalculatorResult {
  valid: boolean;
  error?: string;
  primaryValue: string;
  unit?: string;
  interpretation: string;
  riskLevel: RiskLevel;
  details?: string[];
  metrics?: CalculatorMetricItem[];
  clinicalSummaryLine: string;
}

export interface CalculatorDefinition {
  id: string;
  title: string;
  shortTitle?: string;
  category: Exclude<CalculatorCategoryId, 'all'>;
  type: CalculatorType;
  description: string;
  keywords: string[];
  supportsVitalAutoFill?: boolean;
  variants?: CalculatorOption[];
  fields: CalculatorField[];
  formulaText: string;
  thresholdsText: string;
  referenceText: string;
  calculate: (inputs: CalculatorInputValues, variant?: string) => CalculatorResult;
}

export interface CalculatorCategoryMeta {
  id: CalculatorCategoryId;
  label: string;
  shortLabel: string;
  icon: string;
}

export interface VitalSignScoreItem {
  id: string;
  calculatorId: string;
  name: string;
  valueText: string;
  interpretation: string;
  riskLevel: RiskLevel;
  complete: boolean;
}

export interface ParsedVitalSigns {
  pas: number | null;
  pad: number | null;
  fc: number | null;
  fr: number | null;
  temp: number | null;
  spo2: number | null;
  poids: number | null;
  imc: number | null;
  ips: string;
  age: number | null;
  sexe: 'M' | 'F';
}

export interface VitalSignLiveSummary {
  parsed: ParsedVitalSigns;
  scores: VitalSignScoreItem[];
  hasAnyVital: boolean;
  formattedSummary: string;
}
