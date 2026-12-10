import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';
import type {
  CustomBlueButton,
  CustomPlacement,
  CustomSectionConfig,
  CustomTextZone,
  StageId,
  UserObservationSettings,
} from './types';
import { $, $input, escapeHtml, safeJsonParse, setHidden, setText, showToast } from './utils';

export type SettingsCategory = 'menu' | 'account' | 'ai' | 'om' | 'stage' | 'app';

const LOCAL_SETTINGS_PREFIX = 'medobs_obs_settings_v1_';
const LOCAL_PERSONALIZED_STAGES_PREFIX = 'medobs_personalized_stages_v1_';

const STAGE_LABEL_FALLBACKS: Record<StageId, string> = {
  psychiatrie: 'Psychiatrie',
  neurologie: 'Neurologie',
  gastroenterologie: 'Gastro-entérologie',
  cardiologie: 'Cardiologie',
  rhumatologie: 'Rhumatologie',
  dermatologie: 'Dermatologie',
  nephrologie: 'Néphrologie',
  gyneco_obstetrique: 'Gynéco-obstétrique',
  pediatrie: 'Pédiatrie',
};

export const STANDARD_TARGET_FIELDS: Array<{ id: string; label: string }> = [
  { id: 'field-hdm', label: 'Histoire de la maladie (HdM)' },
  { id: 'atcd-tox-free', label: 'ATCD — Habitudes toxiques' },
  { id: 'atcd-psy-free', label: 'ATCD — Psychiatriques' },
  { id: 'atcd-med-free', label: 'ATCD — Médicaux' },
  { id: 'field-biographie', label: 'Biographie (synthèse)' },
  { id: 'om-gen-free', label: 'Examen Physique — État général' },
  { id: 'om-cardio-free', label: 'Examen Physique — Cardiovasculaire' },
  { id: 'om-pulmo-free', label: 'Examen Physique — Pleuropulmonaire' },
  { id: 'om-abdo-free', label: 'Examen Physique — Abdominal' },
  { id: 'om-neuro-free', label: 'Examen Physique — Neurologique' },
  { id: 'om-gang-free', label: 'Examen Physique — Aires ganglionnaires' },
  { id: 'om-pres-free', label: 'OM Psy — Présentation & comportement' },
  { id: 'om-inst-free', label: 'OM Psy — Conduites instinctuelles' },
  { id: 'om-soc-free', label: 'OM Psy — Conduites sociales & dangerosité' },
  { id: 'om-pens-free', label: 'OM Psy — Fonctions supérieures & pensée' },
  { id: 'om-aff-free', label: 'OM Psy — Affects, humeur & anxiété' },
  { id: 'field-paraclinique-demande', label: 'Bilans paracliniques demandés' },
  { id: 'field-paraclinique-attendus', label: 'Résultats attendus' },
  { id: 'field-traitement', label: 'Traitement / Conduite à tenir (CAT)' },
  { id: 'field-hypothese-diag-1', label: 'Hypothèse diagnostique #1 (étiologie)' },
  { id: 'field-hypothese-pour-1', label: 'Arguments pour #1 (diag. positif)' },
  { id: 'field-hypothese-contre-1', label: 'Arguments contre #1 (absence diag. positif)' },
  { id: 'field-obs-medicale', label: 'Observation médicale complète (finale)' },
];

const PLACEMENT_LABELS: Record<CustomPlacement, string> = {
  form_top: 'Haut de la fiche',
  atcd: 'Section ATCD',
  hdm: 'Section Histoire de la maladie',
  examen_phy: 'Section Examen physique',
  examen_psy: 'Section Examen psychiatrique',
  conclusion: 'Section Conclusion / CAT',
};

const DEFAULT_SECTIONS: CustomSectionConfig[] = [
  { id: 'sec_identite', key: 'identite', title: 'Identité :', enabled: true, instruction: '' },
  { id: 'sec_motif', key: 'motif', title: "Motif d'hospitalisation :", enabled: true, instruction: '' },
  { id: 'sec_atcd', key: 'atcd', title: 'ATCD :', enabled: true, instruction: '' },
  { id: 'sec_bio', key: 'biographie', title: 'Biographie :', enabled: true, instruction: '' },
  { id: 'sec_hdm', key: 'hdm', title: 'Histoire de la maladie :', enabled: true, instruction: '' },
  { id: 'sec_psy', key: 'examen_psy', title: 'Examen psychiatrique :', enabled: true, instruction: '' },
  { id: 'sec_phy', key: 'examen_phy', title: 'Examen physique :', enabled: true, instruction: '' },
  { id: 'sec_conc', key: 'conclusion', title: 'Conclusion :', enabled: true, instruction: '' },
];

