import { isUserCurrentlyOnline } from './firebase-auth';
import type {
  AccountProfile,
  FriendUser,
  PatientOutcomeStatus,
  PatientRecord,
  PediatrieSubPole,
  StageCatalogItem,
  StageHistoryEntry,
  StageId,
  StageSchedule,
} from './types';
import { $, $input, escapeHtml, safeJsonParse, setHidden, setText, setValue, showToast } from './utils';

export const STAGE_CATALOG: StageCatalogItem[] = [
  {
    id: 'psychiatrie',
    name: 'Psychiatrie',
    shortName: 'Psychiatrie',
    icon: 'fa-brain',
    description:
      'Module complet déjà personnalisé : ATCD détaillés, biographie guidée, HdM, examen psychiatrique, physique (TA, FC, FR, T°, SpO2, Poids, IMC, IPS), évolutions, sorties (Exeat, Décharge, Fuite).',
    defaultPersonalized: true,
  },
  {
    id: 'neurologie',
    name: 'Neurologie',
    shortName: 'Neurologie',
    icon: 'fa-head-side-virus',
    description: 'Déficits focaux, GCS, nerfs crâniens, réflexes, syndrome méningé & imagerie cérébrale.',
    defaultPersonalized: false,
  },
  {
    id: 'gastroenterologie',
    name: 'Gastro-entérologie',
    shortName: 'Gastro-entéro',
    icon: 'fa-notes-medical',
    description: 'Pathologies digestives, hépatologie, endoscopie & bilan biologique digestif.',
    defaultPersonalized: false,
  },
  {
    id: 'cardiologie',
    name: 'Cardiologie',
    shortName: 'Cardiologie',
    icon: 'fa-heart-pulse',
    description: 'Hémodynamique, ECG, échocardiographie, insuffisance cardiaque & facteurs de risque.',
    defaultPersonalized: false,
  },
  {
    id: 'rhumatologie',
    name: 'Rhumatologie',
    shortName: 'Rhumatologie',
    icon: 'fa-bone',
    description: 'Atteintes articulaires, rachidiennes, auto-immunes & bilans inflammatoires.',
    defaultPersonalized: false,
  },
  {
    id: 'dermatologie',
    name: 'Dermatologie',
    shortName: 'Dermatologie',
    icon: 'fa-hand-dots',
    description: 'Lésions élémentaires cutanéo-muqueuses, topographie & suivi thérapeutique.',
    defaultPersonalized: false,
  },
  {
    id: 'nephrologie',
    name: 'Néphrologie',
    shortName: 'Néphrologie',
    icon: 'fa-droplet',
    description: 'Fonction rénale, diurèse, protéinurie, ionogramme, HTA & dialyse.',
    defaultPersonalized: false,
  },
  {
    id: 'gyneco_obstetrique',
    name: 'Gynéco-obstétrique',
    shortName: 'Gynéco-Obst.',
    icon: 'fa-person-pregnant',
    description: 'Suivi obstétrical, CPN, terme, parturition & pathologie gynécologique.',
    defaultPersonalized: false,
  },
  {
    id: 'pediatrie',
    name: 'Pédiatrie',
    shortName: 'Pédiatrie',
    icon: 'fa-baby',
    description: 'Sous-secteurs Néonatologie et Pédiatrie générale : croissance, constantes pédiatriques & vaccinations.',
    defaultPersonalized: false,
    subPoles: [
      { id: 'neonat', label: 'Néonatologie' },
      { id: 'pediatrie_generale', label: 'Pédiatrie générale' },
    ],
  },
];

export interface StagesInitOptions {
  getActiveUid: () => string;
  getAccountProfile: () => AccountProfile;
  saveStageProfile: (payload: {
    currentStageId: StageId | '';
    currentStageName: string;
    currentStageSubPole: PediatrieSubPole | '';
    stageStartDate: string;
    stageEndDate: string;
    validatedStageId?: StageId | '';
    stageHistory?: StageHistoryEntry[];
    personalizedStages: StageId[];
  }) => Promise<void>;
  getDirectoryUsers: () => FriendUser[];
  getPatients: () => PatientRecord[];
  isFriendUser: (uid: string) => boolean;
  getPersonalizedStageIds: () => StageId[];
  onStageChanged: (stageId: StageId) => void;
  onEnterServiceRooms: () => void;
  onOpenStagePatients: () => void;
  onOpenHistoryStagePatients: (stageId: StageId, startDate?: string, endDate?: string) => void;
  onOpenStageSettings: () => void;
  onOpenStagesHome: () => void;
  onAddFriend: (user: FriendUser) => Promise<void>;
  onChatWithColleague: (user: FriendUser) => Promise<void>;
}

const stagesState = {
  opts: null as StagesInitOptions | null,
  activeStageId: 'psychiatrie' as StageId,
  validatedStageId: '' as StageId | '',
  schedules: {} as Partial<Record<StageId, StageSchedule>>,
  history: [] as StageHistoryEntry[],
  pendingWithdraw: false,
  withdrawTimer: undefined as ReturnType<typeof setTimeout> | undefined,
};

