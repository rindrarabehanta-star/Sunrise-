import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  DeletedMessengerEntry,
  FriendUser,
  MessengerAttachment,
  MessengerConversation,
  MessengerMember,
  MessengerMessage,
} from './types';
import { escapeHtml, getValue } from './utils';

const LOCAL_CONV_KEY = 'medobs_messenger_conversations_v1';
const LOCAL_MSGS_PREFIX = 'medobs_messenger_msgs_v1_';
const LOCAL_READ_KEY = 'medobs_messenger_reads_v1';
const LOCAL_DELETED_PREFIX = 'medobs_messenger_deleted_v1_';
const MAX_DELETED_HISTORY = 200;

interface MessengerInitOptions {
  db: Firestore | null;
  getUser: () => { uid: string; pseudo?: string; displayName?: string; matricule?: string; email?: string } | null;
  isOffline: () => boolean;
  showToast: (msg: string) => void;
  onGroupsChanged?: (groups: MessengerConversation[]) => void;
  onOpenFriends?: () => void;
  isUserOnline?: (uid: string) => boolean;
  getDirectoryUsers?: () => FriendUser[];
  getDirectoryDiagnostic?: () => { status: string; message: string };
  refreshDirectory?: () => Promise<void>;
  onConversationsSynced?: (convs: MessengerConversation[]) => void;
}

const msgState = {
  db: null as Firestore | null,
  getUser: () => null as { uid: string; pseudo?: string; displayName?: string; matricule?: string; email?: string } | null,
  isOffline: () => true,
  toast: (m: string) => console.log(m),
  onGroupsChanged: undefined as ((groups: MessengerConversation[]) => void) | undefined,
  onOpenFriends: undefined as (() => void) | undefined,
  isUserOnline: (() => false) as (uid: string) => boolean,
  getDirectoryUsers: (() => []) as () => FriendUser[],
  getDirectoryDiagnostic: (() => ({ status: 'idle', message: '' })) as () => { status: string; message: string },
  refreshDirectory: undefined as (() => Promise<void>) | undefined,
  onConversationsSynced: undefined as ((convs: MessengerConversation[]) => void) | undefined,
  conversations: [] as MessengerConversation[],
  currentMessages: [] as MessengerMessage[],
  deletedHistory: [] as DeletedMessengerEntry[],
  activeConvId: null as string | null,
  activeTab: 'all' as 'all' | 'dm' | 'group',
  searchQuery: '',
  dmFilterQuery: '',
  selectedGroupMemberUids: new Set<string>(),
  showTrashView: false,
  trashFilter: 'all' as 'all' | 'message' | 'conversation',
  trashSearchQuery: '',
  pendingPurgeAll: false,
  purgeConfirmTimer: undefined as ReturnType<typeof setTimeout> | undefined,
  readMap: {} as Record<string, number>,
  unsubConvs: null as Unsubscribe | null,
  unsubMsgs: null as Unsubscribe | null,
  unsubDeleted: null as Unsubscribe | null,
  uiBuilt: false,
};

function normMat(v: string): string {
  return String(v || '').trim().toUpperCase().replace(/\s+/g, '');
}

function getMe(): MessengerMember {
  const u = msgState.getUser() || { uid: 'local-user' };
  const uid = u.uid || 'local-user';
  const rawPseudo = String(u.pseudo || '').trim();
  const safePseudo = rawPseudo && !rawPseudo.includes('@') ? rawPseudo : '';
  const cleanMat = normMat(u.matricule || '');
  const label =
    cleanMat && safePseudo
      ? `${cleanMat} · ${safePseudo}`
      : safePseudo || cleanMat || (uid === 'local-user' ? 'Mode Local' : 'Clinicien');
  return {
    uid,
    name: label,
    matricule: cleanMat,
    email: String(u.email || '').trim().toLowerCase(),
  };
}

function canUseCloud(): boolean {
  const me = getMe();
  return Boolean(msgState.db && !msgState.isOffline() && me.uid && me.uid !== 'local-user');
}

function isMessengerOpen(): boolean {
  const win = document.getElementById('messenger-window');
  return Boolean(win && !win.classList.contains('hidden'));
}

function getDeletedLocalKey(uid = getMe().uid): string {
  return `${LOCAL_DELETED_PREFIX}${uid || 'local-user'}`;
}

function loadLocalData(): void {
  try {
    const parsedConvs = JSON.parse(localStorage.getItem(LOCAL_CONV_KEY) || '[]');
    const parsedReads = JSON.parse(localStorage.getItem(LOCAL_READ_KEY) || '{}');
    const parsedDeleted = JSON.parse(localStorage.getItem(getDeletedLocalKey()) || '[]');
    msgState.conversations = Array.isArray(parsedConvs) ? parsedConvs : [];
    msgState.readMap = parsedReads && typeof parsedReads === 'object' ? parsedReads : {};
    msgState.deletedHistory = Array.isArray(parsedDeleted) ? parsedDeleted : [];
  } catch {
    msgState.conversations = [];
    msgState.readMap = {};
    msgState.deletedHistory = [];
  }
}

function loadLocalDeletedHistoryForCurrentUser(): void {
  try {
    const parsed = JSON.parse(localStorage.getItem(getDeletedLocalKey()) || '[]');
    msgState.deletedHistory = Array.isArray(parsed)
      ? parsed.sort((a, b) => (b.deletedAtMs || 0) - (a.deletedAtMs || 0)).slice(0, MAX_DELETED_HISTORY)
      : [];
  } catch {
    msgState.deletedHistory = [];
  }
}

function saveLocalConversations(): void {
  try {
    localStorage.setItem(LOCAL_CONV_KEY, JSON.stringify(msgState.conversations));
  } catch (err) {
    console.warn('Sauvegarde locale conversations impossible :', err);
  }
}

function saveReadMap(): void {
  try {
    localStorage.setItem(LOCAL_READ_KEY, JSON.stringify(msgState.readMap));
  } catch (err) {
    console.warn('Sauvegarde locale readMap impossible :', err);
  }
}

function saveLocalDeletedHistory(): void {
  try {
    const trimmed = [...msgState.deletedHistory]
      .sort((a, b) => (b.deletedAtMs || 0) - (a.deletedAtMs || 0))
      .slice(0, MAX_DELETED_HISTORY);
    msgState.deletedHistory = trimmed;
    localStorage.setItem(getDeletedLocalKey(), JSON.stringify(trimmed));
  } catch (err) {
    console.warn('Sauvegarde locale historique supprimé impossible :', err);
  }
}

function getLocalMessages(convId: string): MessengerMessage[] {
  try {
    const list = JSON.parse(localStorage.getItem(LOCAL_MSGS_PREFIX + convId) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveLocalMessages(convId: string, list: MessengerMessage[]): void {
  try {
    localStorage.setItem(LOCAL_MSGS_PREFIX + convId, JSON.stringify(list));
  } catch (err) {
    console.warn('Sauvegarde locale messages impossible :', err);
  }
}

function detachSubscriptions(): void {
  if (typeof msgState.unsubConvs === 'function') {
    msgState.unsubConvs();
    msgState.unsubConvs = null;
  }
  if (typeof msgState.unsubMsgs === 'function') {
    msgState.unsubMsgs();
    msgState.unsubMsgs = null;
  }
  if (typeof msgState.unsubDeleted === 'function') {
    msgState.unsubDeleted();
    msgState.unsubDeleted = null;
  }
}

function getInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatCompactMsgTime(ms?: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return 'Hier';
  }
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
}

function formatFullDateTime(ms?: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isConversationArchivedForMe(conv: MessengerConversation, myUid = getMe().uid): boolean {
  if (!conv) return false;
  const archivedList = conv.archivedByUids || [];
  if (!archivedList.includes(myUid)) return false;
  const archivedAt = conv.archivedAtByUid?.[myUid] || 0;
  // Si un nouveau message est arrivé après l'archivage, on réaffiche la discussion automatiquement
  return (conv.lastMessageAtMs || 0) <= archivedAt;
}

function getVisibleConversations(): MessengerConversation[] {
  const myUid = getMe().uid;
  return msgState.conversations.filter((c) => !isConversationArchivedForMe(c, myUid));
}

function getOtherDmMember(conv: MessengerConversation | null): MessengerMember | null {
  if (!conv || conv.type !== 'dm') return null;
  const me = getMe();
  return (conv.membersMeta || []).find((m) => m.uid !== me.uid) || null;
}

export function initMessenger(opts: MessengerInitOptions): void {
  msgState.db = opts.db || null;
  msgState.getUser = opts.getUser;
  msgState.isOffline = opts.isOffline;
  msgState.toast = opts.showToast;
  msgState.onGroupsChanged = opts.onGroupsChanged;
  msgState.onOpenFriends = opts.onOpenFriends;
  if (opts.isUserOnline) {
    msgState.isUserOnline = opts.isUserOnline;
  }
  if (opts.getDirectoryUsers) {
    msgState.getDirectoryUsers = opts.getDirectoryUsers;
  }
  if (opts.getDirectoryDiagnostic) {
    msgState.getDirectoryDiagnostic = opts.getDirectoryDiagnostic;
  }
  if (opts.refreshDirectory) {
    msgState.refreshDirectory = opts.refreshDirectory;
  }
  if (opts.onConversationsSynced) {
    msgState.onConversationsSynced = opts.onConversationsSynced;
  }

  loadLocalData();
  buildMessengerShellUI();
  bindMessengerUserSession();
}

export function refreshMessengerPresence(): void {
  if (!msgState.uiBuilt) return;
  if (isMessengerOpen() || msgState.activeConvId) {
    renderConversationsList();
    renderActiveHeader();
    renderNewModalUsersList();
    renderGroupPickerUsers();
  }
}

export function refreshMessengerDirectoryUI(): void {
  if (!msgState.uiBuilt) return;
  renderConversationsList();
  renderNewModalUsersList();
  renderGroupPickerUsers();
  const drawer = document.getElementById('msg-group-drawer');
  if (drawer && !drawer.classList.contains('hidden')) {
    toggleGroupInfoDrawer(true);
  }
}

export function bindMessengerUserSession(): void {
  detachSubscriptions();

  const me = getMe();
  const user = msgState.getUser();
  loadLocalDeletedHistoryForCurrentUser();
  updateTrashBadge();

  if (!user && !msgState.isOffline()) {
    msgState.activeConvId = null;
    msgState.currentMessages = [];
    renderConversationsList();
    renderActiveHeader();
    renderDeletedHistoryView();
    updateUnreadBadge();
    return;
  }

  if (!canUseCloud() || !msgState.db) {
    ensureDefaultLocalGeneral();
    renderConversationsList();
    renderDeletedHistoryView();
    updateUnreadBadge();
    if (msgState.activeConvId) {
      renderActiveHeader();
      subscribeToConversationMessages(msgState.activeConvId);
    }
    return;
  }

  const q = query(collection(msgState.db, 'conversations'), where('memberUids', 'array-contains', me.uid));

  msgState.unsubConvs = onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MessengerConversation, 'id'>) }));
      list.sort((a, b) => (b.lastMessageAtMs || 0) - (a.lastMessageAtMs || 0));
      msgState.conversations = list;
      saveLocalConversations();
      msgState.onConversationsSynced?.(list);
      syncLegacyGroupSelects();
      renderConversationsList();
      updateUnreadBadge();

      if (msgState.activeConvId) {
        const activeConv = msgState.conversations.find((c) => c.id === msgState.activeConvId);
        if (activeConv && !isConversationArchivedForMe(activeConv, me.uid)) {
          renderActiveHeader();
        } else {
          backToConversationsList();
        }
      }
    },
    (err) => {
      console.warn('Erreur écoute conversations Firestore :', err);
      renderConversationsList();
      updateUnreadBadge();
    }
  );

  const qDeleted = query(
    collection(msgState.db, 'users', me.uid, 'deleted_messages'),
    orderBy('deletedAtMs', 'desc'),
    limit(MAX_DELETED_HISTORY)
  );

  msgState.unsubDeleted = onSnapshot(
    qDeleted,
    (snap) => {
      const cloudDeleted = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DeletedMessengerEntry, 'id'>),
      }));
      msgState.deletedHistory = cloudDeleted;
      saveLocalDeletedHistory();
      updateTrashBadge();
      if (msgState.showTrashView) {
        renderDeletedHistoryView();
      }
    },
    (err) => {
      console.warn('Erreur écoute historique supprimé :', err);
      renderDeletedHistoryView();
    }
  );
}

