import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Heart,
  Disc3,
  Volume2,
  VolumeX,
  Radio,
  Music2,
  PlayCircle,
  Palette,
} from 'lucide-react';
import { Album, Track, TurntableLayout, VinylCustomization, VinylStyle } from '../../types';
import { VinylDisc } from '../VinylDisc';
import { Tonearm } from '../Tonearm';
import { AlbumArtwork } from '../AlbumArtwork';
import { VinylCustomizerPopover } from '../VinylCustomizerPopover';
import { formatTime } from '../../utils/storage';

interface TurntableViewProps {
  album: Album;
  track: Track;
  isPlaying: boolean;
  progress: number;
  currentTime: number;
  volume: number;
  crackleEnabled: boolean;
  isFavorite: boolean;
  vinylStyle: VinylStyle;
  vinylCustomization: VinylCustomization;
  layout: TurntableLayout;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleFavorite: () => void;
  onChangeVinylStyle: (style: VinylStyle) => void;
  onChangeVinylCustomization: (next: VinylCustomization) => void;
  onChangeLayout: (layout: TurntableLayout) => void;
  onToggleCrackle: () => void;
  onChangeVolume: (vol: number) => void;
  onOpenAlbumDetail: (album: Album) => void;
  resolvingStream?: boolean;
}