function getSchedulesKey(uid: string): string {
  return `medobs_stage_schedules_v1_${uid || 'local_user'}`;
}

function getActiveStageKey(uid: string): string {
  return `medobs_active_stage_v1_${uid || 'local_user'}`;
}

function getValidatedStageKey(uid: string): string {
  return `medobs_validated_stage_v1_${uid || 'local_user'}`;
}

function getHistoryKey(uid: string): string {
  return `medobs_stage_history_v1_${uid || 'local_user'}`;
}

export function getStageCatalogItem(stageId?: string): StageCatalogItem {
  return STAGE_CATALOG.find((s) => s.id === stageId) || STAGE_CATALOG[0];
}

export function getStageDisplayName(stageId?: string, subPole?: string): string {
  const item = getStageCatalogItem(stageId);
  if (item.id === 'pediatrie' && subPole) {
    const subLabel = item.subPoles?.find((p) => p.id === subPole)?.label;
    if (subLabel) return `${item.name} · ${subLabel}`;
  }
  return item.name;
}

export function getActiveStageId(): StageId {
  return stagesState.activeStageId;
}

export function getValidatedStageId(): StageId | '' {
  return stagesState.validatedStageId;
}

export function isStageLocked(): boolean {
  return Boolean(stagesState.validatedStageId);
}

export function getStageHistory(): StageHistoryEntry[] {
  return [...stagesState.history];
}

export function getActiveStageSchedule(): StageSchedule {
  const sid = stagesState.activeStageId;
  const saved = stagesState.schedules[sid];
  if (saved) return saved;
  return {
    stageId: sid,
    subPole: sid === 'pediatrie' ? 'pediatrie_generale' : '',
    startDate: '',
    endDate: '',
  };
}

export function getActiveStageFullName(): string {
  const sched = getActiveStageSchedule();
  return getStageDisplayName(stagesState.activeStageId, sched.subPole);
}

function isKnownStageId(val: unknown): val is StageId {
  return typeof val === 'string' && STAGE_CATALOG.some((s) => s.id === val);
}

function loadStageSessionState(): void {
  const uid = stagesState.opts?.getActiveUid() || 'local_user';
  const profile = stagesState.opts?.getAccountProfile();

  const savedSchedules = safeJsonParse<Partial<Record<StageId, StageSchedule>>>(
    localStorage.getItem(getSchedulesKey(uid)),
    {}
  );
  stagesState.schedules = savedSchedules && typeof savedSchedules === 'object' ? { ...savedSchedules } : {};

  const savedHistory = safeJsonParse<StageHistoryEntry[]>(localStorage.getItem(getHistoryKey(uid)), []);
  const profileHistory = Array.isArray(profile?.stageHistory) ? profile.stageHistory : [];
  stagesState.history =
    Array.isArray(savedHistory) && savedHistory.length > 0 ? savedHistory : [...profileHistory];

  const rawValidated = localStorage.getItem(getValidatedStageKey(uid));
  const validatedCandidate =
    rawValidated !== null ? rawValidated : profile?.validatedStageId || '';
  stagesState.validatedStageId = isKnownStageId(validatedCandidate) ? validatedCandidate : '';

  const storedActive = localStorage.getItem(getActiveStageKey(uid));
  const candidate =
    stagesState.validatedStageId ||
    (isKnownStageId(storedActive) ? storedActive : '') ||
    (isKnownStageId(profile?.currentStageId) ? profile.currentStageId : '') ||
    'psychiatrie';
  stagesState.activeStageId = isKnownStageId(candidate) ? candidate : 'psychiatrie';

  if (
    profile?.currentStageId &&
    isKnownStageId(profile.currentStageId) &&
    (profile.stageStartDate || profile.stageEndDate || profile.currentStageSubPole)
  ) {
    const existing = stagesState.schedules[profile.currentStageId];
    if (!existing || (!existing.startDate && !existing.endDate)) {
      stagesState.schedules[profile.currentStageId] = {
        stageId: profile.currentStageId,
        subPole:
          profile.currentStageSubPole ||
          (profile.currentStageId === 'pediatrie' ? 'pediatrie_generale' : ''),
        startDate: profile.stageStartDate || '',
        endDate: profile.stageEndDate || '',
        updatedAt: new Date().toISOString(),
      };
    }
  }
}

function saveStagesLocalState(): void {
  const uid = stagesState.opts?.getActiveUid() || 'local_user';
  try {
    localStorage.setItem(getActiveStageKey(uid), stagesState.activeStageId);
    localStorage.setItem(getValidatedStageKey(uid), stagesState.validatedStageId || '');
    localStorage.setItem(getSchedulesKey(uid), JSON.stringify(stagesState.schedules));
    localStorage.setItem(getHistoryKey(uid), JSON.stringify(stagesState.history));
  } catch {
    // non-blocking
  }
}

