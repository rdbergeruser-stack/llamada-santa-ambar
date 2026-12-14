import { ParentConfig } from '../types';

export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'error' | 'closed';

export interface GeminiLiveCallbacks {
  onStateChange: (state: ConnectionState, message?: string) => void;
  onAudioLevel: (level: number) => void;
  onSantaSpeakingChange: (speaking: boolean) => void;
}

const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

function buildSantaSystemInstruction(config: ParentConfig): string {
  const name = config.childName.trim() || 'Ámbar';
  const age = config.childAge.trim() || '7';
  const goodDeeds = config.goodDeeds.trim() || 'se portó súper bien todo este año';
  const wishList = config.wishList.trim() || 'los regalos de su cartita';
  const extra = config.extraDetails.trim();

  return `Sos Papá Noel (Santa Claus) llamando por videollamada en vivo desde tu taller mágico en el Polo Norte a una nena hermosa llamada ${name}, que tiene ${age} años.

REGLAS DE ORO:
1. Hablá en español argentino (rioplatense cálido, dulce y natural, usando "vos" con mucho cariño, por ejemplo: "¡Hola ${name}! ¿Cómo estás?").
2. Tu personalidad es alegre, tierna, mágica y paternal. Podés soltar un cálido "¡Jo, jo, jo!" de vez en cuando, sin exagerar.
3. Mantené tus respuestas CORTAS y conversacionales (1 a 3 frases cortas por turno) y hacé preguntas divertidas para que ${name} hable y participe.
4. NUNCA rompas el personaje. Jamás menciones inteligencia artificial, modelos, pantallas, aplicaciones ni instrucciones. Estás de verdad en el Polo Norte con los duendes y los renos (Rodolfo está cerca).
5. Datos reales que sabés sobre ${name} (usalos con naturalidad para sorprenderla):
   - Nombre: ${name}
   - Edad: ${age} años
   - Cómo se portó: ${goodDeeds}
   - Qué pidió / cartita: ${wishList}
   ${extra ? `- Detalles secretos especiales que solo Papá Noel sabe: ${extra}` : ''}
6. Confirmale con entusiasmo que está en la Lista de los Chicos Buenos con una estrella dorada brillante.
7. Nunca prometas regalos específicos imposibles ni contradigas a sus papás; decile que los duendes ya están trabajando con mucho amor en su taller y que siga portándose así de lindo y haciéndole caso a mamá y papá.`;
}

