import React from 'react';
import { X, Play, Shuffle, Heart, Trash2, Pause } from 'lucide-react';
import { Album, Track } from '../types';
import { AlbumArtwork } from './AlbumArtwork';
import { formatTime } from '../utils/storage';

interface AlbumDetailModalProps {
  album: Album | null;
  currentTrackId: string;
  isPlaying: boolean;
  favorites: string[];
  onClose: () => void;
  onPlayTrack: (album: Album, track: Track) => void;
  onShufflePlay: (album: Album) => void;
  onToggleFavorite: (trackId: string) => void;
  onDeleteCustomAlbum?: (albumId: string) => void;
}

export const AlbumDetailModal: React.FC<AlbumDetailModalProps> = ({
  album,
  currentTrackId,
  isPlaying,
  favorites,
  onClose,
  onPlayTrack,
  onShufflePlay,
  onToggleFavorite,
  onDeleteCustomAlbum,
}) => {
  if (!album) return null;

  const totalDuration = album.tracks.reduce((sum, t) => sum + t.duration, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalles del álbum ${album.title}`}
    >
      {/* Blurred album-tinted backdrop */}
      <div
        className="absolute inset-0 bg-neutral-900/35 backdrop-blur-xl transition-opacity dark:bg-black/60"
        onClick={onClose}
      />

      {/* Modal Card matching Video 00:04 */}
      <div
        className="animate-modal-in relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] bg-white/90 shadow-[0_32px_90px_rgba(0,0,0,0.28)] backdrop-blur-2xl md:flex-row dark:bg-[#19191f]/92"
        style={{
          border: '1px solid rgba(255,255,255,0.4)',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-neutral-900/8 text-neutral-700 transition-colors hover:bg-neutral-900/15 dark:bg-white/10 dark:text-neutral-200 dark:hover:bg-white/20"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left Column: Square Artwork + Play / Shuffle */}
        <div
          className="flex shrink-0 flex-col items-center justify-center p-6 text-center md:w-[44%] md:p-9"
          style={{
            background: `linear-gradient(160deg, ${album.ambientFrom} 0%, transparent 100%)`,
          }}
        >
          <div className="aspect-square w-48 overflow-hidden rounded-xl shadow-[0_24px_50px_rgba(0,0,0,0.22)] sm:w-60 md:w-full md:max-w-[270px]">
            <AlbumArtwork album={album} className="h-full w-full" />
          </div>

          <h2 className="mt-5 font-editorial text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
            {album.title}
          </h2>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            {album.artist} · {album.year}
          </p>

          <div className="mt-5 flex w-full max-w-[270px] items-center gap-2.5">
            <button
              type="button"
              onClick={() => onPlayTrack(album, album.tracks[0])}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] dark:bg-white dark:text-neutral-900"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Reproducir
            </button>
            <button
              type="button"
              onClick={() => onShufflePlay(album)}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-neutral-900/8 px-4 py-2.5 text-xs font-semibold text-neutral-900 transition-colors hover:bg-neutral-900/14 dark:bg-white/12 dark:text-white dark:hover:bg-white/20"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Aleatorio
            </button>
          </div>

          {album.isCustom && onDeleteCustomAlbum && (
            <button
              type="button"
              onClick={() => {
                onDeleteCustomAlbum(album.id);
                onClose();
              }}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar de mi biblioteca
            </button>
          )}
        </div>

        {/* Right Column: Clean Numbered Tracklist */}
        <div className="flex flex-1 flex-col overflow-y-auto p-6 md:p-9 md:pl-4 no-scrollbar">
          <div className="mb-3 flex items-center justify-between border-b border-neutral-900/10 pb-2.5 pr-8 text-xs text-neutral-500 dark:border-white/10 dark:text-neutral-400">
            <span>
              {album.tracks.length} {album.tracks.length === 1 ? 'pista' : 'pistas'}
              {totalDuration > 0 ? ` · ${formatTime(totalDuration)}` : ''}
            </span>
            <span>{album.recordLabel}</span>
          </div>

          <div className="flex-1 divide-y divide-neutral-900/[0.06] dark:divide-white/[0.07]">
            {album.tracks.map((track) => {
              const isCurrent = track.id === currentTrackId;
              const isFav = favorites.includes(track.id);

              return (
                <div
                  key={track.id}
                  className={`group flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-neutral-900/[0.04] dark:hover:bg-white/[0.05] ${
                    isCurrent ? 'bg-neutral-900/[0.05] dark:bg-white/[0.06]' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPlayTrack(album, track)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                  >
                    <span className="font-mono-num flex w-6 shrink-0 items-center justify-center text-xs text-neutral-400">
                      {isCurrent && isPlaying ? (
                        <Pause className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                      ) : (
                        String(track.number).padStart(2, '0')
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`truncate text-sm font-semibold ${
                          isCurrent
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-neutral-900 dark:text-neutral-100'
                        }`}
                      >
                        {track.title}
                        {track.subtitle ? (
                          <span className="font-normal text-neutral-500"> ({track.subtitle})</span>
                        ) : null}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(track.id)}
                    aria-label={isFav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:text-rose-500"
                  >
                    <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                  </button>

                  <span className="font-mono-num w-14 shrink-0 text-right text-xs text-neutral-500 dark:text-neutral-400">
                    {track.duration > 0
                      ? formatTime(track.duration)
                      : track.source === 'spotify'
                        ? 'Spotify'
                        : 'YouTube'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-6 text-[11px] text-neutral-400 dark:text-neutral-500">
            © {album.year} {album.recordLabel}
          </div>
        </div>
      </div>
    </div>
  );
};