export function formatShortFrDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function computeScheduleBadge(startDate: string, endDate: string): { label: string; cls: string } {
  if (!startDate && !endDate) {
    return {
      label: 'Dates non définies',
      cls: 'bg-slate-100 text-slate-600',
    };
  }

  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const start = startDate ? new Date(`${startDate}T12:00:00`) : null;
  const end = endDate ? new Date(`${endDate}T12:00:00`) : null;

  if (start && today.getTime() < start.getTime()) {
    const diff = Math.ceil((start.getTime() - today.getTime()) / 86400000);
    return {
      label: `À venir (dans ${diff} j)`,
      cls: 'bg-sky-100 text-sky-800',
    };
  }
  if (end && today.getTime() > end.getTime()) {
    return {
      label: 'Stage terminé',
      cls: 'bg-slate-200 text-slate-700',
    };
  }
  if (end) {
    const rem = Math.max(0, Math.ceil((end.getTime() - today.getTime()) / 86400000));
    return {
      label: rem === 0 ? 'Dernier jour aujourd’hui' : `En cours · ${rem} j restant(s)`,
      cls: 'bg-emerald-100 text-emerald-800',
    };
  }
  return {
    label: 'Stage en cours',
    cls: 'bg-emerald-100 text-emerald-800',
  };
}

export function updateHeaderStagePill(): void {
  const fullName = getActiveStageFullName();
  const locked = isStageLocked();
  setText('header-stage-label', locked ? `${fullName}` : `${fullName}`);
  const btn = $('header-stage-btn');
  if (btn) {
    btn.title = locked
      ? `Stage validé : ${fullName} (retrait possible uniquement dans Paramètres)`
      : 'Choisir ou valider votre stage hospitalier';
  }
}

export function initStagesModule(opts: StagesInitOptions): void {
  stagesState.opts = opts;
  loadStageSessionState();
  updateHeaderStagePill();
  renderStagesView();
  renderSettingsStageSection();
}

export function bindStagesUserSession(): void {
  stagesState.pendingWithdraw = false;
  clearTimeout(stagesState.withdrawTimer);
  loadStageSessionState();
  updateHeaderStagePill();
  renderStagesView();
  renderSettingsStageSection();
}

async function syncCurrentStageToProfile(): Promise<void> {
  if (!stagesState.opts) return;
  const validated = stagesState.validatedStageId;
  const effectiveId: StageId | '' = validated || '';
  const sched = effectiveId ? stagesState.schedules[effectiveId] : undefined;
  const personalized = stagesState.opts.getPersonalizedStageIds();

  await stagesState.opts.saveStageProfile({
    currentStageId: effectiveId,
    currentStageName: effectiveId ? getStageCatalogItem(effectiveId).name : '',
    currentStageSubPole: effectiveId ? sched?.subPole || '' : '',
    stageStartDate: effectiveId ? sched?.startDate || '' : '',
    stageEndDate: effectiveId ? sched?.endDate || '' : '',
    validatedStageId: validated,
    stageHistory: stagesState.history,
    personalizedStages: personalized,
  });
}

function upsertActiveHistoryEntry(
  stageId: StageId,
  subPole: PediatrieSubPole | '',
  startDate: string,
  endDate: string
): void {
  const nowIso = new Date().toISOString();
  const existingIdx = stagesState.history.findIndex(
    (h) => h.stageId === stageId && h.status === 'active'
  );
  const stageName = getStageDisplayName(stageId, subPole);

  if (existingIdx >= 0) {
    stagesState.history[existingIdx] = {
      ...stagesState.history[existingIdx],
      stageName,
      subPole,
      startDate,
      endDate,
    };
  } else {
    stagesState.history.unshift({
      id: `hist_${stageId}_${Date.now()}`,
      stageId,
      stageName,
      subPole,
      startDate,
      endDate,
      validatedAt: nowIso,
      status: 'active',
    });
  }
}

export async function selectStage(
  stageId: StageId,
  opts: { openWorkspace?: boolean; subPole?: PediatrieSubPole } = {}
): Promise<void> {
  if (stagesState.validatedStageId && stageId !== stagesState.validatedStageId) {
    showToast(
      `Stage verrouillé sur ${getStageDisplayName(stagesState.validatedStageId)}. Retirez-vous d'abord dans Paramètres.`
    );
    return;
  }

  stagesState.activeStageId = stageId;
  if (opts.subPole && stageId === 'pediatrie') {
    const existing = stagesState.schedules.pediatrie || {
      stageId: 'pediatrie',
      startDate: '',
      endDate: '',
    };
    stagesState.schedules.pediatrie = {
      ...existing,
      subPole: opts.subPole,
      updatedAt: new Date().toISOString(),
    };
    if (stagesState.validatedStageId === 'pediatrie') {
      upsertActiveHistoryEntry(
        'pediatrie',
        opts.subPole,
        existing.startDate || '',
        existing.endDate || ''
      );
    }
  }

  saveStagesLocalState();
  updateHeaderStagePill();
  stagesState.opts?.onStageChanged(stageId);
  renderStagesView();
  renderSettingsStageSection();
  void syncCurrentStageToProfile();

  if (opts.openWorkspace) {
    stagesState.opts?.onEnterServiceRooms();
    return;
  }
  showToast(`Stage sélectionné : ${getActiveStageFullName()}`);
}

