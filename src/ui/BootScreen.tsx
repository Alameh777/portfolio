import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";
import { useGame } from "../store/useGame";

const LINES = [
  "ALAMEH BIOS v2.6  (C) 2026 Innovative Knowledge Solutions",
  "CPU: Coffee-Powered Core i∞ @ 3.0 cups/hr",
  "Memory test: 16384 MB OK",
  "Detecting drives... SAIDA-01, TYRE-02",
  "Mounting /home/mohammad",
];

/** Fake BIOS boot tied to the real asset loading (spec §2: BOOT). Full version in M6. */
export function BootScreen() {
  const phase = useGame((s) => s.phase);
  const sceneReady = useGame((s) => s.sceneReady);
  const returning = useGame((s) => s.returning);
  const { progress } = useProgress();
  const [shown, setShown] = useState(0);
  const [minElapsed, setMinElapsed] = useState(false);

  const minMs = returning ? 500 : 1200;
  const lineMs = returning ? 60 : 180;

  useEffect(() => {
    const t = setTimeout(() => setMinElapsed(true), minMs);
    const iv = setInterval(() => setShown((n) => Math.min(n + 1, LINES.length)), lineMs);
    return () => {
      clearTimeout(t);
      clearInterval(iv);
    };
  }, [minMs, lineMs]);

  useEffect(() => {
    if (phase === "BOOT" && sceneReady && minElapsed) {
      const t = setTimeout(() => useGame.getState().finishBoot(), 250);
      return () => clearTimeout(t);
    }
  }, [phase, sceneReady, minElapsed]);

  const pct = sceneReady ? 100 : Math.min(99, Math.round(progress));
  const bar = "█".repeat(Math.round(pct / 5)).padEnd(20, "░");

  return (
    <div className={`boot ${phase === "BOOT" ? "" : "boot--done"}`} aria-hidden={phase !== "BOOT"}>
      <pre className="boot__text" role="status" aria-live="polite">
        {LINES.slice(0, shown).join("\n")}
        {"\n\n"}
        {`Loading assets… ${pct}%\n[${bar}]`}
        {pct === 100 && minElapsed ? "\n\nREADY." : ""}
        <span className="cursor">_</span>
      </pre>
    </div>
  );
}
