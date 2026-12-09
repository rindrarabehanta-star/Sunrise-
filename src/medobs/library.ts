import { saveAs } from 'file-saver';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  LibraryFileCategory,
  LibraryFileRecord,
  LibraryScope,
  OdProtocol,
  OdQuestionItem,
} from './types';
import { $, $input, escapeHtml, showToast } from './utils';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface LibraryModuleOptions {
  db: Firestore | null;
  getActiveUid: () => string;
  getUserPseudo: () => string;
  isOffline: () => boolean;
  isAdmin: () => boolean;
  isApproved: () => boolean;
  onReturnHome: () => void;
  onReturnToObservation?: () => void;
  hasActiveObservation?: () => boolean;
  onLibraryChanged?: () => void;
}

interface LibraryModuleState {
  db: Firestore | null;
  getActiveUid: () => string;
  getUserPseudo: () => string;
  isOffline: () => boolean;
  isAdmin: () => boolean;
  isApproved: () => boolean;
  onReturnHome: () => void;
  onReturnToObservation?: () => void;
  hasActiveObservation?: () => boolean;
  onLibraryChanged?: () => void;
  activeScope: LibraryScope;
  categoryFilter: 'all' | LibraryFileCategory;
  searchQuery: string;
  publicFiles: LibraryFileRecord[];
  personalFiles: LibraryFileRecord[];
  unsubPublic: Unsubscribe | null;
  unsubPersonal: Unsubscribe | null;
  previewFileId: string | null;
  showUploadForm: boolean;
  inputMode: 'file' | 'json_paste';
  selectedFileDraft: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    contentText: string;
    dataUrl: string;
  } | null;
  cloudError: string;
  lastBoundKey: string;
  pendingDeleteId: string | null;
  deleteTimer?: ReturnType<typeof setTimeout>;
  saving: boolean;
}

const LOCAL_LIBRARY_STORAGE_PREFIX = 'medobs_library_cache_v1_';
const MAX_CONTENT_TEXT_CHARS = 600_000;
const MAX_DATA_URL_CHARS = 720_000;
const MAX_RAW_FILE_BYTES = 520_000;

const CATEGORY_META: Record<
  LibraryFileCategory,
  { label: string; badgeClass: string; icon: string }
> = {
  od_json: {
    label: 'Orientation Diagnostique (JSON)',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
    icon: 'fa-diagram-project',
  },
  referentiel: {
    label: 'Référentiel / Cours',
    badgeClass: 'bg-sky-100 text-sky-900 border border-sky-200',
    icon: 'fa-book-medical',
  },
  modele: {
    label: 'Modèle clinique',
    badgeClass: 'bg-indigo-100 text-indigo-900 border border-indigo-200',
    icon: 'fa-file-lines',
  },
  autre: {
    label: 'Document / Autre',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
    icon: 'fa-file',
  },
};

const state: LibraryModuleState = {
  db: null,
  getActiveUid: () => 'local_user',
  getUserPseudo: () => 'Clinicien',
  isOffline: () => true,
  isAdmin: () => false,
  isApproved: () => false,
  onReturnHome: () => {},
  activeScope: 'public',
  categoryFilter: 'all',
  searchQuery: '',
  publicFiles: [],
  personalFiles: [],
  unsubPublic: null,
  unsubPersonal: null,
  previewFileId: null,
  showUploadForm: false,
  inputMode: 'file',
  selectedFileDraft: null,
  cloudError: '',
  lastBoundKey: '',
  pendingDeleteId: null,
  saving: false,
};

function isPermissionDeniedMsg(raw: string): boolean {
  const lower = raw.toLowerCase();
  return (
    lower.includes('permission') ||
    lower.includes('insufficient') ||
    lower.includes('permission-denied')
  );
}

function reportLibraryFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string
): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const info = {
    error: raw,
    operationType,
    path,
    uid: state.getActiveUid(),
  };
  console.warn('Firestore Library Fallback:', JSON.stringify(info));
  if (isPermissionDeniedMsg(raw)) {
    return 'Synchronisation cloud de library_files en attente : publiez les règles firestore.rules à jour (section library_files) dans la Console Firebase. Mode local actif en attendant.';
  }
  return raw || 'Erreur réseau Firestore.';
}

function getLocalCacheKey(): string {
  return `${LOCAL_LIBRARY_STORAGE_PREFIX}${state.getActiveUid() || 'local_user'}`;
}

function loadLocalLibraryCache(): LibraryFileRecord[] {
  try {
    const raw = localStorage.getItem(getLocalCacheKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LibraryFileRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalLibraryCache(): void {
  try {
    const merged = getAllVisibleLibraryFiles();
    localStorage.setItem(getLocalCacheKey(), JSON.stringify(merged));
  } catch {
    // ignore quota errors on large caches
  }
}

function getAllVisibleLibraryFiles(): LibraryFileRecord[] {
  const map = new Map<string, LibraryFileRecord>();
  state.publicFiles.forEach((f) => {
    if (f?.id) map.set(f.id, f);
  });
  state.personalFiles.forEach((f) => {
    if (f?.id) map.set(f.id, f);
  });
  return Array.from(map.values()).sort((a, b) =>
    (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
  );
}

function normalizeLibraryRecord(id: string, raw: Record<string, unknown>): LibraryFileRecord {
  const scope: LibraryScope = raw.scope === 'public' ? 'public' : 'personal';
  const catRaw = String(raw.category || 'autre');
  const category: LibraryFileCategory =
    catRaw === 'od_json' || catRaw === 'referentiel' || catRaw === 'modele' ? catRaw : 'autre';
  return {
    id: String(raw.id || id),
    ownerUid: String(raw.ownerUid || ''),
    ownerPseudo: String(raw.ownerPseudo || 'Clinicien'),
    scope,
    category,
    title: String(raw.title || raw.fileName || 'Fichier sans titre'),
    description: String(raw.description || ''),
    fileName: String(raw.fileName || 'document.json'),
    mimeType: String(raw.mimeType || 'application/json'),
    sizeBytes: Number(raw.sizeBytes || 0),
    contentText: String(raw.contentText || ''),
    dataUrl: String(raw.dataUrl || ''),
    useForAi: Boolean(raw.useForAi),
    tags: Array.isArray(raw.tags)
      ? raw.tags.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 10)
      : [],
    createdAt: String(raw.createdAt || ''),
    updatedAt: String(raw.updatedAt || raw.createdAt || ''),
  };
}

function formatByteSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${Math.max(0, bytes)} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

function sanitizeJsonSafeParse(rawText: string): unknown | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function isTextOrJsonFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  if (
    lower.endsWith('.json') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.yaml') ||
    lower.endsWith('.yml')
  ) {
    return true;
  }
  return file.type.startsWith('text/') || file.type === 'application/json';
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Impossible de lire le fichier texte.'));
    reader.readAsText(file, 'utf-8');
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Impossible de lire le fichier binaire.'));
    reader.readAsDataURL(file);
  });
}

