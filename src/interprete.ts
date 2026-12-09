import '@fortawesome/fontawesome-free/css/all.min.css';
import './index.css';
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';

type UserRole = 'praticien' | 'interprete' | 'admin';
type AccountNature = 'etudiant' | 'interprete' | 'les_deux';
type AccountStatus = 'pending' | 'approved' | 'rejected';
type TaskStatus = 'pending' | 'in_progress' | 'completed';

const BOOTSTRAP_ADMIN_EMAIL = 'rindrarabehanta@gmail.com';
const BRAND_LOGO_URL = '/assets/aistudio/Gemini_Generated_Image_j8creuj8creuj8cr_0e5aae6b.jpeg';
const THEME_STORAGE_KEY = 'medobs_theme';

interface AnonymizedTask {
  id: string;
  audioDataUrl?: string;
  audioUrl?: string;
  mimeType?: string;
  durationSec?: number;
  questionContext: string;
  rawTranscript: string;
  translation: string;
  nuanceNotes: string;
  status: TaskStatus;
  personKey: string;
  personPseudo: string;
  createdAt: string;
  completedBy?: string;
  completedAt?: string;
}

interface TaskDraft {
  rawTranscript: string;
  translation: string;
  nuanceNotes: string;
}

interface TaskChatMessage {
  id: string;
  senderUid: string;
  senderPseudo: string;
  senderSide: 'interprete' | 'etudiant';
  text: string;
  createdAt: string;
  createdAtMs: number;
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDIFxrQMQyx6sB9vvNPe1sTZeS1DMdbXvY',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'pulse-77283.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'pulse-77283',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'pulse-77283.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '5062047853',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:5062047853:web:1f2a8887f9fbf14619e764',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-44W7SKHX93',
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

try {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  try {
    db = initializeFirestore(app, { experimentalForceLongPolling: true });
  } catch {
    db = getFirestore(app);
  }
} catch (err) {
  console.error('Initialisation Firebase interprète impossible :', err);
}

interface InterpreterAppState {
  authReady: boolean;
  user: User | null;
  role: UserRole;
  accountNature: AccountNature;
  status: AccountStatus;
  displayName: string;
  pseudoOnly: string;
  activeTab: 'todo' | 'done';
  selectedPersonKey: string;
  tasks: AnonymizedTask[];
  drafts: Record<string, TaskDraft>;
  messagesByTask: Record<string, TaskChatMessage[]>;
  chatDrafts: Record<string, string>;
  openChatIds: Set<string>;
  sendingChatIds: Set<string>;
  playbackSpeeds: Record<string, number>;
  savingIds: Set<string>;
  authError: string;
  queueError: string;
  toastMessage: string;
  isDarkTheme: boolean;
}

const initialDark =
  typeof localStorage !== 'undefined' && localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('dark', initialDark);
}

const state: InterpreterAppState = {
  authReady: false,
  user: null,
  role: 'praticien',
  accountNature: 'etudiant',
  status: 'pending',
  displayName: '',
  pseudoOnly: 'Interprète',
  activeTab: 'todo',
  selectedPersonKey: 'all',
  tasks: [],
  drafts: {},
  messagesByTask: {},
  chatDrafts: {},
  openChatIds: new Set(),
  sendingChatIds: new Set(),
  playbackSpeeds: {},
  savingIds: new Set(),
  authError: '',
  queueError: '',
  toastMessage: '',
  isDarkTheme: initialDark,
};

let unsubUserDoc: Unsubscribe | null = null;
let unsubTasks: Unsubscribe | null = null;
const taskChatUnsubs = new Map<string, Unsubscribe>();
let presenceTimer: ReturnType<typeof setInterval> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function sanitizePseudoOnly(raw: unknown, fallback = 'Étudiant anonyme'): string {
  const clean = String(raw || '').trim();
  if (!clean || clean.includes('@')) return fallback;
  return clean.slice(0, 80);
}

function resolveAccountNature(rawNature: unknown, role: UserRole): AccountNature {
  if (rawNature === 'etudiant' || rawNature === 'interprete' || rawNature === 'les_deux') {
    return rawNature;
  }
  if (role === 'interprete') return 'interprete';
  if (role === 'admin') return 'les_deux';
  return 'etudiant';
}

function isAuthorizedInterpreterPortal(): boolean {
  if (state.status !== 'approved') return false;
  return (
    state.role === 'interprete' ||
    state.role === 'admin' ||
    state.accountNature === 'interprete' ||
    state.accountNature === 'les_deux'
  );
}

function canReturnToClinicalApp(): boolean {
  if (state.status !== 'approved') return false;
  return state.role === 'admin' || state.accountNature === 'les_deux';
}

function escapeHtml(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(msg: string): void {
  state.toastMessage = msg;
  if (toastTimer) clearTimeout(toastTimer);
  render();
  toastTimer = setTimeout(() => {
    state.toastMessage = '';
    render();
  }, 3200);
}

function toggleTheme(): void {
  state.isDarkTheme = !state.isDarkTheme;
  document.documentElement.classList.toggle('dark', state.isDarkTheme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, state.isDarkTheme ? 'dark' : 'light');
  } catch {
    // non-blocking
  }
  render();
}

