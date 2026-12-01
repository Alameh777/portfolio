/**
 * Can this device run the 3D version? (spec §12)
 * - "none": no WebGL at all
 * - "slow": WebGL only through a software renderer (e.g. SwiftShader in a VM): it runs at a few fps
 * - "ok"
 */
export type WebGLSupport = "ok" | "slow" | "none";

/** Renderer names of CPU rasterizers. Chrome doesn't always flag these as a "major performance caveat". */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

function release(gl: WebGLRenderingContext) {
  gl.getExtension("WEBGL_lose_context")?.loseContext();
}

export function webglSupport(): WebGLSupport {
  try {
    const fast = (document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ??
      document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true })) as WebGLRenderingContext | null;
    if (fast) {
      const info = fast.getExtension("WEBGL_debug_renderer_info");
      const renderer = String(info ? fast.getParameter(info.UNMASKED_RENDERER_WEBGL) : fast.getParameter(fast.RENDERER));
      release(fast);
      return SOFTWARE.test(renderer) ? "slow" : "ok";
    }
    const any = (document.createElement("canvas").getContext("webgl2") ??
      document.createElement("canvas").getContext("webgl")) as WebGLRenderingContext | null;
    if (any) release(any);
    return any ? "slow" : "none";
  } catch {
    return "none";
  }
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The plain, fast 2D page. */
export const RESUME_PATH = `${import.meta.env.BASE_URL}resume/`;
