import { achievements, chapters, items } from "../../content/profile";
import { useAchievements } from "../../lib/achievements";

const fmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

/** Where a locked career achievement is earned, straight from the data. */
function hint(id: string) {
  const c = chapters.find((x) => x.achievementIds.includes(id));
  if (c) return `${c.label}`;
  if (items.some((i) => i.achievementIds?.includes(id))) return "Inventory";
  return "Locked";
}

/** The trophy wall (spec §8). Career wins stay readable even before they're "unlocked". */
export function Achievements() {
  const unlocked = useAchievements((s) => s.unlocked);
  const career = achievements.filter((a) => !a.visitor);
  const visitor = achievements.filter((a) => a.visitor);
  const total = achievements.length;
  const got = achievements.filter((a) => unlocked[a.id]).length;

  const card = (a: (typeof achievements)[number]) => {
    const at = unlocked[a.id];
    return (
      <li key={a.id} className={`os-ach ${at ? "is-on" : ""}`}>
        <span className="os-ach__icon" aria-hidden>
          {at || !a.visitor ? a.icon : "🔒"}
        </span>
        <span className="os-ach__text">
          <strong>{a.title}</strong>
          <span>{a.description}</span>
        </span>
        <small className="os-ach__when">{at ? fmt.format(at) : a.visitor ? "Locked" : hint(a.id)}</small>
      </li>
    );
  };

  return (
    <div className="os-achs">
      <header className="os-achs__head">
        <p className="os-kicker">Trophies</p>
        <p className="os-achs__count">
          <strong>{got}</strong> / {total} unlocked
        </p>
        <div className="os-achs__bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={got}>
          <i style={{ width: `${(got / total) * 100}%` }} />
        </div>
      </header>
      <h3 className="os-chapter__h">Career</h3>
      <ul className="os-achs__list">{career.map(card)}</ul>
      <h3 className="os-chapter__h">Yours (this browser)</h3>
      <ul className="os-achs__list">{visitor.map(card)}</ul>
      <button className="os-sk__clear" onClick={() => useAchievements.getState().resetVisitor()}>
        ↺ Reset progress
      </button>
    </div>
  );
}
