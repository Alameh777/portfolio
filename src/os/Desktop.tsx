import { useRef, useState, type KeyboardEvent } from "react";
import { useGame } from "../store/useGame";
import { APP_IDS, APPS, type AppId } from "./apps";
import type { OSLayout } from "./AlamehOS";
import { neighbour, type Dir } from "../lib/gridNav";
import { ui } from "../lib/audio";

/** Desktop icons (spec §4): double-click (or tap on touch) opens, arrows move focus, Enter opens. */
export function Desktop({ layout }: { layout: OSLayout }) {
  const [selected, setSelected] = useState<AppId>(APP_IDS[0]);
  const grid = useRef<HTMLDivElement>(null);
  const lastPointer = useRef<string>("mouse");
  const tapToOpen = layout === "mobile";

  const open = (id: AppId) => useGame.getState().openApp(id);

  const onKeyDown = (e: KeyboardEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-app-icon]");
    if (!el || !grid.current) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open(el.dataset.appIcon as AppId);
    } else if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      const icons = [...grid.current.querySelectorAll<HTMLElement>("[data-app-icon]")];
      neighbour(el, icons, e.key as Dir)?.focus();
    }
  };

  return (
    <>
      <div
        ref={grid}
        className="os-icons"
        role="toolbar"
        aria-label="Desktop"
        aria-orientation="vertical"
        onKeyDown={onKeyDown}
      >
        {APP_IDS.map((id) => {
          const app = APPS[id];
          return (
            <button
              key={id}
              data-app-icon={id}
              className={`os-icon ${selected === id ? "is-selected" : ""}`}
              tabIndex={selected === id ? 0 : -1}
              aria-label={`${app.label}: ${app.metaphor}`}
              onFocus={() => setSelected(id)}
              onPointerUp={(e) => (lastPointer.current = e.pointerType)}
              onClick={() => {
                if (selected !== id) ui.select();
                setSelected(id);
                if (tapToOpen || lastPointer.current === "touch" || lastPointer.current === "pen") open(id);
              }}
              onDoubleClick={() => open(id)}
            >
              <span className="os-icon__tile" aria-hidden>
                {app.icon}
              </span>
              <span className="os-icon__label">{app.label}</span>
            </button>
          );
        })}
      </div>
      <p className="os-hint" aria-hidden>
        {tapToOpen ? "Tap an icon to open" : "Double-click to open · Arrows + Enter · Esc goes back"}
      </p>
    </>
  );
}
