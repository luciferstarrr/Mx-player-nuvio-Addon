'use strict';

const { getItems, validHttpUrl } = require('./providers/feed');

async function getCatalog(args) {
  const expectedId = args.type === 'movie' ? 'mxplayer-movies' :
    args.type === 'series' ? 'mxplayer-series' : null;
  if (!expectedId || args.id !== expectedId) return { metas: [] };

  const query = String(args.extra?.search || '').trim().toLowerCase();
  const skip = Math.max(0, Number.parseInt(args.extra?.skip || '0', 10) || 0);
  const items = await getItems();

  const metas = items
    .filter(item => item.type === args.type)
    .filter(item => !query || item.name.toLowerCase().includes(query))
    .slice(skip, skip + 100)
    .map(item => {
      const meta = { id: item.id, type: item.type, name: item.name };
      if (validHttpUrl(item.poster)) meta.poster = item.poster;
      if (item.description) meta.description = String(item.description).slice(0, 2000);
      if (item.releaseInfo) meta.releaseInfo = String(item.releaseInfo).slice(0, 32);
      return meta;
    });

  return { metas };
}

module.exports = { getCatalog };