function ensureDefaultLocalGeneral(): void {
  const me = getMe();
  const existing = msgState.conversations.find((c) => c.id === 'global');
  if (!existing) {
    msgState.conversations.unshift({
      id: 'global',
      type: 'group',
      name: 'Général — Garde & Service',
      memberUids: [me.uid],
      membersMeta: [me],
      adminUids: [me.uid],
      lastMessageText: 'Canal général du service',
      lastMessageSender: me.name,
      lastMessageAtMs: Date.now(),
    });
    saveLocalConversations();
  } else if (!Array.isArray(existing.memberUids)) {
    existing.memberUids = [me.uid];
  }
  syncLegacyGroupSelects();
}

function syncLegacyGroupSelects(): void {
  const groups = getMessengerGroups();
  msgState.onGroupsChanged?.(groups);
}

export function getMessengerGroups(): MessengerConversation[] {
  return getVisibleConversations().filter((c) => c.type === 'group');
}

function resolveUserDisplay(
  uid?: string,
  matricule?: string,
  fallbackPseudo?: string
): { primary: string; matricule: string; pseudo: string } {
  const live = uid ? msgState.getDirectoryUsers().find((u) => u.uid === uid) : undefined;
  const rawPseudo = String(live?.pseudo || fallbackPseudo || '').trim();
  const safePseudo = rawPseudo && !rawPseudo.includes('@') ? rawPseudo : '';
  const mat = normMat(live?.matricule || matricule || '');
  const primary =
    mat && safePseudo
      ? `${mat} · ${safePseudo}`
      : safePseudo || mat || 'Clinicien';
  return { primary, matricule: mat, pseudo: safePseudo };
}

function safeUserLabel(_name?: string, matricule?: string, uid?: string, pseudo?: string): string {
  return resolveUserDisplay(uid, matricule, pseudo).primary;
}

function friendUserToMember(u: FriendUser): MessengerMember {
  const safePseudo = u.pseudo && !u.pseudo.includes('@') ? u.pseudo : '';
  const mat = normMat(u.matricule || '');
  return {
    uid: u.uid,
    name: mat && safePseudo ? `${mat} · ${safePseudo}` : safePseudo || mat || 'Clinicien',
    matricule: mat,
    email: String(u.email || u.backupEmail || '').toLowerCase(),
  };
}

function matchDirectoryUserList(users: FriendUser[], raw: string): FriendUser | null {
  const clean = raw.trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  const mat = normMat(clean);

  const exact = users.find(
    (u) =>
      u.uid === clean ||
      (mat && normMat(u.matricule || '') === mat) ||
      (u.email && u.email.toLowerCase() === lower) ||
      (u.backupEmail && u.backupEmail.toLowerCase() === lower) ||
      (u.pseudo && u.pseudo.trim().toLowerCase() === lower)
  );
  if (exact) return exact;

  const partial = users.filter((u) => {
    const hay = `${u.pseudo || ''} ${u.matricule} ${u.email} ${u.backupEmail || ''}`.toLowerCase();
    return hay.includes(lower) || (Boolean(mat) && normMat(u.matricule || '').includes(mat));
  });
  return partial.length > 0 ? partial[0] : null;
}

async function findUserByIdentifier(rawIdentifier: string): Promise<MessengerMember | null> {
  const raw = String(rawIdentifier || '').trim();
  if (!raw) return null;

  const mat = normMat(raw);
  const email = raw.toLowerCase();
  const me = getMe();

  const dirMatch = matchDirectoryUserList(
    msgState.getDirectoryUsers().filter((u) => u.uid !== me.uid),
    raw
  );
  if (dirMatch) {
    return friendUserToMember(dirMatch);
  }

  if (!canUseCloud() || !msgState.db) {
    const slug = (mat || raw).toLowerCase().replace(/[^a-z0-9]/g, '') || 'membre';
    return {
      uid: 'local_' + slug,
      name: mat || 'Contact local',
      matricule: mat,
      email: email.includes('@') ? email : `${slug}@medobs.local`,
    };
  }

  try {
    if (!email.includes('@') && mat) {
      const snapMat = await getDocs(query(collection(msgState.db, 'users'), where('matricule', '==', mat)));
      if (!snapMat.empty) {
        const d = snapMat.docs[0].data();
        const foundMat = normMat(String(d.matricule || mat));
        const foundPseudo = String(d.pseudo || '').trim();
        const uid = String(d.uid || snapMat.docs[0].id);
        return {
          uid,
          name: safeUserLabel('', foundMat, uid, foundPseudo),
          matricule: foundMat,
          email: String(d.email || d.backupEmail || '').toLowerCase(),
        };
      }
    }

    if (email.includes('@')) {
      let snapEmail = await getDocs(query(collection(msgState.db, 'users'), where('email', '==', email)));
      if (snapEmail.empty) {
        snapEmail = await getDocs(query(collection(msgState.db, 'users'), where('backupEmail', '==', email)));
      }
      if (!snapEmail.empty) {
        const d = snapEmail.docs[0].data();
        const foundMat = normMat(String(d.matricule || ''));
        const foundPseudo = String(d.pseudo || '').trim();
        const uid = String(d.uid || snapEmail.docs[0].id);
        return {
          uid,
          name: safeUserLabel('', foundMat, uid, foundPseudo),
          matricule: foundMat,
          email: String(d.email || d.backupEmail || email).toLowerCase(),
        };
      }
    }

    // Repli : recherche par pseudo, e-mail ou matricule partiel dans la collection users
    const allSnap = await getDocs(query(collection(msgState.db, 'users'), limit(200)));
    const allMapped: FriendUser[] = allSnap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        const foundMat = normMat(String(d.matricule || ''));
        const rawPseudo = String(d.pseudo || '').trim();
        const safePseudo = rawPseudo && !rawPseudo.includes('@') ? rawPseudo : '';
        const uid = String(d.uid || docSnap.id);
        return {
          uid,
          displayName: safePseudo || foundMat || 'Clinicien',
          pseudo: safePseudo,
          matricule: foundMat,
          email: String(d.email || d.backupEmail || '').toLowerCase(),
          backupEmail: String(d.backupEmail || '').toLowerCase(),
        };
      })
      .filter((u) => u.uid !== me.uid);

    const matched = matchDirectoryUserList(allMapped, raw);
    if (matched) {
      return friendUserToMember(matched);
    }
  } catch (err) {
    console.warn('Recherche utilisateur impossible :', err);
  }

  return null;
}

export async function startDirectMessageWithMember(target: MessengerMember): Promise<void> {
  const me = getMe();
  if (!target?.uid) return;
  if (target.uid === me.uid) {
    msgState.toast('Vous ne pouvez pas créer un DM avec vous-même');
    return;
  }

  const pair = [me.uid, target.uid].sort();
  const convId = `dm_${pair[0]}_${pair[1]}`;

  const win = document.getElementById('messenger-window');
  if (win && win.classList.contains('hidden')) {
    win.classList.remove('hidden');
  }
  setTrashView(false);

  const existing = msgState.conversations.find((c) => c.id === convId);
  if (existing) {
    if (isConversationArchivedForMe(existing, me.uid)) {
      existing.archivedByUids = (existing.archivedByUids || []).filter((uid) => uid !== me.uid);
      saveLocalConversations();
      if (canUseCloud() && msgState.db) {
        void updateDoc(doc(msgState.db, 'conversations', convId), {
          archivedByUids: arrayRemove(me.uid),
        }).catch(() => {});
      }
    }
    closeNewConversationModal();
    openConversation(convId);
    document.getElementById('messenger-input')?.focus();
    return;
  }

  const nowMs = Date.now();
  const convPayload: MessengerConversation = {
    id: convId,
    type: 'dm',
    name: '',
    memberUids: pair,
    membersMeta: [me, target],
    adminUids: pair,
    lastMessageText: 'Nouvelle discussion privée',
    lastMessageSender: me.name,
    lastMessageAtMs: nowMs,
    createdAtMs: nowMs,
  };

  msgState.conversations.unshift(convPayload);
  saveLocalConversations();
  renderConversationsList();

  if (canUseCloud() && msgState.db) {
    try {
      await setDoc(doc(msgState.db, 'conversations', convId), convPayload, { merge: true });
    } catch (err) {
      console.warn('Création DM Firestore impossible :', err);
      msgState.toast('Discussion ouverte localement (synchro cloud indisponible)');
    }
  }

  closeNewConversationModal();
  openConversation(convId);
  document.getElementById('messenger-input')?.focus();
  msgState.toast(`Discussion ouverte avec ${target.name}`);
}

export async function startDirectMessageFromUI(): Promise<void> {
  const input = document.getElementById('msg-dm-identifier') as HTMLInputElement | null;
  const raw = (input?.value || '').trim();
  if (!raw) {
    msgState.toast('Entrez un matricule ou e-mail');
    return;
  }

  const target = await findUserByIdentifier(raw);
  if (!target) {
    msgState.toast('Aucun utilisateur trouvé avec cet identifiant');
    return;
  }

  if (input) input.value = '';
  await startDirectMessageWithMember(target);
}

