<p align="center">
  <img src="docs/images/new-temperance.png" alt="Original Gangster — New Temperance, 1928" width="100%">
</p>

<p align="center">
  <a href="https://daleeb.github.io/original-gangster-release/"><img src="docs/images/play.svg" alt="Play in browser" height="42"></a>
  <a href="https://github.com/daleeb/original-gangster-release/releases/latest"><img src="docs/images/download.svg" alt="Download game" height="42"></a>
  <a href="https://github.com/daleeb/original-gangster-release/issues/new/choose"><img src="docs/images/report.svg" alt="Report a bug" height="42"></a>
</p>

# Original Gangster

An HD reimagining of *Gangsters: Organized Crime* (1998): a Prohibition-era crime
strategy game set in the fictional city of New Temperance. Plan your gang's week at
the desk, then watch it play out on the streets of a fully 3D city.

Original Gangster is a fan project. It is not affiliated with or endorsed by
Hothouse Creations, Eidos Interactive or the rights holders of the original game.
All art, models, music and sound were made for this project.

## Play

- **In your browser:** https://daleeb.github.io/original-gangster-release/
- **Desktop (Windows, Linux, macOS):** download from the
  [Releases](https://github.com/daleeb/original-gangster-release/releases) page.

Browser saves are kept in that browser; the desktop app saves to disk.

## Requirements

- [Node.js](https://nodejs.org/) 22.22.2+ on 22.x, 24.15+ on 24.x or 26+ (`.node-version` pins 24.19.0)
- npm 11

## Getting started

```bash
npm ci
npm run dev
```

Then open the URL Vite prints (port 5180 by default).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Check the save schema, typecheck and build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | Run the TypeScript compiler without emitting |
| `npm test` | Run the full test suite (slow: allow 40+ minutes) |
| `npm run test:acceptance` | Run the core acceptance tests |
| `npm run test:long` | Run the long playthrough and integrity tests |
| `npm run desktop` | Build and launch the Electron desktop app |
| `npm run desktop:dev` | Run the desktop app against the dev server |
| `npm run package` | Build desktop installers for the current platform |
| `npm run package:win` | Build the Windows installer and portable exe |
| `npm run package:linux` | Build a Linux `.tar.gz` |
| `npm run package:mac` | Build macOS `.dmg` files for Apple Silicon and Intel (macOS only) |

macOS builds can only be made on a Mac. Without one, run the **Mac build**
workflow from the repository's Actions tab: it builds both `.dmg` files on
GitHub's macOS runners and can attach them to a release.

Packaged builds go to `release/`. A checkout inside OneDrive packages to
`%LOCALAPPDATA%\OriginalGangster-release` instead, because OneDrive locks the
folders electron-builder renames; set `OG_RELEASE_DIR` to override.

## Project layout

```
src/
  app/      game state, saves, scenarios and tutorials
  sim/      the simulation: economy, combat, AI gangs, elections, police
  render/   the Three.js city, characters, vehicles and effects
  ui/       React interface: desk, menus, city view
  audio/    music and street sound
electron/   desktop shell and on-disk save store
public/     art, models and audio
scripts/    build, packaging and asset tools
tests/      Vitest suites
```

## Credits

*Gangsters: Organized Crime* was designed by Martin Capel, developed by Hothouse
Creations and published by Eidos Interactive in 1998.

Built with Three.js, React, Vite, Zustand, Electron and Vitest. Fonts are Barlow,
Barlow Condensed, Special Elite and Cinzel from Google Fonts (SIL Open Font License).

## License

[MIT](LICENSE)
