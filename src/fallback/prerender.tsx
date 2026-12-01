// Loaded at build time only (vite.config.ts → prerender plugin), never shipped to the browser.
import { renderToStaticMarkup } from "react-dom/server";
import { ResumePage } from "./ResumePage";
export { personJsonLd } from "../content/seo";

export const renderResume = () => renderToStaticMarkup(<ResumePage />);
