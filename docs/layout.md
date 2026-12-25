# Modular museum layout

Edit [src/layout.json](../src/layout.json). The floor plan contains reusable
rectangular room/corridor blocks, display furniture, decorative fixtures, and
explicit door connections. The rendering and walking engine use the same
compiled geometry. No scene code needs to change when a room is added.

## Coordinate system

All dimensions are in gallery world units, not physical print millimetres.
A space's `center: [x, z]` is global. Its `size: [width, depth]` is full size;
north is negative Z, east positive X. Positions within a space (displays,
plants, benches, rugs and spawn) are relative to its center. Room blocks must
not overlap; connect adjoining edges with a doorway or add a corridor block
to bridge a gap.

## Example

This minimal pair uses a room, a corridor, and an empty display:

```json
{
  "version": 1,
  "name": "The Print Gallery",
  "spawn": {"space":"hall","position":[0,2],"rotation":180},
  "spaces": [
    {
      "id":"hall","name":"Main Hall","type":"room",
      "center":[0,0],"size":[10,10],
      "displays":[
        {"id":"feature","type":"plinth","position":[0,-2],
         "size":[3,2.5],"height":1.1,"lit":true}
      ]
    },
    {
      "id":"corridor","name":"East Passage","type":"corridor",
      "center":[7,0],"size":[4,4]
    }
  ],
  "connections":[
    {"id":"hall-corridor","between":["hall","corridor"],"width":2.4,"offset":0}
  ]
}
```

| Building block | Configuration |
|---|---|
| Room / corridor | Unique ID, name, type, center and size; optional walls |
| Walls | Each cardinal side: `windowed`, `solid`, `cutaway`; defaults to a dollhouse-style camera cutaway |
| Doorway | `between` two adjacent space IDs, `width`, optional `offset` measured along shared edge from its midpoint in increasing coordinate order |
| Plinth / table | Unique ID, type, local position, size, height, optional 90° increments of rotation, colour (`color`) and `lit` |
| Exhibit | Optional `exhibit` referencing a catalog ID, optional `displayHeight` override. Omit the reference for an empty display |
| Prop | `plant` or `bench`, local position, optional scale and rotation |
| Rug | Local position, size, optional hex colour |
| Spawn | Space ID, local position, heading in degrees and optional local `petOffset` |

Cutaway walls **still block walking**, except where a connection defines a door.
Shared partitions are generated only once. Displays and props are collision
obstacles. The compiler rejects invalid IDs, overlapping rooms/fixtures, missing
exhibits, duplicate placements, invalid doorways and blocked spawn points.

Each space is reachable from the spawn through declared connections; the room
selector routes the visitor through doors, and the overview fits all blocks.
Run `npm test` and `npm run dev` after editing. Arbitrary polygon rooms, multiple
floors, per-room wall heights and a graphical editor are not implemented yet.
