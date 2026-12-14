'use strict';

const { randomUUID } = require('node:crypto');

// Unofficial adapter for the public MX Player web endpoints.
// No account/session bypass, DRM circumvention, or media proxying.
const API = 'https://api.mxplayer.in/v1/web';
const CDN = 'https://d3sgzbosmwirao.cloudfront.net/';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36';
const LANGUAGES = process.env.MXPLAYER_CONTENT_LANGUAGES || 'hi,en,mr,pa,bn,ml,kn,gu,te,ta';
const USER_ID = randomUUID();
const TIMEOUT_MS = 15000;
const showPages = new Map();
const showMetas = new Map();
const INDIAN_LANGUAGES = new Set(['hindi','tamil','telugu','kannada','malayalam','bengali','marathi','punjabi','gujarati','odia','assamese']);

function belongsToRegion(item, region) {
  if (!region || region === 'all') return true;
  const langs = (Array.isArray(item?.languages) ? item.languages : []).map(value => String(value?.name || value).toLowerCase().trim());
  const indian = langs.some(language => INDIAN_LANGUAGES.has(language));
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
  const raw = item?.imageInfo;
  const images = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw) : [];
  const image = images.find(x => x?.type === 'portrait' && (x.url || x.src)) ||
    images.find(x => x?.type === 'landscape' && (x.url || x.src)) ||
    images.find(x => x?.url || x?.src) || null;
  const value = image?.url || image?.src || item?.poster || item?.image;
  if (typeof value !== 'string' || !value.trim()) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  return `https://isa-1.mxplay.com/${value.replace(/^\/+/, '')}`;
}

function normalizeItem(item) {
  if (!item?.id || !['movie', 'tvshow'].includes(item.type)) return null;

  // MX Player's tvshow container is not playable via /detail/video.
  // Link the series card to its API-provided first playable episode instead.
  if (item.type === 'tvshow' && item.webUrl) showPages.set(String(item.id), item.webUrl);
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
  const seen = new Set();
  const results = [];
  let next = '';
  for (let pageNo = 0; pageNo < 12; pageNo++) {
    const extra = { pageSize: pageNo === 0 ? '2' : '4' };
    if (next) for (const [key, value] of new URLSearchParams(next)) extra[key] = value;
    const response = await request(`/home/tab/${encodeURIComponent(tabId)}`, extra);
    const data = response?.data ?? response;
    const sections = Array.isArray(data?.sections) ? data.sections : [];
    for (const section of sections) {
      for (const item of (section?.items || [])) {
        const meta = normalizeItem(item);
        if (!meta || meta.type !== type || !belongsToRegion(item, region) || seen.has(meta.id)) continue;
        seen.add(meta.id);
        results.push(meta);
      }
    }
    next = data?.next || '';
    if (!next) break;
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

function pickStream(detail) {
  if (!detail || detail.statusCode === 1000) return null;
  const stream = detail.stream || {};
  if (stream.drmProtect === true) return null;

  const hls = stream.hls || {};
  const dash = stream.dash || {};
  const third = stream.thirdParty || {};
  const alt = stream.altBalaji || {};
  const mx = stream.mxplay || {};

  const hlsUrl = toCdnUrl(
    hls.high || hls.base || hls.main || hls.url ||
    third.hlsUrl || alt.hlsUrl || mx.hls?.high
  );
  const dashUrl = toCdnUrl(
    dash.high || dash.base || dash.main || dash.url ||
    third.dashUrl || alt.dashUrl || mx.dash?.high
  );
  return hlsUrl || dashUrl;
}

async function resolveMxStreams(rawId, requestedType) {
  const parsed = unpackId(rawId);
  if (!parsed) return [];
  if (parsed.mxType === 'movie' && requestedType !== 'movie') return [];
  if (['tvshow', 'episode'].includes(parsed.mxType) && requestedType !== 'series') return [];
  if (parsed.mxType === 'tvshow') return [];

  const detail = await request('/detail/video', {
    type: parsed.mxType,
    id: parsed.id
  });
  const url = pickStream(detail);
  if (!url) return [];

  const title = detail.title || 'MX Player';
  const language = Array.isArray(detail.languages) ? detail.languages.join(', ') : '';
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
  if (!response.ok) throw new Error(\`MX Player show page HTTP \${response.status}\`);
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
  const state = await getShowState(page);
  const show = getShowEntity(state);
  const cachedMeta = showMetas.get(String(parsed.id));
  if (!show) return cachedMeta ? { meta: { ...cachedMeta, videos: [] } } : null;

  const videos = [];
  const tabs = show.tabs || [];
  const episodeTab = tabs.find(tab => tab?.type === 'tvshowepisodes');
  const seasons = (episodeTab?.containers || []).filter(item => item?.type === 'season' && item.id);
  for (let index = 0; index < seasons.length; index++) {
    const season = seasons[index];
    let next = '';
    for (let pageNo = 0; pageNo < 30; pageNo++) {
      const extra = { type: 'season', id: season.id, sortOrder: '0' };
      if (next) {
        for (const [key, value] of new URLSearchParams(next)) extra[key] = value;
      }
      const response = await request('/detail/tab/tvshowepisodes', extra);
      const payload = response?.data ?? response;
      const items = Array.isArray(payload) ? payload : (payload?.items || []);
      for (const item of items) {
        if (!item?.id) continue;
        videos.push({
          id: `mxp:episode:${item.id}`,
          title: String(item.title || `Episode ${item.episodeNo || videos.length + 1}`),
          season: Number(season.sequence || season.season_number || season.seasonNo || index + 1),
          episode: Number(item.episodeNo || item.episode_number || videos.length + 1),
          overview: item.description || undefined,
          thumbnail: imageFor(item)
        });
      }
      next = payload?.next || '';
      if (!next || !items.length) break;
    }
  }
  return {
    meta: {
      id: rawId,
      type: 'series',
      name: String(show.title || show.name || 'MX Player Series'),
      poster: imageFor(show),
      videos
    }
  };
}

module.exports = { searchCatalog, getHomeCatalog, resolveMxStreams, getSeriesMeta };