interface SettingsInitOptions {
  db: Firestore | null;
  getActiveUid: () => string;
  getUserLabel: () => string;
  isOffline: () => boolean;
  getActiveStageId?: () => StageId;
  getActiveStageName?: () => string;
  onPersonalizedStagesChanged?: (stages: StageId[]) => void;
}

const settingsState = {
  db: null as Firestore | null,
  getActiveUid: () => 'local_user',
  getUserLabel: () => 'Mode Local',
  isOffline: () => true,
  getActiveStageId: (): StageId => 'psychiatrie',
  getActiveStageName: (): string => 'Psychiatrie',
  onPersonalizedStagesChanged: undefined as ((stages: StageId[]) => void) | undefined,
  current: null as UserObservationSettings | null,
  currentStageId: 'psychiatrie' as StageId,
  activeCategory: 'menu' as SettingsCategory,
  pendingReset: false,
  resetTimer: undefined as ReturnType<typeof setTimeout> | undefined,
};

export function getActiveSettingsCategory(): SettingsCategory {
  return settingsState.activeCategory;
}

export function syncSettingsCategoryUI(): void {
  const cat = settingsState.activeCategory;
  setHidden('settings-menu-overview', cat !== 'menu');
  setHidden('settings-subnav-bar', cat === 'menu');
  setHidden('settings-menu-back-btn', cat === 'menu');

  const panels: Array<Exclude<SettingsCategory, 'menu'>> = ['account', 'ai', 'om', 'stage', 'app'];
  panels.forEach((p) => {
    setHidden(`settings-panel-${p}`, cat !== p);
    const pill = $(`settings-subnav-${p}`);
    if (pill) {
      pill.className =
        cat === p
          ? 'px-3 py-1.5 rounded-xl bg-medical-600 text-white font-bold text-xs whitespace-nowrap shrink-0 shadow-xs transition touch-btn'
          : 'px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs whitespace-nowrap shrink-0 transition touch-btn';
    }
  });
}

