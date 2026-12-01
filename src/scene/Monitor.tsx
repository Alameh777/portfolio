import * as THREE from "three";
import { useMemo, useRef } from "react";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useGame, isInsideOS } from "../store/useGame";
import { AlamehOS } from "../os/AlamehOS";
import { OS_H, OS_W } from "../os/apps";
import { SCREEN } from "./cameraKeyframes";
import { sceneFx } from "./sceneFx";

/** drei Html (transform mode): 1 CSS px = distanceFactor / 400 m. Make 1280 px span the 0.56 m screen. */
const DISTANCE_FACTOR = ((SCREEN.halfW * 2) / OS_W) * 400;

const GLOW_MARGIN = 0.07; // meters of light spill around the screen

/**
 * Bloom can't see the DOM screen (it's a hole in the canvas), so the screen's light spill is a
 * soft additive frame around it: transparent over the screen itself, glowing just outside.
 */
function ScreenGlow() {
  const mat = useRef<THREE.MeshBasicMaterial>(null!);
  const tex = useMemo(() => {
    const ppm = 900; // canvas px per meter
    const w = SCREEN.halfW * 2;
    const h = SCREEN.halfH * 2;
    const c = document.createElement("canvas");
    c.width = Math.round((w + GLOW_MARGIN * 2) * ppm);
    c.height = Math.round((h + GLOW_MARGIN * 2) * ppm);
    const g = c.getContext("2d")!;
    const x = GLOW_MARGIN * ppm;
    const rw = w * ppm;
    const rh = h * ppm;
    g.shadowColor = "rgba(120,150,255,0.9)";
    g.shadowBlur = GLOW_MARGIN * ppm * 0.8;
    g.fillStyle = "rgba(120,150,255,0.9)";
    g.fillRect(x, x, rw, rh);
    g.clearRect(x, x, rw, rh); // nothing over the screen itself
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  useFrame(() => {
    mat.current.opacity = 0.32 + 0.25 * sceneFx.zoom;
  });

  return (
    <mesh position={[0, 0, 0.004]} raycast={() => null}>
      <planeGeometry args={[SCREEN.halfW * 2 + GLOW_MARGIN * 2, SCREEN.halfH * 2 + GLOW_MARGIN * 2]} />
      <meshBasicMaterial
        ref={mat}
        map={tex}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
        fog={false}
      />
    </mesh>
  );
}

/**
 * AlamehOS on the 3D monitor (spec §4). Real DOM in a CSS 3D transform, occluded with
 * "blending" so my head can pass in front of it. It's inert: in the room a click anywhere
 * starts the zoom. Once the camera arrives, the interactive overlay (OSOverlay) takes over and
 * this copy unmounts; on Log off it mounts again before the camera moves.
 */
export function Monitor() {
  const inside = useGame((s) => isInsideOS(s.phase));
  return (
    <>
      <Html
        transform
        occlude="blending"
        distanceFactor={DISTANCE_FACTOR}
        pointerEvents="none"
        style={{ width: OS_W, height: OS_H, background: "#05060d" }}
      >
        {!inside && <AlamehOS layout="monitor" interactive={false} />}
      </Html>
      <ScreenGlow />
    </>
  );
}
