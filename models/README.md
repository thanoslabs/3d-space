# Model repository

Store each original design in its own folder, for example:

```
models/
  alpine-companion/
    source.3mf
    preview.glb
    README.md
```

Keep original CAD, Blender, 3MF, STL or STEP files intact. The viewer only bundles
files named `preview.glb` or `preview.stl`. Prefer GLB for multi-part, multicolour
designs (including the original material assignments); STL is suitable for single-colour
geometry. Preview geometry must be exported from the actual design, never recreated
from a concept render. Set the model upright (+Y) or specify Euler rotation in
`src/catalog.json`. The viewer centers models horizontally and puts the lowest
point on the plinth. `displayHeight` is a gallery-world height, never a print size.

The sample catalog uses five generated STL/GLB meshes. Their original source is
`scripts/generate-demo.mjs`; run `npm run generate:demo` to reproduce them.
They are demonstrations, not validated printable models. They have no MakerWorld
links and are clearly tagged as demos. Remove them as real designs are onboarded.

For each published design, add an entry to `src/catalog.json` with:

- Unique `id`, title, category and description.
- Actual repository-relative `source` and `preview` paths.
- `position` (X/Z, inside the hall) and `displayHeight` (world units);
  optional `rotation` (radians, X/Y/Z) and `smooth` (STL-only normals).
- Optional `color` and `variants` for uniform-colour previews. Leave variants
  empty on a GLB where original multicolour materials should be preserved.
- Optional HTTPS `makerworld` project URL, and/or `profiles` entries with name
  and specific MakerWorld URL; an optional `variant` matches a colourway name.
  Variant entries may optionally supply their own `makerworld` URL.
  Links must be actual published URLs. No inferred query params or project IDs.

Only publish designs and print files you intend to distribute publicly. Add
per-design licensing and attribution if the source model license differs from
the MIT license governing the gallery code.
