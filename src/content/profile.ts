// Single source of truth for all text (spec §13).
// The 3D OS, the 2D fallback (M4) and SEO all read from here.
// Profile, chapters (Story Mode), items (Inventory), skills (Skill Tree), achievements.

export const profile = {
  name: "Mohammad Alameh",
  title: "Full-Stack Software Engineer · Co-Founder @ IKS",
  location: "Lebanon",
  email: "mohammadalameh376@gmail.com",
  phone: "+961 71-232-194",
  links: {
    linkedin: "https://linkedin.com/in/mohammad-alameh",
    github: "https://github.com/Alameh777",
  },
  /** Mohammad's own PDF in public/. Set undefined to show "coming soon". */
  resumeUrl: "/resume.pdf" as string | undefined,
  summary:
    "Full-stack software engineer and co-founder of Innovative Knowledge Solutions (IKS), building production web systems and applied AI tools with Laravel, React/TypeScript, and Python. Shipped a paid medical-records system end to end in 3 weeks. Experienced in REST API design, relational databases (MySQL, PostgreSQL), LLM integration, and computer vision (MediaPipe).",
};

export type Role = {
  role: string;
  org: string;
  place: string;
  start: string;
  end: string | "Present";
};

export type Quest = { name?: string; text: string; tags: string[] };

/**
 * Spec §13 sketches `role/org/place/start/end` on the chapter itself; Chapter 2 has two
 * jobs, so roles are a list here.
 */
export type Chapter = {
  id: string;
  order: number;
  /** "Prologue", "Chapter 1", … */
  label: string;
  title: string;
  tagline: string;
  roles: Role[];
  quests: Quest[];
  achievementIds: string[];
};

export const chapters: Chapter[] = [
  {
    id: "origin",
    order: 0,
    label: "Prologue",
    title: "The Origin",
    tagline: "Every player starts somewhere. Mine was Saida, a terminal, and too much coffee.",
    roles: [
      {
        role: "B.Sc. Computer Science",
        org: "Lebanese International University (LIU)",
        place: "Saida",
        start: "Oct 2022",
        end: "Jun 2025",
      },
    ],
    quests: [
      {
        name: "Training grounds",
        text: "Data Structures, Algorithms, Databases, Machine Learning, AI, Software Engineering, Operating Systems.",
        tags: ["Data Structures", "Algorithms", "Databases", "Machine Learning", "AI", "Software Engineering", "OS"],
      },
    ],
    achievementIds: [],
  },
  {
    id: "violet",
    order: 1,
    label: "Chapter 1",
    title: "First Contract",
    tagline: "Two months. Three side quests. Zero chill.",
    roles: [
      {
        role: "Software Engineering Intern",
        org: "Violet Programming",
        place: "Tyre",
        start: "Sep 2025",
        end: "Oct 2025",
      },
    ],
    quests: [
      {
        name: "The Forecaster",
        text: "Built a predictive inventory forecasting model for Aljawad Restaurants with >90% accuracy, cutting food waste and costs.",
        tags: ["Python", "Pandas", "Scikit-learn"],
      },
      {
        name: "The Archivist",
        text: "Full-stack salon management system, plus a migration pipeline importing 15+ years of historical data from SQL and Excel.",
        tags: ["Laravel", "MySQL", "Bootstrap", "Blade", "Data Pipelines"],
      },
      {
        name: "The Concierge",
        text: "AI resort chatbot with real-time booking.",
        tags: ["Next.js", "Supabase", "Gemini API"],
      },
    ],
    achievementIds: ["sharpshooter", "archaeologist"],
  },
  {
    id: "mentor",
    order: 2,
    label: "Chapter 2",
    title: "The Mentor Arc",
    tagline: "Leveling up others is the fastest way to level up yourself.",
    roles: [
      {
        role: "Computer Basics Educator",
        org: "Norwegian Refugee Council (NRC)",
        place: "Saida",
        start: "Jan 2026",
        end: "Mar 2026",
      },
      {
        role: "CS & Programming Educator",
        org: "South International School (SIS)",
        place: "Sarafand",
        start: "Oct 2026",
        end: "Present",
      },
    ],
    quests: [
      {
        name: "NRC",
        text: "Taught Microsoft Office fundamentals to youth participants, tracking engagement and learning outcomes.",
        tags: ["Teaching", "Microsoft Office"],
      },
      {
        name: "SIS",
        text: "Teach computing and programming to grades 1–12, from block-based logic to Python and web dev; design curriculum for 20 classes a week.",
        tags: ["Python", "Web Dev", "Curriculum Design"],
      },
    ],
    achievementIds: ["party-leader"],
  },
  {
    id: "iks",
    order: 3,
    label: "Chapter 3",
    title: "Boss Level: Founding IKS",
    tagline: "Three partners. One client. Three weeks on the clock.",
    roles: [
      {
        role: "Co-Founder & Software Engineer",
        org: "Innovative Knowledge Solutions",
        place: "Lebanon",
        start: "Oct 2026",
        end: "Present",
      },
    ],
    quests: [
      {
        name: "Found the guild",
        text: "Co-founded a software company with two partners; built and sold the first production system to a private medical practice, earning the company's first revenue.",
        tags: ["Entrepreneurship", "Laravel"],
      },
      {
        name: "Boss mechanic",
        text: "Replaced costly OCR with a barcode capture flow: the desktop generates a per-record barcode, the doctor scans it with any phone, and the photo attaches to the right record in real time. 10,000+ physical records digitized at zero tooling cost.",
        tags: ["Barcode flow", "Real-time sync", "Laravel"],
      },
      {
        name: "Speedrun",
        text: "Owned requirements, client demos and deployment: production in 3 weeks.",
        tags: ["Requirements", "Deployment"],
      },
    ],
    achievementIds: ["first-blood", "10k-club", "speedrunner"],
  },
  {
    id: "continued",
    order: 4,
    label: "Chapter 4",
    title: "To Be Continued…",
    // TODO(Mohammad): spec §18 open question: what are you looking for right now?
    tagline: "Currently open to: [roles / freelance / collaborations]. Want to join the party?",
    roles: [],
    quests: [],
    achievementIds: [],
  },
];