function decodeDataUrlToBlob(dataUrl: string, fallbackMime: string): Blob {
  const parts = dataUrl.split(',');
  if (parts.length < 2) {
    return new Blob([dataUrl], { type: fallbackMime || 'application/octet-stream' });
  }
  const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime || 'application/octet-stream';
  const binaryStr = atob(parts[1]);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i += 1) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function downloadLibraryFile(fileId: string): void {
  const file = getAllVisibleLibraryFiles().find((f) => f.id === fileId);
  if (!file) {
    showToast('Fichier introuvable.');
    return;
  }
  try {
    let blob: Blob;
    if (file.contentText) {
      blob = new Blob([file.contentText], {
        type: file.mimeType || 'application/json;charset=utf-8',
      });
    } else if (file.dataUrl) {
      blob = decodeDataUrlToBlob(file.dataUrl, file.mimeType);
    } else {
      showToast('Ce fichier ne contient aucune donnée téléchargeable.');
      return;
    }
    saveAs(blob, file.fileName || `${file.title}.json`);
    showToast(`Téléchargement : ${file.fileName}`);
  } catch (err) {
    console.error('Download failed:', err);
    showToast('Échec du téléchargement du fichier.');
  }
}

function normalizeQuestionItem(raw: Record<string, unknown>, idx: number): OdQuestionItem {
  const refs = Array.isArray(raw.reformulations_mg)
    ? raw.reformulations_mg
        .filter((r) => r && typeof r === 'object')
        .map((r) => ({
          mg: String((r as Record<string, unknown>).mg || ''),
          fr: String((r as Record<string, unknown>).fr || ''),
        }))
    : [];
  const cuts = Array.isArray(raw.questions_decoupees)
    ? raw.questions_decoupees
        .filter((r) => r && typeof r === 'object')
        .map((r) => ({
          mg: String((r as Record<string, unknown>).mg || ''),
          fr: String((r as Record<string, unknown>).fr || ''),
        }))
    : [];
  const rawClosed =
    raw.question_fermee && typeof raw.question_fermee === 'object'
      ? (raw.question_fermee as Record<string, unknown>)
      : null;

  return {
    id: String(raw.id || `lib_q_${idx + 1}`),
    bloc: String(raw.bloc || 'orientation'),
    ordre: Number(raw.ordre || idx + 1),
    axe_clinique: String(raw.axe_clinique || raw.axe || `Axe ${idx + 1}`),
    texte_mg: String(raw.texte_mg || raw.mg || raw.texte_fr || ''),
    texte_fr: String(raw.texte_fr || raw.fr || raw.texte_mg || `Question ${idx + 1}`),
    reformulations_mg: refs,
    questions_decoupees: cuts,
    question_fermee: rawClosed
      ? {
          mg: String(rawClosed.mg || ''),
          fr: String(rawClosed.fr || ''),
          choix: Array.isArray(rawClosed.choix)
            ? rawClosed.choix.map((c) => String(c || '')).filter(Boolean)
            : [],
        }
      : undefined,
    reponses_types: Array.isArray(raw.reponses_types)
      ? raw.reponses_types.map((r) => String(r || '')).filter(Boolean)
      : [],
    est_drapeau_rouge: Boolean(raw.est_drapeau_rouge),
  };
}

function tryConvertSingleObjectToOdProtocol(
  obj: Record<string, unknown>,
  fallbackId: string,
  fallbackMotif: string
): OdProtocol | null {
  if (!Array.isArray(obj.questions) || obj.questions.length === 0) {
    return null;
  }
  const motif = String(obj.motif || obj.titre || obj.title || fallbackMotif || '').trim();
  if (!motif) return null;

  const questions = obj.questions
    .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
    .map((q, i) => normalizeQuestionItem(q, i));
  if (questions.length === 0) return null;

  const blocs = Array.isArray(obj.blocs)
    ? obj.blocs
        .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
        .map((b, i) => ({
          id: String(b.id || `bloc_${i + 1}`),
          titre: String(b.titre || b.title || `Bloc ${i + 1}`),
        }))
    : [{ id: 'orientation', titre: 'Orientation diagnostique' }];

  const aide =
    obj.aide_memoire && typeof obj.aide_memoire === 'object'
      ? (obj.aide_memoire as Record<string, unknown>)
      : {};

  return {
    id: String(obj.id || fallbackId),
    motif,
    motsClesMg: Array.isArray(obj.motsClesMg)
      ? obj.motsClesMg.map((k) => String(k || '').trim()).filter(Boolean)
      : [],
    blocs,
    drapeaux_rouges: Array.isArray(obj.drapeaux_rouges)
      ? obj.drapeaux_rouges.map((d) => String(d || '').trim()).filter(Boolean)
      : [],
    questions,
    aide_memoire: {
      signes_physiques: Array.isArray(aide.signes_physiques)
        ? aide.signes_physiques.map((x) => String(x || '')).filter(Boolean)
        : [],
      bilans_paracliniques: Array.isArray(aide.bilans_paracliniques)
        ? aide.bilans_paracliniques.map((x) => String(x || '')).filter(Boolean)
        : [],
      diagnostics_etiologiques: Array.isArray(aide.diagnostics_etiologiques)
        ? aide.diagnostics_etiologiques.map((x) => String(x || '')).filter(Boolean)
        : [],
    },
  };
}

