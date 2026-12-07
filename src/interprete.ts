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
  query,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';

type UserRole = 'praticien' | 'interprete' | 'admin';
type AccountStatus = 'pending' | 'approved' | 'rejected';
type TaskStatus = 'pending' | 'in_progress' | 'completed';

const BOOTSTRAP_ADMIN_EMAIL = 'rindrarabehanta@gmail.com';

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
  createdAt: string;
  completedBy?: string;
  completedAt?: string;
}

interface TaskDraft {
  rawTranscript: string;
  translation: string;
  nuanceNotes: string;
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
  status: AccountStatus;
  displayName: string;
  activeTab: 'todo' | 'done';
  tasks: AnonymizedTask[];
  drafts: Record<string, TaskDraft>;
  playbackSpeeds: Record<string, number>;
  savingIds: Set<string>;
  authError: string;
  queueError: string;
  toastMessage: string;
}

const state: InterpreterAppState = {
  authReady: false,
  user: null,
  role: 'praticien',
  status: 'pending',
  displayName: '',
  activeTab: 'todo',
  tasks: [],
  drafts: {},
  playbackSpeeds: {},
  savingIds: new Set(),
  authError: '',
  queueError: '',
  toastMessage: '',
};

let unsubUserDoc: Unsubscribe | null = null;
let unsubTasks: Unsubscribe | null = null;
let presenceTimer: ReturnType<typeof setInterval> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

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
  if (state.status !== 'approved' || (state.role !== 'interprete' && state.role !== 'admin')) return;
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
  if (state.status !== 'approved' || (state.role !== 'interprete' && state.role !== 'admin')) return;
  void publishInterpreterPresence(true);
  presenceTimer = setInterval(() => {
    if (!document.hidden) {
      void publishInterpreterPresence(true);
    }
  }, 35000);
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
  state.tasks = [];
  state.queueError = '';
}

