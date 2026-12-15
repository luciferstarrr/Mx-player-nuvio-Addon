'use strict';

const { randomUUID } = require('node:crypto');

// Unofficial adapter for the public MX Player web endpoints.
// No account/session bypass, DRM circumvention, or media proxying.
const API = 'https://api.mxplayer.in/v1/web';
const CDN = 'https://d3sgzbosmwirao.cloudfront.net/';
const USER_AGENT = process.env.MXPLAYER_USER_AGENT || 'Mozilla/5.0 (Linux; Android 16; SM-S936B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const LANGUAGES = process.env.MXPLAYER_CONTENT_LANGUAGES || 'hi,en,tr';
const USER_ID = randomUUID();
const TIMEOUT_MS = 15000;
const showPages = new Map();
const showMetas = new Map();
const showFirstVideos = new Map();
const INDIAN_LANGUAGES = new Set(['hindi','tamil','telugu','kannada','malayalam','bengali','marathi','punjabi','gujarati','odia','assamese']);
const TURKISH_LANGUAGES = new Set(['turkish','türkçe','tr']);

function languageValues(value, out = []) {
  if (value == null) return out;
  if (Array.isArray(value)) {
    for (const item of value) languageValues(item, out);
    return out;
  }
  if (typeof value === 'object') {
    for (const key of ['name', 'language', 'languageName', 'countryName', 'country', 'code', 'isoCode', 'alpha2', 'alpha3', 'title', 'value']) {
      if (value[key] != null && typeof value[key] !== 'object') out.push(String(value[key]));
    }
    return out;
  }
  out.push(String(value));
  return out;
}

function belongsToRegion(item, region) {
  if (!region || region === 'all') return true;

  // Prefer production/origin country over audio or subtitle languages.
  // MX's available-language list can include dubbed tracks and is not a
  // reliable signal of where a series or movie was produced.
  const countryFields = [
    item?.country, item?.countries, item?.countryName, item?.country_name,
    item?.originCountry, item?.origin_country, item?.countryOfOrigin,
    item?.productionCountry, item?.productionCountries,
    item?.production_country, item?.production_countries,
    item?.contentCountry, item?.countryInfo
  ];
  const countries = countryFields.flatMap(value => languageValues(value))
    .map(value => value.toLowerCase().trim());
  if (countries.length) {
    const isIndia = countries.some(value =>
      /^(india|ind|in|bharat)$/i.test(value) || /\bindia\b/.test(value)
    );
    const isTurkey = countries.some(value =>
      /^(turkey|türkiye|turkiye|tr)$/i.test(value) || /\b(turkey|türkiye)\b/i.test(value)
    );
    if (region === 'turkish') return isTurkey;
    return region === 'indian' ? isIndia : !isIndia;
  }

  // Fall back only to primary/original content-language fields. Do not use
  // "languages"/language packs, which may describe dubbing and subtitles.
  const languageFields = [
    item?.originalLanguage, item?.original_language,
    item?.primaryLanguage, item?.primary_language,
    item?.language, item?.languageName,
    item?.contentLanguage, item?.content_language,
    // Last-resort fallback: some MX catalogue cards expose only their
    // available language list. Country/original-language fields above always
    // take precedence so dubbed tracks cannot override known origin metadata.
    item?.languages
  ];
  const langs = languageFields.flatMap(value => languageValues(value))
    .map(value => value.toLowerCase().trim());
  if (!langs.length) return false;

  if (region === 'turkish') {
    return langs.some(language => TURKISH_LANGUAGES.has(language.replace(/[_-]/g, ' ')) || /^(tr)(\\b|[-_])/.test(language));
  }

  const indian = langs.some(language => {
    const normalized = language.replace(/[_-]/g, ' ');
    return INDIAN_LANGUAGES.has(normalized) ||
      /^(hi|ta|te|kn|ml|bn|mr|pa|gu|or|as)(\b|[-_])/.test(language);
  });
  return region === 'indian' ? indian : !indian;
}

function params(extra = {}) {
  return new URLSearchParams({
    'device-density': '2',
    platform: 'com.mxplay.desktop',
    'content-languages': LANGUAGES,
    'kids-mode-enabled': 'false',
    userid: USER_ID,
    ...extra
  });
}

