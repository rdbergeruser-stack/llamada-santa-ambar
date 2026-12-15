import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Sparkles,
  Clock,
  PhoneCall,
  KeyRound,
  Heart,
  Gift,
  Snowflake,
  Volume2,
  ExternalLink,
  Smartphone,
  Play,
  Download,
} from 'lucide-react';
import {
  AVAILABLE_MODELS,
  AVAILABLE_VOICES,
  ELEVENLABS_SANTA_VOICES,
  ParentConfig,
  SantaVoice,
} from '../types';
import { getSpanishVoices, pickBestSpanishVoice } from '../services/groqLive';

interface SetupScreenProps {
  config: ParentConfig;
  onChange: (next: ParentConfig) => void;
  onStartCall: () => void;
  canInstall?: boolean;
  onInstallApp?: () => void;
}

const DELAY_OPTIONS = [
  { label: 'Ahora', value: 0 },
  { label: '10 s', value: 10 },
  { label: '20 s', value: 20 },
  { label: '30 s', value: 30 },
  { label: '60 s', value: 60 },
];

export const SetupScreen: React.FC<SetupScreenProps> = ({
  config,
  onChange,
  onStartCall,
  canInstall,
  onInstallApp,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [testingVoice, setTestingVoice] = useState(false);
  const [spanishVoices, setSpanishVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    const loadVoices = () => setSpanishVoices(getSpanishVoices());
    loadVoices();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  const testVoice = async () => {
    const sampleText = `¡Jo, jo, jo! Hola ${config.childName || 'Ámbar'}, soy Papá Noel desde el Polo Norte.`;

    if (config.elevenLabsApiKey.trim()) {
      setTestingVoice(true);
      try {
        const voiceId = config.elevenLabsVoiceId || ELEVENLABS_SANTA_VOICES[0].id;
        const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'xi-api-key': config.elevenLabsApiKey.trim(),
          },
          body: JSON.stringify({
            text: sampleText,
            model_id: 'eleven_multilingual_v2',
            voice_settings: {
              stability: 0.55,
              similarity_boost: 0.8,
              style: 0.35,
              use_speaker_boost: true,
            },
          }),
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.onended = () => URL.revokeObjectURL(url);
          await audio.play();
          setTestingVoice(false);
          return;
        }
      } catch {
        // Fall through to browser TTS
      } finally {
        setTestingVoice(false);
      }
    }

    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(sampleText);
    const v = pickBestSpanishVoice(config.localVoiceName);
    if (v) {
      utter.voice = v;
      utter.lang = v.lang;
    } else {
      utter.lang = 'es-AR';
    }
    utter.pitch = 0.96;
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  };

  const update = <K extends keyof ParentConfig>(key: K, value: ParentConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const activeKey = config.provider === 'groq' ? config.groqApiKey : config.apiKey;
  const canStart = activeKey.trim().length > 10 && config.childName.trim().length > 0;

  return (
    <div className="h-full w-full overflow-y-auto bg-gradient-to-b from-[#0b141a] via-[#111b21] to-[#1a0d10] px-4 pb-10 pt-6 text-white">
      <div className="mx-auto max-w-md space-y-5">
        {/* Header */}
        <div className="flex items-center gap-4 rounded-3xl border border-white/10 bg-white/5 p-4 backdrop-blur-md">
          <img
            src="/images/santa-idle.jpg"
            alt="Papá Noel"
            className="h-16 w-16 rounded-2xl object-cover ring-2 ring-amber-400/60"
          />
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 px-2.5 py-0.5 text-xs font-medium text-red-200">
              <Sparkles className="h-3 w-3" />
              Modo Papá (Secreto)
            </div>
            <h1 className="mt-1 font-festive text-2xl font-bold tracking-wide text-amber-100">
              Llamada de Papá Noel
            </h1>
            <p className="text-xs text-slate-300">
              Videollamada en vivo con IA para {config.childName || 'tu hija'}
            </p>
          </div>
        </div>

        {/* Install as Real Full-Screen App Banner */}
        {canInstall && onInstallApp && (
          <button
            type="button"
            onClick={onInstallApp}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-200 transition active:scale-[0.98]"
          >
            <Download className="h-4 w-4" />
            Instalar como App (pantalla completa sin barras de Chrome)
          </button>
        )}

        {/* AI Provider & API Key Section */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/40 p-1">
            <button
              type="button"
              onClick={() => update('provider', 'groq')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                config.provider === 'groq'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Groq (Gratis con GitHub)
            </button>
            <button
              type="button"
              onClick={() => update('provider', 'gemini')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                config.provider === 'gemini'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Gemini Live API
            </button>
          </div>

          {config.provider === 'groq' ? (
            <>
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <KeyRound className="h-4 w-4" />
                  API Key de Groq (Gratis)
                </label>
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:underline"
                >
                  Crear con GitHub <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={config.groqApiKey}
                  onChange={(e) => update('groqApiKey', e.target.value)}
                  placeholder="Pegá tu gsk_... acá (se guarda solo en este cel)"
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 pr-11 text-sm text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-white"
                  aria-label="Mostrar u ocultar API Key"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Usa reconocimiento de voz nativo de Android + Llama en vivo.
              </p>

              {/* Optional ElevenLabs Ultra-Realistic Voice */}
              <div className="space-y-2 rounded-xl border border-amber-400/25 bg-amber-500/5 p-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                    <Volume2 className="h-3.5 w-3.5 text-amber-300" />
                    Voz real de Papá Noel (ElevenLabs)
                  </label>
                  <button
                    type="button"
                    disabled={testingVoice}
                    onClick={testVoice}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-400/25 px-2.5 py-1 text-[11px] font-semibold text-amber-100 active:scale-95 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" /> {testingVoice ? 'Cargando...' : 'Probar voz'}
                  </button>
                </div>

                <input
                  type={showKey ? 'text' : 'password'}
                  value={config.elevenLabsApiKey}
                  onChange={(e) => update('elevenLabsApiKey', e.target.value)}
                  placeholder="Pegá tu sk_... de ElevenLabs"
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                />

                {config.elevenLabsApiKey.trim() ? (
                  <select
                    value={config.elevenLabsVoiceId}
                    onChange={(e) => update('elevenLabsVoiceId', e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#121c22] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                  >
                    {ELEVENLABS_SANTA_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">
                        Sin ElevenLabs usa la voz del celular:
                      </span>
                      <a
                        href="https://elevenlabs.io/app/settings/api-keys"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:underline"
                      >
                        Clave gratis <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <select
                      value={config.localVoiceName}
                      onChange={(e) => update('localVoiceName', e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#121c22] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                    >
                      <option value="">Automática (mejor voz en español)</option>
                      {spanishVoices.map((v) => (
                        <option key={v.name} value={v.name}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <KeyRound className="h-4 w-4" />
                  API Key de Google AI Studio
                </label>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:underline"
                >
                  Obtener clave <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={config.apiKey}
                  onChange={(e) => update('apiKey', e.target.value)}
                  placeholder="Pegá tu AIza... acá (se guarda solo en este cel)"
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 pr-11 text-sm text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-white"
                  aria-label="Mostrar u ocultar API Key"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Modelo Gemini Live</label>
                  <select
                    value={config.model}
                    onChange={(e) => update('model', e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#121c22] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                  >
                    {AVAILABLE_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs text-slate-300">
                    <Volume2 className="h-3.5 w-3.5" /> Voz de Santa
                  </label>
                  <select
                    value={config.voiceName}
                    onChange={(e) => update('voiceName', e.target.value as SantaVoice)}
                    className="w-full rounded-xl border border-white/15 bg-[#121c22] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                  >
                    {AVAILABLE_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}
        </section>

        {/* Personalization Section */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-200">
            <Heart className="h-4 w-4 text-rose-400" />
            Datos mágicos que sabe Papá Noel
          </h2>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-xs text-slate-300">Nombre</label>
              <input
                type="text"
                value={config.childName}
                onChange={(e) => update('childName', e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Edad</label>
              <input
                type="number"
                min={1}
                max={15}
                value={config.childAge}
                onChange={(e) => update('childAge', e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">¿Qué cosas buenas hizo este año?</label>
            <textarea
              rows={2}
              value={config.goodDeeds}
              onChange={(e) => update('goodDeeds', e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs text-slate-300">
              <Gift className="h-3.5 w-3.5 text-amber-300" /> ¿Qué pidió en la cartita?
            </label>
            <input
              type="text"
              value={config.wishList}
              onChange={(e) => update('wishList', e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Detalles secretos (mascota, mejor amiga, algo gracioso)
            </label>
            <input
              type="text"
              value={config.extraDetails}
              onChange={(e) => update('extraDetails', e.target.value)}
              placeholder="Ej: Su perrito Coco, le encanta dibujar, duerme con su peluche..."
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </section>

        {/* Timer & Effects */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-amber-200">
              <Clock className="h-4 w-4" />
              Temporizador sorpresa
            </span>
            <button
              type="button"
              onClick={() => update('snowEnabled', !config.snowEnabled)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                config.snowEnabled
                  ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50'
                  : 'bg-white/10 text-slate-400'
              }`}
            >
              <Snowflake className="h-3.5 w-3.5" />
              Nieve {config.snowEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {DELAY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => update('delaySeconds', opt.value)}
                className={`rounded-xl py-2 text-xs font-semibold transition ${
                  config.delaySeconds === opt.value
                    ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30'
                    : 'bg-black/40 text-slate-300 hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Start Button */}
        <button
          type="button"
          disabled={!canStart}
          onClick={onStartCall}
          className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#25d366] to-emerald-500 py-4 text-base font-bold text-slate-950 shadow-xl shadow-emerald-500/25 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <PhoneCall className="h-5 w-5" />
          {config.delaySeconds > 0
            ? `Programar llamada en ${config.delaySeconds}s`
            : '¡Llamar ahora mismo!'}
        </button>

        {!canStart && (
          <p className="text-center text-xs text-amber-300/90">
            Pegá tu API Key de {config.provider === 'groq' ? 'Groq' : 'Google AI Studio'} arriba para
            activar la llamada en vivo.
          </p>
        )}

        {/* Android PWA Tips */}
        <div className="rounded-2xl border border-white/10 bg-black/30 p-3 text-xs text-slate-300">
          <button
            type="button"
            onClick={() => setShowTips((t) => !t)}
            className="flex w-full items-center justify-between font-medium text-slate-200"
          >
            <span className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-emerald-400" />
              Tips para usarla en Android como app real
            </span>
            <span>{showTips ? '▲' : '▼'}</span>
          </button>
          {showTips && (
            <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-slate-400">
              <li>
                Para que el celular habilite <strong>micrófono y cámara</strong>, abrila en Chrome
                con <strong>HTTPS</strong> (por ejemplo subiéndola gratis a Vercel/Netlify o usando
                un túnel seguro) o en <code>localhost</code>.
              </li>
              <li>
                En Chrome de Android tocá <strong>⋮ → Agregar a la pantalla principal</strong> para
                que se abra a pantalla completa sin barra de direcciones.
              </li>
              <li>
                Durante la llamada, tocá la <strong>estrella ⭐</strong> en la barra inferior para
                mostrarle a {config.childName || 'Ámbar'} la <strong>Lista de los Chicos Buenos</strong>{' '}
                en pantalla.
              </li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
