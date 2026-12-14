'use strict';

const { addonBuilder, serveHTTP } = require('stremio-addon-sdk');
const manifest = require('./manifest');
const { getCatalog } = require('./catalog');
const { resolveStreams } = require('./providers/mx-player');
const { getSeriesMeta } = require('./providers/mx-api');

const builder = new addonBuilder(manifest);

builder.defineCatalogHandler(async (args) => {
  return getCatalog(args);
});

builder.defineMetaHandler(async (args) => {
  if (args.type !== 'series') return { meta: null };
  try {
    const result = await getSeriesMeta(args.id);
    // The SDK expects a meta object. Returning meta:null causes its router
    // to throw while reading cacheMaxAge, so use a safe fallback card when
    // the upstream MX page cannot be parsed or has no episode data.
    if (result && result.meta && typeof result.meta === 'object') return result;
  } catch (error) {
    console.error('MX Player series metadata failed:', error.message);
  }
  return {
    meta: {
      id: args.id,
      type: 'series',
      name: 'MX Player Series',
      videos: []
    }
  };
});

builder.defineStreamHandler(async (args) => {
  // Stream resolution is intentionally isolated in the provider adapter.
  // It must return only playable URLs that are authorized for this use.
  return { streams: await resolveStreams(args) };
});

const port = Number(process.env.PORT || 7000);
serveHTTP(builder.getInterface(), { port });
console.log(`MX Player Nuvio Addon listening on port ${port}`);
