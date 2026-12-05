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
}

export interface PatientRecord {
  id: string;
  ownerId?: string;
  memberIds?: string[];
  nom: string;
  prenom: string;
  age: string;
  sexe: string;
  etatcivil: string;
  profession: string;
  nse: string;
  scolarite: string;
  religion: string;
  fratrie: string;
  origine: string;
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
  updatedAt: string;
}

export interface AccountProfile {
  displayName: string;
  matricule: string;
  backupEmail: string;
  mode: string;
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
}