export async function createGroupConversationFromUI(): Promise<void> {
  const nameEl = document.getElementById('msg-group-name') as HTMLInputElement | null;
  const membersEl = document.getElementById('msg-group-members') as HTMLInputElement | null;
  const name = (nameEl?.value || '').trim();
  const rawList = (membersEl?.value || '').trim();

  if (!name) {
    msgState.toast('Donnez un nom au groupe');
    return;
  }

  const me = getMe();
  const identifiers = rawList
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const membersMeta: MessengerMember[] = [me];
  const memberUids: string[] = [me.uid];
  const notFound: string[] = [];

  const dirUsers = msgState.getDirectoryUsers();
  msgState.selectedGroupMemberUids.forEach((uid) => {
    const u = dirUsers.find((item) => item.uid === uid);
    if (u && !memberUids.includes(u.uid)) {
      memberUids.push(u.uid);
      membersMeta.push(friendUserToMember(u));
    }
  });

  for (const idStr of identifiers) {
    const found = await findUserByIdentifier(idStr);
    if (!found) {
      notFound.push(idStr);
    } else if (!memberUids.includes(found.uid)) {
      memberUids.push(found.uid);
      membersMeta.push(found);
    }
  }

  const nowMs = Date.now();
  const convId = 'grp_' + nowMs + '_' + Math.random().toString(36).slice(2, 6);
  const convPayload: MessengerConversation = {
    id: convId,
    type: 'group',
    name,
    memberUids,
    membersMeta,
    adminUids: [me.uid],
    lastMessageText: `${me.name} a créé le groupe`,
    lastMessageSender: me.name,
    lastMessageAtMs: nowMs,
    createdAtMs: nowMs,
  };

  if (canUseCloud() && msgState.db) {
    try {
      await setDoc(doc(msgState.db, 'conversations', convId), convPayload);
    } catch (err) {
      console.warn('Création groupe Firestore impossible :', err);
      msgState.toast('Erreur lors de la création du groupe');
      return;
    }
  } else {
    msgState.conversations.unshift(convPayload);
    saveLocalConversations();
    syncLegacyGroupSelects();
    renderConversationsList();
  }

  if (nameEl) nameEl.value = '';
  if (membersEl) membersEl.value = '';
  msgState.selectedGroupMemberUids.clear();
  closeNewConversationModal();
  setTrashView(false);
  openConversation(convId);

  if (notFound.length) {
    msgState.toast(`Groupe créé (introuvables : ${notFound.join(', ')})`);
  } else {
    msgState.toast(`Groupe "${name}" créé (${memberUids.length} membres)`);
  }
}

export async function addMemberToActiveGroup(): Promise<void> {
  const conv = getActiveConversation();
  if (!conv || conv.type !== 'group') return;

  const input = document.getElementById('msg-drawer-add-input') as HTMLInputElement | null;
  const raw = (input?.value || '').trim();
  if (!raw) {
    toggleGroupInfoDrawer(true);
    msgState.toast('Saisissez un matricule ou e-mail dans le panneau Membres');
    return;
  }

  const found = await findUserByIdentifier(raw);
  if (!found) {
    msgState.toast('Utilisateur introuvable');
    return;
  }
  if ((conv.memberUids || []).includes(found.uid)) {
    msgState.toast('Ce membre est déjà dans le groupe');
    return;
  }

  if (canUseCloud() && msgState.db) {
    try {
      await updateDoc(doc(msgState.db, 'conversations', conv.id), {
        memberUids: arrayUnion(found.uid),
        membersMeta: arrayUnion(found),
      });
    } catch (err) {
      console.warn('Ajout membre impossible :', err);
      msgState.toast("Impossible d'ajouter ce membre");
      return;
    }
  } else {
    conv.memberUids = [...(conv.memberUids || []), found.uid];
    conv.membersMeta = [...(conv.membersMeta || []), found];
    saveLocalConversations();
    renderActiveHeader();
    toggleGroupInfoDrawer(true);
  }

  if (input) input.value = '';
  msgState.toast(`${found.name} ajouté au groupe`);
}

export async function removeMemberFromActiveGroup(targetUid: string): Promise<void> {
  const conv = getActiveConversation();
  if (!conv || conv.type !== 'group') return;
  const me = getMe();
  const isAdmin = (conv.adminUids || []).includes(me.uid);

  if (!isAdmin && targetUid !== me.uid) {
    msgState.toast('Seul un administrateur peut retirer un autre membre');
    return;
  }

  const updatedMeta = (conv.membersMeta || []).filter((m) => m.uid !== targetUid);
  const updatedUids = (conv.memberUids || []).filter((uid) => uid !== targetUid);

  if (canUseCloud() && msgState.db) {
    try {
      if (updatedUids.length === 0) {
        await deleteDoc(doc(msgState.db, 'conversations', conv.id));
      } else {
        await updateDoc(doc(msgState.db, 'conversations', conv.id), {
          memberUids: updatedUids,
          membersMeta: updatedMeta,
          adminUids: arrayRemove(targetUid),
        });
      }
    } catch (err) {
      console.warn('Retrait membre impossible :', err);
      msgState.toast('Impossible de retirer ce membre');
      return;
    }
  } else {
    conv.memberUids = updatedUids;
    conv.membersMeta = updatedMeta;
    saveLocalConversations();
  }

  if (targetUid === me.uid) {
    toggleGroupInfoDrawer(false);
    backToConversationsList();
    msgState.toast('Vous avez quitté le groupe');
  } else {
    renderActiveHeader();
    toggleGroupInfoDrawer(true);
    msgState.toast('Membre retiré');
  }
}

export async function renameActiveGroup(): Promise<void> {
  const conv = getActiveConversation();
  if (!conv || conv.type !== 'group') return;
  const renameInput = document.getElementById('msg-drawer-rename-input') as HTMLInputElement | null;
  const cleanName = (renameInput?.value || '').trim();
  if (!cleanName) {
    msgState.toast('Saisissez le nouveau nom du groupe');
    return;
  }

  if (canUseCloud() && msgState.db) {
    try {
      await updateDoc(doc(msgState.db, 'conversations', conv.id), { name: cleanName });
    } catch (err) {
      console.warn('Renommage groupe impossible :', err);
      msgState.toast('Erreur lors du renommage');
      return;
    }
  } else {
    conv.name = cleanName;
    saveLocalConversations();
    syncLegacyGroupSelects();
    renderConversationsList();
    renderActiveHeader();
  }
  msgState.toast('Groupe renommé');
}

function getActiveConversation(): MessengerConversation | null {
  return msgState.conversations.find((c) => c.id === msgState.activeConvId) || null;
}

function getConversationDisplayTitle(conv: MessengerConversation | null): string {
  if (!conv) return 'Messagerie';
  if (conv.type === 'group') return conv.name || 'Groupe';
  const other = getOtherDmMember(conv);
  if (!other) return 'Message privé';
  return safeUserLabel(other.name, other.matricule, other.uid);
}

function getConversationShortName(conv: MessengerConversation | null): string {
  if (!conv) return 'Messagerie';
  if (conv.type === 'group') return conv.name || 'Groupe';
  const other = getOtherDmMember(conv);
  return other ? safeUserLabel(other.name, other.matricule, other.uid) : 'Message privé';
}

function markConversationRead(convId: string, atMs = Date.now()): void {
  if (!convId) return;
  msgState.readMap[convId] = Math.max(msgState.readMap[convId] || 0, atMs);
  saveReadMap();
  updateUnreadBadge();
}

export function openConversation(convId: string): void {
  if (!convId) return;
  setTrashView(false);
  msgState.activeConvId = convId;
  markConversationRead(convId, Date.now());
  renderConversationsList();
  renderActiveHeader();

  const listPane = document.getElementById('msg-pane-list');
  const chatPane = document.getElementById('msg-pane-chat');
  if (listPane && chatPane && window.innerWidth < 640) {
    listPane.classList.add('hidden');
    chatPane.classList.remove('hidden');
    chatPane.classList.add('flex');
  }

  subscribeToConversationMessages(convId);
}

export function backToConversationsList(): void {
  msgState.activeConvId = null;
  msgState.currentMessages = [];
  if (typeof msgState.unsubMsgs === 'function') {
    msgState.unsubMsgs();
    msgState.unsubMsgs = null;
  }
  const listPane = document.getElementById('msg-pane-list');
  const chatPane = document.getElementById('msg-pane-chat');
  if (listPane && chatPane) {
    listPane.classList.remove('hidden');
    if (window.innerWidth < 640) {
      chatPane.classList.add('hidden');
      chatPane.classList.remove('flex');
    }
  }
  const box = document.getElementById('messenger-messages');
  if (box) {
    box.innerHTML = `<div class="text-center text-slate-400 text-[11px] py-8">Choisissez un contact ou un groupe à gauche pour discuter.</div>`;
  }
  renderActiveHeader();
  renderConversationsList();
}

function subscribeToConversationMessages(convId: string): void {
  const box = document.getElementById('messenger-messages');
  if (!box) return;

  if (typeof msgState.unsubMsgs === 'function') {
    msgState.unsubMsgs();
    msgState.unsubMsgs = null;
  }

  if (!canUseCloud() || !msgState.db) {
    const localList = getLocalMessages(convId);
    msgState.currentMessages = localList;
    renderMessagesStream(localList);
    return;
  }

  const q = query(
    collection(msgState.db, 'conversations', convId, 'messages'),
    orderBy('createdAtMs', 'asc'),
    limit(120)
  );

  msgState.unsubMsgs = onSnapshot(
    q,
    (snap) => {
      const msgs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MessengerMessage, 'id'>) }));
      msgState.currentMessages = msgs;
      saveLocalMessages(convId, msgs);
      if (msgState.activeConvId === convId && isMessengerOpen() && !msgState.showTrashView) {
        markConversationRead(convId, Date.now());
      }
      renderMessagesStream(msgs);
    },
    (err) => {
      console.warn('Erreur écoute messages Firestore :', err);
      const localList = getLocalMessages(convId);
      msgState.currentMessages = localList;
      renderMessagesStream(localList);
    }
  );
}