export async function validateStage(
  stageId: StageId,
  opts: {
    subPole?: PediatrieSubPole | '';
    startDate?: string;
    endDate?: string;
    openWorkspace?: boolean;
  } = {}
): Promise<void> {
  if (stagesState.validatedStageId && stagesState.validatedStageId !== stageId) {
    showToast(
      `Vous êtes déjà inscrit(e) en ${getStageDisplayName(stagesState.validatedStageId)}. Retirez-vous d'abord dans Paramètres.`
    );
    return;
  }

  const prevSched = stagesState.schedules[stageId];
  const subPole: PediatrieSubPole | '' =
    stageId === 'pediatrie'
      ? ((opts.subPole ||
          prevSched?.subPole ||
          'pediatrie_generale') as PediatrieSubPole)
      : '';
  const startDate = opts.startDate !== undefined ? opts.startDate : prevSched?.startDate || '';
  const endDate = opts.endDate !== undefined ? opts.endDate : prevSched?.endDate || '';

  if (startDate && endDate && endDate < startDate) {
    showToast('La date de fin doit être postérieure à la date de début');
    return;
  }

  stagesState.activeStageId = stageId;
  stagesState.validatedStageId = stageId;
  stagesState.schedules[stageId] = {
    stageId,
    subPole,
    startDate,
    endDate,
    updatedAt: new Date().toISOString(),
  };

  upsertActiveHistoryEntry(stageId, subPole, startDate, endDate);
  saveStagesLocalState();
  updateHeaderStagePill();
  stagesState.opts?.onStageChanged(stageId);
  renderStagesView();
  renderSettingsStageSection();
  await syncCurrentStageToProfile();

  const fullName = getActiveStageFullName();
  showToast(
    `Stage ${fullName} validé ! Les autres services sont masqués tant que vous restez dans ce stage.`
  );

  if (opts.openWorkspace) {
    stagesState.opts?.onEnterServiceRooms();
  }
}

export async function saveStageDatesFromUI(): Promise<void> {
  const sid = stagesState.validatedStageId || stagesState.activeStageId;
  const startDate = ($input('stage-start-date')?.value || '').trim();
  const endDate = ($input('stage-end-date')?.value || '').trim();
  const subPole =
    sid === 'pediatrie'
      ? (($input('stage-pediatrie-subpole')?.value || 'pediatrie_generale') as PediatrieSubPole)
      : '';

  if (startDate && endDate && endDate < startDate) {
    showToast('La date de fin doit être postérieure à la date de début');
    return;
  }

  const wasAlreadyValidated = stagesState.validatedStageId === sid;
  await validateStage(sid, { subPole, startDate, endDate });

  if (wasAlreadyValidated) {
    showToast(`Dates du stage ${getActiveStageFullName()} mises à jour`);
  }
}

export async function withdrawFromCurrentStage(): Promise<void> {
  const sid = stagesState.validatedStageId;
  if (!sid) return;

  if (!stagesState.pendingWithdraw) {
    stagesState.pendingWithdraw = true;
    renderSettingsStageSection();
    clearTimeout(stagesState.withdrawTimer);
    stagesState.withdrawTimer = setTimeout(() => {
      stagesState.pendingWithdraw = false;
      renderSettingsStageSection();
    }, 4500);
    return;
  }

  clearTimeout(stagesState.withdrawTimer);
  stagesState.pendingWithdraw = false;

  const sched = stagesState.schedules[sid];
  const stageName = getStageDisplayName(sid, sched?.subPole);
  const nowIso = new Date().toISOString();

  const activeIdx = stagesState.history.findIndex(
    (h) => h.stageId === sid && h.status === 'active'
  );
  if (activeIdx >= 0) {
    stagesState.history[activeIdx] = {
      ...stagesState.history[activeIdx],
      startDate: sched?.startDate || stagesState.history[activeIdx].startDate || '',
      endDate: sched?.endDate || stagesState.history[activeIdx].endDate || '',
      withdrawnAt: nowIso,
      status: 'withdrawn',
    };
  } else {
    stagesState.history.unshift({
      id: `hist_${sid}_${Date.now()}`,
      stageId: sid,
      stageName,
      subPole: sched?.subPole || '',
      startDate: sched?.startDate || '',
      endDate: sched?.endDate || '',
      validatedAt: nowIso,
      withdrawnAt: nowIso,
      status: 'withdrawn',
    });
  }

  stagesState.validatedStageId = '';
  saveStagesLocalState();
  updateHeaderStagePill();
  renderStagesView();
  renderSettingsStageSection();
  await syncCurrentStageToProfile();

  showToast(
    `Retrait du stage ${stageName} confirmé. Tous vos cas et patients de cette période sont conservés.`
  );
}

function countPatientsAndEvosForStage(
  stageId: StageId,
  startDate?: string,
  endDate?: string
): { patientCount: number; evoCount: number } {
  const patients = stagesState.opts?.getPatients() || [];
  const matching = patients.filter((p) => {
    const pStage: StageId = p.stageId || 'psychiatrie';
    if (pStage !== stageId) return false;
    if (startDate && p.stageStartDate && p.stageStartDate !== startDate) return false;
    if (endDate && p.stageEndDate && p.stageEndDate !== endDate) return false;
    return true;
  });

  // Fallback to all patients of stageId if period-stamped match is empty while general stage patients exist
  const finalList =
    matching.length > 0
      ? matching
      : patients.filter((p) => (p.stageId || 'psychiatrie') === stageId);

  const evoCount = finalList.reduce((acc, p) => acc + (p.evolutions || []).length, 0);
  return { patientCount: finalList.length, evoCount };
}

