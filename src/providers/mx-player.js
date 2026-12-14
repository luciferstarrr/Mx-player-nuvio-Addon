'use strict';

const { resolveMxStreams } = require('./mx-api');

async function resolveStreams(args) {
  if (!args || !['movie', 'series'].includes(args.type) || !args.id) return [];
  try {
    return await resolveMxStreams(args.id, args.type);
  } catch (error) {
    console.error('MX Player stream lookup failed:', error.message);
    return [];
  }
}

module.exports = { resolveStreams };
