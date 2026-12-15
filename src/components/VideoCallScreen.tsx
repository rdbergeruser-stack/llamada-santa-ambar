import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Snowflake,
  Star,
  Video,
  VideoOff,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Camera,
} from 'lucide-react';
import { ParentConfig } from '../types';
import { ConnectionState, GeminiLiveClient } from '../services/geminiLive';
import { GroqLiveClient } from '../services/groqLive';
import { soundEffects } from '../services/ringtone';
import { SnowOverlay } from './SnowOverlay';

interface VideoCallScreenProps {
  config: ParentConfig;
  onEndCall: (selfieDataUrl: string | null, durationSeconds: number) => void;
}

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VideoCallScreen: React.FC<VideoCallScreenProps> = ({ config, onEndCall }) => {
  const [connState, setConnState] = useState<ConnectionState>('connecting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isSantaSpeaking, setIsSantaSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [cameraReady, setCameraReady] = useState(false);
  const [snowOn, setSnowOn] = useState(config.snowEnabled);
  const [showNiceList, setShowNiceList] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [photoFlash, setPhotoFlash] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [isBlinking, setIsBlinking] = useState(false);
  const [isNodding, setIsNodding] = useState(false);

  const clientRef = useRef<GeminiLiveClient | GroqLiveClient | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const savedSelfieRef = useRef<string | null>(null);
  const elapsedRef = useRef(0);

  // Capture a snapshot of the front camera for the North Pole certificate
  const captureSelfie = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth) return savedSelfieRef.current;
    try {
      const canvas = document.createElement('canvas');
      const size = 480;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      const minDim = Math.min(video.videoWidth, video.videoHeight);
      const sx = (video.videoWidth - minDim) / 2;
      const sy = (video.videoHeight - minDim) / 2;

      // Mirror horizontally to match preview
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, sx, sy, minDim, minDim, 0, 0, size, size);
      const url = canvas.toDataURL('image/jpeg', 0.85);
      savedSelfieRef.current = url;
      return url;
    } catch {
      return savedSelfieRef.current;
    }
  }, []);

  // Start Front Camera PiP
  useEffect(() => {
    let active = true;
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 640 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        camStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          setCameraReady(true);
        }
      } catch {
        setCameraReady(false);
      }
    }
    startCamera();

    return () => {
      active = false;
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
        camStreamRef.current = null;
      }
    };
  }, []);

  // Connect AI Live Engine (Groq or Gemini)
  useEffect(() => {
    const callbacks = {
      onStateChange: (state: ConnectionState, msg?: string) => {
        setConnState(state);
        if (msg) setErrorMsg(msg);
      },
      onAudioLevel: (lvl: number) => {
        setAudioLevel(lvl);
      },
      onSantaSpeakingChange: (speaking: boolean) => {
        setIsSantaSpeaking(speaking);
      },
      onStatusText: (txt: string) => {
        setStatusText(txt);
      },
    };

    const client =
      config.provider === 'groq'
        ? new GroqLiveClient(config, callbacks)
        : new GeminiLiveClient(config, callbacks);

    clientRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      clientRef.current = null;
    };
  }, [config]);

  // Natural periodic eye blink (every 3.2 - 5.5s, lasts 160ms)
  useEffect(() => {
    let blinkTimeout: number;
    let unblinkTimeout: number;

    const scheduleBlink = () => {
      const delay = 3200 + Math.random() * 2400;
      blinkTimeout = window.setTimeout(() => {
        setIsBlinking(true);
        unblinkTimeout = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 160);
      }, delay);
    };

    scheduleBlink();
    return () => {
      clearTimeout(blinkTimeout);
      clearTimeout(unblinkTimeout);
    };
  }, []);

  // Gentle attentive listening nod / head-tilt while listening
  useEffect(() => {
    let nodTimeout: number;
    let resetTimeout: number;

    const scheduleNod = () => {
      const delay = 4500 + Math.random() * 3500;
      nodTimeout = window.setTimeout(() => {
        setIsNodding(true);
        resetTimeout = window.setTimeout(() => {
          setIsNodding(false);
          scheduleNod();
        }, 2200);
      }, delay);
    };

    scheduleNod();
    return () => {
      clearTimeout(nodTimeout);
      clearTimeout(resetTimeout);
    };
  }, []);

  // Call timer
  useEffect(() => {
    if (connState !== 'connected') return;
    const interval = window.setInterval(() => {
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
      // Automatically capture a candid selfie after 8 seconds of call
      if (elapsedRef.current === 8 && !savedSelfieRef.current) {
        captureSelfie();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [connState, captureSelfie]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    clientRef.current?.setMuted(next);
  };

  const toggleCamera = () => {
    const next = !cameraOn;
    setCameraOn(next);
    if (camStreamRef.current) {
      camStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
    }
  };

  const triggerNiceList = () => {
    const next = !showNiceList;
    setShowNiceList(next);
    if (next) {
      soundEffects.playMagicChime();
      const name = config.childName.trim() || 'Ámbar';
      clientRef.current?.sendTextCue(
        `Acabás de mostrarle a ${name} en la pantalla la Lista Oficial de los Chicos Buenos donde aparece su nombre con una estrella dorada brillante. ¡Celebralo con ella con mucha alegría!`
      );
    }
  };

  const takeManualSelfie = () => {
    captureSelfie();
    soundEffects.playMagicChime();
    setPhotoFlash(true);
    window.setTimeout(() => setPhotoFlash(false), 350);
  };

  const handleHangUp = () => {
    const selfie = captureSelfie();
    soundEffects.playEndCallTone();
    clientRef.current?.disconnect();
    onEndCall(selfie, elapsedRef.current);
  };

  // Multi-frame expressive opacities driven by real-time audio + natural blinking/nodding
  const talkingOpacity = isSantaSpeaking
    ? Math.min(1, Math.max(0.15, audioLevel * 1.55))
    : 0;
  const laughOpacity = isSantaSpeaking && audioLevel > 0.42
    ? Math.min(0.95, (audioLevel - 0.38) * 2.1)
    : 0;
  const nodOpacity = !isSantaSpeaking && isNodding ? 0.92 : 0;
  const blinkOpacity = !isSantaSpeaking && !isNodding && isBlinking ? 1 : 0;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b141a] text-white select-none">
      {/* Steady, cinematic multi-expression Santa portrait (no weird zoom pulsing) */}
      <div className="animate-webcam-steady absolute inset-0">
        {/* Base: warm listening idle */}
        <img
          src="/images/santa-idle.jpg"
          alt="Papá Noel escuchando"
          className="h-full w-full object-cover object-center"
        />
        {/* Natural listening head-tilt / nod */}
        <img
          src="/images/santa-nod.jpg"
          alt=""
          aria-hidden="true"
          style={{ opacity: nodOpacity }}
          className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ease-in-out"
        />
        {/* Natural periodic blink */}
        <img
          src="/images/santa-blink.jpg"
          alt=""
          aria-hidden="true"
          style={{ opacity: blinkOpacity }}
          className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-75"
        />
        {/* Speaking expression synced to voice volume */}
        <img
          src="/images/santa-talking.jpg"
          alt="Papá Noel hablando"
          style={{ opacity: talkingOpacity }}
          className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-75"
        />
        {/* Joyful laugh / emphasis on louder vocal peaks */}
        <img
          src="/images/santa-laugh.jpg"
          alt=""
          aria-hidden="true"
          style={{ opacity: laughOpacity }}
          className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-150"
        />
      </div>

      {/* Warm flickering fireplace ambient light from the left side of the workshop */}
      <div
        className="animate-fireplace-glow pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 12% 62%, rgba(251, 146, 60, 0.45) 0%, rgba(251, 191, 36, 0.14) 38%, transparent 70%)',
          mixBlendMode: 'screen',
        }}
      />

      {/* Top & bottom readability gradients */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/75 via-black/35 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

      {/* Snow overlay */}
      <SnowOverlay enabled={snowOn} />

      {/* Camera Flash Feedback */}
      {photoFlash && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-white/80 transition-opacity" />
      )}

      {/* Top WhatsApp-style Header */}
      <div className="relative z-30 flex items-start justify-between px-4 pt-10">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold drop-shadow">Papá Noel 🎅</h1>
            {connState === 'connected' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2 py-0.5 text-[11px] font-medium text-emerald-200 backdrop-blur-sm">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                En vivo
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-200/90 drop-shadow">
            {connState === 'connecting' && 'Conectando con el Polo Norte...'}
            {connState === 'connected' && formatDuration(elapsed)}
            {connState === 'error' && 'Sin señal del Polo Norte'}
            {connState === 'closed' && 'Llamada finalizada'}
          </p>
        </div>

        {/* Front Camera PiP */}
        <div className="relative h-36 w-26 overflow-hidden rounded-2xl border-2 border-white/30 bg-slate-900 shadow-2xl">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full scale-x-[-1] object-cover ${
              cameraOn && cameraReady ? 'opacity-100' : 'opacity-0'
            }`}
          />
          {(!cameraOn || !cameraReady) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 p-2 text-center">
              <VideoOff className="h-5 w-5 text-slate-400" />
              <span className="mt-1 text-[10px] text-slate-300">{config.childName}</span>
            </div>
          )}
          {cameraOn && cameraReady && (
            <button
              type="button"
              onClick={takeManualSelfie}
              aria-label="Sacar foto recuerdo"
              className="absolute bottom-1.5 right-1.5 rounded-full bg-black/50 p-1.5 text-white/90 backdrop-blur-sm active:scale-90"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Nice List Magical Parchment Overlay */}
      {showNiceList && (
        <div
          onClick={() => setShowNiceList(false)}
          className="fixed inset-x-5 top-1/2 z-40 -translate-y-1/2 animate-bounce rounded-3xl border-2 border-amber-300/80 bg-gradient-to-b from-[#fef3c7] via-[#fde68a] to-[#fcd34d] p-5 text-center text-amber-950 shadow-2xl shadow-amber-500/30"
          style={{ animationDuration: '2.8s' }}
        >
          <div className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow">
            <Sparkles className="h-3.5 w-3.5" />
            Lista Oficial del Polo Norte
          </div>
          <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-amber-800">
            Chicos Buenos • Navidad
          </p>
          <div className="mt-2 flex items-center justify-center gap-2">
            <Star className="h-7 w-7 fill-amber-500 text-amber-600" />
            <span className="font-festive text-4xl font-bold text-red-700">
              {config.childName || 'Ámbar'}
            </span>
            <Star className="h-7 w-7 fill-amber-500 text-amber-600" />
          </div>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/15 px-3 py-1.5 text-xs font-bold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            ¡Aprobada con Estrella Dorada!
          </div>
          <p className="mt-2 text-[11px] text-amber-900/70">(Tocá para cerrar)</p>
        </div>
      )}

      {/* Error Banner if API Key / Connection fails */}
      {connState === 'error' && errorMsg && (
        <div className="fixed inset-x-5 top-1/2 z-40 -translate-y-1/2 rounded-2xl border border-red-400/40 bg-slate-950/90 p-5 text-center backdrop-blur-md">
          <AlertTriangle className="mx-auto h-8 w-8 text-amber-400" />
          <h3 className="mt-2 text-sm font-semibold text-white">No pudimos conectar</h3>
          <p className="mt-1 text-xs text-slate-300">{errorMsg}</p>
          <button
            type="button"
            onClick={handleHangUp}
            className="mt-4 rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white"
          >
            Volver al Panel
          </button>
        </div>
      )}

      {/* Speaking Status Pill (tappable in Groq mode to re-trigger listening if needed) */}
      {connState === 'connected' && (
        <div className="fixed inset-x-0 bottom-32 z-30 flex justify-center px-4">
          <button
            type="button"
            onClick={() => {
              if (clientRef.current && 'forceListen' in clientRef.current) {
                clientRef.current.forceListen();
              }
            }}
            className="flex max-w-xs items-center gap-2 truncate rounded-full bg-black/55 px-4 py-1.5 text-xs font-medium text-white/95 backdrop-blur-md active:scale-95"
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full transition-colors ${
                isSantaSpeaking ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 animate-pulse'
              }`}
            />
            <span className="truncate">
              {statusText ||
                (isSantaSpeaking
                  ? 'Papá Noel está hablando...'
                  : isMuted
                  ? 'Micrófono silenciado'
                  : `Papá Noel escucha a ${config.childName || 'Ámbar'}...`)}
            </span>
          </button>
        </div>
      )}

      {/* Bottom WhatsApp-style Controls */}
      <div className="fixed inset-x-0 bottom-0 z-30 px-5 pb-9">
        <div className="mx-auto flex max-w-sm items-center justify-around rounded-3xl border border-white/10 bg-[#1f2c34]/85 px-3 py-3.5 backdrop-blur-lg">
          {/* Nice List Star Button */}
          <button
            type="button"
            onClick={triggerNiceList}
            aria-label="Mostrar Lista de Chicos Buenos"
            className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-90 ${
              showNiceList
                ? 'bg-amber-400 text-amber-950 shadow-lg shadow-amber-400/40'
                : 'bg-white/10 text-amber-300'
            }`}
          >
            <Star className={`h-5 w-5 ${showNiceList ? 'fill-amber-950' : ''}`} />
          </button>

          {/* Toggle Camera */}
          <button
            type="button"
            onClick={toggleCamera}
            aria-label="Activar o desactivar cámara"
            className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-90 ${
              cameraOn ? 'bg-white/10 text-white' : 'bg-white text-slate-900'
            }`}
          >
            {cameraOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </button>

          {/* Toggle Mic */}
          <button
            type="button"
            onClick={toggleMute}
            aria-label="Silenciar micrófono"
            className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-90 ${
              !isMuted ? 'bg-white/10 text-white' : 'bg-white text-slate-900'
            }`}
          >
            {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          {/* Toggle Snow */}
          <button
            type="button"
            onClick={() => setSnowOn((s) => !s)}
            aria-label="Activar o desactivar nieve"
            className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-90 ${
              snowOn ? 'bg-sky-400/25 text-sky-200' : 'bg-white/10 text-slate-400'
            }`}
          >
            <Snowflake className="h-5 w-5" />
          </button>

          {/* Hang Up */}
          <button
            type="button"
            onClick={handleHangUp}
            aria-label="Colgar llamada"
            className="flex h-13 w-13 items-center justify-center rounded-full bg-[#ea0038] p-3.5 text-white shadow-lg shadow-red-600/40 transition active:scale-90"
          >
            <PhoneOff className="h-6 w-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
