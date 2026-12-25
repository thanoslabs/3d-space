---
title: 3D Space roadmap
---

# 3D Space: implementation roadmap

## Product direction

A cozy, explorable 3D-print museum, not a storefront. Visitors control an original
voxel-style character with a tortoiseshell cat companion. Architecture and props
form a warmly lit isometric dollhouse; exhibit geometry comes from the actual
repository designs (no voxelization or AI render substitutes).

Approved reference direction: cream arched architecture, dusk windows, warm lights,
stone floor, maroon rugs, illuminated raised plinths, signs, leafy plants, small
benches and a restrained dark UI. The source model stays visually faithful.

## Milestones

| Milestone | Scope | Acceptance |
| --- | --- | --- |
| M0 — Foundation | Static Vite/Three.js app, reproducible demo assets, catalog schema, CI/Pages, this plan | Clean install/build/test, no backend or third-party runtime service |
| M1 — Walkable gallery | Orthographic room, pedestal placement, voxel visitor & pet, collision/pathfinding, mouse/keyboard/touch controls, exhibit inspection, collection navigation | Visitors can reach every exhibit, inspect it, exit, and resume walking |
| M2 — Source asset pipeline | Add first approved real design(s), preserve original files, export optimized GLB incl. materials, dimensions, per-model variants and explicit MakerWorld project/profile URLs | Model looks like original; corresponding print links accurate; display scale independent of actual size |
| M3 — Art and UX pass | Refine room architecture to concept, rig original voxel character/pet, polished animations, baked/contact shadows, responsive camera, accessible fallback list and deep-linking | Desktop and phone review against reference concepts and performance budget |
| M4 — Expand collections | Named themed rooms, configurable layout, navigation between rooms, new exhibit templates, optional discovery progress | Add designs and rooms by metadata and files, not engine changes |
| M5 — Release hardening | Browser/device coverage, WebGL failure fallback, lazy-load larger collections, performance budgets and licensing checks | Reliable GitHub Pages release and documented contribution workflow |

M0/M1 form the first reviewable implementation. M2 has begun with Puffer Snoopy
V1.4; add verified MakerWorld URLs once supplied. The configurable layout portion
of M4 is implemented early. Subsequent milestones depend on feedback.

## Architecture

- Three.js for scene, camera, lighting, original voxel geometry and mesh loaders.
- Plain ES modules and CSS (no UI framework), bundled by Vite with relative base URLs.
- Data-driven catalog and layout; model geometry normalized to plinth coordinates
  using its bounding box, not by rewriting source files.
- Static deployment on GitHub Pages. A single Pages workflow owns the root;
  docs remain Markdown in the repository. No model source files copied into the
  public build unless they are also explicitly named as preview files.
- Input: screen-relative WASD/arrows, click-to-walk with obstacle-aware pathfinding,
  tap-to-walk and mobile joystick. Near exhibit, E or label opens an independent
  inspector with orbit, zoom and configurable display scale.
- MakerWorld integration: external project URL and optional exact profile links.
  No authentication, remote API assumptions, slicing, or print submission.
- Public repo: model sources are deliberately public, with per-design licensing.
  Use optimized previews and consider Git LFS for large CAD sources only after
  verifying GitHub Pages and local build behavior.

## Review and iteration

The first hall of demonstration models has been replaced by one source-derived
centerpiece and empty displays, with a corridor leading to a second room. Confirm camera angle,
character sizing, mobile framing, exhibit placement and inspector interactions
before authoring a larger museum or expensive bespoke art.