export function setActiveSettingsCategory(cat: SettingsCategory): void {
  settingsState.activeCategory = cat;
  syncSettingsCategoryUI();
  if (cat !== 'menu') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function getDefaultTitleForStage(stageId: StageId): string {
  if (stageId === 'psychiatrie') return "L'observation en psychiatrie";
  const label = STAGE_LABEL_FALLBACKS[stageId] || 'Médecine';
  return `L'observation en ${label.toLowerCase()}`;
}

export function createDefaultObservationSettings(
  uid = 'local_user',
  stageId: StageId = settingsState.getActiveStageId()
): UserObservationSettings {
  return {
    ownerUid: uid,
    observationTitle: getDefaultTitleForStage(stageId),
    draftingStylePrompt: '',
    includeEmptyHyphens: false,
    sections: DEFAULT_SECTIONS.map((s) => ({ ...s })),
    customZones: [],
    blueButtons: [],
    updatedAt: new Date().toISOString(),
  };
}

function normalizeSettings(
  raw: Partial<UserObservationSettings> | null | undefined,
  uid: string,
  stageId: StageId = settingsState.getActiveStageId()
): UserObservationSettings {
  const def = createDefaultObservationSettings(uid, stageId);
  if (!raw || typeof raw !== 'object') return def;

  const rawSections = Array.isArray(raw.sections) ? raw.sections : [];
  const mergedSections: CustomSectionConfig[] = [];
  const seenKeys = new Set<string>();

  rawSections.forEach((sec) => {
    if (!sec || !sec.key) return;
    const base = def.sections.find((d) => d.key === sec.key);
    if (base && !seenKeys.has(sec.key)) {
      seenKeys.add(sec.key);
      mergedSections.push({
        id: sec.id || base.id,
        key: base.key,
        title: String(sec.title || base.title),
        enabled: sec.enabled !== false,
        instruction: String(sec.instruction || ''),
      });
    }
  });

  def.sections.forEach((base) => {
    if (!seenKeys.has(base.key)) {
      mergedSections.push({ ...base });
    }
  });

  return {
    ownerUid: uid,
    observationTitle: String(raw.observationTitle ?? def.observationTitle).trim() || def.observationTitle,
    draftingStylePrompt: String(raw.draftingStylePrompt ?? ''),
    includeEmptyHyphens: Boolean(raw.includeEmptyHyphens),
    sections: mergedSections,
    customZones: Array.isArray(raw.customZones)
      ? raw.customZones.map((z) => ({
          id: String(z.id || `zone_${Date.now()}`),
          title: String(z.title || 'Zone personnalisée'),
          placeholder: String(z.placeholder || 'Saisissez ici...'),
          defaultValue: String(z.defaultValue || ''),
          placement: (PLACEMENT_LABELS[z.placement] ? z.placement : 'conclusion') as CustomPlacement,
          includeInObservation: z.includeInObservation !== false,
        }))
      : [],
    blueButtons: Array.isArray(raw.blueButtons)
      ? raw.blueButtons.map((b) => ({
          id: String(b.id || `blue_${Date.now()}`),
          label: String(b.label || '+ Bouton'),
          fillText: String(b.fillText || ''),
          targetFieldId: String(b.targetFieldId || 'field-hdm'),
          mode: b.mode === 'replace' ? 'replace' : 'append',
        }))
      : [],
    updatedAt: String(raw.updatedAt || def.updatedAt),
  };
}

function getLocalSettingsKey(
  uid = settingsState.getActiveUid(),
  stageId: StageId = settingsState.getActiveStageId()
): string {
  const safeUid = uid || 'local_user';
  return stageId === 'psychiatrie'
    ? `${LOCAL_SETTINGS_PREFIX}${safeUid}`
    : `${LOCAL_SETTINGS_PREFIX}${safeUid}__${stageId}`;
}

function getCloudSettingsDocId(stageId: StageId): string {
  return stageId === 'psychiatrie' ? 'observation_config' : `observation_config_${stageId}`;
}

function getPersonalizedStorageKey(uid = settingsState.getActiveUid()): string {
  return `${LOCAL_PERSONALIZED_STAGES_PREFIX}${uid || 'local_user'}`;
}

export function getPersonalizedStageIds(): StageId[] {
  const uid = settingsState.getActiveUid();
  const saved = safeJsonParse<StageId[]>(localStorage.getItem(getPersonalizedStorageKey(uid)), []);
  const set = new Set<StageId>(['psychiatrie']);
  (Array.isArray(saved) ? saved : []).forEach((s) => {
    if (s && s in STAGE_LABEL_FALLBACKS) set.add(s);
  });
  (Object.keys(STAGE_LABEL_FALLBACKS) as StageId[]).forEach((sid) => {
    if (localStorage.getItem(getLocalSettingsKey(uid, sid))) {
      set.add(sid);
    }
  });
  return Array.from(set);
}

export function isStagePersonalized(stageId: StageId): boolean {
  return stageId === 'psychiatrie' || getPersonalizedStageIds().includes(stageId);
}

function markStagePersonalized(stageId: StageId, personalized = true): void {
  const uid = settingsState.getActiveUid();
  const current = new Set<StageId>(getPersonalizedStageIds());
  if (personalized || stageId === 'psychiatrie') {
    current.add(stageId);
  } else {
    current.delete(stageId);
  }
  const arr = Array.from(current);
  try {
    localStorage.setItem(getPersonalizedStorageKey(uid), JSON.stringify(arr));
  } catch {
    // ignore
  }
  settingsState.onPersonalizedStagesChanged?.(arr);
}

function loadLocalSettings(
  uid = settingsState.getActiveUid(),
  stageId: StageId = settingsState.getActiveStageId()
): UserObservationSettings {
  const parsed = safeJsonParse<Partial<UserObservationSettings> | null>(
    localStorage.getItem(getLocalSettingsKey(uid, stageId)),
    null
  );
  return normalizeSettings(parsed, uid, stageId);
}

function saveLocalSettings(
  cfg: UserObservationSettings,
  stageId: StageId = settingsState.getActiveStageId()
): void {
  try {
    localStorage.setItem(getLocalSettingsKey(cfg.ownerUid, stageId), JSON.stringify(cfg));
  } catch (err) {
    console.warn('Sauvegarde locale paramètres impossible :', err);
  }
}

export function initSettingsModule(opts: SettingsInitOptions): void {
  settingsState.db = opts.db;
  settingsState.getActiveUid = opts.getActiveUid;
  settingsState.getUserLabel = opts.getUserLabel;
  settingsState.isOffline = opts.isOffline;
  if (opts.getActiveStageId) settingsState.getActiveStageId = opts.getActiveStageId;
  if (opts.getActiveStageName) settingsState.getActiveStageName = opts.getActiveStageName;
  if (opts.onPersonalizedStagesChanged) settingsState.onPersonalizedStagesChanged = opts.onPersonalizedStagesChanged;

  const stageId = settingsState.getActiveStageId();
  settingsState.currentStageId = stageId;
  settingsState.current = loadLocalSettings(opts.getActiveUid(), stageId);
  renderSettingsView();
  renderFormCustomizations();
}

export function getUserObservationSettings(): UserObservationSettings {
  const uid = settingsState.getActiveUid();
  const stageId = settingsState.getActiveStageId();
  if (!settingsState.current || settingsState.current.ownerUid !== uid || settingsState.currentStageId !== stageId) {
    settingsState.currentStageId = stageId;
    settingsState.current = loadLocalSettings(uid, stageId);
  }
  return settingsState.current;
}

export async function syncObservationSettingsFromCloud(): Promise<void> {
  const uid = settingsState.getActiveUid();
  const stageId = settingsState.getActiveStageId();
  settingsState.currentStageId = stageId;
  const localCfg = loadLocalSettings(uid, stageId);
  settingsState.current = localCfg;

  if (!settingsState.isOffline() && settingsState.db && uid && uid !== 'local_user') {
    try {
      const ref = doc(settingsState.db, 'users', uid, 'settings', getCloudSettingsDocId(stageId));
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const cloudCfg = normalizeSettings(snap.data() as Partial<UserObservationSettings>, uid, stageId);
        const cloudTime = Date.parse(cloudCfg.updatedAt || '') || 0;
        const localTime = Date.parse(localCfg.updatedAt || '') || 0;
        if (cloudTime >= localTime) {
          settingsState.current = cloudCfg;
          saveLocalSettings(cloudCfg, stageId);
        } else {
          await setDoc(ref, localCfg, { merge: true });
        }
        markStagePersonalized(stageId, true);
      }
    } catch (err) {
      console.warn('Chargement paramètres Firestore impossible :', err);
    }
  }

  renderSettingsView();
  renderFormCustomizations();
}

