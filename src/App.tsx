import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  Layers,
  Library,
  Disc3,
  LayoutGrid,
  AlignLeft,
  PanelsTopLeft,
  Plus,
  Moon,
  Sun,
  Play,
  Pause,
} from 'lucide-react';
import {
  Album,
  CustomAlbumRecord,
  MediaSource,
  Track,
  TurntableLayout,
  ViewMode,
  VinylCustomization,
  VinylStyle,
} from './types';
import { vinylAudioEngine } from './audio/vinylAudioEngine';
import {
  deleteCustomAlbumRecord,
  loadCustomAlbums,
  loadPref,
  saveCustomAlbumRecord,
  savePref,
  updateCustomTrackData,
} from './utils/storage';
import { buildLyricsFromResponse, enrichTrackOnline } from './utils/trackMetadata';
import { VerticalStackView } from './components/views/VerticalStackView';
import { ShelfCarouselView } from './components/views/ShelfCarouselView';
import { TurntableView } from './components/views/TurntableView';
import { SplitBrowseView } from './components/views/SplitBrowseView';
import { LyricsImmersiveView } from './components/views/LyricsImmersiveView';
import { WidgetsStudioView } from './components/views/WidgetsStudioView';
import { AlbumDetailModal } from './components/AlbumDetailModal';
import { UploadModal } from './components/UploadModal';
import { EmptyLibraryState } from './components/EmptyLibraryState';

const NAV_ITEMS: { id: ViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'stack', label: 'Pila', icon: Layers },
  { id: 'shelf', label: 'Estantería', icon: Library },
  { id: 'turntable', label: 'Vinilo', icon: Disc3 },
  { id: 'split', label: 'Explorar', icon: LayoutGrid },
  { id: 'lyrics', label: 'Letras', icon: AlignLeft },
  { id: 'widgets', label: 'Widgets', icon: PanelsTopLeft },
];

