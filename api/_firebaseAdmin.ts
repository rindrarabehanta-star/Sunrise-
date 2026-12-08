import { cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export const BOOTSTRAP_ADMIN_EMAIL = 'rindrarabehanta@gmail.com';
function cleanEnvValue(raw: string | undefined): string {
  return (raw || '')
    .trim()
    .replace(/,\s*$/, '')
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '')
    .trim();
}

function normalizePrivateKey(raw: string | undefined): string {
  return cleanEnvValue(raw)
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n');
}

const DEFAULT_PROJECT_ID =
  cleanEnvValue(process.env.FIREBASE_PROJECT_ID) ||
  cleanEnvValue(process.env.VITE_FIREBASE_PROJECT_ID) ||
  'pulse-77283';

interface DynamicGeminiConfig {
  apiKey: string;
  defaultModel: string;
  updatedAt: string;
  updatedBy: string;
  source: 'firestore' | 'env' | 'none';
}

interface AdminAuthCheckSuccess {
  ok: true;
  uid: string;
  email: string;
  emailVerified: boolean;
  role: 'praticien' | 'interprete' | 'admin';
  status: 'pending' | 'approved' | 'rejected';
  aiEnabled: boolean;
  isAdmin: boolean;
  isAiAuthorized: boolean;
}

interface AdminAuthCheckFailure {
  ok: false;
  status: number;
  error: string;
}

export type AdminAuthCheckResult = AdminAuthCheckSuccess | AdminAuthCheckFailure;

let cachedAdminApp: App | null = null;
let cachedConfig: { expiresAt: number; value: DynamicGeminiConfig } | null = null;

function parseServiceAccountFromEnv(): ServiceAccount | null {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      const jsonText = rawJson.startsWith('{')
        ? rawJson
        : Buffer.from(rawJson, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const clientEmail =
        typeof parsed.client_email === 'string' ? cleanEnvValue(parsed.client_email) : '';
      const privateKey =
        typeof parsed.private_key === 'string' ? normalizePrivateKey(parsed.private_key) : '';
      const projectId =
        (typeof parsed.project_id === 'string' && cleanEnvValue(parsed.project_id)) ||
        DEFAULT_PROJECT_ID;
      if (clientEmail && privateKey) {
        return {
          projectId,
          clientEmail,
          privateKey,
        };
      }
    } catch (err) {
      console.warn('[FirebaseAdmin] Impossible de parser FIREBASE_SERVICE_ACCOUNT_JSON :', err);
    }
  }

  const clientEmail = cleanEnvValue(process.env.FIREBASE_CLIENT_EMAIL);
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
  const projectId =
    cleanEnvValue(process.env.FIREBASE_PROJECT_ID) ||
    cleanEnvValue(process.env.VITE_FIREBASE_PROJECT_ID) ||
    DEFAULT_PROJECT_ID;
  if (clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey,
    };
  }

  return null;
}

export function getFirebaseAdminContext(): {
  configured: boolean;
  app: App | null;
  auth: Auth | null;
  db: Firestore | null;
  error?: string;
} {
  if (cachedAdminApp) {
    return {
      configured: true,
      app: cachedAdminApp,
      auth: getAuth(cachedAdminApp),
      db: getFirestore(cachedAdminApp),
    };
  }

  const existing = getApps()[0];
  if (existing) {
    cachedAdminApp = existing;
    return {
      configured: true,
      app: cachedAdminApp,
      auth: getAuth(cachedAdminApp),
      db: getFirestore(cachedAdminApp),
    };
  }

  const serviceAccount = parseServiceAccountFromEnv();
  if (!serviceAccount) {
    return {
      configured: false,
      app: null,
      auth: null,
      db: null,
      error:
        'Firebase Admin SDK non configuré côté serveur (ajoutez FIREBASE_SERVICE_ACCOUNT_JSON ou FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY dans Vercel > Environment Variables).',
    };
  }

  try {
    cachedAdminApp = initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.projectId || DEFAULT_PROJECT_ID,
    });
    return {
      configured: true,
      app: cachedAdminApp,
      auth: getAuth(cachedAdminApp),
      db: getFirestore(cachedAdminApp),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      configured: false,
      app: null,
      auth: null,
      db: null,
      error: `Initialisation Firebase Admin échouée : ${msg}`,
    };
  }
}

export function extractBearerToken(authHeader?: string): string {
  if (!authHeader || typeof authHeader !== 'string') return '';
  const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || '';
}

