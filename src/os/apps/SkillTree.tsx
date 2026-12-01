import { useMemo, useRef, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { branches, usage, type BranchId } from "../../content/profile";
import { useGame } from "../../store/useGame";
import { arrowFocus } from "../../lib/gridNav";
import { useOSLayoutMode } from "../layoutContext";

const VW = 720;
const VH = 600;
const C = { x: VW / 2, y: VH / 2 };
const HUB_R = 86;
const RINGS = [150, 222];
const CHAR_W = 6.7; // average glyph width of the 12px label font, for label boxes

// Big branches go left/right where labels have room to run outward.
const BRANCH: Record<BranchId, { angle: number; color: string }> = {
  languages: { angle: -90, color: "#ff9a62" },
  frameworks: { angle: 0, color: "#b98bff" },
  data: { angle: 90, color: "#5fd6ff" },
  tools: { angle: 180, color: "#7fe39a" },
};

type Box = { x0: number; y0: number; x1: number; y1: number };
type Label = { x: number; y: number; anchor: "start" | "middle" | "end"; dy: number };
type Star = { skill: string; branch: BranchId; x: number; y: number; r: number; uses: number; label: Label };

const rad = (d: number) => (d * Math.PI) / 180;

/** Label sits on the far side of the node from the core: right/left for side branches, above/below otherwise. */
function placeLabel(x: number, y: number, r: number, text: string): { label: Label; box: Box } {
  const dx = x - C.x;
  const dy = y - C.y;
  const len = Math.hypot(dx, dy) || 1;
  const cos = dx / len;
  const sin = dy / len;
  const w = text.length * CHAR_W;
  const gap = r + 6;
  if (cos > 0.55) return { label: { x: x + gap, y, anchor: "start", dy: 4 }, box: { x0: x + gap, y0: y - 8, x1: x + gap + w, y1: y + 8 } };
  if (cos < -0.55) return { label: { x: x - gap, y, anchor: "end", dy: 4 }, box: { x0: x - gap - w, y0: y - 8, x1: x - gap, y1: y + 8 } };
  if (sin < 0) return { label: { x, y: y - gap, anchor: "middle", dy: -2 }, box: { x0: x - w / 2, y0: y - gap - 14, x1: x + w / 2, y1: y - gap } };
  return { label: { x, y: y + gap, anchor: "middle", dy: 11 }, box: { x0: x - w / 2, y0: y + gap, x1: x + w / 2, y1: y + gap + 14 } };
}

const pad = (b: Box, p: number): Box => ({ x0: b.x0 - p, y0: b.y0 - p, x1: b.x1 + p, y1: b.y1 + p });
const dotBox = (x: number, y: number, r: number): Box => ({ x0: x - r - 3, y0: y - r - 3, x1: x + r + 3, y1: y + r + 3 });

/** Overlap push for box a against box b: [dx, dy] that moves a out of b (zero if apart). */
function push(a: Box, b: Box): [number, number] {
  const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  if (ox <= 0 || oy <= 0) return [0, 0];
  const ax = (a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2;
  const ay = (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2;
  return ox < oy ? [Math.sign(ax || 1) * ox, 0] : [0, Math.sign(ay || 1) * oy];
}

/**
 * Two rings per branch, then a small deterministic relaxation that nudges stars apart until no
 * label overlaps another label, star, hub or the core. Adding skills to the data just works.
 */
function layout() {
  const hubs = branches.map((b) => {
    const a = rad(BRANCH[b.id].angle);
    return { ...b, x: C.x + Math.cos(a) * HUB_R, y: C.y + Math.sin(a) * HUB_R, color: BRANCH[b.id].color };
  });
  const nodes = branches.flatMap((b) => {
    const n = b.skills.length;
    const inner = Math.ceil(n / 2);
    const outer = n - inner;
    return b.skills.map((skill, i) => {
      const onInner = i % 2 === 0;
      const k = Math.floor(i / 2);
      const count = onInner ? inner : outer;
      const spread = onInner ? 40 : 30;
      const deg = BRANCH[b.id].angle + (count === 1 ? 0 : -spread + (2 * spread * k) / (count - 1));
      const ring = RINGS[onInner ? 0 : 1];
      const u = usage[skill];
      const uses = u.items.length + u.chapters.length;
      return {
        skill,
        branch: b.id,
        x: C.x + Math.cos(rad(deg)) * ring,
        y: C.y + Math.sin(rad(deg)) * ring,
        r: uses ? 7 + Math.min(uses, 5) * 2 : 5,
        uses,
      };
    });
  });

  const fixed: Box[] = [
    dotBox(C.x, C.y, 40),
    ...hubs.flatMap((h) => [dotBox(h.x, h.y, 24), hubLabelBox(h)]),
  ];

  for (let iter = 0; iter < 160; iter++) {
    let moved = false;
    const boxes = nodes.map((nd) => ({ dot: dotBox(nd.x, nd.y, nd.r), label: pad(placeLabel(nd.x, nd.y, nd.r, nd.skill).box, 2) }));
    for (let i = 0; i < nodes.length; i++) {
      let fx = 0;
      let fy = 0;
      const mine = [boxes[i].dot, boxes[i].label];
      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        for (const a of mine)
          for (const b of [boxes[j].dot, boxes[j].label]) {
            const [dx, dy] = push(a, b);
            fx += dx / 2;
            fy += dy / 2;
          }
      }
      for (const a of mine)
        for (const b of fixed) {
          const [dx, dy] = push(a, b);
          fx += dx;
          fy += dy;
        }
      if (fx || fy) {
        nodes[i].x = Math.min(VW - 14, Math.max(14, nodes[i].x + fx * 0.5));
        nodes[i].y = Math.min(VH - 14, Math.max(14, nodes[i].y + fy * 0.5));
        moved = true;
      }
    }
    if (!moved) break;
  }

  const stars: Star[] = nodes.map((nd) => ({ ...nd, label: placeLabel(nd.x, nd.y, nd.r, nd.skill).label }));
  return { hubs, stars };
}

/** Hub labels sit beside the hub, perpendicular to its branch. */
function hubLabelPos(h: { id: BranchId; x: number; y: number }) {
  const a = BRANCH[h.id].angle;
  if (a === -90) return { x: h.x + 30, y: h.y + 4, anchor: "start" as const };
  if (a === 90) return { x: h.x - 30, y: h.y + 4, anchor: "end" as const };
  if (a === 0) return { x: h.x, y: h.y - 30, anchor: "middle" as const };
  return { x: h.x, y: h.y + 38, anchor: "middle" as const };
}
function hubLabelBox(h: { id: BranchId; x: number; y: number; label: string }): Box {
  const p = hubLabelPos(h);
  const w = h.label.length * 9.6; // Press Start 2P is monospace, ~1em per glyph at 9px
  const x0 = p.anchor === "start" ? p.x : p.anchor === "end" ? p.x - w : p.x - w / 2;
  return { x0: x0 - 3, y0: p.y - 11, x1: x0 + w + 3, y1: p.y + 5 };
}

/** Fixed background starfield. */
const DUST = Array.from({ length: 90 }, (_, i) => {
  const s = Math.sin(i * 12.9898) * 43758.5453;
  const t = Math.sin(i * 78.233) * 12345.678;
  return { x: (s - Math.floor(s)) * VW, y: (t - Math.floor(t)) * VH, r: (i % 3) * 0.4 + 0.5 };
});

function Panel({ skill }: { skill: string | null }) {
  const g = useGame.getState;
  if (!skill) {
    const total = branches.reduce((n, b) => n + b.skills.length, 0);
    return (
      <div className="os-sk__panel">
        <p className="os-kicker">Character build</p>
        <h3 className="os-sk__name">{total} skills</h3>
        <p className="os-sk__intro">
          Every star is a skill. The bigger it shines, the more projects and chapters used it. Click one to see where.
        </p>
        <ul className="os-sk__legend">
          {branches.map((b) => (
            <li key={b.id} style={{ ["--c" as string]: BRANCH[b.id].color }}>
              <i /> {b.icon} {b.label} <small>{b.skills.length}</small>
            </li>
          ))}
        </ul>
        <p className="os-sk__fine">No fake “87%” bars. Counts are computed from the projects and chapters, not typed in.</p>
      </div>
    );
  }
  const b = branches.find((x) => x.skills.includes(skill))!;
  const u = usage[skill];
  const n = u.items.length;
  return (
    <motion.div
      key={skill}
      className="os-sk__panel"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.08 } }}
      style={{ ["--c" as string]: BRANCH[b.id].color }}
      aria-live="polite"
    >
      <p className="os-kicker os-sk__branch">
        {b.icon} {b.label}
      </p>
      <h3 className="os-sk__name">{skill}</h3>
      <p className="os-sk__used">
        Used in <strong>{n}</strong> project{n === 1 ? "" : "s"}
        {u.chapters.length > 0 && (
          <>
            {" "}
            · <strong>{u.chapters.length}</strong> chapter{u.chapters.length === 1 ? "" : "s"}
          </>
        )}
      </p>
      {n + u.chapters.length === 0 && <p className="os-sk__intro">In my toolkit, not tied to a listed project yet.</p>}
      {n > 0 && (
        <ul className="os-sk__links">
          {u.items.map((it) => (
            <li key={it.id}>
              <button className={`os-loot__item rarity-${it.rarity}`} onClick={() => g().showItem(it.id)}>
                <span aria-hidden>{it.icon}</span> {it.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {u.chapters.length > 0 && (
        <ul className="os-sk__links">
          {u.chapters.map((c) => (
            <li key={c.id}>
              <button className="os-loot__item" onClick={() => g().openChapter(c.id)}>
                📖 {c.label}: {c.title}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button className="os-sk__clear" onClick={() => g().selectSkill(null)}>
        ✕ Clear
      </button>
    </motion.div>
  );
}

/** Skill tree (spec §7): constellation from a central "MA" node; click a star for its cross-links. */
/** Phones: the constellation would shrink text below readable, so it becomes a grouped list. */
function SkillList({ selected, select }: { selected: string | null; select: (s: string) => void }) {
  return (
    <div className="os-sk__list">
      {branches.map((b) => (
        <section key={b.id} style={{ ["--c" as string]: BRANCH[b.id].color }}>
          <h3 className="os-sk__listhead">
            {b.icon} {b.label}
          </h3>
          <div className="os-sk__chips">
            {b.skills.map((sk) => {
              const n = usage[sk].items.length + usage[sk].chapters.length;
              return (
                <button
                  key={sk}
                  className={`os-sk__chip ${sk === selected ? "is-on" : ""} ${n ? "" : "is-unused"}`}
                  aria-pressed={sk === selected}
                  onClick={() => select(sk)}
                >
                  {sk}
                  {n > 0 && <small>{n}</small>}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export function SkillTree() {
  const mode = useOSLayoutMode();
  const selected = useGame((s) => s.selectedSkill);
  const { hubs, stars } = useMemo(layout, []);
  const svg = useRef<SVGSVGElement>(null);
  const select = (s: string) => useGame.getState().selectSkill(s === selected ? null : s);
  const selBranch = stars.find((s) => s.skill === selected)?.branch;

  const onKeyDown = (e: KeyboardEvent) => {
    if (arrowFocus(e, svg.current as unknown as HTMLElement, "[data-skill]")) return;
    const el = (e.target as Element).closest<SVGGElement>("[data-skill]");
    if (el && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      select(el.dataset.skill!);
    }
  };

  if (mode === "mobile") {
    return (
      <div className="os-sk os-sk--mobile">
        <SkillList selected={selected} select={select} />
        <AnimatePresence mode="wait" initial={false}>
          <Panel key={selected ?? "intro"} skill={selected} />
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="os-sk">
      <div className="os-sk__map">
        <svg ref={svg} viewBox={`0 0 ${VW} ${VH}`} className="os-sk__svg" onKeyDown={onKeyDown} role="group" aria-label="Skill tree">
          <defs>
            <radialGradient id="sk-core">
              <stop offset="0" stopColor="#ffe9a8" />
              <stop offset="1" stopColor="#f0a93a" />
            </radialGradient>
          </defs>
          {DUST.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.r} className="os-sk__dust" />
          ))}

          {/* edges */}
          {hubs.map((h) => (
            <line
              key={h.id}
              x1={C.x}
              y1={C.y}
              x2={h.x}
              y2={h.y}
              stroke={h.color}
              className={`os-sk__trunk ${selBranch === h.id ? "is-lit" : ""}`}
            />
          ))}
          {stars.map((s) => {
            const h = hubs.find((x) => x.id === s.branch)!;
            return (
              <line
                key={s.skill}
                x1={h.x}
                y1={h.y}
                x2={s.x}
                y2={s.y}
                stroke={h.color}
                className={`os-sk__edge ${selected === s.skill ? "is-lit" : ""} ${s.uses ? "" : "is-faint"}`}
              />
            );
          })}

          {/* branch hubs */}
          {hubs.map((h) => (
            <g key={h.id} transform={`translate(${h.x},${h.y})`} className="os-sk__hub" aria-hidden>
              <circle r="21" stroke={h.color} />
              <text dy="7" textAnchor="middle">
                {h.icon}
              </text>
              {(() => {
                const p = hubLabelPos(h);
                return (
                  <text className="os-sk__hublabel" x={p.x - h.x} y={p.y - h.y} textAnchor={p.anchor} fill={h.color}>
                    {h.label}
                  </text>
                );
              })()}
            </g>
          ))}

          {/* skills */}
          {stars.map((s) => {
            const color = BRANCH[s.branch].color;
            const on = selected === s.skill;
            return (
              <g
                key={s.skill}
                data-skill={s.skill}
                role="button"
                tabIndex={on || (!selected && s === stars[0]) ? 0 : -1}
                aria-pressed={on}
                aria-label={`${s.skill}: used in ${usage[s.skill].items.length} projects`}
                className={`os-sk__star ${on ? "is-on" : ""} ${s.uses ? "" : "is-unused"}`}
                onClick={() => select(s.skill)}
                style={{ ["--c" as string]: color }}
              >
                <circle cx={s.x} cy={s.y} r={s.r + 9} className="os-sk__halo" />
                <circle cx={s.x} cy={s.y} r={s.r} className="os-sk__dot" />
                <text x={s.label.x} y={s.label.y} dy={s.label.dy} textAnchor={s.label.anchor} className="os-sk__label">
                  {s.skill}
                </text>
              </g>
            );
          })}

          {/* core */}
          <g transform={`translate(${C.x},${C.y})`} className="os-sk__core" aria-hidden>
            <circle r="36" fill="url(#sk-core)" />
            <text dy="6" textAnchor="middle">
              MA
            </text>
          </g>
        </svg>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <Panel key={selected ?? "intro"} skill={selected} />
      </AnimatePresence>
    </div>
  );
}
