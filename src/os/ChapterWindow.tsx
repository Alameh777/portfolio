import { motion, type Variants } from "motion/react";
import { achievementById, chapterById, chapters, items, skillForTag } from "../content/profile";
import { useGame } from "../store/useGame";
import type { OSLayout } from "./AlamehOS";
import { BarcodeFlow } from "./minigames/BarcodeFlow";

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};
const rise: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 380, damping: 30 } },
};

/** Title that drops in letter by letter: the "title card" (spec §5). */
function CardTitle({ text }: { text: string }) {
  return (
    <motion.h2
      className="os-chapter__title"
      aria-label={text}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.018 } } }}
    >
      {/* words stay unbreakable so letters can animate individually without mid-word wraps */}
      {text.split(" ").map((word, w) => (
        <span key={w} className="os-chapter__word" aria-hidden>
          {[...word].map((ch, i) => (
            <motion.span
              key={i}
              variants={{ hidden: { opacity: 0, y: -10 }, show: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.16 }}
            >
              {ch}
            </motion.span>
          ))}{" "}
        </span>
      ))}
    </motion.h2>
  );
}

/** Tech tag as an item chip; links to the skill tree when that skill has a node there. */
export function Chip({ tag }: { tag: string }) {
  const skill = skillForTag(tag);
  if (!skill) return <span className="os-chip">{tag}</span>;
  return (
    <button className="os-chip os-chip--link" onClick={() => useGame.getState().showSkill(skill)} title={`${skill} on the Skill Tree`}>
      {tag}
    </button>
  );
}

/**
 * A story "level" (spec §2 CHAPTER, §5): title card → narrative intro → quests completed →
 * tech tags as item chips → next chapter. Full-screen inside the OS, above Story Mode.
 */
export function ChapterWindow({ id, layout }: { id: string; layout: OSLayout }) {
  const chapter = chapterById(id);
  if (!chapter) return null;
  const i = chapters.indexOf(chapter);
  const prev = chapters[i - 1];
  const next = chapters[i + 1];
  const loot = items.filter((it) => it.chapterId === chapter.id);
  const trophies = chapter.achievementIds.map(achievementById).filter((a) => !!a);
  const g = useGame.getState;

  return (
    <motion.section
      data-chapter={id}
      role="dialog"
      aria-label={`${chapter.label}: ${chapter.title}`}
      tabIndex={-1}
      className={`os-chapter os-chapter--${layout}`}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
      transition={{ default: { type: "spring", stiffness: 420, damping: 34 }, opacity: { duration: 0.16 } }}
    >
      <header className="os-chapter__bar">
        <button className="os-btn" onClick={() => g().closeChapter()}>
          ◀ Map
        </button>
        <span className="os-chapter__crumb">Story Mode / {chapter.label}</span>
        <span className="os-chapter__step" aria-hidden>
          {chapters.map((c) => (
            <i key={c.id} className={c.id === id ? "is-on" : ""} />
          ))}
        </span>
        <button className="os-win__close" aria-label="Close chapter" onClick={() => g().closeChapter()}>
          ✕
        </button>
      </header>

      {/* keyed by chapter so prev/next replays the title card */}
      <motion.div key={id} className="os-chapter__body" variants={stagger} initial="hidden" animate="show">
        <div className="os-chapter__card">
          <motion.p className="os-chapter__label" variants={rise}>
            {chapter.label}
          </motion.p>
          <CardTitle text={chapter.title} />
          {chapter.roles.length > 0 && (
            <motion.ul className="os-hud" variants={rise}>
              {chapter.roles.map((r) => (
                <li key={r.org + r.role}>
                  <strong>{r.role}</strong>
                  <span>{r.org}</span>
                  <span className="os-hud__meta">
                    📍 {r.place} · {r.start} – {r.end}
                  </span>
                </li>
              ))}
            </motion.ul>
          )}
        </div>

        <motion.blockquote className="os-dialog" variants={rise}>
          <span className="os-dialog__name">MOHAMMAD</span>
          <p>{chapter.tagline}</p>
          <span className="os-dialog__more" aria-hidden>
            ▼
          </span>
        </motion.blockquote>

        {chapter.id === "iks" && (
          <motion.section variants={rise} className="os-chapter__game">
            <h3 className="os-chapter__h">Boss mechanic · try it</h3>
            <BarcodeFlow />
          </motion.section>
        )}

        {chapter.quests.length > 0 && (
          <motion.section variants={rise}>
            <h3 className="os-chapter__h">Quests completed</h3>
            <ul className="os-quests">
              {chapter.quests.map((q) => (
                <li key={q.text} className="os-quest">
                  <span className="os-quest__check" aria-hidden>
                    ✔
                  </span>
                  <div>
                    {q.name && <strong className="os-quest__name">Quest: {q.name}. </strong>}
                    {q.text}
                    <span className="os-chips">
                      {q.tags.map((t) => (
                        <Chip key={t} tag={t} />
                      ))}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </motion.section>
        )}

        {(trophies.length > 0 || loot.length > 0) && (
          <motion.div className="os-chapter__extras" variants={rise}>
            {trophies.length > 0 && (
              <section>
                <h3 className="os-chapter__h">Achievements earned</h3>
                <ul className="os-trophies">
                  {trophies.map((a) => (
                    <li key={a.id} className="os-trophy">
                      <span className="os-trophy__icon" aria-hidden>
                        {a.icon}
                      </span>
                      <span>
                        <strong>{a.title}</strong>
                        <small>{a.description}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {loot.length > 0 && (
              <section>
                <h3 className="os-chapter__h">Loot from this chapter</h3>
                <ul className="os-loot">
                  {loot.map((it) => (
                    <li key={it.id}>
                      <button className={`os-loot__item rarity-${it.rarity}`} onClick={() => g().showItem(it.id)}>
                        <span aria-hidden>{it.icon}</span> {it.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </motion.div>
        )}

        {chapter.id === "continued" && (
          <motion.div variants={rise}>
            <button className="os-btn os-btn--gold os-btn--big" onClick={() => g().openApp("multiplayer")}>
              📡 Join the party
            </button>
          </motion.div>
        )}
      </motion.div>

      <footer className="os-chapter__nav">
        {prev ? (
          <button className="os-btn" onClick={() => g().openChapter(prev.id)}>
            ◀ {prev.label}
          </button>
        ) : (
          <span />
        )}
        {next ? (
          <button className="os-btn os-btn--gold" onClick={() => g().openChapter(next.id)}>
            Next chapter: {next.label} ▶
          </button>
        ) : (
          <button className="os-btn os-btn--gold" onClick={() => g().closeChapter()}>
            Back to the map
          </button>
        )}
      </footer>
    </motion.section>
  );
}
