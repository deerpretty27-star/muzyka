import React, { useState, useRef } from 'react';
import { Album, ShelfFilter, Track } from '../../types';
import { AlbumArtwork } from '../AlbumArtwork';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { formatTime } from '../../utils/storage';

interface ShelfCarouselViewProps {
  albums: Album[];
  currentAlbumId: string;
  currentTrackId: string;
  isPlaying: boolean;
  onSelectAlbum: (album: Album) => void;
  onPlayTrack: (album: Album, track: Track) => void;
}

export const ShelfCarouselView: React.FC<ShelfCarouselViewProps> = ({
  albums,
  currentAlbumId,
  currentTrackId,
  isPlaying,
  onSelectAlbum,
  onPlayTrack,
}) => {
  const [filter, setFilter] = useState<ShelfFilter>('albums');
  const [activeIndex, setActiveIndex] = useState(() => {
    const idx = albums.findIndex((a) => a.id === currentAlbumId);
    return idx >= 0 ? idx : Math.min(2, albums.length - 1);
  });

  const wheelLock = useRef(0);
  const pointerStartX = useRef<number | null>(null);

  const stepIndex = (delta: number) => {
    setActiveIndex((prev) => Math.max(0, Math.min(albums.length - 1, prev + delta)));
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (filter !== 'albums') return;
    const now = Date.now();
    if (now - wheelLock.current < 130) return;
    const primary = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(primary) > 16) {
      wheelLock.current = now;
      stepIndex(primary > 0 ? 1 : -1);
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (pointerStartX.current === null) return;
    const diff = pointerStartX.current - e.clientX;
    if (Math.abs(diff) > 42) {
      stepIndex(diff > 0 ? 1 : -1);
    }
    pointerStartX.current = null;
  };

  const activeAlbum = albums[activeIndex] || albums[0];
  const allTracks = albums.flatMap((album) =>
    album.tracks.map((track) => ({ album, track }))
  );

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden pt-16 pb-20 transition-colors duration-700 md:pb-6 md:pl-16"
      style={{
        background: `radial-gradient(ellipse at 50% 45%, ${activeAlbum?.ambientFrom ?? '#f6f5f2'} 0%, var(--canvas) 72%)`,
      }}
      onWheel={handleWheel}
    >
      {/* Top Centered Segmented Toggle matching Video 00:03 ("Álbumes | Pistas") */}
      <div className="z-20 flex w-full items-center justify-center px-4 pt-3">
        <div
          className="vinyl-glass flex items-center gap-1 rounded-full p-1"
          role="tablist"
          aria-label="Cambiar entre álbumes y pistas"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'albums'}
            onClick={() => setFilter('albums')}
            className={`whitespace-nowrap shrink-0 rounded-full px-5 py-1.5 text-xs font-semibold transition-all ${
              filter === 'albums'
                ? 'bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
            }`}
          >
            Álbumes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'tracks'}
            onClick={() => setFilter('tracks')}
            className={`whitespace-nowrap shrink-0 rounded-full px-5 py-1.5 text-xs font-semibold transition-all ${
              filter === 'tracks'
                ? 'bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
            }`}
          >
            Pistas
          </button>
        </div>
      </div>

      {filter === 'albums' ? (
        <div
          className="relative flex flex-1 flex-col items-center justify-center select-none"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          {/* Left / Right Nav Arrows */}
          <button
            type="button"
            onClick={() => stepIndex(-1)}
            disabled={activeIndex === 0}
            aria-label="Anterior"
            className="tactile-btn absolute left-4 top-1/2 z-30 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-neutral-800 disabled:opacity-25 md:flex dark:text-neutral-100"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => stepIndex(1)}
            disabled={activeIndex === albums.length - 1}
            aria-label="Siguiente"
            className="tactile-btn absolute right-4 top-1/2 z-30 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-neutral-800 disabled:opacity-25 md:flex dark:text-neutral-100"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          {/* 3D Standing Sleeve Shelf matching Video 00:02–00:03 */}
          <div className="perspective-1600 relative flex h-[min(56vw,390px)] w-full items-center justify-center">
            {albums.map((album, index) => {
              const offset = index - activeIndex;
              const absOffset = Math.abs(offset);
              const isCurrent = offset === 0;

              if (absOffset > 5) return null;

              // Tight book-spine standing tilt on left & right, active album pops out cleanly
              const xOffset =
                offset === 0
                  ? 0
                  : offset > 0
                    ? 190 + (offset - 1) * 76
                    : -190 + (offset + 1) * 76;

              const rotateY = offset === 0 ? 0 : offset > 0 ? -52 : 52;
              const zOffset = isCurrent ? 120 : -absOffset * 28;
              const scale = isCurrent ? 1.06 : Math.max(0.84, 0.94 - absOffset * 0.025);
              const opacity = absOffset > 4 ? 0 : Math.max(0.45, 1 - absOffset * 0.11);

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
                  style={{
                    transform: `translate3d(${xOffset}px, 0px, ${zOffset}px) rotateY(${rotateY}deg) scale(${scale})`,
                    zIndex: 60 - absOffset,
                    opacity,
                    transition: 'transform 460ms cubic-bezier(0.16, 1, 0.3, 1), opacity 320ms ease',
                  }}
                  className="preserve-3d group absolute flex h-[min(52vw,330px)] w-[min(52vw,330px)] cursor-pointer focus-visible:outline-none"
                  aria-label={`${album.title} de ${album.artist}`}
                >
                  {/* Visible Spine Strip on side sleeves */}
                  <div
                    className="flex h-full w-6 shrink-0 flex-col items-center justify-between overflow-hidden py-3 text-[9px] font-semibold tracking-[0.06em]"
                    style={{
                      backgroundColor: album.spineBg,
                      color: album.spineText,
                    }}
                  >
                    <span
                      className="max-h-[82%] truncate whitespace-nowrap"
                      style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                    >
                      {album.title} · {album.artist}
                    </span>
                  </div>

                  {/* Sleeve Front Cover */}
                  <div
                    className="relative h-full flex-1 overflow-hidden rounded-r-[4px]"
                    style={{
                      boxShadow: isCurrent
                        ? '0 28px 60px rgba(0,0,0,0.28), 0 8px 18px rgba(0,0,0,0.12)'
                        : '0 14px 28px rgba(0,0,0,0.2)',
                    }}
                  >
                    <AlbumArtwork album={album} className="h-full w-full" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Ground reflection shadow */}
          <div
            className="pointer-events-none h-5 w-[min(70vw,480px)] rounded-[100%] opacity-25 blur-xl"
            style={{ backgroundColor: activeAlbum?.accentColor ?? '#111' }}
          />

          {/* Active Album Summary & Quick Open */}
          {activeAlbum && (
            <div className="mt-5 flex flex-col items-center gap-2 px-4 text-center">
              <h2 className="font-editorial text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
                {activeAlbum.title}
              </h2>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                {activeAlbum.artist} · {activeAlbum.genre} · {activeAlbum.year}
              </p>
              <div className="mt-1 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onPlayTrack(activeAlbum, activeAlbum.tracks[0])}
                  className="inline-flex items-center gap-2 rounded-full bg-neutral-900 px-5 py-2 text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] dark:bg-white dark:text-neutral-900"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Reproducir
                </button>
                <button
                  type="button"
                  onClick={() => onSelectAlbum(activeAlbum)}
                  className="tactile-btn rounded-full px-5 py-2 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                >
                  Ver pistas
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Clean Track Directory View */
        <div className="mx-auto mt-5 w-full max-w-3xl flex-1 overflow-y-auto px-4 pb-8 no-scrollbar">
          <div className="divide-y divide-neutral-900/[0.06] dark:divide-white/[0.07]">
            {allTracks.map(({ album, track }) => {
              const active = track.id === currentTrackId;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onPlayTrack(album, track)}
                  className={`flex w-full items-center gap-3.5 rounded-xl px-3 py-3 text-left transition-colors hover:bg-neutral-900/[0.04] dark:hover:bg-white/[0.05] ${
                    active ? 'bg-neutral-900/[0.06] dark:bg-white/[0.07]' : ''
                  }`}
                >
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md shadow-sm">
                    <AlbumArtwork album={album} compact className="h-full w-full" />
                    {active && isPlaying && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <div className="flex h-3.5 items-end gap-[2px]">
                          <span className="eq-bar h-full w-[2.5px] rounded-full bg-white" />
                          <span
                            className="eq-bar h-full w-[2.5px] rounded-full bg-white"
                            style={{ animationDelay: '0.25s' }}
                          />
                          <span
                            className="eq-bar h-full w-[2.5px] rounded-full bg-white"
                            style={{ animationDelay: '0.5s' }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-sm font-semibold ${
                        active ? 'text-rose-600 dark:text-rose-400' : 'text-neutral-900 dark:text-neutral-100'
                      }`}
                    >
                      {track.title}
                      {track.subtitle ? (
                        <span className="font-normal text-neutral-500"> ({track.subtitle})</span>
                      ) : null}
                    </div>
                    <div className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                      {album.artist} · {album.title}
                    </div>
                  </div>
                  <span className="font-mono-num shrink-0 text-xs text-neutral-500 dark:text-neutral-400">
                    {track.duration > 0
                      ? formatTime(track.duration)
                      : track.source === 'spotify'
                        ? 'Spotify'
                        : 'YouTube'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
