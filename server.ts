import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_GEMINI_MODELS = new Set([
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

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatGeminiError(err: unknown): string {
  const rawMsg =
    err instanceof Error ? err.message : 'Erreur lors de la requête Gemini.';
  const lower = rawMsg.toLowerCase();
  if (lower.includes('429') || lower.includes('resource_exhausted')) {
    return 'Quota atteint ou modèle nécessitant une clé facturée (vérifiez Settings > Secrets ou utilisez un modèle Flash / Flash-Lite / Gemini 4 Hydrogen).';
  }
  if (
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid')
  ) {
    return 'Clé Gemini invalide ou autorisation insuffisante dans Settings > Secrets.';
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return `Modèle indisponible sur cet endpoint (${rawMsg}).`;
  }
  return rawMsg;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '15mb' }));

  app.post('/api/gemini/generate', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(500).json({
          error:
            'Clé serveur GEMINI_API_KEY non configurée dans Settings > Secrets.',
        });
        return;
      }

      const rawModel = typeof req.body?.model === 'string' ? req.body.model.trim() : '';
      const model = ALLOWED_GEMINI_MODELS.has(rawModel)
        ? rawModel
        : 'gemini-4-hydrogen';
      const promptSystem =
        typeof req.body?.systemPrompt === 'string' ? req.body.systemPrompt.trim() : '';
      const promptUser =
        typeof req.body?.userPrompt === 'string' ? req.body.userPrompt.trim() : '';

      if (!promptUser) {
        res.status(400).json({ error: 'Le contenu de la requête est vide.' });
        return;
      }

      const response = await ai.models.generateContent({
        model,
        contents: promptUser,
        config: promptSystem ? { systemInstruction: promptSystem } : undefined,
      });

      const text = response.text || '';
      if (!text.trim()) {
        res.status(502).json({ error: 'Réponse vide renvoyée par Gemini.' });
        return;
      }

      res.json({ text, model });
    } catch (err: unknown) {
      const msg = formatGeminiError(err);
      console.error('[/api/gemini/generate] Error:', err);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/gemini/transcribe', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(500).json({
          error:
            'Clé serveur GEMINI_API_KEY non configurée dans Settings > Secrets.',
        });
        return;
      }

      const audioBase64 =
        typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
      const mimeType =
        typeof req.body?.mimeType === 'string' && req.body.mimeType.trim()
          ? req.body.mimeType.trim()
          : 'audio/webm';
      const questionFr =
        typeof req.body?.questionFr === 'string' ? req.body.questionFr.trim() : '';
      const questionMg =
        typeof req.body?.questionMg === 'string' ? req.body.questionMg.trim() : '';
      const motif =
        typeof req.body?.motif === 'string' ? req.body.motif.trim() : '';
      const rawModel = typeof req.body?.model === 'string' ? req.body.model.trim() : '';
      const translationModel = ALLOWED_GEMINI_MODELS.has(rawModel)
        ? rawModel
        : 'gemini-4-hydrogen';

      if (!audioBase64) {
        res.status(400).json({ error: 'Données audio vides.' });
        return;
      }

      const transcribeResponse = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: [
          {
            inlineData: {
              mimeType,
              data: audioBase64,
            },
          },
          {
            text: 'Transcris exactement cet audio clinique tel qu’il est prononcé (en malgache / teny gasy ou en français). Retourne uniquement la transcription fidèle sans inventer de mots.',
          },
        ],
      });

      const rawTranscript = (transcribeResponse.text || '').trim();
      if (!rawTranscript) {
        res.status(502).json({
          error: 'Aucune parole détectée dans l’enregistrement audio.',
        });
        return;
      }

      const translateResponse = await ai.models.generateContent({
        model: translationModel,
        contents: [
          `Motif clinique actif : ${motif || 'Non précisé'}`,
          questionMg ? `Question posée (MG) : ${questionMg}` : '',
          questionFr ? `Question posée (FR) : ${questionFr}` : '',
          `Transcription brute obtenue : ${rawTranscript}`,
        ]
          .filter(Boolean)
          .join('\n'),
        config: {
          systemInstruction:
            'Tu es un traducteur médical bilingue malgache (teny gasy) ↔ français. Traduis fidèlement la transcription brute en français clair et clinique sans JAMAIS inventer de symptôme, d’antécédent ou de négation absente de l’audio.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLanguage: { type: Type.STRING },
              frenchTranslation: { type: Type.STRING },
              clinicalSummaryFr: { type: Type.STRING },
            },
            required: ['detectedLanguage', 'frenchTranslation', 'clinicalSummaryFr'],
          },
        },
      });

      const parsed = JSON.parse((translateResponse.text ?? '{}').trim() || '{}') as {
        detectedLanguage?: string;
        frenchTranslation?: string;
        clinicalSummaryFr?: string;
      };

      res.json({
        rawTranscript,
        detectedLanguage: parsed.detectedLanguage || 'mg/fr',
        frenchTranslation: parsed.frenchTranslation || rawTranscript,
        clinicalSummaryFr: parsed.clinicalSummaryFr || parsed.frenchTranslation || rawTranscript,
        model: translationModel,
      });
    } catch (err: unknown) {
      const msg = formatGeminiError(err);
      console.error('[/api/gemini/transcribe] Error:', err);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/gemini/od-triage', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(500).json({
          error:
            'Clé serveur GEMINI_API_KEY non configurée dans Settings > Secrets.',
        });
        return;
      }

      const rawText =
        typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
      const activeMotif =
        typeof req.body?.activeMotif === 'string' ? req.body.activeMotif.trim() : '';
      const activeQuestionFr =
        typeof req.body?.activeQuestionFr === 'string'
          ? req.body.activeQuestionFr.trim()
          : '';
      const rawModel = typeof req.body?.model === 'string' ? req.body.model.trim() : '';
      const model = ALLOWED_GEMINI_MODELS.has(rawModel)
        ? rawModel
        : 'gemini-4-hydrogen';

      if (!rawText) {
        res.status(400).json({ error: 'Texte à trier vide.' });
        return;
      }

      const response = await ai.models.generateContent({
        model,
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
      });

      const parsed = JSON.parse((response.text ?? '{}').trim() || '{}');
      res.json({ ...parsed, model });
    } catch (err: unknown) {
      const msg = formatGeminiError(err);
      console.error('[/api/gemini/od-triage] Error:', err);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/gemini/od-inject', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(500).json({
          error:
            'Clé serveur GEMINI_API_KEY non configurée dans Settings > Secrets.',
        });
        return;
      }

      const payload = req.body || {};
      const rawModel = typeof payload.model === 'string' ? payload.model.trim() : '';
      const model = ALLOWED_GEMINI_MODELS.has(rawModel)
        ? rawModel
        : 'gemini-4-hydrogen';

      const response = await ai.models.generateContent({
        model,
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
      });

      const parsed = JSON.parse((response.text ?? '{}').trim() || '{}');
      res.json({ ...parsed, model });
    } catch (err: unknown) {
      const msg = formatGeminiError(err);
      console.error('[/api/gemini/od-inject] Error:', err);
      res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build dist/index.html introuvable.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`MedObs server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
