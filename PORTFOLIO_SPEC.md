# "Press Start: Mohammad Alameh" — 3D Story-Mode Portfolio

> Build spec. Hand this whole file to a developer or a coding agent (Claude Code, Cursor, etc.) and build it milestone by milestone.

---

## 1. The Concept (one paragraph)

The site opens on a dark, cozy 3D room at night. A 3D version of me sits at a desk, typing at a PC. The monitor glows. Big pixel text floats over the scene: **"PRESS ANY KEY TO START."** When the visitor presses a key, clicks or taps, the camera slowly flies over my shoulder and into the monitor until the screen fills the whole viewport. The screen is a custom game-style OS, **AlamehOS**. From there, the visitor plays through my career as a story: chapters, side quests, a skill tree, an achievements wall, an inventory of projects. Pressing `ESC` or "Log off" pulls the camera back out to the room.

**Feeling to aim for:** a video game's main menu plus "Life is Strange"/"Firewatch" coziness. It should feel calm and crafted, not noisy.

---

## 2. Experience Flow (the state machine)

```
 BOOT ──► TITLE ──(any input)──► ZOOM_IN ──► DESKTOP ◄──► CHAPTER / APP
   ▲                                            │
   └──────────── ZOOM_OUT ◄──(ESC / Log off)────┘
```

| State | What the visitor sees | Duration |
|---|---|---|
| `BOOT` | Black screen, fake BIOS lines typing out (`Loading assets… 87%`), tied to the **real** asset loading progress | Until loaded (min 1.2s) |
| `TITLE` | 3D room, avatar typing (looping animation), slow idle camera drift, "PRESS ANY KEY" blinking. Small corner buttons: 🔇 sound, ⏭ "Skip to resume" | Until input |
| `ZOOM_IN` | Camera flies along a curved path: wide shot → over-the-shoulder → straight into the monitor. Room lights dim, monitor brightens. Avatar turns his head toward camera halfway through (optional, nice touch) | ~2.2s, ease `power3.inOut` |
| `DESKTOP` | Monitor fills screen. AlamehOS desktop with icons (see §4). CRT boot flicker on first entry | — |
| `CHAPTER` | A story "level" opens as a full-screen window inside the OS | — |
| `ZOOM_OUT` | Reverse of zoom-in. Back to `TITLE` without the "press key" text (shows "Thanks for playing — press any key to re-enter") | ~1.8s |

**Rules**
- Any input during `ZOOM_IN` skips the animation to its end.
- Browser back button = go up one level (chapter → desktop → room). Use URL hash routes: `#/`, `#/desktop`, `#/chapter/iks`, etc., so every chapter is linkable.
- Return visitors (localStorage flag) get a shorter boot and a "Continue" option that jumps straight to `DESKTOP`.

---

## 3. Tech Stack

| Concern | Choice | Why |
|---|---|---|
| Framework | **Vite + React + TypeScript** (or Next.js if I want SSR/SEO pages) | Fast dev, I already know React/TS |
| 3D | **three.js** via **@react-three/fiber** | React-friendly three.js |
| 3D helpers | **@react-three/drei** (`useGLTF`, `useAnimations`, `Html`, `CameraControls`, `useProgress`, `Environment`, `ContactShadows`) | Saves weeks |
| Camera animation | **GSAP** (timeline + CustomEase) or drei `CameraControls.setLookAt(..., true)` | Smooth, interruptible camera moves |
| UI animation | **Framer Motion** for OS windows | Spring physics for windows |
| State | **Zustand** | One global store for the state machine |
| Post-processing | **@react-three/postprocessing** (Bloom on monitor, Vignette, subtle Noise) | The "glow" |
| Audio | **Howler.js** | Simple sprites and fades |
| Dev tweaking | **Leva** (dev only) | Tune camera positions live |
| Deploy | **Vercel** or **Netlify** | Free, instant previews |

---

## 4. The Monitor Screen: "AlamehOS"

### How to put a website on the 3D monitor
Use drei's `<Html transform occlude="blending">` positioned exactly on the monitor's screen mesh. The DOM inside it is real HTML, so it's clickable, selectable and accessible.
When the camera finishes `ZOOM_IN`, **swap** to a normal full-viewport DOM overlay that is pixel-identical to what was on the screen. This is the trick that makes text sharp and scrolling smooth. On `ZOOM_OUT`, swap back before the camera moves.

### Desktop layout
Wallpaper: dark gradient with my logo / "MA" monogram. Taskbar at the bottom with a clock (real local time), a "Log off" button and a sound toggle.

