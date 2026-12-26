import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  Image as ImageIcon,
  Music,
  HardDrive,
  Music2,
  PlayCircle,
  Search,
  Loader2,
  Link2,
  Check,
} from 'lucide-react';
import { CustomAlbumRecord, EmbedType, LyricLine, MediaSource } from '../types';
import {
  autoDetectTrackData,
  buildLyricsFromResponse,
  enrichTrackOnline,
  ParsedLocalTrackMeta,
  parseLrcLyrics,
  parsePlainLyrics,
} from '../utils/trackMetadata';

interface UploadModalProps {
  isOpen: boolean;
  initialTab?: MediaSource;
  onClose: () => void;
  onSaveAlbum: (record: CustomAlbumRecord) => Promise<void>;
}

interface ResolvedTrackEntry {
  title: string;
  artist: string;
  duration: number;
  externalId?: string;
  embedUrl?: string;
  altEmbedUrl?: string;
  syncedLyrics?: string;
  plainLyrics?: string;
}

interface ResolvedPreview {
  source: 'spotify' | 'youtube';
  embedType: EmbedType;
  externalId: string;
  embedUrl: string;
  altEmbedUrl?: string;
  sourceUrl: string;
  title: string;
  artist: string;
  album?: string;
  year?: number;
  genre?: string;
  duration?: number;
  coverUrl?: string;
  syncedLyrics?: string;
  plainLyrics?: string;
  tracks?: ResolvedTrackEntry[];
}

interface LocalTrackItem {
  file: File;
  meta: ParsedLocalTrackMeta;
}

const VINYL_COLORS = [
  { label: 'Rosa', hex: '#ef86ba' },
  { label: 'Lima', hex: '#7ac70c' },
  { label: 'Celeste', hex: '#3b95e8' },
  { label: 'Ámbar', hex: '#d97b38' },
  { label: 'Carmesí', hex: '#c92338' },
  { label: 'Lavanda', hex: '#9c6ed6' },
];

