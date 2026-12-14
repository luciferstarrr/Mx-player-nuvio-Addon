# MX Player Nuvio Addon

An independent Stremio-compatible addon foundation for Nuvio.

> Not affiliated with MX Player or Amazon. This project does not host or redistribute video files.

## Current status

- [x] Node.js server using the official `stremio-addon-sdk`
- [x] Manifest with movie/series types and IMDb/TMDB ID prefixes
- [x] Movie and series catalogue endpoints (currently return empty results)
- [x] Isolated stream-provider adapter
- [x] Render Blueprint
- [ ] Verified public catalogue source
- [ ] Verified authorized MX Player playback resolver
- [ ] Audio/subtitle and quality mapping
- [ ] End-to-end playback test in Nuvio

The provider currently returns no streams intentionally. No fake URLs or copied temporary Muft tokens are used.

## Run locally

```bash
npm install
npm start
```

The addon manifest will be available at `http://localhost:7000/manifest.json`.

## Deployment

The included `render.yaml` can be used as a starting point for a Render web service. Deploying the service does not make the catalogue or stream provider functional until their data sources are implemented.

## Responsible playback

Only integrate playback URLs that are publicly exposed and authorized for this use. Do not bypass DRM, login restrictions, or other access controls, and do not reuse another addon's private/temporary stream tokens.
