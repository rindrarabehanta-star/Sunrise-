import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type Auth,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import {
  collection,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  query,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { cleanupVoiceOnSessionExit } from './bilingualInterrogatoire';
import type {
  AccountNature,
  AccountProfile,
  AccountStatus,
  GroupRecord,
  PatientRecord,
  PediatrieSubPole,
  RequestedAccessRole,
  StageHistoryEntry,
  StageId,
  StudentOrigin,
  UserRole,
} from './types';
import {
  $,
  $input,
  STORAGE_KEYS,
  safeJsonParse,
  setHidden,
  setText,
  setValue,
  showToast,
} from './utils';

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

function isBrowserOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

try {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  try {
    db = initializeFirestore(app, {
      experimentalForceLongPolling: true,
    });
  } catch {
    db = getFirestore(app);
  }
  if (db && !isBrowserOnline()) {
    void disableNetwork(db).catch(() => {});
  }
} catch (e) {
  console.warn('Mode local de secours activé :', e);
}

export interface ProfileSyncDiagnostic {
  status: 'idle' | 'ok' | 'permission-denied' | 'error';
  errorCode: string;
  errorMessage: string;
  lastSyncAt: number;
}

export const BOOTSTRAP_ADMIN_EMAIL = 'rindrarabehanta@gmail.com';

export interface AuthCallbacks {
  onPatientsMerged: (patients: PatientRecord[]) => void;
  onGroupsUpdated: (groups: GroupRecord[]) => void;
  onAuthReady: (user: User | null) => void;
  onAccessGateChanged?: (gate: {
    allowed: boolean;
    role: UserRole;
    accountNature: AccountNature;
    status: AccountStatus;
    isAdmin: boolean;
  }) => void;
  onProfileSynced?: (diag: ProfileSyncDiagnostic) => void;
  onSwitchView: (view: 'stages' | 'rooms' | 'list' | 'form' | 'admin') => void;
  getExportSnapshot: () => {
    patients: PatientRecord[];
    groups: GroupRecord[];
    roomsCatalog: unknown[];
  };
}

let callbacks: AuthCallbacks | null = null;
let unsubscribeOwn: Unsubscribe | null = null;
let unsubscribeShared: Unsubscribe | null = null;
let unsubscribePublic: Unsubscribe | null = null;
let unsubscribeGroups: Unsubscribe | null = null;
let unsubscribeSelfUserDoc: Unsubscribe | null = null;
let presenceTimer: ReturnType<typeof setInterval> | null = null;
let offlineMode = false;
let currentAuthGate: {
  allowed: boolean;
  role: UserRole;
  accountNature: AccountNature;
  status: AccountStatus;
  isAdmin: boolean;
  aiEnabled: boolean;
} = {
  allowed: false,
  role: 'praticien',
  accountNature: 'etudiant',
  status: 'pending',
  isAdmin: false,
  aiEnabled: false,
};
let profileSyncState: ProfileSyncDiagnostic = {
  status: 'idle',
  errorCode: '',
  errorMessage: '',
  lastSyncAt: 0,
};

export function getProfileSyncDiagnostic(): ProfileSyncDiagnostic {
  return { ...profileSyncState };
}

export function isUserCurrentlyOnline(isOnline?: boolean, lastSeenMs?: number): boolean {
  if (!isOnline || !lastSeenMs) return false;
  return Date.now() - lastSeenMs < 2 * 60 * 1000;
}

let accountProfile: AccountProfile = safeJsonParse<AccountProfile>(
  localStorage.getItem(STORAGE_KEYS.accountProfile),
  { displayName: '', pseudo: '', matricule: '', backupEmail: '', mode: 'local' }
);

export function normalizeMatricule(raw: string): string {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function formatPseudoMatriculeLabel(
  pseudo?: string,
  matricule?: string,
  fallback = 'Clinicien'
): string {
  const cleanPseudo = String(pseudo || '').trim();
  const safePseudo = cleanPseudo && !cleanPseudo.includes('@') ? cleanPseudo : '';
  const mat = normalizeMatricule(matricule || '');
  if (mat && safePseudo) return `${mat} · ${safePseudo}`;
  if (mat) return mat;
  if (safePseudo) return safePseudo;
  return fallback;
}

export function resolveAccountNature(rawNature: unknown, role: UserRole): AccountNature {
  if (rawNature === 'etudiant' || rawNature === 'interprete' || rawNature === 'les_deux') {
    return rawNature;
  }
  if (role === 'interprete') return 'interprete';
  if (role === 'admin') return 'les_deux';
  return 'etudiant';
}

export function formatAccountNatureLabel(nature: AccountNature): string {
  if (nature === 'les_deux') return 'Les deux (Étudiant & Interprète)';
  if (nature === 'interprete') return 'Interprète MG ↔ FR';
  return 'Étudiant / Praticien';
}

export function getAccountProfile(): AccountProfile {
  return accountProfile;
}

export function getCurrentStudentOrigin(): StudentOrigin {
  return accountProfile?.studentOrigin === 'etranger' ? 'etranger' : 'malagasy';
}

export function getCurrentAccountNature(): AccountNature {
  if (offlineMode || !auth?.currentUser) return 'etudiant';
  return currentAuthGate.accountNature || resolveAccountNature(accountProfile?.accountNature, currentAuthGate.role);
}

export function getCurrentUserPseudoOnly(): string {
  const raw = String(accountProfile?.pseudo || '').trim();
  if (raw && !raw.includes('@')) return raw.slice(0, 80);
  return 'Étudiant anonyme';
}

export function isCurrentUserApprovedAdmin(): boolean {
  if (offlineMode || !auth?.currentUser) return false;
  return currentAuthGate.allowed && currentAuthGate.isAdmin;
}

export function isCurrentUserInterpreterPortalAllowed(): boolean {
  if (offlineMode || !auth?.currentUser) return false;
  if (currentAuthGate.isAdmin) return true;
  if (currentAuthGate.status !== 'approved') return false;
  return (
    currentAuthGate.role === 'interprete' ||
    currentAuthGate.accountNature === 'interprete' ||
    currentAuthGate.accountNature === 'les_deux'
  );
}

export function isCurrentUserAiEnabled(): boolean {
  if (offlineMode || !auth?.currentUser) return false;
  return (
    currentAuthGate.isAdmin ||
    (currentAuthGate.allowed &&
      currentAuthGate.status === 'approved' &&
      currentAuthGate.aiEnabled)
  );
}

export async function getFirebaseIdToken(): Promise<string> {
  const user = auth?.currentUser;
  if (!user || offlineMode || !isBrowserOnline()) return '';
  try {
    return await user.getIdToken();
  } catch {
    return '';
  }
}

export function isCurrentUserApprovedClinical(): boolean {
  if (offlineMode) return true;
  if (!auth?.currentUser) return false;
  return (
    currentAuthGate.allowed &&
    currentAuthGate.status === 'approved' &&
    (currentAuthGate.role === 'praticien' ||
      currentAuthGate.role === 'admin' ||
      currentAuthGate.accountNature === 'etudiant' ||
      currentAuthGate.accountNature === 'les_deux')
  );
}

export function isOfflineMode(): boolean {
  return offlineMode || !db || !auth?.currentUser || !isBrowserOnline();
}

export function getOrCreateDeviceId(): string {
  let devId = localStorage.getItem(STORAGE_KEYS.deviceId);
  if (!devId) {
    devId = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    localStorage.setItem(STORAGE_KEYS.deviceId, devId);
  }
  return devId;
}

export function getCurrentAuthorLabel(): string {
  return formatPseudoMatriculeLabel(
    accountProfile?.pseudo || '',
    accountProfile?.matricule || '',
    'Utilisateur local'
  );
}

export function getActiveUserId(): string {
  return auth?.currentUser?.uid || 'local_user';
}

export function buildAuthEmailFromInput(matriculeRaw: string, backupEmailRaw: string): string {
  const cleanEmail = String(backupEmailRaw || '').trim().toLowerCase();
  if (cleanEmail && cleanEmail.includes('@') && !cleanEmail.endsWith('@medobs.local')) {
    return cleanEmail;
  }
  const mat = normalizeMatricule(matriculeRaw);
  if (!mat) return cleanEmail;
  const slug = mat.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return `${slug || 'user'}@medobs.local`;
}

export function updateAccountHeaderUI(user: User | null = null): void {
  const activeUser = user || auth?.currentUser || null;
  const savedPseudo = (accountProfile?.pseudo || '').trim();
  const savedMat = normalizeMatricule(accountProfile?.matricule || '');
  const roleBadge = $('header-role-pill');

  if (activeUser && !offlineMode) {
    setText('header-account-label', formatPseudoMatriculeLabel(savedPseudo, savedMat, 'Compte'));
    setText('sync-status', isBrowserOnline() ? 'Cloud actif' : 'Hors-ligne');
    if (roleBadge) {
      const isAdmin = currentAuthGate.isAdmin;
      const nature = currentAuthGate.accountNature;
      const pillText = isAdmin
        ? 'Admin'
        : nature === 'les_deux'
        ? 'Étudiant & Interprète'
        : nature === 'interprete'
        ? 'Interprète'
        : 'Utilisateur';
      roleBadge.textContent = pillText;
      roleBadge.className = isAdmin
        ? 'hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400/20 text-amber-200 border border-amber-300/40'
        : nature === 'les_deux'
        ? 'hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-400/20 text-indigo-100 border border-indigo-300/35'
        : 'hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/15 text-sky-100 border border-white/20';
    }
  } else {
    setText('header-account-label', formatPseudoMatriculeLabel(savedPseudo, savedMat, 'Mode Local'));
    setText('sync-status', 'Mode Local');
    if (roleBadge) {
      roleBadge.textContent = 'Local';
      roleBadge.className =
        'hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/15 text-slate-100 border border-white/20';
    }
  }
}

export function openAccountModal(): void {
  const activeUser = auth?.currentUser || null;
  const savedPseudo = (accountProfile?.pseudo || '').trim();
  const savedMat = normalizeMatricule(accountProfile?.matricule || '');
  const savedBackupEmail = accountProfile?.backupEmail || '';
  const devId = getOrCreateDeviceId();
  const identityLabel = formatPseudoMatriculeLabel(savedPseudo, savedMat, 'Pseudonyme non défini');
  const isCloud = Boolean(activeUser && !offlineMode);
  const isAdmin = isCloud && currentAuthGate.isAdmin;
  const nature: AccountNature = isCloud
    ? currentAuthGate.accountNature
    : 'etudiant';
  const natureLabel = formatAccountNatureLabel(nature);

  if (isCloud && activeUser) {
    setText('account-current-email', identityLabel);
    setText('account-current-matricule', `Matricule : ${savedMat || 'Non défini'} · Pseudo : ${savedPseudo || 'Non défini'}`);
    setText('account-current-uid', `UID : ${activeUser.uid} · Appareil : ${devId}`);
  } else {
    setText('account-current-email', `${identityLabel} (Mode Local / Hors-ligne)`);
    setText('account-current-matricule', `Matricule : ${savedMat || 'Non défini'} · Pseudo : ${savedPseudo || 'Non défini'}`);
    setText('account-current-uid', `UID : local_user · Appareil : ${devId}`);
  }

  const typeBadgeEl = $('account-type-badge');
  if (typeBadgeEl) {
    if (!isCloud) {
      typeBadgeEl.textContent = 'Mode Local (Hors-ligne)';
      typeBadgeEl.className =
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-200 text-slate-700';
    } else if (isAdmin) {
      typeBadgeEl.textContent = 'Administrateur';
      typeBadgeEl.className =
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300';
    } else {
      typeBadgeEl.textContent = 'Utilisateur simple (Standard)';
      typeBadgeEl.className =
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-900 border border-sky-200';
    }
  }

  const natureBadgeEl = $('account-nature-badge');
  if (natureBadgeEl) {
    natureBadgeEl.textContent = `Nature : ${natureLabel}`;
    natureBadgeEl.className =
      nature === 'les_deux'
        ? 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-200'
        : nature === 'interprete'
        ? 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200'
        : 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200';
  }

  const statusBadgeEl = $('account-status-badge');
  if (statusBadgeEl) {
    if (!isCloud) {
      statusBadgeEl.textContent = 'Session hors-ligne';
      statusBadgeEl.className =
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600';
    } else {
      const statusTxt =
        currentAuthGate.status === 'approved'
          ? 'Approuvé'
          : currentAuthGate.status === 'rejected'
          ? 'Refusé'
          : 'En attente';
      const aiTxt = isCurrentUserAiEnabled() ? 'IA active' : 'IA non activée';
      statusBadgeEl.textContent = `${statusTxt} · ${aiTxt}`;
      statusBadgeEl.className =
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200';
    }
  }

  setHidden('account-interpreter-portal-wrap', !isCurrentUserInterpreterPortalAllowed());
  setValue('account-requested-nature', accountProfile?.requestedNature || nature);
  setValue('account-display-name', savedPseudo);
  setValue('account-recovery-email', savedBackupEmail);
  setValue('account-student-origin', getCurrentStudentOrigin());
  setValue('account-current-password', '');
  setValue('account-new-password', '');

  setHidden('account-modal', false);
}

export function closeAccountModal(): void {
  setHidden('account-modal', true);
}

export function switchToLoginScreen(): void {
  closeAccountModal();
  setHidden('app-container', true);
  setHidden('auth-screen', false);
}

function saveProfileLocal(partial: Partial<AccountProfile>): void {
  accountProfile = {
    ...accountProfile,
    ...partial,
  };
  localStorage.setItem(STORAGE_KEYS.accountProfile, JSON.stringify(accountProfile));
}

export async function saveStageProfileToLocalAndCloud(payload: {
  currentStageId: StageId | '';
  currentStageName: string;
  currentStageSubPole: PediatrieSubPole | '';
  stageStartDate: string;
  stageEndDate: string;
  validatedStageId?: StageId | '';
  stageHistory?: StageHistoryEntry[];
  personalizedStages: StageId[];
}): Promise<void> {
  saveProfileLocal(payload);
  if (auth?.currentUser && !offlineMode) {
    await syncUserProfile(auth.currentUser);
  }
}

export async function handleUpdateDisplayName(): Promise<void> {
  const pseudoVal = ($input('account-display-name')?.value || '').trim();
  if (!pseudoVal) {
    showToast('Saisissez un pseudonyme clinique');
    return;
  }
  if (pseudoVal.includes('@')) {
    showToast("Évitez d'utiliser une adresse e-mail comme pseudonyme");
    return;
  }
  saveProfileLocal({ pseudo: pseudoVal, displayName: pseudoVal });
  updateAccountHeaderUI();
  openAccountModal();
  if (auth?.currentUser && !offlineMode) {
    await syncUserProfile(auth.currentUser, { forceDevice: true });
  }
  showToast('Pseudonyme enregistré');
}

export async function handleUpdateRecoveryEmail(): Promise<void> {
  const emailVal = ($input('account-recovery-email')?.value || '').trim().toLowerCase();
  if (!emailVal || !emailVal.includes('@')) {
    showToast('Saisissez une adresse e-mail valide');
    return;
  }
  saveProfileLocal({ backupEmail: emailVal });
  openAccountModal();
  if (auth?.currentUser && !offlineMode) {
    await syncUserProfile(auth.currentUser, { forceDevice: true });
  }
  showToast('E-mail de secours enregistré');
}

export async function handleUpdateStudentOrigin(): Promise<void> {
  const selectEl = $('account-student-origin') as HTMLSelectElement | null;
  const nextOrigin: StudentOrigin = selectEl?.value === 'etranger' ? 'etranger' : 'malagasy';
  saveProfileLocal({ studentOrigin: nextOrigin });
  openAccountModal();
  if (auth?.currentUser && !offlineMode) {
    await syncUserProfile(auth.currentUser, { forceDevice: true });
  }
  callbacks?.onProfileSynced?.(getProfileSyncDiagnostic());
  showToast(
    nextOrigin === 'etranger'
      ? 'Profil Étranger activé : aide bilingue MG ↔ FR et interprètes visibles.'
      : 'Profil Malagasy activé : l’aide interprète reste facultative.'
  );
}

export async function handleUpdateRequestedNature(): Promise<void> {
  const selectEl = $('account-requested-nature') as HTMLSelectElement | null;
  const rawVal = selectEl?.value || 'etudiant';
  const nextNature: AccountNature =
    rawVal === 'interprete' || rawVal === 'les_deux' ? rawVal : 'etudiant';
  const nextReqRole: RequestedAccessRole = nextNature === 'interprete' ? 'interprete' : 'praticien';
  saveProfileLocal({ requestedNature: nextNature, requestedRole: nextReqRole });

  const user = auth?.currentUser;
  if (!db || !user || offlineMode || !isBrowserOnline()) {
    openAccountModal();
    showToast('Préférence enregistrée localement.');
    return;
  }

  try {
    if (currentAuthGate.isAdmin) {
      await setDoc(
        doc(db, 'users', user.uid),
        {
          accountNature: nextNature,
          requestedNature: nextNature,
          requestedRole: nextReqRole,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      saveProfileLocal({ accountNature: nextNature });
      currentAuthGate.accountNature = nextNature;
      updateAccountHeaderUI(user);
      setHidden('header-interpreter-portal-btn', !isCurrentUserInterpreterPortalAllowed());
      openAccountModal();
      showToast(`Nature du compte mise à jour : ${formatAccountNatureLabel(nextNature)}`);
    } else {
      await setDoc(
        doc(db, 'users', user.uid),
        {
          requestedNature: nextNature,
          requestedRole: nextReqRole,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      openAccountModal();
      showToast(`Demande enregistrée (${formatAccountNatureLabel(nextNature)}) — l’administrateur doit la valider.`);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    showToast(`Mise à jour impossible : ${msg}`);
  }
}

export async function handleSendResetForCurrentUser(): Promise<void> {
  const savedBackup = (accountProfile?.backupEmail || '').trim();
  const userEmail =
    auth?.currentUser?.email && !auth.currentUser.email.endsWith('@medobs.local')
      ? auth.currentUser.email
      : '';
  const email = savedBackup || userEmail;

  if (!email) {
    showToast("Renseignez d'abord un e-mail de secours");
    return;
  }
  if (!auth) {
    showToast('Service de réinitialisation indisponible hors-ligne');
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showToast(`Lien de réinitialisation envoyé à ${email}`);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    showToast(`Erreur envoi e-mail : ${msg}`);
  }
}

export async function handleChangePassword(): Promise<void> {
  const currentPwd = $input('account-current-password')?.value || '';
  const newPwd = $input('account-new-password')?.value || '';
  const user = auth?.currentUser;

  if (!user || !user.email) {
    showToast('Connectez-vous à un compte Firebase pour changer le mot de passe');
    return;
  }
  if (!currentPwd || newPwd.length < 6) {
    showToast('Mot de passe actuel requis et nouveau mot de passe (min. 6 caractères)');
    return;
  }

  try {
    const credential = EmailAuthProvider.credential(user.email, currentPwd);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPwd);
    setValue('account-current-password', '');
    setValue('account-new-password', '');
    showToast('Mot de passe mis à jour avec succès');
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      showToast('Mot de passe actuel incorrect');
    } else {
      showToast('Impossible de modifier le mot de passe');
    }
  }
}

export function exportLocalBackupJSON(): void {
  const snapshot = callbacks?.getExportSnapshot() || { patients: [], groups: [], roomsCatalog: [] };
  const payload = {
    exportedAt: new Date().toISOString(),
    accountProfile,
    deviceId: getOrCreateDeviceId(),
    ...snapshot,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `medobs_sauvegarde_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Sauvegarde JSON téléchargée');
}

async function checkMatriculeUniqueness(matricule: string): Promise<boolean> {
  if (!db || !matricule || !isBrowserOnline()) return true;
  try {
    const snap = await getDocs(query(collection(db, 'users'), where('matricule', '==', matricule)));
    return snap.empty;
  } catch {
    return true;
  }
}

async function validateOrClaimSingleDevice(
  user: User,
  forceDevice = false
): Promise<{ ok: boolean; devId?: string; reason?: string }> {
  const devId = getOrCreateDeviceId();
  const localLockKey = `medobs_active_device_${user.uid}`;
  const localLockedDev = localStorage.getItem(localLockKey);

  if (!db || !isBrowserOnline()) {
    if (localLockedDev && localLockedDev !== devId && !forceDevice) {
      return {
        ok: false,
        reason: `Ce compte est déjà actif sur un autre appareil. Cochez "Transférer la session sur cet appareil" pour basculer.`,
      };
    }
    localStorage.setItem(localLockKey, devId);
    return { ok: true, devId };
  }

  try {
    const userSnap = await getDoc(doc(db, 'users', user.uid));
    const existingDoc = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : undefined;
    const remoteDev = typeof existingDoc?.activeDeviceId === 'string' ? existingDoc.activeDeviceId : '';
    const lastSeenStr = typeof existingDoc?.lastDevicePingAt === 'string' ? existingDoc.lastDevicePingAt : '';
    const lastSeen = lastSeenStr ? new Date(lastSeenStr).getTime() : 0;
    const isRecent = lastSeen > 0 && Date.now() - lastSeen < 15 * 60 * 1000;

    if (remoteDev && remoteDev !== devId && isRecent && !forceDevice) {
      return {
        ok: false,
        reason:
          "Compte déjà actif sur un autre appareil. Cochez 'Transférer la session sur cet appareil' pour prendre la main ici.",
      };
    }
    localStorage.setItem(localLockKey, devId);
    return { ok: true, devId };
  } catch {
    if (localLockedDev && localLockedDev !== devId && !forceDevice) {
      return {
        ok: false,
        reason:
          "Ce compte est déjà lié à un autre appareil. Cochez 'Transférer la session sur cet appareil' pour basculer.",
      };
    }
    localStorage.setItem(localLockKey, devId);
    return { ok: true, devId };
  }
}

function sanitizeStageHistory(raw?: StageHistoryEntry[]): StageHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => ({
    id: String(item.id || ''),
    stageId: item.stageId,
    stageName: String(item.stageName || ''),
    subPole: item.subPole || '',
    startDate: String(item.startDate || ''),
    endDate: String(item.endDate || ''),
    validatedAt: String(item.validatedAt || ''),
    withdrawnAt: String(item.withdrawnAt || ''),
    status: item.status === 'withdrawn' ? 'withdrawn' : 'active',
  }));
}

async function ensureInitialUserDocument(user: User): Promise<{
  role: UserRole;
  accountNature: AccountNature;
  status: AccountStatus;
  aiEnabled: boolean;
  createdAt: string;
}> {
  const isVerifiedBootstrapAdmin =
    (user.email || '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && Boolean(user.emailVerified);
  const defaultRole: UserRole = isVerifiedBootstrapAdmin ? 'admin' : 'praticien';
  const defaultNature: AccountNature = isVerifiedBootstrapAdmin ? 'les_deux' : 'etudiant';
  const defaultStatus: AccountStatus = isVerifiedBootstrapAdmin ? 'approved' : 'pending';
  const defaultAiEnabled = isVerifiedBootstrapAdmin;
  const nowIso = new Date().toISOString();

  if (!db || !isBrowserOnline()) {
    return {
      role: defaultRole,
      accountNature: defaultNature,
      status: defaultStatus,
      aiEnabled: defaultAiEnabled,
      createdAt: nowIso,
    };
  }

  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const savedMat = normalizeMatricule(accountProfile?.matricule || '');
      const savedBackupEmail = (accountProfile?.backupEmail || '').trim().toLowerCase();
      const savedPseudo = (accountProfile?.pseudo || '').trim();
      const safePseudo = savedPseudo && !savedPseudo.includes('@') ? savedPseudo : '';
      const displayName = safePseudo || savedMat || user.email?.split('@')[0] || 'Utilisateur';
      const studentOrigin: StudentOrigin =
        accountProfile?.studentOrigin === 'etranger' ? 'etranger' : 'malagasy';
      const requestedNature: AccountNature =
        accountProfile?.requestedNature === 'interprete' || accountProfile?.requestedNature === 'les_deux'
          ? accountProfile.requestedNature
          : accountProfile?.requestedRole === 'interprete'
          ? 'interprete'
          : 'etudiant';
      const requestedRole: RequestedAccessRole =
        requestedNature === 'interprete' ? 'interprete' : 'praticien';
      const nowMs = Date.now();
      await setDoc(ref, {
        uid: user.uid,
        email: (user.email || '').toLowerCase(),
        backupEmail:
          savedBackupEmail ||
          (user.email && !user.email.endsWith('@medobs.local') ? user.email.toLowerCase() : ''),
        matricule: savedMat,
        pseudo: safePseudo,
        displayName,
        nom: displayName,
        role: defaultRole,
        accountNature: defaultNature,
        status: defaultStatus,
        aiEnabled: defaultAiEnabled,
        studentOrigin,
        requestedRole,
        requestedNature,
        createdAt: nowIso,
        updatedAt: nowIso,
        isOnline: false,
        lastSeenMs: nowMs,
      });
      return {
        role: defaultRole,
        accountNature: defaultNature,
        status: defaultStatus,
        aiEnabled: defaultAiEnabled,
        createdAt: nowIso,
      };
    }
    const d = snap.data() as Record<string, unknown>;
    const rawRole = String(d.role || 'praticien');
    const role: UserRole =
      isVerifiedBootstrapAdmin
        ? 'admin'
        : rawRole === 'admin' || rawRole === 'interprete'
        ? rawRole
        : 'praticien';
    const accountNature = resolveAccountNature(d.accountNature, role);
    const rawStatus = String(d.status || 'pending');
    const status: AccountStatus =
      isVerifiedBootstrapAdmin
        ? 'approved'
        : rawStatus === 'approved' || rawStatus === 'rejected'
        ? rawStatus
        : 'pending';
    const aiEnabled =
      isVerifiedBootstrapAdmin || (role === 'admin' && status === 'approved')
        ? true
        : Boolean(d.aiEnabled);
    return {
      role,
      accountNature,
      status,
      aiEnabled,
      createdAt: typeof d.createdAt === 'string' ? d.createdAt : nowIso,
    };
  } catch {
    return {
      role: defaultRole,
      accountNature: defaultNature,
      status: defaultStatus,
      aiEnabled: defaultAiEnabled,
      createdAt: nowIso,
    };
  }
}

export async function syncUserProfile(
  user: User,
  opts: { forceDevice?: boolean } = {}
): Promise<{ ok: boolean; errorCode?: string; errorMessage?: string }> {
  if (!db || !user || !isBrowserOnline()) {
    return { ok: false, errorCode: 'no-db', errorMessage: 'Firestore indisponible ou hors-ligne' };
  }
  if (currentAuthGate.status !== 'approved') {
    return { ok: false, errorCode: 'pending-approval', errorMessage: 'Compte en attente de validation administrateur' };
  }
  try {
    const devId = getOrCreateDeviceId();
    const savedMat = normalizeMatricule(accountProfile?.matricule || '');
    const savedBackupEmail = (accountProfile?.backupEmail || '').trim().toLowerCase();
    const savedPseudo = (accountProfile?.pseudo || '').trim();
    const safePseudo = savedPseudo && !savedPseudo.includes('@') ? savedPseudo : '';
    const displayName = safePseudo || savedMat || 'Clinicien';
    const nowMs = Date.now();
    const payload = {
      uid: user.uid,
      email: (user.email || '').toLowerCase(),
      backupEmail:
        savedBackupEmail ||
        (user.email && !user.email.endsWith('@medobs.local') ? user.email.toLowerCase() : ''),
      matricule: savedMat,
      pseudo: safePseudo,
      displayName,
      nom: displayName,
      studentOrigin: getCurrentStudentOrigin(),
      currentStageId: accountProfile?.currentStageId ?? '',
      currentStageName: accountProfile?.currentStageName ?? '',
      currentStageSubPole: accountProfile?.currentStageSubPole || '',
      stageStartDate: accountProfile?.stageStartDate || '',
      stageEndDate: accountProfile?.stageEndDate || '',
      validatedStageId: accountProfile?.validatedStageId || '',
      stageHistory: sanitizeStageHistory(accountProfile?.stageHistory),
      personalizedStages: Array.isArray(accountProfile?.personalizedStages)
        ? accountProfile.personalizedStages
        : ['psychiatrie'],
      isOnline: true,
      lastSeenMs: nowMs,
      activeDeviceId: devId,
      lastDevicePingAt: new Date(nowMs).toISOString(),
      updatedAt: new Date(nowMs).toISOString(),
    };
    await setDoc(doc(db, 'users', user.uid), payload, { merge: true });
    if (opts.forceDevice) {
      localStorage.setItem(`medobs_active_device_${user.uid}`, devId);
    }
    profileSyncState = {
      status: 'ok',
      errorCode: '',
      errorMessage: '',
      lastSyncAt: nowMs,
    };
    callbacks?.onProfileSynced?.(getProfileSyncDiagnostic());
    return { ok: true };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || 'unknown';
    const message = err instanceof Error ? err.message : String(err);
    console.warn('Synchronisation profil users/{uid} impossible :', code, message);
    profileSyncState = {
      status: code.includes('permission-denied') ? 'permission-denied' : 'error',
      errorCode: code,
      errorMessage: message,
      lastSyncAt: Date.now(),
    };
    callbacks?.onProfileSynced?.(getProfileSyncDiagnostic());
    return { ok: false, errorCode: code, errorMessage: message };
  }
}

function stopPresenceHeartbeat(): void {
  if (presenceTimer) {
    clearInterval(presenceTimer);
    presenceTimer = null;
  }
}

function startPresenceHeartbeat(user: User): void {
  stopPresenceHeartbeat();
  if (!db || !user || currentAuthGate.status !== 'approved') return;
  presenceTimer = setInterval(() => {
    if (auth?.currentUser && !offlineMode && isBrowserOnline() && !document.hidden) {
      void syncUserProfile(auth.currentUser);
    }
  }, 35000);
}

async function markUserOffline(user: User | null): Promise<void> {
  stopPresenceHeartbeat();
  if (!db || !user || !isBrowserOnline() || currentAuthGate.status !== 'approved') return;
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      { isOnline: false, lastSeenMs: Date.now(), updatedAt: new Date().toISOString() },
      { merge: true }
    );
  } catch {
    // Non-blocking
  }
}

function detachListeners(): void {
  stopPresenceHeartbeat();
  [unsubscribeOwn, unsubscribeShared, unsubscribePublic, unsubscribeGroups].forEach((u) => {
    if (typeof u === 'function') u();
  });
  unsubscribeOwn = null;
  unsubscribeShared = null;
  unsubscribePublic = null;
  unsubscribeGroups = null;
}

function detachSelfUserListener(): void {
  if (typeof unsubscribeSelfUserDoc === 'function') {
    unsubscribeSelfUserDoc();
    unsubscribeSelfUserDoc = null;
  }
}

function startCloudListeners(user: User): void {
  if (!db) return;
  detachListeners();

  let ownDocs: PatientRecord[] = [];
  let sharedDocs: PatientRecord[] = [];
  let publicDocs: PatientRecord[] = [];

  const recompute = () => {
    const byId = new Map<string, PatientRecord>();
    [...publicDocs, ...sharedDocs, ...ownDocs].forEach((item) => {
      if (item?.id) byId.set(item.id, item);
    });
    const merged = Array.from(byId.values());
    callbacks?.onPatientsMerged(merged);
  };

  const qOwn = query(collection(db, 'patients_medobs'), where('ownerId', '==', user.uid));
  unsubscribeOwn = onSnapshot(
    qOwn,
    (snapshot) => {
      ownDocs = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Omit<PatientRecord, 'id'>) }));
      recompute();
    },
    () => {}
  );

  const qShared = query(collection(db, 'patients_medobs'), where('memberIds', 'array-contains', user.uid));
  unsubscribeShared = onSnapshot(
    qShared,
    (snapshot) => {
      sharedDocs = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Omit<PatientRecord, 'id'>) }));
      recompute();
    },
    () => {}
  );

  const qPublic = query(collection(db, 'patients_medobs'), where('visibility', '==', 'public'));
  unsubscribePublic = onSnapshot(
    qPublic,
    (snapshot) => {
      publicDocs = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Omit<PatientRecord, 'id'>) }));
      recompute();
    },
    () => {}
  );

  const qGroups = query(collection(db, 'groups'), where('members', 'array-contains', user.uid));
  unsubscribeGroups = onSnapshot(
    qGroups,
    (snapshot) => {
      const gList = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as Omit<GroupRecord, 'id'>) }));
      callbacks?.onGroupsUpdated(gList);
    },
    () => {}
  );
}

let networkListenersBound = false;

function applyAccessGateScreen(
  user: User,
  role: UserRole,
  accountNature: AccountNature,
  status: AccountStatus,
  aiEnabled = false
): void {
  const isClinicalApproved =
    status === 'approved' &&
    (role === 'praticien' ||
      role === 'admin' ||
      accountNature === 'etudiant' ||
      accountNature === 'les_deux');
  const isInterpreterOnlyApproved =
    status === 'approved' && role === 'interprete' && accountNature === 'interprete';
  const isAdmin = status === 'approved' && role === 'admin';
  const effectiveAiEnabled = isAdmin ? true : Boolean(aiEnabled);

  currentAuthGate = {
    allowed: isClinicalApproved,
    role,
    accountNature,
    status,
    isAdmin,
    aiEnabled: effectiveAiEnabled,
  };
  saveProfileLocal({ role, accountNature, status, aiEnabled: effectiveAiEnabled });
  updateAccountHeaderUI(user);

  setHidden('auth-screen', true);

  if (!isClinicalApproved && !isInterpreterOnlyApproved) {
    detachListeners();
    setHidden('app-container', true);
    setHidden('interpreter-redirect-screen', true);
    setHidden('pending-approval-screen', false);

    const isRejected = status === 'rejected';
    setText(
      'pending-approval-title',
      isRejected ? 'Accès refusé par l’administrateur' : 'Compte en attente de validation administrateur'
    );
    setText(
      'pending-approval-subtitle',
      isRejected
        ? 'Votre demande de compte n’a pas été approuvée. Contactez l’administrateur MedObs si vous pensez qu’il s’agit d’une erreur.'
        : 'Votre compte a bien été créé, mais l’accès aux dossiers médicaux et outils cliniques est verrouillé tant qu’un administrateur n’a pas approuvé votre profil.'
    );
    setText(
      'pending-approval-identity',
      `${accountProfile.pseudo || accountProfile.matricule || user.email || 'Utilisateur'} · UID : ${user.uid}`
    );

    const isBootstrapAdminUnverified =
      (user.email || '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && !user.emailVerified;
    setHidden('pending-verify-admin-wrap', !isBootstrapAdminUnverified);
    callbacks?.onAccessGateChanged?.(currentAuthGate);
    return;
  }

  if (isInterpreterOnlyApproved) {
    detachListeners();
    setHidden('app-container', true);
    setHidden('pending-approval-screen', true);
    setHidden('interpreter-redirect-screen', false);
    callbacks?.onAccessGateChanged?.(currentAuthGate);
    return;
  }

  // Clinical (praticien, les_deux, or admin) approved
  setHidden('pending-approval-screen', true);
  setHidden('interpreter-redirect-screen', true);
  setHidden('app-container', false);
  setHidden('header-admin-btn', !isAdmin);
  setHidden('header-interpreter-portal-btn', !isCurrentUserInterpreterPortalAllowed());
  callbacks?.onAccessGateChanged?.(currentAuthGate);
}

export async function refreshCurrentUserAccessStatus(): Promise<void> {
  const user = auth?.currentUser;
  if (!user || !db) {
    showToast('Connectez-vous d’abord à Firebase.');
    return;
  }
  try {
    await user.reload();
    const { role, accountNature, status, aiEnabled } = await ensureInitialUserDocument(user);
    applyAccessGateScreen(user, role, accountNature, status, aiEnabled);
    if (
      status === 'approved' &&
      (role === 'praticien' || role === 'admin' || accountNature === 'etudiant' || accountNature === 'les_deux')
    ) {
      await syncUserProfile(user);
      startPresenceHeartbeat(user);
      startCloudListeners(user);
      callbacks?.onSwitchView('stages');
      callbacks?.onAuthReady(user);
      showToast('Accès approuvé ! Bienvenue dans MedObs.');
    } else if (status === 'approved' && role === 'interprete') {
      showToast('Compte interprète approuvé — ouvrez l’espace isolé.');
    } else {
      showToast('Statut toujours en attente de validation.');
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    showToast(`Actualisation impossible : ${msg}`);
  }
}

export async function sendAdminVerificationEmail(): Promise<void> {
  const user = auth?.currentUser;
  if (!user) return;
  try {
    await sendEmailVerification(user);
    showToast(`Lien de vérification envoyé à ${user.email}. Cliquez dessus puis actualisez.`);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    showToast(`Envoi impossible : ${msg}`);
  }
}

export function initFirebaseAuth(cb: AuthCallbacks): void {
  callbacks = cb;
  updateAccountHeaderUI(auth?.currentUser || null);

  if (!networkListenersBound && typeof window !== 'undefined') {
    networkListenersBound = true;
    window.addEventListener('offline', () => {
      updateAccountHeaderUI(auth?.currentUser || null);
      if (db) void disableNetwork(db).catch(() => {});
    });
    window.addEventListener('online', () => {
      updateAccountHeaderUI(auth?.currentUser || null);
      if (db && !offlineMode && auth?.currentUser) {
        void enableNetwork(db)
          .then(() => {
            if (auth?.currentUser && !offlineMode && currentAuthGate.allowed) {
              void syncUserProfile(auth.currentUser);
              startCloudListeners(auth.currentUser);
              callbacks?.onAuthReady(auth.currentUser);
            }
          })
          .catch(() => {});
      }
    });
  }

  if (!auth) return;

  onAuthStateChanged(auth, async (user) => {
    detachSelfUserListener();
    if (user) {
      offlineMode = false;
      updateAccountHeaderUI(user);
      if (db) {
        if (isBrowserOnline()) {
          await enableNetwork(db).catch(() => {});
        } else {
          await disableNetwork(db).catch(() => {});
        }
      }

      const initialMeta = await ensureInitialUserDocument(user);

      if (
        db &&
        isBrowserOnline() &&
        (accountProfile.validatedStageId === undefined ||
          !accountProfile.pseudo ||
          !accountProfile.matricule)
      ) {
        try {
          const userSnap = await getDoc(doc(db, 'users', user.uid));
          if (userSnap.exists()) {
            const d = userSnap.data() as Record<string, unknown>;
            const remoteValidated = typeof d.validatedStageId === 'string' ? (d.validatedStageId as StageId | '') : '';
            const remoteCurrent = typeof d.currentStageId === 'string' ? (d.currentStageId as StageId | '') : '';
            const remoteHistory = Array.isArray(d.stageHistory) ? (d.stageHistory as StageHistoryEntry[]) : [];
            const remotePseudo = typeof d.pseudo === 'string' ? d.pseudo : '';
            const remoteMat = typeof d.matricule === 'string' ? normalizeMatricule(d.matricule) : '';
            const remoteBackup = typeof d.backupEmail === 'string' ? d.backupEmail : '';
            const remoteOrigin: StudentOrigin | undefined =
              d.studentOrigin === 'etranger'
                ? 'etranger'
                : d.studentOrigin === 'malagasy'
                ? 'malagasy'
                : undefined;
            saveProfileLocal({
              pseudo: accountProfile.pseudo || remotePseudo,
              displayName: accountProfile.pseudo || remotePseudo || accountProfile.displayName || '',
              matricule: accountProfile.matricule || remoteMat,
              backupEmail: accountProfile.backupEmail || remoteBackup,
              studentOrigin: accountProfile.studentOrigin || remoteOrigin || 'malagasy',
              validatedStageId:
                accountProfile.validatedStageId !== undefined ? accountProfile.validatedStageId : remoteValidated,
              currentStageId: accountProfile.currentStageId || remoteCurrent,
              currentStageName:
                accountProfile.currentStageName ||
                (typeof d.currentStageName === 'string' ? d.currentStageName : ''),
              currentStageSubPole:
                accountProfile.currentStageSubPole ||
                ((typeof d.currentStageSubPole === 'string' ? d.currentStageSubPole : '') as PediatrieSubPole | ''),
              stageStartDate:
                accountProfile.stageStartDate ||
                (typeof d.stageStartDate === 'string' ? d.stageStartDate : ''),
              stageEndDate:
                accountProfile.stageEndDate || (typeof d.stageEndDate === 'string' ? d.stageEndDate : ''),
              stageHistory:
                Array.isArray(accountProfile.stageHistory) && accountProfile.stageHistory.length > 0
                  ? accountProfile.stageHistory
                  : remoteHistory,
            });
            updateAccountHeaderUI(user);
          }
        } catch {
          // non-blocking
        }
      }

      applyAccessGateScreen(
        user,
        initialMeta.role,
        initialMeta.accountNature,
        initialMeta.status,
        initialMeta.aiEnabled
      );

      if (
        initialMeta.status === 'approved' &&
        (initialMeta.role === 'praticien' ||
          initialMeta.role === 'admin' ||
          initialMeta.accountNature === 'etudiant' ||
          initialMeta.accountNature === 'les_deux')
      ) {
        if (isBrowserOnline()) {
          await syncUserProfile(user);
          startPresenceHeartbeat(user);
          startCloudListeners(user);
        } else {
          startPresenceHeartbeat(user);
        }
        callbacks?.onSwitchView('stages');
        callbacks?.onAuthReady(user);
      } else {
        callbacks?.onAuthReady(null);
      }

      // Live listener on own users/{uid} document so approval & AI access unlock automatically
      if (db && isBrowserOnline()) {
        unsubscribeSelfUserDoc = onSnapshot(
          doc(db, 'users', user.uid),
          (snap) => {
            if (!snap.exists()) return;
            const d = snap.data() as Record<string, unknown>;
            const isVerifiedBootstrapAdmin =
              (user.email || '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
              Boolean(user.emailVerified);
            const rawRole = String(d.role || 'praticien');
            const nextRole: UserRole = isVerifiedBootstrapAdmin
              ? 'admin'
              : rawRole === 'admin' || rawRole === 'interprete'
              ? rawRole
              : 'praticien';
            const nextNature = resolveAccountNature(d.accountNature, nextRole);
            const rawStatus = String(d.status || 'pending');
            const nextStatus: AccountStatus = isVerifiedBootstrapAdmin
              ? 'approved'
              : rawStatus === 'approved' || rawStatus === 'rejected'
              ? rawStatus
              : 'pending';
            const nextAiEnabled =
              isVerifiedBootstrapAdmin || (nextRole === 'admin' && nextStatus === 'approved')
                ? true
                : Boolean(d.aiEnabled);

            const gateWasApproved = currentAuthGate.status === 'approved';
            const changed =
              nextRole !== currentAuthGate.role ||
              nextNature !== currentAuthGate.accountNature ||
              nextStatus !== currentAuthGate.status ||
              nextAiEnabled !== currentAuthGate.aiEnabled;
            if (changed) {
              const aiOnlyChanged =
                gateWasApproved &&
                nextRole === currentAuthGate.role &&
                nextNature === currentAuthGate.accountNature &&
                nextStatus === currentAuthGate.status;
              applyAccessGateScreen(user, nextRole, nextNature, nextStatus, nextAiEnabled);
              if (aiOnlyChanged) {
                callbacks?.onProfileSynced?.(getProfileSyncDiagnostic());
                showToast(
                  nextAiEnabled
                    ? 'Accès IA activé sur votre compte par l’administrateur !'
                    : 'Accès IA serveur désactivé sur votre compte.'
                );
              } else if (
                nextStatus === 'approved' &&
                (nextRole === 'praticien' ||
                  nextRole === 'admin' ||
                  nextNature === 'etudiant' ||
                  nextNature === 'les_deux')
              ) {
                void syncUserProfile(user);
                startPresenceHeartbeat(user);
                startCloudListeners(user);
                callbacks?.onSwitchView('stages');
                callbacks?.onAuthReady(user);
                showToast('Compte approuvé par l’administrateur !');
              } else {
                callbacks?.onAuthReady(null);
              }
            }
          },
          () => {
            // Non-blocking
          }
        );
      }
    } else {
      detachListeners();
      currentAuthGate = {
        allowed: false,
        role: 'praticien',
        accountNature: 'etudiant',
        status: 'pending',
        isAdmin: false,
        aiEnabled: false,
      };
      profileSyncState = { status: 'idle', errorCode: '', errorMessage: '', lastSyncAt: 0 };
      setHidden('pending-approval-screen', true);
      setHidden('interpreter-redirect-screen', true);
      updateAccountHeaderUI(null);
      callbacks?.onAccessGateChanged?.(currentAuthGate);
      callbacks?.onAuthReady(null);
    }
  });
}

function setAuthFeedback(errMsg = '', infoMsg = ''): void {
  const errorEl = $('auth-error');
  const infoEl = $('auth-info');
  if (errorEl) {
    errorEl.textContent = errMsg || '';
    errorEl.classList.toggle('hidden', !errMsg);
  }
  if (infoEl) {
    infoEl.textContent = infoMsg || '';
    infoEl.classList.toggle('hidden', !infoMsg);
  }
}

function captureAuthInputs(): { nameVal: string; matVal: string; emailVal: string } {
  const pseudoVal = ($input('auth-display-name')?.value || '').trim();
  const matVal = normalizeMatricule($input('auth-matricule')?.value || '');
  const emailVal = ($input('auth-email')?.value || '').trim().toLowerCase();
  const originSelect = $('auth-student-origin') as HTMLSelectElement | null;
  const roleSelect = $('auth-requested-role') as HTMLSelectElement | null;
  const nextOrigin: StudentOrigin | undefined = originSelect
    ? originSelect.value === 'etranger'
      ? 'etranger'
      : 'malagasy'
    : undefined;
  const rawChoice = roleSelect?.value || '';
  const nextRequestedNature: AccountNature | undefined = roleSelect
    ? rawChoice === 'interprete' || rawChoice === 'les_deux'
      ? rawChoice
      : 'etudiant'
    : undefined;
  const nextRequestedRole: RequestedAccessRole | undefined = nextRequestedNature
    ? nextRequestedNature === 'interprete'
      ? 'interprete'
      : 'praticien'
    : undefined;

  saveProfileLocal({
    pseudo: pseudoVal || accountProfile.pseudo || '',
    displayName: pseudoVal || accountProfile.pseudo || accountProfile.displayName || '',
    matricule: matVal || accountProfile.matricule || '',
    backupEmail: emailVal || accountProfile.backupEmail || '',
    ...(nextOrigin ? { studentOrigin: nextOrigin } : {}),
    ...(nextRequestedRole ? { requestedRole: nextRequestedRole } : {}),
    ...(nextRequestedNature ? { requestedNature: nextRequestedNature } : {}),
  });
  return { nameVal: pseudoVal, matVal, emailVal };
}

export function bypassAuth(): void {
  captureAuthInputs();
  offlineMode = true;
  detachListeners();
  detachSelfUserListener();
  if (db) {
    void disableNetwork(db).catch(() => {});
  }
  currentAuthGate = {
    allowed: true,
    role: 'praticien',
    accountNature: 'etudiant',
    status: 'approved',
    isAdmin: false,
    aiEnabled: false,
  };
  saveProfileLocal({
    mode: 'local',
    role: 'praticien',
    accountNature: 'etudiant',
    status: 'approved',
    aiEnabled: false,
  });
  getOrCreateDeviceId();
  updateAccountHeaderUI(null);
  setHidden('auth-screen', true);
  setHidden('pending-approval-screen', true);
  setHidden('interpreter-redirect-screen', true);
  setHidden('app-container', false);
  setHidden('header-admin-btn', true);
  setHidden('header-interpreter-portal-btn', true);
  callbacks?.onAccessGateChanged?.(currentAuthGate);
  callbacks?.onSwitchView('stages');
  callbacks?.onAuthReady(null);
  showToast('Mode local / hors-ligne activé');
}

async function resolveLoginEmail(matVal: string, emailVal: string): Promise<string> {
  if (matVal && db && isBrowserOnline()) {
    try {
      const snap = await getDocs(query(collection(db, 'users'), where('matricule', '==', matVal)));
      let foundEmail = '';
      snap.forEach((d) => {
        const data = d.data();
        if (data?.email) foundEmail = String(data.email);
        else if (data?.backupEmail) foundEmail = String(data.backupEmail);
      });
      if (foundEmail) return foundEmail;
    } catch {
      // Fallback to generated email
    }
  }
  return buildAuthEmailFromInput(matVal, emailVal);
}

export async function handleLogin(): Promise<void> {
  const { matVal, emailVal } = captureAuthInputs();
  const password = $input('auth-password')?.value || '';
  const forceDevice = Boolean(($input('auth-force-device') as HTMLInputElement | null)?.checked);
  setAuthFeedback('', '');

  if (!matVal && !emailVal) {
    setAuthFeedback("Veuillez saisir votre numéro de matricule (ou votre e-mail de secours).");
    return;
  }
  if (!password) {
    setAuthFeedback('Veuillez saisir votre mot de passe.');
    return;
  }

  try {
    if (!auth) throw new Error('Firebase Auth indisponible');
    if (db && isBrowserOnline()) {
      await enableNetwork(db).catch(() => {});
    }
    const loginEmail = await resolveLoginEmail(matVal, emailVal);
    const cred = await signInWithEmailAndPassword(auth, loginEmail, password);
    const devCheck = await validateOrClaimSingleDevice(cred.user, forceDevice);
    if (!devCheck.ok) {
      await signOut(auth);
      setAuthFeedback(devCheck.reason || 'Session déjà active sur un autre appareil.');
      return;
    }
    offlineMode = false;
    saveProfileLocal({ mode: 'cloud' });
    const meta = await ensureInitialUserDocument(cred.user);
    applyAccessGateScreen(cred.user, meta.role, meta.accountNature, meta.status, meta.aiEnabled);
    if (
      meta.status === 'approved' &&
      (meta.role === 'praticien' ||
        meta.role === 'admin' ||
        meta.accountNature === 'etudiant' ||
        meta.accountNature === 'les_deux')
    ) {
      await syncUserProfile(cred.user, { forceDevice: true });
      callbacks?.onSwitchView('stages');
      showToast(`Connecté (${matVal || cred.user.email})`);
    } else if (meta.status === 'approved' && meta.role === 'interprete') {
      showToast('Connecté en tant qu’interprète');
    } else {
      showToast('Compte en attente de validation administrateur');
    }
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    let msg = err instanceof Error ? err.message : 'Connexion impossible.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      msg = 'Matricule / e-mail ou mot de passe incorrect.';
    } else if (code === 'auth/invalid-email') {
      msg = "Format d'identifiant ou d'e-mail invalide.";
    } else if (code === 'auth/network-request-failed') {
      msg = "Pas de réseau : vous pouvez utiliser le 'Mode local / hors-ligne'.";
    }
    setAuthFeedback(msg);
  }
}

export async function handleSignUp(): Promise<void> {
  const { matVal, emailVal } = captureAuthInputs();
  const password = $input('auth-password')?.value || '';
  setAuthFeedback('', '');

  if (!matVal && !emailVal) {
    setAuthFeedback('Saisissez un numéro de matricule (et/ou un e-mail de secours).');
    return;
  }
  if (password.length < 6) {
    setAuthFeedback('Le mot de passe doit contenir au moins 6 caractères.');
    return;
  }

  try {
    if (!auth) throw new Error('Firebase Auth indisponible');
    if (db && isBrowserOnline()) {
      await enableNetwork(db).catch(() => {});
    }
    if (matVal) {
      const isUnique = await checkMatriculeUniqueness(matVal);
      if (!isUnique) {
        setAuthFeedback(`Le matricule ${matVal} est déjà utilisé par un autre compte.`);
        return;
      }
    }
    const authEmail = buildAuthEmailFromInput(matVal, emailVal);
    const cred = await createUserWithEmailAndPassword(auth, authEmail, password);
    offlineMode = false;
    saveProfileLocal({ mode: 'cloud' });
    getOrCreateDeviceId();
    const meta = await ensureInitialUserDocument(cred.user);
    applyAccessGateScreen(cred.user, meta.role, meta.accountNature, meta.status, meta.aiEnabled);
    if (meta.status === 'approved') {
      await syncUserProfile(cred.user, { forceDevice: true });
      callbacks?.onSwitchView('stages');
      showToast('Compte créé !');
    } else {
      showToast('Compte créé — en attente de validation par l’administrateur');
    }
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    let msg = err instanceof Error ? err.message : 'Création de compte impossible.';
    if (code === 'auth/email-already-in-use') {
      msg = "Ce matricule ou cet e-mail est déjà utilisé. Cliquez sur 'Se connecter'.";
    } else if (code === 'auth/invalid-email') {
      msg = 'Adresse e-mail de secours invalide.';
    } else if (code === 'auth/network-request-failed') {
      msg = "Pas de réseau : utilisez le 'Mode local / hors-ligne'.";
    }
    setAuthFeedback(msg);
  }
}

export async function handlePasswordReset(): Promise<void> {
  const { matVal, emailVal } = captureAuthInputs();
  setAuthFeedback('', '');
  let targetEmail = emailVal;

  if (!targetEmail && matVal && db && isBrowserOnline()) {
    try {
      const snap = await getDocs(query(collection(db, 'users'), where('matricule', '==', matVal)));
      snap.forEach((d) => {
        const data = d.data();
        if (data?.backupEmail) targetEmail = String(data.backupEmail);
        else if (data?.email && !String(data.email).endsWith('@medobs.local')) {
          targetEmail = String(data.email);
        }
      });
    } catch {
      // ignore
    }
  }

  if (!targetEmail || targetEmail.endsWith('@medobs.local')) {
    setAuthFeedback("Saisissez votre adresse e-mail de secours pour recevoir le lien de réinitialisation.");
    return;
  }

  try {
    if (!auth) throw new Error('Firebase Auth indisponible');
    await sendPasswordResetEmail(auth, targetEmail);
    setAuthFeedback('', `E-mail de réinitialisation envoyé à ${targetEmail}`);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Impossible d'envoyer l'e-mail de réinitialisation.";
    setAuthFeedback(msg);
  }
}

export async function handleLogout(): Promise<void> {
  cleanupVoiceOnSessionExit();
  const currentUser = auth?.currentUser || null;
  await markUserOffline(currentUser);
  detachListeners();
  detachSelfUserListener();
  const uid = currentUser?.uid;
  if (uid) localStorage.removeItem(`medobs_active_device_${uid}`);
  if (auth) {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
  }
  offlineMode = false;
  currentAuthGate = {
    allowed: false,
    role: 'praticien',
    accountNature: 'etudiant',
    status: 'pending',
    isAdmin: false,
    aiEnabled: false,
  };
  closeAccountModal();
  setHidden('pending-approval-screen', true);
  setHidden('interpreter-redirect-screen', true);
  setHidden('app-container', true);
  setHidden('auth-screen', false);
}

export { app, auth, db };
