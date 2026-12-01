import { useState } from "react";
import { unlock } from "../../lib/achievements";
import { ui } from "../../lib/audio";

const FILES = [
  { id: "old", name: "old_portfolio.html", icon: "🌐", size: "4 KB", when: "2019" },
  { id: "psd", name: "logo_final_FINAL_v3.psd", icon: "🖼️", size: "48 MB", when: "2021" },
  { id: "txt", name: "todo.txt", icon: "📝", size: "1 KB", when: "today" },
] as const;

/** The deliberately terrible 2005-style homepage (spec §11). Every crime is intentional. */
function OldPortfolio({ onBack }: { onBack: () => void }) {
  return (
    <div className="y2k">
      <button className="y2k__back" onClick={onBack}>
        ← back to Recycle Bin
      </button>
      <div className="y2k__marquee" aria-hidden>
        <span>★ WeLcOmE tO mOhAmMaD's HoMePaGe!!! ★ ThAnKs FoR sToPpInG bY ★ SiGn My GuEsTbOoK ★</span>
      </div>
      <h1 className="y2k__title">~*~ MoHaMmAd'S PlAcE ~*~</h1>
      <p className="y2k__blink">🚧 UNDER CONSTRUCTION 🚧</p>
      <table className="y2k__table">
        <tbody>
          <tr>
            <td>
              <b>ABOUT ME:</b>
              <br />i like computers and coffee. i made this page in notepad!!
              <br />
              <br />
              <b>MY SKILLS:</b>
              <br />HTML (expert) · FrontPage · MS Paint · clicking things
            </td>
            <td className="y2k__side">
              <p>🔥 HOT LINKS 🔥</p>
              <p>
                <u>my friends</u>
                <br />
                <u>cool gifs</u>
                <br />
                <u>webring ⇄</u>
              </p>
            </td>
          </tr>
        </tbody>
      </table>
      <hr className="y2k__hr" />
      <p className="y2k__counter">
        You are visitor #<span>000042</span>
      </p>
      <p className="y2k__small">Best viewed in Internet Explorer 6 at 800×600. © 2005 mohammad. no copy plz.</p>
    </div>
  );
}

/** Recycle Bin (spec §11). */
export function RecycleBin() {
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const openFile = (id: string) => {
    ui.select();
    if (id === "old") {
      unlock("secret-finder");
      setOpen("old");
    } else if (id === "psd") setNote("This file is too embarrassing to open. Some logos are better left deleted.");
    else setNote("todo.txt: 1. ship portfolio ✓  2. get hired  3. sleep");
  };

  if (open === "old") return <OldPortfolio onBack={() => setOpen(null)} />;

  return (
    <div className="bin">
      <p className="os-kicker">Deleted items · {FILES.length}</p>
      <ul className="bin__list">
        {FILES.map((f) => (
          <li key={f.id}>
            <button className="bin__file" onDoubleClick={() => openFile(f.id)} onClick={(e) => e.detail === 0 && openFile(f.id)}>
              <span className="bin__icon" aria-hidden>
                {f.icon}
              </span>
              <span className="bin__name">{f.name}</span>
              <span className="bin__meta">
                {f.size} · deleted {f.when}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="bin__note" aria-live="polite">
        {note || "Double-click a file to open it."}
      </p>
    </div>
  );
}
