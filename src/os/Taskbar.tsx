import { useEffect, useState } from "react";
import { useGame, topWindow } from "../store/useGame";
import { APPS } from "./apps";
import { RESUME_PATH } from "../lib/webgl";
import type { OSLayout } from "./AlamehOS";

const fmt = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let iv: ReturnType<typeof setInterval>;
    // tick on the minute boundary, then every minute
    const t = setTimeout(() => {
      setNow(new Date());
      iv = setInterval(() => setNow(new Date()), 60_000);
    }, 60_000 - (Date.now() % 60_000));
    return () => {
      clearTimeout(t);
      clearInterval(iv);
    };
  }, []);
  return (
    <time className="os-clock" dateTime={now.toISOString()}>
      {fmt.format(now)}
    </time>
  );
}

export function Taskbar({ layout }: { layout: OSLayout }) {
  const windows = useGame((s) => s.windows);
  const muted = useGame((s) => s.muted);
  const focused = topWindow(windows)?.id;
  const g = useGame.getState;

  return (
    <footer className="os-taskbar">
      <div className="os-start" aria-hidden>
        <span className="os-start__logo">MA</span>
        {layout === "monitor" && <span className="os-start__name">AlamehOS</span>}
      </div>

      <nav className="os-tasks" aria-label="Open windows">
        {layout === "monitor" &&
          windows.map((w) => (
            <button
              key={w.id}
              className={`os-task ${w.id === focused ? "is-focused" : ""}`}
              aria-pressed={w.id === focused}
              onClick={() => g().focusApp(w.id)}
            >
              <span aria-hidden>{APPS[w.id].icon}</span> {APPS[w.id].title}
            </button>
          ))}
      </nav>

      <div className="os-tray">
        <a className="os-tray__btn os-tray__resume" href={RESUME_PATH} title="Plain resume page" aria-label="Skip to resume (plain page)">
          📄{layout === "monitor" && <span>Resume</span>}
        </a>
        <button
          className="os-tray__btn"
          aria-label={muted ? "Sound off. Turn sound on" : "Sound on. Turn sound off"}
          aria-pressed={!muted}
          onClick={() => g().toggleMuted()}
        >
          {muted ? "🔇" : "🔊"}
        </button>
        <Clock />
        <button className="os-logoff" onClick={() => g().logOff()}>
          ⏻ Log off
        </button>
      </div>
    </footer>
  );
}
