# AniVault 3.3 — HTTP-only Mobile Edition

Safari on iPhone: open the GitHub Pages URL, then Share > Add to Home Screen. Look for BUILD 3.2. No laptop is necessary after deployment.

Focus: authorised, age-appropriate Stremio/Nuvio HTTP catalogue add-ons, direct MP4/M4V/HLS and compatible JSON feeds. Native scripts, torrent/P2P, magnet links, APKs, proxy headers and DRM bypass are unsupported. The metadata-only extension inspector is removed from the active interface; previous local data is retained. A restricted Seanime online-provider adapter supports reviewed, compiled-in modules only. Existing content and browser access restrictions remain.

In Extensions, use Test HLS (Apple Developer's public Bip Bop example) or Test MP4 (original bundled video) to check player functionality independently. The actual remote provider, browser playback and GitHub Pages deployment are not guaranteed by unit tests. The new player includes episode request invalidation, duplicate stream removal, retry, fullscreen, native media error messages, validated progress and versioned cache assets.

Apple sample documentation: https://developer.apple.com/streaming/examples/

## Seanime adapter

Based on the documented online-provider method contract (getSettings, search, findEpisodes, findEpisodeServer). Extensions > Install Seanime test adds a working provider example using Apple’s public HLS sample. It uses the same HTTP player and stream classifier as other sources. This is not the native Seanime JavaScript runtime: external manifests, code/payloadURI, browser scraping, custom headers, torrents and APKs are not executed. Additional authorised providers must be reviewed and compiled into the registry by a developer. No external provider compatibility or actual Safari playback has been verified. Documentation: https://seanime.gitbook.io/seanime-extensions/content-providers/online-streaming-provider
