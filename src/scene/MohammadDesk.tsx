// R3F component for public/models/mohammad_desk.glb (see docs/AVATAR.md)
// Adapted from portfolio-assets/src/scene/MohammadDesk.tsx for R3F v9 / React 19.
import * as THREE from "three";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { useGLTF, useAnimations } from "@react-three/drei";
import { useFrame, type ThreeElements, type ThreeEvent } from "@react-three/fiber";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { useGame } from "../store/useGame";
import { consumedEvents } from "../lib/input";
import { unlock } from "../lib/achievements";
import { ui } from "../lib/audio";
import { isParty } from "../lib/konami";
import { sceneFx } from "./sceneFx";

RectAreaLightUniformsLib.init();

const MODEL_URL = `${import.meta.env.BASE_URL}models/mohammad_desk.glb`;

type OneShot = "Wave" | "LookAtCamera";

export type MohammadDeskHandle = {
  wave: () => void;
  lookAtCamera: () => void;
  /** The Screen plane (0.56 x 0.315 m, faces +Z). Mount the HTML OS on it. */
  screen: THREE.Object3D | null;
  /** Any named node from the GLB (Head, Avatar, Mug, ...). */
  node: (name: string) => THREE.Object3D | undefined;
};

type Props = ThreeElements["group"] & {
  /** Rendered on top of the monitor screen, e.g. <Html transform ...><AlamehOS/></Html> */
  screenContent?: React.ReactNode;
};

const LAMP_INTENSITY = 2.4;
const SCREEN_GLOW = 5;