async function persistObservationSettings(showSuccessToast = true): Promise<void> {
  const uid = settingsState.getActiveUid();
  const stageId = settingsState.getActiveStageId();
  settingsState.currentStageId = stageId;
  const cfg = normalizeSettings(settingsState.current, uid, stageId);
  cfg.updatedAt = new Date().toISOString();
  settingsState.current = cfg;
  saveLocalSettings(cfg, stageId);
  markStagePersonalized(stageId, true);

  if (!settingsState.isOffline() && settingsState.db && uid && uid !== 'local_user') {
    try {
      await setDoc(doc(settingsState.db, 'users', uid, 'settings', getCloudSettingsDocId(stageId)), cfg, { merge: true });
    } catch (err) {
      console.warn('Enregistrement paramètres Firestore impossible :', err);
      if (showSuccessToast) {
        showToast('Paramètres enregistrés localement (synchro cloud indisponible)');
      }
      renderFormCustomizations();
      renderSettingsView();
      return;
    }
  }

  renderFormCustomizations();
  renderSettingsView();
  if (showSuccessToast) {
    showToast(`Paramètres enregistrés pour ${settingsState.getActiveStageName()}`);
  }
}

export async function saveGeneralSettingsFromUI(): Promise<void> {
  const cfg = getUserObservationSettings();
  const stageId = settingsState.getActiveStageId();
  const titleEl = $input('settings-obs-title');
  const promptEl = $input('settings-drafting-prompt');
  const hyphenEl = $input('settings-include-hyphens') as HTMLInputElement | null;

  cfg.observationTitle = (titleEl?.value || '').trim() || getDefaultTitleForStage(stageId);
  cfg.draftingStylePrompt = promptEl?.value || '';
  cfg.includeEmptyHyphens = hyphenEl ? hyphenEl.checked : true;

  await persistObservationSettings(true);
}