export function extractOdProtocolsFromJsonText(
  jsonText: string,
  fileIdPrefix: string,
  fallbackTitle: string
): OdProtocol[] {
  const parsed = sanitizeJsonSafeParse(jsonText);
  if (!parsed) return [];
  const results: OdProtocol[] = [];

  if (Array.isArray(parsed)) {
    parsed.forEach((item, idx) => {
      if (item && typeof item === 'object') {
        const p = tryConvertSingleObjectToOdProtocol(
          item as Record<string, unknown>,
          `${fileIdPrefix}_${idx}`,
          `${fallbackTitle} #${idx + 1}`
        );
        if (p) results.push(p);
      }
    });
    return results;
  }

  if (typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.protocols)) {
      obj.protocols.forEach((item, idx) => {
        if (item && typeof item === 'object') {
          const p = tryConvertSingleObjectToOdProtocol(
            item as Record<string, unknown>,
            `${fileIdPrefix}_${idx}`,
            `${fallbackTitle} #${idx + 1}`
          );
          if (p) results.push(p);
        }
      });
    } else {
      const single = tryConvertSingleObjectToOdProtocol(obj, fileIdPrefix, fallbackTitle);
      if (single) results.push(single);
    }
  }
  return results;
}

export function getDynamicOdProtocolsFromLibrary(): OdProtocol[] {
  const out: OdProtocol[] = [];
  const seenIds = new Set<string>();
  const activeFiles = getAllVisibleLibraryFiles().filter(
    (f) => f.useForAi && Boolean(f.contentText?.trim())
  );
  activeFiles.forEach((f) => {
    const protos = extractOdProtocolsFromJsonText(f.contentText, `lib_${f.id}`, f.title);
    protos.forEach((p) => {
      const uniqueId = seenIds.has(p.id) ? `${p.id}_${f.id.slice(-4)}` : p.id;
      seenIds.add(uniqueId);
      out.push({ ...p, id: uniqueId });
    });
  });
  return out;
}

function compactJsonOrTextExcerpt(file: LibraryFileRecord, maxChars = 1600): string {
  const raw = (file.contentText || '').trim();
  if (!raw) return '';
  const parsed = sanitizeJsonSafeParse(raw);
  let formatted = raw;
  if (parsed && typeof parsed === 'object') {
    try {
      formatted = JSON.stringify(parsed);
    } catch {
      formatted = raw;
    }
  }
  if (formatted.length > maxChars) {
    formatted = `${formatted.slice(0, maxChars)}… [tronqué]`;
  }
  return formatted;
}

function scoreFileRelevance(
  file: LibraryFileRecord,
  queryTokens: string[],
  activeOdId?: string
): number {
  let score = file.scope === 'public' ? 2 : 1;
  if (file.category === 'od_json') score += 3;
  const haystack = `${file.title} ${file.description} ${file.tags.join(' ')} ${file.contentText.slice(0, 2500)}`.toLowerCase();
  if (activeOdId && haystack.includes(activeOdId.toLowerCase())) {
    score += 10;
  }
  queryTokens.forEach((tok) => {
    if (tok.length >= 3 && haystack.includes(tok)) {
      score += 4;
    }
  });
  return score;
}

