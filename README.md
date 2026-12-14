# MX Player Nuvio Addon

An independent Stremio-compatible addon foundation for Nuvio.

> Not affiliated with MX Player or Amazon. This project does not host or redistribute video files.

## Current status

- [x] Node.js server using the official `stremio-addon-sdk`
- [x] Movie and series catalogues with search and pagination
- [x] Configurable JSON-feed adapter for catalogue metadata and authorized direct streams
- [x] Stream output supports separate quality/language labels
- [x] Render Blueprint
- [ ] Connect a verified catalogue/playback feed whose publisher authorizes third-party playback
- [ ] Confirm audio/subtitle track behavior in Nuvio
- [ ] End-to-end playback test in Nuvio

## Configure a feed

Set the Render environment variable `MXPLAYER_FEED_URL` to an HTTPS URL returning JSON in this shape:

```json
{
  "items": [
    {
      "id": "tt1234567",
      "type": "movie",
      "name": "Example title",
      "poster": "https://example.com/poster.jpg",
      "streams": [
        {
          "url": "https://example.com/video/master.m3u8",
          "quality": "1080p",
          "language": "Hindi",
          "title": "Hindi AAC"
        }
      ]
    }
  ]
}
```

The feed can also be a JSON array directly. IDs must match the IDs Nuvio requests (for example IMDb IDs such as `tt1234567`). Series episodes can be represented as separate entries using the episode IDs requested by the client.

Only configure sources that are publicly exposed and authorized for this use. Do not bypass DRM, login restrictions, or other access controls, and do not reuse another addon's private/temporary stream tokens.

## Run locally

```bash
npm install
npm start
```

The addon manifest is available at `http://localhost:7000/manifest.json`. Without `MXPLAYER_FEED_URL`, the addon starts normally and returns empty catalogues/streams rather than fake results.

## Deploy

The included `render.yaml` is a starting point for a Render web service. Deployment alone does not provide MX Player content; a verified authorized feed is still required.
