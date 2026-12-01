import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useGame, isInsideOS } from "../store/useGame";
import { monitorFits, screenRectPx } from "../scene/cameraKeyframes";
import { AlamehOS } from "./AlamehOS";
import { OS_H, OS_W } from "./apps";

function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return vp;
}

/** Narrow or portrait viewports get the mobile layout instead of the scaled 16:9 screen. */
export function useOSLayout() {
  const { w, h } = useViewport();
  return { w, h, mobile: w < 760 || !monitorFits(w, h) };
}

/** CRT power-on flicker (spec §4 / M6), once per visit, the first time the screen comes up. */
let crtPlayed = false;
function useCrtFlicker(on: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!on || crtPlayed || !el) return;
    el.classList.add("crt-on");
    const t = setTimeout(() => {
      el.classList.remove("crt-on");
      crtPlayed = true;
    }, 900);
    return () => {
      clearTimeout(t);
      el.classList.remove("crt-on");
    };
  }, [on]);
  return ref;
}

/**
 * The interactive AlamehOS, shown once the camera is inside the monitor.
 * Monitor layout: a 1280×720 screen scaled onto exactly the rect where the 3D screen renders,
 * so swapping from the in-scene copy is pixel-identical and the text becomes sharp.
 * Mobile layout: full viewport, crossfades over the 3D screen.
 */
export function OSOverlay() {
  const inside = useGame((s) => isInsideOS(s.phase));
  const { w, h, mobile } = useOSLayout();
  const crt = useCrtFlicker(inside);

  if (!mobile) {
    if (!inside) return null;
    const r = screenRectPx(w, h);
    const s = r.width / OS_W;
    return (
      <div ref={crt} className="os-overlay" style={{ left: r.left, top: r.top, width: r.width, height: r.height }}>
        <div className="os-overlay__screen" style={{ width: OS_W, height: OS_H, transform: `scale(${s})` }}>
          {/* drag deltas arrive in screen px; the OS lives in unscaled px */}
          <MotionConfig transformPagePoint={(p) => ({ x: p.x / s, y: p.y / s })}>
            <AlamehOS layout="monitor" interactive />
          </MotionConfig>
        </div>
      </div>
    );
  }

  return (
    <AnimatePresence>
      {inside && (
        <motion.div
          ref={crt}
          key="os-mobile"
          className="os-overlay os-overlay--mobile"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <AlamehOS layout="mobile" interactive />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
