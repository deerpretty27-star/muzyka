import { parseBlob } from 'music-metadata';
import { LyricLine } from '../types';

export interface ParsedLocalTrackMeta {
  title: string;
  artist: string;
  album: string;
  year?: number;
  genre?: string;
  duration: number;
  coverDataUrl?: string;
  lyrics: LyricLine[];
  lyricsRaw?: string;
  hasSyncedLyrics: boolean;
}

export interface OnlineEnrichResponse {
  title?: string;
  artist?: string;
  album?: string;
  year?: number;
  genre?: string;
  coverUrl?: string;
  duration?: number;
  syncedLyrics?: string;
  plainLyrics?: string;
}

/**
 * Cleans up a filename like "02 - Artist Name - Song Title (Official Video).mp3"
 */
export function parseFilename(filename: string): { artist: string; title: string } {
  const withoutExt = filename.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt
    .replace(/^\d{1,3}[\s._-]+/, '') // strip leading track number
    .replace(/\([^)]*(official|audio|video|lyric|lyrics|visualizer|hd|4k|hq|mv|remaster)[^)]*\)/gi, '')
    .replace(/\[[^\]]*(official|audio|video|lyric|lyrics|visualizer|hd|4k|hq|mv|remaster)[^\]]*\]/gi, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const parts = cleaned.split(/\s+-\s+|\s+–\s+|\s+—\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim(),
      title: parts.slice(1).join(' - ').trim(),
    };
  }
  return { artist: '', title: cleaned };
}

/**
 * Parses standard LRC synced lyrics ("[00:12.34] Verse text") into LyricLine[].
 */
export function parseLrcLyrics(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const timeRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const rawLine of lrc.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const matches = [...trimmed.matchAll(timeRegex)];
    if (!matches.length) continue;

    const text = trimmed.replace(timeRegex, '').trim();
    if (!text) continue;

    for (const m of matches) {
      const mins = parseInt(m[1], 10);
      const secs = parseInt(m[2], 10);
      const msRaw = m[3] || '0';
      const ms = parseInt(msRaw.padEnd(3, '0').slice(0, 3), 10);
      const time = mins * 60 + secs + ms / 1000;
      lines.push({ time, text });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

/**
 * Converts plain lyrics into evenly spaced LyricLine[] so they scroll smoothly.
 */
export function parsePlainLyrics(plain: string, duration = 0): LyricLine[] {
  const rows = plain
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!rows.length) return [];

  const step = duration > 20 ? (duration * 0.88) / rows.length : 5;
  return rows.map((text, idx) => ({
    time: Math.round(idx * step * 10) / 10,
    text,
  }));
}

export function buildLyricsFromResponse(
  data: { syncedLyrics?: string; plainLyrics?: string },
  duration = 0
): { lyrics: LyricLine[]; lyricsRaw: string; hasSyncedLyrics: boolean } {
  if (data.syncedLyrics) {
    const parsed = parseLrcLyrics(data.syncedLyrics);
    if (parsed.length > 0) {
      return {
        lyrics: parsed,
        lyricsRaw: parsed.map((l) => l.text).join('\n'),
        hasSyncedLyrics: true,
      };
    }
  }
  if (data.plainLyrics) {
    const parsed = parsePlainLyrics(data.plainLyrics, duration);
    if (parsed.length > 0) {
      return {
        lyrics: parsed,
        lyricsRaw: data.plainLyrics,
        hasSyncedLyrics: false,
      };
    }
  }
  return { lyrics: [], lyricsRaw: '', hasSyncedLyrics: false };
}

function uint8ToDataUrl(data: Uint8Array, mime: string): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < data.length; i += chunkSize) {
    const sub = data.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return `data:${mime || 'image/jpeg'};base64,${btoa(binary)}`;
}

/**
 * Reads duration reliably via HTMLAudioElement as fallback.
 */
export function measureAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    audio.src = url;
  });
}

/**
 * Extracts embedded ID3/MP4/FLAC/OGG metadata, artwork & lyrics directly from a local audio file.
 */