async function request(path, extra = {}, method = 'GET', body) {
  const response = await fetch(`${API}${path}?${params(extra)}`, {
    method,
    headers: {
      'user-agent': USER_AGENT,
      accept: 'application/json, text/plain, */*',
      referer: 'https://www.mxplayer.in/',
      origin: 'https://www.mxplayer.in',
      ...(body !== undefined ? { 'content-type': 'application/json' } : {})
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`MX Player API HTTP ${response.status} at ${path}`);
  const data = await response.json();
  if (data?.error) throw new Error(data.detail || 'MX Player API returned an error');
  return data;
}

function imageFor(item) {
  if (!item || typeof item !== 'object') return undefined;

  // MX catalogue cards need portrait artwork. Keep imageInfo separate from
  // titleContentImageInfo: the latter can contain wide banner art and must
  // never outrank a real portrait poster just because it is landscape.
  const candidates = [];
  const add = (value, hint = '', source = '') => {
    if (!value) return;
    if (typeof value === 'string') {
      candidates.push({ url: value.trim(), type: hint, source });
      return;
    }
    if (Array.isArray(value)) {
      for (const entry of value) add(entry, hint, source);
      return;
    }
    if (typeof value === 'object') {
      const url = value.url || value.src || value.imageUrl || value.image_url ||
        value.thumbnailUrl || value.posterUrl || value.path;
      if (typeof url === 'string' && url.trim()) {
        candidates.push({ url: url.trim(), type: value.type || value.name || hint, source });
      } else {
        for (const [key, nested] of Object.entries(value)) add(nested, key, source);
      }
    }
  };

  add(item.imageInfo, '', 'imageInfo');
  add(item.poster, 'poster', 'poster');
  add(item.portrait, 'portrait', 'portrait');
  add(item.cover, 'cover', 'cover');
  add(item.coverImage, 'cover', 'coverImage');
  add(item.thumbnail, 'thumbnail', 'thumbnail');
  add(item.images, '', 'images');
  add(item.titleContentImageInfo, '', 'titleContentImageInfo');
  add(item.image, '', 'image');
  add(item.posterUrl, 'poster', 'posterUrl');
  add(item.imageUrl, '', 'imageUrl');
  add(item.thumbnailUrl, 'thumbnail', 'thumbnailUrl');
  add(item.landscape, 'landscape', 'landscape');

  const selected =
    candidates.find(x => x.source === 'imageInfo' && /portrait|poster|vertical/i.test(String(x.type))) ||
    candidates.find(x => /portrait|poster|vertical|cover/i.test(String(x.type))) ||
    candidates.find(x => x.source === 'imageInfo' && /landscape|horizontal/i.test(String(x.type))) ||
    candidates.find(x => /landscape|horizontal/i.test(String(x.type))) ||
    candidates[0];
  if (!selected?.url) return undefined;

  const value = selected.url;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('//')) return 'https:' + value;
  return 'https://qqcdnpictest.mxplay.com/' + value.replace(/^\/+/, '');
}

function normalizeItem(item) {
  if (!item?.id || !['movie', 'tvshow'].includes(item.type)) return null;

  // MX Player's tvshow container is not playable via /detail/video.
  // Link the series card to its API-provided first playable episode instead.
  if (item.type === 'tvshow' && item.webUrl) showPages.set(String(item.id), item.webUrl);
  if (item.type === 'tvshow' && item.firstVideo?.id) showFirstVideos.set(String(item.id), item.firstVideo);
  const meta = {
    id: item.type === 'tvshow' ? `mxp:tvshow:${item.id}` : `mxp:movie:${item.id}`,
    type: item.type === 'tvshow' ? 'series' : 'movie',
    name: String(item.title || item.name || 'Untitled')
  };
  const poster = imageFor(item);
  if (poster) meta.poster = poster;
  if (item.type === 'tvshow') showMetas.set(String(item.id), meta);
  if (item.description) meta.description = String(item.description).slice(0, 2000);
  if (item.releaseDate) meta.releaseInfo = String(item.releaseDate).slice(0, 32);
  if (Array.isArray(item.genres)) {
    meta.genres = item.genres.map(g => typeof g === 'string' ? g : g?.name).filter(Boolean);
  }
  return meta;
}

async function getBrowseCatalog(type, skip = 0, region = 'all') {
  const results = [];
  const seen = new Set();
  // MX's browse endpoint is separate from its homepage tab feed.
  // Fetch pages independently so a short homepage section cannot cap the catalogue.
  for (let page = 1; page <= 100 && results.length < skip + 50; page++) {
    const response = await request('/detail/browseItem', {
      pageSize: '20',
      isCustomized: 'true',
      pageNum: String(page),
      type: type === 'movie' ? '1' : '2'
    });
    const payload = response?.data ?? response;
    const items = Array.isArray(payload) ? payload :
      Array.isArray(payload?.items) ? payload.items :
      Array.isArray(payload?.data) ? payload.data : [];
    if (!items.length) break;
    for (const item of items) {
      const meta = normalizeItem(item);
      if (!meta || meta.type !== type || !belongsToRegion(item, region) || seen.has(meta.id)) continue;
      seen.add(meta.id);
      results.push(meta);
    }
    if (items.length < 20) break;
  }
  return results.slice(skip, skip + 50);
}

async function searchCatalog(query, type, skip = 0, region = 'all') {
  if (!query) return [];
  const payload = await request('/search/resultv2', { query }, 'POST', {});
  const sections = Array.isArray(payload?.sections) ? payload.sections :
    Array.isArray(payload?.data?.sections) ? payload.data.sections : [];
  const seen = new Set();
  const results = [];
  for (const section of sections) {
    for (const item of (section?.items || [])) {
      const meta = normalizeItem(item);
      if (!meta || meta.type !== type || !belongsToRegion(item, region) || seen.has(meta.id)) continue;
      seen.add(meta.id);
      results.push(meta);
    }
  }
  return results.slice(skip, skip + 50);
}


async function getHomeCatalog(type, skip = 0, region = 'all') {
  const tabId = process.env.MXPLAYER_HOME_TAB_ID || '87c3ddc974dcf12294e9412bec44b097';
  const seenItems = new Set();
  const seenCursors = new Set();
  const results = [];
  let next = '';
  let pageSize = 2;

  // MX Player's web client starts with two sections, then requests four
  // sections per continuation page. Keep paging until this catalogue's
  // requested window is filled, rather than stopping after a small sample.
  for (let pageNo = 0; pageNo < 80; pageNo++) {
    const extra = { pageSize: String(pageSize) };
    if (next) {
      for (const [key, value] of new URLSearchParams(next)) extra[key] = value;
    }
    const response = await request(`/home/tab/${encodeURIComponent(tabId)}`, extra);
    const data = response?.data ?? response;
    const sections = Array.isArray(data?.sections) ? data.sections : [];

    for (const section of sections) {
      for (const item of (section?.items || [])) {
        const meta = normalizeItem(item);
        if (!meta || meta.type !== type || !belongsToRegion(item, region) || seenItems.has(meta.id)) continue;
        seenItems.add(meta.id);
        results.push(meta);
      }
    }

    next = typeof data?.next === 'string' ? data.next : '';
    if (!next || seenCursors.has(next) || results.length >= skip + 50) break;
    seenCursors.add(next);
    pageSize = 4;
  }
  return results.slice(skip, skip + 50);
}

function unpackId(raw) {
  const match = /^mxp:(movie|tvshow|episode):([a-f0-9-]+)$/i.exec(String(raw || ''));
  return match ? { mxType: match[1], id: match[2] } : null;
}

function toCdnUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const candidate = /^https?:\/\//i.test(value) ? value :
    `${CDN}${value.replace(/^\/+/, '')}`;
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function firstUrl(value) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return null;
  for (const key of ['high', 'base', 'main', 'medium', 'low', 'url', 'src', 'master']) {
    if (typeof value[key] === 'string' && value[key]) return value[key];
  }
  return null;
}

