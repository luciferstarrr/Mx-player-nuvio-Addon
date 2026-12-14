'use strict';

// Optional JSON feed adapter. The feed must contain only content and playback
// URLs that its publisher is authorized to expose for third-party playback.
//
// Supported document shape:
// { "items": [{ "id":"tt1234567", "type":"movie", "name":"Title",
//   "poster":"https://…", "streams":[{"url":"https://…m3u8",
//   "quality":"1080p", "language":"Hindi", "title":"Hindi AAC"}]}] }

const FEED_URL = process.env.MXPLAYER_FEED_URL;
const CACHE_MS = 5 * 60 * 1000;
let cache = { at: 0, items: [] };

function validHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

async function getItems() {
  if (!FEED_URL || !validHttpUrl(FEED_URL)) return [];
  if (Date.now() - cache.at < CACHE_MS) return cache.items;

  const response = await fetch(FEED_URL, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`Feed request failed: HTTP ${response.status}`);

  const body = await response.json();
  const items = Array.isArray(body) ? body : body.items;
  if (!Array.isArray(items)) throw new Error('Feed must be an array or contain an items array');

  cache = {
    at: Date.now(),
    items: items.filter(item =>
      item && typeof item.id === 'string' &&
      ['movie', 'series'].includes(item.type) &&
      typeof item.name === 'string'
    )
  };
  return cache.items;
}

module.exports = { getItems, validHttpUrl };
