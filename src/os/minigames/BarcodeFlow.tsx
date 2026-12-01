import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { unlock } from "../../lib/achievements";
import { ui } from "../../lib/audio";
import { prefersReducedMotion } from "../../lib/webgl";

/**
 * Chapter 3's boss mechanic as a playable diagram (spec §5 "mini-game idea"):
 * paper record → desktop prints a barcode → any phone scans it → the photo lands on the right record.
 */
type Step = 0 | 1 | 2 | 3 | 4; // idle, paper, barcode, scanning, attached

const CAPTIONS: Record<Step, string> = {
  0: "Press scan to digitize a paper record the way the IKS system does.",
  1: "A paper record from the archive…",
  2: "The desktop app generates a barcode for this exact record.",
  3: "The doctor scans it with any phone and snaps the page. No OCR, no special hardware.",
  4: "The photo attaches to the right record in real time. ✓",
};

const BARS = [3, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 3, 1, 2, 1, 3, 1, 1, 2, 3, 1, 2];
const START = 9_996;

export function BarcodeFlow() {
  const [step, setStep] = useState<Step>(0);
  const [count, setCount] = useState(START);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const running = step > 0 && step < 4;

  const scan = () => {
    if (running) return;
    ui.select();
    const fast = prefersReducedMotion();
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, fast ? 0 : ms));
    setStep(1);
    at(550, () => setStep(2));
    at(1400, () => setStep(3));
    at(2500, () => {
      setStep(4);
      ui.open();
      setCount((c) => {
        const n = c + 1;
        if (n >= 10_000) unlock("10k-club");
        return n;
      });
    });
  };

  return (
    <div className={`bf bf--s${step}`}>
      <div className="bf__stage" aria-hidden>
        <div className={`bf__st ${step >= 1 ? "is-on" : ""}`}>
          <div className="bf__paper">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} style={{ width: `${55 + ((i * 37) % 40)}%` }} />
            ))}
          </div>
          <span className="bf__label">Paper record</span>
        </div>
        <span className="bf__arrow">→</span>
        <div className={`bf__st ${step >= 2 ? "is-on" : ""}`}>
          <div className="bf__desktop">
            <div className="bf__barcode">
              {BARS.map((w, i) => (
                <motion.i
                  key={i}
                  style={{ width: w * 2 }}
                  initial={false}
                  animate={{ scaleY: step >= 2 ? 1 : 0 }}
                  transition={{ delay: step === 2 ? i * 0.02 : 0, duration: 0.2 }}
                />
              ))}
            </div>
            <small>#{String(count + (step >= 2 && step < 4 ? 1 : 0)).padStart(5, "0")}</small>
          </div>
          <span className="bf__label">🖥 Desktop app</span>
        </div>
        <span className="bf__arrow">→</span>
        <div className={`bf__st ${step >= 3 ? "is-on" : ""}`}>
          <div className="bf__phone">
            {step === 3 && <i className="bf__laser" />}
            {step === 3 && <i className="bf__flash" />}
            <span>{step >= 3 ? "📸" : "📱"}</span>
          </div>
          <span className="bf__label">Any phone</span>
        </div>
        <span className="bf__arrow">→</span>
        <div className={`bf__st ${step >= 4 ? "is-on" : ""}`}>
          <div className="bf__record">
            <strong>Patient record</strong>
            <span className={`bf__thumb ${step >= 4 ? "is-on" : ""}`}>{step >= 4 ? "📄✓" : "…"}</span>
          </div>
          <span className="bf__label">🗂 Records system</span>
        </div>
      </div>

      <p className="bf__caption" aria-live="polite">
        {CAPTIONS[step]}
      </p>

      <div className="bf__foot">
        <button className="os-btn os-btn--gold" onClick={scan} disabled={running}>
          {step === 4 ? "▶ Scan another" : "▶ Scan a record"}
        </button>
        <p className="bf__count">
          Records digitized: <strong>{count.toLocaleString("en-US")}</strong>
          {count >= 10_000 && <span className="bf__club">10K Club!</span>}
        </p>
      </div>
    </div>
  );
}
