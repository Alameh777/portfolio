import { lazy, Suspense } from "react";
import { Experience } from "./scene/Experience";
import { BootScreen } from "./ui/BootScreen";
import { TitleOverlay } from "./ui/TitleOverlay";
import { OSOverlay } from "./os/OSOverlay";
import { CornerButtons } from "./ui/CornerButtons";
import { PerfToast } from "./ui/PerfToast";
import { Fader } from "./ui/Fader";
import { useGlobalKeys } from "./lib/input";
import { useHashRouter } from "./lib/router";
import { useAchievementTriggers } from "./lib/achievements";
import { useSound } from "./lib/useSound";
import { useKonami } from "./lib/konami";
import { AchievementToast } from "./ui/AchievementToast";

// Leva camera panel: dev only, tree-shaken out of production builds
const DevControls = import.meta.env.DEV ? lazy(() => import("./scene/DevControls")) : null;

export default function App() {
  useGlobalKeys();
  useHashRouter();
  useAchievementTriggers();
  useSound();
  useKonami();
  return (
    <>
      <Experience />
      <TitleOverlay />
      <OSOverlay />
      <Fader />
      <BootScreen />
      <CornerButtons />
      <PerfToast />
      <AchievementToast />
      {DevControls && (
        <Suspense fallback={null}>
          <DevControls />
        </Suspense>
      )}
    </>
  );
}
