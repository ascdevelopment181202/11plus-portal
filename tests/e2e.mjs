// End-to-end walkthrough in a real browser, at desktop and phone sizes.
// Run with: npm run build && npm run test:e2e   (starts the app itself)
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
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
    // Ex-students live in their own list.
    await page.goto(`${BASE}/tutor/students`);
    await page.getByRole("link", { name: /Ex-students/ }).click();
    await page.getByRole("heading", { name: "Juniper Maple" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: "Rowan Oakley" }).count(), 0);
    await shot(page, "tutor-ex-students");
    await page.goto(`${BASE}/tutor/students/new`);
    await page.getByRole("heading", { name: "Add a student", level: 1 }).waitFor();
    await shot(page, "tutor-add-student");
    await noOverflow(page, "add student");
    if (label === "desktop") await studentLifecycle(browser, page, shot);
    else {
      await page.goto(`${BASE}/tutor/students`);
      await page.getByRole("heading", { name: "Rowan Oakley" }).click();
      await page.getByRole("heading", { name: "Rowan Oakley", level: 1 }).waitFor();
      await shot(page, "tutor-student-page");
      await noOverflow(page, "student page");
    }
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

/**
 * The whole life of a student, as the tutor would do it: add with a parent and a child login,
 * check the new parent can sign in and sees only that child, mark as left (access stops),
 * bring back, then tidy up.
 */
async function studentLifecycle(browser, page, shot) {
  const stamp = Date.now().toString(36);
  const studentName = `Testy Pupil ${stamp}`;
  const parentEmail = `parent.${stamp}@sample.example`;
  const username = `testy.${stamp}`;
  try {
    // Leaving the name empty gives a clear message and keeps what was typed.
    await page.getByLabel("Parent's name").fill("Pat Pupil");
    await page.getByRole("button", { name: "Add student" }).click();
    await page.locator("form [role=alert]").waitFor();
    assert.match(await page.locator("form [role=alert]").innerText(), /student's name/);
    assert.equal(await page.getByLabel("Parent's name").inputValue(), "Pat Pupil");

    await page.getByLabel("Student's name").fill(studentName);
    await page.getByLabel("School year").selectOption("Year 5");
    await page.getByLabel("Maths", { exact: true }).check();
    await page.locator("#parent1Email").fill(parentEmail);
    await page.locator("#parent1Phone").fill("+44 7700 900199");
    await page.getByLabel("Username").fill(username);
    await page.getByRole("button", { name: "Add student" }).click();
    await page.getByRole("heading", { name: `${studentName} has been added` }).waitFor();
    const cards = page.locator("dd.font-mono");
    assert.equal(await cards.count(), 2, "a password for the parent and one for the child");
    const parentPassword = (await cards.nth(0).innerText()).trim();
    const childPassword = (await cards.nth(1).innerText()).trim();
    await shot(page, "tutor-student-added");

    await page.getByRole("link", { name: "Open Testy's page" }).click();
    await page.getByRole("heading", { name: studentName, level: 1 }).waitFor();
    // The screen just left is kept in the background by the framework, so look at visible content only.
    const seen = (text) => page.getByText(text, { exact: true }).filter({ visible: true }).first();
    await seen("Pat Pupil").waitFor();
    await seen("+44 7700 900199").waitFor();
    await seen(username).waitFor();
    await seen("Current student").waitFor();
    await shot(page, "tutor-student-page");

    // The new parent and the new child can each sign in, and see only this student.
    for (const [name, password] of [[parentEmail, parentPassword], [username, childPassword]]) {
      const ctx = await browser.newContext();
      const visitor = await ctx.newPage();
      await signIn(visitor, name, password);
      await visitor.waitForURL(`${BASE}/home`);
      await visitor.getByRole("heading", { name: "Hello, " }).filter({ visible: true }).first().waitFor();
      const text = await visitor.locator("body").innerText();
      assert.ok(!text.includes("Rowan") && !text.includes("Birch"), "a new family sees nobody else");
      if (name === parentEmail) await visitor.getByRole("heading", { name: studentName }).waitFor();
      await ctx.close();
    }

    // A new password replaces the old one.
    await page.getByRole("button", { name: "New password" }).first().click();
    await seen("Sign-in details for Pat Pupil").waitFor();
    const newParentPassword = (await page.locator("dd.font-mono").filter({ visible: true }).first().innerText()).trim();
    assert.notEqual(newParentPassword, parentPassword);

    // Marking as left asks first, then moves the student and stops the family's access.
    await page.getByRole("button", { name: "Mark as left" }).click();
    await page.getByRole("button", { name: "Yes, mark as left" }).click();
    await page.getByText(/^Ex-student, left /).filter({ visible: true }).first().waitFor();
    await shot(page, "tutor-student-left");
    await page.goto(`${BASE}/tutor/students`);
    await page.getByRole("heading", { name: "Rowan Oakley" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: studentName }).count(), 0, "gone from the current list");
    await page.goto(`${BASE}/tutor/students?show=left`);
    await page.getByRole("heading", { name: studentName }).waitFor();
    {
      const ctx = await browser.newContext();
      const visitor = await ctx.newPage();
      await signIn(visitor, parentEmail, newParentPassword);
      await visitor.waitForURL(`${BASE}/home`);
      await visitor.getByRole("heading", { name: "There is nothing to show on this account" }).waitFor();
      await ctx.close();
    }

    // Bringing back restores the family's access.
    await page.getByRole("heading", { name: studentName }).click();
    await page.getByRole("button", { name: "Bring back" }).click();
    await page.getByRole("button", { name: "Yes, bring back" }).click();
    await seen("Current student").waitFor();

    // Editing details.
    await page.getByRole("link", { name: "Edit details" }).click();
    await page.getByLabel("School year").selectOption("Year 6");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByRole("heading", { name: studentName, level: 1 }).waitFor();
    await seen("Year 6").waitFor();

    // Removing a parent asks first.
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByRole("button", { name: "Yes, remove" }).click();
    await page.getByText("No parent has been added yet").filter({ visible: true }).first().waitFor();
  } finally {
    // Tidy up whatever the test created, as the tutor.
    const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
    await supabase.auth.signInWithPassword({ email: "tutor@sample.example", password: env.DEMO_PASSWORD });
    const { data: leftovers } = await supabase.from("students").select("id, user_id, student_parents(parent_id)").like("full_name", "Testy Pupil %");
    for (const student of leftovers ?? []) {
      const ids = [student.user_id, ...student.student_parents.map((link) => link.parent_id)].filter(Boolean);
      for (const userId of ids) {
        await supabase.functions.invoke("manage-logins", { body: { action: "remove_login", userId, studentId: student.id } });
      }
      await supabase.from("students").delete().eq("id", student.id);
    }
  }
}

try {
  await waitForServer();
  for (const [label, size] of Object.entries(sizes)) await run(label, size);
} finally {
  stop();
}
