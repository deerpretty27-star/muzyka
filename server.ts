import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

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

interface ResolvedMedia {
  source: 'spotify' | 'youtube';
  embedType: 'track' | 'album' | 'playlist' | 'video';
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

interface EnrichedTrackResult {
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

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function parseSpotifyUrl(url: URL): { type: 'track' | 'album' | 'playlist'; id: string } | null {
  if (url.hostname !== 'open.spotify.com') return null;
  const parts = url.pathname.split('/').filter(Boolean);
  const filtered = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts;
  const type = filtered[0];
  const id = filtered[1];
  if (!id || !/^[a-zA-Z0-9]+$/.test(id)) return null;
  if (type === 'track' || type === 'album' || type === 'playlist') {
    return { type, id };
  }
  return null;
}

function parseYouTubeUrl(url: URL): { type: 'video' | 'playlist'; id: string } | null {
  const host = url.hostname.replace(/^www\./, '');
  const allowedHosts = ['youtube.com', 'music.youtube.com', 'm.youtube.com', 'youtu.be'];
  if (!allowedHosts.includes(host)) return null;

  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0];
    if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return { type: 'video', id };
    }
    return null;
  }

  const vParam = url.searchParams.get('v');
  if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) {
    return { type: 'video', id: vParam };
  }

  const listParam = url.searchParams.get('list');
  if (listParam && /^[a-zA-Z0-9_-]{10,64}$/.test(listParam)) {
    return { type: 'playlist', id: listParam };
  }

  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] === 'shorts' || parts[0] === 'embed') {
    const id = parts[1];
    if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return { type: 'video', id };
    }
  }

  return null;
}

