import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Search,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { Album, Track } from '../../types';
import { AlbumArtwork } from '../AlbumArtwork';
import { formatTime } from '../../utils/storage';

interface LyricsImmersiveViewProps {
  album: Album;
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  lyricsOffset: number;
  isFavorite: boolean;
  fetchingLyrics?: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onChangeLyricsOffset: (delta: number) => void;
  onResetLyricsOffset: () => void;
  onToggleFavorite: () => void;
  onFetchLyrics?: () => void;
}

export const LyricsImmersiveView: React.FC<LyricsImmersiveViewProps> = ({
  album,
  track,
  isPlaying,
  currentTime,
  lyricsOffset,
  isFavorite,
  fetchingLyrics = false,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onChangeLyricsOffset,
  onResetLyricsOffset,
  onToggleFavorite,
  onFetchLyrics,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const userScrollingUntilRef = useRef<number>(0);
  const [followMode, setFollowMode] = useState(true);

  const effectiveTime = currentTime + lyricsOffset;

  let activeLineIndex = 0;
  for (let i = 0; i < track.lyrics.length; i++) {
    if (effectiveTime >= track.lyrics[i].time) {
      activeLineIndex = i;
    } else {
      break;
    }
  }

  // Smoothly keep the active lyric centered like Apple Music / Spotify
  useEffect(() => {
    if (!track.lyrics.length || !followMode) return;
    if (Date.now() < userScrollingUntilRef.current) return;

    const el = lineRefs.current[activeLineIndex];
    if (el) {
      el.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeLineIndex, track.id, track.lyrics.length, followMode]);

  // Reset refs when track changes
  useEffect(() => {
    lineRefs.current = [];
    setFollowMode(true);
    userScrollingUntilRef.current = 0;
  }, [track.id]);

  const handleManualScroll = () => {
    userScrollingUntilRef.current = Date.now() + 3500;
  };

  const nextLineTime =
    track.lyrics[activeLineIndex + 1]?.time ??
    (track.duration > 0 ? track.duration : track.lyrics[activeLineIndex]?.time + 6);
  const activeStart = track.lyrics[activeLineIndex]?.time ?? 0;
  const lineSpan = Math.max(0.5, nextLineTime - activeStart);
  const lineProgress = Math.max(0, Math.min(1, (effectiveTime - activeStart) / lineSpan));

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden pt-16 pb-24 text-white transition-all duration-1000 md:pb-8 md:pl-16"
      style={{
        background: `linear-gradient(160deg, ${album.accentColor} 0%, #3d161b 54%, #140c10 100%)`,
      }}
    >
      <div
        className="pointer-events-none absolute -left-24 top-1/4 h-96 w-96 rounded-full opacity-35 blur-3xl"
        style={{ backgroundColor: album.vinylColor }}
      />
      <div
        className="pointer-events-none absolute -right-24 bottom-1/4 h-96 w-96 rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: album.secondaryColor }}
      />

      {/* Top mini song header */}
      <div className="z-10 mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-6 pt-3 sm:px-10">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg shadow-lg ring-1 ring-white/20">
            <AlbumArtwork album={album} compact className="h-full w-full" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold tracking-tight text-white">
              {track.title}
            </h2>
            <p className="truncate text-xs text-white/75">
              {album.artist}
              {track.lyrics.length > 0 && (
                <>
                  {' · '}
                  {track.hasSyncedLyrics ? 'Letra sincronizada' : 'Sincronía estimada'}
                </>
              )}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {onFetchLyrics && track.lyrics.length > 0 && !track.hasSyncedLyrics && (
            <button
              type="button"
              onClick={onFetchLyrics}
              disabled={fetchingLyrics}
              title="Buscar versión con tiempos exactos"
              className="hidden h-9 items-center gap-1.5 rounded-full bg-white/12 px-3 text-[11px] font-semibold text-white/90 backdrop-blur-md transition-colors hover:bg-white/22 disabled:opacity-50 sm:inline-flex"
            >
              {fetchingLyrics ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Mejorar sincronía
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20"
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Center Auto-Scrolling Synced Lyrics Stage */}
      <div
        ref={scrollContainerRef}
        onWheel={handleManualScroll}
        onTouchMove={handleManualScroll}
        className="z-10 mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-6 py-10 no-scrollbar sm:px-10"
        style={{
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)',
        }}
      >
        {track.lyrics.length > 0 ? (
          <div className="space-y-6 py-[22vh] sm:space-y-7">
            {track.lyrics.map((line, index) => {
              const isActive = index === activeLineIndex;
              const isPast = index < activeLineIndex;
              const distance = Math.abs(index - activeLineIndex);

              return (
                <button
                  key={`${line.time}-${index}`}
                  ref={(el) => {
                    lineRefs.current[index] = el;
                  }}
                  type="button"
                  onClick={() => {
                    userScrollingUntilRef.current = 0;
                    setFollowMode(true);
                    onSeek(Math.max(0, line.time - lyricsOffset));
                  }}
                  style={{
                    transformOrigin: 'left center',
                    transform: isActive ? 'scale(1.03)' : 'scale(0.985)',
                    filter:
                      isActive || distance <= 1
                        ? 'none'
                        : `blur(${Math.min(1.4, (distance - 1) * 0.45)}px)`,
                  }}
                  className={`block w-full text-left font-editorial text-[clamp(1.45rem,3.6vw,2.7rem)] leading-[1.22] transition-all duration-300 ease-out ${
                    isActive
                      ? 'font-semibold text-white opacity-100'
                      : isPast
                        ? 'text-white/40 hover:text-white/80 hover:blur-none'
                        : 'text-white/35 hover:text-white/80 hover:blur-none'
                  }`}
                >
                  <span>{line.text}</span>
                  {isActive && isPlaying && (
                    <span className="mt-2 block h-[2px] w-full max-w-[160px] overflow-hidden rounded-full bg-white/15">
                      <span
                        className="block h-full rounded-full bg-white/80 transition-transform duration-150"
                        style={{
                          transform: `scaleX(${lineProgress})`,
                          transformOrigin: 'left',
                        }}
                      />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="font-editorial text-2xl font-semibold text-white/95 sm:text-3xl">
              {track.title}
            </p>
            <p className="mt-2 max-w-sm text-sm text-white/70">
              {fetchingLyrics
                ? 'Buscando letra sincronizada automáticamente...'
                : 'Aún no se encontró la letra para esta canción.'}
            </p>
            {onFetchLyrics && (
              <button
                type="button"
                onClick={onFetchLyrics}
                disabled={fetchingLyrics}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25 disabled:opacity-60"
              >
                {fetchingLyrics ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                {fetchingLyrics ? 'Buscando...' : 'Buscar letra e información'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Scrubber, Offset Nudge & Minimal White Controls */}
      <div className="z-10 mx-auto flex w-full max-w-3xl flex-col gap-2.5 px-6 sm:px-10">
        {(track.source === 'local' || track.duration > 0) && (
          <div className="flex items-center gap-3">
            <span className="font-mono-num w-9 text-[11px] text-white/75">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(1, track.duration)}
              step={0.1}
              value={currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Posición de la canción"
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-white/25 accent-white"
            />
            <span className="font-mono-num w-9 text-right text-[11px] text-white/75">
              {formatTime(track.duration)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          {/* Fine-tune timing offset control so any file aligns perfectly */}
          <div className="flex items-center gap-1 rounded-full bg-white/10 p-0.5 text-[11px] backdrop-blur-md">
            <button
              type="button"
              onClick={() => onChangeLyricsOffset(-0.5)}
              aria-label="Atrasar letra medio segundo"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/80 hover:bg-white/15 hover:text-white"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onResetLyricsOffset}
              title="Restablecer ajuste de sincronía"
              className="font-mono-num px-1.5 text-[10px] font-medium text-white/90"
            >
              {lyricsOffset === 0
                ? 'Sync'
                : `${lyricsOffset > 0 ? '+' : ''}${lyricsOffset.toFixed(1)}s`}
            </button>
            <button
              type="button"
              onClick={() => onChangeLyricsOffset(0.5)}
              aria-label="Adelantar letra medio segundo"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/80 hover:bg-white/15 hover:text-white"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Pista anterior"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-transform hover:bg-white/20 active:scale-95"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              className="flex h-13 w-13 items-center justify-center rounded-full bg-white text-neutral-900 shadow-xl transition-transform hover:scale-105 active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="ml-0.5 h-5 w-5 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Siguiente pista"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-transform hover:bg-white/20 active:scale-95"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>

          {/* Right spacer keeps transport centered on tablet/desktop */}
          <div className="hidden w-[96px] justify-end sm:flex">
            {track.lyrics.length > 0 && (
              <span className="font-mono-num text-[11px] text-white/60">
                {String(activeLineIndex + 1).padStart(2, '0')}/{String(track.lyrics.length).padStart(2, '0')}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
