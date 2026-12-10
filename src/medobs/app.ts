import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  bindAdminSession,
  fetchAdminGeminiConfigStatus,
  initAdminModule,
  renderAdminGeminiSettingsCard,
  renderAdminView,
} from './admin';
import {
  db,
  formatAccountNatureLabel,
  formatPseudoMatriculeLabel,
  getAccountProfile,
  getActiveUserId,
  getCurrentAccountNature,
  getCurrentAuthorLabel,
  getCurrentStudentOrigin,
  getCurrentUserPseudoOnly,
  getFirebaseIdToken,
  initFirebaseAuth,
  isCurrentUserAiEnabled,
  isCurrentUserApprovedAdmin,
  isCurrentUserApprovedClinical,
  isCurrentUserInterpreterPortalAllowed,
  isOfflineMode,
  isUserCurrentlyOnline,
  saveStageProfileToLocalAndCloud,
  syncUserProfile,
} from './firebase-auth';
import {
  addFriendUser,
  bindFriendsSession,
  getDirectoryDiagnostic,
  getDirectoryInterpreters,
  getDirectoryUsersSnapshot,
  getKnownDirectoryUsers,
  initFriendsModule,
  isDirectoryUserOnline,
  isFriendUser,
  openFriendsView,
  refreshFirebaseDirectory,
  renderFriendsViewContent,
  syncPeersFromConversations,
} from './friends';
import {
  bindLibrarySession,
  initLibraryModule,
  refreshObsLibraryStatusBar,
  renderLibraryView,
} from './library';
import {
  bindMessengerUserSession,
  getMessengerGroups,
  initMessenger,
  refreshMessengerDirectoryUI,
  startDirectMessageWithMember,
} from './messenger';
import {
  buildObservationFromFormOrPatient,
  collectHypothesesSeriesFromForm,
  fillHypothesesSeriesIntoForm,
  formatHypothesesSeriesStrings,
  formatVitalSignsSummary,
  generateEvolutionText,
  isServerSideGeminiSelected,
  setObservationAuthTokenProvider,
  toggleAutoPhyEvo,
  toggleAutoPsyEvo,
  toggleAutoPsyOM,
  toggleGynecoBlock,
  toggleToxDetails,
} from './observation';
import {
  bindBilingualInterpreterTasksSession,
  exportSerializableInterrogatoireData,
  hydrateInterrogatoireFromPatient,
  initBilingualInterrogatoireModule,
  maybePromptMandatoryVoicePurge,
  refreshLiveInterpretersBanner,
  renderBilingualInterrogatoire,
  setBilingualActiveTab,
  syncQuickDraftField,
} from './bilingualInterrogatoire';
import {
  initCalculatorsModule,
  openCalculatorInFullView,
  renderFullCalculatorsView,
  renderObsInlineCalculator,
  renderVitalSignScoresLive,
} from './calculatorsUI';
import {
  initRoomsModule,
  renderRoomsView,
  syncRoomsCatalogWithPatients,
} from './rooms';
import {
  applyCustomZoneValues,
  collectCustomZoneValues,
  getPersonalizedStageIds,
  initSettingsModule,
  renderFormCustomizations,
  renderSettingsView,
  setActiveSettingsCategory,
  syncObservationSettingsFromCloud,
  type SettingsCategory,
} from './settings';
import {
  STAGE_CATALOG,
  bindStagesUserSession,
  formatShortFrDate,
  getActiveStageFullName,
  getActiveStageId,
  getActiveStageSchedule,
  getPatientStatusMeta,
  getStageDisplayName,
  initStagesModule,
  renderSettingsStageSection,
  renderStagesView,
  updateHeaderStagePill,
} from './stages';
import type {
  EvolutionEntry,
  GroupRecord,
  PatientClinicalDetails,
  PatientOutcomeStatus,
  PatientRecord,
  RoomRecord,
  ShareVisibility,
  StageId,
  ToxSubDetail,
  UserTemplate,
} from './types';
import {
  $,
  $input,
  STORAGE_KEYS,
  escapeHtml,
  formatDateFr,
  generateAnonymousCodeFromId,
  getAnonymousPatientLabel,
  getCheckedValues,
  getTodayDateKey,
  getValue,
  isEvolutionValidatedOnDate,
  normalizeRoomsCatalog,
  safeJsonParse,
  setHidden,
  setText,
  setValue,
  showToast,
} from './utils';

const TOX_KEYS = ['alcool', 'tabac', 'cannabis', 'medicaments'] as const;

const DEFAULT_TEMPLATES: Omit<UserTemplate, 'id' | 'ownerUid' | 'updatedAt'>[] = [
  {
    name: 'Observation Psychiatrique Standard',
    category: 'obs',
    visibility: 'private',
    sharedGroupId: '',
    sharedGroupName: '',
    memberIds: [],
    content: `Patient(e) anonyme ({{CODE}}), âgé(e) de {{AGE}}, hospitalisé(e) en {{SALLE}} / {{LIT}} pour : {{MOTIF}}.
- Présentation et contact : à préciser.
- Conduites instinctuelles : sommeil, appétit, sphincters.
- Fonctions supérieures et pensée : orientation, cours, thème délirant, hallucinations, insight.
- Affects et humeur : à préciser.`,
  },
  {
    name: 'Évolution Journalière Calme & Observante',
    category: 'evo',
    visibility: 'private',
    sharedGroupId: '',
    sharedGroupName: '',
    memberIds: [],
    content: `Patient(e) calme, coopérant(e), bonne tolérance et observance du traitement prescrit.
Sommeil nocturne conservé, appétit satisfaisant. Pas d'idée suicidaire ni d'hétéro-agressivité.`,
  },
];

interface AppState {
  patients: PatientRecord[];
  rooms: RoomRecord[];
  groups: GroupRecord[];
  userTemplates: UserTemplate[];
  currentPatientId: string | null;
  currentTab: 'obs' | 'evo' | 'presentation';
  roomFilter: 'all' | 'pending' | 'done';
  patientStatusFilter: 'all' | PatientOutcomeStatus;
  patientStageScope: 'stage' | 'all';
  patientHistoryStageId: StageId | '';
  selectedRoomId: string | null;
  selectedBedId: string | null;
  evolutionDaysOffset: number;
  selectedEvoDateKey: string;
  editingEvoIndex: number | null;
  managerPatientId: string | null;
  pendingDeletePatientId: string | null;
}

const state: AppState = {
  patients: [],
  rooms: [],
  groups: [],
  userTemplates: [],
  currentPatientId: null,
  currentTab: 'obs',
  roomFilter: 'all',
  patientStatusFilter: 'all',
  patientStageScope: 'stage',
  patientHistoryStageId: '',
  selectedRoomId: null,
  selectedBedId: null,
  evolutionDaysOffset: 10,
  selectedEvoDateKey: getTodayDateKey(0),
  editingEvoIndex: null,
  managerPatientId: null,
  pendingDeletePatientId: null,
};

let appInitialized = false;
let deleteConfirmTimer: ReturnType<typeof setTimeout> | undefined;
let settingsReturnToForm = false;

function getPatientStageId(p: PatientRecord): StageId {
  return p.stageId || 'psychiatrie';
}

function getPatientsForActiveStage(): PatientRecord[] {
  const sid = getActiveStageId();
  return state.patients.filter((p) => getPatientStageId(p) === sid);
}

function loadLocalPatients(): PatientRecord[] {
  const parsed = safeJsonParse<unknown>(localStorage.getItem(STORAGE_KEYS.patients), []);
  return Array.isArray(parsed) ? (parsed as PatientRecord[]) : [];
}

function saveLocalPatients(): void {
  try {
    localStorage.setItem(STORAGE_KEYS.patients, JSON.stringify(state.patients));
  } catch (err) {
    console.warn('Sauvegarde locale patients impossible :', err);
  }
}

function loadLocalRooms(): RoomRecord[] {
  const parsed = safeJsonParse<unknown>(localStorage.getItem(STORAGE_KEYS.rooms), []);
  return normalizeRoomsCatalog(parsed);
}

function saveLocalRooms(): void {
  try {
    localStorage.setItem(STORAGE_KEYS.rooms, JSON.stringify(state.rooms));
  } catch (err) {
    console.warn('Sauvegarde locale salles impossible :', err);
  }
}

function getEffectivePatientVisibility(p: PatientRecord): ShareVisibility {
  if (p.visibility === 'public' || p.visibility === 'group' || p.visibility === 'private') {
    return p.visibility;
  }
  return p.sharedGroupId ? 'group' : 'private';
}

function getEffectiveTemplateVisibility(t: UserTemplate): ShareVisibility {
  if (t.visibility === 'public' || t.visibility === 'group' || t.visibility === 'private') {
    return t.visibility;
  }
  return t.sharedGroupId ? 'group' : 'private';
}

function getSafeAuthorBadge(ownerUid?: string, storedAuthor?: string): string {
  const myUid = getActiveUserId();
  if (!ownerUid || ownerUid === myUid) {
    return getCurrentAuthorLabel();
  }
  const dirUser = getDirectoryUsersSnapshot().find((u) => u.uid === ownerUid);
  if (dirUser) {
    return formatPseudoMatriculeLabel(dirUser.pseudo, dirUser.matricule, 'Collègue');
  }
  const cleanStored = String(storedAuthor || '').trim();
  if (cleanStored && !cleanStored.includes('@') && cleanStored.includes('·')) {
    return cleanStored;
  }
  return 'Collègue';
}

function getVisibilityMeta(vis: ShareVisibility, groupName = ''): {
  label: string;
  shortLabel: string;
  badgeClass: string;
  icon: string;
} {
  if (vis === 'public') {
    return {
      label: 'Public (tous les utilisateurs)',
      shortLabel: 'Public',
      badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      icon: 'fa-globe',
    };
  }
  if (vis === 'group') {
    return {
      label: groupName ? `Groupe : ${groupName}` : 'Groupe sélectionné',
      shortLabel: groupName ? `Groupe · ${groupName}` : 'Groupe',
      badgeClass: 'bg-indigo-100 text-indigo-800 border border-indigo-200',
      icon: 'fa-users',
    };
  }
  return {
    label: 'Privé (moi uniquement)',
    shortLabel: 'Privé',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
    icon: 'fa-lock',
  };
}

function createEmptyPatient(): PatientRecord {
  const uid = getActiveUserId();
  const sched = getActiveStageSchedule();
  const id = 'pat_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  return {
    id,
    ownerId: uid !== 'local_user' ? uid : undefined,
    authorLabel: getCurrentAuthorLabel(),
    memberIds: [],
    visibility: 'private',
    stageId: getActiveStageId(),
    stageSubPole: sched.subPole || '',
    stageStartDate: sched.startDate || '',
    stageEndDate: sched.endDate || '',
    patientStatus: 'hospitalise',
    statusDate: '',
    statusNote: '',
    anonymousCode: generateAnonymousCodeFromId(id),
    nom: '',
    prenom: '',
    age: '',
    sexe: 'M',
    etatcivil: '',
    profession: '',
    nse: '',
    scolarite: '',
    religion: '',
    fratrie: '',
    origine: '',
    nationalite: 'Malagasy',
    salle: '',
    lit: '',
    sharedGroupId: '',
    motif: '',
    hdm: '',
    biographie: '',
    paracliniqueDemande: '',
    paracliniqueAttendus: '',
    traitement: '',
    hypotheseDiag: '',
    hypothesePour: '',
    hypotheseContre: '',
    observationMedicale: '',
    clinicalDetails: {},
    evolutions: [],
    updatedAt: new Date().toISOString(),
  };
}

function getMergedGroupsList(groupsOverride?: GroupRecord[]): Array<{ id: string; name: string }> {
  const messengerGroups = getMessengerGroups();
  const merged = new Map<string, { id: string; name: string }>();

  state.groups.forEach((g) => {
    if (g?.id) merged.set(g.id, { id: g.id, name: g.name || 'Groupe' });
  });
  (groupsOverride || []).forEach((g) => {
    if (g?.id) merged.set(g.id, { id: g.id, name: g.name || 'Groupe' });
  });
  messengerGroups.forEach((g) => {
    if (g?.id) merged.set(g.id, { id: g.id, name: g.name || 'Groupe' });
  });

  return Array.from(merged.values());
}

function resolveGroupName(groupId: string): string {
  if (!groupId) return '';
  return getMergedGroupsList().find((g) => g.id === groupId)?.name || '';
}

function refreshSharedGroupSelect(groupsOverride?: GroupRecord[]): void {
  const groups = getMergedGroupsList(groupsOverride);
  const groupIds = new Set(groups.map((g) => g.id));
  const optionsHtml =
    groups.length > 0
      ? `<option value="">-- Choisir un groupe --</option>` +
        groups.map((g) => `<option value="${escapeHtml(g.id)}">${escapeHtml(g.name)}</option>`).join('')
      : `<option value="">Aucun groupe créé (créez-en un dans Messenger)</option>`;

  [
    'field-shared-group',
    'obs-visibility-group',
    'pres-visibility-group',
    'tpl-group-input',
    'active-tpl-group-select',
  ].forEach((id) => {
    const select = $input(id) as HTMLSelectElement | null;
    if (!select) return;
    const prev = select.value;
    select.innerHTML = optionsHtml;
    if (prev && groupIds.has(prev)) {
      select.value = prev;
    }
  });
}

function syncObservationVisibilityUI(visibility: ShareVisibility, sharedGroupId = ''): void {
  const effectiveGroup = visibility === 'group' ? sharedGroupId : '';
  ['field-visibility-mode', 'obs-visibility-mode', 'pres-visibility-mode'].forEach((id) => {
    setValue(id, visibility);
  });
  ['field-shared-group', 'obs-visibility-group', 'pres-visibility-group'].forEach((id) => {
    const el = $input(id) as HTMLSelectElement | null;
    if (!el) return;
    el.classList.toggle('hidden', visibility !== 'group');
    if (visibility === 'group' && effectiveGroup) {
      el.value = effectiveGroup;
    } else if (visibility !== 'group') {
      el.value = '';
    }
  });
}