Desktop icons (double-click on desktop, single-tap on mobile):

| Icon | Opens | Game metaphor |
|---|---|---|
| 🎮 `Story Mode.exe` | The career chapters (§5) | Campaign |
| 🎒 `Inventory` | Projects as items (§6) | Loot |
| 🌳 `Skill Tree` | Technical skills (§7) | Character build |
| 🏆 `Achievements` | Metrics & wins (§8) | Trophies |
| 📜 `Player Profile` | About me + resume PDF download | Character sheet |
| 📡 `Multiplayer` | Contact links + form | "Invite to party" |
| 🗑️ `Recycle Bin` | Easter egg (§11) | Secret |

Keyboard: arrow keys move icon focus, `Enter` opens, `ESC` closes window / goes back.

---

## 5. Story Mode: the Chapters

Displayed as a **level-select map**: a horizontal path with nodes (like Mario world map / Duolingo path). Nodes unlock left-to-right as visited, but **all are clickable**. Nobody should be blocked from reading my resume.

Each chapter screen has: chapter title card → short narrative intro (1–2 lines, game voice) → "Quests completed" (the real resume bullets) → tech tags as item chips → "Next chapter ▶".

### Prologue — "The Origin"
**Lebanese International University (LIU)** · Saida · Oct 2022 – Jun 2025
B.Sc. Computer Science
> *"Every player starts somewhere. Mine was Saida, a terminal, and too much coffee."*
- Training grounds: Data Structures, Algorithms, Databases, Machine Learning, AI, Software Engineering, OS

### Chapter 1 — "First Contract"
**Software Engineering Intern · Violet Programming** · Tyre · Sep 2025 – Oct 2025
> *"Two months. Three side quests. Zero chill."*
- **Quest: The Forecaster.** Built a predictive inventory forecasting model for Aljawad Restaurants (Python, Pandas, Scikit-learn), >90% accuracy, cutting food waste and costs
- **Quest: The Archivist.** Full-stack salon management system (Laravel, MySQL, Bootstrap, Blade) + a migration pipeline importing 15+ years of historical data from SQL and Excel
- **Quest: The Concierge.** AI resort chatbot (Next.js, Supabase, Google Gemini API) with real-time booking

### Chapter 2 — "The Mentor Arc"
**Computer Basics Educator · Norwegian Refugee Council (NRC)** · Saida · Jan 2026 – Mar 2026
**CS & Programming Educator · South International School (SIS)** · Sarafand · Oct 2026 – Present
> *"Leveling up others is the fastest way to level up yourself."*
- Taught Microsoft Office fundamentals to youth participants, tracking engagement and learning outcomes (NRC)
- Teach computing and programming to grades 1–12, from block-based logic to Python and web dev; design curriculum for 20 classes/week (SIS)

### Chapter 3 — "Boss Level: Founding IKS"
**Co-Founder & Software Engineer · Innovative Knowledge Solutions** · Lebanon · Oct 2026 – Present
> *"Three partners. One client. Three weeks on the clock."*
- Co-founded a software company with two partners; built and sold the first production system to a private medical practice → **first company revenue**
- **Boss mechanic:** replaced costly OCR with a barcode capture flow: desktop generates a per-record barcode, the doctor scans it with any phone, and the photo attaches to the right record in real time → **10,000+ physical records digitized at zero tooling cost**
- Owned requirements, client demos and deployment → **production in 3 weeks**
- 🎬 **Mini-game idea:** an interactive animated diagram of the barcode flow (Desktop → Barcode → Phone → Record). The visitor clicks "Scan" and watches a paper record turn into a digital one. This is the single most impressive thing on my resume, so it gets the best visual.

### Chapter 4 — "To Be Continued…"
> *"Currently open to: [roles / freelance / collaborations]. Want to join the party?"* → button to `Multiplayer`

---

## 6. Inventory: Projects as Loot

Grid of item cards, game-inventory style (rarity border colors: blue = rare, purple = epic, gold = legendary). Hover = tooltip with stats; click = item detail panel.

