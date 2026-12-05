import { useEffect } from 'react';
import {
  addEvolutionEntry,
  applySelectedUserTemplate,
  cancelEditEvolution,
  closeRecordsManager,
  copyElementText,
  copyEvolutionForAI,
  copyPresentationFull,
  extendEvolutionHistory,
  initMedObsApp,
  jumpToTodayEvolution,
  loadCurrentFormAsNewTemplate,
  refreshPresentationTab,
  renderPatientsList,
  resetAccountTemplates,
  saveCurrentPatient,
  saveEditedEvolution,
  saveUserTemplateFromUI,
  startNewPatient,
  switchFormTab,
  switchView,
  toggleThemeMode,
} from './medobs/app';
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
  openAccountModal,
} from './medobs/firebase-auth';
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
  generateDiagnosticHypothesesSection,
  generateEvolutionText,
  generateEvolutionWithAI,
  generateObservationText,
  generateObservationWithAI,
  suggestParacliniqueFromCourses,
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
  setRoomFilter,
} from './medobs/rooms';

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
        className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-medical-900 via-medical-700 to-slate-900"
      >
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-medical-100 text-medical-700 text-2xl shadow-inner">
              <i className="fa-solid fa-brain" />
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
                Nom / Prénom (pour inscription)
              </label>
              <input
                type="text"
                id="auth-display-name"
                placeholder="ex: Dr Rindratiana"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-medical-500 outline-none"
              />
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
        </div>
      </div>

      {/* APPLICATION PRINCIPALE */}
      <div id="app-container" className="hidden min-h-screen flex flex-col pb-20">
        {/* Top Header */}
        <header className="bg-medical-700 text-white sticky top-0 z-30 shadow-md">
          <div className="max-w-5xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <i className="fa-solid fa-hospital-user text-xl text-sky-200 shrink-0" />
              <div className="truncate">
                <span className="font-bold text-sm sm:text-base tracking-tight">MedObs</span>
                <span
                  id="sync-status"
                  className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-100 font-medium"
                >
                  Actif
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
              <button
                type="button"
                onClick={() => toggleThemeMode()}
                id="header-theme-btn"
                className="text-xs bg-white/10 hover:bg-white/20 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition touch-btn"
                title="Basculer thème clair / sombre"
              >
                <i id="header-theme-icon" className="fa-solid fa-moon text-sky-200" />
                <span id="header-theme-label" className="hidden sm:inline">
                  Sombre
                </span>
              </button>

              <button
                type="button"
                onClick={() => openGroupsModal()}
                className="text-xs bg-teal-500/25 hover:bg-teal-500/35 border border-teal-300/30 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition touch-btn relative"
                title="Groupes & Messagerie"
              >
                <i className="fa-solid fa-users text-teal-100" />
                <span className="hidden sm:inline">Groupes</span>
                <span
                  id="header-messenger-badge"
                  className="hidden bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                >
                  0
                </span>
              </button>

              <button
                type="button"
                onClick={() => openAccountModal()}
                className="text-xs bg-white/10 hover:bg-white/20 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition touch-btn"
                title="Gérer le compte, mot de passe et e-mail de secours"
              >
                <i className="fa-solid fa-user-gear text-sky-200" />
                <span id="header-account-label" className="hidden md:inline max-w-[130px] truncate">
                  Compte
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="text-xs bg-white/10 hover:bg-white/20 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition touch-btn"
                title="Déconnexion"
              >
                <i className="fa-solid fa-right-from-bracket" />
                <span className="hidden sm:inline">Quitter</span>
              </button>
            </div>
          </div>

          {/* Barre configuration IA */}
          <div className="bg-medical-800/90 border-t border-white/10 px-3 sm:px-4 py-1.5">
            <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                <i className="fa-solid fa-key text-amber-300" />
                <input
                  type="password"
                  id="openrouter-api-key"
                  placeholder="Clé API Gemini / OpenRouter / Groq / Mistral..."
                  className="w-full bg-white/10 text-white placeholder-sky-200/70 px-2.5 py-1 rounded-lg border border-white/15 focus:outline-none focus:bg-white/20 text-xs"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sky-200 hidden sm:inline">Modèle :</span>
                <select
                  id="openrouter-model"
                  defaultValue="google|gemini-2.5-flash"
                  className="bg-medical-900 text-white border border-white/20 rounded-lg px-2 py-1 text-xs outline-none"
                >
                  <option value="google|gemini-2.5-flash">Gemini 2.5 Flash (Google AI Studio)</option>
                  <option value="google|gemini-2.5-pro">Gemini 2.5 Pro (Google AI Studio)</option>
                  <option value="openrouter|openai/gpt-4o-mini">OpenRouter · GPT-4o Mini</option>
                  <option value="openrouter|deepseek/deepseek-chat">OpenRouter · DeepSeek Chat</option>
                  <option value="openrouter|meta-llama/llama-3.3-70b-instruct:free">
                    OpenRouter · Llama 3.3 70B (Gratuit)
                  </option>
                  <option value="groq|llama-3.3-70b-versatile">Groq · Llama 3.3 70B</option>
                  <option value="mistral|mistral-small-latest">Mistral · Small Latest</option>
                </select>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-5xl w-full mx-auto p-3 sm:p-4 space-y-4">
          {/* VUE 0 : SALLES & LITS */}
          <section id="view-rooms" className="space-y-4">
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-2">
                    <i className="fa-solid fa-bed-pulse text-medical-600" />
                    <span>Salles &amp; Lits — Suivi Quotidien</span>
                  </h2>
                  <p id="rooms-today-label" className="text-xs text-slate-500">
                    Tournée du jour
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    id="rooms-stats-badge"
                    className="text-xs font-bold px-3 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200"
                  >
                    0 / 0 validés
                  </span>
                  <div className="flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setRoomFilter('all')}
                      id="rflt-all"
                      className="px-2.5 py-1 rounded-lg bg-white text-slate-800 shadow-sm"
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

              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div id="rooms-progress-bar" className="h-full bg-emerald-50 transition-all duration-300 w-0 !bg-emerald-500" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1 text-xs">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    id="new-room-name-input"
                    placeholder="Nouvelle salle (ex: Salle C)..."
                    className="flex-1 px-3 py-2 border rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500"
                  />
                  <button
                    type="button"
                    onClick={() => createRoomFromUI()}
                    className="px-3 py-2 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-bold shrink-0 touch-btn"
                  >
                    <i className="fa-solid fa-plus" /> Salle
                  </button>
                </div>

                <div className="flex gap-1.5">
                  <select
                    id="bed-target-room-select"
                    className="px-2.5 py-2 border rounded-xl bg-slate-50 font-semibold outline-none"
                  />
                  <input
                    type="text"
                    id="new-bed-name-input"
                    placeholder="Nom lit (ex: Lit 5)..."
                    className="flex-1 px-2.5 py-2 border rounded-xl bg-slate-50 focus:bg-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => addBedToRoomFromUI()}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shrink-0 touch-btn"
                  >
                    <i className="fa-solid fa-bed" /> + Lit
                  </button>
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => addQuickNumberedBeds()}
                    className="flex-1 px-3 py-2 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-xl font-bold touch-btn"
                  >
                    <i className="fa-solid fa-layer-group mr-1" /> + Lits 1..5 rapides
                  </button>
                  <input
                    type="text"
                    id="room-search-input"
                    onInput={() => renderRoomsView()}
                    placeholder="Filtrer lit/patient..."
                    className="w-36 px-2.5 py-2 border rounded-xl bg-slate-50 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div id="rooms-list-container" className="lg:col-span-5 space-y-3" />

              <div className="lg:col-span-7 bg-white p-4 rounded-2xl shadow-sm border border-slate-200 min-h-[340px]">
                <div id="room-empty-state" className="text-center py-12 text-slate-400 text-xs space-y-2">
                  <i className="fa-solid fa-bed text-3xl text-slate-300" />
                  <p>Sélectionnez un lit à gauche pour afficher ou rédiger l&apos;évolution du patient.</p>
                </div>

                <div id="room-free-bed-panel" className="hidden space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b pb-2">
                    <div>
                      <span id="free-bed-title" className="font-bold text-sm text-slate-800">
                        Lit
                      </span>
                      <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">
                        Lit libre — Rédaction directe
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void openFullFormForSelectedBed()}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-bold touch-btn"
                    >
                      <i className="fa-solid fa-up-right-from-square mr-1" /> Fiche complète
                    </button>
                  </div>

                  <div className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-200 space-y-1">
                    <label className="font-bold text-sky-900 block">
                      Associer un patient existant à ce lit (optionnel) :
                    </label>
                    <select
                      id="free-bed-existing-patient"
                      onChange={() => prefillExistingPatientForBed()}
                      className="w-full p-2 border rounded-lg bg-white font-semibold"
                    >
                      <option value="">-- Nouveau dossier patient sur ce lit --</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input type="text" id="free-bed-nom" placeholder="Nom" className="p-2 border rounded-lg" />
                    <input type="text" id="free-bed-prenom" placeholder="Prénom" className="p-2 border rounded-lg" />
                    <input type="text" id="free-bed-age" placeholder="Âge (ex: 28 ans)" className="p-2 border rounded-lg" />
                    <select id="free-bed-sexe" defaultValue="M" className="p-2 border rounded-lg bg-white">
                      <option value="M">Homme (M)</option>
                      <option value="F">Femme (F)</option>
                    </select>
                  </div>

                  <input
                    type="text"
                    id="free-bed-motif"
                    placeholder="Motif d'hospitalisation / diagnostic..."
                    className="w-full p-2 border rounded-lg font-semibold"
                  />

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Évolution / Notes cliniques du jour :
                    </label>
                    <textarea
                      id="free-bed-notes"
                      rows={4}
                      placeholder="Rédigez ici l'évolution du jour, l'examen mental/physique ou les éléments d'observation..."
                      className="w-full p-2.5 border rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Traitement / Conduite à tenir (CAT) :
                    </label>
                    <input
                      type="text"
                      id="free-bed-cat"
                      placeholder="ex: Poursuite traitement, surveillance..."
                      className="w-full p-2 border rounded-lg"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void saveBedDraftPatient(false)}
                      className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow touch-btn"
                    >
                      <i className="fa-solid fa-check mr-1" /> Enregistrer sur ce lit
                    </button>
                    <button
                      type="button"
                      onClick={() => void saveBedDraftPatient(true)}
                      className="px-3.5 py-2.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-bold shadow touch-btn"
                    >
                      Enregistrer &amp; Ouvrir fiche
                    </button>
                    <button
                      type="button"
                      onClick={() => void openFreeBedPresentation()}
                      className="px-3.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow touch-btn"
                    >
                      Présentation
                    </button>
                  </div>
                </div>

                <div id="room-detail-panel" className="hidden space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 id="room-ws-title" className="text-base font-bold text-slate-900">
                          Patient
                        </h3>
                        <span
                          id="room-ws-status"
                          className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800"
                        >
                          En attente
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
                        className="w-24 px-2 py-1.5 border rounded-lg bg-slate-50 font-semibold"
                      />
                      <input
                        type="text"
                        id="room-ws-lit"
                        placeholder="Lit"
                        className="w-20 px-2 py-1.5 border rounded-lg bg-slate-50 font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => void saveRoomBedFromPanel()}
                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-bold touch-btn"
                        title="Enregistrer Salle / Lit"
                      >
                        <i className="fa-solid fa-floppy-disk" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => goToEvolutionEntryForSelectedBed()}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-pen-to-square" /> Rédiger / Valider Évolution du Jour
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToEditorTemplate('obs')}
                      className="px-3 py-2 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-xl font-bold touch-btn"
                    >
                      Fiche Observation
                    </button>
                    <button
                      type="button"
                      onClick={() => openRoomPresentation()}
                      className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold touch-btn"
                    >
                      <i className="fa-solid fa-display mr-1" /> Présentation
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        <i className="fa-solid fa-clock-rotate-left text-medical-600 mr-1" /> Évolutions (Plus
                        récente en haut)
                      </h4>
                    </div>
                    <div id="room-retrograde-evos" className="space-y-2 max-h-60 overflow-y-auto pr-1" />
                  </div>

                  <div className="pt-2 border-t space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                        <i className="fa-solid fa-file-lines mr-1" /> Observation Complète (A → Z)
                      </h4>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyRoomObservationAtoZ()}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold"
                        >
                          <i className="fa-regular fa-copy mr-1" /> Copier
                        </button>
                        <button
                          type="button"
                          onClick={() => exportRoomObservationWord()}
                          className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-bold"
                        >
                          <i className="fa-solid fa-file-word mr-1" /> Word
                        </button>
                      </div>
                    </div>
                    <div
                      id="room-full-obs-text"
                      className="p-3 rounded-xl bg-slate-50 border text-xs font-mono whitespace-pre-line max-h-56 overflow-y-auto text-slate-700"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* VUE 1 : LISTE DES PATIENTS */}
          <section id="view-list" className="hidden space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-800">Patients</h2>
                <span
                  id="patient-count"
                  className="text-xs bg-medical-100 text-medical-800 font-bold px-2.5 py-0.5 rounded-full"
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
                    placeholder="Rechercher nom, motif, âge..."
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-100 focus:bg-white border border-transparent focus:border-medical-500 rounded-xl text-xs outline-none transition"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => startNewPatient()}
                  className="bg-medical-600 hover:bg-medical-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow touch-btn shrink-0"
                >
                  <i className="fa-solid fa-plus" />
                  <span>Nouveau</span>
                </button>
              </div>
            </div>

            <div id="patients-container" className="space-y-2.5" />

            <div
              id="records-manager-panel"
              className="hidden bg-white p-4 rounded-2xl shadow-md border border-medical-200 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between border-b pb-2">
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
                  className="px-3 py-1.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-bold touch-btn"
                >
                  <i className="fa-solid fa-pen-to-square mr-1" /> Modifier l&apos;observation
                </button>
                <button
                  type="button"
                  id="mgr-sync-btn"
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold touch-btn"
                >
                  <i className="fa-solid fa-cloud-arrow-up mr-1" /> Synchroniser
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="font-bold text-slate-700">
                  Évolutions enregistrées (modifier ou supprimer) :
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
            <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => switchView('list')}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 touch-btn"
                >
                  <i className="fa-solid fa-arrow-left" />
                </button>
                <div className="truncate">
                  <h2 id="display-patient-name" className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    Nouveau Patient
                  </h2>
                  <p id="display-patient-info" className="text-[11px] text-slate-500 truncate">
                    Observation psychiatrique &amp; suivi
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  id="form-save-status-badge"
                  className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600"
                >
                  Brouillon
                </span>
                <button
                  type="button"
                  onClick={() => void saveCurrentPatient(false)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow touch-btn flex items-center gap-1"
                >
                  <i className="fa-solid fa-floppy-disk" />
                  <span>Enregistrer</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyObservationForAI()}
                  className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-semibold flex items-center gap-1 touch-btn"
                  title="Copier l'observation pour coller dans une IA externe"
                >
                  <i className="fa-solid fa-robot" />
                  <span className="hidden sm:inline">Copier IA</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 bg-slate-200/80 p-1 rounded-2xl text-xs font-bold">
              <button
                type="button"
                onClick={() => switchFormTab('obs')}
                id="tab-btn-obs"
                className="py-2.5 rounded-xl bg-white text-medical-700 shadow flex items-center justify-center gap-1.5 transition"
              >
                <i className="fa-solid fa-file-medical" />
                <span>Observation</span>
              </button>
              <button
                type="button"
                onClick={() => switchFormTab('evo')}
                id="tab-btn-evo"
                className="py-2.5 rounded-xl text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 transition"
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
                className="py-2.5 rounded-xl text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 transition"
              >
                <i className="fa-solid fa-display" />
                <span>Présentation</span>
              </button>
            </div>

            {/* TAB 1: OBSERVATION MÉDICALE */}
            <div id="tab-content-obs" className="space-y-4">
              <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <i className="fa-solid fa-layer-group text-medical-600" /> Modèles du compte :
                </span>
                <select
                  id="user-template-select"
                  className="flex-1 min-w-[180px] p-2 border rounded-xl bg-slate-50 font-semibold outline-none"
                >
                  <option value="">-- Insérer un modèle de mon compte --</option>
                </select>
                <button
                  type="button"
                  onClick={() => applySelectedUserTemplate('field-obs-medicale')}
                  className="px-3 py-2 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-bold touch-btn"
                >
                  Insérer
                </button>
                <button
                  type="button"
                  onClick={() => openAccountModal()}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold touch-btn"
                >
                  Gérer / Zéro
                </button>
              </div>

              <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-medical-600 flex items-center gap-1.5">
                  <i className="fa-solid fa-id-card" /> Identité &amp; Données Socio-Démographiques
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="font-medium text-slate-500">Nom</label>
                    <input type="text" id="field-nom" placeholder="Nom" className="w-full p-2 border rounded-lg font-semibold" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Prénom(s)</label>
                    <input type="text" id="field-prenom" placeholder="Prénom(s)" className="w-full p-2 border rounded-lg font-semibold" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Âge</label>
                    <input type="text" id="field-age" placeholder="ex: 24 ans" className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Sexe</label>
                    <select
                      id="field-sexe"
                      defaultValue="M"
                      onChange={() => toggleGynecoBlock()}
                      className="w-full p-2 border rounded-lg bg-white"
                    >
                      <option value="M">Masculin (M)</option>
                      <option value="F">Féminin (F)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">État civil</label>
                    <input type="text" id="field-etatcivil" placeholder="Célibataire..." className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Profession</label>
                    <input type="text" id="field-profession" placeholder="Profession..." className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">NSE (Socio-Éco)</label>
                    <input type="text" id="field-nse" placeholder="Niveau..." className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Scolarité</label>
                    <input type="text" id="field-scolarite" placeholder="Niveau..." className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Religion</label>
                    <input type="text" id="field-religion" placeholder="Religion..." className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Fratrie</label>
                    <input type="text" id="field-fratrie" placeholder="ex: 2/5..." className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Originaire de</label>
                    <input type="text" id="field-origine" placeholder="Ville..." className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Nationalité</label>
                    <input type="text" id="field-nationalite" defaultValue="Malagasy" className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Salle</label>
                    <input type="text" id="field-salle" placeholder="ex: Salle A" className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-500">Lit</label>
                    <input type="text" id="field-lit" placeholder="ex: Lit 1" className="w-full p-2 border rounded-lg" />
                  </div>
                  <div className="col-span-2">
                    <label className="font-medium text-slate-500">Partager avec un groupe</label>
                    <select id="field-shared-group" className="w-full p-2 border rounded-lg bg-white">
                      <option value="">Privé (moi uniquement)</option>
                    </select>
                  </div>
                </div>
                <div className="pt-2">
                  <label className="text-xs font-medium text-slate-500">Motif principal d&apos;hospitalisation</label>
                  <input
                    type="text"
                    id="field-motif"
                    placeholder="ex: Trouble du comportement..."
                    className="w-full p-2 border rounded-lg text-sm font-semibold"
                  />
                </div>
              </div>

              {/* ATCD INTERACTIFS */}
              <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-medical-600 flex items-center gap-1.5">
                  <i className="fa-solid fa-notes-medical" /> Antécédents (ATCD) Interactifs
                </h4>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-3 text-xs">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <i className="fa-solid fa-wine-bottle text-amber-600" /> A. Habitudes Toxiques :
                  </span>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-1.5">
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer">
                      <input type="checkbox" className="atcd-tox-chip" data-tox-key="alcool" value="Alcool" onChange={() => toggleToxDetails()} /> Alcool
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer">
                      <input type="checkbox" className="atcd-tox-chip" data-tox-key="tabac" value="Tabac" onChange={() => toggleToxDetails()} /> Tabac
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer">
                      <input type="checkbox" className="atcd-tox-chip" data-tox-key="cannabis" value="Cannabis / THC" onChange={() => toggleToxDetails()} /> Cannabis / THC
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer">
                      <input type="checkbox" className="atcd-tox-chip" data-tox-key="medicaments" value="Médicaments détournés" onChange={() => toggleToxDetails()} /> Médicaments
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer font-bold text-slate-600">
                      <input type="checkbox" id="atcd-tox-none" onChange={(e) => checkToxNone(e.currentTarget)} /> Aucune habitude toxique
                    </label>
                  </div>

                  <div id="tox-per-substance-container" className="space-y-2.5">
                    <div id="tox-card-alcool" className="hidden p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                      <div className="font-bold text-amber-900">Questionnaire spécifique — Alcool (Éthylisme)</div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                        <input type="text" id="tox-alcool-debut" placeholder="Date de début / Ancienneté" className="w-full p-2 border rounded-lg bg-white" />
                        <input type="text" id="tox-alcool-quantite" placeholder="Type / Quantité / Fréquence" className="w-full p-2 border rounded-lg bg-white" />
                        <input type="text" id="tox-alcool-derniere" placeholder="Dernière prise" className="w-full p-2 border rounded-lg bg-white border-rose-200" />
                        <input type="text" id="tox-alcool-arret" placeholder="Raison d'arrêt / Sevrage" className="w-full p-2 border rounded-lg bg-white" />
                      </div>
                    </div>
                    <div id="tox-card-tabac" className="hidden p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                      <div className="font-bold text-amber-900">Questionnaire spécifique — Tabac</div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                        <input type="text" id="tox-tabac-debut" placeholder="Date de début / Ancienneté" className="w-full p-2 border rounded-lg bg-white" />
                        <input type="text" id="tox-tabac-quantite" placeholder="Quantité (PA / Cig/j)" className="w-full p-2 border rounded-lg bg-white" />
                        <input type="text" id="tox-tabac-derniere" placeholder="Dernière prise" className="w-full p-2 border rounded-lg bg-white border-rose-200" />
                        <input type="text" id="tox-tabac-arret" placeholder="Raison d'arrêt / Dépendance" className="w-full p-2 border rounded-lg bg-white" />
                      </div>
                    </div>
                    <div id="tox-card-cannabis" className="hidden p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                      <div className="font-bold text-amber-900">Questionnaire spécifique — Cannabis / THC</div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                        <input type="text" id="tox-cannabis-debut" placeholder="Date de début / Ancienneté" className="w-full p-2 border rounded-lg bg-white" />
                        <input type="text" id="tox-cannabis-quantite" placeholder="Quantité / Mode / Fréquence" className="w-full p-2 border rounded-lg bg-white" />
                        <input type="text" id="tox-cannabis-derniere" placeholder="Dernière prise" className="w-full p-2 border rounded-lg bg-white border-rose-200" />
                        <input type="text" id="tox-cannabis-arret" placeholder="Raison d'arrêt / Effets" className="w-full p-2 border rounded-lg bg-white" />
                      </div>
                    </div>
                    <div id="tox-card-medicaments" className="hidden p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                      <div className="font-bold text-amber-900">Questionnaire spécifique — Médicaments détournés</div>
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
                    placeholder="✎ Autres précisions toxiques complémentaires..."
                    className="w-full p-2 border rounded-lg bg-white mt-1"
                  />
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-3 text-xs">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <i className="fa-solid fa-brain text-indigo-600" /> B. Antécédents Psychiatriques :
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer">
                      <input type="checkbox" className="atcd-psy-chip" value="Hospitalisation en psychiatrie antérieure" /> Hospitalisation en psychiatrie
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer">
                      <input type="checkbox" className="atcd-psy-chip" value="Épisodes thymiques / MMD antérieurs" /> Épisodes thymiques / MMD
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer font-bold text-slate-600">
                      <input type="checkbox" id="atcd-psy-none" onChange={(e) => checkPsyNone(e.currentTarget)} /> Pas d&apos;ATCD psychiatrique
                    </label>
                  </div>
                  <textarea id="atcd-psy-free" rows={2} placeholder="✎ Précisions psychiatriques..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-3 text-xs">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <i className="fa-solid fa-heart-pulse text-rose-600" /> C. Antécédents Médicaux :
                  </span>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5">
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer">
                      <input type="checkbox" className="atcd-med-chip" value="Épilepsie / Crises convulsives" /> Épilepsie / Crises
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer">
                      <input type="checkbox" className="atcd-med-chip" value="HTA / Diabète" /> HTA / Diabète
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border cursor-pointer font-bold text-slate-600">
                      <input type="checkbox" id="atcd-med-none" onChange={(e) => checkMedNone(e.currentTarget)} /> Pas d&apos;ATCD médical
                    </label>
                  </div>
                  <textarea id="atcd-med-free" rows={2} placeholder="✎ Précisions médicales..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div id="atcd-gyneco-block" className="hidden p-3 bg-rose-50/50 rounded-xl border border-rose-200 space-y-2.5 text-xs">
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <span className="tag-title font-bold text-rose-800 w-full">
                      <i className="fa-solid fa-venus text-rose-600 mr-1" /> D. Antécédents Gynéco-Obstétricaux :
                    </span>
                    <button type="button" className="chip bg-white text-rose-700 border border-rose-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Cycles réguliers, RAS')}>+ Cycles réguliers</button>
                    <button type="button" className="chip bg-white text-rose-700 border border-rose-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Ménarche : RAS')}>+ Ménarche</button>
                    <button type="button" className="chip bg-white text-rose-700 border border-rose-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Gestité / Parité : à préciser')}>+ Gestité / Parité</button>
                    <button type="button" className="chip bg-white text-rose-700 border border-rose-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Pas de grossesse en cours')}>+ Pas de grossesse en cours</button>
                    <button type="button" className="chip bg-white text-rose-700 border border-rose-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Contraception : à préciser')}>+ Contraception</button>
                    <button type="button" className="chip bg-white text-rose-700 border border-rose-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-rose-100 transition-colors" onClick={() => addGynecoTag('Ménopause : RAS')}>+ Ménopause</button>
                  </div>
                  <textarea id="atcd-gyneco-free" rows={2} placeholder="G... P..., cycles, DDR, contraception..." className="w-full p-2 border border-rose-200 rounded-lg bg-white" />
                </div>
              </div>

              {/* BIOGRAPHIE */}
              <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 space-y-3 text-xs">
                <h4 className="text-xs font-bold uppercase tracking-wider text-medical-600 flex items-center gap-1.5">
                  <i className="fa-solid fa-book-open-reader" /> Biographie (Saisie par étape &amp; Validation)
                </h4>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2">
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <span className="tag-title font-bold text-slate-700 w-full">1. Grossesse et naissance :</span>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-grossesse-naissance', 'Grossesse : RAS')}>+ Grossesse RAS</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-grossesse-naissance', "Déroulement de l'accouchement : RAS")}>+ Accouchement RAS</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-grossesse-naissance', 'Accouchement par voie basse')}>+ Voie basse</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-grossesse-naissance', 'Césarienne')}>+ Césarienne</button>
                  </div>
                  <div className="flex gap-1.5">
                    <input type="text" id="bio-grossesse-naissance" placeholder="Précisions grossesse, accouchement..." className="flex-1 p-2 border rounded-lg bg-white" />
                    <button type="button" onClick={() => validateBioSectionToGlobal('Grossesse et naissance', 'bio-grossesse-naissance')} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shrink-0 touch-btn">
                      <i className="fa-solid fa-check" /> Valider
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2">
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <span className="tag-title font-bold text-slate-700 w-full">2. Développement psychomoteur :</span>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-dev-psychomoteur', 'Allaitement maternel : RAS')}>+ Allaitement maternel</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-dev-psychomoteur', 'Marche (18 mois) : RAS')}>+ Marche (18 mois)</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-dev-psychomoteur', 'Début de la parole : RAS')}>+ Début parole</button>
                  </div>
                  <div className="flex gap-1.5">
                    <input type="text" id="bio-dev-psychomoteur" placeholder="Allaitement, diversification, parole, marche..." className="flex-1 p-2 border rounded-lg bg-white" />
                    <button type="button" onClick={() => validateBioSectionToGlobal('Développement psychomoteur', 'bio-dev-psychomoteur')} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shrink-0 touch-btn">
                      <i className="fa-solid fa-check" /> Valider
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2">
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <span className="tag-title font-bold text-slate-700 w-full">3. Vie scolaire &amp; sociale :</span>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-vie-scolaire', 'Début scolarité : RAS')}>+ Début</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-vie-scolaire', 'Relation avec ses camarades : RAS')}>+ Camarades</button>
                  </div>
                  <div className="flex gap-1.5">
                    <input type="text" id="bio-vie-scolaire" placeholder="Début, niveau, relations..." className="flex-1 p-2 border rounded-lg bg-white" />
                    <button type="button" onClick={() => validateBioSectionToGlobal('Vie scolaire', 'bio-vie-scolaire')} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shrink-0 touch-btn">
                      <i className="fa-solid fa-check" /> Valider
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2">
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <span className="tag-title font-bold text-slate-700 w-full">4. Puberté, personnalité &amp; entourage :</span>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-personnalite', 'Personnalité : RAS')}>+ Personnalité RAS</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-personnalite', 'Sociable')}>+ Sociable</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => fillBioSectionField('bio-personnalite', 'Réservé / introverti')}>+ Réservé</button>
                  </div>
                  <div className="flex gap-1.5">
                    <input type="text" id="bio-personnalite" placeholder="Puberté, vie affective, personnalité, entourage..." className="flex-1 p-2 border rounded-lg bg-white" />
                    <button type="button" onClick={() => validateBioSectionToGlobal('Puberté, personnalité & entourage', 'bio-personnalite')} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shrink-0 touch-btn">
                      <i className="fa-solid fa-check" /> Valider
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-sky-50/70 rounded-xl border border-sky-200 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="font-bold text-sky-900">Biographie complète intégrée (Synthèse globale) :</label>
                    <button
                      type="button"
                      onClick={() => validateAllBioSectionsToGlobal()}
                      className="px-3 py-1.5 bg-medical-600 hover:bg-medical-700 text-white rounded-lg font-bold shadow touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-check-double" /> Valider tout dans la Biographie
                    </button>
                  </div>
                  <textarea
                    id="field-biographie"
                    rows={4}
                    placeholder="Les sections validées s'intègrent automatiquement ici..."
                    className="w-full p-2.5 border border-sky-200 rounded-lg bg-white leading-relaxed"
                  />
                </div>
              </div>

              {/* HDM */}
              <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-medical-600 flex items-center gap-1.5">
                  <i className="fa-solid fa-wand-magic-sparkles" /> Histoire de la Maladie (HdM) - Saisie Rapide
                </h4>

                <div className="tags-group flex flex-wrap gap-1.5 items-center">
                  <span className="tag-title text-xs font-bold text-slate-500 w-full">Sommeil &amp; Comportement :</span>
                  <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag("Insomnie d'endormissement")}>+ Insomnie d&apos;endormissement</button>
                  <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Insomnie totale')}>+ Insomnie totale</button>
                  <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Fatigue au réveil')}>+ Fatigue au réveil</button>
                  <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Déambulation et propos inintelligibles')}>+ Déambulation / Propos inintelligibles</button>
                </div>

                <div className="tags-group flex flex-wrap gap-1.5 items-center mt-2">
                  <span className="tag-title text-xs font-bold text-slate-500 w-full">Somatique, Instinctuel &amp; Traitement :</span>
                  <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Appétit conservé')}>+ Appétit conservé</button>
                  <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Sans fièvre')}>+ Sans fièvre</button>
                  <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-full text-xs cursor-pointer hover:bg-sky-100" onClick={() => addTag('Aucun traitement reçu au préalable')}>+ Aucun traitement reçu</button>
                </div>

                <textarea
                  id="field-hdm"
                  rows={4}
                  placeholder="Tapez les notes brutes / mots-clés de l'HdM ici..."
                  className="w-full p-2.5 border rounded-xl bg-slate-50 text-xs mt-2 focus:bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              {/* BILANS PARACLINIQUES */}
              <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 space-y-3 text-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-medical-600 flex items-center gap-1.5">
                    <i className="fa-solid fa-vial-circle-check" /> Bilans Paracliniques à Demander &amp; Résultats Attendus
                  </h4>
                  <button
                    type="button"
                    onClick={() => suggestParacliniqueFromCourses()}
                    className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-[11px] font-bold shadow touch-btn flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-book-medical" /> Proposer selon les cours
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <textarea id="field-paraclinique-demande" rows={4} placeholder="1. Bilans paracliniques à demander..." className="w-full p-2.5 border rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500" />
                  <textarea id="field-paraclinique-attendus" rows={4} placeholder="2. Résultats attendus..." className="w-full p-2.5 border rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500" />
                </div>
              </div>

              {/* EXAMEN PHYSIQUE */}
              <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-medical-600 flex items-center gap-1.5">
                  <i className="fa-solid fa-stethoscope" /> Examen Physique
                </h4>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2 text-xs">
                  <span className="font-bold text-slate-700 block">1. État Général</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-gen-chip" value="Bon état général." /> Bon état général</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-gen-chip" value="Apyrétique." /> Apyrétique</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-gen-chip" value="Absence de signes de déshydratation." /> Absence de signes de déshydratation</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-gen-chip" value="Absence de détresse respiratoire." /> Absence de détresse respiratoire</label>
                  </div>
                  <textarea id="om-gen-free" rows={2} placeholder="✎ Précisions état général..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2 text-xs">
                  <span className="font-bold text-slate-700 block">2. Constantes Vitales</span>
                  <input type="text" id="om-constantes" placeholder="ex: PA: 120/80 mmHg, Pouls: 78/min, T°: 36.8°C, SpO2: 98%" className="w-full p-2 border rounded-lg bg-white" />
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2 text-xs">
                  <span className="font-bold text-slate-700 block">3. Examen Cardiovasculaire</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-cardio-chip" value="Absence de cyanose." /> Absence de cyanose</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-cardio-chip" value="Absence de turgescence jugulaire." /> Absence de turgescence jugulaire</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-cardio-chip" value="Absence d'œdèmes des membres inférieurs." /> Absence d&apos;œdèmes des MI</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-cardio-chip" value="Choc de pointe palpable non dévié." /> Choc de pointe palpable non dévié</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-cardio-chip" value="B1/B2 réguliers, pas de souffle." /> B1/B2 réguliers, pas de souffle</label>
                  </div>
                  <textarea id="om-cardio-free" rows={2} placeholder="✎ Précisions cardiovasculaires..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2 text-xs">
                  <span className="font-bold text-slate-700 block">4. Examen Pleuropulmonaire</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-pulmo-chip" value="Thorax symétrique, mouvements respiratoires réguliers et symétriques." /> Thorax et mouvements symétriques</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-pulmo-chip" value="Murmure vésiculaire bien perçu et symétrique, sans râles." /> Murmure vésiculaire normal, pas de râles</label>
                  </div>
                  <textarea id="om-pulmo-free" rows={2} placeholder="✎ Précisions pleuropulmonaires..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2 text-xs">
                  <span className="font-bold text-slate-700 block">5. Examen Abdominal</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-abdo-chip" value="Abdomen souple, indolore, sans masse palpable ni organomégalie." /> Abdomen souple, indolore</label>
                  </div>
                  <textarea id="om-abdo-free" rows={2} placeholder="✎ Précisions abdominales..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2 text-xs">
                  <span className="font-bold text-slate-700 block">6. Examen Neurologique (Normal)</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-neuro-chip" value="Conscient, vigilant, bien orienté, Glasgow 15/15 (E4V5M6)." /> Conscient, Glasgow 15/15</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-neuro-chip" value="Paires crâniennes (I à XII) intactes." /> Paires crâniennes I à XII intactes</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-neuro-chip" value="Force musculaire conservée aux 4 membres (5/5 MRC)." /> Force 5/5 MRC aux 4 membres</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-neuro-chip" value="ROT présents et symétriques, Babinski absent." /> ROT présents et symétriques, Babinski absent</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-neuro-chip" value="Marche et coordination normales, Romberg négatif." /> Marche et coordination normales</label>
                  </div>
                  <textarea id="om-neuro-free" rows={2} placeholder="✎ Précisions neurologiques..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2 text-xs">
                  <span className="font-bold text-slate-700 block">7. Aires Ganglionnaires</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="om-gang-chip" value="Aires ganglionnaires libres." /> Aires ganglionnaires libres</label>
                  </div>
                  <textarea id="om-gang-free" rows={2} placeholder="✎ Précisions aires ganglionnaires..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>
              </div>

              {/* EXAMEN PSYCHIATRIQUE INITIAL */}
              <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-medical-600 flex items-center gap-1.5">
                    <i className="fa-solid fa-brain" /> Examen Psychiatrique Initial (OM) — Saisie Rapide &amp; Caractéristiques
                  </h4>
                  <label className="flex items-center gap-1 text-[11px] text-medical-700 bg-slate-50 px-2 py-1 rounded border cursor-pointer font-semibold">
                    <input type="checkbox" id="auto-psy-om-cb" onChange={(e) => toggleAutoPsyOM(e.currentTarget)} /> Remplissage auto (signes normaux/négatifs)
                  </label>
                </div>

                <div className="bg-slate-50 p-3 rounded-xl space-y-2 border text-xs">
                  <span className="font-bold text-slate-700 block">A. Présentation, Contact, Comportement &amp; Psychomotricité :</span>
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Tenue adaptée')}>+ Tenue adaptée</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Négligence vestimentaire / hygiène à préciser')}>+ Négligence / hygiène</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Contact facile et coopérant')}>+ Contact facile</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Contact réticent / méfiant')}>+ Contact réticent</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Hypomimie')}>+ Hypomimie</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Mimique expressive / hypermimie')}>+ Mimique / hypermimie</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', "Pas d'agitation psychomotrice")}>+ Pas d&apos;agitation</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Agitation psychomotrice (intensité/contexte)')}>+ Agitation</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Ralentissement psychomoteur')}>+ Ralentissement</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pres-free', 'Stéréotypies / maniérisme / catatonie')}>+ Stéréotypies / catatonie</button>
                  </div>
                  <textarea id="om-pres-free" rows={2} placeholder="✎ Caractéristiques présentation, contact, mimique, psychomotricité..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div className="bg-slate-50 p-3 rounded-xl space-y-2 border text-xs">
                  <span className="font-bold text-slate-700 block">B. Conduites Instinctuelles :</span>
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Sommeil conservé (durée/qualité)')}>+ Sommeil conservé</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Insomnie (endormissement / réveils / totale / durée)')}>+ Insomnie</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Hypersomnie')}>+ Hypersomnie</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Alimentation normale')}>+ Alimentation normale</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Hyporexie / refus alimentaire / amaigrissement')}>+ Appétit / refus</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Contrôle sphinctérien conservé')}>+ Sphincters normaux</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-inst-free', 'Comportement sexuel et relations amoureuses : à préciser')}>+ Conduite sexuelle</button>
                  </div>
                  <textarea id="om-inst-free" rows={2} placeholder="✎ Caractéristiques sommeil, appétit/poids, sphincters, vie sexuelle..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div className="bg-slate-50 p-3 rounded-xl space-y-2 border text-xs">
                  <span className="font-bold text-slate-700 block">C. Conduites Sociales &amp; Dangerosité :</span>
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', "Pas d'idées ni de tentatives de suicide")}>+ Pas d&apos;idées suicidaires</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', 'Idées / tentatives de suicide (scénario, intentionnalité, létalité)')}>+ Risque suicidaire</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', "Pas d'hétéro-agressivité notée")}>+ Pas d&apos;hétéro-agressivité</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', 'Hétéro-agressivité verbale / physique (cible, contexte)')}>+ Hétéro-agressivité</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', 'Pas de fugue')}>+ Pas de fugue</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-soc-free', 'Fugues / vols pathologiques / actes médico-légaux (préciser)')}>+ Fugue / vols / actes</button>
                  </div>
                  <textarea id="om-soc-free" rows={2} placeholder="✎ Caractéristiques conduites sociales, suicidaires, hétéro-agressivité..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div className="bg-slate-50 p-3 rounded-xl space-y-2 border text-xs">
                  <span className="font-bold text-slate-700 block">D. Fonctions Supérieures, Pensée, Perceptions &amp; Conscience (Insight) :</span>
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Orientation temporo-spatiale conservée')}>+ Orientation T-S</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Attention / concentration conservées')}>+ Attention / mémoire</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', "Langage cohérent et fluide (pas d'aphasie ni incohérence)")}>+ Langage cohérent</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Cours de la pensée normal, pas de barrage ni relâchement associatif')}>+ Cours pensée normal</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', "Troubles du cours de la pensée (tachypsychie / bradypsychie / barrage / coq-à-l'âne / dissociation)")}>+ Troubles du cours</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Idées / thèmes délirants (mécanisme, thème, systématisation, adhésion)')}>+ Délire (thème/mécanisme)</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', "Pas d'hallucination")}>+ Pas d&apos;hallucination</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Hallucinations (auditives / visuelles / cénesthésiques / olfactives, fréquence, adhésion)')}>+ Hallucinations</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-pens-free', 'Conscience des troubles (insight) : bonne / partielle / absente')}>+ Insight / conscience</button>
                  </div>
                  <textarea id="om-pens-free" rows={2} placeholder="✎ Caractéristiques fonctions supérieures, délire, hallucinations, insight..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>

                <div className="bg-slate-50 p-3 rounded-xl space-y-2 border text-xs">
                  <span className="font-bold text-slate-700 block">E. Expression des Affects, Humeur &amp; Anxiété :</span>
                  <div className="tags-group flex flex-wrap gap-1.5 items-center">
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', 'Humeur athymique / neutre')}>+ Humeur neutre</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', 'Humeur triste / dépressive (intensité, durée, anhédonie)')}>+ Humeur triste</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', 'Humeur expansive / exaltée / irritable / labile')}>+ Humeur expansive/irritable</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', 'Affects adaptés / émoussés / discordants (préciser)')}>+ Affects / réactivité</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', "Pas d'anxiété manifeste")}>+ Pas d&apos;anxiété</button>
                    <button type="button" className="chip bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full cursor-pointer hover:bg-sky-100" onClick={() => addOmTag('om-aff-free', 'Anxiété / angoisse (type, intensité, signes somatiques)')}>+ Anxiété / angoisse</button>
                  </div>
                  <textarea id="om-aff-free" rows={2} placeholder="✎ Caractéristiques humeur, affects, anxiété..." className="w-full p-2 border rounded-lg bg-white mt-1" />
                </div>
              </div>

              {/* TRAITEMENT */}
              <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-medical-600 flex items-center gap-1.5">
                  <i className="fa-solid fa-scale-balanced" /> Traitement Prescrit
                </h4>
                <textarea id="field-traitement" rows={3} placeholder="Prescriptions..." className="w-full p-2 border rounded-lg text-xs font-mono" />
              </div>

              {/* HYPOTHÈSES DIAGNOSTIQUES */}
              <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 space-y-3 text-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-medical-600 flex items-center gap-1.5">
                    <i className="fa-solid fa-diagram-project" /> Discussion &amp; Hypothèses Diagnostiques (Selon le Cours)
                  </h4>
                  <button
                    type="button"
                    onClick={() => generateDiagnosticHypothesesSection()}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow touch-btn flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-wand-magic-sparkles" /> Générer
                  </button>
                </div>
                <div className="space-y-2.5">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Hypothèse diagnostique :</label>
                    <textarea id="field-hypothese-diag" rows={2} placeholder="Hypothèse diagnostique principale..." className="w-full p-2.5 border rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-medical-500 leading-relaxed" />
                  </div>
                  <div>
                    <label className="font-bold text-emerald-800 block mb-1">Arguments pour :</label>
                    <textarea id="field-hypothese-pour" rows={4} placeholder="Paragraphe argumenté en faveur de l'hypothèse..." className="w-full p-2.5 border border-emerald-200 rounded-xl bg-emerald-50/30 focus:bg-white outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed" />
                  </div>
                  <div>
                    <label className="font-bold text-rose-800 block mb-1">Arguments contre :</label>
                    <textarea id="field-hypothese-contre" rows={4} placeholder="Paragraphe sur les diagnostics différentiels / limites..." className="w-full p-2.5 border border-rose-200 rounded-xl bg-rose-50/30 focus:bg-white outline-none focus:ring-2 focus:ring-rose-500 leading-relaxed" />
                  </div>
                </div>
              </div>

              {/* OBSERVATION MÉDICALE GÉNÉRÉE ET EXPORT WORD */}
              <div className="bg-indigo-50/60 p-4 rounded-2xl shadow-sm border border-indigo-200 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                    <i className="fa-solid fa-file-pen" /> Observation Médicale Complète (Générée &amp; Prête)
                  </h4>
                  <div className="flex gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => generateObservationText()}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-bolt" /> Local
                    </button>
                    <button
                      type="button"
                      onClick={() => void generateObservationWithAI()}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" /> 🤖 IA
                    </button>
                    <button
                      type="button"
                      onClick={() => void exportToWordDocx()}
                      className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold shadow touch-btn flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-file-word" /> Word
                    </button>
                  </div>
                </div>
                <textarea
                  id="field-obs-medicale"
                  rows={14}
                  placeholder="Cliquez sur '🤖 IA' ou 'Local'..."
                  className="w-full p-3 border border-indigo-200 rounded-xl bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/25 font-mono leading-relaxed"
                />
              </div>

              <button
                type="button"
                onClick={() => void saveCurrentPatient(false)}
                className="w-full py-3.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-bold text-sm shadow-md flex items-center justify-center gap-2 touch-btn"
              >
                <i className="fa-solid fa-floppy-disk" /> Enregistrer le Dossier Patient (Firebase &amp; Local)
              </button>
            </div>

            {/* TAB 2: ÉVOLUTIONS JOURNALIÈRES */}
            <div id="tab-content-evo" className="hidden space-y-4">
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <div className="flex items-center justify-between border-b pb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-medical-600 flex items-center gap-1.5">
                    <i className="fa-solid fa-notes-medical" /> Saisie Évolution Journalière du Patient
                  </h4>
                  <span
                    id="evo-date-display"
                    className="text-xs font-bold text-medical-700 bg-sky-50 px-2 py-1 rounded border border-sky-100"
                  >
                    --/--/----
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2 text-xs">
                  <h5 className="font-bold text-slate-700">1. Résumé Syndromique du Jour</h5>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    <div>
                      <label className="font-medium text-slate-500">Jour d&apos;hospitalisation</label>
                      <input type="text" id="evo-jour-tag" placeholder="ex: J2 d'hospitalisation" className="w-full p-2 border rounded-lg font-semibold" />
                    </div>
                    <div className="col-span-2">
                      <label className="font-medium text-slate-500">Résumé synthétique / fait marquant</label>
                      <input type="text" id="evo-resume-text" placeholder="ex: Patient stable" className="w-full p-2 border rounded-lg" />
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <h5 className="font-bold text-slate-700">2. Examen Psychiatrique du Jour</h5>
                    <label className="flex items-center gap-1 text-[11px] text-medical-700 bg-white px-2 py-1 rounded border cursor-pointer font-semibold">
                      <input type="checkbox" id="auto-psy-evo-cb" onChange={(e) => toggleAutoPsyEvo(e.currentTarget)} /> Remplissage auto
                    </label>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="evo-pres-chip" value="Tenue adaptée" /> Tenue adaptée</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="evo-pres-chip" value="Contact facile" /> Contact facile</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="evo-inst-chip" value="Sommeil conservé" /> Sommeil conservé</label>
                    <label className="flex items-center gap-1 bg-white p-2 rounded-lg border cursor-pointer"><input type="checkbox" className="evo-pens-chip" value="Cours pensée normal" /> Cours pensée normal</label>
                  </div>
                  <textarea id="evo-pres-free" rows={2} placeholder="✎ Présentation / contact..." className="w-full p-2 border rounded-lg bg-white" />
                  <textarea id="evo-inst-free" rows={2} placeholder="✎ Conduites instinctuelles..." className="w-full p-2 border rounded-lg bg-white" />
                  <textarea id="evo-pens-free" rows={2} placeholder="✎ Fonctions supérieures / pensée..." className="w-full p-2 border rounded-lg bg-white" />
                  <textarea id="evo-aff-free" rows={2} placeholder="✎ Affects / humeur..." className="w-full p-2 border rounded-lg bg-white" />
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <h5 className="font-bold text-slate-700">3. Examen Physique &amp; Neurologique du Jour</h5>
                    <label className="flex items-center gap-1 text-[11px] text-medical-700 bg-white px-2 py-1 rounded border cursor-pointer font-semibold">
                      <input type="checkbox" id="auto-phy-evo-cb" onChange={(e) => toggleAutoPhyEvo(e.currentTarget)} /> Remplissage auto
                    </label>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <label className="flex items-center gap-1 p-2 bg-white rounded-lg border cursor-pointer"><input type="checkbox" className="evo-phy-chip" value="Bon état général, apyrétique" /> Bon état général, apyrétique</label>
                    <label className="flex items-center gap-1 p-2 bg-white rounded-lg border cursor-pointer"><input type="checkbox" className="evo-phy-chip" value="Conscient, Glasgow 15/15" /> Conscient, GCS 15/15</label>
                  </div>
                  <textarea id="evo-phy-free" rows={2} placeholder="✎ Précisions examens physiques..." className="w-full p-2 border rounded-lg bg-white" />
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border space-y-2 text-xs">
                  <h5 className="font-bold text-slate-700">4. Traitement &amp; Conduite à Tenir (CAT) du jour</h5>
                  <textarea id="evo-cat-text" rows={2} placeholder="ex: Poursuite du traitement..." className="w-full p-2 border rounded-lg bg-white" />
                </div>

                <div className="p-3 bg-sky-50/60 rounded-xl border border-sky-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <h5 className="font-bold text-sky-800">5. Présentation de l&apos;Évolution</h5>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => generateEvolutionText()}
                        className="px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-[11px] font-bold shadow touch-btn"
                      >
                        Générer / Actualiser
                      </button>
                      <button
                        type="button"
                        onClick={() => void generateEvolutionWithAI()}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold shadow touch-btn"
                      >
                        🤖 IA Évol.
                      </button>
                    </div>
                  </div>
                  <textarea id="evo-presentation-text" rows={3} placeholder="Texte synthétique de l'évolution du jour..." className="w-full p-2.5 border border-sky-200 rounded-xl bg-white font-mono text-xs" />
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => void addEvolutionEntry()}
                    className="flex-1 min-w-[160px] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow flex items-center justify-center gap-1.5 touch-btn"
                  >
                    <i className="fa-solid fa-plus-circle" /> Enregistrer l&apos;Évolution
                  </button>
                  <button
                    type="button"
                    onClick={() => void saveCurrentPatient(false)}
                    className="px-4 py-2.5 bg-medical-600 hover:bg-medical-700 text-white rounded-xl font-bold text-xs shadow flex items-center justify-center gap-1.5 touch-btn"
                  >
                    <i className="fa-solid fa-floppy-disk" /> Enregistrer Dossier
                  </button>
                  <button
                    type="button"
                    onClick={() => copyEvolutionForAI()}
                    className="flex-1 min-w-[160px] py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow flex items-center justify-center gap-1.5 touch-btn"
                  >
                    <i className="fa-solid fa-robot" /> 📋 Copier Évol. pour l&apos;IA
                  </button>
                </div>
              </div>

              <div id="evo-history-list" className="space-y-3" />
            </div>

            {/* TAB 3: FICHE DE PRÉSENTATION */}
            <section id="tab-content-presentation" className="hidden space-y-4 pres-page">
              <div className="pres-hero rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="pres-badge text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                    Mode Présentation
                  </span>
                  <h2 id="pres-patient-title" className="text-base sm:text-lg font-extrabold text-slate-900">
                    Présentation clinique
                  </h2>
                  <p id="pres-patient-meta" className="text-xs text-slate-500">
                    Aucun patient sélectionné
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => refreshPresentationTab()}
                    className="pres-btn text-xs px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                  >
                    Actualiser
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportToWordDocx()}
                    className="pres-btn text-xs px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                  >
                    Word
                  </button>
                  <button
                    type="button"
                    onClick={() => copyPresentationFull()}
                    className="pres-btn-primary text-xs px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer"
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
                      className="pres-btn-primary text-xs px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer"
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
                    <h3 className="text-sm font-extrabold text-slate-800">Rédaction d&apos;évolution</h3>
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
                    className="clinical-prose text-xs sm:text-sm text-slate-800 whitespace-pre-line bg-slate-50 rounded-xl p-4 border border-slate-200/80 min-h-[240px] max-h-[500px] overflow-y-auto"
                  />
                </div>

                <div className="pres-card rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <h3 className="text-sm font-extrabold text-slate-800">Observation médicale rédigée</h3>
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
                    className="clinical-prose text-xs sm:text-sm text-slate-800 whitespace-pre-line bg-slate-50 rounded-xl p-4 border border-slate-200/80 min-h-[240px] max-h-[500px] overflow-y-auto"
                  />
                </div>
              </div>
            </section>
          </section>
        </main>

        {/* Bottom Navigation */}
        <footer className="bg-white border-t border-slate-200 fixed bottom-0 left-0 right-0 z-30">
          <div className="max-w-5xl mx-auto grid grid-cols-3 p-1.5 gap-1">
            <button
              type="button"
              onClick={() => switchView('rooms')}
              id="nav-btn-rooms"
              className="py-2 flex flex-col items-center text-medical-600 font-bold text-xs rounded-xl bg-sky-50"
            >
              <i className="fa-solid fa-bed-pulse text-base" />
              <span>Salles &amp; Lits</span>
            </button>
            <button
              type="button"
              onClick={() => switchView('list')}
              id="nav-btn-list"
              className="py-2 flex flex-col items-center text-slate-500 font-medium text-xs rounded-xl hover:bg-slate-50"
            >
              <i className="fa-solid fa-list-ul text-base" />
              <span>Patients</span>
            </button>
            <button
              type="button"
              onClick={() => startNewPatient()}
              id="nav-btn-new"
              className="py-2 flex flex-col items-center text-slate-500 font-medium text-xs rounded-xl hover:bg-slate-50"
            >
              <i className="fa-solid fa-circle-plus text-base" />
              <span>Nouveau Dossier</span>
            </button>
          </div>
        </footer>
      </div>

      {/* MODAL COMPTE & TEMPLATES */}
      <div
        id="account-modal"
        className="hidden fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
      >
        <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-5 space-y-4 text-xs max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between border-b pb-2.5">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-user-doctor text-medical-600" /> Mon Compte &amp; Sécurité
            </h3>
            <button
              type="button"
              onClick={() => closeAccountModal()}
              className="text-slate-400 hover:text-slate-700 text-base"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border space-y-1">
            <div className="text-[11px] text-slate-500">Connecté en tant que :</div>
            <div id="account-current-email" className="font-bold text-slate-800 text-xs break-all">
              —
            </div>
            <div id="account-current-matricule" className="font-mono text-[11px] font-bold text-medical-700">
              Matricule : —
            </div>
            <div id="account-current-uid" className="font-mono text-[10px] text-slate-400 break-all" />
          </div>

          <div className="space-y-2 border-t pt-3">
            <label className="font-bold text-slate-700 block">Nom / Identifiant clinique affiché</label>
            <div className="flex gap-2">
              <input
                type="text"
                id="account-display-name"
                placeholder="ex: Dr Rindratiana"
                className="flex-1 p-2 border rounded-lg"
              />
              <button
                type="button"
                onClick={() => void handleUpdateDisplayName()}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold touch-btn"
              >
                Enregistrer
              </button>
            </div>
          </div>

          <div className="space-y-2 border-t pt-3">
            <label className="font-bold text-slate-700 block">E-mail de secours / relais de sécurité</label>
            <div className="flex gap-2">
              <input
                type="email"
                id="account-recovery-email"
                placeholder="secours@email.com"
                className="flex-1 p-2 border rounded-lg"
              />
              <button
                type="button"
                onClick={() => void handleUpdateRecoveryEmail()}
                className="px-3 py-2 bg-medical-600 hover:bg-medical-700 text-white rounded-lg font-bold touch-btn"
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

          <div className="space-y-2 border-t pt-3">
            <label className="font-bold text-slate-700 block">Changer le mot de passe</label>
            <input
              type="password"
              id="account-current-password"
              placeholder="Mot de passe actuel"
              className="w-full p-2 border rounded-lg"
            />
            <input
              type="password"
              id="account-new-password"
              placeholder="Nouveau mot de passe (min. 6 caractères)"
              className="w-full p-2 border rounded-lg"
            />
            <button
              type="button"
              onClick={() => void handleChangePassword()}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold touch-btn"
            >
              Mettre à jour le mot de passe
            </button>
          </div>

          <div className="space-y-2 border-t pt-3">
            <button
              type="button"
              onClick={() => exportLocalBackupJSON()}
              className="w-full py-2 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-xl font-bold touch-btn flex items-center justify-center gap-2"
            >
              <i className="fa-solid fa-download" /> Exporter sauvegarde JSON complète
            </button>
          </div>

          <div id="user-templates-panel" className="space-y-2.5 border-t pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <i className="fa-solid fa-layer-group text-medical-600" /> Mes Templates (Modifications à chaud)
              </span>
              <span id="user-templates-count" className="text-[11px] font-bold text-slate-500">
                0 modèle(s)
              </span>
            </div>

            <input type="hidden" id="tpl-edit-id" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                id="tpl-name-input"
                placeholder="Nom du modèle"
                className="sm:col-span-2 p-2 border rounded-lg bg-slate-50 font-semibold"
              />
              <select
                id="tpl-category-input"
                defaultValue="obs"
                className="p-2 border rounded-lg bg-slate-50 font-semibold"
              >
                <option value="obs">Observation</option>
                <option value="evo">Évolution</option>
                <option value="cat">CAT / Traitement</option>
              </select>
            </div>

            <textarea
              id="tpl-content-input"
              rows={3}
              placeholder="Contenu du modèle ({{NOM}}, {{AGE}}, {{MOTIF}}, {{SALLE}}, {{LIT}})..."
              className="w-full p-2 border rounded-lg bg-slate-50 font-mono text-xs"
            />

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => void saveUserTemplateFromUI()}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold touch-btn"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => loadCurrentFormAsNewTemplate()}
                className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg font-bold touch-btn"
              >
                Copier obs. actuelle
              </button>
              <button
                type="button"
                onClick={() => void resetAccountTemplates()}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold touch-btn"
              >
                Réinitialiser
              </button>
            </div>

            <div id="user-templates-list" className="space-y-1.5 max-h-36 overflow-y-auto" />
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
    </div>
  );
}
