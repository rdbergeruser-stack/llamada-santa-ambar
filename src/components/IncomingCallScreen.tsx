import React, { useEffect } from 'react';
import { Lock, PhoneOff, Video, MessageSquare } from 'lucide-react';
import { soundEffects } from '../services/ringtone';

interface IncomingCallScreenProps {
  onAnswer: () => void;
  onDecline: () => void;
}

export const IncomingCallScreen: React.FC<IncomingCallScreenProps> = ({
  onAnswer,
  onDecline,
}) => {
  useEffect(() => {
    soundEffects.startRingtone();
    return () => {
      soundEffects.stopRingtone();
    };
  }, []);

  const handleAnswer = () => {
    soundEffects.stopRingtone();
    onAnswer();
  };

  const handleDecline = () => {
    soundEffects.stopRingtone();
    onDecline();
  };

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0b141a] text-white">
      {/* Subtle blurred Santa background like WhatsApp Video Call */}
      <img
        src="/images/santa-idle.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0b141a]/80 via-[#0b141a]/65 to-[#0b141a]/95" />

      {/* Top encryption badge (WhatsApp authentic touch) */}
      <div className="relative z-10 flex flex-col items-center pt-12">
        <div className="flex items-center gap-1.5 text-xs text-slate-300/80">
          <Lock className="h-3 w-3" />
          <span>Cifrado de extremo a extremo</span>
        </div>

        {/* Caller Avatar */}
        <div className="relative mt-10">
          <span className="animate-ring-pulse absolute inset-0 rounded-full border-2 border-[#25d366]/60" />
          <span
            className="animate-ring-pulse absolute inset-0 rounded-full border-2 border-[#25d366]/40"
            style={{ animationDelay: '0.7s' }}
          />
          <img
            src="/images/santa-idle.jpg"
            alt="Papá Noel"
            className="relative h-32 w-32 rounded-full object-cover object-top shadow-2xl ring-4 ring-white/15"
          />
        </div>

        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-white">
          Papá Noel 🎅
        </h1>
        <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-300/90">
          <Video className="h-4 w-4" />
          Videollamada de WhatsApp...
        </p>
        <p className="mt-1 text-xs text-slate-400">Polo Norte • Taller Mágico</p>
      </div>

      {/* Bottom WhatsApp action buttons */}
      <div className="relative z-10 px-10 pb-14">
        <div className="mx-auto flex max-w-xs items-end justify-between">
          {/* Decline */}
          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={handleDecline}
              aria-label="Rechazar llamada"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-[#ea0038] text-white shadow-lg shadow-red-600/30 transition active:scale-95"
            >
              <PhoneOff className="h-7 w-7" />
            </button>
            <span className="text-xs font-medium text-slate-300">Rechazar</span>
          </div>

          {/* Answer */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="relative">
              <span className="animate-ring-pulse absolute inset-0 rounded-full bg-[#25d366]/50" />
              <button
                type="button"
                onClick={handleAnswer}
                aria-label="Contestar videollamada"
                className="animate-float-up relative flex h-20 w-20 items-center justify-center rounded-full bg-[#25d366] text-white shadow-xl shadow-emerald-500/40 transition active:scale-95"
              >
                <Video className="h-9 w-9" />
              </button>
            </div>
            <span className="text-xs font-semibold text-emerald-300">Contestar</span>
          </div>

          {/* Decorative WhatsApp Message icon */}
          <div className="flex flex-col items-center gap-2.5 opacity-60">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white">
              <MessageSquare className="h-5 w-5" />
            </div>
            <span className="text-xs text-slate-400">Mensaje</span>
          </div>
        </div>
      </div>
    </div>
  );
};
