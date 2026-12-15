export type LiveTransportStatus =
  | 'stopped'
  | 'connecting'
  | 'live_ws'
  | 'http_vad'
  | 'reconnecting'
  | 'offline';

export interface PreprocessedAudioResult {
  wavBlob: Blob;
  durationSec: number;
  preprocessed: boolean;
  appliedGainDb: number;
  peakDbfs: number;
}

const TARGET_SAMPLE_RATE = 16_000;
const PEAK_LIMIT_LINEAR = Math.pow(10, -1 / 20); // -1 dBFS (~0.89125)
const TARGET_SPEECH_RMS = Math.pow(10, -15 / 20); // ~ -15 LUFS / -15 dBFS for speech

function getAudioContextCtor(): typeof AudioContext | null {
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext || w.webkitAudioContext || null;
}

function getOfflineAudioContextCtor(): typeof OfflineAudioContext | null {
  const w = window as unknown as {
    OfflineAudioContext?: typeof OfflineAudioContext;
    webkitOfflineAudioContext?: typeof OfflineAudioContext;
  };
  return w.OfflineAudioContext || w.webkitOfflineAudioContext || null;
}

export function zeroFloat32Buffer(buf: Float32Array | null | undefined): void {
  if (!buf) return;
  try {
    buf.fill(0);
  } catch {
    // ignore
  }
}

export function encodeMonoFloat32ToWavBlob(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): Blob {
  const numSamples = samples.length;
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byteRate = sampleRate * channels * bytesPerSample
  view.setUint16(32, 2, true); // blockAlign
  view.setUint16(34, 16, true); // bitsPerSample
  writeString(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? Math.round(s * 32768) : Math.round(s * 32767), true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function encodeFloat32ChunkToPcm16Base64(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? Math.round(s * 32768) : Math.round(s * 32767), true);
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  bytes.fill(0);
  return btoa(binary);
}

export function resampleMonoLinear(
  input: Float32Array,
  fromRate: number,
  toRate = TARGET_SAMPLE_RATE
): Float32Array {
  if (!input.length || fromRate <= 0 || fromRate === toRate) {
    return new Float32Array(input);
  }
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i += 1) {
    const srcIdx = i * ratio;
    const i0 = Math.floor(srcIdx);
    const i1 = Math.min(input.length - 1, i0 + 1);
    const frac = srcIdx - i0;
    out[i] = input[i0] * (1 - frac) + input[i1] * frac;
  }
  return out;
}

/**
 * Light consonant-preserving noise gate + speech RMS normalization (-15 LUFS target)
 * + soft peak limiter (-1 dBFS) on mono 16 kHz samples.
 */
