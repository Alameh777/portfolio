# Press Start: Mohammad Alameh

3D story-mode portfolio, live at **https://mohammad-alameh.vercel.app**. Full spec: [`PORTFOLIO_SPEC.md`](PORTFOLIO_SPEC.md). Model notes: [`docs/AVATAR.md`](docs/AVATAR.md).

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/
npm run preview    # serve dist/ locally
npm run resume:pdf -- --force # optional, with `preview` running: replace public/resume.pdf with a print of /resume/
```

## Controls

| Where | Input | Does |
|---|---|---|
| Title | any key / click / tap | fly into the monitor (not the arrow keys, so the Konami code can be typed there) |
| Title | click the avatar | he waves (doesn't start) |
| Title (return visit) | ▶ Continue | jump straight to the desktop |
| During a flight | any key / click | fast-forward it |
| Desktop | double-click an icon (tap on touch) | open the app window |
| Desktop | arrow keys, `Enter` | move between icons, open |
| Desktop | drag a title bar | move the window (clamped to the screen) |
| Anywhere inside | `Esc` / browser back | up one level: chapter → window → desktop → room |
| Taskbar | ⏻ Log off | fly back out to the room |
| Anywhere | 🔇 / 🔊 (corner or taskbar) | sound on/off (remembered) |

## Sound, achievements, easter eggs (M6–M7)

- **Sound** is synthesized live with the Web Audio API (`src/lib/audio.ts`): no files to download or license. Rain + room tone, keyboard clicks, the zoom whoosh, CRT power-on, UI blips, and the achievement chime. Nothing plays before the first click or keypress.
- **Achievements** (`src/lib/achievements.ts`): career ones unlock when the visitor reaches them (open Chapter 3 → First Blood, 10K Club, Speedrunner; inspect SignEase → Accessibility Hero). Visitor ones: Explorer (open every app), Completionist (every chapter), Secret Finder, Caffeine Addict, Up Up Down Down. Stored per browser, with a toast and chime on each unlock. The Achievements app shows the wall.
- **Chapter 3 mini-game:** "Boss mechanic · try it" plays the barcode flow (paper → barcode → phone → record) and counts up to 10,000.
- **Easter eggs:** the Terminal app (a small file system built from `profile.ts`: `ls`, `cd projects`, `cat signease.txt`, `pwd`, `cd ~/apps` then `./inventory.exe`, Tab completion; plus `open <app>`, `play <chapter>`, `sudo hire mohammad`), the Konami code (↑↑↓↓←→←→BA → party mode), the Recycle Bin's `old_portfolio.html`, and clicking the mug five times.

## Routes

Every level is linkable. Opening a link skips the title and lands right there.

| Hash | Shows |
|---|---|
| `#/` | the room |
| `#/desktop` | AlamehOS desktop |
| `#/app/<id>` | an app window: `story`, `inventory`, `skills`, `achievements`, `profile`, `multiplayer`, `recycle` |
| `#/chapter/<id>` | a Story Mode level: `origin`, `violet`, `mentor`, `iks`, `continued` |
| `/resume/` | the plain, fast 2D page (separate HTML, no three.js; static HTML with zero JS in production) |
| `/?force3d` | skip the WebGL check |

## Fallbacks (spec §12)

- **No WebGL** → `/resume/?from=no-webgl`. **Software renderer only** (SwiftShader, llvmpipe: a few fps) → `/resume/?from=slow-gpu`. Both run before three.js downloads, and the page explains why you landed there, with a "try 3D anyway" link.
- **Slow GPU at runtime:** drei `PerformanceMonitor` drops resolution to DPR 1. If frames still drop, a toast offers the fast page (never forced mid-visit).
- **Reduced motion:** camera flights become a black crossfade, idle drift and parallax are off, and OS animations stop.
- **Skip to resume** is always one step away: it's the first Tab stop, in the corner of the room, and on the taskbar inside the OS.
- **SEO:** JSON-LD `Person` (built from `profile.ts`) on both pages, real HTML text on `/resume/`, and a plain link crawlers can follow.

