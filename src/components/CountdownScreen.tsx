import React, { useEffect, useState } from 'react';
import { PhoneCall, X, EyeOff, Eye } from 'lucide-react';

interface CountdownScreenProps {
  seconds: number;
  childName: string;
  onComplete: () => void;
  onCancel: () => void;
}

export const CountdownScreen: React.FC<CountdownScreenProps> = ({
  seconds,
  childName,
  onComplete,
  onCancel,
}) => {
  const [remaining, setRemaining] = useState(seconds);
  const [stealthMode, setStealthMode] = useState(false);

  useEffect(() => {
    if (remaining <= 0) {
      onComplete();
      return;
    }
    const timer = window.setTimeout(() => {
      setRemaining((r) => r - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [remaining, onComplete]);

  if (stealthMode) {
    return (
      <div
        onClick={() => setStealthMode(false)}
        className="flex h-full w-full flex-col items-center justify-end bg-black pb-8 text-center"
      >
        <p className="text-[11px] text-white/15">Tocá la pantalla para ver controles</p>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-between bg-[#05080b] px-6 py-12 text-center text-white">
      <div className="text-xs uppercase tracking-widest text-slate-500">Modo Espera Secreto</div>

      <div className="space-y-4">
        <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10">
          <span className="font-mono text-5xl font-bold text-emerald-400">{remaining}s</span>
        </div>
        <h2 className="text-lg font-semibold text-slate-200">
          Dejá el celular listo para {childName}
        </h2>
        <p className="mx-auto max-w-xs text-xs text-slate-400">
          Subí el volumen multimedia y tocá &ldquo;Ocultar pantalla&rdquo; para que parezca apagado
          hasta que suene la llamada.
        </p>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        <button
          type="button"
          onClick={() => setStealthMode(true)}
          className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 py-3.5 text-sm font-medium text-white"
        >
          <EyeOff className="h-4 w-4" />
          Ocultar pantalla (negro)
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/5 py-3 text-sm text-slate-300"
          >
            <X className="h-4 w-4" />
            Cancelar
          </button>
          <button
            type="button"
            onClick={onComplete}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-500/20 py-3 text-sm font-semibold text-emerald-300"
          >
            <PhoneCall className="h-4 w-4" />
            Llamar ya
          </button>
        </div>

        <div className="sr-only">
          <Eye />
        </div>
      </div>
    </div>
  );
};