export const MohammadDesk = forwardRef<MohammadDeskHandle, Props>(function MohammadDesk(
  { screenContent, ...props },
  ref
) {
  const group = useRef<THREE.Group>(null!);
  const lamp = useRef<THREE.PointLight>(null!);
  const glow = useRef<THREE.RectAreaLight>(null!);
  const { scene, animations } = useGLTF(MODEL_URL);
  const { actions, mixer } = useAnimations(animations, group);

  const nodes = useMemo(() => {
    const map: Record<string, THREE.Object3D> = {};
    scene.traverse((o) => {
      map[o.name] = o;
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return map;
  }, [scene]);

  const screenMat = useMemo(() => {
    // the mesh may sit on the node itself (raw GLB) or on a child (compressed: tools/optimize-models.mjs)
    const mesh = nodes.Screen?.getObjectByProperty("isMesh", true) as THREE.Mesh | undefined;
    const m = mesh?.material as THREE.MeshStandardMaterial | undefined;
    return m && { mat: m, base: m.emissiveIntensity };
  }, [nodes]);

  // RGB materials, for Konami party mode
  const rgb = useMemo(() => {
    const out: { mat: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
    const seen = new Set<THREE.Material>();
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && !seen.has(m) && m.name.startsWith("RGB_")) {
        seen.add(m);
        out.push({ mat: m, base: m.emissive.clone() });
      }
    });
    return out;
  }, [scene]);

  // Typing loops forever
  useEffect(() => {
    actions.Typing?.reset().setLoop(THREE.LoopRepeat, Infinity).play();
  }, [actions]);

  // Where the steam rises from
  useEffect(() => {
    const mug = nodes.Mug;
    if (!mug) return;
    mug.updateWorldMatrix(true, false);
    const p = mug.getWorldPosition(new THREE.Vector3());
    sceneFx.mugTop = [p.x, p.y + 0.1, p.z];
  }, [nodes]);

  // Tell the boot screen we're in
  useEffect(() => {
    useGame.getState().setSceneReady();
  }, []);

  const playOnce = (name: OneShot) => {
    const a = actions[name];
    const typing = actions.Typing;
    if (!a) return;
    // one one-shot at a time
    if (actions.Wave?.isRunning() || actions.LookAtCamera?.isRunning()) return;
    a.reset().setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true; // hold the last frame (= typing pose) until the crossfade back
    a.play();
    if (typing) a.crossFadeFrom(typing, 0.2, false);
    const done = (e: { action: THREE.AnimationAction }) => {
      if (e.action !== a) return;
      mixer.removeEventListener("finished", done);
      if (typing) {
        typing.reset().play();
        typing.crossFadeFrom(a, 0.3, false);
      }
    };
    mixer.addEventListener("finished", done);
  };

  useImperativeHandle(ref, () => ({
    wave: () => playOnce("Wave"),
    lookAtCamera: () => playOnce("LookAtCamera"),
    screen: nodes.Screen ?? null,
    node: (name) => nodes[name],
  }));

  const within = (o: THREE.Object3D | null, name: string) => {
    while (o) {
      if (o.name === name) return true;
      o = o.parent;
    }
    return false;
  };
  const isAvatar = (o: THREE.Object3D | null) => within(o, "Avatar");
  const mugClicks = useRef(0);

  // Konami party: I wave
  useEffect(
    () =>
      useGame.subscribe((s, prev) => {
        if (s.partyUntil > prev.partyUntil) playOnce("Wave");
      }),
    [actions]
  );

  // Clicking me in the room makes me wave (only on the title screen)
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (useGame.getState().phase !== "TITLE") return;
    // spec §11: click the mug five times
    if (within(e.object, "Mug")) {
      e.stopPropagation();
      consumedEvents.add(e.nativeEvent);
      ui.select();
      if (++mugClicks.current === 5) unlock("caffeine-addict");
      return;
    }
    if (!isAvatar(e.object)) return;
    e.stopPropagation();
    consumedEvents.add(e.nativeEvent);
    playOnce("Wave");
  };
  const onPointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (useGame.getState().phase === "TITLE" && (isAvatar(e.object) || within(e.object, "Mug"))) document.body.style.cursor = "pointer";
  };
  const onPointerOut = () => {
    document.body.style.cursor = "";
  };

  // Room dims and monitor brightens as the camera dives in
  useFrame(() => {
    const z = sceneFx.zoom;
    if (lamp.current) lamp.current.intensity = LAMP_INTENSITY * (1 - 0.55 * z);
    if (glow.current) glow.current.intensity = SCREEN_GLOW * (1 + 0.5 * z);
    if (screenMat) screenMat.mat.emissiveIntensity = screenMat.base * (1 + 0.6 * z);
    const party = isParty();
    rgb.forEach((r, i) => {
      if (party) r.mat.emissive.setHSL((performance.now() / 1600 + i * 0.33) % 1, 1, 0.55);
      else r.mat.emissive.copy(r.base);
    });
  });

  const bulb = nodes.LampBulb;
  const screen = nodes.Screen;
  const bulbPos = useMemo(() => bulb?.getWorldPosition(new THREE.Vector3()).toArray(), [bulb]);
  const screenPos = useMemo(() => screen?.getWorldPosition(new THREE.Vector3()).toArray(), [screen]);

  return (
    <group
      ref={group}
      {...props}
      onClick={onClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
      dispose={null}
    >
      <primitive object={scene} />
      {/* warm desk-lamp light (world position of LampBulb ≈ [-0.49, 1.17, -0.48]) */}
      {bulbPos && (
        <pointLight
          ref={lamp}
          position={bulbPos}
          color="#ffc978"
          intensity={LAMP_INTENSITY}
          distance={4}
          decay={2}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.002}
          shadow-camera-near={0.02}
        />
      )}
      {/* cool monitor glow on my face. RectAreaLight shines along its local −Z, so turn it to face +Z. */}
      {screen && (
        <rectAreaLight
          ref={glow}
          position={[0, 1.1, -0.47]}
          rotation={[0, Math.PI, 0]}
          width={0.56}
          height={0.315}
          intensity={SCREEN_GLOW}
          color="#5b7cff"
        />
      )}
      {/* HTML OS on the monitor (M2). Screen local space: centered, faces +Z */}
      {screenPos && screenContent && (
        <group position={screenPos}>
          <group position={[0, 0, 0.001]}>{screenContent}</group>
        </group>
      )}
    </group>
  );
});

useGLTF.preload(MODEL_URL);
