import {
  ALL_CALCULATORS,
  BIO_REFERENCE_VALUES,
  CALCULATOR_CATEGORIES,
  buildPrefillInputsForCalculator,
  computeVitalSignsLiveScores,
  filterCalculators,
  getCalculatorById,
  getCategoryMeta,
  parseVitalSignsFromForm,
} from './calculatorsEngine';
import type {
  CalculatorCategoryId,
  CalculatorDefinition,
  CalculatorField,
  CalculatorInputValues,
  CalculatorResult,
  CalculatorType,
  RiskLevel,
} from './calculatorsTypes';
import { $, $input, escapeHtml, showToast } from './utils';

interface CalculatorsUIHooks {
  onOpenFullCalculatorsView: () => void;
  onReturnToObservation: () => void;
  hasActivePatientForm: () => boolean;
}

let hooks: CalculatorsUIHooks = {
  onOpenFullCalculatorsView: () => {},
  onReturnToObservation: () => {},
  hasActivePatientForm: () => false,
};

interface PanelState {
  search: string;
  category: CalculatorCategoryId;
  sortAlpha: boolean;
  activeCalcId: string;
  activeVariant: string;
  inputsByCalc: Record<string, CalculatorInputValues>;
  bioSearch: string;
}

const fullState: PanelState = {
  search: '',
  category: 'all',
  sortAlpha: false,
  activeCalcId: 'adiva',
  activeVariant: '',
  inputsByCalc: {},
  bioSearch: '',
};

const obsInlineState: {
  activeCalcId: string;
  activeVariant: string;
  search: string;
  inputsByCalc: Record<string, CalculatorInputValues>;
  targetFieldId: 'om-gen-free' | 'field-obs-medicale';
} = {
  activeCalcId: 'adiva',
  activeVariant: '',
  search: '',
  inputsByCalc: {},
  targetFieldId: 'field-obs-medicale',
};

const QUICK_OBS_CALC_IDS = [
  'adiva',
  'qsofa',
  'news2',
  'glasgow',
  'shock_index',
  'pam',
  'sofa',
  'qtc',
  'wells_ep',
  'cha2ds2_vasc',
  'has_bled',
  'ckd_epi_2021',
  'child_pugh',
  'stop_bang',
  'rass',
  'pao2_fio2',
  'silverman',
];

function getTypeBadgeMeta(type: CalculatorType): { label: string; cls: string } {
  switch (type) {
    case 'numeric':
      return {
        label: 'Calculateur numérique',
        cls: 'bg-sky-50 text-sky-800 border border-sky-200',
      };
    case 'criteria':
      return {
        label: 'Score à critères',
        cls: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
      };
    case 'scale':
      return {
        label: 'Échelle / Classification',
        cls: 'bg-amber-50 text-amber-800 border border-amber-200',
      };
    case 'reference':
      return {
        label: 'Référentiel',
        cls: 'bg-slate-100 text-slate-700 border border-slate-200',
      };
  }
}

function getRiskBadgeMeta(risk: RiskLevel): { label: string; boxCls: string; pillCls: string } {
  switch (risk) {
    case 'high':
      return {
        label: 'Risque élevé',
        boxCls: 'bg-rose-50/90 border-rose-300 text-rose-950',
        pillCls: 'bg-rose-600 text-white',
      };
    case 'moderate':
      return {
        label: 'Risque modéré',
        boxCls: 'bg-amber-50/90 border-amber-300 text-amber-950',
        pillCls: 'bg-amber-500 text-white',
      };
    case 'low':
    case 'normal':
      return {
        label: risk === 'normal' ? 'Normal' : 'Risque faible',
        boxCls: 'bg-emerald-50/90 border-emerald-300 text-emerald-950',
        pillCls: 'bg-emerald-600 text-white',
      };
    default:
      return {
        label: 'Résultat clinique',
        boxCls: 'bg-sky-50/90 border-sky-300 text-sky-950',
        pillCls: 'bg-sky-600 text-white',
      };
  }
}

function ensureInputs(
  calc: CalculatorDefinition,
  store: Record<string, CalculatorInputValues>
): CalculatorInputValues {
  if (!store[calc.id]) {
    const initial: CalculatorInputValues = {};
    calc.fields.forEach((f) => {
      if (f.defaultValue !== undefined) initial[f.id] = f.defaultValue;
    });
    store[calc.id] = initial;
  }
  return store[calc.id];
}

