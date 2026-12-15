import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  getDynamicGeminiConfig,
  getFirebaseAdminContext,
  maskApiKey,
  resolveEnvGeminiApiKey,
  saveDynamicGeminiConfig,
  verifyCallerAuth,
} from '../_firebaseAdmin.ts';

export const ALLOWED_GEMINI_MODELS = new Set([
  // Gamme Flash
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
  // Gamme Flash-Lite
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  // Gamme Gemini 4 & Série Pro
  'gemini-4-hydrogen',
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-3.1-pro-preview',
]);

export interface HandlerResult {
  status: number;
  body: Record<string, unknown>;
}

const MAX_BODY_BYTES = 10 * 1024 * 1024;
const MAX_AUDIO_BASE64_CHARS = 8 * 1024 * 1024;
const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
  'audio/flac',
]);

let cachedBetaApiKey = resolveEnvGeminiApiKey();
let cachedBetaAi: GoogleGenAI | null = cachedBetaApiKey
  ? new GoogleGenAI({
      apiKey: cachedBetaApiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function getOrCreateBetaClient(apiKey: string): GoogleGenAI {
  if (cachedBetaAi && cachedBetaApiKey === apiKey) {
    return cachedBetaAi;
  }
  cachedBetaApiKey = apiKey;
  cachedBetaAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return cachedBetaAi;
}

async function authorizeAndGetGeminiClient(authHeader?: string): Promise<
  | { ok: true; ai: GoogleGenAI; defaultModel: string; apiKey: string }
  | { ok: false; result: HandlerResult }
> {
  const authCheck = await verifyCallerAuth(authHeader);
  if (!authCheck.ok) {
    return {
      ok: false,
      result: { status: authCheck.status, body: { error: authCheck.error } },
    };
  }
  if (!authCheck.isAiAuthorized) {
    return {
      ok: false,
      result: {
        status: 403,
        body: {
          error:
            "Accès IA non autorisé pour ce compte. Demandez l'activation IA (aiEnabled) à l'administrateur ou utilisez le mode sans serveur.",
        },
      },
    };
  }

  const dyn = await getDynamicGeminiConfig();
  if (!dyn.apiKey) {
    return {
      ok: false,
      result: {
        status: 503,
        body: {
          error:
            'Clé API Gemini non configurée côté serveur (définissez-la dans Admin > Configuration API Gemini ou dans Firestore server_config/gemini).',
        },
      },
    };
  }

  return {
    ok: true,
    ai: new GoogleGenAI({
      apiKey: dyn.apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    }),
    defaultModel: dyn.defaultModel,
    apiKey: dyn.apiKey,
  };
}

export async function authorizeLiveGeminiClient(authHeader?: string): Promise<
  | { ok: true; liveAi: GoogleGenAI; defaultModel: string }
  | { ok: false; result: HandlerResult }
> {
  const clientRes = await authorizeAndGetGeminiClient(authHeader);
  if (!clientRes.ok) return clientRes;
  return {
    ok: true,
    liveAi: getOrCreateBetaClient(clientRes.apiKey),
    defaultModel: clientRes.defaultModel,
  };
}

function resolveChosenModel(rawModel: string, defaultModel: string): string {
  const migrateDeprecated = (m: string): string => {
    if (m === 'gemini-2.5-flash-lite') return 'gemini-3.5-flash-lite';
    if (m === 'gemini-2.5-flash') return 'gemini-3.8-flash';
    if (m === 'gemini-2.5-pro') return 'gemini-3.1-pro-preview';
    return m;
  };
  const normRaw = migrateDeprecated(rawModel);
  const normDefault = migrateDeprecated(defaultModel);
  if (normRaw && ALLOWED_GEMINI_MODELS.has(normRaw)) {
    return normRaw;
  }
  if (normDefault && ALLOWED_GEMINI_MODELS.has(normDefault)) {
    return normDefault;
  }
  return 'gemini-4-hydrogen';
}

export async function getGeminiHealthStatus(): Promise<HandlerResult> {
  const adminCtx = getFirebaseAdminContext();
  const dyn = await getDynamicGeminiConfig();
  const envKey = resolveEnvGeminiApiKey();
  return {
    status: 200,
    body: {
      ok: true,
      firebaseAdminReady: adminCtx.configured,
      geminiReady: Boolean(dyn.apiKey || envKey),
      source: dyn.source,
    },
  };
}

function isModelNotFoundError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return msg.includes('404') || msg.includes('not_found') || msg.includes('is not found');
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('resource_exhausted') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('timeout') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function supportsTemperatureParam(model: string): boolean {
  const lower = String(model || '').trim().toLowerCase();
  return !lower.startsWith('gemini-4-');
}

function resolveFastThinkingLevel(model: string): ThinkingLevel | null {
  const lower = String(model || '').trim().toLowerCase();
  if (!lower || lower.includes('transcribe') || lower.includes('tts') || lower.includes('live')) {
    return null;
  }
  if (lower === 'gemini-3.5-flash-lite' || lower === 'gemini-3.1-flash-lite') {
    return ThinkingLevel.MINIMAL;
  }
  if (lower.startsWith('gemini-4-') || lower.startsWith('gemini-3')) {
    return ThinkingLevel.LOW;
  }
  return null;
}

async function callModelWithRetry(
  ai: GoogleGenAI,
  model: string,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  maxAttempts = 2,
  options?: { deterministic?: boolean; fastThinking?: boolean }
) {
  let lastError: unknown;
  const existingConfig = (params.config ?? {}) as Record<string, unknown>;
  const nextConfig: Record<string, unknown> = { ...existingConfig };

  if (options?.deterministic && supportsTemperatureParam(model) && nextConfig.temperature === undefined) {
    nextConfig.temperature = 0.1;
  }
  if (options?.fastThinking !== false && nextConfig.thinkingConfig === undefined) {
    const level = resolveFastThinkingLevel(model);
    if (level) {
      nextConfig.thinkingConfig = { thinkingLevel: level };
    }
  }

  const effectiveParams =
    Object.keys(nextConfig).length > 0
      ? {
          ...params,
          config: nextConfig,
        }
      : params;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await ai.models.generateContent({
        ...effectiveParams,
        model,
      });
    } catch (err: unknown) {
      lastError = err;
      if (attempt < maxAttempts && isTransientGeminiError(err)) {
        await sleep(350 * attempt);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function generateWithFallbackModel(
  ai: GoogleGenAI,
  primaryModel: string,
  fallbackModel: string,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  options?: { deterministic?: boolean }
) {
  const candidates = Array.from(
    new Set(
      [primaryModel, fallbackModel, 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'].filter(
        Boolean
      )
    )
  );
  let lastError: unknown;
  for (let idx = 0; idx < candidates.length; idx += 1) {
    const candidate = candidates[idx];
    const isLast = idx === candidates.length - 1;
    try {
      return {
        modelUsed: candidate,
        response: await callModelWithRetry(ai, candidate, params, idx === 0 ? 2 : 1, options),
      };
    } catch (err: unknown) {
      lastError = err;
      const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
      const isAuthFailure =
        msg.includes('api_key_invalid') ||
        msg.includes('permission_denied') ||
        (msg.includes('403') && !msg.includes('503'));
      if (isLast || isAuthFailure) {
        throw err;
      }
      console.warn(
        `[Gemini Fallback] Modèle ${candidate} en échec (${isModelNotFoundError(err) ? '404' : 'upstream'}), bascule vers modèle suivant.`
      );
    }
  }
  throw lastError;
}

async function generateJsonWithPlainFallback<T extends Record<string, unknown>>(
  ai: GoogleGenAI,
  primaryModel: string,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  },
  options?: { deterministic?: boolean }
): Promise<{ parsed: T; modelUsed: string } | null> {
  // Tentative 1 : JSON structuré (responseSchema) avec bascule automatique de modèle
  try {
    const { response, modelUsed } = await generateWithFallbackModel(
      ai,
      primaryModel,
      'gemini-3.8-flash',
      {
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      },
      options
    );
    const parsed = safeParseModelJson<T>(response.text);
    if (parsed) {
      return { parsed, modelUsed };
    }
  } catch (structuredErr) {
    console.warn('[Gemini JSON] Mode structuré en échec, bascule en mode texte JSON simple :', structuredErr);
  }

  // Tentative 2 : Repli texte brut (identique à /api/gemini/generate, sans responseSchema)
  const { response, modelUsed } = await generateWithFallbackModel(
    ai,
    primaryModel || 'gemini-4-hydrogen',
    'gemini-3.5-flash-lite',
    {
      contents: params.contents,
      config: {
        systemInstruction: `${params.systemInstruction}\n\nIMPORTANT : Réponds UNIQUEMENT par un objet JSON valide, sans texte ni balise markdown autour.`,
      },
    },
    options
  );
  const parsed = safeParseModelJson<T>(response.text);
  return parsed ? { parsed, modelUsed } : null;
}

function safeParseModelJson<T extends Record<string, unknown>>(rawText: string | undefined): T | null {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' ? (parsed as T) : null;
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const sliced = JSON.parse(trimmed.slice(start, end + 1));
        return sliced && typeof sliced === 'object' ? (sliced as T) : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function missingKeyResult(): HandlerResult {
  return {
    status: 500,
    body: {
      error:
        'Clé serveur GEMINI_API_KEY non configurée (ajoutez GEMINI_API_KEY dans Vercel > Settings > Environment Variables puis cliquez sur Redeploy, ou dans AI Studio > Settings > Secrets).',
    },
  };
}

export function formatGeminiError(err: unknown): string {
  const rawMsg =
    err instanceof Error ? err.message : 'Erreur lors de la requête Gemini.';
  const lower = rawMsg.toLowerCase();
  if (lower.includes('429') || lower.includes('resource_exhausted')) {
    return 'Quota temporairement saturé (429). Réessayez dans quelques secondes ou utilisez Gemini Flash / l’interprète différé.';
  }
  if (lower.includes('502') || lower.includes('503') || lower.includes('unavailable')) {
    return 'Service Gemini temporairement surchargé (502/503). Vos notes et audio locaux sont conservés ; cliquez sur Réessayer IA.';
  }
  if (
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid')
  ) {
    return 'Clé Gemini invalide ou autorisation insuffisante dans GEMINI_API_KEY.';
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return `Modèle indisponible sur cet endpoint (${rawMsg}).`;
  }
  return rawMsg;
}

export async function executeGeminiGenerate(
  payload: Record<string, unknown>,
  authHeader?: string
): Promise<HandlerResult> {
  try {
    const clientRes = await authorizeAndGetGeminiClient(authHeader);
    if (!clientRes.ok) return clientRes.result;
    const { ai, defaultModel } = clientRes;

    const rawModel = typeof payload.model === 'string' ? payload.model.trim() : '';
    const model = resolveChosenModel(rawModel, defaultModel);
    const promptSystem =
      typeof payload.systemPrompt === 'string'
        ? payload.systemPrompt.trim()
        : typeof payload.systemInstruction === 'string'
        ? payload.systemInstruction.trim()
        : '';
    const promptUser =
      typeof payload.userPrompt === 'string'
        ? payload.userPrompt.trim()
        : typeof payload.contents === 'string'
        ? payload.contents.trim()
        : '';

    if (!promptUser) {
      return { status: 400, body: { error: 'Le contenu de la requête est vide.' } };
    }

    const { response, modelUsed } = await generateWithFallbackModel(
      ai,
      model,
      'gemini-3.8-flash',
      {
        contents: promptUser,
        config: promptSystem ? { systemInstruction: promptSystem } : undefined,
      }
    );

    const text = response.text || '';
    if (!text.trim()) {
      return { status: 502, body: { error: 'Réponse vide renvoyée par Gemini.' } };
    }

    return { status: 200, body: { text, model: modelUsed } };
  } catch (err: unknown) {
    const msg = formatGeminiError(err);
    const lower = msg.toLowerCase();
    const status = lower.includes('429') ? 429 : lower.includes('502') || lower.includes('503') ? 503 : 500;
    console.error('[/api/gemini/generate] Error:', err);
    return { status, body: { error: msg } };
  }
}

const NON_LATIN_SCRIPT_REGEX =
  /[\u0370-\u03FF\u0400-\u052F\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u0900-\u0DFF\u0E00-\u0E7F\u1100-\u11FF\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/;

function containsNonLatinScript(text: string | undefined): boolean {
  return Boolean(text && NON_LATIN_SCRIPT_REGEX.test(text));
}

const MG_FR_CLINICAL_GLOSSARY = `LEXIQUE MÉDICAL DE RÉFÉRENCE MALGACHE (TENY GASY) ↔ FRANÇAIS :
- Salutations / temps / négations / incertitude : Salama / Salama tompoko / Salama daholo (bonjour) ; Tsy / tsy misy / tsy nisy / tsy mahazo (négation strictement conservée : ne...pas / aucun) ; Efa / hatramin'ny / vao / omaly / afak'omaly / herinandro / volana / taona (déjà / depuis / récemment / hier / avant-hier / semaine / mois / an) ; Maraina / atoandro / hariva / alina (matin / midi / soir / nuit) ; Angamba / tsy tadidy (incertitude : peut-être / ne se souvient pas).
- Localisations anatomiques : Loha (tête) ; Maso (yeux) ; Sofina (oreille) ; Orona (nez) ; Vava / tenda (bouche / gorge) ; Tratra / fo (thorax-poitrine / cœur) ; Kibo / vavony (ventre-abdomen / estomac) ; Lamosina / valahana (dos / région lombaire-hanches) ; Tanana / sandry (main / bras) ; Tongotra / ranjo (pied-jambe / mollet) ; Hoditra (peau).
- Symptômes & signes : Marary (douloureux / avoir mal) ; Fanaviana / mafana (fièvre / sensation de chaleur) ; Mangatsiaka / mangovitra (frissons / tremblements) ; Kohaka (toux) ; Sempotra (dyspnée / essoufflement) ; Mandoa / maloiloy (vomissements / nausées) ; Mivalana / mitohana (diarrhée / constipation) ; Tsy mahita tory / tsy matory (insomnie) ; Fanina / mihodina ny loha (vertiges / étourdissements) ; Torana / fanintona (perte de connaissance-syncope / convulsion) ; Vizaka / reraka (asthénie / fatigue) ; Tsy mazoto homana / tsy misakafo (anorexie / perte d'appétit) ; Tezitra / miteny irery / matahotra / malahelo (irritabilité / soliloquie / peur-anxiété / tristesse).
- Traitements & posologies : Fanafody (médicament) ; Pilina / tsindrona / sirop (comprimé / injection / sirop) ; Intelo / indray mandeha / isa-maraina / isan'alina (3x/j / 1x / chaque matin / chaque soir) ; Najanona / tsy mihinana (arrêté / ne prend pas) ; Tambavy / ody gasy / tromba / mosavy (conserver le sens littéral + [terme original : "..."]).`;

interface TranscribeSegmentItem {
  sourceSegment: string;
  frenchSegment: string;
  certainty: 'clair' | 'ambigu' | 'inaudible' | 'terme_local';
  note?: string;
}

function textHasUncertaintyMarker(text: string | undefined): boolean {
  if (!text) return false;
  return /\[(inaudible|ambigu|terme original)/i.test(text);
}

export async function executeGeminiTranscribe(
  payload: Record<string, unknown>,
  authHeader?: string
): Promise<HandlerResult> {
  try {
    const clientRes = await authorizeAndGetGeminiClient(authHeader);
    if (!clientRes.ok) return clientRes.result;
    const { ai, defaultModel } = clientRes;

    const audioBase64 =
      typeof payload.audioBase64 === 'string' ? payload.audioBase64.trim() : '';
    const rawMimeType =
      typeof payload.mimeType === 'string'
        ? payload.mimeType.split(';')[0].trim().toLowerCase()
        : '';
    const normalizedWavMime =
      rawMimeType === 'audio/x-wav' || rawMimeType === 'audio/wave' ? 'audio/wav' : rawMimeType;
    const mimeType = ALLOWED_AUDIO_MIME_TYPES.has(normalizedWavMime)
      ? normalizedWavMime
      : 'audio/webm';
    const questionFr =
      typeof payload.questionFr === 'string' ? payload.questionFr.trim() : '';
    const questionMg =
      typeof payload.questionMg === 'string' ? payload.questionMg.trim() : '';
    const motif = typeof payload.motif === 'string' ? payload.motif.trim() : '';
    const rawPreferredLang =
      typeof payload.sourceLanguage === 'string'
        ? payload.sourceLanguage.trim().toLowerCase()
        : typeof payload.preferredLanguage === 'string'
        ? payload.preferredLanguage.trim().toLowerCase()
        : 'auto';
    const preferredLanguage: 'mg' | 'fr' | 'en' | 'auto' =
      rawPreferredLang === 'mg' || rawPreferredLang === 'fr' || rawPreferredLang === 'en'
        ? rawPreferredLang
        : 'auto';
    const rawTargetLang =
      typeof payload.targetLanguage === 'string'
        ? payload.targetLanguage.trim().toLowerCase()
        : 'fr';
    const targetLanguage: 'fr' | 'mg' | 'en' =
      rawTargetLang === 'mg' || rawTargetLang === 'en' ? rawTargetLang : 'fr';
    const targetLanguageLabel =
      targetLanguage === 'mg'
        ? 'MALGACHE (Teny Gasy, alphabet latin uniquement)'
        : targetLanguage === 'en'
        ? 'ANGLAIS médical clair'
        : 'FRANÇAIS médical clair';
    const rawModel = typeof payload.model === 'string' ? payload.model.trim() : '';
    const fastMode = Boolean(payload.fastMode);
    const chosenModel = resolveChosenModel(rawModel, defaultModel);
    // For audio transcription/translation, prefer ultra-fast Flash-Lite / Flash models over heavy reasoning models
    const translationModel = fastMode
      ? 'gemini-3.5-flash-lite'
      : chosenModel === 'gemini-4-carbon' || chosenModel === 'gemini-4-neon'
      ? 'gemini-3.8-flash'
      : chosenModel;

    if (!audioBase64) {
      return { status: 400, body: { error: 'Données audio vides.' } };
    }
    if (audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
      return {
        status: 413,
        body: { error: 'Audio trop volumineux. Limitez la capture à 20 secondes.' },
      };
    }

    const audioPart = {
      inlineData: {
        mimeType,
        data: audioBase64,
      },
    };

    const langRuleText =
      preferredLanguage === 'mg'
        ? 'Langue parlée attendue : MALGACHE (Teny Gasy, Madagascar) uniquement.'
        : preferredLanguage === 'fr'
        ? 'Langue parlée attendue : FRANÇAIS uniquement.'
        : preferredLanguage === 'en'
        ? 'Langue parlée attendue : ANGLAIS uniquement.'
        : 'Langues possibles uniquement : MALGACHE (Teny Gasy, Madagascar), FRANÇAIS ou mélange malgache-français.';

    // Fast path for live continuous HTTP VAD streaming segments (single ultra-fast JSON call ~0.6-1.5s)
    if (fastMode) {
      const fastSystem = [
        `Tu es un interprète médical en temps réel à Madagascar. Traduis fidèlement vers le ${targetLanguageLabel}.`,
        langRuleText,
        'RÈGLES : Écris exclusivement en alphabet latin (jamais de devanagari/arabe). Zéro invention, respecte négations et chronologie. Si c’est du bruit ou un silence sans parole intelligible, retourne {"rawTranscript":"","targetTranslation":"","detectedLanguage":"silence"}.',
        'Retourne UNIQUEMENT un JSON valide : {"rawTranscript":"...","targetTranslation":"...","detectedLanguage":"mg|fr|en|mg/fr"}.',
      ].join(' ');
      const fastPrompt = [
        motif ? `Motif : ${motif}` : '',
        questionFr ? `Question : ${questionFr}` : '',
        'Transcris exactement ce qui est dit dans cet extrait audio court et traduis-le immédiatement.',
      ]
        .filter(Boolean)
        .join(' | ');

      const fastSchema = {
        type: Type.OBJECT,
        properties: {
          rawTranscript: { type: Type.STRING },
          targetTranslation: { type: Type.STRING },
          detectedLanguage: { type: Type.STRING },
        },
        required: ['rawTranscript', 'targetTranslation', 'detectedLanguage'],
      };

      const { response: fastResp, modelUsed: fastModelUsed } = await generateWithFallbackModel(
        ai,
        'gemini-3.5-flash-lite',
        'gemini-3.8-flash',
        {
          contents: {
            parts: [audioPart, { text: fastPrompt }],
          },
          config: {
            systemInstruction: fastSystem,
            responseMimeType: 'application/json',
            responseSchema: fastSchema,
          },
        },
        { deterministic: true }
      );

      const fastParsed = safeParseModelJson<{
        rawTranscript?: string;
        targetTranslation?: string;
        detectedLanguage?: string;
      }>(fastResp.text);

      const rawT = (fastParsed?.rawTranscript || '').trim();
      const targetT = (fastParsed?.targetTranslation || rawT).trim();
      if (!rawT || containsNonLatinScript(rawT)) {
        return {
          status: 200,
          body: {
            rawTranscript: '',
            frenchTranslation: '',
            targetTranslation: '',
            clinicalSummaryFr: '',
            detectedLanguage: 'silence',
            segments: [],
            ambiguities: [],
            hasUncertainty: false,
            model: fastModelUsed,
          },
        };
      }
      return {
        status: 200,
        body: {
          rawTranscript: rawT,
          detectedLanguage: fastParsed?.detectedLanguage || (preferredLanguage === 'auto' ? 'mg/fr' : preferredLanguage),
          frenchTranslation: targetT,
          targetTranslation: targetT,
          targetLanguage,
          clinicalSummaryFr: targetT,
          segments: [],
          ambiguities: [],
          hasUncertainty: textHasUncertaintyMarker(rawT) || textHasUncertaintyMarker(targetT),
          model: fastModelUsed,
        },
      };
    }

    // Standard Mode 1: Single-pass direct multimodal transcription + structured translation (2x faster)
    let candidateTranscript = '';
    const step2ContextPrompt = [
      `Contexte géographique : consultation hospitalière à Madagascar.`,
      langRuleText,
      `Motif clinique actif : ${motif || 'Non précisé'}`,
      questionMg ? `Question posée (MG) : ${questionMg}` : '',
      questionFr ? `Question posée (FR) : ${questionFr}` : '',
      MG_FR_CLINICAL_GLOSSARY,
      'Écoute directement l’audio ci-joint : transcris fidèlement en alphabet latin (teny gasy / français) et traduis segment par segment.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const step2SystemInstruction = [
      `Tu es un transcripteur et traducteur médical clinique rigoureux à Madagascar (langue cible demandée : ${targetLanguageLabel}).`,
      'Écoute directement l’audio ci-joint. Ne transcris que ce qui est réellement audible (jamais en devanagari, arabe ou écriture non latine).',
      'RÈGLES ANTI-HALLUCINATION OBLIGATOIRES :',
      '- ZÉRO INVENTION : ne déduis JAMAIS un symptôme, une durée, une localisation anatomique, une posologie ou un antécédent absent de la source.',
      '- INTERDICTION d’interprétation diagnostique, de complétion logique ou de reformulation modifiant le sens clinique.',
      '- RESPECT STRICT de la chronologie, des négations (« tsy », « tsy misy », « ne prend pas », « n’a pas eu ») et du degré d’incertitude (« angamba / peut-être », « tsy tadidy »).',
      '- NE DEVINE JAMAIS un mot dialectal, une abréviation ou un passage coupé.',
      'MARQUEURS OBLIGATOIRES D’INCERTITUDE (dans frenchTranslation, clinicalSummaryFr et les segments) :',
      '- [inaudible] : segment audio coupé, bruité ou illisible.',
      '- [ambigu : sens A / sens B] : mot ou tournure pouvant avoir plusieurs significations cliniques distinctes.',
      '- [terme original : "..."] : expression locale sans équivalent exact (ex. tambavy, tromba, mosavy), conservée telle quelle entre crochets après une traduction littérale prudente.',
      'SORTIE JSON STRICTE :',
      '1) correctedRawTranscript : transcription brute exacte en alphabet latin uniquement.',
      '2) detectedLanguage : "mg", "fr", "en" ou "mg/fr".',
      `3) segments : découpage segment par segment (sourceSegment exactement tel que prononcé ↔ frenchSegment traduit fidèlement vers ${targetLanguageLabel} avec marqueurs si besoin, certainty parmi "clair" | "ambigu" | "inaudible" | "terme_local", note brève si ambigu/inaudible/terme_local).`,
      `4) frenchTranslation : assemblage fidèle des segments traduits vers ${targetLanguageLabel} (avec les marqueurs [inaudible] / [ambigu : ...] / [terme original : "..."]).`,
      `5) clinicalSummaryFr : synthèse courte strictement factuelle en ${targetLanguageLabel} reprenant uniquement les faits présents et conservant les marqueurs d’incertitude.`,
      '6) ambiguities : liste des passages ambigus, inaudibles ou termes locaux relevés (tableau vide [] si tout est clair).',
    ].join('\n');

    const step2Schema = {
      type: Type.OBJECT,
      properties: {
        correctedRawTranscript: { type: Type.STRING },
        detectedLanguage: { type: Type.STRING },
        segments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              sourceSegment: { type: Type.STRING },
              frenchSegment: { type: Type.STRING },
              certainty: { type: Type.STRING },
              note: { type: Type.STRING },
            },
            required: ['sourceSegment', 'frenchSegment', 'certainty'],
          },
        },
        frenchTranslation: { type: Type.STRING },
        clinicalSummaryFr: { type: Type.STRING },
        ambiguities: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'correctedRawTranscript',
        'detectedLanguage',
        'segments',
        'frenchTranslation',
        'clinicalSummaryFr',
        'ambiguities',
      ],
    };

    let translateResponse;
    let modelUsed = translationModel;
    try {
      const res = await generateWithFallbackModel(
        ai,
        translationModel,
        'gemini-3.8-flash',
        {
          contents: {
            parts: [audioPart, { text: step2ContextPrompt }],
          },
          config: {
            systemInstruction: step2SystemInstruction,
            responseMimeType: 'application/json',
            responseSchema: step2Schema,
          },
        },
        { deterministic: true }
      );
      translateResponse = res.response;
      modelUsed = res.modelUsed;
    } catch (multimodalErr) {
      // Fallback via gemini-3.5-transcribe if direct multimodal JSON call failed
      const transcribePrompt = [
        'Transcription brute fidèle d’une consultation médicale à Madagascar en alphabet latin uniquement.',
        langRuleText,
      ].join(' ');
      try {
        const { response: transcribeResponse } = await generateWithFallbackModel(
          ai,
          'gemini-3.5-transcribe',
          'gemini-3.8-flash',
          {
            contents: {
              parts: [audioPart, { text: transcribePrompt }],
            },
          },
          { deterministic: true }
        );
        const rawStep1 = (transcribeResponse.text || '').trim();
        if (rawStep1 && !containsNonLatinScript(rawStep1)) {
          candidateTranscript = rawStep1;
        }
      } catch {
        throw multimodalErr;
      }
      if (!candidateTranscript) {
        throw multimodalErr;
      }
      const resTextOnly = await generateWithFallbackModel(
        ai,
        translationModel,
        'gemini-3.5-flash-lite',
        {
          contents: `${step2ContextPrompt}\n\nTranscription brute :\n${candidateTranscript}`,
          config: {
            systemInstruction: step2SystemInstruction,
            responseMimeType: 'application/json',
            responseSchema: step2Schema,
          },
        },
        { deterministic: true }
      );
      translateResponse = resTextOnly.response;
      modelUsed = resTextOnly.modelUsed;
    }

    const parsed = safeParseModelJson<{
      correctedRawTranscript?: string;
      detectedLanguage?: string;
      segments?: Array<{
        sourceSegment?: string;
        frenchSegment?: string;
        certainty?: string;
        note?: string;
      }>;
      frenchTranslation?: string;
      clinicalSummaryFr?: string;
      ambiguities?: string[];
    }>(translateResponse.text);
    if (!parsed) {
      return {
        status: 502,
        body: {
          error: 'Format JSON invalide retourné par Gemini lors de la traduction.',
        },
      };
    }

    const correctedCandidate = (parsed.correctedRawTranscript || '').trim();
    const rawTranscript =
      correctedCandidate && !containsNonLatinScript(correctedCandidate)
        ? correctedCandidate
        : candidateTranscript;

    if (!rawTranscript) {
      return {
        status: 502,
        body: {
          error:
            'Aucune parole malgache ou française claire détectée dans cet extrait audio.',
        },
      };
    }

    const normalizedSegments: TranscribeSegmentItem[] = Array.isArray(parsed.segments)
      ? parsed.segments
          .filter((s) => s && (s.sourceSegment || s.frenchSegment))
          .map((s) => {
            const rawCertainty = String(s.certainty || '').toLowerCase();
            const certainty: TranscribeSegmentItem['certainty'] =
              rawCertainty === 'ambigu' ||
              rawCertainty === 'inaudible' ||
              rawCertainty === 'terme_local'
                ? rawCertainty
                : 'clair';
            return {
              sourceSegment: String(s.sourceSegment || '').trim(),
              frenchSegment: String(s.frenchSegment || '').trim(),
              certainty,
              ...(s.note ? { note: String(s.note).trim() } : {}),
            };
          })
      : [];

    const ambiguities = Array.isArray(parsed.ambiguities)
      ? parsed.ambiguities.map((a) => String(a || '').trim()).filter(Boolean)
      : [];

    const frenchTranslation = (parsed.frenchTranslation || rawTranscript).trim();
    const clinicalSummaryFr = (parsed.clinicalSummaryFr || frenchTranslation).trim();
    const hasUncertainty =
      ambiguities.length > 0 ||
      textHasUncertaintyMarker(rawTranscript) ||
      textHasUncertaintyMarker(frenchTranslation) ||
      textHasUncertaintyMarker(clinicalSummaryFr) ||
      normalizedSegments.some((s) => s.certainty !== 'clair');

    return {
      status: 200,
      body: {
        rawTranscript,
        detectedLanguage:
          parsed.detectedLanguage || (preferredLanguage === 'auto' ? 'mg/fr' : preferredLanguage),
        frenchTranslation,
        targetTranslation: frenchTranslation,
        targetLanguage,
        clinicalSummaryFr,
        segments: normalizedSegments,
        ambiguities,
        hasUncertainty,
        model: modelUsed,
      },
    };
  } catch (err: unknown) {
    const msg = formatGeminiError(err);
    const lower = msg.toLowerCase();
    const status = lower.includes('429') ? 429 : lower.includes('502') || lower.includes('503') ? 503 : 500;
    console.error('[/api/gemini/transcribe] Error:', err);
    return { status, body: { error: msg } };
  }
}

export async function executeGeminiTts(
  payload: Record<string, unknown>,
  authHeader?: string
): Promise<HandlerResult> {
  try {
    const clientRes = await authorizeAndGetGeminiClient(authHeader);
    if (!clientRes.ok) return clientRes.result;
    const ttsAi = getOrCreateBetaClient(clientRes.apiKey);

    const text = typeof payload.text === 'string' ? payload.text.trim().slice(0, 1200) : '';
    const voiceName =
      typeof payload.voiceName === 'string' && /^[A-Za-z0-9_-]{2,40}$/.test(payload.voiceName.trim())
        ? payload.voiceName.trim()
        : 'Kore';
    const langHint = typeof payload.targetLanguage === 'string' ? payload.targetLanguage.trim() : 'fr';

    if (!text) {
      return { status: 400, body: { error: 'Texte à synthétiser vide.' } };
    }

    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: {
                style:
                  langHint === 'mg'
                    ? 'Clear, calm Malagasy medical interpreter pronunciation'
                    : langHint === 'en'
                    ? 'Clear, calm English medical interpreter'
                    : 'Voix posée et claire d’interprète médical francophone',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || '';
    if (!audioBase64) {
      return { status: 502, body: { error: 'Aucun flux audio généré par le modèle TTS.' } };
    }

    return {
      status: 200,
      body: {
        audioBase64,
        mimeType: 'audio/wav',
        model: 'gemini-3.8-flash-lite-tts',
      },
    };
  } catch (err: unknown) {
    const msg = formatGeminiError(err);
    const lower = msg.toLowerCase();
    const status = lower.includes('429') ? 429 : lower.includes('502') || lower.includes('503') ? 503 : 500;
    console.error('[/api/gemini/tts] Error:', err);
    return { status, body: { error: msg } };
  }
}

export async function executeGeminiOdTriage(
  payload: Record<string, unknown>,
  authHeader?: string
): Promise<HandlerResult> {
  try {
    const clientRes = await authorizeAndGetGeminiClient(authHeader);
    if (!clientRes.ok) return clientRes.result;
    const { ai, defaultModel } = clientRes;

    const rawText = typeof payload.rawText === 'string' ? payload.rawText.trim() : '';
    const activeMotif =
      typeof payload.activeMotif === 'string' ? payload.activeMotif.trim() : '';
    const activeQuestionFr =
      typeof payload.activeQuestionFr === 'string'
        ? payload.activeQuestionFr.trim()
        : '';
    const rawModel = typeof payload.model === 'string' ? payload.model.trim() : '';
    const model = resolveChosenModel(rawModel, defaultModel);

    const diagnosticGuidance =
      typeof payload.diagnosticGuidance === 'string'
        ? payload.diagnosticGuidance.trim().slice(0, 5000)
        : '';

    if (!rawText) {
      return { status: 400, body: { error: 'Texte à trier vide.' } };
    }

    const triageContents = [
      `Motif / OD active : ${activeMotif || 'Brouillon libre général'}`,
      activeQuestionFr ? `Question active : ${activeQuestionFr}` : '',
      diagnosticGuidance,
      MG_FR_CLINICAL_GLOSSARY,
      `Propos / notes à trier :\n${rawText}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const triageSystem = `Tu es un assistant de tri clinique bilingue (malgache ↔ français) pour MedObs.
Trie STRICTEMENT les propos fournis en 4 catégories sans rien inventer et retourne un JSON avec les clés exactes {"hdmPertinent":"","antecedentsSuggeres":[{"categorie":"medicaux","libelleFr":""}],"notesSecondaires":[""],"bruitEcarteCount":0} :
1. hdmPertinent : éléments cliniques directement utiles à l'Histoire de la Maladie (HDM) ou au motif actif, traduits/formulés en français factuel en conservant chronologie, négations et marqueurs [inaudible]/[ambigu]/[terme original] s'ils sont présents. Laisse vide "" si aucun élément pertinent HDM.
2. antecedentsSuggeres : liste d'antécédents médicaux, chirurgicaux/hospitalisations, traitements récents (y compris fanafody/plantes), allergies ou terrain/mode de vie détectés dans les propos (statut à confirmer ultérieurement par le clinicien). Utilise uniquement les catégories exactes : 'medicaux', 'chirurgicaux_hospitalisations', 'traitements_recents', 'allergies_intolerances', 'terrain_mode_de_vie'. N'invente aucun antécédent ni aucune négation ("Pas de...").
3. notesSecondaires : autres données cliniques utiles mais hors du sujet de la question courante.
4. bruitEcarteCount : nombre approximatif d'anecdotes ou phrases sans intérêt clinique écartées.`;

    const triageResult = await generateJsonWithPlainFallback<Record<string, unknown>>(
      ai,
      model,
      {
        contents: triageContents,
        systemInstruction: triageSystem,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hdmPertinent: { type: Type.STRING },
            antecedentsSuggeres: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  categorie: { type: Type.STRING },
                  libelleFr: { type: Type.STRING },
                },
                required: ['categorie', 'libelleFr'],
              },
            },
            notesSecondaires: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            bruitEcarteCount: { type: Type.INTEGER },
          },
          required: [
            'hdmPertinent',
            'antecedentsSuggeres',
            'notesSecondaires',
            'bruitEcarteCount',
          ],
        },
      },
      { deterministic: true }
    );

    if (!triageResult) {
      return {
        status: 502,
        body: { error: 'Format JSON invalide retourné par Gemini lors du tri clinique.' },
      };
    }
    return { status: 200, body: { ...triageResult.parsed, model: triageResult.modelUsed } };
  } catch (err: unknown) {
    const msg = formatGeminiError(err);
    const lower = msg.toLowerCase();
    const status = lower.includes('429') ? 429 : lower.includes('502') || lower.includes('503') ? 503 : 500;
    console.error('[/api/gemini/od-triage] Error:', err);
    return { status, body: { error: msg } };
  }
}

