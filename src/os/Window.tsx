import { useEffect, type ReactNode, type PointerEvent } from "react";
import { motion, useDragControls, useMotionValue } from "motion/react";
import { useGame, type Win } from "../store/useGame";
import { APPS, OS_H, OS_W, TASKBAR_H } from "./apps";
import type { OSLayout } from "./AlamehOS";

const SPRING = { type: "spring", stiffness: 520, damping: 36, mass: 0.8 } as const;
// springs on opacity linger near 1 and let background windows bleed through; fade with a tween instead
const TRANSITION = { default: SPRING, opacity: { duration: 0.16, ease: "easeOut" } } as const;

type Props = {
  win: Win;
  z: number;
  focused: boolean;
  layout: OSLayout;
  interactive: boolean;
  children: ReactNode;
};

/** A draggable app window (monitor layout) or a full-screen sheet (mobile layout). */
export function OSWindow({ win, z, focused, layout, interactive, children }: Props) {
  const app = APPS[win.id];
  const [w, h] = app.size;
  const monitor = layout === "monitor";
  const controls = useDragControls();
  const x = useMotionValue(win.x);
  const y = useMotionValue(win.y);

  // store → motion values (e.g. another copy of the OS moved it)
  useEffect(() => {
    x.set(win.x);
    y.set(win.y);
  }, [win.x, win.y, x, y]);

  const startDrag = (e: PointerEvent) => {
    if (!monitor || !interactive || (e.target as HTMLElement).closest("button")) return;
    controls.start(e);
  };

  const g = useGame.getState;

  return (
    <motion.section
      data-win={win.id}
      role="dialog"
      aria-label={app.title}
      tabIndex={-1}
      className={`os-win ${focused ? "is-focused" : ""}`}
      style={monitor ? { x, y, width: w, height: h, zIndex: 10 + z } : { zIndex: 10 + z }}
      drag={monitor && interactive}
      dragListener={false}
      dragControls={controls}
      dragMomentum={false}
      dragElastic={0}
      dragConstraints={{ left: 0, top: 0, right: OS_W - w, bottom: OS_H - TASKBAR_H - h }}
      onDragEnd={() => g().moveApp(win.id, Math.round(x.get()), Math.round(y.get()))}
      onPointerDownCapture={() => interactive && g().focusApp(win.id)}
      initial={monitor ? { opacity: 0, scale: 0.94 } : { opacity: 0, y: 48 }}
      animate={monitor ? { opacity: 1, scale: 1 } : { opacity: 1, y: 0 }}
      exit={monitor ? { opacity: 0, scale: 0.94, transition: { duration: 0.14 } } : { opacity: 0, y: 48 }}
      transition={TRANSITION}
    >
      <header className="os-win__bar" onPointerDown={startDrag}>
        <span className="os-win__icon" aria-hidden>
          {app.icon}
        </span>
        <h2 className="os-win__title">{app.title}</h2>
        <button className="os-win__close" aria-label={`Close ${app.title}`} onClick={() => g().closeApp(win.id)}>
          ✕
        </button>
      </header>
      <div className={`os-win__body ${app.flush ? "os-win__body--flush" : ""}`}>{children}</div>
    </motion.section>
  );
}