function renderHistoryItemsHtml(entries: StageHistoryEntry[]): string {
  if (!entries.length) {
    return `
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
        Aucun stage validé ou archivé pour le moment. Vos cas et patients enregistrés durant chaque période de stage apparaîtront ici.
      </div>
    `;
  }

  return entries
    .map((entry) => {
      const counts = countPatientsAndEvosForStage(entry.stageId, entry.startDate, entry.endDate);
      const periodText =
        entry.startDate || entry.endDate
          ? `Du ${formatShortFrDate(entry.startDate)} au ${formatShortFrDate(entry.endDate)}`
          : 'Dates non précisées';
      const isActive = entry.status === 'active' && stagesState.validatedStageId === entry.stageId;

      return `
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-bold text-slate-900">${escapeHtml(entry.stageName)}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${
                isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
              }">
                ${isActive ? 'En cours · Validé' : `Retiré le ${formatShortFrDate(entry.withdrawnAt?.slice(0, 10))}`}
              </span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
                ${counts.patientCount} patient(s) · ${counts.evoCount} évol.
              </span>
            </div>
            <div class="text-[11px] text-slate-500">
              <i class="fa-regular fa-calendar mr-1"></i>${escapeHtml(periodText)}
            </div>
          </div>
          <button type="button" data-hist-stage="${escapeHtml(entry.stageId)}" data-hist-start="${escapeHtml(entry.startDate || '')}" data-hist-end="${escapeHtml(entry.endDate || '')}"
            class="stage-hist-view-btn px-3 py-1.5 rounded-xl bg-medical-600 hover:bg-medical-700 text-white font-bold text-[11px] shrink-0 touch-btn">
            <i class="fa-solid fa-folder-open mr-1"></i>Voir les cas
          </button>
        </div>
      `;
    })
    .join('');
}

function bindHistoryButtons(container: HTMLElement): void {
  container.querySelectorAll<HTMLButtonElement>('.stage-hist-view-btn').forEach((btn) => {
    btn.onclick = () => {
      const sid = btn.dataset.histStage as StageId;
      if (sid) {
        stagesState.opts?.onOpenHistoryStagePatients(
          sid,
          btn.dataset.histStart || '',
          btn.dataset.histEnd || ''
        );
      }
    };
  });
}

export function renderSettingsStageSection(): void {
  const body = $('settings-stage-membership-body');
  const histContainer = $('settings-stage-history-list');
  if (!stagesState.opts) return;

  if (body) {
    const validated = stagesState.validatedStageId;
    if (validated) {
      const sched = stagesState.schedules[validated];
      const fullName = getStageDisplayName(validated, sched?.subPole);
      const counts = countPatientsAndEvosForStage(validated, sched?.startDate, sched?.endDate);
      const periodLabel =
        sched?.startDate || sched?.endDate
          ? `Période : du ${formatShortFrDate(sched.startDate)} au ${formatShortFrDate(sched.endDate)}`
          : 'Dates de période non renseignées';

      body.innerHTML = `
        <div class="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="space-y-0.5">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="font-extrabold text-sm text-slate-900">${escapeHtml(fullName)}</span>
                <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  <i class="fa-solid fa-lock mr-1"></i>Stage validé
                </span>
              </div>
              <div class="text-[11px] text-slate-600">${escapeHtml(periodLabel)} · ${counts.patientCount} patient(s) &amp; ${counts.evoCount} évolution(s)</div>
            </div>
            <button type="button" id="settings-withdraw-stage-btn"
              class="px-3.5 py-2 rounded-xl font-bold text-xs touch-btn ${
                stagesState.pendingWithdraw
                  ? 'bg-rose-600 text-white shadow'
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
              }">
              <i class="fa-solid fa-right-from-bracket mr-1"></i>${
                stagesState.pendingWithdraw
                  ? 'Confirmer le retrait du stage ?'
                  : `Se retirer du stage (${escapeHtml(getStageCatalogItem(validated).shortName)})`
              }
            </button>
          </div>
          <div class="text-[11px] text-slate-600 leading-relaxed">
            <i class="fa-solid fa-shield-heart text-emerald-700 mr-1"></i>
            Tant que vous êtes validé(e) en <strong>${escapeHtml(fullName)}</strong>, les autres services restent masqués sur l'onglet Stages.
            Si vous vous retirez, vous retrouverez l'accès aux autres services tout en gardant intégralement l'historique de vos cas et patients de cette période.
          </div>
        </div>
      `;

      const withdrawBtn = $('settings-withdraw-stage-btn');
      if (withdrawBtn) {
        withdrawBtn.onclick = () => {
          void withdrawFromCurrentStage();
        };
      }
    } else {
      body.innerHTML = `
        <div class="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="space-y-0.5">
            <div class="font-bold text-slate-900">Aucun stage validé / verrouillé actuellement</div>
            <div class="text-[11px] text-slate-600">
              Vous pouvez consulter et sélectionner librement votre prochain service depuis l'onglet Stages.
            </div>
          </div>
          <button type="button" id="settings-go-stages-btn"
            class="px-3.5 py-2 rounded-xl bg-medical-600 hover:bg-medical-700 text-white font-bold text-xs touch-btn">
            <i class="fa-solid fa-hospital mr-1"></i>Choisir un stage
          </button>
        </div>
      `;
      const goBtn = $('settings-go-stages-btn');
      if (goBtn) {
        goBtn.onclick = () => stagesState.opts?.onOpenStagesHome();
      }
    }
  }

  if (histContainer) {
    histContainer.innerHTML = renderHistoryItemsHtml(stagesState.history);
    bindHistoryButtons(histContainer);
  }
}