function applySpeechNormalizationAndSoftLimiter(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): {
  appliedGainDb: number;
  peakDbfs: number;
} {
  if (!samples.length) {
    return { appliedGainDb: 0, peakDbfs: -96 };
  }

  // 1) Estimate noise floor on 20 ms frames (10th percentile RMS)
  const frameLen = Math.max(160, Math.round(sampleRate * 0.02));
  const frameRms: number[] = [];
  for (let start = 0; start < samples.length; start += frameLen) {
    const end = Math.min(samples.length, start + frameLen);
    let sumSq = 0;
    for (let i = start; i < end; i += 1) {
      sumSq += samples[i] * samples[i];
    }
    frameRms.push(Math.sqrt(sumSq / Math.max(1, end - start)));
  }

  const sortedRms = [...frameRms].sort((a, b) => a - b);
  const noiseFloor = sortedRms[Math.floor(sortedRms.length * 0.12)] || 0.002;
  const gateThreshold = Math.max(0.004, noiseFloor * 2.1);

  // 2) Smooth envelope soft-gate (never hard cuts consonants; attenuates silence hiss gently to ~0.28)
  let gateEnv = 0.28;
  const attackCoeff = 0.35;
  const releaseCoeff = 0.08;
  let activeEnergySum = 0;
  let activeCount = 0;

  for (let f = 0; f < frameRms.length; f += 1) {
    const isVoice = frameRms[f] >= gateThreshold;
    const targetGate = isVoice ? 1.0 : 0.28;
    const coeff = targetGate > gateEnv ? attackCoeff : releaseCoeff;
    gateEnv += (targetGate - gateEnv) * coeff;

    const start = f * frameLen;
    const end = Math.min(samples.length, start + frameLen);
    for (let i = start; i < end; i += 1) {
      samples[i] *= gateEnv;
      if (isVoice) {
        activeEnergySum += samples[i] * samples[i];
        activeCount += 1;
      }
    }
  }

  // Fallback overall RMS if no distinct active frames detected
  let speechRms = activeCount > 0 ? Math.sqrt(activeEnergySum / activeCount) : 0;
  if (speechRms <= 0.0005) {
    let totalSq = 0;
    for (let i = 0; i < samples.length; i += 1) {
      totalSq += samples[i] * samples[i];
    }
    speechRms = Math.sqrt(totalSq / samples.length);
  }

  // 3) Compute bounded gain towards -15 dBFS (~ -15 LUFS) capped at +18 dB (8x)
  let gain = speechRms > 0.0005 ? TARGET_SPEECH_RMS / speechRms : 1;
  gain = Math.max(0.6, Math.min(8.0, gain));
  const appliedGainDb = 20 * Math.log10(gain);

  // 4) Apply gain + smooth tanh-style soft peak limiter strictly capped at -1 dBFS
  const kneeStart = PEAK_LIMIT_LINEAR * 0.85;
  const headroom = PEAK_LIMIT_LINEAR - kneeStart;
  let maxPeak = 0;

  for (let i = 0; i < samples.length; i += 1) {
    let v = samples[i] * gain;
    const absV = Math.abs(v);
    if (absV > kneeStart) {
      const sign = v < 0 ? -1 : 1;
      const excess = (absV - kneeStart) / Math.max(1e-6, headroom);
      const compressed = kneeStart + headroom * Math.tanh(excess);
      v = sign * Math.min(PEAK_LIMIT_LINEAR, compressed);
    }
    samples[i] = v;
    if (Math.abs(v) > maxPeak) maxPeak = Math.abs(v);
  }

  const peakDbfs = maxPeak > 1e-6 ? 20 * Math.log10(maxPeak) : -96;
  return { appliedGainDb, peakDbfs };
}

/**
 * Mode 1: Converts any recorded or imported audio Blob into a clean, normalized
 * mono 16 kHz / 16-bit WAV file ready for Gemini ASR & translation.
 */
export async function preprocessAudioBlobToStandardWav(
  inputBlob: Blob
): Promise<PreprocessedAudioResult> {
  const AudioCtx = getAudioContextCtor();
  const OfflineCtx = getOfflineAudioContextCtor();
  if (!AudioCtx || !OfflineCtx) {
    return {
      wavBlob: inputBlob,
      durationSec: 1,
      preprocessed: false,
      appliedGainDb: 0,
      peakDbfs: 0,
    };
  }

  let decodeCtx: AudioContext | null = null;
  try {
    const rawBuf = await inputBlob.arrayBuffer();
    decodeCtx = new AudioCtx();
    const decoded = await decodeCtx.decodeAudioData(rawBuf.slice(0));
    const durationSec = Math.max(0.5, decoded.duration);

    // Downmix channels into mono Float32 buffer at original sampleRate first
    const monoInput = new Float32Array(decoded.length);
    const numCh = Math.max(1, decoded.numberOfChannels);
    for (let ch = 0; ch < numCh; ch += 1) {
      const chData = decoded.getChannelData(ch);
      for (let i = 0; i < decoded.length; i += 1) {
        monoInput[i] += chData[i] / numCh;
      }
    }

    // Build OfflineAudioContext at 16 kHz mono for high-pass + gentle compression + resampling
    const targetFrames = Math.max(1, Math.ceil(decoded.duration * TARGET_SAMPLE_RATE));
    const offline = new OfflineCtx(1, targetFrames, TARGET_SAMPLE_RATE);

    const srcBuffer = offline.createBuffer(1, monoInput.length, decoded.sampleRate);
    srcBuffer.copyToChannel(monoInput, 0);
    zeroFloat32Buffer(monoInput);

    const srcNode = offline.createBufferSource();
    srcNode.buffer = srcBuffer;

    // High-pass filter at 90 Hz to remove low rumble, wind & handling noise
    const highpass = offline.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 90;
    highpass.Q.value = 0.707;

    // Gentle consonant clarity lift around 2.8 kHz (+2 dB)
    const presence = offline.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 2800;
    presence.Q.value = 0.9;
    presence.gain.value = 2.0;

    // Soft dynamic compression to lift low voice without crushing loud peaks
    const compressor = offline.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.18;

    srcNode.connect(highpass);
    highpass.connect(presence);
    presence.connect(compressor);
    compressor.connect(offline.destination);
    srcNode.start(0);

    const rendered = await offline.startRendering();
    const outSamples = new Float32Array(rendered.getChannelData(0));

    const { appliedGainDb, peakDbfs } = applySpeechNormalizationAndSoftLimiter(
      outSamples,
      TARGET_SAMPLE_RATE
    );
    const wavBlob = encodeMonoFloat32ToWavBlob(outSamples, TARGET_SAMPLE_RATE);
    zeroFloat32Buffer(outSamples);

    return {
      wavBlob,
      durationSec: Math.max(1, Math.round(durationSec)),
      preprocessed: true,
      appliedGainDb: Math.round(appliedGainDb * 10) / 10,
      peakDbfs: Math.round(peakDbfs * 10) / 10,
    };
  } catch (err) {
    console.warn('[AudioPipeline] Repli audio brut (décodage navigateur indisponible) :', err);
    return {
      wavBlob: inputBlob,
      durationSec: 1,
      preprocessed: false,
      appliedGainDb: 0,
      peakDbfs: 0,
    };
  } finally {
    if (decodeCtx) {
      try {
        await decodeCtx.close();
      } catch {
        // ignore
      }
    }
  }
}

