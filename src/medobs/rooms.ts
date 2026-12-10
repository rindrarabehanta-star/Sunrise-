import { buildObservationFromFormOrPatient, exportToWordDocx } from './observation';
import { getActiveStageFullName, getPatientStatusMeta } from './stages';
import type { PatientOutcomeStatus, PatientRecord, RoomRecord } from './types';
import {
  $,
  $input,
  escapeHtml,
  generateAnonymousCodeFromId,
  getAnonymousPatientLabel,
  getTodayDateKey,
  getValue,
  isEvolutionValidatedOnDate,
  setHidden,
  setText,
  setValue,
  showToast,
} from './utils';

export interface RoomsContext {
  getRooms: () => RoomRecord[];
  setRooms: (rooms: RoomRecord[]) => void;
  getPatients: () => PatientRecord[];
  getRoomFilter: () => 'all' | 'pending' | 'done';
  setRoomFilterState: (filter: 'all' | 'pending' | 'done') => void;
  getSelectedRoomId: () => string | null;
  getSelectedBedId: () => string | null;
  setSelectedRoomBed: (roomId: string | null, bedId: string | null) => void;
  getCurrentPatientId: () => string | null;
  setCurrentPatientId: (patientId: string | null) => void;
  createEmptyPatient: () => PatientRecord;
  upsertAndSavePatient: (patient: PatientRecord) => Promise<void>;
  saveRoomsOnly: () => void;
  openPatientEditor: (patientId: string, tab?: 'obs' | 'evo' | 'presentation') => void;
  fillFormFromPatient: (patient: PatientRecord) => void;
  switchFormTab: (tab: 'obs' | 'evo' | 'presentation') => void;
  renderAll: () => void;
}

let ctx: RoomsContext | null = null;

export function initRoomsModule(context: RoomsContext): void {
  ctx = context;
}

export function syncRoomsCatalogWithPatients(): void {
  if (!ctx) return;
  const rooms = [...ctx.getRooms()];
  const patients = ctx.getPatients();
  let changed = false;

  patients.forEach((p) => {
    const sName = (p.salle || '').trim();
    const bName = (p.lit || '').trim();
    if (!sName) return;

    let room = rooms.find((r) => r.name.toLowerCase() === sName.toLowerCase());
    if (!room) {
      room = {
        id: 'room_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: sName,
        beds: [],
      };
      rooms.push(room);
      changed = true;
    }

    if (bName && !room.beds.some((b) => b.name.toLowerCase() === bName.toLowerCase())) {
      room.beds.push({
        id: 'bed_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: bName,
        validatedDate: null,
      });
      changed = true;
    }
  });

  if (changed) {
    ctx.setRooms(rooms);
    ctx.saveRoomsOnly();
  }
}

