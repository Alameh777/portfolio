import * as THREE from "three";
import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { sceneFx } from "./sceneFx";
import { isParty } from "../lib/konami";

/**
 * The room around the desk: public/models/room.glb, built and light-baked by tools/build_room.py.
 * Its lighting is baked into vertex colors on an unlit material, so it costs nothing at runtime.
 * Here we only add the night view outside the window, the moonlight that lights me and the desk
 * (real-time), and dim the baked room as the camera dives into the monitor.
 */
const ROOM_URL = `${import.meta.env.BASE_URL}models/room.glb`;

// must match tools/build_room.py
const LEFT_X = -1.6;
const WIN = { z0: -0.35, z1: 0.75, y0: 1.05, y1: 1.95 };

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/** Night view out of the window: sky, moon, distant coastal lights, sea with a moon reflection. */
function useNightTexture() {
  return useMemo(() => {
    const w = 1024;
    const h = 512;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    const r = rng(7);
    const horizon = h * 0.6;

    const sky = g.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#060a1f");
    sky.addColorStop(1, "#1b2752");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, horizon);

    for (let i = 0; i < 140; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`;
      g.fillRect(r() * w, r() * horizon * 0.85, r() < 0.9 ? 1 : 2, r() < 0.9 ? 1 : 2);
    }

    const mx = w * 0.62;
    const my = h * 0.22;
    const halo = g.createRadialGradient(mx, my, 0, mx, my, 90);
    halo.addColorStop(0, "rgba(220,230,255,0.35)");
    halo.addColorStop(1, "rgba(220,230,255,0)");
    g.fillStyle = halo;
    g.fillRect(mx - 90, my - 90, 180, 180);
    g.fillStyle = "#eef2ff";
    g.beginPath();
    g.arc(mx, my, 22, 0, Math.PI * 2);
    g.fill();

    // distant hills / city silhouette
    g.fillStyle = "#0b1026";
    g.beginPath();
    g.moveTo(0, horizon);
    for (let x = 0; x <= w; x += 16) g.lineTo(x, horizon - 6 - Math.sin(x * 0.011) * 10 - r() * 8);
    g.lineTo(w, horizon);
    g.fill();

    // coastal lights
    for (let i = 0; i < 160; i++) {
      const x = r() * w;
      const y = horizon - 4 - r() * 18;
      g.fillStyle = r() < 0.7 ? `rgba(255,196,110,${0.5 + r() * 0.5})` : `rgba(190,215,255,${0.4 + r() * 0.5})`;
      g.fillRect(x, y, 2, 2);
    }

    const sea = g.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, "#0d1530");
    sea.addColorStop(1, "#04060f");
    g.fillStyle = sea;
    g.fillRect(0, horizon, w, h - horizon);

    // moon reflection: broken horizontal streaks
    for (let i = 0; i < 70; i++) {
      const t = r();
      const y = horizon + 4 + t * (h - horizon) * 0.9;
      const len = 10 + r() * 40 * (1 - t * 0.5);
      g.fillStyle = `rgba(220,230,255,${0.08 + (1 - t) * 0.3 * r()})`;
      g.fillRect(mx - len / 2 + (r() - 0.5) * 30 * (1 + t * 2), y, len, 2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);
}

export function Room() {
  const night = useNightTexture();
  const { scene } = useGLTF(ROOM_URL);
  const winZ = (WIN.z0 + WIN.z1) / 2;

  // baked (unlit) materials and their original colors, for dimming
  const baked = useMemo(() => {
    const list: { mat: THREE.MeshBasicMaterial; base: THREE.Color }[] = [];
    const seen = new Set<THREE.Material>();
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (!m || seen.has(m)) return;
      seen.add(m);
      if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
        const mb = m as THREE.MeshBasicMaterial;
        list.push({ mat: mb, base: mb.color.clone() });
      }
    });
    return list;
  }, [scene]);

  // the fairy-light bulbs (emissive, not baked), for Konami party mode
  const bulbs = useMemo(() => {
    let found: { mat: THREE.MeshStandardMaterial; base: THREE.Color } | undefined;
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.name === "StringBulb") found = { mat: m, base: m.emissive.clone() };
    });
    return found;
  }, [scene]);

  useEffect(() => {
    // the baked room neither casts nor needs real-time shadows
    scene.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
    });
  }, [scene]);

  useFrame(() => {
    const k = 1 - 0.6 * sceneFx.zoom;
    for (const b of baked) b.mat.color.copy(b.base).multiplyScalar(k);
    if (bulbs) {
      if (isParty()) bulbs.mat.emissive.setHSL((performance.now() / 700) % 1, 1, 0.6);
      else bulbs.mat.emissive.copy(bulbs.base);
    }
  });

  return (
    <group>
      <primitive object={scene} />

      {/* the view outside */}
      <mesh position={[LEFT_X - 1.2, 1.45, winZ]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[4.4, 2.2]} />
        <meshBasicMaterial map={night} toneMapped={false} fog={false} />
      </mesh>

      {/* moonlight through the window, for the real-time-lit desk and me */}
      <directionalLight position={[-4, 2.6, 0.6]} color="#8ea6ff" intensity={0.5} />
    </group>
  );
}

useGLTF.preload(ROOM_URL);