## Dev tools (dev server only, stripped from production)

- **Leva panel** (top right, "camera (dev)"): edit every camera keyframe, timing, drift; jump the camera to `title` / `shoulder` / `screen`; replay the zoom; **copy keyframes** puts the tuned values on your clipboard. Paste them into `src/scene/cameraKeyframes.ts` to keep them.
- Browser console: `__game.getState()` (state machine), `__gsap.globalTimeline.timeScale(0.2)` (slow motion).

## Where things are

| File | What |
|---|---|
| `src/store/useGame.ts` | State machine (spec §2) with a guarded transition table |
| `src/scene/CameraRig.tsx` | GSAP zoom in/out, idle drift, auto-fit screen keyframe |
| `src/scene/cameraKeyframes.ts` | Keyframes + the screen-fit formula |
| `src/scene/MohammadDesk.tsx` | The GLB: Typing loop, `wave()`, `lookAtCamera()`, lamp + monitor lights |
| `src/scene/Room.tsx` | Loads `room.glb` (baked lighting), the night view outside, the moonlight |
| `src/scene/Effects.tsx` | Bloom (emissives only), ACES tone mapping, vignette, grain |
| `src/scene/Steam.tsx` | Steam over the mug |
| `src/scene/Monitor.tsx` | AlamehOS on the 3D monitor (drei `<Html transform occlude="blending">`) |
| `src/os/OSOverlay.tsx` | The interactive OS, placed over exactly where the 3D screen renders |
| `src/os/AlamehOS.tsx` | OS root: wallpaper, icons, windows, chapter, taskbar |
| `src/os/apps.ts` | App registry (labels, icons, window sizes) |
| `src/os/apps/*` | Story Mode map, Inventory, Skill Tree, Profile, Multiplayer (+ `apps.css`) |
| `src/os/ChapterWindow.tsx` | The chapter screen |
| `src/os/os.css` | The OS skin (CSS variables at the top) |
| `src/content/profile.ts` | All text: profile, chapters, items, skill branches, achievements. Edit this, not the components |
| `src/lib/router.ts` | Hash routing + browser back/forward |
| `src/ui/*` | Boot screen, title overlay, corner buttons, slow-GPU toast, crossfade |
| `src/fallback/*` | The 2D resume page, its CSS, and the build-time prerender |
| `src/lib/webgl.ts` | WebGL / software-renderer check, reduced-motion check |
| `vite.config.ts` | Two entries (`index.html`, `resume/index.html`) + the prerender plugin |
| `src/lib/input.ts` | Keyboard / click routing |

### How the monitor screen works

The OS renders twice from the same store. One copy is inert DOM on the 3D monitor, so you see it from the room and during the flight. The other is interactive and appears once the camera arrives. On wide screens the interactive copy is a 1280×720 screen scaled onto the exact rectangle where the 3D screen renders (`screenRectPx` in `cameraKeyframes.ts`). The swap is pixel-identical and the text turns sharp. Narrow or portrait viewports get a full-screen mobile layout that crossfades in instead.

## Content TODOs (search the code for `TODO(Mohammad)`)

- `public/resume.pdf` is your own resume; the Download buttons point at it (`profile.resumeUrl`). Replace the file to update it.
- `items[].media`, `demoUrl`, `repoUrl`: screenshots / short loops, live demos, repos. The Equip and Inspect buttons light up automatically.
- `items[].howItWorks`: drafted from each project's stack and description. Check they're accurate.
- Chapter 4 tagline: what you're looking for right now (spec §18).
- `VITE_SITE_URL` once you have a domain (spec §18), and `VITE_PLAUSIBLE_DOMAIN` if you want analytics.
- Optional: a nicer avatar (docs/AVATAR.md). Keep the node and animation names and everything keeps working.
- Skill Tree counts come from `items[].stack` and chapter quest tags. A skill no project lists shows as a dim star with "not tied to a listed project yet". Add the tool to a project's `stack` to light it up.

## 3D models

