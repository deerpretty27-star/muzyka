import React from 'react';
import { HardDrive, Music2, PlayCircle } from 'lucide-react';
import { MediaSource } from '../types';

interface EmptyLibraryStateProps {
  onAddMusic: (tab: MediaSource) => void;
}

export const EmptyLibraryState: React.FC<EmptyLibraryStateProps> = ({ onAddMusic }) => {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-5 pt-16 pb-28 text-center">
      {/* Sculptural waiting vinyl silhouette */}
      <div className="relative mb-8 flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52">
        <div
          className="vinyl-grooves absolute inset-0 rounded-full opacity-90 shadow-[0_24px_60px_rgba(0,0,0,0.28)]"
        />
        <div className="vinyl-sheen pointer-events-none absolute inset-0 rounded-full" />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-neutral-100 shadow-inner dark:bg-neutral-800">
          <div className="h-3.5 w-3.5 rounded-full bg-[var(--canvas)] shadow-inner" />
        </div>
      </div>

      <h1 className="font-editorial max-w-md text-balance text-3xl font-semibold tracking-tight text-neutral-900 sm:text-4xl dark:text-neutral-100">
        Tu estantería está lista
      </h1>
      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">
        Añade tus propios álbumes y canciones desde tu dispositivo, o pega enlaces de Spotify y
        YouTube Music para escucharlos en tu tocadiscos 3D.
      </p>

      {/* Three clear direct source actions */}
      <div className="mt-7 flex w-full max-w-lg flex-col items-stretch justify-center gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={() => onAddMusic('local')}
          className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-neutral-900 px-5 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98] dark:bg-white dark:text-neutral-900"
        >
          <HardDrive className="h-4 w-4" />
          Desde mi dispositivo
        </button>

        <button
          type="button"
          onClick={() => onAddMusic('spotify')}
          className="tactile-btn inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-xs font-semibold text-neutral-900 dark:text-neutral-100"
        >
          <Music2 className="h-4 w-4 text-[#1DB954]" />
          Spotify
        </button>

        <button
          type="button"
          onClick={() => onAddMusic('youtube')}
          className="tactile-btn inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-xs font-semibold text-neutral-900 dark:text-neutral-100"
        >
          <PlayCircle className="h-4 w-4 text-[#FF0033]" />
          YouTube Music
        </button>
      </div>
    </div>
  );
};