export function handleObservationVisibilityChange(source: 'identite' | 'obs' | 'pres'): void {
  const modeId =
    source === 'obs'
      ? 'obs-visibility-mode'
      : source === 'pres'
      ? 'pres-visibility-mode'
      : 'field-visibility-mode';
  const visibility = (getValue(modeId) || 'private') as ShareVisibility;
  let grpId = getValue('field-shared-group') || getValue('obs-visibility-group') || getValue('pres-visibility-group');

  if (visibility === 'group' && !grpId) {
    const groups = getMergedGroupsList();
    if (groups.length > 0) {
      grpId = groups[0].id;
    } else {
      showToast('Créez d’abord un groupe dans Messenger pour partager à un groupe');
    }
  }

  syncObservationVisibilityUI(visibility, grpId);

  if (state.currentPatientId && state.patients.some((p) => p.id === state.currentPatientId)) {
    void updatePatientVisibilityById(state.currentPatientId, visibility, grpId, true);
  }
}

export function handleObservationGroupChange(source: 'identite' | 'obs' | 'pres'): void {
  const grpSelectId =
    source === 'obs'
      ? 'obs-visibility-group'
      : source === 'pres'
      ? 'pres-visibility-group'
      : 'field-shared-group';
  const grpId = getValue(grpSelectId);
  syncObservationVisibilityUI('group', grpId);

  if (state.currentPatientId && state.patients.some((p) => p.id === state.currentPatientId)) {
    void updatePatientVisibilityById(state.currentPatientId, 'group', grpId, true);
  }
}

export async function updatePatientVisibilityById(
  patientId: string,
  visibility: ShareVisibility,
  sharedGroupId = '',
  silentIfEmptyGroup = false
): Promise<void> {
  const patient = state.patients.find((p) => p.id === patientId);
  if (!patient) return;

  const uid = getActiveUserId();
  if (patient.ownerId && uid !== 'local_user' && patient.ownerId !== uid) {
    showToast("Seul l'auteur du dossier peut modifier son statut de partage");
    renderPatientsList();
    return;
  }

  const effectiveGroupId = visibility === 'group' ? sharedGroupId : '';
  if (visibility === 'group' && !effectiveGroupId && !silentIfEmptyGroup) {
    showToast('Sélectionnez le groupe destinataire');
  }

  const updated: PatientRecord = {
    ...patient,
    visibility,
    sharedGroupId: effectiveGroupId,
    authorLabel: patient.authorLabel || getCurrentAuthorLabel(),
  };

  await upsertAndSavePatient(updated);
  if (state.currentPatientId === updated.id) {
    syncObservationVisibilityUI(visibility, effectiveGroupId);
  }
  const meta = getVisibilityMeta(visibility, resolveGroupName(effectiveGroupId));
  showToast(`Observation définie en : ${meta.shortLabel}`);
}

function resolveGroupMemberIds(groupId: string): string[] {
  if (!groupId) return [];
  const mGroup = getMessengerGroups().find((g) => g.id === groupId);
  if (mGroup?.memberUids?.length) return Array.from(new Set(mGroup.memberUids));

  const legacyGroup = state.groups.find((g) => g.id === groupId);
  const raw = legacyGroup?.memberUids || legacyGroup?.members || [];
  return Array.from(new Set(raw.filter(Boolean)));
}

async function syncPatientToCloud(patient: PatientRecord): Promise<void> {
  if (isOfflineMode() || !db) return;
  const uid = getActiveUserId();
  if (!uid || uid === 'local_user') return;

  const ownerId = patient.ownerId || uid;
  const visibility = getEffectivePatientVisibility(patient);
  const sharedGroupId = visibility === 'group' ? patient.sharedGroupId || '' : '';
  const groupMembers = sharedGroupId ? resolveGroupMemberIds(sharedGroupId) : [];
  const memberIds =
    visibility === 'group' && sharedGroupId
      ? Array.from(new Set(groupMembers)).filter((id) => Boolean(id) && id !== ownerId)
      : [];

  const payload: PatientRecord = {
    ...patient,
    ownerId,
    authorLabel: patient.authorLabel || getCurrentAuthorLabel(),
    visibility,
    sharedGroupId,
    memberIds,
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'patients_medobs', patient.id), payload, { merge: true });
    const idx = state.patients.findIndex((p) => p.id === patient.id);
    if (idx >= 0) {
      state.patients[idx] = payload;
      saveLocalPatients();
    }
  } catch (err) {
    console.warn('Synchronisation patient Firestore impossible :', err);
  }
}

async function upsertAndSavePatient(patient: PatientRecord): Promise<void> {
  const uid = getActiveUserId();
  const ownerId = patient.ownerId || (uid !== 'local_user' ? uid : undefined);
  const visibility = getEffectivePatientVisibility(patient);
  const sharedGroupId = visibility === 'group' ? patient.sharedGroupId || '' : '';
  const normalized: PatientRecord = {
    ...patient,
    ownerId,
    authorLabel: patient.authorLabel || getCurrentAuthorLabel(),
    visibility,
    sharedGroupId,
    memberIds:
      visibility === 'group' && sharedGroupId
        ? resolveGroupMemberIds(sharedGroupId).filter((id) => id !== (ownerId || uid))
        : [],
    updatedAt: new Date().toISOString(),
  };

  const idx = state.patients.findIndex((p) => p.id === normalized.id);
  if (idx >= 0) {
    state.patients[idx] = normalized;
  } else {
    state.patients.unshift(normalized);
  }

  saveLocalPatients();
  syncRoomsCatalogWithPatients();
  renderAll();
  await syncPatientToCloud(normalized);
}

function setCheckboxGroup(selector: string, values: string[] = []): void {
  const selected = new Set(values);
  document.querySelectorAll<HTMLInputElement>(selector).forEach((cb) => {
    cb.checked = selected.has(cb.value);
  });
}

function resetAllClinicalInputs(): void {
  const textIds = [
    'field-anon-code',
    'field-age',
    'field-etatcivil',
    'field-profession',
    'field-nse',
    'field-scolarite',
    'field-religion',
    'field-fratrie',
    'field-salle',
    'field-lit',
    'field-status-date',
    'field-status-note',
    'field-motif',
    'atcd-tox-free',
    'atcd-psy-free',
    'atcd-med-free',
    'atcd-gyneco-free',
    'bio-grossesse-naissance',
    'bio-dev-psychomoteur',
    'bio-vie-scolaire',
    'bio-personnalite',
    'field-biographie',
    'field-hdm',
    'field-paraclinique-demande',
    'field-paraclinique-attendus',
    'om-gen-free',
    'om-vital-ta',
    'om-vital-fc',
    'om-vital-fr',
    'om-vital-temp',
    'om-vital-spo2',
    'om-vital-poids',
    'om-vital-imc',
    'om-vital-ips',
    'om-cardio-free',
    'om-pulmo-free',
    'om-abdo-free',
    'om-neuro-free',
    'om-gang-free',
    'om-pres-free',
    'om-inst-free',
    'om-soc-free',
    'om-pens-free',
    'om-aff-free',
    'field-traitement',
    'field-hypothese-diag-1',
    'field-hypothese-pour-1',
    'field-hypothese-contre-1',
    'field-hypothese-diag-2',
    'field-hypothese-pour-2',
    'field-hypothese-contre-2',
    'field-hypothese-diag-3',
    'field-hypothese-pour-3',
    'field-hypothese-contre-3',
    'field-obs-medicale',
    'evo-jour-tag',
    'evo-resume-text',
    'evo-pres-free',
    'evo-inst-free',
    'evo-pens-free',
    'evo-aff-free',
    'evo-phy-free',
    'evo-cat-text',
    'evo-presentation-text',
  ];
  textIds.forEach((id) => setValue(id, ''));
  setValue('field-sexe', 'M');
  setValue('field-nationalite', 'Malagasy');
  setValue('field-patient-status', 'hospitalise');
  syncObservationVisibilityUI('private', '');

  TOX_KEYS.forEach((key) => {
    setValue(`tox-${key}-debut`, '');
    setValue(`tox-${key}-quantite`, '');
    setValue(`tox-${key}-derniere`, '');
    setValue(`tox-${key}-arret`, '');
  });

  document
    .querySelectorAll<HTMLInputElement>(
      '.atcd-tox-chip, .atcd-psy-chip, .atcd-med-chip, .om-gen-chip, .om-cardio-chip, .om-pulmo-chip, .om-abdo-chip, .om-neuro-chip, .om-gang-chip, .evo-pres-chip, .evo-inst-chip, .evo-pens-chip, .evo-aff-chip, .evo-phy-chip'
    )
    .forEach((cb) => {
      cb.checked = false;
    });

  ['atcd-tox-none', 'atcd-psy-none', 'atcd-med-none', 'auto-psy-om-cb', 'auto-psy-evo-cb', 'auto-phy-evo-cb'].forEach(
    (id) => {
      const cb = $input(id) as HTMLInputElement | null;
      if (cb) cb.checked = false;
    }
  );

  renderFormCustomizations();
  applyCustomZoneValues({});
  toggleToxDetails();
  toggleGynecoBlock();
}

function collectClinicalDetailsFromForm(): PatientClinicalDetails {
  const atcdToxDetails: Record<string, ToxSubDetail> = {};
  document.querySelectorAll<HTMLInputElement>('.atcd-tox-chip').forEach((cb) => {
    const key = cb.dataset.toxKey;
    if (!key) return;
    atcdToxDetails[key] = {
      checked: cb.checked,
      debut: getValue(`tox-${key}-debut`),
      quantite: getValue(`tox-${key}-quantite`),
      derniere: getValue(`tox-${key}-derniere`),
      arret: getValue(`tox-${key}-arret`),
    };
  });

  return {
    atcdToxNone: Boolean(($input('atcd-tox-none') as HTMLInputElement | null)?.checked),
    atcdToxDetails,
    atcdToxFree: getValue('atcd-tox-free'),
    atcdPsyNone: Boolean(($input('atcd-psy-none') as HTMLInputElement | null)?.checked),
    atcdPsyChips: getCheckedValues('.atcd-psy-chip'),
    atcdPsyFree: getValue('atcd-psy-free'),
    atcdMedNone: Boolean(($input('atcd-med-none') as HTMLInputElement | null)?.checked),
    atcdMedChips: getCheckedValues('.atcd-med-chip'),
    atcdMedFree: getValue('atcd-med-free'),
    atcdGynecoFree: getValue('atcd-gyneco-free'),

    bioGrossesse: getValue('bio-grossesse-naissance'),
    bioDev: getValue('bio-dev-psychomoteur'),
    bioScolaire: getValue('bio-vie-scolaire'),
    bioPersonnalite: getValue('bio-personnalite'),

    omGenChips: getCheckedValues('.om-gen-chip'),
    omGenFree: getValue('om-gen-free'),
    omConstantes: formatVitalSignsSummary(),
    omVitalTA: getValue('om-vital-ta'),
    omVitalFC: getValue('om-vital-fc'),
    omVitalFR: getValue('om-vital-fr'),
    omVitalTemp: getValue('om-vital-temp'),
    omVitalSpo2: getValue('om-vital-spo2'),
    omVitalPoids: getValue('om-vital-poids'),
    omVitalIMC: getValue('om-vital-imc'),
    omVitalIPS: getValue('om-vital-ips'),
    omCardioChips: getCheckedValues('.om-cardio-chip'),
    omCardioFree: getValue('om-cardio-free'),
    omPulmoChips: getCheckedValues('.om-pulmo-chip'),
    omPulmoFree: getValue('om-pulmo-free'),
    omAbdoChips: getCheckedValues('.om-abdo-chip'),
    omAbdoFree: getValue('om-abdo-free'),
    omNeuroChips: getCheckedValues('.om-neuro-chip'),
    omNeuroFree: getValue('om-neuro-free'),
    omGangChips: getCheckedValues('.om-gang-chip'),
    omGangFree: getValue('om-gang-free'),

    omPresFree: getValue('om-pres-free'),
    omInstFree: getValue('om-inst-free'),
    omSocFree: getValue('om-soc-free'),
    omPensFree: getValue('om-pens-free'),
    omAffFree: getValue('om-aff-free'),

    hypothesesSeries: collectHypothesesSeriesFromForm(),
    customZoneValues: collectCustomZoneValues(),
    bilingualInterrogatoire: exportSerializableInterrogatoireData(),
  };
}

