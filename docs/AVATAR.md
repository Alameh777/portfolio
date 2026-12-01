# 3D Asset: `mohammad_desk.glb`

> For Claude Code / any dev working on the portfolio. Read this together with `PORTFOLIO_SPEC.md`.
> Previews of the model are in `previews/`.

## What it is
A stylized low-poly scene of **Mohammad sitting at his desk typing on a PC**, made procedurally from simple shapes (no skeleton). Look is based on his photo: swept-back dark hair, full short beard, black short-sleeve knit polo with white buttons, beige chinos, a yellow desk.

- File: `public/models/mohammad_desk.glb` (glTF 2.0 binary, ~430 KB, ~11k triangles, no textures)
- Units: **meters**. Up: **+Y**. Character faces **−Z** (toward the monitor).
- Materials: flat PBR colors (`baseColorFactor`). Emissive materials use `KHR_materials_emissive_strength` (three.js supports it).
- Regenerate/tweak with `python3 tools/build_avatar.py` (numpy only). Re-render previews with `python3 tools/preview.py` (numpy + Pillow).

**This is a placeholder-quality hero asset.** It's good for building and tuning the whole experience (milestones M1–M4). For M5, replace it with a pro model by keeping the **same node names** (or a skinned rig) so the code doesn't change.

## Node hierarchy (names are stable; use them in code)
```
PortfolioSetup
├─ Rug
├─ Desk
│  ├─ Monitor
│  │  └─ Screen          ← plane facing +Z, 0.56 × 0.315 m, has UVs. Mount the HTML OS here.
│  ├─ Keyboard           (RGB underglow material: RGB_Purple)
│  ├─ Mouse
│  ├─ Mug                (spawn steam particles at its top: local y ≈ 0.1)
│  ├─ PC_Tower           (front fans + strip: RGB_Purple / RGB_Cyan)
│  ├─ DeskLamp
│  │  └─ LampBulb        ← put the warm pointLight here
│  ├─ Books
│  └─ Plant
├─ Chair
└─ Avatar                (pelvis at world [0, 0.52, 0.38])
   ├─ Hips
   │  ├─ Thigh_R → Knee_R → Foot_R
   │  └─ Thigh_L → Knee_L → Foot_L
   └─ Spine
      ├─ Neck → Head     ← Head includes hair, beard, eyes, brows, mouth
      ├─ Shoulder_R → Elbow_R → Wrist_R
      └─ Shoulder_L → Elbow_L → Wrist_L
```
Every joint node sits at its pivot, so `node.rotation` bends that joint naturally. Limbs hang along local −Y in rest space. `_R` = character's right = world **+X**.

## Key world positions
| Thing | World position | Notes |
|---|---|---|
| Screen center | `[0, 1.10, -0.486]` | normal +Z, size 0.56 × 0.315 (≈16:9) |
| Face center | `[0, 1.17, 0.22]` | head pivot `[0, 1.053, 0.296]` |
| Lamp bulb | `[-0.49, 1.17, -0.48]` | warm light source |
| Keyboard | `[0, 0.74, -0.2]` | desk top height = 0.74 |
| Mug | `[0.3, 0.74, -0.38]` | right of the monitor, visible from the title shot; clickable (easter egg) |
| PC tower | `[0.58, 0.74, -0.4]` | |

## Animations (`useAnimations` names)
| Name | Length | Loop? | What happens |
|---|---|---|---|
| `Typing` | 2.4 s | **Loop** (seamless) | Alternating wrist taps, tiny elbow shifts, small head nods, breathing |
| `LookAtCamera` | 3.0 s | Once | Turns over his right shoulder toward the title camera, holds ~2s, turns back. Use it mid zoom-in (spec §2) |
| `Wave` | 2.8 s | Once | Turns to camera and waves with the right hand. Use on avatar click / Konami code |

All three start and end on the same typing pose, so crossfades are clean. Recommended: keep `Typing` playing; on events, `fadeOut(Typing,0.2)` → play once → `fadeIn(Typing,0.3)` on the mixer's `finished` event.

## Camera keyframes that match this model
```ts
// Matches spec §9. Tune with Leva, but these already frame correctly.
export const CAM = {
  title:    { pos: [2.2, 1.7, 2.6],   target: [0, 0.9, -0.1], fov: 38 },  // over-the-shoulder wide
  shoulder: { pos: [0.45, 1.35, 0.75], target: [0, 1.1, -0.486], fov: 38 },
  screen:   { pos: [0, 1.10, 0.013],  target: [0, 1.10, -0.486], fov: 35 }, // fills a 16:9 viewport
};
// screen distance for any viewport: d = max(0.1575, 0.28 / aspect) / tan(fov/2)
```

## Drop-in R3F component
See `src/scene/MohammadDesk.tsx`. It loads the GLB, plays `Typing`, exposes `wave()` / `lookAtCamera()`, enables shadows, puts a light at `LampBulb` and gives you the `Screen` node for the `<Html>` OS.

## Tweaking the look
Everything is in `tools/build_avatar.py`:
- `MATERIALS`: all colors (skin, hair, shirt, desk yellow, RGB...).
- `build_head()`: face features, hair shell (`hair_shell`), beard pieces.
- `DIMENSIONS / LAYOUT`: desk height, monitor position, screen size, spine lean.
- `build_animations()`: keyframes.
After editing: `python3 tools/build_avatar.py && python3 tools/preview.py` and look at `previews/`.

## Compression (M5)
`npm run models:optimize` (tools/optimize-models.mjs) meshopt-compresses the GLB in place. Each mesh moves onto a `<NodeName>_geo` child, so every named node keeps its transform. Re-run it after `python tools/build_avatar.py`.

## Upgrading to a realistic model later (M5)
1. Make a rigged avatar from the photo (photo-to-avatar service, VRoid, or commission an artist), then get "Typing", "Sitting Idle" and "Waving" from Mixamo.
2. Keep this desk scene and swap only the `Avatar` subtree, or keep the node names for the props.
3. Keep the action names `Typing`, `LookAtCamera`, `Wave` so the component's API doesn't change.