function formatDateFr(iso: string): string {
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

function normalizeAuthEmail(identifier: string): string {
  const clean = identifier.trim();
  if (!clean) return '';
  if (clean.includes('@')) return clean.toLowerCase();
  const mat = clean.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return `${mat.toLowerCase()}@medobs.local`;
}

function stopPresenceHeartbeat(): void {
  if (presenceTimer) {
    clearInterval(presenceTimer);
    presenceTimer = null;
  }
}

async function publishInterpreterPresence(online: boolean): Promise<void> {
  if (!db || !state.user) return;
  if (!isAuthorizedInterpreterPortal()) return;
  try {
    await updateDoc(doc(db, 'users', state.user.uid), {
      isOnline: online,
      lastSeenMs: Date.now(),
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Non-blocking if user document doesn't exist yet
  }
}

function startPresenceHeartbeat(): void {
  stopPresenceHeartbeat();
  if (!db || !state.user) return;
  if (!isAuthorizedInterpreterPortal()) return;
  void publishInterpreterPresence(true);
  presenceTimer = setInterval(() => {
    if (!document.hidden) {
      void publishInterpreterPresence(true);
    }
  }, 35000);
}

function detachChatListeners(): void {
  taskChatUnsubs.forEach((u) => {
    try {
      u();
    } catch {
      // non-blocking
    }
  });
  taskChatUnsubs.clear();
  state.messagesByTask = {};
}

function detachDataListeners(): void {
  stopPresenceHeartbeat();
  if (unsubUserDoc) {
    unsubUserDoc();
    unsubUserDoc = null;
  }
  if (unsubTasks) {
    unsubTasks();
    unsubTasks = null;
  }
  detachChatListeners();
  state.tasks = [];
  state.queueError = '';
}

function buildChatMessagesHtml(taskId: string, personPseudo: string): string {
  const msgs = state.messagesByTask[taskId] || [];
  if (msgs.length === 0) {
    return `<div class="text-[11px] text-slate-400 italic py-1">Aucun message avec ${escapeHtml(personPseudo)}. Posez une question de précision si nécessaire.</div>`;
  }
  return msgs
    .map((m) => {
      const isMe = m.senderSide === 'interprete';
      const timeStr = new Date(m.createdAtMs || m.createdAt || Date.now()).toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return `<div class="flex ${isMe ? 'justify-end' : 'justify-start'}">
        <div class="max-w-[85%] rounded-xl px-2.5 py-1.5 text-[11px] ${
          isMe
            ? 'bg-amber-600 text-white'
            : 'bg-white border border-slate-200 text-slate-800'
        }">
          <div class="flex items-center justify-between gap-2 text-[9px] opacity-80 mb-0.5 font-bold">
            <span>${escapeHtml(m.senderPseudo || (isMe ? 'Interprète' : personPseudo))}</span>
            <span>${escapeHtml(timeStr)}</span>
          </div>
          <div class="whitespace-pre-wrap break-words">${escapeHtml(m.text)}</div>
        </div>
      </div>`;
    })
    .join('');
}

function updateChatListDom(taskId: string, personPseudo: string): void {
  const root = document.getElementById('interprete-root');
  if (!root) return;
  const listEl = root.querySelector<HTMLElement>(`[data-interp-chat-list="${CSS.escape(taskId)}"]`);
  if (listEl) {
    listEl.innerHTML = buildChatMessagesHtml(taskId, personPseudo);
    listEl.scrollTop = listEl.scrollHeight;
  }
  const countEl = root.querySelector<HTMLElement>(`[data-interp-chat-count="${CSS.escape(taskId)}"]`);
  if (countEl) {
    const count = (state.messagesByTask[taskId] || []).length;
    countEl.textContent = count > 0 ? `${count} msg` : `Discuter avec ${personPseudo}`;
  }
}

function syncChatListeners(tasks: AnonymizedTask[]): void {
  if (!db || !isAuthorizedInterpreterPortal()) {
    detachChatListeners();
    return;
  }
  const activeIds = new Set(tasks.slice(0, 30).map((t) => t.id));
  taskChatUnsubs.forEach((unsub, id) => {
    if (!activeIds.has(id)) {
      unsub();
      taskChatUnsubs.delete(id);
    }
  });
  tasks.slice(0, 30).forEach((task) => {
    if (taskChatUnsubs.has(task.id)) return;
    const qMsgs = query(
      collection(db!, 'interpretation_tasks', task.id, 'messages'),
      orderBy('createdAtMs', 'asc'),
      limit(60)
    );
    const unsub = onSnapshot(
      qMsgs,
      (snap) => {
        state.messagesByTask[task.id] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            senderUid: String(data.senderUid || ''),
            senderPseudo: sanitizePseudoOnly(
              data.senderPseudo,
              data.senderSide === 'interprete' ? 'Interprète' : task.personPseudo
            ),
            senderSide: data.senderSide === 'interprete' ? 'interprete' : 'etudiant',
            text: String(data.text || ''),
            createdAt: String(data.createdAt || ''),
            createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : 0,
          };
        });
        if (state.messagesByTask[task.id].length > 0) {
          state.openChatIds.add(task.id);
        }
        updateChatListDom(task.id, task.personPseudo);
      },
      () => {
        // Non-blocking
      }
    );
    taskChatUnsubs.set(task.id, unsub);
  });
}

