# AniVault 5.1

Open [the source directory](https://moalinanwar-rgb.github.io/Anivault/#connect) to choose a source. Alternatively paste the [directory URL](https://moalinanwar-rgb.github.io/Anivault/sources/index.json) or paste a version 1 video connector as JSON into the source field. Choosing a source adds it to your local collection. No provider is installed on every device by default.

| Source | What it supplies |
| --- | --- |
| [Early Japanese animation](sources/early-anime.json) | Five Japanese short films linked to Wikimedia Commons. [Film credits](source-data/early.html) |
| [Caminandes](sources/caminandes.json) | Two Blender shorts with Wikimedia file lookup. [Credits and original links](source-data/caminandes.json) |
| [Anime! on TMS](extensions/tms.json) | Seven English-language YouTube playlists from the earlier AniVault registry. YouTube controls playback and regional availability. |
| [Wikimedia Commons](extensions/commons.json) | Caminandes 3 via a direct WebM link |
| [MediaElement](https://github.com/mediaelement/mediaelement-files) | Test clips in MP4 and WebM |
| [Studio Ghibli films](https://ghibliapi.vercel.app/films) | Catalogue data only |
| [Orbital](stremio/manifest.json) | Local HTTP add-on for testing |

### Connector support

The two JSON files in **sources** demonstrate the supported subset of version 1 video operations. The reader accepts discovery sections, optional search, page numbers, details, episodes, sub and dub choices, context extraction and matching, and direct streams. GET requests can read JSON, inert HTML using standard CSS selectors, and HTML inside a JSON field. Field rules support dot paths, numeric indexes, a trailing [*], literal values, simple text transforms and fallbacks. Use absolute request URLs for pasted documents. Requests in linked documents can be relative to that document.

Request and media URLs are checked against allowedHosts. Request redirects are rejected and cross-origin responses must permit the browser to read them. Use only trusted connectors. The app cannot verify provider statements or enforce host checks inside a native HLS player. No arbitrary scripts, browser identity overrides, proxy headers, custom selector dialects or external subtitle tracks are installed. The connector ID and an authorisation field are descriptive data, not proof of permission.

Run all offline tests with Node 22 or newer.

    node --test tests/*.cjs

## Using the link importer


Open [Add a source](https://moalinanwar-rgb.github.io/Anivault/#connect) or use the button on Home or Manage. Paste the public URL and tap **Connect**. Tap **Use sample** and then **Connect** to try the bundled Orbital video. The same index links to a sample HTTP add-on and a multi-step API.

- Direct HTTPS MP4, M4V, MOV, WebM and HLS links open in the native video player. Actual playback depends on your browser, the codec and the server. Direct links are added before playback is tested. Extensionless video endpoints must be browser-readable and supply a supported MIME type.
- M3U playlists and JSON feeds may contain relative media links. Episodes and alternative qualities stay grouped when supplied together. Check **Manage → Sources** to refresh, disable or remove an imported feed.
- Public GitHub and GitLab repo or folder links list candidate JSON and playlist files and can import video files directly. Select a file to check it. A raw URL works on any host that allows browser access. A repository full of source code needs a running service.
- JSON indexes can point to other feeds and manifests. Select an entry to request it. For Stremio or compatible Nuvio manifests use HTTPS or a stremio:// link. Searchable catalogues appear under **Browse → Remote catalogue**. Stream-only add-ons require an exact movie or episode ID. Only compatible direct video results reach the player.
- Built-in providers are still available under **Manage → Extensions**. Previous review queue links are available on the new connection screen until used or removed. External JavaScript, TypeScript, APKs and native extensions are never launched by the importer.

## Custom GET APIs

Try the catalogue link first. For a different JSON schema open **API settings**. Supply the dot path to the title list, then fields relative to each title. For a separate episode or stream request, enter the same-origin route with {id} for the title and {episodeId} for the episode. Each placeholder is URL-encoded. The video field is relative to a stream row when a stream list is supplied. Leave unused settings empty. Paste a new link before entering the settings, since changing the link clears them.

A data-only extension can publish the same settings under an api object. See [the descriptor](samples/api.json), [catalogue](samples/catalogue.json), [episode list](samples/episodes/orbital.json) and [stream list](samples/streams/one.json). The examples resolve relative to the document or endpoint serving each response.

## Limits and privacy

Use only age-appropriate media you have permission to access. Explicit flags and common restricted labels are filtered. Unlabelled content cannot be reliably rated. Torrent and P2P inputs, custom headers, protected player workflows and remote code execution are unsupported. There is no server proxy. CORS, authentication, server rate limits and expiring URLs can prevent loading. Do not paste secrets. Source URLs, settings, video links and viewing progress can persist in this browser's local storage. The catalogue export omits link and API settings.

Source checks have a 15-second timeout per request. The initial data limit is 4 MB, with 2 MB for follow-up JSON requests. The importer limits large collections to 500 rows or about 1.5 million characters. Repository listings are bounded and can be incomplete. Use a specific file link if necessary. Run the offline test suite with Node 22 or newer using the command below.

    node --test tests/sources.test.cjs

## Earlier releases

These notes describe the earlier builds. The connection screen and stream-only support above replace the earlier installer and review workflow.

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
