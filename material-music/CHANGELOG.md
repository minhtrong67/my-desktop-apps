# Changelog

All notable changes to Material Music. The format follows [Keep a Changelog](https://keepachangelog.com/) and the project uses [Semantic Versioning](https://semver.org/).

## [1.9.2] - 2026-12-10

### Fixed
- `pnpm i` stopped with `ERR_PNPM_IGNORED_BUILDS` (esbuild): the build script is now allowed in `package.json` and `pnpm-workspace.yaml`.
- Frosted glass in Settings: the sticky tab bar and the setting tiles are translucent now instead of solid dark blocks.

### Changed
- Removed the dark circle in the middle of the spinning cover.
- Store listing images now match Partner Center exactly: poster art 720x1080 / 1440x2160, box art 1080x1080 / 2160x2160, and app tile icons 300 / 150 / 71 px on a transparent background.

## [1.9.1] - 2026-12-10

### Added
- **Text size** setting (Small / Medium / Large) that scales every Material 3 type style.
- Material 3 tooltips: styled, delayed, flipped above or below and kept inside the window, so they never get cut off at the screen corners.

## [1.9.0] - 2026-12-09

### Fixed
- `tauri dev` failed with "version mismatched Tauri packages": the npm packages (`@tauri-apps/api`, `plugin-dialog`, `cli`) and the Rust crates (`tauri`, `tauri-plugin-dialog`) are now pinned to the same minor versions (2.12 and 2.8). Delete `node_modules` and your lock file once, then run `pnpm install`.
- On small windows the Settings item of the sidebar slid under the player bar; the whole sidebar now scrolls and Settings stays pinned.

### Added
- **Microsoft Store / MSIX assets** in `msix/`: every tile, taskbar (`targetsize` plain, unplated, light-unplated), splash, badge and store logo in all scales, a manifest template and packaging notes.
- Page skeletons while a screen loads.

### Changed
- Frosted glass retuned: stronger blur and saturation, tinted surface, soft specular edge, solid fallback.
- README rewritten with badges, tech-stack icons, feature cards and the open-source notice (English and Vietnamese).

### Removed
- Unused code: 40+ old translation keys (online features), unused exports and styles.

## [1.8.2] - 2026-12-08

### Fixed
- The whole window could shift up (title bar hidden, empty strip at the bottom) because the page itself could be scrolled. The page is now clipped and can never scroll.

## [1.8.1] - 2026-12-08

### Changed
- The visualizer is now **spectrum bars**: rounded Expressive bars on a log-frequency axis, falling peak caps and a soft reflection. Frames are shown after the audio output delay, so the bars land on the beat you hear.

## [1.8.0] - 2026-12-08

### Added
- **Frosted glass** switch (Settings → Appearance): translucent, blurred surfaces for the content area, player bar, dialogs, menus and panels.
- **System font** switch: use the system font instead of Roboto Flex (off by default).
- One **back-to-top** button for every long page; it follows whichever list you scroll.

### Changed
- The cover now spins like a record while playing (with a centre hole) and keeps its angle when paused.
- The wave visualizer follows the music more closely: finer spectrum, real bass / mid / treble bands, fast attack and slow release, and beats push the waves along.
- Album-art colors change faster: the colour is read from a small copy of the cover, the next songs are prepared ahead of time, and the change is a quick fade instead of a slow reveal.
- New Sleep timer dialog: big duration tiles, a live countdown card and a clear "after this song" action.

## [1.7.0] - 2026-12-07

### Added
- **Shape-shifting cover** (the app's signature): the cover art is a squircle while paused and morphs into a scalloped cookie while music plays, in the player bar and in Now Playing.
- **Expressive wave visualizer**: three layered wavy ribbons whose swell follows the bass, mids and highs.
- Statistics rebuilt: listening-time hero, day streak, peak hour, songs per active day, change vs the previous period, activity chart (7 days, 30 days, 12 months), a 24-hour heat strip, a featured most-played song and artist avatars.
- New tonal app background with soft Expressive shapes.

### Changed
- The app uses **Roboto Flex** (the Material 3 Expressive typeface), bundled and variable; the font setting is gone.
- **New app icon**: an 8-lobe cookie shape with a bold note and a wavy line; full icon set regenerated, including installer and uninstaller art.
- Spring motion now uses real Expressive springs with a slight overshoot for spatial movement.
- Settings use segmented tiles (large outer corners, small inner ones) and fewer rows.

### Removed
- Font picker, and the bars and circle visualizers (only the wave remains).

## [1.6.0] - 2026-12-06

### Removed
- **Online music.** The app is now offline-only: the Discover page, YouTube Music search and streaming, the yt-dlp manager, the loopback proxy and the lyrics cache are gone. Online songs saved by older versions are cleaned from the library on first start. Lyrics lookup (LRCLIB) and ListenBrainz scrobbling remain as optional extras for local songs.

### Added
- **Material You**: use the device accent color as the theme color (Settings → Appearance).
- **Resizable sidebar**: drag its edge (200–360 px), double-click to reset. The width is remembered.
- **About** section in Settings with the author (minhtrong67) and the AI assistant (Claude Sonnet 5.5).
- Complete icon set including `icon.icns`.

### Changed
- Settings are tidier: 15 theme colors plus a custom tile in two even rows, language is System / English / Tiếng Việt, and every title and description is shorter.
- Toasts are shorter, appear only when an action has no visible result, disappear after 2.5–5 s and never repeat the same message.
- Lower idle CPU: the playback timer runs only while music plays and the sleep timer only while one is set.

### Fixed
- Window state: position is applied before size (correct on mixed-DPI monitors), the geometry is saved when quitting from the tray, "Always maximized" and "Last size" are applied on the first launch, and leaving the mini player restores a maximized window.

## [1.5.0] - 2026-11-08

### Changed
- **YouTube Music only.** Audius and Deezer are gone. Search and playback talk to YouTube Music's web API directly from Rust instead of starting yt-dlp, so searching takes a moment instead of several seconds and nothing needs to be installed.
- The Discover page is simpler: one source, no filter chips or per-row badges, a result count, and your last results are kept when you come back to the page.
- yt-dlp is now an optional last-resort fallback (Settings → Online music) instead of a requirement.

### Fixed
- **Theme colour now follows the artwork of online songs** (the cover is downloaded by the Rust side so its colour can be read). The previous song's colour stays until the new one is ready instead of flashing back to the default.
- **Songs that did not play / long loading:** several YouTube client identities are tried in parallel (the JavaScript-free `visionOS` one first), every stream link is probed before it is used, results are cached for the session, the next song and the song under the pointer are looked up ahead of time, and a stream that never starts is retried once after 12 s.
- A failed online song no longer shows the misleading "file is missing or unsupported" message, and the queue no longer skips through every failing song: playback stops with a clear reason and a *Retry* button.
- The play button no longer keeps spinning when a stream stalls.

### Removed
- Audius and Deezer sources, 30-second previews, and the source toggles in Settings. Songs saved from them by 1.4.0 are forgotten (they cannot be played any more).

## [1.4.0] - 2026-11-07

### Added
- **Online music:** a new **Discover** page that searches and streams songs online, with the same queue, favorites, playlists, equalizer, crossfade and mini player as local files.
- **Sources** (Settings → Online music): **Audius** (full songs) and **Deezer** (30 s previews) are on by default; **YouTube** through yt-dlp is optional and off by default.
- **yt-dlp manager:** downloads yt-dlp (and Deno, the JavaScript runtime it needs) from the official releases with SHA-256 verification, updates / removes what it installed, or uses your own copy. Nothing is bundled.
- **Synced lyrics for online songs** from LRCLIB, cached on disk (*Settings → Online music → Lyrics cache*). Previews show plain lyrics because they are excerpts.
- **Local streaming proxy** (127.0.0.1 only, per-stream tokens, Range support) so the equalizer and visualizer also work on online songs.
- Online songs you favorite or add to a playlist are kept in the library; others are forgotten after a while. A *Back to top* button on the Discover page.
- Rust unit tests for the providers, the proxy (end-to-end with a fake upstream) and the yt-dlp output parsing; Vitest tests for online ids and error messages.

### Fixed
- The loading indicator used an invalid animation spline (console error); it now morphs as intended.

### Changed
- The Content Security Policy now allows `https:` images (online artwork) and media from `127.0.0.1` (the streaming proxy).

## [1.3.0] - 2026-10-25

### Added
- **Audio output device** picker (Settings → Playback).
- **Statistics** page: songs and artists you play most, listening time and the last 7 days.
- **Duplicate finder**: groups the same song, keeps the best copy and moves play counts, favorites and playlists to it.
- **Custom smart playlists** with rules (genre, year, bitrate, format, length, recently added, played / not played, favorites).
- **Save the queue as a playlist.**
- **Lyrics offset** (−/+ 0.1 s per song) for synced lyrics.
- **Visualizer styles**: bars, wave and circle.
- **Sleep timer fade-out** over the last 20 seconds.
- **Global hotkeys** (Ctrl + Alt + Space / ← / → / M / T) that work in any app.
- **Customizable keyboard shortcuts.**
- **ListenBrainz scrobbling** (optional, needs your user token).
- **More reliable online lyrics:** cleaned titles, several lookups, scoring so the wrong song is never shown, retries, and an optional *Find lyrics automatically* setting.
- **Container-transform animation** between the player bar and the full-screen player (and back).
- **Home:** *Continue listening* card and quick shortcuts. **Settings:** sticky section bar.
- **New app, setup and uninstall icons** in Material 3 Expressive style (pink, scalloped “cookie” shape).
- Landing page: FAQ, scroll progress, active menu item and download facts.
- **Automatic daily backups** of playlists, favorites and settings (the last 5 are kept) and a button to open their folder.
- Developer tooling: ESLint, Vitest tests, an i18n consistency check, GitHub Actions (CI + release) and a portable build script. `npm run build` now also copies the installer to `download/`.

### Removed
- **Auto-update** (and the signing key / update manifest). New versions are installed by downloading the installer from the landing page.

### Changed
- The project, executable and data folder are now called **material-music** everywhere. Existing data from earlier builds is imported automatically on first start.
- A song only counts as played after 30 seconds (or half of it), so skipping no longer inflates play counts and *Most played*.
- Restoring a backup is validated first and asks for confirmation.
- Smaller start-up download: vendor code is split into separate chunks.
- The Rust back end is split into modules (`scan`, `state`, `window`, `system`, `lyrics`, `watch`, `scrobble`, `util`).

### Fixed
- A damaged `library.json` / `user.json` no longer wipes your data: the last good copy is restored and you are told about it.
- Durations such as 1 h 59 min 40 s were shown as "1 h 60 min".

## [1.2.0]
- Previous release.
