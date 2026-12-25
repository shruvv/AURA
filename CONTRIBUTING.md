# Contributing to AURA

Thank you for your interest in contributing to AURA!

## Getting Started

1. Fork the repository and clone your fork.
2. Install dependencies:
   ```powershell
   npm.cmd install
   ```
3. Start the app in development mode:
   ```powershell
   npm.cmd run dev
   ```

## Checks Before Opening a Pull Request

Please make sure all checks pass:

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

## Guidelines

- Keep changes focused and preserve existing functionality and security defaults (`contextIsolation`, `sandbox`, `nodeIntegration: false`, strict IPC allowlist).
- Never commit API keys, OAuth client secrets, tokens, personal paths, or local user data (`aura-data.json`, `lyrics-cache.json`, `spotify-tokens.bin`).
- Respect third-party terms and DRM restrictions (do not add DRM bypasses or private API scraping).
- Add or update unit tests in `tests/` when changing lyrics parsing, matching, sync math, or OAuth PKCE helpers.
- Clearly note what you actually tested (and which OS / display resolutions you tested on) in your PR description.

## Reporting Bugs & Requesting Features

Use the issue templates under `.github/ISSUE_TEMPLATE/` and include your Windows version, AURA version, music source (GSMTC / Companion / Spotify Connect / Local), and steps to reproduce.