export function getActiveDiagnosticOrientationsContext(
  motifText = '',
  extraText = '',
  activeOdId = ''
): {
  summaryPrompt: string;
  matchedTitles: string[];
  totalActiveCount: number;
} {
  const aiFiles = getAllVisibleLibraryFiles().filter(
    (f) =>
      f.useForAi &&
      (f.category === 'od_json' || f.category === 'referentiel') &&
      Boolean(f.contentText?.trim())
  );

  if (aiFiles.length === 0) {
    return { summaryPrompt: '', matchedTitles: [], totalActiveCount: 0 };
  }

  const combinedQuery = `${motifText} ${extraText} ${activeOdId}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const tokens = Array.from(
    new Set(
      combinedQuery
        .split(/[^a-z0-9_]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 3)
    )
  ).slice(0, 20);

  const ranked = [...aiFiles]
    .map((file) => ({
      file,
      score: scoreFileRelevance(file, tokens, activeOdId),
    }))
    .sort((a, b) => b.score - a.score);

  const selected = ranked.slice(0, 4);
  const blocks: string[] = [];
  const matchedTitles: string[] = [];
  let totalChars = 0;

  for (const { file } of selected) {
    const remaining = 4400 - totalChars;
    if (remaining < 260) break;
    const excerpt = compactJsonOrTextExcerpt(file, Math.min(1500, remaining));
    if (!excerpt) continue;
    matchedTitles.push(file.title);
    const scopeTag = file.scope === 'public' ? 'Public Admin' : 'Perso';
    const block = `[${file.title} (${scopeTag} · ${file.fileName})]\n${excerpt}`;
    blocks.push(block);
    totalChars += block.length;
  }

  if (blocks.length === 0) {
    return { summaryPrompt: '', matchedTitles: [], totalActiveCount: aiFiles.length };
  }

  const summaryPrompt = [
    'ORIENTATIONS DIAGNOSTIQUES DE LA BIBLIOTHÈQUE MEDOBS (RÉFÉRENTIELS JSON ACTIFS) :',
    'Suis l’arbre décisionnel, la hiérarchie sémiologique, les signes à rechercher et les hypothèses de ces orientations diagnostiques JSON si le motif ou le tableau clinique correspond — SANS JAMAIS inventer de fait ou résultat absent des données du patient.',
    ...blocks,
  ].join('\n\n');

  return {
    summaryPrompt,
    matchedTitles,
    totalActiveCount: aiFiles.length,
  };
}

export function refreshObsLibraryStatusBar(): void {
  const badge = $('obs-library-od-status');
  if (!badge) return;
  const activeCount = getAllVisibleLibraryFiles().filter(
    (f) => f.useForAi && (f.category === 'od_json' || f.category === 'referentiel') && Boolean(f.contentText?.trim())
  ).length;
  if (activeCount === 0) {
    badge.innerHTML = `
      <span class="text-slate-500">Aucune orientation JSON active dans la Bibliothèque</span>
    `;
  } else {
    badge.innerHTML = `
      <span class="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
        <i class="fa-solid fa-diagram-project text-emerald-600"></i>
        <span>${activeCount} orientation${activeCount > 1 ? 's' : ''} diagnostique${activeCount > 1 ? 's' : ''} JSON prête${activeCount > 1 ? 's' : ''} pour l&apos;IA</span>
      </span>
    `;
  }
}

export function detachLibraryListeners(): void {
  if (state.unsubPublic) {
    state.unsubPublic();
    state.unsubPublic = null;
  }
  if (state.unsubPersonal) {
    state.unsubPersonal();
    state.unsubPersonal = null;
  }
  state.publicFiles = [];
  state.personalFiles = [];
  state.cloudError = '';
  state.lastBoundKey = '';
}

export function bindLibrarySession(force = false): void {
  const uid = state.getActiveUid();
  const approved = state.isApproved();
  const offline = state.isOffline();
  const nextKey = `${uid}__${approved ? '1' : '0'}__${offline ? '1' : '0'}`;

  if (!force && state.lastBoundKey === nextKey) {
    return;
  }

  detachLibraryListeners();
  state.lastBoundKey = nextKey;
  const cached = loadLocalLibraryCache();

  if (offline || !state.db || !uid || uid === 'local_user' || !approved) {
    state.publicFiles = cached.filter((f) => f.scope === 'public');
    state.personalFiles = cached.filter((f) => f.scope === 'personal');
    refreshObsLibraryStatusBar();
    state.onLibraryChanged?.();
    renderLibraryView();
    return;
  }

  const publicQuery = query(
    collection(state.db, 'library_files'),
    where('scope', '==', 'public'),
    limit(100)
  );
  state.unsubPublic = onSnapshot(
    publicQuery,
    (snap) => {
      state.cloudError = '';
      state.publicFiles = snap.docs
        .map((d) => normalizeLibraryRecord(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      saveLocalLibraryCache();
      refreshObsLibraryStatusBar();
      state.onLibraryChanged?.();
      renderLibraryView();
    },
    (err) => {
      state.cloudError = reportLibraryFirestoreError(err, OperationType.LIST, 'library_files/public');
      if (state.publicFiles.length === 0) {
        state.publicFiles = cached.filter((f) => f.scope === 'public');
      }
      refreshObsLibraryStatusBar();
      state.onLibraryChanged?.();
      renderLibraryView();
    }
  );

  const personalQuery = query(
    collection(state.db, 'library_files'),
    where('ownerUid', '==', uid),
    limit(100)
  );
  state.unsubPersonal = onSnapshot(
    personalQuery,
    (snap) => {
      state.cloudError = '';
      state.personalFiles = snap.docs
        .map((d) => normalizeLibraryRecord(d.id, d.data() as Record<string, unknown>))
        .filter((f) => f.scope === 'personal')
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      saveLocalLibraryCache();
      refreshObsLibraryStatusBar();
      state.onLibraryChanged?.();
      renderLibraryView();
    },
    (err) => {
      state.cloudError = reportLibraryFirestoreError(err, OperationType.LIST, 'library_files/personal');
      if (state.personalFiles.length === 0) {
        state.personalFiles = cached.filter((f) => f.scope === 'personal');
      }
      refreshObsLibraryStatusBar();
      state.onLibraryChanged?.();
      renderLibraryView();
    }
  );
}

async function saveLibraryFileFromUI(): Promise<void> {
  if (state.saving) return;

  const targetScope = state.activeScope;
  if (targetScope === 'public' && !state.isAdmin()) {
    showToast("Seuls les administrateurs peuvent ajouter des fichiers dans l'espace Public.");
    return;
  }

  const title = ($input('lib-input-title')?.value || '').trim();
  const description = ($input('lib-input-desc')?.value || '').trim();
  const category = (($input('lib-input-category')?.value || 'od_json') as LibraryFileCategory);
  const useForAiCb = $input('lib-input-use-ai') as HTMLInputElement | null;
  const tagsRaw = ($input('lib-input-tags')?.value || '').trim();
  const tags = tagsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 10);

  let fileName = '';
  let mimeType = 'application/json';
  let sizeBytes = 0;
  let contentText = '';
  let dataUrl = '';

  if (state.inputMode === 'json_paste') {
    const pasted = ($input('lib-input-json-text')?.value || '').trim();
    if (!pasted) {
      showToast('Collez le contenu JSON ou texte du fichier.');
      return;
    }
    if (category === 'od_json' && !sanitizeJsonSafeParse(pasted)) {
      showToast('JSON invalide : vérifiez les accolades/guillemets avant d’enregistrer.');
      return;
    }
    if (pasted.length > MAX_CONTENT_TEXT_CHARS) {
      showToast('Le contenu dépasse la limite Firestore (600 Ko texte).');
      return;
    }
    const slug = (title || 'orientation_diagnostique')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    fileName = `${slug || 'orientation'}.${category === 'od_json' ? 'json' : 'txt'}`;
    mimeType = category === 'od_json' ? 'application/json' : 'text/plain';
    contentText = pasted;
    sizeBytes = new Blob([pasted]).size;
  } else {
    if (!state.selectedFileDraft) {
      showToast('Sélectionnez un fichier depuis votre appareil ou passez en mode saisie JSON.');
      return;
    }
    fileName = state.selectedFileDraft.fileName;
    mimeType = state.selectedFileDraft.mimeType;
    sizeBytes = state.selectedFileDraft.sizeBytes;
    contentText = state.selectedFileDraft.contentText;
    dataUrl = state.selectedFileDraft.dataUrl;

    if (category === 'od_json' && contentText && !sanitizeJsonSafeParse(contentText)) {
      showToast('Le fichier sélectionné n’est pas un JSON valide pour l’orientation diagnostique.');
      return;
    }
  }

  const finalTitle = title || fileName;
  const uid = state.getActiveUid() || 'local_user';
  const nowIso = new Date().toISOString();
  const record: LibraryFileRecord = {
    id: `lib_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ownerUid: uid,
    ownerPseudo: state.getUserPseudo() || 'Clinicien',
    scope: targetScope,
    category,
    title: finalTitle.slice(0, 160),
    description: description.slice(0, 1000),
    fileName: fileName.slice(0, 180),
    mimeType: mimeType.slice(0, 120),
    sizeBytes,
    contentText,
    dataUrl,
    useForAi: Boolean(useForAiCb ? useForAiCb.checked : category === 'od_json'),
    tags,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  state.saving = true;
  renderLibraryView();

  try {
    let savedLocallyOnly = false;
    if (!state.isOffline() && state.db && uid !== 'local_user' && state.isApproved()) {
      const path = `library_files/${record.id}`;
      try {
        await setDoc(doc(state.db, 'library_files', record.id), record);
      } catch (err) {
        const msg = reportLibraryFirestoreError(err, OperationType.CREATE, path);
        state.cloudError = msg;
        if (record.scope === 'public') {
          state.publicFiles.unshift(record);
        } else {
          state.personalFiles.unshift(record);
        }
        saveLocalLibraryCache();
        refreshObsLibraryStatusBar();
        state.onLibraryChanged?.();
        savedLocallyOnly = true;
      }
    } else {
      if (record.scope === 'public') {
        state.publicFiles.unshift(record);
      } else {
        state.personalFiles.unshift(record);
      }
      saveLocalLibraryCache();
      refreshObsLibraryStatusBar();
      state.onLibraryChanged?.();
      savedLocallyOnly = true;
    }

    state.selectedFileDraft = null;
    state.showUploadForm = false;
    showToast(
      savedLocallyOnly
        ? `Fichier « ${record.title} » enregistré en local (publiez firestore.rules pour la synchro cloud)`
        : `Fichier « ${record.title} » ajouté à la Bibliothèque`
    );
  } finally {
    state.saving = false;
    renderLibraryView();
  }
}