export const chapterById = (id: string) => chapters.find((c) => c.id === id);

// ── Inventory (spec §6) ──────────────────────────────────────────────────

export type Rarity = "rare" | "epic" | "legendary";

export type Item = {
  id: string;
  name: string;
  subtitle: string;
  year: number;
  rarity: Rarity;
  icon: string;
  stack: string[];
  description: string;
  /** Three short lines. TODO(Mohammad): drafted from the stack + description; check them. */
  howItWorks: string[];
  media?: { type: "image" | "video"; src: string; alt: string }[];
  demoUrl?: string;
  repoUrl?: string;
  /** Chapter the project belongs to, for cross-links. */
  chapterId?: string;
  /** Unlocked when the visitor inspects this item. */
  achievementIds?: string[];
};

// TODO(Mohammad): add screenshots / 5–10 s loops (media). Repo/demo links are in for the public repos;
// SignEase, the IKS system and the forecaster have no public repo (add repoUrl/demoUrl if they get one).
export const items: Item[] = [
  {
    id: "signease",
    name: "SignEase",
    subtitle: "Arabic Sign Language → Text",
    year: 2026,
    rarity: "legendary",
    icon: "🤟",
    stack: ["FastAPI", "MediaPipe", "Python", "React", "Laravel", "ML"],
    description:
      "Real-time Arabic sign recognition with MediaPipe pose tracking, and a live video capture UI for deaf and hard-of-hearing users.",
    howItWorks: [
      "A React UI captures live video from the camera.",
      "MediaPipe tracks hand and body landmarks; a Python ML model served by FastAPI turns them into signs.",
      "Recognized signs appear as Arabic text in real time.",
    ],
    achievementIds: ["accessibility-hero"],
  },
  {
    id: "iks-records",
    name: "IKS Medical Records System",
    subtitle: "Barcode-powered records digitization",
    year: 2026,
    rarity: "legendary",
    icon: "🗂️",
    stack: ["Laravel", "Barcode flow", "Real-time sync"],
    description:
      "Production system for a private medical practice: 10,000+ paper records digitized at zero tooling cost, live in 3 weeks. IKS's first revenue.",
    howItWorks: [
      "The desktop app generates a barcode for each patient record.",
      "The doctor scans it with any phone and photographs the paper record.",
      "The photo attaches to the right record in real time. No OCR needed.",
    ],
    chapterId: "iks",
  },
  {
    id: "sofretna",
    name: "Sofretna",
    subtitle: "AI Recipe Recommender",
    year: 2026,
    rarity: "epic",
    icon: "🍲",
    stack: ["React", "TypeScript", "Laravel", "MySQL", "Groq API"],
    description: "Turns the ingredients you have into personalized, LLM-powered recipe recommendations (LLaMA via Groq).",
    howItWorks: [
      "You enter the ingredients you have in a React + TypeScript app.",
      "A Laravel API asks a LLaMA model on Groq for recipes built around them.",
      "Recommendations come back personalized to you.",
    ],
    // TODO(Mohammad): matched by its README ("Fridge to Fork": AI recipes from your ingredients). Confirm it's Sofretna.
    repoUrl: "https://github.com/Alameh777/fridge-to-fork-",
  },
  {
    id: "fight-analytics",
    name: "Smart Fight Analytics",
    subtitle: "Fighter pose tracking + coach dashboard",
    year: 2026,
    rarity: "epic",
    icon: "🥊",
    stack: ["MediaPipe", "Flask", "React", "Laravel", "CV"],
    description: "Real-time fighter pose tracking, plus a coach dashboard to review annotated footage and strikes.",
    howItWorks: [
      "MediaPipe tracks each fighter's pose from video in real time.",
      "A Flask service turns the tracking into annotated footage and strike data.",
      "Coaches review it in a React + Laravel dashboard.",
    ],
    repoUrl: "https://github.com/Alameh777/-fight-analytics",
  },
  {
    id: "forecaster",
    name: "Aljawad Forecaster",
    subtitle: "Inventory forecasting model",
    year: 2025,
    rarity: "rare",
    icon: "📈",
    stack: ["Python", "Pandas", "Scikit-learn"],
    description: ">90% accurate inventory forecasting for Aljawad Restaurants, cutting food waste and costs.",
    howItWorks: [
      "Historical sales and inventory data is cleaned and shaped with Pandas.",
      "A Scikit-learn model learns demand and predicts what each item will need.",
      "Forecasts hit >90% accuracy, so the kitchen wastes less.",
    ],
    chapterId: "violet",
  },
  {
    id: "resort-chatbot",
    name: "Resort Chatbot",
    subtitle: "AI booking assistant",
    year: 2025,
    rarity: "rare",
    icon: "🏝️",
    stack: ["Next.js", "Supabase", "Gemini API"],
    description: "AI resort concierge that answers guests and books stays in real time.",
    howItWorks: [
      "Guests chat with the concierge in a Next.js app.",
      "Google Gemini answers their questions about the resort.",
      "Bookings land in Supabase in real time.",
    ],
    chapterId: "violet",
    demoUrl: "https://resort-chatbot.vercel.app",
    repoUrl: "https://github.com/Alameh777/ResortChatbot",
  },
];

