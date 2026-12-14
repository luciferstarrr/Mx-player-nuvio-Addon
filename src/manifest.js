'use strict';

module.exports = {
  id: 'community.mxplayer.nuvio',
  version: '0.3.2',
  name: 'MX Player Free',
  description: 'Independent addon searching MX Player public web catalogue and resolving non-DRM playback URLs. Not affiliated with MX Player or Amazon.',
  resources: ['catalog', 'meta', 'stream'],
  types: ['movie', 'series'],
  idPrefixes: ['mxp:'],
  catalogs: [
    { type: 'movie', id: 'mxplayer-movies', name: 'MX Player Movies', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] },
    { type: 'series', id: 'mxplayer-series', name: 'MX Player Series', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] }
  ],
  behaviorHints: { configurable: false, configurationRequired: false }
};