async function toggleLibraryFileUseForAi(fileId: string): Promise<void> {
  const file = getAllVisibleLibraryFiles().find((f) => f.id === fileId);
  if (!file) return;
  const canEdit =
    (file.scope === 'personal' && file.ownerUid === state.getActiveUid()) || state.isAdmin();
  if (!canEdit) {
    showToast('Seul un administrateur peut modifier un fichier public.');
    return;
  }

  const nextVal = !file.useForAi;
  const updatedAt = new Date().toISOString();
  file.useForAi = nextVal;
  file.updatedAt = updatedAt;

  if (!state.isOffline() && state.db && state.getActiveUid() !== 'local_user') {
    try {
      await updateDoc(doc(state.db, 'library_files', file.id), {
        useForAi: nextVal,
        updatedAt,
      });
    } catch (err) {
      showToast(reportLibraryFirestoreError(err, OperationType.UPDATE, `library_files/${file.id}`));
    }
  } else {
    saveLocalLibraryCache();
    refreshObsLibraryStatusBar();
    state.onLibraryChanged?.();
  }
  renderLibraryView();
  showToast(
    nextVal
      ? `« ${file.title} » activé pour l’IA & l’orientation diagnostique`
      : `« ${file.title} » désactivé pour l’IA`
  );
}

async function deleteLibraryFile(fileId: string): Promise<void> {
  const file = getAllVisibleLibraryFiles().find((f) => f.id === fileId);
  if (!file) return;
  const canDelete =
    (file.scope === 'personal' && file.ownerUid === state.getActiveUid()) || state.isAdmin();
  if (!canDelete) {
    showToast('Suppression réservée à l’auteur ou à l’administrateur.');
    return;
  }

  if (state.pendingDeleteId !== fileId) {
    state.pendingDeleteId = fileId;
    renderLibraryView();
    clearTimeout(state.deleteTimer);
    state.deleteTimer = setTimeout(() => {
      state.pendingDeleteId = null;
      renderLibraryView();
    }, 3500);
    return;
  }

  clearTimeout(state.deleteTimer);
  state.pendingDeleteId = null;
  if (state.previewFileId === fileId) state.previewFileId = null;

  if (!state.isOffline() && state.db && state.getActiveUid() !== 'local_user') {
    try {
      await deleteDoc(doc(state.db, 'library_files', file.id));
    } catch (err) {
      showToast(reportLibraryFirestoreError(err, OperationType.DELETE, `library_files/${file.id}`));
      renderLibraryView();
      return;
    }
  } else {
    state.publicFiles = state.publicFiles.filter((f) => f.id !== fileId);
    state.personalFiles = state.personalFiles.filter((f) => f.id !== fileId);
    saveLocalLibraryCache();
    refreshObsLibraryStatusBar();
    state.onLibraryChanged?.();
  }

  renderLibraryView();
  showToast('Fichier supprimé de la Bibliothèque');
}

export function initLibraryModule(opts: LibraryModuleOptions): void {
  state.db = opts.db;
  state.getActiveUid = opts.getActiveUid;
  state.getUserPseudo = opts.getUserPseudo;
  state.isOffline = opts.isOffline;
  state.isAdmin = opts.isAdmin;
  state.isApproved = opts.isApproved;
  state.onReturnHome = opts.onReturnHome;
  state.onReturnToObservation = opts.onReturnToObservation;
  state.hasActiveObservation = opts.hasActiveObservation;
  state.onLibraryChanged = opts.onLibraryChanged;
  renderLibraryView();
}