export const itemById = (id: string) => items.find((i) => i.id === id);

// ── Skill Tree (spec §7) ─────────────────────────────────────────────────

export type BranchId = "languages" | "data" | "frameworks" | "tools";

export const branches: { id: BranchId; label: string; icon: string; skills: string[] }[] = [
  { id: "languages", label: "Languages", icon: "🗡️", skills: ["Python", "SQL", "PHP", "JavaScript", "TypeScript", "Java", "HTML/CSS"] },
  {
    id: "data", label: "Data & ML", icon: "🧠",
    skills: ["Scikit-learn", "Pandas", "NumPy", "TensorFlow", "NLP", "Feature Engineering", "Data Pipelines"],
  },
  {
    id: "frameworks", label: "Frameworks & DBs", icon: "🏰",
    skills: ["Laravel", "React", "FastAPI", "Flask", "Next.js", "MySQL", "PostgreSQL", "Supabase", "Firebase"],
  },
  {
    id: "tools", label: "Tools & Concepts", icon: "🛠️",
    skills: ["Git", "GitHub", "Claude Code", "Groq API", "MediaPipe", "REST APIs", "Agile", "Prompt Engineering"],
  },
];

/**
 * Using X necessarily means using Y (Y is part of X), so a project tagged X also counts for Y.
 * Kept to hard facts, no "probably also used" guesses.
 */
