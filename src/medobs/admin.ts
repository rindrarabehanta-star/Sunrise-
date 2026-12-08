import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AccountNature,
  AccountStatus,
  InterpretationTask,
  RequestedAccessRole,
  StudentOrigin,
  UserRole,
} from './types';
import { $, escapeHtml, parseApiJsonResponse, setHidden, showToast } from './utils';

export interface AdminUserRecord {
  uid: string;
  email: string;
  backupEmail: string;
  matricule: string;
  pseudo: string;
  displayName: string;
  nom: string;
  role: UserRole;
  accountNature: AccountNature;
  status: AccountStatus;
  aiEnabled: boolean;
  studentOrigin?: StudentOrigin;
  requestedRole?: RequestedAccessRole;
  requestedNature?: AccountNature;
  createdAt: string;
  updatedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

interface AdminGeminiConfigState {
  loading: boolean;
  saving: boolean;
  loaded: boolean;
  configured: boolean;
  maskedKey: string;
  defaultModel: string;
  updatedAt: string;
  source: 'firestore' | 'env' | 'none';
  firebaseAdminReady: boolean;
  errorMsg: string;
  feedbackMsg: string;
}

interface AdminModuleState {
  db: Firestore | null;
  getCurrentUid: () => string;
  isCurrentAdmin: () => boolean;
  isOffline: () => boolean;
  getIdToken: () => Promise<string>;
  users: AdminUserRecord[];
  tasks: InterpretationTask[];
  activeTab: 'pending' | 'all' | 'tasks';
  unsubUsers: Unsubscribe | null;
  unsubTasks: Unsubscribe | null;
  initialLoadDone: boolean;
  knownPendingUids: Set<string>;
  errorMsg: string;
  geminiConfig: AdminGeminiConfigState;
}

const GEMINI_MODEL_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen — Gratuit recommandé (gemini-4-hydrogen)' },
  { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (gemini-3.8-flash)' },
  { value: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (gemini-3.6-flash)' },
  { value: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview (gemini-3-flash-preview)' },
  { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (gemini-3.5-flash-lite)' },
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (gemini-2.5-flash)' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (gemini-2.5-pro)' },
  { value: 'gemini-4-carbon', label: 'Gemini 4 Carbon — Clé payante (gemini-4-carbon)' },
  { value: 'gemini-4-neon', label: 'Gemini 4 Neon — Clé payante (gemini-4-neon)' },
  { value: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro (gemini-3.1-pro-preview)' },
];

const adminState: AdminModuleState = {
  db: null,
  getCurrentUid: () => '',
  isCurrentAdmin: () => false,
  isOffline: () => true,
  getIdToken: async () => '',
  users: [],
  tasks: [],
  activeTab: 'pending',
  unsubUsers: null,
  unsubTasks: null,
  initialLoadDone: false,
  knownPendingUids: new Set(),
  errorMsg: '',
  geminiConfig: {
    loading: false,
    saving: false,
    loaded: false,
    configured: false,
    maskedKey: '',
    defaultModel: 'gemini-4-hydrogen',
    updatedAt: '',
    source: 'none',
    firebaseAdminReady: false,
    errorMsg: '',
    feedbackMsg: '',
  },
};

function normalizeUserRecord(docId: string, raw: Record<string, unknown>): AdminUserRecord {
  const roleRaw = String(raw.role || 'praticien').trim();
  const role: UserRole =
    roleRaw === 'admin' || roleRaw === 'interprete' ? roleRaw : 'praticien';
  const natureRaw = String(raw.accountNature || '').trim();
  const accountNature: AccountNature =
    natureRaw === 'etudiant' || natureRaw === 'interprete' || natureRaw === 'les_deux'
      ? natureRaw
      : role === 'interprete'
      ? 'interprete'
      : role === 'admin'
      ? 'les_deux'
      : 'etudiant';
  const statusRaw = String(raw.status || 'approved').trim();
  const status: AccountStatus =
    statusRaw === 'pending' || statusRaw === 'rejected' ? statusRaw : 'approved';

  const rawOrigin = String(raw.studentOrigin || '');
  const studentOrigin: StudentOrigin | undefined =
    rawOrigin === 'etranger' ? 'etranger' : rawOrigin === 'malagasy' ? 'malagasy' : undefined;
  const rawReqRole = String(raw.requestedRole || '');
  const requestedRole: RequestedAccessRole | undefined =
    rawReqRole === 'interprete' ? 'interprete' : rawReqRole === 'praticien' ? 'praticien' : undefined;
  const rawReqNature = String(raw.requestedNature || '');
  const requestedNature: AccountNature | undefined =
    rawReqNature === 'etudiant' || rawReqNature === 'interprete' || rawReqNature === 'les_deux'
      ? rawReqNature
      : requestedRole === 'interprete'
      ? 'interprete'
      : undefined;
  const aiEnabled = role === 'admin' && status === 'approved' ? true : Boolean(raw.aiEnabled);

  return {
    uid: String(raw.uid || docId),
    email: String(raw.email || ''),
    backupEmail: String(raw.backupEmail || ''),
    matricule: String(raw.matricule || ''),
    pseudo: String(raw.pseudo || ''),
    displayName: String(raw.displayName || ''),
    nom: String(raw.nom || raw.pseudo || raw.displayName || raw.matricule || 'Utilisateur'),
    role,
    accountNature,
    status,
    aiEnabled,
    studentOrigin,
    requestedRole,
    requestedNature,
    createdAt: String(raw.createdAt || raw.updatedAt || ''),
    updatedAt: String(raw.updatedAt || ''),
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : '',
    reviewedAt: typeof raw.reviewedAt === 'string' ? raw.reviewedAt : '',
  };
}

function detachAdminListeners(): void {
  if (adminState.unsubUsers) {
    adminState.unsubUsers();
    adminState.unsubUsers = null;
  }
  if (adminState.unsubTasks) {
    adminState.unsubTasks();
    adminState.unsubTasks = null;
  }
  adminState.initialLoadDone = false;
  adminState.knownPendingUids.clear();
  adminState.users = [];
  adminState.tasks = [];
  adminState.errorMsg = '';
  adminState.geminiConfig = {
    loading: false,
    saving: false,
    loaded: false,
    configured: false,
    maskedKey: '',
    defaultModel: 'gemini-4-hydrogen',
    updatedAt: '',
    source: 'none',
    firebaseAdminReady: false,
    errorMsg: '',
    feedbackMsg: '',
  };
}

function notifyNewPendingRequest(user: AdminUserRecord): void {
  const label = user.nom || user.matricule || user.email || user.uid;
  showToast(`Nouvelle demande d'accès en attente : ${label}`);
  if (
    typeof Notification !== 'undefined' &&
    Notification.permission === 'granted'
  ) {
    try {
      new Notification('MedObs · Nouvelle demande d’accès', {
        body: `${label} (${user.email || user.matricule || 'nouveau compte'}) attend votre validation.`,
        tag: `medobs-pending-${user.uid}`,
      });
    } catch {
      // Non-blocking in iframe/restricted environments
    }
  }
}

export function updateAdminBadges(): void {
  const isAdmin = adminState.isCurrentAdmin() && !adminState.isOffline();
  const pendingCount = isAdmin
    ? adminState.users.filter((u) => u.status === 'pending').length
    : 0;

  setHidden('header-admin-btn', !isAdmin);
  const menuBadge = $('header-admin-badge');
  if (menuBadge) {
    menuBadge.textContent = String(pendingCount);
    menuBadge.classList.toggle('hidden', !isAdmin || pendingCount === 0);
  }

  const topPill = $('header-admin-alert-pill');
  if (topPill) {
    topPill.textContent = `${pendingCount} demande${pendingCount > 1 ? 's' : ''}`;
    topPill.classList.toggle('hidden', !isAdmin || pendingCount === 0);
  }
}

export function initAdminModule(opts: {
  db: Firestore | null;
  getCurrentUid: () => string;
  isCurrentAdmin: () => boolean;
  isOffline: () => boolean;
  getIdToken: () => Promise<string>;
}): void {
  adminState.db = opts.db;
  adminState.getCurrentUid = opts.getCurrentUid;
  adminState.isCurrentAdmin = opts.isCurrentAdmin;
  adminState.isOffline = opts.isOffline;
  adminState.getIdToken = opts.getIdToken;
  bindAdminSession();
}

export function bindAdminSession(): void {
  detachAdminListeners();
  updateAdminBadges();

  if (!adminState.db || adminState.isOffline() || !adminState.isCurrentAdmin()) {
    renderAdminGeminiSettingsCard();
    renderAdminView();
    return;
  }

  void fetchAdminGeminiConfigStatus();

  const qUsers = query(collection(adminState.db, 'users'), limit(150));
  adminState.unsubUsers = onSnapshot(
    qUsers,
    (snap) => {
      const nextUsers = snap.docs
        .map((d) => normalizeUserRecord(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      const pendingNow = nextUsers.filter((u) => u.status === 'pending');
      if (adminState.initialLoadDone) {
        pendingNow.forEach((u) => {
          if (!adminState.knownPendingUids.has(u.uid)) {
            notifyNewPendingRequest(u);
          }
        });
      }
      adminState.knownPendingUids = new Set(pendingNow.map((u) => u.uid));
      adminState.initialLoadDone = true;
      adminState.users = nextUsers;
      adminState.errorMsg = '';
      updateAdminBadges();
      renderAdminView();
    },
    (err) => {
      adminState.errorMsg =
        err instanceof Error ? err.message : 'Erreur lecture demandes administrateur';
      renderAdminView();
    }
  );

  const qTasks = query(collection(adminState.db, 'interpretation_tasks'), limit(100));
  adminState.unsubTasks = onSnapshot(
    qTasks,
    (snap) => {
      adminState.tasks = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<InterpretationTask, 'id'>),
        }))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      renderAdminView();
    },
    () => {
      // Non-blocking
    }
  );
}

export function setAdminActiveTab(tab: 'pending' | 'all' | 'tasks'): void {
  adminState.activeTab = tab;
  renderAdminView();
}

export async function requestAdminBrowserNotifications(): Promise<void> {
  if (typeof Notification === 'undefined') {
    showToast('Notifications navigateur non supportées sur cet appareil.');
    return;
  }
  try {
    const res = await Notification.requestPermission();
    if (res === 'granted') {
      showToast('Alertes navigateur activées pour les nouvelles demandes.');
    } else {
      showToast('Permission de notification refusée.');
    }
    renderAdminView();
  } catch {
    showToast('Impossible d’activer les notifications navigateur.');
  }
}

function formatAdminDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export async function fetchAdminGeminiConfigStatus(): Promise<void> {
  if (!adminState.isCurrentAdmin() || adminState.isOffline()) return;
  const token = await adminState.getIdToken();
  if (!token) return;

  adminState.geminiConfig.loading = true;
  adminState.geminiConfig.errorMsg = '';
  renderGeminiSlotsOnly();

  try {
    const resp = await fetch('/api/admin/gemini-key', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseApiJsonResponse<{
      configured?: boolean;
      maskedKey?: string;
      defaultModel?: string;
      updatedAt?: string;
      source?: 'firestore' | 'env' | 'none';
      firebaseAdminReady?: boolean;
    }>(resp, 'Admin Gemini');

    adminState.geminiConfig = {
      ...adminState.geminiConfig,
      loading: false,
      loaded: true,
      configured: Boolean(data.configured),
      maskedKey: typeof data.maskedKey === 'string' ? data.maskedKey : '',
      defaultModel: typeof data.defaultModel === 'string' && data.defaultModel ? data.defaultModel : 'gemini-4-hydrogen',
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
      source: data.source === 'firestore' || data.source === 'env' ? data.source : 'none',
      firebaseAdminReady: Boolean(data.firebaseAdminReady),
      errorMsg: '',
    };
  } catch (err: unknown) {
    adminState.geminiConfig.loading = false;
    adminState.geminiConfig.loaded = true;
    adminState.geminiConfig.errorMsg =
      err instanceof Error ? err.message : 'Impossible de lire la configuration serveur Gemini.';
  }
  renderGeminiSlotsOnly();
}

async function submitAdminGeminiConfig(apiKey: string, defaultModel: string): Promise<void> {
  if (!adminState.isCurrentAdmin() || adminState.isOffline()) return;
  const token = await adminState.getIdToken();
  if (!token) {
    showToast('Session Firebase expirée. Reconnectez-vous.');
    return;
  }

  adminState.geminiConfig.saving = true;
  adminState.geminiConfig.errorMsg = '';
  adminState.geminiConfig.feedbackMsg = '';
  renderGeminiSlotsOnly();

  try {
    const resp = await fetch('/api/admin/gemini-key', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        apiKey: apiKey.trim(),
        defaultModel,
      }),
    });
    const data = await parseApiJsonResponse<{
      configured?: boolean;
      maskedKey?: string;
      defaultModel?: string;
      updatedAt?: string;
      source?: 'firestore' | 'env' | 'none';
    }>(resp, 'Enregistrement clé Gemini');

    adminState.geminiConfig = {
      ...adminState.geminiConfig,
      saving: false,
      loaded: true,
      configured: Boolean(data.configured ?? true),
      maskedKey: typeof data.maskedKey === 'string' ? data.maskedKey : adminState.geminiConfig.maskedKey,
      defaultModel: typeof data.defaultModel === 'string' && data.defaultModel ? data.defaultModel : defaultModel,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      source: 'firestore',
      firebaseAdminReady: true,
      errorMsg: '',
      feedbackMsg: 'Clé API Gemini enregistrée dans server_config/gemini (effective immédiatement sans redéployer).',
    };
    showToast('Clé API Gemini serveur mise à jour à chaud !');
  } catch (err: unknown) {
    adminState.geminiConfig.saving = false;
    adminState.geminiConfig.errorMsg =
      err instanceof Error ? err.message : 'Erreur lors de l’enregistrement de la clé.';
  }
  renderGeminiSlotsOnly();
}

