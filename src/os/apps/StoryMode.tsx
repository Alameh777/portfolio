import { motion } from "motion/react";
import { chapters, type Chapter } from "../../content/profile";
import { useGame } from "../../store/useGame";
import { useOSLayoutMode } from "../layoutContext";

// Map canvas (SVG units). Nodes are HTML buttons placed in % of this box.
const MW = 860;
const MH = 380;
const STOPS: [number, number][] = [
  [95, 285],
  [255, 150],
  [432, 262],
  [610, 128],
  [770, 236],
];

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
function pathThrough(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

type NodeState = "visited" | "next" | "locked";

function useProgress() {
  const visited = useGame((s) => s.visitedChapters);
  const states: NodeState[] = [];
  chapters.forEach((c, i) => {
    if (visited.includes(c.id)) states.push("visited");
    else if (i === 0 || states[i - 1] === "visited") states.push("next");
    else states.push("locked");
  });
  // the player stands on the furthest visited node along the path
  const here = states.lastIndexOf("visited");
  return { states, here, count: states.filter((s) => s === "visited").length };
}

const place = (c: Chapter) => c.roles.map((r) => r.place).filter((p, i, a) => a.indexOf(p) === i).join(" · ") || "???";
const years = (c: Chapter) => {
  if (!c.roles.length) return "Now";
  const start = c.roles[0].start.split(" ").pop();
  const end = c.roles[c.roles.length - 1].end;
  const endY = end === "Present" ? "now" : end.split(" ").pop();
  return start === endY ? start : `${start}–${endY}`;
};

function NodeButton({ c, state }: { c: Chapter; state: NodeState }) {
  return (
    <button
      className={`os-level is-${state}`}
      onClick={() => useGame.getState().openChapter(c.id)}
      aria-label={`${c.label}: ${c.title}. ${state === "visited" ? "Completed" : state === "next" ? "Next up" : "Not visited yet"}`}
    >
      <span className="os-level__dot" aria-hidden>
        {c.order === 0 ? "★" : c.order}
        {state === "visited" && <span className="os-level__badge">✔</span>}
        {state === "locked" && <span className="os-level__badge os-level__badge--lock">🔒</span>}
      </span>
      <span className="os-level__text">
        <span className="os-level__label">{c.label}</span>
        <span className="os-level__title">{c.title}</span>
        <span className="os-level__meta">
          {place(c)} · {years(c)}
        </span>
      </span>
    </button>
  );
}

/** Level select (spec §5): a world map path. Nodes unlock left to right, but every one is clickable. */
export function StoryMode() {
  const layout = useOSLayoutMode();
  const { states, here, count } = useProgress();

  const header = (
    <header className="os-story__head">
      <div>
        <p className="os-kicker">Campaign · Select a level</p>
        <p className="os-story__sub">My career so far, one level per chapter. Every level is open.</p>
      </div>
      <p className="os-story__progress" aria-label={`${count} of ${chapters.length} chapters visited`}>
        <span>{count}</span>/{chapters.length}
        <small>visited</small>
      </p>
    </header>
  );

  if (layout === "mobile") {
    return (
      <div className="os-story os-story--mobile">
        {header}
        <ol className="os-levels-list">
          {chapters.map((c, i) => (
            <li key={c.id} className={`is-${states[i]}`}>
              <NodeButton c={c} state={states[i]} />
            </li>
          ))}
        </ol>
      </div>
    );
  }

  const full = pathThrough(STOPS);
  const done = here > 0 ? pathThrough(STOPS.slice(0, here + 1)) : "";
  const marker = here >= 0 ? STOPS[here] : [STOPS[0][0] - 70, STOPS[0][1] + 30];

  return (
    <div className="os-story">
      {header}
      <div className="os-map">
        <svg className="os-map__art" viewBox={`0 0 ${MW} ${MH}`} aria-hidden>
          <defs>
            <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#173a6b" stopOpacity="0.55" />
              <stop offset="1" stopColor="#0a1430" stopOpacity="0.9" />
            </linearGradient>
            <radialGradient id="land" cx="0.5" cy="0.45" r="0.65">
              <stop offset="0" stopColor="#2a2f6a" stopOpacity="0.5" />
              <stop offset="1" stopColor="#141633" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width={MW} height={MH} fill="url(#land)" />
          {/* the Mediterranean, along the bottom edge */}
          <path d={`M0,${MH - 40} C150,${MH - 62} 300,${MH - 30} 430,${MH - 48} S700,${MH - 70} ${MW},${MH - 44} V${MH} H0Z`} fill="url(#sea)" />
          {[0, 1, 2].map((k) => (
            <path
              key={k}
              className="os-map__wave"
              d={`M${40 + k * 270},${MH - 18 + (k % 2) * 8} q12,-6 24,0 t24,0 t24,0`}
              style={{ animationDelay: `${k * 0.7}s` }}
            />
          ))}
          {/* cedars and hills */}
          {[[40, 120], [170, 70], [350, 120], [520, 60], [700, 70], [820, 140], [560, 300], [300, 330]].map(([x, y], i) => (
            <text key={i} x={x} y={y} className="os-map__tree">
              {i % 3 === 0 ? "⛰️" : "🌲"}
            </text>
          ))}
          <path d={full} className="os-map__road" />
          {done && <path d={done} className="os-map__road os-map__road--done" />}
          <g className="os-map__compass" transform={`translate(${MW - 46},44)`}>
            <circle r="20" />
            <path d="M0,-15 L4,0 L0,15 L-4,0Z" />
            <text y="-24">N</text>
          </g>
        </svg>

        <motion.div
          className="os-map__player"
          aria-hidden
          initial={false}
          animate={{ left: `${(marker[0] / MW) * 100}%`, top: `${(marker[1] / MH) * 100}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 18 }}
        >
          🧔
        </motion.div>

        <ol className="os-map__stops">
          {chapters.map((c, i) => (
            <li
              key={c.id}
              className="os-map__stop"
              style={{ left: `${(STOPS[i][0] / MW) * 100}%`, top: `${(STOPS[i][1] / MH) * 100}%` }}
            >
              <NodeButton c={c} state={states[i]} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