function clientFallbackParse(rawUrl: string): ResolvedPreview | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.hostname === 'open.spotify.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      const filtered = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts;
      const type = filtered[0];
      const id = filtered[1];
      if (id && (type === 'track' || type === 'album' || type === 'playlist')) {
        return {
          source: 'spotify',
          embedType: type,
          externalId: id,
          embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator`,
          sourceUrl: `https://open.spotify.com/${type}/${id}`,
          title: 'Música de Spotify',
          artist: 'Spotify',
        };
      }
    }
    const host = parsed.hostname.replace(/^www\./, '');
    if (['youtube.com', 'music.youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
      if (host === 'youtu.be') {
        const id = parsed.pathname.split('/').filter(Boolean)[0];
        if (id) {
          return {
            source: 'youtube',
            embedType: 'video',
            externalId: id,
            embedUrl: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`,
            sourceUrl: `https://www.youtube.com/watch?v=${id}`,
            title: 'Pista de YouTube Music',
            artist: 'YouTube Music',
            coverUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          };
        }
      }
      const v = parsed.searchParams.get('v');
      if (v) {
        return {
          source: 'youtube',
          embedType: 'video',
          externalId: v,
          embedUrl: `https://www.youtube.com/embed/${v}?autoplay=1&rel=0`,
          sourceUrl: `https://www.youtube.com/watch?v=${v}`,
          title: 'Pista de YouTube Music',
          artist: 'YouTube Music',
          coverUrl: `https://i.ytimg.com/vi/${v}/hqdefault.jpg`,
        };
      }
      const list = parsed.searchParams.get('list');
      if (list) {
        return {
          source: 'youtube',
          embedType: 'playlist',
          externalId: list,
          embedUrl: `https://www.youtube.com/embed/videoseries?list=${list}&autoplay=1`,
          sourceUrl: `https://www.youtube.com/playlist?list=${list}`,
          title: 'Playlist de YouTube Music',
          artist: 'YouTube Music',
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  initialTab = 'local',
  onClose,
  onSaveAlbum,
}) => {
  const [tab, setTab] = useState<MediaSource>(initialTab);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [genre, setGenre] = useState<string>('');
  const [vinylColor, setVinylColor] = useState(VINYL_COLORS[0].hex);
  const [coverDataUrl, setCoverDataUrl] = useState<string | undefined>(undefined);
  const [lyricsText, setLyricsText] = useState('');
  const [syncedLyricsRef, setSyncedLyricsRef] = useState<LyricLine[]>([]);

  const [localItems, setLocalItems] = useState<LocalTrackItem[]>([]);
  const [detecting, setDetecting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [linkUrl, setLinkUrl] = useState('');
  const [resolving, setResolving] = useState(false);
  const [resolved, setResolved] = useState<ResolvedPreview | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setError(null);
      if (initialTab === 'spotify') setVinylColor('#1DB954');
      if (initialTab === 'youtube') setVinylColor('#e11d48');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const resetForm = () => {
    setTitle('');
    setArtist('');
    setYear(new Date().getFullYear());
    setGenre('');
    setCoverDataUrl(undefined);
    setLyricsText('');
    setSyncedLyricsRef([]);
    setLocalItems([]);
    setDetecting(false);
    setStatusMessage(null);
    setLinkUrl('');
    setResolved(null);
    setError(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAudioSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setError(null);
    setDetecting(true);
    setStatusMessage(
      files.length === 1
        ? 'Leyendo archivo y buscando portada, información y letra...'
        : `Analizando ${files.length} canciones y buscando sus letras e información...`
    );

    try {
      const detectedList: LocalTrackItem[] = [];
      for (const file of files) {
        const meta = await autoDetectTrackData(file);
        detectedList.push({ file, meta });
      }

      setLocalItems((prev) => [...prev, ...detectedList]);

      // Auto-populate album card from the first detected track
      const first = detectedList[0]?.meta;
      if (first) {
        if (!title) {
          setTitle(files.length > 1 && first.album ? first.album : first.album || first.title);
        }
        if (!artist && first.artist) setArtist(first.artist);
        if (first.year) setYear(first.year);
        if (!genre && first.genre) setGenre(first.genre);
        if (!coverDataUrl && first.coverDataUrl) setCoverDataUrl(first.coverDataUrl);
        if (!lyricsText && first.lyricsRaw) {
          setLyricsText(first.lyricsRaw);
          setSyncedLyricsRef(first.lyrics);
        }
      }

      const withLyricsCount = detectedList.filter((i) => i.meta.lyrics.length > 0).length;
      const syncedCount = detectedList.filter((i) => i.meta.hasSyncedLyrics).length;

      if (syncedCount > 0) {
        setStatusMessage(
          detectedList.length === 1
            ? 'Portada, información y letra sincronizada listas.'
            : `Información y letras sincronizadas listas (${withLyricsCount}/${detectedList.length}).`
        );
      } else if (withLyricsCount > 0) {
        setStatusMessage(
          detectedList.length === 1
            ? 'Información y letra encontradas automáticamente.'
            : `Letras encontradas para ${withLyricsCount} de ${detectedList.length} canciones.`
        );
      } else {
        setStatusMessage('Información del archivo cargada.');
      }
    } catch {
      setStatusMessage(null);
      setError('No se pudieron leer algunos datos automáticamente, puedes editarlos abajo.');
    } finally {
      setDetecting(false);
      // Allow selecting the same file again if needed
      if (audioInputRef.current) audioInputRef.current.value = '';
    }
  };

  const handleResolveLink = async () => {
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      setError('Pega un enlace de Spotify o YouTube Music.');
      return;
    }
    setResolving(true);
    setError(null);
    setResolved(null);
    setStatusMessage('Buscando portada, datos y letra...');

    try {
      let data: ResolvedPreview | null = null;
      const res = await fetch('/api/resolve-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      if (res.ok) {
        data = (await res.json()) as ResolvedPreview;
      } else {
        data = clientFallbackParse(trimmed);
      }

      if (!data) {
        setStatusMessage(null);
        setError('No se pudo reconocer el enlace. Usa Spotify o YouTube Music.');
        return;
      }

      setResolved(data);
      setTitle(data.title);
      setArtist(data.artist);
      if (data.year) setYear(data.year);
      if (data.genre) setGenre(data.genre);
      setCoverDataUrl(data.coverUrl);
      if (data.source === 'spotify') setVinylColor('#1DB954');
      if (data.source === 'youtube') setVinylColor('#e11d48');
      setTab(data.source);

      // Multi-track Spotify album or playlist
      if (Array.isArray(data.tracks) && data.tracks.length > 0) {
        const firstTrack = data.tracks[0];
        if (firstTrack.syncedLyrics || firstTrack.plainLyrics) {
          const builtFirst = buildLyricsFromResponse(
            { syncedLyrics: firstTrack.syncedLyrics, plainLyrics: firstTrack.plainLyrics },
            firstTrack.duration || 0
          );
          if (builtFirst.lyrics.length > 0) {
            setLyricsText(builtFirst.lyricsRaw);
            setSyncedLyricsRef(builtFirst.lyrics);
          }
        }
        setStatusMessage(
          `Álbum o playlist de ${data.tracks.length} canciones lista con portada, información y letras.`
        );
        return;
      }

      // Single track returned with lyrics directly from /api/resolve-link
      if (data.syncedLyrics || data.plainLyrics) {
        const builtDirect = buildLyricsFromResponse(
          {
            syncedLyrics: data.syncedLyrics,
            plainLyrics: data.plainLyrics,
          },
          data.duration || 0
        );
        if (builtDirect.lyrics.length > 0) {
          setLyricsText(builtDirect.lyricsRaw);
          setSyncedLyricsRef(builtDirect.lyrics);
          if (data.source === 'spotify' && data.altEmbedUrl) {
            setStatusMessage(
              builtDirect.hasSyncedLyrics
                ? 'Canción completa, portada, información y letra sincronizada listas.'
                : 'Canción completa, portada, información y letra listas.'
            );
          } else {
            setStatusMessage(
              builtDirect.hasSyncedLyrics
                ? 'Información y letra sincronizada listas.'
                : 'Información y letra encontradas automáticamente.'
            );
          }
          return;
        }
      }

      // Fallback online lookup if cover or lyrics were missing
      const enriched = await enrichTrackOnline({
        title: data.title,
        artist: data.artist === 'Spotify' || data.artist === 'YouTube Music' ? '' : data.artist,
        album: data.album && data.album !== data.title ? data.album : undefined,
        duration: data.duration,
      });

      if (enriched) {
        if (!data.year && enriched.year) setYear(enriched.year);
        if (!data.genre && enriched.genre) setGenre(enriched.genre);
        if (!data.coverUrl && enriched.coverUrl) setCoverDataUrl(enriched.coverUrl);
        const built = buildLyricsFromResponse(enriched, data.duration || enriched.duration || 0);
        if (built.lyrics.length > 0) {
          setLyricsText(built.lyricsRaw);
          setSyncedLyricsRef(built.lyrics);
          setStatusMessage(
            data.source === 'spotify' && data.altEmbedUrl
              ? built.hasSyncedLyrics
                ? 'Canción completa, portada, información y letra sincronizada listas.'
                : 'Canción completa, portada, información y letra listas.'
              : built.hasSyncedLyrics
                ? 'Información y letra sincronizada listas.'
                : 'Información y letra encontradas automáticamente.'
          );
          return;
        }
      }
      setStatusMessage(
        data.source === 'spotify' && data.altEmbedUrl
          ? 'Canción completa, portada e información listas.'
          : 'Enlace importado correctamente.'
      );
    } catch {
      const fallback = clientFallbackParse(trimmed);
      if (fallback) {
        setResolved(fallback);
        setTitle(fallback.title);
        setArtist(fallback.artist);
        setCoverDataUrl(fallback.coverUrl);
        setTab(fallback.source);
        setStatusMessage('Enlace importado.');
      } else {
        setStatusMessage(null);
        setError('Usa un enlace válido de Spotify o YouTube Music.');
      }
    } finally {
      setResolving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (tab === 'local') {
      if (!localItems.length) {
        setError('Selecciona al menos un archivo de audio desde tu dispositivo.');
        return;
      }
      setSaving(true);
      try {
        const id = `local-${Date.now()}`;
        const tracks = localItems.map((item, idx) => {
          const isSingle = localItems.length === 1;
          // Preserve auto-detected synced timestamps when user didn't overwrite lyrics manually
          let trackLyrics = item.meta.lyrics;
          let trackLyricsRaw = item.meta.lyricsRaw || '';
          let trackHasSynced = item.meta.hasSyncedLyrics;

          if (isSingle && lyricsText.trim()) {
            const matchesAuto = lyricsText.trim() === (item.meta.lyricsRaw || '').trim();
            if (matchesAuto && syncedLyricsRef.length > 0) {
              trackLyrics = syncedLyricsRef;
              trackHasSynced = item.meta.hasSyncedLyrics;
            } else if (/\[\d{1,2}:\d{2}/.test(lyricsText)) {
              const parsedLrc = parseLrcLyrics(lyricsText);
              if (parsedLrc.length > 0) {
                trackLyrics = parsedLrc;
                trackLyricsRaw = parsedLrc.map((l) => l.text).join('\n');
                trackHasSynced = true;
              }
            } else {
              trackLyrics = parsePlainLyrics(lyricsText, item.meta.duration);
              trackLyricsRaw = lyricsText;
              trackHasSynced = false;
            }
          }

          return {
            id: `${id}-t-${idx}`,
            title:
              isSingle && title.trim() && localItems[0].meta.title === title.trim()
                ? title.trim()
                : item.meta.title || item.file.name.replace(/\.[^/.]+$/, ''),
            duration: item.meta.duration || 180,
            source: 'local' as const,
            audioBlob: item.file,
            mimeType: item.file.type || 'audio/mpeg',
            lyricsText: trackLyricsRaw,
            lyrics: trackLyrics,
            hasSyncedLyrics: trackHasSynced,
          };
        });

        await onSaveAlbum({
          id,
          title: title.trim() || localItems[0].meta.album || localItems[0].meta.title || 'Álbum local',
          artist: artist.trim() || localItems[0].meta.artist || 'Mi colección',
          year: year || new Date().getFullYear(),
          genre: genre || localItems[0].meta.genre || 'Dispositivo',
          source: 'local',
          accentColor: vinylColor,
          vinylColor,
          coverDataUrl: coverDataUrl || localItems[0].meta.coverDataUrl,
          tracks,
          createdAt: Date.now(),
        });
        handleClose();
      } catch {
        setError('No se pudo guardar el álbum. Inténtalo de nuevo.');
      } finally {
        setSaving(false);
      }
      return;
    }

    // Spotify or YouTube Music
    let media = resolved;
    if (!media && linkUrl.trim()) {
      media = clientFallbackParse(linkUrl.trim());
    }
    if (!media) {
      setError(
        tab === 'spotify'
          ? 'Pega un enlace válido de Spotify (canción, álbum o playlist).'
          : 'Pega un enlace válido de YouTube Music o YouTube.'
      );
      return;
    }

    setSaving(true);
    try {
      const id = `${media.source}-${Date.now()}`;
      const finalTitle = title.trim() || media.title;
      const finalArtist = artist.trim() || media.artist;

      const hasMultipleTracks = Array.isArray(media.tracks) && media.tracks.length > 0;
      const tracks = hasMultipleTracks
        ? media.tracks!.map((entry, idx) => {
            const built = buildLyricsFromResponse(
              {
                syncedLyrics: entry.syncedLyrics,
                plainLyrics: entry.plainLyrics,
              },
              entry.duration || 0
            );
            const fallbackEmbed = entry.altEmbedUrl || media.altEmbedUrl || media.embedUrl;
            const useLyricsOverride =
              idx === 0 && media.tracks!.length === 1 && lyricsText.trim().length > 0;

            return {
              id: `${id}-t-${idx}`,
              title: entry.title,
              duration: entry.duration || 0,
              source: media.source,
              embedUrl: entry.embedUrl || fallbackEmbed,
              altEmbedUrl: entry.altEmbedUrl,
              sourceUrl: entry.externalId
                ? `https://open.spotify.com/track/${entry.externalId}`
                : media.sourceUrl,
              embedType: 'track' as const,
              externalId: entry.externalId || media.externalId,
              lyricsText: useLyricsOverride ? lyricsText : built.lyricsRaw,
              lyrics: useLyricsOverride
                ? syncedLyricsRef.length > 0
                  ? syncedLyricsRef
                  : /\[\d{1,2}:\d{2}/.test(lyricsText)
                    ? parseLrcLyrics(lyricsText)
                    : parsePlainLyrics(lyricsText, entry.duration || 0)
                : built.lyrics,
              hasSyncedLyrics: useLyricsOverride
                ? syncedLyricsRef.length > 0 || /\[\d{1,2}:\d{2}/.test(lyricsText)
                : built.hasSyncedLyrics,
            };
          })
        : [
            {
              id: `${id}-t-0`,
              title: finalTitle,
              duration: media.duration || 0,
              source: media.source,
              embedUrl: media.embedUrl,
              altEmbedUrl: media.altEmbedUrl,
              sourceUrl: media.sourceUrl,
              embedType: media.embedType,
              externalId: media.externalId,
              lyricsText,
              lyrics:
                syncedLyricsRef.length > 0
                  ? syncedLyricsRef
                  : /\[\d{1,2}:\d{2}/.test(lyricsText)
                    ? parseLrcLyrics(lyricsText)
                    : parsePlainLyrics(lyricsText, media.duration || 0),
              hasSyncedLyrics:
                syncedLyricsRef.length > 0 || /\[\d{1,2}:\d{2}/.test(lyricsText),
            },
          ];

      await onSaveAlbum({
        id,
        title: finalTitle,
        artist: finalArtist,
        year: year || media.year || new Date().getFullYear(),
        genre: genre || media.genre || (media.source === 'spotify' ? 'Spotify' : 'YouTube Music'),
        source: media.source,
        accentColor: vinylColor,
        vinylColor,
        coverDataUrl: coverDataUrl || media.coverUrl,
        tracks,
        createdAt: Date.now(),
      });
      handleClose();
    } catch {
      setError('No se pudo guardar el enlace. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const isBusy = saving || resolving || detecting;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Añadir música a tu colección"
    >
      <div
        className="absolute inset-0 bg-neutral-900/40 backdrop-blur-lg dark:bg-black/65"
        onClick={handleClose}
      />

      <form
        onSubmit={handleSubmit}
        className="animate-modal-in relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl no-scrollbar sm:p-7 dark:bg-[#19191f]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
              Añadir a tu estantería
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Al elegir una canción detectamos automáticamente su portada, datos y letra sincronizada.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-white/10 dark:text-neutral-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Source Segmented Tabs */}
        <div className="mt-5 grid grid-cols-3 gap-1 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800/80">
          <button
            type="button"
            onClick={() => {
              setTab('local');
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl py-2 text-xs font-semibold transition-all ${
              tab === 'local'
                ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-950 dark:text-white'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300'
            }`}
          >
            <HardDrive className="h-3.5 w-3.5" />
            Dispositivo
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('spotify');
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl py-2 text-xs font-semibold transition-all ${
              tab === 'spotify'
                ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-950 dark:text-white'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300'
            }`}
          >
            <Music2 className="h-3.5 w-3.5 text-[#1DB954]" />
            Spotify
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('youtube');
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl py-2 text-xs font-semibold transition-all ${
              tab === 'youtube'
                ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-950 dark:text-white'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300'
            }`}
          >
            <PlayCircle className="h-3.5 w-3.5 text-[#FF0033]" />
            YouTube
          </button>
        </div>

        {/* Local File Picker placed prominently first so picking files auto-fills everything below */}
        {tab === 'local' && (
          <div className="mt-5">
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              disabled={detecting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-500 disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
            >
              {detecting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {detecting
                ? 'Detectando información y letra...'
                : 'Elegir audio (MP3, WAV, M4A, OGG, FLAC)'}
            </button>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              multiple
              onChange={(e) => void handleAudioSelect(e)}
              className="hidden"
            />

            {localItems.length > 0 && (
              <div className="mt-3 max-h-28 space-y-1.5 overflow-y-auto no-scrollbar">
                {localItems.map((item, idx) => (
                  <div
                    key={`${item.file.name}-${idx}`}
                    className="flex items-center justify-between rounded-lg bg-neutral-100 px-3 py-1.5 text-xs text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Music className="h-3.5 w-3.5 shrink-0 opacity-60" />
                      <span className="truncate font-medium">
                        {item.meta.title || item.file.name}
                      </span>
                      {item.meta.hasSyncedLyrics ? (
                        <span className="shrink-0 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          Letra sync
                        </span>
                      ) : item.meta.lyrics.length > 0 ? (
                        <span className="shrink-0 text-[10px] font-semibold text-neutral-500">
                          Con letra
                        </span>
                      ) : null}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLocalItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="ml-2 text-neutral-400 hover:text-rose-500"
                      aria-label="Quitar archivo"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Link Lookup Bar for Spotify / YouTube Music */}
        {(tab === 'spotify' || tab === 'youtube') && (
          <div className="mt-5">
            <label className="mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
              {tab === 'spotify'
                ? 'Enlace de canción, álbum o playlist de Spotify'
                : 'Enlace de canción, video o playlist de YouTube Music'}
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => {
                    setLinkUrl(e.target.value);
                    setResolved(null);
                  }}
                  placeholder={
                    tab === 'spotify'
                      ? 'https://open.spotify.com/track/...'
                      : 'https://music.youtube.com/watch?v=...'
                  }
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-white"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleResolveLink()}
                disabled={resolving}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-neutral-900 px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-neutral-900"
              >
                {resolving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                Buscar
              </button>
            </div>
          </div>
        )}

        {/* Quiet auto-detection feedback */}
        {statusMessage && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-neutral-100 px-3 py-2 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
            {detecting || resolving ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Cover + Title + Artist */}
        <div className="mt-5 flex items-start gap-4">
          <button
            type="button"
            onClick={() => coverInputRef.current?.click()}
            className="group relative flex h-24 w-24 shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-neutral-300 bg-neutral-50 text-neutral-500 transition-colors hover:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400"
          >
            {coverDataUrl ? (
              <img
                src={coverDataUrl}
                alt="Vista previa de portada"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <>
                <ImageIcon className="h-5 w-5" />
                <span className="mt-1 text-[10px] font-medium">Portada</span>
              </>
            )}
          </button>
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            onChange={handleCoverSelect}
            className="hidden"
          />

          <div className="flex flex-1 flex-col gap-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título del álbum o canción"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-white"
            />
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Artista"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-white"
            />
          </div>
        </div>

        {/* Vinyl Tint Picker */}
        <div className="mt-5">
          <div className="mb-2 text-xs font-medium text-neutral-600 dark:text-neutral-400">
            Color del vinilo y funda
          </div>
          <div className="flex items-center gap-2.5">
            {VINYL_COLORS.map((color) => (
              <button
                key={color.hex}
                type="button"
                onClick={() => setVinylColor(color.hex)}
                aria-label={color.label}
                className={`h-7 w-7 rounded-full transition-transform ${
                  vinylColor === color.hex
                    ? 'scale-110 ring-2 ring-neutral-900 ring-offset-2 dark:ring-white dark:ring-offset-[#19191f]'
                    : 'opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: color.hex }}
              />
            ))}
          </div>
        </div>

        {/* Auto-filled / editable lyrics preview */}
        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
            Letra detectada {syncedLyricsRef.length > 0 ? '· sincronizada' : ''}
          </label>
          <textarea
            value={lyricsText}
            onChange={(e) => setLyricsText(e.target.value)}
            rows={3}
            placeholder="Se completa automáticamente al elegir tu canción o enlace..."
            className="w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs leading-relaxed text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-white"
          />
        </div>

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-full px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isBusy}
            className="rounded-full bg-neutral-900 px-5 py-2 text-xs font-semibold text-white transition-transform hover:scale-[1.02] disabled:opacity-50 dark:bg-white dark:text-neutral-900"
          >
            {saving ? 'Guardando...' : 'Guardar en estantería'}
          </button>
        </div>
      </form>
    </div>
  );
};
