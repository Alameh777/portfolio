import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { achievementById } from "../content/profile";
import { useAchievements } from "../lib/achievements";

/** Xbox/Steam-style unlock toast (spec §8). Shows the queue one at a time. */
export function AchievementToast() {
  const id = useAchievements((s) => s.queue[0]);
  const a = id ? achievementById(id) : undefined;

  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => useAchievements.getState().shiftToast(), 3400);
    return () => clearTimeout(t);
  }, [id]);

  return (
    <div className="ach-toast-host" role="status" aria-live="polite">
      <AnimatePresence mode="wait">
        {a && (
          <motion.div
            key={a.id}
            className="ach-toast"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, transition: { duration: 0.2 } }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
          >
            <span className="ach-toast__icon" aria-hidden>
              {a.icon}
            </span>
            <span className="ach-toast__text">
              <small>🏆 Achievement unlocked</small>
              <strong>{a.title}</strong>
              <span>{a.description}</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
