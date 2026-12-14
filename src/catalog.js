'use strict';

// Catalog entries will be populated by an authorized public-catalogue provider.
// Returning an empty list is preferable to inventing titles or broken links.
async function getCatalog(args) {
  const valid = (args.type === 'movie' && args.id === 'mxplayer-movies') ||
    (args.type === 'series' && args.id === 'mxplayer-series');
  if (!valid) return { metas: [] };
  return { metas: [] };
}

module.exports = { getCatalog };
