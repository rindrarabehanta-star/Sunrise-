import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  formatPseudoMatriculeLabel,
  getAccountProfile,
  getProfileSyncDiagnostic,
  isUserCurrentlyOnline,
  normalizeMatricule,
  openAccountModal,
} from './firebase-auth';
import { refreshMessengerPresence, startDirectMessageWithMember } from './messenger';
import type {
  AccountNature,
  AccountStatus,
  FriendUser,
  MessengerConversation,
  PediatrieSubPole,
  StageId,
  StudentOrigin,
  UserRole,
} from './types';
import { $, $input, escapeHtml, safeJsonParse, setText, showToast } from './utils';

export const RECOMMENDED_FIRESTORE_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    match /users/{userId} {
      allow read: if isSignedIn();
      allow write: if isSignedIn() && request.auth.uid == userId;

      match /{subcol=**} {
        allow read, write: if isSignedIn() && request.auth.uid == userId;
      }
    }

    match /conversations/{convId} {
      allow read, write: if isSignedIn();
      match /messages/{msgId} {
        allow read, write: if isSignedIn();
      }
    }

    match /patients_medobs/{patientId} {
      allow read, write: if isSignedIn();
    }

    match /groups/{groupId} {
      allow read, write: if isSignedIn();
    }

    match /user_templates/{tplId} {
      allow read, write: if isSignedIn();
    }

    match /user_settings/{settingId} {
      allow read, write: if isSignedIn();
    }
  }
}`;

interface FriendsInitOptions {
  db: Firestore | null;
  getActiveUid: () => string;
  isOffline: () => boolean;
  onOpenFriendsView?: () => void;
  onDirectoryUpdated?: () => void;
}

const friendsState = {
  db: null as Firestore | null,
  getActiveUid: () => 'local_user',
  isOffline: () => true,
  onOpenFriendsView: undefined as (() => void) | undefined,
  onDirectoryUpdated: undefined as (() => void) | undefined,
  activeTab: 'all' as 'online' | 'friends' | 'all',
  searchQuery: '',
  directoryUsers: [] as FriendUser[],
  savedFriends: [] as FriendUser[],
  conversationPeers: [] as FriendUser[],
  searchResults: [] as FriendUser[],
  searching: false,
  directoryStatus: 'idle' as 'idle' | 'loading' | 'ok' | 'permission-denied' | 'error',
  directoryErrorMsg: '',
  ownDocPresent: false,
  totalRemoteDocs: 0,
  unsubDirectory: null as Unsubscribe | null,
  unsubFriends: null as Unsubscribe | null,
  refreshTimer: null as ReturnType<typeof setInterval> | null,
};

function getFriendsLocalKey(): string {
  return `medobs_friends_v1_${friendsState.getActiveUid()}`;
}

function loadLocalFriends(): FriendUser[] {
  const parsed = safeJsonParse<FriendUser[]>(localStorage.getItem(getFriendsLocalKey()), []);
  return Array.isArray(parsed) ? parsed : [];
}

function saveLocalFriends(): void {
  try {
    localStorage.setItem(getFriendsLocalKey(), JSON.stringify(friendsState.savedFriends));
  } catch {
    // non-blocking
  }
}

function canUseCloud(): boolean {
  const uid = friendsState.getActiveUid();
  return Boolean(friendsState.db && !friendsState.isOffline() && uid && uid !== 'local_user');
}

function normalizeUserDoc(uid: string, data: Record<string, unknown>): FriendUser {
  const email = String(data.email || '').trim().toLowerCase();
  const backupEmail = String(data.backupEmail || '').trim().toLowerCase();
  const matricule = normalizeMatricule(String(data.matricule || ''));
  const rawPseudo = String(data.pseudo || '').trim();
  const pseudo = rawPseudo && !rawPseudo.includes('@') ? rawPseudo : '';
  const displayName = pseudo || matricule || 'Clinicien';

  const rawRole = String(data.role || '').trim();
  const role: UserRole | undefined =
    rawRole === 'admin' || rawRole === 'interprete' || rawRole === 'praticien'
      ? (rawRole as UserRole)
      : undefined;
  const rawNature = String(data.accountNature || '').trim();
  const accountNature: AccountNature =
    rawNature === 'etudiant' || rawNature === 'interprete' || rawNature === 'les_deux'
      ? (rawNature as AccountNature)
      : role === 'interprete'
      ? 'interprete'
      : role === 'admin'
      ? 'les_deux'
      : 'etudiant';
  const rawStatus = String(data.status || '').trim();
  const status: AccountStatus | undefined =
    rawStatus === 'approved' || rawStatus === 'pending' || rawStatus === 'rejected'
      ? (rawStatus as AccountStatus)
      : undefined;
  const rawOrigin = String(data.studentOrigin || '').trim();
  const studentOrigin: StudentOrigin | undefined =
    rawOrigin === 'etranger' || rawOrigin === 'malagasy'
      ? (rawOrigin as StudentOrigin)
      : undefined;

  return {
    uid,
    displayName,
    pseudo,
    matricule,
    email: email && !email.endsWith('@medobs.local') ? email : backupEmail || email,
    backupEmail,
    role,
    accountNature,
    status,
    studentOrigin,
    isOnline: Boolean(data.isOnline),
    lastSeenMs: typeof data.lastSeenMs === 'number' ? data.lastSeenMs : Number(data.lastSeenMs || 0),
    currentStageId: String(data.currentStageId || '') as StageId | '',
    currentStageName: String(data.currentStageName || ''),
    currentStageSubPole: String(data.currentStageSubPole || '') as PediatrieSubPole | '',
    stageStartDate: String(data.stageStartDate || ''),
    stageEndDate: String(data.stageEndDate || ''),
  };
}

export function getDirectoryDiagnostic(): {
  status: string;
  message: string;
  totalRemoteDocs: number;
  ownDocPresent: boolean;
  otherCount: number;
} {
  return {
    status: friendsState.directoryStatus,
    message: friendsState.directoryErrorMsg,
    totalRemoteDocs: friendsState.totalRemoteDocs,
    ownDocPresent: friendsState.ownDocPresent,
    otherCount: friendsState.directoryUsers.length,
  };
}

export function getKnownDirectoryUsers(): FriendUser[] {
  const friendIds = new Set(friendsState.savedFriends.map((f) => f.uid));
  return getAllKnownUsers().sort((a, b) => {
    const aOn = isUserCurrentlyOnline(a.isOnline, a.lastSeenMs) ? 1 : 0;
    const bOn = isUserCurrentlyOnline(b.isOnline, b.lastSeenMs) ? 1 : 0;
    if (aOn !== bOn) return bOn - aOn;
    const aF = friendIds.has(a.uid) ? 1 : 0;
    const bF = friendIds.has(b.uid) ? 1 : 0;
    if (aF !== bF) return bF - aF;
    return a.displayName.localeCompare(b.displayName, 'fr');
  });
}

export function getDirectoryUsersSnapshot(): FriendUser[] {
  return getKnownDirectoryUsers();
}

export function getDirectoryInterpreters(): FriendUser[] {
  return getAllKnownUsers()
    .filter(
      (u) =>
        u.status === 'approved' &&
        (u.role === 'interprete' ||
          u.accountNature === 'interprete' ||
          u.accountNature === 'les_deux')
    )
    .sort((a, b) => {
      const aOn = isUserCurrentlyOnline(a.isOnline, a.lastSeenMs) ? 1 : 0;
      const bOn = isUserCurrentlyOnline(b.isOnline, b.lastSeenMs) ? 1 : 0;
      if (aOn !== bOn) return bOn - aOn;
      return a.displayName.localeCompare(b.displayName, 'fr');
    });
}

export function syncPeersFromConversations(convs: MessengerConversation[]): void {
  const myUid = friendsState.getActiveUid();
  const peerMap = new Map<string, FriendUser>();

  (convs || []).forEach((conv) => {
    (conv.membersMeta || []).forEach((m) => {
      if (!m?.uid || m.uid === myUid || m.uid === 'local-user') return;
      if (!peerMap.has(m.uid)) {
        const cleanMat = normalizeMatricule(m.matricule || '');
        const liveDir = friendsState.directoryUsers.find((u) => u.uid === m.uid);
        const pseudo = liveDir?.pseudo || '';
        peerMap.set(m.uid, {
          uid: m.uid,
          displayName: pseudo || cleanMat || 'Clinicien',
          pseudo,
          matricule: cleanMat,
          email: (m.email || '').toLowerCase(),
          isOnline: false,
        });
      }
    });
  });

  friendsState.conversationPeers = Array.from(peerMap.values());
  updateOnlineHeaderBadge();
  const viewEl = $('view-friends');
  if (viewEl && !viewEl.classList.contains('hidden')) {
    renderFriendsViewContent();
  }
  friendsState.onDirectoryUpdated?.();
}

export function isFriendUser(uid: string): boolean {
  return friendsState.savedFriends.some((f) => f.uid === uid);
}

function mergeFriendWithDirectory(friend: FriendUser): FriendUser {
  const live = friendsState.directoryUsers.find((u) => u.uid === friend.uid);
  if (live) {
    return { ...live, isFriend: true };
  }
  return { ...friend, isFriend: true };
}

function getAllKnownUsers(): FriendUser[] {
  const myUid = friendsState.getActiveUid();
  const friendIds = new Set(friendsState.savedFriends.map((f) => f.uid));
  const map = new Map<string, FriendUser>();

  friendsState.conversationPeers.forEach((p) => {
    if (p.uid && p.uid !== myUid && p.uid !== 'local-user') {
      map.set(p.uid, { ...p, isFriend: friendIds.has(p.uid) });
    }
  });

  friendsState.savedFriends.forEach((f) => {
    if (f.uid && f.uid !== myUid && f.uid !== 'local-user') {
      const existing = map.get(f.uid);
      map.set(f.uid, { ...(existing || f), ...f, isFriend: true });
    }
  });

  friendsState.directoryUsers.forEach((u) => {
    if (u.uid && u.uid !== myUid && u.uid !== 'local-user') {
      map.set(u.uid, { ...u, isFriend: friendIds.has(u.uid) });
    }
  });

  friendsState.searchResults.forEach((r) => {
    if (r.uid && r.uid !== myUid && r.uid !== 'local-user') {
      const existing = map.get(r.uid);
      map.set(r.uid, { ...(existing || r), ...r, isFriend: friendIds.has(r.uid) });
    }
  });

  return Array.from(map.values());
}

function formatLastSeen(user: FriendUser): string {
  if (isUserCurrentlyOnline(user.isOnline, user.lastSeenMs)) {
    return 'En ligne';
  }
  if (!user.lastSeenMs) return 'Hors-ligne';
  const diffMin = Math.max(1, Math.round((Date.now() - user.lastSeenMs) / 60000));
  if (diffMin < 60) return `Vu il y a ${diffMin} min`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `Vu il y a ${diffH} h`;
  return `Vu le ${new Date(user.lastSeenMs).toLocaleDateString('fr-FR')}`;
}

function matchesSearchQuery(user: FriendUser, rawQuery: string): boolean {
  const lower = rawQuery.toLowerCase().trim();
  const normQ = normalizeMatricule(rawQuery);
  const hay = `${user.email} ${user.backupEmail || ''} ${user.matricule} ${user.pseudo || ''}`.toLowerCase();
  if (hay.includes(lower)) return true;
  if (normQ && user.matricule && normalizeMatricule(user.matricule).includes(normQ)) return true;
  return false;
}

export function isDirectoryUserOnline(uid: string): boolean {
  if (!uid) return false;
  const user =
    friendsState.directoryUsers.find((u) => u.uid === uid) ||
    friendsState.savedFriends.find((u) => u.uid === uid);
  return user ? isUserCurrentlyOnline(user.isOnline, user.lastSeenMs) : false;
}

export function updateOnlineHeaderBadge(): void {
  const users = getAllKnownUsers();
  const onlineCount = users.filter((u) => isUserCurrentlyOnline(u.isOnline, u.lastSeenMs)).length;
  const label = String(onlineCount);

  setText('header-friends-online-count', label);
  const badge = $('header-friends-online-count');
  if (badge) {
    badge.className =
      onlineCount > 0
        ? 'text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500 text-white'
        : 'text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600';
  }

  const navBadge = $('nav-friends-badge');
  if (navBadge) {
    navBadge.textContent = label;
    navBadge.classList.toggle('hidden', onlineCount === 0);
  }
}

function detachFriendsListeners(): void {
  if (friendsState.unsubDirectory) {
    friendsState.unsubDirectory();
    friendsState.unsubDirectory = null;
  }
  if (friendsState.unsubFriends) {
    friendsState.unsubFriends();
    friendsState.unsubFriends = null;
  }
  if (friendsState.refreshTimer) {
    clearInterval(friendsState.refreshTimer);
    friendsState.refreshTimer = null;
  }
}

export function initFriendsModule(opts: FriendsInitOptions): void {
  friendsState.db = opts.db;
  friendsState.getActiveUid = opts.getActiveUid;
  friendsState.isOffline = opts.isOffline;
  friendsState.onOpenFriendsView = opts.onOpenFriendsView;
  friendsState.onDirectoryUpdated = opts.onDirectoryUpdated;
  bindFriendsSession();
}

export function bindFriendsSession(): void {
  detachFriendsListeners();
  friendsState.savedFriends = loadLocalFriends();
  friendsState.directoryUsers = [];
  friendsState.searchResults = [];
  friendsState.ownDocPresent = false;
  friendsState.totalRemoteDocs = 0;

  if (canUseCloud() && friendsState.db) {
    const uid = friendsState.getActiveUid();
    friendsState.directoryStatus = 'loading';
    friendsState.directoryErrorMsg = '';
    const qUsers = query(collection(friendsState.db, 'users'), limit(500));
    friendsState.unsubDirectory = onSnapshot(
      qUsers,
      (snap) => {
        const mapped = snap.docs.map((d) => normalizeUserDoc(String(d.data().uid || d.id), d.data()));
        friendsState.totalRemoteDocs = mapped.length;
        friendsState.ownDocPresent = mapped.some((u) => u.uid === uid);
        friendsState.directoryUsers = mapped.filter((u) => u.uid !== uid);
        friendsState.directoryStatus = 'ok';
        friendsState.directoryErrorMsg = '';
        updateOnlineHeaderBadge();
        renderFriendsViewContent();
        refreshMessengerPresence();
        friendsState.onDirectoryUpdated?.();
      },
      (err) => {
        const code = (err as { code?: string })?.code || '';
        const msg = err instanceof Error ? err.message : String(err);
        friendsState.directoryStatus =
          code.includes('permission-denied') || msg.toLowerCase().includes('permission')
            ? 'permission-denied'
            : 'error';
        friendsState.directoryErrorMsg = msg;
        console.warn('Écoute annuaire utilisateurs impossible :', code, msg);
        renderFriendsViewContent();
        friendsState.onDirectoryUpdated?.();
      }
    );

    const qFriends = collection(friendsState.db, 'users', uid, 'friends');
    friendsState.unsubFriends = onSnapshot(
      qFriends,
      (snap) => {
        friendsState.savedFriends = snap.docs.map((d) => ({
          ...normalizeUserDoc(d.id, d.data()),
          isFriend: true,
        }));
        saveLocalFriends();
        updateOnlineHeaderBadge();
        renderFriendsViewContent();
        refreshMessengerPresence();
        friendsState.onDirectoryUpdated?.();
      },
      (err) => {
        console.warn('Écoute liste amis impossible :', err);
      }
    );
  } else {
    friendsState.directoryStatus = 'idle';
    friendsState.directoryErrorMsg = '';
  }

  friendsState.refreshTimer = setInterval(() => {
    updateOnlineHeaderBadge();
    refreshMessengerPresence();
    friendsState.onDirectoryUpdated?.();
    const viewEl = $('view-friends');
    if (viewEl && !viewEl.classList.contains('hidden')) {
      renderFriendsViewContent();
    }
  }, 20000);

  updateOnlineHeaderBadge();
  renderFriendsViewContent();
  refreshMessengerPresence();
  friendsState.onDirectoryUpdated?.();
}

export async function refreshFirebaseDirectory(): Promise<void> {
  if (!canUseCloud() || !friendsState.db) {
    renderFriendsViewContent();
    showToast('Connectez-vous à Firebase pour actualiser les inscrits');
    return;
  }

  const uid = friendsState.getActiveUid();
  friendsState.searching = true;
  friendsState.directoryStatus = 'loading';
  renderFriendsViewContent();
  try {
    const snap = await getDocs(query(collection(friendsState.db, 'users'), limit(500)));
    const mapped = snap.docs.map((d) => normalizeUserDoc(String(d.data().uid || d.id), d.data()));
    friendsState.totalRemoteDocs = mapped.length;
    friendsState.ownDocPresent = mapped.some((u) => u.uid === uid);
    friendsState.directoryUsers = mapped.filter((u) => u.uid !== uid);
    friendsState.directoryStatus = 'ok';
    friendsState.directoryErrorMsg = '';
    updateOnlineHeaderBadge();
    friendsState.onDirectoryUpdated?.();
    showToast(`${friendsState.directoryUsers.length} autre(s) inscrit(s) chargés`);
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : String(err);
    friendsState.directoryStatus =
      code.includes('permission-denied') || msg.toLowerCase().includes('permission')
        ? 'permission-denied'
        : 'error';
    friendsState.directoryErrorMsg = msg;
    console.warn('Chargement annuaire Firebase impossible :', code, msg);
    friendsState.onDirectoryUpdated?.();
    showToast(
      friendsState.directoryStatus === 'permission-denied'
        ? "Accès bloqué par les règles Firestore sur 'users'"
        : "Impossible de lire l'annuaire Firebase"
    );
  } finally {
    friendsState.searching = false;
    renderFriendsViewContent();
  }
}

export function openFriendsView(): void {
  friendsState.onOpenFriendsView?.();
  renderFriendsViewContent();
  setTimeout(() => $input('friends-search-input')?.focus(), 50);
}

export function setFriendsDirectoryTab(tab: 'online' | 'friends' | 'all'): void {
  friendsState.activeTab = tab;
  const tabs: Array<{ id: string; key: 'online' | 'friends' | 'all'; activeClass: string }> = [
    {
      id: 'friends-tab-all',
      key: 'all',
      activeClass: 'flex-1 py-2 rounded-lg bg-white text-medical-700 font-bold shadow-sm',
    },
    {
      id: 'friends-tab-online',
      key: 'online',
      activeClass: 'flex-1 py-2 rounded-lg bg-white text-emerald-700 font-bold shadow-sm',
    },
    {
      id: 'friends-tab-list',
      key: 'friends',
      activeClass: 'flex-1 py-2 rounded-lg bg-white text-indigo-700 font-bold shadow-sm',
    },
  ];

  tabs.forEach((t) => {
    const btn = $(t.id);
    if (!btn) return;
    btn.className =
      tab === t.key ? t.activeClass : 'flex-1 py-2 rounded-lg text-slate-600 font-semibold';
  });
  renderFriendsViewContent();
}

export function handleFriendsSearchInput(val: string): void {
  friendsState.searchQuery = String(val || '').trim();
  if (!friendsState.searchQuery) {
    friendsState.searchResults = [];
  }
  renderFriendsViewContent();
}

async function queryUsersByIdentifier(raw: string, preferredMethod: 'auto' | 'matricule' | 'email' = 'auto'): Promise<FriendUser[]> {
  const clean = raw.trim();
  if (!clean) return [];

  const lower = clean.toLowerCase();
  const mat = normalizeMatricule(clean);
  const myUid = friendsState.getActiveUid();
  const foundMap = new Map<string, FriendUser>();

  // 1. Correspondances dans l'annuaire localement chargé
  getAllKnownUsers().forEach((u) => {
    if (preferredMethod === 'matricule') {
      if (u.matricule && normalizeMatricule(u.matricule).includes(mat)) foundMap.set(u.uid, u);
    } else if (preferredMethod === 'email') {
      if (`${u.email} ${u.backupEmail || ''}`.toLowerCase().includes(lower)) foundMap.set(u.uid, u);
    } else if (matchesSearchQuery(u, clean)) {
      foundMap.set(u.uid, u);
    }
  });

  // 2. Requêtes Firestore (exactes + lecture annuaire si non encore chargé)
  if (canUseCloud() && friendsState.db) {
    const queries: Promise<void>[] = [];

    if (friendsState.directoryUsers.length === 0 && friendsState.directoryStatus !== 'permission-denied') {
      queries.push(
        getDocs(query(collection(friendsState.db, 'users'), limit(500))).then((snap) => {
          const mapped = snap.docs.map((d) => normalizeUserDoc(String(d.data().uid || d.id), d.data()));
          friendsState.totalRemoteDocs = mapped.length;
          friendsState.ownDocPresent = mapped.some((u) => u.uid === myUid);
          friendsState.directoryUsers = mapped.filter((u) => u.uid !== myUid);
          friendsState.directoryStatus = 'ok';
          friendsState.directoryErrorMsg = '';
          mapped.forEach((u) => {
            if (u.uid !== myUid && matchesSearchQuery(u, clean)) {
              foundMap.set(u.uid, u);
            }
          });
        })
      );
    }

    if (preferredMethod === 'email' || (preferredMethod === 'auto' && lower.includes('@'))) {
      queries.push(
        getDocs(query(collection(friendsState.db, 'users'), where('email', '==', lower))).then((snap) => {
          snap.docs.forEach((d) => {
            const u = normalizeUserDoc(String(d.data().uid || d.id), d.data());
            if (u.uid !== myUid) foundMap.set(u.uid, u);
          });
        }),
        getDocs(query(collection(friendsState.db, 'users'), where('backupEmail', '==', lower))).then((snap) => {
          snap.docs.forEach((d) => {
            const u = normalizeUserDoc(String(d.data().uid || d.id), d.data());
            if (u.uid !== myUid) foundMap.set(u.uid, u);
          });
        })
      );
    }

    if (preferredMethod === 'matricule' || (preferredMethod === 'auto' && !lower.includes('@') && mat)) {
      queries.push(
        getDocs(query(collection(friendsState.db, 'users'), where('matricule', '==', mat))).then((snap) => {
          snap.docs.forEach((d) => {
            const u = normalizeUserDoc(String(d.data().uid || d.id), d.data());
            if (u.uid !== myUid) foundMap.set(u.uid, u);
          });
        })
      );
    }

    await Promise.allSettled(queries);
  }

  return Array.from(foundMap.values());
}

export async function searchFriendsByIdentifier(): Promise<void> {
  const raw = ($input('friends-search-input')?.value || friendsState.searchQuery || '').trim();
  friendsState.searchQuery = raw;

  if (!raw) {
    friendsState.searchResults = [];
    renderFriendsViewContent();
    return;
  }

  friendsState.searching = true;
  renderFriendsViewContent();
  try {
    friendsState.searchResults = await queryUsersByIdentifier(raw, 'auto');
  } finally {
    friendsState.searching = false;
  }

  renderFriendsViewContent();

  if (friendsState.searchResults.length === 0) {
    showToast('Aucun inscrit trouvé avec ce matricule ou e-mail');
  }
}

function setAddFeedback(msg: string, isError = false): void {
  const el = $('friends-add-feedback');
  if (!el) return;
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
    return;
  }
  el.textContent = msg;
  el.className = isError
    ? 'p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium'
    : 'p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium';
}

export async function addFriendByMethodFromUI(): Promise<void> {
  const methodVal = ($input('friends-add-method')?.value || 'matricule') as 'matricule' | 'email';
  const input = $input('friends-add-input');
  const raw = (input?.value || '').trim();
  setAddFeedback('', false);

  if (!raw) {
    setAddFeedback(
      methodVal === 'matricule'
        ? 'Saisissez un numéro de matricule (ex: MAT2026-002).'
        : 'Saisissez une adresse e-mail valide.',
      true
    );
    return;
  }

  if (methodVal === 'email' && !raw.includes('@')) {
    setAddFeedback("Format d'adresse e-mail invalide.", true);
    return;
  }

  const matches = await queryUsersByIdentifier(raw, methodVal);
  if (matches.length > 0) {
    const target = matches[0];
    await addFriendUser(target);
    if (input) input.value = '';
    setAddFeedback(
      `${formatPseudoMatriculeLabel(target.pseudo, target.matricule, 'Collègue')} ajouté(e) à votre liste d'amis.`
    );
    setFriendsDirectoryTab('friends');
    return;
  }

  if (!canUseCloud()) {
    const slug = raw.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'contact';
    const localMat = methodVal === 'matricule' ? normalizeMatricule(raw) : '';
    const localContact: FriendUser = {
      uid: `local_${slug}`,
      displayName: localMat || 'Contact local',
      pseudo: '',
      matricule: localMat,
      email: methodVal === 'email' ? raw.toLowerCase() : '',
      isOnline: false,
      isFriend: true,
    };
    await addFriendUser(localContact);
    if (input) input.value = '';
    setAddFeedback(`Contact local ajouté : ${localContact.displayName} (Connectez-vous à Firebase pour synchroniser).`);
    setFriendsDirectoryTab('friends');
    return;
  }

  setAddFeedback(
    methodVal === 'matricule'
      ? `Aucun compte inscrit sur Firebase avec le matricule "${normalizeMatricule(raw)}".`
      : `Aucun compte inscrit sur Firebase avec l'e-mail "${raw.toLowerCase()}".`,
    true
  );
}