export async function verifyCallerAuth(authHeader?: string): Promise<AdminAuthCheckResult> {
  const ctx = getFirebaseAdminContext();
  if (!ctx.configured || !ctx.auth || !ctx.db) {
    return {
      ok: false,
      status: 503,
      error: ctx.error || 'Firebase Admin SDK indisponible côté serveur.',
    };
  }

  const idToken = extractBearerToken(authHeader);
  if (!idToken) {
    return {
      ok: false,
      status: 401,
      error: 'Authentification Firebase requise (jeton Bearer manquant).',
    };
  }

  try {
    const decoded = await ctx.auth.verifyIdToken(idToken);
    const uid = decoded.uid;
    const email = (decoded.email || '').trim().toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    const isBootstrapAdmin = email === BOOTSTRAP_ADMIN_EMAIL && emailVerified;

    const userSnap = await ctx.db.collection('users').doc(uid).get();
    const data = userSnap.exists ? (userSnap.data() as Record<string, unknown>) : {};

    const rawRole = String(data.role || 'praticien');
    const role: 'praticien' | 'interprete' | 'admin' = isBootstrapAdmin
      ? 'admin'
      : rawRole === 'admin' || rawRole === 'interprete'
      ? rawRole
      : 'praticien';

    const rawStatus = String(data.status || 'pending');
    const status: 'pending' | 'approved' | 'rejected' = isBootstrapAdmin
      ? 'approved'
      : rawStatus === 'approved' || rawStatus === 'rejected'
      ? rawStatus
      : 'pending';

    const aiEnabled = Boolean(data.aiEnabled);
    const isAdmin = isBootstrapAdmin || (role === 'admin' && status === 'approved');
    const isAiAuthorized =
      isAdmin || (status === 'approved' && role === 'praticien' && aiEnabled === true);

    return {
      ok: true,
      uid,
      email,
      emailVerified,
      role,
      status,
      aiEnabled: isAdmin ? true : aiEnabled,
      isAdmin,
      isAiAuthorized,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[FirebaseAdmin] Token invalide :', msg);
    return {
      ok: false,
      status: 401,
      error: 'Session Firebase expirée ou invalide. Reconnectez-vous.',
    };
  }
}

export function resolveEnvGeminiApiKey(): string {
  const candidates = [
    'GEMINI_API_KEY',
    'GOOGLE_API_KEY',
    'GOOGLE_GENERATIVE_AI_API_KEY',
    'API_KEY',
  ] as const;
  for (const name of candidates) {
    const raw = process.env[name];
    if (typeof raw === 'string') {
      const cleaned = raw.trim().replace(/^["']|["']$/g, '');
      if (cleaned && cleaned !== 'MY_GEMINI_API_KEY') {
        return cleaned;
      }
    }
  }
  return '';
}

export function maskApiKey(key: string): string {
  const clean = (key || '').trim();
  if (!clean) return '';
  if (clean.length <= 10) return '••••••';
  return `${clean.slice(0, 6)}••••${clean.slice(-4)}`;
}

export function invalidateGeminiConfigCache(): void {
  cachedConfig = null;
}

export async function getDynamicGeminiConfig(): Promise<DynamicGeminiConfig> {
  const now = Date.now();
  if (cachedConfig && cachedConfig.expiresAt > now) {
    return cachedConfig.value;
  }

  const ctx = getFirebaseAdminContext();
  if (ctx.configured && ctx.db) {
    try {
      const snap = await ctx.db.collection('server_config').doc('gemini').get();
      if (snap.exists) {
        const d = snap.data() as Record<string, unknown>;
        const fsKey = typeof d.apiKey === 'string' ? d.apiKey.trim() : '';
        const fsModel = typeof d.defaultModel === 'string' ? d.defaultModel.trim() : '';
        const updatedAt = typeof d.updatedAt === 'string' ? d.updatedAt : '';
        const updatedBy = typeof d.updatedBy === 'string' ? d.updatedBy : '';
        if (fsKey) {
          const val: DynamicGeminiConfig = {
            apiKey: fsKey,
            defaultModel: fsModel,
            updatedAt,
            updatedBy,
            source: 'firestore',
          };
          cachedConfig = { expiresAt: now + 8000, value: val };
          return val;
        }
      }
    } catch (err) {
      console.warn('[FirebaseAdmin] Lecture server_config/gemini échouée :', err);
    }
  }

  const envKey = resolveEnvGeminiApiKey();
  const fallbackVal: DynamicGeminiConfig = {
    apiKey: envKey,
    defaultModel: '',
    updatedAt: '',
    updatedBy: '',
    source: envKey ? 'env' : 'none',
  };
  cachedConfig = { expiresAt: now + 5000, value: fallbackVal };
  return fallbackVal;
}

export async function saveDynamicGeminiConfig(params: {
  apiKey?: string;
  defaultModel?: string;
  updatedBy: string;
}): Promise<{
  ok: boolean;
  status: number;
  error?: string;
  maskedKey?: string;
  defaultModel?: string;
  updatedAt?: string;
}> {
  const ctx = getFirebaseAdminContext();
  if (!ctx.configured || !ctx.db) {
    return {
      ok: false,
      status: 503,
      error: ctx.error || 'Firebase Admin SDK indisponible côté serveur.',
    };
  }

  const docRef = ctx.db.collection('server_config').doc('gemini');
  const existingSnap = await docRef.get();
  const existingData = existingSnap.exists
    ? (existingSnap.data() as Record<string, unknown>)
    : {};

  const incomingKey = typeof params.apiKey === 'string' ? params.apiKey.trim() : '';
  const finalKey =
    incomingKey || (typeof existingData.apiKey === 'string' ? existingData.apiKey.trim() : '');
  if (!finalKey) {
    return {
      ok: false,
      status: 400,
      error: 'Veuillez saisir une clé API Gemini valide.',
    };
  }

  const defaultModel =
    typeof params.defaultModel === 'string' && params.defaultModel.trim()
      ? params.defaultModel.trim()
      : typeof existingData.defaultModel === 'string'
      ? existingData.defaultModel.trim()
      : 'gemini-4-hydrogen';

  const updatedAt = new Date().toISOString();
  await docRef.set(
    {
      apiKey: finalKey,
      defaultModel,
      updatedAt,
      updatedBy: params.updatedBy,
    },
    { merge: true }
  );

  invalidateGeminiConfigCache();

  return {
    ok: true,
    status: 200,
    maskedKey: maskApiKey(finalKey),
    defaultModel,
    updatedAt,
  };
}