function pickStream(response) {
  const detail = response?.data && typeof response.data === 'object' ? response.data : response;
  if (!detail || Number(detail.statusCode) === 1000) return null;
  const stream = detail.stream || detail.video?.stream || detail.playback || {};
  if (stream.drmProtect === true || stream.drm_protect === true) return null;

  const hls = stream.hls || stream.HLS || stream.m3u8;
  const dash = stream.dash || stream.DASH || stream.mpd;
  const third = stream.thirdParty || stream.third_party || {};
  const alt = stream.altBalaji || stream.alt_balaji || {};
  const mx = stream.mxplay || stream.mxPlayer || {};

  const hlsUrl = toCdnUrl(
    firstUrl(hls) || firstUrl(stream.hlsUrl) || firstUrl(stream.hls_url) ||
    firstUrl(third.hlsUrl || third.hls_url) || firstUrl(alt.hlsUrl) ||
    firstUrl(mx.hls)
  );
  const dashUrl = toCdnUrl(
    firstUrl(dash) || firstUrl(stream.dashUrl) || firstUrl(stream.dash_url) ||
    firstUrl(third.dashUrl || third.dash_url) || firstUrl(alt.dashUrl) ||
    firstUrl(mx.dash)
  );
  return hlsUrl || dashUrl;
}

