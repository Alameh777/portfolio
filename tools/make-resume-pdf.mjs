// Prints the built /resume/ page (its print stylesheet) to public/resume.pdf.
// Usage: npm run build && npx vite preview --port 4173 (in another terminal), then: npm run resume:pdf
// Needs Chrome or Edge installed; set CHROME_PATH to point at another Chromium browser.
// Won't replace an existing public/resume.pdf (it may be your hand-made one) unless you pass --force.
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const out = new URL("../public/resume.pdf", import.meta.url);
const force = process.argv.includes("--force");
if (existsSync(out) && !force) {
  console.error("public/resume.pdf already exists (your own PDF?). Re-run with --force to replace it.");
  process.exit(1);
}

const candidates = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const executablePath = candidates.find((p) => existsSync(p));
if (!executablePath) throw new Error("No Chrome/Edge found. Set CHROME_PATH.");

const url = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "http://localhost:4173/resume/";
const browser = await puppeteer.launch({ executablePath, headless: true });
const page = await browser.newPage();
await page.goto(url, { waitUntil: "networkidle0" });
await page.pdf({
  path: out,
  format: "A4",
  printBackground: true,
  margin: { top: "14mm", bottom: "14mm", left: "14mm", right: "14mm" },
});
await browser.close();
console.log("wrote public/resume.pdf from", url);
