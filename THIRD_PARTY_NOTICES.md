# Third-Party Notices

AURA builds on open-source software and public APIs. Each component remains under its own license.

## Inspiration & Reference

- **[Backlit](https://github.com/VedSoni-dev/backlit)** — MIT License. Inspiration for the ambient backlit album-art concept. AURA uses an independent Electron, React, and TypeScript implementation.

## Runtime Dependencies

| Package | License |
| --- | --- |
| `react`, `react-dom` | MIT |
| `motion` | MIT |
| `zustand` | MIT |
| `js-yaml` | MIT |
| `lucide-react` | ISC |
| `@fontsource/cormorant-garamond` | SIL Open Font License 1.1 (`OFL-1.1`) |
| `@fontsource/dm-sans` | SIL Open Font License 1.1 (`OFL-1.1`) |
| `@fontsource/instrument-serif` | SIL Open Font License 1.1 (`OFL-1.1`) |
| `@fontsource/inter` | SIL Open Font License 1.1 (`OFL-1.1`) |
| `@fontsource/jetbrains-mono` | SIL Open Font License 1.1 (`OFL-1.1`) |
| `@fontsource/plus-jakarta-sans` | SIL Open Font License 1.1 (`OFL-1.1`) |

## Build & Development Dependencies

| Package | License |
| --- | --- |
| `electron` | MIT |
| `electron-builder` | MIT |
| `electron-vite` | MIT |
| `vite` | MIT |
| `@vitejs/plugin-react` | MIT |
| `@types/js-yaml`, `@types/node`, `@types/react`, `@types/react-dom` | MIT |
| `typescript` | Apache-2.0 |

## External Services

- **[LRCLIB](https://lrclib.net/)** — Public lyrics database queried at runtime (`https://lrclib.net/api`) for synchronised and plain lyrics. Lyrics content belongs to its respective rights holders and is fetched on demand, not bundled in this repository.
- **Spotify Web API** — Optional user-initiated integration via OAuth 2.0 Authorization Code with PKCE using the user's own Spotify Developer App Client ID. Spotify trademarks and content belong to Spotify AB.
- **YouTube / YouTube Music** — Optional user-initiated playback inside an isolated Electron browser session. YouTube trademarks and content belong to Google LLC.
