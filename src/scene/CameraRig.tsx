import * as THREE from "three";
import { useEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { useGame, isInsideOS } from "../store/useGame";
import { CAM, ZOOM, screenKeyframe, v3, type Keyframe } from "./cameraKeyframes";
import { sceneFx } from "./sceneFx";
import type { MohammadDeskHandle } from "./MohammadDesk";
import { prefersReducedMotion } from "../lib/webgl";

type Pose = { pos: THREE.Vector3; target: THREE.Vector3; fov: number };

const smoothstep = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Lets the dev panel jump the camera around. */
export const rigApi: {
  jump?: (k: "title" | "shoulder" | "screen") => void;
  replay?: () => void;
} = {};

/**
 * Owns the camera. Every frame it applies `pose`; GSAP timelines (zoom in/out)
 * animate `pose`, and when nothing is animating it holds the pose for the
 * current phase (idle drift on the title, auto-fit screen on the desktop).
 */
export function CameraRig({ desk }: { desk: RefObject<MohammadDeskHandle | null> }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const phase = useGame((s) => s.phase);
  const skipToken = useGame((s) => s.skipToken);

  const pose = useRef<Pose>({ pos: v3(CAM.title.pos), target: v3(CAM.title.target), fov: CAM.title.fov });
  const tl = useRef<gsap.core.Timeline | null>(null);
  const tmp = useRef({
    pos: new THREE.Vector3(),
    target: new THREE.Vector3(),
    drift: new THREE.Vector3(),
    pointer: new THREE.Vector2(),
  });

  // ── Flights ────────────────────────────────────────────────────────────
  useEffect(() => {
    const p = pose.current;

    // Reduced motion (spec §12): no flight. Fade to black, cut, fade back.
    if ((phase === "ZOOM_IN" || phase === "ZOOM_OUT") && prefersReducedMotion()) {
      const zoomIn = phase === "ZOOM_IN";
      tl.current = gsap
        .timeline()
        .call(() => useGame.setState({ fade: true }))
        .to({}, { duration: 0.3 })
        .call(() => {
          const kf: Keyframe = zoomIn ? screenKeyframe(camera.aspect) : CAM.title;
          p.pos.set(...kf.pos);
          p.target.set(...kf.target);
          p.fov = kf.fov;
          sceneFx.zoom = zoomIn ? 1 : 0;
          tl.current = null;
          const g = useGame.getState();
          if (zoomIn) g.finishZoomIn();
          else g.finishZoomOut();
          useGame.setState({ fade: false }); // CSS fades back in
        });
    } else if (phase === "ZOOM_IN") {
      const end = screenKeyframe(camera.aspect);
      const endPos = v3(end.pos);
      const approach = v3(CAM.approach.pos);
      approach.z = Math.max(approach.z, endPos.z + 0.1); // never fly back out on narrow screens
      const path = new THREE.CatmullRomCurve3(
        [p.pos.clone(), v3(CAM.shoulder.pos), approach, endPos],
        false,
        "centripetal"
      );
      const t0 = p.target.clone();
      const t1 = v3(CAM.shoulder.target);
      const t2 = v3(end.target);
      const fov0 = p.fov;
      const s = { k: 0 };

      tl.current = gsap
        .timeline({
          onComplete: () => {
            tl.current = null;
            sceneFx.zoom = 1;
            useGame.getState().finishZoomIn();
          },
        })
        .to(s, {
          k: 1,
          duration: ZOOM.inDuration,
          ease: "power3.inOut",
          onUpdate: () => {
            path.getPointAt(s.k, p.pos);
            p.target.lerpVectors(t0, t1, smoothstep(0, 0.55, s.k)).lerp(t2, smoothstep(0.55, 1, s.k));
            p.fov = THREE.MathUtils.lerp(fov0, end.fov, s.k);
            sceneFx.zoom = s.k;
          },
        })
        // I glance at the visitor as the camera passes my shoulder
        .call(() => desk.current?.lookAtCamera(), [], ZOOM.inDuration * ZOOM.lookAtAt);
    } else if (phase === "ZOOM_OUT") {
      const path = new THREE.CatmullRomCurve3(
        [p.pos.clone(), v3(CAM.approach.pos).setZ(Math.max(CAM.approach.pos[2], p.pos.z + 0.1)), v3(CAM.shoulder.pos), v3(CAM.title.pos)],
        false,
        "centripetal"
      );
      const t0 = p.target.clone();
      const t1 = v3(CAM.title.target);
      const fov0 = p.fov;
      const s = { k: 0 };

      tl.current = gsap
        .timeline({
          onComplete: () => {
            tl.current = null;
            sceneFx.zoom = 0;
            useGame.getState().finishZoomOut();
          },
        })
        .to(s, {
          k: 1,
          duration: ZOOM.outDuration,
          ease: "power3.inOut",
          onUpdate: () => {
            path.getPointAt(s.k, p.pos);
            p.target.lerpVectors(t0, t1, smoothstep(0.35, 1, s.k));
            p.fov = THREE.MathUtils.lerp(fov0, CAM.title.fov, s.k);
            sceneFx.zoom = 1 - s.k;
          },
        });
    }

    if (isInsideOS(phase)) sceneFx.zoom = 1; // e.g. "Continue" jumps straight in

    return () => {
      // StrictMode re-runs effects: kill without firing onComplete, the re-run rebuilds from the current pose
      tl.current?.kill();
      tl.current = null;
    };
  }, [phase, camera, desk]);

  // Any input during a flight fast-forwards it
  useEffect(() => {
    if (skipToken > 0 && tl.current) tl.current.timeScale(ZOOM.skipTimeScale);
  }, [skipToken]);

  // ── Dev panel hooks ────────────────────────────────────────────────────
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    rigApi.jump = (k) => {
      const kf: Keyframe = k === "screen" ? screenKeyframe(camera.aspect) : CAM[k];
      tl.current?.kill();
      tl.current = null;
      pose.current.pos.set(...kf.pos);
      pose.current.target.set(...kf.target);
      pose.current.fov = kf.fov;
    };
    rigApi.replay = () => {
      const g = useGame.getState();
      if (g.phase === "TITLE") g.start();
      else if (isInsideOS(g.phase)) g.logOff();
    };
  }, [camera]);

  // ── Per frame ──────────────────────────────────────────────────────────
  useFrame((state, dt) => {
    const p = pose.current;
    const { phase } = useGame.getState();

    if (!tl.current) {
      if (phase === "BOOT" || phase === "TITLE") {
        // slow idle drift + a touch of pointer parallax, damped so returning from a flight is seamless
        const t = state.clock.elapsedTime;
        const { pos, target, drift, pointer } = tmp.current;
        pointer.lerp(state.pointer, 1 - Math.exp(-dt * 3));
        drift.set(
          Math.sin(t * 0.13) * ZOOM.drift + pointer.x * ZOOM.parallax,
          Math.sin(t * 0.21) * ZOOM.drift * 0.5 + pointer.y * ZOOM.parallax * 0.5,
          Math.cos(t * 0.11) * ZOOM.drift
        );
        pos.set(...CAM.title.pos).add(drift);
        target.set(...CAM.title.target);
        if (prefersReducedMotion()) pos.set(...CAM.title.pos); // no drift, no parallax
        const k = 1 - Math.exp(-dt * 2);
        p.pos.lerp(pos, k);
        p.target.lerp(target, k);
        p.fov = THREE.MathUtils.lerp(p.fov, CAM.title.fov, k);
      } else if (isInsideOS(phase)) {
        // hold the screen exactly filling the viewport (recomputed on resize)
        const kf = screenKeyframe(camera.aspect);
        p.pos.set(...kf.pos);
        p.target.set(...kf.target);
        p.fov = kf.fov;
      }
    }

    camera.position.copy(p.pos);
    if (Math.abs(camera.fov - p.fov) > 1e-4) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(p.target);

    // Hide my head once the camera is in front of it (it's behind/beside the lens, never in view),
    // so the near plane never slices through it on any viewport.
    const head = desk.current?.node("Head");
    if (head) head.visible = !(phase !== "TITLE" && phase !== "BOOT" && p.pos.z < 0.28);
  });

  return null;
}
