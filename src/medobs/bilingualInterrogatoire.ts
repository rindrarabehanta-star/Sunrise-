import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  buildObservationFromFormOrPatient,
  callSelectedAIProvider,
  getSelectedAIProviderInfo,
  isServerSideGeminiSelected,
} from './observation';
import {
  getActiveDiagnosticOrientationsContext,
  getDynamicOdProtocolsFromLibrary,
} from './library';
import odProtocolsJson from './od_protocols.json';
import type {
  AccountNature,
  AntecedentCategorie,
  FriendUser,
  InterpretationTask,
  InterpretationTaskMessage,
  InterrogatoireBilingueData,
  NoteHorsCadreItem,
  OdProtocol,
  OdQuestionItem,
  PatientRecord,
  QuestionPonctuelleEntry,
  StructuredAntecedentItem,
  StudentOrigin,
} from './types';
import { $, $input, escapeHtml, getValue, parseApiJsonResponse, setValue, showToast } from './utils';
import {
  LiveAudioTranslationSession,
  type LiveTransportStatus,
  preprocessAudioBlobToStandardWav,
  speakTranslatedTextWithFallback,
} from './audioPipeline';

interface SpeechRecognitionResultAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionResultAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface RecentragePhrase {
  id: string;
  contexte: string;
  mg: string;
  fr: string;
}

interface OdProtocolsReferential {
  version: string;
  recentrage_global: RecentragePhrase[];
  protocols: OdProtocol[];
}

const REFERENTIAL = odProtocolsJson as OdProtocolsReferential;

const ATCD_CATEGORIES: Array<{ id: AntecedentCategorie; label: string; icon: string }> = [
  { id: 'medicaux', label: 'Médicaux', icon: 'fa-heart-pulse' },
  { id: 'chirurgicaux_hospitalisations', label: 'Chirurgicaux & Hospitalisations', icon: 'fa-hospital' },
  { id: 'traitements_recents', label: 'Traitements récents / Fanafody', icon: 'fa-pills' },
  { id: 'allergies_intolerances', label: 'Allergies & Intolérances', icon: 'fa-triangle-exclamation' },
  { id: 'terrain_mode_de_vie', label: 'Terrain & Mode de vie', icon: 'fa-person' },
];

const MAX_RECORDING_SECONDS = 20;

interface VoiceTranscriptSegment {
  sourceSegment: string;
  frenchSegment: string;
  certainty: 'clair' | 'ambigu' | 'inaudible' | 'terme_local';
  note?: string;
}

interface EphemeralVoiceCapture {
  id: string;
  blob: Blob;
  aiBlob?: Blob;
  url: string;
  mimeType: string;
  durationSec: number;
  questionId?: string;
  rawTranscript: string;
  frenchTranslation: string;
  clinicalSummaryFr: string;
  detectedLanguage?: string;
  preprocessed?: boolean;
  appliedGainDb?: number;
  importedFileName?: string;
  segments?: VoiceTranscriptSegment[];
  ambiguities?: string[];
  hasUncertainty?: boolean;
  humanReviewed?: boolean;
  showSegments?: boolean;
  browserTranscript?: string;
  usedBrowserFallback?: boolean;
  createdAtLabel: string;
  status: 'transcribing' | 'ready' | 'error';
  errorMsg?: string;
  retryInfo?: string;
  interpreterTaskId?: string;
  interpreterStatus?: 'sending' | 'pending' | 'in_progress' | 'completed';
  interpreterSyncedAt?: string;
}

interface VoiceBufferState {
  micEnabled: boolean;
  isRecording: boolean;
  recordingTarget: 'question' | 'libre' | null;
  secondsElapsed: number;
  timerInterval?: ReturnType<typeof setInterval>;
  mediaRecorder: MediaRecorder | null;
  mediaStream: MediaStream | null;
  chunks: Blob[];
  captures: EphemeralVoiceCapture[];
  lastError: string;
  speechRecognition: SpeechRecognitionLike | null;
  liveBrowserTranscript: string;
  directDictationActive: boolean;
  classicMeterCtx: AudioContext | null;
  classicMeterTimer?: ReturnType<typeof setInterval>;
  liveSession: LiveAudioTranslationSession | null;
  liveStatus: LiveTransportStatus;
  liveStatusDetail: string;
  liveLevel01: number;
  liveDb: number;
  liveVadActive: boolean;
  liveInterimInput: string;
  liveSourceLines: string[];
  liveTranslatedLines: string[];
  liveLastError: string;
}

interface BilingualCloudBridge {
  getDb: () => Firestore | null;
  getActiveUid: () => string;
  isOffline: () => boolean;
  getStudentOrigin: () => StudentOrigin;
  getAccountNature: () => AccountNature;
  getPseudo: () => string;
  canOpenInterpreterPortal: () => boolean;
  isAdmin: () => boolean;
  isAiEnabled: () => boolean;
  getIdToken: () => Promise<string>;
  getInterpreters: () => FriendUser[];
  isInterpreterOnline: (u: FriendUser) => boolean;
}

interface BilingualModuleRuntimeState {
  data: InterrogatoireBilingueData;
  activeTab: 'texte' | 'vocale';
  selectedQuestionId: string | null;
  showQuestionsDrawer: boolean;
  showReformulatePanel: boolean;
  showRecentrage: boolean;
  showAideMemoire: boolean;
  forceShowInterpreterTools: boolean;
  bruitEcarteCount: number;
  aiBusy: boolean;
  aiErrorMessage: string;
  manualAtcdDraftCat: AntecedentCategorie;
  manualAtcdDraftText: string;
  questionKeywordDraft: string;
  activePatientId: string | null;
  interpreterTasks: InterpretationTask[];
  taskMessages: Record<string, InterpretationTaskMessage[]>;
  taskMsgDrafts: Record<string, string>;
  openChatTaskIds: Set<string>;
  sendingMsgTaskIds: Set<string>;
  voiceMode: 'classic' | 'live';
  voiceLanguageMode: 'auto' | 'mg' | 'fr' | 'en';
  voiceTargetLanguage: 'fr' | 'mg' | 'en';
  liveVoiceOutput: boolean;
  onPatientSavedCallback?: (() => void) | null;
}

const VOICE_LANG_STORAGE_KEY = 'medobs_voice_lang_mode';
const VOICE_TARGET_LANG_STORAGE_KEY = 'medobs_voice_target_lang';
const VOICE_MODE_STORAGE_KEY = 'medobs_voice_op_mode';
const VOICE_TTS_STORAGE_KEY = 'medobs_voice_live_tts';

function loadSavedVoiceLanguageMode(): 'auto' | 'mg' | 'fr' | 'en' {
  try {
    const raw = localStorage.getItem(VOICE_LANG_STORAGE_KEY);
    if (raw === 'mg' || raw === 'fr' || raw === 'en' || raw === 'auto') return raw;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

function loadSavedVoiceTargetLanguage(): 'fr' | 'mg' | 'en' {
  try {
    const raw = localStorage.getItem(VOICE_TARGET_LANG_STORAGE_KEY);
    if (raw === 'mg' || raw === 'en' || raw === 'fr') return raw;
  } catch {
    // ignore
  }
  return 'fr';
}

function loadSavedVoiceMode(): 'classic' | 'live' {
  try {
    const raw = localStorage.getItem(VOICE_MODE_STORAGE_KEY);
    if (raw === 'live' || raw === 'classic') return raw;
  } catch {
    // ignore
  }
  return 'classic';
}

function loadSavedVoiceTts(): boolean {
  try {
    return localStorage.getItem(VOICE_TTS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function createEmptyInterrogatoireData(): InterrogatoireBilingueData {
  return {
    statut: 'en_cours',
    motifEntree: '',
    odActiveId: '',
    historiqueOdIds: [],
    brouillonLibre: '',
    questionsPonctuelles: [],
    hdm: {
      brouillonTexte: '',
      texteCorrige: '',
      texteInjecte: '',
    },
    antecedents: [],
    notesHorsCadre: [],
    updatedAt: new Date().toISOString(),
  };
}

const runtime: BilingualModuleRuntimeState = {
  data: createEmptyInterrogatoireData(),
  activeTab: 'texte',
  selectedQuestionId: null,
  showQuestionsDrawer: true,
  showReformulatePanel: false,
  showRecentrage: false,
  showAideMemoire: false,
  forceShowInterpreterTools: false,
  bruitEcarteCount: 0,
  aiBusy: false,
  aiErrorMessage: '',
  manualAtcdDraftCat: 'medicaux',
  manualAtcdDraftText: '',
  questionKeywordDraft: '',
  activePatientId: null,
  interpreterTasks: [],
  taskMessages: {},
  taskMsgDrafts: {},
  openChatTaskIds: new Set(),
  sendingMsgTaskIds: new Set(),
  voiceMode: loadSavedVoiceMode(),
  voiceLanguageMode: loadSavedVoiceLanguageMode(),
  voiceTargetLanguage: loadSavedVoiceTargetLanguage(),
  liveVoiceOutput: loadSavedVoiceTts(),
  onPatientSavedCallback: null,
};

let cloudBridge: BilingualCloudBridge = {
  getDb: () => null,
  getActiveUid: () => 'local_user',
  isOffline: () => true,
  getStudentOrigin: () => 'malagasy',
  getAccountNature: () => 'etudiant',
  getPseudo: () => 'Étudiant anonyme',
  canOpenInterpreterPortal: () => false,
  isAdmin: () => false,
  isAiEnabled: () => false,
  getIdToken: async () => '',
  getInterpreters: () => [],
  isInterpreterOnline: () => false,
};
let unsubscribeInterpreterTasks: Unsubscribe | null = null;
const taskMessageUnsubs = new Map<string, Unsubscribe>();

const VOICE_IDB_NAME = 'medobs_ephemeral_audio_db';
const VOICE_IDB_STORE = 'captures';
const MAX_INTERPRETER_AUDIO_DATA_URL_CHARS = 750_000;

interface StoredVoiceCaptureRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  durationSec: number;
  questionId?: string;
  rawTranscript: string;
  frenchTranslation: string;
  clinicalSummaryFr: string;
  detectedLanguage?: string;
  segments?: VoiceTranscriptSegment[];
  ambiguities?: string[];
  hasUncertainty?: boolean;
  humanReviewed?: boolean;
  browserTranscript?: string;
  usedBrowserFallback?: boolean;
  createdAtLabel: string;
  status: 'transcribing' | 'ready' | 'error';
  errorMsg?: string;
  interpreterTaskId?: string;
  interpreterStatus?: 'sending' | 'pending' | 'in_progress' | 'completed';
  savedAtMs: number;
}

function openVoiceIndexedDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(VOICE_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(VOICE_IDB_STORE)) {
          db.createObjectStore(VOICE_IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveCaptureToIndexedDB(cap: EphemeralVoiceCapture): Promise<void> {
  const idb = await openVoiceIndexedDB();
  if (!idb) return;
  try {
    const tx = idb.transaction(VOICE_IDB_STORE, 'readwrite');
    const store = tx.objectStore(VOICE_IDB_STORE);
    const rec: StoredVoiceCaptureRecord = {
      id: cap.id,
      blob: cap.blob,
      mimeType: cap.mimeType,
      durationSec: cap.durationSec,
      questionId: cap.questionId,
      rawTranscript: cap.rawTranscript,
      frenchTranslation: cap.frenchTranslation,
      clinicalSummaryFr: cap.clinicalSummaryFr,
      detectedLanguage: cap.detectedLanguage,
      segments: cap.segments,
      ambiguities: cap.ambiguities,
      hasUncertainty: cap.hasUncertainty,
      humanReviewed: cap.humanReviewed,
      browserTranscript: cap.browserTranscript,
      usedBrowserFallback: cap.usedBrowserFallback,
      createdAtLabel: cap.createdAtLabel,
      status: cap.status === 'transcribing' ? 'error' : cap.status,
      errorMsg:
        cap.status === 'transcribing'
          ? 'Traitement interrompu lors du rechargement. Cliquez sur Réessayer IA.'
          : cap.errorMsg,
      interpreterTaskId: cap.interpreterTaskId,
      interpreterStatus: cap.interpreterStatus,
      savedAtMs: Date.now(),
    };
    store.put(rec);
  } catch {
    // Non-blocking fallback to RAM buffer
  } finally {
    setTimeout(() => idb.close(), 150);
  }
}

async function deleteCaptureFromIndexedDB(id: string): Promise<void> {
  const idb = await openVoiceIndexedDB();
  if (!idb) return;
  try {
    const tx = idb.transaction(VOICE_IDB_STORE, 'readwrite');
    tx.objectStore(VOICE_IDB_STORE).delete(id);
  } catch {
    // ignore
  } finally {
    setTimeout(() => idb.close(), 150);
  }
}

async function clearAllCapturesFromIndexedDB(): Promise<void> {
  const idb = await openVoiceIndexedDB();
  if (!idb) return;
  try {
    const tx = idb.transaction(VOICE_IDB_STORE, 'readwrite');
    tx.objectStore(VOICE_IDB_STORE).clear();
  } catch {
    // ignore
  } finally {
    setTimeout(() => idb.close(), 150);
  }
}

async function restoreCapturesFromIndexedDB(): Promise<void> {
  if (voiceBuffer.captures.length > 0) return;
  const idb = await openVoiceIndexedDB();
  if (!idb) return;
  try {
    const records = await new Promise<StoredVoiceCaptureRecord[]>((resolve) => {
      const tx = idb.transaction(VOICE_IDB_STORE, 'readonly');
      const req = tx.objectStore(VOICE_IDB_STORE).getAll();
      req.onsuccess = () =>
        resolve(Array.isArray(req.result) ? (req.result as StoredVoiceCaptureRecord[]) : []);
      req.onerror = () => resolve([]);
    });
    if (!records.length) return;
    records.sort((a, b) => (b.savedAtMs || 0) - (a.savedAtMs || 0));
    voiceBuffer.captures = records
      .filter((r) => r?.blob instanceof Blob && r.blob.size > 0)
      .map((r) => ({
        id: r.id,
        blob: r.blob,
        url: URL.createObjectURL(r.blob),
        mimeType: r.mimeType || 'audio/webm',
        durationSec: r.durationSec || 1,
        questionId: r.questionId,
        rawTranscript: r.rawTranscript || '',
        frenchTranslation: r.frenchTranslation || '',
        clinicalSummaryFr: r.clinicalSummaryFr || '',
        detectedLanguage: r.detectedLanguage,
        segments: Array.isArray(r.segments) ? r.segments : undefined,
        ambiguities: Array.isArray(r.ambiguities) ? r.ambiguities : undefined,
        hasUncertainty: Boolean(r.hasUncertainty),
        humanReviewed: Boolean(r.humanReviewed),
        showSegments: Boolean(r.hasUncertainty),
        browserTranscript: r.browserTranscript,
        usedBrowserFallback: r.usedBrowserFallback,
        createdAtLabel: r.createdAtLabel || '',
        status: r.status || 'ready',
        errorMsg: r.errorMsg,
        interpreterTaskId: r.interpreterTaskId,
        interpreterStatus: r.interpreterStatus,
      }));
    if (voiceBuffer.captures.length > 0) {
      renderBilingualInterrogatoire();
    }
  } catch {
    // ignore
  } finally {
    setTimeout(() => idb.close(), 150);
  }
}

const voiceBuffer: VoiceBufferState = {
  micEnabled: false,
  isRecording: false,
  recordingTarget: null,
  secondsElapsed: 0,
  mediaRecorder: null,
  mediaStream: null,
  chunks: [],
  captures: [],
  lastError: '',
  speechRecognition: null,
  liveBrowserTranscript: '',
  directDictationActive: false,
  classicMeterCtx: null,
  liveSession: null,
  liveStatus: 'stopped',
  liveStatusDetail: '',
  liveLevel01: 0,
  liveDb: -60,
  liveVadActive: false,
  liveInterimInput: '',
  liveSourceLines: [],
  liveTranslatedLines: [],
  liveLastError: '',
};

let lifecycleBound = false;
let pendingPurgeResolve: (() => void) | null = null;

function getSelectedGeminiModel(): string {
  const raw = getValue('openrouter-model') || 'google|gemini-4-hydrogen';
  const [provider, model] = raw.split('|');
  return provider === 'google' && model ? model : 'gemini-4-hydrogen';
}

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function getAllAvailableOdProtocols(): OdProtocol[] {
  const builtin = REFERENTIAL.protocols || [];
  const custom = getDynamicOdProtocolsFromLibrary();
  if (custom.length === 0) return builtin;
  const seen = new Set(builtin.map((p) => p.id));
  const merged = [...builtin];
  custom.forEach((p) => {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      merged.push(p);
    }
  });
  return merged;
}

export function getActiveProtocol(): OdProtocol | null {
  if (!runtime.data.odActiveId) return null;
  return getAllAvailableOdProtocols().find((p) => p.id === runtime.data.odActiveId) || null;
}

function getSelectedQuestion(): OdQuestionItem | null {
  const proto = getActiveProtocol();
  if (!proto || !runtime.selectedQuestionId) return null;
  return proto.questions.find((q) => q.id === runtime.selectedQuestionId) || null;
}

function getOrCreateQuestionEntry(q: OdQuestionItem, odId: string): QuestionPonctuelleEntry {
  let entry = runtime.data.questionsPonctuelles.find((item) => item.questionId === q.id);
  if (!entry) {
    entry = {
      questionId: q.id,
      odId,
      axeClinique: q.axe_clinique,
      statut: 'consultee',
      nbReformulations: 0,
      valeurFr: '',
      notesBrutes: '',
      injecteeDansBrouillon: false,
    };
    runtime.data.questionsPonctuelles.push(entry);
  }
  return entry;
}

export function syncQuickDraftField(): void {
  const quickEl = $input('obs-quick-bilingual-draft');
  if (quickEl && quickEl.value !== runtime.data.brouillonLibre) {
    quickEl.value = runtime.data.brouillonLibre;
  }
}

export function setBilingualActiveTab(tab: 'texte' | 'vocale'): void {
  runtime.activeTab = tab;
  renderBilingualInterrogatoire();
}

function syncDraftInputsBeforeInject(): void {
  const quickEl = $input('obs-quick-bilingual-draft');
  if (quickEl) {
    const val = quickEl.value;
    if (val !== runtime.data.brouillonLibre) {
      runtime.data.brouillonLibre = val;
      runtime.data.hdm.brouillonTexte = val;
      runtime.data.hdm.texteCorrige = val;
    } else if (!runtime.data.hdm.texteCorrige.trim() && val.trim()) {
      runtime.data.hdm.texteCorrige = val;
    }
  }
  const motifField = getValue('field-motif').trim();
  if (!runtime.data.motifEntree.trim() && motifField) {
    runtime.data.motifEntree = motifField;
  }
}

export function injectQuickDraftDirectly(): void {
  syncDraftInputsBeforeInject();
  void structureAndInject(false);
}

export async function injectQuickDraftWithAI(): Promise<void> {
  syncDraftInputsBeforeInject();
  const correctedHdm =
    runtime.data.hdm.texteCorrige.trim() || buildLocalCorrectedDraft();
  const validatedAtcds = runtime.data.antecedents.filter((a) => a.statut === 'valide');
  const validNotes = runtime.data.notesHorsCadre
    .filter((n) => n.categorieTri === 'note_secondaire' && n.valide)
    .map((n) => n.texte);

  if (
    !correctedHdm &&
    !validatedAtcds.length &&
    !validNotes.length &&
    !runtime.data.motifEntree.trim()
  ) {
    showToast("Saisissez d'abord des notes dans le brouillon libre");
    return;
  }

  showToast('Injection structurée par IA en cours...');
  await structureAndInject(true);
  if (runtime.aiErrorMessage) {
    showToast(runtime.aiErrorMessage);
  }
}

function appendToBrouillon(snippet: string): void {
  const clean = snippet.trim();
  if (!clean) return;
  const current = runtime.data.brouillonLibre.trim();
  runtime.data.brouillonLibre = current ? `${current}\n${clean}` : clean;
  runtime.data.hdm.brouillonTexte = runtime.data.brouillonLibre;
  if (!runtime.data.hdm.texteCorrige.trim()) {
    runtime.data.hdm.texteCorrige = runtime.data.brouillonLibre;
  }
  runtime.data.updatedAt = new Date().toISOString();
  syncQuickDraftField();
}

export function hasPendingVoiceData(): boolean {
  return (
    voiceBuffer.isRecording ||
    Boolean(voiceBuffer.liveSession) ||
    voiceBuffer.liveTranslatedLines.length > 0 ||
    voiceBuffer.captures.length > 0 ||
    voiceBuffer.chunks.length > 0 ||
    Boolean(voiceBuffer.mediaStream)
  );
}

function stopClassicVumeter(): void {
  if (voiceBuffer.classicMeterTimer) {
    clearInterval(voiceBuffer.classicMeterTimer);
    voiceBuffer.classicMeterTimer = undefined;
  }
  if (voiceBuffer.classicMeterCtx) {
    try {
      void voiceBuffer.classicMeterCtx.close();
    } catch {
      // ignore
    }
    voiceBuffer.classicMeterCtx = null;
  }
  voiceBuffer.liveLevel01 = 0;
  voiceBuffer.liveDb = -60;
  voiceBuffer.liveVadActive = false;
}

function updateLiveVumeterDom(level01: number, db: number, vadActive: boolean): void {
  voiceBuffer.liveLevel01 = level01;
  voiceBuffer.liveDb = db;
  voiceBuffer.liveVadActive = vadActive;
  const bar = $('bilingual-vumeter-bar');
  if (bar) {
    const pct = Math.max(4, Math.min(100, Math.round(level01 * 100)));
    bar.style.width = `${pct}%`;
    bar.className = `h-full rounded-full transition-all duration-75 ${
      level01 > 0.88
        ? 'bg-rose-500'
        : vadActive
        ? 'bg-emerald-500'
        : 'bg-sky-500'
    }`;
  }
  const label = $('bilingual-vumeter-label');
  if (label) {
    label.textContent = `${db} dBFS · ${vadActive ? 'Voix détectée' : 'Calme'}`;
  }
  const vadBadge = $('bilingual-vad-badge');
  if (vadBadge) {
    vadBadge.textContent = vadActive ? 'VAD : Voix active' : 'VAD : Silence filtré';
    vadBadge.className = `px-2 py-0.5 rounded-full text-[10px] font-bold ${
      vadActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
    }`;
  }
}

function startClassicVumeter(stream: MediaStream): void {
  stopClassicVumeter();
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const AudioCtx = w.AudioContext || w.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    voiceBuffer.classicMeterCtx = ctx;
    voiceBuffer.classicMeterTimer = setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i += 1) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      const db = rms > 1e-6 ? Math.max(-60, Math.min(0, Math.round(20 * Math.log10(rms)))) : -60;
      const lvl = Math.max(0, Math.min(1, (db + 55) / 50));
      updateLiveVumeterDom(lvl, db, rms >= 0.012);
    }, 80);
  } catch {
    // non-blocking vumeter
  }
}

function stopParallelSpeechRecognition(): string {
  const rec = voiceBuffer.speechRecognition;
  voiceBuffer.speechRecognition = null;
  voiceBuffer.directDictationActive = false;
  if (rec) {
    try {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      rec.stop();
    } catch {
      // ignore
    }
  }
  const captured = voiceBuffer.liveBrowserTranscript.trim();
  voiceBuffer.liveBrowserTranscript = '';
  return captured;
}

function stopLiveStreamingSession(): void {
  if (voiceBuffer.liveSession) {
    try {
      voiceBuffer.liveSession.stop();
    } catch {
      // ignore
    }
    voiceBuffer.liveSession = null;
  }
  voiceBuffer.liveStatus = 'stopped';
  voiceBuffer.liveStatusDetail = '';
  voiceBuffer.liveInterimInput = '';
  voiceBuffer.liveLevel01 = 0;
  voiceBuffer.liveDb = -60;
  voiceBuffer.liveVadActive = false;
}

function stopMediaStreamTracks(): void {
  stopParallelSpeechRecognition();
  stopClassicVumeter();
  stopLiveStreamingSession();
  if (voiceBuffer.timerInterval) {
    clearInterval(voiceBuffer.timerInterval);
    voiceBuffer.timerInterval = undefined;
  }
  if (voiceBuffer.mediaRecorder && voiceBuffer.mediaRecorder.state !== 'inactive') {
    try {
      voiceBuffer.mediaRecorder.stop();
    } catch {
      // ignore
    }
  }
  voiceBuffer.mediaRecorder = null;
  if (voiceBuffer.mediaStream) {
    voiceBuffer.mediaStream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore
      }
    });
    voiceBuffer.mediaStream = null;
  }
  voiceBuffer.isRecording = false;
  voiceBuffer.recordingTarget = null;
  voiceBuffer.secondsElapsed = 0;
  voiceBuffer.chunks = [];
}