function buildAdminGeminiConfigCardHtml(): string {
  const g = adminState.geminiConfig;
  const statusPill = g.loading && !g.loaded
    ? '<span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-bold text-[11px]">Vérification...</span>'
    : g.configured
    ? `<span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]"><i class="fa-solid fa-circle-check mr-1"></i>Clé active (${escapeHtml(g.maskedKey || 'configurée')})</span>`
    : '<span class="px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200 font-bold text-[11px]"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Aucune clé configurée</span>';

  const sourceLabel =
    g.source === 'firestore'
      ? 'Firestore · server_config/gemini (changement à chaud)'
      : g.source === 'env'
      ? 'Variable Vercel · GEMINI_API_KEY (secours)'
      : 'Non définie';

  const modelOptionsHtml = GEMINI_MODEL_OPTIONS.map(
    (opt) =>
      `<option value="${escapeHtml(opt.value)}" ${
        opt.value === g.defaultModel ? 'selected' : ''
      }>${escapeHtml(opt.label)}</option>`
  ).join('');

  return `
    <div class="bg-white p-4 rounded-2xl shadow-sm border border-indigo-200 space-y-3 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div>
          <h3 class="font-bold text-sm text-slate-900 flex items-center gap-2">
            <i class="fa-solid fa-key text-indigo-600"></i>
            <span>Configuration API Gemini (Serveur · <code>server_config/gemini</code>)</span>
          </h3>
          <p class="text-[11px] text-slate-500">
            Réservé à l&apos;administrateur. La clé est stockée uniquement côté serveur (jamais exposée au navigateur) et bascule à chaud entre clé gratuite et clé payante sans redéployer Vercel.
          </p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          ${statusPill}
          <button
            type="button"
            data-admin-gemini-refresh
            class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px]"
          >
            <i class="fa-solid fa-rotate mr-1"></i> Actualiser
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-200">
        <div>
          <span class="text-slate-500 block">Source active :</span>
          <strong class="text-slate-800">${escapeHtml(sourceLabel)}</strong>
        </div>
        <div>
          <span class="text-slate-500 block">SDK Firebase Admin :</span>
          <strong class="${g.firebaseAdminReady ? 'text-emerald-700' : 'text-amber-700'}">
            ${g.firebaseAdminReady ? 'Prêt côté serveur' : g.loaded ? 'Non configuré sur serveur' : 'En vérification'}
          </strong>
        </div>
        <div>
          <span class="text-slate-500 block">Dernière mise à jour :</span>
          <strong class="text-slate-800">${escapeHtml(formatAdminDate(g.updatedAt))}</strong>
        </div>
      </div>

      ${
        g.errorMsg
          ? `<div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold">
              <i class="fa-solid fa-circle-exclamation mr-1"></i> ${escapeHtml(g.errorMsg)}
            </div>`
          : ''
      }

      ${
        g.feedbackMsg
          ? `<div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
              <i class="fa-solid fa-check mr-1"></i> ${escapeHtml(g.feedbackMsg)}
            </div>`
          : ''
      }

      <div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
        <div class="md:col-span-5">
          <label class="block font-bold text-slate-700 mb-1">
            Nouvelle clé API Gemini (gratuite ou payante)
          </label>
          <input
            type="password"
            data-admin-gemini-key-input
            autocomplete="off"
            placeholder="${
              g.configured
                ? `Clé actuelle : ${escapeHtml(g.maskedKey || '••••')} (laisser vide pour ne changer que le modèle)`
                : 'AIzaSy...'
            }"
            class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white font-mono text-xs outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div class="md:col-span-4">
          <label class="block font-bold text-slate-700 mb-1">Modèle Gemini par défaut</label>
          <select
            data-admin-gemini-model-select
            class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white font-semibold text-xs outline-none focus:ring-2 focus:ring-indigo-500"
          >
            ${modelOptionsHtml}
          </select>
        </div>
        <div class="md:col-span-3">
          <button
            type="button"
            data-admin-gemini-save-btn
            ${g.saving ? 'disabled' : ''}
            class="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-xs shadow-xs touch-btn"
          >
            <i class="fa-solid ${g.saving ? 'fa-spinner fa-spin' : 'fa-floppy-disk'} mr-1"></i>
            ${g.saving ? 'Enregistrement...' : 'Enregistrer la clé'}
          </button>
        </div>
      </div>
    </div>
  `;
}

