export interface EvolutionEntry {
  id?: string;
  date: string;
  dateISO?: string;
  dateKey?: string;
  jour: string;
  resume: string;
  presentation: string;
  cat: string;
  author?: string;
  authorId?: string;
  validee?: boolean;
}

export interface ToxSubDetail {
  checked: boolean;
  debut: string;
  quantite: string;
  derniere: string;
  arret: string;
}

export interface PatientClinicalDetails {
  atcdToxNone?: boolean;
  atcdToxDetails?: Record<string, ToxSubDetail>;
  atcdToxFree?: string;
  atcdPsyNone?: boolean;
  atcdPsyChips?: string[];
  atcdPsyFree?: string;
  atcdMedNone?: boolean;
  atcdMedChips?: string[];
  atcdMedFree?: string;
  atcdGynecoFree?: string;

  bioGrossesse?: string;
  bioDev?: string;
  bioScolaire?: string;
  bioPersonnalite?: string;

  omGenChips?: string[];
  omGenFree?: string;
  omConstantes?: string;
  omVitalTA?: string;
  omVitalFC?: string;
  omVitalFR?: string;
  omVitalTemp?: string;
  omVitalSpo2?: string;
  omVitalPoids?: string;
  omVitalIMC?: string;
  omVitalIPS?: string;
  omCardioChips?: string[];
  omCardioFree?: string;
  omPulmoChips?: string[];
  omPulmoFree?: string;
  omAbdoChips?: string[];
  omAbdoFree?: string;
  omNeuroChips?: string[];
  omNeuroFree?: string;
  omGangChips?: string[];
  omGangFree?: string;

  omPresFree?: string;
  omInstFree?: string;
  omSocFree?: string;
  omPensFree?: string;
  omAffFree?: string;

  hypothesesSeries?: HypothesisSeriesItem[];
  customZoneValues?: Record<string, string>;
  bilingualInterrogatoire?: InterrogatoireBilingueData;
}

export interface HypothesisSeriesItem {
  diag: string;
  pour: string;
  contre: string;
}

export type InterrogatoireStatut = 'en_cours' | 'a_injecter' | 'validee';

export type QuestionPonctuelleStatut = 'notee' | 'passee' | 'consultee';

export interface QuestionPonctuelleEntry {
  questionId: string;
  odId?: string;
  axeClinique?: string;
  statut: QuestionPonctuelleStatut;
  nbReformulations: number;
  valeurFr: string;
  notesBrutes: string;
  injecteeDansBrouillon: boolean;
}

export type AntecedentCategorie =
  | 'medicaux'
  | 'chirurgicaux_hospitalisations'
  | 'traitements_recents'
  | 'allergies_intolerances'
  | 'terrain_mode_de_vie';

export interface StructuredAntecedentItem {
  id: string;
  categorie: AntecedentCategorie;
  libelleFr: string;
  statut: 'valide' | 'a_verifier';
  source: 'question_ponctuelle' | 'hors_propos' | 'brouillon_libre' | 'manuel';
}

export interface NoteHorsCadreItem {
  id: string;
  texte: string;
  categorieTri: 'note_secondaire' | 'anecdote_ignoree';
  valide: boolean;
}

export interface ModeleObservationCible {
  motif?: string;
  hdm?: string;
  atcdMed?: string;
  atcdPsy?: string;
  atcdTox?: string;
  notesSecondaires?: string;
  injectedAt?: string;
}

export interface InterrogatoireBilingueData {
  statut: InterrogatoireStatut;
  motifEntree: string;
  odActiveId: string;
  historiqueOdIds: string[];
  brouillonLibre: string;
  questionsPonctuelles: QuestionPonctuelleEntry[];
  hdm: {
    brouillonTexte: string;
    texteCorrige: string;
    texteInjecte: string;
  };
  antecedents: StructuredAntecedentItem[];
  notesHorsCadre: NoteHorsCadreItem[];
  modeleObservationCible?: ModeleObservationCible;
  updatedAt?: string;
}

export interface OdQuestionItem {
  id: string;
  bloc: string;
  ordre: number;
  axe_clinique: string;
  texte_mg: string;
  texte_fr: string;
  reformulations_mg: Array<{ mg: string; fr: string }>;
  questions_decoupees: Array<{ mg: string; fr: string }>;
  question_fermee?: { mg: string; fr: string; choix: string[] };
  reponses_types: string[];
  est_drapeau_rouge: boolean;
}