export function purgeAllVoiceDataNow(silent = false): void {
  stopMediaStreamTracks();
  voiceBuffer.captures.forEach((cap) => {
    try {
      URL.revokeObjectURL(cap.url);
    } catch {
      // ignore
    }
  });
  voiceBuffer.captures = [];
  voiceBuffer.liveSourceLines = [];
  voiceBuffer.liveTranslatedLines = [];
  voiceBuffer.liveInterimInput = '';
  voiceBuffer.liveLastError = '';
  voiceBuffer.lastError = '';
  voiceBuffer.micEnabled = false;
  void clearAllCapturesFromIndexedDB();
  renderBilingualInterrogatoire();
  if (!silent) {
    showToast('Toutes les saisies vocales temporaires ont été définitivement effacées');
  }
}

function detachAllTaskMessageListeners(): void {
  taskMessageUnsubs.forEach((unsub) => {
    try {
      unsub();
    } catch {
      // non-blocking
    }
  });
  taskMessageUnsubs.clear();
  runtime.taskMessages = {};
}

export function cleanupVoiceOnSessionExit(): void {
  purgeAllVoiceDataNow(true);
  if (unsubscribeInterpreterTasks) {
    unsubscribeInterpreterTasks();
    unsubscribeInterpreterTasks = null;
  }
  detachAllTaskMessageListeners();
  runtime.interpreterTasks = [];
  closeVoicePurgeModalDirect();
}

function closeVoicePurgeModalDirect(): void {
  const modal = $('voice-purge-modal');
  if (modal) modal.classList.add('hidden');
  pendingPurgeResolve = null;
}

export function confirmMandatoryVoicePurge(): void {
  purgeAllVoiceDataNow(true);
  const modal = $('voice-purge-modal');
  if (modal) modal.classList.add('hidden');
  showToast('Saisies vocales purgées avec succès');
  const cb = pendingPurgeResolve;
  pendingPurgeResolve = null;
  if (cb) cb();
}

export function maybePromptMandatoryVoicePurge(reasonText?: string): Promise<void> {
  if (!hasPendingVoiceData()) {
    return Promise.resolve();
  }
  const modal = $('voice-purge-modal');
  if (!modal) {
    purgeAllVoiceDataNow(true);
    return Promise.resolve();
  }
  const msgEl = $('voice-purge-modal-detail');
  if (msgEl) {
    msgEl.textContent =
      reasonText ||
      `L'observation écrite a bien été enregistrée. ${voiceBuffer.captures.length} enregistrement(s)/transcription(s) vocale(s) temporaire(s) restent en mémoire et doivent être purgés maintenant.`;
  }
  modal.classList.remove('hidden');
  return new Promise<void>((resolve) => {
    pendingPurgeResolve = resolve;
  });
}

export function hydrateInterrogatoireFromPatient(patient: PatientRecord | null | undefined): void {
  const nextId = patient?.id || null;
  if (runtime.activePatientId && nextId && runtime.activePatientId !== nextId) {
    purgeAllVoiceDataNow(true);
  }
  runtime.activePatientId = nextId;
  const saved = patient?.clinicalDetails?.bilingualInterrogatoire;
  const fresh = createEmptyInterrogatoireData();
  if (saved) {
    runtime.data = {
      statut: saved.statut || 'en_cours',
      motifEntree: saved.motifEntree || patient?.motif || '',
      odActiveId: saved.odActiveId || '',
      historiqueOdIds: Array.isArray(saved.historiqueOdIds) ? [...saved.historiqueOdIds] : [],
      brouillonLibre: saved.brouillonLibre || '',
      questionsPonctuelles: Array.isArray(saved.questionsPonctuelles)
        ? saved.questionsPonctuelles.map((q) => ({ ...q }))
        : [],
      hdm: {
        brouillonTexte: saved.hdm?.brouillonTexte || saved.brouillonLibre || '',
        texteCorrige: saved.hdm?.texteCorrige || saved.hdm?.brouillonTexte || '',
        texteInjecte: saved.hdm?.texteInjecte || '',
      },
      antecedents: Array.isArray(saved.antecedents)
        ? saved.antecedents.map((a) => ({ ...a }))
        : [],
      notesHorsCadre: Array.isArray(saved.notesHorsCadre)
        ? saved.notesHorsCadre.map((n) => ({ ...n }))
        : [],
      modeleObservationCible: saved.modeleObservationCible
        ? { ...saved.modeleObservationCible }
        : undefined,
      updatedAt: saved.updatedAt || new Date().toISOString(),
    };
  } else {
    fresh.motifEntree = patient?.motif || '';
    fresh.hdm.brouillonTexte = patient?.hdm || '';
    fresh.hdm.texteCorrige = patient?.hdm || '';
    runtime.data = fresh;
  }

  const proto = getActiveProtocol();
  runtime.selectedQuestionId = proto?.questions?.[0]?.id || null;
  runtime.showReformulatePanel = false;
  runtime.aiErrorMessage = '';
  runtime.questionKeywordDraft = '';
  syncQuickDraftField();
  renderBilingualInterrogatoire();
}

export function exportSerializableInterrogatoireData(): InterrogatoireBilingueData {
  return {
    statut: runtime.data.statut,
    motifEntree: runtime.data.motifEntree,
    odActiveId: runtime.data.odActiveId,
    historiqueOdIds: [...runtime.data.historiqueOdIds],
    brouillonLibre: runtime.data.brouillonLibre,
    questionsPonctuelles: runtime.data.questionsPonctuelles.map((q) => ({ ...q })),
    hdm: { ...runtime.data.hdm },
    antecedents: runtime.data.antecedents.map((a) => ({ ...a })),
    notesHorsCadre: runtime.data.notesHorsCadre.map((n) => ({ ...n })),
    modeleObservationCible: runtime.data.modeleObservationCible
      ? { ...runtime.data.modeleObservationCible }
      : undefined,
    updatedAt: runtime.data.updatedAt || new Date().toISOString(),
  };
}

function selectOdProtocol(newOdId: string): void {
  const prevId = runtime.data.odActiveId;
  if (prevId && prevId !== newOdId && !runtime.data.historiqueOdIds.includes(prevId)) {
    runtime.data.historiqueOdIds.push(prevId);
  }
  runtime.data.odActiveId = newOdId;
  const proto = getActiveProtocol();
  if (proto && !runtime.data.motifEntree.trim()) {
    runtime.data.motifEntree = proto.motif;
  }
  runtime.selectedQuestionId = proto?.questions?.[0]?.id || null;
  runtime.showReformulatePanel = false;
  runtime.questionKeywordDraft = '';
  runtime.data.updatedAt = new Date().toISOString();
  renderBilingualInterrogatoire();
}

function matchMotifKeywordToProtocol(query: string): OdProtocol | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  for (const proto of getAllAvailableOdProtocols()) {
    if (proto.motif.toLowerCase().includes(q)) return proto;
    if (proto.motsClesMg.some((kw) => q.includes(kw.toLowerCase()) || kw.toLowerCase().includes(q))) {
      return proto;
    }
  }
  return null;
}

function selectQuestionSafely(questionId: string): void {
  // Anti-faux clic: selection ONLY highlights the question and NEVER starts recording
  runtime.selectedQuestionId = questionId;
  runtime.showReformulatePanel = false;
  runtime.questionKeywordDraft = '';
  const proto = getActiveProtocol();
  const q = proto?.questions.find((item) => item.id === questionId);
  if (proto && q) {
    getOrCreateQuestionEntry(q, proto.id);
  }
  renderBilingualInterrogatoire();
}

function triggerIncomprehensionReformulate(): void {
  const proto = getActiveProtocol();
  const q = getSelectedQuestion();
  if (!proto || !q) return;
  const entry = getOrCreateQuestionEntry(q, proto.id);
  entry.nbReformulations += 1;
  runtime.showReformulatePanel = !runtime.showReformulatePanel;
  runtime.data.updatedAt = new Date().toISOString();
  renderBilingualInterrogatoire();
}

function noteActiveQuestionAnswer(text: string, addToDraft = true): void {
  const proto = getActiveProtocol();
  const q = getSelectedQuestion();
  const clean = text.trim();
  if (!clean) {
    showToast('Saisissez ou choisissez une réponse avant de noter');
    return;
  }
  if (proto && q) {
    const entry = getOrCreateQuestionEntry(q, proto.id);
    entry.statut = 'notee';
    entry.valeurFr = entry.valeurFr ? `${entry.valeurFr} ; ${clean}` : clean;
    entry.notesBrutes = clean;
    if (addToDraft) {
      appendToBrouillon(`• [${q.axe_clinique}] ${clean}`);
      entry.injecteeDansBrouillon = true;
    }
  } else if (addToDraft) {
    appendToBrouillon(`• ${clean}`);
  }
  runtime.questionKeywordDraft = '';
  runtime.data.updatedAt = new Date().toISOString();
  renderBilingualInterrogatoire();
  showToast('Réponse notée dans le brouillon');
}

function skipActiveQuestion(): void {
  const proto = getActiveProtocol();
  const q = getSelectedQuestion();
  if (!proto || !q) return;
  const entry = getOrCreateQuestionEntry(q, proto.id);
  entry.statut = 'passee';
  const idx = proto.questions.findIndex((item) => item.id === q.id);
  const nextQ = proto.questions[idx + 1] || null;
  if (nextQ) {
    runtime.selectedQuestionId = nextQ.id;
  }
  runtime.showReformulatePanel = false;
  runtime.questionKeywordDraft = '';
  renderBilingualInterrogatoire();
}

async function ensureMicEnabled(): Promise<boolean> {
  if (!navigator.mediaDevices?.getUserMedia) {
    voiceBuffer.lastError =
      "Capture audio navigateur indisponible sur cet appareil. Utilisez le brouillon texte ou la saisie manuelle.";
    renderBilingualInterrogatoire();
    return false;
  }
  voiceBuffer.micEnabled = true;
  return true;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function startParallelSpeechRecognition(): void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return;
  try {
    voiceBuffer.liveBrowserTranscript = '';
    const rec = new Ctor();
    rec.lang = runtime.voiceLanguageMode === 'mg' ? 'mg-MG' : 'fr-FR';
    rec.continuous = true;
    rec.interimResults = true;
    let finalSegments = '';
    rec.onresult = (ev: SpeechRecognitionEventLike) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const res = ev.results[i];
        const txt = res?.[0]?.transcript || '';
        if (res?.isFinal) {
          finalSegments = `${finalSegments} ${txt}`.trim();
        } else {
          interim = `${interim} ${txt}`.trim();
        }
      }
      voiceBuffer.liveBrowserTranscript = `${finalSegments} ${interim}`.trim();
    };
    rec.onerror = () => {
      // Silent fallback: MediaRecorder continues independently
    };
    rec.start();
    voiceBuffer.speechRecognition = rec;
  } catch {
    voiceBuffer.speechRecognition = null;
  }
}

function toggleDirectBrowserDictation(): void {
  if (voiceBuffer.directDictationActive) {
    const captured = stopParallelSpeechRecognition();
    if (captured) {
      const proto = getActiveProtocol();
      const activeQ = getSelectedQuestion();
      if (proto && activeQ) {
        const entry = getOrCreateQuestionEntry(activeQ, proto.id);
        entry.statut = 'notee';
        entry.valeurFr = entry.valeurFr ? `${entry.valeurFr} ; ${captured}` : captured;
        entry.notesBrutes = captured;
        entry.injecteeDansBrouillon = true;
        appendToBrouillon(`• [${activeQ.axe_clinique}] ${captured}`);
      } else {
        appendToBrouillon(captured);
      }
      showToast('Dictée navigateur ajoutée au brouillon libre');
    } else {
      showToast('Dictée navigateur arrêtée');
    }
    renderBilingualInterrogatoire();
    return;
  }

  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    voiceBuffer.lastError =
      'La reconnaissance vocale native du navigateur n’est pas prise en charge sur ce navigateur (utilisez Chrome / Edge ou la saisie texte).';
    renderBilingualInterrogatoire();
    return;
  }

  if (voiceBuffer.isRecording) {
    stopShortRecording(true);
  }

  voiceBuffer.lastError = '';
  voiceBuffer.liveBrowserTranscript = '';
  voiceBuffer.micEnabled = true;

  try {
    const rec = new Ctor();
    rec.lang = runtime.voiceLanguageMode === 'mg' ? 'mg-MG' : 'fr-FR';
    rec.continuous = true;
    rec.interimResults = true;
    let finalSegments = '';

    rec.onresult = (ev: SpeechRecognitionEventLike) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const res = ev.results[i];
        const txt = res?.[0]?.transcript || '';
        if (res?.isFinal) {
          finalSegments = `${finalSegments} ${txt}`.trim();
        } else {
          interim = `${interim} ${txt}`.trim();
        }
      }
      voiceBuffer.liveBrowserTranscript = `${finalSegments} ${interim}`.trim();
      const liveEl = $('bilingual-direct-live-preview');
      if (liveEl) {
        liveEl.textContent =
          voiceBuffer.liveBrowserTranscript || 'Parlez maintenant (dictée locale navigateur)...';
      }
    };

    rec.onerror = (ev: SpeechRecognitionErrorEventLike) => {
      if (ev?.error === 'language-not-supported') {
        voiceBuffer.lastError =
          'Le navigateur ne prend pas en charge la dictée locale en malgache (mg-MG). Utilisez « Dictée IA (20 s) » ou basculez en Français pour la dictée sans serveur.';
      } else if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
        voiceBuffer.lastError = `Reconnaissance vocale navigateur : ${ev.error}. Vous pouvez utiliser la saisie texte libre.`;
      }
      voiceBuffer.directDictationActive = false;
      voiceBuffer.speechRecognition = null;
      renderBilingualInterrogatoire();
    };

    rec.onend = () => {
      if (voiceBuffer.directDictationActive) {
        const captured = voiceBuffer.liveBrowserTranscript.trim();
        voiceBuffer.directDictationActive = false;
        voiceBuffer.speechRecognition = null;
        voiceBuffer.liveBrowserTranscript = '';
        if (captured) {
          appendToBrouillon(captured);
          showToast('Dictée navigateur ajoutée au brouillon libre');
        }
        renderBilingualInterrogatoire();
      }
    };

    rec.start();
    voiceBuffer.speechRecognition = rec;
    voiceBuffer.directDictationActive = true;
    renderBilingualInterrogatoire();
  } catch (err: unknown) {
    voiceBuffer.directDictationActive = false;
    voiceBuffer.speechRecognition = null;
    voiceBuffer.lastError =
      err instanceof Error
        ? `Impossible de démarrer la dictée navigateur (${err.message}).`
        : 'Dictée navigateur indisponible.';
    renderBilingualInterrogatoire();
  }
}

async function startShortRecording(target: 'question' | 'libre'): Promise<void> {
  if (voiceBuffer.isRecording) return;
  if (voiceBuffer.liveSession) {
    stopLiveStreamingSession();
  }
  if (voiceBuffer.directDictationActive) {
    stopParallelSpeechRecognition();
  }
  const ok = await ensureMicEnabled();
  if (!ok) return;

  voiceBuffer.lastError = '';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
    voiceBuffer.mediaStream = stream;
    startClassicVumeter(stream);

    const preferredTypes = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ];
    const mimeType =
      typeof MediaRecorder !== 'undefined'
        ? preferredTypes.find((t) => MediaRecorder.isTypeSupported?.(t)) || ''
        : '';

    let recorder: MediaRecorder;
    if (mimeType) {
      try {
        recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
      } catch {
        recorder = new MediaRecorder(stream, { mimeType });
      }
    } else {
      try {
        recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      } catch {
        recorder = new MediaRecorder(stream);
      }
    }

    voiceBuffer.chunks = [];
    voiceBuffer.mediaRecorder = recorder;
    voiceBuffer.isRecording = true;
    voiceBuffer.recordingTarget = target;
    voiceBuffer.secondsElapsed = 0;

    const activeQId = target === 'question' ? runtime.selectedQuestionId || undefined : undefined;
    let canceled = false;

    recorder.ondataavailable = (ev: BlobEvent) => {
      if (ev.data && ev.data.size > 0) {
        voiceBuffer.chunks.push(ev.data);
      }
    };

    recorder.onstop = async () => {
      const elapsed = voiceBuffer.secondsElapsed;
      const recordedChunks = [...voiceBuffer.chunks];
      const finalMime = recorder.mimeType || mimeType || 'audio/webm';
      const browserTranscript = stopMediaStreamTracksAndGetSpeech();

      if (canceled || !recordedChunks.length) {
        renderBilingualInterrogatoire();
        return;
      }

      const rawBlob = new Blob(recordedChunks, { type: finalMime });
      const url = URL.createObjectURL(rawBlob);
      const capture: EphemeralVoiceCapture = {
        id: 'voc_' + Date.now(),
        blob: rawBlob,
        url,
        mimeType: finalMime,
        durationSec: Math.max(1, elapsed),
        questionId: activeQId,
        rawTranscript: '',
        frenchTranslation: '',
        clinicalSummaryFr: '',
        browserTranscript,
        usedBrowserFallback: false,
        createdAtLabel: new Date().toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        status: 'transcribing',
        retryInfo: 'Optimisation audio (16 kHz mono)...',
      };
      voiceBuffer.captures.unshift(capture);
      renderBilingualInterrogatoire();

      const prep = await preprocessAudioBlobToStandardWav(rawBlob);
      capture.aiBlob = prep.wavBlob;
      capture.preprocessed = prep.preprocessed;
      capture.appliedGainDb = prep.appliedGainDb;
      capture.retryInfo = 'Transcription & traduction...';
      void saveCaptureToIndexedDB(capture);
      renderBilingualInterrogatoire();
      void transcribeCaptureViaServer(capture);
    };

    // Attach cancel marker to stop handler cleanly
    (recorder as MediaRecorder & { _medobsCancel?: () => void })._medobsCancel = () => {
      canceled = true;
    };

    startParallelSpeechRecognition();
    recorder.start(250);
    voiceBuffer.timerInterval = setInterval(() => {
      voiceBuffer.secondsElapsed += 1;
      const timerEl = $('bilingual-rec-timer');
      if (timerEl) {
        timerEl.textContent = `${String(voiceBuffer.secondsElapsed).padStart(2, '0')}s / ${MAX_RECORDING_SECONDS}s`;
      }
      if (voiceBuffer.secondsElapsed >= MAX_RECORDING_SECONDS) {
        stopShortRecording(false);
      }
    }, 1000);

    renderBilingualInterrogatoire();
  } catch (err: unknown) {
    stopMediaStreamTracks();
    voiceBuffer.micEnabled = false;
    voiceBuffer.lastError =
      err instanceof Error
        ? `Accès micro refusé ou indisponible (${err.message}). Toutes vos notes texte restent actives.`
        : 'Accès micro impossible. Utilisez la saisie texte libre.';
    renderBilingualInterrogatoire();
  }
}