export function fillFormFromPatient(patient: PatientRecord): void {
  resetAllClinicalInputs();

  setValue('field-anon-code', patient.anonymousCode || generateAnonymousCodeFromId(patient.id));
  setValue('field-age', patient.age || '');
  setValue('field-sexe', patient.sexe || 'M');
  setValue('field-etatcivil', patient.etatcivil || '');
  setValue('field-profession', patient.profession || '');
  setValue('field-nse', patient.nse || '');
  setValue('field-scolarite', patient.scolarite || '');
  setValue('field-religion', patient.religion || '');
  setValue('field-fratrie', patient.fratrie || '');
  setValue('field-nationalite', patient.nationalite || 'Malagasy');
  setValue('field-salle', patient.salle || '');
  setValue('field-lit', patient.lit || '');
  refreshSharedGroupSelect();
  const patVis = getEffectivePatientVisibility(patient);
  const patGrp = patVis === 'group' ? patient.sharedGroupId || '' : '';
  syncObservationVisibilityUI(patVis, patGrp);
  setValue('field-patient-status', patient.patientStatus || 'hospitalise');
  setValue('field-status-date', patient.statusDate || '');
  setValue('field-status-note', patient.statusNote || '');
  setValue('field-motif', patient.motif || '');
  setValue('field-biographie', patient.biographie || '');
  setValue('field-hdm', patient.hdm || '');
  setValue('field-paraclinique-demande', patient.paracliniqueDemande || '');
  setValue('field-paraclinique-attendus', patient.paracliniqueAttendus || '');
  setValue('field-traitement', patient.traitement || '');
  fillHypothesesSeriesIntoForm(patient.clinicalDetails?.hypothesesSeries || [], {
    diag: patient.hypotheseDiag || '',
    pour: patient.hypothesePour || '',
    contre: patient.hypotheseContre || '',
  });
  setValue('field-obs-medicale', patient.observationMedicale || patient.obs_medicale || '');

  const d = patient.clinicalDetails || {};
  const toxNone = $input('atcd-tox-none') as HTMLInputElement | null;
  if (toxNone) toxNone.checked = Boolean(d.atcdToxNone);

  document.querySelectorAll<HTMLInputElement>('.atcd-tox-chip').forEach((cb) => {
    const key = cb.dataset.toxKey;
    const sub = key ? d.atcdToxDetails?.[key] : undefined;
    cb.checked = Boolean(sub?.checked);
    if (key && sub) {
      setValue(`tox-${key}-debut`, sub.debut || '');
      setValue(`tox-${key}-quantite`, sub.quantite || '');
      setValue(`tox-${key}-derniere`, sub.derniere || '');
      setValue(`tox-${key}-arret`, sub.arret || '');
    }
  });
  setValue('atcd-tox-free', d.atcdToxFree || '');

  const psyNone = $input('atcd-psy-none') as HTMLInputElement | null;
  if (psyNone) psyNone.checked = Boolean(d.atcdPsyNone);
  setCheckboxGroup('.atcd-psy-chip', d.atcdPsyChips || []);
  setValue('atcd-psy-free', d.atcdPsyFree || '');

  const medNone = $input('atcd-med-none') as HTMLInputElement | null;
  if (medNone) medNone.checked = Boolean(d.atcdMedNone);
  setCheckboxGroup('.atcd-med-chip', d.atcdMedChips || []);
  setValue('atcd-med-free', d.atcdMedFree || '');

  setValue('atcd-gyneco-free', d.atcdGynecoFree || '');

  setValue('bio-grossesse-naissance', d.bioGrossesse || '');
  setValue('bio-dev-psychomoteur', d.bioDev || '');
  setValue('bio-vie-scolaire', d.bioScolaire || '');
  setValue('bio-personnalite', d.bioPersonnalite || '');

  setCheckboxGroup('.om-gen-chip', d.omGenChips || []);
  setValue('om-gen-free', d.omGenFree || '');

  const legacyConst = d.omConstantes || '';
  const extractLegacy = (re: RegExp) => legacyConst.match(re)?.[1]?.trim() || '';
  setValue('om-vital-ta', d.omVitalTA || extractLegacy(/(?:TA|PA)\s*[:=]?\s*([0-9]+\s*\/\s*[0-9]+)/i));
  setValue('om-vital-fc', d.omVitalFC || extractLegacy(/(?:FC|Pouls)\s*[:=]?\s*([0-9]+)/i));
  setValue('om-vital-fr', d.omVitalFR || extractLegacy(/FR\s*[:=]?\s*([0-9]+)/i));
  setValue('om-vital-temp', d.omVitalTemp || extractLegacy(/T°?\s*[:=]?\s*([0-9]+(?:[.,][0-9]+)?)/i));
  setValue('om-vital-spo2', d.omVitalSpo2 || extractLegacy(/SpO2\s*[:=]?\s*([0-9]+)/i));
  setValue('om-vital-poids', d.omVitalPoids || extractLegacy(/Poids\s*[:=]?\s*([0-9]+(?:[.,][0-9]+)?)/i));
  setValue('om-vital-imc', d.omVitalIMC || extractLegacy(/IMC\s*[:=]?\s*([0-9]+(?:[.,][0-9]+)?)/i));
  setValue('om-vital-ips', d.omVitalIPS || extractLegacy(/IPS\s*[:=]?\s*([0-9A-Za-zÀ-ÿ/+ -]+)/i));

  setCheckboxGroup('.om-cardio-chip', d.omCardioChips || []);
  setValue('om-cardio-free', d.omCardioFree || '');
  setCheckboxGroup('.om-pulmo-chip', d.omPulmoChips || []);
  setValue('om-pulmo-free', d.omPulmoFree || '');
  setCheckboxGroup('.om-abdo-chip', d.omAbdoChips || []);
  setValue('om-abdo-free', d.omAbdoFree || '');
  setCheckboxGroup('.om-neuro-chip', d.omNeuroChips || []);
  setValue('om-neuro-free', d.omNeuroFree || '');
  setCheckboxGroup('.om-gang-chip', d.omGangChips || []);
  setValue('om-gang-free', d.omGangFree || '');

  setValue('om-pres-free', d.omPresFree || '');
  setValue('om-inst-free', d.omInstFree || '');
  setValue('om-soc-free', d.omSocFree || '');
  setValue('om-pens-free', d.omPensFree || '');
  setValue('om-aff-free', d.omAffFree || '');

  renderFormCustomizations();
  applyCustomZoneValues(d.customZoneValues || {});
  toggleToxDetails();
  toggleGynecoBlock();

  const anonLabel = getAnonymousPatientLabel(patient);
  const outcomeMeta = getPatientStatusMeta(patient.patientStatus);
  setText('display-patient-name', anonLabel);
  setText(
    'display-patient-info',
    [
      getStageDisplayName(getPatientStageId(patient)),
      patient.age,
      patient.salle,
      patient.lit,
      outcomeMeta.value !== 'hospitalise' ? outcomeMeta.shortLabel : '',
      patient.motif,
    ]
      .filter(Boolean)
      .join(' · ') || 'Observation clinique & suivi'
  );
  const outcomeBadgeEl = $('form-patient-outcome-badge');
  if (outcomeBadgeEl) {
    outcomeBadgeEl.textContent = outcomeMeta.shortLabel;
    outcomeBadgeEl.className = `text-[11px] font-bold px-2.5 py-1 rounded-full ${outcomeMeta.badgeClass}`;
  }
  setText('evo-count', String((patient.evolutions || []).length));
  setText('form-save-status-badge', 'Enregistré');
  renderEvoHistoryList(patient);
  renderVitalSignScoresLive();
  renderObsInlineCalculator();
  hydrateInterrogatoireFromPatient(patient);
}

export function handleFormPatientStatusChange(): void {
  const val = (getValue('field-patient-status') || 'hospitalise') as PatientOutcomeStatus;
  if (val !== 'hospitalise' && !getValue('field-status-date')) {
    setValue('field-status-date', getTodayDateKey(0));
  }
  const meta = getPatientStatusMeta(val);
  const badge = $('form-patient-outcome-badge');
  if (badge) {
    badge.textContent = meta.shortLabel;
    badge.className = `text-[11px] font-bold px-2.5 py-1 rounded-full ${meta.badgeClass}`;
  }
}

function collectPatientFromForm(): PatientRecord {
  const existing = state.patients.find((p) => p.id === state.currentPatientId) || createEmptyPatient();
  const obsText = getValue('field-obs-medicale') || buildObservationFromFormOrPatient(existing);
  const statusVal = (getValue('field-patient-status') || 'hospitalise') as PatientOutcomeStatus;
  const statusDate = statusVal === 'hospitalise' ? '' : getValue('field-status-date') || getTodayDateKey(0);
  const statusNote = statusVal === 'hospitalise' ? '' : getValue('field-status-note');
  const activeSched = getActiveStageSchedule();
  const visMode = (getValue('field-visibility-mode') || 'private') as ShareVisibility;
  const grpId = visMode === 'group' ? getValue('field-shared-group') : '';

  const formattedHyp = formatHypothesesSeriesStrings(collectHypothesesSeriesFromForm(), existing);
  return {
    ...existing,
    authorLabel: existing.authorLabel || getCurrentAuthorLabel(),
    visibility: visMode,
    sharedGroupId: grpId,
    stageId: existing.stageId || getActiveStageId(),
    stageSubPole: existing.stageSubPole !== undefined ? existing.stageSubPole : activeSched.subPole || '',
    stageStartDate: existing.stageStartDate || activeSched.startDate || '',
    stageEndDate: existing.stageEndDate || activeSched.endDate || '',
    patientStatus: statusVal,
    statusDate,
    statusNote,
    anonymousCode: getValue('field-anon-code') || existing.anonymousCode || generateAnonymousCodeFromId(existing.id),
    nom: '',
    prenom: '',
    age: getValue('field-age'),
    sexe: getValue('field-sexe') || 'M',
    etatcivil: getValue('field-etatcivil'),
    profession: getValue('field-profession'),
    nse: getValue('field-nse'),
    scolarite: getValue('field-scolarite'),
    religion: getValue('field-religion'),
    fratrie: getValue('field-fratrie'),
    origine: '',
    nationalite: getValue('field-nationalite') || 'Malagasy',
    salle: getValue('field-salle'),
    lit: getValue('field-lit'),
    motif: getValue('field-motif'),
    biographie: getValue('field-biographie'),
    hdm: getValue('field-hdm'),
    paracliniqueDemande: getValue('field-paraclinique-demande'),
    paracliniqueAttendus: getValue('field-paraclinique-attendus'),
    traitement: getValue('field-traitement'),
    hypotheseDiag: formattedHyp.hypotheseDiag,
    hypothesePour: formattedHyp.hypothesePour,
    hypotheseContre: formattedHyp.hypotheseContre,
    observationMedicale: obsText,
    clinicalDetails: collectClinicalDetailsFromForm(),
    updatedAt: new Date().toISOString(),
  };
}

export function toggleHeaderToolsMenu(forceOpen?: boolean): void {
  const menu = $('header-tools-menu');
  const btn = $('header-tools-btn');
  if (!menu) return;
  const shouldOpen = forceOpen !== undefined ? forceOpen : menu.classList.contains('hidden');
  setHidden('header-tools-menu', !shouldOpen);
  if (btn) {
    btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  }
}

export function switchView(
  view:
    | 'stages'
    | 'calculators'
    | 'bilingual-od'
    | 'library'
    | 'rooms'
    | 'list'
    | 'form'
    | 'friends'
    | 'settings'
    | 'admin'
): void {
  toggleHeaderToolsMenu(false);
  setHidden('view-stages', view !== 'stages');
  setHidden('view-calculators', view !== 'calculators');
  setHidden('view-bilingual-od', view !== 'bilingual-od');
  setHidden('view-library', view !== 'library');
  setHidden('view-rooms', view !== 'rooms');
  setHidden('view-list', view !== 'list');
  setHidden('view-form', view !== 'form');
  setHidden('view-friends', view !== 'friends');
  setHidden('view-settings', view !== 'settings');
  setHidden('view-admin', view !== 'admin');

  const navBtns: Record<'stages' | 'rooms' | 'list' | 'new' | 'friends', string> = {
    stages: 'nav-btn-stages',
    rooms: 'nav-btn-rooms',
    list: 'nav-btn-list',
    new: 'nav-btn-new',
    friends: 'nav-btn-friends',
  };

  Object.entries(navBtns).forEach(([key, id]) => {
    const el = $(id);
    if (!el) return;
    const isActive =
      (key === 'stages' && view === 'stages') ||
      (key === 'rooms' && view === 'rooms') ||
      (key === 'list' && view === 'list') ||
      (key === 'new' && view === 'form') ||
      (key === 'friends' && view === 'friends');
    el.className = isActive
      ? 'py-2 flex flex-col items-center text-medical-600 font-bold text-[10px] sm:text-xs rounded-xl bg-sky-50 relative min-w-0'
      : 'py-2 flex flex-col items-center text-slate-500 font-medium text-[10px] sm:text-xs rounded-xl hover:bg-slate-50 relative min-w-0';
  });

  const toolsBtn = $('header-tools-btn');
  if (toolsBtn) {
    toolsBtn.className =
      view === 'calculators' ||
      view === 'bilingual-od' ||
      view === 'library' ||
      view === 'settings' ||
      view === 'admin'
        ? 'w-10 h-10 rounded-xl bg-white text-medical-800 border border-white flex items-center justify-center font-bold transition touch-btn shadow-xs'
        : 'w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center font-bold transition touch-btn';
  }

  const calcHeaderBtn = $('header-calc-btn');
  if (calcHeaderBtn) {
    calcHeaderBtn.className =
      view === 'calculators'
        ? 'w-full text-left px-3 py-2 bg-sky-50 text-medical-800 font-extrabold text-xs flex items-center justify-between gap-2 transition'
        : 'w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-between gap-2 transition';
  }

  const bilingualHeaderBtn = $('header-bilingual-btn');
  if (bilingualHeaderBtn) {
    bilingualHeaderBtn.className =
      view === 'bilingual-od'
        ? 'w-full text-left px-3 py-2 bg-rose-50 text-rose-800 font-extrabold text-xs flex items-center justify-between gap-2 transition'
        : 'w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-between gap-2 transition';
  }

  const libraryHeaderBtn = $('header-library-btn');
  if (libraryHeaderBtn) {
    libraryHeaderBtn.className =
      view === 'library'
        ? 'w-full text-left px-3 py-2 bg-sky-50 text-medical-800 font-extrabold text-xs flex items-center justify-between gap-2 transition'
        : 'w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-between gap-2 transition';
  }

  const settingsHeaderBtn = $('header-settings-btn');
  if (settingsHeaderBtn) {
    settingsHeaderBtn.className =
      view === 'settings'
        ? 'w-full text-left px-3 py-2 bg-sky-50 text-medical-800 font-extrabold text-xs flex items-center gap-2.5 transition'
        : 'w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center gap-2.5 transition';
  }

  updateHeaderStagePill();
  if (view === 'stages') renderStagesView();
  if (view === 'calculators') {
    setHidden('calc-return-obs-btn', !state.currentPatientId);
    renderFullCalculatorsView();
  }
  if (view === 'bilingual-od') {
    setHidden('bilingual-od-return-obs-btn', !state.currentPatientId);
    renderBilingualInterrogatoire();
  }
  if (view === 'library') {
    renderLibraryView();
  }
  if (view === 'form') {
    syncQuickDraftField();
    refreshObsLibraryStatusBar();
  }
  if (view === 'rooms') renderRoomsView();
  if (view === 'list') renderPatientsList();
  if (view === 'friends') renderFriendsViewContent();
  if (view === 'settings') {
    setHidden('settings-return-patient-btn', !settingsReturnToForm);
    syncSettingsAccountPanel();
    renderSettingsView();
    renderSettingsStageSection();
    renderAdminGeminiSettingsCard();
    if (isCurrentUserApprovedAdmin() && !isOfflineMode()) {
      void fetchAdminGeminiConfigStatus();
    }
  }
  if (view === 'admin') {
    renderAdminView();
    if (isCurrentUserApprovedAdmin() && !isOfflineMode()) {
      void fetchAdminGeminiConfigStatus();
    }
  }
}

