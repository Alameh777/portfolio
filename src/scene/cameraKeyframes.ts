import * as THREE from "three";

export type Vec3 = [number, number, number];
export type Keyframe = { pos: Vec3; target: Vec3; fov: number };

/** Monitor screen plane in world space (docs/AVATAR.md). Faces +Z. */
export const SCREEN = {
  center: [0, 1.1, -0.486] as Vec3,
  halfW: 0.28,
  halfH: 0.1575,
};

/**
 * Camera keyframes in meters (spec §9 / docs/AVATAR.md).
 * Mutable on purpose: the Leva panel (dev only) edits these live.
 *
 * `approach` is not in the spec. The straight title → shoulder → screen curve passes
 * 2–3 cm from his head, so this waypoint routes the camera around his right side
 * (≥ 13 cm clearance, checked against the model geometry).
 */
export const CAM: {
  title: Keyframe;
  shoulder: Keyframe;
  approach: { pos: Vec3 };
  screen: { fov: number };
} = {
  title: { pos: [2.2, 1.7, 2.6], target: [0, 0.9, -0.1], fov: 38 },
  shoulder: { pos: [0.45, 1.35, 0.75], target: [0, 1.1, -0.486], fov: 38 },
  approach: { pos: [0.3, 1.16, 0.12] },
  screen: { fov: 35 },
};

export const ZOOM = {
  inDuration: 2.2,
  outDuration: 1.8,
  /** Fraction of the zoom-in at which LookAtCamera fires. */
  lookAtAt: 0.3,
  /** Time scale applied when the visitor skips a flight. */
  skipTimeScale: 7,
  /** Idle drift on the title shot (meters). Set 0 to disable. */
  drift: 0.05,
  /** Pointer parallax on the title shot (meters). */
  parallax: 0.08,
  /**
   * Cap on the screen distance. On portrait viewports, fitting the screen width would put
   * the camera behind his head (z ≈ 1.3 m), so we cap it and let the screen crop at the sides.
   * The M2 DOM overlay takes over on arrival and has its own portrait layout.
   */
  maxScreenDistance: 0.75,
};

const DEG = Math.PI / 180;

/** Distance at which the whole screen fits the viewport: d = max(halfH, halfW / aspect) / tan(fov / 2). */
export function fitDistance(aspect: number, fov = CAM.screen.fov) {
  return Math.max(SCREEN.halfH, SCREEN.halfW / aspect) / Math.tan((fov * DEG) / 2);
}

/** fitDistance, capped so the camera never ends up behind his head on narrow viewports. */
export function screenDistance(aspect: number, fov = CAM.screen.fov) {
  return Math.min(fitDistance(aspect, fov), ZOOM.maxScreenDistance);
}

/** True when the whole monitor fits the viewport at the screen keyframe (otherwise: mobile OS layout). */
export function monitorFits(width: number, height: number) {
  return fitDistance(width / height) <= ZOOM.maxScreenDistance + 1e-6;
}

/**
 * Where the monitor's screen lands in the viewport (CSS px) when the camera sits at the
 * screen keyframe. The DOM overlay is placed exactly here, so the swap is pixel-identical.
 */
export function screenRectPx(width: number, height: number) {
  const d = screenDistance(width / height);
  const pxPerMeter = height / 2 / (d * Math.tan((CAM.screen.fov * DEG) / 2));
  const w = SCREEN.halfW * 2 * pxPerMeter;
  const h = SCREEN.halfH * 2 * pxPerMeter;
  return { left: (width - w) / 2, top: (height - h) / 2, width: w, height: h };
}

/** The `screen` keyframe, recomputed for the current viewport aspect. */
export function screenKeyframe(aspect: number): Keyframe {
  const [x, y, z] = SCREEN.center;
  return { pos: [x, y, z + screenDistance(aspect)], target: [x, y, z], fov: CAM.screen.fov };
}

export const v3 = (a: Vec3) => new THREE.Vector3(a[0], a[1], a[2]);