export async function executeGeminiOdInject(
  payload: Record<string, unknown>,
  authHeader?: string
): Promise<HandlerResult> {
  try {
    const clientRes = await authorizeAndGetGeminiClient(authHeader);
    if (!clientRes.ok) return clientRes.result;
    const { ai, defaultModel } = clientRes;

    const rawModel = typeof payload.model === 'string' ? payload.model.trim() : '';
    const model = resolveChosenModel(rawModel, defaultModel);
    const diagnosticGuidance =
      typeof payload.diagnosticGuidance === 'string'
        ? payload.diagnosticGuidance.trim().slice(0, 5000)
        : '';

    const injectInput = {
      motifEntree: payload.motifEntree || '',
      brouillonLibre: payload.brouillonLibre || '',
      hdmCorrigee: payload.hdmCorrigee || '',
      questionsNoted: Array.isArray(payload.questionsNoted) ? payload.questionsNoted : [],
      validatedAntecedents: Array.isArray(payload.validatedAntecedents)
        ? payload.validatedAntecedents
        : [],
      notesSecondaires: Array.isArray(payload.notesSecondaires) ? payload.notesSecondaires : [],
      ...(diagnosticGuidance ? { orientationsDiagnostiquesBibliotheque: diagnosticGuidance } : {}),
    };

    const injectSystem = `Tu es un assistant médical chargé d'injecter PROPREMENT et PARTIELLEMENT des notes d'interrogatoire relues et validées dans les rubriques du modèle d'observation MedObs.
Retourne UNIQUEMENT un objet JSON avec les clés exactes :
{"motifClean":"","hdmClean":"","atcdMed":"","atcdPsy":"","atcdTox":"","notesSecondairesClean":""}
RÈGLES ABSOLUES :
1. ZÉRO INVENTION : N'invente aucune donnée, aucune constante, aucun symptôme, aucun "Non" ni "RAS" pour ce qui n'est pas mentionné dans les données validées.
2. MODE PARTIEL PAR DÉFAUT : Si une rubrique n'a pas d'élément fourni, retourne impérativement une chaîne vide "" (ne mets jamais "Champ vide" ni "-").
3. HDM : Rédige l'Histoire de la Maladie (hdmClean) de façon chronologique et factuelle en français clair à partir du brouillon relu et des réponses ponctuelles notées, en suivant si pertinent la structure de l'orientation diagnostique fournie sans jamais inventer de fait.
4. ATCD : Répartis uniquement les antécédents validés dans atcdMed (médicaux, chirurgicaux, traitements récents/fanafody, allergies), atcdPsy (psychiatriques si mentionnés), et atcdTox (tabac, alcool, cannabis, toxiques si mentionnés).`;

    const injectResult = await generateJsonWithPlainFallback<Record<string, unknown>>(ai, model, {
      contents: `Analyse et structure ces notes cliniques MedObs en JSON :\n\n${JSON.stringify(injectInput, null, 2)}`,
      systemInstruction: injectSystem,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          motifClean: { type: Type.STRING },
          hdmClean: { type: Type.STRING },
          atcdMed: { type: Type.STRING },
          atcdPsy: { type: Type.STRING },
          atcdTox: { type: Type.STRING },
          notesSecondairesClean: { type: Type.STRING },
        },
        required: [
          'motifClean',
          'hdmClean',
          'atcdMed',
          'atcdPsy',
          'atcdTox',
          'notesSecondairesClean',
        ],
      },
    });

    if (!injectResult) {
      return {
        status: 502,
        body: { error: 'Format JSON invalide retourné par Gemini lors de la structuration.' },
      };
    }
    return { status: 200, body: { ...injectResult.parsed, model: injectResult.modelUsed } };
  } catch (err: unknown) {
    const msg = formatGeminiError(err);
    const lower = msg.toLowerCase();
    const status = lower.includes('429') ? 429 : lower.includes('502') || lower.includes('503') ? 503 : 500;
    console.error('[/api/gemini/od-inject] Error:', err);
    return { status, body: { error: msg } };
  }
}

