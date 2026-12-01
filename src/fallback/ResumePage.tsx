import { achievements, branches, chapters, items, profile, usage } from "../content/profile";

const BASE = import.meta.env.BASE_URL;

const NOTES = {
  "no-webgl": "Your browser couldn't start the 3D version, so you're on the fast one. Same content, no loading screen.",
  "slow-gpu": "Your device would run the 3D version at a crawl, so you're on the fast one. Same content, no loading screen.",
};

const experience = chapters
  .filter((c) => c.order > 0 && c.roles.length > 0)
  .sort((a, b) => b.order - a.order);
const education = chapters.filter((c) => c.order === 0);
const highlights = achievements.filter((a) => !a.visitor);

/**
 * The plain, fast 2D version (spec §12): same content as the OS, no three.js.
 * Prerendered to static HTML at build time, so in production it ships with zero JavaScript.
 * System fonts only and no emoji: on slow phones, web-font loading and emoji-font fallback were
 * most of the page's blocking time (Lighthouse 73 → 93+).
 */
export function ResumePage() {
  const tel = profile.phone.replace(/[^+\d]/g, "");
  return (
    <div className="r">
      {/* filled by a tiny inline script when we were sent here by the WebGL check */}
      <div id="fallback-note" className="r-note" role="status" hidden data-no-webgl={NOTES["no-webgl"]} data-slow-gpu={NOTES["slow-gpu"]}>
        <p data-msg />
        <a href={`${BASE}?force3d`}>Try the 3D version anyway →</a>
      </div>

      <header className="r-head">
        <div className="r-id">
          <img className="r-id__img" src={`${BASE}images/portrait.webp`} alt="" width={88} height={109} />
          <div>
            <p className="r-kicker">Portfolio · fast version</p>
            <h1 className="r-name">{profile.name}</h1>
            <p className="r-title">{profile.title}</p>
          </div>
        </div>

        <ul className="r-contact" aria-label="Contact">
          <li>{profile.location}</li>
          <li>
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
          </li>
          <li>
            <a href={`tel:${tel}`}>{profile.phone}</a>
          </li>
          <li>
            <a href={profile.links.linkedin}>LinkedIn</a>
          </li>
          <li>
            <a href={profile.links.github}>GitHub</a>
          </li>
        </ul>

        <div className="r-actions">
          {profile.resumeUrl && (
            <a className="r-btn r-btn--gold" href={profile.resumeUrl} download>
              Download PDF
            </a>
          )}
          <a className="r-btn" href={BASE}>
            Play the 3D version →
          </a>
        </div>
      </header>

      <main>
        <section className="r-sec" aria-labelledby="about">
          <h2 id="about" className="r-h2">
            About
          </h2>
          <p className="r-lead">{profile.summary}</p>
        </section>

        <section className="r-sec" aria-labelledby="highlights">
          <h2 id="highlights" className="r-h2">
            Highlights
          </h2>
          <ul className="r-highlights">
            {highlights.map((a) => (
              <li key={a.id}>{a.description}</li>
            ))}
          </ul>
        </section>

        <section className="r-sec" aria-labelledby="experience">
          <h2 id="experience" className="r-h2">
            Experience
          </h2>
          {experience.map((c) => (
            <article key={c.id} className="r-job">
              {/* newest role first, like the rest of the resume */}
              {[...c.roles].reverse().map((r) => (
                <header key={r.org + r.role} className="r-job__head">
                  <h3 className="r-job__role">{r.role}</h3>
                  <p className="r-job__org">
                    {r.org} · {r.place}
                  </p>
                  <p className="r-job__when">
                    {r.start} – {r.end}
                  </p>
                </header>
              ))}
              <p className="r-job__tagline">“{c.tagline}”</p>
              <ul className="r-job__points">
                {c.quests.map((q) => (
                  <li key={q.text}>
                    {q.name && <strong>{q.name}. </strong>}
                    {q.text}
                    <span className="r-tags">{q.tags.join(" · ")}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <section className="r-sec" aria-labelledby="projects">
          <h2 id="projects" className="r-h2">
            Projects
          </h2>
          <ul className="r-projects">
            {items.map((it) => (
              <li key={it.id} className={`r-project r-project--${it.rarity}`}>
                <h3 className="r-project__name">{it.name}</h3>
                <p className="r-project__sub">
                  {it.subtitle} · {it.year}
                </p>
                <p>{it.description}</p>
                <p className="r-tags">{it.stack.join(" · ")}</p>
                {(it.demoUrl || it.repoUrl) && (
                  <p className="r-project__links">
                    {it.demoUrl && <a href={it.demoUrl}>Live demo</a>}
                    {it.repoUrl && <a href={it.repoUrl}>Code</a>}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="r-sec" aria-labelledby="skills">
          <h2 id="skills" className="r-h2">
            Skills
          </h2>
          <dl className="r-skills">
            {branches.map((b) => (
              <div key={b.id}>
                <dt>{b.label}</dt>
                <dd>
                  {b.skills.map((s, i) => {
                    const used = usage[s].items.length + usage[s].chapters.length > 0;
                    return (
                      <span key={s}>
                        {used ? <strong>{s}</strong> : s}
                        {i < b.skills.length - 1 ? " · " : ""}
                      </span>
                    );
                  })}
                </dd>
              </div>
            ))}
          </dl>
          <p className="r-fine">Bold: used in a listed project or role.</p>
        </section>

        <section className="r-sec" aria-labelledby="education">
          <h2 id="education" className="r-h2">
            Education
          </h2>
          {education.map((c) =>
            c.roles.map((r) => (
              <article key={r.org} className="r-job">
                <header className="r-job__head">
                  <h3 className="r-job__role">{r.role}</h3>
                  <p className="r-job__org">
                    {r.org} · {r.place}
                  </p>
                  <p className="r-job__when">
                    {r.start} – {r.end}
                  </p>
                </header>
                <ul className="r-job__points">
                  {c.quests.map((q) => (
                    <li key={q.text}>
                      {q.name && <strong>{q.name}: </strong>}
                      {q.text}
                    </li>
                  ))}
                </ul>
              </article>
            ))
          )}
        </section>
      </main>

      <footer className="r-foot">
        <p>
          This is the fast version of an interactive 3D portfolio. <a href={BASE}>Press start →</a>
        </p>
      </footer>
    </div>
  );
}