export async function sendMessengerMessage(customAttachment: MessengerAttachment | null = null): Promise<void> {
  const conv = getActiveConversation();
  if (!conv) {
    msgState.toast("Sélectionnez d'abord une discussion");
    return;
  }

  const input = document.getElementById('messenger-input') as HTMLTextAreaElement | null;
  const text = (input?.value || '').trim();
  if (!text && !customAttachment) return;

  const me = getMe();
  const nowMs = Date.now();
  const timeStr = new Date(nowMs).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  const msgObj: MessengerMessage = {
    senderUid: me.uid,
    senderName: me.name,
    senderMatricule: me.matricule,
    text,
    attachment: customAttachment || null,
    createdAtMs: nowMs,
    timeStr,
    deleted: false,
  };

  const previewText = customAttachment ? `Fiche patient : ${customAttachment.patientName}` : text;

  if (canUseCloud() && msgState.db) {
    try {
      await addDoc(collection(msgState.db, 'conversations', conv.id, 'messages'), {
        ...msgObj,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(msgState.db, 'conversations', conv.id), {
        lastMessageText: previewText,
        lastMessageSender: me.name,
        lastMessageAtMs: nowMs,
      });
    } catch (err) {
      console.warn('Envoi message Firestore impossible :', err);
      msgState.toast("Erreur lors de l'envoi du message");
      return;
    }
  } else {
    const list = getLocalMessages(conv.id);
    list.push({ id: 'm_' + nowMs, ...msgObj });
    saveLocalMessages(conv.id, list);
    msgState.currentMessages = list;
    conv.lastMessageText = previewText;
    conv.lastMessageSender = me.name;
    conv.lastMessageAtMs = nowMs;
    msgState.conversations.sort((a, b) => (b.lastMessageAtMs || 0) - (a.lastMessageAtMs || 0));
    saveLocalConversations();
    renderConversationsList();
    renderMessagesStream(list);
  }

  markConversationRead(conv.id, nowMs + 10);
  if (input) input.value = '';
}

export async function shareCurrentPatientInChat(): Promise<void> {
  const conv = getActiveConversation();
  if (!conv) {
    msgState.toast('Ouvrez une conversation avant de partager un dossier');
    return;
  }
  const nom = getValue('field-nom');
  const prenom = getValue('field-prenom');
  const age = getValue('field-age');
  const motif = getValue('field-motif');
  const obs = getValue('field-obs-medicale');

  if (!nom && !motif && !obs) {
    msgState.toast("Aucun dossier patient ouvert dans l'éditeur");
    return;
  }

  await sendMessengerMessage({
    type: 'patient_card',
    patientName: `${nom} ${prenom}`.trim() || 'Patient',
    age,
    motif: motif || 'Observation clinique',
    excerpt: obs.slice(0, 600),
  });
}

async function saveDeletedEntryRecord(entry: DeletedMessengerEntry): Promise<void> {
  const me = getMe();
  msgState.deletedHistory = [entry, ...msgState.deletedHistory.filter((x) => x.id !== entry.id)].slice(
    0,
    MAX_DELETED_HISTORY
  );
  saveLocalDeletedHistory();
  updateTrashBadge();
  if (msgState.showTrashView) {
    renderDeletedHistoryView();
  }

  if (canUseCloud() && msgState.db) {
    try {
      await setDoc(doc(msgState.db, 'users', me.uid, 'deleted_messages', entry.id), {
        kind: entry.kind,
        convId: entry.convId,
        convTitle: entry.convTitle,
        msgId: entry.msgId || '',
        senderName: entry.senderName || '',
        text: entry.text || '',
        attachment: entry.attachment || null,
        createdAtMs: entry.createdAtMs || 0,
        timeStr: entry.timeStr || '',
        deletedAtMs: entry.deletedAtMs,
        deletedByName: entry.deletedByName,
      });
    } catch (err) {
      console.warn('Archivage cloud message supprimé impossible :', err);
    }
  }
}

function computeLastVisiblePreview(msgs: MessengerMessage[]): { text: string; sender: string; atMs: number } {
  const visible = msgs.filter((m) => !m.deleted);
  const last = visible[visible.length - 1];
  if (!last) {
    return {
      text: 'Aucun message visible (historique conservé)',
      sender: '',
      atMs: Date.now(),
    };
  }
  return {
    text: last.attachment ? `Fiche patient : ${last.attachment.patientName}` : last.text || '',
    sender: last.senderName || '',
    atMs: last.createdAtMs || Date.now(),
  };
}

export async function softDeleteMessengerMessage(msgKey: string): Promise<void> {
  const conv = getActiveConversation();
  if (!conv || !msgKey) return;

  const target = msgState.currentMessages.find((m) => (m.id || String(m.createdAtMs)) === msgKey);
  if (!target) return;

  const me = getMe();
  const nowMs = Date.now();
  const entry: DeletedMessengerEntry = {
    id: `del_msg_${conv.id}_${target.id || target.createdAtMs}_${nowMs}`,
    kind: 'message',
    convId: conv.id,
    convTitle: getConversationShortName(conv),
    msgId: target.id || '',
    senderName: target.senderName || 'Clinicien',
    text: target.text || '',
    attachment: target.attachment || null,
    createdAtMs: target.createdAtMs || nowMs,
    timeStr: target.timeStr || '',
    deletedAtMs: nowMs,
    deletedByName: me.name,
  };

  await saveDeletedEntryRecord(entry);

  const updatedList = msgState.currentMessages.map((m) =>
    (m.id || String(m.createdAtMs)) === msgKey
      ? { ...m, deleted: true, deletedAtMs: nowMs, deletedByUid: me.uid, deletedByName: me.name }
      : m
  );
  msgState.currentMessages = updatedList;
  saveLocalMessages(conv.id, updatedList);
  renderMessagesStream(updatedList);

  const preview = computeLastVisiblePreview(updatedList);
  conv.lastMessageText = preview.text;
  if (preview.sender) conv.lastMessageSender = preview.sender;
  saveLocalConversations();
  renderConversationsList();

  if (canUseCloud() && msgState.db && target.id) {
    try {
      await updateDoc(doc(msgState.db, 'conversations', conv.id, 'messages', target.id), {
        deleted: true,
        deletedAtMs: nowMs,
        deletedByUid: me.uid,
        deletedByName: me.name,
      });
      await updateDoc(doc(msgState.db, 'conversations', conv.id), {
        lastMessageText: preview.text,
        lastMessageSender: preview.sender || conv.lastMessageSender || me.name,
      });
    } catch (err) {
      console.warn('Suppression logique Firestore impossible :', err);
    }
  }

  msgState.toast("Message déplacé dans l'historique supprimé");
}

export async function archiveConversationToHistory(convId: string): Promise<void> {
  const conv = msgState.conversations.find((c) => c.id === convId);
  if (!conv) return;

  const me = getMe();
  const nowMs = Date.now();

  const entry: DeletedMessengerEntry = {
    id: `del_conv_${conv.id}_${nowMs}`,
    kind: 'conversation',
    convId: conv.id,
    convTitle: getConversationDisplayTitle(conv),
    senderName: conv.lastMessageSender || (conv.type === 'group' ? 'Groupe clinique' : 'Discussion privée'),
    text: conv.lastMessageText || 'Discussion archivée',
    createdAtMs: conv.lastMessageAtMs || conv.createdAtMs || nowMs,
    timeStr: formatCompactMsgTime(conv.lastMessageAtMs || nowMs),
    deletedAtMs: nowMs,
    deletedByName: me.name,
  };

  await saveDeletedEntryRecord(entry);

  conv.archivedByUids = Array.from(new Set([...(conv.archivedByUids || []), me.uid]));
  conv.archivedAtByUid = { ...(conv.archivedAtByUid || {}), [me.uid]: nowMs };
  saveLocalConversations();

  if (canUseCloud() && msgState.db) {
    try {
      await updateDoc(doc(msgState.db, 'conversations', conv.id), {
        archivedByUids: arrayUnion(me.uid),
        [`archivedAtByUid.${me.uid}`]: nowMs,
      });
    } catch (err) {
      console.warn('Archivage discussion Firestore impossible :', err);
    }
  }

  if (msgState.activeConvId === convId) {
    backToConversationsList();
  } else {
    renderConversationsList();
  }
  updateUnreadBadge();
  syncLegacyGroupSelects();
  msgState.toast("Discussion déplacée dans l'historique supprimé");
}

async function removeEntryFromDeletedHistory(entryId: string): Promise<void> {
  const me = getMe();
  msgState.deletedHistory = msgState.deletedHistory.filter((e) => e.id !== entryId);
  saveLocalDeletedHistory();
  updateTrashBadge();
  renderDeletedHistoryView();

  if (canUseCloud() && msgState.db) {
    try {
      await deleteDoc(doc(msgState.db, 'users', me.uid, 'deleted_messages', entryId));
    } catch (err) {
      console.warn('Suppression entrée historique cloud impossible :', err);
    }
  }
}

export async function restoreDeletedEntry(entryId: string): Promise<void> {
  const entry = msgState.deletedHistory.find((e) => e.id === entryId);
  if (!entry) return;

  const me = getMe();

  if (entry.kind === 'conversation') {
    const conv = msgState.conversations.find((c) => c.id === entry.convId);
    if (conv) {
      conv.archivedByUids = (conv.archivedByUids || []).filter((uid) => uid !== me.uid);
      saveLocalConversations();
    }
    if (canUseCloud() && msgState.db) {
      try {
        await updateDoc(doc(msgState.db, 'conversations', entry.convId), {
          archivedByUids: arrayRemove(me.uid),
        });
      } catch (err) {
        console.warn('Restauration discussion Firestore impossible :', err);
      }
    }
    await removeEntryFromDeletedHistory(entryId);
    syncLegacyGroupSelects();
    openConversation(entry.convId);
    msgState.toast('Discussion restaurée dans Messenger');
    return;
  }

  // Restauration d'un message supprimé
  const localList = getLocalMessages(entry.convId);
  let foundLocally = false;
  const updatedLocal = localList.map((m) => {
    if ((entry.msgId && m.id === entry.msgId) || (!entry.msgId && m.createdAtMs === entry.createdAtMs)) {
      foundLocally = true;
      return { ...m, deleted: false };
    }
    return m;
  });
  if (foundLocally) {
    saveLocalMessages(entry.convId, updatedLocal);
  }

  if (canUseCloud() && msgState.db && entry.msgId) {
    try {
      await updateDoc(doc(msgState.db, 'conversations', entry.convId, 'messages', entry.msgId), {
        deleted: false,
      });
      const conv = msgState.conversations.find((c) => c.id === entry.convId);
      if (conv && (entry.createdAtMs || 0) >= (conv.lastMessageAtMs || 0)) {
        const preview = entry.attachment
          ? `Fiche patient : ${entry.attachment.patientName}`
          : entry.text || 'Message restauré';
        await updateDoc(doc(msgState.db, 'conversations', entry.convId), {
          lastMessageText: preview,
          lastMessageSender: entry.senderName || me.name,
        });
      }
    } catch (err) {
      console.warn('Restauration message Firestore impossible :', err);
    }
  }

  await removeEntryFromDeletedHistory(entryId);
  openConversation(entry.convId);
  msgState.toast('Message restauré');
}

export async function purgeDeletedEntry(entryId: string): Promise<void> {
  await removeEntryFromDeletedHistory(entryId);
  msgState.toast("Entrée effacée définitivement de l'historique");
}

async function handleClearAllDeletedHistory(): Promise<void> {
  if (!msgState.deletedHistory.length) return;

  if (!msgState.pendingPurgeAll) {
    msgState.pendingPurgeAll = true;
    renderDeletedHistoryView();
    clearTimeout(msgState.purgeConfirmTimer);
    msgState.purgeConfirmTimer = setTimeout(() => {
      msgState.pendingPurgeAll = false;
      renderDeletedHistoryView();
    }, 3500);
    return;
  }

  clearTimeout(msgState.purgeConfirmTimer);
  msgState.pendingPurgeAll = false;

  const toDelete = [...msgState.deletedHistory];
  msgState.deletedHistory = [];
  saveLocalDeletedHistory();
  updateTrashBadge();
  renderDeletedHistoryView();

  const me = getMe();
  if (canUseCloud() && msgState.db) {
    for (const item of toDelete) {
      try {
        await deleteDoc(doc(msgState.db, 'users', me.uid, 'deleted_messages', item.id));
      } catch {
        // continue purging remaining entries
      }
    }
  }

  msgState.toast('Historique des suppressions vidé');
}

function setTrashView(open: boolean): void {
  msgState.showTrashView = open;
  if (!open) {
    msgState.pendingPurgeAll = false;
  }

  const splitBody = document.getElementById('msg-split-body');
  const trashPane = document.getElementById('msg-pane-trash');
  const trashBtn = document.getElementById('msg-btn-trash');

  if (splitBody) splitBody.classList.toggle('hidden', open);
  if (trashPane) {
    trashPane.classList.toggle('hidden', !open);
    trashPane.classList.toggle('flex', open);
  }
  if (trashBtn) {
    trashBtn.className = open
      ? 'px-2 py-1 bg-amber-400 text-slate-900 rounded-lg text-[11px] font-bold flex items-center gap-1 relative'
      : 'px-2 py-1 bg-white/15 hover:bg-white/25 rounded-lg text-[11px] font-bold flex items-center gap-1 relative';
  }

  if (open) {
    closeNewConversationModal();
    renderDeletedHistoryView();
  }
}

function updateTrashBadge(): void {
  const count = msgState.deletedHistory.length;
  const badge = document.getElementById('msg-trash-badge');
  if (!badge) return;
  badge.textContent = count > 99 ? '99+' : String(count);
  badge.classList.toggle('hidden', count === 0);
}

function buildMessengerShellUI(): void {
  const win = document.getElementById('messenger-window');
  if (!win || msgState.uiBuilt) return;
  msgState.uiBuilt = true;

  win.className =
    'hidden fixed bottom-20 right-3 sm:right-6 z-50 w-[calc(100vw-1.5rem)] sm:w-[700px] h-[74vh] max-h-[600px] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col';

  win.innerHTML = `
    <div class="bg-indigo-600 text-white px-3 py-2.5 flex items-center justify-between gap-2 shrink-0">
      <div class="flex items-center gap-2 min-w-0">
        <i class="fa-brands fa-facebook-messenger text-base shrink-0"></i>
        <span class="font-bold text-xs sm:text-sm truncate">Messenger</span>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        <button type="button" id="msg-btn-friends" class="px-2 py-1 bg-emerald-500/90 hover:bg-emerald-500 rounded-lg text-[11px] font-bold flex items-center gap-1" title="Voir les amis en ligne">
          <i class="fa-solid fa-user-group"></i><span class="hidden sm:inline">Amis</span>
        </button>
        <button type="button" id="msg-btn-new-dm" class="px-2 py-1 bg-white/15 hover:bg-white/25 rounded-lg text-[11px] font-bold flex items-center gap-1" title="Nouveau message privé">
          <i class="fa-solid fa-user-plus"></i><span class="hidden sm:inline">Privé</span>
        </button>
        <button type="button" id="msg-btn-new-group" class="px-2 py-1 bg-white/15 hover:bg-white/25 rounded-lg text-[11px] font-bold flex items-center gap-1" title="Créer un groupe">
          <i class="fa-solid fa-users"></i><span class="hidden sm:inline">Groupe</span>
        </button>
        <button type="button" id="msg-btn-trash" class="px-2 py-1 bg-white/15 hover:bg-white/25 rounded-lg text-[11px] font-bold flex items-center gap-1 relative" title="Historique des messages et discussions supprimés">
          <i class="fa-solid fa-clock-rotate-left"></i>
          <span class="hidden sm:inline">Supprimés</span>
          <span id="msg-trash-badge" class="hidden bg-amber-400 text-slate-900 text-[9px] font-extrabold px-1 rounded-full leading-tight">0</span>
        </button>
        <button type="button" id="msg-btn-close" class="ml-0.5 p-1 text-indigo-100 hover:text-white" title="Fermer">
          <i class="fa-solid fa-xmark text-sm"></i>
        </button>
      </div>
    </div>

    <div id="msg-new-modal" class="hidden bg-indigo-50 border-b border-indigo-200 p-3 text-xs space-y-2 shrink-0 max-h-72 overflow-y-auto">
      <div class="flex items-center justify-between gap-2">
        <span id="msg-new-modal-title" class="font-bold text-indigo-900">Nouvelle discussion</span>
        <div class="flex items-center gap-1.5">
          <button type="button" id="msg-dm-refresh-users" class="px-2 py-1 rounded-lg bg-white hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[10px] font-bold flex items-center gap-1" title="Actualiser les inscrits Firebase">
            <i class="fa-solid fa-rotate"></i><span>Actualiser</span>
          </button>
          <button type="button" id="msg-new-modal-close" class="text-slate-500 hover:text-slate-800 px-1"><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>
      <div id="msg-form-dm" class="space-y-2">
        <div class="flex gap-2">
          <input type="text" id="msg-dm-identifier" placeholder="Nom, matricule (ex: MAT2026-002) ou e-mail..." class="flex-1 p-2 border rounded-xl bg-white outline-none focus:ring-2 focus:ring-indigo-500">
          <button type="button" id="msg-submit-dm" class="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shrink-0">Démarrer</button>
        </div>
        <div id="msg-dm-users-list" class="max-h-40 overflow-y-auto space-y-1 bg-white rounded-xl border border-indigo-100 p-1.5"></div>
      </div>
      <div id="msg-form-group" class="hidden space-y-2">
        <input type="text" id="msg-group-name" placeholder="Nom du groupe (ex: Garde Psychiatrie Salle A)" class="w-full p-2 border rounded-xl bg-white outline-none">
        <div id="msg-group-users-picker" class="max-h-28 overflow-y-auto flex flex-wrap gap-1 bg-white rounded-xl border border-indigo-100 p-1.5"></div>
        <input type="text" id="msg-group-members" placeholder="Ou ajouter manuellement (matricules ou e-mails séparés par virgule)..." class="w-full p-2 border rounded-xl bg-white outline-none">
        <button type="button" id="msg-submit-group" class="w-full py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold">Créer le groupe de discussion</button>
      </div>
    </div>

    <div id="msg-split-body" class="flex-1 flex min-h-0 overflow-hidden">
      <div id="msg-pane-list" class="w-full sm:w-68 border-r border-slate-200 flex flex-col bg-slate-50/70 shrink-0">
        <div class="p-2 space-y-1.5 border-b border-slate-200 bg-white">
          <div class="relative">
            <i class="fa-solid fa-magnifying-glass absolute left-2.5 top-2 text-slate-400 text-[11px]"></i>
            <input type="text" id="msg-search-conv" placeholder="Rechercher dans Messenger..." class="w-full pl-7 pr-2.5 py-1.5 bg-slate-100 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500">
          </div>
          <div class="grid grid-cols-3 gap-1 text-[11px] font-bold">
            <button type="button" data-filter="all" class="msg-tab-btn py-1 rounded-lg bg-indigo-600 text-white">Tous</button>
            <button type="button" data-filter="dm" class="msg-tab-btn py-1 rounded-lg bg-slate-100 text-slate-600">Privés</button>
            <button type="button" data-filter="group" class="msg-tab-btn py-1 rounded-lg bg-slate-100 text-slate-600">Groupes</button>
          </div>
        </div>
        <div id="msg-conversations-list" class="flex-1 overflow-y-auto divide-y divide-slate-100"></div>
      </div>

      <div id="msg-pane-chat" class="hidden sm:flex flex-1 flex-col min-w-0 bg-white">
        <div id="msg-chat-header" class="px-3 py-2 border-b border-slate-200 flex items-center justify-between gap-2 bg-white shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            <button type="button" id="msg-btn-back" class="sm:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg">
              <i class="fa-solid fa-arrow-left"></i>
            </button>
            <div class="min-w-0">
              <div id="msg-active-title" class="font-bold text-xs text-slate-800 truncate">Sélectionnez une discussion</div>
              <div id="msg-active-subtitle" class="text-[10px] text-slate-500 truncate">Messages privés et groupes cliniques</div>
            </div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <div id="msg-group-actions" class="hidden flex items-center gap-1">
              <button type="button" id="msg-btn-group-info" class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold" title="Membres & paramètres">
                <i class="fa-solid fa-circle-info mr-1"></i>Membres
              </button>
            </div>
            <button type="button" id="msg-btn-archive-conv" class="hidden px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[11px] font-bold" title="Supprimer la discussion (conservée dans l'historique)">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </div>

        <div id="msg-group-drawer" class="hidden bg-slate-50 border-b border-slate-200 p-2.5 text-xs space-y-2 shrink-0 max-h-48 overflow-y-auto"></div>

        <div id="messenger-messages" class="flex-1 p-3 overflow-y-auto space-y-2 bg-slate-50 text-xs">
          <div class="text-center text-slate-400 text-[11px] py-8">Choisissez un contact ou un groupe à gauche pour discuter.</div>
        </div>

        <div class="p-2 border-t border-slate-200 bg-white flex items-center gap-1.5 shrink-0">
          <button type="button" id="msg-btn-share-patient" class="p-2 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-xl text-xs font-bold shrink-0" title="Partager le dossier patient ouvert">
            <i class="fa-solid fa-file-medical"></i>
          </button>
          <textarea id="messenger-input" rows="1" placeholder="Écrire un message..." class="flex-1 p-2 border border-slate-200 rounded-xl text-xs resize-none outline-none focus:ring-2 focus:ring-indigo-500"></textarea>
          <button type="button" id="msg-btn-send" class="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shrink-0">
            <i class="fa-solid fa-paper-plane"></i>
          </button>
        </div>
      </div>
    </div>

    <div id="msg-pane-trash" class="hidden flex-1 flex-col min-h-0 bg-slate-50">
      <div class="p-2.5 bg-white border-b border-slate-200 space-y-2 shrink-0">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <button type="button" id="msg-trash-back" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1">
              <i class="fa-solid fa-arrow-left"></i><span>Discussions</span>
            </button>
            <div class="min-w-0">
              <div class="font-bold text-xs text-slate-800 truncate">Historique supprimé</div>
              <div id="msg-trash-subtitle" class="text-[10px] text-slate-500 truncate">Messages et discussions archivés</div>
            </div>
          </div>
          <button type="button" id="msg-trash-clear-all" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold shrink-0">
            Tout vider
          </button>
        </div>
        <div class="flex flex-col sm:flex-row gap-1.5">
          <input type="text" id="msg-trash-search" placeholder="Filtrer par texte, expéditeur ou discussion..." class="flex-1 px-2.5 py-1.5 bg-slate-100 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500">
          <div class="grid grid-cols-3 gap-1 text-[11px] font-bold shrink-0">
            <button type="button" data-trash-filter="all" class="msg-trash-tab px-2.5 py-1 rounded-lg bg-indigo-600 text-white">Tout</button>
            <button type="button" data-trash-filter="message" class="msg-trash-tab px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">Messages</button>
            <button type="button" data-trash-filter="conversation" class="msg-trash-tab px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">Discussions</button>
          </div>
        </div>
      </div>
      <div id="msg-trash-list" class="flex-1 p-2.5 overflow-y-auto space-y-2 text-xs"></div>
    </div>
  `;

  document.getElementById('msg-btn-close')!.onclick = () => toggleMessengerWindow();
  document.getElementById('msg-btn-friends')!.onclick = () => msgState.onOpenFriends?.();
  document.getElementById('msg-btn-new-dm')!.onclick = () => {
    setTrashView(false);
    openNewConversationModal('dm');
  };
  document.getElementById('msg-btn-new-group')!.onclick = () => {
    setTrashView(false);
    openNewConversationModal('group');
  };
  document.getElementById('msg-btn-trash')!.onclick = () => setTrashView(!msgState.showTrashView);
  document.getElementById('msg-trash-back')!.onclick = () => setTrashView(false);
  document.getElementById('msg-trash-clear-all')!.onclick = () => void handleClearAllDeletedHistory();
  document.getElementById('msg-new-modal-close')!.onclick = () => closeNewConversationModal();
  document.getElementById('msg-dm-refresh-users')!.onclick = () => {
    void msgState.refreshDirectory?.();
  };
  document.getElementById('msg-dm-identifier')!.addEventListener('input', (e) => {
    msgState.dmFilterQuery = ((e.target as HTMLInputElement).value || '').toLowerCase().trim();
    renderNewModalUsersList();
  });
  document.getElementById('msg-dm-identifier')!.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void startDirectMessageFromUI();
    }
  });
  document.getElementById('msg-submit-dm')!.onclick = () => void startDirectMessageFromUI();
  document.getElementById('msg-submit-group')!.onclick = () => void createGroupConversationFromUI();
  document.getElementById('msg-btn-back')!.onclick = () => backToConversationsList();
  document.getElementById('msg-btn-group-info')!.onclick = () => toggleGroupInfoDrawer();
  document.getElementById('msg-btn-archive-conv')!.onclick = () => {
    if (msgState.activeConvId) void archiveConversationToHistory(msgState.activeConvId);
  };
  document.getElementById('msg-btn-share-patient')!.onclick = () => void shareCurrentPatientInChat();
  document.getElementById('msg-btn-send')!.onclick = () => void sendMessengerMessage();

  document.getElementById('messenger-input')!.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessengerMessage();
    }
  });

  document.getElementById('msg-search-conv')!.addEventListener('input', (e) => {
    msgState.searchQuery = ((e.target as HTMLInputElement).value || '').toLowerCase().trim();
    renderConversationsList();
  });

  document.getElementById('msg-trash-search')!.addEventListener('input', (e) => {
    msgState.trashSearchQuery = ((e.target as HTMLInputElement).value || '').toLowerCase().trim();
    renderDeletedHistoryView();
  });

  win.querySelectorAll<HTMLButtonElement>('.msg-tab-btn').forEach((btn) => {
    btn.onclick = () => {
      msgState.activeTab = (btn.dataset.filter as 'all' | 'dm' | 'group') || 'all';
      win.querySelectorAll<HTMLButtonElement>('.msg-tab-btn').forEach((b) => {
        const active = b.dataset.filter === msgState.activeTab;
        b.className = `msg-tab-btn py-1 rounded-lg ${active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`;
      });
      renderConversationsList();
    };
  });

  win.querySelectorAll<HTMLButtonElement>('.msg-trash-tab').forEach((btn) => {
    btn.onclick = () => {
      msgState.trashFilter = (btn.dataset.trashFilter as 'all' | 'message' | 'conversation') || 'all';
      win.querySelectorAll<HTMLButtonElement>('.msg-trash-tab').forEach((b) => {
        const active = b.dataset.trashFilter === msgState.trashFilter;
        b.className = `msg-trash-tab px-2.5 py-1 rounded-lg ${active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`;
      });
      renderDeletedHistoryView();
    };
  });

  renderDeletedHistoryView();
  updateTrashBadge();
}

