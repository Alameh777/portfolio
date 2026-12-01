import * as THREE from "three";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import { sceneFx } from "./sceneFx";

/** Soft puff sprite, drawn once. */
function usePuff() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.5, "rgba(255,255,255,0.35)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

const COUNT = 7;
const LIFE = 3.2; // seconds per puff

/** Steam rising from the mug (spec §9), wherever the model puts the mug. */
export function Steam() {
  const group = useRef<THREE.Group>(null!);
  const puff = usePuff();
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const seeds = useMemo(() => Array.from({ length: COUNT }, (_, i) => ({ phase: i / COUNT, wob: 0.6 + (i % 3) * 0.35 })), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const top = sceneFx.mugTop;
    group.current.visible = !!top;
    if (top) group.current.position.set(top[0], top[1] + 0.005, top[2]);
    seeds.forEach((s, i) => {
      const m = refs.current[i];
      if (!m) return;
      const k = ((t / LIFE + s.phase) % 1 + 1) % 1; // 0..1 over a puff's life
      m.position.set(Math.sin(t * s.wob + i) * 0.012 * (1 + k * 2), k * 0.2, Math.cos(t * s.wob * 0.8 + i) * 0.008);
      m.scale.setScalar(0.03 + k * 0.08);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.PI * k) * 0.3;
    });
  });

  return (
    <group ref={group} visible={false}>
      {seeds.map((_, i) => (
        <Billboard key={i}>
          <mesh ref={(m) => void (refs.current[i] = m)} raycast={() => null}>
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial map={puff} color="#dfe5ff" transparent depthWrite={false} opacity={0} />
          </mesh>
        </Billboard>
      ))}
    </group>
  );
}
