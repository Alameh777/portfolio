import * as THREE from "three";
import { Suspense, lazy, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { useGame } from "../store/useGame";
import { MohammadDesk, type MohammadDeskHandle } from "./MohammadDesk";
import { Room } from "./Room";
import { Monitor } from "./Monitor";
import { Steam } from "./Steam";
import { CameraRig } from "./CameraRig";
import { CAM } from "./cameraKeyframes";
import { sceneFx } from "./sceneFx";
import { handleSceneClick } from "../lib/input";

const BG = "#0b0e1a";

// post-processing is its own chunk: phones never download it, desktops get it alongside the models
const Effects = lazy(() => import("./Effects").then((m) => ({ default: m.Effects })));

const HEMI = 2.2;
const FILL = 0.9;

/** Dark-blue ambient + a cool fill from the camera side; both fade as we dive into the monitor. */
function Ambient() {
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const fill = useRef<THREE.DirectionalLight>(null!);
  useFrame(() => {
    const k = 1 - 0.65 * sceneFx.zoom;
    hemi.current.intensity = HEMI * k;
    fill.current.intensity = FILL * k;
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={["#5f6c9c", "#0c0c14", HEMI]} />
      <directionalLight ref={fill} position={[3, 2.6, 3.5]} color="#a4b0e8" intensity={FILL} />
    </>
  );
}

/** Dev only: window.__r3f (scene, camera) for the console and automated checks. */
function DevExpose() {
  const state = useThree();
  if (import.meta.env.DEV) Object.assign(window, { __r3f: state });
  return null;
}

function Scene() {
  const desk = useRef<MohammadDeskHandle>(null);
  return (
    <>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 4.5, 10]} />
      <Ambient />
      <MohammadDesk ref={desk} screenContent={<Monitor />} />
      <Room />
      <Steam />
      {import.meta.env.DEV && <DevExpose />}
      <CameraRig desk={desk} />
    </>
  );
}

// Spec §12: lower resolution on phones; the monitor below lowers it further if frames drop.
const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
const MAX_DPR = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.75);

export function Experience() {
  const [dpr, setDpr] = useState(MAX_DPR);
  // post-processing only where the GPU has room for it
  const [fx, setFx] = useState(!coarse);
  return (
    <div className="scene" onClick={(e) => handleSceneClick(e.nativeEvent)}>
      <Canvas
        shadows="percentage"
        dpr={dpr}
        camera={{ position: CAM.title.pos, fov: CAM.title.fov, near: 0.03, far: 40 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <PerformanceMonitor
          // only sustained drops count: ~2.5 s windows below 28 fps (60 Hz), and nothing during the
          // first seconds, when shaders compile and models upload
          bounds={(hz) => (hz > 100 ? [45, 90] : [28, 50])}
          flipflops={4}
          onIncline={() => setDpr(MAX_DPR)}
          onDecline={() => {
            if (performance.now() < 6000) return;
            setDpr(1);
            setFx(false);
          }}
          // still struggling at DPR 1 without effects: offer the fast 2D page (never forced mid-visit)
          onFallback={() => {
            setDpr(1);
            setFx(false);
            useGame.setState({ perfWarning: true });
          }}
        />
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
        {fx && (
          <Suspense fallback={null}>
            <Effects />
          </Suspense>
        )}
      </Canvas>
    </div>
  );
}