export interface LiveStreamControllerOptions {
  sourceLang: 'auto' | 'mg' | 'fr' | 'en';
  targetLang: 'fr' | 'mg' | 'en';
  voiceOutput: boolean;
  motif?: string;
  getIdToken: () => Promise<string>;
  onStatusChange: (status: LiveTransportStatus, detail?: string) => void;
  onLevel: (level01: number, db: number, vadActive: boolean) => void;
  onInterimInput: (text: string) => void;
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onTurnComplete?: () => void;
  onHttpSegmentReady?: (wavBlob: Blob, durationSec: number) => Promise<void>;
  onError?: (msg: string) => void;
}

/**
 * Mode 2: Real-time capture (echoCancellation + noiseSuppression + autoGainControl),
 * Web Audio conditioning (highpass 90 Hz + DynamicsCompressor + bounded GainNode),
 * VAD with 250 ms pre-roll & 300 ms hangover, vumeter, WebSocket 16 kHz PCM streaming,
 * 24 kHz PCM playback, and seamless fallback to HTTP VAD utterance streaming.
 */
export class LiveAudioTranslationSession {
  private opts: LiveStreamControllerOptions;
  private stopped = false;
  private status: LiveTransportStatus = 'stopped';

  private stream: MediaStream | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private silentGainNode: GainNode | null = null;
  private nextOutputStartTime = 0;

  private ws: WebSocket | null = null;
  private wsReady = false;
  private wsReconnectAttempts = 0;
  private wsFailedPermanently = false;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  // VAD state (100 ms frames @ 16 kHz = 1600 samples)
  private pcmAccumulator: number[] = [];
  private preRollRing: Float32Array[] = [];
  private readonly preRollMaxFrames = 4; // ~400 ms pre-roll
  private vadHangoverFrames = 0;
  private readonly vadHangoverMaxFrames = 3; // ~300 ms post-speech margin
  private noiseFloorRms = 0.004;
  private isSpeaking = false;

  // HTTP VAD utterance accumulator (used seamlessly when wsFailedPermanently)
  private httpSpeechChunks: Float32Array[] = [];
  private httpSilenceFrames = 0;
  private httpQueue: Promise<void> = Promise.resolve();

  private lastLevelEmitMs = 0;
  private onOfflineHandler: (() => void) | null = null;
  private onOnlineHandler: (() => void) | null = null;

  constructor(opts: LiveStreamControllerOptions) {
    this.opts = opts;
  }

  private setStatus(next: LiveTransportStatus, detail?: string): void {
    this.status = next;
    this.opts.onStatusChange(next, detail);
  }

