import { createContext, useContext } from "react";
import type { OSLayout } from "./AlamehOS";

/** Lets apps render their monitor (1280×720) or mobile variant. */
export const OSLayoutContext = createContext<OSLayout>("monitor");
export const useOSLayoutMode = () => useContext(OSLayoutContext);