function renderNewModalUsersList(): void {
  const listEl = document.getElementById('msg-dm-users-list');
  if (!listEl) return;

  const me = getMe();
  const dirUsers = msgState.getDirectoryUsers().filter((u) => u.uid !== me.uid);
  const diag = msgState.getDirectoryDiagnostic();
  const q = msgState.dmFilterQuery;

  const filtered = q
    ? dirUsers.filter((u) =>
        `${u.pseudo || ''} ${u.matricule} ${u.email} ${u.backupEmail || ''} ${u.currentStageName || ''}`
          .toLowerCase()
          .includes(q)
      )
    : dirUsers;

  if (!filtered.length) {
    if (diag.status === 'permission-denied') {
      listEl.innerHTML = `
        <div class="p-2 text-[11px] text-rose-800 bg-rose-50 rounded-lg space-y-1">
          <div class="font-bold">Lecture de l'annuaire bloquée par les règles Firestore.</div>
          <button type="button" id="msg-dm-open-friends" class="underline font-bold text-rose-900">Voir les règles à copier dans Amis</button>
        </div>
      `;
    } else if (q) {
      listEl.innerHTML = `<div class="p-2 text-[11px] text-slate-400 text-center">Aucun inscrit Firebase correspondant à "${escapeHtml(q)}".</div>`;
    } else {
      listEl.innerHTML = `
        <div class="p-2 text-[11px] text-slate-500 text-center space-y-1">
          <div>Aucun autre utilisateur inscrit visible pour le moment.</div>
          <button type="button" id="msg-dm-open-friends" class="text-indigo-700 font-bold underline">Ouvrir l'annuaire Amis</button>
        </div>
      `;
    }
    document.getElementById('msg-dm-open-friends')?.addEventListener('click', () => msgState.onOpenFriends?.());
    return;
  }

  listEl.innerHTML = filtered
    .map((u) => {
      const online = msgState.isUserOnline(u.uid);
      const disp = resolveUserDisplay(u.uid, u.matricule, u.pseudo);
      const label = disp.pseudo || disp.matricule || 'Clinicien';
      const subText = u.currentStageName
        ? u.currentStageName
        : u.matricule
        ? `Matricule : ${u.matricule}`
        : 'Inscrit Firebase';
      return `
        <button type="button" data-dm-uid="${escapeHtml(u.uid)}"
          class="msg-dm-pick-btn w-full text-left px-2 py-1.5 rounded-lg hover:bg-indigo-50 flex items-center justify-between gap-2 transition">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-7 h-7 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0 relative ${
              online ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
            }">
              ${escapeHtml(getInitials(label))}
              ${
                online
                  ? `<span class="w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white absolute -bottom-0.5 -right-0.5"></span>`
                  : ''
              }
            </div>
            <div class="min-w-0">
              <div class="font-bold text-[11px] text-slate-800 truncate">
                ${escapeHtml(label)}
                ${
                  u.matricule && label !== u.matricule
                    ? `<span class="font-mono text-[10px] text-sky-700 font-bold ml-1">(${escapeHtml(u.matricule)})</span>`
                    : ''
                }
              </div>
              <div class="text-[10px] text-slate-500 truncate">
                ${escapeHtml(subText)}
              </div>
            </div>
          </div>
          <span class="px-2 py-0.5 rounded-lg bg-indigo-600 text-white text-[10px] font-bold shrink-0">Discuter</span>
        </button>
      `;
    })
    .join('');

  const byUid = new Map(filtered.map((u) => [u.uid, u]));
  listEl.querySelectorAll<HTMLButtonElement>('.msg-dm-pick-btn').forEach((btn) => {
    btn.onclick = () => {
      const picked = byUid.get(btn.dataset.dmUid || '');
      if (picked) void startDirectMessageWithMember(friendUserToMember(picked));
    };
  });
}

