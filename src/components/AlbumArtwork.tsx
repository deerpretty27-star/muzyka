import React from 'react';
import { Album } from '../types';

interface AlbumArtworkProps {
  album: Album;
  className?: string;
  compact?: boolean;
}

export const AlbumArtwork: React.FC<AlbumArtworkProps> = ({
  album,
  className = '',
  compact = false,
}) => {
  if (album.coverImageUrl) {
    return (
      <div className={`relative overflow-hidden bg-neutral-200 dark:bg-neutral-800 ${className}`}>
        <img
          src={album.coverImageUrl}
          alt={`Portada de ${album.title} de ${album.artist}`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          draggable={false}
        />
        <div className="sleeve-gloss pointer-events-none absolute inset-0" />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden p-[9%] text-white select-none ${className}`}
      style={{
        background: `linear-gradient(145deg, ${album.accentColor} 0%, ${album.secondaryColor} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 200 200"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle cx="132" cy="84" r="62" fill="none" stroke="white" strokeWidth="1" />
        <circle cx="132" cy="84" r="44" fill="none" stroke="white" strokeWidth="1" />
        <circle cx="132" cy="84" r="18" fill="white" opacity="0.25" />
      </svg>

      <div className="relative z-10 flex items-center justify-between text-[0.55em] font-semibold tracking-[0.18em] text-white/75 uppercase">
        <span>{album.recordLabel}</span>
        <span>{album.year}</span>
      </div>

      <div className="relative z-10 mt-auto">
        <div className="line-clamp-2 font-editorial text-[1.35em] font-semibold leading-[1.05] tracking-tight text-white">
          {album.title}
        </div>
        {!compact && (
          <div className="mt-1 truncate text-[0.65em] font-medium text-white/80">
            {album.artist}
          </div>
        )}
      </div>

      <div className="sleeve-gloss pointer-events-none absolute inset-0" />
    </div>
  );
};