function renderToothChartHtml(scope: string, field: CalculatorField, currentVal: string): string {
  const selected = new Set(
    String(currentVal || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
  const quadAdult = [
    { label: 'Q1 Maxillaire D', teeth: ['18', '17', '16', '15', '14', '13', '12', '11'] },
    { label: 'Q2 Maxillaire G', teeth: ['21', '22', '23', '24', '25', '26', '27', '28'] },
    { label: 'Q4 Mandibulaire D', teeth: ['48', '47', '46', '45', '44', '43', '42', '41'] },
    { label: 'Q3 Mandibulaire G', teeth: ['31', '32', '33', '34', '35', '36', '37', '38'] },
  ];
  const quadTemp = [
    { label: 'Q5 Max. Temp. D', teeth: ['55', '54', '53', '52', '51'] },
    { label: 'Q6 Max. Temp. G', teeth: ['61', '62', '63', '64', '65'] },
    { label: 'Q8 Mand. Temp. D', teeth: ['85', '84', '83', '82', '81'] },
    { label: 'Q7 Mand. Temp. G', teeth: ['71', '72', '73', '74', '75'] },
  ];

  const renderGroup = (title: string, quads: typeof quadAdult) => `
    <div class="space-y-1.5">
      <div class="text-[11px] font-bold text-slate-600">${escapeHtml(title)}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        ${quads
          .map(
            (q) => `
          <div class="p-2 rounded-xl bg-slate-50 border border-slate-200">
            <div class="text-[10px] font-bold text-slate-500 mb-1">${escapeHtml(q.label)}</div>
            <div class="flex flex-wrap gap-1">
              ${q.teeth
                .map((t) => {
                  const active = selected.has(t);
                  return `<button type="button" data-calc-tooth="${t}" data-calc-scope="${scope}" data-calc-field="${escapeHtml(field.id)}" class="calc-tooth-btn px-2 py-1 rounded-lg text-[11px] font-bold border transition ${
                    active
                      ? 'bg-medical-600 text-white border-medical-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
                  }">${t}</button>`;
                })
                .join('')}
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  return `
    <div class="space-y-3">
      ${renderGroup('Denture permanente adulte (11–48)', quadAdult)}
      ${renderGroup('Denture temporaire / déciduale (51–85)', quadTemp)}
    </div>
  `;
}

function renderBioRowsHtml(): string {
  const q = fullState.bioSearch.trim().toLowerCase();
  const rows = BIO_REFERENCE_VALUES.filter(
    (b) =>
      !q ||
      b.name.toLowerCase().includes(q) ||
      b.group.toLowerCase().includes(q)
  );
  return rows.length
    ? rows
        .map(
          (r) => `
          <div class="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="min-w-0">
              <div class="font-bold text-slate-800">${escapeHtml(r.name)}</div>
              <div class="text-[10px] text-slate-400">${escapeHtml(r.group)}</div>
            </div>
            <div class="text-right font-mono font-bold text-medical-700 text-[11px]">
              ${escapeHtml(r.range)} <span class="text-slate-500 font-sans font-normal">${escapeHtml(r.unit)}</span>
            </div>
          </div>
        `
        )
        .join('')
    : '<div class="p-4 text-center text-xs text-slate-400">Aucun paramètre trouvé.</div>';
}

function renderBioReferenceHtml(scope: string): string {
  return `
    <div class="space-y-2.5">
      <input
        type="text"
        data-bio-filter="${scope}"
        value="${escapeHtml(fullState.bioSearch)}"
        placeholder="Filtrer (ex: Hb, Na+, CRP, lactates, pH)..."
        class="calc-bio-search w-full p-2 border border-slate-200 rounded-xl bg-white text-xs outline-none focus:ring-2 focus:ring-medical-500"
      />
      <div id="calc-bio-list-${scope}" class="max-h-72 overflow-y-auto border border-slate-200 rounded-xl bg-white divide-y divide-slate-100">
        ${renderBioRowsHtml()}
      </div>
    </div>
  `;
}

function renderCalculatorResultInnerHtml(result: CalculatorResult, scope: 'full' | 'obs'): string {
  const riskMeta = getRiskBadgeMeta(result.riskLevel);
  return `
    <div class="p-3.5 rounded-2xl border ${riskMeta.boxCls} space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider ${riskMeta.pillCls}">
            ${escapeHtml(riskMeta.label)}
          </span>
          <span class="text-lg sm:text-xl font-extrabold tracking-tight">${escapeHtml(result.primaryValue)}</span>
        </div>
        ${
          result.valid && result.clinicalSummaryLine
            ? `<div class="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  data-calc-insert="${scope}"
                  data-calc-target="om-gen-free"
                  class="calc-insert-btn px-2.5 py-1.5 bg-white/90 hover:bg-white text-slate-800 border border-slate-300 rounded-xl font-bold text-[11px] shadow-xs touch-btn"
                >
                  <i class="fa-solid fa-plus mr-1 text-medical-600"></i>+ État général
                </button>
                <button
                  type="button"
                  data-calc-insert="${scope}"
                  data-calc-target="field-obs-medicale"
                  class="calc-insert-btn px-2.5 py-1.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-bold text-[11px] shadow-xs touch-btn"
                >
                  <i class="fa-solid fa-file-medical mr-1"></i>Insérer dans l’observation
                </button>
              </div>`
            : ''
        }
      </div>
      <div class="text-xs font-semibold leading-relaxed">${escapeHtml(result.interpretation)}</div>
      ${
        result.metrics && result.metrics.length > 0
          ? `<div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              ${result.metrics
                .map(
                  (m) => `
                <div class="p-2 rounded-xl bg-white/80 border border-black/5">
                  <div class="text-[10px] text-slate-500 font-semibold">${escapeHtml(m.label)}</div>
                  <div class="text-xs font-extrabold text-slate-900">${escapeHtml(m.value)}</div>
                </div>
              `
                )
                .join('')}
            </div>`
          : ''
      }
      ${
        result.details && result.details.length > 0
          ? `<ul class="list-disc pl-4 text-[11px] space-y-0.5 opacity-90">
              ${result.details.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
            </ul>`
          : ''
      }
    </div>
  `;
}

function renderCalculatorInteractiveCard(
  calc: CalculatorDefinition,
  scope: 'full' | 'obs',
  inputs: CalculatorInputValues,
  variant: string
): string {
  const result: CalculatorResult = calc.calculate(inputs, variant);
  const typeMeta = getTypeBadgeMeta(calc.type);
  const catMeta = getCategoryMeta(calc.category);

  return `
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 sm:p-4 space-y-3.5 text-xs">
      <div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div class="space-y-1 min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="px-2 py-0.5 rounded-lg text-[10px] font-bold ${typeMeta.cls}">${escapeHtml(typeMeta.label)}</span>
            <span class="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-slate-100 text-slate-600">
              <i class="fa-solid ${catMeta.icon} mr-1"></i>${escapeHtml(catMeta.shortLabel)}
            </span>
          </div>
          <h3 class="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">${escapeHtml(calc.title)}</h3>
          <p class="text-[11px] text-slate-500 leading-relaxed">${escapeHtml(calc.description)}</p>
        </div>
        <div class="flex flex-wrap gap-1.5 shrink-0">
          ${
            calc.supportsVitalAutoFill || calc.fields.some((f) => f.patientPrefillKey)
              ? `<button type="button" data-calc-prefill="${scope}" class="calc-prefill-btn px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-xl font-bold text-[11px] touch-btn">
                  <i class="fa-solid fa-heart-pulse mr-1"></i>Pré-remplir patient
                </button>`
              : ''
          }
          <button type="button" data-calc-reset="${scope}" class="calc-reset-btn px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-[11px] touch-btn">
            <i class="fa-solid fa-rotate-left mr-1"></i>Réinitialiser
          </button>
        </div>
      </div>

      ${
        calc.variants && calc.variants.length > 0
          ? `<div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2">
              <label class="font-bold text-slate-700 shrink-0">Formule / Variante :</label>
              <select data-calc-variant="${scope}" class="calc-variant-select flex-1 min-w-[200px] p-2 border border-slate-200 rounded-lg bg-white font-semibold outline-none">
                ${calc.variants
                  .map(
                    (v) =>
                      `<option value="${escapeHtml(v.value)}" ${v.value === variant ? 'selected' : ''}>${escapeHtml(v.label)}</option>`
                  )
                  .join('')}
              </select>
            </div>`
          : ''
      }

      <div class="space-y-2.5">
        ${calc.fields
          .map((field) => {
            const val = inputs[field.id];
            if (field.type === 'tooth_chart') {
              return `
                <div class="space-y-1">
                  <label class="block font-bold text-slate-700">${escapeHtml(field.label)}</label>
                  ${renderToothChartHtml(scope, field, String(val || ''))}
                </div>
              `;
            }
            if (field.type === 'bio_reference') {
              return `
                <div class="space-y-1">
                  <label class="block font-bold text-slate-700">${escapeHtml(field.label)}</label>
                  ${renderBioReferenceHtml(scope)}
                </div>
              `;
            }
            if (field.type === 'checkbox') {
              const checked = val === true || val === 'true';
              return `
                <label class="flex items-start gap-2.5 p-2.5 rounded-xl border ${
                  checked ? 'bg-sky-50/70 border-sky-300' : 'bg-slate-50/70 border-slate-200'
                } cursor-pointer hover:bg-sky-50/40 transition">
                  <input
                    type="checkbox"
                    data-calc-scope="${scope}"
                    data-calc-field="${escapeHtml(field.id)}"
                    class="calc-field-input mt-0.5 rounded text-medical-600"
                    ${checked ? 'checked' : ''}
                  />
                  <span class="font-semibold text-slate-800 leading-snug">${escapeHtml(field.label)}</span>
                </label>
              `;
            }
            if (field.type === 'radio' && field.options) {
              const cur = String(val ?? field.defaultValue ?? field.options[0]?.value ?? '');
              return `
                <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div class="font-bold text-slate-800">${escapeHtml(field.label)}</div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    ${field.options
                      .map((opt) => {
                        const isSel = cur === opt.value;
                        return `
                          <label class="flex items-start gap-2 p-2 rounded-lg border cursor-pointer ${
                            isSel ? 'bg-white border-medical-500 ring-1 ring-medical-500/30' : 'bg-white border-slate-200 hover:border-slate-300'
                          }">
                            <input
                              type="radio"
                              name="calc-${scope}-${escapeHtml(calc.id)}-${escapeHtml(field.id)}"
                              value="${escapeHtml(opt.value)}"
                              data-calc-scope="${scope}"
                              data-calc-field="${escapeHtml(field.id)}"
                              class="calc-field-input mt-0.5 text-medical-600"
                              ${isSel ? 'checked' : ''}
                            />
                            <span class="text-slate-700 font-medium leading-snug">${escapeHtml(opt.label)}</span>
                          </label>
                        `;
                      })
                      .join('')}
                  </div>
                </div>
              `;
            }
            if (field.type === 'select' && field.options) {
              const cur = String(val ?? field.defaultValue ?? field.options[0]?.value ?? '');
              return `
                <div class="space-y-1">
                  <label class="block font-bold text-slate-700">${escapeHtml(field.label)}</label>
                  <select
                    data-calc-scope="${scope}"
                    data-calc-field="${escapeHtml(field.id)}"
                    class="calc-field-input w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white font-semibold outline-none focus:ring-2 focus:ring-medical-500"
                  >
                    ${field.options
                      .map(
                        (opt) =>
                          `<option value="${escapeHtml(opt.value)}" ${cur === opt.value ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`
                      )
                      .join('')}
                  </select>
                </div>
              `;
            }

            const rawVal = val !== undefined && val !== null ? String(val) : '';
            const inputType = field.type === 'date' ? 'date' : field.type === 'text' ? 'text' : 'number';
            const numAttrs =
              inputType === 'number'
                ? `${field.min !== undefined ? `min="${field.min}"` : ''} ${field.max !== undefined ? `max="${field.max}"` : ''} step="${field.step ?? 'any'}"`
                : '';
            return `
              <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 rounded-xl bg-slate-50/70 border border-slate-200">
                <label class="sm:col-span-7 font-bold text-slate-700 leading-snug">${escapeHtml(field.label)}</label>
                <div class="sm:col-span-5 flex items-center gap-1.5">
                  <input
                    type="${inputType}"
                    data-calc-scope="${scope}"
                    data-calc-field="${escapeHtml(field.id)}"
                    value="${escapeHtml(rawVal)}"
                    ${numAttrs}
                    placeholder="${escapeHtml(field.placeholder || '')}"
                    class="calc-field-input w-full p-2 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 outline-none focus:ring-2 focus:ring-medical-500"
                  />
                  ${
                    field.unit
                      ? `<span class="text-[11px] font-bold text-slate-500 shrink-0 min-w-[46px] text-right">${escapeHtml(field.unit)}</span>`
                      : ''
                  }
                </div>
              </div>
            `;
          })
          .join('')}
      </div>

      <!-- RÉSULTAT EN TEMPS RÉEL -->
      <div id="calc-result-box-${scope}">
        ${renderCalculatorResultInnerHtml(result, scope)}
      </div>

      <!-- FORMULE, SEUILS ET RÉFÉRENCE -->
      <div class="grid grid-cols-1 gap-2 text-[11px] bg-slate-50 p-3 rounded-xl border border-slate-200">
        <div>
          <span class="font-bold text-slate-800">Formule / Barème :</span>
          <span class="text-slate-600">${escapeHtml(calc.formulaText)}</span>
        </div>
        <div>
          <span class="font-bold text-slate-800">Seuils d’interprétation :</span>
          <span class="text-slate-600">${escapeHtml(calc.thresholdsText)}</span>
        </div>
        <div>
          <span class="font-bold text-slate-800">Référence scientifique :</span>
          <span class="text-slate-600 italic">${escapeHtml(calc.referenceText)}</span>
        </div>
        <div class="pt-1.5 border-t border-slate-200 text-[10px] text-slate-500 flex items-start gap-1.5">
          <i class="fa-solid fa-triangle-exclamation text-amber-600 mt-0.5"></i>
          <span>Outil d’aide au calcul et à la révision médicale : ne remplace pas le jugement clinique ni la vérification des référentiels en vigueur.</span>
        </div>
      </div>
    </div>
  `;
}

function insertTextIntoTarget(targetId: 'om-gen-free' | 'field-obs-medicale', text: string): void {
  const el = $input(targetId);
  if (!el || !text.trim()) return;
  const current = el.value.trim();
  if (!current.includes(text)) {
    el.value = current ? `${current}\n${text}` : text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  showToast(
    targetId === 'om-gen-free'
      ? 'Score ajouté dans Examen physique → État général'
      : 'Score inséré dans l’Observation médicale'
  );
}

function bindInsertButtons(root: HTMLElement, scope: 'full' | 'obs'): void {
  const getState = () => (scope === 'full' ? fullState : obsInlineState);
  root.querySelectorAll<HTMLButtonElement>('.calc-insert-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = getState();
      const calc = getCalculatorById(st.activeCalcId);
      if (!calc) return;
      const inputs = ensureInputs(calc, st.inputsByCalc);
      const variant = st.activeVariant || calc.variants?.[0]?.value || '';
      const res = calc.calculate(inputs, variant);
      if (!res.valid || !res.clinicalSummaryLine) return;

      const target = (btn.dataset.calcTarget as 'om-gen-free' | 'field-obs-medicale') || 'field-obs-medicale';
      if (!hooks.hasActivePatientForm()) {
        navigator.clipboard?.writeText?.(res.clinicalSummaryLine);
        showToast('Résultat copié (ouvrez un dossier patient pour insertion directe)');
        return;
      }
      insertTextIntoTarget(target, res.clinicalSummaryLine);
      if (scope === 'full') {
        hooks.onReturnToObservation();
      }
    });
  });
}

