// Dev only: in production this page is prerendered to static HTML and this script is removed.
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "./resume.css";
import { ResumePage } from "./ResumePage";

const el = document.getElementById("resume")!;
if (import.meta.env.DEV && el.children.length === 0) {
  // synchronous, so the inline note script (DOMContentLoaded) finds the rendered markup
  flushSync(() => createRoot(el).render(<ResumePage />));
}
