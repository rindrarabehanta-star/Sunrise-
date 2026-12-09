import { GoogleGenAI, Type } from '@google/genai';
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
  'gemini-2.5-flash-lite',
  // Gamme Gemini 4 & Série Pro
  'gemini-4-hydrogen',
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-3.1-pro-preview',
  // Compatibilité modèles existants
  'gemini-2.5-flash',
  'gemini-2.5-pro',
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
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
  'audio/flac',
]);

async function authorizeAndGetGeminiClient(authHeader?: string): Promise<
  | { ok: true; ai: GoogleGenAI; defaultModel: string }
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
  };
}

function resolveChosenModel(rawModel: string, defaultModel: string): string {
  if (rawModel && ALLOWED_GEMINI_MODELS.has(rawModel)) {
    return rawModel;
  }
  if (defaultModel && ALLOWED_GEMINI_MODELS.has(defaultModel)) {
    return defaultModel;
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

async function callModelWithRetry(
  ai: GoogleGenAI,
  model: string,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  maxAttempts = 3
) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await ai.models.generateContent({
        ...params,
        model,
      });
    } catch (err: unknown) {
      lastError = err;
      if (attempt < maxAttempts && isTransientGeminiError(err)) {
        const delayMs = 650 * Math.pow(2, attempt - 1);
        await sleep(delayMs);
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
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  try {
    return {
      modelUsed: primaryModel,
      response: await callModelWithRetry(ai, primaryModel, params, 3),
    };
  } catch (err: unknown) {
    if (primaryModel !== fallbackModel && isModelNotFoundError(err)) {
      return {
        modelUsed: fallbackModel,
        response: await callModelWithRetry(ai, fallbackModel, params, 2),
      };
    }
    throw err;
  }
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
      'gemini-2.5-flash',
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
    const mimeType = ALLOWED_AUDIO_MIME_TYPES.has(rawMimeType)
      ? rawMimeType
      : 'audio/webm';
    const questionFr =
      typeof payload.questionFr === 'string' ? payload.questionFr.trim() : '';
    const questionMg =
      typeof payload.questionMg === 'string' ? payload.questionMg.trim() : '';
    const motif = typeof payload.motif === 'string' ? payload.motif.trim() : '';
    const rawPreferredLang =
      typeof payload.preferredLanguage === 'string'
        ? payload.preferredLanguage.trim().toLowerCase()
        : 'auto';
    const preferredLanguage: 'mg' | 'fr' | 'auto' =
      rawPreferredLang === 'mg' || rawPreferredLang === 'fr' ? rawPreferredLang : 'auto';
    const rawModel = typeof payload.model === 'string' ? payload.model.trim() : '';
    const translationModel = resolveChosenModel(rawModel, defaultModel);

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
        : 'Langues possibles uniquement : MALGACHE (Teny Gasy, Madagascar) ou FRANÇAIS (ou mélange malgache-français).';

    const transcribePrompt = [
      'Transcris fidèlement cet audio de consultation médicale à Madagascar.',
      langRuleText,
      'RÈGLE STRICTE : écris EXCLUSIVEMENT en alphabet latin (orthographe malgache officielle ou française).',
      'N’utilise JAMAIS d’alphabet devanagari/hindi, arabe, cyrillique ou asiatique, et ne confonds jamais le malgache avec le hindi/arabe/indonésien (ex. « Salama », « Salama tompoko », « Salama daholo » sont du malgache en alphabet latin).',
      'Retourne uniquement les mots prononcés sans rien inventer.',
    ].join(' ');

    let candidateTranscript = '';
    try {
      const { response: transcribeResponse } = await generateWithFallbackModel(
        ai,
        'gemini-3.5-transcribe',
        'gemini-2.5-flash',
        {
          contents: {
            parts: [audioPart, { text: transcribePrompt }],
          },
        }
      );
      const rawStep1 = (transcribeResponse.text || '').trim();
      if (rawStep1 && !containsNonLatinScript(rawStep1)) {
        candidateTranscript = rawStep1;
      }
    } catch (step1Err) {
      console.warn('[/api/gemini/transcribe] Step 1 ASR fallback vers écoute multimodale:', step1Err);
    }

    const step2ContextPrompt = [
      `Contexte géographique : consultation hospitalière à Madagascar.`,
      langRuleText,
      `Motif clinique actif : ${motif || 'Non précisé'}`,
      questionMg ? `Question posée (MG) : ${questionMg}` : '',
      questionFr ? `Question posée (FR) : ${questionFr}` : '',
      candidateTranscript
        ? `Pré-transcription ASR indicative (à vérifier et corriger si besoin d'après l'audio) : ${candidateTranscript}`
        : `Aucune pré-transcription valide retenue : transcris directement depuis l'audio ci-joint en malgache (teny gasy) ou français (alphabet latin uniquement).`,
    ]
      .filter(Boolean)
      .join('\n');

    const step2SystemInstruction = [
      'Tu es un transcripteur et traducteur médical expert de Madagascar (Malgache / Teny Gasy officiel & dialectes malgaches ↔ Français clinique).',
      'Écoute directement l’audio ci-joint. Le locuteur parle EXCLUSIVEMENT en malgache (teny gasy) ou en français — jamais en hindi, arabe, ourdou, indonésien ou swahili.',
      '1) Dans correctedRawTranscript : écris exactement ce qui est prononcé dans l’audio, STRICTEMENT en alphabet latin (ex. « Salama daholo », « Salama tompoko », « Marary ny lohako », « Tsy mahita tory »). Si la pré-transcription indicative a confondu la langue ou utilisé un autre script, corrige-la entièrement d’après l’audio.',
      '2) Dans detectedLanguage : indique "mg" (malgache), "fr" (français) ou "mg/fr" (bilingue).',
      '3) Dans frenchTranslation et clinicalSummaryFr : traduis fidèlement en français clinique clair sans JAMAIS inventer de symptôme, d’antécédent ou de négation absent de l’audio.',
    ].join('\n');

    const step2Schema = {
      type: Type.OBJECT,
      properties: {
        correctedRawTranscript: { type: Type.STRING },
        detectedLanguage: { type: Type.STRING },
        frenchTranslation: { type: Type.STRING },
        clinicalSummaryFr: { type: Type.STRING },
      },
      required: [
        'correctedRawTranscript',
        'detectedLanguage',
        'frenchTranslation',
        'clinicalSummaryFr',
      ],
    };

    let translateResponse;
    let modelUsed = translationModel;
    try {
      const res = await generateWithFallbackModel(
        ai,
        translationModel,
        'gemini-2.5-flash',
        {
          contents: {
            parts: [audioPart, { text: step2ContextPrompt }],
          },
          config: {
            systemInstruction: step2SystemInstruction,
            responseMimeType: 'application/json',
            responseSchema: step2Schema,
          },
        }
      );
      translateResponse = res.response;
      modelUsed = res.modelUsed;
    } catch (multimodalErr) {
      if (!candidateTranscript) {
        throw multimodalErr;
      }
      const resTextOnly = await generateWithFallbackModel(
        ai,
        translationModel,
        'gemini-2.5-flash',
        {
          contents: step2ContextPrompt,
          config: {
            systemInstruction: step2SystemInstruction,
            responseMimeType: 'application/json',
            responseSchema: step2Schema,
          },
        }
      );
      translateResponse = resTextOnly.response;
      modelUsed = resTextOnly.modelUsed;
    }

    const parsed = safeParseModelJson<{
      correctedRawTranscript?: string;
      detectedLanguage?: string;
      frenchTranslation?: string;
      clinicalSummaryFr?: string;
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

    return {
      status: 200,
      body: {
        rawTranscript,
        detectedLanguage: parsed.detectedLanguage || (preferredLanguage === 'auto' ? 'mg/fr' : preferredLanguage),
        frenchTranslation: parsed.frenchTranslation || rawTranscript,
        clinicalSummaryFr:
          parsed.clinicalSummaryFr || parsed.frenchTranslation || rawTranscript,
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

    if (!rawText) {
      return { status: 400, body: { error: 'Texte à trier vide.' } };
    }

    const { response, modelUsed } = await generateWithFallbackModel(
      ai,
      model,
      'gemini-2.5-flash',
      {
        contents: [
          `Motif / OD active : ${activeMotif || 'Brouillon libre général'}`,
          activeQuestionFr ? `Question active : ${activeQuestionFr}` : '',
          `Propos / notes à trier :\n${rawText}`,
        ]
          .filter(Boolean)
          .join('\n'),
        config: {
          systemInstruction: `Tu es un assistant de tri clinique bilingue (malgache ↔ français) pour MedObs.
Trie STRICTEMENT les propos fournis en 4 catégories sans rien inventer :
1. hdmPertinent : éléments cliniques directement utiles à l'Histoire de la Maladie (HDM) ou au motif actif, traduits/formulés en français factuel. Laisse vide "" si aucun élément pertinent HDM.
2. antecedentsSuggeres : liste d'antécédents médicaux, chirurgicaux/hospitalisations, traitements récents (y compris fanafody/plantes), allergies ou terrain/mode de vie détectés dans les propos (statut à confirmer ultérieurement par le clinicien). Utilise uniquement les catégories exactes : 'medicaux', 'chirurgicaux_hospitalisations', 'traitements_recents', 'allergies_intolerances', 'terrain_mode_de_vie'. N'invente aucun antécédent ni aucune négation ("Pas de...").
3. notesSecondaires : autres données cliniques utiles mais hors du sujet de la question courante.
4. bruitEcarteCount : nombre approximatif d'anecdotes ou phrases sans intérêt clinique écartées.`,
          responseMimeType: 'application/json',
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
      }
    );

    const parsed = safeParseModelJson<Record<string, unknown>>(response.text);
    if (!parsed) {
      return {
        status: 502,
        body: { error: 'Format JSON invalide retourné par Gemini lors du tri clinique.' },
      };
    }
    return { status: 200, body: { ...parsed, model: modelUsed } };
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

    const { response, modelUsed } = await generateWithFallbackModel(
      ai,
      model,
      'gemini-2.5-flash',
      {
        contents: JSON.stringify(
          {
            motifEntree: payload.motifEntree || '',
            brouillonLibre: payload.brouillonLibre || '',
            hdmCorrigee: payload.hdmCorrigee || '',
            questionsNoted: Array.isArray(payload.questionsNoted)
              ? payload.questionsNoted
              : [],
            validatedAntecedents: Array.isArray(payload.validatedAntecedents)
              ? payload.validatedAntecedents
              : [],
            notesSecondaires: Array.isArray(payload.notesSecondaires)
              ? payload.notesSecondaires
              : [],
          },
          null,
          2
        ),
        config: {
          systemInstruction: `Tu es un assistant médical chargé d'injecter PROPREMENT et PARTIELLEMENT des notes d'interrogatoire relues et validées dans les rubriques du modèle d'observation MedObs.
RÈGLES ABSOLUES :
1. ZÉRO INVENTION : N'invente aucune donnée, aucune constante, aucun symptôme, aucun "Non" ni "RAS" pour ce qui n'est pas mentionné dans les données validées.
2. MODE PARTIEL PAR DÉFAUT : Si une rubrique n'a pas d'élément fourni, retourne impérativement une chaîne vide "" pour cette rubrique.
3. HDM : Rédige l'Histoire de la Maladie (hdmClean) de façon chronologique et factuelle en français clair à partir du brouillon relu et des réponses ponctuelles notées.
4. ATCD : Répartis uniquement les antécédents validés dans atcdMed (médicaux, chirurgicaux, traitements récents/fanafody, allergies), atcdPsy (psychiatriques si mentionnés), et atcdTox (tabac, alcool, cannabis, toxiques si mentionnés).`,
          responseMimeType: 'application/json',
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
        },
      }
    );

    const parsed = safeParseModelJson<Record<string, unknown>>(response.text);
    if (!parsed) {
      return {
        status: 502,
        body: { error: 'Format JSON invalide retourné par Gemini lors de la structuration.' },
      };
    }
    return { status: 200, body: { ...parsed, model: modelUsed } };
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