export async function addFriendUser(user: FriendUser): Promise<void> {
  const myUid = friendsState.getActiveUid();
  if (!user?.uid || user.uid === myUid) return;

  const safePseudo = user.pseudo && !user.pseudo.includes('@') ? user.pseudo : '';
  const safeDisplay = safePseudo || user.matricule || 'Clinicien';
  const entry: FriendUser = { ...user, pseudo: safePseudo, displayName: safeDisplay, isFriend: true };
  if (!friendsState.savedFriends.some((f) => f.uid === entry.uid)) {
    friendsState.savedFriends.unshift(entry);
    saveLocalFriends();
  }

  if (canUseCloud() && friendsState.db) {
    try {
      await setDoc(
        doc(friendsState.db, 'users', myUid, 'friends', entry.uid),
        {
          uid: entry.uid,
          pseudo: safePseudo,
          displayName: safeDisplay,
          matricule: entry.matricule,
          email: entry.email,
          backupEmail: entry.backupEmail || '',
          addedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('Ajout ami Firestore impossible :', err);
    }
  }

  updateOnlineHeaderBadge();
  renderFriendsViewContent();
  showToast(`${formatPseudoMatriculeLabel(safePseudo, entry.matricule, 'Collègue')} ajouté à vos amis`);
}

export async function removeFriendUser(friendUid: string): Promise<void> {
  const myUid = friendsState.getActiveUid();
  friendsState.savedFriends = friendsState.savedFriends.filter((f) => f.uid !== friendUid);
  saveLocalFriends();

  if (canUseCloud() && friendsState.db) {
    try {
      await deleteDoc(doc(friendsState.db, 'users', myUid, 'friends', friendUid));
    } catch (err) {
      console.warn('Suppression ami Firestore impossible :', err);
    }
  }

  updateOnlineHeaderBadge();
  renderFriendsViewContent();
  showToast("Retiré de la liste d'amis");
}

async function openChatWithFriend(user: FriendUser): Promise<void> {
  const safePseudo = user.pseudo && !user.pseudo.includes('@') ? user.pseudo : '';
  await startDirectMessageWithMember({
    uid: user.uid,
    name: formatPseudoMatriculeLabel(safePseudo, user.matricule, 'Collègue'),
    matricule: user.matricule || '',
    email: user.email || user.backupEmail || '',
  });
}

function renderUserRowHtml(u: FriendUser, friendIds: Set<string>): string {
  const online = isUserCurrentlyOnline(u.isOnline, u.lastSeenMs);
  const isFriend = friendIds.has(u.uid);
  const statusLabel = formatLastSeen(u);
  const safePseudo = u.pseudo && !u.pseudo.includes('@') ? u.pseudo : '';
  const safeTitle = safePseudo || u.matricule || 'Clinicien';
  const subParts: string[] = [];
  if (u.matricule) subParts.push(`Matricule : ${u.matricule}`);
  subParts.push(safePseudo ? `Pseudo : ${safePseudo}` : 'Pseudo non défini');

  return `
    <div class="p-3 rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0 flex-1">
        <div class="relative shrink-0">
          <div class="w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs ${
            online ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
          }">
            ${escapeHtml((safeTitle || '?').slice(0, 2).toUpperCase())}
          </div>
          <span class="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
            online ? 'bg-emerald-500' : 'bg-slate-400'
          }"></span>
        </div>
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="font-bold text-xs sm:text-sm text-slate-900 truncate">${escapeHtml(safeTitle)}</span>
            ${
              u.matricule
                ? `<span class="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-medical-700 border border-sky-200">${escapeHtml(u.matricule)}</span>`
                : ''
            }
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${
              online ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
            }">${escapeHtml(statusLabel)}</span>
            ${
              u.role === 'admin'
                ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">Admin</span>`
                : ''
            }
            ${
              u.accountNature === 'les_deux'
                ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200"><i class="fa-solid fa-layer-group mr-1"></i>Étudiant &amp; Interprète</span>`
                : u.role === 'interprete' || u.accountNature === 'interprete'
                ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300"><i class="fa-solid fa-headset mr-1"></i>Interprète MG↔FR</span>`
                : ''
            }
            ${
              u.studentOrigin === 'etranger' && u.role !== 'interprete'
                ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">Étranger</span>`
                : u.studentOrigin === 'malagasy' && u.role !== 'interprete'
                ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">Malagasy</span>`
                : ''
            }
            ${
              u.currentStageName
                ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                     ${escapeHtml(
                       u.currentStageId === 'pediatrie' && u.currentStageSubPole
                         ? `${u.currentStageName} (${u.currentStageSubPole === 'neonat' ? 'Néonat' : 'Péd. gén.'})`
                         : u.currentStageName
                     )}
                   </span>`
                : ''
            }
            ${
              isFriend
                ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">Ami</span>`
                : ''
            }
          </div>
          <div class="text-[11px] text-slate-500 truncate">
            ${escapeHtml(subParts.join(' · '))}
          </div>
        </div>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        ${
          u.matricule
            ? `<button type="button" data-copy-mat="${escapeHtml(u.matricule)}" class="friend-copy-mat-btn px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold" title="Copier le matricule">
                 <i class="fa-regular fa-copy"></i>
               </button>`
            : ''
        }
        ${
          isFriend
            ? `<button type="button" data-friend-remove="${escapeHtml(u.uid)}" class="friend-remove-btn px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 text-[11px] font-bold" title="Retirer des amis">
                 <i class="fa-solid fa-user-check mr-1"></i>Ami
               </button>`
            : `<button type="button" data-friend-add="${escapeHtml(u.uid)}" class="friend-add-btn px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-bold touch-btn">
                 <i class="fa-solid fa-user-plus mr-1"></i>Ajouter
               </button>`
        }
        <button type="button" data-friend-chat="${escapeHtml(u.uid)}" class="friend-chat-btn px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-sm touch-btn">
          <i class="fa-solid fa-comment-dots"></i><span>Discuter</span>
        </button>
      </div>
    </div>
  `;
}

function renderSelfStatusBanner(cloudOk: boolean): void {
  const el = $('friends-self-status');
  if (!el) return;

  const profile = getAccountProfile();
  const profileSync = getProfileSyncDiagnostic();
  const myUid = friendsState.getActiveUid();
  const myPseudo = (profile.pseudo || '').trim();
  const myMat = normalizeMatricule(profile.matricule || '');
  const myIdentity = formatPseudoMatriculeLabel(myPseudo, myMat, 'Pseudo non défini');

  if (!cloudOk) {
    el.innerHTML = `
      <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="font-bold">Mode local actif (${escapeHtml(myIdentity)})</span> — Connectez-vous avec un compte Firebase pour publier votre profil et voir les collègues inscrits.
        </div>
        <button type="button" id="friends-edit-pseudo-btn" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold text-[11px]">
          ${myPseudo ? 'Modifier pseudo' : 'Définir un pseudo'}
        </button>
      </div>
    `;
    $('friends-edit-pseudo-btn')?.addEventListener('click', () => openAccountModal());
    return;
  }

  const syncBlocked =
    profileSync.status === 'permission-denied' || friendsState.directoryStatus === 'permission-denied';
  const isPublished = profileSync.status === 'ok' || friendsState.ownDocPresent;

  el.innerHTML = `
    <div class="p-2.5 rounded-xl ${
      syncBlocked
        ? 'bg-rose-50 border-rose-200 text-rose-900'
        : isPublished
        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
        : 'bg-sky-50 border-sky-200 text-sky-900'
    } border text-xs flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <span class="font-bold">Mon profil : ${escapeHtml(myIdentity)}</span>
        ${
          myMat
            ? `<span class="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-800">${escapeHtml(myMat)}</span>`
            : `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">Matricule non renseigné</span>`
        }
        ${
          myPseudo
            ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800">Pseudo : ${escapeHtml(myPseudo)}</span>`
            : `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">Aucun pseudo</span>`
        }
        <span class="text-[11px] opacity-85 truncate">
          ${
            syncBlocked
              ? 'Lecture/écriture bloquée par les règles Firestore.'
              : isPublished
              ? `Visible sans nom réel dans l'annuaire (${friendsState.totalRemoteDocs} profil(s)).`
              : 'Synchronisation du profil en cours...'
          }
        </span>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button type="button" id="friends-edit-pseudo-btn" class="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-[11px]">
          <i class="fa-solid fa-user-secret mr-1 text-indigo-600"></i>${myPseudo ? 'Modifier pseudo' : 'Définir pseudo'}
        </button>
        <span class="font-mono text-[10px] opacity-70 truncate hidden sm:inline">UID : ${escapeHtml(myUid)}</span>
      </div>
    </div>
  `;
  $('friends-edit-pseudo-btn')?.addEventListener('click', () => openAccountModal());
}

function buildPermissionDeniedCard(): string {
  return `
    <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2.5 text-xs">
      <div class="font-extrabold text-sm flex items-center gap-2">
        <i class="fa-solid fa-shield-halved text-rose-600"></i>
        <span>Accès à l&apos;annuaire bloqué par les règles Firestore</span>
      </div>
      <p class="leading-relaxed">
        Votre projet Firebase (<span class="font-mono font-bold">pulse-77283</span>) refuse actuellement la lecture de la collection <span class="font-mono font-bold">users</span> aux autres comptes connectés.
        Pour que chacun voie les inscrits Firebase et puisse leur envoyer des messages, mettez à jour les règles dans la console Firebase (Firestore Database &gt; Règles).
      </p>
      <div class="flex flex-wrap gap-2">
        <button type="button" id="friends-copy-rules-btn" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm">
          <i class="fa-regular fa-copy"></i><span>Copier les règles Firestore recommandées</span>
        </button>
      </div>
    </div>
  `;
}

export function renderFriendsViewContent(): void {
  const container = $('friends-list-container');
  if (!container) return;

  const cloudOk = canUseCloud();
  const cloudBadge = $('friends-cloud-badge');
  if (cloudBadge) {
    if (!cloudOk) {
      cloudBadge.textContent = 'Mode Local (hors-ligne)';
      cloudBadge.className = 'text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900';
    } else if (friendsState.directoryStatus === 'permission-denied') {
      cloudBadge.textContent = 'Règles Firestore requises';
      cloudBadge.className = 'text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800';
    } else {
      cloudBadge.textContent = 'Annuaire Firebase actif';
      cloudBadge.className = 'text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800';
    }
  }

  renderSelfStatusBanner(cloudOk);

  const friendIds = new Set(friendsState.savedFriends.map((f) => f.uid));
  const allUsers = getAllKnownUsers();
  const onlineUsers = allUsers.filter((u) => isUserCurrentlyOnline(u.isOnline, u.lastSeenMs));
  const friendsList = friendsState.savedFriends.map(mergeFriendWithDirectory);

  const sortByOnlineAndName = (a: FriendUser, b: FriendUser) => {
    const aOn = isUserCurrentlyOnline(a.isOnline, a.lastSeenMs) ? 1 : 0;
    const bOn = isUserCurrentlyOnline(b.isOnline, b.lastSeenMs) ? 1 : 0;
    if (aOn !== bOn) return bOn - aOn;
    const aF = friendIds.has(a.uid) ? 1 : 0;
    const bF = friendIds.has(b.uid) ? 1 : 0;
    if (aF !== bF) return bF - aF;
    return a.displayName.localeCompare(b.displayName, 'fr');
  };

  allUsers.sort(sortByOnlineAndName);
  onlineUsers.sort(sortByOnlineAndName);
  friendsList.sort(sortByOnlineAndName);

  setText('friends-stat-online', String(onlineUsers.length));
  setText('friends-stat-friends', String(friendsList.length));
  setText('friends-stat-total', String(allUsers.length));

  let itemsToRender: FriendUser[] = [];
  const q = friendsState.searchQuery;

  if (q) {
    const combined = new Map<string, FriendUser>();
    friendsState.searchResults.forEach((u) => combined.set(u.uid, u));
    allUsers.forEach((u) => {
      if (matchesSearchQuery(u, q)) combined.set(u.uid, u);
    });
    itemsToRender = Array.from(combined.values()).sort(sortByOnlineAndName);
  } else if (friendsState.activeTab === 'online') {
    itemsToRender = onlineUsers;
  } else if (friendsState.activeTab === 'friends') {
    itemsToRender = friendsList;
  } else {
    itemsToRender = allUsers;
  }

  if (friendsState.searching) {
    container.innerHTML = `<div class="bg-white p-6 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">Recherche dans les comptes inscrits sur Firebase...</div>`;
    return;
  }

  const profileSync = getProfileSyncDiagnostic();
  const hasPermissionBlock =
    cloudOk &&
    (friendsState.directoryStatus === 'permission-denied' || profileSync.status === 'permission-denied');
  const diagnosticHtml = hasPermissionBlock ? buildPermissionDeniedCard() : '';

  const interpreters = getDirectoryInterpreters();
  const onlineInterpreters = interpreters.filter((u) => isUserCurrentlyOnline(u.isOnline, u.lastSeenMs));
  const interpretersStripHtml = cloudOk
    ? `<div class="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2 text-xs mb-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="font-bold text-amber-950 flex items-center gap-1.5">
            <i class="fa-solid fa-headset text-amber-700"></i>
            Interprètes MG ↔ FR (${onlineInterpreters.length} connecté${onlineInterpreters.length > 1 ? 's' : ''} / ${interpreters.length} agréé${interpreters.length > 1 ? 's' : ''})
          </span>
          <span class="text-[10px] text-amber-800">Visibles en temps réel quand connectés à l&apos;espace interprète</span>
        </div>
        ${
          interpreters.length === 0
            ? `<div class="text-[11px] text-amber-800">Aucun compte interprète approuvé pour le moment.</div>`
            : `<div class="flex flex-wrap gap-1.5">
                ${interpreters
                  .map((it) => {
                    const isOn = isUserCurrentlyOnline(it.isOnline, it.lastSeenMs);
                    const label = it.pseudo || it.matricule || it.displayName || 'Interprète';
                    return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${
                      isOn
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }">
                      <span class="w-2 h-2 rounded-full ${isOn ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}"></span>
                      ${escapeHtml(label)} · ${isOn ? 'En ligne' : 'Hors-ligne'}
                    </span>`;
                  })
                  .join('')}
              </div>`
        }
      </div>`
    : '';

  if (!itemsToRender.length) {
    const emptyMsg = q
      ? `Aucun compte trouvé pour "${escapeHtml(q)}".`
      : friendsState.activeTab === 'online'
      ? 'Aucun autre clinicien en ligne pour le moment.'
      : friendsState.activeTab === 'friends'
      ? "Votre liste d'amis est vide. Ajoutez un collègue par matricule ou e-mail ci-dessus, ou cliquez sur Ajouter dans l'onglet Inscrits Firebase."
      : hasPermissionBlock
      ? "Impossible de lister les comptes inscrits tant que la règle Firestore sur 'users' n'est pas autorisée."
      : cloudOk
      ? "Aucun autre compte inscrit visible dans la collection 'users' pour le moment. Chaque collègue apparaît automatiquement ici et dans Messenger dès qu'il se connecte avec son compte Firebase."
      : "Connectez-vous à un compte Firebase pour parcourir tous les utilisateurs inscrits par matricule.";

    container.innerHTML = `
      ${diagnosticHtml}
      ${interpretersStripHtml}
      <div class="bg-white p-6 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">${emptyMsg}</div>
    `;
    const copyBtn = $('friends-copy-rules-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        void navigator.clipboard?.writeText?.(RECOMMENDED_FIRESTORE_RULES);
        showToast('Règles Firestore copiées dans le presse-papiers');
      });
    }
    return;
  }

  container.innerHTML =
    diagnosticHtml +
    interpretersStripHtml +
    itemsToRender.map((u) => renderUserRowHtml(u, friendIds)).join('');

  const copyRulesBtn = $('friends-copy-rules-btn');
  if (copyRulesBtn) {
    copyRulesBtn.addEventListener('click', () => {
      void navigator.clipboard?.writeText?.(RECOMMENDED_FIRESTORE_RULES);
      showToast('Règles Firestore copiées dans le presse-papiers');
    });
  }

  const byUid = new Map(itemsToRender.map((u) => [u.uid, u]));

  container.querySelectorAll<HTMLButtonElement>('.friend-copy-mat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mat = btn.dataset.copyMat || '';
      if (mat) {
        navigator.clipboard?.writeText?.(mat);
        showToast(`Matricule ${mat} copié`);
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.friend-add-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const u = byUid.get(btn.dataset.friendAdd || '');
      if (u) void addFriendUser(u);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.friend-remove-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.friendRemove;
      if (uid) void removeFriendUser(uid);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.friend-chat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const u = byUid.get(btn.dataset.friendChat || '');
      if (u) void openChatWithFriend(u);
    });
  });
}