  public setVoiceOutput(enabled: boolean): void {
    this.opts.voiceOutput = enabled;
    if (this.ws && this.wsReady && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify({ type: 'setVoiceOutput', voiceOutput: enabled }));
      } catch {
        // ignore
      }
    }
  }

  public async start(): Promise<void> {
    if (this.stopped) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Capture microphone indisponible sur ce navigateur.');
    }

    this.setStatus('connecting', 'Initialisation microphone & connexion...');

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });

    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) {
      throw new Error('Web Audio API indisponible sur ce navigateur.');
    }

    this.inputCtx = new AudioCtx();
    if (this.inputCtx.state === 'suspended') {
      await this.inputCtx.resume();
    }

    const source = this.inputCtx.createMediaStreamSource(this.stream);
    const highpass = this.inputCtx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 90;
    highpass.Q.value = 0.707;

    const compressor = this.inputCtx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.18;

    const gainNode = this.inputCtx.createGain();
    gainNode.gain.value = 1.15;

    this.processorNode = this.inputCtx.createScriptProcessor(2048, 1, 1);
    this.silentGainNode = this.inputCtx.createGain();
    this.silentGainNode.gain.value = 0;

    source.connect(highpass);
    highpass.connect(compressor);
    compressor.connect(gainNode);
    gainNode.connect(this.processorNode);
    this.processorNode.connect(this.silentGainNode);
    this.silentGainNode.connect(this.inputCtx.destination);

    const nativeRate = this.inputCtx.sampleRate || 48000;
    this.processorNode.onaudioprocess = (ev: AudioProcessingEvent) => {
      if (this.stopped) return;
      const rawMono = ev.inputBuffer.getChannelData(0);
      const resampled = resampleMonoLinear(rawMono, nativeRate, TARGET_SAMPLE_RATE);
      for (let i = 0; i < resampled.length; i += 1) {
        this.pcmAccumulator.push(resampled[i]);
      }
      zeroFloat32Buffer(resampled);

      // Process strictly in 100 ms frames (1600 samples @ 16 kHz)
      while (this.pcmAccumulator.length >= 1600) {
        const frame = new Float32Array(this.pcmAccumulator.splice(0, 1600));
        this.handle100msFrame(frame);
      }
    };

    this.onOfflineHandler = () => {
      if (this.stopped) return;
      this.wsReady = false;
      this.setStatus('offline', 'Connexion réseau perdue — en attente du retour réseau');
    };
    this.onOnlineHandler = () => {
      if (this.stopped) return;
      if (this.wsFailedPermanently) {
        this.setStatus('http_vad', 'Temps réel continu (VAD HTTPS) rétabli');
      } else {
        this.setStatus('reconnecting', 'Reconnexion au serveur vocal...');
        void this.connectWebSocket();
      }
    };
    window.addEventListener('offline', this.onOfflineHandler);
    window.addEventListener('online', this.onOnlineHandler);

    if (!navigator.onLine) {
      this.setStatus('offline', 'Connexion réseau absente');
      return;
    }

    await this.connectWebSocket();
  }

  private handle100msFrame(frame: Float32Array): void {
    let sumSq = 0;
    for (let i = 0; i < frame.length; i += 1) {
      sumSq += frame[i] * frame[i];
    }
    const rms = Math.sqrt(sumSq / frame.length);
    const db = rms > 1e-6 ? Math.max(-60, Math.min(0, 20 * Math.log10(rms))) : -60;
    const level01 = Math.max(0, Math.min(1, (db + 55) / 50));

    // Adaptive noise floor update when below threshold
    if (!this.isSpeaking) {
      this.noiseFloorRms = this.noiseFloorRms * 0.92 + Math.min(rms, 0.015) * 0.08;
    }
    const speechThreshold = Math.max(0.0045, this.noiseFloorRms * 1.85);
    const hasSpeechNow = rms >= speechThreshold;

    let transmitNow = false;
    if (hasSpeechNow) {
      if (!this.isSpeaking) {
        // Entering speech: flush pre-roll frames first so word beginnings aren't cut!
        this.isSpeaking = true;
        for (const preFrame of this.preRollRing) {
          this.dispatchVadFrame(preFrame, true);
        }
        this.preRollRing = [];
      }
      this.vadHangoverFrames = this.vadHangoverMaxFrames;
      transmitNow = true;
    } else if (this.isSpeaking) {
      if (this.vadHangoverFrames > 0) {
        this.vadHangoverFrames -= 1;
        transmitNow = true;
      } else {
        this.isSpeaking = false;
      }
    }

    const nowMs = performance.now();
    if (nowMs - this.lastLevelEmitMs >= 75) {
      this.lastLevelEmitMs = nowMs;
      this.opts.onLevel(level01, Math.round(db), this.isSpeaking || transmitNow);
    }

    // In WebSocket Live mode, stream continuous 100 ms PCM frames (including attenuated silence tail)
    // so Gemini Live's server-side VAD detects end-of-utterance immediately!
    if (this.ws && this.wsReady && this.ws.readyState === WebSocket.OPEN) {
      if (transmitNow) {
        this.sendWsPcmFrame(frame);
        zeroFloat32Buffer(frame);
      } else {
        const quiet = new Float32Array(frame.length);
        for (let i = 0; i < frame.length; i += 1) {
          quiet[i] = frame[i] * 0.15;
        }
        this.sendWsPcmFrame(quiet);
        zeroFloat32Buffer(quiet);
        zeroFloat32Buffer(frame);
      }
      return;
    }

    if (transmitNow) {
      this.dispatchVadFrame(frame, false);
      this.httpSilenceFrames = 0;
    } else {
      // Keep sliding pre-roll buffer (last ~400 ms)
      this.preRollRing.push(frame);
      if (this.preRollRing.length > this.preRollMaxFrames) {
        const dropped = this.preRollRing.shift();
        zeroFloat32Buffer(dropped);
      }
      if (this.wsFailedPermanently && this.httpSpeechChunks.length > 0) {
        this.httpSilenceFrames += 1;
        // Flush utterance to fast HTTP ASR after 400 ms of silence
        if (this.httpSilenceFrames >= 4) {
          this.flushHttpUtterance();
        }
      }
    }
  }

  private sendWsPcmFrame(frame: Float32Array): void {
    if (!this.ws || !this.wsReady || this.ws.readyState !== WebSocket.OPEN) return;
    const b64 = encodeFloat32ChunkToPcm16Base64(frame);
    try {
      this.ws.send(JSON.stringify({ type: 'audio', data: b64 }));
    } catch {
      // ignore transient send error
    }
  }

  private dispatchVadFrame(frame: Float32Array, fromPreRoll: boolean): void {
    // WebSocket Live streaming path
    if (this.ws && this.wsReady && this.ws.readyState === WebSocket.OPEN) {
      this.sendWsPcmFrame(frame);
      if (fromPreRoll) zeroFloat32Buffer(frame);
      return;
    }

    // Continuous HTTP VAD utterance streaming fallback path (Vercel / WS unavailable)
    if (this.wsFailedPermanently) {
      this.httpSpeechChunks.push(new Float32Array(frame));
      if (fromPreRoll) zeroFloat32Buffer(frame);
      const totalSamples = this.httpSpeechChunks.reduce((acc, c) => acc + c.length, 0);
      // Max ~3.5 seconds per streaming utterance for responsive near-real-time output
      if (totalSamples >= TARGET_SAMPLE_RATE * 3.5) {
        this.flushHttpUtterance();
      }
    }
  }

  private flushHttpUtterance(): void {
    if (!this.httpSpeechChunks.length || !this.opts.onHttpSegmentReady) {
      this.httpSpeechChunks = [];
      return;
    }
    const chunks = this.httpSpeechChunks;
    this.httpSpeechChunks = [];
    this.httpSilenceFrames = 0;

    if (!navigator.onLine) {
      chunks.forEach(zeroFloat32Buffer);
      return;
    }

    const totalSamples = chunks.reduce((acc, c) => acc + c.length, 0);
    if (totalSamples < TARGET_SAMPLE_RATE * 0.35) {
      chunks.forEach(zeroFloat32Buffer);
      return;
    }

    const merged = new Float32Array(totalSamples);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
      zeroFloat32Buffer(c);
    }

    applySpeechNormalizationAndSoftLimiter(merged, TARGET_SAMPLE_RATE);
    const wavBlob = encodeMonoFloat32ToWavBlob(merged, TARGET_SAMPLE_RATE);
    zeroFloat32Buffer(merged);
    const durationSec = Math.max(1, Math.round(totalSamples / TARGET_SAMPLE_RATE));

    this.opts.onInterimInput('Parole capturée — traduction en cours...');

    const cb = this.opts.onHttpSegmentReady;
    this.httpQueue = this.httpQueue.then(async () => {
      if (this.stopped) return;
      try {
        await cb(wavBlob, durationSec);
      } catch (err) {
        console.warn('[AudioPipeline HTTP VAD] Segment error:', err);
      }
    });
  }

  private async connectWebSocket(): Promise<void> {
    if (this.stopped) return;
    const idToken = await this.opts.getIdToken();
    if (!idToken) {
      // No server AI token: switch cleanly to local / fallback or notify
      this.wsFailedPermanently = true;
      this.setStatus(
        'http_vad',
        "Jeton IA manquant : mode continu HTTPS / local (vérifiez l'activation IA)"
      );
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/api/gemini/live`;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;
      this.wsReady = false;

      let opened = false;
      let readyTimeout: ReturnType<typeof setTimeout> | null = null;
      const clearTimeouts = () => {
        clearTimeout(connectTimeout);
        if (readyTimeout) {
          clearTimeout(readyTimeout);
          readyTimeout = null;
        }
      };

      const connectTimeout = setTimeout(() => {
        if (!opened && !this.stopped) {
          try {
            ws.close();
          } catch {
            // ignore
          }
          this.switchToHttpVadFallback('Délai WebSocket dépassé — bascule automatique en continu HTTPS.');
        }
      }, 4000);

      ws.onopen = () => {
        opened = true;
        clearTimeout(connectTimeout);
        if (this.stopped) {
          ws.close();
          return;
        }
        readyTimeout = setTimeout(() => {
          if (!this.wsReady && !this.stopped && !this.wsFailedPermanently) {
            this.switchToHttpVadFallback('Initialisation Live lente — bascule automatique en continu HTTPS rapide.');
          }
        }, 4500);
        ws.send(
          JSON.stringify({
            type: 'init',
            idToken,
            mode: 'translate',
            sourceLang: this.opts.sourceLang,
            targetLang: this.opts.targetLang,
            voiceOutput: this.opts.voiceOutput,
            motif: this.opts.motif || '',
          })
        );
        if (this.pingTimer) clearInterval(this.pingTimer);
        this.pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 20_000);
      };

      ws.onmessage = (ev: MessageEvent) => {
        if (this.stopped) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data || '{}')) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = String(msg.type || '');
        if (type === 'ready') {
          clearTimeouts();
          this.wsReady = true;
          this.wsReconnectAttempts = 0;
          for (const preFrame of this.preRollRing) {
            this.sendWsPcmFrame(preFrame);
            zeroFloat32Buffer(preFrame);
          }
          this.preRollRing = [];
          this.setStatus('live_ws', 'En direct (streaming temps réel)');
        } else if (type === 'interimInput' && typeof msg.text === 'string') {
          this.opts.onInterimInput(msg.text);
        } else if (type === 'inputTranscript' && typeof msg.text === 'string') {
          this.opts.onInputTranscript(msg.text);
        } else if (type === 'outputTranscript' && typeof msg.text === 'string') {
          this.opts.onOutputTranscript(msg.text);
        } else if (type === 'turnComplete') {
          this.opts.onTurnComplete?.();
        } else if (type === 'audio' && typeof msg.data === 'string') {
          if (this.opts.voiceOutput) {
            void this.playPcm24kBase64(msg.data);
          }
        } else if (type === 'interrupted') {
          this.resetPlaybackQueue();
        } else if (type === 'error' || type === 'closed') {
          clearTimeouts();
          const text = typeof msg.message === 'string' ? msg.message : 'Session interrompue';
          if (msg.fallbackSuggested) {
            this.switchToHttpVadFallback(text);
          } else {
            this.opts.onError?.(text);
          }
        }
      };

      ws.onerror = () => {
        clearTimeouts();
      };

      ws.onclose = () => {
        clearTimeouts();
        this.wsReady = false;
        if (this.pingTimer) {
          clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (this.stopped || this.wsFailedPermanently) return;

        if (!opened) {
          // Endpoint WebSocket indisponible (ex: déploiement Vercel Serverless)
          this.switchToHttpVadFallback('Streaming WebSocket indisponible sur cet hébergeur — mode continu VAD actif.');
          return;
        }

        if (!navigator.onLine) {
          this.setStatus('offline', 'Connexion perdue — en attente du réseau');
          return;
        }

        if (this.wsReconnectAttempts < 2) {
          this.wsReconnectAttempts += 1;
          this.setStatus('reconnecting', `Reconnexion (${this.wsReconnectAttempts}/2)...`);
          this.reconnectTimer = setTimeout(() => {
            void this.connectWebSocket();
          }, 900 * this.wsReconnectAttempts);
        } else {
          this.switchToHttpVadFallback('Bascule automatique en mode continu VAD (réseau instable).');
        }
      };
    } catch {
      this.switchToHttpVadFallback('Mode continu VAD actif.');
    }
  }

  private switchToHttpVadFallback(reason: string): void {
    if (this.stopped) return;
    this.wsFailedPermanently = true;
    this.wsReady = false;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.setStatus('http_vad', reason);
  }

  private resetPlaybackQueue(): void {
    if (this.outputCtx) {
      this.nextOutputStartTime = this.outputCtx.currentTime;
    }
  }

  private async playPcm24kBase64(base64Data: string): Promise<void> {
    if (this.stopped || !this.opts.voiceOutput) return;
    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return;

    if (!this.outputCtx) {
      this.outputCtx = new AudioCtx({ sampleRate: 24_000 });
      this.nextOutputStartTime = this.outputCtx.currentTime;
    }
    if (this.outputCtx.state === 'suspended') {
      await this.outputCtx.resume();
    }

    const binary = atob(base64Data);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const sampleCount = Math.floor(bytes.length / 2);
    if (!sampleCount) return;

    const pcmView = new DataView(bytes.buffer);
    const floatSamples = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i += 1) {
      floatSamples[i] = pcmView.getInt16(i * 2, true) / 32768;
    }
    bytes.fill(0);

    const audioBuffer = this.outputCtx.createBuffer(1, sampleCount, 24_000);
    audioBuffer.copyToChannel(floatSamples, 0);
    zeroFloat32Buffer(floatSamples);

    const src = this.outputCtx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(this.outputCtx.destination);

    const startAt = Math.max(this.outputCtx.currentTime + 0.02, this.nextOutputStartTime);
    src.start(startAt);
    this.nextOutputStartTime = startAt + audioBuffer.duration;
  }

  public stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.wsReady = false;

    if (this.onOfflineHandler) {
      window.removeEventListener('offline', this.onOfflineHandler);
      this.onOfflineHandler = null;
    }
    if (this.onOnlineHandler) {
      window.removeEventListener('online', this.onOnlineHandler);
      this.onOnlineHandler = null;
    }

    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'stop' }));
        }
        this.ws.close(1000, 'stopped');
      } catch {
        // ignore
      }
      this.ws = null;
    }
    if (this.processorNode) {
      try {
        this.processorNode.onaudioprocess = null;
        this.processorNode.disconnect();
      } catch {
        // ignore
      }
      this.processorNode = null;
    }
    if (this.silentGainNode) {
      try {
        this.silentGainNode.disconnect();
      } catch {
        // ignore
      }
      this.silentGainNode = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      this.stream = null;
    }
    if (this.inputCtx) {
      try {
        void this.inputCtx.close();
      } catch {
        // ignore
      }
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      try {
        void this.outputCtx.close();
      } catch {
        // ignore
      }
      this.outputCtx = null;
    }

    // Clear sensitive audio buffers from memory
    this.pcmAccumulator.length = 0;
    this.preRollRing.forEach(zeroFloat32Buffer);
    this.preRollRing = [];
    this.httpSpeechChunks.forEach(zeroFloat32Buffer);
    this.httpSpeechChunks = [];

    this.setStatus('stopped', 'Micro coupé');
  }
}

export async function speakTranslatedTextWithFallback(params: {
  text: string;
  targetLanguage: 'fr' | 'mg' | 'en';
  getIdToken: () => Promise<string>;
}): Promise<void> {
  const clean = params.text.trim();
  if (!clean) return;

  try {
    const idToken = await params.getIdToken();
    if (idToken) {
      const resp = await fetch('/api/gemini/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          text: clean.slice(0, 600),
          targetLanguage: params.targetLanguage,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
        if (data.audioBase64) {
          const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
          await audio.play();
          return;
        }
      }
    }
  } catch {
    // Graceful fallback to browser speechSynthesis
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang =
        params.targetLanguage === 'en'
          ? 'en-US'
          : params.targetLanguage === 'mg'
          ? 'fr-FR'
          : 'fr-FR';
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis failures
    }
  }
}
