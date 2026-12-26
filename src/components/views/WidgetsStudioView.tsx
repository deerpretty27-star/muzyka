import React, { useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, Check } from 'lucide-react';
import { Album, Track, VinylCustomization, VinylStyle } from '../../types';
import { AlbumArtwork } from '../AlbumArtwork';
import { VinylDisc } from '../VinylDisc';
import { Tonearm } from '../Tonearm';

interface WidgetsStudioViewProps {
  album: Album;
  track: Track;
  isPlaying: boolean;
  progress: number;
  vinylStyle: VinylStyle;
  vinylCustomization?: VinylCustomization;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onChangeVinylStyle: (style: VinylStyle) => void;
}

type WidgetTheme = 'album' | 'light' | 'dark' | 'pastel';

export const WidgetsStudioView: React.FC<WidgetsStudioViewProps> = ({
  album,
  track,
  isPlaying,
  progress,
  vinylStyle,
  vinylCustomization,
  onTogglePlay,
  onPrev,
  onNext,
  onChangeVinylStyle,
}) => {
  const [theme, setTheme] = useState<WidgetTheme>('album');
  const [selectedNotice, setSelectedNotice] = useState<string | null>(null);

  const surfaceStyle: React.CSSProperties =
    theme === 'album'
      ? {
          background: `linear-gradient(135deg, ${album.ambientFrom} 0%, ${album.ambientTo} 100%)`,
          color: '#1b161a',
        }
      : theme === 'dark'
        ? {
            background: 'linear-gradient(135deg, #23232a 0%, #141419 100%)',
            color: '#f5f4f8',
          }
        : theme === 'pastel'
          ? {
              background: 'linear-gradient(135deg, #fce7f3 0%, #e0e7ff 100%)',
              color: '#1e1b2e',
            }
          : {
              background: '#ffffff',
              color: '#171618',
            };

  const handlePinWidget = (name: string) => {
    setSelectedNotice(name);
    window.setTimeout(() => setSelectedNotice(null), 2200);
  };

  return (
    <div
      className="relative h-full w-full overflow-y-auto px-4 pt-20 pb-24 no-scrollbar transition-colors duration-700 sm:px-8 md:pb-12 md:pl-20"
      style={{
        background: `linear-gradient(160deg, #ede9fe 0%, ${album.ambientFrom} 48%, #fce7f3 100%)`,
      }}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center">
        {/* Heading matching MD Vinyl 3.0 Widgets Studio (Video 00:11–00:12) */}
        <div className="text-center">
          <h1 className="font-editorial text-3xl font-semibold text-neutral-900 sm:text-4xl">
            Widgets de Vinilo
          </h1>
          <p className="mt-1.5 text-sm text-neutral-700/80">
            El vinilo hace girar tu pantalla. Todos los widgets están sincronizados en vivo.
          </p>
        </div>

        {/* Theme & Vinyl Controls */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <div className="vinyl-glass flex items-center gap-1 rounded-full p-1">
            {(
              [
                { id: 'album', label: 'Color del álbum' },
                { id: 'pastel', label: 'Pastel' },
                { id: 'light', label: 'Claro' },
                { id: 'dark', label: 'Oscuro' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={`whitespace-nowrap shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  theme === opt.id
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-700 hover:text-neutral-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="vinyl-glass flex items-center gap-1 rounded-full p-1">
            {(
              [
                { id: 'classic', label: 'Clásico' },
                { id: 'picture', label: 'Foto' },
                { id: 'translucent', label: 'Color' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeVinylStyle(opt.id)}
                className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                  vinylStyle === opt.id
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-700 hover:text-neutral-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {selectedNotice && (
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            Diseño «{selectedNotice}» listo para usar
          </div>
        )}

        {/* Featured Wide Widget (Matches Video 00:11 hero card) */}
        <div
          style={surfaceStyle}
          className="relative mt-8 flex w-full max-w-[540px] items-center justify-between gap-4 overflow-hidden rounded-[28px] p-5 shadow-[0_24px_60px_rgba(24,20,38,0.16)] sm:p-6"
        >
          <div className="z-10 flex min-w-0 flex-1 flex-col justify-between gap-4">
            <div className="aspect-square w-28 overflow-hidden rounded-2xl shadow-lg sm:w-32">
              <AlbumArtwork album={album} compact className="h-full w-full" />
            </div>
            <div>
              <div className="truncate text-base font-bold sm:text-lg">{track.title}</div>
              <div className="truncate text-xs opacity-70">{album.artist}</div>
            </div>
          </div>

          <div className="relative z-10 flex flex-col items-end gap-4">
            <div className="relative h-32 w-32 sm:h-36 sm:w-36">
              <VinylDisc
                album={album}
                track={track}
                isPlaying={isPlaying}
                vinylStyle={vinylStyle}
                customization={vinylCustomization}
                sizeClass="h-full w-full"
                showCenterText={false}
                onClick={onTogglePlay}
              />
              <div
                className="pointer-events-none absolute"
                style={{ top: '-10%', right: '-14%', width: '38%', height: '85%' }}
              >
                <Tonearm isPlaying={isPlaying} progress={progress} />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Anterior"
                className="flex h-8 w-8 items-center justify-center rounded-full opacity-80 transition-opacity hover:opacity-100"
              >
                <SkipBack className="h-4 w-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-current/15 transition-transform active:scale-95"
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
                aria-label="Siguiente"
                className="flex h-8 w-8 items-center justify-center rounded-full opacity-80 transition-opacity hover:opacity-100"
              >
                <SkipForward className="h-4 w-4 fill-current" />
              </button>
            </div>
          </div>
        </div>

        {/* Home-Screen Grid Pair (Matches Video 00:12 iPad layout) */}
        <div className="mt-6 grid w-full max-w-[540px] grid-cols-2 gap-4">
          {/* Square Mini Vinyl Widget */}
          <button
            type="button"
            onClick={() => handlePinWidget('Vinilo Cuadrado')}
            style={surfaceStyle}
            className="group flex aspect-square flex-col items-center justify-between rounded-[26px] p-4 text-left shadow-[0_18px_40px_rgba(24,20,38,0.12)] transition-transform hover:-translate-y-1"
          >
            <div className="relative h-28 w-28 sm:h-32 sm:w-32">
              <VinylDisc
                album={album}
                track={track}
                isPlaying={isPlaying}
                vinylStyle="picture"
                sizeClass="h-full w-full"
                interactive={false}
              />
              <div
                className="pointer-events-none absolute"
                style={{ top: '-10%', right: '-14%', width: '36%', height: '82%' }}
              >
                <Tonearm isPlaying={isPlaying} progress={progress} />
              </div>
            </div>
            <div className="w-full">
              <div className="truncate text-xs font-bold">{track.title}</div>
              <div className="truncate text-[11px] opacity-65">{album.artist}</div>
            </div>
          </button>

          {/* Compact Control Deck Widget */}
          <div
            style={surfaceStyle}
            className="flex aspect-square flex-col justify-between rounded-[26px] p-4 shadow-[0_18px_40px_rgba(24,20,38,0.12)]"
          >
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg shadow">
                <AlbumArtwork album={album} compact className="h-full w-full" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold">{track.title}</div>
                <div className="truncate text-[11px] opacity-65">{album.title}</div>
              </div>
            </div>

            <div className="h-1 w-full overflow-hidden rounded-full bg-current/15">
              <div
                className="h-full rounded-full bg-current transition-all duration-300"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Anterior"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-current/10 transition-transform active:scale-95"
              >
                <SkipBack className="h-3.5 w-3.5 fill-current" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-current/15 transition-transform active:scale-95"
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
                aria-label="Siguiente"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-current/10 transition-transform active:scale-95"
              >
                <SkipForward className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
