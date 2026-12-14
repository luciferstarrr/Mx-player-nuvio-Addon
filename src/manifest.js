'use strict';

module.exports = {
  id: 'community.mxplayer.nuvio',
  version: '0.1.0',
  name: 'MX Player Free',
  description: 'Independent Nuvio addon foundation for discovering and playing authorized MX Player free-catalog streams. Not affiliated with MX Player or Amazon.',
  resources: ['catalog', 'stream'],
  types: ['movie', 'series'],
  idPrefixes: ['tt', 'tmdb:'],
  catalogs: [
    { type: 'movie', id: 'mxplayer-movies', name: 'MX Player Movies', extra: [{ name: 'search' }, { name: 'skip' }] },
    { type: 'series', id: 'mxplayer-series', name: 'MX Player Series', extra: [{ name: 'search' }, { name: 'skip' }] }
  ],
  behaviorHints: { configurable: false, configurationRequired: false }
};