export function openLibraryView(): void {
  switchView('library');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function openAdminView(): void {
  if (!isCurrentUserApprovedAdmin()) {
    showToast('Accès réservé à l’administrateur MedObs.');
    return;
  }
  switchView('admin');
}

export function returnFromCalculatorsView(): void {
  if (state.currentPatientId) {
    switchView('form');
    switchFormTab('obs');
    return;
  }
  switchView('stages');
}

export function openBilingualOdView(initialTab: 'texte' | 'vocale' = 'vocale'): void {
  setBilingualActiveTab(initialTab);
  switchView('bilingual-od');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function returnFromBilingualOdView(): void {
  syncQuickDraftField();
  if (state.currentPatientId) {
    switchView('form');
    switchFormTab('obs');
    return;
  }
  switchView('stages');
}

export function syncSettingsAccountPanel(): void {
  const profile = getAccountProfile();
  const isAdmin = isCurrentUserApprovedAdmin();
  const nature = getCurrentAccountNature();
  const natureLabel = formatAccountNatureLabel(nature);
  const roleLabel = isAdmin ? 'Administrateur MedObs' : 'Utilisateur simple';
  const statusLabel = isOfflineMode()
    ? 'Mode Local (Hors-ligne)'
    : isCurrentUserApprovedClinical()
    ? 'Approuvé'
    : isCurrentUserInterpreterPortalAllowed()
    ? 'Interprète approuvé'
    : 'En attente de validation';
  const pseudoText = profile.pseudo || profile.displayName || 'Non défini';
  const matText = profile.matricule ? `${profile.matricule} · ` : '';

  setText('settings-account-role', roleLabel);
  setText('settings-account-nature', natureLabel);
  setText('settings-account-status', statusLabel);
  setText('settings-account-pseudo', `${matText}${pseudoText}`);
  setText('settings-account-origin', getCurrentStudentOrigin() === 'etranger' ? 'Étranger (MG ↔ FR)' : 'Malagasy');
  setText('settings-menu-sub-account', `${roleLabel} · ${natureLabel}`);
  setHidden('settings-account-interpreter-btn', !isCurrentUserInterpreterPortalAllowed());
  setHidden('settings-account-admin-btn', !isAdmin);
}

export function openSettingsView(
  fromForm = false,
  category: SettingsCategory = 'menu'
): void {
  settingsReturnToForm = fromForm;
  setActiveSettingsCategory(category);
  switchView('settings');
}

export function returnFromSettingsView(): void {
  if (settingsReturnToForm && state.currentPatientId) {
    settingsReturnToForm = false;
    switchView('form');
    switchFormTab('obs');
    renderFormCustomizations();
    return;
  }
  settingsReturnToForm = false;
  switchView('rooms');
}

export function switchFormTab(tab: 'obs' | 'evo' | 'presentation' | 'settings'): void {
  if (tab === 'settings') {
    openSettingsView(true, 'om');
    return;
  }
  state.currentTab = tab;
  setHidden('tab-content-obs', tab !== 'obs');
  setHidden('tab-content-evo', tab !== 'evo');
  setHidden('tab-content-presentation', tab !== 'presentation');

  (['obs', 'evo', 'presentation', 'settings'] as const).forEach((t) => {
    const btn = $(`tab-btn-${t}`);
    if (!btn) return;
    btn.className =
      t === tab
        ? 'py-2.5 px-2 rounded-xl bg-white text-medical-700 shadow flex items-center justify-center gap-1.5 transition leading-normal'
        : 'py-2.5 px-2 rounded-xl text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 transition leading-normal';
  });

  if (tab === 'obs') {
    renderFormCustomizations();
    renderVitalSignScoresLive();
    renderObsInlineCalculator();
  }
  if (tab === 'evo') {
    updateEvoDateDisplay();
    const current = state.patients.find((p) => p.id === state.currentPatientId);
    if (current) renderEvoHistoryList(current);
  }
  if (tab === 'presentation') {
    refreshPresentationTab();
  }
}

function updateEvoDateDisplay(): void {
  const todayStr = new Date().toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  setText('evo-date-display', todayStr);
}

export function openPatientEditor(
  patientId: string,
  tab: 'obs' | 'evo' | 'presentation' = 'obs'
): void {
  const patient = state.patients.find((p) => p.id === patientId);
  if (!patient) return;

  state.currentPatientId = patient.id;
  fillFormFromPatient(patient);
  switchView('form');
  switchFormTab(tab);
}

export function startNewPatient(): void {
  const fresh = createEmptyPatient();
  state.currentPatientId = fresh.id;
  fillFormFromPatient(fresh);
  setText('form-save-status-badge', 'Brouillon');
  switchView('form');
  switchFormTab('obs');
}

export async function saveCurrentPatient(silent = false): Promise<PatientRecord> {
  const collected = collectPatientFromForm();
  state.currentPatientId = collected.id;
  await upsertAndSavePatient(collected);

  const anonLabel = getAnonymousPatientLabel(collected);
  const outcomeMeta = getPatientStatusMeta(collected.patientStatus);
  setText('display-patient-name', anonLabel);
  setText(
    'display-patient-info',
    [
      getStageDisplayName(getPatientStageId(collected)),
      collected.age,
      collected.salle,
      collected.lit,
      outcomeMeta.value !== 'hospitalise' ? outcomeMeta.shortLabel : '',
      collected.motif,
    ]
      .filter(Boolean)
      .join(' · ') || 'Observation clinique & suivi'
  );
  const outcomeBadgeEl = $('form-patient-outcome-badge');
  if (outcomeBadgeEl) {
    outcomeBadgeEl.textContent = outcomeMeta.shortLabel;
    outcomeBadgeEl.className = `text-[11px] font-bold px-2.5 py-1 rounded-full ${outcomeMeta.badgeClass}`;
  }
  setText('form-save-status-badge', isOfflineMode() ? 'Enregistré (Local)' : 'Synchronisé');
  if (!silent) {
    showToast('Dossier patient enregistré');
    await maybePromptMandatoryVoicePurge();
  }
  return collected;
}

function renderEvoHistoryList(patient: PatientRecord): void {
  const container = $('evo-history-list');
  if (!container) return;

  const evos = [...(patient.evolutions || [])]
    .map((ev, origIdx) => ({ ev, origIdx }))
    .reverse();

  if (!evos.length) {
    container.innerHTML = `<div class="bg-white p-4 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">Aucune évolution enregistrée pour le moment.</div>`;
    return;
  }

  container.innerHTML = evos
    .map(
      ({ ev, origIdx }) => `
      <div class="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm space-y-1.5 text-xs">
        <div class="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
          <div>
            <span class="font-bold text-slate-900">${escapeHtml(ev.jour || 'Évolution')}</span>
            <span class="ml-2 text-[11px] text-slate-500">${escapeHtml(ev.date || '')}</span>
            ${ev.author ? `<span class="ml-2 text-[10px] text-medical-700 font-semibold">${escapeHtml(ev.author)}</span>` : ''}
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" data-evo-del="${origIdx}" class="evo-hist-del-btn px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px]">
              Supprimer
            </button>
          </div>
        </div>
        ${ev.resume ? `<div class="font-semibold text-medical-700">${escapeHtml(ev.resume)}</div>` : ''}
        <div class="whitespace-pre-line font-mono text-[11px] text-slate-700">${escapeHtml(ev.presentation || '')}</div>
        ${ev.cat ? `<div class="text-[11px] font-semibold text-emerald-800">CAT : ${escapeHtml(ev.cat)}</div>` : ''}
      </div>
    `
    )
    .join('');

  container.querySelectorAll<HTMLButtonElement>('.evo-hist-del-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.evoDel);
      if (!Number.isNaN(idx)) {
        void deleteEvolutionAt(patient.id, idx);
      }
    });
  });
}

export async function addEvolutionEntry(): Promise<void> {
  const patient = await saveCurrentPatient(true);
  if (!getValue('evo-presentation-text')) {
    generateEvolutionText();
  }

  const jour = getValue('evo-jour-tag') || `J${(patient.evolutions || []).length + 1}`;
  const resume = getValue('evo-resume-text');
  const presentation = getValue('evo-presentation-text');
  const cat = getValue('evo-cat-text');

  if (!presentation && !resume && !cat) {
    showToast("Remplissez ou générez l'évolution avant d'enregistrer");
    return;
  }

  const now = new Date();
  const dateKey = getTodayDateKey(0);
  const entry: EvolutionEntry = {
    id: 'evo_' + Date.now(),
    date: `${now.toLocaleDateString('fr-FR')} ${now.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`,
    dateISO: now.toISOString(),
    dateKey,
    jour,
    resume,
    presentation,
    cat,
    author: getCurrentAuthorLabel(),
    authorId: getActiveUserId(),
    validee: true,
  };

  const updated: PatientRecord = {
    ...patient,
    evolutions: [...(patient.evolutions || []), entry],
    updatedAt: now.toISOString(),
  };

  // Marque aussi le lit comme validé aujourd'hui si le patient est assigné
  if (updated.salle && updated.lit) {
    state.rooms = state.rooms.map((r) => {
      if (r.name.toLowerCase() !== updated.salle.trim().toLowerCase()) return r;
      return {
        ...r,
        beds: r.beds.map((b) =>
          b.name.toLowerCase() === updated.lit.trim().toLowerCase()
            ? { ...b, validatedDate: dateKey }
            : b
        ),
      };
    });
    saveLocalRooms();
  }

  await upsertAndSavePatient(updated);
  setText('evo-count', String(updated.evolutions.length));
  renderEvoHistoryList(updated);

  // Réinitialiser les champs de saisie évolution du jour
  [
    'evo-jour-tag',
    'evo-resume-text',
    'evo-pres-free',
    'evo-inst-free',
    'evo-pens-free',
    'evo-aff-free',
    'evo-phy-free',
    'evo-cat-text',
    'evo-presentation-text',
  ].forEach((id) => setValue(id, ''));
  document
    .querySelectorAll<HTMLInputElement>(
      '.evo-pres-chip, .evo-inst-chip, .evo-pens-chip, .evo-aff-chip, .evo-phy-chip'
    )
    .forEach((cb) => {
      cb.checked = false;
    });
  toggleAutoPsyEvo(null);
  toggleAutoPhyEvo(null);

  showToast('Évolution enregistrée et validée pour la tournée');
}

export function copyEvolutionForAI(): void {
  if (!getValue('evo-presentation-text')) {
    generateEvolutionText();
  }
  const txt = getValue('evo-presentation-text');
  if (!txt) {
    showToast("Aucune évolution à copier pour l'IA");
    return;
  }
  navigator.clipboard?.writeText?.(txt);
  showToast("Évolution copiée pour l'IA");
}

export function extendEvolutionHistory(days = 7): void {
  state.evolutionDaysOffset += days;
  refreshPresentationTab();
}

export function jumpToTodayEvolution(): void {
  state.selectedEvoDateKey = getTodayDateKey(0);
  refreshPresentationTab();
}