| Command | Does |
|---|---|
| `npm run models` | rebuild both models from Python, then compress them |
| `python tools/build_avatar.py` | me + desk → `public/models/mohammad_desk.glb` (raw) |
| `python tools/build_room.py` | the room + **baked lighting** → `public/models/room.glb` (raw) |
| `npm run models:optimize` | meshopt-compress any raw GLB in `public/models` (skips compressed ones) |

The room's lighting is baked per vertex in `tools/build_room.py`: ambient occlusion, the lamp, moonlight through the window (with shadows), sky light, the monitor glow, the fairy lights, and warm bounce from the desk. It's stored on one unlit material, so the room costs nothing to light at runtime. Tweak `ALBEDO` / `LIGHTS` at the top and re-run. Total model download is ~475 KB, against the spec's 6 MB budget.

The optimizer moves each mesh onto a `<name>_geo` child node before quantizing, so named nodes (`Screen`, `LampBulb`, `Head`, joints) keep their exact pivots. In code, look for meshes under a node (`getObjectByProperty("isMesh", true)`), not on it.

## SEO, sharing, analytics (M8)

Set these in `.env` (or in your host's environment variables) before building:

| Variable | Does |
|---|---|
| `VITE_SITE_URL` | e.g. `https://alameh.dev`: absolute Open Graph image/URL tags, a canonical link, `sitemap.xml`, and robots.txt pointing at it |
| `VITE_PLAUSIBLE_DOMAIN` | turns on Plausible analytics (privacy-friendly, no cookie banner needed). Leave empty for none |

- **Vercel Web Analytics** is on (enabled for the `portfolio` project). The tracking script is added automatically to builds that run on Vercel and left out everywhere else. Visitors show up in the Vercel dashboard → portfolio → Analytics.
- `public/og-image.jpg` (1200×630) is the link preview. It's a render of the title screen; re-shoot it when the room changes.
- Both pages carry JSON-LD `Person`, Open Graph and Twitter tags.

### QA results (local, Windows, GTX 1650)

- **Lighthouse on `/resume/`** (mobile, throttled): Performance 96–100 · Accessibility 100 · Best Practices 100 · SEO 100. LCP ≈ 0.9–1.1 s, CLS 0. The page ships zero JavaScript, inlines its CSS, and uses system fonts only (web-font loading plus emoji-font fallback had cost ~20 points).
- **3D site:** steady 60 fps with bloom on (desktop GPU). Models ≈ 475 KB.
- **JavaScript (gzip):** the entry is React plus a 2 KB WebGL check. three.js (292 KB; R3F registers all of three, so it can't be tree-shaken), R3F/drei (81), motion/GSAP (76) and the app (27) load only after the check passes, as separate chunks that stay cached across content deploys. Post-processing (42) loads lazily and never on phones. Chunk groups live in `vite.config.ts`.
- **Browsers:** Chrome and Edge tested end to end (headless, real GPU), including phone-sized touch layouts. Firefox, Safari and real iPhone/Android devices still need a manual pass.
- Automated checks covered routing/back/forward/deep links, keyboard-only use, drag, reduced motion, no-WebGL and software-GPU fallbacks, every app, the mini-game and all easter eggs.

## Deploy (Vercel)

`npx vercel` from this folder (framework is auto-detected as Vite), or push to GitHub and import the repo at vercel.com/new. Output is `dist/`, with `dist/resume/index.html` served at `/resume/`. Any static host works.

## Status

- [x] M0 Setup
- [x] M1 Scene + camera
- [x] M2 AlamehOS on the monitor
- [x] M3 Content
- [x] M4 2D fallback (**shippable from here**)
- [x] M5 Real art (room + baked lighting, bloom, compression; avatar upgrade optional, see docs/AVATAR.md)
- [x] M6 Juice (boot, sound, achievements + toasts, CRT flicker, barcode mini-game)
- [x] M7 Easter eggs (terminal, Konami, Recycle Bin, mug)
- [x] M8 Polish & QA (Lighthouse 96–100 on the 2D page, OG image, SEO tags, optional analytics; Firefox/Safari/devices still need a manual pass)
