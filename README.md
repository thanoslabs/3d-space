# 3d-space

A cozy interactive 3D-print museum. Explore a real-time isometric environment as a
voxel visitor with a cat companion, discover source-derived models, and follow
published exhibit links to MakerWorld.

The repository doubles as a collection of original model source files. The
gallery separates those originals from browser-ready previews.

## Run locally

Use the Node.js version in `.tool-versions` (e.g. `mise install`).

```sh
npm ci
npm run dev
npm test
npm run build
```

Optional browser smoke test (also run by CI):

```sh
npx playwright install chromium
npm run test:browser
```

The gallery features the first source-derived sculpture, Puffer Snoopy V1.4.
The remaining displays are empty. No external API or backend is required.

## Explore

- WASD / arrow keys: walk relative to camera; click a floor tile to walk there.
- Mobile: tap the floor or use the on-screen joystick.
- Click or approach an exhibit and press E to inspect it; drag to orbit, zoom,
  preview colours and adjust gallery display scale. Esc dismisses the inspector.
- Open Collection to browse directly. Print links appear only when configured.
- Choose a room to walk there, or toggle the overview to see the full museum.

## Add a design

See the [model authoring guide](models/README.md). Put the original source file
and the source-derived GLB/STL preview in the design's folder, then add a catalog
entry with display height, optional material variants and actual MakerWorld URLs.
Assign the exhibit ID to a display in the [JSON floor plan](docs/layout.md). Gallery display scale does not affect print dimensions.

## Deployment

GitHub Pages uses the gallery build in `dist/`. Set repository Settings → Pages →
Build and deployment → Source to **GitHub Actions**. The Gallery workflow builds
and deploys on main. The gallery uses relative asset URLs and works on the project
subpath or a custom domain.

See [the roadmap](docs/roadmap.md) for planned iterations. The app code is MIT
licensed; individual print models may have separate licenses.