async function handleImportedAudioFile(file: File): Promise<void> {
  if (!file) return;
  if (file.size > 15 * 1024 * 1024) {
    voiceBuffer.lastError = 'Fichier audio trop volumineux (max 15 Mo).';
    renderBilingualInterrogatoire();
    return;
  }

  voiceBuffer.lastError = '';
  const rawUrl = URL.createObjectURL(file);
  const capture: EphemeralVoiceCapture = {
    id: 'voc_file_' + Date.now(),
    blob: file,
    url: rawUrl,
    mimeType: file.type || 'audio/wav',
    durationSec: 1,
    questionId: runtime.selectedQuestionId || undefined,
    importedFileName: file.name,
    rawTranscript: '',
    frenchTranslation: '',
    clinicalSummaryFr: '',
    createdAtLabel: new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    status: 'transcribing',
    retryInfo: 'Normalisation fichier (16 kHz, passe-haut 90 Hz)...',
  };

  voiceBuffer.captures.unshift(capture);
  renderBilingualInterrogatoire();

  const prep = await preprocessAudioBlobToStandardWav(file);
  capture.aiBlob = prep.wavBlob;
  capture.preprocessed = prep.preprocessed;
  capture.appliedGainDb = prep.appliedGainDb;
  capture.durationSec = prep.durationSec;
  capture.retryInfo = 'Transcription & traduction...';
  void saveCaptureToIndexedDB(capture);
  renderBilingualInterrogatoire();
  void transcribeCaptureViaServer(capture);
}

function stopMediaStreamTracksAndGetSpeech(): string {
  const capturedSpeech = stopParallelSpeechRecognition();
  stopMediaStreamTracks();
  return capturedSpeech;
}

function stopShortRecording(cancel = false): void {
  const rec = voiceBuffer.mediaRecorder as
    | (MediaRecorder & { _medobsCancel?: () => void })
    | null;
  if (cancel && rec?._medobsCancel) {
    rec._medobsCancel();
  }
  if (rec && rec.state !== 'inactive') {
    rec.stop();
  } else {
    stopMediaStreamTracks();
    renderBilingualInterrogatoire();
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Lecture audio locale échouée'));
    reader.readAsDataURL(blob);
  });
}

function sleepClient(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTransientRetry(
  url: string,
  init: RequestInit,
  onRetryAttempt?: (attempt: number, maxAttempts: number) => void,
  maxAttempts = 3
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const resp = await fetch(url, init);
      const isRetryableStatus =
        resp.status === 429 || resp.status === 502 || resp.status === 503 || resp.status === 504;
      if (isRetryableStatus && attempt < maxAttempts) {
        onRetryAttempt?.(attempt + 1, maxAttempts);
        await sleepClient(700 * Math.pow(2, attempt - 1));
        continue;
      }
      return resp;
    } catch (err: unknown) {
      lastErr = err;
      if (attempt < maxAttempts) {
        onRetryAttempt?.(attempt + 1, maxAttempts);
        await sleepClient(700 * Math.pow(2, attempt - 1));
        continue;
      }
      throw err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Requête réseau échouée');
}

function hasUncertaintyMarkerText(text: string | undefined): boolean {
  if (!text) return false;
  return /\[(inaudible|ambigu|terme original)/i.test(text);
}

function computeCaptureHasUncertainty(cap: EphemeralVoiceCapture): boolean {
  return Boolean(
    cap.hasUncertainty ||
      (cap.ambiguities && cap.ambiguities.length > 0) ||
      hasUncertaintyMarkerText(cap.rawTranscript) ||
      hasUncertaintyMarkerText(cap.frenchTranslation) ||
      hasUncertaintyMarkerText(cap.clinicalSummaryFr) ||
      (cap.segments && cap.segments.some((s) => s.certainty !== 'clair'))
  );
}

async function transcribeBlobViaGroq(
  blob: Blob,
  mimeType: string,
  apiKey: string
): Promise<{
  rawTranscript: string;
  frenchTranslation: string;
  clinicalSummaryFr: string;
  segments: VoiceTranscriptSegment[];
  ambiguities: string[];
  hasUncertainty: boolean;
}> {
  const ext = mimeType.includes('wav')
    ? 'wav'
    : mimeType.includes('mp4')
    ? 'mp4'
    : mimeType.includes('ogg')
    ? 'ogg'
    : 'webm';
  const fd = new FormData();
  fd.append('file', blob, `audio.${ext}`);
  fd.append('model', 'whisper-large-v3-turbo');
  fd.append(
    'prompt',
    'Consultation médicale à Madagascar en malgache (teny gasy, alphabet latin) et français. Exemples : Salama tompoko, Salama daholo, Marary ny lohako, Tsy mahita tory, Fanaviana, Kohaka.'
  );
  if (runtime.voiceLanguageMode === 'fr' || runtime.voiceLanguageMode === 'en') {
    fd.append('language', runtime.voiceLanguageMode);
  }

  const resp = await fetchWithTransientRetry('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: fd,
  });
  const data = await parseApiJsonResponse<{ text?: string }>(resp, 'Groq Whisper');
  const rawTranscript = normalizeText(data.text);
  if (!rawTranscript) {
    throw new Error('Aucune parole détectée par Groq Whisper.');
  }

  let frenchTranslation = rawTranscript;
  let clinicalSummaryFr = rawTranscript;
  let segments: VoiceTranscriptSegment[] = [];
  let ambiguities: string[] = [];
  const targetLabel =
    runtime.voiceTargetLanguage === 'mg'
      ? 'malgache (teny gasy, alphabet latin)'
      : runtime.voiceTargetLanguage === 'en'
      ? 'anglais médical clair'
      : 'français médical clair';
  try {
    const translated = await callSelectedAIProvider(
      [
        `Tu es un traducteur médical bilingue strictement anti-hallucination vers le ${targetLabel}.`,
        'RÈGLES : Zéro invention ; conserve négations et chronologie ; utilise [inaudible], [ambigu : sens A / sens B], [terme original : "..."] en cas de doute.',
        'Retourne uniquement un JSON {"frenchTranslation":"...","clinicalSummaryFr":"...","segments":[{"sourceSegment":"...","frenchSegment":"...","certainty":"clair|ambigu|inaudible|terme_local","note":""}],"ambiguities":[]}.',
      ].join('\n'),
      `Transcription brute : ${rawTranscript}`
    );
    const parsed = extractJsonObjectFromText<{
      frenchTranslation?: string;
      clinicalSummaryFr?: string;
      segments?: VoiceTranscriptSegment[];
      ambiguities?: string[];
    }>(translated);
    if (parsed?.frenchTranslation) frenchTranslation = normalizeText(parsed.frenchTranslation);
    if (parsed?.clinicalSummaryFr) clinicalSummaryFr = normalizeText(parsed.clinicalSummaryFr);
    if (Array.isArray(parsed?.segments)) segments = parsed.segments;
    if (Array.isArray(parsed?.ambiguities)) {
      ambiguities = parsed.ambiguities.map((a) => String(a || '').trim()).filter(Boolean);
    }
  } catch {
    // Keep rawTranscript if summary formatting fails
  }

  const hasUncertainty =
    ambiguities.length > 0 ||
    hasUncertaintyMarkerText(rawTranscript) ||
    hasUncertaintyMarkerText(frenchTranslation) ||
    segments.some((s) => s.certainty !== 'clair');

  return { rawTranscript, frenchTranslation, clinicalSummaryFr, segments, ambiguities, hasUncertainty };
}

async function transcribePreprocessedBlob(params: {
  blob: Blob;
  questionId?: string;
  fastMode?: boolean;
  onRetryAttempt?: (attempt: number, total: number) => void;
}): Promise<{
  rawTranscript: string;
  detectedLanguage: string;
  frenchTranslation: string;
  clinicalSummaryFr: string;
  segments: VoiceTranscriptSegment[];
  ambiguities: string[];
  hasUncertainty: boolean;
}> {
  const providerInfo = getSelectedAIProviderInfo();
  if (providerInfo.provider === 'groq' && providerInfo.externalApiKey) {
    const groqRes = await transcribeBlobViaGroq(
      params.blob,
      params.blob.type || 'audio/wav',
      providerInfo.externalApiKey
    );
    return {
      ...groqRes,
      detectedLanguage:
        runtime.voiceLanguageMode === 'auto' ? 'mg/fr' : runtime.voiceLanguageMode,
    };
  }

  const audioBase64 = await blobToBase64(params.blob);
  const proto = getActiveProtocol();
  const q = params.questionId
    ? proto?.questions.find((item) => item.id === params.questionId)
    : null;

  const idToken = await cloudBridge.getIdToken();
  if (!idToken) {
    throw new Error(
      "Votre compte n'a pas encore l'autorisation IA ou votre session Firebase est hors-ligne. Utilisez la dictée directe ou contactez l'administrateur."
    );
  }

  const response = await fetchWithTransientRetry(
    '/api/gemini/transcribe',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        audioBase64,
        mimeType: (params.blob.type || 'audio/wav').split(';')[0],
        motif: runtime.data.motifEntree || proto?.motif || '',
        questionMg: q?.texte_mg || '',
        questionFr: q?.texte_fr || '',
        preferredLanguage: runtime.voiceLanguageMode,
        sourceLanguage: runtime.voiceLanguageMode,
        targetLanguage: runtime.voiceTargetLanguage,
        model: getSelectedGeminiModel(),
        fastMode: Boolean(params.fastMode),
      }),
    },
    params.onRetryAttempt
  );

  const data = await parseApiJsonResponse<{
    rawTranscript?: string;
    detectedLanguage?: string;
    frenchTranslation?: string;
    targetTranslation?: string;
    clinicalSummaryFr?: string;
    segments?: VoiceTranscriptSegment[];
    ambiguities?: string[];
    hasUncertainty?: boolean;
  }>(response, 'transcription');

  const rawTranscript = normalizeText(data.rawTranscript);
  const frenchTranslation =
    normalizeText(data.targetTranslation) || normalizeText(data.frenchTranslation) || rawTranscript;
  const clinicalSummaryFr = normalizeText(data.clinicalSummaryFr) || frenchTranslation;
  if (!rawTranscript && !frenchTranslation && !params.fastMode) {
    throw new Error('Réponse JSON vide reçue du serveur de transcription.');
  }

  const segments = Array.isArray(data.segments) ? data.segments : [];
  const ambiguities = Array.isArray(data.ambiguities)
    ? data.ambiguities.map((a) => String(a || '').trim()).filter(Boolean)
    : [];
  const hasUncertainty =
    Boolean(data.hasUncertainty) ||
    ambiguities.length > 0 ||
    hasUncertaintyMarkerText(rawTranscript) ||
    hasUncertaintyMarkerText(frenchTranslation) ||
    segments.some((s) => s.certainty !== 'clair');

  return {
    rawTranscript,
    detectedLanguage: normalizeText(data.detectedLanguage) || 'mg/fr',
    frenchTranslation,
    clinicalSummaryFr,
    segments,
    ambiguities,
    hasUncertainty,
  };
}

async function transcribeCaptureViaServer(capture: EphemeralVoiceCapture): Promise<void> {
  capture.status = 'transcribing';
  capture.errorMsg = undefined;
  capture.retryInfo = 'Pré-traitement audio (16 kHz mono)...';
  renderBilingualInterrogatoire();

  try {
    if (!capture.aiBlob) {
      const prep = await preprocessAudioBlobToStandardWav(capture.blob);
      capture.aiBlob = prep.wavBlob;
      capture.preprocessed = prep.preprocessed;
      capture.appliedGainDb = prep.appliedGainDb;
    }

    capture.retryInfo = 'Transcription & traduction...';
    renderBilingualInterrogatoire();

    const result = await transcribePreprocessedBlob({
      blob: capture.aiBlob,
      questionId: capture.questionId,
      onRetryAttempt: (attempt, total) => {
        capture.retryInfo = `Nouvelle tentative IA (${attempt}/${total})...`;
        renderBilingualInterrogatoire();
      },
    });

    capture.rawTranscript = result.rawTranscript;
    capture.detectedLanguage = result.detectedLanguage;
    capture.frenchTranslation = result.frenchTranslation;
    capture.clinicalSummaryFr = result.clinicalSummaryFr;
    capture.segments = result.segments;
    capture.ambiguities = result.ambiguities;
    capture.hasUncertainty = result.hasUncertainty;
    capture.humanReviewed = !result.hasUncertainty;
    capture.showSegments = result.hasUncertainty;
    capture.usedBrowserFallback = false;
    capture.status = 'ready';
    capture.errorMsg = undefined;
    capture.retryInfo = undefined;
  } catch (err: unknown) {
    capture.status = 'error';
    capture.retryInfo = undefined;
    capture.errorMsg =
      err instanceof Error
        ? err.message
        : 'Réseau ou transcription indisponible. Vous pouvez noter manuellement ci-dessous sans perte.';

    if (capture.browserTranscript && !capture.rawTranscript.trim()) {
      capture.rawTranscript = capture.browserTranscript;
      if (!capture.frenchTranslation.trim()) {
        capture.frenchTranslation = capture.browserTranscript;
      }
      if (!capture.clinicalSummaryFr.trim()) {
        capture.clinicalSummaryFr = capture.browserTranscript;
      }
      capture.usedBrowserFallback = true;
    }
  }
  void saveCaptureToIndexedDB(capture);
  renderBilingualInterrogatoire();
}

function appendStreamingLiveChunk(lines: string[], rawChunk: string): void {
  if (!rawChunk) return;
  if (lines.length === 0) {
    lines.push(rawChunk.trimStart());
    return;
  }
  const idx = lines.length - 1;
  lines[idx] = `${lines[idx]}${rawChunk}`;
}

function finalizeStreamingTurnSlot(lines: string[]): void {
  if (lines.length > 0 && lines[lines.length - 1].trim()) {
    lines[lines.length - 1] = lines[lines.length - 1].trim();
    lines.push('');
  }
}

function formatLiveLinesText(lines: string[]): string {
  return lines
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}

