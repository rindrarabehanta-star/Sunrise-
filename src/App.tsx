import { useEffect } from 'react';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import {
  confirmMandatoryVoicePurge,
  injectQuickDraftDirectly,
  injectQuickDraftWithAI,
} from './medobs/bilingualInterrogatoire';
import {
  addEvolutionEntry,
  applyQuickManagerStatus,
  applySelectedUserTemplate,
  cancelEditEvolution,
  closeRecordsManager,
  copyElementText,
  copyEvolutionForAI,
  copyPresentationFull,
  extendEvolutionHistory,
  handleActiveTemplateVisibilityChange,
  handleFormPatientStatusChange,
  handleObservationGroupChange,
  handleObservationVisibilityChange,
  handleTemplateVisibilityInputChange,
  initMedObsApp,
  jumpToTodayEvolution,
  loadCurrentFormAsNewTemplate,
  openAdminView,
  openBilingualOdView,
  openLibraryView,
  openSettingsView,
  refreshPresentationTab,
  renderPatientsList,
  resetAccountTemplates,
  returnFromBilingualOdView,
  returnFromCalculatorsView,
  returnFromSettingsView,
  saveCurrentPatient,
  saveEditedEvolution,
  saveManagerPatientOutcome,
  saveUserTemplateFromUI,
  setPatientStageScope,
  setPatientStatusFilter,
  startNewPatient,
  switchFormTab,
  switchView,
  syncActiveTemplateVisibilityBar,
  toggleHeaderToolsMenu,
  toggleThemeMode,
} from './medobs/app';
import { ALL_CALCULATORS } from './medobs/calculatorsEngine';
import {
  handleFullCalcSearchInput,
  handleObsCalcSearchInput,
  handleObsCalcSelectChange,
  openCalculatorInFullView,
  toggleFullCalcAlphaSort,
} from './medobs/calculatorsUI';
import {
  addCustomBlueButtonFromUI,
  addCustomTextZoneFromUI,
  resetObservationSettingsToDefault,
  saveGeneralSettingsFromUI,
  setActiveSettingsCategory,
} from './medobs/settings';
import {
  bypassAuth,
  closeAccountModal,
  exportLocalBackupJSON,
  handleChangePassword,
  handleLogin,
  handleLogout,
  handlePasswordReset,
  handleSendResetForCurrentUser,
  handleSignUp,
  handleUpdateDisplayName,
  handleUpdateRecoveryEmail,
  handleUpdateRequestedNature,
  handleUpdateStudentOrigin,
  openAccountModal,
  refreshCurrentUserAccessStatus,
  sendAdminVerificationEmail,
} from './medobs/firebase-auth';
import {
  addFriendByMethodFromUI,
  handleFriendsSearchInput,
  openFriendsView,
  refreshFirebaseDirectory,
  searchFriendsByIdentifier,
  setFriendsDirectoryTab,
} from './medobs/friends';
import { openGroupsModal, toggleMessengerWindow } from './medobs/messenger';
import {
  addGynecoTag,
  addOmTag,
  addTag,
  checkMedNone,
  checkPsyNone,
  checkToxNone,
  copyObservationForAI,
  exportToWordDocx,
  fillBioSectionField,
  generateDiagnosticHypothesesWithAI,
  generateEvolutionText,
  generateEvolutionWithAI,
  generateObservationText,
  generateObservationWithAI,
  generateParacliniqueWithAI,
  toggleAutoPhyEvo,
  toggleAutoPsyEvo,
  toggleAutoPsyOM,
  toggleGynecoBlock,
  toggleToxDetails,
  validateAllBioSectionsToGlobal,
  validateBioSectionToGlobal,
} from './medobs/observation';
import {
  addBedToRoomFromUI,
  addQuickNumberedBeds,
  copyRoomObservationAtoZ,
  createRoomFromUI,
  exportRoomObservationWord,
  goToEvolutionEntryForSelectedBed,
  jumpToEditorTemplate,
  openFreeBedPresentation,
  openFullFormForSelectedBed,
  openRoomPresentation,
  prefillExistingPatientForBed,
  renderRoomsView,
  saveBedDraftPatient,
  saveRoomBedFromPanel,
  saveRoomPatientStatus,
  setRoomFilter,
} from './medobs/rooms';
import { saveStageDatesFromUI } from './medobs/stages';