function subscribeToTasks(): void {
  if (unsubTasks) {
    unsubTasks();
    unsubTasks = null;
  }
  if (!db || !state.user) return;
  if (state.status !== 'approved' || (state.role !== 'interprete' && state.role !== 'admin')) {
    state.tasks = [];
    return;
  }

  const qTasks = query(collection(db, 'interpretation_tasks'), limit(50));
  unsubTasks = onSnapshot(
    qTasks,
    (snap) => {
      const next: AnonymizedTask[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const rawStatus = String(data.status || 'pending');
          const status: TaskStatus =
            rawStatus === 'completed' || rawStatus === 'in_progress' ? rawStatus : 'pending';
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
            createdAt: String(data.createdAt || ''),
            completedBy: typeof data.completedBy === 'string' ? data.completedBy : '',
            completedAt: typeof data.completedAt === 'string' ? data.completedAt : '',
          };
        })
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      next.forEach((task) => {
        if (!state.drafts[task.id]) {
          state.drafts[task.id] = {
            rawTranscript: task.rawTranscript,
            translation: task.translation,
            nuanceNotes: task.nuanceNotes,
          };
        } else if (task.status === 'completed') {
          state.drafts[task.id] = {
            rawTranscript: task.rawTranscript,
            translation: task.translation,
            nuanceNotes: task.nuanceNotes,
          };
        }
      });

      state.tasks = next;
      state.queueError = '';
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
        state.status = isVerifiedBootstrapAdmin ? 'approved' : 'pending';
        state.displayName = user.email || 'Compte';
      } else {
        const d = snap.data() as Record<string, unknown>;
        const rawRole = String(d.role || 'praticien');
        state.role = isVerifiedBootstrapAdmin
          ? 'admin'
          : rawRole === 'interprete' || rawRole === 'admin'
          ? rawRole
          : 'praticien';
        const rawStatus = String(d.status || 'pending');
        state.status = isVerifiedBootstrapAdmin
          ? 'approved'
          : rawStatus === 'approved' || rawStatus === 'rejected'
          ? rawStatus
          : 'pending';
        state.displayName = String(
          d.nom || d.pseudo || d.displayName || d.email || user.email || 'Interprète'
        );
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
  state.status = 'pending';
  state.drafts = {};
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
        <div class="space-y-0.5 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-bold text-slate-900 text-sm">${escapeHtml(task.questionContext)}</span>
            ${badgeHtml}
          </div>
          <p class="text-[11px] text-slate-500">
            Reçu le ${escapeHtml(formatDateFr(task.createdAt))} · Durée : ${task.durationSec || 0}s · Ticket anonymisé
          </p>
        </div>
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
      <div class="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-amber-50 via-white to-slate-100">
        <div class="w-full max-w-md bg-white rounded-3xl shadow-xl border border-amber-200 p-6 sm:p-8 space-y-5">
          <div class="text-center space-y-2">
            <div class="w-12 h-12 mx-auto rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center text-xl">
              <i class="fa-solid fa-headset"></i>
            </div>
            <h1 class="text-xl font-extrabold text-slate-900">MedObs — Espace Interprète</h1>
            <p class="text-xs text-slate-500 leading-relaxed">
              Portail strictement cloisonné réservé aux interprètes agréés. Aucun dossier patient ni identité nominative n&apos;est accessible ici.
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
            Vous êtes praticien hospitalier ? <a href="/" class="text-sky-700 font-bold hover:underline">Accéder à MedObs Clinique</a>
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
        <div class="w-full max-w-md bg-white rounded-3xl shadow-lg border border-slate-200 p-6 space-y-4 text-center">
          <div class="w-12 h-12 mx-auto rounded-2xl ${
            isRejected ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
          } flex items-center justify-center text-xl">
            <i class="fa-solid ${isRejected ? 'fa-ban' : 'fa-hourglass-half'}"></i>
          </div>
          <h1 class="text-lg font-extrabold text-slate-900">
            ${isRejected ? 'Accès refusé' : "Compte en attente d'approbation"}
          </h1>
          <p class="text-xs text-slate-600 leading-relaxed">
            ${
              isRejected
                ? 'Votre demande d’accès interprète n’a pas été approuvée par l’administrateur.'
                : 'Votre compte doit être validé avec le rôle « Interprète » par l’administrateur avant d’accéder aux extraits vocaux.'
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

  if (state.role !== 'interprete' && state.role !== 'admin') {
    root.innerHTML = `
      <div class="min-h-screen flex items-center justify-center p-4 bg-slate-50">
        <div class="w-full max-w-md bg-white rounded-3xl shadow-lg border border-slate-200 p-6 space-y-4 text-center">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center text-xl">
            <i class="fa-solid fa-user-doctor"></i>
          </div>
          <h1 class="text-lg font-extrabold text-slate-900">Portail réservé aux interprètes</h1>
          <p class="text-xs text-slate-600 leading-relaxed">
            Votre compte est approuvé avec le rôle <strong>${escapeHtml(state.role)}</strong>. Utilisez l&apos;interface clinique principale MedObs.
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

  const todoTasks = state.tasks.filter((t) => t.status !== 'completed');
  const doneTasks = state.tasks.filter((t) => t.status === 'completed');
  const displayed = state.activeTab === 'todo' ? todoTasks : doneTasks;

  root.innerHTML = `
    <div class="min-h-screen flex flex-col bg-slate-50">
      <header class="bg-amber-800 text-white shadow-sm sticky top-0 z-30">
        <div class="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-amber-700 flex items-center justify-center text-base">
              <i class="fa-solid fa-headset"></i>
            </div>
            <div>
              <h1 class="text-sm sm:text-base font-extrabold leading-tight">MedObs · Espace Interprète Cloisonné</h1>
              <p class="text-[11px] text-amber-100">
                ${escapeHtml(state.displayName)} · Rôle : ${escapeHtml(state.role)} · Extraits anonymisés uniquement
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            ${
              state.role === 'admin'
                ? '<a href="/" class="px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-600 text-xs font-bold"><i class="fa-solid fa-shield-halved mr-1"></i> Retour Admin</a>'
                : ''
            }
            <button id="interprete-logout-btn" type="button" class="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold">
              <i class="fa-solid fa-right-from-bracket mr-1"></i> Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main class="flex-1 max-w-5xl w-full mx-auto px-4 py-5 space-y-4">
        <div class="bg-white rounded-2xl border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div class="space-y-0.5 text-xs text-slate-600">
            <p class="font-bold text-slate-900">
              <i class="fa-solid fa-lock text-amber-600 mr-1"></i> Cloisonnement actif (traitement en différé)
            </p>
            <p>
              Vous ne consultez que les extraits vocaux envoyés manuellement par les praticiens, sans aucune donnée d&apos;identité patient.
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
                    ? 'Aucun extrait vocal en attente dans la file pour le moment.'
                    : 'Aucune interprétation validée récemment.'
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

  root.querySelectorAll<HTMLButtonElement>('[data-queue-tab]').forEach((btn) => {
    btn.onclick = () => {
      const tab = btn.dataset.queueTab as 'todo' | 'done';
      if (tab) {
        state.activeTab = tab;
        render();
      }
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
      const audioEl = root.querySelector<HTMLAudioElement>(
        `audio[data-audio-task="${CSS.escape(taskId)}"]`
      );
      if (audioEl) {
        audioEl.playbackRate = rate;
      }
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