export function refreshPresentationTab(): void {
  const patient = state.patients.find((p) => p.id === state.currentPatientId) || collectPatientFromForm();
  const anonLabel = getAnonymousPatientLabel(patient);
  const outcomeMeta = getPatientStatusMeta(patient.patientStatus);

  setText('pres-patient-title', anonLabel);
  setText(
    'pres-patient-meta',
    [
      getStageDisplayName(getPatientStageId(patient)),
      patient.age,
      patient.sexe,
      patient.salle,
      patient.lit,
      outcomeMeta.value !== 'hospitalise'
        ? `${outcomeMeta.label}${patient.statusDate ? ` (${patient.statusDate})` : ''}`
        : '',
      patient.motif,
    ]
      .filter(Boolean)
      .join(' · ') || 'Dossier clinique'
  );

  const presVis = getEffectivePatientVisibility(patient);
  const presGrp = presVis === 'group' ? patient.sharedGroupId || '' : '';
  refreshSharedGroupSelect();
  syncObservationVisibilityUI(presVis, presGrp);
  const presVisMeta = getVisibilityMeta(presVis, resolveGroupName(presGrp));
  const safeAuthor = getSafeAuthorBadge(patient.ownerId, patient.authorLabel);
  setText(
    'pres-author-badge',
    presVis === 'private' ? 'Privé' : `${presVisMeta.shortLabel} · Par ${safeAuthor}`
  );

  const liveObs = getValue('field-obs-medicale');
  const obsOutput = liveObs || patient.observationMedicale || patient.obs_medicale || buildObservationFromFormOrPatient(patient);
  setText('pres-obs-output', obsOutput);

  const datesBar = $('evo-dates-bar');
  const cardsStream = $('evo-cards-stream');
  const evoOutput = $('pres-evo-output');
  const evos = patient.evolutions || [];

  if (datesBar) {
    const days: string[] = [];
    for (let i = state.evolutionDaysOffset; i >= 0; i--) {
      days.push(getTodayDateKey(-i));
    }

    datesBar.innerHTML = days
      .map((dateKey) => {
        const hasEvo = evos.some((e) => isEvolutionValidatedOnDate(e, dateKey));
        const isSelected = state.selectedEvoDateKey === dateKey;
        const label = dateKey === getTodayDateKey(0) ? "Aujourd'hui" : formatDateFr(dateKey);
        return `
          <button type="button" data-pres-date="${escapeHtml(dateKey)}"
            class="pres-date-btn shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              isSelected
                ? 'bg-sky-600 text-white border-sky-600'
                : hasEvo
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }">
            ${escapeHtml(label)} ${hasEvo ? '✓' : ''}
          </button>
        `;
      })
      .join('');

    datesBar.querySelectorAll<HTMLButtonElement>('.pres-date-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedEvoDateKey = btn.dataset.presDate || getTodayDateKey(0);
        refreshPresentationTab();
      });
    });
  }

  const matchingEvos = evos.filter((e) => isEvolutionValidatedOnDate(e, state.selectedEvoDateKey));
  const displayEvos = matchingEvos.length > 0 ? matchingEvos : [...evos].reverse();

  if (cardsStream) {
    cardsStream.innerHTML = displayEvos.length
      ? displayEvos
          .map(
            (ev, idx) => `
          <button type="button" data-card-idx="${idx}"
            class="pres-evo-card-btn shrink-0 w-64 text-left p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white transition space-y-1">
            <div class="flex items-center justify-between text-[11px] font-bold text-slate-800">
              <span>${escapeHtml(ev.jour || 'Évolution')}</span>
              <span class="text-slate-400">${escapeHtml(ev.date || '')}</span>
            </div>
            <div class="text-xs font-semibold text-medical-700 truncate">${escapeHtml(ev.resume || 'Sans résumé')}</div>
            <div class="text-[11px] text-slate-600 line-clamp-2">${escapeHtml(ev.presentation || '')}</div>
          </button>
        `
          )
          .join('')
      : `<div class="text-xs text-slate-400 italic py-2">Aucune évolution enregistrée pour ce patient.</div>`;

    cardsStream.querySelectorAll<HTMLButtonElement>('.pres-evo-card-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cardIdx);
        const ev = displayEvos[idx];
        if (ev && evoOutput) {
          evoOutput.textContent = [
            `${ev.jour || 'Évolution'} (${ev.date || ''})`,
            ev.resume ? `Résumé : ${ev.resume}` : '',
            ev.presentation || '',
            ev.cat ? `CAT : ${ev.cat}` : '',
          ]
            .filter(Boolean)
            .join('\n\n');
        }
      });
    });
  }

  if (evoOutput) {
    const selected = displayEvos[0];
    if (selected) {
      evoOutput.textContent = [
        `${selected.jour || 'Évolution'} (${selected.date || ''})`,
        selected.resume ? `Résumé : ${selected.resume}` : '',
        selected.presentation || '',
        selected.cat ? `CAT : ${selected.cat}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    } else {
      evoOutput.textContent = 'Aucune évolution enregistrée.';
    }
  }
}

export function copyElementText(id: string): void {
  const txt = $(id)?.textContent || '';
  if (!txt) {
    showToast('Rien à copier');
    return;
  }
  navigator.clipboard?.writeText?.(txt);
  showToast('Texte copié dans le presse-papiers');
}

export function copyPresentationFull(): void {
  const obs = $('pres-obs-output')?.textContent || '';
  const evo = $('pres-evo-output')?.textContent || '';
  const combined = [obs, evo ? `\n=== ÉVOLUTION ===\n${evo}` : ''].filter(Boolean).join('\n');
  navigator.clipboard?.writeText?.(combined);
  showToast('Présentation complète copiée');
}

export function setPatientStatusFilter(filter: 'all' | PatientOutcomeStatus): void {
  state.patientStatusFilter = filter;
  (['all', 'hospitalise', 'exeat', 'decharge', 'fuite'] as const).forEach((key) => {
    const btn = $(`pat-flt-${key}`);
    if (!btn) return;
    btn.className =
      filter === key
        ? 'px-2.5 py-1 rounded-lg bg-white text-slate-900 font-bold shadow-sm'
        : 'px-2.5 py-1 rounded-lg text-slate-600 font-semibold hover:text-slate-900';
  });
  renderPatientsList();
}

export function setPatientStageScope(scope: 'stage' | 'all'): void {
  state.patientStageScope = scope;
  if (scope === 'stage') {
    state.patientHistoryStageId = '';
  }
  const btnStage = $('pat-scope-stage');
  const btnAll = $('pat-scope-all');
  if (btnStage) {
    btnStage.className =
      scope === 'stage'
        ? 'px-2.5 py-1 rounded-lg bg-medical-600 text-white font-bold shadow-sm'
        : 'px-2.5 py-1 rounded-lg text-slate-600 font-semibold';
  }
  if (btnAll) {
    btnAll.className =
      scope === 'all'
        ? 'px-2.5 py-1 rounded-lg bg-medical-600 text-white font-bold shadow-sm'
        : 'px-2.5 py-1 rounded-lg text-slate-600 font-semibold';
  }
  renderPatientsList();
}

export function setPatientHistoryStageFilter(stageId: StageId | ''): void {
  state.patientHistoryStageId = stageId;
  if (stageId) {
    state.patientStageScope = 'all';
    const btnStage = $('pat-scope-stage');
    const btnAll = $('pat-scope-all');
    if (btnStage) btnStage.className = 'px-2.5 py-1 rounded-lg text-slate-600 font-semibold';
    if (btnAll) btnAll.className = 'px-2.5 py-1 rounded-lg bg-medical-600 text-white font-bold shadow-sm';
  }
  renderPatientsList();
}

export function openPatientsForStagePeriod(stageId: StageId): void {
  state.patientStageScope = 'all';
  state.patientHistoryStageId = stageId;
  const btnStage = $('pat-scope-stage');
  const btnAll = $('pat-scope-all');
  if (btnStage) btnStage.className = 'px-2.5 py-1 rounded-lg text-slate-600 font-semibold';
  if (btnAll) btnAll.className = 'px-2.5 py-1 rounded-lg bg-medical-600 text-white font-bold shadow-sm';
  switchView('list');
}

export function renderPatientsList(): void {
  const container = $('patients-container');
  if (!container) return;

  const activeStageId = getActiveStageId();
  setText(
    'patients-stage-label',
    state.patientStageScope === 'all'
      ? state.patientHistoryStageId
        ? `Historique · ${getStageDisplayName(state.patientHistoryStageId)}`
        : 'Historique tous stages'
      : getActiveStageFullName()
  );

  // Barre de filtre par stage/période en mode historique
  const histBar = $('patients-history-stage-bar');
  if (histBar) {
    histBar.classList.toggle('hidden', state.patientStageScope !== 'all');
    if (state.patientStageScope === 'all') {
      const countsByStage = new Map<StageId, number>();
      state.patients.forEach((p) => {
        const sid = getPatientStageId(p);
        countsByStage.set(sid, (countsByStage.get(sid) || 0) + 1);
      });
      const stageBtns = STAGE_CATALOG.filter((s) => (countsByStage.get(s.id) || 0) > 0)
        .map((s) => {
          const isAct = state.patientHistoryStageId === s.id;
          return `<button type="button" data-hist-flt="${escapeHtml(s.id)}"
            class="pat-hist-flt-btn px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
              isAct
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }">${escapeHtml(s.shortName)} (${countsByStage.get(s.id) || 0})</button>`;
        })
        .join('');

      histBar.innerHTML = `
        <span class="text-[11px] font-bold text-indigo-800 mr-1"><i class="fa-solid fa-clock-rotate-left mr-1"></i>Historique par stage :</span>
        <button type="button" data-hist-flt=""
          class="pat-hist-flt-btn px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
            state.patientHistoryStageId === ''
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }">Tous (${state.patients.length})</button>
        ${stageBtns}
      `;

      histBar.querySelectorAll<HTMLButtonElement>('.pat-hist-flt-btn').forEach((btn) => {
        btn.onclick = () => {
          setPatientHistoryStageFilter((btn.dataset.histFlt || '') as StageId | '');
        };
      });
    }
  }

  const queryText = getValue('search-patient').toLowerCase();
  const filtered = state.patients.filter((p) => {
    const pStage = getPatientStageId(p);
    if (state.patientStageScope === 'stage') {
      if (pStage !== activeStageId) return false;
    } else if (state.patientHistoryStageId && pStage !== state.patientHistoryStageId) {
      return false;
    }
    const statusVal: PatientOutcomeStatus = p.patientStatus || 'hospitalise';
    if (state.patientStatusFilter !== 'all' && statusVal !== state.patientStatusFilter) {
      return false;
    }
    if (!queryText) return true;
    const outcomeMeta = getPatientStatusMeta(statusVal);
    const stageName = getStageDisplayName(pStage, p.stageSubPole);
    const anonLabel = getAnonymousPatientLabel(p);
    const hay = `${p.anonymousCode || ''} ${anonLabel} ${p.motif || ''} ${p.age || ''} ${p.salle || ''} ${p.lit || ''} ${outcomeMeta.label} ${p.statusNote || ''} ${stageName}`.toLowerCase();
    return hay.includes(queryText);
  });

  setText('patient-count', String(filtered.length));

  if (!filtered.length) {
    container.innerHTML = `<div class="bg-white p-6 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">Aucun dossier patient correspondant aux filtres sélectionnés.</div>`;
    return;
  }

  const groups = getMergedGroupsList();
  const activeUid = getActiveUserId();

  container.innerHTML = filtered
    .map((p) => {
      const fullName = getAnonymousPatientLabel(p);
      const isPendingDelete = state.pendingDeletePatientId === p.id;
      const outcomeMeta = getPatientStatusMeta(p.patientStatus);
      const patStage = getPatientStageId(p);
      const patVis = getEffectivePatientVisibility(p);
      const patGrpId = patVis === 'group' ? p.sharedGroupId || '' : '';
      const patVisMeta = getVisibilityMeta(patVis, resolveGroupName(patGrpId));
      const isOwner = !p.ownerId || p.ownerId === activeUid;
      const safeAuthor = getSafeAuthorBadge(p.ownerId, p.authorLabel);
      const periodTag =
        p.stageStartDate || p.stageEndDate
          ? ` · ${formatShortFrDate(p.stageStartDate)}→${formatShortFrDate(p.stageEndDate)}`
          : '';
      const groupSelectOptions =
        groups.length > 0
          ? `<option value="">-- Groupe --</option>` +
            groups
              .map(
                (g) =>
                  `<option value="${escapeHtml(g.id)}" ${patGrpId === g.id ? 'selected' : ''}>${escapeHtml(g.name)}</option>`
              )
              .join('')
          : `<option value="">Aucun groupe</option>`;

      return `
        <div class="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-bold text-sm text-slate-900">${escapeHtml(fullName)}</span>
              <span class="text-[10px] px-2 py-0.5 rounded-full font-bold ${outcomeMeta.badgeClass}">
                ${escapeHtml(outcomeMeta.shortLabel)}${p.statusDate && outcomeMeta.value !== 'hospitalise' ? ` · ${escapeHtml(p.statusDate)}` : ''}
              </span>
              <span class="text-[10px] px-2 py-0.5 rounded-full font-bold ${patVisMeta.badgeClass}">
                <i class="fa-solid ${patVisMeta.icon} mr-1"></i>${escapeHtml(patVisMeta.shortLabel)}
              </span>
              ${
                !isOwner
                  ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">Par ${escapeHtml(safeAuthor)}</span>`
                  : ''
              }
              ${
                state.patientStageScope === 'all'
                  ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">${escapeHtml(getStageDisplayName(patStage, p.stageSubPole) + periodTag)}</span>`
                  : ''
              }
              ${p.age ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">${escapeHtml(p.age)}</span>` : ''}
              ${
                p.salle || p.lit
                  ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-semibold">${escapeHtml([p.salle, p.lit].filter(Boolean).join(' · '))}</span>`
                  : ''
              }
              <span class="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">${(p.evolutions || []).length} évol.</span>
            </div>
            <div class="text-xs text-slate-500 truncate">
              ${escapeHtml(p.motif || 'Motif non précisé')}${p.statusNote && outcomeMeta.value !== 'hospitalise' ? ` · ${escapeHtml(p.statusNote)}` : ''}
            </div>
            <div class="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
              <label class="text-slate-500 font-semibold">Statut obs. :</label>
              <select data-pat-vis="${escapeHtml(p.id)}" ${!isOwner ? 'disabled title="Seul l’auteur peut modifier le statut"' : ''} class="pat-vis-select px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-800 text-[11px] disabled:opacity-60">
                <option value="private" ${patVis === 'private' ? 'selected' : ''}>Privé (moi uniquement)</option>
                <option value="group" ${patVis === 'group' ? 'selected' : ''}>Groupe sélectionné</option>
                <option value="public" ${patVis === 'public' ? 'selected' : ''}>Public (tous)</option>
              </select>
              <select data-pat-grp="${escapeHtml(p.id)}" ${!isOwner ? 'disabled' : ''} class="pat-grp-select px-2 py-1 rounded-lg border border-indigo-200 bg-indigo-50/50 font-semibold text-indigo-900 text-[11px] ${patVis === 'group' ? '' : 'hidden'}">
                ${groupSelectOptions}
              </select>
            </div>
          </div>

          <div class="flex items-center gap-1.5 text-xs shrink-0">
            <button type="button" data-pat-open="${escapeHtml(p.id)}" class="pat-open-btn px-3 py-1.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-bold touch-btn">
              Ouvrir
            </button>
            <button type="button" data-pat-evo="${escapeHtml(p.id)}" class="pat-evo-btn px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl font-bold touch-btn">
              Évol.
            </button>
            <button type="button" data-pat-mgr="${escapeHtml(p.id)}" class="pat-mgr-btn px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold touch-btn">
              Gérer
            </button>
            ${
              isOwner
                ? `<button type="button" data-pat-del="${escapeHtml(p.id)}" class="pat-del-btn px-2.5 py-1.5 rounded-xl font-bold touch-btn ${
                    isPendingDelete ? 'bg-rose-600 text-white' : 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                  }">
                    ${isPendingDelete ? 'Confirmer' : 'Suppr.'}
                  </button>`
                : ''
            }
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll<HTMLSelectElement>('.pat-vis-select').forEach((sel) => {
    sel.addEventListener('change', () => {
      const pid = sel.dataset.patVis || '';
      const newVis = (sel.value || 'private') as ShareVisibility;
      if (!pid) return;
      const existing = state.patients.find((item) => item.id === pid);
      let grpId = existing?.sharedGroupId || '';
      if (newVis === 'group' && !grpId && groups.length > 0) {
        grpId = groups[0].id;
      }
      void updatePatientVisibilityById(pid, newVis, grpId);
    });
  });

  container.querySelectorAll<HTMLSelectElement>('.pat-grp-select').forEach((sel) => {
    sel.addEventListener('change', () => {
      const pid = sel.dataset.patGrp || '';
      if (!pid) return;
      void updatePatientVisibilityById(pid, 'group', sel.value);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.pat-open-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.patOpen) openPatientEditor(btn.dataset.patOpen, 'obs');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.pat-evo-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.patEvo) openPatientEditor(btn.dataset.patEvo, 'evo');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.pat-mgr-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.patMgr) openRecordsManager(btn.dataset.patMgr);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.pat-del-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.patDel;
      if (!pid) return;
      if (state.pendingDeletePatientId !== pid) {
        state.pendingDeletePatientId = pid;
        if (deleteConfirmTimer) clearTimeout(deleteConfirmTimer);
        deleteConfirmTimer = setTimeout(() => {
          state.pendingDeletePatientId = null;
          renderPatientsList();
        }, 3500);
        renderPatientsList();
        showToast('Cliquez à nouveau sur Confirmer pour supprimer ce dossier');
        return;
      }
      state.pendingDeletePatientId = null;
      void deletePatientById(pid);
    });
  });
}