export default function App() {
  useEffect(() => {
    initMedObsApp();
  }, []);

  return (
    <div className="bg-slate-50 text-slate-800 antialiased selection:bg-medical-500 selection:text-white min-h-screen">
      {/* TOAST NOTIFICATION */}
      <div
        id="toast"
        className="fixed top-4 right-4 z-50 hidden items-center gap-2 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-2xl text-sm font-medium"
      >
        <i className="fa-solid fa-circle-check text-emerald-400" />
        <span id="toast-text">Action effectuée</span>
      </div>

      {/* ÉCRAN DE CONNEXION / INSCRIPTION */}
      <div
        id="auth-screen"
        className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-[#090b10] via-[#141926] to-[#1f160a]"
      >
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-amber-500/20 p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl overflow-hidden border-2 border-amber-400/75 shadow-lg bg-slate-950 mx-auto">
              <img
                src="/assets/aistudio/Gemini_Generated_Image_j8creuj8creuj8cr_0e5aae6b.jpeg"
                alt="Logo MedObs"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">MedObs</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Observations Médicales, Neuro-Psychiatrie &amp; Suivi Hospitalier
            </p>
          </div>

          <div
            id="auth-error"
            className="hidden p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
          />
          <div
            id="auth-info"
            className="hidden p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium"
          />

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Matricule ou Identifiant
              </label>
              <input
                type="text"
                id="auth-matricule"
                placeholder="ex: MAT2026-001"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-medical-500 outline-none uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                E-mail de secours / récupération (optionnel pour matricule)
              </label>
              <input
                type="email"
                id="auth-email"
                placeholder="secours@hopital.mg"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-medical-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pseudonyme clinique (remplace votre nom, pour inscription)
              </label>
              <input
                type="text"
                id="auth-display-name"
                placeholder="ex: InternePsy01"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-medical-500 outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Profil linguistique (inscription)
                </label>
                <select
                  id="auth-student-origin"
                  defaultValue="malagasy"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold focus:ring-2 focus:ring-medical-500 outline-none"
                >
                  <option value="malagasy">Étudiant / Praticien Malagasy (sans interprète)</option>
                  <option value="etranger">Étudiant / Praticien Étranger (aide MG ↔ FR)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nature du compte (inscription)
                </label>
                <select
                  id="auth-requested-role"
                  defaultValue="etudiant"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold focus:ring-2 focus:ring-medical-500 outline-none"
                >
                  <option value="etudiant">Étudiant / Praticien uniquement</option>
                  <option value="interprete">Interprète MG ↔ FR uniquement</option>
                  <option value="les_deux">Les deux (Étudiant &amp; Interprète)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mot de passe
              </label>
              <input
                type="password"
                id="auth-password"
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-medical-500 outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                id="auth-force-device"
                className="rounded border-slate-300 text-medical-600 focus:ring-medical-500"
              />
              <span>Transférer la session sur cet appareil</span>
            </label>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handlePasswordReset()}
                className="text-[11px] font-semibold text-medical-700 hover:text-medical-900 underline"
              >
                Mot de passe oublié ? (envoyer à l&apos;e-mail de secours)
              </button>
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                onClick={() => void handleLogin()}
                className="w-full py-3 bg-medical-600 hover:bg-medical-700 text-white font-semibold rounded-xl text-sm shadow-lg shadow-medical-600/30 transition touch-btn"
              >
                Se connecter
              </button>
              <button
                type="button"
                onClick={() => void handleSignUp()}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-xl text-sm transition touch-btn"
              >
                Créer un compte
              </button>
            </div>
          </div>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-slate-400">
              ou
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <button
            type="button"
            onClick={() => bypassAuth()}
            className="w-full py-2.5 px-4 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold rounded-xl text-xs flex items-center justify-center gap-2 transition touch-btn"
          >
            <i className="fa-solid fa-laptop-medical" />
            <span>Accès hors-ligne / Sans compte (Mode Local)</span>
          </button>

          <a
            href="/interprete.html"
            className="w-full py-2 px-4 bg-slate-50 hover:bg-amber-50 text-amber-900 border border-slate-200 hover:border-amber-300 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition"
          >
            <i className="fa-solid fa-headset text-amber-600" />
            <span>Portail dédié Interprète MG ↔ FR (/interprete.html)</span>
          </a>
        </div>
      </div>

      {/* ÉCRAN D'ATTENTE D'APPROBATION ADMINISTRATEUR */}
      <div
        id="pending-approval-screen"
        className="hidden min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-[#090b10] via-[#141926] to-[#1f160a]"
      >
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-amber-500/20 p-6 sm:p-8 space-y-5 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl overflow-hidden border-2 border-amber-400/75 shadow-lg bg-slate-950 mx-auto">
            <img
              src="/assets/aistudio/Gemini_Generated_Image_j8creuj8creuj8cr_0e5aae6b.jpeg"
              alt="MedObs"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-2">
            <h2 id="pending-approval-title" className="text-xl font-extrabold text-slate-900">
              Compte en attente de validation administrateur
            </h2>
            <p id="pending-approval-subtitle" className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Votre compte a bien été créé, mais l&apos;accès aux dossiers médicaux et outils cliniques est verrouillé tant qu&apos;un administrateur n&apos;a pas approuvé votre profil.
            </p>
            <div
              id="pending-approval-identity"
              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700 break-all"
            />
          </div>

          <div
            id="pending-verify-admin-wrap"
            className="hidden p-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 space-y-2"
          >
            <p className="font-semibold">
              Compte administrateur principal détecté : vérifiez votre adresse e-mail ou passez le statut à <code>approved</code> et rôle à <code>admin</code> dans Firebase Console &gt; Firestore &gt; <code>users</code>.
            </p>
            <button
              type="button"
              onClick={() => void sendAdminVerificationEmail()}
              className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs touch-btn"
            >
              <i className="fa-solid fa-envelope-circle-check mr-1.5" /> Envoyer l&apos;e-mail de vérification Admin
            </button>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => void refreshCurrentUserAccessStatus()}
              className="w-full py-3 bg-medical-600 hover:bg-medical-700 text-white font-bold rounded-xl text-sm shadow-lg shadow-medical-600/25 transition touch-btn"
            >
              <i className="fa-solid fa-rotate mr-1.5" /> Actualiser mon statut
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition touch-btn"
            >
              <i className="fa-solid fa-right-from-bracket mr-1.5" /> Se déconnecter
            </button>
          </div>
        </div>
      </div>

      {/* ÉCRAN D'ISOLATION POUR COMPTE INTERPRÈTE */}
      <div
        id="interpreter-redirect-screen"
        className="hidden min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-[#090b10] via-[#1a1510] to-[#090b10]"
      >
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-amber-500/25 p-6 sm:p-8 space-y-5 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl overflow-hidden border-2 border-amber-400/75 shadow-lg bg-slate-950 mx-auto">
            <img
              src="/assets/aistudio/Gemini_Generated_Image_j8creuj8creuj8cr_0e5aae6b.jpeg"
              alt="MedObs Interprète"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-extrabold text-slate-900">
              Espace Interprète Cloisonné
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Votre compte possède le rôle <strong>Interprète</strong>. Par confidentialité médicale, l&apos;accès aux dossiers patients et à l&apos;annuaire est strictement désactivé ici.
            </p>
          </div>
          <div className="space-y-2.5">
            <a
              href="/interprete.html"
              className="w-full py-3 px-4 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-sm shadow-lg flex items-center justify-center gap-2 transition touch-btn"
            >
              <i className="fa-solid fa-arrow-up-right-from-square" /> Ouvrir l&apos;interface Interprète isolée
            </a>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition touch-btn"
            >
              <i className="fa-solid fa-right-from-bracket mr-1.5" /> Se déconnecter
            </button>
          </div>
        </div>
      </div>

      {/* APPLICATION PRINCIPALE */}
      <div id="app-container" className="hidden min-h-screen flex flex-col pb-24">
        {/* Top Header */}
        <header className="medobs-header bg-medical-700 text-white sticky top-0 z-30 border-b border-white/10 shadow-xs">
          <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/assets/aistudio/Gemini_Generated_Image_j8creuj8creuj8cr_0e5aae6b.jpeg"
                alt="MedObs"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-amber-400/70 shrink-0 bg-slate-950"
              />
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-base tracking-tight whitespace-nowrap">MedObs</span>
                <span className="text-white/35 text-xs hidden sm:inline" aria-hidden="true">·</span>
                <span
                  id="sync-status"
                  className="text-[11px] text-emerald-200 font-medium whitespace-nowrap truncate"
                >
                  Actif
                </span>
                <span
                  id="header-role-pill"
                  className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white/10 text-sky-100 whitespace-nowrap"
                >
                  Utilisateur
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                id="header-admin-alert-pill"
                onClick={() => openAdminView()}
                className="hidden px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] transition touch-btn whitespace-nowrap"
                title="Nouvelles demandes d'accès en attente"
              >
                0 demande
              </button>
              <div id="header-tools-wrap" className="relative">
                <button
                  type="button"
                  id="header-tools-btn"
                  aria-expanded="false"
                  aria-haspopup="true"
                  aria-label="Menu principal"
                  onClick={() => toggleHeaderToolsMenu()}
                  className="w-10 h-10 rounded-xl bg-white/12 hover:bg-white/20 text-white flex items-center justify-center transition touch-btn"
                  title="Menu principal"
                >
                  <i className="fa-solid fa-bars text-base" />
                </button>
                <div
                  id="header-tools-menu"
                  className="hidden absolute right-0 mt-2 w-72 max-h-[82vh] overflow-y-auto bg-white text-slate-800 rounded-2xl shadow-xl border border-slate-200/90 py-2 z-50"
                >
                  <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400">
                    Outils cliniques
                  </div>
                  <button
                    type="button"
                    id="header-calc-btn"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      openCalculatorInFullView('adiva');
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-between gap-2 transition"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <i className="fa-solid fa-calculator text-medical-600 w-4 text-center shrink-0" />
                      <span className="truncate">ScoreMed</span>
                    </span>
                    <span className="text-[11px] font-medium text-slate-400 tabular-nums shrink-0">
                      {ALL_CALCULATORS.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      openCalculatorInFullView('adiva');
                    }}
                    className="w-full text-left px-3.5 py-1.5 hover:bg-slate-50 text-slate-600 font-medium text-xs flex items-center gap-2.5 transition"
                  >
                    <i className="fa-solid fa-syringe text-sky-600 w-4 text-center shrink-0" />
                    <span className="truncate">Score A-DIVA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      openCalculatorInFullView('valeurs_bio');
                    }}
                    className="w-full text-left px-3.5 py-1.5 hover:bg-slate-50 text-slate-600 font-medium text-xs flex items-center gap-2.5 transition"
                  >
                    <i className="fa-solid fa-flask-vial text-emerald-600 w-4 text-center shrink-0" />
                    <span className="truncate">Valeurs biologiques</span>
                  </button>
                  <button
                    type="button"
                    id="header-bilingual-btn"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      openBilingualOdView('vocale');
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-between gap-2 transition"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <i className="fa-solid fa-microphone-lines text-rose-600 w-4 text-center shrink-0" />
                      <span className="truncate">Interrogatoire &amp; Micro</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      <span
                        id="header-bilingual-interp-badge"
                        className="hidden px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold"
                      />
                      <span className="text-[11px] font-medium text-slate-400">MG ↔ FR</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    id="header-library-btn"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      openLibraryView();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-between gap-2 transition"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <i className="fa-solid fa-book-bookmark text-emerald-600 w-4 text-center shrink-0" />
                      <span className="truncate">Bibliothèque &amp; OD JSON</span>
                    </span>
                    <span className="text-[11px] font-medium text-slate-400 shrink-0">
                      Public · Perso
                    </span>
                  </button>

                  <div className="my-1.5 border-t border-slate-100" />
                  <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400">
                    Service &amp; Réseau
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      switchView('stages');
                    }}
                    id="header-stage-btn"
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-800 font-medium text-xs flex items-center justify-between gap-2 transition"
                    title="Changer de stage ou voir les collègues dans le même service"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <i className="fa-solid fa-stethoscope text-medical-600 w-4 text-center shrink-0" />
                      <span className="truncate">
                        Stage : <strong id="header-stage-label" className="font-semibold text-slate-900">Psychiatrie</strong>
                      </span>
                    </span>
                    <i className="fa-solid fa-chevron-right text-[10px] text-slate-300 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      openFriendsView();
                    }}
                    id="header-friends-btn"
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-800 font-medium text-xs flex items-center justify-between gap-2 transition"
                    title="Ouvrir l'interface Amis, En ligne & Annuaire Firebase"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <i className="fa-solid fa-user-group text-emerald-600 w-4 text-center shrink-0" />
                      <span>Amis &amp; Annuaire</span>
                    </span>
                    <span
                      id="header-friends-online-count"
                      className="text-[11px] font-semibold text-slate-500 tabular-nums"
                    >
                      0
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      openGroupsModal();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-800 font-medium text-xs flex items-center justify-between gap-2 transition"
                    title="Groupes & Messagerie"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <i className="fa-solid fa-users text-teal-600 w-4 text-center shrink-0" />
                      <span>Groupes &amp; Messagerie</span>
                    </span>
                    <span
                      id="header-messenger-badge"
                      className="hidden bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums"
                    >
                      0
                    </span>
                  </button>
                  <button
                    type="button"
                    id="header-admin-btn"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      openAdminView();
                    }}
                    className="hidden w-full text-left px-3.5 py-2 hover:bg-indigo-50 text-indigo-900 font-semibold text-xs flex items-center justify-between gap-2 transition"
                    title="Valider ou refuser les nouveaux comptes"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <i className="fa-solid fa-user-shield text-indigo-600 w-4 text-center shrink-0" />
                      <span>Administration</span>
                    </span>
                    <span
                      id="header-admin-badge"
                      className="hidden bg-amber-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums"
                    >
                      0
                    </span>
                  </button>
                  <a
                    id="header-interpreter-portal-btn"
                    href="/interprete.html"
                    onClick={() => toggleHeaderToolsMenu(false)}
                    className="hidden w-full text-left px-3.5 py-2 hover:bg-amber-50 text-amber-900 font-semibold text-xs flex items-center justify-between gap-2 transition"
                    title="Ouvrir l'interface dédiée des interprètes"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <i className="fa-solid fa-headset text-amber-600 w-4 text-center shrink-0" />
                      <span>Espace Interprète</span>
                    </span>
                    <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-amber-600 shrink-0" />
                  </a>

                  <div className="my-1.5 border-t border-slate-100" />
                  <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400">
                    Préférences &amp; Compte
                  </div>
                  <button
                    type="button"
                    id="header-settings-btn"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      openSettingsView(false, 'menu');
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-800 font-medium text-xs flex items-center gap-2.5 transition"
                  >
                    <i className="fa-solid fa-sliders text-blue-600 w-4 text-center shrink-0" />
                    <span>Paramètres</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleThemeMode()}
                    id="header-theme-btn"
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-800 font-medium text-xs flex items-center gap-2.5 transition"
                    title="Basculer thème clair / sombre"
                  >
                    <i id="header-theme-icon" className="fa-solid fa-moon text-indigo-600 w-4 text-center" />
                    <span id="header-theme-label">Passer en thème sombre</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      openAccountModal();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-800 font-medium text-xs flex items-center gap-2.5 transition"
                    title="Gérer le compte, mot de passe et e-mail de secours"
                  >
                    <i className="fa-solid fa-user-gear text-slate-600 w-4 text-center shrink-0" />
                    <span id="header-account-label" className="truncate">
                      Compte
                    </span>
                  </button>
                  <PWAInstallButton variant="menu" />
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      toggleHeaderToolsMenu(false);
                      void handleLogout();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-rose-700 font-semibold text-xs flex items-center gap-2.5 transition"
                    title="Déconnexion"
                  >
                    <i className="fa-solid fa-right-from-bracket w-4 text-center shrink-0" />
                    <span>Déconnexion</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-5xl w-full mx-auto p-3 sm:p-5 space-y-4">
          {/* VUE ACCUEIL : SÉLECTION DU STAGE & ÉTUDIANTS DANS LE SERVICE */}
          <section id="view-stages" className="space-y-4">
            {/* ACCÈS RAPIDE SCOREMED & BIBLIOTHÈQUE */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:px-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-medical-700 flex items-center justify-center text-base shrink-0">
                  <i className="fa-solid fa-calculator" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900">ScoreMed · Calculateurs cliniques</div>
                  <div className="text-xs text-slate-500 truncate">
                    A-DIVA et {ALL_CALCULATORS.length} scores médicaux &amp; valeurs biologiques
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openCalculatorInFullView('adiva')}
                className="px-4 py-2 rounded-xl bg-medical-600 hover:bg-medical-700 text-white font-semibold text-xs whitespace-nowrap shrink-0 touch-btn"
              >
                Ouvrir <i className="fa-solid fa-arrow-right ml-1" />
              </button>
            </div>

            {/* CARTE PRINCIPALE DU STAGE ACTIF */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 divide-y divide-slate-100">
              <div className="pb-3.5 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    Stage hospitalier
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Service actif, dates de stage et accès direct aux dossiers.
                  </p>
                </div>
                <span
                  id="stage-schedule-status-badge"
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 whitespace-nowrap"
                >
                  Dates non définies
                </span>
              </div>

              <div className="py-3.5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div
                      id="stage-active-eyebrow"
                      className="text-[11px] font-semibold text-medical-700"
                    >
                      Service sélectionné
                    </div>
                    <h3 id="stage-active-title" className="text-lg font-bold text-slate-900">
                      Psychiatrie
                    </h3>
                    <p id="stage-active-desc" className="text-xs text-slate-500 mt-0.5" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => switchView('rooms')}
                      className="px-3.5 py-2 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-semibold whitespace-nowrap touch-btn"
                    >
                      <i className="fa-solid fa-bed-pulse mr-1.5" /> Salles &amp; Lits
                    </button>
                    <button
                      type="button"
                      onClick={() => switchView('list')}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold whitespace-nowrap touch-btn"
                    >
                      <i className="fa-solid fa-list-ul mr-1.5" /> Patients
                    </button>
                    <button
                      type="button"
                      onClick={() => startNewPatient()}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold whitespace-nowrap touch-btn"
                    >
                      <i className="fa-solid fa-plus mr-1.5" /> Nouveau
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-2">
                  <div id="stage-pediatrie-subpole-wrap" className="hidden sm:col-span-3">
                    <label className="block font-semibold text-slate-600 mb-1">Secteur Pédiatrie</label>
                    <select
                      id="stage-pediatrie-subpole"
                      defaultValue="pediatrie_generale"
                      className="w-full p-2 border border-slate-200 rounded-xl bg-slate-50 font-medium outline-none"
                    >
                      <option value="neonat">Néonatologie</option>
                      <option value="pediatrie_generale">Pédiatrie générale</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-semibold text-slate-600 mb-1">Début de stage</label>
                    <input
                      type="date"
                      id="stage-start-date"
                      className="w-full p-2 border border-slate-200 rounded-xl bg-slate-50 font-medium outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-semibold text-slate-600 mb-1">Fin de stage</label>
                    <input
                      type="date"
                      id="stage-end-date"
                      className="w-full p-2 border border-slate-200 rounded-xl bg-slate-50 font-medium outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <button
                      type="button"
                      id="stage-save-dates-btn"
                      onClick={() => void saveStageDatesFromUI()}
                      className="w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold whitespace-nowrap touch-btn"
                    >
                      <i className="fa-solid fa-check mr-1.5" /> Valider stage &amp; dates
                    </button>
                  </div>
                </div>
              </div>

              {/* BANNIÈRE STAGE VERROUILLÉ */}
              <div
                id="stage-locked-banner"
                className="hidden pt-3.5 flex flex-wrap items-center justify-between gap-2.5 text-xs"
              >
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="font-semibold text-amber-800 flex items-center gap-1.5">
                    <i className="fa-solid fa-lock text-amber-600" />
                    <span>
                      Stage verrouillé sur <span id="stage-locked-name">Psychiatrie</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Pour changer de service tout en conservant vos dossiers, gérez le retrait dans Paramètres.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openSettingsView(false, 'stage')}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs whitespace-nowrap shrink-0 touch-btn"
                >
                  Gérer dans Paramètres
                </button>
              </div>

              <div id="stages-personalized-wrapper" className="pt-3.5 space-y-1.5 text-xs">
                <div className="font-semibold text-slate-600">Services personnalisés :</div>
                <div id="stages-personalized-summary" className="flex flex-wrap gap-1.5" />
              </div>
            </div>

            {/* ÉTUDIANTS DANS LE MÊME SERVICE EN CE MOMENT */}
            <details className="med-accordion bg-white rounded-2xl border border-slate-200 text-xs" open>
              <summary className="px-4 py-3.5 flex items-center justify-between gap-2">
                <span id="stage-peers-title" className="font-bold text-sm text-slate-800 flex items-center gap-2">
                  <i className="fa-solid fa-user-graduate text-emerald-600" />
                  <span>Étudiants dans ce service</span>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    id="stage-peers-count"
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 tabular-nums"
                  >
                    0 présent(s)
                  </span>
                  <i className="fa-solid fa-chevron-down accordion-chevron text-slate-400 text-xs" />
                </div>
              </summary>
              <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-2.5">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void refreshFirebaseDirectory()}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px]"
                  >
                    <i className="fa-solid fa-rotate mr-1" /> Actualiser
                  </button>
                </div>
                <div id="stage-same-service-list" className="space-y-2" />
              </div>
            </details>

            {/* GRILLE DES 9 SPÉCIALITÉS DE STAGE (masquée si un stage est validé) */}
            <div id="stages-catalog-wrapper" className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-500 px-1">
                Autres services hospitaliers (9 spécialités)
              </h3>
              <div id="stages-catalog-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3" />
            </div>

            {/* HISTORIQUE DES STAGES & CAS CONSERVÉS PAR PÉRIODE */}
            <details className="med-accordion bg-white rounded-2xl border border-slate-200 text-xs">
              <summary className="px-4 py-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <i className="fa-solid fa-clock-rotate-left text-indigo-600" />
                    <span>Historique de mes stages</span>
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-slate-400 hidden sm:inline">Dossiers archivés</span>
                  <i className="fa-solid fa-chevron-down accordion-chevron text-slate-400 text-xs" />
                </div>
              </summary>
              <div className="px-4 pb-4 pt-3 border-t border-slate-100">
                <div id="stages-history-list" className="space-y-2" />
              </div>
            </details>
          </section>

          {/* VUE SCOREMED : CALCULATEURS CLINIQUES & SCORES MÉDICAUX */}
          <section id="view-calculators" className="hidden space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                    <i className="fa-solid fa-calculator text-medical-600" />
                    <span>ScoreMed</span>
                    <span id="calc-catalog-count" className="text-xs font-medium text-slate-400 tabular-nums">
                      · {ALL_CALCULATORS.length} scores
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Outil d&apos;aide au calcul clinique (ne remplace pas le jugement médical).
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    id="calc-return-obs-btn"
                    onClick={() => returnFromCalculatorsView()}
                    className="hidden px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold whitespace-nowrap touch-btn"
                  >
                    <i className="fa-solid fa-arrow-left mr-1" /> Retour à l&apos;obs.
                  </button>
                  <button
                    type="button"
                    onClick={() => switchView('stages')}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold whitespace-nowrap touch-btn"
                  >
                    <i className="fa-solid fa-house mr-1" /> Accueil
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                  <input
                    type="text"
                    id="calc-search-input"
                    onInput={(e) => handleFullCalcSearchInput(e.currentTarget.value)}
                    placeholder="Rechercher un score (ex: A-DIVA, sepsis, QTc)..."
                    className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white text-xs outline-none focus:ring-2 focus:ring-medical-500"
                  />
                </div>
                <button
                  type="button"
                  id="calc-sort-alpha-btn"
                  onClick={() => toggleFullCalcAlphaSort()}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold shrink-0 touch-btn"
                >
                  <i className="fa-solid fa-arrow-down-a-z mr-1" /> A → Z
                </button>
              </div>

              <div id="calc-categories-bar" className="flex flex-wrap gap-1.5" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div
                id="calc-catalog-list"
                className="lg:col-span-5 space-y-2 max-h-[65vh] overflow-y-auto pr-1"
              />
              <div id="calc-active-detail" className="lg:col-span-7" />
            </div>
          </section>

          {/* VUE OUTIL : INTERROGATOIRE BILINGUE (MG ↔ FR) & STUDIO VOCAL */}
          <section id="view-bilingual-od" className="hidden space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <i className="fa-solid fa-microphone-lines text-rose-600" />
                  <span>Interrogatoire Bilingue (MG ↔ FR)</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Dictée vocale éphémère, traduction malgache ↔ français et questions d&apos;orientation diagnostique.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  id="bilingual-od-return-obs-btn"
                  onClick={() => returnFromBilingualOdView()}
                  className="hidden px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold whitespace-nowrap touch-btn"
                >
                  <i className="fa-solid fa-arrow-left mr-1" /> Retour à l&apos;obs.
                </button>
                <button
                  type="button"
                  onClick={() => switchView('stages')}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold whitespace-nowrap touch-btn"
                >
                  <i className="fa-solid fa-house mr-1" /> Accueil
                </button>
              </div>
            </div>

            <div id="bilingual-od-container" />
          </section>

          {/* VUE 0 : SALLES & LITS */}
          <section id="view-rooms" className="hidden space-y-4">
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                    Salles &amp; Lits
                  </h2>
                  <p id="rooms-today-label" className="text-xs text-slate-500">
                    Tournée du jour
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    id="rooms-stats-badge"
                    className="tabular-nums text-[11px] font-semibold px-2.5 py-1 rounded-md bg-sky-50 text-medical-700"
                  >
                    0 / 0 validés
                  </span>
                  <div className="flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setRoomFilter('all')}
                      id="rflt-all"
                      className="px-2.5 py-1 rounded-lg bg-white text-slate-800 shadow-xs"
                    >
                      Tous
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomFilter('pending')}
                      id="rflt-pending"
                      className="px-2.5 py-1 rounded-lg text-slate-600"
                    >
                      À faire
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomFilter('done')}
                      id="rflt-done"
                      className="px-2.5 py-1 rounded-lg text-slate-600"
                    >
                      Validés
                    </button>
                  </div>
                </div>
              </div>

              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div id="rooms-progress-bar" className="h-full bg-emerald-500 transition-all duration-300 w-0" />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-0.5">
                <div className="relative flex-1">
                  <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                  <input
                    type="text"
                    id="room-search-input"
                    onInput={() => renderRoomsView()}
                    placeholder="Filtrer par salle, lit ou patient..."
                    className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white text-xs outline-none focus:border-medical-500 transition"
                  />
                </div>
              </div>

              <details className="med-accordion border-t border-slate-100 pt-2.5">
                <summary className="flex items-center justify-between py-1 text-xs font-semibold text-slate-600 hover:text-slate-900">
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-plus-circle text-medical-600" />
                    <span>Gérer les salles &amp; ajouter des lits</span>
                  </span>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron" />
                </summary>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 pt-3 text-xs">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      id="new-room-name-input"
                      placeholder="Nouvelle salle (ex: Salle C)..."
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500"
                    />
                    <button
                      type="button"
                      onClick={() => createRoomFromUI()}
                      className="px-3 py-2 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-semibold shrink-0 touch-btn"
                    >
                      <i className="fa-solid fa-plus mr-1" /> Salle
                    </button>
                  </div>

                  <div className="flex gap-1.5">
                    <select
                      id="bed-target-room-select"
                      className="px-2.5 py-2 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold outline-none"
                    />
                    <input
                      type="text"
                      id="new-bed-name-input"
                      placeholder="Nom lit (ex: Lit 5)..."
                      className="flex-1 px-2.5 py-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => addBedToRoomFromUI()}
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shrink-0 touch-btn"
                    >
                      <i className="fa-solid fa-bed mr-1" /> + Lit
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => addQuickNumberedBeds()}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold touch-btn"
                  >
                    <i className="fa-solid fa-layer-group mr-1.5 text-medical-600" /> + Lits 1..5 rapides
                  </button>
                </div>
              </details>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div id="rooms-list-container" className="lg:col-span-5 space-y-3" />

              <div className="lg:col-span-7 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 min-h-[340px]">
                <div id="room-empty-state" className="text-center py-14 text-slate-400 text-xs space-y-2.5">
                  <i className="fa-solid fa-bed text-3xl text-slate-300" />
                  <p>Sélectionnez un lit à gauche pour consulter ou rédiger l&apos;évolution du patient.</p>
                </div>

                <div id="room-free-bed-panel" className="hidden space-y-4 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span id="free-bed-title" className="font-bold text-sm text-slate-900">
                        Lit
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                        Lit libre — Rédaction directe
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void openFullFormForSelectedBed()}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold touch-btn"
                    >
                      <i className="fa-solid fa-up-right-from-square mr-1" /> Fiche complète
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Associer un patient existant à ce lit (optionnel)
                    </label>
                    <select
                      id="free-bed-existing-patient"
                      onChange={() => prefillExistingPatientForBed()}
                      className="w-full p-2 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold"
                    >
                      <option value="">-- Nouveau dossier patient sur ce lit --</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input type="text" id="free-bed-anon-code" placeholder="Réf. anonyme (ex: PAT-01)" className="col-span-2 p-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white font-semibold outline-none" />
                    <input type="text" id="free-bed-age" placeholder="Âge (ex: 28 ans)" className="p-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none" />
                    <select id="free-bed-sexe" defaultValue="M" className="p-2 border border-slate-200 rounded-xl bg-slate-50/70">
                      <option value="M">Homme (M)</option>
                      <option value="F">Femme (F)</option>
                    </select>
                  </div>

                  <input
                    type="text"
                    id="free-bed-motif"
                    placeholder="Motif d'hospitalisation / diagnostic..."
                    className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white font-semibold outline-none"
                  />

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Évolution / Notes cliniques du jour
                    </label>
                    <textarea
                      id="free-bed-notes"
                      rows={4}
                      placeholder="Rédigez ici l'évolution du jour, l'examen mental/physique ou les éléments d'observation..."
                      className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Traitement / Conduite à tenir (CAT)
                    </label>
                    <input
                      type="text"
                      id="free-bed-cat"
                      placeholder="ex: Poursuite traitement, surveillance..."
                      className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void saveBedDraftPatient(false)}
                      className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-xs touch-btn"
                    >
                      <i className="fa-solid fa-check mr-1" /> Enregistrer sur ce lit
                    </button>
                    <button
                      type="button"
                      onClick={() => void saveBedDraftPatient(true)}
                      className="px-3.5 py-2.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-semibold shadow-xs touch-btn"
                    >
                      Enregistrer &amp; Ouvrir fiche
                    </button>
                    <button
                      type="button"
                      onClick={() => void openFreeBedPresentation()}
                      className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold touch-btn"
                    >
                      Présentation
                    </button>
                  </div>
                </div>

                <div id="room-detail-panel" className="hidden space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 id="room-ws-title" className="text-base font-bold text-slate-900">
                          Patient
                        </h3>
                        <span
                          id="room-ws-status"
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800"
                        >
                          En attente
                        </span>
                        <span
                          id="room-ws-outcome-badge"
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 text-medical-700"
                        >
                          Hospitalisé
                        </span>
                      </div>
                      <p id="room-ws-motif" className="text-xs text-slate-500 mt-0.5">
                        Motif
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs">
                      <input
                        type="text"
                        id="room-ws-salle"
                        placeholder="Salle"
                        className="w-24 px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold"
                      />
                      <input
                        type="text"
                        id="room-ws-lit"
                        placeholder="Lit"
                        className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => void saveRoomBedFromPanel()}
                        className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold touch-btn"
                        title="Enregistrer Salle / Lit"
                      >
                        <i className="fa-solid fa-floppy-disk" />
                      </button>
                    </div>
                  </div>

                  {/* STATUT & SORTIE DU PATIENT (EXEAT / DÉCHARGE / FUITE) */}
                  <div className="border-t border-slate-100 pt-3 space-y-2.5 text-xs">
                    <div className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <i className="fa-solid fa-door-open text-amber-600" />
                      <span>Statut / Sortie du patient (Exeat · Décharge · Fuite)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <select
                        id="room-ws-patient-status"
                        defaultValue="hospitalise"
                        className="sm:col-span-4 p-2 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold"
                      >
                        <option value="hospitalise">Hospitalisé (En cours)</option>
                        <option value="exeat">Exeat (Sortie autorisée)</option>
                        <option value="decharge">Décharge (Contre avis)</option>
                        <option value="fuite">Fuite / Fugue</option>
                      </select>
                      <input
                        type="date"
                        id="room-ws-status-date"
                        className="sm:col-span-3 p-2 border border-slate-200 rounded-xl bg-slate-50/70"
                      />
                      <input
                        type="text"
                        id="room-ws-status-note"
                        placeholder="Motif / observations de sortie..."
                        className="sm:col-span-5 p-2 border border-slate-200 rounded-xl bg-slate-50/70"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void saveRoomPatientStatus(false)}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold touch-btn"
                      >
                        <i className="fa-solid fa-check mr-1" /> Enregistrer statut
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveRoomPatientStatus(true)}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-semibold touch-btn"
                      >
                        <i className="fa-solid fa-bed mr-1" /> Enregistrer &amp; Libérer le lit
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => goToEvolutionEntryForSelectedBed()}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-xs touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-pen-to-square" /> Rédiger / Valider Évolution du Jour
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToEditorTemplate('obs')}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold touch-btn"
                    >
                      Fiche Observation
                    </button>
                    <button
                      type="button"
                      onClick={() => openRoomPresentation()}
                      className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold touch-btn"
                    >
                      <i className="fa-solid fa-display mr-1" /> Présentation
                    </button>
                  </div>

                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <i className="fa-solid fa-clock-rotate-left text-medical-600 mr-1" /> Évolutions (Plus récente en haut)
                    </h4>
                    <div id="room-retrograde-evos" className="space-y-2 max-h-60 overflow-y-auto pr-1" />
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                        <i className="fa-solid fa-file-lines mr-1" /> Observation Complète (A → Z)
                      </h4>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyRoomObservationAtoZ()}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold"
                        >
                          <i className="fa-regular fa-copy mr-1" /> Copier
                        </button>
                        <button
                          type="button"
                          onClick={() => exportRoomObservationWord()}
                          className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-semibold"
                        >
                          <i className="fa-solid fa-file-word mr-1" /> Word
                        </button>
                      </div>
                    </div>
                    <div
                      id="room-full-obs-text"
                      className="p-3 rounded-xl bg-slate-50/70 border border-slate-200 text-xs font-mono whitespace-pre-line max-h-56 overflow-y-auto text-slate-700"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* VUE 1 : LISTE DES PATIENTS */}
          <section id="view-list" className="hidden space-y-3.5">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">Patients</h2>
                  <span
                    id="patients-stage-label"
                    className="text-[11px] bg-sky-50 text-medical-700 font-semibold px-2 py-0.5 rounded-md"
                  >
                    Psychiatrie
                  </span>
                  <span
                    id="patient-count"
                    className="tabular-nums text-[11px] bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded-md"
                  >
                    0
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 sm:w-64">
                    <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                    <input
                      type="text"
                      id="search-patient"
                      onInput={() => renderPatientsList()}
                      placeholder="Rechercher nom, motif, sortie..."
                      className="w-full pl-8 pr-3 py-2 bg-slate-100/80 focus:bg-white border border-transparent focus:border-medical-500 rounded-xl text-xs outline-none transition"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => startNewPatient()}
                    className="bg-medical-600 hover:bg-medical-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs touch-btn shrink-0"
                  >
                    <i className="fa-solid fa-plus" />
                    <span>Nouveau</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    id="pat-flt-all"
                    onClick={() => setPatientStatusFilter('all')}
                    className="px-2.5 py-1 rounded-lg bg-white text-slate-900 font-bold shadow-xs"
                  >
                    Tous
                  </button>
                  <button
                    type="button"
                    id="pat-flt-hospitalise"
                    onClick={() => setPatientStatusFilter('hospitalise')}
                    className="px-2.5 py-1 rounded-lg text-slate-600 font-semibold hover:text-slate-900"
                  >
                    Hospitalisés
                  </button>
                  <button
                    type="button"
                    id="pat-flt-exeat"
                    onClick={() => setPatientStatusFilter('exeat')}
                    className="px-2.5 py-1 rounded-lg text-slate-600 font-semibold hover:text-slate-900"
                  >
                    Exeat
                  </button>
                  <button
                    type="button"
                    id="pat-flt-decharge"
                    onClick={() => setPatientStatusFilter('decharge')}
                    className="px-2.5 py-1 rounded-lg text-slate-600 font-semibold hover:text-slate-900"
                  >
                    Décharge
                  </button>
                  <button
                    type="button"
                    id="pat-flt-fuite"
                    onClick={() => setPatientStatusFilter('fuite')}
                    className="px-2.5 py-1 rounded-lg text-slate-600 font-semibold hover:text-slate-900"
                  >
                    Fuite
                  </button>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    id="pat-scope-stage"
                    onClick={() => setPatientStageScope('stage')}
                    className="px-2.5 py-1 rounded-lg bg-medical-600 text-white font-bold shadow-xs"
                  >
                    Ce service
                  </button>
                  <button
                    type="button"
                    id="pat-scope-all"
                    onClick={() => setPatientStageScope('all')}
                    className="px-2.5 py-1 rounded-lg text-slate-600 font-semibold"
                  >
                    Historique tous stages
                  </button>
                </div>
              </div>

              <div
                id="patients-history-stage-bar"
                className="hidden flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-xs"
              />
            </div>

            <div id="patients-container" className="space-y-2.5" />

            <div
              id="records-manager-panel"
              className="hidden bg-white p-4 sm:p-5 rounded-2xl border border-medical-200 shadow-sm space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div>
                  <h3 id="mgr-patient-title" className="font-bold text-sm text-slate-900">
                    Gestion des enregistrements
                  </h3>
                  <p id="mgr-patient-meta" className="text-[11px] text-slate-500" />
                </div>
                <button
                  type="button"
                  onClick={() => closeRecordsManager()}
                  className="text-slate-400 hover:text-slate-700 text-base"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  id="mgr-edit-obs-btn"
                  className="px-3.5 py-1.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-semibold touch-btn"
                >
                  <i className="fa-solid fa-pen-to-square mr-1" /> Modifier l&apos;observation
                </button>
                <button
                  type="button"
                  id="mgr-sync-btn"
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold touch-btn"
                >
                  <i className="fa-solid fa-cloud-arrow-up mr-1" /> Synchroniser
                </button>
              </div>

              {/* STATUT / SORTIE DU PATIENT (EXEAT / DÉCHARGE / FUITE) */}
              <div className="border-t border-slate-100 pt-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <i className="fa-solid fa-person-walking-arrow-right text-amber-600" />
                    <span>Gestion de sortie / statut</span>
                  </span>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => applyQuickManagerStatus('hospitalise')}
                      className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold text-[11px]"
                    >
                      Hospitalisé
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuickManagerStatus('exeat')}
                      className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-[11px]"
                    >
                      Exeat
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuickManagerStatus('decharge')}
                      className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-[11px]"
                    >
                      Décharge
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuickManagerStatus('fuite')}
                      className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 font-semibold text-[11px]"
                    >
                      Fuite
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    id="mgr-patient-status"
                    defaultValue="hospitalise"
                    className="sm:col-span-4 p-2 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold"
                  >
                    <option value="hospitalise">Hospitalisé (En cours)</option>
                    <option value="exeat">Exeat (Sortie autorisée)</option>
                    <option value="decharge">Décharge (Contre avis médical)</option>
                    <option value="fuite">Fuite / Fugue du patient</option>
                  </select>
                  <input
                    type="date"
                    id="mgr-status-date"
                    className="sm:col-span-3 p-2 border border-slate-200 rounded-xl bg-slate-50/70"
                  />
                  <input
                    type="text"
                    id="mgr-status-note"
                    placeholder="Précisions (ordonnance, décharge signée, circonstances fugue...)"
                    className="sm:col-span-5 p-2 border border-slate-200 rounded-xl bg-slate-50/70"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void saveManagerPatientOutcome(false)}
                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold touch-btn"
                  >
                    <i className="fa-solid fa-check mr-1" /> Enregistrer le statut
                  </button>
                  <button
                    type="button"
                    id="mgr-release-bed-btn"
                    onClick={() => void saveManagerPatientOutcome(true)}
                    className="hidden px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-semibold touch-btn"
                  >
                    <i className="fa-solid fa-bed mr-1" /> Enregistrer &amp; Libérer le lit
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-1.5">
                <div className="font-semibold text-slate-700">
                  Évolutions enregistrées (modifier ou supprimer)
                </div>
                <div id="mgr-evolutions-list" className="space-y-1.5 max-h-48 overflow-y-auto" />
              </div>

              <div
                id="mgr-evo-edit-box"
                className="hidden p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2"
              >
                <div className="font-bold text-amber-900">Modifier l&apos;évolution sélectionnée</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    id="mgr-edit-evo-jour"
                    placeholder="Jour (ex: J3)"
                    className="p-2 border rounded-lg bg-white"
                  />
                  <input
                    type="text"
                    id="mgr-edit-evo-resume"
                    placeholder="Résumé synthétique"
                    className="p-2 border rounded-lg bg-white"
                  />
                </div>
                <textarea
                  id="mgr-edit-evo-pres"
                  rows={3}
                  placeholder="Texte de l'évolution..."
                  className="w-full p-2 border rounded-lg bg-white font-mono"
                />
                <input
                  type="text"
                  id="mgr-edit-evo-cat"
                  placeholder="CAT / Traitement"
                  className="w-full p-2 border rounded-lg bg-white"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void saveEditedEvolution()}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold"
                  >
                    Enregistrer la modification
                  </button>
                  <button
                    type="button"
                    onClick={() => cancelEditEvolution()}
                    className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg font-bold"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* VUE 2 : FICHE PATIENT */}
          <section id="view-form" className="hidden space-y-4">
            <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => switchView('list')}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 touch-btn"
                  title="Retour aux patients"
                >
                  <i className="fa-solid fa-arrow-left text-xs" />
                </button>
                <div className="min-w-0">
                  <h2 id="display-patient-name" className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    Nouveau Patient
                  </h2>
                  <p id="display-patient-info" className="text-[11px] text-slate-500 truncate">
                    Observation clinique &amp; suivi
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  id="form-patient-outcome-badge"
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 text-sky-700"
                >
                  Hospitalisé
                </span>
                <span
                  id="form-save-status-badge"
                  className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-500"
                >
                  Brouillon
                </span>
                <button
                  type="button"
                  onClick={() => void saveCurrentPatient(false)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold touch-btn flex items-center gap-1.5"
                >
                  <i className="fa-solid fa-floppy-disk" />
                  <span>Enregistrer</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyObservationForAI()}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1 touch-btn"
                  title="Copier l'observation pour coller dans une IA externe"
                >
                  <i className="fa-solid fa-robot text-indigo-600" />
                  <span className="hidden sm:inline">Copier IA</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/70 text-xs font-semibold">
              <button
                type="button"
                onClick={() => switchFormTab('obs')}
                id="tab-btn-obs"
                className="py-2 px-2 rounded-lg bg-white text-slate-900 shadow-xs flex items-center justify-center gap-1.5 transition leading-normal"
              >
                <i className="fa-solid fa-file-medical text-medical-600" />
                <span>Observation</span>
              </button>
              <button
                type="button"
                onClick={() => switchFormTab('evo')}
                id="tab-btn-evo"
                className="py-2 px-2 rounded-lg text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 transition leading-normal"
              >
                <i className="fa-solid fa-chart-line" />
                <span>
                  Évolutions (<span id="evo-count">0</span>)
                </span>
              </button>
              <button
                type="button"
                onClick={() => switchFormTab('presentation')}
                id="tab-btn-presentation"
                className="py-2 px-2 rounded-lg text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 transition leading-normal"
              >
                <i className="fa-solid fa-display" />
                <span>Présentation</span>
              </button>
            </div>

            {/* TAB 1: OBSERVATION MÉDICALE */}
            <div id="tab-content-obs" className="space-y-3">
              {/* NOTES LIBRES / BROUILLON (TOUT EN HAUT — INJECTION LOCALE OU IA) */}
              <div className="bg-white p-4 rounded-2xl border border-medical-200 shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label
                    htmlFor="obs-quick-bilingual-draft"
                    className="text-xs font-bold text-slate-900 flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-pen-to-square text-medical-600" /> Notes libres / Brouillon (MG ou FR)
                  </label>
                  <span className="text-[11px] text-slate-400">
                    Saisie libre · injection locale ou IA dans l&apos;observation
                  </span>
                </div>
                <textarea
                  id="obs-quick-bilingual-draft"
                  rows={3}
                  placeholder="Saisissez librement vos notes rapides ou réponses du patient (malgache ou français)..."
                  className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50/60 focus:bg-white text-xs leading-relaxed outline-none focus:ring-2 focus:ring-medical-500/20"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      id="obs-open-voice-studio-btn"
                      onClick={() => openBilingualOdView('vocale')}
                      className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold touch-btn flex items-center gap-1.5"
                      title="Ouvrir l'interface de rédaction par micro avec transcription et traductions MG ↔ FR"
                    >
                      <i className="fa-solid fa-microphone" />
                      <span>Micro &amp; Traductions (MG ↔ FR)</span>
                      <span
                        id="obs-bilingual-interp-badge"
                        className="hidden px-1.5 py-0.5 rounded-full bg-emerald-300 text-slate-950 text-[10px] font-bold"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => openBilingualOdView('texte')}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-language text-medical-600" />
                      <span>Questions OD &amp; ATCD</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => injectQuickDraftDirectly()}
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold touch-btn flex items-center gap-1.5"
                      title="Injecter directement le brouillon dans les champs sans IA"
                    >
                      <i className="fa-solid fa-file-import" />
                      <span>Injecter (Local)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void injectQuickDraftWithAI()}
                      className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold touch-btn flex items-center gap-1.5"
                      title="Structurer, nettoyer et injecter via l'IA dans l'observation"
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" />
                      <span>Injecter via IA</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* MODÈLES DU COMPTE (ACCORDÉON FERMÉ PAR DÉFAUT) */}
              <details className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-layer-group text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Modèles du compte</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Insérer un modèle rapide ou personnaliser la structure
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-stretch">
                    <select
                      id="user-template-select"
                      onChange={() => syncActiveTemplateVisibilityBar()}
                      className="md:col-span-7 w-full min-w-0 p-2 border border-slate-200 rounded-xl bg-slate-50 font-semibold outline-none text-xs leading-normal"
                    >
                      <option value="">-- Insérer un modèle de mon compte --</option>
                    </select>
                    <div className="md:col-span-5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => applySelectedUserTemplate('field-obs-medicale')}
                        className="px-3 py-2 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-semibold touch-btn leading-normal"
                      >
                        Insérer
                      </button>
                      <button
                        type="button"
                        onClick={() => openAccountModal()}
                        className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold touch-btn leading-normal"
                      >
                        Gérer / Zéro
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-500">Visibilité :</span>
                      <select
                        id="active-tpl-visibility-select"
                        defaultValue="private"
                        disabled
                        onChange={() => void handleActiveTemplateVisibilityChange()}
                        className="px-2 py-1 border border-slate-200 rounded-lg bg-slate-50 font-medium text-[11px] disabled:opacity-60"
                      >
                        <option value="private">Privé (moi uniquement)</option>
                        <option value="group">Groupe sélectionné</option>
                        <option value="public">Public (tous les utilisateurs)</option>
                      </select>
                      <select
                        id="active-tpl-group-select"
                        disabled
                        onChange={() => void handleActiveTemplateVisibilityChange()}
                        className="hidden px-2 py-1 border border-indigo-200 rounded-lg bg-indigo-50/60 font-medium text-[11px] text-indigo-900 disabled:opacity-60"
                      >
                        <option value="">-- Choisir un groupe --</option>
                      </select>
                      <span id="active-tpl-author-badge" className="text-[11px] text-slate-400 font-medium">
                        Sélectionnez un modèle
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openSettingsView(true, 'om')}
                      className="text-[11px] font-semibold text-medical-700 hover:underline flex items-center gap-1"
                    >
                      <i className="fa-solid fa-sliders" /> Personnaliser structure &amp; boutons
                    </button>
                  </div>
                </div>
              </details>

              {/* BARRE BOUTONS BLEUS PERSONNALISÉS */}
              <div id="custom-blue-buttons-bar" className="hidden bg-white p-3.5 rounded-2xl border border-blue-200 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-semibold text-blue-700 flex items-center gap-1.5">
                    <i className="fa-solid fa-bolt" /> Boutons bleus (Auto-remplissage)
                  </span>
                  <button
                    type="button"
                    onClick={() => openSettingsView(true, 'om')}
                    className="text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    + Ajouter / Modifier
                  </button>
                </div>
                <div id="custom-blue-buttons-list" className="flex flex-wrap gap-2" />
              </div>

              <div id="custom-zones-form_top" className="hidden space-y-3" />

              {/* IDENTITÉ & MOTIF (OUVERT PAR DÉFAUT) */}
              <details className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden" open>
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-id-card text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Profil Anonyme &amp; Motif d&apos;hospitalisation</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Patient anonyme (sans nom, adresse ni contact), salle/lit &amp; motif
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 divide-y divide-slate-100">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs pb-3.5">
                    <div className="min-w-0 sm:col-span-2 md:col-span-1">
                      <label className="font-medium text-slate-500 text-[11px]">Référence / Code anonyme</label>
                      <input type="text" id="field-anon-code" placeholder="ex: PAT-01 (sans nom ni contact)" className="w-full p-2 border border-slate-200 rounded-lg font-semibold bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Âge</label>
                      <input type="text" id="field-age" placeholder="ex: 24 ans" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Sexe</label>
                      <select
                        id="field-sexe"
                        defaultValue="M"
                        onChange={() => toggleGynecoBlock()}
                        className="w-full p-2 border border-slate-200 rounded-lg bg-white outline-none"
                      >
                        <option value="M">Masculin (M)</option>
                        <option value="F">Femme (F)</option>
                      </select>
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">État civil</label>
                      <input type="text" id="field-etatcivil" placeholder="Célibataire..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Profession</label>
                      <input type="text" id="field-profession" placeholder="Profession..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">NSE (Socio-Éco)</label>
                      <input type="text" id="field-nse" placeholder="Niveau..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Scolarité</label>
                      <input type="text" id="field-scolarite" placeholder="Niveau..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Religion</label>
                      <input type="text" id="field-religion" placeholder="Religion..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Fratrie</label>
                      <input type="text" id="field-fratrie" placeholder="ex: 2/5..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Nationalité</label>
                      <input type="text" id="field-nationalite" defaultValue="Malagasy" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Salle</label>
                      <input type="text" id="field-salle" placeholder="ex: Salle A" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Lit</label>
                      <input type="text" id="field-lit" placeholder="ex: Lit 1" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="min-w-0 sm:col-span-2 md:col-span-1 space-y-1">
                      <label className="font-medium text-slate-500 text-[11px]">Visibilité / Partage observation</label>
                      <select
                        id="field-visibility-mode"
                        defaultValue="private"
                        onChange={() => handleObservationVisibilityChange('identite')}
                        className="w-full p-2 border border-slate-200 rounded-lg bg-white font-medium outline-none"
                      >
                        <option value="private">Privé (moi uniquement)</option>
                        <option value="group">Groupe sélectionné</option>
                        <option value="public">Public (tous les utilisateurs)</option>
                      </select>
                      <select
                        id="field-shared-group"
                        onChange={() => handleObservationGroupChange('identite')}
                        className="hidden w-full p-2 border border-indigo-200 rounded-lg bg-indigo-50/40 font-medium text-indigo-900"
                      >
                        <option value="">-- Choisir un groupe --</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs py-3.5">
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Statut / Sortie du patient</label>
                      <select
                        id="field-patient-status"
                        defaultValue="hospitalise"
                        onChange={() => handleFormPatientStatusChange()}
                        className="w-full p-2 border border-slate-200 rounded-lg bg-white font-medium outline-none"
                      >
                        <option value="hospitalise">Hospitalisé (En cours)</option>
                        <option value="exeat">Exeat (Sortie autorisée)</option>
                        <option value="decharge">Décharge (Contre avis)</option>
                        <option value="fuite">Fuite / Fugue</option>
                      </select>
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Date de sortie / évènement</label>
                      <input type="date" id="field-status-date" className="w-full p-2 border border-slate-200 rounded-lg bg-white outline-none" />
                    </div>
                    <div className="min-w-0">
                      <label className="font-medium text-slate-500 text-[11px]">Précisions (Exeat / Décharge / Fuite)</label>
                      <input
                        type="text"
                        id="field-status-note"
                        placeholder="ex: Sortie autorisée, décharge signée..."
                        className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="pt-3.5">
                    <label className="text-[11px] font-medium text-slate-500">Motif principal d&apos;hospitalisation</label>
                    <input
                      type="text"
                      id="field-motif"
                      placeholder="ex: Trouble du comportement..."
                      className="w-full p-2.5 border border-slate-200 rounded-lg text-sm font-semibold bg-slate-50/60 focus:bg-white outline-none mt-1"
                    />
                  </div>
                </div>
              </details>

              {/* ATCD INTERACTIFS (ACCORDÉON) */}
              <details className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-notes-medical text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Antécédents (ATCD)</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Toxiques, psychiatriques, médicaux &amp; gynéco-obstétricaux
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 divide-y divide-slate-100 text-xs">
                  <div className="space-y-2.5 pb-4">
                    <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <i className="fa-solid fa-wine-bottle text-amber-600" /> A. Habitudes Toxiques
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer leading-snug">
                        <input type="checkbox" className="atcd-tox-chip shrink-0" data-tox-key="alcool" value="Alcool" onChange={() => toggleToxDetails()} /> <span>Alcool</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer leading-snug">
                        <input type="checkbox" className="atcd-tox-chip shrink-0" data-tox-key="tabac" value="Tabac" onChange={() => toggleToxDetails()} /> <span>Tabac</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer leading-snug">
                        <input type="checkbox" className="atcd-tox-chip shrink-0" data-tox-key="cannabis" value="Cannabis / THC" onChange={() => toggleToxDetails()} /> <span>Cannabis / THC</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer leading-snug">
                        <input type="checkbox" className="atcd-tox-chip shrink-0" data-tox-key="medicaments" value="Médicaments détournés" onChange={() => toggleToxDetails()} /> <span>Médicaments détournés</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer font-semibold text-slate-600 leading-snug sm:col-span-2 lg:col-span-1">
                        <input type="checkbox" id="atcd-tox-none" className="shrink-0" onChange={(e) => checkToxNone(e.currentTarget)} /> <span>Aucune habitude toxique</span>
                      </label>
                    </div>

                    <div id="tox-per-substance-container" className="space-y-2">
                      <div id="tox-card-alcool" className="hidden p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                        <div className="font-semibold text-amber-900">Questionnaire — Alcool (Éthylisme)</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                          <input type="text" id="tox-alcool-debut" placeholder="Date de début / Ancienneté" className="w-full p-2 border rounded-lg bg-white" />
                          <input type="text" id="tox-alcool-quantite" placeholder="Type / Quantité / Fréquence" className="w-full p-2 border rounded-lg bg-white" />
                          <input type="text" id="tox-alcool-derniere" placeholder="Dernière prise" className="w-full p-2 border rounded-lg bg-white border-rose-200" />
                          <input type="text" id="tox-alcool-arret" placeholder="Raison d'arrêt / Sevrage" className="w-full p-2 border rounded-lg bg-white" />
                        </div>
                      </div>
                      <div id="tox-card-tabac" className="hidden p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                        <div className="font-semibold text-amber-900">Questionnaire — Tabac</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                          <input type="text" id="tox-tabac-debut" placeholder="Date de début / Ancienneté" className="w-full p-2 border rounded-lg bg-white" />
                          <input type="text" id="tox-tabac-quantite" placeholder="Quantité (PA / Cig/j)" className="w-full p-2 border rounded-lg bg-white" />
                          <input type="text" id="tox-tabac-derniere" placeholder="Dernière prise" className="w-full p-2 border rounded-lg bg-white border-rose-200" />
                          <input type="text" id="tox-tabac-arret" placeholder="Raison d'arrêt / Dépendance" className="w-full p-2 border rounded-lg bg-white" />
                        </div>
                      </div>
                      <div id="tox-card-cannabis" className="hidden p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                        <div className="font-semibold text-amber-900">Questionnaire — Cannabis / THC</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                          <input type="text" id="tox-cannabis-debut" placeholder="Date de début / Ancienneté" className="w-full p-2 border rounded-lg bg-white" />
                          <input type="text" id="tox-cannabis-quantite" placeholder="Quantité / Mode / Fréquence" className="w-full p-2 border rounded-lg bg-white" />
                          <input type="text" id="tox-cannabis-derniere" placeholder="Dernière prise" className="w-full p-2 border rounded-lg bg-white border-rose-200" />
                          <input type="text" id="tox-cannabis-arret" placeholder="Raison d'arrêt / Effets" className="w-full p-2 border rounded-lg bg-white" />
                        </div>
                      </div>
                      <div id="tox-card-medicaments" className="hidden p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                        <div className="font-semibold text-amber-900">Questionnaire — Médicaments détournés</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                          <input type="text" id="tox-medicaments-debut" placeholder="Molécule / Début" className="w-full p-2 border rounded-lg bg-white" />
                          <input type="text" id="tox-medicaments-quantite" placeholder="Posologie / Fréquence" className="w-full p-2 border rounded-lg bg-white" />
                          <input type="text" id="tox-medicaments-derniere" placeholder="Dernière prise" className="w-full p-2 border rounded-lg bg-white border-rose-200" />
                          <input type="text" id="tox-medicaments-arret" placeholder="Raison d'arrêt / Contexte" className="w-full p-2 border rounded-lg bg-white" />
                        </div>
                      </div>
                    </div>

                    <textarea
                      id="atcd-tox-free"
                      rows={2}
                      placeholder="Autres précisions toxiques complémentaires..."
                      className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none"
                    />
                  </div>

                  <div className="space-y-2.5 py-4">
                    <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <i className="fa-solid fa-brain text-indigo-600" /> B. Antécédents Psychiatriques
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                        <input type="checkbox" className="atcd-psy-chip" value="Hospitalisation en psychiatrie antérieure" /> Hospitalisation en psychiatrie
                      </label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                        <input type="checkbox" className="atcd-psy-chip" value="Épisodes thymiques / MMD antérieurs" /> Épisodes thymiques / MMD
                      </label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer font-semibold text-slate-600">
                        <input type="checkbox" id="atcd-psy-none" onChange={(e) => checkPsyNone(e.currentTarget)} /> Pas d&apos;ATCD psychiatrique
                      </label>
                    </div>
                    <textarea id="atcd-psy-free" rows={2} placeholder="Précisions psychiatriques..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div className="space-y-2.5 py-4">
                    <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <i className="fa-solid fa-heart-pulse text-rose-600" /> C. Antécédents Médicaux
                    </span>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5">
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                        <input type="checkbox" className="atcd-med-chip" value="Épilepsie / Crises convulsives" /> Épilepsie / Crises
                      </label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                        <input type="checkbox" className="atcd-med-chip" value="HTA / Diabète" /> HTA / Diabète
                      </label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer font-semibold text-slate-600">
                        <input type="checkbox" id="atcd-med-none" onChange={(e) => checkMedNone(e.currentTarget)} /> Pas d&apos;ATCD médical
                      </label>
                    </div>
                    <textarea id="atcd-med-free" rows={2} placeholder="Précisions médicales..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div id="atcd-gyneco-block" className="hidden pt-4 space-y-2.5 text-xs">
                    <div className="tags-group flex flex-wrap gap-1.5 items-center">
                      <span className="tag-title font-semibold text-rose-800 w-full">
                        <i className="fa-solid fa-venus text-rose-600 mr-1" /> D. Antécédents Gynéco-Obstétricaux
                      </span>
                      <button type="button" className="chip bg-rose-50/60 text-rose-700 border border-rose-200 px-2.5 py-1 cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Cycles réguliers, RAS')}>+ Cycles réguliers</button>
                      <button type="button" className="chip bg-rose-50/60 text-rose-700 border border-rose-200 px-2.5 py-1 cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Ménarche : RAS')}>+ Ménarche</button>
                      <button type="button" className="chip bg-rose-50/60 text-rose-700 border border-rose-200 px-2.5 py-1 cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Gestité / Parité : à préciser')}>+ Gestité / Parité</button>
                      <button type="button" className="chip bg-rose-50/60 text-rose-700 border border-rose-200 px-2.5 py-1 cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Pas de grossesse en cours')}>+ Pas de grossesse en cours</button>
                      <button type="button" className="chip bg-rose-50/60 text-rose-700 border border-rose-200 px-2.5 py-1 cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Contraception : à préciser')}>+ Contraception</button>
                      <button type="button" className="chip bg-rose-50/60 text-rose-700 border border-rose-200 px-2.5 py-1 cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Ménopause : RAS')}>+ Ménopause</button>
                    </div>
                    <textarea id="atcd-gyneco-free" rows={2} placeholder="G... P..., cycles, DDR, contraception..." className="w-full p-2 border border-rose-200 rounded-lg bg-white outline-none" />
                  </div>
                  <div id="custom-zones-atcd" className="hidden space-y-2.5 pt-4" />
                </div>
              </details>

              {/* BIOGRAPHIE (ACCORDÉON) */}
              <details className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-book-open-reader text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Biographie</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Grossesse, développement psychomoteur, scolarité &amp; synthèse
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 divide-y divide-slate-100 text-xs">
                  <div className="space-y-2 pb-3.5">
                    <div className="tags-group flex flex-wrap gap-1.5 items-center">
                      <span className="tag-title font-semibold text-slate-700 w-full">1. Grossesse et naissance</span>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-grossesse-naissance', 'Grossesse : RAS')}>+ Grossesse RAS</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-grossesse-naissance', "Déroulement de l'accouchement : RAS")}>+ Accouchement RAS</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-grossesse-naissance', 'Accouchement par voie basse')}>+ Voie basse</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-grossesse-naissance', 'Césarienne')}>+ Césarienne</button>
                    </div>
                    <div className="flex gap-1.5">
                      <input type="text" id="bio-grossesse-naissance" placeholder="Précisions grossesse, accouchement..." className="flex-1 p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                      <button type="button" onClick={() => validateBioSectionToGlobal('Grossesse et naissance', 'bio-grossesse-naissance')} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold shrink-0 touch-btn">
                        <i className="fa-solid fa-check" /> Valider
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 py-3.5">
                    <div className="tags-group flex flex-wrap gap-1.5 items-center">
                      <span className="tag-title font-semibold text-slate-700 w-full">2. Développement psychomoteur</span>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-dev-psychomoteur', 'Allaitement maternel : RAS')}>+ Allaitement maternel</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-dev-psychomoteur', 'Marche (18 mois) : RAS')}>+ Marche (18 mois)</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-dev-psychomoteur', 'Début de la parole : RAS')}>+ Début parole</button>
                    </div>
                    <div className="flex gap-1.5">
                      <input type="text" id="bio-dev-psychomoteur" placeholder="Allaitement, diversification, parole, marche..." className="flex-1 p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                      <button type="button" onClick={() => validateBioSectionToGlobal('Développement psychomoteur', 'bio-dev-psychomoteur')} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold shrink-0 touch-btn">
                        <i className="fa-solid fa-check" /> Valider
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 py-3.5">
                    <div className="tags-group flex flex-wrap gap-1.5 items-center">
                      <span className="tag-title font-semibold text-slate-700 w-full">3. Vie scolaire &amp; sociale</span>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-vie-scolaire', 'Début scolarité : RAS')}>+ Début</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-vie-scolaire', 'Relation avec ses camarades : RAS')}>+ Camarades</button>
                    </div>
                    <div className="flex gap-1.5">
                      <input type="text" id="bio-vie-scolaire" placeholder="Début, niveau, relations..." className="flex-1 p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                      <button type="button" onClick={() => validateBioSectionToGlobal('Vie scolaire', 'bio-vie-scolaire')} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold shrink-0 touch-btn">
                        <i className="fa-solid fa-check" /> Valider
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 py-3.5">
                    <div className="tags-group flex flex-wrap gap-1.5 items-center">
                      <span className="tag-title font-semibold text-slate-700 w-full">4. Puberté, personnalité &amp; entourage</span>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-personnalite', 'Personnalité : RAS')}>+ Personnalité RAS</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-personnalite', 'Sociable')}>+ Sociable</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-personnalite', 'Réservé / introverti')}>+ Réservé</button>
                    </div>
                    <div className="flex gap-1.5">
                      <input type="text" id="bio-personnalite" placeholder="Puberté, vie affective, personnalité, entourage..." className="flex-1 p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                      <button type="button" onClick={() => validateBioSectionToGlobal('Puberté, personnalité & entourage', 'bio-personnalite')} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold shrink-0 touch-btn">
                        <i className="fa-solid fa-check" /> Valider
                      </button>
                    </div>
                  </div>

                  <div className="pt-3.5 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <label className="font-semibold text-slate-800">Synthèse globale intégrée</label>
                      <button
                        type="button"
                        onClick={() => validateAllBioSectionsToGlobal()}
                        className="px-3 py-1.5 bg-medical-600 hover:bg-medical-700 text-white rounded-lg font-semibold touch-btn flex items-center gap-1.5"
                      >
                        <i className="fa-solid fa-check-double" /> Tout valider
                      </button>
                    </div>
                    <textarea
                      id="field-biographie"
                      rows={4}
                      placeholder="Les sections validées s'intègrent automatiquement ici..."
                      className="w-full p-2.5 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white leading-relaxed outline-none"
                    />
                  </div>
                </div>
              </details>

              {/* HDM (OUVERT PAR DÉFAUT) */}
              <details className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden" open>
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-wand-magic-sparkles text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Histoire de la Maladie (HdM)</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Saisie rapide par mots-clés cliniques &amp; notes chronologiques
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-2.5 text-xs">
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <span className="tag-title text-[11px] font-medium text-slate-500 w-full">Sommeil &amp; Comportement</span>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag("Insomnie d'endormissement")}>+ Insomnie d&apos;endormissement</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Insomnie totale')}>+ Insomnie totale</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Fatigue au réveil')}>+ Fatigue au réveil</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Déambulation et propos inintelligibles')}>+ Déambulation / Propos inintelligibles</button>
                  </div>

                  <div className="tags-group flex flex-wrap gap-1.5 items-center pt-1">
                    <span className="tag-title text-[11px] font-medium text-slate-500 w-full">Somatique, Instinctuel &amp; Traitement</span>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Appétit conservé')}>+ Appétit conservé</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Sans fièvre')}>+ Sans fièvre</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Aucun traitement reçu au préalable')}>+ Aucun traitement reçu</button>
                  </div>

                  <div id="custom-blue-slot-field-hdm" className="hidden flex-wrap gap-1.5" />
                  <textarea
                    id="field-hdm"
                    rows={4}
                    placeholder="Tapez les notes brutes / mots-clés de l'HdM ici..."
                    className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50/60 text-xs focus:bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                  <div id="custom-zones-hdm" className="hidden space-y-2.5 pt-1" />
                </div>
              </details>

              {/* BILANS PARACLINIQUES (ACCORDÉON) */}
              <details className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-vial-circle-check text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Bilans Paracliniques</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Examens complémentaires à demander &amp; résultats attendus
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3 text-xs">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      id="btn-ai-paraclinique"
                      onClick={() => void generateParacliniqueWithAI()}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-[11px] font-semibold touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" /> Générer par IA
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <textarea id="field-paraclinique-demande" rows={4} placeholder="1. Bilans paracliniques à demander..." className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50/60 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500" />
                    <textarea id="field-paraclinique-attendus" rows={4} placeholder="2. Résultats attendus..." className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50/60 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500" />
                  </div>
                </div>
              </details>

              {/* EXAMEN PHYSIQUE (ACCORDÉON) */}
              <details className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-stethoscope text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Examen Physique</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        État général, constantes vitales, cardiovasculaire, neuro &amp; appareils
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 divide-y divide-slate-100 text-xs">
                  <div className="space-y-2 pb-4">
                    <span className="font-semibold text-slate-800 block">1. État Général</span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-gen-chip" value="Bon état général." /> Bon état général</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-gen-chip" value="Apyrétique." /> Apyrétique</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-gen-chip" value="Absence de signes de déshydratation." /> Absence de signes de déshydratation</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-gen-chip" value="Absence de détresse respiratoire." /> Absence de détresse respiratoire</label>
                    </div>
                    <div id="custom-blue-slot-om-gen-free" className="hidden flex-wrap gap-1.5 pt-1" />
                    <textarea id="om-gen-free" rows={2} placeholder="Précisions état général..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div className="space-y-2.5 py-4">
                    <span className="font-semibold text-slate-800 block">2. Constantes Vitales</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="min-w-0">
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">TA (mmHg)</label>
                        <input type="text" id="om-vital-ta" placeholder="ex: 120/80" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white font-semibold tabular-nums" />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">FC (bpm)</label>
                        <input type="text" id="om-vital-fc" placeholder="ex: 78" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white font-semibold tabular-nums" />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">FR (cpm)</label>
                        <input type="text" id="om-vital-fr" placeholder="ex: 18" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white font-semibold tabular-nums" />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">T° (°C)</label>
                        <input type="text" id="om-vital-temp" placeholder="ex: 37.0" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white font-semibold tabular-nums" />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">SpO2 (%)</label>
                        <input type="text" id="om-vital-spo2" placeholder="ex: 98" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white font-semibold tabular-nums" />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">Poids (kg)</label>
                        <input type="text" id="om-vital-poids" placeholder="ex: 65" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white font-semibold tabular-nums" />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">IMC (kg/m²)</label>
                        <input type="text" id="om-vital-imc" placeholder="ex: 22.4" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white font-semibold tabular-nums" />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">Indice Perf. Status (IPS)</label>
                        <input type="text" id="om-vital-ips" list="ips-presets" placeholder="ex: 0, 1, 2..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white font-semibold" />
                        <datalist id="ips-presets">
                          <option value="0 (Activité normale sans restriction)" />
                          <option value="1 (Gêne aux efforts physiques intenses)" />
                          <option value="2 (Autonome, incapable de travailler)" />
                          <option value="3 (Soins limités, alité > 50%)" />
                          <option value="4 (Invalide, alité 100%)" />
                        </datalist>
                      </div>
                    </div>
                    <div id="vital-scores-live-panel" className="pt-1" />
                  </div>

                  <div className="space-y-2 py-4">
                    <span className="font-semibold text-slate-800 block">3. Examen Cardiovasculaire</span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-cardio-chip" value="Absence de cyanose." /> Absence de cyanose</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-cardio-chip" value="Absence de turgescence jugulaire." /> Absence de turgescence jugulaire</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-cardio-chip" value="Absence d'œdèmes des membres inférieurs." /> Absence d&apos;œdèmes des MI</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-cardio-chip" value="Choc de pointe palpable non dévié." /> Choc de pointe palpable non dévié</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-cardio-chip" value="B1/B2 réguliers, pas de souffle." /> B1/B2 réguliers, pas de souffle</label>
                    </div>
                    <textarea id="om-cardio-free" rows={2} placeholder="Précisions cardiovasculaires..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div className="space-y-2 py-4">
                    <span className="font-semibold text-slate-800 block">4. Examen Pleuropulmonaire</span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-pulmo-chip" value="Thorax symétrique, mouvements respiratoires réguliers et symétriques." /> Thorax et mouvements symétriques</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-pulmo-chip" value="Murmure vésiculaire bien perçu et symétrique, sans râles." /> Murmure vésiculaire normal, pas de râles</label>
                    </div>
                    <textarea id="om-pulmo-free" rows={2} placeholder="Précisions pleuropulmonaires..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div className="space-y-2 py-4">
                    <span className="font-semibold text-slate-800 block">5. Examen Abdominal</span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-abdo-chip" value="Abdomen souple, indolore, sans masse palpable ni organomégalie." /> Abdomen souple, indolore</label>
                    </div>
                    <textarea id="om-abdo-free" rows={2} placeholder="Précisions abdominales..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div className="space-y-2 py-4">
                    <span className="font-semibold text-slate-800 block">6. Examen Neurologique (Normal)</span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-neuro-chip" value="Conscient, vigilant, bien orienté, Glasgow 15/15 (E4V5M6)." /> Conscient, Glasgow 15/15</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-neuro-chip" value="Paires crâniennes (I à XII) intactes." /> Paires crâniennes I à XII intactes</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-neuro-chip" value="Force musculaire conservée aux 4 membres (5/5 MRC)." /> Force 5/5 MRC aux 4 membres</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-neuro-chip" value="ROT présents et symétriques, Babinski absent." /> ROT présents et symétriques, Babinski absent</label>
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-neuro-chip" value="Marche et coordination normales, Romberg négatif." /> Marche et coordination normales</label>
                    </div>
                    <textarea id="om-neuro-free" rows={2} placeholder="Précisions neurologiques..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div className="space-y-2 pt-4">
                    <span className="font-semibold text-slate-800 block">7. Aires Ganglionnaires</span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="om-gang-chip" value="Aires ganglionnaires libres." /> Aires ganglionnaires libres</label>
                    </div>
                    <textarea id="om-gang-free" rows={2} placeholder="Précisions aires ganglionnaires..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>
                  <div id="custom-zones-examen_phy" className="hidden space-y-2.5 pt-4" />
                </div>
              </details>

              {/* CALCULATEURS CLINIQUES (ACCORDÉON) */}
              <details
                id="obs-calculators-panel"
                className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden"
              >
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-calculator text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Calculateurs Cliniques &amp; Scores</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        A-DIVA, qSOFA, SOFA, Shock Index, QTc, Wells, STOP-BANG...
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => openCalculatorInFullView('adiva')}
                      className="px-3 py-1.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl text-xs font-semibold touch-btn shrink-0"
                    >
                      <i className="fa-solid fa-up-right-from-square mr-1" /> Tout ouvrir (ScoreMed)
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                    <div className="sm:col-span-5 relative">
                      <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                      <input
                        type="text"
                        id="obs-calc-search"
                        onInput={(e) => handleObsCalcSearchInput(e.currentTarget.value)}
                        placeholder="Rechercher un score (ex: A-DIVA, Wells, RASS)..."
                        className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500"
                      />
                    </div>
                    <select
                      id="obs-calc-select"
                      onChange={(e) => handleObsCalcSelectChange(e.currentTarget.value)}
                      className="sm:col-span-7 p-2 border border-slate-200 rounded-xl bg-white font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-medical-500"
                    />
                  </div>
                  <div id="obs-calc-quick-bar" className="flex flex-wrap gap-1.5" />
                  <div id="obs-calc-inline-body" />
                </div>
              </details>

              {/* EXAMEN PSYCHIATRIQUE INITIAL (ACCORDÉON) */}
              <details className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-brain text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Examen Psychiatrique Initial (OM)</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Présentation, instinctuel, social, pensée &amp; affects
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 divide-y divide-slate-100 text-xs">
                  <div className="pb-3 flex justify-end">
                    <label className="flex items-center gap-1.5 text-[11px] text-medical-700 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 cursor-pointer font-semibold">
                      <input type="checkbox" id="auto-psy-om-cb" onChange={(e) => toggleAutoPsyOM(e.currentTarget)} /> Remplissage auto (signes normaux/négatifs)
                    </label>
                  </div>

                  <div className="space-y-2 py-3.5">
                    <span className="font-semibold text-slate-800 block">A. Présentation, Contact, Comportement &amp; Psychomotricité</span>
                    <div className="tags-group flex flex-wrap gap-1.5 items-center">
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Tenue adaptée')}>+ Tenue adaptée</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Négligence vestimentaire / hygiène à préciser')}>+ Négligence / hygiène</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Contact facile et coopérant')}>+ Contact facile</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Contact réticent / méfiant')}>+ Contact réticent</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Hypomimie')}>+ Hypomimie</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Mimique expressive / hypermimie')}>+ Mimique / hypermimie</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', "Pas d'agitation psychomotrice")}>+ Pas d&apos;agitation</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Agitation psychomotrice (intensité/contexte)')}>+ Agitation</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Ralentissement psychomoteur')}>+ Ralentissement</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Stéréotypies / maniérisme / catatonie')}>+ Stéréotypies / catatonie</button>
                    </div>
                    <textarea id="om-pres-free" rows={2} placeholder="Présentation, contact, mimique, psychomotricité..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div className="space-y-2 py-3.5">
                    <span className="font-semibold text-slate-800 block">B. Conduites Instinctuelles</span>
                    <div className="tags-group flex flex-wrap gap-1.5 items-center">
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Sommeil conservé (durée/qualité)')}>+ Sommeil conservé</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Insomnie (endormissement / réveils / totale / durée)')}>+ Insomnie</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Hypersomnie')}>+ Hypersomnie</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Alimentation normale')}>+ Alimentation normale</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Hyporexie / refus alimentaire / amaigrissement')}>+ Appétit / refus</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Contrôle sphinctérien conservé')}>+ Sphincters normaux</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Comportement sexuel et relations amoureuses : à préciser')}>+ Conduite sexuelle</button>
                    </div>
                    <textarea id="om-inst-free" rows={2} placeholder="Sommeil, appétit/poids, sphincters, vie sexuelle..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div className="space-y-2 py-3.5">
                    <span className="font-semibold text-slate-800 block">C. Conduites Sociales &amp; Dangerosité</span>
                    <div className="tags-group flex flex-wrap gap-1.5 items-center">
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', "Pas d'idées ni de tentatives de suicide")}>+ Pas d&apos;idées suicidaires</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', 'Idées / tentatives de suicide (scénario, intentionnalité, létalité)')}>+ Risque suicidaire</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', "Pas d'hétéro-agressivité notée")}>+ Pas d&apos;hétéro-agressivité</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', 'Hétéro-agressivité verbale / physique (cible, contexte)')}>+ Hétéro-agressivité</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', 'Pas de fugue')}>+ Pas de fugue</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', 'Fugues / vols pathologiques / actes médico-légaux (préciser)')}>+ Fugue / vols / actes</button>
                    </div>
                    <textarea id="om-soc-free" rows={2} placeholder="Conduites sociales, suicidaires, hétéro-agressivité..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div className="space-y-2 py-3.5">
                    <span className="font-semibold text-slate-800 block">D. Fonctions Supérieures, Pensée, Perceptions &amp; Insight</span>
                    <div className="tags-group flex flex-wrap gap-1.5 items-center">
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Orientation temporo-spatiale conservée')}>+ Orientation T-S</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Attention / concentration conservées')}>+ Attention / mémoire</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', "Langage cohérent et fluide (pas d'aphasie ni incohérence)")}>+ Langage cohérent</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Cours de la pensée normal, pas de barrage ni relâchement associatif')}>+ Cours pensée normal</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', "Troubles du cours de la pensée (tachypsychie / bradypsychie / barrage / coq-à-l'âne / dissociation)")}>+ Troubles du cours</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Idées / thèmes délirants (mécanisme, thème, systématisation, adhésion)')}>+ Délire (thème/mécanisme)</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', "Pas d'hallucination")}>+ Pas d&apos;hallucination</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Hallucinations (auditives / visuelles / cénesthésiques / olfactives, fréquence, adhésion)')}>+ Hallucinations</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Conscience des troubles (insight) : bonne / partielle / absente')}>+ Insight / conscience</button>
                    </div>
                    <textarea id="om-pens-free" rows={2} placeholder="Fonctions supérieures, délire, hallucinations, insight..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>

                  <div className="space-y-2 pt-3.5">
                    <span className="font-semibold text-slate-800 block">E. Expression des Affects, Humeur &amp; Anxiété</span>
                    <div className="tags-group flex flex-wrap gap-1.5 items-center">
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', 'Humeur athymique / neutre')}>+ Humeur neutre</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', 'Humeur triste / dépressive (intensité, durée, anhédonie)')}>+ Humeur triste</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', 'Humeur expansive / exaltée / irritable / labile')}>+ Humeur expansive/irritable</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', 'Affects adaptés / émoussés / discordants (préciser)')}>+ Affects / réactivité</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', "Pas d'anxiété manifeste")}>+ Pas d&apos;anxiété</button>
                      <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', 'Anxiété / angoisse (type, intensité, signes somatiques)')}>+ Anxiété / angoisse</button>
                    </div>
                    <div id="custom-blue-slot-om-aff-free" className="hidden flex-wrap gap-1.5 pt-1" />
                    <textarea id="om-aff-free" rows={2} placeholder="Humeur, affects, anxiété..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  </div>
                  <div id="custom-zones-examen_psy" className="hidden space-y-2.5 pt-3.5" />
                </div>
              </details>

              {/* TRAITEMENT (ACCORDÉON) */}
              <details className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-pills text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Traitement Prescrit</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Ordonnance, posologie &amp; mesures associées
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-2.5">
                  <div id="custom-blue-slot-field-traitement" className="hidden flex-wrap gap-1.5" />
                  <textarea id="field-traitement" rows={3} placeholder="Prescriptions..." className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50/60 focus:bg-white text-xs font-mono outline-none" />
                </div>
              </details>

              {/* HYPOTHÈSES DIAGNOSTIQUES (3 EN SÉRIE — ÉTIOLOGIQUES + IA UNIQUE) */}
              <details className="med-accordion bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <summary className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i className="fa-solid fa-diagram-project text-medical-600 text-xs shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">Discussion &amp; Hypothèses Diagnostiques (3 en série)</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Diagnostics étiologiques probables, arguments positifs pour &amp; absence de signes contre
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down text-[11px] text-slate-400 accordion-chevron shrink-0" />
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] text-slate-500">
                      Diagnostics étiologiques uniquement selon les signes cliniques recueillis
                    </span>
                    <button
                      type="button"
                      id="btn-ai-hypotheses"
                      onClick={() => void generateDiagnosticHypothesesWithAI()}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-xs font-semibold touch-btn flex items-center gap-1.5 shrink-0"
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" /> Générer par IA
                    </button>
                  </div>

                  <div className="space-y-3">
                    {[
                      { num: 1, title: '1re Hypothèse étiologique (la plus probable)' },
                      { num: 2, title: '2e Hypothèse étiologique' },
                      { num: 3, title: '3e Hypothèse étiologique' },
                    ].map(({ num, title }) => (
                      <div
                        key={num}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2"
                      >
                        <div>
                          <label className="font-bold text-slate-800 block mb-1">{title}</label>
                          <input
                            type="text"
                            id={`field-hypothese-diag-${num}`}
                            placeholder={`Diagnostic étiologique #${num}...`}
                            className="w-full p-2 border border-slate-200 rounded-lg bg-white font-semibold outline-none focus:ring-2 focus:ring-medical-500"
                          />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          <div>
                            <label className="font-semibold text-emerald-700 block mb-1 text-[11px]">
                              Arguments pour (diagnostic positif présent)
                            </label>
                            <textarea
                              id={`field-hypothese-pour-${num}`}
                              rows={2}
                              placeholder="Signes positifs présents chez ce patient..."
                              className="w-full p-2 border border-emerald-200 rounded-lg bg-emerald-50/30 focus:bg-white outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-rose-700 block mb-1 text-[11px]">
                              Arguments contre (absence de diagnostic positif)
                            </label>
                            <textarea
                              id={`field-hypothese-contre-${num}`}
                              rows={2}
                              placeholder="Absence de signes attendus / critères manquants..."
                              className="w-full p-2 border border-rose-200 rounded-lg bg-rose-50/30 focus:bg-white outline-none focus:ring-2 focus:ring-rose-500 leading-relaxed"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    <div id="custom-zones-conclusion" className="hidden space-y-2.5 pt-1" />
                  </div>
                </div>
              </details>

              {/* OBSERVATION MÉDICALE GÉNÉRÉE ET EXPORT WORD */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <i className="fa-solid fa-file-pen text-indigo-600" /> Observation Médicale Complète
                  </h4>
                  <div className="flex gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => generateObservationText()}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-bolt" /> Local
                    </button>
                    <button
                      type="button"
                      onClick={() => void generateObservationWithAI()}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" /> Rédiger IA
                    </button>
                    <button
                      type="button"
                      onClick={() => void exportToWordDocx()}
                      className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-file-word" /> Word
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                  <div id="obs-library-od-status" className="text-slate-500">
                    Aucune orientation JSON active dans la Bibliothèque
                  </div>
                  <button
                    type="button"
                    onClick={() => openLibraryView()}
                    className="text-emerald-700 hover:underline font-semibold whitespace-nowrap shrink-0 flex items-center gap-1"
                  >
                    <i className="fa-solid fa-book-bookmark" /> Bibliothèque JSON
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
                  <span className="font-medium text-slate-500 flex items-center gap-1.5">
                    <i className="fa-solid fa-eye text-slate-400" /> Visibilité :
                  </span>
                  <select
                    id="obs-visibility-mode"
                    defaultValue="private"
                    onChange={() => handleObservationVisibilityChange('obs')}
                    className="px-2.5 py-1 border border-slate-200 rounded-lg bg-slate-50 font-medium text-xs"
                  >
                    <option value="private">Privé (moi uniquement)</option>
                    <option value="group">Groupe sélectionné</option>
                    <option value="public">Public (tous les utilisateurs)</option>
                  </select>
                  <select
                    id="obs-visibility-group"
                    onChange={() => handleObservationGroupChange('obs')}
                    className="hidden px-2.5 py-1 border border-indigo-200 rounded-lg bg-indigo-50/50 font-medium text-xs text-indigo-900"
                  >
                    <option value="">-- Choisir un groupe --</option>
                  </select>
                </div>

                <div id="custom-blue-slot-field-obs-medicale" className="hidden flex-wrap gap-1.5" />
                <textarea
                  id="field-obs-medicale"
                  rows={14}
                  placeholder="Cliquez sur 'Rédiger IA' ou 'Local'..."
                  className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50/40 focus:bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/25 font-mono leading-relaxed"
                />
              </div>

              <button
                type="button"
                onClick={() => void saveCurrentPatient(false)}
                className="w-full py-3 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 touch-btn"
              >
                <i className="fa-solid fa-floppy-disk" /> Enregistrer le Dossier Patient
              </button>
            </div>

            {/* TAB 2: ÉVOLUTIONS JOURNALIÈRES */}
            <div id="tab-content-evo" className="hidden space-y-4">
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 divide-y divide-slate-100">
                <div className="flex items-center justify-between pb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <i className="fa-solid fa-notes-medical text-medical-600" /> Évolution Journalière
                  </h4>
                  <span
                    id="evo-date-display"
                    className="text-xs font-semibold text-medical-700 bg-sky-50 px-2.5 py-0.5 rounded-md tabular-nums"
                  >
                    --/--/----
                  </span>
                </div>

                <div className="py-4 space-y-2 text-xs">
                  <h5 className="font-semibold text-slate-800">1. Résumé Syndromique du Jour</h5>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    <div>
                      <label className="font-medium text-slate-500 text-[11px]">Jour d&apos;hospitalisation</label>
                      <input type="text" id="evo-jour-tag" placeholder="ex: J2 d'hospitalisation" className="w-full p-2 border border-slate-200 rounded-lg font-semibold bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                    <div className="col-span-2">
                      <label className="font-medium text-slate-500 text-[11px]">Résumé synthétique / fait marquant</label>
                      <input type="text" id="evo-resume-text" placeholder="ex: Patient stable" className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                    </div>
                  </div>
                </div>

                <div className="py-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <h5 className="font-semibold text-slate-800">2. Examen Psychiatrique du Jour</h5>
                    <label className="flex items-center gap-1.5 text-[11px] text-medical-700 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 cursor-pointer font-semibold">
                      <input type="checkbox" id="auto-psy-evo-cb" onChange={(e) => toggleAutoPsyEvo(e.currentTarget)} /> Remplissage auto
                    </label>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
                    <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="evo-pres-chip" value="Tenue adaptée" /> Tenue adaptée</label>
                    <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="evo-pres-chip" value="Contact facile" /> Contact facile</label>
                    <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="evo-inst-chip" value="Sommeil conservé" /> Sommeil conservé</label>
                    <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="evo-pens-chip" value="Cours pensée normal" /> Cours pensée normal</label>
                  </div>
                  <textarea id="evo-pres-free" rows={2} placeholder="Présentation / contact..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  <textarea id="evo-inst-free" rows={2} placeholder="Conduites instinctuelles..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  <textarea id="evo-pens-free" rows={2} placeholder="Fonctions supérieures / pensée..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                  <textarea id="evo-aff-free" rows={2} placeholder="Affects / humeur..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                </div>

                <div className="py-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <h5 className="font-semibold text-slate-800">3. Examen Physique &amp; Neurologique du Jour</h5>
                    <label className="flex items-center gap-1.5 text-[11px] text-medical-700 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 cursor-pointer font-semibold">
                      <input type="checkbox" id="auto-phy-evo-cb" onChange={(e) => toggleAutoPhyEvo(e.currentTarget)} /> Remplissage auto
                    </label>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="evo-phy-chip" value="Bon état général, apyrétique" /> Bon état général, apyrétique</label>
                    <label className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><input type="checkbox" className="evo-phy-chip" value="Conscient, Glasgow 15/15" /> Conscient, GCS 15/15</label>
                  </div>
                  <textarea id="evo-phy-free" rows={2} placeholder="Précisions examens physiques..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                </div>

                <div className="py-4 space-y-2 text-xs">
                  <h5 className="font-semibold text-slate-800">4. Traitement &amp; Conduite à Tenir (CAT)</h5>
                  <textarea id="evo-cat-text" rows={2} placeholder="ex: Poursuite du traitement..." className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50/60 focus:bg-white outline-none" />
                </div>

                <div className="py-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-1.5">
                    <h5 className="font-semibold text-slate-800">5. Présentation de l&apos;Évolution</h5>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => generateEvolutionText()}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-[11px] font-semibold touch-btn"
                      >
                        Générer / Actualiser
                      </button>
                      <button
                        type="button"
                        onClick={() => void generateEvolutionWithAI()}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold touch-btn"
                      >
                        <i className="fa-solid fa-wand-magic-sparkles mr-1" /> IA Évol.
                      </button>
                    </div>
                  </div>
                  <textarea id="evo-presentation-text" rows={3} placeholder="Texte synthétique de l'évolution du jour..." className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50/40 focus:bg-white font-mono text-xs outline-none" />
                </div>

                <div className="flex flex-wrap gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => void addEvolutionEntry()}
                    className="flex-1 min-w-[160px] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 touch-btn"
                  >
                    <i className="fa-solid fa-plus-circle" /> Enregistrer l&apos;Évolution
                  </button>
                  <button
                    type="button"
                    onClick={() => void saveCurrentPatient(false)}
                    className="px-4 py-2.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 touch-btn"
                  >
                    <i className="fa-solid fa-floppy-disk" /> Enregistrer Dossier
                  </button>
                  <button
                    type="button"
                    onClick={() => copyEvolutionForAI()}
                    className="flex-1 min-w-[160px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 touch-btn"
                  >
                    <i className="fa-solid fa-robot text-indigo-600" /> Copier Évol. pour l&apos;IA
                  </button>
                </div>
              </div>

              <div id="evo-history-list" className="space-y-3" />
            </div>

            {/* TAB 3: FICHE DE PRÉSENTATION */}
            <section id="tab-content-presentation" className="hidden space-y-4 pres-page">
              <div className="pres-hero rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap text-[11px] font-semibold">
                    <span className="pres-badge uppercase tracking-wider text-medical-700">
                      Mode Présentation
                    </span>
                    <span className="text-slate-300">·</span>
                    <span id="pres-author-badge" className="text-slate-500">
                      Privé
                    </span>
                  </div>
                  <h2 id="pres-patient-title" className="text-base sm:text-lg font-bold text-slate-900">
                    Présentation clinique
                  </h2>
                  <p id="pres-patient-meta" className="text-xs text-slate-500">
                    Aucun patient sélectionné
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    id="pres-visibility-mode"
                    defaultValue="private"
                    onChange={() => handleObservationVisibilityChange('pres')}
                    className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-medium"
                  >
                    <option value="private">Privé (moi uniquement)</option>
                    <option value="group">Groupe sélectionné</option>
                    <option value="public">Public (tous)</option>
                  </select>
                  <select
                    id="pres-visibility-group"
                    onChange={() => handleObservationGroupChange('pres')}
                    className="hidden text-xs px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/50 font-medium text-indigo-900"
                  >
                    <option value="">-- Groupe --</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => refreshPresentationTab()}
                    className="pres-btn text-xs px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer"
                  >
                    Actualiser
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportToWordDocx()}
                    className="pres-btn text-xs px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                  >
                    Word
                  </button>
                  <button
                    type="button"
                    onClick={() => copyPresentationFull()}
                    className="pres-btn-primary text-xs px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold cursor-pointer"
                  >
                    Tout copier
                  </button>
                </div>
              </div>

              <div className="pres-card pres-timeline rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => extendEvolutionHistory(7)}
                      className="pres-btn text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                    >
                      +7j en arrière
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToTodayEvolution()}
                      className="pres-btn-primary text-xs px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold cursor-pointer"
                    >
                      Aujourd&apos;hui
                    </button>
                  </div>
                </div>
                <div id="evo-dates-bar" className="flex gap-2 overflow-x-auto pb-1.5" />
                <div id="evo-cards-stream" className="flex gap-3 overflow-x-auto pb-2" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <div className="pres-card rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <h3 className="text-sm font-bold text-slate-800">Rédaction d&apos;évolution</h3>
                    <button
                      type="button"
                      onClick={() => copyElementText('pres-evo-output')}
                      className="pres-btn text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                    >
                      Copier
                    </button>
                  </div>
                  <div
                    id="pres-evo-output"
                    className="clinical-prose text-xs sm:text-sm text-slate-800 whitespace-pre-line bg-slate-50/70 rounded-xl p-4 border border-slate-200/80 min-h-[240px] max-h-[500px] overflow-y-auto"
                  />
                </div>

                <div className="pres-card rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <h3 className="text-sm font-bold text-slate-800">Observation médicale rédigée</h3>
                    <button
                      type="button"
                      onClick={() => copyElementText('pres-obs-output')}
                      className="pres-btn text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                    >
                      Copier
                    </button>
                  </div>
                  <div
                    id="pres-obs-output"
                    className="clinical-prose text-xs sm:text-sm text-slate-800 whitespace-pre-line bg-slate-50/70 rounded-xl p-4 border border-slate-200/80 min-h-[240px] max-h-[500px] overflow-y-auto"
                  />
                </div>
              </div>
            </section>
          </section>

          {/* VUE 3 : RÉSEAU CLINIQUE, AMIS & ANNUAIRE FIREBASE */}
          <section id="view-friends" className="hidden space-y-4">
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                    Réseau Clinique &amp; Amis
                  </h2>
                  <p className="text-xs text-slate-500">
                    Retrouvez vos collègues par matricule ou e-mail et échangez en messagerie privée.
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    id="friends-cloud-badge"
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700"
                  >
                    Annuaire Firebase
                  </span>
                  <button
                    type="button"
                    id="friends-refresh-btn"
                    onClick={() => void refreshFirebaseDirectory()}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 touch-btn"
                  >
                    <i className="fa-solid fa-rotate" /> Actualiser
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 divide-x divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/40 text-center">
                <div className="p-2.5">
                  <div id="friends-stat-online" className="tabular-nums text-base font-extrabold text-emerald-700">
                    0
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">En ligne</div>
                </div>
                <div className="p-2.5">
                  <div id="friends-stat-friends" className="tabular-nums text-base font-extrabold text-indigo-700">
                    0
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">Mes amis</div>
                </div>
                <div className="p-2.5">
                  <div id="friends-stat-total" className="tabular-nums text-base font-extrabold text-medical-700">
                    0
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">Inscrits</div>
                </div>
              </div>

              <div id="friends-self-status" />
            </div>

            {/* MÉTHODE D'AJOUT + RECHERCHE & ONGLETS */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 divide-y divide-slate-100 text-xs">
              <div className="pb-4 space-y-2.5">
                <h3 className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                  <i className="fa-solid fa-user-plus text-medical-600" /> Ajouter un collègue
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    id="friends-add-method"
                    defaultValue="matricule"
                    className="sm:col-span-3 px-3 py-2 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold outline-none"
                  >
                    <option value="matricule">Par Matricule</option>
                    <option value="email">Par Adresse E-mail</option>
                  </select>
                  <input
                    type="text"
                    id="friends-add-input"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void addFriendByMethodFromUI();
                      }
                    }}
                    placeholder="ex: MAT2026-002 ou collegue@hopital.mg"
                    className="sm:col-span-6 px-3 py-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500"
                  />
                  <button
                    type="button"
                    onClick={() => void addFriendByMethodFromUI()}
                    className="sm:col-span-3 px-4 py-2 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-semibold shadow-xs touch-btn"
                  >
                    <i className="fa-solid fa-plus mr-1" /> Ajouter
                  </button>
                </div>
                <div id="friends-add-feedback" className="hidden" />
              </div>

              <div className="pt-4 space-y-3">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                    <input
                      type="text"
                      id="friends-search-input"
                      onInput={(e) => handleFriendsSearchInput(e.currentTarget.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void searchFriendsByIdentifier();
                        }
                      }}
                      placeholder="Rechercher par matricule, e-mail ou nom..."
                      className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void searchFriendsByIdentifier()}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold shrink-0 touch-btn"
                  >
                    Rechercher
                  </button>
                </div>

                <div className="flex rounded-xl bg-slate-100 p-1 gap-1 text-xs">
                  <button
                    type="button"
                    id="friends-tab-all"
                    onClick={() => setFriendsDirectoryTab('all')}
                    className="flex-1 py-2 rounded-lg bg-white text-medical-700 font-bold shadow-xs"
                  >
                    Inscrits Firebase
                  </button>
                  <button
                    type="button"
                    id="friends-tab-online"
                    onClick={() => setFriendsDirectoryTab('online')}
                    className="flex-1 py-2 rounded-lg text-slate-600 font-semibold"
                  >
                    En ligne
                  </button>
                  <button
                    type="button"
                    id="friends-tab-list"
                    onClick={() => setFriendsDirectoryTab('friends')}
                    className="flex-1 py-2 rounded-lg text-slate-600 font-semibold"
                  >
                    Mes amis
                  </button>
                </div>
              </div>
            </div>

            <div id="friends-list-container" className="space-y-2.5" />
          </section>

          {/* VUE 4 : PARAMÈTRES ORGANISÉS PAR MENUS */}
          <section id="view-settings" className="hidden space-y-4">
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                    Paramètres
                  </h2>
                  <p className="text-xs text-slate-500">
                    Choisissez une rubrique pour configurer votre compte, l&apos;IA, l&apos;observation ou votre stage.
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    id="settings-menu-back-btn"
                    onClick={() => setActiveSettingsCategory('menu')}
                    className="hidden px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap touch-btn"
                  >
                    <i className="fa-solid fa-table-cells" /> Tous les menus
                  </button>
                  <span
                    id="settings-stage-badge"
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700"
                  >
                    Service : Psychiatrie
                  </span>
                  <span
                    id="settings-owner-badge"
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-sky-50 text-medical-700"
                  >
                    Profil actif : —
                  </span>
                  <button
                    type="button"
                    id="settings-return-patient-btn"
                    onClick={() => returnFromSettingsView()}
                    className="hidden px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap touch-btn"
                  >
                    <i className="fa-solid fa-arrow-left" /> Retour à l&apos;observation
                  </button>
                </div>
              </div>

              {/* BARRE DE NAVIGATION RAPIDE QUAND UN MENU EST OUVERT */}
              <div id="settings-subnav-bar" className="hidden flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100">
                <button
                  type="button"
                  id="settings-subnav-account"
                  onClick={() => setActiveSettingsCategory('account')}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs whitespace-nowrap shrink-0 transition touch-btn"
                >
                  <i className="fa-solid fa-user-gear mr-1" /> Compte
                </button>
                <button
                  type="button"
                  id="settings-subnav-ai"
                  onClick={() => setActiveSettingsCategory('ai')}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs whitespace-nowrap shrink-0 transition touch-btn"
                >
                  <i className="fa-solid fa-robot mr-1" /> Configurations IA
                </button>
                <button
                  type="button"
                  id="settings-subnav-om"
                  onClick={() => setActiveSettingsCategory('om')}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs whitespace-nowrap shrink-0 transition touch-btn"
                >
                  <i className="fa-solid fa-file-medical mr-1" /> Personnalisation OM
                </button>
                <button
                  type="button"
                  id="settings-subnav-stage"
                  onClick={() => setActiveSettingsCategory('stage')}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs whitespace-nowrap shrink-0 transition touch-btn"
                >
                  <i className="fa-solid fa-hospital-user mr-1" /> Stages
                </button>
                <button
                  type="button"
                  id="settings-subnav-app"
                  onClick={() => setActiveSettingsCategory('app')}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs whitespace-nowrap shrink-0 transition touch-btn"
                >
                  <i className="fa-solid fa-palette mr-1" /> Apparence &amp; Sauvegarde
                </button>
              </div>
            </div>

            {/* SOMMAIRE EN CARTES CLIQUABLES */}
            <div id="settings-menu-overview" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveSettingsCategory('account')}
                className="bg-white hover:border-sky-300 p-4 rounded-2xl border border-slate-200 text-left flex items-center justify-between gap-3 transition touch-btn"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center text-base shrink-0">
                    <i className="fa-solid fa-user-gear" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900">Compte &amp; Sécurité</div>
                    <div id="settings-menu-sub-account" className="text-[11px] text-slate-500 truncate">
                      Rôle, nature, mot de passe &amp; templates
                    </div>
                  </div>
                </div>
                <i className="fa-solid fa-chevron-right text-slate-400 shrink-0 text-xs" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSettingsCategory('ai')}
                className="bg-white hover:border-emerald-300 p-4 rounded-2xl border border-slate-200 text-left flex items-center justify-between gap-3 transition touch-btn"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-base shrink-0">
                    <i className="fa-solid fa-robot" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900">Configurations IA &amp; Clés</div>
                    <div id="settings-menu-sub-ai" className="text-[11px] text-slate-500 truncate">
                      Gemini serveur, OpenRouter, Groq &amp; Mistral
                    </div>
                  </div>
                </div>
                <i className="fa-solid fa-chevron-right text-slate-400 shrink-0 text-xs" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSettingsCategory('om')}
                className="bg-white hover:border-indigo-300 p-4 rounded-2xl border border-slate-200 text-left flex items-center justify-between gap-3 transition touch-btn"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center text-base shrink-0">
                    <i className="fa-solid fa-list-check" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900">Personnalisation OM &amp; Rédaction</div>
                    <div id="settings-menu-sub-om" className="text-[11px] text-slate-500 truncate">
                      Rubriques, zones perso &amp; boutons bleus
                    </div>
                  </div>
                </div>
                <i className="fa-solid fa-chevron-right text-slate-400 shrink-0 text-xs" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSettingsCategory('stage')}
                className="bg-white hover:border-teal-300 p-4 rounded-2xl border border-slate-200 text-left flex items-center justify-between gap-3 transition touch-btn"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center text-base shrink-0">
                    <i className="fa-solid fa-hospital-user" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900">Stage Actif &amp; Historique</div>
                    <div id="settings-menu-sub-stage" className="text-[11px] text-slate-500 truncate">
                      Validation, retrait &amp; périodes archivées
                    </div>
                  </div>
                </div>
                <i className="fa-solid fa-chevron-right text-slate-400 shrink-0 text-xs" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSettingsCategory('app')}
                className="sm:col-span-2 bg-white hover:border-amber-300 p-4 rounded-2xl border border-slate-200 text-left flex items-center justify-between gap-3 transition touch-btn"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center text-base shrink-0">
                    <i className="fa-solid fa-palette" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900">Apparence, Bibliothèque &amp; Sauvegarde</div>
                    <div id="settings-menu-sub-app" className="text-[11px] text-slate-500 truncate">
                      Thème Obsidian &amp; Or · Export JSON complet
                    </div>
                  </div>
                </div>
                <i className="fa-solid fa-chevron-right text-slate-400 shrink-0 text-xs" />
              </button>
            </div>

            {/* PANNEAU 1 : COMPTE & SÉCURITÉ */}
            <div id="settings-panel-account" className="hidden space-y-4">
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <i className="fa-solid fa-user-doctor text-medical-600" /> Mon Compte, Rôle &amp; Sécurité
                  </h3>
                  <button
                    type="button"
                    onClick={() => openAccountModal()}
                    className="px-3.5 py-2 rounded-xl bg-medical-600 hover:bg-medical-700 text-white font-bold whitespace-nowrap touch-btn"
                  >
                    <i className="fa-solid fa-pen-to-square mr-1" /> Modifier compte / mot de passe
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <div className="text-[11px] text-slate-500">Type de compte</div>
                    <div id="settings-account-role" className="font-bold text-slate-900">Utilisateur simple</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Nature du compte</div>
                    <div id="settings-account-nature" className="font-bold text-slate-900">Étudiant / Praticien</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Matricule &amp; Pseudonyme</div>
                    <div id="settings-account-pseudo" className="font-bold text-slate-900">—</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Statut &amp; Profil</div>
                    <div className="font-bold text-slate-900">
                      <span id="settings-account-status">Approuvé</span> · <span id="settings-account-origin">Malagasy</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    id="settings-account-interpreter-btn"
                    href="/interprete.html"
                    className="hidden px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold whitespace-nowrap touch-btn"
                  >
                    <i className="fa-solid fa-headset mr-1" /> Espace Interprète MG ↔ FR
                  </a>
                  <button
                    type="button"
                    id="settings-account-admin-btn"
                    onClick={() => openAdminView()}
                    className="hidden px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold whitespace-nowrap touch-btn"
                  >
                    <i className="fa-solid fa-user-shield mr-1" /> Gérer les comptes (Admin)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold whitespace-nowrap touch-btn ml-auto"
                  >
                    <i className="fa-solid fa-right-from-bracket mr-1" /> Déconnexion
                  </button>
                </div>
              </div>
            </div>

            {/* PANNEAU 2 : CONFIGURATIONS IA & CLÉS */}
            <div id="settings-panel-ai" className="hidden space-y-4">
              {/* CONFIGURATION MODÈLES IA (GEMINI GRATUIT, GAMMES & CLÉ API EXTERNE) */}
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <i className="fa-solid fa-robot text-medical-600" /> Modèles IA (Gemini gratuit, Gammes &amp; Clé API externe)
                  </h3>
                  <div
                    id="gemini-free-badge"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[11px]"
                  >
                    <i className="fa-solid fa-circle-check text-emerald-600" />
                    <span>Gemini via serveur (GEMINI_API_KEY)</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-[230px]">
                    <label htmlFor="openrouter-model" className="text-slate-700 font-bold shrink-0">
                      Modèle actif :
                    </label>
                    <select
                      id="openrouter-model"
                      defaultValue="google|gemini-4-hydrogen"
                      className="flex-1 sm:max-w-md bg-slate-50 text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-medical-500"
                    >
                      <optgroup label="Gamme Flash (Google Gemini)">
                        <option value="google|gemini-3.8-flash">Gemini 3.8 Flash (gemini-3.8-flash)</option>
                        <option value="google|gemini-3.6-flash">Gemini 3.6 Flash (gemini-3.6-flash)</option>
                        <option value="google|gemini-3-flash-preview">Gemini 3 Flash Preview (gemini-3-flash-preview)</option>
                      </optgroup>
                      <optgroup label="Gamme Flash-Lite (Google Gemini)">
                        <option value="google|gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite (gemini-3.5-flash-lite)</option>
                        <option value="google|gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (gemini-3.1-flash-lite)</option>
                      </optgroup>
                      <optgroup label="Autres modèles Gemini 4 &amp; Série Pro">
                        <option value="google|gemini-4-hydrogen">Gemini 4 Hydrogen — Gratuit recommandé (gemini-4-hydrogen)</option>
                        <option value="google|gemini-4-carbon">Gemini 4 Carbon — Clé payante (gemini-4-carbon)</option>
                        <option value="google|gemini-4-neon">Gemini 4 Neon — Clé payante (gemini-4-neon)</option>
                        <option value="google|gemini-3.1-pro-preview">Gemini 3.1 Pro (gemini-3.1-pro-preview)</option>
                      </optgroup>
                      <optgroup label="OpenRouter (API Gratuite :free · Clé externe)">
                        <option value="openrouter|meta-llama/llama-3.3-70b-instruct:free">OpenRouter · Llama 3.3 70B (:free)</option>
                        <option value="openrouter|google/gemma-3-27b-it:free">OpenRouter · Gemma 3 27B (:free)</option>
                        <option value="openrouter|deepseek/deepseek-r1:free">OpenRouter · DeepSeek R1 (:free)</option>
                        <option value="openrouter|qwen/qwen-2.5-72b-instruct:free">OpenRouter · Qwen 2.5 72B (:free)</option>
                        <option value="openrouter|mistralai/mistral-small-3.1-24b-instruct:free">OpenRouter · Mistral Small 3.1 (:free)</option>
                      </optgroup>
                      <optgroup label="Groq &amp; Mistral (API Gratuite · Clé externe)">
                        <option value="groq|llama-3.3-70b-versatile">Groq · Llama 3.3 70B Versatile</option>
                        <option value="groq|llama-3.1-8b-instant">Groq · Llama 3.1 8B Instant</option>
                        <option value="mistral|open-mistral-nemo">Mistral · Open Mistral Nemo</option>
                      </optgroup>
                    </select>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      id="gemini-ranges-toggle-btn"
                      className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-medical-700 border border-sky-200 font-bold flex items-center gap-1.5 transition"
                      title="Voir les gammes et variantes spécialisées Gemini"
                    >
                      <i className="fa-solid fa-layer-group text-medical-600" />
                      <span>Gammes Gemini</span>
                    </button>
                    <button
                      type="button"
                      id="toggle-external-key-editor-btn"
                      aria-expanded="false"
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold flex items-center gap-1.5 transition"
                      title="Éditer votre clé API externe (OpenRouter, Groq, Mistral)"
                    >
                      <span id="external-key-status-dot" className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                      <i className="fa-solid fa-key text-amber-600" />
                      <span>Éditeur clé API externe</span>
                    </button>
                  </div>
                </div>

                <div
                  id="openrouter-api-key-wrap"
                  className="hidden p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-wrap items-center gap-2 text-xs"
                >
                  <span className="text-amber-900 font-bold shrink-0 flex items-center gap-1.5">
                    <i className="fa-solid fa-key text-amber-600" />
                    Clé API externe (OpenRouter / Groq / Mistral) :
                  </span>
                  <div className="flex items-center gap-1.5 flex-1 min-w-[220px]">
                    <input
                      type="password"
                      id="openrouter-api-key"
                      placeholder="Coller votre clé API OpenRouter, Groq ou Mistral..."
                      className="w-full bg-white text-slate-800 placeholder-slate-400 px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-medical-500 text-xs font-mono"
                    />
                    <button
                      type="button"
                      id="toggle-external-key-vis-btn"
                      className="px-2.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200"
                      title="Afficher / masquer la clé"
                    >
                      <i id="toggle-external-key-vis-icon" className="fa-solid fa-eye" />
                    </button>
                    <button
                      type="button"
                      id="save-external-key-btn"
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                    >
                      Enregistrer
                    </button>
                    <button
                      type="button"
                      id="clear-external-key-btn"
                      className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold"
                      title="Effacer la clé"
                    >
                      Effacer
                    </button>
                  </div>
                </div>

                <div
                  id="gemini-ranges-drawer"
                  className="hidden p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 space-y-1.5"
                >
                  <div>
                    <strong className="text-slate-900">Gamme Flash :</strong> gemini-3.8-flash, gemini-3.6-flash, gemini-3-flash-preview ·{' '}
                    <span className="text-slate-600">Variantes spécialisées : Gemini 3.8 Flash TTS, Flash-Lite TTS, 3.8 Live / Extended Thinking, Omni Flash, Nano Banana 2.1 / 2 / 2 Lite / Pro</span>
                  </div>
                  <div>
                    <strong className="text-slate-900">Gamme Flash-Lite :</strong> gemini-3.5-flash-lite, gemini-3.1-flash-lite
                  </div>
                  <div>
                    <strong className="text-slate-900">Autres modèles :</strong> gemini-4-hydrogen, gemini-4-carbon, gemini-4-neon (Gemini 4 Argon déprécié), gemini-3.1-pro-preview ·{' '}
                    <span className="text-slate-600">Ouverts &amp; spécialisés : Gemma 4, Gemini 3.5 Transcribe, Gemini 4 Live / Live Translate, Genie 4</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-600">
                    Gérez vos fichiers JSON d&apos;orientation diagnostique utilisés par l&apos;IA lors de la rédaction :
                  </span>
                  <button
                    type="button"
                    onClick={() => openLibraryView()}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold whitespace-nowrap"
                  >
                    <i className="fa-solid fa-book-bookmark mr-1" /> Ouvrir la Bibliothèque JSON
                  </button>
                </div>
              </div>

              {/* SECTION ADMIN UNIQUEMENT : CONFIGURATION DYNAMIQUE CLÉ API GEMINI (SERVEUR) */}
              <div id="settings-admin-gemini-container" className="hidden" />
            </div>

            {/* PANNEAU 3 : PERSONNALISATION OM & RÉDACTION */}
            <div id="settings-panel-om" className="hidden space-y-4">
              {/* STRUCTURE & RÉDACTION */}
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <i className="fa-solid fa-list-check text-medical-600" /> 1. Structure et ordre de l&apos;observation
                  </h3>
                  <button
                    type="button"
                    onClick={() => void saveGeneralSettingsFromUI()}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-xs touch-btn"
                  >
                    <i className="fa-solid fa-floppy-disk mr-1" /> Enregistrer mes paramètres
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Titre général de l&apos;observation</label>
                    <input
                      type="text"
                      id="settings-obs-title"
                      placeholder="ex: L'observation en psychiatrie"
                      className="w-full p-2.5 border rounded-xl bg-slate-50 focus:bg-white font-semibold outline-none focus:ring-2 focus:ring-medical-500"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer w-full font-semibold text-slate-700">
                      <input type="checkbox" id="settings-include-hyphens" className="rounded text-medical-600" />
                      <span>Afficher un tiret &laquo; - &raquo; sur les champs vides (sinon laisser vide)</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Consignes personnalisées de rédaction (pour IA &amp; style clinique)
                  </label>
                  <textarea
                    id="settings-drafting-prompt"
                    rows={3}
                    placeholder="Ex: Toujours rédiger en phrases complètes, insister sur la tolérance du traitement et le contexte socio-familial..."
                    className="w-full p-2.5 border rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500 leading-relaxed"
                  />
                </div>

                <div className="space-y-2 pt-1">
                  <div className="font-bold text-slate-700">Rubriques actives, libellés et ordre d&apos;affichage :</div>
                  <div id="settings-sections-list" className="space-y-2" />
                </div>
              </div>

              {/* ZONES DE TEXTE PERSONNALISÉES */}
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2 border-b pb-2">
                  <i className="fa-solid fa-square-plus text-blue-600" /> 2. Ajouter des zones de texte personnalisées
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Titre de la zone</label>
                    <input
                      type="text"
                      id="new-zone-title"
                      placeholder="ex: Examens antérieurs / Contexte familial"
                      className="w-full p-2 border rounded-xl bg-slate-50 focus:bg-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Emplacement dans la fiche</label>
                    <select id="new-zone-placement" defaultValue="conclusion" className="w-full p-2 border rounded-xl bg-slate-50 font-semibold outline-none">
                      <option value="form_top">Haut de la fiche</option>
                      <option value="atcd">Section ATCD</option>
                      <option value="hdm">Section Histoire de la maladie</option>
                      <option value="examen_phy">Section Examen physique</option>
                      <option value="examen_psy">Section Examen psychiatrique</option>
                      <option value="conclusion">Section Conclusion / CAT</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Texte pré-rempli par défaut (optionnel)</label>
                    <input
                      type="text"
                      id="new-zone-default"
                      placeholder="Texte inséré automatiquement..."
                      className="w-full p-2 border rounded-xl bg-slate-50 focus:bg-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Indication (placeholder)</label>
                    <input
                      type="text"
                      id="new-zone-placeholder"
                      placeholder="ex: Saisir ici..."
                      className="w-full p-2 border rounded-xl bg-slate-50 focus:bg-white outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input type="checkbox" id="new-zone-include" defaultChecked className="rounded text-blue-600" />
                    <span>Inclure automatiquement cette zone dans l&apos;observation générée et Word</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => void addCustomTextZoneFromUI()}
                    className="px-4 py-2 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-bold touch-btn"
                  >
                    <i className="fa-solid fa-plus mr-1" /> Ajouter la zone de texte
                  </button>
                </div>
                <div id="settings-custom-zones-list" className="space-y-2 pt-1" />
              </div>

              {/* BOUTONS BLEUS AVEC AUTO-REMPLISSAGE */}
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2 border-b pb-2">
                  <i className="fa-solid fa-wand-magic-sparkles text-blue-600" /> 3. Boutons bleus avec auto-remplissage
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Libellé du bouton bleu</label>
                    <input
                      type="text"
                      id="new-blue-label"
                      placeholder="ex: + Patient calme et coopérant"
                      className="w-full p-2 border rounded-xl bg-slate-50 focus:bg-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Champ cible à remplir</label>
                    <select id="new-blue-target" className="w-full p-2 border rounded-xl bg-slate-50 font-semibold outline-none" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-600 block mb-1">Texte inséré automatiquement au clic</label>
                    <textarea
                      id="new-blue-text"
                      rows={2}
                      placeholder="Texte complet qui sera ajouté ou remplacé dans le champ choisi..."
                      className="w-full p-2 border rounded-xl bg-slate-50 focus:bg-white outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label className="font-bold text-slate-600">Action :</label>
                    <select id="new-blue-mode" defaultValue="append" className="p-2 border rounded-xl bg-slate-50 font-semibold outline-none">
                      <option value="append">Ajouter à la suite du texte</option>
                      <option value="replace">Remplacer le contenu du champ</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => void addCustomBlueButtonFromUI()}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-xs touch-btn"
                  >
                    <i className="fa-solid fa-plus mr-1" /> Créer le bouton bleu
                  </button>
                </div>
                <div id="settings-blue-buttons-list" className="space-y-2 pt-1" />
              </div>

              {/* ACTIONS GLOBALES OM */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3.5 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  id="settings-reset-btn"
                  onClick={() => void resetObservationSettingsToDefault()}
                  className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold touch-btn"
                >
                  Réinitialiser par défaut
                </button>
                <button
                  type="button"
                  onClick={() => void saveGeneralSettingsFromUI()}
                  className="px-5 py-2.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl text-xs font-bold shadow touch-btn"
                >
                  <i className="fa-solid fa-check mr-1" /> Tout enregistrer pour mon compte
                </button>
              </div>
            </div>

            {/* PANNEAU 4 : STAGE VALIDÉ & HISTORIQUE */}
            <div id="settings-panel-stage" className="hidden space-y-4">
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <i className="fa-solid fa-hospital-user text-emerald-600" /> Stage validé, retrait &amp; historique des périodes
                  </h3>
                </div>
                <div id="settings-stage-membership-body" />
                <div className="space-y-1.5 pt-1">
                  <div className="font-bold text-slate-700">
                    Historique de mes stages &amp; cas conservés par période :
                  </div>
                  <div id="settings-stage-history-list" className="space-y-2" />
                </div>
              </div>
            </div>

            {/* PANNEAU 5 : APPARENCE & SAUVEGARDE */}
            <div id="settings-panel-app" className="hidden space-y-4">
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2 border-b pb-2">
                  <i className="fa-solid fa-palette text-amber-600" /> Apparence, Bibliothèque &amp; Sauvegarde
                </h3>
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <div className="font-bold text-slate-900">Thème visuel de l&apos;application</div>
                    <div id="settings-theme-status-label" className="text-[11px] text-slate-500">Actif : Clair</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleThemeMode()}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold whitespace-nowrap touch-btn"
                  >
                    <i className="fa-solid fa-circle-half-stroke mr-1" /> Changer de thème
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => openLibraryView()}
                    className="p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-bold text-left flex items-center justify-between gap-2 touch-btn"
                  >
                    <span><i className="fa-solid fa-book-bookmark mr-1.5" /> Ouvrir la Bibliothèque</span>
                    <i className="fa-solid fa-chevron-right text-[10px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => exportLocalBackupJSON()}
                    className="p-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 font-bold text-left flex items-center justify-between gap-2 touch-btn"
                  >
                    <span><i className="fa-solid fa-download mr-1.5" /> Exporter sauvegarde JSON</span>
                    <i className="fa-solid fa-chevron-right text-[10px]" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* VUE 4B : BIBLIOTHÈQUE CLINIQUE & ORIENTATIONS DIAGNOSTIQUES JSON */}
          <section id="view-library" className="hidden space-y-4">
            <div id="library-view-content" className="space-y-4" />
          </section>

          {/* VUE 5 : ADMINISTRATION & DEMANDES D'ACCÈS */}
          <section id="view-admin" className="hidden space-y-4">
            <div id="admin-view-content" />
          </section>
        </main>

        {/* Bottom Navigation */}
        <footer className="bg-white/95 backdrop-blur-md border-t border-slate-200/80 fixed bottom-0 left-0 right-0 z-30">
          <div className="max-w-5xl mx-auto grid grid-cols-5 p-1.5 gap-1">
            <button
              type="button"
              onClick={() => switchView('stages')}
              id="nav-btn-stages"
              className="py-2 flex flex-col items-center text-medical-600 font-bold text-[10px] sm:text-xs rounded-xl bg-sky-50 relative min-w-0"
            >
              <i className="fa-solid fa-hospital text-base" />
              <span className="truncate max-w-full">Stages</span>
            </button>
            <button
              type="button"
              onClick={() => switchView('rooms')}
              id="nav-btn-rooms"
              className="py-2 flex flex-col items-center text-slate-500 font-medium text-[10px] sm:text-xs rounded-xl hover:bg-slate-50 relative min-w-0"
            >
              <i className="fa-solid fa-bed-pulse text-base" />
              <span className="truncate max-w-full">Salles</span>
            </button>
            <button
              type="button"
              onClick={() => switchView('list')}
              id="nav-btn-list"
              className="py-2 flex flex-col items-center text-slate-500 font-medium text-[10px] sm:text-xs rounded-xl hover:bg-slate-50 relative min-w-0"
            >
              <i className="fa-solid fa-list-ul text-base" />
              <span className="truncate max-w-full">Patients</span>
            </button>
            <button
              type="button"
              onClick={() => startNewPatient()}
              id="nav-btn-new"
              className="py-2 flex flex-col items-center text-slate-500 font-medium text-[10px] sm:text-xs rounded-xl hover:bg-slate-50 relative min-w-0"
            >
              <i className="fa-solid fa-circle-plus text-base" />
              <span className="truncate max-w-full">Nouveau</span>
            </button>
            <button
              type="button"
              onClick={() => openFriendsView()}
              id="nav-btn-friends"
              className="py-2 flex flex-col items-center text-slate-500 font-medium text-[10px] sm:text-xs rounded-xl hover:bg-slate-50 relative min-w-0"
            >
              <i className="fa-solid fa-user-group text-base" />
              <span className="truncate max-w-full">Amis</span>
              <span
                id="nav-friends-badge"
                className="hidden absolute top-1 right-1 sm:right-3 bg-emerald-500 text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full"
              >
                0
              </span>
            </button>
          </div>
        </footer>
      </div>

      {/* MODAL COMPTE & TEMPLATES */}
      <div
        id="account-modal"
        className="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      >
        <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 p-4 sm:p-5 text-xs max-h-[90vh] overflow-y-auto divide-y divide-slate-100">
          <div className="flex items-center justify-between pb-3">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <i className="fa-solid fa-user-doctor text-medical-600" /> Mon Compte &amp; Sécurité
            </h3>
            <button
              type="button"
              onClick={() => closeAccountModal()}
              className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 text-base flex items-center justify-center"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>

          <div className="py-3.5 space-y-2">
            <div className="text-[11px] text-slate-500">Connecté en tant que</div>
            <div id="account-current-email" className="font-bold text-slate-900 text-xs break-all">
              —
            </div>
            <div id="account-current-matricule" className="font-mono text-[11px] font-semibold text-medical-700">
              Matricule : —
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span
                id="account-type-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 text-sky-800"
              >
                Utilisateur simple
              </span>
              <span
                id="account-nature-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800"
              >
                Nature : Étudiant / Praticien
              </span>
              <span
                id="account-status-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700"
              >
                Statut
              </span>
            </div>
            <div id="account-current-uid" className="font-mono text-[10px] text-slate-400 break-all" />
            <div id="account-interpreter-portal-wrap" className="hidden pt-1">
              <a
                href="/interprete.html"
                className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition touch-btn"
              >
                <i className="fa-solid fa-headset" />
                <span>Ouvrir l&apos;Espace Interprète MG ↔ FR</span>
              </a>
            </div>
          </div>

          <div className="space-y-2 py-3.5">
            <label className="font-semibold text-slate-800 block">
              Nature du compte (Étudiant, Interprète ou Les deux)
            </label>
            <div className="flex gap-2">
              <select
                id="account-requested-nature"
                defaultValue="etudiant"
                className="flex-1 p-2 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold"
              >
                <option value="etudiant">Étudiant / Praticien uniquement</option>
                <option value="interprete">Interprète MG ↔ FR uniquement</option>
                <option value="les_deux">Les deux (Étudiant &amp; Interprète)</option>
              </select>
              <button
                type="button"
                onClick={() => void handleUpdateRequestedNature()}
                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-semibold touch-btn"
              >
                Enregistrer
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Pour un utilisateur standard, toute modification de nature est soumise à validation de l&apos;administrateur.
            </p>
          </div>

          <div className="space-y-2 py-3.5">
            <label className="font-semibold text-slate-800 block">
              Pseudonyme clinique (affiché avec votre matricule à la place du nom)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                id="account-display-name"
                placeholder="ex: InternePsy01"
                className="flex-1 p-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none"
              />
              <button
                type="button"
                onClick={() => void handleUpdateDisplayName()}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold touch-btn"
              >
                Enregistrer
              </button>
            </div>
          </div>

          <div className="space-y-2 py-3.5">
            <label className="font-semibold text-slate-800 block">
              Profil linguistique (besoin d&apos;interprète MG ↔ FR)
            </label>
            <div className="flex gap-2">
              <select
                id="account-student-origin"
                defaultValue="malagasy"
                className="flex-1 p-2 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold"
              >
                <option value="malagasy">Étudiant / Praticien Malagasy (pas besoin d&apos;interprète)</option>
                <option value="etranger">Étudiant / Praticien Étranger (aide bilingue &amp; interprètes)</option>
              </select>
              <button
                type="button"
                onClick={() => void handleUpdateStudentOrigin()}
                className="px-3.5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-semibold touch-btn"
              >
                Appliquer
              </button>
            </div>
          </div>

          <div className="space-y-2 py-3.5">
            <label className="font-semibold text-slate-800 block">E-mail de secours / relais de sécurité</label>
            <div className="flex gap-2">
              <input
                type="email"
                id="account-recovery-email"
                placeholder="secours@email.com"
                className="flex-1 p-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none"
              />
              <button
                type="button"
                onClick={() => void handleUpdateRecoveryEmail()}
                className="px-3.5 py-2 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-semibold touch-btn"
              >
                Mettre à jour
              </button>
            </div>
            <button
              type="button"
              onClick={() => void handleSendResetForCurrentUser()}
              className="text-[11px] font-semibold text-medical-600 hover:text-medical-800 underline"
            >
              Envoyer un e-mail de réinitialisation du mot de passe à l&apos;adresse de secours
            </button>
          </div>

          <div className="space-y-2 py-3.5">
            <label className="font-semibold text-slate-800 block">Changer le mot de passe</label>
            <input
              type="password"
              id="account-current-password"
              placeholder="Mot de passe actuel"
              className="w-full p-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none"
            />
            <input
              type="password"
              id="account-new-password"
              placeholder="Nouveau mot de passe (min. 6 caractères)"
              className="w-full p-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none"
            />
            <button
              type="button"
              onClick={() => void handleChangePassword()}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold touch-btn"
            >
              Mettre à jour le mot de passe
            </button>
          </div>

          <div className="py-3.5">
            <button
              type="button"
              onClick={() => exportLocalBackupJSON()}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold touch-btn flex items-center justify-center gap-2"
            >
              <i className="fa-solid fa-download text-medical-600" /> Exporter sauvegarde JSON complète
            </button>
          </div>

          <div id="user-templates-panel" className="space-y-2.5 pt-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                <i className="fa-solid fa-layer-group text-medical-600" /> Mes Templates (Modifications à chaud)
              </span>
              <span id="user-templates-count" className="tabular-nums text-[11px] font-semibold text-slate-500">
                0 modèle(s)
              </span>
            </div>

            <input type="hidden" id="tpl-edit-id" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                id="tpl-name-input"
                placeholder="Nom du modèle"
                className="sm:col-span-2 p-2 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold"
              />
              <select
                id="tpl-category-input"
                defaultValue="obs"
                className="p-2 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold"
              >
                <option value="obs">Observation</option>
                <option value="evo">Évolution</option>
                <option value="cat">CAT / Traitement</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                id="tpl-visibility-input"
                defaultValue="private"
                onChange={() => handleTemplateVisibilityInputChange()}
                className="p-2 border border-slate-200 rounded-xl bg-slate-50/70 font-semibold"
              >
                <option value="private">Privé (moi uniquement)</option>
                <option value="group">Groupe sélectionné</option>
                <option value="public">Public (tous les utilisateurs)</option>
              </select>
              <select
                id="tpl-group-input"
                className="hidden p-2 border border-indigo-200 rounded-xl bg-indigo-50/40 font-semibold text-indigo-900"
              >
                <option value="">-- Choisir un groupe --</option>
              </select>
            </div>

            <textarea
              id="tpl-content-input"
              rows={3}
              placeholder="Contenu du modèle ({{NOM}}, {{AGE}}, {{MOTIF}}, {{SALLE}}, {{LIT}})..."
              className="w-full p-2 border border-slate-200 rounded-xl bg-slate-50/70 font-mono text-xs"
            />

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => void saveUserTemplateFromUI()}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold touch-btn"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => loadCurrentFormAsNewTemplate()}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold touch-btn"
              >
                Copier obs. actuelle
              </button>
              <button
                type="button"
                onClick={() => void resetAccountTemplates()}
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl font-semibold touch-btn"
              >
                Réinitialiser
              </button>
            </div>

            <div id="user-templates-list" className="space-y-2 max-h-56 overflow-y-auto pr-1" />
          </div>
        </div>
      </div>

      {/* BULLE FLOTTANTE MESSAGERIE TYPE FACEBOOK MESSENGER */}
      <div id="messenger-bubble" className="fixed bottom-20 right-4 z-40">
        <button
          type="button"
          onClick={() => toggleMessengerWindow()}
          id="messenger-fab"
          className="w-12 h-12 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white shadow-xl flex items-center justify-center text-lg touch-btn relative"
          title="Messagerie Privée & Groupes"
        >
          <i className="fa-brands fa-facebook-messenger" />
          <span
            id="messenger-badge"
            className="hidden absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full"
          >
            0
          </span>
        </button>

        <div id="messenger-window" className="hidden" />
      </div>

      {/* MODALE OBLIGATOIRE DE PURGE DES SAISIES VOCALES */}
      <div
        id="voice-purge-modal"
        className="hidden fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-purge-modal-title"
      >
        <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-rose-200 p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg shrink-0">
              <i className="fa-solid fa-shield-halved" />
            </div>
            <div className="space-y-1">
              <h3 id="voice-purge-modal-title" className="font-extrabold text-sm text-slate-900">
                Observation enregistrée — Purge vocale obligatoire
              </h3>
              <p id="voice-purge-modal-detail" className="text-xs text-slate-600 leading-relaxed">
                L&apos;observation écrite a bien été sauvegardée. Pour garantir la confidentialité médicale, les enregistrements audio et transcriptions temporaires en mémoire doivent être définitivement effacés maintenant.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => confirmMandatoryVoicePurge()}
            className="w-full py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs sm:text-sm shadow-lg flex items-center justify-center gap-2 touch-btn"
          >
            <i className="fa-solid fa-trash-can" /> Effacer les saisies vocales maintenant
          </button>
        </div>
      </div>

      <OfflineIndicator />
    </div>
  );
}