function renderGroupPickerUsers(): void {
  const pickerEl = document.getElementById('msg-group-users-picker');
  if (!pickerEl) return;

  const me = getMe();
  const dirUsers = msgState.getDirectoryUsers().filter((u) => u.uid !== me.uid);
  if (!dirUsers.length) {
    pickerEl.innerHTML = `<span class="text-[11px] text-slate-400 px-1">Aucun inscrit chargé — utilisez le champ ci-dessous ou cliquez Actualiser.</span>`;
    return;
  }

  pickerEl.innerHTML = dirUsers
    .map((u) => {
      const selected = msgState.selectedGroupMemberUids.has(u.uid);
      const label = safeUserLabel('', u.matricule, u.uid, u.pseudo);
      return `
        <button type="button" data-grp-uid="${escapeHtml(u.uid)}"
          class="msg-grp-pick-chip px-2 py-1 rounded-lg text-[10px] font-bold border transition flex items-center gap-1 ${
            selected
              ? 'bg-teal-600 text-white border-teal-600'
              : 'bg-slate-50 hover:bg-teal-50 text-slate-700 border-slate-200'
          }">
          <i class="fa-solid ${selected ? 'fa-check' : 'fa-plus'} text-[9px]"></i>
          <span>${escapeHtml(label)}</span>
        </button>
      `;
    })
    .join('');

  pickerEl.querySelectorAll<HTMLButtonElement>('.msg-grp-pick-chip').forEach((btn) => {
    btn.onclick = () => {
      const uid = btn.dataset.grpUid || '';
      if (!uid) return;
      if (msgState.selectedGroupMemberUids.has(uid)) {
        msgState.selectedGroupMemberUids.delete(uid);
      } else {
        msgState.selectedGroupMemberUids.add(uid);
      }
      renderGroupPickerUsers();
    };
  });
}

function openNewConversationModal(mode: 'dm' | 'group'): void {
  const modal = document.getElementById('msg-new-modal');
  const title = document.getElementById('msg-new-modal-title');
  const formDm = document.getElementById('msg-form-dm');
  const formGroup = document.getElementById('msg-form-group');
  if (!modal || !title || !formDm || !formGroup) return;

  modal.classList.remove('hidden');
  if (mode === 'group') {
    title.textContent = 'Créer un groupe de discussion';
    formDm.classList.add('hidden');
    formGroup.classList.remove('hidden');
    renderGroupPickerUsers();
  } else {
    title.textContent = 'Nouveau message privé (1-to-1)';
    formGroup.classList.add('hidden');
    formDm.classList.remove('hidden');
    renderNewModalUsersList();
  }
}

function closeNewConversationModal(): void {
  document.getElementById('msg-new-modal')?.classList.add('hidden');
}

