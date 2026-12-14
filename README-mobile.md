# AniVault 3.2 — HTTP-only Mobile Edition

Safari on iPhone: open the GitHub Pages URL, then Share > Add to Home Screen. Look for BUILD 3.2. No laptop is necessary after deployment.

Focus: authorised, age-appropriate Stremio/Nuvio HTTP catalogue add-ons, direct MP4/M4V/HLS and compatible JSON feeds. Native scripts, torrent/P2P, magnet links, APKs, proxy headers and DRM bypass are unsupported. The metadata-only extension inspector is removed from the active interface; previous local data is retained. Seanime's runtime is deferred. Existing content and browser access restrictions remain.

In Extensions, use Test HLS (Apple Developer's public Bip Bop example) or Test MP4 (original bundled video) to check player functionality independently. The actual remote provider, browser playback and GitHub Pages deployment are not guaranteed by unit tests. The new player includes episode request invalidation, duplicate stream removal, retry, fullscreen, native media error messages, validated progress and versioned cache assets.

Apple sample documentation: https://developer.apple.com/streaming/examples/
