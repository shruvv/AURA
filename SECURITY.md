# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in AURA, please **do not** open a public GitHub issue with exploit details.

Instead, report it privately using GitHub's **Private Vulnerability Reporting** ("Security → Advisories → Report a vulnerability") on this repository.

Please include:
- A concise description of the issue and potential impact.
- Steps to reproduce or a proof of concept.
- Your OS version and AURA version/commit.

## Security Model Summary

- **Renderer isolation:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` on all `BrowserWindow` instances.
- **IPC boundary:** Explicit allowlist exposed via `window.aura` in `electron/preload/`.
- **Local media protocol:** `aura-media://` serves only user-selected/imported file paths recorded in an in-memory allowlist.
- **Navigation & popups:** `will-navigate` guards restrict main/floating windows to app origins and the companion window to YouTube/Google auth hosts.
- **Credentials:** AURA contains **no embedded API keys or client secrets**. Optional Spotify Connect uses OAuth 2.0 Authorization Code with PKCE (user-supplied Client ID) and stores tokens via Electron `safeStorage` (`spotify-tokens.bin`) when OS encryption is available (memory-only otherwise).
- **Loopback audio capture:** `setDisplayMediaRequestHandler` only accepts requests from AURA's own main window frame and only activates when explicitly toggled in Settings.
- **Code signing:** Pre-built releases are currently **unsigned**; users should verify checksums or build from source.

## Out of Scope

- DRM bypass or Widevine integration for third-party streaming services.
- Third-party content returned by LRCLIB, YouTube, or Spotify.
