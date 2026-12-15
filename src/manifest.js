'use strict';

module.exports = {
  id: 'community.mxplayer.nuvio',
  version: '0.5.0',
  name: 'MX Player Turkish Dramas',
  description: 'Turkish drama series catalogue from MX Player. Playback resolves only MX Player streams.',
  resources: ['catalog', 'meta', 'stream'],
  types: ['series'],
  idPrefixes: ['mxp:'],
  catalogs: [
    { type: 'series', id: 'mxplayer-turkish-dramas', name: 'Turkish Dramas', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] }
  ],
  behaviorHints: { configurable: false, configurationRequired: false }
};