| Item | Rarity | Stats (stack) | Description |
|---|---|---|---|
| **Sofretna** (AI Recipe Recommender) · 2026 | Epic | React, TypeScript, Laravel, MySQL, Groq API (LLaMA) | Turns a user's ingredients into personalized, LLM-powered recipe recommendations |
| **SignEase** (Arabic Sign Language → Text) · 2026 | Legendary | FastAPI, MediaPipe, Python, React, Laravel, ML | Real-time sign recognition with MediaPipe pose tracking; live video capture UI for deaf/hard-of-hearing users |
| **Smart Fight Analytics** · 2026 | Epic | MediaPipe, Flask, React, Laravel, CV | Real-time fighter pose tracking + coach dashboard to review annotated footage and strikes |
| **IKS Medical Records System** · 2026 | Legendary | Laravel, barcode flow, real-time sync | See Chapter 3 |
| **Aljawad Forecaster** · 2025 | Rare | Python, Pandas, Scikit-learn | >90% accurate inventory forecasting |
| **Resort Chatbot** · 2025 | Rare | Next.js, Supabase, Gemini | AI booking assistant |

Each item detail panel includes: screenshots/GIF (TODO), "Equip" = Live Demo link, "Inspect" = GitHub link, and a 3-line "how it works."

> **TODO for me:** gather screenshots/screen recordings, live links and GitHub repo URLs for each project. For SignEase and Smart Fight Analytics, a 5–10s looping video of pose tracking is gold.

---

## 7. Skill Tree

A node graph (like Path of Exile / Skyrim constellations), drawn with SVG or `react-flow`. Branches radiate from a center "MA" node. Clicking a node highlights which projects/chapters used it (cross-links).

| Branch | Nodes |
|---|---|
| 🗡️ Languages | Python, SQL, PHP, JavaScript, TypeScript, Java, HTML/CSS |
| 🧠 Data & ML | Scikit-learn, Pandas, NumPy, TensorFlow, NLP, Feature Engineering, Data Pipelines |
| 🏰 Frameworks & DBs | Laravel, React, FastAPI, Flask, Next.js, MySQL, PostgreSQL, Supabase, Firebase |
| 🛠️ Tools & Concepts | Git, GitHub, Claude Code, Groq API, MediaPipe, REST APIs, Agile, Prompt Engineering |

No fake "skill level 87%" bars. Instead, each node shows **"Used in: X projects"**, which is computed from the data, so it's honest.

---

## 8. Achievements Wall

Xbox/Steam-style unlock toasts appear as the visitor explores (e.g., opening Chapter 3 triggers "🏆 Achievement unlocked: First Revenue"). The wall lists all of them:

| Achievement | Description |
|---|---|
| 💰 **First Blood** | Generated IKS's first revenue |
| 📦 **10K Club** | 10,000+ records digitized at zero tooling cost |
| ⚡ **Speedrunner** | Requirements → production in 3 weeks |
| 🎯 **Sharpshooter** | >90% forecast accuracy |
| 🏛️ **Archaeologist** | Migrated 15+ years of legacy data |
| 🧑‍🏫 **Party Leader** | Teaching 20 classes/week, grades 1–12 |
| 🤟 **Accessibility Hero** | Built Arabic sign-language-to-text |
| 👀 **Visitor achievements** | "Explorer" (opened every app), "Completionist" (all chapters), "Secret Finder" (easter egg) |

Visitor achievements are stored in localStorage. It's a small touch, but people love it.

---

## 9. The 3D Scene

