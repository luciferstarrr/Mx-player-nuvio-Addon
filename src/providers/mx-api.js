'use strict';

// MX Player's public web API adapter. This is an unofficial integration:
// endpoints may change without notice. It does not log in, bypass DRM,
// or proxy/modify media URLs.
const API = 'https://api.mxplayer.in/v1/web';
const CDN = 'https://d3sgzbosmwirao.cloudfront.net/';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36';
const LANGUAGES = process.env.MXPLAYER_CONTENT_LANGUAGES || 'hi,en,ta,te,kn,ml,bn,mr,pa,gu';
const TIMEOUT_MS = 12000;

function params(extra = {}) {
  return new URLSearchParams({
    'device-density': '2',
    platform: 'com.mxplay.desktop',
    'content-languages': LANGUAGES,
    'kids-mode-enabled': 'false',
    userid: globalThis.crypto?.randomUUID?.() || 'mxplayer-nuvio-addon',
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
      ...(body ? { 'content-type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`MX Player API returned HTTP ${response.status}`);
  return response.json();
}

function imageFor(item) {
  const images = Array.isArray(item.imageInfo) ? item.imageInfo : [];
  const image = images.find(x => x?.type === 'portrait') ||
    images.find(x => x?.type === 'landscape') || images[0];
  if (!image?.url) return undefined;
  return image.url.startsWith('http') ? image.url : `https://isa-1.mxplay.com/${image.url.replace(/^\/+/, '')}`;
}

function normalizeItem(item) {
  if (!item || !item.id || !['movie', 'tvshow'].includes(item.type)) return null;
  const type = item.type === 'tvshow' ? 'series' : 'movie';
  const meta = {
    id: item.type === 'tvshow' && item.firstVideo?.id ? `mxp:episode:${item.firstVideo.id}` : `mxp:${item.type}:${item.id}`,
    type,
    name: String(item.title || item.name || 'Untitled')
  };
  const poster = imageFor(item);
  if (poster) meta.poster = poster;
  if (item.description) meta.description = String(item.description).slice(0, 2000);
  if (item.releaseDate) meta.releaseInfo = String(item.releaseDate).slice(0, 32);
  if (Array.isArray(item.genres)) meta.genres = item.genres.map(g => typeof g === 'string' ? g : g?.name).filter(Boolean);
  return meta;
}

async function searchCatalog(query, type, skip = 0) {
  if (!query) return [];
  const payload = await request('/search/resultv2', { query }, 'POST', {});
  const sections = payload?.sections || payload?.data?.sections || [];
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
  const match = /^mxp:(movie|tvshow|episode):([^:]+)$/.exec(String(raw || ''));
  return match ? { mxType: match[1], id: match[2] } : null;
}

function pickStream(detail) {
  const stream = detail?.stream || {};
  if (stream.drmProtect === true) return null;
  const hls = stream.hls || {};
  const dash = stream.dash || {};
  const third = stream.thirdParty || {};
  const alt = stream.altBalaji || {};
  const mx = stream.mxplay || {};
  let url = hls.high || hls.base || hls.main || third.hlsUrl || alt.hlsUrl || mx.hls?.high ||
    dash.high || dash.base || dash.main || third.dashUrl || alt.dashUrl || mx.dash?.high;
  if (!url) return null;
  if (!/^https:\/\//i.test(url)) url = CDN + url.replace(/^\/+/, '');
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
  } catch { return null; }
  return url;
}

async function resolveMxStreams(rawId, requestedType) {
  const parsed = unpackId(rawId);
  if (!parsed) return [];
  if ((parsed.mxType === 'movie' && requestedType !== 'movie') ||
      (['tvshow', 'episode'].includes(parsed.mxType) && requestedType !== 'series')) return [];

  const detailType = parsed.mxType === 'tvshow' ? 'tvshow' : parsed.mxType;
  let detail = await request('/detail/video', { type: detailType, id: parsed.id });
  if (parsed.mxType === 'tvshow') {
    const first = detail?.firstVideo;
    if (!first?.id) return [];
    detail = await request('/detail/video', { type: first.type || 'episode', id: first.id });
  }
  const url = pickStream(detail);
  if (!url) return [];
  const title = detail?.title || 'MX Player';
  const language = Array.isArray(detail?.languages) ? detail.languages.join(', ') : '';
  return [{
    name: 'MX Player',
    title: [title, language].filter(Boolean).join(' • '),
    url,
    behaviorHints: { notWebReady: false }
  }];
}

module.exports = { searchCatalog, resolveMxStreams };