async function resolveMxStreams(rawId, requestedType) {
  const parsed = unpackId(rawId);
  if (!parsed) return [];
  if (parsed.mxType === 'movie' && requestedType !== 'movie') return [];
  if (['tvshow', 'episode'].includes(parsed.mxType) && requestedType !== 'series') return [];
  let contentType = parsed.mxType;
  let contentId = parsed.id;
  if (parsed.mxType === 'tvshow') {
    const page = await findShowPage(parsed.id);
    if (!page) return [];
    const seo = await resolveSeo(page);
    let seasonId = seo?.dependencies?.season?.id;
    if (!seasonId) {
      const state = await getShowState(page);
      const first = findFirstEpisode(state);
      if (first?.type === 'episode' && first.id) {
        contentType = 'episode';
        contentId = first.id;
      } else if (first?.type === 'season' && first.id) seasonId = first.id;
    }
    if (seasonId) {
      const episodes = await getSeasonEpisodes(seasonId);
      const firstEpisode = episodes.find(item => item?.id);
      if (firstEpisode) {
        contentType = 'episode';
        contentId = firstEpisode.id;
      }
    }
    // MX's public show card often includes firstVideo even when the SEO
    // resolver does not expose a season dependency. Use only that public ID.
    if (contentType === 'tvshow') {
      const firstVideo = showFirstVideos.get(String(parsed.id));
      if (firstVideo?.id && ['episode', 'movie'].includes(firstVideo.type || 'episode')) {
        contentType = firstVideo.type || 'episode';
        contentId = firstVideo.id;
      }
    }
    if (contentType !== 'episode') return [];
  }
  let response = await request('/detail/video', { type: contentType, id: contentId });
  let detail = response?.data && typeof response.data === 'object' ? response.data : response;
  let url = pickStream(response);

  // MX's public API returns statusCode 1000 for a tvshow container. The
  // upstream client resolves firstVideo.webUrl through the SEO endpoint
  // before requesting the actual episode stream; mirror that public flow.
  if (!url && parsed.mxType === 'tvshow') {
    const firstVideo = showFirstVideos.get(String(parsed.id));
    if (firstVideo?.webUrl) {
      const episode = await resolveSeo(firstVideo.webUrl);
      if (episode?.id && episode.type === 'episode') {
        contentType = 'episode';
        contentId = episode.id;
        response = await request('/detail/video', { type: contentType, id: contentId });
        detail = response?.data && typeof response.data === 'object' ? response.data : response;
        url = pickStream(response);
      }
    }
  }

  if (!url) {
    console.error('MX Player detail returned no supported non-DRM HLS/DASH stream; type:', contentType, 'id:', contentId, 'statusCode:', detail?.statusCode);
    return [];
  }

  const title = detail.title || detail.display_title || 'MX Player';
  const language = Array.isArray(detail.languages)
    ? detail.languages.map(value => String(value?.name || value)).join(', ')
    : String(detail.language || '');
  return [{
    name: 'MX Player',
    title: [title, language].filter(Boolean).join(' • '),
    url,
    behaviorHints: { notWebReady: false }
  }];
}


async function getShowState(webUrl) {
  let url;
  try {
    url = new URL(webUrl, 'https://www.mxplayer.in');
    if (url.hostname !== 'www.mxplayer.in' && url.hostname !== 'mxplayer.in') return null;
  } catch { return null; }
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, referer: 'https://www.mxplayer.in/' },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error('MX Player show page HTTP ' + response.status);
  const html = await response.text();
  const marker = html.match(/__mxs__\s*=\s*/);
  if (!marker) return null;
  const start = marker.index + marker[0].length;
  const open = html.indexOf('{', start);
  if (open < 0) return null;
  let depth = 0, inString = false, escaped = false;
  for (let i = open; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) {
      try { return JSON.parse(html.slice(open, i + 1)); } catch { return null; }
    }
  }
  return null;
}

