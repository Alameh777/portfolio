import { useState, type FormEvent } from "react";
import { profile } from "../../content/profile";

/**
 * Contact (spec §4 Multiplayer, "invite to party"). No backend: the form composes an email
 * in the visitor's mail app, and every channel is also a plain link.
 */
export function Multiplayer() {
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the address is visible anyway */
    }
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const from = String(f.get("email") ?? "").trim();
    const msg = String(f.get("message") ?? "").trim();
    const subject = `Party invite from ${name || "a visitor"}`;
    const body = `${msg}\n\n— ${name}${from ? ` (${from})` : ""}`;
    window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  const tel = profile.phone.replace(/[^+\d]/g, "");

  return (
    <div className="os-mp">
      <header className="os-mp__head">
        <p className="os-kicker">Invite to party</p>
        <p className="os-mp__sub">Hiring, a freelance gig, or just want to talk shop? Send an invite.</p>
      </header>

      <div className="os-mp__party" aria-hidden>
        <div className="os-mp__slot is-on">
          <img src={`${import.meta.env.BASE_URL}images/portrait.webp`} alt="" />
          <span>
            <small>P1</small> Mohammad
          </span>
          <i className="os-mp__status">● ready</i>
        </div>
        <div className="os-mp__slot">
          <span className="os-mp__empty">?</span>
          <span>
            <small>P2</small> You
          </span>
          <i className="os-mp__status blink-soft">press START to join</i>
        </div>
      </div>

      <ul className="os-mp__links">
        <li className="os-mp__link">
          <a href={`mailto:${profile.email}`}>
            <span aria-hidden>✉</span> {profile.email}
          </a>
          <button className="os-mp__copy" onClick={copy}>
            {copied ? "Copied!" : "Copy"}
          </button>
        </li>
        <li className="os-mp__link">
          <a href={profile.links.linkedin} target="_blank" rel="noreferrer">
            <span aria-hidden>in</span> LinkedIn
          </a>
        </li>
        <li className="os-mp__link">
          <a href={profile.links.github} target="_blank" rel="noreferrer">
            <span aria-hidden>⌥</span> GitHub
          </a>
        </li>
        <li className="os-mp__link">
          <a href={`tel:${tel}`}>
            <span aria-hidden>☎</span> {profile.phone}
          </a>
        </li>
      </ul>

      <form className="os-mp__form" onSubmit={onSubmit}>
        <label>
          <span>Your name</span>
          <input name="name" required autoComplete="name" />
        </label>
        <label>
          <span>Your email</span>
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label className="os-mp__msg">
          <span>Message</span>
          <textarea name="message" required rows={3} />
        </label>
        <div className="os-mp__send">
          <button className="os-btn os-btn--gold" type="submit">
            ✉ Send invite
          </button>
          <small aria-live="polite">{sent ? "Your email app should be open now. If not, copy my address above." : "Opens your email app."}</small>
        </div>
      </form>
    </div>
  );
}
