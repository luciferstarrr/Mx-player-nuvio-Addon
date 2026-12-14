'use strict';

const { searchCatalog, getHomeCatalog } = require('./providers/mx-api');

async function getCatalog(args) {
  const expectedId = args.type === 'movie' ? 'mxplayer-movies' :
    args.type === 'series' ? 'mxplayer-series' : null;
  if (!expectedId || args.id !== expectedId) return { metas: [] };
  const query = String(args.extra?.search || '').trim();
  const skip = Math.max(0, Number.parseInt(args.extra?.skip || '0', 10) || 0);
  try {
    const metas = query
      ? await searchCatalog(query, args.type, skip)
      : await getHomeCatalog(args.type, skip);
    return { metas };
  } catch (error) {
    console.error('MX Player catalogue lookup failed:', error.message);
    return { metas: [] };
  }
}

module.exports = { getCatalog };
