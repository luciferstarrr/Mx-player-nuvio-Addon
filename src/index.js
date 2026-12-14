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
    return await getSeriesMeta(args.id);
  } catch (error) {
    console.error('MX Player series metadata failed:', error.message);
    return { meta: null };
  }
});

builder.defineStreamHandler(async (args) => {
  // Stream resolution is intentionally isolated in the provider adapter.
  // It must return only playable URLs that are authorized for this use.
  return { streams: await resolveStreams(args) };
});

const port = Number(process.env.PORT || 7000);
serveHTTP(builder.getInterface(), { port });
console.log(`MX Player Nuvio Addon listening on port ${port}`);