function toggleGroupInfoDrawer(forceState: boolean | null = null): void {
  const drawer = document.getElementById('msg-group-drawer');
  const conv = getActiveConversation();
  if (!drawer || !conv || conv.type !== 'group') return;

  const shouldOpen = forceState !== null ? forceState : drawer.classList.contains('hidden');
  drawer.classList.toggle('hidden', !shouldOpen);
  if (!shouldOpen) return;

  const me = getMe();
  const membersHtml = (conv.membersMeta || [])
    .map(
      (m) => `
      <div class="flex items-center justify-between bg-white px-2 py-1 rounded-lg border">
        <span class="truncate font-medium">${escapeHtml(safeUserLabel(m.name, m.matricule, m.uid))}</span>
        <button type="button" data-remove-uid="${escapeHtml(m.uid)}" class="msg-remove-member text-rose-600 font-bold text-[10px] hover:underline">
          ${m.uid === me.uid ? 'Quitter' : 'Retirer'}
        </button>
      </div>
    `
    )
    .join('');

  const existingUids = new Set(conv.memberUids || []);
  const availableToAdd = msgState.getDirectoryUsers().filter((u) => u.uid !== me.uid && !existingUids.has(u.uid));
  const quickAddChipsHtml = availableToAdd.length
    ? `<div class="space-y-1">
         <div class="text-[10px] font-bold text-slate-500">Ajouter un inscrit en 1 clic :</div>
         <div class="flex flex-wrap gap-1">
           ${availableToAdd
             .slice(0, 12)
             .map((u) => {
               const label = safeUserLabel('', u.matricule, u.uid, u.pseudo);
               return `<button type="button" data-quick-add-uid="${escapeHtml(u.uid)}" class="msg-drawer-quick-add px-2 py-0.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[10px] font-bold">+ ${escapeHtml(label)}</button>`;
             })
             .join('')}
         </div>
       </div>`
    : '';

  drawer.innerHTML = `
    <div class="flex items-center gap-1.5">
      <input type="text" id="msg-drawer-rename-input" value="${escapeHtml(conv.name)}" class="flex-1 px-2 py-1 border rounded-lg bg-white text-[11px]" placeholder="Nom du groupe">
      <button type="button" id="msg-drawer-rename" class="px-2 py-1 bg-indigo-600 text-white rounded-lg text-[11px] font-bold">Renommer</button>
    </div>
    <div class="flex items-center gap-1.5">
      <input type="text" id="msg-drawer-add-input" class="flex-1 px-2 py-1 border rounded-lg bg-white text-[11px]" placeholder="Pseudo, matricule ou e-mail à ajouter...">
      <button type="button" id="msg-drawer-add-btn" class="px-2 py-1 bg-teal-600 text-white rounded-lg text-[11px] font-bold">+ Ajouter</button>
    </div>
    ${quickAddChipsHtml}
    <div class="font-bold text-slate-700">Membres (${(conv.membersMeta || []).length})</div>
    <div class="space-y-1">${membersHtml}</div>
  `;

  document.getElementById('msg-drawer-rename')!.onclick = () => void renameActiveGroup();
  document.getElementById('msg-drawer-add-btn')!.onclick = () => void addMemberToActiveGroup();
  drawer.querySelectorAll<HTMLButtonElement>('.msg-drawer-quick-add').forEach((btn) => {
    btn.onclick = () => {
      const target = availableToAdd.find((u) => u.uid === btn.dataset.quickAddUid);
      if (!target) return;
      const addInput = document.getElementById('msg-drawer-add-input') as HTMLInputElement | null;
      if (addInput) addInput.value = target.matricule || target.uid;
      void addMemberToActiveGroup();
    };
  });
  drawer.querySelectorAll<HTMLButtonElement>('.msg-remove-member').forEach((btn) => {
    btn.onclick = () => void removeMemberFromActiveGroup(btn.dataset.removeUid || '');
  });
}

