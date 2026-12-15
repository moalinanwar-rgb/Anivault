# AniVault 4.0 — HTTP-only Mobile Edition

Safari on iPhone: open the GitHub Pages URL, then Share > Add to Home Screen. Look for BUILD 4.2. No laptop is necessary after deployment.

Focus: authorised, age-appropriate Stremio/Nuvio HTTP catalogue add-ons, direct MP4/M4V/HLS and compatible JSON feeds. Native scripts, torrent/P2P, magnet links, APKs, proxy headers and DRM bypass are unsupported. The metadata-only extension inspector is removed from the active interface; previous local data is retained. A restricted Seanime online-provider adapter supports reviewed, compiled-in modules only. Existing content and browser access restrictions remain.

In Extensions, use Test HLS (Apple Developer's public Bip Bop example) or Test MP4 (original bundled video) to check player functionality independently. The actual remote provider, browser playback and GitHub Pages deployment are not guaranteed by unit tests. The new player includes episode request invalidation, duplicate stream removal, retry, fullscreen, native media error messages, validated progress and versioned cache assets.

Apple sample documentation: https://developer.apple.com/streaming/examples/

## Seanime adapter

Based on the documented online-provider method contract (getSettings, search, findEpisodes, findEpisodeServer). Extensions > Install Seanime test adds a working provider example using Apple’s public HLS sample. It uses the same HTTP player and stream classifier as other sources. This is not the native Seanime JavaScript runtime: external manifests, code/payloadURI, browser scraping, custom headers, torrents and APKs are not executed. Additional authorised providers must be reviewed and compiled into the registry by a developer. No external provider compatibility or actual Safari playback has been verified. Documentation: https://seanime.gitbook.io/seanime-extensions/content-providers/online-streaming-provider

## Anime metadata database

Sources > Sync latest database reads the current cedya77 anime-offline-database JSONL release in chunks. If the release download is blocked by browser CORS, import the uncompressed JSONL file locally. It enriches existing titles only, using unique exact normalized title matches; duplicate titles are omitted. It stores matching metadata locally, not the entire database, and never uses IDs to resolve streams. Rerun sync after adding titles. Adult/explicit flags and tags are excluded where available. This is not a complete content-rating system. Data attribution: cedya77 (https://github.com/cedya77/anime-offline-database) and manami-project (https://github.com/manami-project/anime-offline-database), ODbL 1.0 / DbCL 1.0: https://github.com/cedya77/anime-offline-database/blob/main/LICENSE. The upstream dataset is not redistributed in this repository. Playback engine is unchanged.

## Marketplace scan

Extensions > Seanime Marketplace > Scan marketplace reads the Bas1874 Main.json index as data, classifies extension types and reports counts. The scanner does not fetch extension payloads, list download links, execute code or install external providers. An uploaded JSON file can be scanned instead if the online request fails. The reviewed Seanime test and previous HTTP playback remain unchanged. Native Seanime runtime compatibility is not implemented.

## Reviewed open-animation provider

Extensions > Install open animation adds Big Buck Bunny via the compiled-in Seanime-style provider methods. No marketplace code is downloaded or executed. Credits: © 2008 Blender Foundation / www.bigbuckbunny.org, CC BY 3.0 (https://peach.blender.org/about/). MP4 conversion documented by Adafruit (https://learn.adafruit.com/adafruit-2-2-pitft-hat-320-240-primary-display-for-raspberry-pi/playing-videos). Remote HTTPS availability and physical Safari playback have not been tested. Marketplace execution remains unsupported; torrent and P2P playback remain disabled.

## Remote catalogue filters

Compatible authorised HTTP catalogue add-ons can connect even when initial titles require filters. Explore > Remote catalogue lets you select a source and catalogue, enter declared search/genre filters, choose custom enumerated options, and page with skip in increments of 100. Required unsupported free-text custom parameters are rejected. Stream-only add-ons remain unsupported. Existing direct HTTP media and torrent checks are unchanged. Reconnect older add-ons to store their catalogue configuration. Up to 600 entries per source are stored locally. Protocol reference: https://github.com/Stremio/stremio-addon-sdk/blob/master/docs/protocol.md . Live providers and iPhone UI not tested.

## Episode diagnostics

Series must expose real episode IDs in supported metadata; a missing episode list is reported instead of substituting the series ID. Movie fallback is retained. Season/episode labels, deduplication and separate missing-resource, malformed-response and empty-response messages are included. No additional provider or stream resolution route was enabled. Fixture tests are not live provider or Safari tests.

## Mangayomi method adapter

Extensions > Install original provider adds AniVault's bundled Orbital video via reviewed implementations of the documented getPopular, search, getDetail and getVideoList methods. No third-party code is executed. External repository providers are not installed. Uses the existing stream classifier and native video player. Tests exercise the adapter with a mock stream classifier; real Safari playback and live deployment are not verified. No additional network dependencies. Torrent/P2P blocking is unchanged.

## 4.0 library-first navigation

Home, Browse, Library and Manage are the four tabs. Sources and Extensions are under Manage. Local storage keys and provider engines are unchanged. Manage > Extensions > Add a provider accepts individual HTTPS URLs. The exact built-in Orbital descriptor URL maps to compiled code. Unknown URLs enter a local-only review queue, are not fetched or executed, and are not automatically approved or submitted to a reviewer. No external provider is approved. Generated letter-based cover tiles are used rather than remote artwork. Registry logic and wiring checks are not browser or deployment tests.

## 4.1 reviewed provider wrapper

The installer and the Mangayomi-style adapter use the same bundled registry. It contains the existing Orbital original and the previously reviewed CC BY 3.0 Big Buck Bunny MP4. Select a reviewed provider in Manage > Extensions, then Check & add. Pending URLs can be rechecked after an approved registry update. Unreviewed URLs are never fetched or executed. No native Mangayomi runtime or arbitrary external JavaScript loader is included. No third-party anime source was approved. Tests cover the registry and bundled provider methods; live iPhone playback is not verified.

## 4.2 Personal Media

Home > Local Media or Library > Local Media selects a downloaded MP4, M4V or MOV through the iPhone file picker. Uses a local object URL and native video controls without uploading, transcoding or copying the media into browser storage. Actual resolution is displayed after metadata loads. Up to 100 local resume positions keyed by filename, size and modification timestamp are saved on the device. Select the same file again to resume. Closing or leaving the player releases the object URL. Codec compatibility and physical iPhone playback are not verified. No automatic iCloud sync or permanent file access; select each video manually. Offline use requires the app shell to have cached successfully and the video to be downloaded. Existing source and provider restrictions remain unchanged.
