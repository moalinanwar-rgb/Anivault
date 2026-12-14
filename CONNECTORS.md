# AniVault 2.0 connector system

This is an independent browser app, not an implementation of Aroki's proprietary format.

The engine (engine.js) contains a reviewed registry of providers, adapters and catalogue records. Each manifest is declarative and selects existing registry IDs. Imports cannot introduce arbitrary URLs, code, HTTP requests, or new provider IDs. A collection export is an array of manifests. A newly reviewed provider needs a registry entry and an appropriate adapter; an import does not grant approval.

## Included connectors

- connectors/tms.json — official TMS playlist selections, played in the official YouTube iframe.
- connectors/commons.json — a reviewed openly licensed animated short. The Commons API provides metadata; the file URL is pinned to the reviewed original.

Both use schemaVersion 1, providerId, displayName, adapter, and catalogue (an array of approved IDs). Reload fetches the bundled manifest. Import replaces the local selection, and reload restores the bundled selection. Enable/disable and saved titles persist locally.

## Playback and limits

Official YouTube controls handle episode navigation, captions, quality and availability. AniVault records which collection was opened, not exact progress inside YouTube. Direct video saves playback time and supports native browser controls and speed selection. Offline cache stores the app shell and manifests, not streaming media. Regional restrictions and browser codec compatibility still apply. This static site requires no API secrets or backend.

## Extension manager (2.1)
The Extensions tab installs reviewed AniVault packages by exact registered link. Packages contain an extension ID and a validated connector manifest, not executable code. Installation loads the bundled same-origin package, enables its catalogue, and records the installation locally. Disable preserves the selection; removal resets it and disables the source. The original Sources controls share the same provider state. This is not Mangayomi runtime compatibility: its script extensions and indexes are unsupported.
