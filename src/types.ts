export type ViewMode = 'stack' | 'shelf' | 'turntable' | 'split' | 'lyrics' | 'widgets';

export type VinylStyle = 'classic' | 'picture' | 'translucent';

export type VinylPattern =
  | 'classic'
  | 'marble'
  | 'clear'
  | 'solid'
  | 'splatter'
  | 'split'
  | 'picture';

export interface VinylCustomization {
  pattern: VinylPattern;
  color: string;
  secondaryColor: string;
  opacity: number; // 0.55 .. 1
}

export type TurntableLayout = 'solo' | 'sleeve';

export type ShelfFilter = 'albums' | 'tracks';

export type MediaSource = 'local' | 'spotify' | 'youtube';

export type EmbedType = 'track' | 'album' | 'playlist' | 'video';

export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface Track {
  id: string;
  albumId: string;
  number: number;
  title: string;
  subtitle?: string;
  duration: number; // seconds
  source: MediaSource;
  audioUrl?: string; // blob URL for local files
  embedUrl?: string; // Primary playable embed URL (full stream for Spotify links)
  altEmbedUrl?: string; // Secondary official Spotify embed URL
  sourceUrl?: string; // original share URL
  embedType?: EmbedType;
  externalId?: string;
  lyrics: LyricLine[];
  hasSyncedLyrics?: boolean;
  isCustom?: boolean;
}

export interface Album {
  id: string;
  title: string;
  artist: string;
  year: number;
  genre: string;
  recordLabel: string;
  spineLabel: string;
  spineBg: string;
  spineText: string;
  accentColor: string;
  secondaryColor: string;
  ambientFrom: string;
  ambientTo: string;
  labelBg: string;
  labelText: string;
  vinylColor: string;
  source: MediaSource;
  coverImageUrl?: string;
  tracks: Track[];
  isCustom?: boolean;
}

export interface CustomTrackRecord {
  id: string;
  title: string;
  duration: number;
  source: MediaSource;
  audioBlob?: Blob;
  mimeType?: string;
  embedUrl?: string;
  altEmbedUrl?: string;
  sourceUrl?: string;
  embedType?: EmbedType;
  externalId?: string;
  lyricsText?: string;
  lyrics?: LyricLine[];
  hasSyncedLyrics?: boolean;
}

export interface CustomAlbumRecord {
  id: string;
  title: string;
  artist: string;
  year: number;
  genre: string;
  source: MediaSource;
  accentColor: string;
  vinylColor: string;
  coverDataUrl?: string;
  tracks: CustomTrackRecord[];
  createdAt: number;
}
