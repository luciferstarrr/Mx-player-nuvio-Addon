'use strict';

const { searchCatalog, getHomeCatalog, getBrowseCatalog } = require('./providers/mx-api');

const CATALOGS = {
  'mxplayer-indian-movies': { type: 'movie', region: 'indian' },
  'mxplayer-international-movies': { type: 'movie', region: 'international' },
  'mxplayer-indian-series': { type: 'series', region: 'indian' },
  'mxplayer-international-series': { type: 'series', region: 'international' }
};

async function getCatalog(args) {
  const config = CATALOGS[args.id];
  if (!config || args.type !== config.type) return { metas: [] };
  const query = String(args.extra?.search || '').trim();
  const skip = Math.max(0, Number.parseInt(args.extra?.skip || '0', 10) || 0);
  try {
    const metas = query
      ? await searchCatalog(query, config.type, skip, config.region)
      : await getBrowseCatalog(config.type, skip, config.region);
    return { metas };
  } catch (error) {
    console.error('MX Player catalogue lookup failed:', error.message);
    return { metas: [] };
  }
}

module.exports = { getCatalog };
