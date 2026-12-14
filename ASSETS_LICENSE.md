# Third-Party & Open-Source Assets License Notice

All visual, typographic, iconographic, and 3D rendering assets bundled with **Góc Game Hai Đứa 3.0** are either open-source licensed or original CC0 1.0 Public Domain artwork shipped locally so the app works 100% offline on GitHub Pages and PWA installations with zero external hotlinks.

## 1. Typography (Google Fonts — SIL Open Font License 1.1)
- **Be Vietnam Pro** — SIL Open Font License 1.1 (UI body, Vietnamese diacritics, HUD typography)
- **Bricolage Grotesque** — SIL Open Font License 1.1 (Display headings & arcade titles)
- **Plus Jakarta Sans** — SIL Open Font License 1.1 (Secondary numeric badges & geometric UI labels)
- License text: https://openfontlicense.org/

## 2. 3D Rendering & Icon Libraries
- **Three.js** (`three`, `@types/three`) — MIT License — Copyright (c) 2010-2026 three.js authors (https://github.com/mrdoob/three.js/blob/dev/LICENSE). Imported strictly via tree-shakeable named ESM imports.
- **Lucide React** (`lucide-react`) — ISC License — Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.
- **canvas-confetti** — ISC License.

## 3. Local Vector Sprites & Procedural PBR Textures (CC0 1.0 Public Domain)
All files in `apps/web/public/assets/` and procedural Canvas PBR generators in `apps/web/src/three/ProceduralTextures.ts` are original vector & procedural assets dedicated under **CC0 1.0 Universal (Public Domain Dedication)**:
- `apps/web/public/assets/svg/chess-pieces.svg` — Staunton-inspired vector chess piece sprite atlas (King, Queen, Rook, Bishop, Knight, Pawn).
- `apps/web/public/assets/svg/card-ornaments.svg` — Vector playing card suits and royal crown filigree ornaments.
- `apps/web/public/assets/textures/felt-noise.svg` — Seamless casino felt micro-weave overlay pattern.
- `apps/web/public/assets/textures/wood-grain.svg` — Seamless warm walnut wood-grain pattern.
- `apps/web/public/assets/textures/sakura-card-back.svg` — Sakura-gold geometric playing card back illustration.
- `apps/web/src/three/ProceduralTextures.ts` — Runtime procedural Canvas2D PBR textures (casino felt diffuse & bump maps, wood board grain, marble veins, brushed gold trim, ivory dice pips 1–6, and Vietnamese Bầu Cua Tôm Cá vector medallions).
- `apps/web/src/components/shared/GameCoverArt.tsx` — Original inline SVG cover art illustrations for all 42 games.