export async function executeGeminiUnified(
  payload: Record<string, unknown>,
  authHeader?: string
): Promise<HandlerResult> {
  const task = typeof payload.task === 'string' ? payload.task.trim() : '';
  if (task === 'tts') {
    return executeGeminiTts(payload, authHeader);
  }
  if (task === 'transcribe' || typeof payload.audioBase64 === 'string') {
    return executeGeminiTranscribe(payload, authHeader);
  }
  if (task === 'od-triage' || typeof payload.rawText === 'string') {
    return executeGeminiOdTriage(payload, authHeader);
  }
  if (
    task === 'od-inject' ||
    typeof payload.hdmCorrigee === 'string' ||
    typeof payload.brouillonLibre === 'string'
  ) {
    return executeGeminiOdInject(payload, authHeader);
  }
  return executeGeminiGenerate(payload, authHeader);
}

export async function executeAdminGeminiKeyGet(authHeader?: string): Promise<HandlerResult> {
  const authCheck = await verifyCallerAuth(authHeader);
  if (!authCheck.ok) {
    return { status: authCheck.status, body: { error: authCheck.error } };
  }
  if (!authCheck.isAdmin) {
    return { status: 403, body: { error: 'Accès réservé aux administrateurs approuvés.' } };
  }
  const adminCtx = getFirebaseAdminContext();
  const dyn = await getDynamicGeminiConfig();
  return {
    status: 200,
    body: {
      configured: Boolean(dyn.apiKey),
      maskedKey: dyn.apiKey ? maskApiKey(dyn.apiKey) : '',
      defaultModel: dyn.defaultModel || 'gemini-4-hydrogen',
      updatedAt: dyn.updatedAt || '',
      updatedBy: dyn.updatedBy || '',
      source: dyn.source,
      firebaseAdminReady: adminCtx.configured,
    },
  };
}

