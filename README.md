# VOXELFORGE

### Generative 3D Voxel Engine powered by OpenUI Lang

Built for **Burn The Chat — the OpenUI Buildathon**.

[![Repo](https://img.shields.io/badge/GitHub-Nirikshak01%2Fvoxelforge-181717?logo=github)](https://github.com/Nirikshak01/voxelforge)
[![OpenUI Lang](https://img.shields.io/badge/OpenUI-Lang-00C2FF)](https://www.openui.com)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![Three.js](https://img.shields.io/badge/Three.js-r187-000000?logo=three.js&logoColor=white)](https://threejs.org)

<table>
  <tr>
    <td width="50%" align="center"><img src="public/assets/demo.png" alt="Neo-Kyoto Shrine voxel build"><br><sub><b>Neo-Kyoto Shrine</b> · 1,855 voxels</sub></td>
    <td width="50%" align="center"><img src="public/assets/hi.png" alt="Hi Text Monument voxel build"><br><sub><b>Hi Text Monument</b> · 2,757 voxels</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="public/assets/house.png" alt="Floating Bonsai Citadel voxel build"><br><sub><b>Floating Bonsai Citadel</b> · 1,970 voxels</sub></td>
    <td width="50%" align="center"><img src="public/assets/game.png" alt="Classic Mac voxel build"><br><sub><b>Classic Mac</b> · 2,754 voxels</sub></td>
  </tr>
</table>

**VOXELFORGE** is a generative 3D voxel CAD and toybox. Instead of dumping verbose JSON arrays into a chat window, it streams compact **OpenUI Lang 3D** primitives directly into a 60 FPS Three.js `InstancedMesh` engine — building multi-material voxel sculptures live, block by block.

> **Repo:** https://github.com/Nirikshak01/voxelforge

---

## Why OpenUI Lang Shines for 3D Generative Geometry

Describing a 1,500-voxel sculpture in raw JSON (`[{"x":4,"y":2,"z":1,"color":"#D92626","material":"wood"}, ...]`) consumes **~20,000+ tokens**, stalls generation, and breaks mid-stream if a closing bracket is missing.

With **OpenUI Lang 3D**:

- **~70–95% token reduction** — compact parametric primitives (`Box`, `Cylinder`, `Sphere`, `Arch`, `Line`, `Mirror`) expand 40–60 readable lines into 1,000–2,500+ grounded 3D voxels.
- **Fault-tolerant line-by-line streaming** — every newline materializes immediately in 3D space while the model is still generating. No JSON syntax fragility.
- **Bidirectional code-to-CAD workflow** — edit any OpenUI Lang line in the live inspector for instant hot-reload, or sculpt blocks directly in the viewport and watch the code sync back.

---

## Feature Highlights

- **6 physically-styled PBR materials** — `matte`, `emissive`, `glass`, `metal`, `wood`, `stone`, grouped into `< 8` GPU draw calls with `THREE.InstancedMesh`, studio `RoomEnvironment` reflections, procedural surface bump maps, and per-instance emissive shader injection.
- **4 zero-API presets** — Neo-Kyoto Shrine, Aegis-09 Mecha, Floating Bonsai Citadel, Orbital Starfighter. All stream live on load and showcase the full material set.
- **Shatter physics + magnetic rebuild / morph** — detach every voxel with radial velocity, gravity, and floor bounce, then reassemble or morph into a new sculpture.
- **Y-axis CAD layer slicer** — slice any sculpture bottom-to-top with a live cutting plane.
- **Direct 3D raycast sculpting** — Orbit, Add, Erase, Paint, plus Undo / Redo (`Ctrl+Z` / `Ctrl+Y`) with live OpenUI Lang sync.
- **4 studio themes** — Obsidian Studio, Daylight Clay, Blueprint CAD, Sunset Warm. UI chrome and 3D lighting switch together.
- **Production exports** — Copy OpenUI Lang, download `.openui` source, export face-culled Wavefront `.obj`, or capture high-res `.png` snapshots.
- **Universal provider support** — OpenUI Gateway, server-managed Gemini, OpenAI, OpenRouter, Groq, DeepSeek, Anthropic, Together, Mistral, and local Ollama.

---

## Quick Start

**Prerequisites:** Node.js 22+ and npm.

```bash
# 1. Clone
git clone https://github.com/Nirikshak01/voxelforge.git
cd voxelforge

# 2. Install dependencies
npm install

# 3. Start the studio (http://localhost:3000)
npm run dev
```

### Production build

```bash
npm run build
npm start
```

`npm start` serves the built `dist/` through the bundled Express server on port `3000`.

### Optional environment variables

The app works fully in the browser with a BYOK provider key. Server-side Gemini is optional:

```bash
cp .env.example .env
# then set GEMINI_API_KEY=... if you want the built-in Gemini provider
```

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | No | Enables the server-managed Google AI Studio (Gemini) provider |
| `PORT` | No | Express server port (default `3000`) |

---

## AI Provider Setup

Open **Settings → AI Provider (BYOK)** and pick a preset, or enter any OpenAI-compatible endpoint.

| Provider | Base URL | Suggested Model | Notes |
| :--- | :--- | :--- | :--- |
| **OpenUI Gateway** | `https://api.thesys.dev/v1` | `google/gemini-3.6-flash-free` | Free models work without credits. Paid models need [credits](https://console.thesys.dev/credits) or [BYOK](https://console.thesys.dev/byok). |
| **Google AI Studio (Gemini)** | `/api/gemini` | `gemini-4-hydrogen` | Server-managed; set `GEMINI_API_KEY` in `.env` |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `anthropic/claude-3.5-sonnet` | One key for 100+ models |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` | Standard OpenAI key |
| **Groq** | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` | Fast OpenAI-compatible inference |
| **DeepSeek** | `https://api.deepseek.com/v1` | `deepseek-chat` | OpenAI-compatible |
| **Anthropic Claude** | `https://api.anthropic.com/v1` | `claude-3-5-sonnet-latest` | Native Messages API relay |
| **Together AI** | `https://api.together.xyz/v1` | `meta-llama/Llama-3.3-70B-Instruct-Turbo` | OpenAI-compatible |
| **Mistral** | `https://api.mistral.ai/v1` | `mistral-small-latest` | OpenAI-compatible |
| **Local Ollama** | `http://localhost:11434/v1` | `llama3.1` | No key needed; start Ollama with `OLLAMA_ORIGINS="*"` |

Click **Test Connection** in Settings to verify the endpoint, key, model, latency, and CORS setup before generating.

### How keys are handled

- Provider settings and API keys are stored in the browser's `localStorage`.
- For HTTPS providers, the bundled Express server acts as a CORS-free relay. The key is forwarded per request and is not stored or logged by the server.
- `THESYS_API_KEY` / provider keys used for deployment should live in server-side environment variables, never in client code.

### Two good test prompts

```text
A small Japanese torii gate with two glowing lanterns and a stone path
```

```text
A retro rocket ship with a glass cockpit, metal body, and glowing blue thrusters
```

---

## OpenUI Lang 3D Grammar Reference

| Command | Arguments | Description |
| :--- | :--- | :--- |
| `Scene` | `(title, bg_mood, floor_grid)` | Sets scene metadata and floor grid preference |
| `Palette` | `(id, "#RRGGBB", material)` | Defines a named swatch (`matte`, `emissive`, `glass`, `metal`, `wood`, `stone`) |
| `Mirror` | `(axis)` | Toggles symmetry for subsequent commands (`x`, `z`, `xz`, or `none`) |
| `Voxel` | `(x, y, z, swatch)` | Places a single voxel (use `air` as swatch to carve/erase) |
| `Box` | `(x1, y1, z1, x2, y2, z2, swatch, hollow?)` | Solid or hollow axis-aligned 3D volume |
| `Cylinder` | `(cx, y1, cz, radius, height, swatch, hollow?)` | Vertical pillars, trunks, towers, thrusters |
| `Sphere` | `(cx, cy, cz, radius, swatch, hollow?)` | Domes, foliage canopies, heads, spheres |
| `Arch` | `(cx, y, cz, width, height, axis, swatch)` | Pillars + semicircular arch crown along `x` or `z` |
| `Line` | `(x1, y1, z1, x2, y2, z2, swatch)` | 3D Bresenham voxel line for cables, branches, beams |

### Example OpenUI Lang snippet

```openui
Scene("Mini Shrine Lantern", "twilight", true)
Palette(slate, "#3B404A", stone)
Palette(glow, "#FFB84D", emissive)
Palette(gold, "#EAB308", metal)

Box(-1, 0, -1, 1, 0, 1, slate)
Cylinder(0, 1, 0, 0.6, 3, slate)
Box(0, 4, 0, 0, 5, 0, glow)
Box(-1, 6, -1, 1, 6, 1, slate)
Voxel(0, 7, 0, gold)
```

---

## Project Architecture

```text
.
├── server.ts                 # Express server: static hosting, AI relay, server-side Gemini
├── index.html
├── public/
│   └── assets/               # README gallery (demo, hi, house, game)
└── src/
    ├── lang/
    │   ├── openuiParser.ts   # Fault-tolerant streaming parser, geometry expansion, token savings
    │   └── presets.ts        # 4 handcrafted multi-material OpenUI Lang presets
    ├── engine/
    │   └── VoxelEngine.ts    # Three.js InstancedMesh renderer, physics, sculpting, OBJ/PNG export
    ├── server/
    │   └── geminiService.ts  # Server-side @google/genai client and Gemini helpers
    ├── services/
    │   └── llmClient.ts      # Universal OpenAI-compatible SSE client, presets & system prompt
    ├── components/
    │   ├── Viewport3D.tsx    # Interactive 3D canvas, shatter/rebuild, layer slicer
    │   ├── CodePanel.tsx     # Live OpenUI Lang stream, editor & exports
    │   ├── PromptDock.tsx    # AI prompt bar (Generate, Morph Current, Clear)
    │   ├── SculptBar.tsx     # Sculpt toolbar (Orbit, Add, Erase, Paint, Undo/Redo)
    │   └── SettingsModal.tsx # Provider presets, connection tester, themes & 3D toggles
    ├── themes.ts             # Synchronized UI + 3D lighting themes
    ├── types.ts              # Shared TypeScript interfaces
    └── App.tsx               # Split-screen studio workspace & state orchestration
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Express + Vite dev server on `http://localhost:3000` |
| `npm run build` | Build the production client into `dist/` |
| `npm start` | Serve the production build on `http://localhost:3000` |
| `npm run lint` | Type-check the whole project with `tsc --noEmit` |

---

## Tech Stack

- **React 19** + **TypeScript**
- **Three.js** (`InstancedMesh`, `OrbitControls`, `RoomEnvironment`)
- **Vite 8** + **Tailwind CSS 4**
- **Express** server for static hosting, CORS-free relay, and server-side Gemini
- **OpenUI Lang 3D** for compact, streamable generative geometry

---

## Hackathon

Built for the **Burn The Chat (OpenUI Buildathon)**.

The core idea: a generative UI should not have to serialize thousands of JSON objects just to draw a 3D scene. OpenUI Lang gives the model a small, readable grammar, and VOXELFORGE turns that grammar into an interactive 3D object in real time.
