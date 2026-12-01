import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { branches, chapters, items, profile } from "../../content/profile";
import { useGame } from "../../store/useGame";
import { APP_IDS, APPS, isAppId } from "../apps";
import { unlock } from "../../lib/achievements";
import { startParty } from "../../lib/konami";

type Line = { kind: "in" | "out" | "err" | "ok"; text: ReactNode };

const PROMPT = "mohammad@alamehos:~$";

const HELP = [
  "help                 this list",
  "whoami               who's this",
  "ls [projects|chapters|apps]",
  "cat resume.txt       the short version",
  "cat skills.txt       the toolbox",
  "open <app>           e.g. open inventory",
  "play <chapter>       e.g. play iks",
  "contact              how to reach me",
  "sudo hire mohammad   you know you want to",
  "clear · date · echo · exit",
];

function run(raw: string, print: (l: Line[]) => void, clear: () => void): void {
  const input = raw.trim();
  const [cmd, ...args] = input.split(/\s+/);
  const arg = args.join(" ").toLowerCase();
  const out = (...t: string[]) => print(t.map((text) => ({ kind: "out" as const, text })));
  const g = useGame.getState();

  switch ((cmd ?? "").toLowerCase()) {
    case "":
      return;
    case "help":
      return out(...HELP);
    case "whoami":
      return out(`${profile.name}: ${profile.title}`, `📍 ${profile.location}`);
    case "ls":
      if (arg === "projects") return out(...items.map((i) => `${i.id.padEnd(18)} ${i.name} (${i.year})`));
      if (arg === "chapters") return out(...chapters.map((c) => `${c.id.padEnd(18)} ${c.label}: ${c.title}`));
      if (arg === "apps") return out(...APP_IDS.map((a) => `${a.padEnd(18)} ${APPS[a].label}`));
      return out("projects/   chapters/   apps/   resume.txt   skills.txt   .secrets");
    case "cat":
      if (arg === "resume.txt") {
        return out(
          profile.summary,
          "",
          ...chapters
            .filter((c) => c.roles.length)
            .flatMap((c) => c.roles.map((r) => `• ${r.role} · ${r.org} (${r.start} – ${r.end})`))
        );
      }
      if (arg === "skills.txt") return out(...branches.map((b) => `${b.label}: ${b.skills.join(", ")}`));
      if (arg === ".secrets") return out("Nice try. (Have you checked the Recycle Bin?)");
      return print([{ kind: "err", text: `cat: ${args.join(" ") || "?"}: No such file` }]);
    case "open": {
      const id = arg.replace(/\.exe$/, "").split(" ")[0];
      const match = APP_IDS.find((a) => a === id || APPS[a].label.toLowerCase().startsWith(id));
      if (!match || !isAppId(match)) return print([{ kind: "err", text: `open: unknown app "${arg}". Try ls apps` }]);
      g.openApp(match);
      return print([{ kind: "ok", text: `opening ${APPS[match].label}…` }]);
    }
    case "play": {
      const c = chapters.find((x) => x.id === arg || x.title.toLowerCase().includes(arg));
      if (!c || !arg) return print([{ kind: "err", text: "play: which chapter? Try ls chapters" }]);
      g.openChapter(c.id);
      return print([{ kind: "ok", text: `loading ${c.label}: ${c.title}…` }]);
    }
    case "contact":
      return out(`email     ${profile.email}`, `phone     ${profile.phone}`, `linkedin  ${profile.links.linkedin}`, `github    ${profile.links.github}`);
    case "sudo":
      if (/^hire\s+(mohammad|alameh|mohammad alameh|me)$/.test(arg)) {
        unlock("secret-finder");
        print([{ kind: "ok", text: "[sudo] password for recruiter: ********" }, { kind: "ok", text: "Permission granted. Opening email…" }]);
        setTimeout(() => {
          window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent("Let's talk (sent from your terminal)")}`;
        }, 900);
        return;
      }
      return print([{ kind: "err", text: "recruiter is not in the sudoers file. This incident will be reported." }]);
    case "date":
      return out(new Date().toString());
    case "echo":
      return out(args.join(" "));
    case "clear":
      return clear();
    case "exit":
      g.closeApp("terminal");
      return;
    case "konami":
    case "party":
      startParty();
      return print([{ kind: "ok", text: "🕺 party mode" }]);
    case "coffee":
      return out("☕ brewing… done. (The mug on the desk is clickable, by the way.)");
    case "rm":
      return print([{ kind: "err", text: "rm: nice try. Everything here is load-bearing." }]);
    default:
      return print([{ kind: "err", text: `command not found: ${cmd}. Try help` }]);
  }
}

/** Terminal (spec §11): a tiny shell over the same content. */
export function Terminal() {
  const [lines, setLines] = useState<Line[]>([
    { kind: "out", text: "AlamehOS shell · type help and press Enter" },
  ]);
  const [value, setValue] = useState("");
  const history = useRef<string[]>([]);
  const hIdx = useRef(-1);
  const input = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo(0, scroller.current.scrollHeight);
  }, [lines]);
  useEffect(() => {
    // focus the prompt once the window has taken focus
    const t = setTimeout(() => input.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(t);
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cmd = value;
    setValue("");
    if (cmd.trim()) history.current.unshift(cmd);
    hIdx.current = -1;
    setLines((l) => [...l, { kind: "in", text: cmd }]);
    run(cmd, (more) => setLines((l) => [...l, ...more]), () => setLines([]));
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const h = history.current;
      hIdx.current = Math.max(-1, Math.min(h.length - 1, hIdx.current + (e.key === "ArrowUp" ? 1 : -1)));
      setValue(hIdx.current >= 0 ? h[hIdx.current] : "");
    }
  };

  return (
    <div className="term" onClick={() => input.current?.focus({ preventScroll: true })}>
      <div ref={scroller} className="term__out" role="log" aria-live="polite">
        {lines.map((l, i) => (
          <div key={i} className={`term__line term__line--${l.kind}`}>
            {l.kind === "in" && <span className="term__prompt">{PROMPT} </span>}
            {l.text}
          </div>
        ))}
        <form className="term__in" onSubmit={submit}>
          <label className="term__prompt" htmlFor="term-input">
            {PROMPT}
          </label>
          <input
            id="term-input"
            ref={input}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKey}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label="Terminal command"
          />
        </form>
      </div>
    </div>
  );
}