### Scene contents
- Small bedroom/office corner, night time. Window with a faint city/sea view (nod to Tyre/Saida coast at night: distant lights, maybe a moon reflection).
- Desk with: monitor (the hero object), keyboard with RGB underglow, mouse, mug with steam particles, a few books (CS titles), a plant, a small Lebanese flag or cedar figurine.
- Avatar sitting on a chair, **typing loop** animation (`Typing`), turning to the camera during the zoom-in (`LookAtCamera`), waving when clicked (`Wave`). Later: idle variations (stretch, sip from mug) every ~15s.
- The desk setup and the avatar already exist in `mohammad_desk.glb` (see below). The **room around it** (walls, window, floor, shelf, flag/cedar) still has to be built.
- Lighting: warm desk lamp (key), cool monitor glow (rim on the avatar's face), dark blue ambient. Bloom only on the monitor and RGB strip.

### ✅ Starter model included (use this first)
`public/models/mohammad_desk.glb` is a stylized low-poly me at my desk, based on my photo: swept-back dark hair, full short beard, black knit polo with white buttons, beige chinos, yellow desk, monitor, PC with RGB fans, keyboard, mouse, mug, lamp, books, plant and chair.

- ~430 KB, ~11k triangles, flat-color PBR materials (no textures). It's well inside the budget below.
- No skeleton: every joint (`Shoulder_R`, `Elbow_R`, `Head`, …) is a node at its pivot, so you can also pose it in code.
- Animations: `Typing` (loop), `LookAtCamera` (once), `Wave` (once).
- `Screen` node = the plane where the HTML OS goes.
- **Read `docs/AVATAR.md`** for the node tree, exact world positions, camera keyframes and the drop-in component `src/scene/MohammadDesk.tsx`.
- Change colors/shapes in `tools/build_avatar.py` and rebuild (`python3 tools/build_avatar.py && python3 tools/preview.py`).

Use it from M1 onward. The table below is only for **upgrading** to a nicer model in M5. When upgrading, keep the node names (`Screen`, `LampBulb`, `Avatar`, …) and the animation names so the code doesn't change.

### Upgrading the 3D model of me later (pick one)

| Option | Effort | Look | Notes |
|---|---|---|---|
| **A. Photo-to-avatar service** (e.g., Avaturn) | Low (1 hr) | Semi-realistic, recognizable | Export GLB, rigged for animation. Check current export/licensing terms |
| **B. Stylized avatar** (VRoid Studio → VRM/GLB) | Medium | Anime/stylized | Very charming, very "game" |
| **C. AI image-to-3D** (Meshy, Tripo, etc.) then auto-rig | Medium | Varies, can be messy | Good for props too |
| **D. Commission a low-poly artist** (Fiverr/ArtStation) | Money + wait | Best, unique | Ask for: low-poly stylized, rigged, < 15k tris, GLB |
| **E. Blender, by me** | High | Fully mine | Great learning, slow |

**Recommendation:** stay **stylized low-poly** (the starter model's style; upgrade via B or D). Realistic faces fall into the uncanny valley fast; stylized always looks intentional and loads faster. Upload my photo to whichever option you choose.

**Animations:** upload the rigged model to **Mixamo** → download "Typing", "Sitting Idle", "Stretching", "Waving" (without skin) → merge into one GLB in Blender as named actions → play with drei `useAnimations`.

**Room (still to build):** model in Blender, or use free/CC0 assets (Poly Pizza, Kenney, Sketchfab CC0/CC-BY with credit). Match the starter model's style: low-poly, flat colors. The desk sits at the origin, so build the room around it: back wall behind the monitor (around z = −0.9), window on the left wall, floor at y = 0.

### Asset pipeline (important for speed)
1. Build the room in Blender around the existing desk (import `mohammad_desk.glb` as reference). Keep it low-poly.
2. **Bake lighting** into a texture (Cycles bake → one or two 2K atlases). Baked lighting = gorgeous + almost free at runtime. Only the avatar and monitor use real-time lights.
3. Export GLB → compress with `gltf-transform` (Draco or Meshopt geometry, KTX2/WebP textures).
4. Load with `useGLTF` + `useGLTF.preload`.

**Budget:** total download ≤ **6 MB**, ≤ **150k triangles**, ≤ **50 draw calls**, steady **60 fps** on a mid-range laptop and **30+ fps** on a mid-range phone.

### Camera keyframes (fit `mohammad_desk.glb`; fine-tune with Leva)
```ts
// meters; screen center = [0, 1.10, -0.486], screen 0.56 × 0.315, facing +Z
export const CAM = {
  title:    { pos: [2.2, 1.7, 2.6],    target: [0, 0.9, -0.1],    fov: 38 }, // wide, behind-right of me
  shoulder: { pos: [0.45, 1.35, 0.75], target: [0, 1.1, -0.486],  fov: 38 }, // over my right shoulder
  screen:   { pos: [0, 1.10, 0.013],   target: [0, 1.10, -0.486], fov: 35 }, // screen fills a 16:9 viewport
};
// screen distance for any aspect: d = max(0.1575, 0.28 / aspect) / tan(fov / 2); cam z = -0.486 + d
```
Zoom path = title → shoulder → screen as one GSAP timeline, animating both position and target, with `fov` easing 38 → 35 for a cinematic "dolly zoom" feel. Trigger `LookAtCamera` around 30% into the zoom, so I glance at the visitor as the camera passes my shoulder. Recompute the `screen` keyframe on resize with the formula above so the screen exactly fills any window.

---

## 10. Sound Design

- **Ambient:** low lo-fi loop or room tone + faint rain (fades in on first interaction; browsers block autoplay anyway).
- **SFX:** mechanical keyboard clicks synced loosely to the typing animation, "whoosh" on zoom, CRT power-on hum, soft UI clicks, achievement chime.
- **Default muted until first interaction**, with a clearly visible toggle. Remember the choice in localStorage.
- Sources: freesound.org (check licenses), Pixabay audio, or generate my own.

---

## 11. Easter Eggs (the "special" part)

- **Recycle Bin** contains `old_portfolio.html`. Opening it shows a deliberately ugly 2005-style page. Funny and self-aware.
- **Konami code** (↑↑↓↓←→←→BA) → the room switches to daytime / or the avatar does a dance.
- **Terminal app**: type `help`, `whoami`, `ls projects`, `cat resume.txt`, `sudo hire mohammad` → "Permission granted. Opening email…"
- Click the mug 5 times → "☕ Achievement: Caffeine Addict."
- Clicking the avatar in the room → he waves.

---

## 12. Accessibility, SEO & Fallbacks (non-negotiable)

Recruiters are busy. The fancy part must never block the content.

- **"Skip to resume" button** visible on every state → plain, fast, beautifully designed 2D page at `/resume` with the same content (also the target for no-WebGL and `prefers-reduced-motion`).
- **WebGL detection:** if unsupported or the GPU is weak (drei `PerformanceMonitor` drops below threshold), auto-switch to the 2D version or a pre-rendered video of the zoom.
- **Mobile:** same flow, but lower DPR (`dpr={[1, 1.5]}`), no post-processing on low-end, tap to start, portrait-friendly OS layout.
- **Reduced motion:** replace the camera flight with a crossfade.
- **Keyboard-only navigation** works end to end; visible focus rings; ARIA labels on icons.
- **SEO:** real HTML text for all content (not baked into textures), `<title>`, meta description, Open Graph image (a nice render of the room), JSON-LD `Person` schema.
- **Resume PDF download** always one click away.

---

## 13. Content as Data (single source of truth)

All text lives in one typed file so the 3D OS, the 2D fallback and SEO all read from the same place.

```ts
// src/content/profile.ts
export const profile = {
  name: "Mohammad Alameh",
  title: "Full-Stack Software Engineer · Co-Founder @ IKS",
  location: "Lebanon",
  email: "mohammadalameh376@gmail.com",
  phone: "+961 71-232-194",
  links: {
    linkedin: "https://linkedin.com/in/mohammad-alameh",
    github: "https://github.com/Alameh777",
  },
  summary:
    "Full-stack software engineer and co-founder of Innovative Knowledge Solutions (IKS), building production web systems and applied AI tools with Laravel, React/TypeScript, and Python. Shipped a paid medical-records system end to end in 3 weeks.",
};

export type Chapter = {
  id: string; order: number; title: string; tagline: string;
  role: string; org: string; place: string; start: string; end: string | "Present";
  quests: { name?: string; text: string; tags: string[] }[];
  achievementIds: string[];
};

export type Item = {
  id: string; name: string; subtitle: string; year: number;
  rarity: "rare" | "epic" | "legendary";
  stack: string[]; description: string; howItWorks: string[];
  media?: { type: "image" | "video"; src: string }[];
  demoUrl?: string; repoUrl?: string;
};

// chapters: Chapter[] and items: Item[] filled from §5 and §6
// skills: Record<Branch, string[]> from §7, with "used in" computed from items[].stack
```

---

## 14. Folder Structure

```
portfolio/
├─ public/
│  ├─ models/mohammad_desk.glb # ✅ exists: me + desk setup + animations (docs/AVATAR.md)
│  ├─ models/room.glb          # TODO: walls/window/floor around the desk
│  ├─ audio/                   # ambient.mp3, sfx sprite
│  ├─ resume.pdf
│  └─ og-image.jpg
├─ src/
│  ├─ main.tsx / App.tsx
│  ├─ store/useGame.ts         # Zustand state machine (§2)
│  ├─ content/profile.ts       # §13
│  ├─ scene/
│  │  ├─ Experience.tsx        # <Canvas>, lights, postprocessing
│  │  ├─ MohammadDesk.tsx      # ✅ exists: loads the GLB, Typing loop, wave()/lookAtCamera(), Screen mount
│  │  ├─ Room.tsx              # room.glb (or placeholder walls until it exists)
│  │  ├─ Monitor.tsx           # <Html transform> OS mounted on the Screen node
│  │  ├─ CameraRig.tsx         # GSAP timelines for zoom in/out
│  │  └─ Effects.tsx
│  ├─ os/
│  │  ├─ Desktop.tsx  Taskbar.tsx  Window.tsx
│  │  └─ apps/  StoryMode/  Inventory/  SkillTree/  Achievements/
│  │            Profile/  Multiplayer/  Terminal/  RecycleBin/
│  ├─ ui/  BootScreen.tsx  TitleOverlay.tsx  AchievementToast.tsx  SoundToggle.tsx
│  ├─ fallback/ResumePage.tsx  # 2D version
│  └─ lib/  audio.ts  input.ts  achievements.ts  webgl.ts
├─ docs/AVATAR.md            # ✅ how to use the 3D model
├─ tools/build_avatar.py      # ✅ regenerates mohammad_desk.glb
├─ tools/preview.py           # ✅ renders PNG previews without a browser
├─ previews/                  # ✅ what the model looks like
└─ index.html
```

---

## 15. Build Milestones

Ship each milestone as a working deploy. Don't start the next one until the current one feels good.

| # | Milestone | Done when… |
|---|---|---|
| **M0** | Setup | Vite + R3F + drei + Zustand + GSAP running, deployed to Vercel |
| **M1** | Scene + camera | `mohammad_desk.glb` loaded via `MohammadDesk.tsx`, `Typing` playing, simple placeholder walls/floor, camera zoom-in/out works with the state machine, `LookAtCamera` fires mid-zoom, clicking me plays `Wave`. **Get the feel of the zoom right here** |
| **M2** | AlamehOS on the monitor | `<Html>` screen + DOM-overlay swap, desktop icons, windows open/close, hash routing, ESC handling |
| **M3** | Content | `profile.ts` complete; Story Mode map + chapters, Inventory, Skill Tree, Profile, Multiplayer all reading from data |
| **M4** | 2D fallback | `/resume` page, WebGL detection, skip button, reduced motion. *After M4 the site is already shippable* |
| **M5** | Real art | Build the room (walls, window with night sea view, shelf, cedar) with baked lighting; optionally upgrade the avatar (keep node/animation names); compress assets; post-processing (bloom on Screen + RGB materials) |
| **M6** | Juice | Boot screen, sound, achievements + toasts, CRT flicker, IKS barcode mini-game |
| **M7** | Easter eggs | Terminal, Konami code, Recycle Bin, mug |
| **M8** | Polish & QA | Lighthouse ≥ 90 on the 2D page, test on Chrome/Safari/Firefox + iPhone + Android, OG image, analytics (Plausible/Umami) |

---

## 16. Kickoff Prompt (paste into Claude Code / Cursor)

> I'm building a 3D story-mode portfolio. The full spec is in `PORTFOLIO_SPEC.md` in this repo. Read it completely first. Then do **Milestone M0 and M1 only**: scaffold Vite + React + TypeScript with @react-three/fiber, @react-three/drei, zustand and gsap; create the folder structure from §14; implement the state machine from §2 in `src/store/useGame.ts`; load the scene from `public/models/mohammad_desk.glb` using `src/scene/MohammadDesk.tsx` (read `docs/AVATAR.md` first; it lists node names, the Screen mesh, animations and camera keyframes that already fit the model); and implement `CameraRig.tsx` so "press any key / click / tap" flies the camera from the `title` keyframe through `shoulder` to `screen` (use the keyframes in `docs/AVATAR.md`), triggering the `LookAtCamera` animation halfway, and `ESC` reverses it. Make the `screen` keyframe auto-fit the monitor to the viewport on resize. Add Leva controls (dev only) for the camera keyframes. Stop after M1 and tell me how to run it.

Then continue one milestone per session: *"Now do M2 from the spec."*

---

## 17. Inspiration to Study

Search these to see what's possible and steal good ideas (not code):
- Bruno Simon's portfolio (drive a car around his portfolio)
- "Three.js Journey" course by Bruno Simon (best way to learn this stack)
- Awwwards / "3D portfolio" collections
- pmndrs (Poimandres) examples gallery for R3F: especially "monitor/laptop with HTML screen" demos

---

## 18. Open Questions for Me (decide before M5)

- [x] Avatar style: **stylized low-poly** (starter model done, upgrade optional)
- [ ] Room vibe: night bedroom, startup office, or a Lebanese balcony at night with the sea?
- [ ] OS skin: retro (Win98/CRT green) or modern futuristic (glass, neon)?
- [ ] Language: English only, or English + Arabic toggle (RTL support in the OS)?
- [ ] Domain name (e.g., `alameh.dev`)?
- [ ] What am I looking for right now? (Fills Chapter 4's call to action.)
- [ ] Project screenshots, demo links and repo links collected?