export async function addCustomTextZoneFromUI(): Promise<void> {
  const title = ($input('new-zone-title')?.value || '').trim();
  const placement = (($input('new-zone-placement')?.value || 'conclusion') as CustomPlacement);
  const defaultValue = ($input('new-zone-default')?.value || '').trim();
  const placeholder = ($input('new-zone-placeholder')?.value || '').trim() || `Saisir ${title.toLowerCase() || 'ici'}...`;
  const includeCb = $input('new-zone-include') as HTMLInputElement | null;

  if (!title) {
    showToast('Donnez un titre à la zone de texte');
    return;
  }

  const cfg = getUserObservationSettings();
  const zone: CustomTextZone = {
    id: `cz_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    title,
    placeholder,
    defaultValue,
    placement,
    includeInObservation: includeCb ? includeCb.checked : true,
  };

  cfg.customZones.push(zone);
  if ($input('new-zone-title')) $input('new-zone-title')!.value = '';
  if ($input('new-zone-default')) $input('new-zone-default')!.value = '';
  if ($input('new-zone-placeholder')) $input('new-zone-placeholder')!.value = '';

  await persistObservationSettings(false);
  showToast(`Zone de texte "${title}" ajoutée`);
}

export async function addCustomBlueButtonFromUI(): Promise<void> {
  const label = ($input('new-blue-label')?.value || '').trim();
  const fillText = ($input('new-blue-text')?.value || '').trim();
  const targetFieldId = ($input('new-blue-target')?.value || 'field-hdm').trim();
  const mode = (($input('new-blue-mode')?.value || 'append') as 'append' | 'replace');

  if (!label || !fillText) {
    showToast('Renseignez le libellé du bouton bleu et le texte auto-rempli');
    return;
  }

  const cfg = getUserObservationSettings();
  const btn: CustomBlueButton = {
    id: `bb_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    label,
    fillText,
    targetFieldId,
    mode,
  };

  cfg.blueButtons.push(btn);
  if ($input('new-blue-label')) $input('new-blue-label')!.value = '';
  if ($input('new-blue-text')) $input('new-blue-text')!.value = '';

  await persistObservationSettings(false);
  showToast(`Bouton bleu "${label}" ajouté`);
}

export async function resetObservationSettingsToDefault(): Promise<void> {
  if (!settingsState.pendingReset) {
    settingsState.pendingReset = true;
    renderSettingsView();
    clearTimeout(settingsState.resetTimer);
    settingsState.resetTimer = setTimeout(() => {
      settingsState.pendingReset = false;
      renderSettingsView();
    }, 3500);
    return;
  }

  clearTimeout(settingsState.resetTimer);
  settingsState.pendingReset = false;
  const uid = settingsState.getActiveUid();
  const stageId = settingsState.getActiveStageId();
  settingsState.current = createDefaultObservationSettings(uid, stageId);
  await persistObservationSettings(false);
  showToast('Structure et paramètres réinitialisés par défaut');
}

function getTargetFieldLabel(targetId: string, cfg: UserObservationSettings): string {
  if (targetId.startsWith('custom_zone:')) {
    const zId = targetId.slice('custom_zone:'.length);
    const zone = cfg.customZones.find((z) => z.id === zId);
    return zone ? `Zone : ${zone.title}` : 'Zone personnalisée';
  }
  return STANDARD_TARGET_FIELDS.find((f) => f.id === targetId)?.label || targetId;
}