export function renderSameServiceStudents(): void {
  const container = $('stage-same-service-list');
  if (!container || !stagesState.opts) return;

  const sid = stagesState.validatedStageId || stagesState.activeStageId;
  const stageName = getActiveStageFullName();
  setText('stage-peers-title', `Étudiants actuellement en ${stageName}`);

  const peers = stagesState.opts
    .getDirectoryUsers()
    .filter((u) => u.currentStageId === sid)
    .sort((a, b) => {
      const aOn = isUserCurrentlyOnline(a.isOnline, a.lastSeenMs) ? 1 : 0;
      const bOn = isUserCurrentlyOnline(b.isOnline, b.lastSeenMs) ? 1 : 0;
      if (aOn !== bOn) return bOn - aOn;
      const aLabel = (a.pseudo && !a.pseudo.includes('@') ? a.pseudo : a.matricule || '').toLowerCase();
      const bLabel = (b.pseudo && !b.pseudo.includes('@') ? b.pseudo : b.matricule || '').toLowerCase();
      return aLabel.localeCompare(bLabel, 'fr');
    });

  const onlinePeers = peers.filter((u) => isUserCurrentlyOnline(u.isOnline, u.lastSeenMs)).length;
  setText('stage-peers-count', `${peers.length} présent(s) · ${onlinePeers} en ligne`);

  if (!peers.length) {
    container.innerHTML = `
      <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
        Aucun autre étudiant connecté n'a encore validé <strong>${escapeHtml(stageName)}</strong> en ce moment.
      </div>
    `;
    return;
  }

  container.innerHTML = peers
    .map((u) => {
      const online = isUserCurrentlyOnline(u.isOnline, u.lastSeenMs);
      const isFriend = stagesState.opts!.isFriendUser(u.uid);
      const safePseudo = u.pseudo && !u.pseudo.includes('@') ? u.pseudo : '';
      const peerTitle = safePseudo || u.matricule || 'Clinicien';
      const subLabel =
        u.currentStageId === 'pediatrie' && u.currentStageSubPole
          ? u.currentStageSubPole === 'neonat'
            ? 'Néonatologie'
            : 'Pédiatrie générale'
          : '';
      const datesLabel =
        u.stageStartDate || u.stageEndDate
          ? `Du ${formatShortFrDate(u.stageStartDate)} au ${formatShortFrDate(u.stageEndDate)}`
          : 'Dates non renseignées';

      return `
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <div class="relative shrink-0">
              <div class="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs ${
                online ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
              }">
                ${escapeHtml((peerTitle || '?').slice(0, 2).toUpperCase())}
              </div>
              <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                online ? 'bg-emerald-500' : 'bg-slate-400'
              }"></span>
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-bold text-xs text-slate-900 truncate">${escapeHtml(peerTitle)}</span>
                ${
                  u.matricule
                    ? `<span class="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-medical-700 border border-sky-200">${escapeHtml(u.matricule)}</span>`
                    : ''
                }
                ${
                  subLabel
                    ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">${escapeHtml(subLabel)}</span>`
                    : ''
                }
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  online ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                }">${online ? 'En ligne' : 'Hors-ligne'}</span>
              </div>
              <div class="text-[11px] text-slate-500 mt-0.5">
                <i class="fa-regular fa-calendar mr-1"></i>${escapeHtml(datesLabel)}
              </div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${
              !isFriend
                ? `<button type="button" data-stage-peer-add="${escapeHtml(u.uid)}" class="stage-peer-add-btn px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-bold touch-btn">
                     <i class="fa-solid fa-user-plus mr-1"></i>Ami
                   </button>`
                : ''
            }
            <button type="button" data-stage-peer-chat="${escapeHtml(u.uid)}" class="stage-peer-chat-btn px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1 touch-btn">
              <i class="fa-solid fa-comment-dots"></i><span>Discuter</span>
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  const byUid = new Map(peers.map((p) => [p.uid, p]));
  container.querySelectorAll<HTMLButtonElement>('.stage-peer-add-btn').forEach((btn) => {
    btn.onclick = () => {
      const peer = byUid.get(btn.dataset.stagePeerAdd || '');
      if (peer) void stagesState.opts?.onAddFriend(peer);
    };
  });
  container.querySelectorAll<HTMLButtonElement>('.stage-peer-chat-btn').forEach((btn) => {
    btn.onclick = () => {
      const peer = byUid.get(btn.dataset.stagePeerChat || '');
      if (peer) void stagesState.opts?.onChatWithColleague(peer);
    };
  });
}

