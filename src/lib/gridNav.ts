// Arrow-key focus movement across any grid of elements, using their real on-screen positions.

export type Dir = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

/** Nearest icon in the pressed direction, measured from the real layout (works for any grid). */
export function neighbour(from: HTMLElement, all: HTMLElement[], dir: Dir) {
  const a = from.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const el of all) {
    if (el === from) continue;
    const b = el.getBoundingClientRect();
    const dx = b.left + b.width / 2 - ax;
    const dy = b.top + b.height / 2 - ay;
    const [main, cross] =
      dir === "ArrowRight" ? [dx, dy] : dir === "ArrowLeft" ? [-dx, dy] : dir === "ArrowDown" ? [dy, dx] : [-dy, dx];
    if (main <= 1) continue;
    const score = main + Math.abs(cross) * 2;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

/** Move focus among `selector` elements inside `root` for an arrow key. Returns true if handled. */
export function arrowFocus(e: { key: string; preventDefault(): void; target: EventTarget | null }, root: HTMLElement | null, selector: string) {
  if (!root || !e.key.startsWith("Arrow")) return false;
  const from = (e.target as HTMLElement).closest<HTMLElement>(selector);
  if (!from) return false;
  e.preventDefault();
  neighbour(from, [...root.querySelectorAll<HTMLElement>(selector)], e.key as Dir)?.focus();
  return true;
}