async function fetchWithTimeout(targetUrl: string, timeoutMs = 7000, accept = 'application/json') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: accept,
      },
    });
    if (!res.ok) return null;
    return res;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout(targetUrl: string, timeoutMs = 7000) {
  const res = await fetchWithTimeout(targetUrl, timeoutMs, 'application/json');
  if (!res) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchTextWithTimeout(targetUrl: string, timeoutMs = 7000) {
  const res = await fetchWithTimeout(targetUrl, timeoutMs, 'text/html,application/xhtml+xml');
  if (!res) return null;
  try {
    return await res.text();
  } catch {
    return null;
  }
}

function cleanQueryPart(value: string): string {
  return value
    .replace(
      /\([^)]*(official|audio|video|lyric|lyrics|visualizer|hd|4k|hq|mv|remaster|live)[^)]*\)/gi,
      ''
    )
    .replace(
      /\[[^\]]*(official|audio|video|lyric|lyrics|visualizer|hd|4k|hq|mv|remaster|live)[^\]]*\]/gi,
      ''
    )
    .replace(/\b(official audio|official video|music video|lyric video|lyrics)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/**
 * Finds the best full-length YouTube video ID for a given artist + title.
 */
async function searchYouTubeVideoId(artist: string, title: string): Promise<string | null> {
  const q = `${cleanQueryPart(artist)} ${cleanQueryPart(title)} audio`.trim();
  if (!q) return null;
  const html = await fetchTextWithTimeout(
    `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
    6500
  );
  if (!html) return null;
  const match = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
  return match ? match[1] : null;
}

/**
 * Fetches rich metadata (cover, album, year, genre, duration) via iTunes Search
 * and synced/plain lyrics via LRCLIB.
 */
async function enrichTrackMetaAndLyrics(params: {
  title: string;
  artist?: string;
  album?: string;
  duration?: number;
}): Promise<EnrichedTrackResult> {
  const rawTitle = cleanQueryPart(params.title || '');
  const rawArtist = cleanQueryPart(params.artist || '');
  const rawAlbum = cleanQueryPart(params.album || '');
  const rawDuration =
    typeof params.duration === 'number' && Number.isFinite(params.duration)
      ? Math.round(params.duration)
      : 0;

  const enriched: EnrichedTrackResult = {};
  if (!rawTitle && !rawArtist) return enriched;

  const searchQuery = [rawArtist, rawTitle].filter(Boolean).join(' ');

  const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(
    searchQuery
  )}&entity=song&limit=3`;

  const lrclibExactUrl =
    rawTitle && rawArtist
      ? `https://lrclib.net/api/get?track_name=${encodeURIComponent(
          rawTitle
        )}&artist_name=${encodeURIComponent(rawArtist)}${
          rawAlbum ? `&album_name=${encodeURIComponent(rawAlbum)}` : ''
        }${rawDuration > 0 ? `&duration=${rawDuration}` : ''}`
      : null;

  const lrclibSearchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(searchQuery)}`;

  const [itunesData, exactLyrics, searchLyrics] = await Promise.all([
    fetchJsonWithTimeout(itunesUrl, 6500),
    lrclibExactUrl ? fetchJsonWithTimeout(lrclibExactUrl, 6500) : Promise.resolve(null),
    fetchJsonWithTimeout(lrclibSearchUrl, 6500),
  ]);

  if (itunesData && Array.isArray(itunesData.results) && itunesData.results.length > 0) {
    const hit = itunesData.results[0];
    if (typeof hit.trackName === 'string' && hit.trackName.trim()) {
      enriched.title = hit.trackName.trim();
    }
    if (typeof hit.artistName === 'string' && hit.artistName.trim()) {
      enriched.artist = hit.artistName.trim();
    }
    if (typeof hit.collectionName === 'string' && hit.collectionName.trim()) {
      enriched.album = hit.collectionName.trim();
    }
    if (typeof hit.primaryGenreName === 'string' && hit.primaryGenreName.trim()) {
      enriched.genre = hit.primaryGenreName.trim();
    }
    if (typeof hit.releaseDate === 'string') {
      const y = parseInt(hit.releaseDate.slice(0, 4), 10);
      if (y > 1900 && y < 2100) enriched.year = y;
    }
    if (typeof hit.artworkUrl100 === 'string' && hit.artworkUrl100.startsWith('http')) {
      enriched.coverUrl = hit.artworkUrl100.replace(/100x100bb\.(jpg|png)$/i, '600x600bb.$1');
    }
    if (typeof hit.trackTimeMillis === 'number' && hit.trackTimeMillis > 0) {
      enriched.duration = Math.round(hit.trackTimeMillis / 1000);
    }
  }

  const pickLyrics = (candidate: unknown) => {
    if (!candidate || typeof candidate !== 'object') return false;
    const obj = candidate as Record<string, unknown>;
    const synced = typeof obj.syncedLyrics === 'string' ? obj.syncedLyrics.trim() : '';
    const plain = typeof obj.plainLyrics === 'string' ? obj.plainLyrics.trim() : '';
    if (!synced && !plain) return false;
    if (synced) enriched.syncedLyrics = synced;
    if (plain) enriched.plainLyrics = plain;
    if (!enriched.title && typeof obj.trackName === 'string') enriched.title = obj.trackName;
    if (!enriched.artist && typeof obj.artistName === 'string') enriched.artist = obj.artistName;
    if (!enriched.album && typeof obj.albumName === 'string') enriched.album = obj.albumName;
    return true;
  };

  let foundLyrics = pickLyrics(exactLyrics);
  if (!foundLyrics && Array.isArray(searchLyrics) && searchLyrics.length > 0) {
    const withSynced = searchLyrics.find(
      (item: Record<string, unknown>) =>
        typeof item?.syncedLyrics === 'string' && item.syncedLyrics.trim().length > 0
    );
    foundLyrics = pickLyrics(withSynced || searchLyrics[0]);
  }

  if (!foundLyrics && enriched.title && enriched.artist) {
    const refinedQuery = `${enriched.artist} ${enriched.title}`;
    if (refinedQuery.toLowerCase() !== searchQuery.toLowerCase()) {
      const retryUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(
        enriched.title
      )}&artist_name=${encodeURIComponent(enriched.artist)}${
        enriched.duration ? `&duration=${enriched.duration}` : ''
      }`;
      const retryExact = await fetchJsonWithTimeout(retryUrl, 6000);
      if (!pickLyrics(retryExact)) {
        const retrySearch = await fetchJsonWithTimeout(
          `https://lrclib.net/api/search?q=${encodeURIComponent(refinedQuery)}`,
          6000
        );
        if (Array.isArray(retrySearch) && retrySearch.length > 0) {
          const best =
            retrySearch.find(
              (item: Record<string, unknown>) =>
                typeof item?.syncedLyrics === 'string' && item.syncedLyrics.trim().length > 0
            ) || retrySearch[0];
          pickLyrics(best);
        }
      }
    }
  }

  return enriched;
}

