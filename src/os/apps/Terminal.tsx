import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { branches, chapters, items, profile } from "../../content/profile";
import { useGame } from "../../store/useGame";
import { APP_IDS, APPS, isAppId } from "../apps";
import { unlock } from "../../lib/achievements";
import { startParty } from "../../lib/konami";

type Line = { kind: "in" | "out" | "err" | "ok"; text: ReactNode; cwd?: string };

// ── a tiny file system over the content (home is the root) ──────────────────────────────
type File = { type: "file"; hint?: string; read: () => string[]; exec?: () => string };
type Dir = { type: "dir"; hint?: string; children: Record<string, Node> };
type Node = File | Dir;

const file = (read: () => string[], hint?: string, exec?: () => string): File => ({ type: "file", read, hint, exec });

const FS: Dir = {
  type: "dir",
  children: {
    projects: {
      type: "dir",
      hint: "the inventory",
      children: Object.fromEntries(
        items.map((it) => [
          `${it.id}.txt`,
          file(
            () => [
              `${it.name} · ${it.subtitle} · ${it.year} · ${it.rarity}`,
              it.description,
              "",
              "How it works:",
              ...it.howItWorks.map((s, i) => `  ${i + 1}. ${s}`),
              "",
              `Stack: ${it.stack.join(", ")}`,
              ...(it.demoUrl ? [`Demo:  ${it.demoUrl}`] : []),
              ...(it.repoUrl ? [`Code:  ${it.repoUrl}`] : []),
            ],
            `${it.name} (${it.year})`
          ),
        ])
      ),
    },
    chapters: {
      type: "dir",
      hint: "story mode",
      children: Object.fromEntries(
        chapters.map((c) => [
          `${c.id}.txt`,
          file(
            () => [
              `${c.label}: ${c.title}`,
              ...c.roles.map((r) => `${r.role} · ${r.org} · ${r.place} (${r.start} – ${r.end})`),
              "",
              ...c.quests.map((q) => `• ${q.name ? q.name + ". " : ""}${q.text}`),
              "",
              `(play ${c.id} to open it in Story Mode)`,
            ],
            `${c.label}: ${c.title}`
          ),
        ])
      ),
    },
    apps: {
      type: "dir",
      hint: "run with ./<name>.exe",
      children: Object.fromEntries(
        APP_IDS.map((a) => [
          `${a}.exe`,
          file(
            () => [`cat: ${a}.exe: binary file. Run it: ./${a}.exe`],
            APPS[a].label,
            () => {
              useGame.getState().openApp(a);
              return `opening ${APPS[a].label}…`;
            }
          ),
        ])
      ),
    },
    "resume.txt": file(
      () => [
        profile.summary,
        "",
        ...chapters.filter((c) => c.roles.length).flatMap((c) => c.roles.map((r) => `• ${r.role} · ${r.org} (${r.start} – ${r.end})`)),
      ],
      "the short version"
    ),
    "skills.txt": file(() => branches.map((b) => `${b.label}: ${b.skills.join(", ")}`), "the toolbox"),
    ".secrets": file(() => ["Nice try. (Have you checked the Recycle Bin?)"]),
  },
};

/** Resolve a path against cwd. Home (~) is the root; ".." at home stays home. */
function resolve(cwd: string[], path: string): { node: Node; at: string[] } | null {
  let at = path.startsWith("~") || path.startsWith("/") ? [] : [...cwd];
  for (const seg of path.replace(/^~/, "").split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      at.pop();
      continue;
    }
    at = [...at, seg];
  }
  let node: Node = FS;
  for (let i = 0; i < at.length; i++) {
    if (node.type !== "dir") return null;
    const seg = at[i].toLowerCase();
    const key: string | undefined = Object.keys(node.children).find((k) => k.toLowerCase() === seg);
    if (!key) return null;
    node = node.children[key];
    at[i] = key; // canonical spelling, so "cd PROJECTS" shows ~/projects
  }
  return { node, at };
}

const pathLabel = (at: string[]) => (at.length ? `~/${at.join("/")}` : "~");
const promptFor = (at: string[]) => `mohammad@alamehos:${pathLabel(at)}$`;

function listing(dir: Dir): string[] {
  const names = Object.keys(dir.children);
  const label = (n: string) => n + (dir.children[n].type === "dir" ? "/" : "");
  const hinted = names.some((n) => dir.children[n].hint);
  if (!hinted || dir === FS) return [names.map(label).join("   ")];
  return names.map((n) => `${label(n).padEnd(22)} ${dir.children[n].hint ?? ""}`);
}

const COMMANDS = ["help", "whoami", "ls", "cd", "pwd", "cat", "open", "play", "contact", "sudo", "clear", "date", "echo", "exit"];

const HELP = [
  "help                 this list",
  "whoami               who's this",
  "ls [dir] · cd <dir> · pwd",
  "cat <file>           e.g. cat projects/signease.txt",
  "./<app>.exe          run an app from ~/apps",
  "open <app>           e.g. open inventory",
  "play <chapter>       e.g. play iks",
  "contact              how to reach me",
  "sudo hire mohammad   you know you want to",
  "clear · date · echo · exit · Tab completes",
];