export async function readLocalFileMetadata(file: File): Promise<ParsedLocalTrackMeta> {
  const fromName = parseFilename(file.name);
  let title = fromName.title;
  let artist = fromName.artist;
  let album = '';
  let year: number | undefined;
  let genre: string | undefined;
  let duration = 0;
  let coverDataUrl: string | undefined;
  let lyrics: LyricLine[] = [];
  let lyricsRaw = '';
  let hasSyncedLyrics = false;

  try {
    const metadata = await parseBlob(file);
    const common = metadata.common;

    if (common.title?.trim()) title = common.title.trim();
    if (common.artist?.trim()) artist = common.artist.trim();
    if (common.album?.trim()) album = common.album.trim();
    if (common.year && common.year > 1900 && common.year < 2100) year = common.year;
    if (common.genres && common.genres[0]?.trim()) genre = common.genres[0].trim();
    if (metadata.format.duration && Number.isFinite(metadata.format.duration)) {
      duration = metadata.format.duration;
    }

    if (common.picture && common.picture.length > 0) {
      const pic = common.picture[0];
      if (pic.data && pic.data.length > 0 && pic.data.length < 4_500_000) {
        coverDataUrl = uint8ToDataUrl(pic.data, pic.format);
      }
    }

    if (common.lyrics && common.lyrics.length > 0) {
      const first = common.lyrics[0] as unknown;
      if (typeof first === 'string' && first.trim()) {
        const res = buildLyricsFromResponse(
          first.includes('[') && /\[\d{1,2}:\d{2}/.test(first)
            ? { syncedLyrics: first }
            : { plainLyrics: first },
          duration
        );
        lyrics = res.lyrics;
        lyricsRaw = res.lyricsRaw;
        hasSyncedLyrics = res.hasSyncedLyrics;
      } else if (first && typeof first === 'object') {
        const lObj = first as { text?: string; syncText?: { timestamp: number; text: string }[] };
        if (Array.isArray(lObj.syncText) && lObj.syncText.length > 0) {
          lyrics = lObj.syncText
            .filter((s) => s.text?.trim())
            .map((s) => ({ time: s.timestamp / 1000, text: s.text.trim() }));
          lyricsRaw = lyrics.map((l) => l.text).join('\n');
          hasSyncedLyrics = lyrics.length > 0;
        } else if (lObj.text?.trim()) {
          const res = buildLyricsFromResponse(
            /\[\d{1,2}:\d{2}/.test(lObj.text)
              ? { syncedLyrics: lObj.text }
              : { plainLyrics: lObj.text },
            duration
          );
          lyrics = res.lyrics;
          lyricsRaw = res.lyricsRaw;
          hasSyncedLyrics = res.hasSyncedLyrics;
        }
      }
    }
  } catch {
    // Some codecs/browsers might skip parseBlob; fallback smoothly to filename + duration
  }

  if (!duration) {
    duration = await measureAudioDuration(file);
  }

  return {
    title,
    artist,
    album,
    year,
    genre,
    duration,
    coverDataUrl,
    lyrics,
    lyricsRaw,
    hasSyncedLyrics,
  };
}

/**
 * Fetches official info, high-res cover art & real synced lyrics from /api/enrich-track.
 */
export async function enrichTrackOnline(params: {
  title: string;
  artist?: string;
  album?: string;
  duration?: number;
}): Promise<OnlineEnrichResponse | null> {
  try {
    const res = await fetch('/api/enrich-track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) return null;
    return (await res.json()) as OnlineEnrichResponse;
  } catch {
    return null;
  }
}

/**
 * Full automatic pipeline: reads embedded tags + enriches missing metadata, cover & synced lyrics online.
 */
export async function autoDetectTrackData(file: File): Promise<ParsedLocalTrackMeta> {
  const local = await readLocalFileMetadata(file);
  const online = await enrichTrackOnline({
    title: local.title,
    artist: local.artist,
    album: local.album,
    duration: local.duration,
  });

  if (!online) return local;

  const mergedDuration = local.duration || online.duration || 0;
  let lyrics = local.lyrics;
  let lyricsRaw = local.lyricsRaw || '';
  let hasSyncedLyrics = local.hasSyncedLyrics;

  // Prefer synced lyrics if we didn't have synced lyrics embedded
  if (!hasSyncedLyrics && (online.syncedLyrics || online.plainLyrics)) {
    const fromOnline = buildLyricsFromResponse(online, mergedDuration);
    if (fromOnline.lyrics.length > 0 && (fromOnline.hasSyncedLyrics || lyrics.length === 0)) {
      lyrics = fromOnline.lyrics;
      lyricsRaw = fromOnline.lyricsRaw;
      hasSyncedLyrics = fromOnline.hasSyncedLyrics;
    }
  }

  return {
    title: local.title || online.title || file.name.replace(/\.[^/.]+$/, ''),
    artist: local.artist || online.artist || 'Mi colección',
    album: local.album || online.album || '',
    year: local.year || online.year,
    genre: local.genre || online.genre,
    duration: mergedDuration,
    coverDataUrl: local.coverDataUrl || online.coverUrl,
    lyrics,
    lyricsRaw,
    hasSyncedLyrics,
  };
}