export function renderSettingsView(): void {
  const cfg = getUserObservationSettings();
  syncSettingsCategoryUI();

  setText('settings-owner-badge', `Profil actif : ${settingsState.getUserLabel()}`);
  setText('settings-stage-badge', `Service : ${settingsState.getActiveStageName()}`);

  const activeSectionsCount = cfg.sections.filter((s) => s.enabled).length;
  setText(
    'settings-menu-sub-om',
    `${activeSectionsCount} rubriques · ${cfg.customZones.length} zone(s) · ${cfg.blueButtons.length} bouton(s)`
  );
  setText('settings-menu-sub-stage', `${settingsState.getActiveStageName()} (actif & historique)`);
  const activeModelSel = $input('openrouter-model') as HTMLSelectElement | null;
  const activeModelText =
    activeModelSel?.selectedOptions?.[0]?.textContent?.split('(')[0]?.trim() || 'Gemini 4 Hydrogen';
  setText('settings-menu-sub-ai', `Modèle : ${activeModelText}`);

  const titleEl = $input('settings-obs-title');
  if (titleEl && document.activeElement !== titleEl) {
    titleEl.value = cfg.observationTitle;
  }
  const promptEl = $input('settings-drafting-prompt');
  if (promptEl && document.activeElement !== promptEl) {
    promptEl.value = cfg.draftingStylePrompt;
  }
  const hyphenEl = $input('settings-include-hyphens') as HTMLInputElement | null;
  if (hyphenEl) {
    hyphenEl.checked = cfg.includeEmptyHyphens;
  }

  const resetBtn = $('settings-reset-btn');
  if (resetBtn) {
    resetBtn.textContent = settingsState.pendingReset
      ? 'Confirmer la réinitialisation ?'
      : 'Réinitialiser par défaut';
    resetBtn.className = settingsState.pendingReset
      ? 'px-3.5 py-2 bg-rose-600 text-white rounded-xl text-xs font-bold touch-btn'
      : 'px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold touch-btn';
  }

  // 1. Structure des sections
  const secList = $('settings-sections-list');
  if (secList) {
    secList.innerHTML = cfg.sections
      .map(
        (sec, idx) => `
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label class="flex items-center gap-2 font-bold text-slate-800 cursor-pointer min-w-0">
            <input type="checkbox" data-sec-toggle="${escapeHtml(sec.id)}" class="settings-sec-toggle rounded text-medical-600" ${
              sec.enabled ? 'checked' : ''
            }>
            <span class="text-xs break-words">${escapeHtml(sec.title)}</span>
          </label>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" data-sec-up="${idx}" ${idx === 0 ? 'disabled' : ''}
              class="settings-sec-up px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold"
              title="Monter la rubrique">
              <i class="fa-solid fa-arrow-up"></i>
            </button>
            <button type="button" data-sec-down="${idx}" ${idx === cfg.sections.length - 1 ? 'disabled' : ''}
              class="settings-sec-down px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold"
              title="Descendre la rubrique">
              <i class="fa-solid fa-arrow-down"></i>
            </button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="text" data-sec-title="${escapeHtml(sec.id)}" value="${escapeHtml(sec.title)}"
            placeholder="Titre affiché dans l'observation..."
            class="settings-sec-title w-full p-2 border rounded-lg bg-white text-xs font-semibold outline-none focus:ring-2 focus:ring-medical-500">
          <input type="text" data-sec-instr="${escapeHtml(sec.id)}" value="${escapeHtml(sec.instruction || '')}"
            placeholder="Consigne de rédaction (optionnel, ex: détailler chronologie)..."
            class="settings-sec-instr w-full p-2 border rounded-lg bg-white text-xs outline-none focus:ring-2 focus:ring-medical-500">
        </div>
      </div>
    `
      )
      .join('');

    secList.querySelectorAll<HTMLInputElement>('.settings-sec-toggle').forEach((cb) => {
      cb.onchange = () => {
        const s = cfg.sections.find((x) => x.id === cb.dataset.secToggle);
        if (s) {
          s.enabled = cb.checked;
          void persistObservationSettings(false);
        }
      };
    });

    secList.querySelectorAll<HTMLButtonElement>('.settings-sec-up').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.secUp);
        if (idx > 0) {
          const item = cfg.sections.splice(idx, 1)[0];
          cfg.sections.splice(idx - 1, 0, item);
          void persistObservationSettings(false);
        }
      };
    });

    secList.querySelectorAll<HTMLButtonElement>('.settings-sec-down').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.secDown);
        if (idx >= 0 && idx < cfg.sections.length - 1) {
          const item = cfg.sections.splice(idx, 1)[0];
          cfg.sections.splice(idx + 1, 0, item);
          void persistObservationSettings(false);
        }
      };
    });

    secList.querySelectorAll<HTMLInputElement>('.settings-sec-title').forEach((inp) => {
      inp.onchange = () => {
        const s = cfg.sections.find((x) => x.id === inp.dataset.secTitle);
        if (s) {
          s.title = inp.value.trim() || s.title;
          void persistObservationSettings(false);
        }
      };
    });

    secList.querySelectorAll<HTMLInputElement>('.settings-sec-instr').forEach((inp) => {
      inp.onchange = () => {
        const s = cfg.sections.find((x) => x.id === inp.dataset.secInstr);
        if (s) {
          s.instruction = inp.value.trim();
          void persistObservationSettings(false);
        }
      };
    });
  }

  // 2. Mettre à jour les cibles disponibles dans le sélecteur des boutons bleus
  const targetSel = $input('new-blue-target') as HTMLSelectElement | null;
  if (targetSel) {
    const prev = targetSel.value;
    const customOptions = cfg.customZones
      .map((z) => `<option value="${escapeHtml(`custom_zone:${z.id}`)}">Zone perso : ${escapeHtml(z.title)}</option>`)
      .join('');
    targetSel.innerHTML =
      STANDARD_TARGET_FIELDS.map((f) => `<option value="${escapeHtml(f.id)}">${escapeHtml(f.label)}</option>`).join('') +
      customOptions;
    if (prev && Array.from(targetSel.options).some((o) => o.value === prev)) {
      targetSel.value = prev;
    }
  }

  // 3. Liste des zones de texte personnalisées
  const zonesList = $('settings-custom-zones-list');
  if (zonesList) {
    zonesList.innerHTML = cfg.customZones.length
      ? cfg.customZones
          .map(
            (z) => `
          <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0 flex-1 space-y-0.5">
              <div class="font-bold text-slate-800 text-xs break-words">${escapeHtml(z.title)}</div>
              <div class="text-[11px] text-slate-500 flex flex-wrap gap-2">
                <span class="px-2 py-0.5 rounded bg-sky-50 text-sky-700 font-semibold">${escapeHtml(PLACEMENT_LABELS[z.placement])}</span>
                <span>${z.includeInObservation ? 'Incluse dans l’observation' : 'Note interne uniquement'}</span>
              </div>
              ${z.defaultValue ? `<div class="text-[11px] text-slate-600 italic break-words">Défaut : ${escapeHtml(z.defaultValue)}</div>` : ''}
            </div>
            <button type="button" data-del-zone="${escapeHtml(z.id)}"
              class="settings-del-zone px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold shrink-0">
              <i class="fa-solid fa-trash-can mr-1"></i>Suppr.
            </button>
          </div>
        `
          )
          .join('')
      : `<div class="text-xs text-slate-400 italic p-2">Aucune zone de texte personnalisée ajoutée.</div>`;

    zonesList.querySelectorAll<HTMLButtonElement>('.settings-del-zone').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.delZone || '';
        cfg.customZones = cfg.customZones.filter((z) => z.id !== id);
        cfg.blueButtons = cfg.blueButtons.filter((b) => b.targetFieldId !== `custom_zone:${id}`);
        void persistObservationSettings(false);
        showToast('Zone de texte supprimée');
      };
    });
  }

  // 4. Liste des boutons bleus personnalisés
  const blueList = $('settings-blue-buttons-list');
  if (blueList) {
    blueList.innerHTML = cfg.blueButtons.length
      ? cfg.blueButtons
          .map(
            (b) => `
          <div class="p-2.5 rounded-xl bg-blue-50/60 border border-blue-200 flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="inline-flex items-center px-2.5 py-1 rounded-full bg-blue-600 text-white text-[11px] font-bold">${escapeHtml(b.label)}</span>
                <span class="text-[11px] font-semibold text-slate-600">→ ${escapeHtml(getTargetFieldLabel(b.targetFieldId, cfg))}</span>
                <span class="text-[10px] px-1.5 py-0.5 rounded bg-white border text-slate-500">${b.mode === 'replace' ? 'Remplace' : 'Ajoute'}</span>
              </div>
              <div class="text-[11px] text-slate-700 break-words">${escapeHtml(b.fillText)}</div>
            </div>
            <button type="button" data-del-blue="${escapeHtml(b.id)}"
              class="settings-del-blue px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold shrink-0">
              <i class="fa-solid fa-trash-can mr-1"></i>Suppr.
            </button>
          </div>
        `
          )
          .join('')
      : `<div class="text-xs text-slate-400 italic p-2">Aucun bouton bleu personnalisé ajouté.</div>`;

    blueList.querySelectorAll<HTMLButtonElement>('.settings-del-blue').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.delBlue || '';
        cfg.blueButtons = cfg.blueButtons.filter((b) => b.id !== id);
        void persistObservationSettings(false);
        showToast('Bouton bleu supprimé');
      };
    });
  }
}