const IMPLIES: Record<string, string[]> = {
  Laravel: ["PHP"],
  Blade: ["PHP", "HTML/CSS"],
  Bootstrap: ["HTML/CSS"],
  MySQL: ["SQL"],
  PostgreSQL: ["SQL"],
  Supabase: ["PostgreSQL"],
  "Next.js": ["React"],
  React: ["JavaScript"],
  TypeScript: ["JavaScript"],
  Pandas: ["Python"],
  "Scikit-learn": ["Python"],
  FastAPI: ["Python"],
  Flask: ["Python"],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#]/g, "");

function expand(tags: string[]) {
  const out = new Set<string>();
  const add = (t: string) => {
    if (out.has(norm(t))) return;
    out.add(norm(t));
    (IMPLIES[t] ?? []).forEach(add);
  };
  tags.forEach(add);
  return out;
}

export type Usage = { items: Item[]; chapters: Chapter[] };

/** "Used in": computed from items[].stack and chapter quest tags, so it can't drift from the data. */
export const usage: Record<string, Usage> = Object.fromEntries(
  branches.flatMap((b) =>
    b.skills.map((skill) => {
      const key = norm(skill);
      const u: Usage = {
        items: items.filter((i) => expand(i.stack).has(key)),
        chapters: chapters.filter((c) => expand(c.quests.flatMap((q) => q.tags)).has(key)),
      };
      return [skill, u];
    })
  )
);

/** The skill-tree node a tag points to, if any (makes chips clickable). */
export const skillForTag = (tag: string) => branches.flatMap((b) => b.skills).find((s) => norm(s) === norm(tag));

// ── Achievements (spec §8). The wall + unlock toasts arrive in M6. ───────

export type Achievement = { id: string; icon: string; title: string; description: string; visitor?: boolean };

export const achievements: Achievement[] = [
  { id: "first-blood", icon: "💰", title: "First Blood", description: "Generated IKS's first revenue" },
  { id: "10k-club", icon: "📦", title: "10K Club", description: "10,000+ records digitized at zero tooling cost" },
  { id: "speedrunner", icon: "⚡", title: "Speedrunner", description: "Requirements → production in 3 weeks" },
  { id: "sharpshooter", icon: "🎯", title: "Sharpshooter", description: ">90% forecast accuracy" },
  { id: "archaeologist", icon: "🏛️", title: "Archaeologist", description: "Migrated 15+ years of legacy data" },
  { id: "party-leader", icon: "🧑‍🏫", title: "Party Leader", description: "Teaching 20 classes a week, grades 1–12" },
  { id: "accessibility-hero", icon: "🤟", title: "Accessibility Hero", description: "Built Arabic sign-language-to-text" },
  { id: "explorer", icon: "🧭", title: "Explorer", description: "Opened every app", visitor: true },
  { id: "completionist", icon: "📖", title: "Completionist", description: "Visited every chapter", visitor: true },
  { id: "secret-finder", icon: "🔍", title: "Secret Finder", description: "Found an easter egg", visitor: true },
  { id: "caffeine-addict", icon: "☕", title: "Caffeine Addict", description: "Clicked the mug five times", visitor: true },
  { id: "party-mode", icon: "🕺", title: "Up Up Down Down", description: "Entered the Konami code", visitor: true },
];

export const achievementById = (id: string) => achievements.find((a) => a.id === id);
