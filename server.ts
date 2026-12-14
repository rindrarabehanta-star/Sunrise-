import { type GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  authorizeLiveGeminiClient,
  executeAdminGeminiKeyGet,
  executeAdminGeminiKeyPost,
  executeGeminiGenerate,
  executeGeminiOdInject,
  executeGeminiOdTriage,
  executeGeminiTranscribe,
  executeGeminiTts,
  executeGeminiUnified,
  formatGeminiError,
  getGeminiHealthStatus,
} from './api/gemini/_shared.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type LiveSessionHandle = Awaited<ReturnType<GoogleGenAI['live']['connect']>>;

function mapLiveTargetLanguageCode(raw: unknown): string {
  const code = typeof raw === 'string' ? raw.trim().toLowerCase() : 'fr';
  if (code === 'en' || code === 'en-us') return 'en';
  if (code === 'mg' || code === 'mg-mg') return 'mg';
  if (code === 'es' || code === 'es-es') return 'es';
  return 'fr';
}

function attachLiveWebSocketServer(httpServer: http.Server): void {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 256 * 1024,
  });

  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== '/api/gemini/live') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: LiveSessionHandle | null = null;
    let isClosing = false;
    let voiceOutputEnabled = false;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    const sendSafe = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === clientWs.OPEN) {
        try {
          clientWs.send(JSON.stringify(payload));
        } catch {
          // ignore send errors on closing socket
        }
      }
    };

    const cleanup = () => {
      if (isClosing) return;
      isClosing = true;
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close errors
        }
        liveSession = null;
      }
    };

    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        sendSafe({
          type: 'closed',
          reason: 'idle_timeout',
          message: 'Session vocale fermée après inactivité.',
        });
        cleanup();
        try {
          clientWs.close(1000, 'idle_timeout');
        } catch {
          // ignore
        }
      }, 60_000);
    };

    resetIdleTimer();

    clientWs.on('message', async (rawData) => {
      resetIdleTimer();
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString()) as Record<string, unknown>;
      } catch {
        sendSafe({ type: 'error', message: 'Paquet JSON invalide.' });
        return;
      }

      const msgType = typeof msg.type === 'string' ? msg.type : '';

      if (msgType === 'ping') {
        sendSafe({ type: 'pong' });
        return;
      }

      if (msgType === 'stop') {
        cleanup();
        try {
          clientWs.close(1000, 'client_stop');
        } catch {
          // ignore
        }
        return;
      }

      if (msgType === 'init') {
        if (liveSession) {
          return;
        }
        const idToken = typeof msg.idToken === 'string' ? msg.idToken.trim() : '';
        const authRes = await authorizeLiveGeminiClient(idToken ? `Bearer ${idToken}` : '');
        if (!authRes.ok) {
          sendSafe({
            type: 'error',
            code: authRes.result.status,
            fallbackSuggested: true,
            message: String(authRes.result.body.error || 'Authentification requise.'),
          });
          cleanup();
          try {
            clientWs.close(1008, 'unauthorized');
          } catch {
            // ignore
          }
          return;
        }

        const mode = msg.mode === 'transcribe' ? 'transcribe' : 'translate';
        const sourceLang = typeof msg.sourceLang === 'string' ? msg.sourceLang.trim().toLowerCase() : 'auto';
        const targetLang = mapLiveTargetLanguageCode(msg.targetLang);
        voiceOutputEnabled = Boolean(msg.voiceOutput);
        const liveModel =
          mode === 'transcribe' ? 'gemini-3.5-transcribe-live' : 'gemini-4-live-translate';

        try {
          const liveConfig =
            mode === 'transcribe'
              ? {
                  responseModalities: [Modality.TEXT],
                  inputAudioTranscription: {
                    languageCodes:
                      sourceLang && sourceLang !== 'auto'
                        ? [sourceLang]
                        : [],
                  },
                }
              : {
                  responseModalities: [Modality.AUDIO],
                  inputAudioTranscription: {},
                  outputAudioTranscription: {},
                  translationConfig: {
                    targetLanguageCode: targetLang,
                    echoTargetLanguage: false,
                  },
                };

          liveSession = await authRes.liveAi.live.connect({
            model: liveModel,
            config: liveConfig,
            callbacks: {
              onopen: () => {
                sendSafe({ type: 'ready', model: liveModel, mode, targetLang });
              },
              onmessage: (serverMsg: LiveServerMessage) => {
                const content = serverMsg.serverContent;
                if (!content) return;
                if (content.interimInputTranscription?.text) {
                  sendSafe({
                    type: 'interimInput',
                    text: content.interimInputTranscription.text,
                  });
                }
                if (content.inputTranscription?.text) {
                  sendSafe({
                    type: 'inputTranscript',
                    text: content.inputTranscription.text,
                  });
                }
                if (content.outputTranscription?.text) {
                  sendSafe({
                    type: 'outputTranscript',
                    text: content.outputTranscription.text,
                  });
                }
                if (voiceOutputEnabled) {
                  for (const part of content.modelTurn?.parts ?? []) {
                    if (part.inlineData?.data) {
                      sendSafe({
                        type: 'audio',
                        data: part.inlineData.data,
                        mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                      });
                    }
                  }
                }
                if (content.interrupted) {
                  sendSafe({ type: 'interrupted' });
                }
                if (content.turnComplete) {
                  sendSafe({ type: 'turnComplete' });
                }
              },
              onerror: (errEvent) => {
                const detail =
                  errEvent && typeof errEvent === 'object' && 'message' in errEvent
                    ? String((errEvent as { message?: unknown }).message || '')
                    : 'Erreur de session streaming';
                sendSafe({
                  type: 'error',
                  fallbackSuggested: true,
                  message: formatGeminiError(detail),
                });
              },
              onclose: () => {
                if (!isClosing) {
                  sendSafe({
                    type: 'closed',
                    fallbackSuggested: true,
                    message: 'Session Live fermée par le serveur.',
                  });
                  cleanup();
                }
              },
            },
          });
        } catch (err: unknown) {
          sendSafe({
            type: 'error',
            fallbackSuggested: true,
            message: formatGeminiError(err),
          });
          cleanup();
          try {
            clientWs.close(1011, 'live_connect_failed');
          } catch {
            // ignore
          }
        }
        return;
      }

      if (msgType === 'audio') {
        if (!liveSession) return;
        const audioData = typeof msg.data === 'string' ? msg.data.trim() : '';
        if (!audioData || audioData.length > 180_000) return;
        try {
          liveSession.sendRealtimeInput({
            audio: { data: audioData, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch (err: unknown) {
          sendSafe({
            type: 'error',
            fallbackSuggested: true,
            message: formatGeminiError(err),
          });
        }
      }
    });

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '15mb' }));

  app.get('/api/gemini/health', async (_req, res) => {
    const result = await getGeminiHealthStatus();
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini', async (req, res) => {
    const result = await executeGeminiUnified(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini/generate', async (req, res) => {
    const result = await executeGeminiGenerate(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini/transcribe', async (req, res) => {
    const result = await executeGeminiTranscribe(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini/tts', async (req, res) => {
    const result = await executeGeminiTts(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini/od-triage', async (req, res) => {
    const result = await executeGeminiOdTriage(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini/od-inject', async (req, res) => {
    const result = await executeGeminiOdInject(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.get('/api/admin/gemini-key', async (req, res) => {
    const result = await executeAdminGeminiKeyGet(req.headers.authorization);
    res.status(result.status).json(result.body);
  });

  app.post('/api/admin/gemini-key', async (req, res) => {
    const result = await executeAdminGeminiKeyPost(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(['/interprete', '/interprete.html'], (_req, res) => {
      const interpreteFile = path.join(distDir, 'interprete.html');
      if (fs.existsSync(interpreteFile)) {
        res.sendFile(interpreteFile);
      } else {
        res.status(404).send('Build dist/interprete.html introuvable.');
      }
    });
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
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  attachLiveWebSocketServer(httpServer);

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`MedObs server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