export function renderLibraryView(): void {
  const root = $('library-view-content');
  if (!root) return;

  const isAdmin = state.isAdmin();
  const activeScope = state.activeScope;
  const listForScope = activeScope === 'public' ? state.publicFiles : state.personalFiles;
  const q = state.searchQuery.trim().toLowerCase();

  const filtered = listForScope.filter((f) => {
    if (state.categoryFilter !== 'all' && f.category !== state.categoryFilter) return false;
    if (!q) return true;
    return (
      f.title.toLowerCase().includes(q) ||
      f.fileName.toLowerCase().includes(q) ||
      f.description.toLowerCase().includes(q) ||
      f.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const canUploadInScope = activeScope === 'personal' || isAdmin;
  const activeAiOdCount = getAllVisibleLibraryFiles().filter(
    (f) => f.useForAi && (f.category === 'od_json' || f.category === 'referentiel') && Boolean(f.contentText?.trim())
  ).length;
  const previewFile = state.previewFileId
    ? getAllVisibleLibraryFiles().find((f) => f.id === state.previewFileId) || null
    : null;

  const uploadPanelHtml =
    state.showUploadForm && canUploadInScope
      ? `
      <div class="bg-white p-4 rounded-2xl shadow-sm border border-sky-200 space-y-3 text-xs">
        <div class="flex items-center justify-between gap-2 border-b pb-2">
          <h3 class="font-bold text-sm text-slate-800 flex items-center gap-2">
            <i class="fa-solid fa-cloud-arrow-up text-medical-600"></i>
            <span>Ajouter un fichier (${activeScope === 'public' ? 'Public · Administrateur' : 'Personnel'})</span>
          </h3>
          <button type="button" data-lib-action="toggle-upload" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">
            Fermer
          </button>
        </div>

        <div class="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl font-bold">
          <button type="button" data-lib-mode="file" class="py-2 px-3 rounded-lg whitespace-nowrap ${
            state.inputMode === 'file' ? 'bg-white text-medical-700 shadow-xs' : 'text-slate-600'
          }">
            <i class="fa-solid fa-file-arrow-up mr-1"></i> Importer un fichier
          </button>
          <button type="button" data-lib-mode="json_paste" class="py-2 px-3 rounded-lg whitespace-nowrap ${
            state.inputMode === 'json_paste' ? 'bg-white text-medical-700 shadow-xs' : 'text-slate-600'
          }">
            <i class="fa-solid fa-code mr-1"></i> Coller un JSON
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label class="font-bold text-slate-700 block mb-1">Titre du document / de l&apos;orientation</label>
            <input type="text" id="lib-input-title" placeholder="ex: OD Psychose aiguë / Trouble bipolaire"
              class="w-full p-2.5 border rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500">
          </div>
          <div>
            <label class="font-bold text-slate-700 block mb-1">Catégorie</label>
            <select id="lib-input-category" class="w-full p-2.5 border rounded-xl bg-slate-50 font-semibold outline-none">
              <option value="od_json" selected>Orientation Diagnostique (JSON exploité par l&apos;IA)</option>
              <option value="referentiel">Référentiel / Fiche de cours</option>
              <option value="modele">Modèle d&apos;observation / CAT</option>
              <option value="autre">Autre document téléchargeable</option>
            </select>
          </div>
        </div>

        <div>
          <label class="font-bold text-slate-700 block mb-1">Description / Mots-clés (motif, spécialité...)</label>
          <input type="text" id="lib-input-desc" placeholder="ex: Critères DSM/ICD, signes d'appel et conduite à tenir"
            class="w-full p-2 border rounded-xl bg-slate-50 focus:bg-white outline-none">
        </div>

        <div>
          <label class="font-bold text-slate-700 block mb-1">Tags (séparés par virgule)</label>
          <input type="text" id="lib-input-tags" placeholder="ex: psychiatrie, delirant, urgence"
            class="w-full p-2 border rounded-xl bg-slate-50 focus:bg-white outline-none">
        </div>

        ${
          state.inputMode === 'file'
            ? `<div class="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-300 space-y-2">
                <input type="file" id="lib-file-picker" accept=".json,.txt,.md,.csv,.pdf,.doc,.docx"
                  class="block w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:font-bold file:bg-medical-600 file:text-white hover:file:bg-medical-700 cursor-pointer">
                <div class="text-[11px] text-slate-500">
                  Formats supportés : <strong>.json</strong> (orientations diagnostiques IA), <strong>.txt, .md, .csv, .pdf, .doc, .docx</strong> (max 500 Ko par fichier).
                </div>
                ${
                  state.selectedFileDraft
                    ? `<div class="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold flex items-center justify-between gap-2">
                        <span class="truncate"><i class="fa-solid fa-check-circle mr-1"></i>${escapeHtml(state.selectedFileDraft.fileName)}</span>
                        <span class="shrink-0">${escapeHtml(formatByteSize(state.selectedFileDraft.sizeBytes))}</span>
                      </div>`
                    : ''
                }
              </div>`
            : `<div>
                <label class="font-bold text-slate-700 block mb-1">Contenu JSON de l&apos;orientation diagnostique</label>
                <textarea id="lib-input-json-text" rows="7" placeholder='{"motif":"...","criteres":[...],"questions":[...],"drapeaux_rouges":[...]}'
                  class="w-full p-2.5 border rounded-xl bg-slate-50 focus:bg-white font-mono text-[11px] outline-none focus:ring-2 focus:ring-medical-500"></textarea>
              </div>`
        }

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label class="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
            <input type="checkbox" id="lib-input-use-ai" checked class="rounded text-emerald-600">
            <span>Utiliser ce fichier pour guider l&apos;IA lors de la rédaction &amp; OD</span>
          </label>
          <button type="button" data-lib-action="submit-upload" ${state.saving ? 'disabled' : ''}
            class="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-bold whitespace-nowrap shrink-0 touch-btn">
            <i class="fa-solid fa-floppy-disk mr-1"></i>${state.saving ? 'Enregistrement...' : 'Enregistrer dans la Bibliothèque'}
          </button>
        </div>
      </div>
    `
      : '';

  const previewModalHtml = previewFile
    ? `
      <div class="bg-white p-4 rounded-2xl shadow-md border border-indigo-200 space-y-2.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <div class="min-w-0">
            <div class="font-bold text-sm text-slate-800 break-words">${escapeHtml(previewFile.title)}</div>
            <div class="text-[11px] text-slate-500">${escapeHtml(previewFile.fileName)} · ${escapeHtml(formatByteSize(previewFile.sizeBytes))}</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" data-lib-download="${escapeHtml(previewFile.id)}"
              class="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold whitespace-nowrap">
              <i class="fa-solid fa-download mr-1"></i> Télécharger
            </button>
            <button type="button" data-lib-action="close-preview"
              class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">
              Fermer
            </button>
          </div>
        </div>
        ${
          previewFile.contentText
            ? `<pre class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono overflow-x-auto max-h-80 whitespace-pre-wrap break-words">${escapeHtml(
                previewFile.contentText.slice(0, 12000)
              )}</pre>`
            : `<div class="p-3 rounded-xl bg-slate-50 border text-slate-600 italic">Aperçu direct réservé aux fichiers JSON/texte. Utilisez « Télécharger » pour ouvrir ce document (${escapeHtml(previewFile.mimeType)}).</div>`
        }
      </div>
    `
    : '';

  const listHtml = filtered.length
    ? filtered
        .map((f) => {
          const catMeta = CATEGORY_META[f.category] || CATEGORY_META.autre;
          const canManage =
            (f.scope === 'personal' && f.ownerUid === state.getActiveUid()) || isAdmin;
          const isJsonOrText = Boolean(f.contentText?.trim());
          const detectedProtos = isJsonOrText
            ? extractOdProtocolsFromJsonText(f.contentText, `lib_${f.id}`, f.title)
            : [];
          const isPendingDelete = state.pendingDeleteId === f.id;
          return `
            <div class="bg-white p-3.5 rounded-2xl shadow-xs border border-slate-200 space-y-2.5 text-xs">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${catMeta.badgeClass}">
                      <i class="fa-solid ${catMeta.icon} mr-1"></i>${escapeHtml(catMeta.label)}
                    </span>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      f.scope === 'public'
                        ? 'bg-amber-100 text-amber-900 border border-amber-200'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }">
                      ${f.scope === 'public' ? 'Public · Admin' : 'Personnel'}
                    </span>
                    ${
                      f.useForAi && isJsonOrText
                        ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <i class="fa-solid fa-robot mr-1"></i>Actif IA
                          </span>`
                        : ''
                    }
                    ${
                      detectedProtos.length > 0
                        ? `<span class="text-[10px] font-semibold text-indigo-700">${detectedProtos.length} protocole(s) OD Bilingue</span>`
                        : ''
                    }
                  </div>
                  <div class="font-bold text-sm text-slate-900 break-words">${escapeHtml(f.title)}</div>
                  ${
                    f.description
                      ? `<p class="text-[11px] text-slate-600 break-words">${escapeHtml(f.description)}</p>`
                      : ''
                  }
                  <div class="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                    <span class="font-mono">${escapeHtml(f.fileName)}</span>
                    <span>· ${escapeHtml(formatByteSize(f.sizeBytes))}</span>
                    <span>· Par ${escapeHtml(f.ownerPseudo || 'Admin')}</span>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button type="button" data-lib-download="${escapeHtml(f.id)}"
                    class="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold whitespace-nowrap touch-btn">
                    <i class="fa-solid fa-download mr-1"></i>Télécharger
                  </button>
                  ${
                    isJsonOrText
                      ? `<button type="button" data-lib-preview="${escapeHtml(f.id)}"
                          class="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold whitespace-nowrap touch-btn">
                          <i class="fa-solid fa-eye mr-1"></i>Aperçu
                        </button>`
                      : ''
                  }
                  ${
                    canManage && isJsonOrText
                      ? `<button type="button" data-lib-toggle-ai="${escapeHtml(f.id)}"
                          class="px-2.5 py-2 rounded-xl border font-bold whitespace-nowrap touch-btn ${
                            f.useForAi
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }">
                          <i class="fa-solid fa-brain mr-1"></i>${f.useForAi ? 'IA : ON' : 'IA : OFF'}
                        </button>`
                      : ''
                  }
                  ${
                    canManage
                      ? `<button type="button" data-lib-delete="${escapeHtml(f.id)}"
                          class="px-2.5 py-2 rounded-xl font-bold whitespace-nowrap touch-btn ${
                            isPendingDelete
                              ? 'bg-rose-600 text-white'
                              : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                          }">
                          <i class="fa-solid fa-trash-can mr-1"></i>${isPendingDelete ? 'Confirmer ?' : 'Suppr.'}
                        </button>`
                      : ''
                  }
                </div>
              </div>
            </div>
          `;
        })
        .join('')
    : `<div class="bg-white p-6 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500 space-y-2">
        <div class="text-2xl text-slate-300"><i class="fa-solid fa-folder-open"></i></div>
        <div class="font-bold text-slate-700">
          ${
            activeScope === 'public'
              ? 'Aucun fichier public entreposé par les administrateurs pour le moment.'
              : 'Aucun fichier personnel enregistré pour le moment.'
          }
        </div>
        <div class="text-[11px]">
          ${
            canUploadInScope
              ? 'Cliquez sur « Ajouter un fichier » pour importer vos fichiers JSON d’orientation diagnostique ou vos référentiels.'
              : 'Les fichiers publics publiés par les administrateurs apparaîtront automatiquement ici pour consultation et téléchargement.'
          }
        </div>
      </div>`;

  root.innerHTML = `
    <div class="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0">
          <h2 class="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-2">
            <i class="fa-solid fa-book-bookmark text-medical-600"></i>
            <span>Bibliothèque Clinique &amp; Orientations JSON</span>
          </h2>
          <p class="text-xs text-slate-500">
            Fichiers publics (administrateurs) et fichiers personnels téléchargeables. Les fichiers JSON marqués <strong>IA : ON</strong> guident l&apos;IA dans l&apos;orientation diagnostique et la rédaction.
          </p>
        </div>
        <div class="flex items-center gap-2 flex-wrap shrink-0">
          ${
            state.hasActiveObservation?.() && state.onReturnToObservation
              ? `<button type="button" data-lib-action="return-obs"
                  class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold whitespace-nowrap touch-btn">
                  <i class="fa-solid fa-arrow-left mr-1"></i> Retour à l&apos;observation
                </button>`
              : ''
          }
          <button type="button" data-lib-action="return-home"
            class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold whitespace-nowrap touch-btn">
            <i class="fa-solid fa-house mr-1"></i> Accueil
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div class="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold flex-1 min-w-[240px]">
          <button type="button" data-lib-scope="public"
            class="py-2 px-3 rounded-lg whitespace-nowrap transition ${
              activeScope === 'public' ? 'bg-white text-medical-700 shadow-xs' : 'text-slate-600'
            }">
            <i class="fa-solid fa-globe mr-1"></i> Fichiers Publics (${state.publicFiles.length})
          </button>
          <button type="button" data-lib-scope="personal"
            class="py-2 px-3 rounded-lg whitespace-nowrap transition ${
              activeScope === 'personal' ? 'bg-white text-medical-700 shadow-xs' : 'text-slate-600'
            }">
            <i class="fa-solid fa-user-lock mr-1"></i> Fichiers Perso (${state.personalFiles.length})
          </button>
        </div>
        ${
          canUploadInScope
            ? `<button type="button" data-lib-action="toggle-upload"
                class="px-3.5 py-2.5 rounded-xl bg-medical-600 hover:bg-medical-700 text-white text-xs font-bold whitespace-nowrap shrink-0 touch-btn">
                <i class="fa-solid fa-plus mr-1"></i> ${state.showUploadForm ? 'Masquer l&apos;ajout' : 'Ajouter un fichier'}
              </button>`
            : `<span class="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl">
                <i class="fa-solid fa-shield-halved mr-1"></i> Dépôt public réservé aux administrateurs
              </span>`
        }
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <input type="text" id="lib-search-input" value="${escapeHtml(state.searchQuery)}"
            placeholder="Rechercher par titre, fichier, tag..."
            class="flex-1 min-w-[160px] p-2 border rounded-xl bg-slate-50 focus:bg-white outline-none">
          <select id="lib-category-filter" class="p-2 border rounded-xl bg-slate-50 font-semibold outline-none">
            <option value="all" ${state.categoryFilter === 'all' ? 'selected' : ''}>Toutes catégories</option>
            <option value="od_json" ${state.categoryFilter === 'od_json' ? 'selected' : ''}>Orientations Diagnostiques (JSON)</option>
            <option value="referentiel" ${state.categoryFilter === 'referentiel' ? 'selected' : ''}>Référentiels &amp; Cours</option>
            <option value="modele" ${state.categoryFilter === 'modele' ? 'selected' : ''}>Modèles</option>
            <option value="autre" ${state.categoryFilter === 'autre' ? 'selected' : ''}>Autres</option>
          </select>
        </div>
        <span class="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-xl whitespace-nowrap">
          <i class="fa-solid fa-robot mr-1"></i>${activeAiOdCount} OD JSON active${activeAiOdCount > 1 ? 's' : ''} pour l&apos;IA
        </span>
      </div>

      ${
        state.cloudError
          ? `<div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold flex flex-wrap items-center justify-between gap-2">
              <span class="flex-1 min-w-[200px]"><i class="fa-solid fa-triangle-exclamation mr-1"></i>${escapeHtml(
                state.cloudError
              )}</span>
              <button type="button" data-lib-action="retry-cloud"
                class="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold whitespace-nowrap shrink-0">
                <i class="fa-solid fa-rotate-right mr-1"></i>Réessayer Firestore
              </button>
            </div>`
          : ''
      }
    </div>

    ${uploadPanelHtml}
    ${previewModalHtml}

    <div class="space-y-2.5">
      ${listHtml}
    </div>
  `;

  root.querySelectorAll<HTMLButtonElement>('[data-lib-scope]').forEach((btn) => {
    btn.onclick = () => {
      const next = btn.dataset.libScope === 'personal' ? 'personal' : 'public';
      state.activeScope = next;
      state.selectedFileDraft = null;
      renderLibraryView();
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-lib-mode]').forEach((btn) => {
    btn.onclick = () => {
      state.inputMode = btn.dataset.libMode === 'json_paste' ? 'json_paste' : 'file';
      renderLibraryView();
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-lib-action]').forEach((btn) => {
    btn.onclick = () => {
      const action = btn.dataset.libAction;
      if (action === 'return-home') state.onReturnHome();
      else if (action === 'return-obs') state.onReturnToObservation?.();
      else if (action === 'toggle-upload') {
        state.showUploadForm = !state.showUploadForm;
        renderLibraryView();
      } else if (action === 'submit-upload') {
        void saveLibraryFileFromUI();
      } else if (action === 'close-preview') {
        state.previewFileId = null;
        renderLibraryView();
      } else if (action === 'retry-cloud') {
        bindLibrarySession(true);
        showToast('Reconnexion à library_files lancée');
      }
    };
  });

  const searchInp = document.getElementById('lib-search-input') as HTMLInputElement | null;
  if (searchInp) {
    searchInp.oninput = () => {
      state.searchQuery = searchInp.value;
      renderLibraryView();
      const refocused = document.getElementById('lib-search-input') as HTMLInputElement | null;
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    };
  }

  const catSel = $input('lib-category-filter');
  if (catSel) {
    catSel.onchange = () => {
      state.categoryFilter = catSel.value as LibraryModuleState['categoryFilter'];
      renderLibraryView();
    };
  }

  const picker = $input('lib-file-picker') as HTMLInputElement | null;
  if (picker) {
    picker.onchange = async () => {
      const file = picker.files?.[0];
      if (!file) return;
      if (file.size > MAX_RAW_FILE_BYTES) {
        showToast('Fichier trop volumineux (max 500 Ko). Compressez ou découpez le fichier.');
        picker.value = '';
        return;
      }
      try {
        if (isTextOrJsonFile(file)) {
          const text = await readFileAsText(file);
          if (text.length > MAX_CONTENT_TEXT_CHARS) {
            showToast('Fichier texte trop long pour Firestore (max 600 000 caractères).');
            return;
          }
          state.selectedFileDraft = {
            fileName: file.name,
            mimeType: file.type || (file.name.endsWith('.json') ? 'application/json' : 'text/plain'),
            sizeBytes: file.size,
            contentText: text,
            dataUrl: '',
          };
        } else {
          const url = await readFileAsDataUrl(file);
          if (url.length > MAX_DATA_URL_CHARS) {
            showToast('Fichier binaire encodé trop volumineux (max ~500 Ko).');
            return;
          }
          state.selectedFileDraft = {
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            contentText: '',
            dataUrl: url,
          };
        }
        const titleInput = $input('lib-input-title');
        const suggestedTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        if (titleInput && !titleInput.value.trim()) {
          titleInput.value = suggestedTitle;
        }
        renderLibraryView();
        const afterTitle = $input('lib-input-title');
        if (afterTitle && !afterTitle.value.trim()) {
          afterTitle.value = suggestedTitle;
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erreur lors de la lecture du fichier.');
      }
    };
  }

  root.querySelectorAll<HTMLButtonElement>('[data-lib-download]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.libDownload) downloadLibraryFile(btn.dataset.libDownload);
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-lib-preview]').forEach((btn) => {
    btn.onclick = () => {
      state.previewFileId = btn.dataset.libPreview || null;
      renderLibraryView();
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-lib-toggle-ai]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.libToggleAi) void toggleLibraryFileUseForAi(btn.dataset.libToggleAi);
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-lib-delete]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.libDelete) void deleteLibraryFile(btn.dataset.libDelete);
    };
  });
}