async function deletePatientById(patientId: string): Promise<void> {
  const target = state.patients.find((p) => p.id === patientId);
  const uid = getActiveUserId();
  if (target?.ownerId && uid !== 'local_user' && target.ownerId !== uid) {
    showToast("Seul l'auteur peut supprimer ce dossier");
    return;
  }
  state.patients = state.patients.filter((p) => p.id !== patientId);
  if (state.currentPatientId === patientId) state.currentPatientId = null;
  if (state.managerPatientId === patientId) closeRecordsManager();
  saveLocalPatients();
  renderAll();

  if (!isOfflineMode() && db) {
    try {
      await deleteDoc(doc(db, 'patients_medobs', patientId));
    } catch (err) {
      console.warn('Suppression Firestore impossible :', err);
    }
  }
  showToast('Dossier supprimé');
}

export async function saveManagerPatientOutcome(releaseBed = false): Promise<void> {
  if (!state.managerPatientId) return;
  const patient = state.patients.find((p) => p.id === state.managerPatientId);
  if (!patient) return;

  const statusVal = (getValue('mgr-patient-status') || 'hospitalise') as PatientOutcomeStatus;
  let statusDate = getValue('mgr-status-date');
  if (statusVal !== 'hospitalise' && !statusDate) {
    statusDate = getTodayDateKey(0);
    setValue('mgr-status-date', statusDate);
  }
  const statusNote = getValue('mgr-status-note');

  const updated: PatientRecord = {
    ...patient,
    patientStatus: statusVal,
    statusDate: statusVal === 'hospitalise' ? '' : statusDate,
    statusNote: statusVal === 'hospitalise' ? '' : statusNote,
    salle: releaseBed ? '' : patient.salle,
    lit: releaseBed ? '' : patient.lit,
  };

  await upsertAndSavePatient(updated);
  if (state.currentPatientId === updated.id) {
    fillFormFromPatient(updated);
  }
  openRecordsManager(updated.id);
  const meta = getPatientStatusMeta(statusVal);
  showToast(
    releaseBed
      ? `Statut "${meta.shortLabel}" enregistré et lit libéré`
      : `Statut patient mis à jour : ${meta.shortLabel}`
  );
}

export function applyQuickManagerStatus(statusVal: PatientOutcomeStatus): void {
  setValue('mgr-patient-status', statusVal);
  if (statusVal !== 'hospitalise' && !getValue('mgr-status-date')) {
    setValue('mgr-status-date', getTodayDateKey(0));
  }
  void saveManagerPatientOutcome(false);
}

export function openRecordsManager(patientId: string): void {
  const patient = state.patients.find((p) => p.id === patientId);
  if (!patient) return;

  state.managerPatientId = patient.id;
  state.editingEvoIndex = null;
  setHidden('records-manager-panel', false);
  setHidden('mgr-evo-edit-box', true);

  const anonLabel = getAnonymousPatientLabel(patient);
  const outcomeMeta = getPatientStatusMeta(patient.patientStatus);
  setText('mgr-patient-title', `Gestion — ${anonLabel}`);
  setText(
    'mgr-patient-meta',
    [outcomeMeta.label, patient.age, patient.salle, patient.lit, patient.motif].filter(Boolean).join(' · ')
  );

  setValue('mgr-patient-status', outcomeMeta.value);
  setValue('mgr-status-date', patient.statusDate || (outcomeMeta.value !== 'hospitalise' ? getTodayDateKey(0) : ''));
  setValue('mgr-status-note', patient.statusNote || '');

  const releaseBtn = $('mgr-release-bed-btn');
  if (releaseBtn) {
    releaseBtn.classList.toggle('hidden', !(patient.salle || patient.lit));
  }

  const editObsBtn = $('mgr-edit-obs-btn');
  if (editObsBtn) editObsBtn.onclick = () => openPatientEditor(patient.id, 'obs');

  const syncBtn = $('mgr-sync-btn');
  if (syncBtn) {
    syncBtn.onclick = async () => {
      await syncPatientToCloud(patient);
      showToast('Dossier synchronisé');
    };
  }

  const listEl = $('mgr-evolutions-list');
  if (!listEl) return;
  const evos = patient.evolutions || [];
  listEl.innerHTML = evos.length
    ? evos
        .map(
          (ev, idx) => `
        <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200">
          <div class="min-w-0 flex-1">
            <div class="font-bold text-slate-800 truncate">${escapeHtml(ev.jour || 'Évolution')} — ${escapeHtml(ev.date || '')}</div>
            <div class="text-[11px] text-slate-500 truncate">${escapeHtml(ev.resume || ev.presentation || '')}</div>
          </div>
          <div class="flex gap-1.5 shrink-0">
            <button type="button" data-mgr-edit="${idx}" class="mgr-edit-evo-btn px-2 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg font-bold text-[11px]">Modifier</button>
            <button type="button" data-mgr-del="${idx}" class="mgr-del-evo-btn px-2 py-1 bg-rose-100 hover:bg-rose-200 text-rose-800 rounded-lg font-bold text-[11px]">Suppr.</button>
          </div>
        </div>
      `
        )
        .join('')
    : `<div class="text-slate-400 italic py-2">Aucune évolution enregistrée.</div>`;

  listEl.querySelectorAll<HTMLButtonElement>('.mgr-edit-evo-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.mgrEdit);
      if (!Number.isNaN(idx)) startEditEvolution(patient.id, idx);
    });
  });

  listEl.querySelectorAll<HTMLButtonElement>('.mgr-del-evo-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.mgrDel);
      if (!Number.isNaN(idx)) void deleteEvolutionAt(patient.id, idx);
    });
  });
}

export function closeRecordsManager(): void {
  state.managerPatientId = null;
  state.editingEvoIndex = null;
  setHidden('records-manager-panel', true);
  setHidden('mgr-evo-edit-box', true);
}

function startEditEvolution(patientId: string, evoIndex: number): void {
  const patient = state.patients.find((p) => p.id === patientId);
  const ev = patient?.evolutions?.[evoIndex];
  if (!patient || !ev) return;

  state.managerPatientId = patientId;
  state.editingEvoIndex = evoIndex;
  setValue('mgr-edit-evo-jour', ev.jour || '');
  setValue('mgr-edit-evo-resume', ev.resume || '');
  setValue('mgr-edit-evo-pres', ev.presentation || '');
  setValue('mgr-edit-evo-cat', ev.cat || '');
  setHidden('mgr-evo-edit-box', false);
}

export function cancelEditEvolution(): void {
  state.editingEvoIndex = null;
  setHidden('mgr-evo-edit-box', true);
}

export async function saveEditedEvolution(): Promise<void> {
  if (!state.managerPatientId || state.editingEvoIndex === null) return;
  const patient = state.patients.find((p) => p.id === state.managerPatientId);
  if (!patient) return;

  const evos = [...(patient.evolutions || [])];
  const target = evos[state.editingEvoIndex];
  if (!target) return;

  evos[state.editingEvoIndex] = {
    ...target,
    jour: getValue('mgr-edit-evo-jour'),
    resume: getValue('mgr-edit-evo-resume'),
    presentation: getValue('mgr-edit-evo-pres'),
    cat: getValue('mgr-edit-evo-cat'),
  };

  const updated: PatientRecord = { ...patient, evolutions: evos };
  await upsertAndSavePatient(updated);
  state.editingEvoIndex = null;
  setHidden('mgr-evo-edit-box', true);
  openRecordsManager(updated.id);
  showToast('Évolution mise à jour');
}

async function deleteEvolutionAt(patientId: string, evoIndex: number): Promise<void> {
  const patient = state.patients.find((p) => p.id === patientId);
  if (!patient) return;

  const evos = [...(patient.evolutions || [])];
  evos.splice(evoIndex, 1);
  const updated: PatientRecord = { ...patient, evolutions: evos };
  await upsertAndSavePatient(updated);

  if (state.currentPatientId === patientId) {
    setText('evo-count', String(updated.evolutions.length));
    renderEvoHistoryList(updated);
  }
  if (state.managerPatientId === patientId) {
    openRecordsManager(patientId);
  }
  showToast('Évolution supprimée');
}

function getTemplatesStorageKey(): string {
  return `medobs_user_templates_${getActiveUserId()}`;
}

function saveLocalUserTemplates(): void {
  try {
    localStorage.setItem(getTemplatesStorageKey(), JSON.stringify(state.userTemplates));
  } catch (err) {
    console.warn('Sauvegarde locale templates impossible :', err);
  }
}

export async function syncUserTemplatesFromCloud(): Promise<void> {
  const uid = getActiveUserId();
  const local = safeJsonParse<UserTemplate[]>(localStorage.getItem(getTemplatesStorageKey()), []);

  if (local.length > 0) {
    state.userTemplates = local;
  } else {
    state.userTemplates = DEFAULT_TEMPLATES.map((tpl, idx) => ({
      id: `tpl_default_${idx}_${uid}`,
      ownerUid: uid,
      authorLabel: getCurrentAuthorLabel(),
      name: tpl.name,
      category: tpl.category,
      visibility: 'private',
      sharedGroupId: '',
      sharedGroupName: '',
      memberIds: [],
      content: tpl.content,
      updatedAt: new Date().toISOString(),
    }));
    saveLocalUserTemplates();
  }

  if (!isOfflineMode() && db && uid !== 'local_user') {
    try {
      const [ownRes, pubRes, grpRes] = await Promise.allSettled([
        getDocs(query(collection(db, 'user_templates'), where('ownerUid', '==', uid))),
        getDocs(query(collection(db, 'user_templates'), where('visibility', '==', 'public'))),
        getDocs(query(collection(db, 'user_templates'), where('memberIds', 'array-contains', uid))),
      ]);

      const mergedMap = new Map<string, UserTemplate>();
      [ownRes, grpRes, pubRes].forEach((res) => {
        if (res.status !== 'fulfilled') return;
        res.value.docs.forEach((d) => {
          mergedMap.set(d.id, {
            id: d.id,
            ...(d.data() as Omit<UserTemplate, 'id'>),
          });
        });
      });

      if (mergedMap.size > 0) {
        // Conserver aussi les modèles par défaut s'ils ne sont pas encore dans le cloud
        const hasOwnCloud = ownRes.status === 'fulfilled' && !ownRes.value.empty;
        if (!hasOwnCloud) {
          state.userTemplates.forEach((lt) => {
            if (!mergedMap.has(lt.id)) mergedMap.set(lt.id, lt);
          });
        }
        state.userTemplates = Array.from(mergedMap.values()).sort((a, b) =>
          (b.updatedAt || '').localeCompare(a.updatedAt || '')
        );
        saveLocalUserTemplates();
      }
    } catch (err) {
      console.warn('Chargement templates Firestore impossible :', err);
    }
  }

  renderUserTemplatesUI();
}

export function handleTemplateVisibilityInputChange(): void {
  const vis = (getValue('tpl-visibility-input') || 'private') as ShareVisibility;
  const grpEl = $input('tpl-group-input') as HTMLSelectElement | null;
  if (!grpEl) return;
  grpEl.classList.toggle('hidden', vis !== 'group');
  if (vis === 'group' && !grpEl.value) {
    const groups = getMergedGroupsList();
    if (groups.length > 0) grpEl.value = groups[0].id;
  } else if (vis !== 'group') {
    grpEl.value = '';
  }
}

export function syncActiveTemplateVisibilityBar(): void {
  const tplId = getValue('user-template-select');
  const visSel = $input('active-tpl-visibility-select') as HTMLSelectElement | null;
  const grpSel = $input('active-tpl-group-select') as HTMLSelectElement | null;
  const badgeEl = $('active-tpl-author-badge');
  const uid = getActiveUserId();

  if (!visSel || !grpSel) return;

  const tpl = state.userTemplates.find((t) => t.id === tplId);
  if (!tpl) {
    visSel.value = 'private';
    visSel.disabled = true;
    grpSel.value = '';
    grpSel.classList.add('hidden');
    grpSel.disabled = true;
    if (badgeEl) {
      badgeEl.textContent = 'Sélectionnez un modèle';
      badgeEl.classList.remove('hidden');
    }
    return;
  }

  const vis = getEffectiveTemplateVisibility(tpl);
  const grpId = vis === 'group' ? tpl.sharedGroupId || '' : '';
  const isOwner = !tpl.ownerUid || tpl.ownerUid === uid || tpl.ownerUid === 'local_user';
  visSel.value = vis;
  visSel.disabled = !isOwner;
  grpSel.classList.toggle('hidden', vis !== 'group');
  grpSel.disabled = !isOwner;
  if (vis === 'group' && grpId) {
    grpSel.value = grpId;
  } else {
    grpSel.value = '';
  }
  if (badgeEl) {
    const meta = getVisibilityMeta(vis, tpl.sharedGroupName || resolveGroupName(grpId));
    const safeAuthor = getSafeAuthorBadge(tpl.ownerUid, tpl.authorLabel);
    badgeEl.textContent = isOwner
      ? `Statut : ${meta.shortLabel}`
      : `${meta.shortLabel} · Par ${safeAuthor}`;
    badgeEl.classList.remove('hidden');
  }
}

export async function handleActiveTemplateVisibilityChange(): Promise<void> {
  const tplId = getValue('user-template-select');
  if (!tplId) {
    showToast('Sélectionnez d’abord un modèle');
    return;
  }
  const vis = (getValue('active-tpl-visibility-select') || 'private') as ShareVisibility;
  let grpId = getValue('active-tpl-group-select');
  if (vis === 'group' && !grpId) {
    const groups = getMergedGroupsList();
    if (groups.length > 0) {
      grpId = groups[0].id;
      setValue('active-tpl-group-select', grpId);
    } else {
      showToast('Créez un groupe dans Messenger pour partager à un groupe');
    }
  }
  await updateTemplateVisibilityById(tplId, vis, grpId);
}