/**
 * Extracts exact Spotify metadata (title, artist, album, year, duration, HD cover, trackList)
 * straight from Spotify's public embed __NEXT_DATA__ and og meta tags.
 */
async function fetchSpotifyDetails(type: 'track' | 'album' | 'playlist', id: string) {
  const embedPageUrl = `https://open.spotify.com/embed/${type}/${id}`;
  const publicPageUrl = `https://open.spotify.com/${type}/${id}`;
  const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(publicPageUrl)}`;

  const [embedHtml, pageHtml, oembed] = await Promise.all([
    fetchTextWithTimeout(embedPageUrl, 7000),
    fetchTextWithTimeout(publicPageUrl, 7000),
    fetchJsonWithTimeout(oembedUrl, 6000),
  ]);

  let title = '';
  let artist = '';
  let album = '';
  let year: number | undefined;
  let duration = 0;
  let coverUrl: string | undefined;
  const tracks: ResolvedTrackEntry[] = [];

  // Parse __NEXT_DATA__ from embed HTML
  if (embedHtml) {
    const nextDataMatch = embedHtml.match(
      /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
    );
    if (nextDataMatch?.[1]) {
      try {
        const parsed = JSON.parse(nextDataMatch[1]);
        const entity = parsed?.props?.pageProps?.state?.data?.entity;
        if (entity && typeof entity === 'object') {
          if (typeof entity.title === 'string') title = entity.title.trim();
          else if (typeof entity.name === 'string') title = entity.name.trim();

          if (Array.isArray(entity.artists) && entity.artists.length > 0) {
            artist = entity.artists
              .map((a: { name?: string }) => a?.name)
              .filter(Boolean)
              .join(', ');
          } else if (typeof entity.subtitle === 'string') {
            artist = entity.subtitle.trim();
          }

          if (typeof entity.releaseDate?.isoString === 'string') {
            const y = parseInt(entity.releaseDate.isoString.slice(0, 4), 10);
            if (y > 1900 && y < 2100) year = y;
          }

          if (typeof entity.duration === 'number' && entity.duration > 0) {
            duration = Math.round(entity.duration / 1000);
          }

          const sources = entity.coverArt?.sources || entity.visualIdentity?.image;
          if (Array.isArray(sources) && sources.length > 0) {
            const bestImg = [...sources].sort(
              (a: { width?: number }, b: { width?: number }) => (b.width || 0) - (a.width || 0)
            )[0];
            if (typeof bestImg?.url === 'string' && bestImg.url.startsWith('http')) {
              coverUrl = bestImg.url;
            }
          }

          // Extract full album / playlist tracklist!
          if (Array.isArray(entity.trackList) && entity.trackList.length > 0) {
            for (const item of entity.trackList.slice(0, 40)) {
              const tTitle = typeof item?.title === 'string' ? item.title.trim() : '';
              if (!tTitle) continue;
              const tArtist =
                typeof item?.subtitle === 'string'
                  ? item.subtitle.replace(/\u00a0/g, ' ').trim()
                  : artist;
              const tDur =
                typeof item?.duration === 'number' && item.duration > 0
                  ? Math.round(item.duration / 1000)
                  : 0;
              const uriParts = typeof item?.uri === 'string' ? item.uri.split(':') : [];
              const trackSpotifyId = uriParts.length >= 3 ? uriParts[2] : undefined;
              tracks.push({
                title: tTitle,
                artist: tArtist || artist || 'Spotify',
                duration: tDur,
                externalId: trackSpotifyId,
                altEmbedUrl: trackSpotifyId
                  ? `https://open.spotify.com/embed/track/${trackSpotifyId}?utm_source=generator`
                  : undefined,
              });
            }
          }
        }
      } catch {
        // fallback cleanly to og tags / oembed
      }
    }
  }

  // Enrich album name / cover / year from OpenGraph tags on public page
  if (pageHtml) {
    const ogTitle = pageHtml.match(/<meta property="og:title" content="([^"]+)"/);
    const ogDesc = pageHtml.match(/<meta property="og:description" content="([^"]+)"/);
    const ogImage = pageHtml.match(/<meta property="og:image" content="([^"]+)"/);

    if (!title && ogTitle?.[1]) title = decodeHtmlEntities(ogTitle[1]);
    if (!coverUrl && ogImage?.[1]) coverUrl = decodeHtmlEntities(ogImage[1]);
    if (ogDesc?.[1]) {
      // Spotify format: "Artist · Album · Song · 1987"
      const parts = decodeHtmlEntities(ogDesc[1])
        .split('·')
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length >= 2) {
        if (!artist) artist = parts[0];
        if (type === 'track' && parts.length >= 3 && !album) album = parts[1];
        const maybeYear = parts.find((p) => /^(19|20)\d{2}$/.test(p));
        if (!year && maybeYear) year = parseInt(maybeYear, 10);
      }
    }
  }

  // Fallback to oEmbed
  if (oembed && typeof oembed === 'object') {
    if (!title && typeof oembed.title === 'string') title = oembed.title.trim();
    if (!coverUrl && typeof oembed.thumbnail_url === 'string') coverUrl = oembed.thumbnail_url;
  }

  return {
    title: title || 'Música de Spotify',
    artist: artist || 'Spotify',
    album: album || title,
    year,
    duration,
    coverUrl,
    tracks,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/resolve-link', async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Ingresa un enlace válido de Spotify o YouTube Music.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'El enlace no tiene un formato válido.' });
      return;
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      res.status(400).json({ error: 'Solo se admiten enlaces http o https.' });
      return;
    }

    // 1. Spotify — resolves FULL track info, HD cover, album tracklist, full-length playback match & synced lyrics!
    const spotify = parseSpotifyUrl(parsed);
    if (spotify) {
      const canonical = `https://open.spotify.com/${spotify.type}/${spotify.id}`;
      const spotifyEmbedUrl = `https://open.spotify.com/embed/${spotify.type}/${spotify.id}?utm_source=generator`;
      const details = await fetchSpotifyDetails(spotify.type, spotify.id);

      if (spotify.type === 'track') {
        // Match full-length official audio + synced lyrics in parallel!
        const [videoId, enriched] = await Promise.all([
          searchYouTubeVideoId(details.artist, details.title),
          enrichTrackMetaAndLyrics({
            title: details.title,
            artist: details.artist,
            album: details.album,
            duration: details.duration,
          }),
        ]);

        const fullEmbedUrl = videoId
          ? `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&enablejsapi=1`
          : spotifyEmbedUrl;

        const result: ResolvedMedia = {
          source: 'spotify',
          embedType: 'track',
          externalId: spotify.id,
          embedUrl: fullEmbedUrl,
          altEmbedUrl: videoId ? spotifyEmbedUrl : undefined,
          sourceUrl: canonical,
          title: details.title,
          artist: details.artist || enriched.artist || 'Spotify',
          album: details.album || enriched.album,
          year: details.year || enriched.year,
          genre: enriched.genre,
          duration: details.duration || enriched.duration || 0,
          coverUrl: details.coverUrl || enriched.coverUrl,
          syncedLyrics: enriched.syncedLyrics,
          plainLyrics: enriched.plainLyrics,
        };
        res.json(result);
        return;
      }

      // Album or Playlist: pre-resolve full stream + lyrics for the first track immediately
      let tracks = details.tracks;
      if (tracks.length > 0) {
        const first = tracks[0];
        const [videoId, enriched] = await Promise.all([
          searchYouTubeVideoId(first.artist, first.title),
          enrichTrackMetaAndLyrics({
            title: first.title,
            artist: first.artist,
            album: details.title,
            duration: first.duration,
          }),
        ]);
        tracks[0] = {
          ...first,
          embedUrl: videoId
            ? `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&enablejsapi=1`
            : first.altEmbedUrl || spotifyEmbedUrl,
          syncedLyrics: enriched.syncedLyrics,
          plainLyrics: enriched.plainLyrics,
        };
      }

      const result: ResolvedMedia = {
        source: 'spotify',
        embedType: spotify.type,
        externalId: spotify.id,
        embedUrl: tracks[0]?.embedUrl || spotifyEmbedUrl,
        altEmbedUrl: spotifyEmbedUrl,
        sourceUrl: canonical,
        title: details.title,
        artist: details.artist,
        album: details.title,
        year: details.year,
        coverUrl: details.coverUrl,
        tracks,
      };
      res.json(result);
      return;
    }

    // 2. YouTube / YouTube Music
    const yt = parseYouTubeUrl(parsed);
    if (yt) {
      const canonical =
        yt.type === 'playlist'
          ? `https://www.youtube.com/playlist?list=${yt.id}`
          : `https://www.youtube.com/watch?v=${yt.id}`;

      const oembed = await fetchJsonWithTimeout(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(canonical)}&format=json`
      );

      let title = yt.type === 'playlist' ? 'Playlist de YouTube Music' : 'Pista de YouTube Music';
      let artist = 'YouTube Music';
      let coverUrl: string | undefined =
        yt.type === 'video' ? `https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg` : undefined;

      if (oembed && typeof oembed === 'object') {
        if (typeof oembed.title === 'string' && oembed.title.trim()) {
          title = oembed.title.trim();
        }
        if (typeof oembed.author_name === 'string' && oembed.author_name.trim()) {
          artist = oembed.author_name.replace(/\s*-\s*Topic$/i, '').trim();
        }
        if (typeof oembed.thumbnail_url === 'string' && oembed.thumbnail_url.startsWith('http')) {
          coverUrl = oembed.thumbnail_url;
        }
      }

      const enriched = await enrichTrackMetaAndLyrics({ title, artist });

      const embedUrl =
        yt.type === 'playlist'
          ? `https://www.youtube.com/embed/videoseries?list=${yt.id}&autoplay=1&enablejsapi=1`
          : `https://www.youtube.com/embed/${yt.id}?autoplay=1&rel=0&enablejsapi=1`;

      const result: ResolvedMedia = {
        source: 'youtube',
        embedType: yt.type,
        externalId: yt.id,
        embedUrl,
        sourceUrl: canonical,
        title,
        artist,
        year: enriched.year,
        genre: enriched.genre,
        duration: enriched.duration || 0,
        coverUrl: coverUrl || enriched.coverUrl,
        syncedLyrics: enriched.syncedLyrics,
        plainLyrics: enriched.plainLyrics,
      };
      res.json(result);
      return;
    }

    res.status(400).json({
      error: 'Enlace no reconocido. Usa un enlace de Spotify o YouTube Music.',
    });
  });

  // On-demand full-length stream resolver (for subsequent tracks inside imported Spotify albums/playlists)
  app.post('/api/find-full-stream', async (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const artist = typeof req.body?.artist === 'string' ? req.body.artist.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Título requerido' });
      return;
    }
    const [videoId, enriched] = await Promise.all([
      searchYouTubeVideoId(artist, title),
      enrichTrackMetaAndLyrics({ title, artist }),
    ]);
    res.json({
      embedUrl: videoId
        ? `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&enablejsapi=1`
        : null,
      duration: enriched.duration || 0,
      syncedLyrics: enriched.syncedLyrics,
      plainLyrics: enriched.plainLyrics,
    });
  });

  // Auto-enrich track metadata (cover art, album, year, genre) via iTunes Search
  // and synced/plain lyrics via LRCLIB — zero API keys required!
  app.post('/api/enrich-track', async (req, res) => {
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title : '';
    const rawArtist = typeof req.body?.artist === 'string' ? req.body.artist : '';
    const rawAlbum = typeof req.body?.album === 'string' ? req.body.album : '';
    const rawDuration =
      typeof req.body?.duration === 'number' && Number.isFinite(req.body.duration)
        ? Math.round(req.body.duration)
        : 0;

    if (!rawTitle && !rawArtist) {
      res.status(400).json({ error: 'Se requiere título o artista para buscar.' });
      return;
    }

    const enriched = await enrichTrackMetaAndLyrics({
      title: rawTitle,
      artist: rawArtist,
      album: rawAlbum,
      duration: rawDuration,
    });
    res.json(enriched);
  });

  if (process.env.NODE_ENV !== 'production') {
    // Serve a clean WebSocket-free /@vite/client shim so Vite never tries to open
    // an unsupported HMR WebSocket through the preview proxy.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    decline() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, process.env.HOST || '0.0.0.0', () => {
    console.log(`музыка server running on http://localhost:${PORT}`);
  });
}

void startServer();
