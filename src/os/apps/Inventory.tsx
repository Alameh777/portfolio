import { useEffect, useRef, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { chapterById, items, type Item, type Rarity } from "../../content/profile";
import { useGame } from "../../store/useGame";
import { useOSLayoutMode } from "../layoutContext";
import { arrowFocus } from "../../lib/gridNav";
import { Chip } from "../ChapterWindow";

const SLOTS = 12;
const RARITY: Record<Rarity, string> = { rare: "Rare", epic: "Epic", legendary: "Legendary" };
const ORDER: Rarity[] = ["legendary", "epic", "rare"];

function Tooltip({ item, flip }: { item: Item; flip: boolean }) {
  return (
    <span className={`os-tip rarity-${item.rarity} ${flip ? "os-tip--flip" : ""}`} role="tooltip">
      <strong className="os-tip__name">{item.name}</strong>
      <span className="os-tip__rarity">
        {RARITY[item.rarity]} · {item.year}
      </span>
      <span className="os-tip__sub">{item.subtitle}</span>
      <span className="os-tip__stats">
        {item.stack.map((s) => (
          <span key={s}>+ {s}</span>
        ))}
      </span>
    </span>
  );
}

function Detail({ item }: { item: Item }) {
  const chapter = item.chapterId ? chapterById(item.chapterId) : undefined;
  const g = useGame.getState;
  return (
    <motion.article
      className={`os-item rarity-${item.rarity}`}
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.08 } }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      aria-live="polite"
    >
      <header className="os-item__head">
        <span className="os-item__icon" aria-hidden>
          {item.icon}
        </span>
        <div>
          <p className="os-item__rarity">
            {RARITY[item.rarity]} · {item.year}
          </p>
          <h3 className="os-item__name">{item.name}</h3>
          <p className="os-item__sub">{item.subtitle}</p>
        </div>
      </header>

      <p className="os-item__desc">{item.description}</p>

      {item.media?.length ? (
        <div className="os-item__media">
          {item.media[0].type === "video" ? (
            <video src={item.media[0].src} autoPlay muted loop playsInline aria-label={item.media[0].alt} />
          ) : (
            <img src={item.media[0].src} alt={item.media[0].alt} />
          )}
        </div>
      ) : (
        <div className="os-item__media os-item__media--empty" aria-hidden>
          <span>{item.icon}</span>
          <small>Screenshots coming soon</small>
        </div>
      )}

      <h4 className="os-chapter__h">How it works</h4>
      <ol className="os-item__how">
        {item.howItWorks.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ol>

      <h4 className="os-chapter__h">Stats</h4>
      <span className="os-chips">
        {item.stack.map((t) => (
          <Chip key={t} tag={t} />
        ))}
      </span>

      <div className="os-item__actions">
        {item.demoUrl ? (
          <a className="os-btn os-btn--gold" href={item.demoUrl} target="_blank" rel="noreferrer">
            ⚔ Equip · Live demo
          </a>
        ) : (
          <button className="os-btn" disabled title="Demo link coming soon">
            ⚔ Equip · demo soon
          </button>
        )}
        {item.repoUrl ? (
          <a className="os-btn" href={item.repoUrl} target="_blank" rel="noreferrer">
            🔍 Inspect · GitHub
          </a>
        ) : (
          <button className="os-btn" disabled title="Repository link coming soon">
            🔍 Inspect · repo soon
          </button>
        )}
        {chapter && (
          <button className="os-btn" onClick={() => g().openChapter(chapter.id)}>
            📖 {chapter.label}
          </button>
        )}
      </div>
    </motion.article>
  );
}

/** Projects as loot (spec §6): rarity borders, hover tooltip with stats, click for the detail panel. */
export function Inventory() {
  const layout = useOSLayoutMode();
  const selectedId = useGame((s) => s.selectedItem);
  const selected = items.find((i) => i.id === selectedId) ?? items[0];
  const grid = useRef<HTMLDivElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  const cols = layout === "mobile" ? 3 : 4;

  const select = (id: string) => useGame.getState().selectItem(id);

  // mobile: the detail panel is below the grid, so bring it into view on selection
  useEffect(() => {
    if (layout === "mobile" && selectedId) detail.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedId, layout]);

  const onKeyDown = (e: KeyboardEvent) => arrowFocus(e, grid.current, "[data-slot]");

  return (
    <div className={`os-inv os-inv--${layout}`}>
      <div className="os-inv__left">
        <p className="os-kicker">Loot · {items.length} items</p>
        <div ref={grid} className="os-inv__grid" role="listbox" aria-label="Projects" onKeyDown={onKeyDown}>
          {Array.from({ length: Math.max(SLOTS, items.length) }, (_, i) => {
            const it = items[i];
            if (!it) return <span key={`empty-${i}`} className="os-slot os-slot--empty" aria-hidden />;
            const isSel = it.id === selected.id;
            return (
              <button
                key={it.id}
                data-slot={it.id}
                role="option"
                aria-selected={isSel}
                aria-label={`${it.name}, ${RARITY[it.rarity]}`}
                tabIndex={isSel ? 0 : -1}
                className={`os-slot rarity-${it.rarity} ${isSel ? "is-selected" : ""}`}
                onClick={() => select(it.id)}
                onFocus={() => select(it.id)}
              >
                <span className="os-slot__icon" aria-hidden>
                  {it.icon}
                </span>
                <span className="os-slot__year" aria-hidden>
                  {it.year}
                </span>
                {layout === "monitor" && <Tooltip item={it} flip={i % cols >= cols / 2} />}
              </button>
            );
          })}
        </div>
        <p className="os-inv__legend" aria-hidden>
          {ORDER.map((r) => (
            <span key={r} className={`rarity-${r}`}>
              <i /> {RARITY[r]} × {items.filter((i) => i.rarity === r).length}
            </span>
          ))}
        </p>
      </div>
      <div ref={detail} className="os-inv__detail">
        <AnimatePresence mode="wait" initial={false}>
          <Detail key={selected.id} item={selected} />
        </AnimatePresence>
      </div>
    </div>
  );
}
