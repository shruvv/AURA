# AURA

> Ambient music player with synchronised lyrics and album-art lighting for Windows 10 & Windows 11.

![Platform: Windows 10/11](https://img.shields.io/badge/platform-Windows%2010%2F11%20(x64)-0a0a0f?style=flat-square&logo=windows)
![License: MIT](https://img.shields.io/badge/license-MIT-a991e8?style=flat-square)
![Electron 36](https://img.shields.io/badge/Electron-36-47848f?style=flat-square&logo=electron)
![React 19](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react)
![TypeScript 5.8](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript)

AURA turns whatever you are listening to into a calm, album-driven ambient stage with word-by-word and line-synced lyrics.
---

## Screenshots

### Home
![AURA Home view showing the active track, album-driven ambient background, quick navigation, and mini-player](docs/screenshots/main.png)

### Fullscreen Lyrics Mode
![AURA ultrawide fullscreen cinema stage with album artwork and synchronised lyrics](docs/screenshots/fullscreen.png)

### Settings
![AURA decluttered Settings view with Application Mode, Appearance presets, and collapsible option panels](docs/screenshots/settings.png)

### Floating Lyrics Overlay
<p align="center">
  <img src="docs/screenshots/floating.png" alt="AURA translucent floating lyrics overlay window with playback controls" width="600" />
</p>

---

## Features

- **Album-art ambient engine** — Dominant/secondary/tertiary/accent colour extraction, blurred crossfading artwork layers, atmospheric orbs, subtle DPR-scaled dust particles, and automatic GPU pause when unfocused.
- **In-window screen-edge lighting** — Soft backlit border glow derived from the active track's artwork palette with adjustable intensity, thickness, and pulse. *(Operates strictly inside the AURA window; no physical LED hardware sync.)*
- **Optional music-reactive glow** — Real Web Audio FFT for local audio files, plus optional Windows loopback system-audio capture (toggled manually in Settings) for live bass/mid/treble response.
- **Synchronised lyrics via LRCLIB** — Automatic title cleaning, artist & duration matching, word-level `lyricsfile` YAML and enhanced LRC support, standard line LRC, plain fallback, local JSON caching, manual search/override, and per-track `±100ms` sync nudge.
- **9 lyric presentation styles**
  1. **Word Flow** — Progressive word-by-word fade and glide with subtle active glow.
  2. **Pulse** — Large luminous hero typography with soft blur transitions and musical intensity pulse.
  3. **Dreamscape** — Atmospheric drifting glow with ambient colour blending and smooth cross-dissolves.
  4. **Drift** — Weightless 5-line floating parallax horizon with alternating horizontal glide and depth blur.
  5. **Halo** — Suspended floating centerpiece framed by a breathing ambient aura bloom and dual-tone shimmer.
  6. **Kinetic** — Controlled sliding, scaling, index/time rule, and dynamic word emphasis.
  7. **Neon** — Multi-layer album-tinted atmospheric glow.
  8. **Scroll** — Responsive, balanced vertical stream with full clickable song context and long-line scaling.
  9. **Minimal** — Quiet single-line listening canvas.
- **Floating lyrics overlay** — Independent translucent window with always-on-top, opacity slider, click-through mode, and playback controls.
- **Fullscreen cinema mode** — Designed to adapt cleanly across 1080p, 1440p, 4K, and 3440×1440 ultrawide displays with auto-hiding controls, a persistent Hide/Show Artwork toggle (centering and enlarging lyrics when hidden), and `Esc` exit.
- **Volume control** — Compact bottom-right volume slider (`0–100%`) with mute/unmute toggle in the player bar (supports local audio, YouTube Music/YouTube companion, and Spotify Connect Premium; gracefully disabled when external Windows apps manage their own volume).
- **Decluttered settings** — Keeps **Application Mode** (`Standard` / `Minimal`) and **Appearance** presets on top, with typography, ambient fine-tuning, FX, fullscreen/floating, integrations, and shortcuts neatly grouped inside collapsible panels.
- **Responsive & DPI-aware** — Fluid CSS sizing, `ResizeObserver`-backed lyric centering, and automatic window bounds clamping when display resolution or Windows scaling changes.

---

## Music Sources

| Source | Setup Required | Metadata & Lyrics | Transport Controls | Platform |
| --- | --- | --- | --- | --- |
| **Windows GSMTC Bridge** (`native/MediaBridge/gsmtc-bridge.ps1`) | None (automatic) | Yes (Spotify Desktop, Chrome, Edge, Brave, Firefox, Apple Music, VLC, etc.) | Yes | Windows 10/11 |
| **YouTube Music / YouTube Companion** | Optional sign-in inside isolated window | Yes (read-only `MediaSession` bridge) | Yes | Cross-platform |
| **Spotify Connect (OAuth PKCE)** | User's own Spotify Developer Client ID | Yes (track, artist, album, artwork, timeline) | Spotify Premium only | Cross-platform |
| **Local Music Library** | Import files or folders | MP3 ID3v2 tags & cover art; filename fallback for other formats | Yes (built-in HTMLAudio) | Cross-platform |

### Setting up Spotify Connect (Optional)

> **Why is a personal Client ID needed?** Spotify requires a registered business entity with Know Your Business (KYB) verification for public Business Tier API apps. Because AURA is open-source and embeds **no client secrets**, **Spotify Desktop / browser auto-detection works with zero setup** on Windows. If you prefer the Spotify Web API directly, you can connect your own free Spotify Developer App using OAuth 2.0 Authorization Code with PKCE:

1. Open the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and create an app.
2. Add this exact Redirect URI *(Spotify forbids `localhost`)*:
   ```text
   http://127.0.0.1:43821/callback
   ```
3. Copy the app's **32-character Client ID** *(do **not** enter a Client Secret — PKCE does not need one)*.
4. In AURA, go to **Settings → Media Integrations & Spotify → Spotify Connect**, paste the Client ID, and click **Connect**.
5. Start playing music on any Spotify device. Remote play/pause/skip/seek requires Spotify Premium; Free accounts still receive metadata, artwork, and synchronised lyrics.

---

## System Requirements

- **OS:** Windows 10 or Windows 11 (x64) for full functionality including GSMTC system-wide media detection.
  - *macOS & Linux:* System media bridges (NowPlaying / MPRIS) are **not implemented yet**. A clean adapter interface exists in `electron/main/mediaAdapter.ts` for future support, and the non-Windows build is untested on real macOS/Linux hardware.
- **For building from source:** Node.js 22+ (for `node --experimental-strip-types --test`) and npm.

---

## Installation

### Pre-built Windows Releases *(once published)*

Download either build from the [Releases](https://github.com/shruvv/AURA/releases) page:

- **Installer (recommended):** `AURA-Setup-<version>-x64.exe` (NSIS installer with custom install directory and clean uninstall).
- **Portable:** `AURA-Portable-<version>-x64.exe` (no installation required).

> **Note on unsigned builds:** Community releases are currently **unsigned**. Windows SmartScreen may display an *"Unknown publisher"* prompt when launching the executable. You can verify the file against the release's `SHA256SUMS.txt`, inspect the source code, or build directly from source below.

### Build from Source

```powershell
git clone https://github.com/shruvv/AURA.git
cd AURA
npm.cmd install

# Development
npm.cmd run dev

# Verification
npm.cmd run typecheck
npm.cmd test
npm.cmd run build

# Package Windows builds to ./dist
npm.cmd run package:win   # Unpacked directory build
npm.cmd run dist:win      # NSIS installer + Portable .exe
```

*(On PowerShell, `npm.cmd` avoids script execution policy blocks on `npm.ps1`.)*

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Space` | Play / Pause |
| `F` / `Esc` | Toggle / Exit fullscreen mode |
| `←` / `→` | Seek ±5s (`Shift` for ±15s) |
| `[` / `]` | Nudge lyrics sync ±100ms |
| `Ctrl+L` | Toggle floating lyrics window |
| `Ctrl+Shift+L` | Global shortcut to toggle floating lyrics window |
| `Ctrl+K` | Open Search |

---

## Privacy, Network Connections & Security

AURA runs locally with no telemetry, analytics, or developer-operated backend.

- **Hardened Electron defaults:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` on all windows, strict `window.aura` IPC allowlist in `electron/preload/`, `will-navigate` guards, and restrictive Content Security Policies.
- **Network connections:**
  - `https://lrclib.net/api` — Fetches synchronised/plain lyrics for the currently playing track (cached locally in `lyrics-cache.json`).
  - `https://accounts.spotify.com` & `https://api.spotify.com/v1` — **Only** when you explicitly connect your own Spotify Client ID via OAuth PKCE.
  - `https://music.youtube.com` / `https://www.youtube.com` — **Only** when you open the isolated companion window (`persist:aura-music`), which denies all browser permission requests and reads only `MediaSession` metadata.
- **Local storage (`%APPDATA%\aura-music-lyrics\`):**
  - `aura-data.json` — Settings, playlists, recent tracks, local track references, sync offsets, and last playback state.
  - `lyrics-cache.json` — Cached LRCLIB responses (clearable from Settings).
  - `spotify-tokens.bin` — Encrypted via Electron `safeStorage` (OS keychain) only when Spotify Connect is used. If OS encryption is unavailable, tokens stay in memory only.
- **Local file access:** The custom `aura-media://` protocol serves **only** file paths explicitly selected/imported by you.
- **Windows GSMTC Bridge:** `native/MediaBridge/gsmtc-bridge.ps1` is a plain-text, human-readable PowerShell script calling Windows WinRT `GlobalSystemMediaTransportControlsSessionManager` locally with no network access. It is launched with `-NoProfile -NonInteractive -ExecutionPolicy Bypass` solely so unsigned local installs can run the bundled script.
- **Optional system-audio capture:** Disabled by default. Only activates when you click **Enable** under *Live System Audio* in Settings; the video track from `getDisplayMedia` is stopped immediately and only FFT audio levels are read in memory.

See [SECURITY.md](SECURITY.md) to report vulnerabilities.

---

## Known Limitations

- **Windows-only system media detection:** macOS (NowPlaying) and Linux (MPRIS) bridges are not implemented yet.
- **Unsigned Windows builds:** No commercial code-signing certificate is currently configured, so SmartScreen warnings may appear on downloaded binaries.
- **Spotify Web in Electron:** Built-in `open.spotify.com` playback is intentionally excluded because stock Electron does not include Widevine DRM. Use Spotify Desktop, a regular browser tab, or the optional Spotify Connect OAuth integration instead.
- **Local audio metadata:** Built-in ID3v2 tag and cover-art parsing currently supports `.mp3` files; `.flac`, `.m4a`, `.ogg`, `.opus`, `.wav`, and `.webm` play normally but fall back to filename metadata and resolve duration on playback.
- **Click-through overlay recovery:** When *Click-Through Mode* is enabled on the floating lyrics window, toggle it back off from **Settings → Fullscreen & Floating Window** (or press `Ctrl+Shift+L` to hide/show the overlay).
- **No physical LED sync:** Screen-edge lighting renders strictly within the AURA application window.

---

## Troubleshooting

- **Spotify Desktop / browser track not detected:** Confirm playback is active and that Windows media controls appear when pressing a volume/media key. Check **Settings → Media Integrations & Spotify → Preferred Media Session**.
- **Spotify Connect says `403`:** Remote playback controls (`play`, `pause`, `next`, `prev`, `seek`) require Spotify Premium and an unlocked active device.
- **Spotify Connect says `404`:** Open Spotify on your PC, web browser, or phone and start a track briefly so an active device exists.
- **Lyrics out of sync or wrong match:** Use `[` / `]` (or the Sync panel in Now Playing) to nudge timing ±100ms, or click **Search** (`Ctrl+K`) to manually select the exact LRCLIB entry.
- **Built-in companion window closes on sign-in:** Ensure popups are allowed only for Google sign-in; same-site links open inside the existing companion window automatically.

---

## Technology Stack

- **Desktop runtime:** Electron 36
- **UI:** React 19, TypeScript 5.8, Motion 12, Lucide React
- **Build tooling:** Vite 6, electron-vite 3, electron-builder 26
- **State management:** Zustand 5
- **Typography:** Self-hosted via `@fontsource` (Plus Jakarta Sans, Inter, DM Sans, Instrument Serif, Cormorant Garamond, JetBrains Mono)
- **Lyrics & parsing:** LRCLIB public API + `js-yaml` for word-level `lyricsfile` YAML
- **Windows integration:** WinRT GSMTC via PowerShell bridge

---

## Acknowledgements

AURA was developed by Dhruv with assistance from AI development tools, including Google Gemini and Antigravity.

The project was designed, directed, tested and refined by the developer, with AI used to assist throughout the development process.

---

## Contributing & License

Contributions are welcome — please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

AURA is released under the [MIT License](LICENSE). Third-party licenses and notices are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