export interface OdProtocol {
  id: string;
  motif: string;
  motsClesMg: string[];
  blocs: Array<{ id: string; titre: string }>;
  drapeaux_rouges: string[];
  questions: OdQuestionItem[];
  aide_memoire: {
    signes_physiques: string[];
    bilans_paracliniques: string[];
    diagnostics_etiologiques: string[];
  };
}

export type ObservationSectionKey =
  | 'identite'
  | 'motif'
  | 'atcd'
  | 'biographie'
  | 'hdm'
  | 'examen_psy'
  | 'examen_phy'
  | 'conclusion';

export interface CustomSectionConfig {
  id: string;
  key: ObservationSectionKey;
  title: string;
  enabled: boolean;
  instruction?: string;
}

export type CustomPlacement =
  | 'form_top'
  | 'atcd'
  | 'hdm'
  | 'examen_phy'
  | 'examen_psy'
  | 'conclusion';

export interface CustomTextZone {
  id: string;
  title: string;
  placeholder: string;
  defaultValue: string;
  placement: CustomPlacement;
  includeInObservation: boolean;
}

export interface CustomBlueButton {
  id: string;
  label: string;
  fillText: string;
  targetFieldId: string;
  mode: 'append' | 'replace';
}

export interface UserObservationSettings {
  ownerUid: string;
  observationTitle: string;
  draftingStylePrompt: string;
  includeEmptyHyphens: boolean;
  sections: CustomSectionConfig[];
  customZones: CustomTextZone[];
  blueButtons: CustomBlueButton[];
  updatedAt: string;
}

export type StageId =
  | 'psychiatrie'
  | 'neurologie'
  | 'gastroenterologie'
  | 'cardiologie'
  | 'rhumatologie'
  | 'dermatologie'
  | 'nephrologie'
  | 'gyneco_obstetrique'
  | 'pediatrie';

export type PediatrieSubPole = 'neonat' | 'pediatrie_generale';

export type PatientOutcomeStatus = 'hospitalise' | 'exeat' | 'decharge' | 'fuite';

export type ShareVisibility = 'private' | 'group' | 'public';

export interface StageSchedule {
  stageId: StageId;
  subPole?: PediatrieSubPole | '';
  startDate: string;
  endDate: string;
  updatedAt?: string;
}

export interface StageHistoryEntry {
  id: string;
  stageId: StageId;
  stageName: string;
  subPole?: PediatrieSubPole | '';
  startDate: string;
  endDate: string;
  validatedAt: string;
  withdrawnAt?: string;
  status: 'active' | 'withdrawn';
}

export interface StageCatalogItem {
  id: StageId;
  name: string;
  shortName: string;
  icon: string;
  description: string;
  defaultPersonalized: boolean;
  subPoles?: Array<{ id: PediatrieSubPole; label: string }>;
}

export interface PatientRecord {
  id: string;
  ownerId?: string;
  memberIds?: string[];
  visibility?: ShareVisibility;
  authorLabel?: string;
  stageId?: StageId;
  stageSubPole?: PediatrieSubPole | '';
  stageStartDate?: string;
  stageEndDate?: string;
  patientStatus?: PatientOutcomeStatus;
  statusDate?: string;
  statusNote?: string;
  anonymousCode?: string;
  nom?: string;
  prenom?: string;
  age: string;
  sexe: string;
  etatcivil: string;
  profession: string;
  nse: string;
  scolarite: string;
  religion: string;
  fratrie: string;
  origine?: string;
  nationalite: string;
  salle: string;
  lit: string;
  sharedGroupId: string;
  motif: string;
  hdm: string;
  biographie: string;
  paracliniqueDemande: string;
  paracliniqueAttendus: string;
  traitement: string;
  hypotheseDiag: string;
  hypothesePour: string;
  hypotheseContre: string;
  observationMedicale: string;
  obs_medicale?: string;
  clinicalDetails?: PatientClinicalDetails;
  evolutions: EvolutionEntry[];
  updatedAt: string;
}

export interface BedSlot {
  id: string;
  name: string;
  validatedDate: string | null;
}

export interface RoomRecord {
  id: string;
  name: string;
  beds: BedSlot[];
}

export interface GroupRecord {
  id: string;
  name: string;
  ownerId?: string;
  members?: string[];
  memberUids?: string[];
  memberIdentifiers?: string[];
}