export async function executeAdminGeminiKeyPost(
  payload: Record<string, unknown>,
  authHeader?: string
): Promise<HandlerResult> {
  const authCheck = await verifyCallerAuth(authHeader);
  if (!authCheck.ok) {
    return { status: authCheck.status, body: { error: authCheck.error } };
  }
  if (!authCheck.isAdmin) {
    return { status: 403, body: { error: 'Accès réservé aux administrateurs approuvés.' } };
  }

  const rawKey = typeof payload.apiKey === 'string' ? payload.apiKey.trim() : '';
  const rawModel = typeof payload.defaultModel === 'string' ? payload.defaultModel.trim() : '';
  const safeModel =
    rawModel && ALLOWED_GEMINI_MODELS.has(rawModel) ? rawModel : 'gemini-4-hydrogen';

  const saved = await saveDynamicGeminiConfig({
    apiKey: rawKey,
    defaultModel: safeModel,
    updatedBy: authCheck.uid,
  });

  if (!saved.ok) {
    return { status: saved.status, body: { error: saved.error || 'Enregistrement impossible.' } };
  }

  return {
    status: 200,
    body: {
      ok: true,
      configured: true,
      maskedKey: saved.maskedKey,
      defaultModel: saved.defaultModel,
      updatedAt: saved.updatedAt,
      source: 'firestore',
    },
  };
}

