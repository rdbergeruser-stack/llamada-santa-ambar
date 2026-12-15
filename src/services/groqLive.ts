import { ParentConfig } from '../types';
import { ConnectionState, GeminiLiveCallbacks } from './geminiLive';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface GroqModelItem {
  id: string;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface GroqLiveCallbacks extends GeminiLiveCallbacks {
  onStatusText?: (text: string) => void;
}

const GROQ_BASE = 'https://api.groq.com/openai/v1';
const FALLBACK_CHAT_MODEL = 'llama-3.1-8b-instant';
// Verified premade warm mature male voices on ElevenLabs (Bill = old/wise Santa)
const FALLBACK_ELEVENLABS_VOICES = [
  'pqHfZKP75CvOlQylNhV4', // Bill (wise, old, warm)
  'nPczCjzI2devNBz1zQrb', // Brian (deep, resonant, comforting)
  'JBFqnCBsd6RMkjVDRZzb', // George (warm storyteller)
];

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

export function getSpanishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  return voices.filter((v) => v.lang.toLowerCase().startsWith('es'));
}

export function pickBestSpanishVoice(preferredName?: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const all = window.speechSynthesis.getVoices();
  if (!all.length) return null;

  if (preferredName) {
    const exact = all.find((v) => v.name === preferredName);
    if (exact) return exact;
  }

  const spanish = all.filter((v) => v.lang.toLowerCase().startsWith('es'));
  if (!spanish.length) return all[0];

  // Prefer natural / network voices (Google Network or Microsoft Natural) over local robotic ones
  const preferredMatchers = [
    (v: SpeechSynthesisVoice) => /natural|online|network/i.test(v.name) && /es-(ar|us|mx|419)/i.test(v.lang),
    (v: SpeechSynthesisVoice) => /es-ar/i.test(v.lang),
    (v: SpeechSynthesisVoice) => /google/i.test(v.name) && /es-(us|mx|es)/i.test(v.lang),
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
  private callbacks: GroqLiveCallbacks;
  private history: ChatMessage[] = [];
  private recognition: SpeechRecognitionLike | null = null;
  private audioCtx: AudioContext | null = null;
  private currentSource: AudioBufferSourceNode | null = null;
  private speakAnimId: number | null = null;
  private restartTimer: number | null = null;

  private isMuted = false;
  private isDisconnected = false;
  private isSpeaking = false;
  private isThinking = false;
  private isListening = false;
  private chatModel = FALLBACK_CHAT_MODEL;

  constructor(config: ParentConfig, callbacks: GroqLiveCallbacks) {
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
    this.callbacks.onStatusText?.('Conectando con el Polo Norte...');

    try {
      // Auto-discover active chat model on this Groq account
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
        }
      }

      // Warm up browser voices
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
      }

      // Request mic permission explicitly once so Android Chrome unlocks SpeechRecognition smoothly
      try {
        const tmpStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        tmpStream.getTracks().forEach((t) => t.stop());
      } catch {
        this.callbacks.onStateChange(
          'error',
          'Necesitamos permiso de micrófono para que Papá Noel pueda escuchar.'
        );
        return;
      }

      this.setupSpeechRecognition();
      this.callbacks.onStateChange('connected');

      // Santa greets the child right away!
      const name = this.config.childName.trim() || 'Ámbar';
      await this.generateAndSpeak(
        `La videollamada acaba de conectar. Saludá a ${name} con mucha alegría, un cálido Jo, jo, jo, y preguntale cómo está.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo conectar con Groq. Revisá tu conexión.';
      this.callbacks.onStateChange('error', msg);
    }
  }

  private setupSpeechRecognition() {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      this.callbacks.onStatusText?.('Tu navegador no soporta reconocimiento de voz');
      return;
    }

    const rec = new RecCtor();
    rec.lang = 'es-AR';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      this.isListening = true;
      if (!this.isSpeaking && !this.isThinking) {
        this.callbacks.onStatusText?.(`Escuchando a ${this.config.childName || 'Ámbar'}...`);
      }
    };

    rec.onresult = (event) => {
      if (this.isSpeaking || this.isThinking || this.isMuted) return;
      const lastIdx = event.results.length - 1;
      const result = event.results[lastIdx];
      if (!result || !result[0]) return;

      const text = result[0].transcript.trim();
      if (!text) return;

      if (result.isFinal) {
        this.stopListening();
        this.callbacks.onStatusText?.(`"${text}"`);
        this.generateAndSpeak(text).catch(() => {});
      } else {
        this.callbacks.onStatusText?.(`Escuchando: "${text}..."`);
      }
    };

    rec.onerror = (event) => {
      this.isListening = false;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        this.callbacks.onStatusText?.('Permiso de micrófono denegado');
        return;
      }
      // On Android Chrome, 'no-speech' or 'aborted' happens normally between turns — restart quietly
      this.scheduleListenRestart(500);
    };

    rec.onend = () => {
      this.isListening = false;
      if (!this.isDisconnected && !this.isSpeaking && !this.isThinking && !this.isMuted) {
        this.scheduleListenRestart(350);
      }
    };

    this.recognition = rec;
  }

  private scheduleListenRestart(delayMs: number) {
    if (this.restartTimer !== null) {
      clearTimeout(this.restartTimer);
    }
    this.restartTimer = window.setTimeout(() => {
      this.restartTimer = null;
      this.startListening();
    }, delayMs);
  }

  private startListening() {
    if (this.isDisconnected || this.isSpeaking || this.isThinking || this.isMuted || this.isListening) {
      return;
    }
    if (!this.recognition) return;
    try {
      this.recognition.start();
    } catch {
      // Already started or busy — retry softly
      this.scheduleListenRestart(700);
    }
  }

  private stopListening() {
    if (this.restartTimer !== null) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore
      }
    }
    this.isListening = false;
  }

  public forceListen() {
    if (this.isDisconnected || this.isSpeaking || this.isThinking || this.isMuted) return;
    this.stopListening();
    this.scheduleListenRestart(150);
  }

  private async generateAndSpeak(userMessage: string) {
    if (this.isDisconnected) return;
    this.stopListening();
    this.isThinking = true;
    this.callbacks.onStatusText?.('Papá Noel está pensando...');

    try {
      this.history.push({ role: 'user', content: userMessage });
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
          max_tokens: 350,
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

      if (this.config.elevenLabsApiKey.trim()) {
        const ok = await this.speakWithElevenLabs(reply);
        if (!ok) {
          await this.speakWithBrowser(reply);
        }
      } else {
        await this.speakWithBrowser(reply);
      }
    } catch (err) {
      console.error('Groq chat error:', err);
    } finally {
      this.isThinking = false;
      if (!this.isDisconnected && !this.isMuted) {
        this.callbacks.onStatusText?.(`Escuchando a ${this.config.childName || 'Ámbar'}...`);
        this.scheduleListenRestart(350);
      }
    }
  }

  private async speakWithElevenLabs(text: string): Promise<boolean> {
    try {
      const clean = text.replace(/[*_#`~]/g, '').trim();
      const preferred = this.config.elevenLabsVoiceId || FALLBACK_ELEVENLABS_VOICES[0];
      const candidates = [preferred, ...FALLBACK_ELEVENLABS_VOICES.filter((v) => v !== preferred)];

      let res: Response | null = null;
      for (const voiceId of candidates) {
        const attempt = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'xi-api-key': this.config.elevenLabsApiKey.trim(),
          },
          body: JSON.stringify({
            text: clean,
            model_id: 'eleven_multilingual_v2',
            voice_settings: {
              stability: 0.55,
              similarity_boost: 0.8,
              style: 0.35,
              use_speaker_boost: true,
            },
          }),
        });
        if (attempt.ok) {
          res = attempt;
          break;
        }
        if (attempt.status === 401) {
          return false;
        }
      }

      if (!res) return false;
      const arrayBuffer = await res.arrayBuffer();

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume().catch(() => {});
      }

      const audioBuffer = await this.audioCtx.decodeAudioData(arrayBuffer.slice(0));

      return await new Promise<boolean>((resolve) => {
        if (!this.audioCtx || this.isDisconnected) {
          resolve(false);
          return;
        }
        const source = this.audioCtx.createBufferSource();
        source.buffer = audioBuffer;
        const analyser = this.audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyser.connect(this.audioCtx.destination);
        this.currentSource = source;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const anim = () => {
          if (!this.isSpeaking || this.isDisconnected) {
            this.callbacks.onAudioLevel(0);
            return;
          }
          analyser.getByteTimeDomainData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const v = (dataArray[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / dataArray.length);
          this.callbacks.onAudioLevel(Math.min(1, rms * 5.2));
          this.speakAnimId = requestAnimationFrame(anim);
        };

        const cleanup = (ok: boolean) => {
          this.isSpeaking = false;
          if (this.speakAnimId !== null) {
            cancelAnimationFrame(this.speakAnimId);
            this.speakAnimId = null;
          }
          this.callbacks.onAudioLevel(0);
          this.callbacks.onSantaSpeakingChange(false);
          this.currentSource = null;
          resolve(ok);
        };

        source.onended = () => cleanup(true);
        this.isSpeaking = true;
        this.callbacks.onSantaSpeakingChange(true);
        this.callbacks.onStatusText?.('Papá Noel está hablando...');
        this.speakAnimId = requestAnimationFrame(anim);
        try {
          source.start(0);
        } catch {
          cleanup(false);
        }
      });
    } catch {
      return false;
    }
  }

  private speakWithBrowser(text: string): Promise<void> {
    return new Promise((resolve) => {
      if (this.isDisconnected || !('speechSynthesis' in window)) {
        resolve();
        return;
      }

      const clean = text.replace(/[*_#`~]/g, '').trim();
      window.speechSynthesis.cancel();

      const utter = new SpeechSynthesisUtterance(clean);
      const voice = pickBestSpanishVoice(this.config.localVoiceName);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = 'es-AR';
      }
      // Natural pitch (0.96 avoids metallic robotic distortion on Android TTS)
      utter.pitch = 0.96;
      utter.rate = 0.98;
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
        this.callbacks.onStatusText?.('Papá Noel está hablando...');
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
    this.stopListening();
    this.generateAndSpeak(text).catch(() => {});
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted) {
      this.stopListening();
      this.callbacks.onStatusText?.('Micrófono silenciado');
    } else if (!this.isSpeaking && !this.isThinking) {
      this.scheduleListenRestart(200);
    }
  }

  public disconnect() {
    this.isDisconnected = true;
    this.stopListening();
    if (this.speakAnimId !== null) {
      cancelAnimationFrame(this.speakAnimId);
      this.speakAnimId = null;
    }
    if (this.currentSource) {
      try {
        this.currentSource.stop();
      } catch {
        // Ignore
      }
      this.currentSource = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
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