function bindCardEvents(container: HTMLElement, scope: 'full' | 'obs'): void {
  const getState = () => (scope === 'full' ? fullState : obsInlineState);

  container.querySelectorAll<HTMLSelectElement>('.calc-variant-select').forEach((sel) => {
    sel.addEventListener('change', () => {
      const st = getState();
      st.activeVariant = sel.value;
      if (scope === 'full') renderFullCalculatorsView();
      else renderObsInlineCalculator();
    });
  });

  container.querySelectorAll<HTMLInputElement | HTMLSelectElement>('.calc-field-input').forEach((el) => {
    const isDiscrete = el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio';
    const evt = isDiscrete ? 'change' : 'input';
    el.addEventListener(evt, () => {
      const st = getState();
      const calc = getCalculatorById(st.activeCalcId);
      if (!calc) return;
      const inputs = ensureInputs(calc, st.inputsByCalc);
      const fieldId = el.dataset.calcField || '';
      if (!fieldId) return;
      if (el instanceof HTMLInputElement && el.type === 'checkbox') {
        inputs[fieldId] = el.checked;
      } else {
        inputs[fieldId] = el.value;
      }

      if (isDiscrete) {
        if (scope === 'full') renderFullCalculatorsView();
        else renderObsInlineCalculator();
      } else {
        const resultBox = $(`calc-result-box-${scope}`);
        if (resultBox) {
          const variant = st.activeVariant || calc.variants?.[0]?.value || '';
          const res = calc.calculate(inputs, variant);
          resultBox.innerHTML = renderCalculatorResultInnerHtml(res, scope);
          bindInsertButtons(resultBox, scope);
        }
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.calc-tooth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = getState();
      const calc = getCalculatorById(st.activeCalcId);
      if (!calc) return;
      const inputs = ensureInputs(calc, st.inputsByCalc);
      const fieldId = btn.dataset.calcField || 'selected_teeth';
      const tooth = btn.dataset.calcTooth || '';
      const set = new Set(
        String(inputs[fieldId] || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      );
      if (set.has(tooth)) set.delete(tooth);
      else set.add(tooth);
      inputs[fieldId] = Array.from(set).sort().join(', ');
      if (scope === 'full') renderFullCalculatorsView();
      else renderObsInlineCalculator();
    });
  });

  container.querySelectorAll<HTMLInputElement>('.calc-bio-search').forEach((inp) => {
    inp.addEventListener('input', () => {
      fullState.bioSearch = inp.value;
      const listEl = $(`calc-bio-list-${scope}`);
      if (listEl) {
        listEl.innerHTML = renderBioRowsHtml();
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.calc-reset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = getState();
      delete st.inputsByCalc[st.activeCalcId];
      if (scope === 'full') renderFullCalculatorsView();
      else renderObsInlineCalculator();
      showToast('Champs du calculateur réinitialisés');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.calc-prefill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = getState();
      const calc = getCalculatorById(st.activeCalcId);
      if (!calc) return;
      const parsed = parseVitalSignsFromForm();
      st.inputsByCalc[calc.id] = {
        ...ensureInputs(calc, st.inputsByCalc),
        ...buildPrefillInputsForCalculator(calc, parsed),
      };
      if (scope === 'full') renderFullCalculatorsView();
      else renderObsInlineCalculator();
      showToast('Paramètres vitaux & patient importés dans le calculateur');
    });
  });

  bindInsertButtons(container, scope);
}

// ============================================================================
// 1. VUE COMPLÈTE "SCOREMED" (#view-calculators)
// ============================================================================
export function renderFullCalculatorsView(): void {
  const catBox = $('calc-categories-bar');
  const listBox = $('calc-catalog-list');
  const activeBox = $('calc-active-detail');
  const countBadge = $('calc-catalog-count');
  if (!catBox || !listBox || !activeBox) return;

  catBox.innerHTML = CALCULATOR_CATEGORIES.map((cat) => {
    const active = fullState.category === cat.id;
    const count =
      cat.id === 'all'
        ? ALL_CALCULATORS.length
        : ALL_CALCULATORS.filter((c) => c.category === cat.id).length;
    return `
      <button
        type="button"
        data-calc-cat="${cat.id}"
        class="calc-cat-btn px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center gap-1.5 ${
          active
            ? 'bg-medical-600 text-white border-medical-700 shadow-xs'
            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
        }"
      >
        <i class="fa-solid ${cat.icon}"></i>
        <span>${escapeHtml(cat.shortLabel)}</span>
        <span class="px-1.5 py-0.2 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}">${count}</span>
      </button>
    `;
  }).join('');

  catBox.querySelectorAll<HTMLButtonElement>('.calc-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      fullState.category = (btn.dataset.calcCat as CalculatorCategoryId) || 'all';
      renderFullCalculatorsView();
    });
  });

  const filtered = filterCalculators(fullState.search, fullState.category, fullState.sortAlpha);
  if (countBadge) {
    countBadge.textContent = `${filtered.length} / ${ALL_CALCULATORS.length} indices`;
  }

  if (filtered.length > 0 && !filtered.some((c) => c.id === fullState.activeCalcId)) {
    fullState.activeCalcId = filtered[0].id;
    fullState.activeVariant = filtered[0].variants?.[0]?.value || '';
  }

  listBox.innerHTML = filtered.length
    ? filtered
        .map((c) => {
          const isSel = c.id === fullState.activeCalcId;
          const badge = getTypeBadgeMeta(c.type);
          return `
            <button
              type="button"
              data-calc-pick="${c.id}"
              class="calc-pick-btn w-full text-left p-2.5 rounded-xl border transition space-y-1 ${
                isSel
                  ? 'bg-sky-50 border-medical-500 ring-1 ring-medical-500/30'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-xs text-slate-900 leading-snug">${escapeHtml(c.title)}</span>
              </div>
              <div class="text-[11px] text-slate-500 line-clamp-2">${escapeHtml(c.description)}</div>
              <div class="flex items-center justify-between gap-2 pt-0.5">
                <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold ${badge.cls}">${escapeHtml(badge.label)}</span>
                <span class="text-[10px] font-semibold text-medical-700">${isSel ? 'Sélectionné' : 'Ouvrir →'}</span>
              </div>
            </button>
          `;
        })
        .join('')
    : `<div class="p-4 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">Aucun calculateur trouvé pour "${escapeHtml(fullState.search)}".</div>`;

  listBox.querySelectorAll<HTMLButtonElement>('.calc-pick-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.calcPick || '';
      const found = getCalculatorById(id);
      if (!found) return;
      fullState.activeCalcId = found.id;
      fullState.activeVariant = found.variants?.[0]?.value || '';
      if (found.supportsVitalAutoFill) {
        const parsed = parseVitalSignsFromForm();
        fullState.inputsByCalc[found.id] = {
          ...ensureInputs(found, fullState.inputsByCalc),
          ...buildPrefillInputsForCalculator(found, parsed),
        };
      }
      renderFullCalculatorsView();
      activeBox.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    });
  });

  const activeCalc = getCalculatorById(fullState.activeCalcId) || filtered[0] || ALL_CALCULATORS[0];
  if (activeCalc) {
    const inputs = ensureInputs(activeCalc, fullState.inputsByCalc);
    const variant = fullState.activeVariant || activeCalc.variants?.[0]?.value || '';
    activeBox.innerHTML = renderCalculatorInteractiveCard(activeCalc, 'full', inputs, variant);
    bindCardEvents(activeBox, 'full');
  }
}

