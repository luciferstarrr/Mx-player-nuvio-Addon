'use strict';

const { getItems, validHttpUrl } = require('./feed');

/**
 * Resolves entries from the configured authorized JSON feed.
 * This does not scrape MX Player, reuse Muft tokens, or bypass DRM/login
 * controls. Configure MXPLAYER_FEED_URL only with a feed whose publisher
 * permits this addon to expose its playback URLs.
 */
async function resolveStreams(args) {
  if (!args || !['movie', 'series'].includes(args.type) || !args.id) return [];

  const items = await getItems();
  const item = items.find(entry => entry.id === args.id && entry.type === args.type);
  if (!item || !Array.isArray(item.streams)) return [];

  return item.streams
    .filter(stream => stream && validHttpUrl(stream.url))
    .map(stream => {
      const quality = stream.quality ? String(stream.quality) : 'Auto';
      const language = stream.language ? String(stream.language) : '';
      const title = stream.title ? String(stream.title) : language;
      return {
        name: `MX Player • ${quality}`,
        title: title || quality,
        url: stream.url,
        behaviorHints: { notWebReady: false }
      };
    });
}

module.exports = { resolveStreams };