async function resolveSeo(path) {
  const query = new URLSearchParams({
    url: path,
    'device-density': '2',
    platform: 'com.mxplay.desktop',
    'content-languages': LANGUAGES,
    'kids-mode-enabled': 'false',
    userid: USER_ID
  });
  const response = await fetch('https://seo.mxplayer.in/v1/api/seo/get-url-details?' + query, {
    headers: { 'user-agent': USER_AGENT, accept: 'application/json, text/plain, */*', referer: 'https://www.mxplayer.in/' },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error('MX SEO API HTTP ' + response.status);
  const payload = await response.json();
  return payload?.data || null;
}

async function getSeasonEpisodes(seasonId) {
  const episodes = [];
  const seen = new Set();
  const cursors = new Set();
  let next = '';
  for (let page = 0; page < 100; page++) {
    const extra = { type: 'season', id: seasonId, sortOrder: '0' };
    if (next) {
      for (const [key, value] of new URLSearchParams(next)) extra[key] = value;
    }
    const response = await request('/detail/tab/tvshowepisodes', extra);
    const payload = response?.data ?? response;
    const items = Array.isArray(payload) ? payload :
      Array.isArray(payload?.items) ? payload.items :
      Array.isArray(payload?.episodes) ? payload.episodes : [];
    for (const item of items) {
      if (!item?.id || seen.has(String(item.id))) continue;
      seen.add(String(item.id));
      episodes.push(item);
    }
    const cursor = typeof payload?.next === 'string' ? payload.next : '';
    if (!cursor || cursors.has(cursor) || items.length === 0) break;
    cursors.add(cursor);
    next = cursor;
  }
  return episodes;
}

function getShowEntity(state) {
  const entities = state?.entities || {};
  return Object.values(entities).find(entity => entity?.type === 'tvshow') || null;
}

function findFirstEpisode(state) {
  const show = getShowEntity(state);
  for (const tab of (show?.tabs || [])) {
    if (tab?.type !== 'tvshowepisodes') continue;
    for (const container of (tab?.containers || [])) {
      if (container?.type === 'season' && container.id) {
        return { id: container.id, type: 'season' };
      }
      if (container?.type === 'episode' && container.id) return container;
    }
  }
  return null;
}

async function findShowPage(showId) {
  const cached = showPages.get(String(showId));
  if (cached) return cached;

  // Rehydrate the page URL after a process restart by searching for the
  // exact public show ID; never accept a different result as a match.
  const payload = await request('/search/resultv2', { query: String(showId) }, 'POST', {});
  const sections = Array.isArray(payload?.sections) ? payload.sections :
    Array.isArray(payload?.data?.sections) ? payload.data.sections : [];
  for (const section of sections) {
    for (const item of (section?.items || [])) {
      if (item?.type === 'tvshow' && String(item.id) === String(showId) && item.webUrl) {
        showPages.set(String(showId), item.webUrl);
        if (item.firstVideo?.id) showFirstVideos.set(String(showId), item.firstVideo);
        return item.webUrl;
      }
    }
  }
  return null;
}

async function getSeriesMeta(rawId) {
  const parsed = unpackId(rawId);
  if (!parsed || parsed.mxType !== 'tvshow') return null;
  const page = await findShowPage(parsed.id);
  if (!page) return null;
  let seo = null;
  try { seo = await resolveSeo(page); } catch (error) {
    console.error('MX Player SEO metadata failed:', error.message);
  }
  let state = null;
  try { state = await getShowState(page); } catch (error) {
    console.error('MX Player show page parse failed:', error.message);
  }
  const show = getShowEntity(state);
  const base = showMetas.get(String(parsed.id)) || {};
  const meta = {
    id: rawId,
    type: 'series',
    name: String(show?.title || show?.name || seo?.title || base.name || 'MX Player Series'),
    poster: imageFor(show) || base.poster || imageFor(seo),
    description: show?.description || seo?.description || base.description
  };
  const seasonMap = new Map();
  for (const season of (show?.tabs || []).flatMap(tab =>
    tab?.type === 'tvshowepisodes' ? (tab.containers || []) : [])) {
    if (season?.type === 'season' && season.id) seasonMap.set(String(season.id), season);
  }
  const seoSeason = seo?.dependencies?.season;
  if (seoSeason?.id && !seasonMap.has(String(seoSeason.id))) {
    seasonMap.set(String(seoSeason.id), { id: seoSeason.id, name: seoSeason.name, sequence: seoSeason.season_no });
  }
  const videos = [];
  for (const [index, season] of [...seasonMap.values()].entries()) {
    let items = [];
    try { items = await getSeasonEpisodes(season.id); } catch (error) {
      console.error('MX Player season episodes failed:', error.message);
    }
    for (const [episodeIndex, item] of items.entries()) {
      if (!item?.id) continue;
      videos.push({
        id: 'mxp:episode:' + item.id,
        title: String(item.title || 'Episode ' + (item.episodeNo || episodeIndex + 1)),
        season: Number(season.sequence || season.season_no || index + 1),
        episode: Number(item.episodeNo || item.episode_number || episodeIndex + 1),
        overview: item.description || undefined,
        thumbnail: imageFor(item)
      });
    }
  }
  meta.videos = videos;
  return { meta };
}

module.exports = { searchCatalog, getHomeCatalog, getBrowseCatalog, resolveMxStreams, getSeriesMeta };