function updateLiveTranscriptPanelsDom(): void {
  const srcEl = $('bilingual-live-source-text');
  if (srcEl) {
    const baseText = formatLiveLinesText(voiceBuffer.liveSourceLines);
    const combined = [
      baseText,
      voiceBuffer.liveInterimInput ? `... ${voiceBuffer.liveInterimInput}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    srcEl.textContent = combined || 'En attente de parole (détection vocale VAD active)...';
  }
  const tgtEl = $('bilingual-live-target-text');
  if (tgtEl) {
    const translated = formatLiveLinesText(voiceBuffer.liveTranslatedLines);
    tgtEl.textContent = translated || 'La traduction progressive apparaîtra ici au fil de la parole...';
  }
}

function updateLiveStatusBadgeDom(): void {
  const badge = $('bilingual-live-status-badge');
  if (!badge) return;
  const labels: Record<LiveTransportStatus, { text: string; cls: string }> = {
    stopped: { text: 'Micro coupé', cls: 'bg-slate-200 text-slate-700' },
    connecting: { text: 'Connexion en cours...', cls: 'bg-amber-100 text-amber-800 animate-pulse' },
    live_ws: { text: 'En direct (Streaming WebSocket)', cls: 'bg-emerald-100 text-emerald-800' },
    http_vad: { text: 'Temps réel continu (VAD HTTPS)', cls: 'bg-sky-100 text-sky-800' },
    reconnecting: { text: 'Reconnexion...', cls: 'bg-amber-100 text-amber-900 animate-pulse' },
    offline: { text: 'Hors ligne', cls: 'bg-rose-100 text-rose-800' },
  };
  const info = labels[voiceBuffer.liveStatus] || labels.stopped;
  badge.textContent = info.text;
  badge.className = `px-2.5 py-0.5 rounded-full text-[11px] font-bold ${info.cls}`;
  const detailEl = $('bilingual-live-status-detail');
  if (detailEl) {
    detailEl.textContent = voiceBuffer.liveStatusDetail || '';
  }
}

async function startLiveTranslationSession(): Promise<void> {
  if (voiceBuffer.liveSession) return;
  if (voiceBuffer.isRecording) {
    stopShortRecording(true);
  }
  if (voiceBuffer.directDictationActive) {
    stopParallelSpeechRecognition();
  }

  voiceBuffer.liveLastError = '';
  voiceBuffer.micEnabled = true;

  const session = new LiveAudioTranslationSession({
    sourceLang: runtime.voiceLanguageMode,
    targetLang: runtime.voiceTargetLanguage,
    voiceOutput: runtime.liveVoiceOutput,
    motif: runtime.data.motifEntree || getActiveProtocol()?.motif || '',
    getIdToken: () => cloudBridge.getIdToken(),
    onStatusChange: (status, detail) => {
      voiceBuffer.liveStatus = status;
      voiceBuffer.liveStatusDetail = detail || '';
      updateLiveStatusBadgeDom();
    },
    onLevel: (level01, db, vadActive) => {
      updateLiveVumeterDom(level01, db, vadActive);
    },
    onInterimInput: (text) => {
      voiceBuffer.liveInterimInput = text;
      updateLiveTranscriptPanelsDom();
    },
    onInputTranscript: (text) => {
      if (!text) return;
      voiceBuffer.liveInterimInput = '';
      appendStreamingLiveChunk(voiceBuffer.liveSourceLines, text);
      updateLiveTranscriptPanelsDom();
    },
    onOutputTranscript: (text) => {
      if (!text) return;
      voiceBuffer.liveInterimInput = '';
      appendStreamingLiveChunk(voiceBuffer.liveTranslatedLines, text);
      updateLiveTranscriptPanelsDom();
    },
    onTurnComplete: () => {
      finalizeStreamingTurnSlot(voiceBuffer.liveSourceLines);
      finalizeStreamingTurnSlot(voiceBuffer.liveTranslatedLines);
      updateLiveTranscriptPanelsDom();
    },
    onHttpSegmentReady: async (wavBlob) => {
      try {
        const res = await transcribePreprocessedBlob({
          blob: wavBlob,
          questionId: runtime.selectedQuestionId || undefined,
          fastMode: true,
        });
        voiceBuffer.liveInterimInput = '';
        if (res.rawTranscript) {
          finalizeStreamingTurnSlot(voiceBuffer.liveSourceLines);
          appendStreamingLiveChunk(voiceBuffer.liveSourceLines, res.rawTranscript);
          finalizeStreamingTurnSlot(voiceBuffer.liveSourceLines);
        }
        const outText = res.frenchTranslation || res.clinicalSummaryFr || res.rawTranscript;
        if (outText) {
          finalizeStreamingTurnSlot(voiceBuffer.liveTranslatedLines);
          appendStreamingLiveChunk(voiceBuffer.liveTranslatedLines, outText);
          finalizeStreamingTurnSlot(voiceBuffer.liveTranslatedLines);
          if (runtime.liveVoiceOutput) {
            void speakTranslatedTextWithFallback({
              text: outText,
              targetLanguage: runtime.voiceTargetLanguage,
              getIdToken: () => cloudBridge.getIdToken(),
            });
          }
        }
        voiceBuffer.liveLastError = '';
        updateLiveTranscriptPanelsDom();
      } catch (err: unknown) {
        voiceBuffer.liveInterimInput = '';
        voiceBuffer.liveLastError =
          err instanceof Error ? err.message : 'Erreur sur un segment continu.';
        renderBilingualInterrogatoire();
      }
    },
    onError: (msg) => {
      voiceBuffer.liveInterimInput = '';
      voiceBuffer.liveLastError = msg;
      renderBilingualInterrogatoire();
    },
  });

  voiceBuffer.liveSession = session;
  voiceBuffer.liveStatus = 'connecting';
  voiceBuffer.liveStatusDetail = 'Demande d’autorisation microphone...';
  renderBilingualInterrogatoire();

  try {
    await session.start();
  } catch (err: unknown) {
    stopLiveStreamingSession();
    voiceBuffer.micEnabled = false;
    voiceBuffer.liveLastError =
      err instanceof Error
        ? `Micro ou session temps réel indisponible (${err.message}). Utilisez le mode fichier ou la dictée locale.`
        : 'Session temps réel impossible.';
    renderBilingualInterrogatoire();
  }
}

function acceptLiveTranslationToDraft(): void {
  const outText = formatLiveLinesText(voiceBuffer.liveTranslatedLines);
  const srcText = formatLiveLinesText(voiceBuffer.liveSourceLines);
  const finalText = outText || srcText;
  if (!finalText) {
    showToast('Aucune traduction temps réel à insérer');
    return;
  }
  const proto = getActiveProtocol();
  const q = getSelectedQuestion();
  if (proto && q) {
    const entry = getOrCreateQuestionEntry(q, proto.id);
    entry.statut = 'notee';
    entry.valeurFr = entry.valeurFr ? `${entry.valeurFr} ; ${finalText}` : finalText;
    entry.notesBrutes = srcText || finalText;
    entry.injecteeDansBrouillon = true;
    appendToBrouillon(`• [${q.axe_clinique}] ${finalText}`);
  } else {
    appendToBrouillon(finalText);
  }
  showToast('Traduction temps réel ajoutée au brouillon libre');
  renderBilingualInterrogatoire();
}

function sanitizePseudoOnly(raw: string): string {
  const clean = String(raw || '').trim();
  if (!clean || clean.includes('@')) return 'Étudiant anonyme';
  return clean.slice(0, 80);
}

function buildTaskMessagesMarkup(taskId: string): string {
  const msgs = runtime.taskMessages[taskId] || [];
  if (msgs.length === 0) {
    return '<div class="text-[11px] text-slate-400 italic py-1">Aucun message pour le moment. Posez une précision à l’interprète si besoin.</div>';
  }
  return msgs
    .map((m) => {
      const isMe = m.senderSide === 'etudiant';
      const timeStr = new Date(m.createdAtMs || m.createdAt || Date.now()).toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return `<div class="flex ${isMe ? 'justify-end' : 'justify-start'}">
        <div class="max-w-[85%] rounded-xl px-2.5 py-1.5 text-[11px] ${
          isMe
            ? 'bg-medical-600 text-white'
            : 'bg-amber-50 border border-amber-200 text-amber-950'
        }">
          <div class="flex items-center justify-between gap-2 text-[9px] opacity-80 mb-0.5 font-bold">
            <span>${escapeHtml(m.senderPseudo || (isMe ? 'Moi' : 'Interprète'))}</span>
            <span>${escapeHtml(timeStr)}</span>
          </div>
          <div class="whitespace-pre-wrap break-words">${escapeHtml(m.text)}</div>
        </div>
      </div>`;
    })
    .join('');
}

function refreshSingleTaskChatDom(taskId: string): void {
  const container = $('bilingual-od-container');
  if (!container) return;
  const listEl = container.querySelector<HTMLElement>(`[data-task-chat-list="${CSS.escape(taskId)}"]`);
  if (listEl) {
    listEl.innerHTML = buildTaskMessagesMarkup(taskId);
    listEl.scrollTop = listEl.scrollHeight;
  }
  const countBadge = container.querySelector<HTMLElement>(`[data-task-chat-count="${CSS.escape(taskId)}"]`);
  if (countBadge) {
    const count = (runtime.taskMessages[taskId] || []).length;
    countBadge.textContent = count > 0 ? `${count} msg` : 'Discuter';
  }
}

function syncTaskMessageSubscriptions(tasks: InterpretationTask[]): void {
  const db = cloudBridge.getDb();
  if (!db || cloudBridge.isOffline()) {
    detachAllTaskMessageListeners();
    return;
  }
  const activeIds = new Set(tasks.slice(0, 15).map((t) => t.id));
  taskMessageUnsubs.forEach((unsub, id) => {
    if (!activeIds.has(id)) {
      unsub();
      taskMessageUnsubs.delete(id);
    }
  });
  activeIds.forEach((taskId) => {
    if (taskMessageUnsubs.has(taskId)) return;
    const qMsgs = query(
      collection(db, 'interpretation_tasks', taskId, 'messages'),
      orderBy('createdAtMs', 'asc'),
      limit(60)
    );
    const unsub = onSnapshot(
      qMsgs,
      (snap) => {
        runtime.taskMessages[taskId] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            senderUid: String(data.senderUid || ''),
            senderPseudo: sanitizePseudoOnly(String(data.senderPseudo || 'Interprète')),
            senderSide: data.senderSide === 'interprete' ? 'interprete' : 'etudiant',
            text: String(data.text || ''),
            createdAt: String(data.createdAt || ''),
            createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : 0,
          };
        });
        if (runtime.taskMessages[taskId].some((m) => m.senderSide === 'interprete')) {
          runtime.openChatTaskIds.add(taskId);
        }
        refreshSingleTaskChatDom(taskId);
      },
      () => {
        // Non-blocking
      }
    );
    taskMessageUnsubs.set(taskId, unsub);
  });
}

async function sendStudentTaskMessage(taskId: string): Promise<void> {
  const db = cloudBridge.getDb();
  const uid = cloudBridge.getActiveUid();
  if (!db || cloudBridge.isOffline() || !uid || uid === 'local_user') {
    showToast('Connectez-vous à Firebase pour discuter avec l’interprète.');
    return;
  }
  const text = (runtime.taskMsgDrafts[taskId] || '').trim();
  if (!text) return;

  runtime.sendingMsgTaskIds.add(taskId);
  const nowMs = Date.now();
  const msgId = `msg_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
  const senderPseudo = sanitizePseudoOnly(cloudBridge.getPseudo());
  try {
    await setDoc(doc(db, 'interpretation_tasks', taskId, 'messages', msgId), {
      senderUid: uid,
      senderPseudo,
      senderSide: 'etudiant',
      text: text.slice(0, 2000),
      createdAt: new Date(nowMs).toISOString(),
      createdAtMs: nowMs,
    });
    runtime.taskMsgDrafts[taskId] = '';
    const inputEl = $('bilingual-od-container')?.querySelector<HTMLInputElement>(
      `[data-task-chat-input="${CSS.escape(taskId)}"]`
    );
    if (inputEl) inputEl.value = '';
    runtime.openChatTaskIds.add(taskId);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    showToast(`Message impossible : ${msg}`);
  } finally {
    runtime.sendingMsgTaskIds.delete(taskId);
  }
}

async function sendCaptureToDeferredInterpreter(captureId: string): Promise<void> {
  const cap = voiceBuffer.captures.find((c) => c.id === captureId);
  if (!cap) return;

  const db = cloudBridge.getDb();
  const uid = cloudBridge.getActiveUid();
  if (!db || cloudBridge.isOffline() || !uid || uid === 'local_user') {
    showToast('Connectez-vous au cloud Firebase pour envoyer un extrait à l’interprète.');
    return;
  }
  if (!cap.blob || cap.blob.size === 0) {
    showToast('Enregistrement audio vide ou introuvable. Réenregistrez un court extrait.');
    return;
  }
  if (cap.interpreterTaskId && (cap.interpreterStatus === 'pending' || cap.interpreterStatus === 'in_progress' || cap.interpreterStatus === 'completed')) {
    showToast('Cet extrait est déjà dans la file d’attente de l’interprète.');
    return;
  }

  cap.interpreterStatus = 'sending';
  renderBilingualInterrogatoire();

  try {
    const cleanMime = (cap.mimeType || 'audio/webm').split(';')[0] || 'audio/webm';
    const base64 = await blobToBase64(cap.blob);
    const audioDataUrl = `data:${cleanMime};base64,${base64}`;
    if (audioDataUrl.length > MAX_INTERPRETER_AUDIO_DATA_URL_CHARS) {
      cap.interpreterStatus = undefined;
      renderBilingualInterrogatoire();
      showToast('Extrait trop volumineux (> 550 Ko). Gardez des segments courts de 20 s max.');
      return;
    }

    const proto = getActiveProtocol();
    const q = cap.questionId
      ? proto?.questions.find((item) => item.id === cap.questionId)
      : null;

    // Strict anonymization: ONLY motif / clinical question context + sender pseudonym, NEVER patient name or PII
    const contextParts = [
      proto?.motif ? `Orientation : ${proto.motif}` : '',
      q?.axe_clinique ? `Axe : ${q.axe_clinique}` : '',
      q?.texte_fr ? `Question posée : ${q.texte_fr}` : '',
      !q && runtime.data.motifEntree.trim()
        ? `Contexte clinique (sans identité) : ${runtime.data.motifEntree.trim().slice(0, 120)}`
        : '',
    ].filter(Boolean);
    const questionContext =
      (contextParts.join(' · ') || 'Extrait vocal clinique anonymisé (interrogatoire MG ↔ FR)').slice(0, 500);

    const taskId = `interp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const payload: Omit<InterpretationTask, 'id'> = {
      audioDataUrl,
      audioUrl: '',
      mimeType: cleanMime.slice(0, 100),
      durationSec: Math.max(0, Math.min(120, Math.round(Number(cap.durationSec) || 0))),
      questionContext,
      rawTranscript: cap.rawTranscript.trim().slice(0, 5000),
      translation: '',
      nuanceNotes: '',
      status: 'pending',
      createdBy: uid,
      createdByPseudo: sanitizePseudoOnly(cloudBridge.getPseudo()),
      createdAt: new Date().toISOString(),
      completedBy: '',
      completedAt: '',
    };

    await setDoc(doc(db, 'interpretation_tasks', taskId), payload);
    cap.interpreterTaskId = taskId;
    cap.interpreterStatus = 'pending';
    runtime.openChatTaskIds.add(taskId);
    void saveCaptureToIndexedDB(cap);
    showToast('Extrait anonymisé envoyé dans la file différée de l’interprète');
  } catch (err: unknown) {
    cap.interpreterStatus = undefined;
    const msg = err instanceof Error ? err.message : String(err);
    const hint = msg.toLowerCase().includes('permission')
      ? ' (Vérifiez que les règles Firestore à jour sont publiées dans Firebase Console)'
      : '';
    showToast(`Envoi à l’interprète impossible : ${msg}${hint}`);
  }
  renderBilingualInterrogatoire();
}

function updateInterpreterReturnBadges(tasks: InterpretationTask[]): void {
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const obsBadge = $('obs-bilingual-interp-badge');
  if (obsBadge) {
    obsBadge.textContent = `${completedCount} prêt${completedCount > 1 ? 's' : ''}`;
    obsBadge.classList.toggle('hidden', completedCount === 0);
  }
  const headerBadge = $('header-bilingual-interp-badge');
  if (headerBadge) {
    headerBadge.textContent = `${completedCount} prêt${completedCount > 1 ? 's' : ''}`;
    headerBadge.classList.toggle('hidden', completedCount === 0);
  }
}

export function bindBilingualInterpreterTasksSession(): void {
  if (unsubscribeInterpreterTasks) {
    unsubscribeInterpreterTasks();
    unsubscribeInterpreterTasks = null;
  }
  detachAllTaskMessageListeners();
  const db = cloudBridge.getDb();
  const uid = cloudBridge.getActiveUid();
  if (!db || cloudBridge.isOffline() || !uid || uid === 'local_user') {
    runtime.interpreterTasks = [];
    updateInterpreterReturnBadges([]);
    return;
  }

  let initialSnapshotDone = false;
  const qTasks = query(
    collection(db, 'interpretation_tasks'),
    where('createdBy', '==', uid),
    limit(25)
  );
  unsubscribeInterpreterTasks = onSnapshot(
    qTasks,
    (snap) => {
      const prevStatusById = new Map(runtime.interpreterTasks.map((t) => [t.id, t.status]));
      const tasks: InterpretationTask[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<InterpretationTask, 'id'>),
        }))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      if (initialSnapshotDone) {
        const newlyCompleted = tasks.some(
          (t) => t.status === 'completed' && prevStatusById.get(t.id) !== 'completed'
        );
        if (newlyCompleted) {
          showToast('🎧 Nouvelle traduction humaine reçue de l’interprète !');
        }
      }
      initialSnapshotDone = true;

      runtime.interpreterTasks = tasks;
      updateInterpreterReturnBadges(tasks);
      syncTaskMessageSubscriptions(tasks);
      // Sync local capture statuses & validated human interpretation back onto capture cards
      voiceBuffer.captures.forEach((cap) => {
        if (!cap.interpreterTaskId) return;
        const found = tasks.find((t) => t.id === cap.interpreterTaskId);
        if (found) {
          cap.interpreterStatus = found.status;
          if (found.status === 'completed') {
            const syncMarker = found.completedAt || 'completed';
            const shouldApplyHumanUpdate = cap.interpreterSyncedAt !== syncMarker;
            if (shouldApplyHumanUpdate || !cap.clinicalSummaryFr.trim()) {
              if (found.rawTranscript) {
                cap.rawTranscript = found.rawTranscript;
              }
              if (found.translation) {
                const fullFr = found.nuanceNotes?.trim()
                  ? `${found.translation.trim()} [Nuance interprète : ${found.nuanceNotes.trim()}]`
                  : found.translation.trim();
                cap.frenchTranslation = fullFr;
                cap.clinicalSummaryFr = fullFr;
              }
              cap.status = 'ready';
              cap.errorMsg = undefined;
              cap.humanReviewed = true;
              cap.interpreterSyncedAt = syncMarker;
              void saveCaptureToIndexedDB(cap);
            }
          }
        }
      });
      renderBilingualInterrogatoire();
    },
    () => {
      // Non-blocking if pending approval
    }
  );
}

async function importCompletedInterpreterTask(taskId: string): Promise<void> {
  const task = runtime.interpreterTasks.find((t) => t.id === taskId);
  if (!task) return;
  const textToImport = [
    task.translation?.trim(),
    task.nuanceNotes?.trim() ? `[Nuance interprète : ${task.nuanceNotes.trim()}]` : '',
  ]
    .filter(Boolean)
    .join(' ');
  if (!textToImport && !task.rawTranscript?.trim()) {
    showToast('Aucune traduction disponible pour ce ticket.');
    return;
  }
  appendToBrouillon(textToImport || task.rawTranscript);
  const matchingCap = voiceBuffer.captures.find((c) => c.interpreterTaskId === taskId);
  if (matchingCap) {
    matchingCap.humanReviewed = true;
  }
  const db = cloudBridge.getDb();
  if (db && !cloudBridge.isOffline() && task.audioDataUrl) {
    try {
      await updateDoc(doc(db, 'interpretation_tasks', task.id), {
        audioDataUrl: '',
      });
    } catch {
      // Non-blocking cleanup
    }
  }
  renderBilingualInterrogatoire();
  showToast('Traduction de l’interprète ajoutée au brouillon libre');
}

function ensureCaptureHumanReviewed(cap: EphemeralVoiceCapture): boolean {
  if (!computeCaptureHasUncertainty(cap) || cap.humanReviewed) {
    return true;
  }
  cap.showSegments = true;
  renderBilingualInterrogatoire();
  showToast(
    'Passage [ambigu] ou [inaudible] détecté : vérifiez les segments et cochez « Relecture humaine confirmée » avant insertion.'
  );
  return false;
}

function acceptVoiceCaptureToDraft(captureId: string): void {
  const cap = voiceBuffer.captures.find((c) => c.id === captureId);
  if (!cap) return;
  if (!ensureCaptureHumanReviewed(cap)) return;
  const textToAdd =
    cap.clinicalSummaryFr.trim() || cap.frenchTranslation.trim() || cap.rawTranscript.trim();
  if (!textToAdd) {
    showToast('Saisissez ou transcrivez du texte avant de noter');
    return;
  }

  const proto = getActiveProtocol();
  const q = cap.questionId
    ? proto?.questions.find((item) => item.id === cap.questionId)
    : null;
  if (proto && q) {
    const entry = getOrCreateQuestionEntry(q, proto.id);
    entry.statut = 'notee';
    entry.valeurFr = entry.valeurFr ? `${entry.valeurFr} ; ${textToAdd}` : textToAdd;
    entry.notesBrutes = cap.rawTranscript || textToAdd;
    entry.injecteeDansBrouillon = true;
    appendToBrouillon(`• [${q.axe_clinique}] ${textToAdd}`);
  } else {
    appendToBrouillon(textToAdd);
  }
  showToast('Traduction ajoutée au brouillon libre');
  renderBilingualInterrogatoire();
}

function removeSingleVoiceCapture(captureId: string): void {
  const idx = voiceBuffer.captures.findIndex((c) => c.id === captureId);
  if (idx < 0) return;
  try {
    URL.revokeObjectURL(voiceBuffer.captures[idx].url);
  } catch {
    // ignore
  }
  voiceBuffer.captures.splice(idx, 1);
  void deleteCaptureFromIndexedDB(captureId);
  renderBilingualInterrogatoire();
}

function extractJsonObjectFromText<T>(raw: string): T | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function runLocalTriageWithoutAI(sourceText: string): void {
  const clean = sourceText.trim();
  if (!clean) {
    showToast('Saisissez ou dictez d’abord du contenu à trier');
    return;
  }

  if (!runtime.data.hdm.texteCorrige.includes(clean)) {
    runtime.data.hdm.texteCorrige = runtime.data.hdm.texteCorrige.trim()
      ? `${runtime.data.hdm.texteCorrige.trim()}\n${clean}`
      : clean;
  }

  const clauses = clean
    .split(/[\n.;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);

  const rules: Array<{ cat: AntecedentCategorie; re: RegExp }> = [
    {
      cat: 'allergies_intolerances',
      re: /\b(allergi|intol[eé]r|urticaire|oed[eè]me de quincke)/i,
    },
    {
      cat: 'traitements_recents',
      re: /\b(fanafody|tisane|d[eé]coction|plante|traitement|m[eé]dicament|comprim[eé]|halop[eé]ridol|risp[eé]ridone|diaz[eé]pam|chlorpromazine|amoxicilline|parac[eé]tamol|insuline|autom[eé]dication)/i,
    },
    {
      cat: 'chirurgicaux_hospitalisations',
      re: /\b(op[eé]r[eé]|chirurgi|hospitalis|c[eé]sarienne|appendic|fracture)/i,
    },
    {
      cat: 'terrain_mode_de_vie',
      re: /\b(tabac|fume|cigarette|alcool|toaka|rongony|cannabis|drogue|toxique|br[eè]de)/i,
    },
    {
      cat: 'medicaux',
      re: /\b(hta|hypertension|diab[eè]t|asthme|[eé]pileps|convulsion|tuberculose|cardiopath|avc|paludisme|vih|dr[eé]panocyt|psychiatri|d[eé]pression|schizophr)/i,
    },
  ];

  let addedAtcd = 0;
  clauses.forEach((clause) => {
    const matched = rules.find((r) => r.re.test(clause));
    if (!matched) return;
    const exists = runtime.data.antecedents.some(
      (a) => a.libelleFr.toLowerCase() === clause.toLowerCase()
    );
    if (!exists) {
      runtime.data.antecedents.push({
        id: 'atcd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        categorie: matched.cat,
        libelleFr: clause,
        statut: 'a_verifier',
        source: 'hors_propos',
      });
      addedAtcd += 1;
    }
  });

  runtime.aiErrorMessage = '';
  runtime.data.updatedAt = new Date().toISOString();
  renderBilingualInterrogatoire();
  showToast(
    addedAtcd > 0
      ? `Tri local appliqué (${addedAtcd} antécédent(s) détecté(s) à confirmer)`
      : 'Contenu transféré vers Relecture HDM (mode local sans IA)'
  );
}

async function triageTextWithAI(sourceText: string): Promise<void> {
  const clean = sourceText.trim();
  if (!clean) {
    showToast('Saisissez ou dictez d’abord du contenu à trier');
    return;
  }
  runtime.aiBusy = true;
  runtime.aiErrorMessage = '';
  renderBilingualInterrogatoire();

  try {
    const proto = getActiveProtocol();
    const activeQ = getSelectedQuestion();
    let result: {
      hdmPertinent?: string;
      antecedentsSuggeres?: Array<{ categorie?: string; libelleFr?: string }>;
      notesSecondaires?: string[];
      bruitEcarteCount?: number;
    };

    const odGuidanceCtx = getActiveDiagnosticOrientationsContext(
      runtime.data.motifEntree || proto?.motif || '',
      clean,
      runtime.data.odActiveId
    );
    const providerInfo = getSelectedAIProviderInfo();
    if (isServerSideGeminiSelected()) {
      const idToken = await cloudBridge.getIdToken();
      if (!idToken) {
        throw new Error(
          "Votre compte n'a pas encore l'autorisation IA. Contactez l'administrateur ou utilisez le mode sans serveur (« Tri local »)."
        );
      }
      const response = await fetchWithTransientRetry('/api/gemini/od-triage', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          rawText: clean,
          activeMotif: runtime.data.motifEntree || proto?.motif || '',
          activeQuestionFr: activeQ?.texte_fr || '',
          diagnosticGuidance: odGuidanceCtx.summaryPrompt,
          model: getSelectedGeminiModel(),
        }),
      });
      result = await parseApiJsonResponse<{
        hdmPertinent?: string;
        antecedentsSuggeres?: Array<{ categorie?: string; libelleFr?: string }>;
        notesSecondaires?: string[];
        bruitEcarteCount?: number;
      }>(response, 'tri IA');
    } else if (providerInfo.externalApiKey) {
      const rawOut = await callSelectedAIProvider(
        `Tu es un assistant de tri clinique bilingue (malgache ↔ français) pour MedObs.
Réponds UNIQUEMENT par un objet JSON valide avec ces clés exactes sans rien inventer :
{"hdmPertinent":"...","antecedentsSuggeres":[{"categorie":"medicaux|chirurgicaux_hospitalisations|traitements_recents|allergies_intolerances|terrain_mode_de_vie","libelleFr":"..."}],"notesSecondaires":["..."],"bruitEcarteCount":0}`,
        `Motif / OD active : ${runtime.data.motifEntree || proto?.motif || 'Brouillon libre général'}\n${
          activeQ?.texte_fr ? `Question active : ${activeQ.texte_fr}\n` : ''
        }${odGuidanceCtx.summaryPrompt ? `${odGuidanceCtx.summaryPrompt}\n\n` : ''}Propos à trier :\n${clean}`
      );
      const parsed = extractJsonObjectFromText<typeof result>(rawOut);
      if (!parsed) {
        throw new Error('Réponse JSON invalide du fournisseur IA externe.');
      }
      result = parsed;
    } else {
      throw new Error(
        `Aucune clé ${providerInfo.provider.toUpperCase()} saisie dans Paramètres > Modèles IA. Utilisez « Tri local (Sans IA) » ou renseignez votre clé.`
      );
    }

    if (result.hdmPertinent && result.hdmPertinent.trim()) {
      const nextHdm = result.hdmPertinent.trim();
      if (!runtime.data.hdm.texteCorrige.includes(nextHdm)) {
        runtime.data.hdm.texteCorrige = runtime.data.hdm.texteCorrige.trim()
          ? `${runtime.data.hdm.texteCorrige.trim()}\n${nextHdm}`
          : nextHdm;
      }
    }

    const validCats = new Set<AntecedentCategorie>(ATCD_CATEGORIES.map((c) => c.id));
    (result.antecedentsSuggeres || []).forEach((item) => {
      const lib = normalizeText(item.libelleFr);
      if (!lib) return;
      const cat = validCats.has(item.categorie as AntecedentCategorie)
        ? (item.categorie as AntecedentCategorie)
        : 'medicaux';
      const exists = runtime.data.antecedents.some(
        (a) => a.libelleFr.toLowerCase() === lib.toLowerCase()
      );
      if (!exists) {
        runtime.data.antecedents.push({
          id: 'atcd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          categorie: cat,
          libelleFr: lib,
          statut: 'a_verifier',
          source: 'hors_propos',
        });
      }
    });

    (result.notesSecondaires || []).forEach((note) => {
      const t = normalizeText(note);
      if (!t) return;
      const exists = runtime.data.notesHorsCadre.some(
        (n) => n.texte.toLowerCase() === t.toLowerCase()
      );
      if (!exists) {
        const item: NoteHorsCadreItem = {
          id: 'note_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          texte: t,
          categorieTri: 'note_secondaire',
          valide: true,
        };
        runtime.data.notesHorsCadre.push(item);
      }
    });

    runtime.bruitEcarteCount += Number(result.bruitEcarteCount || 0);
    runtime.data.updatedAt = new Date().toISOString();
    showToast('Tri clinique terminé (antécédents proposés en « À confirmer »)');
  } catch (err: unknown) {
    runtime.aiErrorMessage =
      err instanceof Error
        ? `${err.message} — Votre brouillon libre et vos notes restent intégralement conservés.`
        : 'Tri IA indisponible : vos notes brutes sont préservées.';
  } finally {
    runtime.aiBusy = false;
    renderBilingualInterrogatoire();
  }
}

function buildLocalCorrectedDraft(): string {
  const parts: string[] = [];
  if (runtime.data.brouillonLibre.trim()) {
    parts.push(runtime.data.brouillonLibre.trim());
  } else {
    const noted = runtime.data.questionsPonctuelles
      .filter((q) => q.statut === 'notee' && (q.valeurFr || q.notesBrutes))
      .map((q) => `${q.axeClinique ? `${q.axeClinique} : ` : ''}${q.valeurFr || q.notesBrutes}`);
    if (noted.length) parts.push(noted.join('\n'));
  }
  return parts.join('\n').trim();
}

function applyInjectedFieldsToObservationForm(injected: {
  motifClean?: string;
  hdmClean?: string;
  atcdMed?: string;
  atcdPsy?: string;
  atcdTox?: string;
  notesSecondairesClean?: string;
}): void {
  const motifClean = normalizeText(injected.motifClean);
  const hdmClean = normalizeText(injected.hdmClean);
  const atcdMed = normalizeText(injected.atcdMed);
  const atcdPsy = normalizeText(injected.atcdPsy);
  const atcdTox = normalizeText(injected.atcdTox);
  const notesClean = normalizeText(injected.notesSecondairesClean);

  if (motifClean && !getValue('field-motif').trim()) {
    setValue('field-motif', motifClean);
  }
  if (hdmClean) {
    const prevHdm = getValue('field-hdm').trim();
    if (!prevHdm) {
      setValue('field-hdm', hdmClean);
    } else if (!prevHdm.includes(hdmClean)) {
      setValue('field-hdm', `${prevHdm}\n${hdmClean}`);
    }
    runtime.data.hdm.texteInjecte = hdmClean;
  }

  const appendUnique = (fieldId: string, addition: string) => {
    if (!addition) return;
    const prev = getValue(fieldId).trim();
    if (!prev) {
      setValue(fieldId, addition);
    } else if (!prev.includes(addition)) {
      setValue(fieldId, `${prev} ; ${addition}`);
    }
  };

  appendUnique('atcd-med-free', atcdMed);
  appendUnique('atcd-psy-free', atcdPsy);
  appendUnique('atcd-tox-free', atcdTox);
  if (notesClean) {
    const hdmEl = $input('field-hdm');
    if (hdmEl) {
      const cur = hdmEl.value.trim();
      if (!cur.includes(notesClean)) {
        hdmEl.value = cur
          ? `${cur}\n[Notes secondaires] ${notesClean}`
          : `[Notes secondaires] ${notesClean}`;
      }
    }
  }

  runtime.data.modeleObservationCible = {
    motif: motifClean || undefined,
    hdm: hdmClean || undefined,
    atcdMed: atcdMed || undefined,
    atcdPsy: atcdPsy || undefined,
    atcdTox: atcdTox || undefined,
    notesSecondaires: notesClean || undefined,
    injectedAt: new Date().toISOString(),
  };
  runtime.data.statut = 'validee';
  runtime.data.updatedAt = new Date().toISOString();

  // Met à jour l'observation médicale cible en mode partiel sans rien inventer
  const obsBuilt = buildObservationFromFormOrPatient();
  setValue('field-obs-medicale', obsBuilt);
}

async function structureAndInject(useAI: boolean): Promise<void> {
  const correctedHdm =
    runtime.data.hdm.texteCorrige.trim() || buildLocalCorrectedDraft();
  const validatedAtcds = runtime.data.antecedents.filter((a) => a.statut === 'valide');
  const validNotes = runtime.data.notesHorsCadre
    .filter((n) => n.categorieTri === 'note_secondaire' && n.valide)
    .map((n) => n.texte);
  const notedQs = runtime.data.questionsPonctuelles.filter((q) => q.statut === 'notee');

  if (
    !correctedHdm &&
    !validatedAtcds.length &&
    !validNotes.length &&
    !runtime.data.motifEntree.trim()
  ) {
    showToast('Ajoutez au moins une note ou laissez le mode normal enregistrer ce qui existe');
    return;
  }

  if (!useAI) {
    const atcdMedParts = validatedAtcds
      .filter((a) => a.categorie !== 'terrain_mode_de_vie')
      .map((a) => a.libelleFr);
    const atcdToxParts = validatedAtcds
      .filter((a) => a.categorie === 'terrain_mode_de_vie')
      .map((a) => a.libelleFr);

    applyInjectedFieldsToObservationForm({
      motifClean: runtime.data.motifEntree,
      hdmClean: correctedHdm,
      atcdMed: atcdMedParts.join(' ; '),
      atcdTox: atcdToxParts.join(' ; '),
      notesSecondairesClean: validNotes.join(' ; '),
    });
    renderBilingualInterrogatoire();
    showToast('Contenu injecté proprement dans l’observation (mode partiel hors-ligne)');
    return;
  }

  runtime.aiBusy = true;
  runtime.aiErrorMessage = '';
  renderBilingualInterrogatoire();

  try {
    let data: {
      motifClean?: string;
      hdmClean?: string;
      atcdMed?: string;
      atcdPsy?: string;
      atcdTox?: string;
      notesSecondairesClean?: string;
    };

    const odGuidanceCtx = getActiveDiagnosticOrientationsContext(
      runtime.data.motifEntree,
      correctedHdm,
      runtime.data.odActiveId
    );
    const providerInfo = getSelectedAIProviderInfo();
    if (isServerSideGeminiSelected()) {
      const idToken = await cloudBridge.getIdToken();
      if (!idToken) {
        throw new Error(
          "Votre compte n'a pas encore l'autorisation IA. Contactez l'administrateur ou utilisez « Injecter (Local) »."
        );
      }
      const injectPayload = {
        motifEntree: runtime.data.motifEntree,
        brouillonLibre: runtime.data.brouillonLibre,
        hdmCorrigee: correctedHdm,
        questionsNoted: notedQs,
        validatedAntecedents: validatedAtcds,
        notesSecondaires: validNotes,
        diagnosticGuidance: odGuidanceCtx.summaryPrompt,
        model: getSelectedGeminiModel(),
      };
      try {
        const response = await fetchWithTransientRetry(
          '/api/gemini/od-inject',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify(injectPayload),
          },
          undefined,
          2
        );
        data = await parseApiJsonResponse<typeof data>(response, 'injection IA');
      } catch (primaryInjectErr) {
        // Repli direct via /api/gemini/generate (même route fiable que la génération complète)
        const fallbackPromptSystem = `Tu es un assistant médical MedObs. Retourne UNIQUEMENT un objet JSON valide sans texte ni markdown :
{"motifClean":"","hdmClean":"","atcdMed":"","atcdPsy":"","atcdTox":"","notesSecondairesClean":""}
ZÉRO INVENTION : laisse "" si une rubrique n'a pas de donnée fournie (jamais "Champ vide" ni "-"). Rédige hdmClean en français chronologique et factuel.${
          odGuidanceCtx.summaryPrompt ? `\n\n${odGuidanceCtx.summaryPrompt}` : ''
        }`;
        const rawOut = await callSelectedAIProvider(
          fallbackPromptSystem,
          JSON.stringify({
            motifEntree: runtime.data.motifEntree,
            brouillonLibre: runtime.data.brouillonLibre,
            hdmCorrigee: correctedHdm,
            questionsNoted: notedQs,
            validatedAntecedents: validatedAtcds,
            notesSecondaires: validNotes,
          })
        );
        const parsed = extractJsonObjectFromText<typeof data>(rawOut);
        if (!parsed) {
          throw primaryInjectErr;
        }
        data = parsed;
      }
    } else if (providerInfo.externalApiKey) {
      const rawOut = await callSelectedAIProvider(
        `Tu es un assistant médical MedObs. Retourne UNIQUEMENT un JSON valide :
{"motifClean":"","hdmClean":"","atcdMed":"","atcdPsy":"","atcdTox":"","notesSecondairesClean":""}
ZÉRO INVENTION : laisse "" si une rubrique n'a pas de donnée fournie.${
          odGuidanceCtx.summaryPrompt ? `\n\n${odGuidanceCtx.summaryPrompt}` : ''
        }`,
        JSON.stringify({
          motifEntree: runtime.data.motifEntree,
          brouillonLibre: runtime.data.brouillonLibre,
          hdmCorrigee: correctedHdm,
          questionsNoted: notedQs,
          validatedAntecedents: validatedAtcds,
          notesSecondaires: validNotes,
        })
      );
      const parsed = extractJsonObjectFromText<typeof data>(rawOut);
      if (!parsed) {
        throw new Error('Réponse JSON invalide du fournisseur IA externe.');
      }
      data = parsed;
    } else {
      throw new Error(
        `Aucune clé ${providerInfo.provider.toUpperCase()} configurée dans Paramètres > Modèles IA. Utilisez « Injecter directement (Hors-ligne) ».`
      );
    }

    applyInjectedFieldsToObservationForm(data);
    showToast('Observation structurée et injectée proprement (sans données inventées)');
  } catch (err: unknown) {
    runtime.aiErrorMessage =
      err instanceof Error
        ? `${err.message} — Vos notes et brouillons restent intacts ; vous pouvez utiliser l’injection directe hors-ligne.`
        : 'Injection IA impossible ; utilisez l’injection directe hors-ligne.';
  } finally {
    runtime.aiBusy = false;
    renderBilingualInterrogatoire();
  }
}

export function initBilingualInterrogatoireModule(opts?: {
  onSaveRequested?: () => void;
  getDb?: () => Firestore | null;
  getActiveUid?: () => string;
  isOffline?: () => boolean;
  getStudentOrigin?: () => StudentOrigin;
  getAccountNature?: () => AccountNature;
  getPseudo?: () => string;
  canOpenInterpreterPortal?: () => boolean;
  isAdmin?: () => boolean;
  isAiEnabled?: () => boolean;
  getIdToken?: () => Promise<string>;
  getInterpreters?: () => FriendUser[];
  isInterpreterOnline?: (u: FriendUser) => boolean;
}): void {
  if (opts?.onSaveRequested) {
    runtime.onPatientSavedCallback = opts.onSaveRequested;
  }
  if (
    opts?.getDb ||
    opts?.getActiveUid ||
    opts?.isOffline ||
    opts?.getStudentOrigin ||
    opts?.getAccountNature ||
    opts?.getPseudo ||
    opts?.canOpenInterpreterPortal ||
    opts?.isAdmin ||
    opts?.isAiEnabled ||
    opts?.getIdToken ||
    opts?.getInterpreters ||
    opts?.isInterpreterOnline
  ) {
    cloudBridge = {
      getDb: opts.getDb || cloudBridge.getDb,
      getActiveUid: opts.getActiveUid || cloudBridge.getActiveUid,
      isOffline: opts.isOffline || cloudBridge.isOffline,
      getStudentOrigin: opts.getStudentOrigin || cloudBridge.getStudentOrigin,
      getAccountNature: opts.getAccountNature || cloudBridge.getAccountNature,
      getPseudo: opts.getPseudo || cloudBridge.getPseudo,
      canOpenInterpreterPortal: opts.canOpenInterpreterPortal || cloudBridge.canOpenInterpreterPortal,
      isAdmin: opts.isAdmin || cloudBridge.isAdmin,
      isAiEnabled: opts.isAiEnabled || cloudBridge.isAiEnabled,
      getIdToken: opts.getIdToken || cloudBridge.getIdToken,
      getInterpreters: opts.getInterpreters || cloudBridge.getInterpreters,
      isInterpreterOnline: opts.isInterpreterOnline || cloudBridge.isInterpreterOnline,
    };
  }
  if (!lifecycleBound) {
    lifecycleBound = true;
    const stopOnlyOnUnload = () => {
      // Stop microphone streams without destroying IndexedDB safety backup on accidental reload
      stopMediaStreamTracks();
      voiceBuffer.captures.forEach((cap) => {
        void saveCaptureToIndexedDB(cap);
      });
    };
    window.addEventListener('beforeunload', stopOnlyOnUnload);
    window.addEventListener('pagehide', stopOnlyOnUnload);

    const quickDraft = $input('obs-quick-bilingual-draft');
    if (quickDraft) {
      quickDraft.addEventListener('input', () => {
        runtime.data.brouillonLibre = quickDraft.value;
        runtime.data.hdm.brouillonTexte = quickDraft.value;
        runtime.data.hdm.texteCorrige = quickDraft.value;
        runtime.data.updatedAt = new Date().toISOString();
        const innerBrouillon = $input('bilingual-brouillon-libre');
        if (innerBrouillon && innerBrouillon.value !== quickDraft.value) {
          innerBrouillon.value = quickDraft.value;
        }
      });
    }
  }
  void restoreCapturesFromIndexedDB();
  syncQuickDraftField();
  renderBilingualInterrogatoire();
}

function shouldShowInterpreterTools(): boolean {
  if (cloudBridge.isAdmin()) return true;
  if (cloudBridge.canOpenInterpreterPortal()) return true;
  if (cloudBridge.getAccountNature() === 'les_deux') return true;
  if (cloudBridge.getStudentOrigin() === 'etranger') return true;
  if (runtime.interpreterTasks.length > 0) return true;
  return runtime.forceShowInterpreterTools;
}

function buildLiveInterpretersBarHtml(): string {
  const canOpenPortal = cloudBridge.canOpenInterpreterPortal();
  const isAdmin = cloudBridge.isAdmin();
  const origin = cloudBridge.getStudentOrigin();
  const showTools = shouldShowInterpreterTools();

  if (!showTools) {
    return `
      <div class="p-2.5 rounded-xl bg-teal-50/70 border border-teal-200 flex items-center justify-between gap-2 flex-wrap text-xs">
        <span class="text-teal-900">
          <i class="fa-solid fa-user-check mr-1 text-teal-600"></i>
          <strong>Profil Malagasy :</strong> l&apos;interprète humain est masqué par défaut (vous pouvez utiliser la dictée directe/IA sans interprète).
        </span>
        <button type="button" data-od-action="toggle-interpreter-tools" class="px-2.5 py-1 rounded-lg bg-white hover:bg-teal-100 text-teal-800 border border-teal-300 font-bold text-[11px] shrink-0">
          Afficher l&apos;aide interprète
        </button>
      </div>
    `;
  }

  const interpreters = cloudBridge.getInterpreters();
  const onlineList = interpreters.filter((u) => cloudBridge.isInterpreterOnline(u));
  const chipsHtml =
    interpreters.length === 0
      ? '<span class="text-[11px] text-amber-800">Aucun interprète approuvé listé (file différée disponible).</span>'
      : interpreters
          .map((it) => {
            const online = cloudBridge.isInterpreterOnline(it);
            const label = it.pseudo || it.matricule || it.displayName || 'Interprète';
            return `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-bold ${
              online
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-white border-slate-200 text-slate-600'
            }">
              <span class="w-2 h-2 rounded-full ${online ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}"></span>
              ${escapeHtml(label)} · ${online ? 'En ligne' : 'Hors-ligne'}
            </span>`;
          })
          .join('');

  return `
    <div class="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 space-y-1.5 text-xs">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="font-bold text-amber-950 flex items-center gap-1.5">
          <i class="fa-solid fa-headset text-amber-700"></i>
          Interprètes MG ↔ FR : ${onlineList.length} en ligne / ${interpreters.length} agréé${interpreters.length > 1 ? 's' : ''}
        </span>
        <div class="flex items-center gap-1.5 flex-wrap">
          ${
            canOpenPortal
              ? `<a href="/interprete.html" class="px-2.5 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold text-[11px]">
                  <i class="fa-solid fa-arrow-up-right-from-square mr-1"></i> Espace Interprète
                </a>`
              : ''
          }
          ${
            origin === 'malagasy' && !isAdmin && !canOpenPortal
              ? `<button type="button" data-od-action="toggle-interpreter-tools" class="px-2 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold text-[11px]">
                  Masquer l&apos;aide interprète
                </button>`
              : ''
          }
        </div>
      </div>
      <div class="flex flex-wrap gap-1.5">${chipsHtml}</div>
    </div>
  `;
}

export function refreshLiveInterpretersBanner(): void {
  const el = $('bilingual-interpreters-live-bar');
  if (!el) return;
  el.innerHTML = buildLiveInterpretersBarHtml();
  el.querySelectorAll<HTMLButtonElement>('[data-od-action="toggle-interpreter-tools"]').forEach((btn) => {
    btn.onclick = () => {
      runtime.forceShowInterpreterTools = !runtime.forceShowInterpreterTools;
      renderBilingualInterrogatoire();
    };
  });
}

export function renderBilingualInterrogatoire(): void {
  syncQuickDraftField();
  const container = $('bilingual-od-container');
  if (!container) return;

  const proto = getActiveProtocol();
  const activeQ = getSelectedQuestion();
  const activeQEntry =
    proto && activeQ
      ? runtime.data.questionsPonctuelles.find((x) => x.questionId === activeQ.id)
      : undefined;

  const unconfirmedCount = runtime.data.antecedents.filter(
    (a) => a.statut === 'a_verifier'
  ).length;
  const notedCount = runtime.data.questionsPonctuelles.filter(
    (q) => q.statut === 'notee'
  ).length;
  const captureCount = voiceBuffer.captures.length;

  const allProtocols = getAllAvailableOdProtocols();
  const protocolOptionsHtml = allProtocols
    .map(
      (p) =>
        `<option value="${escapeHtml(p.id)}" ${
          runtime.data.odActiveId === p.id ? 'selected' : ''
        }>${p.id.startsWith('lib_') ? '📚 ' : ''}${escapeHtml(p.motif)} (${p.questions.length} Q bilingues)</option>`
    )
    .join('');

  const recentrageHtml = runtime.showRecentrage
    ? `<div class="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
        <div class="flex items-center justify-between">
          <span class="font-bold text-amber-900 flex items-center gap-1.5">
            <i class="fa-solid fa-hands-holding-circle"></i> Phrases de recentrage poli (MG ↔ FR)
          </span>
          <button type="button" data-od-action="toggle-recentrage" class="text-amber-800 hover:underline font-bold">Fermer</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
          ${REFERENTIAL.recentrage_global
            .map(
              (r) => `<div class="p-2 rounded-lg bg-white border border-amber-100 space-y-1">
                <div class="text-[10px] font-bold uppercase text-amber-700">${escapeHtml(r.contexte)}</div>
                <div class="font-bold text-slate-900">🇲🇬 ${escapeHtml(r.mg)}</div>
                <div class="text-slate-600">🇫🇷 ${escapeHtml(r.fr)}</div>
              </div>`
            )
            .join('')}
        </div>
      </div>`
    : '';

  const aideMemoireHtml =
    proto && runtime.showAideMemoire
      ? `<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <div class="flex items-center justify-between">
            <span class="font-bold text-slate-700">Aide-mémoire clinique séparé — ${escapeHtml(proto.motif)}</span>
            <button type="button" data-od-action="toggle-aide" class="text-slate-500 hover:text-slate-800 font-bold">Masquer</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div class="p-2 bg-white rounded-lg border">
              <div class="font-bold text-rose-700 mb-1">Drapeaux rouges</div>
              <ul class="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700">
                ${proto.drapeaux_rouges.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
              </ul>
            </div>
            <div class="p-2 bg-white rounded-lg border">
              <div class="font-bold text-sky-700 mb-1">Examen &amp; Paraclinique</div>
              <ul class="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700">
                ${proto.aide_memoire.signes_physiques.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
                ${proto.aide_memoire.bilans_paracliniques.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
              </ul>
            </div>
            <div class="p-2 bg-white rounded-lg border">
              <div class="font-bold text-indigo-700 mb-1">Pistes étiologiques</div>
              <ul class="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700">
                ${proto.aide_memoire.diagnostics_etiologiques.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}
              </ul>
            </div>
          </div>
        </div>`
      : '';

  const activeQuestionCardHtml =
    proto && activeQ
      ? `<div class="p-3.5 rounded-2xl border ${
          activeQ.est_drapeau_rouge
            ? 'border-rose-300 bg-rose-50/40'
            : 'border-sky-200 bg-sky-50/50'
        } space-y-2.5 text-xs">
          <div class="flex items-start justify-between gap-2 flex-wrap">
            <div class="space-y-1 flex-1 min-w-[200px]">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="px-2 py-0.5 rounded-full bg-medical-600 text-white text-[10px] font-bold">
                  Question active #${activeQ.ordre}
                </span>
                <span class="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 text-[10px] font-semibold">
                  ${escapeHtml(activeQ.axe_clinique)}
                </span>
                ${
                  activeQ.est_drapeau_rouge
                    ? `<span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">Drapeau rouge</span>`
                    : ''
                }
                ${
                  activeQEntry?.nbReformulations
                    ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">${activeQEntry.nbReformulations} reformul.</span>`
                    : ''
                }
              </div>
              <div class="text-sm font-extrabold text-slate-900 leading-snug pt-0.5">
                🇲🇬 « ${escapeHtml(activeQ.texte_mg)} »
              </div>
              <div class="text-xs font-medium text-slate-600">
                🇫🇷 ${escapeHtml(activeQ.texte_fr)}
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
              <button
                type="button"
                data-od-action="reformulate"
                class="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] shadow-sm flex items-center gap-1 touch-btn"
              >
                <i class="fa-solid fa-rotate"></i> Incompréhension / Reformuler
              </button>
              <button
                type="button"
                data-od-action="skip-question"
                class="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-[11px] touch-btn"
              >
                Passer
              </button>
            </div>
          </div>

          ${
            runtime.showReformulatePanel
              ? `<div class="p-2.5 rounded-xl bg-white border border-amber-300 space-y-2">
                  <div class="font-bold text-amber-800 text-[11px] flex items-center gap-1.5">
                    <i class="fa-solid fa-language"></i> Reformulations simples hors-ligne (Teny gasy courant)
                  </div>
                  ${activeQ.reformulations_mg
                    .map(
                      (r) => `<div class="p-2 rounded-lg bg-amber-50/70 border border-amber-100">
                        <div class="font-bold text-slate-900">🇲🇬 ${escapeHtml(r.mg)}</div>
                        <div class="text-[11px] text-slate-600">🇫🇷 ${escapeHtml(r.fr)}</div>
                      </div>`
                    )
                    .join('')}
                  ${
                    activeQ.questions_decoupees.length
                      ? `<div class="space-y-1">
                          <div class="text-[10px] font-bold uppercase text-slate-500">Découpage en questions courtes :</div>
                          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            ${activeQ.questions_decoupees
                              .map(
                                (qd) => `<div class="p-1.5 rounded-lg bg-slate-50 border text-[11px]">
                                  <div class="font-bold text-slate-800">🇲🇬 ${escapeHtml(qd.mg)}</div>
                                  <div class="text-slate-600">🇫🇷 ${escapeHtml(qd.fr)}</div>
                                </div>`
                              )
                              .join('')}
                          </div>
                        </div>`
                      : ''
                  }
                  ${
                    activeQ.question_fermee
                      ? `<div class="p-2 rounded-lg bg-sky-50 border border-sky-200 space-y-1.5">
                          <div class="text-[10px] font-bold uppercase text-sky-800">Option fermée / guidée :</div>
                          <div class="font-bold text-slate-900">🇲🇬 ${escapeHtml(activeQ.question_fermee.mg)}</div>
                          <div class="text-[11px] text-slate-600">🇫🇷 ${escapeHtml(activeQ.question_fermee.fr)}</div>
                          <div class="flex flex-wrap gap-1 pt-0.5">
                            ${activeQ.question_fermee.choix
                              .map(
                                (c) => `<button type="button" data-od-quick="${escapeHtml(c)}" class="px-2 py-1 rounded-lg bg-white hover:bg-sky-100 border border-sky-200 text-sky-900 font-bold text-[11px]">+ ${escapeHtml(c)}</button>`
                              )
                              .join('')}
                          </div>
                        </div>`
                      : ''
                  }
                </div>`
              : ''
          }

          <div class="space-y-1.5">
            <div class="text-[10px] font-bold uppercase text-slate-500">Réponses rapides en 1 clic :</div>
            <div class="flex flex-wrap gap-1.5">
              ${activeQ.reponses_types
                .map(
                  (rep) => `<button type="button" data-od-quick="${escapeHtml(rep)}" class="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-800 font-semibold text-[11px] transition">
                    + ${escapeHtml(rep)}
                  </button>`
                )
                .join('')}
            </div>
            <div class="flex gap-1.5 pt-1">
              <input
                type="text"
                id="bilingual-q-keyword-input"
                value="${escapeHtml(runtime.questionKeywordDraft)}"
                placeholder="Mots-clés ou précision courte (ex: depuis hier soir, pas de frissons)..."
                class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
              />
              <button
                type="button"
                data-od-action="note-question"
                class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shrink-0 touch-btn"
              >
                Noter dans le brouillon
              </button>
            </div>
          </div>
        </div>`
      : '';

  const questionsListDrawerHtml =
    proto && runtime.showQuestionsDrawer
      ? `<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="font-bold text-slate-700">
              <i class="fa-solid fa-list-check text-medical-600 mr-1"></i> Questions ponctuelles OD — ${escapeHtml(proto.motif)}
            </span>
            <span class="text-[10px] text-slate-500">Cliquer sélectionne la question sans lancer le micro</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto pr-0.5">
            ${proto.questions
              .map((q) => {
                const isSelected = runtime.selectedQuestionId === q.id;
                const entry = runtime.data.questionsPonctuelles.find((x) => x.questionId === q.id);
                const statusBadge =
                  entry?.statut === 'notee'
                    ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">Notée</span>'
                    : entry?.statut === 'passee'
                    ? '<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px] font-bold">Passée</span>'
                    : '';
                return `<button
                  type="button"
                  data-od-select-q="${escapeHtml(q.id)}"
                  class="text-left p-2 rounded-xl border transition space-y-0.5 ${
                    isSelected
                      ? 'bg-sky-50 border-medical-500 ring-2 ring-medical-500/20'
                      : 'bg-white border-slate-200 hover:bg-slate-100/70'
                  }"
                >
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-bold text-[11px] text-medical-700">#${q.ordre} ${escapeHtml(q.axe_clinique)}</span>
                    <span class="flex items-center gap-1">
                      ${q.est_drapeau_rouge ? '<span class="w-2 h-2 rounded-full bg-rose-500" title="Drapeau rouge"></span>' : ''}
                      ${statusBadge}
                    </span>
                  </div>
                  <div class="text-[11px] font-semibold text-slate-900 line-clamp-2">🇲🇬 ${escapeHtml(q.texte_mg)}</div>
                  <div class="text-[10px] text-slate-500 line-clamp-1">🇫🇷 ${escapeHtml(q.texte_fr)}</div>
                </button>`;
              })
              .join('')}
          </div>
        </div>`
      : '';

  const atcdSectionHtml = `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="font-bold text-slate-800 flex items-center gap-1.5">
          <i class="fa-solid fa-clipboard-check text-indigo-600"></i> Antécédents structurés (uniquement ce qui est détecté ou saisi)
        </span>
        ${
          unconfirmedCount > 0
            ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">${unconfirmedCount} À confirmer</span>`
            : `<span class="text-[10px] text-slate-500">Aucun champ obligatoire</span>`
        }
      </div>

      ${
        runtime.data.antecedents.length > 0
          ? `<div class="space-y-1.5">
              ${runtime.data.antecedents
                .map((atcd) => {
                  const catLabel =
                    ATCD_CATEGORIES.find((c) => c.id === atcd.categorie)?.label || atcd.categorie;
                  const isPending = atcd.statut === 'a_verifier';
                  return `<div class="flex items-center justify-between gap-2 p-2 rounded-lg border ${
                    isPending
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-white border-emerald-200'
                  }">
                    <div class="min-w-0 flex-1 space-y-0.5">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-[10px] font-bold uppercase text-slate-500">${escapeHtml(catLabel)}</span>
                        ${
                          isPending
                            ? `<span class="px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-900 font-bold text-[10px]">Détecté — À confirmer</span>`
                            : `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">Confirmé</span>`
                        }
                      </div>
                      <div class="font-semibold text-slate-900">${escapeHtml(atcd.libelleFr)}</div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                      ${
                        isPending
                          ? `<button type="button" data-atcd-keep="${escapeHtml(atcd.id)}" class="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]">Garder</button>`
                          : ''
                      }
                      <button type="button" data-atcd-drop="${escapeHtml(atcd.id)}" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px]">Écarter</button>
                    </div>
                  </div>`;
                })
                .join('')}
            </div>`
          : `<div class="text-[11px] text-slate-400 italic">Aucun antécédent pertinent détecté pour le moment (les rubriques vides restent non bloquantes).</div>`
      }

      <div class="flex flex-wrap gap-1.5 pt-1">
        <select id="bilingual-atcd-cat" class="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold">
          ${ATCD_CATEGORIES.map(
            (c) =>
              `<option value="${escapeHtml(c.id)}" ${
                runtime.manualAtcdDraftCat === c.id ? 'selected' : ''
              }>${escapeHtml(c.label)}</option>`
          ).join('')}
        </select>
        <input
          type="text"
          id="bilingual-atcd-input"
          value="${escapeHtml(runtime.manualAtcdDraftText)}"
          placeholder="Ajouter un antécédent ou fanafody (optionnel)..."
          class="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
        />
        <button type="button" data-od-action="add-manual-atcd" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-[11px]">
          + Ajouter
        </button>
      </div>
    </div>
  `;

  const notesSecondairesHtml =
    runtime.data.notesHorsCadre.length > 0 || runtime.bruitEcarteCount > 0
      ? `<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
          <div class="flex items-center justify-between flex-wrap gap-1">
            <span class="font-bold text-slate-700">Notes secondaires (hors question courante)</span>
            ${
              runtime.bruitEcarteCount > 0
                ? `<span class="text-[10px] text-slate-400">${runtime.bruitEcarteCount} digression(s) sans valeur clinique filtrée(s)</span>`
                : ''
            }
          </div>
          ${runtime.data.notesHorsCadre
            .map(
              (n) => `<div class="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-slate-200">
                <span class="text-slate-700 flex-1">${escapeHtml(n.texte)}</span>
                <button type="button" data-note-drop="${escapeHtml(n.id)}" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-[10px] font-bold">Retirer</button>
              </div>`
            )
            .join('')}
        </div>`
      : '';

  const textTabHtml = `
    <div class="space-y-3">
      <!-- Motif optionnel & changement d'OD -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
        <div>
          <label class="font-semibold text-slate-600 block mb-1">Motif d'entrée rapide (optionnel)</label>
          <div class="flex gap-1.5">
            <input
              type="text"
              id="bilingual-motif-input"
              value="${escapeHtml(runtime.data.motifEntree)}"
              placeholder="ex: Fièvre / mafana, marary kibo, insomnie..."
              class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
            />
            <button type="button" data-od-action="match-motif" class="px-2.5 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold shrink-0" title="Associer une fiche OD selon les mots-clés FR/MG">
              OD auto
            </button>
          </div>
        </div>
        <div>
          <label class="font-semibold text-slate-600 block mb-1">Fiche OD bilingue active (modifiable à tout moment)</label>
          <select id="bilingual-od-select" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold">
            <option value="">-- Aucune fiche OD (brouillon libre seul) --</option>
            ${protocolOptionsHtml}
          </select>
        </div>
      </div>

      ${
        runtime.data.historiqueOdIds.length > 0
          ? `<div class="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
              <span>OD précédentes consultées :</span>
              ${runtime.data.historiqueOdIds
                .map((hid) => {
                  const hp = getAllAvailableOdProtocols().find((p) => p.id === hid);
                  return `<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">${escapeHtml(hp?.motif || hid)}</span>`;
                })
                .join('')}
            </div>`
          : ''
      }

      <!-- Barre d'outils rapides -->
      <div class="flex flex-wrap items-center gap-1.5 text-xs">
        <button type="button" data-od-action="toggle-questions" class="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center gap-1.5 touch-btn">
          <i class="fa-solid fa-comments"></i> ${runtime.showQuestionsDrawer ? 'Masquer questions OD' : 'Poser une question OD'}
        </button>
        <button type="button" data-od-action="toggle-recentrage" class="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold flex items-center gap-1.5 touch-btn">
          <i class="fa-solid fa-hand-holding-heart"></i> Recentrage poli (MG ↔ FR)
        </button>
        ${
          proto
            ? `<button type="button" data-od-action="toggle-aide" class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center gap-1.5 touch-btn">
                <i class="fa-solid fa-book-medical"></i> Aide-mémoire OD
              </button>`
            : ''
        }
      </div>

      ${recentrageHtml}
      ${aideMemoireHtml}

      <!-- Brouillon libre central -->
      <div class="p-3 rounded-xl bg-white border border-sky-200 space-y-2 text-xs">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <label for="bilingual-brouillon-libre" class="font-bold text-slate-800 flex items-center gap-1.5">
            <i class="fa-solid fa-pen-to-square text-medical-600"></i> Brouillon libre de l'entretien (prioritaire, zéro champ obligatoire)
          </label>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              data-od-action="triage-brouillon"
              ${runtime.aiBusy ? 'disabled' : ''}
              class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] disabled:opacity-60 flex items-center gap-1 touch-btn"
            >
              <i class="fa-solid fa-wand-magic-sparkles"></i> ${runtime.aiBusy ? 'Tri en cours...' : 'Trier & détecter ATCD (IA)'}
            </button>
            <button
              type="button"
              data-od-action="triage-local-brouillon"
              class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 touch-btn"
              title="Trie localement vers Relecture HDM et détecte les mots-clés ATCD sans aucun appel serveur"
            >
              <i class="fa-solid fa-bolt"></i> Tri local (Sans IA)
            </button>
          </div>
        </div>
        <textarea
          id="bilingual-brouillon-libre"
          rows="4"
          placeholder="Écrivez librement les propos du patient (FR ou MG), remarques, chronologie, remèdes fanafody... Aucun champ n'est obligatoire."
          class="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs leading-relaxed outline-none focus:ring-2 focus:ring-medical-500/20"
        >${escapeHtml(runtime.data.brouillonLibre)}</textarea>
      </div>

      ${activeQuestionCardHtml}
      ${questionsListDrawerHtml}
      ${atcdSectionHtml}
      ${notesSecondairesHtml}

      <!-- Relecture, Correction & Structurer & Injecter -->
      <div class="p-3 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-2 text-xs">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="font-bold text-indigo-900 flex items-center gap-1.5">
            <i class="fa-solid fa-file-medical"></i> Relecture, Correction &amp; Injection propre dans l'observation
          </span>
          <button type="button" data-od-action="sync-review" class="text-[11px] font-bold text-indigo-700 hover:underline">
            Importer brouillon &amp; réponses notées
          </button>
        </div>
        <textarea
          id="bilingual-hdm-corrige"
          rows="3"
          placeholder="Relisez et corrigez ici le récit final avant injection dans l'observation (mode partiel : seules les données présentes seront injectées)..."
          class="w-full p-2.5 rounded-xl border border-indigo-200 bg-white text-xs leading-relaxed"
        >${escapeHtml(runtime.data.hdm.texteCorrige)}</textarea>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            data-od-action="inject-ai"
            ${runtime.aiBusy ? 'disabled' : ''}
            class="flex-1 min-w-[180px] py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm disabled:opacity-60 touch-btn flex items-center justify-center gap-1.5"
          >
            <i class="fa-solid fa-robot"></i> ${runtime.aiBusy ? 'Injection...' : 'Structurer & Injecter (IA)'}
          </button>
          <button
            type="button"
            data-od-action="inject-local"
            class="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm touch-btn flex items-center justify-center gap-1.5"
          >
            <i class="fa-solid fa-file-import"></i> Injecter directement (Hors-ligne)
          </button>
        </div>
      </div>
    </div>
  `;

  const liveStatusBadgeMap: Record<LiveTransportStatus, { text: string; cls: string }> = {
    stopped: { text: 'Micro coupé', cls: 'bg-slate-200 text-slate-700' },
    connecting: { text: 'Connexion en cours...', cls: 'bg-amber-100 text-amber-800 animate-pulse' },
    live_ws: { text: 'En direct (Streaming WebSocket)', cls: 'bg-emerald-100 text-emerald-800' },
    http_vad: { text: 'Temps réel continu (VAD HTTPS)', cls: 'bg-sky-100 text-sky-800' },
    reconnecting: { text: 'Reconnexion...', cls: 'bg-amber-100 text-amber-900 animate-pulse' },
    offline: { text: 'Hors ligne', cls: 'bg-rose-100 text-rose-800' },
  };
  const liveBadgeInfo = liveStatusBadgeMap[voiceBuffer.liveStatus] || liveStatusBadgeMap.stopped;
  const liveIsRunning = Boolean(voiceBuffer.liveSession);
  const vumeterActive = voiceBuffer.isRecording || liveIsRunning;
  const liveSrcPreview = [
    formatLiveLinesText(voiceBuffer.liveSourceLines),
    voiceBuffer.liveInterimInput ? `... ${voiceBuffer.liveInterimInput}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const liveTgtPreview = formatLiveLinesText(voiceBuffer.liveTranslatedLines);

  const voiceTabHtml = `
    <div class="space-y-3 text-xs">
      <!-- Sélecteur de mode : Classique (fichier) vs Interprète en direct (temps réel) -->
      <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
        <button
          type="button"
          data-voice-mode="classic"
          class="py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1.5 ${
            runtime.voiceMode === 'classic'
              ? 'bg-white text-medical-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }"
        >
          <i class="fa-solid fa-file-audio"></i> Enregistrement classique (fichier)
        </button>
        <button
          type="button"
          data-voice-mode="live"
          class="py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1.5 ${
            runtime.voiceMode === 'live'
              ? 'bg-white text-indigo-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }"
        >
          <i class="fa-solid fa-tower-broadcast"></i> Interprète en direct (temps réel)
        </button>
      </div>

      <!-- Paramètres langues source / cible & contrôle micro -->
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full ${
              voiceBuffer.isRecording || liveIsRunning
                ? 'bg-rose-500 animate-pulse'
                : voiceBuffer.micEnabled
                ? 'bg-emerald-500'
                : 'bg-slate-400'
            }"></span>
            <span class="font-bold text-slate-800">
              ${
                liveIsRunning
                  ? 'Interprète temps réel actif (VAD + normalisation)'
                  : voiceBuffer.isRecording
                  ? 'Enregistrement optimisé en cours...'
                  : voiceBuffer.micEnabled
                  ? 'Micro actif (prêt sur clic explicite)'
                  : 'Micro coupé (aucune écoute passive)'
              }
            </span>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              data-od-action="toggle-mic"
              class="px-3 py-1.5 rounded-xl font-bold text-xs touch-btn ${
                voiceBuffer.micEnabled
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-slate-800 text-white'
              }"
            >
              ${voiceBuffer.micEnabled ? 'Micro actif — Couper' : 'Activer le micro'}
            </button>
            ${
              hasPendingVoiceData()
                ? `<button
                    type="button"
                    data-od-action="purge-voice-now"
                    class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs touch-btn"
                  >
                    Effacer saisies vocales (${captureCount || voiceBuffer.liveTranslatedLines.length})
                  </button>`
                : ''
            }
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label for="bilingual-voice-lang" class="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Langue source parlée</label>
            <select
              id="bilingual-voice-lang"
              class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-800 font-bold text-[11px] outline-none focus:ring-2 focus:ring-medical-500"
            >
              <option value="auto" ${runtime.voiceLanguageMode === 'auto' ? 'selected' : ''}>Auto (Malgache &amp; Français)</option>
              <option value="mg" ${runtime.voiceLanguageMode === 'mg' ? 'selected' : ''}>Malgache (Teny Gasy)</option>
              <option value="fr" ${runtime.voiceLanguageMode === 'fr' ? 'selected' : ''}>Français</option>
              <option value="en" ${runtime.voiceLanguageMode === 'en' ? 'selected' : ''}>Anglais</option>
            </select>
          </div>
          <div>
            <label for="bilingual-voice-target-lang" class="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Langue cible (traduction)</label>
            <select
              id="bilingual-voice-target-lang"
              class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-800 font-bold text-[11px] outline-none focus:ring-2 focus:ring-medical-500"
            >
              <option value="fr" ${runtime.voiceTargetLanguage === 'fr' ? 'selected' : ''}>Français médical</option>
              <option value="mg" ${runtime.voiceTargetLanguage === 'mg' ? 'selected' : ''}>Malgache (Teny Gasy)</option>
              <option value="en" ${runtime.voiceTargetLanguage === 'en' ? 'selected' : ''}>Anglais médical</option>
            </select>
          </div>
        </div>

        <!-- Vumètre temps réel + état VAD -->
        <div class="pt-1 space-y-1">
          <div class="flex items-center justify-between text-[10px]">
            <span class="font-bold text-slate-600 flex items-center gap-1.5">
              <i class="fa-solid fa-signal text-medical-600"></i> Niveau micro (Vumètre)
            </span>
            <div class="flex items-center gap-1.5">
              <span id="bilingual-vad-badge" class="px-2 py-0.5 rounded-full text-[10px] font-bold ${
                voiceBuffer.liveVadActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
              }">${voiceBuffer.liveVadActive ? 'VAD : Voix active' : 'VAD : En veille'}</span>
              <span id="bilingual-vumeter-label" class="text-slate-500 font-mono">
                ${vumeterActive ? `${voiceBuffer.liveDb} dBFS` : 'Inactif'}
              </span>
            </div>
          </div>
          <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              id="bilingual-vumeter-bar"
              class="h-full rounded-full transition-all duration-75 ${
                voiceBuffer.liveVadActive ? 'bg-emerald-500' : 'bg-sky-500'
              }"
              style="width: ${vumeterActive ? Math.max(4, Math.round(voiceBuffer.liveLevel01 * 100)) : 4}%"
            ></div>
          </div>
        </div>
      </div>

      ${
        activeQ
          ? `<div class="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
              <div class="text-[10px] font-bold uppercase text-sky-700">Question sélectionnée pour réponse vocale :</div>
              <div class="font-bold text-slate-900">🇲🇬 ${escapeHtml(activeQ.texte_mg)}</div>
              <div class="text-slate-600">🇫🇷 ${escapeHtml(activeQ.texte_fr)}</div>
            </div>`
          : `<div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
              Aucune question OD ciblée sélectionnée (utilisez la <strong>Dictée libre</strong> ou sélectionnez une question dans l'onglet Saisie texte).
            </div>`
      }

      ${
        runtime.voiceMode === 'live'
          ? `<div class="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2 flex-wrap">
                  <span id="bilingual-live-status-badge" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${liveBadgeInfo.cls}">
                    ${escapeHtml(liveBadgeInfo.text)}
                  </span>
                  <span id="bilingual-live-status-detail" class="text-[11px] text-slate-600">
                    ${escapeHtml(voiceBuffer.liveStatusDetail)}
                  </span>
                </div>
                <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input type="checkbox" id="bilingual-voice-tts-toggle" ${runtime.liveVoiceOutput ? 'checked' : ''} class="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500" />
                  <span>Restitution vocale (TTS)</span>
                </label>
              </div>

              <div class="flex flex-wrap gap-2">
                ${
                  liveIsRunning
                    ? `<button type="button" data-od-action="stop-live" class="flex-1 min-w-[180px] py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow touch-btn flex items-center justify-center gap-2">
                        <i class="fa-solid fa-stop"></i> Arrêter l&apos;interprète en direct
                      </button>`
                    : `<button type="button" data-od-action="start-live" class="flex-1 min-w-[180px] py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow touch-btn flex items-center justify-center gap-2">
                        <i class="fa-solid fa-tower-broadcast"></i> Démarrer la traduction en direct
                      </button>`
                }
                <button type="button" data-voice-mode="classic" class="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-[11px] touch-btn">
                  Basculer en mode fichier
                </button>
              </div>

              ${
                voiceBuffer.liveLastError
                  ? `<div class="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px]">
                      ${escapeHtml(voiceBuffer.liveLastError)}
                    </div>`
                  : ''
              }

              <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div class="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1">
                  <div class="text-[10px] font-bold uppercase text-slate-500">Transcription en direct (Source)</div>
                  <div id="bilingual-live-source-text" class="text-xs text-slate-800 min-h-[68px] max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">${escapeHtml(
                    liveSrcPreview || 'En attente de parole (détection vocale VAD active)...'
                  )}</div>
                </div>
                <div class="p-2.5 rounded-xl bg-white border border-indigo-200 space-y-1">
                  <div class="text-[10px] font-bold uppercase text-indigo-700">Traduction progressive (${escapeHtml(
                    runtime.voiceTargetLanguage.toUpperCase()
                  )})</div>
                  <div id="bilingual-live-target-text" class="text-xs font-medium text-slate-900 min-h-[68px] max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">${escapeHtml(
                    liveTgtPreview || 'La traduction progressive apparaîtra ici au fil de la parole...'
                  )}</div>
                </div>
              </div>

              <div class="flex flex-wrap gap-1.5">
                <button type="button" data-od-action="live-to-draft" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]">
                  <i class="fa-solid fa-plus mr-1"></i> Noter dans le brouillon
                </button>
                <button type="button" data-od-action="live-triage" class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px]">
                  <i class="fa-solid fa-wand-magic-sparkles mr-1"></i> Trier avec IA (HDM / ATCD)
                </button>
                <button type="button" data-od-action="live-clear" class="px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px]">
                  Effacer le direct
                </button>
              </div>
            </div>`
          : voiceBuffer.isRecording
          ? `<div class="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 space-y-3 text-center">
              <div class="text-sm font-extrabold text-rose-800 flex items-center justify-center gap-2">
                <span class="w-3 h-3 rounded-full bg-rose-600 animate-ping"></span>
                Capture audio courte (max ${MAX_RECORDING_SECONDS} s) —
                <span id="bilingual-rec-timer">${String(voiceBuffer.secondsElapsed).padStart(2, '0')}s / ${MAX_RECORDING_SECONDS}s</span>
              </div>
              <div class="flex items-center justify-center gap-2">
                <button type="button" data-od-action="stop-record" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold touch-btn flex items-center gap-1.5">
                  <i class="fa-solid fa-stop"></i> Arrêter &amp; Transcrire
                </button>
                <button type="button" data-od-action="cancel-record" class="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold touch-btn">
                  Annuler
                </button>
              </div>
            </div>`
          : voiceBuffer.directDictationActive
          ? `<div class="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-300 space-y-2.5 text-center">
              <div class="text-sm font-extrabold text-emerald-900 flex items-center justify-center gap-2">
                <span class="w-3 h-3 rounded-full bg-emerald-600 animate-ping"></span>
                Dictée navigateur directe en cours (sans serveur IA)
              </div>
              <div id="bilingual-direct-live-preview" class="p-2.5 rounded-xl bg-white border border-emerald-200 text-slate-700 text-xs min-h-[44px] text-left">
                ${escapeHtml(voiceBuffer.liveBrowserTranscript || 'Parlez maintenant (dictée locale navigateur)...')}
              </div>
              <button type="button" data-od-action="toggle-browser-dictation" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold touch-btn inline-flex items-center gap-1.5">
                <i class="fa-solid fa-check"></i> Terminer &amp; Ajouter au brouillon
              </button>
            </div>`
          : `<div class="space-y-2">
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <button
                  type="button"
                  data-od-action="record-question"
                  ${!activeQ ? 'disabled title="Sélectionnez d’abord une question OD dans Saisie texte"' : ''}
                  class="py-3 px-3 rounded-xl font-bold flex items-center justify-center gap-2 shadow touch-btn ${
                    activeQ
                      ? 'bg-medical-600 hover:bg-medical-700 text-white'
                      : 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none border border-slate-300'
                  }"
                >
                  <i class="fa-solid fa-microphone"></i> Réponse question (20 s)
                </button>
                <button
                  type="button"
                  data-od-action="record-libre"
                  class="py-3 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center justify-center gap-2 shadow touch-btn"
                >
                  <i class="fa-solid fa-microphone-lines"></i> Dictée IA (20 s)
                </button>
                <button
                  type="button"
                  data-od-action="import-audio-file"
                  class="py-3 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center justify-center gap-2 shadow touch-btn"
                  title="Importer un fichier audio existant : pré-traité en WAV 16 kHz normalisé puis transcrit/traduit"
                >
                  <i class="fa-solid fa-file-arrow-up"></i> Importer fichier audio
                </button>
                <button
                  type="button"
                  data-od-action="toggle-browser-dictation"
                  class="py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2 shadow touch-btn"
                  title="Reconnaissance vocale directe du navigateur (fonctionne même sans serveur Gemini)"
                >
                  <i class="fa-solid fa-ear-listen"></i> Dictée directe (Sans serveur)
                </button>
              </div>
              <input type="file" id="bilingual-audio-file-input" accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm,.flac" class="hidden" />
              <div class="text-[10px] text-slate-500">
                Pré-traitement automatique actif : mono 16 kHz 16 bits, filtre passe-haut 90 Hz, compression douce et normalisation sans écrêtage (-1 dBFS).
              </div>
            </div>`
      }

      ${
        voiceBuffer.lastError
          ? `<div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-medium">
              ${escapeHtml(voiceBuffer.lastError)}
            </div>`
          : ''
      }

      <div class="space-y-2">
        <div class="font-bold text-slate-700 flex items-center justify-between flex-wrap gap-1">
          <span>Captures vocales sécurisées localement (${captureCount})</span>
          <span class="text-[10px] text-slate-500">Sauvegarde navigateur IndexedDB · Envoi manuel anonymisé uniquement</span>
        </div>

        ${
          captureCount === 0
            ? `<div class="p-4 rounded-xl border border-dashed border-slate-300 text-center text-slate-400">
                Aucune capture vocale en mémoire. Cliquez sur un bouton d'enregistrement ou importez un audio.
              </div>`
            : voiceBuffer.captures
                .map((cap) => {
                  const capUncertain = computeCaptureHasUncertainty(cap);
                  const segs = cap.segments || [];
                  return `<div class="p-3 rounded-xl bg-white border ${
                    capUncertain && !cap.humanReviewed ? 'border-amber-400 ring-1 ring-amber-300' : 'border-slate-200'
                  } space-y-2">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      <span class="font-bold text-slate-800">
                        ${cap.importedFileName ? `Fichier ${escapeHtml(cap.importedFileName)}` : `Audio ${escapeHtml(cap.createdAtLabel)}`} · ${cap.durationSec}s
                        ${
                          cap.status === 'transcribing'
                            ? `<span class="ml-1.5 text-sky-600">${escapeHtml(cap.retryInfo || 'Transcription & traduction...')}</span>`
                            : cap.status === 'error'
                            ? '<span class="ml-1.5 text-rose-600">Erreur réseau/IA</span>'
                            : '<span class="ml-1.5 text-emerald-600">Prêt à relire</span>'
                        }
                        ${
                          cap.preprocessed
                            ? `<span class="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">16 kHz optimisé</span>`
                            : ''
                        }
                        ${
                          cap.detectedLanguage && cap.status === 'ready'
                            ? `<span class="ml-1.5 px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">${
                                cap.detectedLanguage.toLowerCase().includes('mg') && cap.detectedLanguage.toLowerCase().includes('fr')
                                  ? '🇲🇬/🇫🇷 MG + FR'
                                  : cap.detectedLanguage.toLowerCase().includes('mg')
                                  ? '🇲🇬 Malgache'
                                  : cap.detectedLanguage.toLowerCase().includes('fr')
                                  ? '🇫🇷 Français'
                                  : escapeHtml(cap.detectedLanguage)
                              }</span>`
                            : ''
                        }
                        ${
                          capUncertain
                            ? `<span class="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold"><i class="fa-solid fa-triangle-exclamation mr-0.5"></i> Ambiguïté / [inaudible]</span>`
                            : ''
                        }
                        ${
                          cap.usedBrowserFallback
                            ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px]">Dictée navigateur récupérée</span>'
                            : ''
                        }
                        ${
                          cap.interpreterStatus === 'pending'
                            ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Interprète : en attente</span>'
                            : cap.interpreterStatus === 'in_progress'
                            ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px]">Interprète : en cours</span>'
                            : cap.interpreterStatus === 'completed'
                            ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px]">Interprète : terminé</span>'
                            : ''
                        }
                      </span>
                      <audio controls src="${escapeHtml(cap.url)}" class="h-7 max-w-[200px]"></audio>
                    </div>
                    ${
                      cap.errorMsg
                        ? `<div class="p-2 rounded-lg bg-rose-50 text-rose-800 text-[11px] flex items-center justify-between gap-2 flex-wrap">
                            <span>${escapeHtml(cap.errorMsg)} — Audio sauvegardé localement ; éditez ci-dessous, réessayez ou confiez à un interprète.</span>
                            <button type="button" data-cap-retry="${escapeHtml(cap.id)}" class="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold text-[11px] shrink-0">
                              <i class="fa-solid fa-rotate-right mr-1"></i> Réessayer IA
                            </button>
                          </div>`
                        : ''
                    }
                    ${
                      capUncertain
                        ? `<div class="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-[11px] space-y-1.5">
                            <div class="font-bold flex items-center gap-1.5">
                              <i class="fa-solid fa-shield-halved text-amber-700"></i>
                              Relecture humaine obligatoire détectée (marqueurs [ambigu] / [inaudible] / [terme original])
                            </div>
                            ${
                              cap.ambiguities && cap.ambiguities.length > 0
                                ? `<ul class="list-disc pl-4 space-y-0.5 text-[10px] text-amber-900">
                                    ${cap.ambiguities.map((amb) => `<li>${escapeHtml(amb)}</li>`).join('')}
                                  </ul>`
                                : ''
                            }
                            <label class="inline-flex items-center gap-2 font-bold text-[11px] cursor-pointer pt-0.5">
                              <input type="checkbox" data-cap-reviewed="${escapeHtml(cap.id)}" ${cap.humanReviewed ? 'checked' : ''} class="rounded border-amber-500 text-amber-600 focus:ring-amber-500" />
                              <span>Relecture humaine confirmée (audio / segments vérifiés avant insertion)</span>
                            </label>
                          </div>`
                        : ''
                    }
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <div>
                        <label class="text-[10px] font-bold uppercase text-slate-500">Transcription brute (MG/FR)</label>
                        <textarea data-cap-raw="${escapeHtml(cap.id)}" rows="2" class="w-full p-2 border rounded-lg bg-slate-50 text-xs">${escapeHtml(cap.rawTranscript)}</textarea>
                      </div>
                      <div>
                        <label class="text-[10px] font-bold uppercase text-slate-500">Traduction / Synthèse FR éditable</label>
                        <textarea data-cap-fr="${escapeHtml(cap.id)}" rows="2" class="w-full p-2 border rounded-lg bg-white text-xs">${escapeHtml(cap.clinicalSummaryFr || cap.frenchTranslation)}</textarea>
                      </div>
                    </div>
                    ${
                      segs.length > 0
                        ? `<div class="space-y-1.5">
                            <button
                              type="button"
                              data-cap-toggle-segments="${escapeHtml(cap.id)}"
                              class="text-[11px] font-bold text-medical-700 hover:underline flex items-center gap-1"
                            >
                              <i class="fa-solid ${cap.showSegments ? 'fa-chevron-down' : 'fa-chevron-right'} text-[10px]"></i>
                              Alignement segment par segment (${segs.length})
                            </button>
                            ${
                              cap.showSegments
                                ? `<div class="rounded-lg border border-slate-200 overflow-hidden text-[11px]">
                                    <table class="w-full text-left border-collapse">
                                      <thead class="bg-slate-100 text-slate-600 text-[10px] uppercase">
                                        <tr>
                                          <th class="p-1.5 border-b border-slate-200">Source (MG/FR)</th>
                                          <th class="p-1.5 border-b border-slate-200">Traduction FR &amp; statut</th>
                                        </tr>
                                      </thead>
                                      <tbody class="divide-y divide-slate-100">
                                        ${segs
                                          .map(
                                            (seg) => `<tr class="${seg.certainty !== 'clair' ? 'bg-amber-50/50' : ''}">
                                              <td class="p-1.5 align-top font-medium text-slate-800">${escapeHtml(seg.sourceSegment)}</td>
                                              <td class="p-1.5 align-top text-slate-700">
                                                <span>${escapeHtml(seg.frenchSegment)}</span>
                                                ${
                                                  seg.certainty !== 'clair'
                                                    ? `<span class="ml-1 inline-block px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-bold uppercase">${escapeHtml(seg.certainty)}</span>`
                                                    : ''
                                                }
                                                ${
                                                  seg.note
                                                    ? `<div class="text-[10px] text-amber-800 mt-0.5">${escapeHtml(seg.note)}</div>`
                                                    : ''
                                                }
                                              </td>
                                            </tr>`
                                          )
                                          .join('')}
                                      </tbody>
                                    </table>
                                  </div>`
                                : ''
                            }
                          </div>`
                        : ''
                    }
                    <div class="flex flex-wrap gap-1.5">
                      <button type="button" data-cap-accept="${escapeHtml(cap.id)}" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]">
                        Noter dans le brouillon
                      </button>
                      <button type="button" data-cap-triage="${escapeHtml(cap.id)}" class="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px]">
                        Trier avec IA (HDM / ATCD)
                      </button>
                      <button type="button" data-cap-local-triage="${escapeHtml(cap.id)}" class="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px]">
                        Tri local (Sans IA)
                      </button>
                      ${
                        shouldShowInterpreterTools()
                          ? `<button
                              type="button"
                              data-cap-send-interpreter="${escapeHtml(cap.id)}"
                              ${cap.interpreterStatus ? 'disabled' : ''}
                              class="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold text-[11px]"
                              title="Envoie uniquement cet audio et le contexte clinique sans aucune identité patient vers la file différée de l’interprète"
                            >
                              <i class="fa-solid fa-user-clock mr-1"></i> ${
                                cap.interpreterStatus === 'sending'
                                  ? 'Envoi...'
                                  : cap.interpreterStatus
                                  ? 'Envoyé à l’interprète'
                                  : 'Envoyer à l’interprète (différé)'
                              }
                            </button>`
                          : ''
                      }
                      <button type="button" data-cap-drop="${escapeHtml(cap.id)}" class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px]">
                        Écarter cet audio
                      </button>
                    </div>
                  </div>`;
                })
                .join('')
        }
      </div>

      ${
        shouldShowInterpreterTools() && runtime.interpreterTasks.length > 0
          ? `<div class="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="font-bold text-amber-900 flex items-center gap-1.5">
                  <i class="fa-solid fa-headset"></i> File d&apos;interprétation différée (${runtime.interpreterTasks.length})
                </span>
                <span class="text-[10px] text-amber-800">Tickets anonymisés · Pseudonyme : ${escapeHtml(sanitizePseudoOnly(cloudBridge.getPseudo()))}</span>
              </div>
              <div class="space-y-2">
                ${runtime.interpreterTasks
                  .map((task) => {
                    const msgs = runtime.taskMessages[task.id] || [];
                    const chatOpen = runtime.openChatTaskIds.has(task.id);
                    const draftMsg = runtime.taskMsgDrafts[task.id] || '';
                    return `<div class="p-2.5 rounded-xl bg-white border border-amber-200 space-y-2">
                      <div class="flex items-center justify-between gap-2 flex-wrap">
                        <span class="font-bold text-slate-800 text-[11px]">${escapeHtml(task.questionContext)}</span>
                        <div class="flex items-center gap-1.5">
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            task.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : task.status === 'in_progress'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-amber-100 text-amber-800'
                          }">
                            ${
                              task.status === 'completed'
                                ? 'Traduit par interprète'
                                : task.status === 'in_progress'
                                ? 'En cours de traitement'
                                : 'En attente'
                            }
                          </span>
                          <button
                            type="button"
                            data-task-chat-toggle="${escapeHtml(task.id)}"
                            class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              chatOpen
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                            }"
                          >
                            <i class="fa-solid fa-comments mr-1"></i>
                            <span data-task-chat-count="${escapeHtml(task.id)}">${
                              msgs.length > 0 ? `${msgs.length} msg` : 'Discuter'
                            }</span>
                          </button>
                        </div>
                      </div>
                      ${
                        task.status === 'completed'
                          ? `<div class="text-[11px] text-slate-700 space-y-1 pt-1 border-t border-slate-100">
                              ${task.rawTranscript ? `<div><strong>Brut :</strong> ${escapeHtml(task.rawTranscript)}</div>` : ''}
                              <div><strong>Traduction FR :</strong> ${escapeHtml(task.translation)}</div>
                              ${task.nuanceNotes ? `<div class="text-amber-800"><strong>Nuance :</strong> ${escapeHtml(task.nuanceNotes)}</div>` : ''}
                              <button type="button" data-interp-import="${escapeHtml(task.id)}" class="mt-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]">
                                <i class="fa-solid fa-file-import mr-1"></i> Importer dans le brouillon &amp; nettoyer audio
                              </button>
                            </div>`
                          : ''
                      }
                      ${
                        chatOpen
                          ? `<div class="pt-2 border-t border-slate-100 space-y-2">
                              <div
                                data-task-chat-list="${escapeHtml(task.id)}"
                                class="max-h-40 overflow-y-auto space-y-1.5 p-2 rounded-lg bg-slate-50 border border-slate-200"
                              >
                                ${buildTaskMessagesMarkup(task.id)}
                              </div>
                              <div class="flex gap-1.5">
                                <input
                                  type="text"
                                  data-task-chat-input="${escapeHtml(task.id)}"
                                  value="${escapeHtml(draftMsg)}"
                                  placeholder="Message en temps réel à l'interprète (pseudonyme uniquement)..."
                                  class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                <button
                                  type="button"
                                  data-task-chat-send="${escapeHtml(task.id)}"
                                  class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] shrink-0"
                                >
                                  <i class="fa-solid fa-paper-plane mr-1"></i> Envoyer
                                </button>
                              </div>
                            </div>`
                          : ''
                      }
                    </div>`;
                  })
                  .join('')}
              </div>
            </div>`
          : ''
      }

      ${
        runtime.data.brouillonLibre.trim()
          ? `<div class="p-3 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="font-bold text-medical-800 flex items-center gap-1.5">
                  <i class="fa-solid fa-file-lines"></i> Aperçu du brouillon libre (synchronisé avec l&apos;observation)
                </span>
                <div class="flex items-center gap-1.5 flex-wrap">
                  <button type="button" data-od-tab="texte" class="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-100 text-medical-700 border border-sky-200 font-bold text-[11px]">
                    <i class="fa-solid fa-pen-to-square mr-1"></i> Éditer &amp; OD
                  </button>
                  <button type="button" data-od-action="inject-local" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]">
                    <i class="fa-solid fa-file-import mr-1"></i> Injecter dans l&apos;obs.
                  </button>
                </div>
              </div>
              <div class="p-2 rounded-lg bg-white border border-sky-100 text-slate-700 whitespace-pre-line max-h-32 overflow-y-auto">${escapeHtml(runtime.data.brouillonLibre)}</div>
            </div>`
          : ''
      }
    </div>
  `;

  container.innerHTML = `
    <div class="bg-white p-3.5 rounded-2xl shadow-sm border border-sky-200 space-y-3">
      <div class="flex items-center justify-between gap-2 flex-wrap border-b border-slate-100 pb-2">
        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider text-medical-700 flex items-center gap-1.5">
            <i class="fa-solid fa-language"></i> Interrogatoire Bilingue (MG ↔ FR) &amp; Orientation Diagnostique
          </h4>
          <p class="text-[11px] text-slate-500">
            Brouillon libre central + questions OD ponctuelles à la demande · Zéro champ obligatoire
          </p>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap text-[11px]">
          ${
            notedCount > 0
              ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">${notedCount} Q notée(s)</span>`
              : ''
          }
          ${
            runtime.data.statut === 'validee'
              ? `<span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold">Injecté</span>`
              : `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">En cours</span>`
          }
        </div>
      </div>

      <!-- Deux onglets partageant la même observation -->
      <div class="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
        <button
          type="button"
          data-od-tab="texte"
          class="py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            runtime.activeTab === 'texte'
              ? 'bg-white text-medical-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }"
        >
          <i class="fa-solid fa-keyboard"></i> Saisie texte
        </button>
        <button
          type="button"
          data-od-tab="vocale"
          class="py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            runtime.activeTab === 'vocale'
              ? 'bg-white text-medical-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }"
        >
          <i class="fa-solid fa-microphone"></i> Saisie vocale
          ${
            hasPendingVoiceData()
              ? `<span class="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">${captureCount || 'REC'}</span>`
              : ''
          }
        </button>
      </div>

      ${
        !cloudBridge.isOffline() &&
        !cloudBridge.isAdmin() &&
        !cloudBridge.isAiEnabled() &&
        isServerSideGeminiSelected()
          ? `<div class="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-start gap-2">
              <i class="fa-solid fa-lock text-sky-600 mt-0.5 shrink-0"></i>
              <span><strong>Accès IA serveur non encore activé</strong> sur votre compte. Demandez l&apos;activation (<code>aiEnabled</code>) à l&apos;administrateur, ou utilisez librement la <strong>dictée directe</strong>, le <strong>Tri local</strong> et l&apos;<strong>injection directe hors-ligne</strong> (vos audios restent sauvegardés localement).</span>
            </div>`
          : ''
      }

      ${
        runtime.aiErrorMessage
          ? `<div class="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start justify-between gap-2">
              <span><i class="fa-solid fa-circle-info mr-1"></i> ${escapeHtml(runtime.aiErrorMessage)}</span>
              <button type="button" data-od-action="clear-ai-error" class="font-bold text-amber-800 shrink-0">OK</button>
            </div>`
          : ''
      }

      <div id="bilingual-interpreters-live-bar">
        ${buildLiveInterpretersBarHtml()}
      </div>

      ${(() => {
        const completed = runtime.interpreterTasks.filter((t) => t.status === 'completed');
        if (!shouldShowInterpreterTools() || completed.length === 0) return '';
        const latest = completed[0];
        return `<div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="font-bold flex items-center gap-1.5">
              <i class="fa-solid fa-circle-check text-emerald-600"></i>
              <span>${completed.length} interprétation(s) humaine(s) prête(s)</span>
            </div>
            <div class="text-[11px] text-emerald-900 truncate mt-0.5">
              Dernière reçue : « ${escapeHtml(latest.translation || latest.rawTranscript)} »
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-interp-import="${escapeHtml(latest.id)}"
              class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
            >
              <i class="fa-solid fa-file-import mr-1"></i> Importer dans le brouillon
            </button>
            ${
              runtime.activeTab !== 'vocale'
                ? `<button type="button" data-od-tab="vocale" class="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 font-bold text-[11px]">
                    Voir la file (${completed.length})
                  </button>`
                : ''
            }
          </div>
        </div>`;
      })()}

      ${runtime.activeTab === 'texte' ? textTabHtml : voiceTabHtml}
    </div>
  `;

  bindBilingualContainerEvents(container);
}

function bindBilingualContainerEvents(container: HTMLElement): void {
  container.querySelectorAll<HTMLButtonElement>('[data-od-tab]').forEach((btn) => {
    btn.onclick = () => {
      const tab = btn.dataset.odTab as 'texte' | 'vocale';
      if (tab === 'texte' || tab === 'vocale') {
        runtime.activeTab = tab;
        renderBilingualInterrogatoire();
      }
    };
  });

  const motifInput = container.querySelector<HTMLInputElement>('#bilingual-motif-input');
  if (motifInput) {
    motifInput.oninput = () => {
      runtime.data.motifEntree = motifInput.value;
      runtime.data.updatedAt = new Date().toISOString();
    };
  }

  const odSelect = container.querySelector<HTMLSelectElement>('#bilingual-od-select');
  if (odSelect) {
    odSelect.onchange = () => {
      selectOdProtocol(odSelect.value);
    };
  }

  container.querySelectorAll<HTMLButtonElement>('[data-voice-mode]').forEach((btn) => {
    btn.onclick = () => {
      const nextMode = btn.dataset.voiceMode === 'live' ? 'live' : 'classic';
      if (runtime.voiceMode === nextMode) return;
      if (voiceBuffer.liveSession && nextMode === 'classic') {
        stopLiveStreamingSession();
      }
      if (voiceBuffer.isRecording && nextMode === 'live') {
        stopShortRecording(true);
      }
      runtime.voiceMode = nextMode;
      try {
        localStorage.setItem(VOICE_MODE_STORAGE_KEY, nextMode);
      } catch {
        // ignore
      }
      renderBilingualInterrogatoire();
    };
  });

  const voiceLangSelect = container.querySelector<HTMLSelectElement>('#bilingual-voice-lang');
  if (voiceLangSelect) {
    voiceLangSelect.onchange = () => {
      const val = voiceLangSelect.value;
      runtime.voiceLanguageMode =
        val === 'mg' || val === 'fr' || val === 'en' ? val : 'auto';
      try {
        localStorage.setItem(VOICE_LANG_STORAGE_KEY, runtime.voiceLanguageMode);
      } catch {
        // ignore storage error
      }
      showToast(
        runtime.voiceLanguageMode === 'mg'
          ? 'Langue source : Malgache (Teny Gasy)'
          : runtime.voiceLanguageMode === 'fr'
          ? 'Langue source : Français'
          : runtime.voiceLanguageMode === 'en'
          ? 'Langue source : Anglais'
          : 'Langue source : Auto Malgache & Français'
      );
    };
  }

  const voiceTargetSelect = container.querySelector<HTMLSelectElement>('#bilingual-voice-target-lang');
  if (voiceTargetSelect) {
    voiceTargetSelect.onchange = () => {
      const val = voiceTargetSelect.value;
      runtime.voiceTargetLanguage = val === 'mg' || val === 'en' ? val : 'fr';
      try {
        localStorage.setItem(VOICE_TARGET_LANG_STORAGE_KEY, runtime.voiceTargetLanguage);
      } catch {
        // ignore
      }
      renderBilingualInterrogatoire();
    };
  }

  const ttsToggle = container.querySelector<HTMLInputElement>('#bilingual-voice-tts-toggle');
  if (ttsToggle) {
    ttsToggle.onchange = () => {
      runtime.liveVoiceOutput = ttsToggle.checked;
      voiceBuffer.liveSession?.setVoiceOutput(ttsToggle.checked);
      try {
        localStorage.setItem(VOICE_TTS_STORAGE_KEY, ttsToggle.checked ? '1' : '0');
      } catch {
        // ignore
      }
    };
  }

  const audioFileInput = container.querySelector<HTMLInputElement>('#bilingual-audio-file-input');
  if (audioFileInput) {
    audioFileInput.onchange = () => {
      const file = audioFileInput.files?.[0];
      if (file) {
        void handleImportedAudioFile(file);
      }
      audioFileInput.value = '';
    };
  }

  const brouillonArea = container.querySelector<HTMLTextAreaElement>('#bilingual-brouillon-libre');
  if (brouillonArea) {
    brouillonArea.oninput = () => {
      runtime.data.brouillonLibre = brouillonArea.value;
      runtime.data.hdm.brouillonTexte = brouillonArea.value;
      runtime.data.updatedAt = new Date().toISOString();
      syncQuickDraftField();
    };
  }

  const hdmCorrigeArea = container.querySelector<HTMLTextAreaElement>('#bilingual-hdm-corrige');
  if (hdmCorrigeArea) {
    hdmCorrigeArea.oninput = () => {
      runtime.data.hdm.texteCorrige = hdmCorrigeArea.value;
      runtime.data.updatedAt = new Date().toISOString();
    };
  }

  const kwInput = container.querySelector<HTMLInputElement>('#bilingual-q-keyword-input');
  if (kwInput) {
    kwInput.oninput = () => {
      runtime.questionKeywordDraft = kwInput.value;
    };
  }

  const atcdCatSelect = container.querySelector<HTMLSelectElement>('#bilingual-atcd-cat');
  if (atcdCatSelect) {
    atcdCatSelect.onchange = () => {
      runtime.manualAtcdDraftCat = atcdCatSelect.value as AntecedentCategorie;
    };
  }

  const atcdInput = container.querySelector<HTMLInputElement>('#bilingual-atcd-input');
  if (atcdInput) {
    atcdInput.oninput = () => {
      runtime.manualAtcdDraftText = atcdInput.value;
    };
  }

  container.querySelectorAll<HTMLButtonElement>('[data-od-select-q]').forEach((btn) => {
    btn.onclick = () => {
      const qid = btn.dataset.odSelectQ;
      if (qid) selectQuestionSafely(qid);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-od-quick]').forEach((btn) => {
    btn.onclick = () => {
      const val = btn.dataset.odQuick;
      if (val) noteActiveQuestionAnswer(val, true);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-atcd-keep]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.atcdKeep;
      const item = runtime.data.antecedents.find((a) => a.id === id);
      if (item) {
        item.statut = 'valide';
        runtime.data.updatedAt = new Date().toISOString();
        renderBilingualInterrogatoire();
        showToast('Antécédent confirmé');
      }
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-atcd-drop]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.atcdDrop;
      runtime.data.antecedents = runtime.data.antecedents.filter((a) => a.id !== id);
      runtime.data.updatedAt = new Date().toISOString();
      renderBilingualInterrogatoire();
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-note-drop]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.noteDrop;
      runtime.data.notesHorsCadre = runtime.data.notesHorsCadre.filter((n) => n.id !== id);
      runtime.data.updatedAt = new Date().toISOString();
      renderBilingualInterrogatoire();
    };
  });

  container.querySelectorAll<HTMLTextAreaElement>('[data-cap-raw]').forEach((ta) => {
    ta.oninput = () => {
      const cap = voiceBuffer.captures.find((c) => c.id === ta.dataset.capRaw);
      if (cap) {
        cap.rawTranscript = ta.value;
        cap.humanReviewed = true;
        void saveCaptureToIndexedDB(cap);
      }
    };
  });

  container.querySelectorAll<HTMLTextAreaElement>('[data-cap-fr]').forEach((ta) => {
    ta.oninput = () => {
      const cap = voiceBuffer.captures.find((c) => c.id === ta.dataset.capFr);
      if (cap) {
        cap.frenchTranslation = ta.value;
        cap.clinicalSummaryFr = ta.value;
        cap.humanReviewed = true;
        void saveCaptureToIndexedDB(cap);
      }
    };
  });

  container.querySelectorAll<HTMLInputElement>('[data-cap-reviewed]').forEach((cb) => {
    cb.onchange = () => {
      const cap = voiceBuffer.captures.find((c) => c.id === cb.dataset.capReviewed);
      if (cap) {
        cap.humanReviewed = cb.checked;
        void saveCaptureToIndexedDB(cap);
        renderBilingualInterrogatoire();
      }
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-cap-toggle-segments]').forEach((btn) => {
    btn.onclick = () => {
      const cap = voiceBuffer.captures.find((c) => c.id === btn.dataset.capToggleSegments);
      if (cap) {
        cap.showSegments = !cap.showSegments;
        renderBilingualInterrogatoire();
      }
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-cap-accept]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.capAccept) acceptVoiceCaptureToDraft(btn.dataset.capAccept);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-cap-triage]').forEach((btn) => {
    btn.onclick = () => {
      const cap = voiceBuffer.captures.find((c) => c.id === btn.dataset.capTriage);
      if (!cap) return;
      if (!ensureCaptureHumanReviewed(cap)) return;
      const text = cap.clinicalSummaryFr || cap.frenchTranslation || cap.rawTranscript;
      void triageTextWithAI(text);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-cap-local-triage]').forEach((btn) => {
    btn.onclick = () => {
      const cap = voiceBuffer.captures.find((c) => c.id === btn.dataset.capLocalTriage);
      if (!cap) return;
      if (!ensureCaptureHumanReviewed(cap)) return;
      const text = cap.clinicalSummaryFr || cap.frenchTranslation || cap.rawTranscript;
      runLocalTriageWithoutAI(text);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-cap-send-interpreter]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.capSendInterpreter) {
        void sendCaptureToDeferredInterpreter(btn.dataset.capSendInterpreter);
      }
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-interp-import]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.interpImport) {
        void importCompletedInterpreterTask(btn.dataset.interpImport);
      }
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-task-chat-toggle]').forEach((btn) => {
    btn.onclick = () => {
      const taskId = btn.dataset.taskChatToggle;
      if (!taskId) return;
      if (runtime.openChatTaskIds.has(taskId)) {
        runtime.openChatTaskIds.delete(taskId);
      } else {
        runtime.openChatTaskIds.add(taskId);
      }
      renderBilingualInterrogatoire();
    };
  });

  container.querySelectorAll<HTMLInputElement>('[data-task-chat-input]').forEach((inp) => {
    inp.oninput = () => {
      const taskId = inp.dataset.taskChatInput;
      if (taskId) runtime.taskMsgDrafts[taskId] = inp.value;
    };
    inp.onkeydown = (ev: KeyboardEvent) => {
      if (ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        const taskId = inp.dataset.taskChatInput;
        if (taskId) void sendStudentTaskMessage(taskId);
      }
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-task-chat-send]').forEach((btn) => {
    btn.onclick = () => {
      const taskId = btn.dataset.taskChatSend;
      if (taskId) void sendStudentTaskMessage(taskId);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-cap-retry]').forEach((btn) => {
    btn.onclick = () => {
      const cap = voiceBuffer.captures.find((c) => c.id === btn.dataset.capRetry);
      if (!cap) return;
      void transcribeCaptureViaServer(cap);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-cap-drop]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.capDrop) removeSingleVoiceCapture(btn.dataset.capDrop);
    };
  });

  container.querySelectorAll<HTMLButtonElement>('[data-od-action]').forEach((btn) => {
    btn.onclick = () => {
      const action = btn.dataset.odAction;
      if (action === 'match-motif') {
        const matched = matchMotifKeywordToProtocol(
          runtime.data.motifEntree || getValue('field-motif')
        );
        if (matched) {
          selectOdProtocol(matched.id);
          showToast(`Fiche OD chargée : ${matched.motif}`);
        } else {
          showToast('Aucune fiche OD correspondante trouvée (utilisez le sélecteur ou le brouillon libre)');
        }
      } else if (action === 'toggle-questions') {
        const available = getAllAvailableOdProtocols();
        if (!runtime.data.odActiveId && available.length) {
          selectOdProtocol(available[0].id);
          runtime.showQuestionsDrawer = true;
        } else {
          runtime.showQuestionsDrawer = !runtime.showQuestionsDrawer;
        }
        renderBilingualInterrogatoire();
      } else if (action === 'toggle-recentrage') {
        runtime.showRecentrage = !runtime.showRecentrage;
        renderBilingualInterrogatoire();
      } else if (action === 'toggle-aide') {
        runtime.showAideMemoire = !runtime.showAideMemoire;
        renderBilingualInterrogatoire();
      } else if (action === 'reformulate') {
        triggerIncomprehensionReformulate();
      } else if (action === 'skip-question') {
        skipActiveQuestion();
      } else if (action === 'note-question') {
        noteActiveQuestionAnswer(runtime.questionKeywordDraft, true);
      } else if (action === 'triage-brouillon') {
        void triageTextWithAI(runtime.data.brouillonLibre);
      } else if (action === 'triage-local-brouillon') {
        runLocalTriageWithoutAI(runtime.data.brouillonLibre);
      } else if (action === 'add-manual-atcd') {
        const label = runtime.manualAtcdDraftText.trim();
        if (!label) {
          showToast('Saisissez le libellé de l’antécédent');
          return;
        }
        const newAtcd: StructuredAntecedentItem = {
          id: 'atcd_' + Date.now(),
          categorie: runtime.manualAtcdDraftCat,
          libelleFr: label,
          statut: 'valide',
          source: 'manuel',
        };
        runtime.data.antecedents.push(newAtcd);
        runtime.manualAtcdDraftText = '';
        runtime.data.updatedAt = new Date().toISOString();
        renderBilingualInterrogatoire();
      } else if (action === 'sync-review') {
        runtime.data.hdm.texteCorrige = buildLocalCorrectedDraft();
        renderBilingualInterrogatoire();
        showToast('Brouillon et réponses importés pour relecture');
      } else if (action === 'inject-ai') {
        void structureAndInject(true);
      } else if (action === 'inject-local') {
        void structureAndInject(false);
      } else if (action === 'toggle-mic') {
        if (voiceBuffer.isRecording) {
          stopShortRecording(true);
        }
        if (voiceBuffer.liveSession) {
          stopLiveStreamingSession();
        }
        if (voiceBuffer.directDictationActive) {
          stopParallelSpeechRecognition();
        }
        voiceBuffer.micEnabled = !voiceBuffer.micEnabled;
        renderBilingualInterrogatoire();
      } else if (action === 'start-live') {
        void startLiveTranslationSession();
      } else if (action === 'stop-live') {
        stopLiveStreamingSession();
        voiceBuffer.micEnabled = false;
        renderBilingualInterrogatoire();
      } else if (action === 'live-to-draft') {
        acceptLiveTranslationToDraft();
      } else if (action === 'live-triage') {
        const text =
          formatLiveLinesText(voiceBuffer.liveTranslatedLines) ||
          formatLiveLinesText(voiceBuffer.liveSourceLines);
        if (!text) {
          showToast('Aucune traduction temps réel à trier');
          return;
        }
        void triageTextWithAI(text);
      } else if (action === 'live-clear') {
        voiceBuffer.liveSourceLines = [];
        voiceBuffer.liveTranslatedLines = [];
        voiceBuffer.liveInterimInput = '';
        voiceBuffer.liveLastError = '';
        renderBilingualInterrogatoire();
      } else if (action === 'import-audio-file') {
        const fileEl = container.querySelector<HTMLInputElement>('#bilingual-audio-file-input');
        fileEl?.click();
      } else if (action === 'toggle-browser-dictation') {
        toggleDirectBrowserDictation();
      } else if (action === 'record-question') {
        void startShortRecording('question');
      } else if (action === 'record-libre') {
        void startShortRecording('libre');
      } else if (action === 'stop-record') {
        stopShortRecording(false);
      } else if (action === 'cancel-record') {
        stopShortRecording(true);
      } else if (action === 'purge-voice-now') {
        purgeAllVoiceDataNow(false);
      } else if (action === 'clear-ai-error') {
        runtime.aiErrorMessage = '';
        renderBilingualInterrogatoire();
      } else if (action === 'toggle-interpreter-tools') {
        runtime.forceShowInterpreterTools = !runtime.forceShowInterpreterTools;
        renderBilingualInterrogatoire();
      }
    };
  });
}
