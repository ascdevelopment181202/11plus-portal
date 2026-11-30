// End-to-end walkthrough in a real browser, at desktop and phone sizes.
// Run with: npm run build && npm run test:e2e   (starts the app itself)
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { loadEnv } from "./env.mjs";

const env = loadEnv();
const PORT = 3111;
const BASE = `http://localhost:${PORT}`;
const sizes = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const MENU = ["Students", "Schedule", "Assignments", "Videos", "Mock tests", "Invoices", "Settings"];
const BANNED = ["Overview", "Progress", "Updates", "issue"];

const server = spawn("npx", ["next", "start", "-p", String(PORT)], { stdio: "ignore", detached: true });
const stop = () => { try { process.kill(-server.pid); } catch {} };
process.on("exit", stop);

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { await fetch(`${BASE}/login`); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error("App did not start");
}

async function signIn(page, name, password = env.DEMO_PASSWORD) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email or username").fill(name);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function run(label, size) {
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const problems = [];
  const context = async () => {
    const ctx = await browser.newContext({ viewport: size });
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) => {
      // Prefetches cancelled by a navigation are expected.
      if (r.failure()?.errorText !== "net::ERR_ABORTED") problems.push(`failed: ${r.url()}`);
    });
    return { ctx, page };
  };
  const shot = (page, name) => page.screenshot({ path: `tests/screens/${label}-${name}.png`, fullPage: true });
  const noOverflow = async (page, where) => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 0, `${label} ${where}: horizontal overflow of ${over}px`);
  };

  // Not signed in: every address leads to the sign-in screen.
  {
    const { ctx, page } = await context();
    await page.goto(`${BASE}/tutor/students`);
    await page.waitForURL(`${BASE}/login`);
    await shot(page, "login");
    await noOverflow(page, "login");
    await signIn(page, "tutor@sample.example", "wrong-password");
    await page.locator("form [role=alert]").waitFor();
    assert.match(await page.locator("form [role=alert]").innerText(), /do not match/);
    assert.equal(await page.getByLabel("Email or username").inputValue(), "tutor@sample.example");
    await shot(page, "login-error");
    await ctx.close();
  }

  // Tutor: the right menu, nothing banned, every section opens quickly.
  {
    const { ctx, page } = await context();
    await signIn(page, "tutor@sample.example");
    await page.waitForURL(`${BASE}/tutor/students`);
    await page.getByRole("heading", { name: "Students", level: 1 }).waitFor();
    const menu = await page.getByRole("navigation", { name: "Main menu" }).getByRole("link").allInnerTexts();
    assert.deepEqual(menu, MENU);
    for (const name of ["Ash Birch", "Rowan Oakley", "Willow Birch"]) await page.getByRole("heading", { name }).waitFor();
    // The search box narrows the list by child or parent name.
    await page.getByLabel("Find a student or parent").fill("hazel");
    await page.getByRole("heading", { name: "Rowan Oakley" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: "Ash Birch" }).count(), 0);
    await page.getByLabel("Find a student or parent").fill("zzz");
    await page.getByText("Nobody matches").waitFor();
    await page.getByLabel("Find a student or parent").fill("");
    assert.equal(await page.getByText("Juniper Maple").count(), 0, "ex-student is not in the current list");
    await shot(page, "tutor-students");
    const timings = [];
    for (const section of MENU.slice(1)) {
      // Let the link's prefetch finish first, as it would for a person reading the screen.
      await page.waitForLoadState("networkidle");
      const start = Date.now();
      await page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: section }).click();
      await page.getByRole("heading", { name: section, level: 1 }).waitFor();
      timings.push(`${section} ${Date.now() - start}ms`);
      const text = await page.locator("body").innerText();
      for (const word of BANNED) assert.ok(!text.includes(word), `${section} must not mention ${word}`);
      await noOverflow(page, section);
    }
    console.log(`${label} tutor navigation: ${timings.join(", ")}`);
    await shot(page, "tutor-settings");
    for (const s of ["schedule","assignments","videos","mock-tests","invoices"]) { await page.goto(`${BASE}/tutor/${s}`); await page.getByRole("heading", { level: 1 }).waitFor(); await shot(page, `tutor-${s}`); }
    await page.goto(`${BASE}/home`);
    await page.waitForURL(`${BASE}/tutor/students`);
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await page.waitForURL(`${BASE}/login`);
    await page.goto(`${BASE}/tutor/students`);
    await page.waitForURL(`${BASE}/login`);
    await ctx.close();
  }

  // Parent with one child: sees that child only, and cannot open tutor screens.
  {
    const { ctx, page } = await context();
    await signIn(page, "hazel.oakley@sample.example");
    await page.waitForURL(`${BASE}/home`);
    await page.getByRole("heading", { name: "Hello, Hazel" }).waitFor();
    await page.getByRole("heading", { name: "Rowan Oakley" }).waitFor();
    const text = await page.locator("body").innerText();
    for (const other of ["Willow", "Ash Birch", "Juniper"]) assert.ok(!text.includes(other), `Hazel must not see ${other}`);
    await shot(page, "parent-home");
    await noOverflow(page, "parent home");
    await page.goto(`${BASE}/tutor/students`);
    await page.waitForURL(`${BASE}/home`);
    assert.equal(await page.getByText("Ash Birch").count(), 0);
    await ctx.close();
  }

  // A second parent must not see the first family.
  {
    const { ctx, page } = await context();
    await signIn(page, "jasper.birch@sample.example");
    await page.waitForURL(`${BASE}/home`);
    await page.getByRole("heading", { name: "Willow Birch" }).waitFor();
    await page.getByRole("heading", { name: "Ash Birch" }).waitFor();
    assert.ok(!(await page.locator("body").innerText()).includes("Rowan"), "Jasper must not see Rowan");
    await shot(page, "parent-two-children");
    await ctx.close();
  }

  // Parent of an ex-student: access has ended.
  {
    const { ctx, page } = await context();
    await signIn(page, "clementine.maple@sample.example");
    await page.waitForURL(`${BASE}/home`);
    await page.getByRole("heading", { name: "There is nothing to show on this account" }).waitFor();
    assert.ok(!(await page.locator("body").innerText()).includes("Juniper"));
    await shot(page, "parent-of-leaver");
    await ctx.close();
  }

  // Child signing in with a username and no email address.
  {
    const { ctx, page } = await context();
    await signIn(page, "Rowan.Oakley");
    await page.waitForURL(`${BASE}/home`);
    await page.getByRole("heading", { name: "Hello, Rowan" }).waitFor();
    await page.getByText("Here is what you have to do.").waitFor();
    await shot(page, "student-home");
    await ctx.close();
  }

  await browser.close();
  assert.deepEqual(problems, [], `${label}: browser problems`);
  console.log(`${label}: all checks passed`);
}

try {
  await waitForServer();
  for (const [label, size] of Object.entries(sizes)) await run(label, size);
} finally {
  stop();
}
