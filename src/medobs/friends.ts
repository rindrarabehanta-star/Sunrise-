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
import { isUserCurrentlyOnline, normalizeMatricule } from './firebase-auth';
import { refreshMessengerPresence, startDirectMessageWithMember } from './messenger';
import type { FriendUser, PediatrieSubPole, StageId } from './types';
import { $, $input, escapeHtml, safeJsonParse, setText, showToast } from './utils';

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
  searchResults: [] as FriendUser[],
  searching: false,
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
  const displayName =
    String(data.displayName || '').trim() ||
    matricule ||
    (email && !email.endsWith('@medobs.local') ? email : '') ||
    'Clinicien';

  return {
    uid,
    displayName,
    matricule,
    email: email && !email.endsWith('@medobs.local') ? email : backupEmail || email,
    backupEmail,
    isOnline: Boolean(data.isOnline),
    lastSeenMs: typeof data.lastSeenMs === 'number' ? data.lastSeenMs : Number(data.lastSeenMs || 0),
    currentStageId: String(data.currentStageId || '') as StageId | '',
    currentStageName: String(data.currentStageName || ''),
    currentStageSubPole: String(data.currentStageSubPole || '') as PediatrieSubPole | '',
    stageStartDate: String(data.stageStartDate || ''),
    stageEndDate: String(data.stageEndDate || ''),
  };
}

export function getDirectoryUsersSnapshot(): FriendUser[] {
  return friendsState.directoryUsers;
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

  friendsState.directoryUsers.forEach((u) => {
    if (u.uid && u.uid !== myUid) {
      map.set(u.uid, { ...u, isFriend: friendIds.has(u.uid) });
    }
  });

  friendsState.savedFriends.forEach((f) => {
    if (f.uid && f.uid !== myUid && !map.has(f.uid)) {
      map.set(f.uid, { ...f, isFriend: true });
    }
  });

  friendsState.searchResults.forEach((r) => {
    if (r.uid && r.uid !== myUid) {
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
  const hay = `${user.email} ${user.backupEmail || ''} ${user.matricule} ${user.displayName}`.toLowerCase();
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
        ? 'text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-500 text-white'
        : 'text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-white/20 text-sky-100';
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

  if (canUseCloud() && friendsState.db) {
    const uid = friendsState.getActiveUid();
    const qUsers = query(collection(friendsState.db, 'users'), limit(500));
    friendsState.unsubDirectory = onSnapshot(
      qUsers,
      (snap) => {
        friendsState.directoryUsers = snap.docs
          .map((d) => normalizeUserDoc(String(d.data().uid || d.id), d.data()))
          .filter((u) => u.uid !== uid);
        updateOnlineHeaderBadge();
        renderFriendsViewContent();
        refreshMessengerPresence();
        friendsState.onDirectoryUpdated?.();
      },
      (err) => {
        console.warn('Écoute annuaire utilisateurs impossible :', err);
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
  renderFriendsViewContent();
  try {
    const snap = await getDocs(query(collection(friendsState.db, 'users'), limit(500)));
    friendsState.directoryUsers = snap.docs
      .map((d) => normalizeUserDoc(String(d.data().uid || d.id), d.data()))
      .filter((u) => u.uid !== uid);
    updateOnlineHeaderBadge();
    friendsState.onDirectoryUpdated?.();
    showToast(`${friendsState.directoryUsers.length} utilisateur(s) inscrit(s) chargés`);
  } catch (err) {
    console.warn('Chargement annuaire Firebase impossible :', err);
    showToast("Impossible de lire l'annuaire Firebase");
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

  // 2. Requêtes exactes Firestore
  if (canUseCloud() && friendsState.db) {
    const queries: Promise<void>[] = [];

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
      `${target.displayName}${target.matricule ? ` (${target.matricule})` : ''} ajouté(e) à votre liste d'amis.`
    );
    setFriendsDirectoryTab('friends');
    return;
  }

  if (!canUseCloud()) {
    const slug = raw.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'contact';
    const localContact: FriendUser = {
      uid: `local_${slug}`,
      displayName: methodVal === 'matricule' ? normalizeMatricule(raw) : raw.split('@')[0] || raw,
      matricule: methodVal === 'matricule' ? normalizeMatricule(raw) : '',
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

  const entry: FriendUser = { ...user, isFriend: true };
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
          displayName: entry.displayName,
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
  showToast(`${entry.displayName} ajouté à vos amis`);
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
  await startDirectMessageWithMember({
    uid: user.uid,
    name: user.displayName || user.matricule || user.email || 'Collègue',
    matricule: user.matricule || '',
    email: user.email || user.backupEmail || '',
  });
}

function renderUserRowHtml(u: FriendUser, friendIds: Set<string>): string {
  const online = isUserCurrentlyOnline(u.isOnline, u.lastSeenMs);
  const isFriend = friendIds.has(u.uid);
  const statusLabel = formatLastSeen(u);

  return `
    <div class="p-3 rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0 flex-1">
        <div class="relative shrink-0">
          <div class="w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs ${
            online ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
          }">
            ${escapeHtml((u.displayName || '?').slice(0, 2).toUpperCase())}
          </div>
          <span class="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
            online ? 'bg-emerald-500' : 'bg-slate-400'
          }"></span>
        </div>
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="font-bold text-xs sm:text-sm text-slate-900 truncate">${escapeHtml(u.displayName)}</span>
            ${
              u.matricule
                ? `<span class="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-medical-700 border border-sky-200">${escapeHtml(u.matricule)}</span>`
                : ''
            }
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${
              online ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
            }">${escapeHtml(statusLabel)}</span>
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
            ${escapeHtml(u.email || u.backupEmail || 'Inscrit par matricule sur Firebase')}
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

export function renderFriendsViewContent(): void {
  const container = $('friends-list-container');
  if (!container) return;

  const cloudOk = canUseCloud();
  const cloudBadge = $('friends-cloud-badge');
  if (cloudBadge) {
    cloudBadge.textContent = cloudOk ? 'Annuaire Firebase actif' : 'Mode Local (hors-ligne)';
    cloudBadge.className = cloudOk
      ? 'text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800'
      : 'text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900';
  }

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
  setText('friends-stat-total', String(friendsState.directoryUsers.length));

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

  if (!itemsToRender.length) {
    const emptyMsg = q
      ? `Aucun compte trouvé pour "${escapeHtml(q)}".`
      : friendsState.activeTab === 'online'
      ? 'Aucun autre clinicien en ligne pour le moment.'
      : friendsState.activeTab === 'friends'
      ? "Votre liste d'amis est vide. Ajoutez un collègue par matricule ou e-mail ci-dessus, ou cliquez sur Ajouter dans l'onglet Inscrits Firebase."
      : cloudOk
      ? 'Aucun autre compte inscrit visible dans Firebase pour le moment.'
      : "Connectez-vous à un compte Firebase pour parcourir tous les utilisateurs inscrits par matricule.";

    container.innerHTML = `<div class="bg-white p-6 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">${emptyMsg}</div>`;
    return;
  }

  container.innerHTML = itemsToRender.map((u) => renderUserRowHtml(u, friendIds)).join('');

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
