// Renders the real Fluent Converter UI with demo data in headless Chromium and saves screenshots/.
// Setup (one-off, not part of the app's dependencies):  npm i -D puppeteer-core @sparticuz/chromium
// Run:  pnpm exec vite --config scripts/screenshots/vite.config.ts   (terminal 1)
//       node scripts/screenshots/capture.mjs                           (terminal 2)
import puppeteer from "puppeteer-core";
import chromium from "@sparticuz/chromium";
import { mkdirSync } from "node:fs";

const out = new URL("../../screenshots/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
mkdirSync(out, { recursive: true });
const scenes = [["overview", "01-overview"], ["image", "02-image-converter"], ["components", "03-components"], ["office", "04-office-light"]];
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: "shell" });
for (const [scene, file] of scenes) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 });
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scene === "office" ? "light" : "dark" }]);
  await page.goto(`http://localhost:5199/?scene=${scene}`, { waitUntil: "networkidle0" });
  // stand-in for the Windows 11 Mica material that only exists in the real window
  await page.addStyleTag({ content: scene === "office"
    ? "html{background:linear-gradient(135deg,#e7eef7,#f3f3f3 55%,#efe9f5)}"
    : "html{background:linear-gradient(135deg,#1b2735,#202020 55%,#241f2d)}" });
  await new Promise((r) => setTimeout(r, 1800));
  await page.screenshot({ path: `${out}${file}.png` });
  await page.close();
}
await browser.close();
