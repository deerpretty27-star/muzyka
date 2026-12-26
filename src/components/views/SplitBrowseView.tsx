import React, { useState } from 'react';
import { Album, Track } from '../../types';
import { AlbumArtwork } from '../AlbumArtwork';
import { Play, Pause } from 'lucide-react';
import { formatTime } from '../../utils/storage';

interface SplitBrowseViewProps {
  albums: Album[];
  currentAlbumId: string;
  currentTrackId: string;
  isPlaying: boolean;
  onSelectAlbum: (album: Album) => void;
  onPlayTrack: (album: Album, track: Track) => void;
}

export const SplitBrowseView: React.FC<SplitBrowseViewProps> = ({
  albums,
  currentAlbumId,
  currentTrackId,
  isPlaying,
  onSelectAlbum,
  onPlayTrack,
}) => {
  const [focusedAlbumId, setFocusedAlbumId] = useState<string>(currentAlbumId || albums[0]?.id);
  const focusedAlbum = albums.find((a) => a.id === focusedAlbumId) || albums[0];

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden pt-16 pb-20 transition-all duration-700 md:flex-row md:pb-0 md:pl-16"
      style={{
        background: `linear-gradient(115deg, ${focusedAlbum.ambientFrom} 0%, ${focusedAlbum.ambientTo}85 52%, ${focusedAlbum.ambientFrom} 100%)`,
      }}
    >
      {/* Left Half: Overlapping Tilted Cascading Album Stack matching Video 00:07–00:08 */}
      <div className="relative h-[44%] w-full overflow-y-auto px-4 py-6 no-scrollbar md:h-full md:w-[46%] md:py-10">
        <div className="mx-auto flex max-w-[380px] flex-col items-center pb-12">
          {albums.map((album, index) => {
            const isFocused = album.id === focusedAlbum.id;
            const isPlayingThis = album.id === currentAlbumId && isPlaying;
            // Subtle alternating fan rotation like the video
            const tilt = index % 2 === 0 ? -4 : 3.5;

            return (
              <button
                key={album.id}
                type="button"
                onClick={() => {
                  setFocusedAlbumId(album.id);
                  onSelectAlbum(album);
                }}
                onMouseEnter={() => setFocusedAlbumId(album.id)}
                style={{
                  transform: `rotate(${isFocused ? 0 : tilt}deg) scale(${isFocused ? 1.04 : 0.96})`,
                  zIndex: isFocused ? 30 : 10 + index,
                  marginTop: index === 0 ? 0 : '-26px',
                  boxShadow: isFocused
                    ? `0 28px 50px ${album.accentColor}40, 0 10px 22px rgba(0,0,0,0.22)`
                    : '0 14px 28px rgba(0,0,0,0.18)',
                  transition: 'transform 340ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 340ms ease',
                }}
                className="group relative aspect-square w-[min(62vw,270px)] shrink-0 overflow-hidden rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 dark:focus-visible:ring-white md:w-[min(32vw,285px)]"
                aria-label={`Explorar ${album.title} de ${album.artist}`}
              >
                <AlbumArtwork album={album} className="h-full w-full" />
                {isPlayingThis && (
                  <div className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow-md">
                    <Pause className="h-3.5 w-3.5 fill-current" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Half: Typographic Scrolling List with Hairline Dividers matching Video 00:07–00:08 */}
      <div className="flex h-[56%] w-full flex-col overflow-y-auto px-6 py-4 no-scrollbar md:h-full md:w-[54%] md:px-10 md:py-12">
        <div className="mx-auto w-full max-w-xl pb-16">
          <div className="mb-4 flex items-baseline justify-between border-b border-neutral-900/10 pb-3 dark:border-white/10">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-neutral-900 md:text-3xl dark:text-neutral-900">
                {focusedAlbum.title}
              </h2>
              <p className="mt-0.5 text-sm text-neutral-700/80">
                {focusedAlbum.artist} · {focusedAlbum.genre} · {focusedAlbum.year}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onPlayTrack(focusedAlbum, focusedAlbum.tracks[0])}
              className="tactile-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-neutral-900"
              aria-label={`Reproducir ${focusedAlbum.title}`}
            >
              <Play className="ml-0.5 h-4 w-4 fill-current" />
            </button>
          </div>

          {/* Focused Album Tracks */}
          <div className="mb-8 divide-y divide-neutral-900/10">
            {focusedAlbum.tracks.map((track) => {
              const active = track.id === currentTrackId;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onPlayTrack(focusedAlbum, track)}
                  className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition-opacity hover:opacity-75"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="font-mono-num w-5 text-xs text-neutral-700/70">
                      {String(track.number).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`truncate text-base font-semibold ${
                          active ? 'text-rose-700 underline decoration-rose-500/40 underline-offset-4' : 'text-neutral-900'
                        }`}
                      >
                        {track.title}
                        {track.subtitle ? (
                          <span className="font-normal text-neutral-700/70"> ({track.subtitle})</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num shrink-0 text-xs text-neutral-700/70">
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

          {/* Full Catalog Index right below like the video scrolling list */}
          <div className="space-y-1">
            {albums.map((album) => {
              const selected = album.id === focusedAlbum.id;
              return (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => setFocusedAlbumId(album.id)}
                  className={`flex w-full items-baseline justify-between border-b border-neutral-900/[0.07] py-3.5 text-left transition-all ${
                    selected
                      ? 'translate-x-1 opacity-100'
                      : 'opacity-55 hover:opacity-90'
                  }`}
                >
                  <div className="min-w-0 pr-4">
                    <div className="truncate text-lg font-semibold text-neutral-900">
                      {album.title}
                    </div>
                    <div className="truncate text-xs text-neutral-800/75">
                      {album.artist}
                    </div>
                  </div>
                  <span className="font-mono-num shrink-0 text-xs text-neutral-800/70">
                    {album.year}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
