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
    if (query) {
      return { metas: await searchCatalog(query, config.type, skip, config.region) };
    }

    // The homepage sections endpoint is the documented source used by the
    // MX web client and exposes language + imageInfo metadata. Browse results
    // are merged as a supplement, not trusted as the only catalogue source.
    const [home, browse] = await Promise.all([
      getHomeCatalog(config.type, 0, config.region),
      getBrowseCatalog(config.type, 0, config.region).catch(error => {
        console.error('MX Player browse supplement failed:', error.message);
        return [];
      })
    ]);
    const seen = new Set();
    const metas = [];
    for (const item of [...home, ...browse]) {
      if (!item?.id || seen.has(item.id)) continue;
      seen.add(item.id);
      metas.push(item);
    }
    return { metas: metas.slice(skip, skip + 50) };
  } catch (error) {
    console.error('MX Player catalogue lookup failed:', error.message);
    return { metas: [] };
  }
}

module.exports = { getCatalog };
