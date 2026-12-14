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
  const images = Array.isArray(item?.imageInfo) ? item.imageInfo : [];
  const image = images.find(x => x?.type === 'portrait') ||
    images.find(x => x?.type === 'landscape') || images[0];
  if (!image?.url) return undefined;
  return image.url.startsWith('http') ? image.url : `https://isa-1.mxplay.com/${image.url.replace(/^\/+/, '')}`;
}

function normalizeItem(item) {
  if (!item?.id || !['movie', 'tvshow'].includes(item.type)) return null;

  // MX Player's tvshow container is not playable via /detail/video.
  // Link the series card to its API-provided first playable episode instead.
  const playableId = item.type === 'tvshow' ? item.firstVideo?.id : item.id;
  if (!playableId) return null;

  const meta = {
    id: item.type === 'tvshow' ? `mxp:episode:${playableId}` : `mxp:movie:${playableId}`,
    type: item.type === 'tvshow' ? 'series' : 'movie',
    name: String(item.title || item.name || 'Untitled')
  };
  const poster = imageFor(item);
  if (poster) meta.poster = poster;
  if (item.description) meta.description = String(item.description).slice(0, 2000);
  if (item.releaseDate) meta.releaseInfo = String(item.releaseDate).slice(0, 32);
  if (Array.isArray(item.genres)) {
    meta.genres = item.genres.map(g => typeof g === 'string' ? g : g?.name).filter(Boolean);
  }
  return meta;
}

async function searchCatalog(query, type, skip = 0) {
  if (!query) return [];
  const payload = await request('/search/resultv2', { query }, 'POST', {});
  const sections = Array.isArray(payload?.sections) ? payload.sections :
    Array.isArray(payload?.data?.sections) ? payload.data.sections : [];
  const seen = new Set();
  const results = [];
  for (const section of sections) {
    for (const item of (section?.items || [])) {
      const meta = normalizeItem(item);
      if (!meta || meta.type !== type || seen.has(meta.id)) continue;
      seen.add(meta.id);
      results.push(meta);
    }
  }
  return results.slice(skip, skip + 50);
}

function unpackId(raw) {
  const match = /^mxp:(movie|episode):([a-f0-9-]+)$/i.exec(String(raw || ''));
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
  if (parsed.mxType === 'episode' && requestedType !== 'series') return [];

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

module.exports = { searchCatalog, resolveMxStreams };