export const TurntableView: React.FC<TurntableViewProps> = ({
  album,
  track,
  isPlaying,
  progress,
  currentTime,
  volume,
  crackleEnabled,
  isFavorite,
  vinylStyle,
  vinylCustomization,
  layout,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleFavorite,
  onChangeVinylStyle,
  onChangeVinylCustomization,
  onChangeLayout,
  onToggleCrackle,
  onChangeVolume,
  onOpenAlbumDetail,
  resolvingStream = false,
}) => {
  const [customizerOpen, setCustomizerOpen] = React.useState(false);
  const [playerSource, setPlayerSource] = React.useState<'full' | 'spotify'>('full');

  React.useEffect(() => {
    setPlayerSource('full');
  }, [track.id]);

  const isSleeve = layout === 'sleeve';
  const isStream = track.source === 'spotify' || track.source === 'youtube';
  const hasAltSpotify = Boolean(
    track.altEmbedUrl && track.embedUrl && track.altEmbedUrl !== track.embedUrl
  );
  const activeEmbedUrl =
    hasAltSpotify && playerSource === 'spotify' ? track.altEmbedUrl : track.embedUrl;
  const activeIsSpotify = Boolean(activeEmbedUrl && activeEmbedUrl.includes('open.spotify.com'));

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden pt-16 pb-24 transition-colors duration-700 md:pb-8 md:pl-16"
      style={{
        background: isSleeve
          ? `linear-gradient(145deg, ${album.ambientFrom} 0%, var(--canvas) 55%, ${album.ambientTo}55 100%)`
          : 'var(--canvas)',
      }}
    >
      {/* Top Minimal Turntable Style Controls */}
      <div className="z-20 flex flex-wrap items-center justify-center gap-2 px-4 pt-2">
        <div className="vinyl-glass flex items-center gap-1 rounded-full p-1">
          <button
            type="button"
            onClick={() => onChangeLayout('solo')}
            className={`whitespace-nowrap shrink-0 rounded-full px-3.5 py-1 text-[11px] font-semibold transition-all ${
              layout === 'solo'
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
            }`}
          >
            Tocadiscos
          </button>
          <button
            type="button"
            onClick={() => onChangeLayout('sleeve')}
            className={`whitespace-nowrap shrink-0 rounded-full px-3.5 py-1 text-[11px] font-semibold transition-all ${
              layout === 'sleeve'
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
            }`}
          >
            Funda + Vinilo
          </button>
        </div>

        <div className="vinyl-glass flex items-center gap-1 rounded-full p-1">
          {(
            [
              { id: 'classic', label: 'Clásico', pattern: 'classic' },
              { id: 'picture', label: 'Disco Foto', pattern: 'picture' },
              { id: 'translucent', label: 'Color', pattern: 'solid' },
            ] as const
          ).map((opt) => {
            const active =
              (opt.id === 'classic' && vinylCustomization.pattern === 'classic') ||
              (opt.id === 'picture' && vinylCustomization.pattern === 'picture') ||
              (opt.id === 'translucent' &&
                vinylCustomization.pattern !== 'classic' &&
                vinylCustomization.pattern !== 'picture');
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChangeVinylStyle(opt.id);
                  onChangeVinylCustomization({
                    ...vinylCustomization,
                    pattern: opt.pattern,
                  });
                }}
                className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                  active
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                    : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setCustomizerOpen((prev) => !prev)}
            title="Personalizar disco"
            aria-label="Personalizar disco de vinilo"
            className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
              customizerOpen
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
            }`}
          >
            <Palette className="h-3 w-3" />
            Disco
          </button>
        </div>
      </div>

      {/* Main Centered Turntable Stage */}
      <div className="relative flex flex-1 flex-col items-center justify-center gap-4 px-4">
        <div
          className={`relative flex items-center justify-center transition-all duration-500 ${
            isSleeve ? 'w-full max-w-[780px]' : 'w-full max-w-[520px]'
          }`}
        >
          {/* Optional Sliding Album Sleeve */}
          {isSleeve && (
            <button
              type="button"
              onClick={() => onOpenAlbumDetail(album)}
              aria-label={`Abrir detalles de ${album.title}`}
              className="group relative z-10 -mr-20 hidden aspect-square w-[min(40vw,310px)] shrink-0 overflow-hidden rounded-[6px] shadow-[0_26px_55px_rgba(0,0,0,0.24)] transition-transform duration-500 hover:-translate-x-2 sm:block md:-mr-24"
            >
              <AlbumArtwork album={album} className="h-full w-full" />
              <div className="pointer-events-none absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-black/25 to-transparent" />
            </button>
          )}

          {/* Vinyl Platter + Interactive Tonearm */}
          <div className="relative z-20 flex items-center justify-center">
            <div
              className="pointer-events-none absolute h-[104%] w-[104%] rounded-full border border-neutral-900/[0.04] dark:border-white/[0.06]"
              style={{
                background: 'radial-gradient(circle, transparent 60%, rgba(0,0,0,0.03) 100%)',
              }}
            />

            <VinylDisc
              album={album}
              track={track}
              isPlaying={isPlaying}
              vinylStyle={vinylStyle}
              customization={vinylCustomization}
              onClick={onTogglePlay}
              sizeClass={
                isStream
                  ? 'w-[min(62vw,290px)] h-[min(62vw,290px)] lg:w-[min(39vh,320px)] lg:h-[min(39vh,320px)]'
                  : isSleeve
                    ? 'w-[min(76vw,360px)] h-[min(76vw,360px)] sm:w-[min(44vw,380px)] sm:h-[min(44vw,380px)]'
                    : 'w-[min(78vw,420px)] h-[min(78vw,420px)] lg:w-[min(54vh,460px)] lg:h-[min(54vh,460px)]'
              }
            />

            <div
              className="pointer-events-none absolute z-30"
              style={{
                top: isSleeve ? '-6%' : '-8%',
                right: isSleeve ? '-12%' : '-14%',
                width: '32%',
                height: '78%',
              }}
            >
              <Tonearm
                isPlaying={isPlaying}
                progress={progress}
                onTogglePlay={onTogglePlay}
                className="h-full w-full"
              />
            </div>
          </div>
        </div>

        {/* Subtle live synced lyric line under the spinning vinyl */}
        {track.lyrics.length > 0 && (
          <div className="z-20 max-w-md px-4 text-center">
            <p className="truncate font-editorial text-sm font-medium text-neutral-700 transition-opacity duration-300 sm:text-base dark:text-neutral-200">
              {(() => {
                let idx = 0;
                for (let i = 0; i < track.lyrics.length; i++) {
                  if (currentTime >= track.lyrics[i].time) idx = i;
                  else break;
                }
                return track.lyrics[idx]?.text || '';
              })()}
            </p>
          </div>
        )}

        {/* Real Full-Length Player (+ optional official Spotify toggle) */}
        {isStream && (activeEmbedUrl || resolvingStream) && (
          <div className="z-20 flex w-full max-w-[440px] flex-col items-center gap-2">
            {hasAltSpotify && (
              <div className="vinyl-glass flex items-center gap-1 rounded-full p-0.5">
                <button
                  type="button"
                  onClick={() => setPlayerSource('full')}
                  className={`whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                    playerSource === 'full'
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                      : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
                  }`}
                >
                  Completa
                </button>
                <button
                  type="button"
                  onClick={() => setPlayerSource('spotify')}
                  className={`whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                    playerSource === 'spotify'
                      ? 'bg-[#1DB954] text-white'
                      : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
                  }`}
                >
                  Spotify
                </button>
              </div>
            )}

            <div className="w-full overflow-hidden rounded-2xl bg-neutral-900/5 shadow-lg backdrop-blur-md dark:bg-white/5">
              {resolvingStream && !activeEmbedUrl ? (
                <div className="flex h-[84px] items-center justify-center gap-2.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-900/20 border-t-neutral-900 dark:border-white/20 dark:border-t-white" />
                  <span>Buscando pista completa y letra...</span>
                </div>
              ) : activeIsSpotify && activeEmbedUrl ? (
                <iframe
                  key={activeEmbedUrl}
                  src={activeEmbedUrl}
                  width="100%"
                  height={
                    track.embedType === 'track' || activeEmbedUrl.includes('/embed/track/')
                      ? '80'
                      : '152'
                  }
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  title={`Reproductor de Spotify: ${track.title}`}
                  className="block rounded-2xl border-0"
                />
              ) : activeEmbedUrl ? (
                <iframe
                  key={activeEmbedUrl}
                  id="giro-yt-player"
                  src={
                    activeEmbedUrl.includes('enablejsapi=1')
                      ? activeEmbedUrl
                      : `${activeEmbedUrl}${activeEmbedUrl.includes('?') ? '&' : '?'}enablejsapi=1`
                  }
                  width="100%"
                  height="152"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  title={`Reproductor completo: ${track.title}`}
                  className="block rounded-2xl border-0"
                />
              ) : null}
            </div>
          </div>
        )}
        {/* Floating Vinyl Disc Customizer Popover (only changes the disc, never the sleeve) */}
        {customizerOpen && (
          <div className="fixed bottom-24 left-4 z-40 md:bottom-24 md:left-24">
            <VinylCustomizerPopover
              isOpen={customizerOpen}
              value={vinylCustomization}
              onChange={onChangeVinylCustomization}
              onClose={() => setCustomizerOpen(false)}
            />
          </div>
        )}
      </div>

      {/* Bottom Minimal Track Metadata + Tactile Pill Buttons */}
      <div className="z-20 mx-auto flex w-full max-w-5xl flex-col gap-3 px-6 sm:px-8">
        {/* Progress Scrubber for local files */}
        {!isStream && (
          <div className="flex items-center gap-3">
            <span className="font-mono-num w-9 text-[11px] text-neutral-500 dark:text-neutral-400">
              {formatTime(currentTime)}
            </span>
            <div className="relative flex flex-1 items-center">
              <input
                type="range"
                min={0}
                max={Math.max(1, track.duration)}
                step={0.5}
                value={currentTime}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Progreso de la pista"
                className="h-1 w-full cursor-pointer appearance-none rounded-full bg-neutral-900/12 accent-neutral-900 dark:bg-white/15 dark:accent-white"
              />
            </div>
            <span className="font-mono-num w-9 text-right text-[11px] text-neutral-500 dark:text-neutral-400">
              {formatTime(track.duration)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onOpenAlbumDetail(album)}
              className="group block max-w-full text-left"
            >
              <div className="truncate text-lg font-bold tracking-tight text-neutral-900 group-hover:underline sm:text-xl dark:text-neutral-100">
                {track.title}
              </div>
              <div className="flex items-center gap-1.5 truncate text-xs font-medium text-neutral-500 sm:text-sm dark:text-neutral-400">
                {track.source === 'spotify' && <Music2 className="h-3.5 w-3.5 shrink-0 text-[#1DB954]" />}
                {track.source === 'youtube' && (
                  <PlayCircle className="h-3.5 w-3.5 shrink-0 text-[#FF0033]" />
                )}
                <span className="truncate">
                  {album.artist} · {album.recordLabel}
                </span>
              </div>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!isStream && (
              <button
                type="button"
                onClick={onToggleCrackle}
                title={crackleEnabled ? 'Desactivar sonido de aguja' : 'Activar sonido de aguja'}
                aria-label="Alternar sonido de vinilo"
                className={`tactile-btn hidden h-10 w-10 items-center justify-center rounded-full sm:flex ${
                  crackleEnabled
                    ? 'text-neutral-900 dark:text-amber-300'
                    : 'text-neutral-400 dark:text-neutral-500'
                }`}
              >
                <Radio className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              className="tactile-btn flex h-10 w-10 items-center justify-center rounded-full text-neutral-700 dark:text-neutral-200"
            >
              <Heart
                className={`h-4 w-4 transition-colors ${
                  isFavorite ? 'fill-rose-500 text-rose-500' : ''
                }`}
              />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Pista anterior"
              className="tactile-btn flex h-10 w-12 items-center justify-center rounded-full text-neutral-900 dark:text-neutral-100"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pausar giro' : 'Activar giro'}
              className="tactile-btn flex h-10 w-14 items-center justify-center rounded-full text-neutral-900 dark:text-neutral-100"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Siguiente pista"
              className="tactile-btn flex h-10 w-12 items-center justify-center rounded-full text-neutral-900 dark:text-neutral-100"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>

            {!isStream && (
              <button
                type="button"
                onClick={() => onChangeVolume(volume > 0 ? 0 : 0.75)}
                aria-label={volume > 0 ? 'Silenciar' : 'Activar volumen'}
                className="tactile-btn hidden h-10 w-10 items-center justify-center rounded-full text-neutral-700 md:flex dark:text-neutral-200"
              >
                {volume > 0 ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4 text-neutral-400" />
                )}
              </button>
            )}

            <div
              className="hidden items-center gap-1.5 pl-2 text-[11px] font-medium text-neutral-500 xl:flex dark:text-neutral-400"
              aria-hidden="true"
            >
              <Disc3 className={`h-3.5 w-3.5 ${isPlaying ? 'animate-spin' : ''}`} />
              <span>33⅓ RPM</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
