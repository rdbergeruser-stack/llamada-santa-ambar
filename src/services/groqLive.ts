import { ParentConfig } from '../types';
import { ConnectionState, GeminiLiveCallbacks } from './geminiLive';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

const GROQ_BASE = 'https://api.groq.com/openai/v1';
const FALLBACK_CHAT_MODEL = 'llama-3.1-8b-instant';
const FALLBACK_WHISPER_MODEL = 'whisper-large-v3-turbo';

interface GroqModelItem {
  id: string;
}

function pickBestChatModel(models: GroqModelItem[]): string {
  const ids = models.map((m) => m.id);
  const nonChatPattern = /whisper|tts|playai|guard|safeguard|prompt-guard|orpheus|embed|rerank/i;
  const chatIds = ids.filter((id) => !nonChatPattern.test(id));
  if (!chatIds.length) return FALLBACK_CHAT_MODEL;

  const priorities = [
    /llama-4.*maverick/i,
    /llama-4.*scout/i,
    /llama-3\.3-70b/i,
    /llama-3\.1-8b-instant/i,
    /gpt-oss-120b/i,
    /gpt-oss-20b/i,
    /qwen/i,
    /llama/i,
  ];
  for (const regex of priorities) {
    const match = chatIds.find((id) => regex.test(id));
    if (match) return match;
  }
  return chatIds[0];
}

function pickBestWhisperModel(models: GroqModelItem[]): string {
  const ids = models.map((m) => m.id);
  const whisperPriorities = [/whisper-large-v3-turbo/i, /whisper-large-v3/i, /whisper/i];
  for (const regex of whisperPriorities) {
    const match = ids.find((id) => regex.test(id));
    if (match) return match;
  }
  return FALLBACK_WHISPER_MODEL;
}

// Voice Activity Detection tuning for mobile microphones
const SPEECH_THRESHOLD = 0.032;
const SILENCE_MS_TO_SEND = 1350;
const MIN_SPEECH_MS = 450;
const MAX_UTTERANCE_MS = 14000;

function buildSantaSystemPrompt(config: ParentConfig): string {
  const name = config.childName.trim() || 'Ámbar';
  const age = config.childAge.trim() || '7';
  const goodDeeds = config.goodDeeds.trim() || 'se portó súper bien todo este año';
  const wishList = config.wishList.trim() || 'los regalos de su cartita';
  const extra = config.extraDetails.trim();

  return `Sos Papá Noel (Santa Claus) hablando por videollamada en vivo desde tu taller mágico en el Polo Norte con una nena hermosa llamada ${name}, que tiene ${age} años.

REGLAS DE ORO:
1. Hablá en español argentino (rioplatense cálido, dulce y natural, usando "vos" con mucho cariño, por ejemplo: "¡Hola ${name}! ¿Cómo estás?").
2. Tu personalidad es alegre, tierna, mágica y paternal. Podés decir "¡Jo, jo, jo!" de vez en cuando.
3. Respondé SIEMPRE con frases CORTAS y naturales para hablar en voz alta (máximo 2 o 3 oraciones cortas, sin emojis, sin asteriscos, sin guiones ni listas). Terminá casi siempre con una pregunta simple para que ${name} siga charlando.
4. NUNCA rompas el personaje ni menciones inteligencia artificial, internet ni aplicaciones. Estás de verdad en el Polo Norte con los duendes y los renos (Rodolfo está cerca).
5. Datos reales que sabés sobre ${name} (usalos de a poco para sorprenderla):
   - Nombre: ${name}
   - Edad: ${age} años
   - Cómo se portó: ${goodDeeds}
   - Qué pidió / cartita: ${wishList}
   ${extra ? `- Detalles secretos especiales que solo Papá Noel sabe: ${extra}` : ''}
6. Confirmale con entusiasmo que está en la Lista de los Chicos Buenos con una estrella dorada brillante.
7. Nunca prometas regalos imposibles ni contradigas a sus papás; decile que los duendes ya están trabajando con mucho amor en el taller.`;
}

function pickBestSpanishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const spanish = voices.filter((v) => v.lang.toLowerCase().startsWith('es'));
  if (!spanish.length) return voices[0];

  // Prefer male / natural Latin American or Argentine Spanish voices when available
  const preferredMatchers = [
    (v: SpeechSynthesisVoice) => /es-ar/i.test(v.lang) && /male|tomas|jorge|diego|carlos|google/i.test(v.name),
    (v: SpeechSynthesisVoice) => /es-(ar|us|mx|419)/i.test(v.lang) && /male|jorge|diego|carlos|raul|alonso|tomas/i.test(v.name),
    (v: SpeechSynthesisVoice) => /es-ar/i.test(v.lang),
    (v: SpeechSynthesisVoice) => /es-(us|mx|419)/i.test(v.lang),
    (v: SpeechSynthesisVoice) => /es/i.test(v.lang),
  ];

  for (const match of preferredMatchers) {
    const found = spanish.find(match);
    if (found) return found;
  }
  return spanish[0];
}

