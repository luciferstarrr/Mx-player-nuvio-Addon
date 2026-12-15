'use strict';

module.exports = {
  id: 'community.mxplayer.nuvio',
  version: '0.4.12',
  name: 'MX Player Free',
  description: 'Independent addon for MX Player public catalogue, separated into Indian and international content.',
  resources: ['catalog', 'meta', 'stream'],
  types: ['movie', 'series'],
  idPrefixes: ['mxp:'],
  catalogs: [
    { type: 'movie', id: 'mxplayer-indian-movies', name: 'Indian Movies', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] },
    { type: 'series', id: 'mxplayer-indian-series', name: 'Indian Series', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] },
    { type: 'movie', id: 'mxplayer-international-movies', name: 'International Movies', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] },
    { type: 'series', id: 'mxplayer-international-series', name: 'International Series', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] }
  ],
  behaviorHints: { configurable: false, configurationRequired: false }
};
