import React, { useId } from 'react';
import { Album, Track, VinylCustomization, VinylStyle } from '../types';
import { AlbumArtwork } from './AlbumArtwork';

interface VinylDiscProps {
  album: Album;
  track: Track;
  isPlaying: boolean;
  vinylStyle?: VinylStyle;
  customization?: VinylCustomization;
  sizeClass?: string;
  onClick?: () => void;
  showCenterText?: boolean;
  interactive?: boolean;
  className?: string;
}

const DEFAULT_CUSTOMIZATION: VinylCustomization = {
  pattern: 'classic',
  color: '#d9dadb',
  secondaryColor: '#3b82f6',
  opacity: 0.96,
};

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 165;
}

export const VinylDisc: React.FC<VinylDiscProps> = ({
  album,
  track,
  isPlaying,
  vinylStyle = 'classic',
  customization,
  sizeClass = 'w-72 h-72',
  onClick,
  showCenterText = true,
  interactive = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const resolvedPattern = customization
    ? customization.pattern
    : vinylStyle === 'picture'
      ? 'picture'
      : vinylStyle === 'translucent'
        ? 'solid'
        : 'classic';

  const discColor = customization?.color || album.vinylColor || DEFAULT_CUSTOMIZATION.color;
  const secondaryColor = customization?.secondaryColor || '#26282e';
  const discOpacity = customization?.opacity ?? DEFAULT_CUSTOMIZATION.opacity;

  const isClassic = resolvedPattern === 'classic';
  const isPicture = resolvedPattern === 'picture';
  const isMarble = resolvedPattern === 'marble';
  const isClear = resolvedPattern === 'clear';
  const isSplatter = resolvedPattern === 'splatter';
  const isSplit = resolvedPattern === 'split';
  const isLightDisc = isMarble || isClear || (resolvedPattern !== 'classic' && isLightHex(discColor));

  const labelBg =
    isMarble || isClear || (isLightDisc && !isPicture)
      ? '#f3f2ef'
      : isClassic
        ? album.labelBg
        : '#f7f5f2';

  const labelText =
    isMarble || isClear || (isLightDisc && !isPicture)
      ? '#171619'
      : isClassic
        ? album.labelText
        : '#18161a';

  return (
    <div
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={isPlaying ? `Pausar ${track.title}` : `Reproducir ${track.title}`}
      onKeyDown={
        interactive && onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`relative rounded-full select-none ${sizeClass} ${
        interactive ? 'cursor-pointer active:scale-[0.99] transition-transform duration-150' : ''
      } ${className}`}
      style={{
        boxShadow:
          isClassic || isPicture
            ? '0 26px 65px rgba(0,0,0,0.34), 0 8px 18px rgba(0,0,0,0.18)'
            : `0 24px 60px rgba(0,0,0,0.18), 0 8px 22px ${discColor}38`,
      }}
    >
      {/* Spinning Disc Body */}
      <div
        className={`relative h-full w-full overflow-hidden rounded-full ${
          isPlaying ? 'animate-vinyl-spin' : 'animate-vinyl-spin-paused'
        }`}
        style={{
          opacity: isClassic || isPicture ? 1 : discOpacity,
        }}
      >
        {/* Base Layer per Collector Pressing Pattern */}
        {isClassic || isPicture ? (
          <div className="vinyl-grooves absolute inset-0 rounded-full" />
        ) : isMarble ? (
          <div className="absolute inset-0 rounded-full" style={{ backgroundColor: discColor }}>
            <svg viewBox="0 0 400 400" className="h-full w-full">
              <defs>
                <filter id={`marble-${uid}`} x="-10%" y="-10%" width="120%" height="120%">
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.011 0.016"
                    numOctaves="4"
                    seed="7"
                    result="noise"
                  />
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="noise"
                    scale="52"
                    xChannelSelector="R"
                    yChannelSelector="G"
                  />
                </filter>
                <radialGradient id={`mbase-${uid}`} cx="45%" cy="42%" r="65%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
                  <stop offset="65%" stopColor={discColor} stopOpacity="0.92" />
                  <stop offset="100%" stopColor={secondaryColor} stopOpacity="0.28" />
                </radialGradient>
              </defs>
              <rect width="400" height="400" fill={`url(#mbase-${uid})`} />
              {/* Organic smoky marble veins just like boutique pressings */}
              <g filter={`url(#marble-${uid})`} opacity="0.52">
                <path
                  d="M-30 95 Q110 175 215 80 T430 140"
                  stroke={secondaryColor}
                  strokeWidth="36"
                  fill="none"
                  opacity="0.32"
                />
                <path
                  d="M-20 265 Q95 190 230 290 T425 220"
                  stroke={secondaryColor}
                  strokeWidth="26"
                  fill="none"
                  opacity="0.26"
                />
                <path
                  d="M40 390 Q175 255 150 110 T290 -30"
                  stroke={secondaryColor}
                  strokeWidth="20"
                  fill="none"
                  opacity="0.22"
                />
                <path
                  d="M320 420 Q235 280 300 130 T130 -20"
                  stroke="#ffffff"
                  strokeWidth="30"
                  fill="none"
                  opacity="0.5"
                />
                <path
                  d="M-25 180 Q150 220 260 175 T430 295"
                  stroke={secondaryColor}
                  strokeWidth="12"
                  fill="none"
                  opacity="0.35"
                />
              </g>
            </svg>
          </div>
        ) : isClear ? (
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background: `radial-gradient(circle at 42% 38%, rgba(255,255,255,0.82) 0%, ${discColor}55 48%, rgba(220,226,232,0.72) 82%, ${discColor}77 100%)`,
              backdropFilter: 'blur(6px)',
            }}
          />
        ) : isSplit ? (
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background: `linear-gradient(128deg, ${discColor} 0%, ${discColor} 49.5%, ${secondaryColor} 50.5%, ${secondaryColor} 100%)`,
            }}
          />
        ) : isSplatter ? (
          <div className="absolute inset-0 rounded-full" style={{ backgroundColor: discColor }}>
            <svg viewBox="0 0 400 400" className="h-full w-full">
              <defs>
                <radialGradient id={`spCenter-${uid}`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={secondaryColor} stopOpacity="0.65" />
                  <stop offset="100%" stopColor={secondaryColor} stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="200" cy="200" r="150" fill={`url(#spCenter-${uid})`} opacity="0.35" />
              <g fill={secondaryColor} stroke={secondaryColor} strokeLinecap="round">
                <line x1="200" y1="200" x2="292" y2="62" strokeWidth="7" opacity="0.88" />
                <line x1="200" y1="200" x2="368" y2="148" strokeWidth="5" opacity="0.82" />
                <line x1="200" y1="200" x2="356" y2="278" strokeWidth="8" opacity="0.84" />
                <line x1="200" y1="200" x2="248" y2="386" strokeWidth="6" opacity="0.78" />
                <line x1="200" y1="200" x2="112" y2="360" strokeWidth="7" opacity="0.85" />
                <line x1="200" y1="200" x2="32" y2="244" strokeWidth="5.5" opacity="0.8" />
                <line x1="200" y1="200" x2="64" y2="96" strokeWidth="8" opacity="0.86" />
                <line x1="200" y1="200" x2="156" y2="28" strokeWidth="5" opacity="0.76" />
                <circle cx="305" cy="84" r="9" opacity="0.88" />
                <circle cx="342" cy="112" r="5" opacity="0.7" />
                <circle cx="352" cy="216" r="8" opacity="0.85" />
                <circle cx="288" cy="340" r="10" opacity="0.8" />
                <circle cx="152" cy="354" r="6" opacity="0.75" />
                <circle cx="72" cy="296" r="9" opacity="0.84" />
                <circle cx="52" cy="168" r="7" opacity="0.78" />
                <circle cx="116" cy="58" r="8.5" opacity="0.85" />
                <circle cx="240" cy="48" r="5" opacity="0.72" />
                <circle cx="330" cy="318" r="4.5" opacity="0.65" />
                <circle cx="88" cy="126" r="5" opacity="0.75" />
              </g>
            </svg>
          </div>
        ) : (
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background: `radial-gradient(circle at center, ${discColor}ee 0%, ${discColor} 58%, ${discColor}dd 100%)`,
            }}
          />
        )}

        {/* Delicate Micro-Grooves overlay for all non-black pressings */}
        {!isClassic && !isPicture && (
          <div
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background: isLightDisc
                ? 'repeating-radial-gradient(circle at center, rgba(0,0,0,0.045) 0px, rgba(0,0,0,0.045) 1px, rgba(255,255,255,0.07) 1.6px, rgba(255,255,255,0.07) 3px)'
                : 'repeating-radial-gradient(circle at center, rgba(255,255,255,0.11) 0px, rgba(255,255,255,0.11) 1px, rgba(0,0,0,0.14) 1.7px, rgba(0,0,0,0.14) 3.1px)',
            }}
          />
        )}

        {/* Outer bevel & inner dead-wax ring */}
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            boxShadow: isLightDisc
              ? 'inset 0 0 0 2px rgba(255,255,255,0.55), inset 0 0 18px rgba(0,0,0,0.1)'
              : 'inset 0 0 0 2px rgba(255,255,255,0.1), inset 0 0 24px rgba(0,0,0,0.38)',
          }}
        />
        <div
          className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border ${
            isLightDisc ? 'border-black/10' : 'border-white/12'
          }`}
          style={{ width: isPicture ? '64%' : '45%', height: isPicture ? '64%' : '45%' }}
        />

        {/* Center Label */}
        {isPicture ? (
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full shadow-inner ring-2 ring-black/40"
            style={{ width: '58%', height: '58%' }}
          >
            <AlbumArtwork album={album} compact className="h-full w-full" />
            <div className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-tr from-black/15 via-transparent to-white/20" />
          </div>
        ) : (
          <div
            className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full px-3 text-center"
            style={{
              width: '40%',
              height: '40%',
              backgroundColor: labelBg,
              color: labelText,
              boxShadow: isLightDisc
                ? 'inset 0 0 0 1px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.06), 0 2px 10px rgba(0,0,0,0.08)'
                : 'inset 0 0 0 1px rgba(0,0,0,0.08), 0 0 0 3px rgba(0,0,0,0.2)',
            }}
          >
            {showCenterText && (
              <>
                <div className="max-w-[85%] truncate text-[clamp(7px,0.72vw,13px)] font-bold leading-tight tracking-tight">
                  {track.title}
                </div>
                {track.subtitle && (
                  <div className="max-w-[85%] truncate text-[clamp(6px,0.58vw,10px)] font-semibold opacity-75 leading-tight">
                    ({track.subtitle})
                  </div>
                )}
                <div className="mt-2.5 max-w-[80%] truncate text-[clamp(6px,0.56vw,10px)] font-semibold tracking-[0.16em] uppercase opacity-70">
                  {album.artist}
                </div>
              </>
            )}
          </div>
        )}

        {/* Metallic spindle hole */}
        <div
          className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f2f1ed] dark:bg-[#141418]"
          style={{
            width: '4.6%',
            height: '4.6%',
            boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.45), 0 0 0 1.5px rgba(255,255,255,0.4)',
          }}
        />
      </div>

      {/* Stationary Anisotropic Light Sheen */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background: isLightDisc
            ? 'conic-gradient(from -35deg at 50% 50%, rgba(255,255,255,0) 0deg, rgba(255,255,255,0.55) 26deg, rgba(255,255,255,0.05) 56deg, rgba(255,255,255,0) 115deg, rgba(255,255,255,0) 175deg, rgba(255,255,255,0.45) 208deg, rgba(255,255,255,0.04) 236deg, rgba(255,255,255,0) 305deg)'
            : undefined,
        }}
      >
        {!isLightDisc && <div className="vinyl-sheen h-full w-full rounded-full" />}
      </div>
    </div>
  );
};