async function updateTemplateVisibilityById(
  tplId: string,
  visibility: ShareVisibility,
  sharedGroupId = ''
): Promise<void> {
  const tpl = state.userTemplates.find((t) => t.id === tplId);
  if (!tpl) return;

  const uid = getActiveUserId();
  if (tpl.ownerUid && tpl.ownerUid !== uid && tpl.ownerUid !== 'local_user' && uid !== 'local_user') {
    showToast("Seul l'auteur du modèle peut changer son statut");
    renderUserTemplatesUI();
    return;
  }

  const effectiveGroupId = visibility === 'group' ? sharedGroupId : '';
  const effectiveGroupName = effectiveGroupId ? resolveGroupName(effectiveGroupId) : '';
  const memberIds =
    visibility === 'group' && effectiveGroupId
      ? resolveGroupMemberIds(effectiveGroupId).filter((id) => id !== uid)
      : [];

  const updated: UserTemplate = {
    ...tpl,
    ownerUid: uid !== 'local_user' ? uid : tpl.ownerUid || uid,
    authorLabel: getCurrentAuthorLabel(),
    visibility,
    sharedGroupId: effectiveGroupId,
    sharedGroupName: effectiveGroupName,
    memberIds,
    updatedAt: new Date().toISOString(),
  };

  state.userTemplates = state.userTemplates.map((t) => (t.id === updated.id ? updated : t));
  saveLocalUserTemplates();
  renderUserTemplatesUI();

  if (!isOfflineMode() && db && uid !== 'local_user') {
    try {
      await setDoc(doc(db, 'user_templates', updated.id), updated, { merge: true });
    } catch (err) {
      console.warn('Mise à jour visibilité template impossible :', err);
    }
  }

  const meta = getVisibilityMeta(visibility, effectiveGroupName);
  showToast(`Modèle défini en : ${meta.shortLabel}`);
}

export async function duplicateUserTemplate(tplId: string): Promise<void> {
  const src = state.userTemplates.find((t) => t.id === tplId);
  if (!src) return;
  const uid = getActiveUserId();
  const copy: UserTemplate = {
    id: `tpl_${Date.now()}`,
    ownerUid: uid,
    authorLabel: getCurrentAuthorLabel(),
    name: `${src.name} (Copie)`,
    category: src.category,
    visibility: 'private',
    sharedGroupId: '',
    sharedGroupName: '',
    memberIds: [],
    content: src.content,
    updatedAt: new Date().toISOString(),
  };
  state.userTemplates.unshift(copy);
  saveLocalUserTemplates();
  renderUserTemplatesUI();
  if (!isOfflineMode() && db && uid !== 'local_user') {
    try {
      await setDoc(doc(db, 'user_templates', copy.id), copy, { merge: true });
    } catch {
      // non-blocking
    }
  }
  showToast('Modèle dupliqué dans vos modèles privés');
}

function renderUserTemplatesUI(): void {
  refreshSharedGroupSelect();
  const select = $input('user-template-select') as HTMLSelectElement | null;
  if (select) {
    const cur = select.value;
    select.innerHTML =
      `<option value="">-- Insérer un modèle de mon compte --</option>` +
      state.userTemplates
        .map((t) => {
          const vis = getEffectiveTemplateVisibility(t);
          const visTag = vis === 'public' ? 'Public' : vis === 'group' ? 'Groupe' : 'Privé';
          return `<option value="${escapeHtml(t.id)}">[${escapeHtml(t.category.toUpperCase())} · ${visTag}] ${escapeHtml(t.name)}</option>`;
        })
        .join('');
    if (cur && state.userTemplates.some((t) => t.id === cur)) {
      select.value = cur;
    }
  }
  syncActiveTemplateVisibilityBar();

  setText('user-templates-count', `${state.userTemplates.length} modèle(s)`);
  const listEl = $('user-templates-list');
  if (!listEl) return;

  const uid = getActiveUserId();
  const groups = getMergedGroupsList();

  listEl.innerHTML = state.userTemplates.length
    ? state.userTemplates
        .map((t) => {
          const vis = getEffectiveTemplateVisibility(t);
          const grpId = vis === 'group' ? t.sharedGroupId || '' : '';
          const visMeta = getVisibilityMeta(vis, t.sharedGroupName || resolveGroupName(grpId));
          const isOwner = !t.ownerUid || t.ownerUid === uid || t.ownerUid === 'local_user';
          const safeAuthor = getSafeAuthorBadge(t.ownerUid, t.authorLabel);
          const grpOptions =
            groups.length > 0
              ? `<option value="">-- Groupe --</option>` +
                groups
                  .map(
                    (g) =>
                      `<option value="${escapeHtml(g.id)}" ${grpId === g.id ? 'selected' : ''}>${escapeHtml(g.name)}</option>`
                  )
                  .join('')
              : `<option value="">Aucun groupe</option>`;

          return `
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 leading-normal space-y-2">
          <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-bold text-slate-800 break-words leading-snug">${escapeHtml(t.name)}</span>
                <span class="text-[10px] px-2 py-0.5 rounded-full font-bold ${visMeta.badgeClass}">
                  <i class="fa-solid ${visMeta.icon} mr-1"></i>${escapeHtml(visMeta.shortLabel)}
                </span>
              </div>
              <div class="text-[10px] text-slate-500 uppercase mt-0.5">
                ${escapeHtml(t.category)}${!isOwner ? ` · Par ${escapeHtml(safeAuthor)}` : ''}
              </div>
            </div>
            <div class="flex gap-1.5 shrink-0">
              ${
                isOwner
                  ? `<button type="button" data-tpl-edit="${escapeHtml(t.id)}" class="tpl-edit-btn px-2.5 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-800 rounded-lg font-bold text-[11px]">Éditer</button>
                     <button type="button" data-tpl-del="${escapeHtml(t.id)}" class="tpl-del-btn px-2.5 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-800 rounded-lg font-bold text-[11px]">Suppr.</button>`
                  : `<button type="button" data-tpl-dup="${escapeHtml(t.id)}" class="tpl-dup-btn px-2.5 py-1.5 bg-indigo-100 hover:bg-indigo-200 text-indigo-800 rounded-lg font-bold text-[11px]">Dupliquer</button>`
              }
            </div>
          </div>
          ${
            isOwner
              ? `<div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
                   <select data-tpl-vis="${escapeHtml(t.id)}" class="tpl-vis-select px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-[11px]">
                     <option value="private" ${vis === 'private' ? 'selected' : ''}>Privé (moi uniquement)</option>
                     <option value="group" ${vis === 'group' ? 'selected' : ''}>Groupe sélectionné</option>
                     <option value="public" ${vis === 'public' ? 'selected' : ''}>Public (tous)</option>
                   </select>
                   <select data-tpl-grp="${escapeHtml(t.id)}" class="tpl-grp-select px-2 py-1 rounded-lg border border-indigo-200 bg-indigo-50/40 font-semibold text-[11px] ${vis === 'group' ? '' : 'hidden'}">
                     ${grpOptions}
                   </select>
                 </div>`
              : ''
          }
        </div>
      `;
        })
        .join('')
    : `<div class="text-slate-400 italic text-[11px]">Aucun modèle enregistré.</div>`;

  listEl.querySelectorAll<HTMLButtonElement>('.tpl-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.tplEdit) editUserTemplate(btn.dataset.tplEdit);
    });
  });

  listEl.querySelectorAll<HTMLButtonElement>('.tpl-del-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.tplDel) void deleteUserTemplate(btn.dataset.tplDel);
    });
  });

  listEl.querySelectorAll<HTMLButtonElement>('.tpl-dup-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.tplDup) void duplicateUserTemplate(btn.dataset.tplDup);
    });
  });

  listEl.querySelectorAll<HTMLSelectElement>('.tpl-vis-select').forEach((sel) => {
    sel.addEventListener('change', () => {
      const id = sel.dataset.tplVis || '';
      const newVis = (sel.value || 'private') as ShareVisibility;
      if (!id) return;
      const existing = state.userTemplates.find((item) => item.id === id);
      let grpId = existing?.sharedGroupId || '';
      if (newVis === 'group' && !grpId && groups.length > 0) {
        grpId = groups[0].id;
      }
      void updateTemplateVisibilityById(id, newVis, grpId);
    });
  });

  listEl.querySelectorAll<HTMLSelectElement>('.tpl-grp-select').forEach((sel) => {
    sel.addEventListener('change', () => {
      const id = sel.dataset.tplGrp || '';
      if (!id) return;
      void updateTemplateVisibilityById(id, 'group', sel.value);
    });
  });
}

function editUserTemplate(tplId: string): void {
  const tpl = state.userTemplates.find((t) => t.id === tplId);
  if (!tpl) return;
  const vis = getEffectiveTemplateVisibility(tpl);
  setValue('tpl-edit-id', tpl.id);
  setValue('tpl-name-input', tpl.name);
  setValue('tpl-category-input', tpl.category);
  setValue('tpl-visibility-input', vis);
  setValue('tpl-group-input', vis === 'group' ? tpl.sharedGroupId || '' : '');
  handleTemplateVisibilityInputChange();
  setValue('tpl-content-input', tpl.content);
}

export async function saveUserTemplateFromUI(): Promise<void> {
  const name = getValue('tpl-name-input');
  const category = getValue('tpl-category-input') || 'obs';
  const content = getValue('tpl-content-input');
  const editId = getValue('tpl-edit-id');
  const visibility = (getValue('tpl-visibility-input') || 'private') as ShareVisibility;
  const sharedGroupId = visibility === 'group' ? getValue('tpl-group-input') : '';
  const sharedGroupName = sharedGroupId ? resolveGroupName(sharedGroupId) : '';

  if (!name || !content) {
    showToast('Renseignez un nom et un contenu pour le modèle');
    return;
  }

  const uid = getActiveUserId();
  const memberIds =
    visibility === 'group' && sharedGroupId
      ? resolveGroupMemberIds(sharedGroupId).filter((id) => id !== uid)
      : [];

  const tpl: UserTemplate = {
    id: editId || `tpl_${Date.now()}`,
    ownerUid: uid,
    authorLabel: getCurrentAuthorLabel(),
    name,
    category,
    visibility,
    sharedGroupId,
    sharedGroupName,
    memberIds,
    content,
    updatedAt: new Date().toISOString(),
  };

  const idx = state.userTemplates.findIndex((t) => t.id === tpl.id);
  if (idx >= 0) {
    state.userTemplates[idx] = tpl;
  } else {
    state.userTemplates.unshift(tpl);
  }

  saveLocalUserTemplates();
  renderUserTemplatesUI();

  if (!isOfflineMode() && db && uid !== 'local_user') {
    try {
      await setDoc(doc(db, 'user_templates', tpl.id), tpl, { merge: true });
    } catch (err) {
      console.warn('Sauvegarde template Firestore impossible :', err);
    }
  }

  setValue('tpl-edit-id', '');
  setValue('tpl-name-input', '');
  setValue('tpl-visibility-input', 'private');
  setValue('tpl-group-input', '');
  handleTemplateVisibilityInputChange();
  setValue('tpl-content-input', '');
  showToast('Modèle enregistré');
}

export function loadCurrentFormAsNewTemplate(): void {
  const content = getValue('field-obs-medicale') || buildObservationFromFormOrPatient();
  setValue('tpl-edit-id', '');
  setValue('tpl-name-input', `Modèle ${getValue('field-motif') || 'Clinique'}`);
  setValue('tpl-category-input', 'obs');
  const curVis = (getValue('field-visibility-mode') || 'private') as ShareVisibility;
  const curGrp = curVis === 'group' ? getValue('field-shared-group') : '';
  setValue('tpl-visibility-input', curVis);
  setValue('tpl-group-input', curGrp);
  handleTemplateVisibilityInputChange();
  setValue('tpl-content-input', content);
  showToast('Observation actuelle copiée dans l’éditeur de modèle');
}

async function deleteUserTemplate(tplId: string): Promise<void> {
  const target = state.userTemplates.find((t) => t.id === tplId);
  const uid = getActiveUserId();
  if (target?.ownerUid && target.ownerUid !== uid && target.ownerUid !== 'local_user' && uid !== 'local_user') {
    showToast("Seul l'auteur peut supprimer ce modèle");
    return;
  }
  state.userTemplates = state.userTemplates.filter((t) => t.id !== tplId);
  saveLocalUserTemplates();
  renderUserTemplatesUI();

  if (!isOfflineMode() && db && uid !== 'local_user') {
    try {
      await deleteDoc(doc(db, 'user_templates', tplId));
    } catch {
      // ignore
    }
  }
  showToast('Modèle supprimé');
}

export async function resetAccountTemplates(): Promise<void> {
  const uid = getActiveUserId();
  state.userTemplates = DEFAULT_TEMPLATES.map((tpl, idx) => ({
    id: `tpl_default_${idx}_${uid}`,
    ownerUid: uid,
    authorLabel: getCurrentAuthorLabel(),
    name: tpl.name,
    category: tpl.category,
    visibility: 'private',
    sharedGroupId: '',
    sharedGroupName: '',
    memberIds: [],
    content: tpl.content,
    updatedAt: new Date().toISOString(),
  }));
  saveLocalUserTemplates();
  renderUserTemplatesUI();
  setValue('tpl-edit-id', '');
  setValue('tpl-name-input', '');
  setValue('tpl-visibility-input', 'private');
  setValue('tpl-group-input', '');
  handleTemplateVisibilityInputChange();
  setValue('tpl-content-input', '');
  showToast('Modèles réinitialisés');
}

