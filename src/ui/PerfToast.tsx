import { useState } from "react";
import { useGame } from "../store/useGame";
import { RESUME_PATH } from "../lib/webgl";

/** Shown when the GPU still can't keep up after dropping resolution (drei PerformanceMonitor). */
export function PerfToast() {
  const show = useGame((s) => s.perfWarning);
  const [dismissed, setDismissed] = useState(false);
  if (!show || dismissed) return null;
  return (
    <div className="perf-toast" role="status">
      <span>Running slow? There's a fast version with the same content.</span>
      <a href={`${RESUME_PATH}?from=slow-gpu`}>Switch →</a>
      <button aria-label="Keep the 3D version" onClick={() => setDismissed(true)}>
        ✕
      </button>
    </div>
  );
}
