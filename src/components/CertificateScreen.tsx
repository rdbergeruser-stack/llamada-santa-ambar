import React, { useMemo } from 'react';
import { Award, Calendar, RotateCcw, Sparkles, Star } from 'lucide-react';
import { SnowOverlay } from './SnowOverlay';

interface CertificateScreenProps {
  childName: string;
  selfieDataUrl: string | null;
  callDurationSeconds: number;
  onBackToSetup: () => void;
}

function getDaysUntilChristmas(): { days: number; isChristmas: boolean } {
  const now = new Date();
  const year = now.getFullYear();
  let christmas = new Date(year, 11, 25, 0, 0, 0);
  if (now.getMonth() === 11 && now.getDate() === 25) {
    return { days: 0, isChristmas: true };
  }
  if (now > christmas) {
    christmas = new Date(year + 1, 11, 25, 0, 0, 0);
  }
  const diffMs = christmas.getTime() - now.getTime();
  return { days: Math.ceil(diffMs / (1000 * 60 * 60 * 24)), isChristmas: false };
}

export const CertificateScreen: React.FC<CertificateScreenProps> = ({
  childName,
  selfieDataUrl,
  callDurationSeconds,
  onBackToSetup,
}) => {
  const christmasInfo = useMemo(() => getDaysUntilChristmas(), []);
  const displayName = childName.trim() || 'Ámbar';

  return (
    <div className="relative h-full w-full overflow-y-auto bg-gradient-to-b from-[#1a0b12] via-[#2b0f18] to-[#0b141a] px-4 py-8 text-white">
      <SnowOverlay enabled />

      <div className="relative z-30 mx-auto max-w-md space-y-5">
        {/* Certificate Card */}
        <div className="rounded-3xl border-2 border-amber-300/70 bg-gradient-to-b from-[#fffbeb] via-[#fef3c7] to-[#fde68a] p-6 text-center text-amber-950 shadow-2xl shadow-amber-500/20">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-red-700 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-100 shadow">
            <Award className="h-3.5 w-3.5" />
            Certificado Oficial del Polo Norte
          </div>

          <h1 className="mt-4 font-festive text-4xl font-bold text-red-800">
            ¡Felicitaciones, {displayName}!
          </h1>

          <p className="mt-2 text-xs font-medium text-amber-900/90">
            Papá Noel certifica que <strong>{displayName}</strong> habló en vivo con el Polo Norte y
            ocupa un lugar muy especial en la
          </p>

          <div className="mt-3 inline-flex items-center gap-1.5 rounded-2xl bg-red-700/10 px-4 py-2 text-sm font-bold text-red-800">
            <Star className="h-4 w-4 fill-amber-500 text-amber-600" />
            Lista de los Chicos Buenos
            <Star className="h-4 w-4 fill-amber-500 text-amber-600" />
          </div>

          {/* Photo Memory (Santa + Child Selfie) */}
          <div className="mt-5 flex items-center justify-center gap-3">
            <div className="relative">
              <img
                src="/images/santa-talking.jpg"
                alt="Papá Noel"
                className="h-24 w-24 rounded-2xl border-2 border-amber-500/70 object-cover object-top shadow-md"
              />
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-red-700 px-2 py-0.5 text-[10px] font-bold text-white">
                Papá Noel
              </span>
            </div>

            {selfieDataUrl && (
              <div className="relative">
                <img
                  src={selfieDataUrl}
                  alt={`Recuerdo de ${displayName}`}
                  className="h-24 w-24 rounded-2xl border-2 border-amber-500/70 object-cover shadow-md"
                />
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white">
                  {displayName}
                </span>
              </div>
            )}
          </div>

          <div className="mt-6 border-t border-amber-700/20 pt-3">
            <p className="font-festive text-2xl font-bold text-red-800">
              Con cariño, Papá Noel 🎅✨
            </p>
            {callDurationSeconds > 0 && (
              <p className="mt-1 text-[11px] text-amber-900/70">
                Duración de la llamada mágica: {Math.floor(callDurationSeconds / 60)}m{' '}
                {callDurationSeconds % 60}s
              </p>
            )}
          </div>
        </div>

        {/* Santa Radar / Christmas Countdown */}
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/10 px-5 py-4 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-500/25 text-amber-300">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-300">Radar del Trineo</p>
              <p className="text-sm font-bold text-white">
                {christmasInfo.isChristmas
                  ? '¡Hoy es Navidad! 🎄'
                  : `Faltan ${christmasInfo.days} ${christmasInfo.days === 1 ? 'día' : 'días'} para Navidad`}
              </p>
            </div>
          </div>
          <Sparkles className="h-5 w-5 text-amber-300" />
        </div>

        {/* Back to Parent Panel */}
        <button
          type="button"
          onClick={onBackToSetup}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 py-3.5 text-xs font-medium text-slate-300 transition hover:bg-white/10"
        >
          <RotateCcw className="h-4 w-4" />
          Volver al Panel de Papá
        </button>
      </div>
    </div>
  );
};