export function applySelectedUserTemplate(targetTextareaId = 'field-obs-medicale'): void {
  const tplId = getValue('user-template-select');
  if (!tplId) {
    showToast('Sélectionnez un modèle dans la liste');
    return;
  }
  const tpl = state.userTemplates.find((t) => t.id === tplId);
  if (!tpl) return;

  const anonCode = getValue('field-anon-code') || 'Patient anonyme';
  const filled = tpl.content
    .replace(/\{\{CODE\}\}/gi, anonCode)
    .replace(/\{\{NOM\}\}/gi, anonCode)
    .replace(/\{\{PRENOM\}\}/gi, '')
    .replace(/\{\{AGE\}\}/gi, getValue('field-age') || 'Champ vide')
    .replace(/\{\{MOTIF\}\}/gi, getValue('field-motif') || 'Champ vide')
    .replace(/\{\{SALLE\}\}/gi, getValue('field-salle') || 'Champ vide')
    .replace(/\{\{LIT\}\}/gi, getValue('field-lit') || 'Champ vide');

  const targetId =
    tpl.category === 'evo'
      ? 'evo-presentation-text'
      : tpl.category === 'cat'
      ? 'field-traitement'
      : targetTextareaId;

  const el = $input(targetId);
  if (el) {
    el.value = el.value.trim() ? `${el.value.trim()}\n\n${filled}` : filled;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  showToast(`Modèle "${tpl.name}" inséré`);
}

function applyTheme(dark: boolean): void {
  document.documentElement.classList.toggle('dark', dark);
  localStorage.setItem(STORAGE_KEYS.theme, dark ? 'dark' : 'light');

  const icon = $('header-theme-icon');
  if (icon) {
    icon.className = dark
      ? 'fa-solid fa-sun text-amber-400 w-4 text-center'
      : 'fa-solid fa-moon text-amber-600 w-4 text-center';
  }
  setText('header-theme-label', dark ? 'Passer en thème clair' : 'Thème Obsidian & Or');
  setText('settings-menu-sub-app', dark ? 'Thème Obsidian & Or · Sauvegarde' : 'Thème clair · Sauvegarde');
  setText('settings-theme-status-label', dark ? 'Actif : Obsidian & Or (Sombre)' : 'Actif : Clair');
}

export function toggleThemeMode(): void {
  const isDark = document.documentElement.classList.contains('dark');
  applyTheme(!isDark);
}

export function renderAll(): void {
  renderPatientsList();
  renderRoomsView();
  renderStagesView();
  renderSettingsStageSection();
  if (state.currentTab === 'presentation') {
    refreshPresentationTab();
  }
}

let externalKeyEditorOpen = false;

function syncAIKeyBarUI(): void {
  const isGemini = isServerSideGeminiSelected();
  setHidden('openrouter-api-key-wrap', isGemini && !externalKeyEditorOpen);
  setHidden('gemini-free-badge', !isGemini);

  const hasSavedKey = Boolean((getValue('openrouter-api-key') || '').trim());
  const dot = $('external-key-status-dot');
  if (dot) {
    dot.className = hasSavedKey
      ? 'w-2 h-2 rounded-full bg-emerald-400 shrink-0'
      : 'w-2 h-2 rounded-full bg-amber-300/80 shrink-0';
  }
  const toggleBtn = $('toggle-external-key-editor-btn');
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-expanded', !isGemini || externalKeyEditorOpen ? 'true' : 'false');
  }
}

export function initMedObsApp(): void {
  if (appInitialized) return;
  appInitialized = true;

  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || localStorage.getItem('medobs_theme');
  applyTheme(savedTheme === 'dark');

  const savedKey = localStorage.getItem(STORAGE_KEYS.apiKey);
  if (savedKey) setValue('openrouter-api-key', savedKey);
  const savedModel = localStorage.getItem(STORAGE_KEYS.apiModel);
  const modelEl = $input('openrouter-model') as HTMLSelectElement | null;
  if (savedModel && modelEl && Array.from(modelEl.options).some((o) => o.value === savedModel)) {
    modelEl.value = savedModel;
  } else if (modelEl) {
    modelEl.value = 'google|gemini-4-hydrogen';
  }
  syncAIKeyBarUI();

  $input('openrouter-api-key')?.addEventListener('input', (e) => {
    localStorage.setItem(STORAGE_KEYS.apiKey, (e.target as HTMLInputElement).value);
    syncAIKeyBarUI();
  });
  $input('openrouter-model')?.addEventListener('change', (e) => {
    localStorage.setItem(STORAGE_KEYS.apiModel, (e.target as HTMLSelectElement).value);
    syncAIKeyBarUI();
    renderSettingsView();
  });

  $('toggle-external-key-editor-btn')?.addEventListener('click', () => {
    externalKeyEditorOpen = !externalKeyEditorOpen;
    syncAIKeyBarUI();
  });

  $('toggle-external-key-vis-btn')?.addEventListener('click', () => {
    const inp = $input('openrouter-api-key');
    const icon = $('toggle-external-key-vis-icon');
    if (!(inp instanceof HTMLInputElement)) return;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    if (icon) {
      icon.className = show ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
    }
  });

  $('save-external-key-btn')?.addEventListener('click', () => {
    const val = (getValue('openrouter-api-key') || '').trim();
    if (val) {
      localStorage.setItem(STORAGE_KEYS.apiKey, val);
      showToast('Clé API externe enregistrée');
    } else {
      localStorage.removeItem(STORAGE_KEYS.apiKey);
      showToast('Clé API externe vide');
    }
    syncAIKeyBarUI();
  });

  $('clear-external-key-btn')?.addEventListener('click', () => {
    setValue('openrouter-api-key', '');
    localStorage.removeItem(STORAGE_KEYS.apiKey);
    syncAIKeyBarUI();
    showToast('Clé API externe effacée');
  });

  $('gemini-ranges-toggle-btn')?.addEventListener('click', () => {
    const drawer = $('gemini-ranges-drawer');
    if (!drawer) return;
    setHidden('gemini-ranges-drawer', !drawer.classList.contains('hidden'));
  });

  document.addEventListener('click', (e) => {
    const wrap = $('header-tools-wrap');
    const menu = $('header-tools-menu');
    if (wrap && menu && !menu.classList.contains('hidden') && !wrap.contains(e.target as Node)) {
      toggleHeaderToolsMenu(false);
    }
  });

  [
    'om-vital-ta',
    'om-vital-fc',
    'om-vital-fr',
    'om-vital-temp',
    'om-vital-spo2',
    'om-vital-poids',
    'om-vital-imc',
    'om-vital-ips',
    'field-age',
    'field-sexe',
  ].forEach((vid) => {
    const el = $input(vid);
    if (!el) return;
    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
      renderVitalSignScoresLive();
    });
  });

  setObservationAuthTokenProvider(getFirebaseIdToken);

  initBilingualInterrogatoireModule({
    onSaveRequested: () => {
      void saveCurrentPatient(false);
    },
    getDb: () => db,
    getActiveUid: getActiveUserId,
    isOffline: isOfflineMode,
    getStudentOrigin: getCurrentStudentOrigin,
    getAccountNature: getCurrentAccountNature,
    getPseudo: getCurrentUserPseudoOnly,
    canOpenInterpreterPortal: isCurrentUserInterpreterPortalAllowed,
    isAdmin: isCurrentUserApprovedAdmin,
    isAiEnabled: isCurrentUserAiEnabled,
    getIdToken: getFirebaseIdToken,
    getInterpreters: getDirectoryInterpreters,
    isInterpreterOnline: (u) => isUserCurrentlyOnline(u.isOnline, u.lastSeenMs),
  });

  initCalculatorsModule({
    onOpenFullCalculatorsView: () => switchView('calculators'),
    onReturnToObservation: () => {
      if (state.currentPatientId) {
        switchView('form');
        switchFormTab('obs');
      } else {
        switchView('stages');
      }
    },
    hasActivePatientForm: () => Boolean(state.currentPatientId),
  });
  void openCalculatorInFullView;

  state.patients = loadLocalPatients();
  state.rooms = loadLocalRooms();
  state.selectedRoomId = state.rooms[0]?.id || null;
  state.selectedBedId = state.rooms[0]?.beds?.[0]?.id || null;
  updateEvoDateDisplay();

  initStagesModule({
    getActiveUid: getActiveUserId,
    getAccountProfile,
    saveStageProfile: saveStageProfileToLocalAndCloud,
    getDirectoryUsers: getDirectoryUsersSnapshot,
    getPatients: () => state.patients,
    isFriendUser,
    getPersonalizedStageIds,
    onStageChanged: () => {
      void syncObservationSettingsFromCloud();
      renderAll();
    },
    onEnterServiceRooms: () => switchView('rooms'),
    onOpenStagePatients: () => switchView('list'),
    onOpenHistoryStagePatients: (stageId) => openPatientsForStagePeriod(stageId),
    onOpenStageSettings: () => openSettingsView(false),
    onOpenStagesHome: () => switchView('stages'),
    onAddFriend: async (user) => {
      await addFriendUser(user);
      renderStagesView();
    },
    onChatWithColleague: async (user) => {
      await startDirectMessageWithMember({
        uid: user.uid,
        name: formatPseudoMatriculeLabel(user.pseudo, user.matricule, 'Collègue'),
        matricule: user.matricule || '',
        email: user.email || user.backupEmail || '',
      });
    },
  });

  initRoomsModule({
    getRooms: () => state.rooms,
    setRooms: (rooms) => {
      state.rooms = normalizeRoomsCatalog(rooms);
    },
    getPatients: getPatientsForActiveStage,
    getRoomFilter: () => state.roomFilter,
    setRoomFilterState: (filter) => {
      state.roomFilter = filter;
    },
    getSelectedRoomId: () => state.selectedRoomId,
    getSelectedBedId: () => state.selectedBedId,
    setSelectedRoomBed: (roomId, bedId) => {
      state.selectedRoomId = roomId;
      state.selectedBedId = bedId;
    },
    getCurrentPatientId: () => state.currentPatientId,
    setCurrentPatientId: (patientId) => {
      state.currentPatientId = patientId;
    },
    createEmptyPatient,
    upsertAndSavePatient,
    saveRoomsOnly: saveLocalRooms,
    openPatientEditor,
    fillFormFromPatient,
    switchFormTab,
    renderAll,
  });

  initMessenger({
    db,
    getUser: () => {
      if (!isCurrentUserApprovedClinical()) return null;
      const profile = getAccountProfile();
      const uid = getActiveUserId();
      if (isOfflineMode() || uid === 'local_user') {
        return isOfflineMode()
          ? {
              uid: 'local-user',
              pseudo: profile.pseudo || '',
              displayName: profile.pseudo || 'Mode Local',
              matricule: profile.matricule || '',
              email: profile.backupEmail || '',
            }
          : null;
      }
      return {
        uid,
        pseudo: profile.pseudo || '',
        displayName: profile.pseudo || '',
        matricule: profile.matricule || '',
        email: profile.backupEmail || '',
      };
    },
    isOffline: isOfflineMode,
    showToast,
    onGroupsChanged: (groups) => {
      refreshSharedGroupSelect(
        groups.map((g) => ({
          id: g.id,
          name: g.name,
          memberUids: g.memberUids,
          members: g.memberUids,
        }))
      );
      renderUserTemplatesUI();
    },
    onOpenFriends: () => {
      openFriendsView();
    },
    isUserOnline: (uid) => isDirectoryUserOnline(uid),
    getDirectoryUsers: getKnownDirectoryUsers,
    getDirectoryDiagnostic,
    refreshDirectory: refreshFirebaseDirectory,
    onConversationsSynced: (convs) => syncPeersFromConversations(convs),
  });

  initFriendsModule({
    db,
    getActiveUid: getActiveUserId,
    isOffline: () => isOfflineMode() || !isCurrentUserApprovedClinical(),
    onOpenFriendsView: () => switchView('friends'),
    onDirectoryUpdated: () => {
      renderStagesView();
      refreshMessengerDirectoryUI();
      renderPatientsList();
      refreshLiveInterpretersBanner();
    },
  });

  initSettingsModule({
    db,
    getActiveUid: getActiveUserId,
    getUserLabel: getCurrentAuthorLabel,
    isOffline: () => isOfflineMode() || !isCurrentUserApprovedClinical(),
    getActiveStageId,
    getActiveStageName: getActiveStageFullName,
    onPersonalizedStagesChanged: () => {
      renderStagesView();
    },
  });

  initAdminModule({
    db,
    getCurrentUid: getActiveUserId,
    isCurrentAdmin: isCurrentUserApprovedAdmin,
    isOffline: isOfflineMode,
    getIdToken: getFirebaseIdToken,
  });

  initLibraryModule({
    db,
    getActiveUid: getActiveUserId,
    getUserPseudo: getCurrentUserPseudoOnly,
    isOffline: isOfflineMode,
    isAdmin: isCurrentUserApprovedAdmin,
    isApproved: () => isCurrentUserApprovedClinical() || isCurrentUserInterpreterPortalAllowed() || isCurrentUserApprovedAdmin(),
    onReturnHome: () => switchView('stages'),
    onReturnToObservation: () => {
      if (state.currentPatientId) {
        switchView('form');
        switchFormTab('obs');
      } else {
        switchView('stages');
      }
    },
    hasActiveObservation: () => Boolean(state.currentPatientId),
    onLibraryChanged: () => {
      refreshObsLibraryStatusBar();
      renderBilingualInterrogatoire();
    },
  });

  initFirebaseAuth({
    onPatientsMerged: (merged) => {
      state.patients = merged;
      saveLocalPatients();
      syncRoomsCatalogWithPatients();
      renderAll();
    },
    onGroupsUpdated: (groups) => {
      state.groups = groups;
      refreshSharedGroupSelect(groups);
      renderUserTemplatesUI();
    },
    onProfileSynced: () => {
      renderFriendsViewContent();
      refreshMessengerDirectoryUI();
      renderUserTemplatesUI();
      syncSettingsAccountPanel();
      renderBilingualInterrogatoire();
    },
    onAccessGateChanged: () => {
      bindAdminSession();
      bindLibrarySession();
      renderAdminGeminiSettingsCard();
      syncSettingsAccountPanel();
      if (isCurrentUserApprovedClinical()) {
        bindBilingualInterpreterTasksSession();
      }
      renderBilingualInterrogatoire();
    },
    onAuthReady: (user) => {
      if (!isCurrentUserApprovedClinical()) {
        bindMessengerUserSession();
        bindFriendsSession();
        bindAdminSession();
        bindLibrarySession();
        syncSettingsAccountPanel();
        return;
      }
      bindStagesUserSession();
      bindMessengerUserSession();
      bindFriendsSession();
      bindBilingualInterpreterTasksSession();
      bindAdminSession();
      bindLibrarySession();
      syncSettingsAccountPanel();
      void syncUserTemplatesFromCloud();
      void syncObservationSettingsFromCloud();
      if (user) {
        void syncUserProfile(user);
      }
      refreshSharedGroupSelect();
      renderAll();
    },
    onSwitchView: (view) => {
      switchView(view);
    },
    getExportSnapshot: () => ({
      patients: state.patients,
      groups: state.groups,
      roomsCatalog: state.rooms,
    }),
  });

  if (isCurrentUserApprovedClinical()) {
    void syncUserTemplatesFromCloud();
    void syncObservationSettingsFromCloud();
  }
  bindLibrarySession();
  syncSettingsAccountPanel();
  refreshSharedGroupSelect();
  renderAll();
}