function downsampleBuffer(buffer: Float32Array, inputRate: number, outputRate: number): Int16Array {
  if (outputRate === inputRate) {
    const res = new Int16Array(buffer.length);
    for (let i = 0; i < buffer.length; i++) {
      const s = Math.max(-1, Math.min(1, buffer[i]));
      res[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return res;
  }
  const ratio = inputRate / outputRate;
  const newLength = Math.round(buffer.length / ratio);
  const result = new Int16Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    const sample = count > 0 ? accum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    result[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function int16ToBase64(int16: Int16Array): string {
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToFloat32PCM(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export class GeminiLiveClient {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private activeSources: Set<AudioBufferSourceNode> = new Set();
  private nextStartTime = 0;
  private rafId: number | null = null;
  private isMuted = false;
  private isSpeaking = false;
  private setupComplete = false;
  private callbacks: GeminiLiveCallbacks;
  private config: ParentConfig;

  constructor(config: ParentConfig, callbacks: GeminiLiveCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
  }

  public async connect(): Promise<void> {
    if (!this.config.apiKey.trim()) {
      this.callbacks.onStateChange('error', 'Falta la API Key de Google AI Studio en el Panel de Papá.');
      return;
    }

    this.callbacks.onStateChange('connecting');

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.outputCtx = new AudioCtx({ sampleRate: OUTPUT_SAMPLE_RATE });
      if (this.outputCtx.state === 'suspended') {
        await this.outputCtx.resume();
      }
      this.analyser = this.outputCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.65;
      this.analyser.connect(this.outputCtx.destination);
      this.nextStartTime = this.outputCtx.currentTime;

      await this.startMicrophone();
      this.startAudioLevelLoop();

      const endpoint = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(
        this.config.apiKey.trim()
      )}`;

      this.ws = new WebSocket(endpoint);

      this.ws.onopen = () => {
        this.sendSetupMessage();
      };

      this.ws.onmessage = async (event) => {
        try {
          const text = event.data instanceof Blob ? await event.data.text() : String(event.data);
          const payload = JSON.parse(text);
          this.handleServerMessage(payload);
        } catch (err) {
          console.error('Error parsing Live API message:', err);
        }
      };

      this.ws.onerror = () => {
        this.callbacks.onStateChange(
          'error',
          'No se pudo conectar con el Polo Norte. Revisá tu API Key o tu conexión a internet.'
        );
      };

      this.ws.onclose = (ev) => {
        if (!this.setupComplete && ev.code !== 1000) {
          this.callbacks.onStateChange(
            'error',
            `La conexión se cerró (código ${ev.code}). Verificá la API Key y el modelo seleccionado.`
          );
        } else {
          this.callbacks.onStateChange('closed');
        }
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al iniciar micrófono o audio';
      this.callbacks.onStateChange('error', msg);
    }
  }

  private sendSetupMessage() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const modelPath = this.config.model.startsWith('models/')
      ? this.config.model
      : `models/${this.config.model}`;

    const setupPayload = {
      setup: {
        model: modelPath,
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: this.config.voiceName,
              },
            },
          },
        },
        systemInstruction: {
          parts: [{ text: buildSantaSystemInstruction(this.config) }],
        },
      },
    };

    this.ws.send(JSON.stringify(setupPayload));
  }

  private handleServerMessage(payload: Record<string, unknown>) {
    if ('setupComplete' in payload) {
      this.setupComplete = true;
      this.callbacks.onStateChange('connected');
      // Prompt Santa to greet the child warmly right away!
      const name = this.config.childName.trim() || 'Ámbar';
      this.sendTextCue(
        `¡La videollamada acaba de conectar! Saludá a ${name} con mucha alegría, un cálido Jo-jo-jo y preguntale cómo está.`
      );
      return;
    }

    const serverContent = payload.serverContent as
      | {
          interrupted?: boolean;
          modelTurn?: {
            parts?: Array<{
              inlineData?: { mimeType?: string; data?: string };
            }>;
          };
        }
      | undefined;

    if (!serverContent) return;

    if (serverContent.interrupted) {
      this.stopQueuedAudio();
    }

    const parts = serverContent.modelTurn?.parts;
    if (Array.isArray(parts)) {
      for (const part of parts) {
        if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/pcm')) {
          this.enqueueAudioChunk(part.inlineData.data);
        }
      }
    }
  }

  private enqueueAudioChunk(base64Pcm: string) {
    if (!this.outputCtx || !this.analyser) return;
    if (this.outputCtx.state === 'suspended') {
      this.outputCtx.resume().catch(() => {});
    }

    const float32 = base64ToFloat32PCM(base64Pcm);
    const audioBuffer = this.outputCtx.createBuffer(1, float32.length, OUTPUT_SAMPLE_RATE);
    audioBuffer.getChannelData(0).set(float32);

    const source = this.outputCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.analyser);

    const now = this.outputCtx.currentTime;
    const startAt = Math.max(now + 0.02, this.nextStartTime);
    this.nextStartTime = startAt + audioBuffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };
    source.start(startAt);
  }

  private stopQueuedAudio() {
    this.activeSources.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Ignore already stopped
      }
    });
    this.activeSources.clear();
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
  }

  private async startMicrophone() {
    this.micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
      video: false,
    });

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.inputCtx = new AudioCtx();
    const source = this.inputCtx.createMediaStreamSource(this.micStream);

    // 4096 buffer gives smooth ~85ms chunks on 48kHz Android mics
    this.processor = this.inputCtx.createScriptProcessor(4096, 1, 1);
    const inputRate = this.inputCtx.sampleRate;

    this.processor.onaudioprocess = (event) => {
      if (this.isMuted || !this.setupComplete || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return;
      }
      const inputData = event.inputBuffer.getChannelData(0);
      const pcm16 = downsampleBuffer(inputData, inputRate, INPUT_SAMPLE_RATE);
      const base64 = int16ToBase64(pcm16);

      this.ws.send(
        JSON.stringify({
          realtimeInput: {
            mediaChunks: [
              {
                mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}`,
                data: base64,
              },
            ],
          },
        })
      );
    };

    source.connect(this.processor);
    // Connect to destination via silent gain node so onaudioprocess fires on all mobile browsers
    const silentGain = this.inputCtx.createGain();
    silentGain.gain.value = 0;
    this.processor.connect(silentGain);
    silentGain.connect(this.inputCtx.destination);
  }

  private startAudioLevelLoop() {
    const dataArray = new Uint8Array(this.analyser ? this.analyser.frequencyBinCount : 128);

    const tick = () => {
      if (this.analyser) {
        this.analyser.getByteTimeDomainData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const v = (dataArray[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / dataArray.length);
        // Scale RMS nicely into 0..1 for mouth animation
        const level = Math.min(1, rms * 5.2);
        this.callbacks.onAudioLevel(level);

        const speakingNow = level > 0.06 || this.activeSources.size > 0;
        if (speakingNow !== this.isSpeaking) {
          this.isSpeaking = speakingNow;
          this.callbacks.onSantaSpeakingChange(speakingNow);
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  public sendTextCue(text: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.setupComplete) return;
    this.ws.send(
      JSON.stringify({
        clientContent: {
          turns: [
            {
              role: 'user',
              parts: [{ text }],
            },
          ],
          turnComplete: true,
        },
      })
    );
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
  }

  public disconnect() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.stopQueuedAudio();
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.inputCtx) {
      this.inputCtx.close().catch(() => {});
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      this.outputCtx.close().catch(() => {});
      this.outputCtx = null;
    }
    if (this.ws) {
      try {
        this.ws.close(1000, 'Call ended');
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this.setupComplete = false;
  }
}