export interface UserTemplate {
  id: string;
  ownerUid: string;
  name: string;
  category: string;
  content: string;
  visibility?: ShareVisibility;
  sharedGroupId?: string;
  sharedGroupName?: string;
  memberIds?: string[];
  authorLabel?: string;
  updatedAt: string;
}

export type UserRole = 'praticien' | 'interprete' | 'admin';

export type AccountNature = 'etudiant' | 'interprete' | 'les_deux';

export type AccountStatus = 'pending' | 'approved' | 'rejected';

export type StudentOrigin = 'malagasy' | 'etranger';

export type RequestedAccessRole = 'praticien' | 'interprete';

export type InterpretationTaskStatus = 'pending' | 'in_progress' | 'completed';

export interface InterpretationTask {
  id: string;
  audioDataUrl?: string;
  audioUrl?: string;
  mimeType: string;
  durationSec: number;
  questionContext: string;
  rawTranscript: string;
  translation: string;
  nuanceNotes: string;
  status: InterpretationTaskStatus;
  createdBy: string;
  createdByPseudo?: string;
  createdAt: string;
  completedBy?: string;
  completedAt?: string;
}

export interface InterpretationTaskMessage {
  id: string;
  senderUid: string;
  senderPseudo: string;
  senderSide: 'interprete' | 'etudiant';
  text: string;
  createdAt: string;
  createdAtMs: number;
}

export interface AccountProfile {
  displayName: string;
  pseudo?: string;
  matricule: string;
  backupEmail: string;
  mode: string;
  role?: UserRole;
  accountNature?: AccountNature;
  status?: AccountStatus;
  aiEnabled?: boolean;
  studentOrigin?: StudentOrigin;
  requestedRole?: RequestedAccessRole;
  requestedNature?: AccountNature;
  currentStageId?: StageId | '';
  currentStageName?: string;
  currentStageSubPole?: PediatrieSubPole | '';
  stageStartDate?: string;
  stageEndDate?: string;
  validatedStageId?: StageId | '';
  stageHistory?: StageHistoryEntry[];
  personalizedStages?: StageId[];
}

export interface MessengerMember {
  uid: string;
  name: string;
  matricule: string;
  email: string;
}

export interface MessengerAttachment {
  type: string;
  patientName: string;
  age: string;
  motif: string;
  excerpt: string;
}

export interface MessengerConversation {
  id: string;
  type: 'dm' | 'group';
  name: string;
  memberUids: string[];
  membersMeta: MessengerMember[];
  adminUids: string[];
  lastMessageText: string;
  lastMessageSender: string;
  lastMessageAtMs: number;
  createdAtMs?: number;
  archivedByUids?: string[];
  archivedAtByUid?: Record<string, number>;
}

export interface MessengerMessage {
  id?: string;
  senderUid: string;
  senderName: string;
  senderMatricule?: string;
  text: string;
  attachment?: MessengerAttachment | null;
  createdAtMs: number;
  timeStr: string;
  deleted?: boolean;
  deletedAtMs?: number;
  deletedByUid?: string;
  deletedByName?: string;
}

export interface DeletedMessengerEntry {
  id: string;
  kind: 'message' | 'conversation';
  convId: string;
  convTitle: string;
  msgId?: string;
  senderName?: string;
  text: string;
  attachment?: MessengerAttachment | null;
  createdAtMs?: number;
  timeStr?: string;
  deletedAtMs: number;
  deletedByName: string;
}

export interface FriendUser {
  uid: string;
  displayName: string;
  pseudo?: string;
  matricule: string;
  email: string;
  backupEmail?: string;
  role?: UserRole;
  accountNature?: AccountNature;
  status?: AccountStatus;
  studentOrigin?: StudentOrigin;
  isOnline?: boolean;
  lastSeenMs?: number;
  isFriend?: boolean;
  currentStageId?: StageId | '';
  currentStageName?: string;
  currentStageSubPole?: PediatrieSubPole | '';
  stageStartDate?: string;
  stageEndDate?: string;
}

export type LibraryScope = 'personal' | 'public';

export type LibraryFileCategory = 'od_json' | 'referentiel' | 'modele' | 'autre';

export interface LibraryFileRecord {
  id: string;
  ownerUid: string;
  ownerPseudo: string;
  scope: LibraryScope;
  category: LibraryFileCategory;
  title: string;
  description: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  contentText: string;
  dataUrl: string;
  useForAi: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}
