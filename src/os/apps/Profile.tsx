import { achievements, branches, chapters, items, profile } from "../../content/profile";
import { useGame } from "../../store/useGame";

const [klass, guild] = profile.title.split(" · ");

/** Current roles = roles that run to "Present". */
const activeQuests = chapters.flatMap((c) => c.roles.filter((r) => r.end === "Present").map((r) => ({ ...r, chapter: c })));

const STATS = [
  { label: "Chapters", value: chapters.length, app: "story" as const },
  { label: "Projects", value: items.length, app: "inventory" as const },
  { label: "Skills", value: branches.reduce((n, b) => n + b.skills.length, 0), app: "skills" as const },
  { label: "Trophies", value: achievements.filter((a) => !a.visitor).length, app: "achievements" as const },
];

/** Character sheet (spec §4 Player Profile): about me + resume download. */
export function Profile() {
  const g = useGame.getState;
  return (
    <div className="os-prof">
      <aside className="os-prof__card">
        <div className="os-prof__portrait">
          <img src={`${import.meta.env.BASE_URL}images/portrait.webp`} alt="" width={170} height={210} />
          <span className="os-prof__lvl" aria-hidden>
            P1
          </span>
        </div>
        <h3 className="os-prof__name">{profile.name}</h3>
        <p className="os-prof__class">{klass}</p>
        {profile.resumeUrl ? (
          <a className="os-btn os-btn--gold os-btn--big os-prof__resume" href={profile.resumeUrl} download>
            📄 Resume (PDF)
          </a>
        ) : (
          <button className="os-btn os-btn--big os-prof__resume" disabled title="Resume PDF coming soon">
            📄 Resume · soon
          </button>
        )}
        <ul className="os-prof__links">
          <li>
            <a className="os-btn" href={profile.links.linkedin} target="_blank" rel="noreferrer">
              in LinkedIn
            </a>
          </li>
          <li>
            <a className="os-btn" href={profile.links.github} target="_blank" rel="noreferrer">
              ⌥ GitHub
            </a>
          </li>
          <li>
            <a className="os-btn" href={`mailto:${profile.email}`}>
              ✉ Email
            </a>
          </li>
        </ul>
      </aside>

      <div className="os-prof__sheet">
        <p className="os-kicker">Character sheet</p>
        <dl className="os-prof__attrs">
          <div>
            <dt>Class</dt>
            <dd>{klass}</dd>
          </div>
          {guild && (
            <div>
              <dt>Guild</dt>
              <dd>{guild.replace("@", "at")}</dd>
            </div>
          )}
          <div>
            <dt>Home base</dt>
            <dd>📍 {profile.location}</dd>
          </div>
          <div>
            <dt>Active quests</dt>
            <dd>
              {activeQuests.map((q) => (
                <button key={q.org} className="os-prof__quest" onClick={() => g().openChapter(q.chapter.id)}>
                  {q.role} · {q.org}
                </button>
              ))}
            </dd>
          </div>
        </dl>

        <ul className="os-prof__stats">
          {STATS.map((s) => (
            <li key={s.label}>
              <button onClick={() => g().openApp(s.app)}>
                <strong>{s.value}</strong>
                <span>{s.label}</span>
              </button>
            </li>
          ))}
        </ul>

        <h4 className="os-chapter__h">About</h4>
        <p className="os-prof__about">{profile.summary}</p>

        <div className="os-prof__actions">
          <button className="os-btn" onClick={() => g().openApp("multiplayer")}>
            📡 Invite to party
          </button>
        </div>
      </div>
    </div>
  );
}