function bindAdminGeminiCardEvents(rootEl: HTMLElement): void {
  rootEl.querySelector('[data-admin-gemini-refresh]')?.addEventListener('click', () => {
    void fetchAdminGeminiConfigStatus();
  });

  rootEl.querySelector('[data-admin-gemini-save-btn]')?.addEventListener('click', () => {
    const keyInput = rootEl.querySelector<HTMLInputElement>('[data-admin-gemini-key-input]');
    const modelSelect = rootEl.querySelector<HTMLSelectElement>('[data-admin-gemini-model-select]');
    const keyVal = (keyInput?.value || '').trim();
    const modelVal = (modelSelect?.value || 'gemini-4-hydrogen').trim();
    if (!keyVal && !adminState.geminiConfig.configured) {
      showToast('Collez votre clé API Google AI Studio (AIza...) avant d’enregistrer.');
      return;
    }
    if (keyInput) keyInput.value = '';
    void submitAdminGeminiConfig(keyVal, modelVal);
  });
}

function renderGeminiSlotsOnly(): void {
  renderAdminGeminiSettingsCard();
  const adminSlot = document.querySelector<HTMLElement>('#admin-gemini-config-slot');
  if (adminSlot && adminState.isCurrentAdmin() && !adminState.isOffline()) {
    adminSlot.innerHTML = buildAdminGeminiConfigCardHtml();
    bindAdminGeminiCardEvents(adminSlot);
  }
}

