import { APPS, type AppId } from "../apps";

/** Stand-in body for apps whose content arrives in a later milestone. */
export function Placeholder({ id }: { id: AppId }) {
  const app = APPS[id];
  return (
    <div className="os-placeholder">
      <div className="os-placeholder__icon" aria-hidden>
        {app.icon}
      </div>
      <p className="os-kicker">{app.metaphor}</p>
      <p className="os-placeholder__text">{app.arrives}</p>
      <p className="os-loading" aria-hidden>
        LOADING SAVE DATA<span className="os-dots" />
      </p>
    </div>
  );
}
