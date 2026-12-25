# 3d-space — agent instructions

## Purpose

A static 3D print design museum and source model repository. Preserve actual
source geometry. Do not invent published print projects or links, and do not
commit designs without the owner's authorization to publish them publicly.

## Stack and structure

- Node.js pinned in `.tool-versions`; install via mise/asdf before building/testing.
- Plain ES modules, Three.js, Vite and CSS.
- `src/catalog.json` is the exhibit metadata; `models/` contains source design
  files and browser previews. Only files named `preview.glb/stl` are bundled.
- `src/layout.json` defines rooms, corridors, connections and fixtures;
  `src/layout.js` validates and compiles it for rendering and navigation.
- Commit source-derived web previews, but not generated site build output.
- `docs/roadmap.md` tracks milestone plan; docs are plain Markdown.

## Development and testing

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run dev
```

Add tests for catalog validation, motion/collision and other core behavior.
Verify visual changes in desktop and mobile web browsers. Keep controls usable
without a mouse and show an accessible collection if WebGL is unavailable.
Do not introduce backend services for static-only functionality.

## Repository conventions

- Never push to main directly; use a reviewed PR. Preserve existing template
  release automation and MIT license for application code.
- Pin new tools in `.tool-versions`; commit the npm lockfile.
- SemVer tags use bare X.Y.Z, no v prefix. PR labels major/minor/patch control bumps.
- Renovate manages dependencies, including npm.
- The gallery workflow is the only GitHub Pages deployment; do not deploy a
  competing docs site to the same root. Never commit generated HTML.
