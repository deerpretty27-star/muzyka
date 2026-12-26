import { Album, CustomAlbumRecord, LyricLine } from '../types';

const DB_NAME = 'giro-vinilo-db';
const STORE_NAME = 'custom-albums';
const DB_VERSION = 1;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function parseLyricsText(raw?: string): LyricLine[] {
  if (!raw || !raw.trim()) return [];
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.map((text, idx) => ({
    time: idx * 8,
    text,
  }));
}

export async function saveCustomAlbumRecord(record: CustomAlbumRecord): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteCustomAlbumRecord(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateCustomTrackData(
  albumId: string,
  trackId: string,
  updates: {
    lyrics?: LyricLine[];
    lyricsText?: string;
    hasSyncedLyrics?: boolean;
    embedUrl?: string;
    altEmbedUrl?: string;
    coverDataUrl?: string;
    artist?: string;
    albumTitle?: string;
    genre?: string;
    year?: number;
    duration?: number;
  }
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(albumId);
    getReq.onsuccess = () => {
      const rec = getReq.result as CustomAlbumRecord | undefined;
      if (!rec) {
        resolve();
        return;
      }
      if (updates.coverDataUrl && !rec.coverDataUrl) {
        rec.coverDataUrl = updates.coverDataUrl;
      }
      if (updates.artist) rec.artist = updates.artist;
      if (updates.albumTitle) rec.title = updates.albumTitle;
      if (updates.genre) rec.genre = updates.genre;
      if (updates.year) rec.year = updates.year;

      rec.tracks = rec.tracks.map((t) => {
        if (t.id !== trackId) return t;
        return {
          ...t,
          duration:
            typeof updates.duration === 'number' && updates.duration > 0
              ? updates.duration
              : t.duration,
          lyrics: updates.lyrics ?? t.lyrics,
          lyricsText: updates.lyricsText ?? t.lyricsText,
          hasSyncedLyrics: updates.hasSyncedLyrics ?? t.hasSyncedLyrics,
          embedUrl: updates.embedUrl ?? t.embedUrl,
          altEmbedUrl: updates.altEmbedUrl ?? t.altEmbedUrl,
        };
      });

      store.put(rec);
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadCustomAlbums(): Promise<Album[]> {
  try {
    const db = await openDB();
    const records: CustomAlbumRecord[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });

    return records
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((rec) => {
        const source = rec.source || 'local';
        const recordLabel =
          source === 'spotify'
            ? 'Spotify'
            : source === 'youtube'
              ? 'YouTube Music'
              : 'Dispositivo local';

        const album: Album = {
          id: rec.id,
          title: rec.title,
          artist: rec.artist,
          year: rec.year,
          genre: rec.genre || recordLabel,
          recordLabel,
          spineLabel: `${rec.artist.toUpperCase()} · ${rec.title.toUpperCase()}`,
          spineBg: rec.accentColor,
          spineText: '#ffffff',
          accentColor: rec.accentColor,
          secondaryColor: '#1f1e24',
          ambientFrom: `${rec.accentColor}26`,
          ambientTo: `${rec.accentColor}52`,
          labelBg: `${rec.accentColor}38`,
          labelText: '#1c1b1f',
          vinylColor: rec.vinylColor || rec.accentColor,
          source,
          coverImageUrl: rec.coverDataUrl,
          isCustom: true,
          tracks: rec.tracks.map((t, idx) => ({
            id: t.id,
            albumId: rec.id,
            number: idx + 1,
            title: t.title,
            duration: t.duration || 0,
            source: t.source || source,
            audioUrl: t.audioBlob ? URL.createObjectURL(t.audioBlob) : undefined,
            embedUrl: t.embedUrl,
            altEmbedUrl: t.altEmbedUrl,
            sourceUrl: t.sourceUrl,
            embedType: t.embedType,
            externalId: t.externalId,
            lyrics:
              Array.isArray(t.lyrics) && t.lyrics.length > 0
                ? t.lyrics
                : parseLyricsText(t.lyricsText),
            hasSyncedLyrics: Boolean(t.hasSyncedLyrics),
            isCustom: true,
          })),
        };
        return album;
      });
  } catch {
    return [];
  }
}

export function loadPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`giro-vinilo:${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function savePref<T>(key: string, value: T): void {
  try {
    localStorage.setItem(`giro-vinilo:${key}`, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