function renderConversationsList(): void {
  const container = document.getElementById('msg-conversations-list');
  if (!container) return;

  const me = getMe();
  const visible = getVisibleConversations();
  const filtered = visible.filter((c) => {
    if (msgState.activeTab !== 'all' && c.type !== msgState.activeTab) return false;
    if (!msgState.searchQuery) return true;
    const title = getConversationDisplayTitle(c).toLowerCase();
    const last = (c.lastMessageText || '').toLowerCase();
    const memberMatch = (c.membersMeta || []).some((m) =>
      `${m.name || ''} ${m.matricule || ''} ${m.email || ''}`.toLowerCase().includes(msgState.searchQuery)
    );
    return title.includes(msgState.searchQuery) || last.includes(msgState.searchQuery) || memberMatch;
  });

  const convsHtml = filtered
    .map((c) => {
      const shortTitle = getConversationShortName(c);
      const isActive = c.id === msgState.activeConvId;
      const isUnread = (c.lastMessageAtMs || 0) > (msgState.readMap[c.id] || 0);
      const otherDm = getOtherDmMember(c);
      const isOnline = otherDm ? msgState.isUserOnline(otherDm.uid) : false;
      const timeLabel = formatCompactMsgTime(c.lastMessageAtMs);
      const previewPrefix =
        c.lastMessageSender && c.lastMessageSender === me.name
          ? 'Vous : '
          : c.type === 'group' && c.lastMessageSender
          ? `${c.lastMessageSender.split(' ')[0]} : `
          : '';

      const avatarHtml =
        c.type === 'group'
          ? `<div class="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-teal-100 text-teal-700 relative">
               <i class="fa-solid fa-users text-xs"></i>
             </div>`
          : `<div class="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-indigo-100 text-indigo-700 font-bold text-xs relative">
               ${escapeHtml(getInitials(shortTitle))}
               ${
                 isOnline
                   ? `<span class="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white absolute bottom-0 right-0" title="En ligne"></span>`
                   : ''
               }
             </div>`;

      return `
        <div data-conv-id="${escapeHtml(c.id)}"
          class="msg-conv-item group w-full text-left px-2.5 py-2 flex items-center gap-2.5 cursor-pointer transition ${
            isActive ? 'bg-indigo-50' : 'hover:bg-white'
          }">
          ${avatarHtml}
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1.5">
              <span class="text-xs truncate ${isUnread ? 'font-extrabold text-slate-900' : 'font-semibold text-slate-800'}">
                ${escapeHtml(shortTitle)}
              </span>
              <span class="text-[10px] shrink-0 ${isUnread ? 'font-bold text-indigo-600' : 'text-slate-400'}">
                ${escapeHtml(timeLabel)}
              </span>
            </div>
            <div class="flex items-center justify-between gap-1.5 mt-0.5">
              <span class="text-[11px] truncate ${isUnread ? 'font-bold text-slate-800' : 'text-slate-500'}">
                ${escapeHtml(previewPrefix + (c.lastMessageText || ''))}
              </span>
              <div class="flex items-center gap-1 shrink-0">
                ${isUnread ? `<span class="w-2 h-2 rounded-full bg-indigo-600 shrink-0"></span>` : ''}
                <button type="button" data-archive-conv="${escapeHtml(c.id)}"
                  class="msg-archive-conv-btn opacity-75 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                  title="Supprimer de la liste (gardé dans l'historique)">
                  <i class="fa-solid fa-trash-can text-[10px]"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  // Section rapide des personnes inscrites sur Firebase dans Messenger
  const dirUsers = msgState.getDirectoryUsers().filter((u) => u.uid !== me.uid);
  const diag = msgState.getDirectoryDiagnostic();
  const existingDmPeerUids = new Set(
    visible
      .filter((c) => c.type === 'dm')
      .map((c) => getOtherDmMember(c)?.uid || '')
      .filter(Boolean)
  );

  const matchingDirUsers = msgState.searchQuery
    ? dirUsers.filter((u) =>
        `${u.pseudo || ''} ${u.matricule} ${u.email} ${u.backupEmail || ''} ${u.currentStageName || ''}`
          .toLowerCase()
          .includes(msgState.searchQuery)
      )
    : dirUsers.filter((u) => !existingDmPeerUids.has(u.uid));

  let quickUsersHtml = '';
  if (msgState.activeTab !== 'group' || Boolean(msgState.searchQuery)) {
    if (diag.status === 'permission-denied') {
      quickUsersHtml = `
        <div class="p-2.5 bg-rose-50/80 border-t border-rose-200 text-[11px] text-rose-900 space-y-1">
          <div class="font-bold">Inscrits Firebase masqués (règles Firestore)</div>
          <button type="button" id="msg-list-open-friends" class="text-rose-700 font-bold underline">Ouvrir Amis pour copier la règle</button>
        </div>
      `;
    } else if (matchingDirUsers.length > 0) {
      const shown = matchingDirUsers.slice(0, 10);
      quickUsersHtml = `
        <div class="bg-slate-100/70 border-t border-slate-200">
          <div class="px-2.5 py-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-slate-500">
            <span>Inscrits Firebase (${matchingDirUsers.length})</span>
            <button type="button" id="msg-list-open-friends" class="text-indigo-600 hover:underline normal-case">Tout voir</button>
          </div>
          ${shown
            .map((u) => {
              const online = msgState.isUserOnline(u.uid);
              const label = safeUserLabel('', u.matricule, u.uid, u.pseudo);
              const subLabel = u.currentStageName
                ? u.currentStageName
                : u.pseudo
                ? `Pseudo : ${u.pseudo}`
                : 'Inscrit Firebase';
              return `
                <button type="button" data-quick-dm-uid="${escapeHtml(u.uid)}"
                  class="msg-quick-dm-btn w-full text-left px-2.5 py-1.5 hover:bg-white flex items-center gap-2 transition">
                  <div class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-[10px] relative ${
                    online ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                  }">
                    ${escapeHtml(getInitials(label))}
                    ${
                      online
                        ? `<span class="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white bottom-0 right-0 absolute"></span>`
                        : ''
                    }
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="text-[11px] font-bold text-slate-800 truncate">${escapeHtml(label)}</div>
                    <div class="text-[10px] text-slate-500 truncate">
                      ${escapeHtml(subLabel)}
                    </div>
                  </div>
                  <span class="text-[10px] font-bold text-indigo-600 shrink-0"><i class="fa-regular fa-paper-plane"></i></span>
                </button>
              `;
            })
            .join('')}
        </div>
      `;
    } else if (!filtered.length) {
      quickUsersHtml = `
        <div class="p-3 text-center text-[11px] text-slate-400 space-y-1">
          <div>Aucun autre inscrit visible sur Firebase pour le moment.</div>
          <button type="button" id="msg-list-open-friends" class="text-indigo-600 font-bold underline">Vérifier dans Amis &amp; Annuaire</button>
        </div>
      `;
    }
  }

  if (!filtered.length && !quickUsersHtml) {
    container.innerHTML = `<div class="p-4 text-center text-[11px] text-slate-400">Aucune discussion visible.</div>`;
    return;
  }

  container.innerHTML =
    (filtered.length
      ? convsHtml
      : `<div class="p-3 text-center text-[11px] text-slate-400">Aucune discussion en cours.</div>`) + quickUsersHtml;

  container.querySelectorAll<HTMLElement>('.msg-conv-item').forEach((row) => {
    row.onclick = () => openConversation(row.dataset.convId || '');
  });

  container.querySelectorAll<HTMLButtonElement>('.msg-archive-conv-btn').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const id = btn.dataset.archiveConv || '';
      if (id) void archiveConversationToHistory(id);
    };
  });

  const byUid = new Map(matchingDirUsers.map((u) => [u.uid, u]));
  container.querySelectorAll<HTMLButtonElement>('.msg-quick-dm-btn').forEach((btn) => {
    btn.onclick = () => {
      const picked = byUid.get(btn.dataset.quickDmUid || '');
      if (picked) void startDirectMessageWithMember(friendUserToMember(picked));
    };
  });

  document.getElementById('msg-list-open-friends')?.addEventListener('click', () => {
    msgState.onOpenFriends?.();
  });
}

function renderActiveHeader(): void {
  const conv = getActiveConversation();
  const titleEl = document.getElementById('msg-active-title');
  const subEl = document.getElementById('msg-active-subtitle');
  const actionsEl = document.getElementById('msg-group-actions');
  const archiveBtn = document.getElementById('msg-btn-archive-conv');
  if (!titleEl || !subEl) return;

  if (!conv) {
    titleEl.textContent = 'Sélectionnez une discussion';
    subEl.textContent = 'Messages privés et groupes cliniques';
    actionsEl?.classList.add('hidden');
    archiveBtn?.classList.add('hidden');
    document.getElementById('msg-group-drawer')?.classList.add('hidden');
    return;
  }

  titleEl.textContent = getConversationDisplayTitle(conv);
  archiveBtn?.classList.remove('hidden');

  if (conv.type === 'group') {
    subEl.textContent = `${(conv.memberUids || []).length} membre(s)`;
    subEl.className = 'text-[10px] text-slate-500 truncate';
    actionsEl?.classList.remove('hidden');
  } else {
    const other = getOtherDmMember(conv);
    const online = other ? msgState.isUserOnline(other.uid) : false;
    subEl.textContent = online ? '● En ligne maintenant' : 'Message privé direct';
    subEl.className = online ? 'text-[10px] font-bold text-emerald-600 truncate' : 'text-[10px] text-slate-500 truncate';
    actionsEl?.classList.add('hidden');
    document.getElementById('msg-group-drawer')?.classList.add('hidden');
  }
}

function renderMessagesStream(msgs: MessengerMessage[]): void {
  const box = document.getElementById('messenger-messages');
  if (!box) return;

  const me = getMe();
  const visibleMsgs = msgs.filter((m) => !m.deleted);

  if (!visibleMsgs.length) {
    box.innerHTML = msgs.length
      ? `<div class="text-center text-slate-400 text-[11px] py-8">Aucun message visible. Les messages supprimés restent dans l'historique (<span class="font-bold">Supprimés</span>).</div>`
      : `<div class="text-center text-slate-400 text-[11px] py-8">Aucun message. Envoyez le premier !</div>`;
    return;
  }

  box.innerHTML = visibleMsgs
    .map((m) => {
      const mine = m.senderUid === me.uid;
      const msgKey = m.id || String(m.createdAtMs);
      const att = m.attachment;
      const attHtml = att
        ? `<div class="mt-1.5 p-2 rounded-xl border ${mine ? 'bg-indigo-700/70 border-indigo-400 text-white' : 'bg-sky-50 border-sky-200 text-slate-800'} text-[11px] space-y-1">
             <div class="font-bold"><i class="fa-solid fa-file-medical mr-1"></i>${escapeHtml(att.patientName)} ${att.age ? `(${escapeHtml(att.age)})` : ''}</div>
             <div class="opacity-90">${escapeHtml(att.motif || '')}</div>
             ${att.excerpt ? `<div class="whitespace-pre-line font-mono text-[10px] opacity-85 border-t pt-1 mt-1">${escapeHtml(att.excerpt)}</div>` : ''}
           </div>`
        : '';

      return `
        <div class="group flex ${mine ? 'justify-end' : 'justify-start'} items-end gap-1.5">
          ${
            mine
              ? `<div class="flex items-center gap-1 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 transition pb-1">
                   <button type="button" data-msg-copy="${escapeHtml(msgKey)}" class="msg-copy-btn p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-white" title="Copier">
                     <i class="fa-regular fa-copy text-[10px]"></i>
                   </button>
                   <button type="button" data-msg-del="${escapeHtml(msgKey)}" class="msg-del-btn p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Supprimer (gardé dans l'historique)">
                     <i class="fa-solid fa-trash-can text-[10px]"></i>
                   </button>
                 </div>`
              : ''
          }
          <div class="max-w-[80%] px-3 py-2 rounded-2xl ${
            mine ? 'bg-indigo-600 text-white rounded-br-sm' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
          }">
            ${!mine ? `<div class="text-[10px] font-bold text-indigo-600 mb-0.5">${escapeHtml(safeUserLabel('', m.senderMatricule, m.senderUid))}</div>` : ''}
            ${m.text ? `<div class="whitespace-pre-line break-words">${escapeHtml(m.text)}</div>` : ''}
            ${attHtml}
            <div class="text-[9px] opacity-70 mt-1 text-right">${escapeHtml(m.timeStr || '')}</div>
          </div>
          ${
            !mine
              ? `<div class="flex items-center gap-1 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 transition pb-1">
                   <button type="button" data-msg-copy="${escapeHtml(msgKey)}" class="msg-copy-btn p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-white" title="Copier">
                     <i class="fa-regular fa-copy text-[10px]"></i>
                   </button>
                   <button type="button" data-msg-del="${escapeHtml(msgKey)}" class="msg-del-btn p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Masquer (gardé dans l'historique)">
                     <i class="fa-solid fa-trash-can text-[10px]"></i>
                   </button>
                 </div>`
              : ''
          }
        </div>
      `;
    })
    .join('');

  box.querySelectorAll<HTMLButtonElement>('.msg-copy-btn').forEach((btn) => {
    btn.onclick = () => {
      const key = btn.dataset.msgCopy || '';
      const found = msgState.currentMessages.find((m) => (m.id || String(m.createdAtMs)) === key);
      if (!found) return;
      const content =
        found.text ||
        (found.attachment ? `${found.attachment.patientName} — ${found.attachment.motif}\n${found.attachment.excerpt}` : '');
      if (content) {
        void navigator.clipboard?.writeText?.(content);
        msgState.toast('Message copié');
      }
    };
  });

  box.querySelectorAll<HTMLButtonElement>('.msg-del-btn').forEach((btn) => {
    btn.onclick = () => {
      const key = btn.dataset.msgDel || '';
      if (key) void softDeleteMessengerMessage(key);
    };
  });

  box.scrollTop = box.scrollHeight;
}

function renderDeletedHistoryView(): void {
  const listEl = document.getElementById('msg-trash-list');
  const subEl = document.getElementById('msg-trash-subtitle');
  const clearBtn = document.getElementById('msg-trash-clear-all');
  if (!listEl) return;

  const total = msgState.deletedHistory.length;
  if (subEl) {
    subEl.textContent =
      total > 0
        ? `${total} élément(s) conservé(s) — restaurable à tout moment`
        : 'Aucun message ou discussion supprimé';
  }

  if (clearBtn) {
    clearBtn.textContent = msgState.pendingPurgeAll ? 'Confirmer vider ?' : 'Tout vider';
    clearBtn.className = msgState.pendingPurgeAll
      ? 'px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold shrink-0'
      : 'px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold shrink-0';
    clearBtn.classList.toggle('hidden', total === 0);
  }

  const filtered = msgState.deletedHistory.filter((item) => {
    if (msgState.trashFilter !== 'all' && item.kind !== msgState.trashFilter) return false;
    if (!msgState.trashSearchQuery) return true;
    const hay = `${item.convTitle} ${item.senderName || ''} ${item.text || ''} ${item.attachment?.patientName || ''}`.toLowerCase();
    return hay.includes(msgState.trashSearchQuery);
  });

  if (!filtered.length) {
    listEl.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl p-6 text-center text-slate-400 space-y-1">
        <i class="fa-solid fa-box-archive text-lg text-slate-300"></i>
        <div class="text-xs font-semibold text-slate-500">Aucun historique supprimé</div>
        <div class="text-[11px]">Lorsque vous supprimez un message ou une discussion, il reste conservé ici.</div>
      </div>
    `;
    return;
  }

  listEl.innerHTML = filtered
    .map((item) => {
      const isConv = item.kind === 'conversation';
      const badgeHtml = isConv
        ? `<span class="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold text-[10px]">Discussion</span>`
        : `<span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-bold text-[10px]">Message</span>`;

      const attHtml = item.attachment
        ? `<div class="mt-1 p-1.5 rounded-lg bg-sky-50 border border-sky-200 text-[11px] text-slate-700">
             <span class="font-bold"><i class="fa-solid fa-file-medical mr-1"></i>${escapeHtml(item.attachment.patientName)}</span>
             ${item.attachment.motif ? ` — ${escapeHtml(item.attachment.motif)}` : ''}
           </div>`
        : '';

      return `
        <div class="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5 shadow-xs">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 min-w-0">
              ${badgeHtml}
              <span class="font-bold text-slate-800 truncate">${escapeHtml(item.convTitle || 'Discussion')}</span>
            </div>
            <span class="text-[10px] text-slate-400 shrink-0">Suppr. ${escapeHtml(formatFullDateTime(item.deletedAtMs))}</span>
          </div>
          <div class="text-[11px] text-slate-600">
            <span class="font-semibold text-slate-700">${escapeHtml(item.senderName || 'Clinicien')}</span>
            ${item.createdAtMs ? `<span class="text-slate-400"> • envoyé ${escapeHtml(formatFullDateTime(item.createdAtMs))}</span>` : ''}
          </div>
          ${
            item.text
              ? `<div class="p-2 rounded-lg bg-slate-50 border border-slate-100 text-slate-700 whitespace-pre-line break-words">${escapeHtml(item.text)}</div>`
              : ''
          }
          ${attHtml}
          <div class="flex items-center justify-end gap-1.5 pt-0.5">
            <button type="button" data-restore-id="${escapeHtml(item.id)}"
              class="msg-trash-restore px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1">
              <i class="fa-solid fa-rotate-left"></i><span>Restaurer</span>
            </button>
            <button type="button" data-purge-id="${escapeHtml(item.id)}"
              class="msg-trash-purge px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 text-[11px] font-bold"
              title="Effacer définitivement">
              Effacer
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll<HTMLButtonElement>('.msg-trash-restore').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.restoreId || '';
      if (id) void restoreDeletedEntry(id);
    };
  });

  listEl.querySelectorAll<HTMLButtonElement>('.msg-trash-purge').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.purgeId || '';
      if (id) void purgeDeletedEntry(id);
    };
  });
}

function updateUnreadBadge(): void {
  const visible = getVisibleConversations();
  const unreadCount = visible.filter(
    (c) => (c.lastMessageAtMs || 0) > (msgState.readMap[c.id] || 0)
  ).length;
  const label = unreadCount > 9 ? '9+' : String(unreadCount);

  ['messenger-badge', 'header-messenger-badge'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = label;
    el.classList.toggle('hidden', unreadCount === 0);
  });
}

export function toggleMessengerWindow(): void {
  const win = document.getElementById('messenger-window');
  if (!win) return;
  win.classList.toggle('hidden');
  if (!win.classList.contains('hidden')) {
    renderConversationsList();
    renderDeletedHistoryView();
    const visible = getVisibleConversations();
    if (msgState.activeConvId) {
      markConversationRead(msgState.activeConvId, Date.now());
      renderConversationsList();
      renderActiveHeader();
    } else if (visible[0] && window.innerWidth >= 640 && !msgState.showTrashView) {
      openConversation(visible[0].id);
    }
  }
}

export function toggleMessengerBubble(): void {
  toggleMessengerWindow();
}

export function openGroupsModal(): void {
  const win = document.getElementById('messenger-window');
  if (win && win.classList.contains('hidden')) {
    toggleMessengerWindow();
  }
  setTrashView(false);
  openNewConversationModal('group');
}

export function closeGroupsModal(): void {
  closeNewConversationModal();
}