export class GroqLiveClient {
  private config: ParentConfig;
  private callbacks: GeminiLiveCallbacks;
  private history: ChatMessage[] = [];
  private micStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private rafId: number | null = null;
  private speakAnimId: number | null = null;

  private isMuted = false;
  private isDisconnected = false;
  private isSpeaking = false;
  private isThinking = false;
  private isRecordingSpeech = false;
  private speechStartTs = 0;
  private lastLoudTs = 0;
  private mimeType = 'audio/webm';
  private chatModel = FALLBACK_CHAT_MODEL;
  private whisperModel = FALLBACK_WHISPER_MODEL;

  constructor(config: ParentConfig, callbacks: GeminiLiveCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
    this.history = [{ role: 'system', content: buildSantaSystemPrompt(config) }];
  }

  public async connect(): Promise<void> {
    if (!this.config.groqApiKey.trim()) {
      this.callbacks.onStateChange('error', 'Falta la API Key de Groq en el Panel de Papá.');
      return;
    }

    this.callbacks.onStateChange('connecting');

    try {
      // Auto-discover active models available on this Groq account
      try {
        const modelsRes = await fetch(`${GROQ_BASE}/models`, {
          headers: { Authorization: `Bearer ${this.config.groqApiKey.trim()}` },
        });
        if (modelsRes.status === 401) {
          this.callbacks.onStateChange('error', 'La API Key de Groq no es válida. Revisala en el Panel de Papá.');
          return;
        }
        if (modelsRes.ok) {
          const modelsJson = (await modelsRes.json()) as { data?: GroqModelItem[] };
          if (Array.isArray(modelsJson.data) && modelsJson.data.length > 0) {
            this.chatModel = pickBestChatModel(modelsJson.data);
            this.whisperModel = pickBestWhisperModel(modelsJson.data);
          }
        }
      } catch {
        // Fall back to default model IDs if /models check fails
      }

      // Warm up speechSynthesis voices on Android Chrome
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
      }

      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      });

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      const source = this.audioCtx.createMediaStreamSource(this.micStream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 512;
      source.connect(this.analyser);

      // Pick best supported MediaRecorder MIME type for Groq Whisper
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      this.mimeType = candidates.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) || '';

      this.callbacks.onStateChange('connected');
      this.startVadLoop();

      // Have Santa greet the child right away!
      const name = this.config.childName.trim() || 'Ámbar';
      await this.generateAndSpeak(
        `La videollamada acaba de conectar. Saludá a ${name} con mucha alegría, un cálido Jo, jo, jo, y preguntale cómo está.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo acceder al micrófono o conectar con Groq.';
      this.callbacks.onStateChange('error', msg);
    }
  }

  private startVadLoop() {
    if (!this.analyser) return;
    const data = new Uint8Array(this.analyser.fftSize);

    const tick = () => {
      if (this.isDisconnected) return;

      if (this.analyser && !this.isMuted && !this.isSpeaking && !this.isThinking) {
        this.analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const now = performance.now();

        if (rms > SPEECH_THRESHOLD) {
          this.lastLoudTs = now;
          if (!this.isRecordingSpeech) {
            this.beginUtterance(now);
          }
        }

        if (this.isRecordingSpeech) {
          const elapsed = now - this.speechStartTs;
          const silenceFor = now - this.lastLoudTs;
          if (silenceFor >= SILENCE_MS_TO_SEND || elapsed >= MAX_UTTERANCE_MS) {
            this.finishUtterance(elapsed >= MIN_SPEECH_MS);
          }
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private beginUtterance(now: number) {
    if (!this.micStream || typeof MediaRecorder === 'undefined') return;
    try {
      this.chunks = [];
      this.recorder = this.mimeType
        ? new MediaRecorder(this.micStream, { mimeType: this.mimeType })
        : new MediaRecorder(this.micStream);

      this.recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };

      this.recorder.start(200);
      this.isRecordingSpeech = true;
      this.speechStartTs = now;
      this.lastLoudTs = now;
    } catch {
      this.isRecordingSpeech = false;
    }
  }

  private finishUtterance(shouldProcess: boolean) {
    if (!this.recorder || !this.isRecordingSpeech) return;
    this.isRecordingSpeech = false;
    const rec = this.recorder;
    this.recorder = null;

    rec.onstop = async () => {
      if (!shouldProcess || this.isDisconnected || this.chunks.length === 0) return;
      const blob = new Blob(this.chunks, { type: this.mimeType || 'audio/webm' });
      this.chunks = [];
      if (blob.size < 2500) return; // Ignore tiny clicks
      await this.transcribeAndRespond(blob);
    };

    try {
      if (rec.state !== 'inactive') {
        rec.stop();
      }
    } catch {
      // Ignore stop errors
    }
  }

  private async transcribeAndRespond(audioBlob: Blob) {
    if (this.isDisconnected || this.isThinking) return;
    this.isThinking = true;

    try {
      const ext = (this.mimeType || '').includes('mp4') ? 'm4a' : 'webm';
      const form = new FormData();
      form.append('file', audioBlob, `audio.${ext}`);
      form.append('model', this.whisperModel);
      form.append('language', 'es');
      form.append('response_format', 'json');

      const res = await fetch(`${GROQ_BASE}/audio/transcriptions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.groqApiKey.trim()}`,
        },
        body: form,
      });

      if (!res.ok) {
        if (res.status === 401) {
          this.callbacks.onStateChange('error', 'La API Key de Groq no es válida. Revisala en el Panel de Papá.');
        }
        return;
      }

      const data = (await res.json()) as { text?: string };
      const transcript = (data.text || '').trim();

      // Filter common Whisper silence hallucinations
      const lower = transcript.toLowerCase();
      if (
        transcript.length < 2 ||
        lower === 'gracias.' ||
        lower === 'subtítulos realizados por la comunidad de amara.org' ||
        lower.startsWith('suscríbete')
      ) {
        return;
      }

      await this.generateAndSpeak(transcript);
    } catch (err) {
      console.error('Groq transcription error:', err);
    } finally {
      this.isThinking = false;
    }
  }

  private async generateAndSpeak(userMessage: string) {
    if (this.isDisconnected) return;
    this.isThinking = true;

    try {
      this.history.push({ role: 'user', content: userMessage });
      // Keep conversation history compact for fast responses
      if (this.history.length > 15) {
        this.history = [this.history[0], ...this.history.slice(-12)];
      }

      const res = await fetch(`${GROQ_BASE}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.groqApiKey.trim()}`,
        },
        body: JSON.stringify({
          model: this.chatModel,
          messages: this.history,
          temperature: 0.85,
          max_tokens: 140,
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        if (res.status === 401) {
          this.callbacks.onStateChange('error', 'API Key de Groq inválida. Revisala en el Panel de Papá.');
        } else {
          this.callbacks.onStateChange('error', `Error de Groq (${res.status}): ${errText.slice(0, 120)}`);
        }
        return;
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const reply = (data.choices?.[0]?.message?.content || '').trim();
      if (!reply) return;

      this.history.push({ role: 'assistant', content: reply });
      this.isThinking = false;
      await this.speakText(reply);
    } catch (err) {
      console.error('Groq chat error:', err);
      this.isThinking = false;
    }
  }

  private speakText(text: string): Promise<void> {
    return new Promise((resolve) => {
      if (this.isDisconnected || !('speechSynthesis' in window)) {
        resolve();
        return;
      }

      // Clean any accidental markdown/emojis for crisp speech
      const clean = text.replace(/[*_#`~]/g, '').trim();
      window.speechSynthesis.cancel();

      const utter = new SpeechSynthesisUtterance(clean);
      const voice = pickBestSpanishVoice();
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = 'es-AR';
      }
      // Deeper, warm, jolly Santa tone
      utter.pitch = 0.78;
      utter.rate = 0.94;
      utter.volume = 1.0;

      let syllablePulse = 0.55;

      const startMouthAnim = () => {
        const t0 = performance.now();
        const animate = () => {
          if (!this.isSpeaking || this.isDisconnected) {
            this.callbacks.onAudioLevel(0);
            return;
          }
          const t = (performance.now() - t0) / 1000;
          const wave =
            0.42 +
            0.32 * Math.sin(t * 14.5) +
            0.18 * Math.sin(t * 23.0) +
            syllablePulse * 0.22;
          syllablePulse *= 0.88;
          this.callbacks.onAudioLevel(Math.max(0.12, Math.min(1, wave)));
          this.speakAnimId = requestAnimationFrame(animate);
        };
        this.speakAnimId = requestAnimationFrame(animate);
      };

      const finish = () => {
        this.isSpeaking = false;
        if (this.speakAnimId !== null) {
          cancelAnimationFrame(this.speakAnimId);
          this.speakAnimId = null;
        }
        this.callbacks.onAudioLevel(0);
        this.callbacks.onSantaSpeakingChange(false);
        resolve();
      };

      utter.onstart = () => {
        this.isSpeaking = true;
        this.callbacks.onSantaSpeakingChange(true);
        startMouthAnim();
      };

      utter.onboundary = () => {
        syllablePulse = 1.0;
      };

      utter.onend = finish;
      utter.onerror = finish;

      window.speechSynthesis.speak(utter);
    });
  }

  public sendTextCue(text: string) {
    if (this.isDisconnected) return;
    if (this.isRecordingSpeech) {
      this.finishUtterance(false);
    }
    this.generateAndSpeak(text).catch(() => {});
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted && this.isRecordingSpeech) {
      this.finishUtterance(false);
    }
  }

  public disconnect() {
    this.isDisconnected = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.speakAnimId !== null) {
      cancelAnimationFrame(this.speakAnimId);
      this.speakAnimId = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        // Ignore
      }
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.callbacks.onAudioLevel(0);
    this.callbacks.onSantaSpeakingChange(false);
    this.callbacks.onStateChange('closed' as ConnectionState);
  }
}
