# MX Player Nuvio Addon

Independent Stremio-compatible addon for Nuvio. Not affiliated with MX Player or Amazon.

## Current implementation

- Node.js server using `stremio-addon-sdk`
- Movie and series search catalogues backed by the MX Player public web API
- MX Player content IDs are namespaced as `mxp:movie:<id>` and `mxp:tvshow:<id>`
- Direct HLS/DASH URL extraction for non-DRM items returned by the public detail endpoint
- Series currently resolves the API-provided first episode only; season/episode browsing is not implemented yet
- No login, DRM bypass, private Muft token, or media proxy

## Important limitations

The MX Player web API is undocumented and unofficial; it can change or rate-limit requests. A successful API response does not guarantee every item is playable in Nuvio. DRM-protected entries are intentionally not returned. Audio and subtitle track selection depends on what the media playlist exposes and what Nuvio's player supports.

The catalogue requires a search query. Empty catalogue requests return no items rather than inventing content.

## Run

```bash
npm install
npm start
```

Manifest: `http://localhost:7000/manifest.json`

## Deploy

The included `render.yaml` is a starting point for Render. Deployment has not been performed from this repository yet.
