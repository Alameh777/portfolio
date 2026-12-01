import { useEffect } from "react";
import { useGame } from "../store/useGame";
import { unlock } from "./achievements";
import { chime } from "./audio";
import { consumedEvents } from "./input";

/** ↑↑↓↓←→←→BA (spec §11) → party mode: fairy lights and RGB cycle colors, I wave, the OS dances. */
const CODE = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
export const PARTY_MS = 12_000;

export function startParty() {
  const until = Date.now() + PARTY_MS;
  useGame.setState({ partyUntil: until });
  // end it with a store change, so everything listening re-renders
  setTimeout(() => {
    if (useGame.getState().partyUntil === until) useGame.setState({ partyUntil: 0 });
  }, PARTY_MS);
  unlock("party-mode");
  chime();
}

export const isParty = () => Date.now() < useGame.getState().partyUntil;

/** Mount once. */
export function useKonami() {
  useEffect(() => {
    let i = 0;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const matched = k === CODE[i];
      i = matched ? i + 1 : k === CODE[0] ? 1 : 0;
      // the B and A that finish a typed code aren't "press any key" on the title screen
      if (matched && i > 8) consumedEvents.add(e);
      if (i === CODE.length) {
        i = 0;
        startParty();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}
