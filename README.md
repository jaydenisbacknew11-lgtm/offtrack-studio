# Offtrack Studio

![Offtrack studio screenshot](public/studio-screen.webp)

## Windows setup

Download **Offtrack-Setup-x64.exe** from [GitHub Releases](https://github.com/jaydenisbacknew11-lgtm/offtrack-studio/releases/latest). Once the repository and its first stable release are public, the following PowerShell command downloads the latest installer and checks its SHA-256 against the digest supplied by GitHub.

```powershell
iwr -useb https://raw.githubusercontent.com/jaydenisbacknew11-lgtm/offtrack-studio/main/install.ps1 | iex
```

Launch **Offtrack** from Start. Use **Update or repair** to reinstall the latest release. Remove Offtrack through Windows Settings → Apps → Installed apps. Setup bundles Node.js and uses Microsoft Edge. The Windows installer is unsigned.

Your music. Outside the catalog.

Offtrack Studio is a free, account-free PWA for preparing audio you own or have permission to download for Spotify Local Files. It runs on iPhone Safari, Android, and desktop browsers with format support provided by each browser.

## Run locally

Use Node.js 24 LTS. The lockfile captures the React, Vite, Tailwind CSS, Motion, Lucide, music-metadata, browser-id3-writer and LAME versions used by the app.

```sh
npm ci
npm run dev
```

Open the local Vite address on port 3000. For a production and offline check, run `npm run build` followed by `npm run preview`. Stop the dev server before starting the preview on the same port. Where the shell already requires an HTTP proxy, use `NODE_USE_ENV_PROXY=1 npm run preview` so Node uses that configuration for upstream provider requests.

## Workflow

1. Paste a public source link or drop an MP3, WAV, FLAC, or M4A file. Use a direct HTTPS audio link when the host permits cross-origin fetches. YouTube, YouTube Music, TikTok, and Bandcamp links retrieve public metadata when available. SoundCloud supports public metadata and optional creator-enabled download integration. If a source only offers streaming or its download requires interaction, get the authorized file from the source and attach it in Offtrack Studio.
2. Review the song profile. Catalog search provides Apple Music and MusicBrainz candidates with source links and confidence levels. A high-confidence candidate has matching normalized title and artist. When multiple releases match, choose the release yourself. Version markers are retained and matches for other recordings cannot overwrite a version profile.
3. Select an artwork candidate, import an authorized image, or generate a 1200 × 1200 original design. Review and crop candidate images before use.
4. Preview and seek through the source. Set trim points, fades and peak normalization for export. MP3 exports preserve the existing MPEG audio when **Keep original MP3 when unedited** is selected and all edits are off. Other exports use the bundled LAME worker.
5. Download the tagged MP3, or use the prepared file's Share button if your browser supports sharing files. On iPhone, use **Save to Files** when available. Follow the in-app Spotify guide for your device. Batch metadata editing and ZIP export are available from Library after selecting tracks.

**Keyboard shortcuts**  
Ctrl/⌘+K focuses the link importer. Space toggles the loaded track outside form controls. Escape dismisses feedback.

### Limits and storage

- Audio and artwork remain in IndexedDB on the device. Link inspection and catalog queries send request parameters to the metadata proxy. Authorized direct audio and custom image fetches go from the browser to their respective hosts. Offtrack Studio does not require a Spotify session.
- The audio input cap is 40 MB. Waveform analysis and encoding require a readable duration of up to five minutes and browser support for decoding. Longer MP3s within the size limit can still be tagged without transcoding. Mono and stereo are supported for encoding.
- Custom images are limited to 12 MB and 30 megapixels. Generated/cropped JPEGs are 1200 × 1200. Bulk ZIP export is limited to 12 tracks and 60 MB.
- Local storage is origin-specific. Clearing site data or browser storage eviction can remove drafts, downloads history, and original files stored in the app. Keep any copies you need outside of the browser. The offline PWA shell includes local editing and export after installation of its service worker. Provider lookups still require connectivity.

## Cloudflare deployment

Use an account authorized to deploy for 514 Software. No account is needed by app users.

### Workers with static assets

1. Run `npm ci` and `npm run build`.
2. Set `MUSICBRAINZ_USER_AGENT` with a real application contact in the Worker environment. The optional platform credentials are described below.
3. Run `npx wrangler deploy --dry-run` to inspect the bundle and bindings, then `npm run deploy` using the authorized account.

The provided `wrangler.jsonc` serves Vite's build with Worker-first routing for `/api/*` and binds Cloudflare's rate limiter. Configure custom domains and adjust the rate limit in the Cloudflare dashboard or Worker configuration.

### Cloudflare Pages

Set the build command to `npm run build` and artifact directory to `dist`. Deploy the source tree with `functions/` so the same API implementation is available as Pages Functions. Configure `MUSICBRAINZ_USER_AGENT` and any optional credentials as Pages variables or secrets. The Pages variant has a bounded per-isolate request limiter. Configure a zone rate-limit rule on `/api/*` if you need enforcement beyond an isolate.

### Configuration

Copy [the development variable template](.dev.vars.example) to `.dev.vars` for Wrangler local testing. Set the same public user agent in the shell for Vite preview when testing directly against MusicBrainz.

| Variable | Purpose |
| --- | --- |
| `MUSICBRAINZ_USER_AGENT` | Identify the deployment and include a reachable contact, per MusicBrainz's API usage policy. |
| `YOUTUBE_API_KEY` | Optional server-side YouTube Data API key for public descriptions and metadata. Public oEmbed and a metadata-only Noembed fallback work without a key when reachable. |
| `SOUNDCLOUD_CLIENT_ID`, `SOUNDCLOUD_CLIENT_SECRET` | Optional official SoundCloud app credentials. The server obtains an app token and requests a download only for tracks marked downloadable with an official download URL. Downloads still depend on CDN CORS and access. |

Configure API credentials as Cloudflare secrets. Never place them in a Vite-prefixed variable or commit them. No private API credential is needed for the core local workflow, Apple Music search, Cover Art Archive, or public oEmbed.

## Tests

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
```

Set `CHROMIUM_PATH` to use an installed Chromium binary. Browser tests cover desktop and a touch viewport and verify ID3 metadata, JPEG attachment, trim duration, duplicate detection, batch edits, ZIP, theme, language and offline reload. They exercise original synthesized audio fixtures confined to the test suite and verify that a tag-only export preserves the MPEG frames byte for byte. The optional `scripts/render-brand-assets.py` regenerates the original brand imagery with Python, NumPy and Pillow. Provider unit tests use controlled responses, including the creator-enabled SoundCloud download contract. Live provider checks are separate from CI because network availability and results can change.

Official services and endpoint terms apply to metadata and artwork. Review rights before using catalog artwork in a file you intend to share.

- [Spotify Local Files](https://support.spotify.com/article/local-files/)
- [MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API)
- [Apple iTunes Search API](https://performance-partners.apple.com/search-api)
- [Cover Art Archive](https://coverartarchive.org/)
- [SoundCloud API](https://developers.soundcloud.com/docs/api/guide)

## Supabase accounts and Render

Open **Log in** in the header or **Manage account** in Settings. The existing library continues to use on-device storage, including while signed out.

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the server environment. For local production testing, copy `.env.example` to `.env`, then run `npm run build` and `npm start`. The Node server serves both the built app and the metadata API. It defaults to port 3000 and honors Render's `PORT`.

For hosted sign-up confirmation and password reset, set the canonical website under **Supabase → Authentication → URL Configuration → Site URL**. Add each exact callback to Redirect URLs, including the deployed origin followed by `/?account=1`. Use the same setting for the authenticated cloud preview if accounts need email callbacks there. Configure production SMTP for delivery to regular users. Supabase's built-in mail service is for testing and restricts recipients.

Connect the Git repository in **Render → New → Blueprint** and choose `render.yaml`. Enter the two Supabase settings and the MusicBrainz contact user agent when prompted. The manifest requests a free web service. Render serves the health check at `/api/health`. Optional YouTube metadata and SoundCloud app credentials can be added as server environment variables. The account API uses only a Supabase publishable key, and the application never needs a Supabase service-role key.

## Install on Windows and Android

### Windows x64

Extract the Windows ZIP, open Command Prompt in the extracted folder, and run `Install.cmd`. Open **Offtrack Studio** from the Start menu afterward. To try the extracted version first, run `Offtrack.cmd`.

The app opens in its own Microsoft Edge window. The bundled Node runtime serves the studio from `http://127.0.0.1:51954`. Import, editing, and export work as a guest. Online metadata and optional account actions need internet access. If self-hosting account email callbacks for this build, allow `http://127.0.0.1:51954/?account=1` in Supabase.

To rebuild the ZIP, run `npm ci` and `npm run build`. Download the official Node.js 24.22.3 Windows x64 executable and matching license, then run `python scripts/package-windows.py node.exe NODE-LICENSE.txt Offtrack-Studio-Windows-x64.zip`. The packager verifies the Windows executable against the pinned SHA-256 and copies only publishable Supabase configuration.

### Android

Open the HTTPS app in Chrome and tap **Install app**. If Chrome doesn't display its install dialog, use **⋮ → Add to Home screen** or **Install app**. The installed app launches in a standalone window. Import and export work as a guest.

### Copyable PowerShell install command

The Studio home page has an **Install on Windows** section. Set `WINDOWS_INSTALLER_PATH` on the production Node server to the absolute path of the packaged ZIP. The server publishes its SHA-256 and streams the ZIP from a fixed download endpoint. Set `WINDOWS_INSTALLER_PUBLIC=true` only when PowerShell can reach that endpoint directly without a browser session. In an authenticated workspace preview, the page offers a ZIP download followed by a command that reads it from Downloads, verifies its SHA-256, extracts it, and runs the installer. The installer adds a Start-menu shortcut and opens Offtrack Studio.

## Track identification on Windows

Offtrack reads embedded tags and offers catalog matches after importing one file or analyzing a link. It marks filename guesses as inferred, can reuse recent successful catalog lookups offline, and keeps versioned recordings separate from original releases. Lock fields using the padlocks and save the profile to protect them during catalog and batch updates. Export creates a new tagged MP3.

The Windows package runs the API on the computer itself. YouTube Data API and AcoustID keys are optional. Run `Configure-Providers.cmd` to enter your own API keys. Windows PowerShell encrypts them for your current Windows account using DPAPI. Restart the Offtrack Node process to load changes. For fingerprinting, place the official Windows x64 Chromaprint `fpcalc.exe` next to the installed `Offtrack.cmd`. With an AcoustID application key configured, open a track and select **Identify by fingerprint**. Raw audio goes only to the local process. AcoustID receives the fingerprint and duration. Fingerprint results appear as candidates, and version safeguards still apply.

The official icon files are in `public/`. The Windows installer creates Start-menu and desktop shortcuts that use `offtrack.ico`. The app runs inside an Edge app window, whose taskbar treatment depends on Windows and Edge. The bundled Node executable remains the signed upstream runtime.