export function triggerCustomBlueButton(btn: CustomBlueButton): void {
  const legacyMap: Record<string, string> = {
    'field-hypothese-diag': 'field-hypothese-diag-1',
    'field-hypothese-pour': 'field-hypothese-pour-1',
    'field-hypothese-contre': 'field-hypothese-contre-1',
  };
  const domId = btn.targetFieldId.startsWith('custom_zone:')
    ? `custom-zone-input-${btn.targetFieldId.slice('custom_zone:'.length)}`
    : legacyMap[btn.targetFieldId] || btn.targetFieldId;

  const el = $input(domId);
  if (!el) {
    showToast('Champ cible introuvable dans le formulaire');
    return;
  }

  const current = el.value.trim();
  if (btn.mode === 'replace' || !current) {
    el.value = btn.fillText;
  } else {
    const isMultiline = el.tagName === 'TEXTAREA' && (domId === 'field-obs-medicale' || domId === 'field-traitement' || domId === 'field-biographie');
    el.value = isMultiline ? `${current}\n${btn.fillText}` : `${current}, ${btn.fillText}`;
  }

  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus?.();
  showToast(`Auto-remplissage : "${btn.label}"`);
}

export function collectCustomZoneValues(): Record<string, string> {
  const cfg = getUserObservationSettings();
  const values: Record<string, string> = {};
  cfg.customZones.forEach((z) => {
    const el = $input(`custom-zone-input-${z.id}`);
    if (el) {
      values[z.id] = el.value.trim();
    }
  });
  return values;
}

