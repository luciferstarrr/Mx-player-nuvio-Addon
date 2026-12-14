# MX Player Nuvio Addon

Independent Stremio-compatible addon for Nuvio. Not affiliated with MX Player or Amazon.

## Implemented

- Movie and series search via MX Player's public web API search endpoint.
- Default Home/Discover catalog feed via MX Player's public homepage tab endpoint; optional search remains enabled.
- MX Player movie IDs are namespaced as `mxp:movie:<id>`.
- Series cards retain the MX Player show ID; the addon reads the show's public page state to discover seasons. If the process-local page cache is empty after a restart, it attempts an exact-ID public search to rebuild the page URL.
- Series metadata handler enumerates episodes from each discovered season, following the API's next-page token.
- Episode and movie stream handler returns direct HLS/DASH URLs exposed by the content detail endpoint.
- DRM-protected items are not returned.
- Uses a single generated anonymous request ID per server process.

## Limitations

This uses undocumented, unofficial MX Player web endpoints and page state; the homepage tab ID can change, and can be overridden with `MXPLAYER_HOME_TAB_ID`; the service can change, rate-limit, or block requests. Series season discovery depends on a public MX Player show page being available from search results. The integration does not bypass login, DRM, or other access restrictions. Audio/subtitle track availability is determined by the source playlist and Nuvio's player.

A catalogue search query is required; empty searches return an empty list. This repository has not yet been deployed to Render or verified in Nuvio playback. The series page-URL recovery path also depends on MX Player's search endpoint returning the exact show ID.

## Run

```bash
npm install
npm start
```

Manifest: `http://localhost:7000/manifest.json`