export function renderAdminGeminiSettingsCard(
  targetId = 'settings-admin-gemini-container'
): void {
  const container = $(targetId);
  if (!container) return;

  const isVisible = adminState.isCurrentAdmin() && !adminState.isOffline();
  container.classList.toggle('hidden', !isVisible);
  if (!isVisible) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = buildAdminGeminiConfigCardHtml();
  bindAdminGeminiCardEvents(container);
}

async function updateUserAccessStatus(
  targetUid: string,
  status: AccountStatus,
  role: UserRole,
  accountNature: AccountNature = role === 'interprete' ? 'interprete' : role === 'admin' ? 'les_deux' : 'etudiant'
): Promise<void> {
  if (!adminState.db || !adminState.isCurrentAdmin()) return;
  const myUid = adminState.getCurrentUid();
  if (targetUid === myUid && (status !== 'approved' || role !== 'admin')) {
    showToast('Impossible de retirer vos propres droits administrateur ici.');
    return;
  }

  try {
    await updateDoc(doc(adminState.db, 'users', targetUid), {
      status,
      role,
      accountNature,
      reviewedBy: myUid,
      reviewedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const natureText =
      accountNature === 'les_deux'
        ? 'Étudiant & Interprète'
        : accountNature === 'interprete'
        ? 'Interprète'
        : 'Étudiant';
    const label =
      status === 'approved'
        ? `Compte approuvé (${role === 'admin' ? 'Admin' : 'Utilisateur'} · ${natureText})`
        : status === 'rejected'
        ? 'Compte refusé'
        : 'Compte remis en attente';
    showToast(label);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    showToast(`Mise à jour impossible : ${msg}`);
  }
}

async function toggleUserAiAccess(
  targetUid: string,
  nextAiEnabled: boolean
): Promise<void> {
  if (!adminState.db || !adminState.isCurrentAdmin()) return;
  try {
    await updateDoc(doc(adminState.db, 'users', targetUid), {
      aiEnabled: nextAiEnabled,
      updatedAt: new Date().toISOString(),
    });
    showToast(
      nextAiEnabled
        ? 'Accès IA activé pour cet utilisateur'
        : 'Accès IA coupé pour cet utilisateur'
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    showToast(`Modification Accès IA impossible : ${msg}`);
  }
}

export function renderAdminView(): void {
  const container = $('admin-view-content');
  if (!container) return;

  if (!adminState.isCurrentAdmin()) {
    container.innerHTML = `
      <div class="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
        Accès réservé aux administrateurs approuvés.
      </div>
    `;
    return;
  }

  const pendingUsers = adminState.users.filter((u) => u.status === 'pending');
  const approvedUsers = adminState.users.filter((u) => u.status === 'approved');
  const rejectedUsers = adminState.users.filter((u) => u.status === 'rejected');
  const pendingTasks = adminState.tasks.filter((t) => t.status !== 'completed');
  const completedTasks = adminState.tasks.filter((t) => t.status === 'completed');

  const notifPermission =
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  const renderUserCard = (u: AdminUserRecord) => {
    const statusBadge =
      u.status === 'approved'
        ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">Approuvé</span>'
        : u.status === 'rejected'
        ? '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">Refusé</span>'
        : '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">En attente</span>';

    const roleBadge =
      u.role === 'admin'
        ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-[10px]">Administrateur</span>'
        : '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-bold text-[10px]">Utilisateur standard</span>';

    const natureBadge =
      u.accountNature === 'les_deux'
        ? '<span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-[10px]">Nature : Étudiant &amp; Interprète</span>'
        : u.accountNature === 'interprete'
        ? '<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-bold text-[10px]">Nature : Interprète</span>'
        : '<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 font-bold text-[10px]">Nature : Étudiant</span>';

    const aiBadge =
      u.role === 'admin' && u.status === 'approved'
        ? '<span class="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 font-bold text-[10px]"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>IA incluse (Admin)</span>'
        : u.aiEnabled
        ? '<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]"><i class="fa-solid fa-robot mr-1"></i>IA activée</span>'
        : '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-bold text-[10px]">IA bloquée</span>';

    const originBadge =
      u.studentOrigin === 'etranger'
        ? '<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200 font-bold text-[10px]">Étudiant Étranger (besoin interprète)</span>'
        : u.studentOrigin === 'malagasy'
        ? '<span class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-bold text-[10px]">Étudiant Malagasy</span>'
        : '';

    const requestedBadge =
      u.requestedNature && u.requestedNature !== u.accountNature
        ? `<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300 font-bold text-[10px]">Demande nature : ${
            u.requestedNature === 'les_deux'
              ? 'Les deux'
              : u.requestedNature === 'interprete'
              ? 'Interprète'
              : 'Étudiant'
          }</span>`
        : '';

    const isSelf = u.uid === adminState.getCurrentUid();

    return `
      <div class="p-3.5 rounded-2xl bg-white border ${
        u.status === 'pending' ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200'
      } space-y-2.5 text-xs">
        <div class="flex items-start justify-between gap-2 flex-wrap">
          <div class="space-y-0.5 min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="font-extrabold text-slate-900 text-sm">${escapeHtml(u.nom)}</span>
              ${statusBadge}
              ${roleBadge}
              ${natureBadge}
              ${aiBadge}
              ${originBadge}
              ${requestedBadge}
              ${isSelf ? '<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">Vous</span>' : ''}
            </div>
            <div class="text-[11px] text-slate-600 break-all">
              ${u.matricule ? `<span class="font-mono font-bold text-medical-700 mr-2">${escapeHtml(u.matricule)}</span>` : ''}
              ${escapeHtml(u.email || u.backupEmail || 'E-mail non renseigné')}
            </div>
            <div class="text-[10px] text-slate-400 font-mono break-all">
              UID : ${escapeHtml(u.uid)} · Créé : ${escapeHtml(formatAdminDate(u.createdAt))}
            </div>
          </div>

          ${
            !isSelf && u.status === 'approved' && u.role !== 'admin'
              ? `<button
                  type="button"
                  data-admin-toggle-ai="${escapeHtml(u.uid)}"
                  data-admin-ai-next="${u.aiEnabled ? 'false' : 'true'}"
                  class="px-2.5 py-1.5 rounded-xl font-bold text-[11px] border touch-btn shrink-0 ${
                    u.aiEnabled
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                  }"
                >
                  <i class="fa-solid ${u.aiEnabled ? 'fa-toggle-on' : 'fa-toggle-off'} mr-1"></i>
                  Accès IA : ${u.aiEnabled ? 'Activé' : 'Désactivé'}
                </button>`
              : ''
          }
        </div>

        ${
          !isSelf
            ? `<div class="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  data-admin-approve="${escapeHtml(u.uid)}"
                  data-admin-role="praticien"
                  data-admin-nature="etudiant"
                  class="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] touch-btn"
                >
                  <i class="fa-solid fa-user-doctor mr-1"></i> Approuver Étudiant
                </button>
                <button
                  type="button"
                  data-admin-approve="${escapeHtml(u.uid)}"
                  data-admin-role="interprete"
                  data-admin-nature="interprete"
                  class="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] touch-btn"
                >
                  <i class="fa-solid fa-headset mr-1"></i> Approuver Interprète
                </button>
                <button
                  type="button"
                  data-admin-approve="${escapeHtml(u.uid)}"
                  data-admin-role="praticien"
                  data-admin-nature="les_deux"
                  class="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] touch-btn"
                >
                  <i class="fa-solid fa-layer-group mr-1"></i> Approuver Les deux
                </button>
                <button
                  type="button"
                  data-admin-approve="${escapeHtml(u.uid)}"
                  data-admin-role="admin"
                  data-admin-nature="les_deux"
                  class="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-amber-300 font-bold text-[11px] touch-btn"
                >
                  <i class="fa-solid fa-shield-halved mr-1"></i> Approuver Admin
                </button>
                ${
                  u.status !== 'rejected'
                    ? `<button
                        type="button"
                        data-admin-reject="${escapeHtml(u.uid)}"
                        data-admin-role="${escapeHtml(u.role)}"
                        data-admin-nature="${escapeHtml(u.accountNature)}"
                        class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] touch-btn"
                      >
                        <i class="fa-solid fa-ban mr-1"></i> Refuser
                      </button>`
                    : ''
                }
              </div>`
            : ''
        }
      </div>
    `;
  };

  const tabBodyHtml =
    adminState.activeTab === 'pending'
      ? pendingUsers.length === 0
        ? `<div class="p-6 rounded-2xl bg-white border border-dashed border-slate-300 text-center text-slate-500 text-xs">
            Aucune demande d&apos;accès en attente pour le moment.
          </div>`
        : `<div class="space-y-2.5">${pendingUsers.map(renderUserCard).join('')}</div>`
      : adminState.activeTab === 'all'
      ? `<div class="space-y-2.5">${adminState.users.map(renderUserCard).join('')}</div>`
      : `<div class="space-y-2">
          ${
            adminState.tasks.length === 0
              ? '<div class="p-6 rounded-2xl bg-white border border-dashed border-slate-300 text-center text-slate-500 text-xs">Aucune tâche d’interprétation enregistrée.</div>'
              : adminState.tasks
                  .map(
                    (t) => `<div class="p-3 rounded-xl bg-white border border-slate-200 text-xs space-y-1">
                      <div class="flex items-center justify-between gap-2 flex-wrap">
                        <span class="font-bold text-slate-800">${escapeHtml(t.questionContext)}</span>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }">${t.status === 'completed' ? 'Terminée' : 'En attente'}</span>
                      </div>
                      <div class="text-[10px] text-slate-500">
                        Créée : ${escapeHtml(formatAdminDate(t.createdAt))} · Durée : ${t.durationSec || 0}s
                        ${t.audioDataUrl ? ' · Audio encore présent' : ' · Audio purgé'}
                      </div>
                    </div>`
                  )
                  .join('')
          }
        </div>`;

  container.innerHTML = `
    <div class="space-y-4">
      <div class="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <i class="fa-solid fa-user-shield text-indigo-600"></i>
              <span>Administration — Demandes d&apos;accès, Accès IA &amp; Cloisonnement</span>
            </h2>
            <p class="text-xs text-slate-500">
              Tout nouveau compte reste bloqué en <strong>pending</strong> tant que vous ne l&apos;approuvez pas ici. Activez ou coupez l&apos;accès IA serveur (<code>aiEnabled</code>) en un clic par utilisateur.
            </p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <a
              href="/interprete.html"
              class="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
            >
              <i class="fa-solid fa-headset"></i> Ouvrir l&apos;espace Interprète
            </a>
            ${
              notifPermission === 'default'
                ? `<button type="button" id="admin-enable-notif-btn" class="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-xs">
                    <i class="fa-solid fa-bell mr-1"></i> Activer alertes navigateur
                  </button>`
                : notifPermission === 'granted'
                ? `<span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                    <i class="fa-solid fa-bell mr-1"></i> Alertes actives
                  </span>`
                : ''
            }
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
          <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
            <div class="text-lg font-extrabold text-amber-800">${pendingUsers.length}</div>
            <div class="text-[11px] font-semibold text-amber-700">En attente</div>
          </div>
          <div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
            <div class="text-lg font-extrabold text-emerald-800">${approvedUsers.length}</div>
            <div class="text-[11px] font-semibold text-emerald-700">Approuvés</div>
          </div>
          <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
            <div class="text-lg font-extrabold text-rose-800">${rejectedUsers.length}</div>
            <div class="text-[11px] font-semibold text-rose-700">Refusés</div>
          </div>
          <div class="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
            <div class="text-lg font-extrabold text-sky-800">${pendingTasks.length} / ${completedTasks.length}</div>
            <div class="text-[11px] font-semibold text-sky-700">Audio attente / faits</div>
          </div>
        </div>

        ${
          adminState.errorMsg
            ? `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">${escapeHtml(adminState.errorMsg)}</div>`
            : ''
        }

        <div class="flex rounded-xl bg-slate-100 p-1 gap-1 text-xs">
          <button type="button" data-admin-tab="pending" class="flex-1 py-2 rounded-lg font-bold ${
            adminState.activeTab === 'pending'
              ? 'bg-white text-amber-800 shadow-sm'
              : 'text-slate-600'
          }">
            Demandes en attente (${pendingUsers.length})
          </button>
          <button type="button" data-admin-tab="all" class="flex-1 py-2 rounded-lg font-bold ${
            adminState.activeTab === 'all'
              ? 'bg-white text-medical-700 shadow-sm'
              : 'text-slate-600'
          }">
            Tous les comptes (${adminState.users.length})
          </button>
          <button type="button" data-admin-tab="tasks" class="flex-1 py-2 rounded-lg font-bold ${
            adminState.activeTab === 'tasks'
              ? 'bg-white text-indigo-700 shadow-sm'
              : 'text-slate-600'
          }">
            File interprète (${adminState.tasks.length})
          </button>
        </div>
      </div>

      <div id="admin-gemini-config-slot">
        ${buildAdminGeminiConfigCardHtml()}
      </div>

      ${tabBodyHtml}
    </div>
  `;

  const adminGeminiSlot = container.querySelector<HTMLElement>('#admin-gemini-config-slot');
  if (adminGeminiSlot) {
    bindAdminGeminiCardEvents(adminGeminiSlot);
  }

  container.querySelector('#admin-enable-notif-btn')?.addEventListener('click', () => {
    void requestAdminBrowserNotifications();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-admin-tab]').forEach((btn) => {
    btn.onclick = () => {
      const tab = btn.dataset.adminTab as 'pending' | 'all' | 'tasks';
      if (tab) setAdminActiveTab(tab);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-admin-toggle-ai]').forEach((btn) => {
    btn.onclick = () => {
      const uid = btn.dataset.adminToggleAi;
      const nextAi = btn.dataset.adminAiNext === 'true';
      if (uid) void toggleUserAiAccess(uid, nextAi);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-admin-approve]').forEach((btn) => {
    btn.onclick = () => {
      const uid = btn.dataset.adminApprove;
      const role = (btn.dataset.adminRole as UserRole) || 'praticien';
      const nature = (btn.dataset.adminNature as AccountNature) || 'etudiant';
      if (uid) void updateUserAccessStatus(uid, 'approved', role, nature);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-admin-reject]').forEach((btn) => {
    btn.onclick = () => {
      const uid = btn.dataset.adminReject;
      const role = (btn.dataset.adminRole as UserRole) || 'praticien';
      const nature = (btn.dataset.adminNature as AccountNature) || 'etudiant';
      if (uid) void updateUserAccessStatus(uid, 'rejected', role, nature);
    };
  });
}