function refreshRoomSelects(): void {
  if (!ctx) return;
  const select = $input('bed-target-room-select') as HTMLSelectElement | null;
  if (!select) return;

  const rooms = ctx.getRooms();
  select.innerHTML = rooms
    .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)}</option>`)
    .join('');

  const selectedRoomId = ctx.getSelectedRoomId();
  if (selectedRoomId && rooms.some((r) => r.id === selectedRoomId)) {
    select.value = selectedRoomId;
  }
}

export function setRoomFilter(filter: 'all' | 'pending' | 'done'): void {
  if (!ctx) return;
  ctx.setRoomFilterState(filter);
  (['all', 'pending', 'done'] as const).forEach((f) => {
    const btn = $(`rflt-${f}`);
    if (!btn) return;
    btn.classList.toggle('ring-2', f === filter);
    btn.classList.toggle('ring-medical-600', f === filter);
  });
  renderRoomsView();
}

export function createRoomFromUI(): void {
  if (!ctx) return;
  const name = getValue('new-room-name-input');
  if (!name) {
    showToast('Entrez un nom de salle (ex: Salle C)');
    return;
  }

  const rooms = [...ctx.getRooms()];
  const existing = rooms.find((r) => r.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    ctx.setSelectedRoomBed(existing.id, existing.beds[0]?.id || null);
    setValue('new-room-name-input', '');
    renderRoomsView();
    showToast(`Salle "${existing.name}" sélectionnée`);
    return;
  }

  const newRoomId = 'room_' + Date.now();
  const firstBedId = 'bed_' + (Date.now() + 1);
  rooms.push({
    id: newRoomId,
    name,
    beds: [
      { id: firstBedId, name: 'Lit 1', validatedDate: null },
      { id: 'bed_' + (Date.now() + 2), name: 'Lit 2', validatedDate: null },
    ],
  });

  ctx.setRooms(rooms);
  ctx.setSelectedRoomBed(newRoomId, firstBedId);
  setValue('new-room-name-input', '');
  ctx.saveRoomsOnly();
  renderRoomsView();
  showToast(`Salle "${name}" ajoutée avec Lit 1 et Lit 2`);
}

export function addBedToRoomFromUI(): void {
  if (!ctx) return;
  const rooms = [...ctx.getRooms()];
  const roomId = getValue('bed-target-room-select') || ctx.getSelectedRoomId() || rooms[0]?.id;
  const room = rooms.find((r) => r.id === roomId);
  if (!room) {
    showToast("Sélectionnez d'abord une salle");
    return;
  }

  const bedName = getValue('new-bed-name-input') || `Lit ${room.beds.length + 1}`;
  if (room.beds.some((b) => b.name.toLowerCase() === bedName.toLowerCase())) {
    showToast(`${bedName} existe déjà dans ${room.name}`);
    return;
  }

  const bed = { id: 'bed_' + Date.now(), name: bedName, validatedDate: null };
  room.beds.push(bed);
  ctx.setRooms(rooms);
  ctx.setSelectedRoomBed(room.id, bed.id);
  setValue('new-bed-name-input', '');
  ctx.saveRoomsOnly();
  renderRoomsView();
  showToast(`${bedName} ajouté dans ${room.name}`);
}

export function addQuickNumberedBeds(): void {
  if (!ctx) return;
  const rooms = [...ctx.getRooms()];
  const roomId = getValue('bed-target-room-select') || ctx.getSelectedRoomId() || rooms[0]?.id;
  const room = rooms.find((r) => r.id === roomId);
  if (!room) {
    showToast("Sélectionnez d'abord une salle");
    return;
  }

  for (let i = 1; i <= 5; i++) {
    const label = `Lit ${i}`;
    if (!room.beds.some((b) => b.name.toLowerCase() === label.toLowerCase())) {
      room.beds.push({ id: `bed_${Date.now()}_${i}`, name: label, validatedDate: null });
    }
  }

  ctx.setRooms(rooms);
  ctx.setSelectedRoomBed(room.id, ctx.getSelectedBedId() || room.beds[0]?.id || null);
  ctx.saveRoomsOnly();
  renderRoomsView();
  showToast(`Lits 1 à 5 prêts dans ${room.name}`);
}

export function deleteRoomFromUI(roomId: string): void {
  if (!ctx) return;
  const rooms = ctx.getRooms().filter((r) => r.id !== roomId);
  ctx.setRooms(rooms);
  if (ctx.getSelectedRoomId() === roomId) {
    ctx.setSelectedRoomBed(rooms[0]?.id || null, rooms[0]?.beds[0]?.id || null);
  }
  ctx.saveRoomsOnly();
  renderRoomsView();
  showToast('Salle retirée');
}

export function deleteBedFromRoom(roomId: string, bedId: string): void {
  if (!ctx) return;
  const rooms = ctx.getRooms().map((r) => {
    if (r.id !== roomId) return r;
    return { ...r, beds: r.beds.filter((b) => b.id !== bedId) };
  });
  ctx.setRooms(rooms);
  if (ctx.getSelectedBedId() === bedId) {
    const currentRoom = rooms.find((r) => r.id === roomId);
    ctx.setSelectedRoomBed(roomId, currentRoom?.beds[0]?.id || null);
  }
  ctx.saveRoomsOnly();
  renderRoomsView();
  showToast('Lit retiré');
}

export function selectRoomBed(roomId: string, bedId: string): void {
  if (!ctx) return;
  ctx.setSelectedRoomBed(roomId, bedId);
  renderRoomsView();
}

export function getPatientForBed(roomName: string, bedName: string): PatientRecord | null {
  if (!ctx) return null;
  return (
    ctx
      .getPatients()
      .find(
        (p) =>
          String(p.salle || '').trim().toLowerCase() === String(roomName || '').trim().toLowerCase() &&
          String(p.lit || '').trim().toLowerCase() === String(bedName || '').trim().toLowerCase()
      ) || null
  );
}

export function renderRoomsView(): void {
  if (!ctx) return;
  syncRoomsCatalogWithPatients();
  refreshRoomSelects();

  const container = $('rooms-list-container');
  if (!container) return;

  const search = getValue('room-search-input').toLowerCase();
  const todayKey = getTodayDateKey(0);
  const filter = ctx.getRoomFilter();
  const rooms = ctx.getRooms();

  const todayLabel = $('rooms-today-label');
  if (todayLabel) {
    todayLabel.textContent = `${getActiveStageFullName()} · Tournée du ${new Date().toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
    })}`;
  }

  let totalBeds = 0;
  let validatedBeds = 0;

  const html = rooms
    .map((room) => {
      const sortedBeds = [...(room.beds || [])].sort((a, b) =>
        String(a.name).localeCompare(String(b.name), 'fr', { numeric: true })
      );

      const bedsHtml = sortedBeds
        .map((bed) => {
          totalBeds++;
          const patient = getPatientForBed(room.name, bed.name);
          const isValidated =
            bed.validatedDate === todayKey ||
            (patient?.evolutions || []).some((e) => isEvolutionValidatedOnDate(e, todayKey));
          if (isValidated) validatedBeds++;

          if (filter === 'pending' && isValidated) return '';
          if (filter === 'done' && !isValidated) return '';

          const anonLabel = patient ? getAnonymousPatientLabel(patient) : '';
          const labelText =
            `${room.name} ${bed.name} ${patient ? `${anonLabel} ${patient.motif || ''}` : 'libre'}`.toLowerCase();
          if (search && !labelText.includes(search)) return '';

          const isSelected = ctx!.getSelectedRoomId() === room.id && ctx!.getSelectedBedId() === bed.id;

          const outcomeMeta = patient ? getPatientStatusMeta(patient.patientStatus) : null;
          const isExited = Boolean(outcomeMeta && outcomeMeta.value !== 'hospitalise');

          return `
            <div class="flex items-stretch gap-1">
              <button type="button" data-select-room="${escapeHtml(room.id)}" data-select-bed="${escapeHtml(bed.id)}"
                class="room-bed-btn flex-1 text-left p-2.5 rounded-xl border transition flex items-center justify-between gap-2 ${
                  isSelected
                    ? 'bg-sky-50 border-medical-500 ring-2 ring-medical-500/30'
                    : 'bg-slate-50 hover:bg-white border-slate-200'
                }">
                <div class="min-w-0">
                  <div class="font-bold text-xs text-slate-800 flex items-center gap-1.5 flex-wrap">
                    <i class="fa-solid fa-bed text-medical-600"></i>
                    <span>${escapeHtml(bed.name)}</span>
                    ${
                      isExited && outcomeMeta
                        ? `<span class="text-[9px] font-bold px-1.5 py-0.2 rounded-full ${outcomeMeta.badgeClass}">${escapeHtml(outcomeMeta.shortLabel)}</span>`
                        : ''
                    }
                  </div>
                  <div class="text-[11px] text-slate-600 truncate mt-0.5">
                    ${
                      patient
                        ? escapeHtml(anonLabel)
                        : "<span class='italic text-slate-400'>Lit libre — Rédaction</span>"
                    }
                  </div>
                </div>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                  isValidated ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }">
                  ${isValidated ? 'Validé' : 'À faire'}
                </span>
              </button>
              ${
                !patient
                  ? `<button type="button" data-del-room="${escapeHtml(room.id)}" data-del-bed="${escapeHtml(bed.id)}" class="room-del-bed-btn px-2 text-slate-300 hover:text-rose-500 rounded-lg" title="Retirer ce lit">
                       <i class="fa-solid fa-xmark text-xs"></i>
                     </button>`
                  : ''
              }
            </div>
          `;
        })
        .filter(Boolean)
        .join('');

      return `
        <div class="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm space-y-2">
          <div class="font-bold text-xs text-slate-700 flex items-center justify-between border-b border-slate-100 pb-1.5">
            <span><i class="fa-solid fa-door-open text-medical-600 mr-1"></i>${escapeHtml(room.name)}</span>
            <div class="flex items-center gap-2">
              <span class="text-[11px] text-slate-400">${(room.beds || []).length} lit(s)</span>
              <button type="button" data-del-room-only="${escapeHtml(room.id)}" class="room-del-btn text-slate-300 hover:text-rose-600" title="Supprimer cette salle">
                <i class="fa-solid fa-trash text-[11px]"></i>
              </button>
            </div>
          </div>
          <div class="space-y-1.5">${bedsHtml || `<div class="text-[11px] text-slate-400 py-1">Aucun lit correspondant.</div>`}</div>
        </div>
      `;
    })
    .join('');

  container.innerHTML = html || `<div class="text-xs text-slate-400 text-center py-4">Aucune salle trouvée.</div>`;

  container.querySelectorAll<HTMLElement>('.room-bed-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rId = btn.dataset.selectRoom;
      const bId = btn.dataset.selectBed;
      if (rId && bId) selectRoomBed(rId, bId);
    });
  });

  container.querySelectorAll<HTMLElement>('.room-del-bed-btn').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const rId = btn.dataset.delRoom;
      const bId = btn.dataset.delBed;
      if (rId && bId) deleteBedFromRoom(rId, bId);
    });
  });

  container.querySelectorAll<HTMLElement>('.room-del-btn').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const rId = btn.dataset.delRoomOnly;
      if (rId) deleteRoomFromUI(rId);
    });
  });

  setText('rooms-stats-badge', `${validatedBeds} / ${totalBeds} validés`);
  const progressBar = $('rooms-progress-bar');
  if (progressBar) {
    const pct = totalBeds > 0 ? Math.round((validatedBeds / totalBeds) * 100) : 0;
    progressBar.style.width = `${pct}%`;
  }

  renderSelectedBedDetail();
}

export function renderSelectedBedDetail(): void {
  if (!ctx) return;
  const rooms = ctx.getRooms();
  const room = rooms.find((r) => r.id === ctx!.getSelectedRoomId()) || rooms[0];
  const bed = room?.beds?.find((b) => b.id === ctx!.getSelectedBedId()) || room?.beds?.[0];

  if (!room || !bed) {
    setHidden('room-empty-state', false);
    setHidden('room-free-bed-panel', true);
    setHidden('room-detail-panel', true);
    return;
  }

  setHidden('room-empty-state', true);
  const patient = getPatientForBed(room.name, bed.name);

  if (!patient) {
    setHidden('room-free-bed-panel', false);
    setHidden('room-detail-panel', true);
    setText('free-bed-title', `${room.name} — ${bed.name}`);

    const existingSelect = $input('free-bed-existing-patient') as HTMLSelectElement | null;
    if (existingSelect) {
      existingSelect.innerHTML =
        `<option value="">-- Nouveau dossier patient sur ce lit --</option>` +
        ctx
          .getPatients()
          .map(
            (p) =>
              `<option value="${escapeHtml(p.id)}">${escapeHtml(getAnonymousPatientLabel(p))} (${escapeHtml(p.motif || 'Sans motif')})</option>`
          )
          .join('');
    }
    return;
  }

  setHidden('room-free-bed-panel', true);
  setHidden('room-detail-panel', false);
  ctx.setCurrentPatientId(patient.id);

  const anonLabel = getAnonymousPatientLabel(patient);
  setText('room-ws-title', `${anonLabel} (${patient.age || '?'}, ${patient.sexe || '?'})`);
  setText('room-ws-motif', patient.motif || 'Motif non précisé');
  setValue('room-ws-salle', patient.salle || room.name);
  setValue('room-ws-lit', patient.lit || bed.name);

  const todayKey = getTodayDateKey(0);
  const isDone =
    bed.validatedDate === todayKey ||
    (patient.evolutions || []).some((e) => isEvolutionValidatedOnDate(e, todayKey));
  const statusBadge = $('room-ws-status');
  if (statusBadge) {
    statusBadge.textContent = isDone ? "Validé aujourd'hui" : 'En attente';
    statusBadge.className = `text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
      isDone ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
    }`;
  }

  const outcomeMeta = getPatientStatusMeta(patient.patientStatus);
  const outcomeBadge = $('room-ws-outcome-badge');
  if (outcomeBadge) {
    outcomeBadge.textContent =
      outcomeMeta.value !== 'hospitalise' && patient.statusDate
        ? `${outcomeMeta.shortLabel} · ${patient.statusDate}`
        : outcomeMeta.shortLabel;
    outcomeBadge.className = `text-[11px] font-bold px-2.5 py-0.5 rounded-full ${outcomeMeta.badgeClass}`;
  }
  setValue('room-ws-patient-status', outcomeMeta.value);
  setValue('room-ws-status-date', patient.statusDate || (outcomeMeta.value !== 'hospitalise' ? todayKey : ''));
  setValue('room-ws-status-note', patient.statusNote || '');

  const retrogradeEl = $('room-retrograde-evos');
  if (retrogradeEl) {
    const evos = [...(patient.evolutions || [])].reverse();
    retrogradeEl.innerHTML = evos.length
      ? evos
          .map(
            (ev) => `
          <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div class="flex items-center justify-between font-bold text-slate-800">
              <span>${escapeHtml(ev.jour || 'Évolution')} — ${escapeHtml(ev.date || '')}</span>
              <span class="text-[10px] text-medical-700">${escapeHtml(ev.resume || '')}</span>
            </div>
            <div class="whitespace-pre-line text-slate-700 font-mono text-[11px]">${escapeHtml(ev.presentation || '')}</div>
            ${ev.cat ? `<div class="text-[11px] text-emerald-800 font-semibold">CAT : ${escapeHtml(ev.cat)}</div>` : ''}
          </div>
        `
          )
          .join('')
      : `<div class="text-xs text-slate-400 italic py-3">Aucune évolution enregistrée pour ce patient.</div>`;
  }

  setText(
    'room-full-obs-text',
    patient.observationMedicale || patient.obs_medicale || buildObservationFromFormOrPatient(patient)
  );
}

export function prefillExistingPatientForBed(): void {
  if (!ctx) return;
  const pid = getValue('free-bed-existing-patient');
  if (!pid) return;
  const p = ctx.getPatients().find((item) => item.id === pid);
  if (!p) return;

  setValue('free-bed-anon-code', p.anonymousCode || getAnonymousPatientLabel(p));
  setValue('free-bed-age', p.age || '');
  setValue('free-bed-sexe', p.sexe || 'M');
  setValue('free-bed-motif', p.motif || '');
  setValue('free-bed-notes', p.hdm || '');
  setValue('free-bed-cat', p.traitement || '');
}

export async function saveBedDraftPatient(openFullAfter = false): Promise<void> {
  if (!ctx) return;
  const rooms = ctx.getRooms();
  const room = rooms.find((r) => r.id === ctx!.getSelectedRoomId()) || rooms[0];
  const bed = room?.beds?.find((b) => b.id === ctx!.getSelectedBedId()) || room?.beds?.[0];
  const existingId = getValue('free-bed-existing-patient');

  const anonCodeInput = getValue('free-bed-anon-code');
  const age = getValue('free-bed-age');
  const sexe = getValue('free-bed-sexe') || 'M';
  const motif = getValue('free-bed-motif');
  const hdm = getValue('free-bed-notes');
  const traitement = getValue('free-bed-cat');

  const existing = existingId ? ctx.getPatients().find((p) => p.id === existingId) : null;
  const patient: PatientRecord = existing ? { ...existing } : ctx.createEmptyPatient();

  patient.anonymousCode = anonCodeInput || patient.anonymousCode || generateAnonymousCodeFromId(patient.id);
  patient.nom = '';
  patient.prenom = '';
  patient.origine = '';
  patient.age = age || patient.age;
  patient.sexe = sexe;
  patient.motif = motif || patient.motif;
  patient.hdm = hdm || patient.hdm;
  patient.traitement = traitement || patient.traitement;
  patient.salle = room?.name || '';
  patient.lit = bed?.name || '';
  if (!patient.observationMedicale) {
    patient.observationMedicale = buildObservationFromFormOrPatient(patient);
  }

  ctx.setCurrentPatientId(patient.id);
  await ctx.upsertAndSavePatient(patient);
  showToast('Dossier anonyme enregistré sur le lit');

  if (openFullAfter) {
    ctx.openPatientEditor(patient.id, 'obs');
  }
}

export async function openFullFormForSelectedBed(): Promise<void> {
  if (!ctx) return;
  const rooms = ctx.getRooms();
  const room = rooms.find((r) => r.id === ctx!.getSelectedRoomId()) || rooms[0];
  const bed = room?.beds?.find((b) => b.id === ctx!.getSelectedBedId()) || room?.beds?.[0];
  const existing = room && bed ? getPatientForBed(room.name, bed.name) : null;

  if (existing) {
    ctx.openPatientEditor(existing.id, 'obs');
    return;
  }

  const patient = ctx.createEmptyPatient();
  patient.salle = room?.name || '';
  patient.lit = bed?.name || '';
  patient.anonymousCode = getValue('free-bed-anon-code') || patient.anonymousCode || generateAnonymousCodeFromId(patient.id);
  patient.nom = '';
  patient.prenom = '';
  patient.origine = '';
  patient.age = getValue('free-bed-age');
  patient.sexe = getValue('free-bed-sexe') || 'M';
  patient.motif = getValue('free-bed-motif');
  patient.hdm = getValue('free-bed-notes');
  patient.traitement = getValue('free-bed-cat');

  ctx.setCurrentPatientId(patient.id);
  await ctx.upsertAndSavePatient(patient);
  ctx.openPatientEditor(patient.id, 'obs');
}

export async function openFreeBedPresentation(): Promise<void> {
  if (!ctx) return;
  await openFullFormForSelectedBed();
  ctx.switchFormTab('presentation');
}

export async function saveRoomBedFromPanel(): Promise<void> {
  if (!ctx) return;
  const pid = ctx.getCurrentPatientId();
  const patient = ctx.getPatients().find((p) => p.id === pid);
  if (!patient) return;

  const updated: PatientRecord = {
    ...patient,
    salle: getValue('room-ws-salle'),
    lit: getValue('room-ws-lit'),
  };
  await ctx.upsertAndSavePatient(updated);
  showToast('Salle / Lit mis à jour');
}

export async function saveRoomPatientStatus(releaseBed = false): Promise<void> {
  if (!ctx) return;
  const pid = ctx.getCurrentPatientId();
  const patient = ctx.getPatients().find((p) => p.id === pid);
  if (!patient) return;

  const statusVal = (getValue('room-ws-patient-status') || 'hospitalise') as PatientOutcomeStatus;
  let statusDate = getValue('room-ws-status-date');
  if (statusVal !== 'hospitalise' && !statusDate) {
    statusDate = getTodayDateKey(0);
    setValue('room-ws-status-date', statusDate);
  }
  const statusNote = getValue('room-ws-status-note');

  const updated: PatientRecord = {
    ...patient,
    patientStatus: statusVal,
    statusDate: statusVal === 'hospitalise' ? '' : statusDate,
    statusNote: statusVal === 'hospitalise' ? '' : statusNote,
    salle: releaseBed ? '' : patient.salle,
    lit: releaseBed ? '' : patient.lit,
  };

  await ctx.upsertAndSavePatient(updated);
  const meta = getPatientStatusMeta(statusVal);
  showToast(
    releaseBed
      ? `Statut "${meta.shortLabel}" enregistré et lit libéré (dossier conservé dans Patients)`
      : `Statut patient enregistré : ${meta.shortLabel}`
  );
}

export function goToEvolutionEntryForSelectedBed(): void {
  if (!ctx) return;
  const pid = ctx.getCurrentPatientId();
  if (pid) ctx.openPatientEditor(pid, 'evo');
}

export function jumpToEditorTemplate(tab: 'obs' | 'evo' | 'presentation' = 'obs'): void {
  if (!ctx) return;
  const pid = ctx.getCurrentPatientId();
  if (pid) ctx.openPatientEditor(pid, tab);
}

export function openRoomPresentation(): void {
  if (!ctx) return;
  const pid = ctx.getCurrentPatientId();
  if (pid) ctx.openPatientEditor(pid, 'presentation');
}

export function copyRoomObservationAtoZ(): void {
  const txt = $('room-full-obs-text')?.textContent || '';
  navigator.clipboard?.writeText?.(txt);
  showToast('Observation (A → Z) copiée');
}

export function exportRoomObservationWord(): void {
  if (!ctx) return;
  const pid = ctx.getCurrentPatientId();
  const patient = ctx.getPatients().find((p) => p.id === pid);
  if (patient) ctx.fillFormFromPatient(patient);
  exportToWordDocx();
}