export function renderStagesView(): void {
  if (!stagesState.opts) return;

  const locked = isStageLocked();
  const activeSid = stagesState.validatedStageId || stagesState.activeStageId;
  stagesState.activeStageId = activeSid;

  const activeItem = getStageCatalogItem(activeSid);
  const sched = getActiveStageSchedule();
  const personalizedIds = new Set<StageId>(stagesState.opts.getPersonalizedStageIds());
  personalizedIds.add('psychiatrie');

  setText('stage-active-title', getActiveStageFullName());
  setText('stage-active-desc', activeItem.description);
  setText(
    'stage-active-eyebrow',
    locked ? 'Stage validé et actif (verrouillé)' : 'Stage actuellement sélectionné (aperçu)'
  );

  const saveDatesBtn = $('stage-save-dates-btn');
  if (saveDatesBtn) {
    saveDatesBtn.innerHTML = locked
      ? '<i class="fa-solid fa-calendar-check mr-1"></i> Mettre à jour les dates'
      : '<i class="fa-solid fa-circle-check mr-1"></i> Valider ce stage &amp; dates';
  }

  const startEl = $input('stage-start-date');
  if (startEl && document.activeElement !== startEl) {
    startEl.value = sched.startDate || '';
  }
  const endEl = $input('stage-end-date');
  if (endEl && document.activeElement !== endEl) {
    endEl.value = sched.endDate || '';
  }

  setHidden('stage-pediatrie-subpole-wrap', activeSid !== 'pediatrie');
  if (activeSid === 'pediatrie') {
    setValue('stage-pediatrie-subpole', sched.subPole || 'pediatrie_generale');
  }

  const schedBadge = computeScheduleBadge(sched.startDate, sched.endDate);
  const statusPill = $('stage-schedule-status-badge');
  if (statusPill) {
    statusPill.textContent = locked ? `Validé · ${schedBadge.label}` : schedBadge.label;
    statusPill.className = `text-[11px] font-bold px-2.5 py-1 rounded-full ${schedBadge.cls}`;
  }

  // Si le stage est validé : masquer les autres stages et afficher uniquement la bannière de verrouillage
  setHidden('stage-locked-banner', !locked);
  setHidden('stages-catalog-wrapper', locked);
  setHidden('stages-personalized-wrapper', locked);

  if (locked) {
    setText('stage-locked-name', getActiveStageFullName());
  }

  // Résumé des services déjà personnalisés (visible uniquement avant validation)
  const persListEl = $('stages-personalized-summary');
  if (persListEl && !locked) {
    const names = STAGE_CATALOG.filter((s) => personalizedIds.has(s.id)).map((s) => s.name);
    persListEl.innerHTML = names
      .map(
        (n) =>
          `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold"><i class="fa-solid fa-circle-check"></i>${escapeHtml(n)}</span>`
      )
      .join('');
  }

  // Grille des 9 spécialités (sans aucun bouton "Personnaliser")
  const grid = $('stages-catalog-grid');
  if (grid && !locked) {
    const directory = stagesState.opts.getDirectoryUsers();

    grid.innerHTML = STAGE_CATALOG.map((stage) => {
      const isSelected = stage.id === activeSid;
      const isPers = personalizedIds.has(stage.id);
      const stageSched = stagesState.schedules[stage.id];
      const peersInStage = directory.filter((u) => u.currentStageId === stage.id);
      const onlineCount = peersInStage.filter((u) => isUserCurrentlyOnline(u.isOnline, u.lastSeenMs)).length;

      const dateSummary =
        stageSched?.startDate || stageSched?.endDate
          ? `${formatShortFrDate(stageSched.startDate)} → ${formatShortFrDate(stageSched.endDate)}`
          : '';

      const pedSubChips =
        stage.id === 'pediatrie' && stage.subPoles
          ? `<div class="flex flex-wrap gap-1.5 pt-1">
               ${stage.subPoles
                 .map((sub) => {
                   const activeSub = isSelected && (stageSched?.subPole || 'pediatrie_generale') === sub.id;
                   return `<button type="button" data-stage-sub="${escapeHtml(sub.id)}"
                     class="stage-subpole-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                       activeSub
                         ? 'bg-medical-600 text-white border-medical-600'
                         : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                     }">${escapeHtml(sub.label)}</button>`;
                 })
                 .join('')}
             </div>`
          : '';

      return `
        <div class="p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
          isSelected
            ? 'bg-sky-50/70 border-medical-500 ring-2 ring-medical-500/25 shadow-sm'
            : 'bg-white border-slate-200 hover:border-slate-300 shadow-sm'
        }">
          <div class="space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isSelected ? 'bg-medical-600 text-white' : 'bg-sky-50 text-medical-700'
                }">
                  <i class="fa-solid ${escapeHtml(stage.icon)} text-base"></i>
                </div>
                <div class="min-w-0">
                  <h3 class="font-bold text-sm text-slate-900 truncate">${escapeHtml(stage.name)}</h3>
                  <div class="flex flex-wrap gap-1 mt-0.5">
                    ${
                      isPers
                        ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                             <i class="fa-solid fa-check mr-0.5"></i>${stage.id === 'psychiatrie' ? 'Module complet · Personnalisé' : 'Déjà personnalisé'}
                           </span>`
                        : `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">Standard</span>`
                    }
                    ${
                      isSelected
                        ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-medical-600 text-white">Sélectionné</span>`
                        : ''
                    }
                  </div>
                </div>
              </div>
            </div>

            <p class="text-[11px] text-slate-600 leading-relaxed">${escapeHtml(stage.description)}</p>
            ${pedSubChips}

            <div class="flex flex-wrap items-center gap-2 text-[11px] pt-1">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                peersInStage.length > 0 ? 'bg-emerald-50 text-emerald-800 font-bold' : 'bg-slate-100 text-slate-500'
              }">
                <i class="fa-solid fa-user-graduate"></i> ${peersInStage.length} étudiant(s)${onlineCount > 0 ? ` · ${onlineCount} en ligne` : ''}
              </span>
              ${
                dateSummary
                  ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 font-semibold">
                       <i class="fa-regular fa-calendar"></i> ${escapeHtml(dateSummary)}
                     </span>`
                  : ''
              }
            </div>
          </div>

          <div class="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100 text-[11px]">
            <button type="button" data-stage-open="${escapeHtml(stage.id)}"
              class="stage-open-btn px-3 py-2 rounded-xl font-bold touch-btn ${
                isSelected
                  ? 'bg-medical-600 hover:bg-medical-700 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }">
              <i class="fa-solid fa-door-open mr-1"></i>${isSelected ? 'Ouvrir Salles' : 'Sélectionner'}
            </button>
            <button type="button" data-stage-validate="${escapeHtml(stage.id)}"
              class="stage-validate-btn px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold touch-btn">
              <i class="fa-solid fa-circle-check mr-1"></i>Valider ce stage
            </button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll<HTMLButtonElement>('.stage-open-btn').forEach((btn) => {
      btn.onclick = () => {
        const sid = btn.dataset.stageOpen as StageId;
        if (sid) void selectStage(sid, { openWorkspace: sid === activeSid });
      };
    });

    grid.querySelectorAll<HTMLButtonElement>('.stage-validate-btn').forEach((btn) => {
      btn.onclick = () => {
        const sid = btn.dataset.stageValidate as StageId;
        if (sid) {
          const schedForCard = stagesState.schedules[sid];
          const uiStart = sid === activeSid ? ($input('stage-start-date')?.value || '').trim() : schedForCard?.startDate || '';
          const uiEnd = sid === activeSid ? ($input('stage-end-date')?.value || '').trim() : schedForCard?.endDate || '';
          const uiSub =
            sid === 'pediatrie'
              ? sid === activeSid
                ? (($input('stage-pediatrie-subpole')?.value || schedForCard?.subPole || 'pediatrie_generale') as PediatrieSubPole)
                : schedForCard?.subPole || 'pediatrie_generale'
              : '';
          void validateStage(sid, {
            subPole: uiSub,
            startDate: uiStart,
            endDate: uiEnd,
          });
        }
      };
    });

    grid.querySelectorAll<HTMLButtonElement>('.stage-subpole-btn').forEach((btn) => {
      btn.onclick = () => {
        const sub = btn.dataset.stageSub as PediatrieSubPole;
        if (sub) void selectStage('pediatrie', { subPole: sub });
      };
    });
  }

  // Historique des stages & cas par période
  const stagesHistEl = $('stages-history-list');
  if (stagesHistEl) {
    stagesHistEl.innerHTML = renderHistoryItemsHtml(stagesState.history);
    bindHistoryButtons(stagesHistEl);
  }

  renderSameServiceStudents();
}

export function getPatientStatusMeta(status?: PatientOutcomeStatus | string): {
  value: PatientOutcomeStatus;
  label: string;
  shortLabel: string;
  badgeClass: string;
} {
  switch (status) {
    case 'exeat':
      return {
        value: 'exeat',
        label: 'Exeat (Sortie autorisée)',
        shortLabel: 'EXEAT',
        badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      };
    case 'decharge':
      return {
        value: 'decharge',
        label: 'Décharge (Contre avis médical)',
        shortLabel: 'DÉCHARGE',
        badgeClass: 'bg-amber-100 text-amber-900 border border-amber-200',
      };
    case 'fuite':
      return {
        value: 'fuite',
        label: 'Fuite / Fugue du patient',
        shortLabel: 'FUITE',
        badgeClass: 'bg-rose-100 text-rose-800 border border-rose-200',
      };
    default:
      return {
        value: 'hospitalise',
        label: 'Hospitalisé (En cours)',
        shortLabel: 'Hospitalisé',
        badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200',
      };
  }
}
