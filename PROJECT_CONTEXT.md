# Offtrack Studio

## Product and identity

Offtrack Studio is the working title for 514 Software's account-free Spotify Local Files utility. The tagline is **Your music. Outside the catalog.** The identity uses an original signal-mark favicon, a custom-rendered purple vinyl record, Space Grotesk and Inter Variable, and restrained glass and lighting effects derived from the supplied references. Desktop uses a fixed sidebar. Small screens use bottom navigation. Dark is the default theme and English is the initial locale.

## Architecture

- `src/main.tsx` renders Studio, the track editor, Library, Favorites, export history, preferences, and platform instructions. The library starts empty. Previously seeded sample entries are hidden unless they contain imported audio.
- `src/model.ts` defines the profile, source, audio edits and export history. IndexedDB holds track records and Blobs. SHA-256 hashes detect duplicate source files. The sample tracks synthesize their WAV data on demand instead of shipping audio assets.
- `src/audio.ts` dynamically loads music-metadata and uses Web Audio for decoding. `src/audio.worker.ts` applies trim, fades and normalization and runs LAME/ID3 encoding off the UI thread. Unedited original MP3s go through the tagging path without transcoding.
- `src/art.ts` generates original 1200 px covers using Canvas. Imported artwork uses zoom and XY crop controls. The artwork proxy accepts selected catalog hosts and follows vetted Cover Art Archive redirects.
- `server/api.mjs` provides provider-specific metadata, search, release lookup, and artwork routes with timeouts, bounded responses, fixed upstream hosts, request throttling and a bounded metadata cache. Pages Functions and Workers share this module. Vite provides the same API locally. A generated service worker caches the versioned static build for offline use and skips API requests.

## Completed and checked

- Responsive Studio flow, metadata import and editable profile, title cleanup and version recognition, file upload and authorized direct URL import, catalog search, candidate artwork, original artwork and image export.
- Audio playback, waveform and seek, import inspection, encoding and tag-only MP3 output, single download, native sharing where supported, JSON and batch ZIP.
- Local library, favorites, export history, draft filters, duplicate detection, batch metadata edits, theme and locale preferences, install manifest, offline asset caching, and Spotify instructions.
- Automated API tests and Chromium desktop/mobile flows with ID3 metadata, cover art and duration verification using original audio. Wrangler dry-run packaging checks both the Worker entry point and static asset binding. Live preview requests returned public metadata for YouTube, YouTube Music, TikTok, SoundCloud and Bandcamp, and JPEGs from Apple and Cover Art Archive. The TikTok sample exposed a creator handle but no title. Apple catalog search worked consistently. MusicBrainz returned results on some calls and a transient busy response on others. The app keeps results from the responding provider.

## Outstanding validation and operational limits

- Verify installation, native shares/downloads, supported codecs, and Spotify library behavior on a physical iPhone and Android device before a public launch. Chromium emulation does not cover native device behavior.
- SoundCloud's optional creator-authorized download integration has controlled contract tests and needs a live approved app credential for validation. Source pages that require checkout, login or other interaction use manual file attachment. Providers may omit descriptions, thumbnails, creator information or other fields.
- Catalog matches are textual. Multiple exact title/artist results need release selection. A browser cannot establish that two recordings are acoustically identical, and automatic matching does not fill unknown fields.
- A Cloudflare deployment requires an authorized account, production contact information for MusicBrainz and any desired provider credentials. No credentials are present in the repository. The authenticated Codex preview is for workspace review.
- IndexedDB is local and may be evicted by the browser. Import and processing limits and supported formats are in the README.

The current interface uses charcoal and lime optical glass, translucent layered controls and a floating glass navigation dock. The Studio dashboard pairs import tools with recent tracks. Its layered prism and sphere are original artwork rendered by scripts/render-prism.py.

## Accounts and Render

The dedicated login screen uses Supabase Auth for email sign-up, sign-in, recovery and sign-out. The Node entry point and Render Blueprint run the original provider API with the production PWA. Runtime client configuration exposes only the publishable Supabase key. Media remains local. The connected Supabase project is Offtrack Studio under 514software. Hosted email callbacks need the intended public origin and production email delivery configuration.

The 514Software credit reproduces the boxed 514 and wordmark from the supplied reference in the theme colors. File format and confidence chips use distinct accents.