export default function App() {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);

  const [viewMode, setViewMode] = useState<ViewMode>(() => loadPref('viewMode', 'turntable'));
  const [vinylStyle, setVinylStyle] = useState<VinylStyle>(() => loadPref('vinylStyle', 'classic'));
  const [vinylCustomization, setVinylCustomization] = useState<VinylCustomization>(() =>
    loadPref<VinylCustomization>('vinylCustomization', {
      pattern: 'classic',
      color: '#e6e8ec',
      secondaryColor: '#525866',
      opacity: 0.96,
    })
  );
  const [turntableLayout, setTurntableLayout] = useState<TurntableLayout>(() =>
    loadPref('turntableLayout', 'solo')
  );
  const [darkMode, setDarkMode] = useState<boolean>(() => loadPref('darkMode', false));
  const [crackleEnabled, setCrackleEnabled] = useState<boolean>(() =>
    loadPref('crackleEnabled', true)
  );
  const [volume, setVolume] = useState<number>(() => loadPref('volume', 0.75));
  const [favorites, setFavorites] = useState<string[]>(() => loadPref('favorites', []));
  const [lyricsOffsets, setLyricsOffsets] = useState<Record<string, number>>(() =>
    loadPref('lyricsOffsets', {})
  );

  const [currentAlbumId, setCurrentAlbumId] = useState<string>(() => loadPref('currentAlbumId', ''));
  const [currentTrackId, setCurrentTrackId] = useState<string>(() => loadPref('currentTrackId', ''));
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  const [selectedDetailAlbum, setSelectedDetailAlbum] = useState<Album | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadInitialTab, setUploadInitialTab] = useState<MediaSource>('local');
  const [fetchingLyrics, setFetchingLyrics] = useState(false);
  const [resolvingStream, setResolvingStream] = useState(false);
  const attemptedEnrichRef = useRef<Set<string>>(new Set());
  const attemptedFullStreamRef = useRef<Set<string>>(new Set());

  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);
  const lastStreamEventRef = useRef<number>(0);

  const currentAlbum = useMemo(
    () => albums.find((a) => a.id === currentAlbumId) || albums[0] || null,
    [albums, currentAlbumId]
  );

  const currentTrack = useMemo(() => {
    if (!currentAlbum) return null;
    return currentAlbum.tracks.find((t) => t.id === currentTrackId) || currentAlbum.tracks[0] || null;
  }, [currentAlbum, currentTrackId]);

  const flatTracks = useMemo(
    () => albums.flatMap((album) => album.tracks.map((track) => ({ album, track }))),
    [albums]
  );

  // Sync dark mode class on html root
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    savePref('darkMode', darkMode);
  }, [darkMode]);

  useEffect(() => savePref('viewMode', viewMode), [viewMode]);
  useEffect(() => savePref('vinylStyle', vinylStyle), [vinylStyle]);
  useEffect(() => savePref('vinylCustomization', vinylCustomization), [vinylCustomization]);
  useEffect(() => savePref('turntableLayout', turntableLayout), [turntableLayout]);
  useEffect(() => savePref('crackleEnabled', crackleEnabled), [crackleEnabled]);
  useEffect(() => savePref('volume', volume), [volume]);
  useEffect(() => savePref('favorites', favorites), [favorites]);
  useEffect(() => savePref('lyricsOffsets', lyricsOffsets), [lyricsOffsets]);
  useEffect(() => savePref('currentAlbumId', currentAlbumId), [currentAlbumId]);
  useEffect(() => savePref('currentTrackId', currentTrackId), [currentTrackId]);

  // Load ONLY user's own saved albums from IndexedDB
  useEffect(() => {
    void loadCustomAlbums()
      .then((loaded) => {
        setAlbums(loaded);
        if (loaded.length > 0) {
          setCurrentAlbumId((prev) =>
            loaded.some((a) => a.id === prev) ? prev : loaded[0].id
          );
          setCurrentTrackId((prev) => {
            const exists = loaded.some((a) => a.tracks.some((t) => t.id === prev));
            return exists ? prev : loaded[0].tracks[0]?.id || '';
          });
        }
      })
      .finally(() => setLoadingLibrary(false));

    return () => {
      vinylAudioEngine.stop();
    };
  }, []);

  useEffect(() => {
    vinylAudioEngine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    vinylAudioEngine.setCrackle(crackleEnabled);
  }, [crackleEnabled]);

  const openUploadModal = useCallback((tab: MediaSource = 'local') => {
    setUploadInitialTab(tab);
    setIsUploadOpen(true);
  }, []);

  const handleNext = useCallback(() => {
    if (!flatTracks.length || !currentTrack) return;
    const idx = flatTracks.findIndex((item) => item.track.id === currentTrack.id);
    const nextItem = flatTracks[(idx + 1) % flatTracks.length];
    if (!nextItem) return;
    setCurrentAlbumId(nextItem.album.id);
    setCurrentTrackId(nextItem.track.id);
    setCurrentTime(0);
    setIsPlaying(true);
    vinylAudioEngine.play(nextItem.track, 0);
  }, [flatTracks, currentTrack]);

  const handlePrev = useCallback(() => {
    if (!flatTracks.length || !currentTrack) return;
    if (currentTrack.source === 'local' && currentTime > 4) {
      setCurrentTime(0);
      vinylAudioEngine.seek(0);
      return;
    }
    const idx = flatTracks.findIndex((item) => item.track.id === currentTrack.id);
    const prevItem = flatTracks[(idx - 1 + flatTracks.length) % flatTracks.length];
    if (!prevItem) return;
    setCurrentAlbumId(prevItem.album.id);
    setCurrentTrackId(prevItem.track.id);
    setCurrentTime(0);
    setIsPlaying(true);
    vinylAudioEngine.play(prevItem.track, 0);
  }, [flatTracks, currentTrack, currentTime]);

  const handlePlayTrack = useCallback((album: Album, track: Track, switchToPlayer = false) => {
    setCurrentAlbumId(album.id);
    setCurrentTrackId(track.id);
    setCurrentTime(0);
    setIsPlaying(true);
    setSelectedDetailAlbum(null);
    if (switchToPlayer) {
      setViewMode('turntable');
    }
    vinylAudioEngine.play(track, 0);
  }, []);

  const handleShufflePlay = useCallback(
    (album: Album) => {
      if (!album.tracks.length) return;
      const randomIdx = Math.floor(Math.random() * album.tracks.length);
      handlePlayTrack(album, album.tracks[randomIdx], true);
    },
    [handlePlayTrack]
  );

  const handleTogglePlay = useCallback(() => {
    if (!currentTrack) return;
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) {
        vinylAudioEngine.play(currentTrack, currentTime, handleNext);
      } else {
        vinylAudioEngine.pause();
      }
      return next;
    });
  }, [currentTrack, currentTime, handleNext]);

  const handleSeek = useCallback((newTime: number) => {
    setCurrentTime(newTime);
    vinylAudioEngine.seek(newTime);
  }, []);

  const handleToggleFavorite = useCallback((trackId: string) => {
    setFavorites((prev) =>
      prev.includes(trackId) ? prev.filter((id) => id !== trackId) : [...prev, trackId]
    );
  }, []);

  const handleSaveAlbum = useCallback(async (record: CustomAlbumRecord) => {
    await saveCustomAlbumRecord(record);
    const refreshed = await loadCustomAlbums();
    setAlbums(refreshed);
    const created = refreshed.find((a) => a.id === record.id);
    if (created && created.tracks[0]) {
      setCurrentAlbumId(created.id);
      setCurrentTrackId(created.tracks[0].id);
      setCurrentTime(0);
      setViewMode('turntable');
      if (created.tracks[0].source === 'local') {
        setIsPlaying(true);
        vinylAudioEngine.play(created.tracks[0], 0);
      } else {
        setIsPlaying(true);
        vinylAudioEngine.stop();
      }
    }
  }, []);

  const handleDeleteAlbum = useCallback(
    async (albumId: string) => {
      await deleteCustomAlbumRecord(albumId);
      const refreshed = await loadCustomAlbums();
      setAlbums(refreshed);
      if (currentAlbumId === albumId) {
        vinylAudioEngine.stop();
        setIsPlaying(false);
        setCurrentTime(0);
        if (refreshed.length > 0) {
          setCurrentAlbumId(refreshed[0].id);
          setCurrentTrackId(refreshed[0].tracks[0]?.id || '');
        } else {
          setCurrentAlbumId('');
          setCurrentTrackId('');
        }
      }
    },
    [currentAlbumId]
  );

  const handleEnrichCurrentTrack = useCallback(async () => {
    if (!currentAlbum || !currentTrack) return;
    setFetchingLyrics(true);
    try {
      const enriched = await enrichTrackOnline({
        title: currentTrack.title,
        artist:
          currentAlbum.artist === 'Mi colección' ||
          currentAlbum.artist === 'Spotify' ||
          currentAlbum.artist === 'YouTube Music'
            ? ''
            : currentAlbum.artist,
        album: currentAlbum.title === currentTrack.title ? '' : currentAlbum.title,
        duration: currentTrack.duration,
      });
      if (!enriched) return;

      const built = buildLyricsFromResponse(
        enriched,
        currentTrack.duration || enriched.duration || 0
      );

      if (built.lyrics.length > 0 || enriched.coverUrl || enriched.artist || enriched.album) {
        await updateCustomTrackData(currentAlbum.id, currentTrack.id, {
          lyrics: built.lyrics.length > 0 ? built.lyrics : undefined,
          lyricsText: built.lyricsRaw || undefined,
          hasSyncedLyrics: built.hasSyncedLyrics,
          coverDataUrl: enriched.coverUrl,
          artist:
            currentAlbum.artist === 'Mi colección' ||
            currentAlbum.artist === 'Spotify' ||
            currentAlbum.artist === 'YouTube Music'
              ? enriched.artist
              : undefined,
          genre: enriched.genre,
          year: enriched.year,
        });
        const refreshed = await loadCustomAlbums();
        setAlbums(refreshed);
      }
    } finally {
      setFetchingLyrics(false);
    }
  }, [currentAlbum, currentTrack]);

  // Automatically fetch missing lyrics/info when opening the Lyrics view on a track without lyrics
  useEffect(() => {
    if (
      viewMode === 'lyrics' &&
      currentTrack &&
      currentTrack.lyrics.length === 0 &&
      !attemptedEnrichRef.current.has(currentTrack.id)
    ) {
      attemptedEnrichRef.current.add(currentTrack.id);
      void handleEnrichCurrentTrack();
    }
  }, [viewMode, currentTrack, handleEnrichCurrentTrack]);

  // Automatically upgrade Spotify tracks (e.g. tracks 2..N of an album/playlist or older 30s embeds)
  // to their matched full-length audio + synced lyrics
  const resolveFullStreamForTrack = useCallback(async (album: Album, track: Track) => {
    if (track.source !== 'spotify') return;
    const needsFullStream =
      !track.embedUrl || track.embedUrl.includes('open.spotify.com/embed/track/');
    if (!needsFullStream) return;
    if (attemptedFullStreamRef.current.has(track.id)) return;
    attemptedFullStreamRef.current.add(track.id);

    setResolvingStream(true);
    try {
      const res = await fetch('/api/find-full-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: track.title,
          artist: album.artist === 'Spotify' ? '' : album.artist,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        embedUrl?: string | null;
        duration?: number;
        syncedLyrics?: string;
        plainLyrics?: string;
      };

      const built = buildLyricsFromResponse(
        {
          syncedLyrics: data.syncedLyrics,
          plainLyrics: data.plainLyrics,
        },
        track.duration || data.duration || 0
      );

      const hasUpdates =
        Boolean(data.embedUrl) || (built.lyrics.length > 0 && track.lyrics.length === 0);
      if (!hasUpdates) return;

      await updateCustomTrackData(album.id, track.id, {
        embedUrl: data.embedUrl || undefined,
        altEmbedUrl:
          track.altEmbedUrl ||
          (track.embedUrl && track.embedUrl.includes('open.spotify.com')
            ? track.embedUrl
            : undefined),
        duration: !track.duration && data.duration ? data.duration : undefined,
        lyrics:
          built.lyrics.length > 0 && (track.lyrics.length === 0 || built.hasSyncedLyrics)
            ? built.lyrics
            : undefined,
        lyricsText:
          built.lyricsRaw && (track.lyrics.length === 0 || built.hasSyncedLyrics)
            ? built.lyricsRaw
            : undefined,
        hasSyncedLyrics:
          built.lyrics.length > 0 && (track.lyrics.length === 0 || built.hasSyncedLyrics)
            ? built.hasSyncedLyrics
            : undefined,
      });

      const refreshed = await loadCustomAlbums();
      setAlbums(refreshed);
    } catch {
      // keep existing fallback embed quietly
    } finally {
      setResolvingStream(false);
    }
  }, []);

  useEffect(() => {
    if (!currentAlbum || !currentTrack) return;
    if (
      currentTrack.source === 'spotify' &&
      (!currentTrack.embedUrl ||
        currentTrack.embedUrl.includes('open.spotify.com/embed/track/'))
    ) {
      void resolveFullStreamForTrack(currentAlbum, currentTrack);
    }
  }, [currentAlbum, currentTrack, resolveFullStreamForTrack]);

  const handleChangeLyricsOffset = useCallback(
    (delta: number) => {
      if (!currentTrack) return;
      setLyricsOffsets((prev) => {
        const nextVal = Math.round(((prev[currentTrack.id] ?? 0) + delta) * 10) / 10;
        return { ...prev, [currentTrack.id]: Math.max(-15, Math.min(15, nextVal)) };
      });
    },
    [currentTrack]
  );

  const handleResetLyricsOffset = useCallback(() => {
    if (!currentTrack) return;
    setLyricsOffsets((prev) => ({ ...prev, [currentTrack.id]: 0 }));
  }, [currentTrack]);

  // Listen for real YouTube iframe postMessage time updates when playing YouTube Music embeds
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (typeof event.origin !== 'string' || !event.origin.includes('youtube.com')) return;
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data?.event === 'infoDelivery' && data.info) {
          if (typeof data.info.currentTime === 'number' && Number.isFinite(data.info.currentTime)) {
            lastStreamEventRef.current = Date.now();
            setCurrentTime(data.info.currentTime);
          }
          if (data.info.playerState === 1) setIsPlaying(true);
          if (data.info.playerState === 2) setIsPlaying(false);
        }
      } catch {
        // ignore non-JSON messages
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // High-precision rAF clock for frame-accurate lyric synchronization
  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastFrameTsRef.current = null;

    if (!isPlaying || !currentTrack) return;

    const tick = (now: number) => {
      if (currentTrack.source === 'local') {
        const time = vinylAudioEngine.getCurrentTime();
        if (time !== null) {
          setCurrentTime(time);
          const dur = vinylAudioEngine.getDuration() || currentTrack.duration;
          if (dur > 0 && time >= dur - 0.25) {
            handleNext();
            return;
          }
        }
      } else {
        // For Spotify/YouTube embeds without live postMessage events, keep clock running smoothly
        const sinceYtEvent = Date.now() - lastStreamEventRef.current;
        if (sinceYtEvent > 1200) {
          if (lastFrameTsRef.current !== null) {
            const dt = (now - lastFrameTsRef.current) / 1000;
            if (dt > 0 && dt < 0.5) {
              setCurrentTime((prev) => {
                const next = prev + dt;
                if (currentTrack.duration > 0 && next >= currentTrack.duration) {
                  return currentTrack.duration;
                }
                return next;
              });
            }
          }
        }
      }
      lastFrameTsRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, currentTrack, handleNext]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space' && currentTrack) {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight' && currentTrack) {
        handleNext();
      } else if (e.code === 'ArrowLeft' && currentTrack) {
        handlePrev();
      } else if (e.code === 'Escape') {
        setSelectedDetailAlbum(null);
        setIsUploadOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTrack, handleTogglePlay, handleNext, handlePrev]);

  const progress =
    currentTrack && currentTrack.duration > 0
      ? Math.min(1, currentTime / currentTrack.duration)
      : 0;
  const hasMusic = albums.length > 0 && currentAlbum !== null && currentTrack !== null;
  const isLyricsView = hasMusic && viewMode === 'lyrics';

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[var(--canvas)] text-[var(--ink)]">
      {/* Minimal 3-Zone Header */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between gap-4 px-5 sm:px-7">
        <button
          type="button"
          onClick={() => setViewMode('turntable')}
          className={`pointer-events-auto whitespace-nowrap shrink-0 text-base font-extrabold tracking-[-0.03em] transition-colors ${
            isLyricsView ? 'text-white' : 'text-neutral-900 dark:text-neutral-100'
          }`}
        >
          музыка
        </button>

        {hasMusic && viewMode !== 'turntable' && viewMode !== 'lyrics' && (
          <button
            type="button"
            onClick={handleTogglePlay}
            className="pointer-events-auto vinyl-glass hidden max-w-[260px] items-center gap-2 rounded-full py-1 pl-1.5 pr-3 text-xs font-medium text-neutral-800 transition-transform active:scale-95 sm:flex dark:text-neutral-100"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900">
              {isPlaying ? (
                <Pause className="h-3 w-3 fill-current" />
              ) : (
                <Play className="ml-0.5 h-3 w-3 fill-current" />
              )}
            </span>
            <span className="truncate">{currentTrack.title}</span>
          </button>
        )}

        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
              isLyricsView
                ? 'bg-white/15 text-white hover:bg-white/25 backdrop-blur-md'
                : 'tactile-btn text-neutral-700 dark:text-neutral-200'
            }`}
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => openUploadModal('local')}
            className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full px-3.5 text-xs font-semibold transition-transform active:scale-95 ${
              isLyricsView
                ? 'bg-white text-neutral-900'
                : 'bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Añadir
          </button>
        </div>
      </header>

      {/* Main Active View Canvas */}
      <main className="h-full w-full">
        {loadingLibrary ? (
          <div className="flex h-full w-full items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-neutral-900/15 border-t-neutral-900 dark:border-white/15 dark:border-t-white" />
          </div>
        ) : !hasMusic ? (
          <EmptyLibraryState onAddMusic={openUploadModal} />
        ) : (
          <>
            {viewMode === 'stack' && (
              <VerticalStackView
                albums={albums}
                currentAlbumId={currentAlbum.id}
                onSelectAlbum={(album) => setSelectedDetailAlbum(album)}
                onQuickPlay={(album) => handlePlayTrack(album, album.tracks[0], true)}
              />
            )}

            {viewMode === 'shelf' && (
              <ShelfCarouselView
                albums={albums}
                currentAlbumId={currentAlbum.id}
                currentTrackId={currentTrack.id}
                isPlaying={isPlaying}
                onSelectAlbum={(album) => setSelectedDetailAlbum(album)}
                onPlayTrack={(album, track) => handlePlayTrack(album, track, true)}
              />
            )}

            {viewMode === 'turntable' && (
              <TurntableView
                album={currentAlbum}
                track={currentTrack}
                isPlaying={isPlaying}
                progress={progress}
                currentTime={currentTime}
                volume={volume}
                crackleEnabled={crackleEnabled}
                isFavorite={favorites.includes(currentTrack.id)}
                vinylStyle={vinylStyle}
                vinylCustomization={vinylCustomization}
                layout={turntableLayout}
                onTogglePlay={handleTogglePlay}
                onPrev={handlePrev}
                onNext={handleNext}
                onSeek={handleSeek}
                onToggleFavorite={() => handleToggleFavorite(currentTrack.id)}
                onChangeVinylStyle={setVinylStyle}
                onChangeVinylCustomization={setVinylCustomization}
                onChangeLayout={setTurntableLayout}
                onToggleCrackle={() => setCrackleEnabled((prev) => !prev)}
                onChangeVolume={setVolume}
                onOpenAlbumDetail={(album) => setSelectedDetailAlbum(album)}
                resolvingStream={resolvingStream}
              />
            )}

            {viewMode === 'split' && (
              <SplitBrowseView
                albums={albums}
                currentAlbumId={currentAlbum.id}
                currentTrackId={currentTrack.id}
                isPlaying={isPlaying}
                onSelectAlbum={(album) => setSelectedDetailAlbum(album)}
                onPlayTrack={(album, track) => handlePlayTrack(album, track, true)}
              />
            )}

            {viewMode === 'lyrics' && (
              <LyricsImmersiveView
                album={currentAlbum}
                track={currentTrack}
                isPlaying={isPlaying}
                currentTime={currentTime}
                lyricsOffset={lyricsOffsets[currentTrack.id] ?? 0}
                isFavorite={favorites.includes(currentTrack.id)}
                fetchingLyrics={fetchingLyrics}
                onTogglePlay={handleTogglePlay}
                onPrev={handlePrev}
                onNext={handleNext}
                onSeek={handleSeek}
                onChangeLyricsOffset={handleChangeLyricsOffset}
                onResetLyricsOffset={handleResetLyricsOffset}
                onToggleFavorite={() => handleToggleFavorite(currentTrack.id)}
                onFetchLyrics={() => void handleEnrichCurrentTrack()}
              />
            )}

            {viewMode === 'widgets' && (
              <WidgetsStudioView
                album={currentAlbum}
                track={currentTrack}
                isPlaying={isPlaying}
                progress={progress}
                vinylStyle={vinylStyle}
                vinylCustomization={vinylCustomization}
                onTogglePlay={handleTogglePlay}
                onPrev={handlePrev}
                onNext={handleNext}
                onChangeVinylStyle={setVinylStyle}
              />
            )}
          </>
        )}
      </main>

      {/* Floating Frosted Navigation Dock (Vertical on Left for md+, compact bottom on mobile) */}
      <nav
        aria-label="Cambiar vista"
        className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 md:inset-x-auto md:bottom-auto md:left-4 md:top-1/2 md:-translate-y-1/2 md:px-0"
      >
        <div className="pointer-events-auto vinyl-glass flex flex-row items-center gap-0.5 rounded-full p-1.5 md:flex-col md:gap-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = viewMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                title={label}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex h-10 w-10 items-center justify-center whitespace-nowrap shrink-0 rounded-full transition-all duration-200 sm:h-10 sm:w-auto sm:gap-1.5 sm:px-3 md:h-10 md:w-10 md:px-0 ${
                  active
                    ? 'bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900'
                    : 'text-neutral-600 hover:bg-neutral-900/[0.06] hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden text-xs font-semibold sm:inline md:hidden">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Album Tracklist Detail Modal */}
      <AlbumDetailModal
        album={selectedDetailAlbum}
        currentTrackId={currentTrack?.id || ''}
        isPlaying={isPlaying}
        favorites={favorites}
        onClose={() => setSelectedDetailAlbum(null)}
        onPlayTrack={(album, track) => handlePlayTrack(album, track, true)}
        onShufflePlay={handleShufflePlay}
        onToggleFavorite={handleToggleFavorite}
        onDeleteCustomAlbum={handleDeleteAlbum}
      />

      {/* Unified Add Music Modal: Device, Spotify & YouTube Music */}
      <UploadModal
        isOpen={isUploadOpen}
        initialTab={uploadInitialTab}
        onClose={() => setIsUploadOpen(false)}
        onSaveAlbum={handleSaveAlbum}
      />
    </div>
  );
}
