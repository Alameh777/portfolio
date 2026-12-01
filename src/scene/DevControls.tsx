// Dev-only camera tuning panel (spec §3: Leva). Never imported in production builds.
import { Leva, button, folder, useControls } from "leva";
import { CAM, ZOOM, type Vec3 } from "./cameraKeyframes";
import { rigApi } from "./CameraRig";

const vec = (get: () => Vec3, setV: (v: Vec3) => void) => ({
  value: { x: get()[0], y: get()[1], z: get()[2] },
  step: 0.01,
  onChange: (v: { x: number; y: number; z: number }) => setV([v.x, v.y, v.z]),
});

export default function DevControls() {
  useControls("Camera", () => ({
    title: folder({
      "title.pos": vec(() => CAM.title.pos, (v) => (CAM.title.pos = v)),
      "title.target": vec(() => CAM.title.target, (v) => (CAM.title.target = v)),
      "title.fov": { value: CAM.title.fov, min: 15, max: 75, onChange: (v: number) => (CAM.title.fov = v) },
    }),
    shoulder: folder(
      {
        "shoulder.pos": vec(() => CAM.shoulder.pos, (v) => (CAM.shoulder.pos = v)),
        "shoulder.target": vec(() => CAM.shoulder.target, (v) => (CAM.shoulder.target = v)),
      },
      { collapsed: true }
    ),
    approach: folder(
      { "approach.pos": vec(() => CAM.approach.pos, (v) => (CAM.approach.pos = v)) },
      { collapsed: true }
    ),
    screen: folder(
      {
        "screen.fov": { value: CAM.screen.fov, min: 15, max: 75, onChange: (v: number) => (CAM.screen.fov = v) },
        maxDistance: {
          value: ZOOM.maxScreenDistance,
          min: 0.3,
          max: 2,
          onChange: (v: number) => (ZOOM.maxScreenDistance = v),
        },
      },
      { collapsed: true }
    ),
    timing: folder(
      {
        zoomIn: { value: ZOOM.inDuration, min: 0.5, max: 6, step: 0.1, onChange: (v: number) => (ZOOM.inDuration = v) },
        zoomOut: { value: ZOOM.outDuration, min: 0.5, max: 6, step: 0.1, onChange: (v: number) => (ZOOM.outDuration = v) },
        lookAtAt: { value: ZOOM.lookAtAt, min: 0, max: 1, step: 0.01, onChange: (v: number) => (ZOOM.lookAtAt = v) },
        drift: { value: ZOOM.drift, min: 0, max: 0.3, step: 0.01, onChange: (v: number) => (ZOOM.drift = v) },
        parallax: { value: ZOOM.parallax, min: 0, max: 0.3, step: 0.01, onChange: (v: number) => (ZOOM.parallax = v) },
      },
      { collapsed: true }
    ),
    "jump → title": button(() => rigApi.jump?.("title")),
    "jump → shoulder": button(() => rigApi.jump?.("shoulder")),
    "jump → screen": button(() => rigApi.jump?.("screen")),
    "play zoom in / out": button(() => rigApi.replay?.()),
    "copy keyframes": button(() => {
      const text = `export const CAM = ${JSON.stringify(CAM, null, 2)};\nexport const ZOOM = ${JSON.stringify(ZOOM, null, 2)};`;
      navigator.clipboard?.writeText(text);
      console.log(text);
    }),
  }));
  // sits below the corner buttons
  return <Leva collapsed titleBar={{ title: "camera (dev)", position: { x: 0, y: 46 } }} />;
}