type NodeRequestWithBody = IncomingMessage & {
  body?: unknown;
  headers: IncomingMessage['headers'];
};

type NodeResponseWithHelpers = ServerResponse & {
  status?: (code: number) => NodeResponseWithHelpers;
  json?: (data: unknown) => void;
};

class PayloadTooLargeError extends Error {}

async function readRequestBody(req: NodeRequestWithBody): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError('Requête trop volumineuse.');
    }
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError('Requête trop volumineuse.');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function sendJson(
  res: NodeResponseWithHelpers,
  status: number,
  body: Record<string, unknown>
): void {
  if (typeof res.status === 'function') {
    const statusRes = res.status(status);
    if (typeof statusRes.json === 'function') {
      statusRes.json(body);
      return;
    }
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function getHeaderAuth(req: NodeRequestWithBody): string {
  const val = req.headers?.authorization;
  return Array.isArray(val) ? val[0] || '' : typeof val === 'string' ? val : '';
}

export function createVercelGeminiHandler(
  executor: (payload: Record<string, unknown>, authHeader?: string) => Promise<HandlerResult>
) {
  return async function handler(
    req: NodeRequestWithBody,
    res: NodeResponseWithHelpers
  ): Promise<void> {
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Méthode non autorisée. Utilisez POST.' });
      return;
    }
    try {
      const payload = await readRequestBody(req);
      const result = await executor(payload, getHeaderAuth(req));
      sendJson(res, result.status, result.body);
    } catch (err: unknown) {
      if (err instanceof PayloadTooLargeError) {
        sendJson(res, 413, { error: 'Requête trop volumineuse.' });
        return;
      }
      sendJson(res, 400, { error: 'Corps de requête invalide.' });
    }
  };
}

export function createAdminGeminiKeyHandler() {
  return async function handler(
    req: NodeRequestWithBody,
    res: NodeResponseWithHelpers
  ): Promise<void> {
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    const authHeader = getHeaderAuth(req);
    if (req.method === 'GET') {
      const result = await executeAdminGeminiKeyGet(authHeader);
      sendJson(res, result.status, result.body);
      return;
    }
    if (req.method === 'POST') {
      try {
        const payload = await readRequestBody(req);
        const result = await executeAdminGeminiKeyPost(payload, authHeader);
        sendJson(res, result.status, result.body);
      } catch (err: unknown) {
        if (err instanceof PayloadTooLargeError) {
          sendJson(res, 413, { error: 'Requête trop volumineuse.' });
          return;
        }
        sendJson(res, 400, { error: 'Corps de requête invalide.' });
      }
      return;
    }
    sendJson(res, 405, { error: 'Méthode non autorisée.' });
  };
}
