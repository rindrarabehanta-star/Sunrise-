import type { EvolutionEntry, RoomRecord } from './types';

export const STORAGE_KEYS = {
  patients: 'medobs_patients_local',
  rooms: 'medobs_rooms_catalog',
  groups: 'medobs_groups_local',
  theme: 'medobs_theme_v2',
  apiKey: 'medobs_api_key_v2',
  apiModel: 'medobs_api_model_v2',
  accountProfile: 'medobs_account_profile',
  deviceId: 'medobs_device_id',
} as const;

export function $(id: string): HTMLElement | null {
  return document.getElementById(id);
}

export function $input(id: string): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null {
  return document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
}

export function setText(id: string, value: unknown): void {
  const el = $(id);
  if (el) el.textContent = String(value ?? '');
}

export function setValue(id: string, value: unknown): void {
  const el = $input(id);
  if (el) el.value = String(value ?? '');
}

export function getValue(id: string): string {
  return ($input(id)?.value ?? '').trim();
}

export function setHidden(id: string, hidden: boolean): void {
  const el = $(id);
  if (el) el.classList.toggle('hidden', Boolean(hidden));
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateAnonymousCodeFromId(id?: string): string {
  const clean = String(id || '').replace(/[^a-zA-Z0-9]/g, '');
  const suffix = (clean.slice(-4) || Math.random().toString(36).slice(2, 6)).toUpperCase();
  return `PAT-${suffix}`;
}

export function getAnonymousPatientLabel(
  patient: { id?: string; anonymousCode?: string } | null | undefined
): string {
  if (!patient) return 'Patient anonyme';
  const custom = String(patient.anonymousCode || '').trim();
  if (custom) return custom;
  if (patient.id) return `Patient ${generateAnonymousCodeFromId(patient.id)}`;
  return 'Patient anonyme';
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  try {
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

export async function parseApiJsonResponse<T extends Record<string, unknown>>(
  response: Response,
  contextLabel = 'API'
): Promise<T> {
  const rawText = await response.text();
  let parsed: unknown = null;

  if (rawText.trim()) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (parsed && typeof parsed === 'object') {
    const obj = parsed as T & { error?: unknown };
    if (!response.ok) {
      const nestedMsg =
        obj.error && typeof obj.error === 'object' && 'message' in obj.error
          ? String((obj.error as { message?: unknown }).message ?? '')
          : '';
      const errMsg =
        typeof obj.error === 'string' && obj.error.trim()
          ? obj.error.trim()
          : nestedMsg.trim() || `Erreur ${contextLabel} HTTP ${response.status}`;
      throw new Error(errMsg);
    }
    return obj;
  }

  if (response.status === 404) {
    throw new Error(
      `Route ${contextLabel} introuvable (HTTP 404). Vérifiez que les fonctions /api/gemini/* sont déployées et que GEMINI_API_KEY est configurée.`
    );
  }
  if (response.status === 413) {
    throw new Error(
      `Audio ou requête trop volumineuse (${contextLabel} HTTP 413). Réduisez la durée d'enregistrement.`
    );
  }

  const cleanSnippet = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
  throw new Error(
    cleanSnippet
      ? `Réponse non-JSON (${contextLabel} HTTP ${response.status}) : ${cleanSnippet}`
      : `Réponse vide (${contextLabel} HTTP ${response.status})`
  );
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function showToast(message: string): void {
  const toast = $('toast');
  const textEl = $('toast-text');
  if (!toast || !textEl) return;
  textEl.textContent = String(message ?? '');
  toast.classList.remove('hidden');
  toast.classList.add('flex');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
    toast.classList.remove('flex');
  }, 2600);
}

export function getTodayDateKey(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateFr(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T12:00:00');
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

export function getCheckedValues(selector: string): string[] {
  if (!selector) return [];
  return Array.from(document.querySelectorAll<HTMLInputElement>(selector))
    .filter((el) => Boolean(el && el.checked))
    .map((el) => String(el.value || '').trim())
    .filter(Boolean);
}

export function isEvolutionValidatedOnDate(ev: EvolutionEntry, targetDateKey: string): boolean {
  if (!ev || ev.validee === false) return false;
  if (ev.dateKey && ev.dateKey === targetDateKey) return true;
  if (ev.dateISO && String(ev.dateISO).startsWith(targetDateKey)) return true;
  const parts = targetDateKey.split('-');
  if (parts.length === 3) {
    const frPrefix = `${parts[2]}/${parts[1]}/${parts[0]}`;
    if (ev.date && String(ev.date).startsWith(frPrefix)) return true;
  }
  return false;
}

export function getDefaultRooms(): RoomRecord[] {
  return [
    {
      id: 'room_a',
      name: 'Salle A',
      beds: [
        { id: 'lit-a-1', name: 'Lit 1', validatedDate: null },
        { id: 'lit-a-2', name: 'Lit 2', validatedDate: null },
        { id: 'lit-a-3', name: 'Lit 3', validatedDate: null },
        { id: 'lit-a-4', name: 'Lit 4', validatedDate: null },
      ],
    },
    {
      id: 'room_b',
      name: 'Salle B',
      beds: [
        { id: 'lit-b-1', name: 'Lit 1', validatedDate: null },
        { id: 'lit-b-2', name: 'Lit 2', validatedDate: null },
        { id: 'lit-b-3', name: 'Lit 3', validatedDate: null },
        { id: 'lit-b-4', name: 'Lit 4', validatedDate: null },
      ],
    },
  ];
}

export function normalizeRoomsCatalog(rawRooms: unknown): RoomRecord[] {
  if (!Array.isArray(rawRooms) || rawRooms.length === 0) {
    return getDefaultRooms();
  }

  return rawRooms
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .map((r, rIdx) => {
      const roomId = typeof r.id === 'string' && r.id ? r.id : `room_${rIdx}_${Date.now()}`;
      const roomName = typeof r.name === 'string' && r.name ? r.name : `Salle ${rIdx + 1}`;
      const rawBeds = Array.isArray(r.beds) ? r.beds : [];

      const beds = rawBeds.map((b, bIdx) => {
        if (typeof b === 'string') {
          return {
            id: `bed_${roomId}_${bIdx}`,
            name: b,
            validatedDate: null,
          };
        }
        const obj = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
        return {
          id: typeof obj.id === 'string' && obj.id ? obj.id : `bed_${roomId}_${bIdx}`,
          name: typeof obj.name === 'string' && obj.name ? obj.name : `Lit ${bIdx + 1}`,
          validatedDate: typeof obj.validatedDate === 'string' ? obj.validatedDate : null,
        };
      });

      return { id: roomId, name: roomName, beds };
    });
}
