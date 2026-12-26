import React, { useState, useRef } from 'react';
import { Album } from '../../types';
import { AlbumArtwork } from '../AlbumArtwork';
import { ChevronUp, ChevronDown } from 'lucide-react';

interface VerticalStackViewProps {
  albums: Album[];
  currentAlbumId: string;
  onSelectAlbum: (album: Album) => void;
  onQuickPlay: (album: Album) => void;
}

export const VerticalStackView: React.FC<VerticalStackViewProps> = ({
  albums,
  currentAlbumId,
  onSelectAlbum,
}) => {
  const [activeIndex, setActiveIndex] = useState(() => {
    const idx = albums.findIndex((a) => a.id === currentAlbumId);
    return idx >= 0 ? idx : Math.min(2, albums.length - 1);
  });
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const wheelLock = useRef(0);
  const touchStartY = useRef<number | null>(null);

  const stepIndex = (delta: number) => {
    setActiveIndex((prev) => Math.max(0, Math.min(albums.length - 1, prev + delta)));
  };

  const handleWheel = (e: React.WheelEvent) => {
    const now = Date.now();
    if (now - wheelLock.current < 130) return;
    if (Math.abs(e.deltaY) > 16) {
      wheelLock.current = now;
      stepIndex(e.deltaY > 0 ? 1 : -1);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const diff = touchStartY.current - e.changedTouches[0].clientY;
    if (Math.abs(diff) > 36) {
      stepIndex(diff > 0 ? 1 : -1);
    }
    touchStartY.current = null;
  };

  const focusedIdx = hoveredIndex ?? activeIndex;
  const activeAlbum = albums[focusedIdx] || albums[0];

  return (
    <div
      className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-4 pt-16 pb-20 transition-colors duration-700 md:pb-8 md:pl-20"
      style={{
        background: `radial-gradient(ellipse at 50% 42%, ${activeAlbum?.ambientFrom ?? '#f6f5f2'} 0%, var(--canvas) 75%)`,
      }}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Subtle ambient side controls for desktop ergonomics */}
      <div className="pointer-events-none fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-2 md:flex">
        <button
          type="button"
          onClick={() => stepIndex(-1)}
          disabled={activeIndex === 0}
          aria-label="Álbum anterior"
          className="pointer-events-auto tactile-btn flex h-10 w-10 items-center justify-center rounded-full text-neutral-700 disabled:opacity-30 dark:text-neutral-200"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => stepIndex(1)}
          disabled={activeIndex === albums.length - 1}
          aria-label="Álbum siguiente"
          className="pointer-events-auto tactile-btn flex h-10 w-10 items-center justify-center rounded-full text-neutral-700 disabled:opacity-30 dark:text-neutral-200"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      {/* Left quiet editorial index on large screens */}
      <div className="pointer-events-none fixed left-24 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-1 lg:flex">
        <div className="font-mono-num text-xs text-neutral-500 dark:text-neutral-400">
          {String(focusedIdx + 1).padStart(2, '0')} / {String(albums.length).padStart(2, '0')}
        </div>
        <h2 className="mt-1 max-w-[210px] font-editorial text-2xl font-semibold leading-tight text-neutral-900 dark:text-neutral-100">
          {activeAlbum?.title}
        </h2>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          {activeAlbum?.artist} · {activeAlbum?.year}
        </p>
      </div>

      {/* Vertical 3D Crate-Digging Stack matching Video 00:00–00:01 */}
      <div className="perspective-1600 relative flex h-[min(68vh,560px)] w-full max-w-[440px] items-center justify-center">
        {albums.map((album, index) => {
          const offset = index - activeIndex;
          const isCurrent = index === activeIndex;
          const isHovered = index === hoveredIndex;
          const absOffset = Math.abs(offset);

          if (absOffset > 5) return null;

          // Match the stacked tilted vinyl sleeve geometry from the video
          const spacing = 58;
          const yPos =
            offset * spacing +
            (isHovered && !isCurrent ? (offset < 0 ? -18 : 18) : 0) +
            (offset > 0 ? 18 : offset < 0 ? -14 : 0);
          const rotateX = isCurrent
            ? -22
            : isHovered
              ? -36
              : offset < 0
                ? -64
                : -58;
          const translateZ = isCurrent ? 70 : isHovered ? 35 : -absOffset * 26;
          const scale = isCurrent ? 1.04 : Math.max(0.84, 1 - absOffset * 0.035);
          const opacity = absOffset > 4 ? 0 : Math.max(0.35, 1 - absOffset * 0.14);

          return (
            <button
              key={album.id}
              type="button"
              onClick={() => {
                if (isCurrent) {
                  onSelectAlbum(album);
                } else {
                  setActiveIndex(index);
                }
              }}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
              style={{
                transform: `translate3d(0, ${yPos}px, ${translateZ}px) rotateX(${rotateX}deg) scale(${scale})`,
                zIndex: 50 - absOffset + (isHovered ? 10 : 0),
                opacity,
                transition: 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1), opacity 320ms ease',
              }}
              className="group absolute w-[88%] max-w-[360px] origin-bottom cursor-pointer rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 dark:focus-visible:ring-white"
              aria-label={`Abrir álbum ${album.title} de ${album.artist}`}
            >
              {/* Top Spine Edge visible like real vinyl crate */}
              <div
                className="flex h-6 w-full items-center justify-between px-3 text-[10px] font-semibold tracking-[0.06em] shadow-sm"
                style={{
                  backgroundColor: album.spineBg,
                  color: album.spineText,
                  borderTopLeftRadius: '3px',
                  borderTopRightRadius: '3px',
                }}
              >
                <span className="truncate pr-2">{album.title}</span>
                <span className="shrink-0 opacity-75">{album.artist}</span>
              </div>

              {/* Sleeve Front Artwork */}
              <div
                className="relative aspect-square w-full overflow-hidden rounded-b-[4px]"
                style={{
                  boxShadow: isCurrent
                    ? '0 28px 50px rgba(0,0,0,0.28), 0 6px 14px rgba(0,0,0,0.14)'
                    : '0 14px 28px rgba(0,0,0,0.2)',
                }}
              >
                <AlbumArtwork album={album} className="h-full w-full" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Mobile / compact active album caption */}
      <div className="mt-4 flex flex-col items-center text-center lg:hidden">
        <button
          type="button"
          onClick={() => onSelectAlbum(activeAlbum)}
          className="text-sm font-semibold text-neutral-900 dark:text-neutral-100"
        >
          {activeAlbum?.title}
        </button>
        <div className="text-xs text-neutral-500 dark:text-neutral-400">
          {activeAlbum?.artist} · {activeAlbum?.tracks.length} pistas
        </div>
      </div>

      {/* Quiet hint */}
      <div className="pointer-events-none mt-3 hidden text-xs text-neutral-500/80 dark:text-neutral-400/80 lg:block">
        Desliza para explorar · Pulsa el álbum al frente para ver sus pistas
      </div>
    </div>
  );
};