export function applyCustomZoneValues(values: Record<string, string> = {}): void {
  const cfg = getUserObservationSettings();
  cfg.customZones.forEach((z) => {
    const el = $input(`custom-zone-input-${z.id}`);
    if (!el) return;
    const savedVal = values[z.id];
    el.value = savedVal !== undefined ? savedVal : z.defaultValue || '';
  });
}

export function renderFormCustomizations(): void {
  const cfg = getUserObservationSettings();

  // Conserver ce que l'utilisateur a déjà saisi avant de re-rendre les zones
  const draftZoneValues: Record<string, string> = {};
  cfg.customZones.forEach((z) => {
    const existingEl = $input(`custom-zone-input-${z.id}`);
    if (existingEl) {
      draftZoneValues[z.id] = existingEl.value;
    }
  });

  // 1. Zones de texte personnalisées par emplacement
  (Object.keys(PLACEMENT_LABELS) as CustomPlacement[]).forEach((placement) => {
    const container = $(`custom-zones-${placement}`);
    if (!container) return;

    const matching = cfg.customZones.filter((z) => z.placement === placement);
    if (!matching.length) {
      container.innerHTML = '';
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');
    container.innerHTML = matching
      .map((z) => {
        const val = draftZoneValues[z.id] !== undefined ? draftZoneValues[z.id] : z.defaultValue || '';
        return `
          <div class="p-3 rounded-xl bg-blue-50/40 border border-blue-200 space-y-1.5 text-xs">
            <div class="flex items-center justify-between gap-2">
              <label for="custom-zone-input-${escapeHtml(z.id)}" class="font-bold text-slate-800 break-words">
                <i class="fa-solid fa-pen-ruler text-blue-600 mr-1"></i>${escapeHtml(z.title)}
              </label>
              <span class="text-[10px] text-blue-700 font-semibold shrink-0">${z.includeInObservation ? 'Inclus obs.' : 'Note interne'}</span>
            </div>
            <textarea id="custom-zone-input-${escapeHtml(z.id)}" rows="2" placeholder="${escapeHtml(z.placeholder)}"
              class="w-full p-2.5 border border-blue-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed">${escapeHtml(val)}</textarea>
            <div id="custom-blue-slot-custom_zone:${escapeHtml(z.id)}" class="hidden flex-wrap gap-1.5 pt-0.5"></div>
          </div>
        `;
      })
      .join('');
  });

  // 2. Boutons bleus personnalisés (barre globale + slots ciblés)
  const globalBar = $('custom-blue-buttons-bar');
  const globalContainer = $('custom-blue-buttons-list');
  if (globalBar && globalContainer) {
    if (!cfg.blueButtons.length) {
      globalBar.classList.add('hidden');
      globalContainer.innerHTML = '';
    } else {
      globalBar.classList.remove('hidden');
      globalContainer.innerHTML = cfg.blueButtons
        .map(
          (b) => `
          <button type="button" data-blue-id="${escapeHtml(b.id)}"
            class="custom-blue-trigger px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition touch-btn text-left leading-normal">
            ${escapeHtml(b.label)}
          </button>
        `
        )
        .join('');

      globalContainer.querySelectorAll<HTMLButtonElement>('.custom-blue-trigger').forEach((el) => {
        el.onclick = () => {
          const b = cfg.blueButtons.find((x) => x.id === el.dataset.blueId);
          if (b) triggerCustomBlueButton(b);
        };
      });
    }
  }

  // Slots contextuels à côté des champs ciblés
  document.querySelectorAll<HTMLElement>('[id^="custom-blue-slot-"]').forEach((slot) => {
    const targetId = slot.id.replace(/^custom-blue-slot-/, '');
    const matching = cfg.blueButtons.filter((b) => b.targetFieldId === targetId);
    if (!matching.length) {
      slot.innerHTML = '';
      slot.classList.add('hidden');
      slot.classList.remove('flex');
      return;
    }

    slot.classList.remove('hidden');
    slot.classList.add('flex');
    slot.innerHTML = matching
      .map(
        (b) => `
        <button type="button" data-blue-id="${escapeHtml(b.id)}"
          class="custom-blue-trigger px-2.5 py-1 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition touch-btn text-left leading-normal">
          ${escapeHtml(b.label)}
        </button>
      `
      )
      .join('');

    slot.querySelectorAll<HTMLButtonElement>('.custom-blue-trigger').forEach((el) => {
      el.onclick = () => {
        const b = cfg.blueButtons.find((x) => x.id === el.dataset.blueId);
        if (b) triggerCustomBlueButton(b);
      };
    });
  });
}
