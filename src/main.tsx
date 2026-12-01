import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/press-start-2p/latin-400.css"; // latin only: the other subsets ship base64 fallbacks we never use
import "./index.css";
import { RESUME_PATH, webglSupport } from "./lib/webgl";

// Spec §12: the fancy part must never block the content. Check before downloading three.js:
// no WebGL, or only a software renderer → the fast 2D page. `?force3d` overrides.
const force3d = new URLSearchParams(location.search).has("force3d");
// "/resume" without the slash can fall through to this app (dev server, SPA-fallback hosts)
const wantsResume = /\/resume$/.test(location.pathname); // no trailing slash only, so this can never loop
const support = force3d || wantsResume ? "ok" : webglSupport();

if (wantsResume) {
  location.replace(RESUME_PATH + location.search);
} else if (support !== "ok") {
  location.replace(`${RESUME_PATH}?from=${support === "none" ? "no-webgl" : "slow-gpu"}`);
} else {
  if (import.meta.env.DEV) {
    // handy in the browser console: __game.getState(), __gsap.globalTimeline.timeScale(0.2),
    // __cam.title.pos = [x, y, z] (the title camera eases there)
    Promise.all([import("./store/useGame"), import("gsap"), import("./scene/cameraKeyframes")]).then(([g, gsap, k]) => {
      Object.assign(window, { __game: g.useGame, __gsap: gsap.default, __cam: k.CAM });
    });
  }

  import("./App").then(({ default: App }) => {
    createRoot(document.getElementById("root")!).render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  });
}
