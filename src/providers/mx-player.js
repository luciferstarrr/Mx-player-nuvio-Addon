'use strict';

/**
 * MX Player stream provider adapter.
 *
 * Implement this only against playback URLs that are publicly exposed and
 * authorized for third-party playback. Do not reuse Muft's private tokens,
 * bypass DRM, evade login/access controls, or redistribute protected URLs.
 *
 * Expected Stremio stream shape:
 * { name: 'MX Player • 1080p', title: 'Hindi • AAC', url: 'https://…m3u8' }
 */
async function resolveStreams(args) {
  if (!args || !['movie', 'series'].includes(args.type)) return [];

  // No verified MX Player playback resolver has been implemented yet.
  // Never return fabricated URLs or a copied temporary Muft token.
  return [];
}

module.exports = { resolveStreams };