type Shell = { cwd: string[]; prev: string[]; setCwd: (at: string[]) => void };

function run(raw: string, sh: Shell, print: (l: Line[]) => void, clear: () => void): void {
  const input = raw.trim();
  const [cmd, ...args] = input.split(/\s+/);
  const arg = args.join(" ").toLowerCase();
  // "" would render as a zero-height line: use a non-breaking space so paragraph breaks show
  const out = (...t: string[]) => print(t.map((text) => ({ kind: "out" as const, text: text || " " })));
  const err = (text: string) => print([{ kind: "err", text }]);
  const g = useGame.getState();

  // ./inventory.exe, apps/terminal.exe …
  if (cmd && /\.exe$/i.test(cmd)) {
    const r = resolve(sh.cwd, cmd);
    if (r?.node.type === "file" && r.node.exec) return print([{ kind: "ok", text: r.node.exec() }]);
    return err(`${cmd}: No such file. Apps live in ~/apps`);
  }

  switch ((cmd ?? "").toLowerCase()) {
    case "":
      return;
    case "help":
      return out(...HELP);
    case "whoami":
      return out(`${profile.name}: ${profile.title}`, `📍 ${profile.location}`);
    case "pwd":
      return out(sh.cwd.length ? `/home/mohammad/${sh.cwd.join("/")}` : "/home/mohammad");
    case "cd": {
      const target = args[0] ?? "~";
      if (target === "-") {
        sh.setCwd(sh.prev);
        return out(pathLabel(sh.prev));
      }
      if (target === ".." && sh.cwd.length === 0) return out("You're already home. There's no place like it.");
      const r = resolve(sh.cwd, target);
      if (!r) return err(`cd: ${target}: No such file or directory`);
      if (r.node.type !== "dir") return err(`cd: ${target}: Not a directory`);
      sh.setCwd(r.at);
      return;
    }
    case "ls": {
      const target = args.find((a) => !a.startsWith("-")) ?? ".";
      const r = resolve(sh.cwd, target);
      if (!r) return err(`ls: ${target}: No such file or directory`);
      if (r.node.type === "file") return out(r.at[r.at.length - 1]);
      return out(...listing(r.node));
    }
    case "cat": {
      if (!args[0]) return err("cat: which file? Try ls");
      const r = resolve(sh.cwd, args[0]);
      if (!r) return err(`cat: ${args[0]}: No such file or directory`);
      if (r.node.type === "dir") return err(`cat: ${args[0]}: Is a directory. Try cd ${args[0]}`);
      return out(...r.node.read());
    }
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

/** Tab: complete a command name (first word) or a path (later words). */
function complete(value: string, cwd: string[]): { value: string; options?: string[] } {
  const words = value.split(" ");
  const last = words[words.length - 1];
  let options: string[];
  let prefix = "";
  if (words.length === 1 && !last.includes("/")) {
    options = COMMANDS.filter((c) => c.startsWith(last.toLowerCase()));
  } else {
    const slash = last.lastIndexOf("/");
    prefix = last.slice(0, slash + 1);
    const r = resolve(cwd, prefix || ".");
    if (!r || r.node.type !== "dir") return { value };
    const dir = r.node;
    const base = last.slice(slash + 1).toLowerCase();
    options = Object.keys(dir.children)
      .filter((n) => n.toLowerCase().startsWith(base) && (base.startsWith(".") || !n.startsWith(".")))
      .map((n) => n + (dir.children[n].type === "dir" ? "/" : ""));
  }
  if (options.length === 0) return { value };
  const head = words.slice(0, -1).join(" ") + (words.length > 1 ? " " : "");
  if (options.length === 1) {
    const done = options[0];
    return { value: head + prefix + done + (done.endsWith("/") ? "" : " ") };
  }
  let common = options[0];
  for (const o of options) while (!o.toLowerCase().startsWith(common.toLowerCase())) common = common.slice(0, -1);
  return { value: head + prefix + (common.length > last.length - prefix.length ? common : last.slice(prefix.length)), options };
}

/** Terminal (spec §11): a tiny shell over the same content, with a file system to cd around. */
export function Terminal() {
  const [lines, setLines] = useState<Line[]>([
    { kind: "out", text: "AlamehOS shell · type help and press Enter · try cd projects" },
  ]);
  const [cwd, setCwdState] = useState<string[]>([]);
  const prevCwd = useRef<string[]>([]);
  const setCwd = (at: string[]) => {
    prevCwd.current = cwd;
    setCwdState(at);
  };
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
    setLines((l) => [...l, { kind: "in", text: cmd, cwd: promptFor(cwd) }]);
    run(cmd, { cwd, prev: prevCwd.current, setCwd }, (more) => setLines((l) => [...l, ...more]), () => setLines([]));
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const c = complete(value, cwd);
      setValue(c.value);
      if (c.options) setLines((l) => [...l, { kind: "in", text: value, cwd: promptFor(cwd) }, { kind: "out", text: c.options!.join("   ") }]);
      return;
    }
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
            {l.kind === "in" && <span className="term__prompt">{l.cwd} </span>}
            {l.text}
          </div>
        ))}
        <form className="term__in" onSubmit={submit}>
          <label className="term__prompt" htmlFor="term-input">
            {promptFor(cwd)}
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
