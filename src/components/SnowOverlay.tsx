import React, { useMemo } from 'react';

interface SnowOverlayProps {
  enabled: boolean;
}

export const SnowOverlay: React.FC<SnowOverlayProps> = ({ enabled }) => {
  const flakes = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        size: 3 + (i % 5) * 1.8,
        duration: 5 + (i % 6) * 1.4,
        delay: -(i % 7) * 1.1,
        opacity: 0.45 + (i % 4) * 0.14,
      })),
    []
  );

  if (!enabled) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden" aria-hidden="true">
      {flakes.map((f) => (
        <div
          key={f.id}
          className="snowflake"
          style={{
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}
    </div>
  );
};
