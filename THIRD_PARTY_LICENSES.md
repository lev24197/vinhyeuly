# Third-Party Licenses & Attributions

**Hán Ngữ Studio** uses the following open-source libraries and datasets. All other code, SVG icons, mouth/tongue articulation diagrams, and curriculum explanations are original to this project.

---

## 1. Make Me a Hanzi / `hanzi-writer-data`
- **Source**: [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) packaged as [`hanzi-writer-data`](https://github.com/chanind/hanzi-writer-data)
- **Usage**: Simplified Chinese character stroke SVG outlines, stroke medians (`1024×1024` coordinate space), and radical stroke indices (`radStrokes`) — bundled in part inside `apps/web/src/data/hanziCore.json` and optionally fetched on demand per character for Anki Companion writing practice.
- **License**: **Arphic Public License** (derived from Arphic Technology's `AR PL UKai` and `AR PL UMing` fonts) and **GNU Lesser General Public License (LGPL)** for the Make Me a Hanzi dictionary/graphics pipeline.
- **Attribution**: Stroke graphics are derived from Make Me a Hanzi, which uses glyphs from the Arphic Public License fonts provided by Arphic Technology Co., Ltd.
- Full license text: https://github.com/skishore/makemeahanzi/blob/master/ARPHICPL.TXT

---

## 2. `pinyin-pro`
- **Source**: [`pinyin-pro`](https://github.com/zh-lx/pinyin-pro)
- **Usage**: Client-side Hanzi-to-Pinyin conversion (tone marks, initials, finals, polyphone-aware conversion) for pronunciation checking and Pinyin IME practice.
- **License**: **MIT License**

---

## 3. Core Web & UI Libraries
- **React 19 & React DOM** — MIT License
- **Vite 6 & `@vitejs/plugin-react`** — MIT License
- **Tailwind CSS v4 & `@tailwindcss/vite`** — MIT License
- **Lucide React (`lucide-react`)** — ISC License
- **Canvas Confetti (`canvas-confetti`)** — ISC License
- **Vitest** — MIT License
