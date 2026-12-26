import React from 'react';

interface TonearmProps {
  isPlaying: boolean;
  progress?: number; // 0..1 shifts needle slightly inward across grooves!
  onTogglePlay?: () => void;
  className?: string;
}

export const Tonearm: React.FC<TonearmProps> = ({
  isPlaying,
  progress = 0,
  onTogglePlay,
  className = '',
}) => {
  // When paused: parked cleanly outside disc at -2deg
  // When playing: swings inward from 21deg (outer groove) to 36deg (inner groove)
  const clamped = Math.max(0, Math.min(1, progress));
  const rotation = isPlaying ? 21 + clamped * 14 : -4;

  return (
    <div
      onClick={onTogglePlay}
      role={onTogglePlay ? 'button' : undefined}
      tabIndex={onTogglePlay ? 0 : undefined}
      aria-label={isPlaying ? 'Levantar aguja y pausar' : 'Colocar aguja y reproducir'}
      onKeyDown={
        onTogglePlay
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onTogglePlay();
              }
            }
          : undefined
      }
      className={`pointer-events-auto cursor-pointer select-none ${className}`}
      style={{
        transformOrigin: '54% 16%',
        transform: `rotate(${rotation}deg)`,
        transition: 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <svg
        viewBox="0 0 120 300"
        className="h-full w-full overflow-visible drop-shadow-[0_14px_18px_rgba(0,0,0,0.22)]"
        fill="none"
      >
        <defs>
          <linearGradient id="armMetal" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9da0a6" />
            <stop offset="32%" stopColor="#f7f7f9" />
            <stop offset="56%" stopColor="#d1d3d8" />
            <stop offset="100%" stopColor="#72757c" />
          </linearGradient>
          <radialGradient id="pivotBase" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="50%" stopColor="#d6d8dd" />
            <stop offset="100%" stopColor="#6b6e76" />
          </radialGradient>
        </defs>

        {/* Counterweight cylinder behind pivot */}
        <rect
          x="50"
          y="4"
          width="30"
          height="24"
          rx="4"
          fill="url(#armMetal)"
          stroke="#5f6269"
          strokeWidth="0.6"
        />
        <rect x="52" y="14" width="26" height="3" fill="#2c2d31" opacity="0.65" />

        {/* S-Shaped Brushed Metal Arm Tube */}
        <path
          d="M65 28 L65 112 C65 138 78 158 76 186 C74 206 58 228 48 248"
          stroke="url(#armMetal)"
          strokeWidth="7.5"
          strokeLinecap="round"
        />
        {/* Specular highlight line on arm */}
        <path
          d="M63.5 34 L63.5 112 C63.5 138 76.5 158 74.5 186 C72.5 206 56.5 228 46.5 248"
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Pivot Gimbal Base */}
        <circle cx="65" cy="48" r="26" fill="url(#pivotBase)" />
        <circle cx="65" cy="48" r="19" fill="#f3f4f6" stroke="#b3b6bd" strokeWidth="1" />
        <circle cx="65" cy="48" r="10" fill="url(#armMetal)" />
        <circle cx="65" cy="48" r="4" fill="#3a3c42" />

        {/* Headshell & Cartridge */}
        <g transform="translate(46, 246) rotate(24)">
          <rect
            x="-9"
            y="-4"
            width="18"
            height="34"
            rx="3.5"
            fill="#1f2024"
            stroke="#585b63"
            strokeWidth="0.8"
          />
          <rect x="-6" y="4" width="12" height="10" rx="1.5" fill="#d8dae0" opacity="0.9" />
          {/* Finger lift hook */}
          <path
            d="M9 14 L20 18 C22 19 22 21 20 22"
            stroke="url(#armMetal)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Stylus tip */}
          <rect x="-2" y="29" width="4" height="7" rx="1" fill="#f4f4f6" />
          <circle cx="0" cy="36" r="1.4" fill="#e11d48" opacity={isPlaying ? '1' : '0.4'} />
        </g>
      </svg>
    </div>
  );
};