async function sendInterpreterChatMessage(taskId: string): Promise<void> {
  if (!db || !state.user || !isAuthorizedInterpreterPortal()) return;
  const text = (state.chatDrafts[taskId] || '').trim();
  if (!text) return;

  state.sendingChatIds.add(taskId);
  const nowMs = Date.now();
  const msgId = `msg_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
  const senderPseudo = sanitizePseudoOnly(state.pseudoOnly, 'Interprète');
  try {
    await setDoc(doc(db, 'interpretation_tasks', taskId, 'messages', msgId), {
      senderUid: state.user.uid,
      senderPseudo,
      senderSide: 'interprete',
      text: text.slice(0, 2000),
      createdAt: new Date(nowMs).toISOString(),
      createdAtMs: nowMs,
    });
    state.chatDrafts[taskId] = '';
    const inputEl = document
      .getElementById('interprete-root')
      ?.querySelector<HTMLInputElement>(`[data-interp-chat-input="${CSS.escape(taskId)}"]`);
    if (inputEl) inputEl.value = '';
    state.openChatIds.add(taskId);
  } catch (err: unknown) {
    showToast(err instanceof Error ? err.message : 'Envoi du message impossible.');
  } finally {
    state.sendingChatIds.delete(taskId);
  }
}

function subscribeToTasks(): void {
  if (unsubTasks) {
    unsubTasks();
    unsubTasks = null;
  }
  if (!db || !state.user || !isAuthorizedInterpreterPortal()) {
    detachChatListeners();
    state.tasks = [];
    return;
  }

  const qTasks = query(collection(db, 'interpretation_tasks'), limit(60));
  unsubTasks = onSnapshot(
    qTasks,
    (snap) => {
      const next: AnonymizedTask[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const rawStatus = String(data.status || 'pending');
          const status: TaskStatus =
            rawStatus === 'completed' || rawStatus === 'in_progress' ? rawStatus : 'pending';
          const personPseudo = sanitizePseudoOnly(data.createdByPseudo, 'Étudiant anonyme');
          const personKey = String(data.createdBy || personPseudo || 'anon');
          return {
            id: d.id,
            audioDataUrl: typeof data.audioDataUrl === 'string' ? data.audioDataUrl : '',
            audioUrl: typeof data.audioUrl === 'string' ? data.audioUrl : '',
            mimeType: typeof data.mimeType === 'string' ? data.mimeType : 'audio/webm',
            durationSec: typeof data.durationSec === 'number' ? data.durationSec : 0,
            questionContext: String(data.questionContext || 'Extrait vocal anonymisé'),
            rawTranscript: String(data.rawTranscript || ''),
            translation: String(data.translation || ''),
            nuanceNotes: String(data.nuanceNotes || ''),
            status,
            personKey,
            personPseudo,
            createdAt: String(data.createdAt || ''),
            completedBy: typeof data.completedBy === 'string' ? data.completedBy : '',
            completedAt: typeof data.completedAt === 'string' ? data.completedAt : '',
          };
        })
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      const activeEl = document.activeElement as HTMLElement | null;
      const activeTaskId = activeEl?.dataset?.draftTask || '';

      next.forEach((task) => {
        if (!state.drafts[task.id]) {
          state.drafts[task.id] = {
            rawTranscript: task.rawTranscript,
            translation: task.translation,
            nuanceNotes: task.nuanceNotes,
          };
        } else if (task.status === 'completed' && activeTaskId !== task.id) {
          state.drafts[task.id] = {
            rawTranscript: task.rawTranscript,
            translation: task.translation,
            nuanceNotes: task.nuanceNotes,
          };
        }
      });

      if (
        state.selectedPersonKey !== 'all' &&
        !next.some((t) => t.personKey === state.selectedPersonKey)
      ) {
        state.selectedPersonKey = 'all';
      }

      state.tasks = next;
      state.queueError = '';
      syncChatListeners(next);
      render();
    },
    (err) => {
      state.queueError =
        err instanceof Error ? err.message : 'Accès refusé à la file d’interprétation.';
      render();
    }
  );
}

function attachUserAccessWatcher(user: User): void {
  detachDataListeners();
  if (!db) return;

  const userRef = doc(db, 'users', user.uid);
  const isVerifiedBootstrapAdmin =
    (user.email || '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && Boolean(user.emailVerified);

  unsubUserDoc = onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) {
        state.role = isVerifiedBootstrapAdmin ? 'admin' : 'praticien';
        state.accountNature = isVerifiedBootstrapAdmin ? 'les_deux' : 'etudiant';
        state.status = isVerifiedBootstrapAdmin ? 'approved' : 'pending';
        state.displayName = 'Compte';
        state.pseudoOnly = 'Interprète';
      } else {
        const d = snap.data() as Record<string, unknown>;
        const rawRole = String(d.role || 'praticien');
        state.role = isVerifiedBootstrapAdmin
          ? 'admin'
          : rawRole === 'interprete' || rawRole === 'admin'
          ? rawRole
          : 'praticien';
        state.accountNature = resolveAccountNature(d.accountNature, state.role);
        const rawStatus = String(d.status || 'pending');
        state.status = isVerifiedBootstrapAdmin
          ? 'approved'
          : rawStatus === 'approved' || rawStatus === 'rejected'
          ? rawStatus
          : 'pending';
        state.pseudoOnly = sanitizePseudoOnly(d.pseudo || d.displayName, 'Interprète');
        state.displayName = state.pseudoOnly;
      }
      state.authReady = true;
      subscribeToTasks();
      startPresenceHeartbeat();
      render();
    },
    (err) => {
      state.authReady = true;
      state.queueError = err instanceof Error ? err.message : 'Erreur lecture profil.';
      render();
    }
  );
}

async function handleSignIn(identifier: string, password: string): Promise<void> {
  if (!auth) {
    state.authError = 'Authentification Firebase indisponible.';
    render();
    return;
  }
  const authEmail = normalizeAuthEmail(identifier);
  if (!authEmail || !password) {
    state.authError = 'Veuillez saisir votre identifiant (e-mail ou matricule) et votre mot de passe.';
    render();
    return;
  }
  state.authError = '';
  render();
  try {
    await signInWithEmailAndPassword(auth, authEmail, password);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      state.authError = 'Identifiant ou mot de passe incorrect.';
    } else {
      state.authError = err instanceof Error ? err.message : 'Connexion impossible.';
    }
    render();
  }
}

async function refreshAccessStatus(): Promise<void> {
  if (!db || !state.user) return;
  try {
    const snap = await getDoc(doc(db, 'users', state.user.uid));
    if (snap.exists()) {
      const d = snap.data() as Record<string, unknown>;
      const rawRole = String(d.role || 'praticien');
      state.role = rawRole === 'interprete' || rawRole === 'admin' ? rawRole : 'praticien';
      state.accountNature = resolveAccountNature(d.accountNature, state.role);
      const rawStatus = String(d.status || 'pending');
      state.status = rawStatus === 'approved' || rawStatus === 'rejected' ? rawStatus : 'pending';
      subscribeToTasks();
      showToast(
        state.status === 'approved'
          ? 'Statut actualisé : compte approuvé.'
          : 'Compte toujours en attente de validation.'
      );
    }
  } catch {
    showToast('Actualisation impossible pour le moment.');
  }
}

async function handleSignOut(): Promise<void> {
  await publishInterpreterPresence(false);
  detachDataListeners();
  if (auth) {
    await signOut(auth).catch(() => {});
  }
  state.user = null;
  state.role = 'praticien';
  state.accountNature = 'etudiant';
  state.status = 'pending';
  state.drafts = {};
  state.selectedPersonKey = 'all';
  render();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    void publishInterpreterPresence(false);
  });
}

async function claimTask(taskId: string): Promise<void> {
  if (!db || !state.user) return;
  state.savingIds.add(taskId);
  render();
  try {
    await updateDoc(doc(db, 'interpretation_tasks', taskId), {
      status: 'in_progress',
    });
    showToast('Ticket pris en charge.');
  } catch (err: unknown) {
    showToast(err instanceof Error ? err.message : 'Action impossible.');
  } finally {
    state.savingIds.delete(taskId);
    render();
  }
}

async function validateTask(taskId: string): Promise<void> {
  if (!db || !state.user) return;
  const draft = state.drafts[taskId] || {
    rawTranscript: '',
    translation: '',
    nuanceNotes: '',
  };
  const rawTranscript = draft.rawTranscript.trim();
  const translation = draft.translation.trim();
  const nuanceNotes = draft.nuanceNotes.trim();

  if (!rawTranscript && !translation) {
    showToast('Saisissez au moins la transcription ou la traduction avant de valider.');
    return;
  }

  state.savingIds.add(taskId);
  render();
  try {
    await updateDoc(doc(db, 'interpretation_tasks', taskId), {
      rawTranscript,
      translation: translation || rawTranscript,
      nuanceNotes,
      status: 'completed',
      completedBy: state.user.uid,
      completedAt: new Date().toISOString(),
      // Purge de l'audio temporaire dès validation (confidentialité & coût)
      audioDataUrl: '',
    });
    showToast('Interprétation validée et audio temporaire purgé.');
  } catch (err: unknown) {
    showToast(err instanceof Error ? err.message : 'Validation impossible.');
  } finally {
    state.savingIds.delete(taskId);
    render();
  }
}

interface PersonQueueSummary {
  personKey: string;
  personPseudo: string;
  totalCount: number;
  pendingCount: number;
  latestAt: string;
}

function buildPersonQueues(tasks: AnonymizedTask[]): PersonQueueSummary[] {
  const map = new Map<string, PersonQueueSummary>();
  tasks.forEach((t) => {
    const existing = map.get(t.personKey);
    const isPending = t.status !== 'completed' ? 1 : 0;
    if (!existing) {
      map.set(t.personKey, {
        personKey: t.personKey,
        personPseudo: t.personPseudo,
        totalCount: 1,
        pendingCount: isPending,
        latestAt: t.createdAt || '',
      });
    } else {
      existing.totalCount += 1;
      existing.pendingCount += isPending;
      if ((t.createdAt || '') > existing.latestAt) {
        existing.latestAt = t.createdAt || '';
      }
    }
  });
  return Array.from(map.values()).sort((a, b) => {
    if (a.pendingCount !== b.pendingCount) return b.pendingCount - a.pendingCount;
    return b.latestAt.localeCompare(a.latestAt);
  });
}

function renderTaskCard(task: AnonymizedTask): string {
  const draft = state.drafts[task.id] || {
    rawTranscript: task.rawTranscript,
    translation: task.translation,
    nuanceNotes: task.nuanceNotes,
  };
  const speed = state.playbackSpeeds[task.id] || 1;
  const audioSrc = task.audioDataUrl || task.audioUrl || '';
  const isCompleted = task.status === 'completed';
  const isSaving = state.savingIds.has(task.id);
  const msgs = state.messagesByTask[task.id] || [];
  const chatOpen = state.openChatIds.has(task.id);
  const chatDraft = state.chatDrafts[task.id] || '';

  const badgeHtml =
    task.status === 'completed'
      ? '<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">Validé</span>'
      : task.status === 'in_progress'
      ? '<span class="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-bold">En cours</span>'
      : '<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">En attente</span>';

  return `
    <article class="bg-white rounded-2xl border ${
      isCompleted ? 'border-emerald-200' : 'border-amber-200'
    } shadow-sm p-4 space-y-3" data-task-card="${escapeHtml(task.id)}">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="space-y-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-900 text-amber-300 text-[11px] font-bold">
              <i class="fa-solid fa-user-secret text-[10px]"></i>
              ${escapeHtml(task.personPseudo)}
            </span>
            <span class="font-bold text-slate-900 text-sm">${escapeHtml(task.questionContext)}</span>
            ${badgeHtml}
          </div>
          <p class="text-[11px] text-slate-500">
            Reçu le ${escapeHtml(formatDateFr(task.createdAt))} · Durée : ${task.durationSec || 0}s · Pseudonyme uniquement
          </p>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-toggle-chat="${escapeHtml(task.id)}"
            class="px-3 py-1.5 rounded-xl text-xs font-bold border ${
              chatOpen
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
            }"
          >
            <i class="fa-solid fa-comments mr-1"></i>
            <span data-interp-chat-count="${escapeHtml(task.id)}">${
              msgs.length > 0 ? `${msgs.length} msg` : `Discuter avec ${escapeHtml(task.personPseudo)}`
            }</span>
          </button>
          ${
            task.status === 'pending'
              ? `<button
                  type="button"
                  data-claim-task="${escapeHtml(task.id)}"
                  ${isSaving ? 'disabled' : ''}
                  class="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold"
                >
                  <i class="fa-solid fa-hand mr-1"></i> Prendre en charge
                </button>`
              : ''
          }
        </div>
      </div>

      ${
        audioSrc
          ? `<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  <i class="fa-solid fa-volume-high mr-1 text-amber-600"></i> Extrait audio anonyme
                </span>
                <div class="flex items-center gap-1">
                  <span class="text-[10px] text-slate-500 mr-1">Vitesse :</span>
                  ${[0.75, 1, 1.25]
                    .map(
                      (rate) => `
                      <button
                        type="button"
                        data-speed-task="${escapeHtml(task.id)}"
                        data-speed-rate="${rate}"
                        class="px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                          speed === rate
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }"
                      >
                        ${rate === 1 ? '1.0x' : `${rate}x`}
                      </button>`
                    )
                    .join('')}
                </div>
              </div>
              <audio
                controls
                preload="metadata"
                src="${escapeHtml(audioSrc)}"
                data-audio-task="${escapeHtml(task.id)}"
                class="w-full h-10"
              ></audio>
            </div>`
          : `<div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
              <i class="fa-solid fa-shield-check mr-1 text-emerald-600"></i>
              Audio temporaire purgé après validation de l&apos;interprétation.
            </div>`
      }

      ${
        chatOpen
          ? `<div class="p-3 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-extrabold text-indigo-900 flex items-center gap-1.5">
                  <i class="fa-solid fa-comments text-indigo-600"></i>
                  Conversation directe avec ${escapeHtml(task.personPseudo)} (pseudonyme uniquement)
                </span>
              </div>
              <div
                data-interp-chat-list="${escapeHtml(task.id)}"
                class="max-h-44 overflow-y-auto space-y-1.5 p-2 rounded-lg bg-slate-50 border border-slate-200"
              >
                ${buildChatMessagesHtml(task.id, task.personPseudo)}
              </div>
              <div class="flex gap-1.5">
                <input
                  type="text"
                  data-interp-chat-input="${escapeHtml(task.id)}"
                  value="${escapeHtml(chatDraft)}"
                  placeholder="Écrire à ${escapeHtml(task.personPseudo)} (ex: précision sur un mot)..."
                  class="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 outline-none"
                />
                <button
                  type="button"
                  data-interp-chat-send="${escapeHtml(task.id)}"
                  class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shrink-0"
                >
                  <i class="fa-solid fa-paper-plane mr-1"></i> Envoyer
                </button>
              </div>
            </div>`
          : ''
      }

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-bold text-slate-700 mb-1">
            Transcription brute (Malgache / Français)
          </label>
          <textarea
            rows="3"
            data-draft-field="rawTranscript"
            data-draft-task="${escapeHtml(task.id)}"
            placeholder="Transcrivez fidèlement les paroles entendues..."
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
          >${escapeHtml(draft.rawTranscript)}</textarea>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-700 mb-1">
            Traduction / Synthèse claire en français
          </label>
          <textarea
            rows="3"
            data-draft-field="translation"
            data-draft-task="${escapeHtml(task.id)}"
            placeholder="Rédigez la traduction médicale claire et ponctuée..."
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
          >${escapeHtml(draft.translation)}</textarea>
        </div>
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-700 mb-1">
          Notes de nuance / dialecte (optionnel)
        </label>
        <input
          type="text"
          data-draft-field="nuanceNotes"
          data-draft-task="${escapeHtml(task.id)}"
          value="${escapeHtml(draft.nuanceNotes)}"
          placeholder="Ex : expression régionale, formulation hésitante, terme culturel..."
          class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
        />
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span class="text-[11px] text-slate-400">
          ${
            isCompleted && task.completedAt
              ? `Validé le ${escapeHtml(formatDateFr(task.completedAt))}`
              : 'L’audio temporaire sera supprimé dès validation.'
          }
        </span>
        <button
          type="button"
          data-validate-task="${escapeHtml(task.id)}"
          ${isSaving ? 'disabled' : ''}
          class="px-4 py-2 rounded-xl ${
            isCompleted
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-amber-600 hover:bg-amber-700'
          } disabled:opacity-50 text-white text-xs font-bold shadow-sm"
        >
          <i class="fa-solid fa-check mr-1"></i>
          ${isSaving ? 'Enregistrement...' : isCompleted ? 'Mettre à jour la validation' : "Valider l'interprétation"}
        </button>
      </div>
    </article>
  `;
}

function render(): void {
  const root = document.getElementById('interprete-root');
  if (!root) return;

  const toastHtml = state.toastMessage
    ? `<div class="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg">
        ${escapeHtml(state.toastMessage)}
      </div>`
    : '';

  if (!state.authReady) {
    root.innerHTML = `
      <div class="min-h-screen flex items-center justify-center p-6">
        <div class="text-center space-y-2 text-slate-500 text-sm">
          <i class="fa-solid fa-circle-notch fa-spin text-2xl text-amber-600"></i>
          <p>Vérification de votre session interprète...</p>
        </div>
      </div>
    `;
    return;
  }

  if (!state.user) {
    root.innerHTML = `
      <div class="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950">
        <div class="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-amber-300/60 p-6 sm:p-8 space-y-5">
          <div class="text-center space-y-2">
            <img
              src="${BRAND_LOGO_URL}"
              alt="MedObs Logo"
              referrerpolicy="no-referrer"
              class="w-16 h-16 mx-auto rounded-2xl object-cover border-2 border-amber-400/80 shadow-lg bg-slate-950"
            />
            <h1 class="text-xl font-extrabold text-slate-900">MedObs — Espace Interprète</h1>
            <p class="text-xs text-slate-500 leading-relaxed">
              Portail cloisonné réservé aux interprètes agréés et comptes mixtes. Files classées par pseudonyme uniquement, sans aucune identité patient.
            </p>
          </div>

          ${
            state.authError
              ? `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">${escapeHtml(state.authError)}</div>`
              : ''
          }

          <form id="interprete-login-form" class="space-y-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">E-mail (ou matricule)</label>
              <input
                id="interprete-login-id"
                type="text"
                required
                placeholder="ex : interprete@hopital.org"
                class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
              />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Mot de passe</label>
              <input
                id="interprete-login-pw"
                type="password"
                required
                placeholder="••••••••"
                class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
              />
            </div>
            <button
              type="submit"
              class="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm shadow-sm"
            >
              <i class="fa-solid fa-right-to-bracket mr-1.5"></i> Se connecter à la file audio
            </button>
          </form>

          <div class="pt-3 border-t border-slate-100 text-center text-[11px] text-slate-500">
            Vous êtes praticien hospitalier ? <a href="/" class="text-amber-700 font-bold hover:underline">Accéder à MedObs Clinique</a>
          </div>
        </div>
      </div>
      ${toastHtml}
    `;

    const form = document.getElementById('interprete-login-form') as HTMLFormElement | null;
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const idVal = (document.getElementById('interprete-login-id') as HTMLInputElement | null)?.value || '';
      const pwVal = (document.getElementById('interprete-login-pw') as HTMLInputElement | null)?.value || '';
      void handleSignIn(idVal, pwVal);
    });
    return;
  }

  if (state.status !== 'approved') {
    const isRejected = state.status === 'rejected';
    root.innerHTML = `
      <div class="min-h-screen flex items-center justify-center p-4 bg-slate-50">
        <div class="w-full max-w-md bg-white rounded-3xl shadow-lg border border-amber-200 p-6 space-y-4 text-center">
          <img
            src="${BRAND_LOGO_URL}"
            alt="MedObs Logo"
            referrerpolicy="no-referrer"
            class="w-14 h-14 mx-auto rounded-2xl object-cover border-2 border-amber-400/70 shadow-md bg-slate-950"
          />
          <h1 class="text-lg font-extrabold text-slate-900">
            ${isRejected ? 'Accès refusé' : "Compte en attente d'approbation"}
          </h1>
          <p class="text-xs text-slate-600 leading-relaxed">
            ${
              isRejected
                ? 'Votre demande d’accès interprète n’a pas été approuvée par l’administrateur.'
                : 'Votre compte doit être validé avec la nature « Interprète » ou « Les deux » par l’administrateur avant d’accéder aux extraits vocaux.'
            }
          </p>
          <div class="flex flex-wrap gap-2 justify-center pt-2">
            <button id="interprete-refresh-btn" type="button" class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold">
              <i class="fa-solid fa-rotate mr-1"></i> Vérifier mon statut
            </button>
            <button id="interprete-logout-btn" type="button" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">
              <i class="fa-solid fa-right-from-bracket mr-1"></i> Déconnexion
            </button>
          </div>
        </div>
      </div>
      ${toastHtml}
    `;
    document.getElementById('interprete-refresh-btn')?.addEventListener('click', () => {
      void refreshAccessStatus();
    });
    document.getElementById('interprete-logout-btn')?.addEventListener('click', () => {
      void handleSignOut();
    });
    return;
  }

  if (!isAuthorizedInterpreterPortal()) {
    root.innerHTML = `
      <div class="min-h-screen flex items-center justify-center p-4 bg-slate-50">
        <div class="w-full max-w-md bg-white rounded-3xl shadow-lg border border-slate-200 p-6 space-y-4 text-center">
          <img
            src="${BRAND_LOGO_URL}"
            alt="MedObs Logo"
            referrerpolicy="no-referrer"
            class="w-14 h-14 mx-auto rounded-2xl object-cover border-2 border-amber-400/70 shadow-md bg-slate-950"
          />
          <h1 class="text-lg font-extrabold text-slate-900">Portail réservé aux interprètes</h1>
          <p class="text-xs text-slate-600 leading-relaxed">
            Votre compte est approuvé avec la nature <strong>Étudiant uniquement</strong>. Utilisez l&apos;interface clinique principale MedObs ou demandez à l&apos;administrateur la nature « Les deux ».
          </p>
          <div class="flex flex-wrap gap-2 justify-center pt-2">
            <a href="/" class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold">
              <i class="fa-solid fa-hospital mr-1"></i> Ouvrir MedObs Clinique
            </a>
            <button id="interprete-logout-btn" type="button" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">
              Déconnexion
            </button>
          </div>
        </div>
      </div>
      ${toastHtml}
    `;
    document.getElementById('interprete-logout-btn')?.addEventListener('click', () => {
      void handleSignOut();
    });
    return;
  }

  const personQueues = buildPersonQueues(state.tasks);
  const personFilteredTasks =
    state.selectedPersonKey === 'all'
      ? state.tasks
      : state.tasks.filter((t) => t.personKey === state.selectedPersonKey);
  const todoTasks = personFilteredTasks.filter((t) => t.status !== 'completed');
  const doneTasks = personFilteredTasks.filter((t) => t.status === 'completed');
  const displayed = state.activeTab === 'todo' ? todoTasks : doneTasks;

  const accountTypeLabel = state.role === 'admin' ? 'Administrateur' : 'Utilisateur standard';
  const natureLabel =
    state.accountNature === 'les_deux'
      ? 'Étudiant & Interprète'
      : 'Interprète MG ↔ FR';

  root.innerHTML = `
    <div class="min-h-screen flex flex-col bg-slate-50">
      <header class="bg-slate-950 text-white shadow-md sticky top-0 z-30 border-b border-amber-500/30">
        <div class="max-w-5xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-3 min-w-0">
            <img
              src="${BRAND_LOGO_URL}"
              alt="MedObs Logo"
              referrerpolicy="no-referrer"
              class="w-10 h-10 rounded-xl object-cover border border-amber-400/70 shadow-sm shrink-0 bg-slate-950"
            />
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <h1 class="text-sm sm:text-base font-extrabold leading-tight text-amber-100">MedObs · Espace Interprète</h1>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40">
                  ${escapeHtml(accountTypeLabel)} · ${escapeHtml(natureLabel)}
                </span>
              </div>
              <p class="text-[11px] text-slate-300 truncate">
                ${escapeHtml(state.pseudoOnly)} · Files classées par pseudonyme uniquement
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button
              id="interprete-theme-btn"
              type="button"
              class="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 text-xs font-bold"
              title="Basculer thème Obsidian & Or / Clair"
            >
              <i class="fa-solid ${state.isDarkTheme ? 'fa-sun' : 'fa-moon'}"></i>
            </button>
            ${
              canReturnToClinicalApp()
                ? '<a href="/" class="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"><i class="fa-solid fa-hospital mr-1"></i> MedObs Clinique</a>'
                : ''
            }
            <button id="interprete-logout-btn" type="button" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold">
              <i class="fa-solid fa-right-from-bracket mr-1"></i> Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main class="flex-1 max-w-5xl w-full mx-auto px-4 py-5 space-y-4">
        <div class="bg-white rounded-2xl border border-amber-200 p-4 space-y-3 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="space-y-0.5 text-xs text-slate-600">
              <p class="font-bold text-slate-900">
                <i class="fa-solid fa-user-secret text-amber-600 mr-1"></i> Files par personne (pseudonyme uniquement)
              </p>
              <p>
                Sélectionnez une personne par son pseudonyme pour traiter ses extraits audio et converser en direct avec elle.
              </p>
            </div>
            <div class="flex rounded-xl bg-slate-100 p-1 gap-1 text-xs">
              <button type="button" data-queue-tab="todo" class="px-3.5 py-1.5 rounded-lg font-bold ${
                state.activeTab === 'todo' ? 'bg-white text-amber-800 shadow-sm' : 'text-slate-600'
              }">
                À traiter (${todoTasks.length})
              </button>
              <button type="button" data-queue-tab="done" class="px-3.5 py-1.5 rounded-lg font-bold ${
                state.activeTab === 'done' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
              }">
                Terminés (${doneTasks.length})
              </button>
            </div>
          </div>

          <div class="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
            <button
              type="button"
              data-person-queue="all"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                state.selectedPersonKey === 'all'
                  ? 'bg-slate-900 text-amber-300 border-amber-500/60 shadow-sm'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }"
            >
              <span>Toutes les personnes</span>
              <span class="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-700 text-[10px]">${
                state.tasks.filter((t) => t.status !== 'completed').length
              }</span>
            </button>
            ${personQueues
              .map(
                (pq) => `<button
                  type="button"
                  data-person-queue="${escapeHtml(pq.personKey)}"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    state.selectedPersonKey === pq.personKey
                      ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-amber-300'
                  }"
                >
                  <i class="fa-solid fa-user-secret text-[10px]"></i>
                  <span>${escapeHtml(pq.personPseudo)}</span>
                  <span class="px-1.5 py-0.2 rounded-full text-[10px] ${
                    pq.pendingCount > 0
                      ? 'bg-rose-500 text-white'
                      : 'bg-emerald-100 text-emerald-800'
                  }">
                    ${pq.pendingCount > 0 ? `${pq.pendingCount} att.` : `${pq.totalCount}`}
                  </span>
                </button>`
              )
              .join('')}
          </div>
        </div>

        ${
          state.queueError
            ? `<div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                ${escapeHtml(state.queueError)}
              </div>`
            : ''
        }

        ${
          displayed.length === 0
            ? `<div class="p-8 rounded-2xl bg-white border border-dashed border-slate-300 text-center text-slate-500 text-xs">
                ${
                  state.activeTab === 'todo'
                    ? 'Aucun extrait vocal en attente dans cette file pour le moment.'
                    : 'Aucune interprétation validée dans cette file.'
                }
              </div>`
            : `<div class="space-y-4">${displayed.map(renderTaskCard).join('')}</div>`
        }
      </main>
    </div>
    ${toastHtml}
  `;

  document.getElementById('interprete-logout-btn')?.addEventListener('click', () => {
    void handleSignOut();
  });

  document.getElementById('interprete-theme-btn')?.addEventListener('click', () => {
    toggleTheme();
  });

  root.querySelectorAll<HTMLButtonElement>('[data-queue-tab]').forEach((btn) => {
    btn.onclick = () => {
      const tab = btn.dataset.queueTab as 'todo' | 'done';
      if (tab) {
        state.activeTab = tab;
        render();
      }
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-person-queue]').forEach((btn) => {
    btn.onclick = () => {
      const pk = btn.dataset.personQueue || 'all';
      state.selectedPersonKey = pk;
      render();
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-toggle-chat]').forEach((btn) => {
    btn.onclick = () => {
      const taskId = btn.dataset.toggleChat;
      if (!taskId) return;
      if (state.openChatIds.has(taskId)) {
        state.openChatIds.delete(taskId);
      } else {
        state.openChatIds.add(taskId);
      }
      render();
    };
  });

  root.querySelectorAll<HTMLInputElement>('[data-interp-chat-input]').forEach((inp) => {
    inp.oninput = () => {
      const taskId = inp.dataset.interpChatInput;
      if (taskId) state.chatDrafts[taskId] = inp.value;
    };
    inp.onkeydown = (ev: KeyboardEvent) => {
      if (ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        const taskId = inp.dataset.interpChatInput;
        if (taskId) void sendInterpreterChatMessage(taskId);
      }
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-interp-chat-send]').forEach((btn) => {
    btn.onclick = () => {
      const taskId = btn.dataset.interpChatSend;
      if (taskId) void sendInterpreterChatMessage(taskId);
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-claim-task]').forEach((btn) => {
    btn.onclick = () => {
      const taskId = btn.dataset.claimTask;
      if (taskId) void claimTask(taskId);
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-validate-task]').forEach((btn) => {
    btn.onclick = () => {
      const taskId = btn.dataset.validateTask;
      if (taskId) void validateTask(taskId);
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-speed-task]').forEach((btn) => {
    btn.onclick = () => {
      const taskId = btn.dataset.speedTask;
      const rate = Number(btn.dataset.speedRate || '1');
      if (!taskId || Number.isNaN(rate)) return;
      state.playbackSpeeds[taskId] = rate;
      render();
      const refreshedAudio = root.querySelector<HTMLAudioElement>(
        `audio[data-audio-task="${CSS.escape(taskId)}"]`
      );
      if (refreshedAudio) {
        refreshedAudio.playbackRate = rate;
      }
    };
  });

  root.querySelectorAll<HTMLAudioElement>('audio[data-audio-task]').forEach((audioEl) => {
    const taskId = audioEl.dataset.audioTask;
    if (taskId && state.playbackSpeeds[taskId]) {
      audioEl.playbackRate = state.playbackSpeeds[taskId];
    }
  });

  root
    .querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('[data-draft-field][data-draft-task]')
    .forEach((el) => {
      el.addEventListener('input', () => {
        const taskId = el.dataset.draftTask;
        const field = el.dataset.draftField as keyof TaskDraft | undefined;
        if (!taskId || !field) return;
        const existing = state.drafts[taskId] || {
          rawTranscript: '',
          translation: '',
          nuanceNotes: '',
        };
        existing[field] = el.value;
        state.drafts[taskId] = existing;
      });
    });
}

if (auth) {
  onAuthStateChanged(auth, (user) => {
    state.user = user;
    if (!user) {
      detachDataListeners();
      state.authReady = true;
      render();
      return;
    }
    attachUserAccessWatcher(user);
  });
} else {
  state.authReady = true;
  state.authError = 'Configuration Firebase manquante.';
  render();
}
