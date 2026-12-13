// Speed check: times how long each screen takes to appear, in a real browser, against whatever
// data is in the database. Run tests/speed-seed.sql first for a year of data for 50 students.
// Run with: npm run build && node tests/speed.mjs
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { loadEnv } from "./env.mjs";

const env = loadEnv();
const PORT = 3112;
const BASE = `http://localhost:${PORT}`;
const server = spawn("npx", ["next", "start", "-p", String(PORT)], { stdio: "ignore", detached: true });
const stop = () => { try { process.kill(-server.pid); } catch {} };
process.on("exit", stop);
for (let i = 0; i < 60; i++) {
  try { await fetch(`${BASE}/login`); break; } catch { await new Promise((r) => setTimeout(r, 500)); }
}

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-GB" })).newPage();
const signIn = async (name) => {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email or username").fill(name);
  await page.getByLabel("Password", { exact: true }).fill(env.DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
};
/** Time from asking for a screen until its content (not just its frame) has finished loading. */
const settle = async () => {
  await page.locator("[aria-busy=true]").first().waitFor({ state: "detached" });
  await page.waitForLoadState("networkidle");
};
const results = [];
const time = async (label, go) => {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const start = Date.now();
    await go();
    await settle();
    runs.push(Date.now() - start);
  }
  results.push({ screen: label, "fastest ms": Math.min(...runs), "slowest ms": Math.max(...runs) });
};

await signIn("tutor@sample.example");
await page.waitForURL(`${BASE}/tutor/students`);
await settle();
const menu = page.getByRole("navigation", { name: "Main menu" });
for (const section of ["Schedule", "Messages", "Assignments", "Videos", "Mock tests", "Invoices", "Settings", "Students"]) {
  // By the menu, as she would: this is the "switching between screens" she asked to be instant.
  await time(`menu: ${section}`, async () => {
    await menu.getByRole("link", { name: section }).click();
    await page.getByRole("heading", { name: section, level: 1 }).waitFor();
  });
}
await time("Assignments, given to students", () => page.goto(`${BASE}/tutor/assignments?show=sent`));
await time("Invoices, a full month", () => page.goto(`${BASE}/tutor/invoices?month=2026-06`));
await time("Schedule, a full month", () => page.goto(`${BASE}/tutor/schedule?month=2026-06`));
await page.goto(`${BASE}/tutor/students`);
await settle();
const first = await page.locator("a[href^='/tutor/students/']").filter({ hasText: /Loadtest|Rowan/ }).first().getAttribute("href");
await time("One student's page", () => page.goto(`${BASE}${first}`));
await page.getByRole("button", { name: "Sign out" }).first().click();
await page.waitForURL(`${BASE}/login`);
await signIn("hazel.oakley@sample.example");
await page.waitForURL(`${BASE}/home`);
await time("Family home", () => page.goto(`${BASE}/home`));

console.table(results);
await browser.close();
stop();