export function openCalculatorInFullView(calcId = 'adiva'): void {
  const found = getCalculatorById(calcId);
  if (found) {
    fullState.activeCalcId = found.id;
    fullState.activeVariant = found.variants?.[0]?.value || '';
    fullState.category = 'all';
    if (found.supportsVitalAutoFill) {
      const parsed = parseVitalSignsFromForm();
      fullState.inputsByCalc[found.id] = {
        ...ensureInputs(found, fullState.inputsByCalc),
        ...buildPrefillInputsForCalculator(found, parsed),
      };
    }
  }
  hooks.onOpenFullCalculatorsView();
  renderFullCalculatorsView();
}

export function handleFullCalcSearchInput(value: string): void {
  fullState.search = value;
  renderFullCalculatorsView();
}

export function toggleFullCalcAlphaSort(): void {
  fullState.sortAlpha = !fullState.sortAlpha;
  const btn = $('calc-sort-alpha-btn');
  if (btn) {
    btn.className = fullState.sortAlpha
      ? 'px-3 py-2 bg-medical-600 text-white rounded-xl text-xs font-bold shrink-0 touch-btn'
      : 'px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold shrink-0 touch-btn';
  }
  renderFullCalculatorsView();
}

// ============================================================================
// 2. SCORES AUTO-CALCULÉS SUR LES SIGNES GÉNÉRAUX & CONSTANTES VITALES
// ============================================================================
export function renderVitalSignScoresLive(): void {
  const box = $('vital-scores-live-panel');
  if (!box) return;

  const parsed = parseVitalSignsFromForm();
  const summary = computeVitalSignsLiveScores(parsed);

  const pillColor = (risk: RiskLevel, complete: boolean) => {
    if (!complete) return 'bg-white border-slate-200 text-slate-500';
    if (risk === 'high') return 'bg-rose-50 border-rose-300 text-rose-900';
    if (risk === 'moderate') return 'bg-amber-50 border-amber-300 text-amber-900';
    if (risk === 'normal' || risk === 'low') return 'bg-emerald-50 border-emerald-300 text-emerald-900';
    return 'bg-sky-50 border-sky-200 text-sky-900';
  };

  box.innerHTML = `
    <div class="p-3 rounded-xl bg-gradient-to-br from-sky-50/90 to-indigo-50/70 border border-sky-200 space-y-2.5 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="font-bold text-slate-800 flex items-center gap-1.5">
          <i class="fa-solid fa-calculator text-medical-600"></i>
          <span>Scores automatiques sur les signes généraux &amp; constantes</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${
            summary.formattedSummary
              ? `<button type="button" id="vital-scores-insert-btn" class="px-2.5 py-1 bg-medical-600 hover:bg-medical-700 text-white rounded-lg font-bold text-[11px] touch-btn">
                  <i class="fa-solid fa-plus mr-1"></i>Insérer dans État général
                </button>`
              : ''
          }
          <button type="button" id="vital-scores-open-all-btn" class="px-2.5 py-1 bg-white hover:bg-slate-50 text-medical-700 border border-medical-200 rounded-lg font-bold text-[11px] touch-btn">
            ScoreMed (${ALL_CALCULATORS.length}) →
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        ${summary.scores
          .map(
            (s) => `
          <button
            type="button"
            data-vital-open-calc="${escapeHtml(s.calculatorId)}"
            class="vital-score-card text-left p-2 rounded-xl border transition hover:shadow-xs ${pillColor(s.riskLevel, s.complete)}"
            title="Cliquer pour ouvrir le calculateur ${escapeHtml(s.name)}"
          >
            <div class="text-[10px] font-bold uppercase tracking-wide opacity-80 truncate">${escapeHtml(s.name)}</div>
            <div class="text-sm font-extrabold mt-0.5">${escapeHtml(s.valueText)}</div>
            <div class="text-[10px] leading-tight opacity-90 line-clamp-2 mt-0.5">${escapeHtml(s.interpretation)}</div>
          </button>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  $('vital-scores-insert-btn')?.addEventListener('click', () => {
    if (summary.formattedSummary) {
      insertTextIntoTarget('om-gen-free', summary.formattedSummary);
    }
  });

  $('vital-scores-open-all-btn')?.addEventListener('click', () => {
    openCalculatorInFullView('pam');
  });

  box.querySelectorAll<HTMLButtonElement>('.vital-score-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cid = btn.dataset.vitalOpenCalc || 'pam';
      const found = getCalculatorById(cid);
      if (!found) return;
      obsInlineState.activeCalcId = found.id;
      obsInlineState.activeVariant = found.variants?.[0]?.value || '';
      obsInlineState.inputsByCalc[found.id] = {
        ...ensureInputs(found, obsInlineState.inputsByCalc),
        ...buildPrefillInputsForCalculator(found, parseVitalSignsFromForm()),
      };
      renderObsInlineCalculator();
      $('obs-calculators-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });
}

// ============================================================================
// 3. INTERFACE CALCULATEURS DIRECTE DANS LA SAISIE D'OBSERVATION (#tab-content-obs)
// ============================================================================
export function renderObsInlineCalculator(): void {
  const quickBar = $('obs-calc-quick-bar');
  const selectEl = $input('obs-calc-select') as HTMLSelectElement | null;
  const host = $('obs-calc-inline-body');
  if (!host) return;

  const filtered = filterCalculators(obsInlineState.search, 'all', true);

  if (selectEl) {
    const prevVal = obsInlineState.activeCalcId;
    selectEl.innerHTML = filtered
      .map(
        (c) =>
          `<option value="${escapeHtml(c.id)}" ${c.id === prevVal ? 'selected' : ''}>${escapeHtml(c.title)}</option>`
      )
      .join('');
    if (filtered.length > 0 && !filtered.some((c) => c.id === obsInlineState.activeCalcId)) {
      obsInlineState.activeCalcId = filtered[0].id;
      obsInlineState.activeVariant = filtered[0].variants?.[0]?.value || '';
    }
  }

  if (quickBar) {
    quickBar.innerHTML = QUICK_OBS_CALC_IDS.map((id) => {
      const c = getCalculatorById(id);
      if (!c) return '';
      const active = obsInlineState.activeCalcId === c.id;
      return `
        <button
          type="button"
          data-obs-calc-pick="${escapeHtml(c.id)}"
          class="obs-calc-quick-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
            active
              ? 'bg-medical-600 text-white border-medical-700 shadow-xs'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-50'
          }"
        >
          ${escapeHtml(c.shortTitle || c.title)}
        </button>
      `;
    }).join('');

    quickBar.querySelectorAll<HTMLButtonElement>('.obs-calc-quick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.obsCalcPick || 'adiva';
        const found = getCalculatorById(cid);
        if (!found) return;
        obsInlineState.activeCalcId = found.id;
        obsInlineState.activeVariant = found.variants?.[0]?.value || '';
        if (found.supportsVitalAutoFill) {
          obsInlineState.inputsByCalc[found.id] = {
            ...ensureInputs(found, obsInlineState.inputsByCalc),
            ...buildPrefillInputsForCalculator(found, parseVitalSignsFromForm()),
          };
        }
        renderObsInlineCalculator();
      });
    });
  }

  const calc = getCalculatorById(obsInlineState.activeCalcId) || ALL_CALCULATORS[0];
  if (!calc) return;
  const inputs = ensureInputs(calc, obsInlineState.inputsByCalc);
  const variant = obsInlineState.activeVariant || calc.variants?.[0]?.value || '';
  host.innerHTML = renderCalculatorInteractiveCard(calc, 'obs', inputs, variant);
  bindCardEvents(host, 'obs');
}

export function handleObsCalcSearchInput(value: string): void {
  obsInlineState.search = value;
  renderObsInlineCalculator();
}

export function handleObsCalcSelectChange(calcId: string): void {
  const found = getCalculatorById(calcId);
  if (!found) return;
  obsInlineState.activeCalcId = found.id;
  obsInlineState.activeVariant = found.variants?.[0]?.value || '';
  if (found.supportsVitalAutoFill) {
    obsInlineState.inputsByCalc[found.id] = {
      ...ensureInputs(found, obsInlineState.inputsByCalc),
      ...buildPrefillInputsForCalculator(found, parseVitalSignsFromForm()),
    };
  }
  renderObsInlineCalculator();
}

export function initCalculatorsModule(customHooks: CalculatorsUIHooks): void {
  hooks = customHooks;
  renderFullCalculatorsView();
  renderVitalSignScoresLive();
  renderObsInlineCalculator();
}
