import { useEffect, useRef } from "react";
import { AnimatePresence, MotionConfig } from "motion/react";
import { useGame, topWindow } from "../store/useGame";
import type { AppId } from "./apps";
import { Desktop } from "./Desktop";
import { Taskbar } from "./Taskbar";
import { OSWindow } from "./Window";
import { ChapterWindow } from "./ChapterWindow";
import { StoryMode } from "./apps/StoryMode";
import { Placeholder } from "./apps/Placeholder";
import { Inventory } from "./apps/Inventory";
import { SkillTree } from "./apps/SkillTree";
import { Profile } from "./apps/Profile";
import { Multiplayer } from "./apps/Multiplayer";
import { Achievements } from "./apps/Achievements";
import { Terminal } from "./apps/Terminal";
import { RecycleBin } from "./apps/RecycleBin";
import { OSLayoutContext } from "./layoutContext";
import "./os.css";
import "./apps/apps.css";

/**
 * "monitor": the fixed 1280×720 screen (on the 3D monitor, and the pixel-identical overlay).
 * "mobile": full-viewport, portrait-friendly layout.
 */
export type OSLayout = "monitor" | "mobile";

function AppBody({ id }: { id: AppId }) {
  switch (id) {
    case "story":
      return <StoryMode />;
    case "inventory":
      return <Inventory />;
    case "skills":
      return <SkillTree />;
    case "profile":
      return <Profile />;
    case "multiplayer":
      return <Multiplayer />;
    case "achievements":
      return <Achievements />;
    case "terminal":
      return <Terminal />;
    case "recycle":
      return <RecycleBin />;
    default:
      return <Placeholder id={id} />;
  }
}

/**
 * The AlamehOS UI. Rendered twice: inert on the 3D monitor (what you see from the room and
 * during the flights) and interactive in the DOM overlay once the camera has arrived.
 * Everything it shows lives in the store, so both copies always look the same.
 */
export function AlamehOS({ layout, interactive }: { layout: OSLayout; interactive: boolean }) {
  const windows = useGame((s) => s.windows);
  const phase = useGame((s) => s.phase);
  const chapterId = useGame((s) => s.chapterId);
  const party = useGame((s) => s.partyUntil > Date.now());
  const root = useRef<HTMLDivElement>(null);
  const prevTop = useRef<AppId | undefined>(undefined);
  const prevChapter = useRef<string | null>(null);
  const mounted = useRef(false);

  // Focus follows the front-most thing: new window/chapter gets focus; closing returns it.
  useEffect(() => {
    const el = root.current;
    if (!interactive || !el) return;
    const top = topWindow(windows)?.id;
    const q = (sel: string) => el.querySelector<HTMLElement>(sel);
    const focus = (target: HTMLElement | null) => target?.focus({ preventScroll: true });

    if (!mounted.current) {
      mounted.current = true;
      if (chapterId) focus(q(`[data-chapter]`));
      else if (top) focus(q(`[data-win="${top}"]`));
      else focus(q("[data-app-icon]"));
    } else if (chapterId && chapterId !== prevChapter.current) {
      requestAnimationFrame(() => focus(q(`[data-chapter]`)));
    } else if (!chapterId && prevChapter.current) {
      focus(top ? q(`[data-win="${top}"]`) : q("[data-app-icon]"));
    } else if (top && top !== prevTop.current) {
      focus(q(`[data-win="${top}"]`));
    } else if (!top && prevTop.current) {
      focus(q(`[data-app-icon="${prevTop.current}"]`));
    }
    prevTop.current = top;
    prevChapter.current = chapterId;
  }, [windows, chapterId, interactive]);

  return (
    <OSLayoutContext.Provider value={layout}>
    <MotionConfig reducedMotion="user">
    <div
      ref={root}
      className={`os os--${layout} ${party ? "os--party" : ""}`}
      inert={!interactive}
      aria-hidden={interactive ? undefined : true}
    >
      <div className="os-wallpaper" aria-hidden>
        <span className="os-wallpaper__mono">MA</span>
      </div>

      <main className="os-desk">
        <Desktop layout={layout} />
        <AnimatePresence initial={false}>
          {windows.map((w, i) => (
            <OSWindow
              key={w.id}
              win={w}
              z={i}
              focused={i === windows.length - 1 && phase !== "CHAPTER"}
              layout={layout}
              interactive={interactive}
            >
              <AppBody id={w.id} />
            </OSWindow>
          ))}
        </AnimatePresence>
        <AnimatePresence initial={false}>
          {chapterId && <ChapterWindow key="chapter" id={chapterId} layout={layout} />}
        </AnimatePresence>
      </main>

      <Taskbar layout={layout} />
    </div>
    </MotionConfig>
    </OSLayoutContext.Provider>
  );
}
