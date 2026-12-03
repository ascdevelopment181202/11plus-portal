// End-to-end walkthrough in a real browser, at desktop and phone sizes.
// Run with: npm run build && npm run test:e2e   (starts the app itself)
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import ExcelJS from "exceljs";
import { mkdirSync } from "node:fs";
import { loadEnv } from "./env.mjs";

const env = loadEnv();
const PORT = 3111;
const BASE = `http://localhost:${PORT}`;
const sizes = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const MENU = ["Students", "Schedule", "Messages", "Assignments", "Videos", "Mock tests", "Invoices", "Settings"];
const BANNED = ["Overview", "Progress", "Updates", "issue"];

// A lesson for Rowan tomorrow at 9am, so a parent's "next lesson" has something certain to show.
const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const nextLessonPattern = new RegExp(`${new Date(`${tomorrow}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })} at 9:00am`);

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
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--lang=en-GB"], env: { ...process.env, LANGUAGE: "en_GB", LANG: "en_GB.UTF-8", LC_ALL: "en_GB.UTF-8" } }); // UK date boxes, as the client will see them
  const problems = [];
  const context = async () => {
    const ctx = await browser.newContext({ viewport: size, locale: "en-GB" });
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) => {
      // Prefetches cancelled by a navigation are expected.
      if (r.failure()?.errorText !== "net::ERR_ABORTED") problems.push(`failed: ${r.url()}`);
    });
    return { ctx, page };
  };
  // A picture of the whole screen. The window is made as tall as the page first, so fixed
  // parts (the menu) sit where a person scrolling would see them.
  const shot = async (page, name) => {
    const before = page.viewportSize();
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    if (height > before.height) await page.setViewportSize({ width: before.width, height });
    await page.screenshot({ path: `tests/screens/${label}-${name}.png` });
    if (height > before.height) await page.setViewportSize(before);
  };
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
    for (const s of ["schedule","messages","assignments","videos","mock-tests","invoices"]) { await page.goto(`${BASE}/tutor/${s}`); await page.getByRole("heading", { level: 1 }).waitFor(); await page.waitForLoadState("networkidle"); await page.locator("[aria-busy=true]").waitFor({ state: "detached" }); await shot(page, `tutor-${s}`); }
    // The schedule: December 2026 holds the sample lessons.
    await page.goto(`${BASE}/tutor/schedule?month=2026-12`);
    await page.getByRole("heading", { name: "December 2026" }).waitFor();
    await page.getByRole("button", { name: /Monday 7 December, 5:00pm: Rowan Oakley, going ahead/ }).waitFor();
    await page.getByRole("button", { name: /Tuesday 15 December, 4:00pm: Willow Birch, not confirmed/ }).waitFor();
    await page.getByRole("button", { name: /Monday 28 December, 5:00pm: Rowan Oakley, not happening/ }).waitFor();
    await shot(page, "tutor-schedule-month");
    await noOverflow(page, "schedule");
    if (label === "desktop") await scheduleWalkthrough(page, shot);

    // Messages and lesson notices.
    await page.goto(`${BASE}/tutor/messages`);
    await page.getByRole("heading", { name: "Christmas break" }).waitFor();
    await page.getByRole("heading", { name: "Bring your times tables sheet" }).waitFor();
    await noOverflow(page, "messages");
    await page.goto(`${BASE}/tutor/messages/new`);
    await page.getByRole("heading", { name: "Write a message", level: 1 }).waitFor();
    await page.getByRole("button", { name: "Everyone" }).click();
    await page.getByText("Everyone: all 3 students").waitFor();
    await page.getByLabel("Title").fill("No lesson next Monday");
    await page.getByLabel("Message", { exact: true }).fill("I am away on Monday 14 December, so there is no lesson that day.\nWe carry on as normal the week after.");
    await page.waitForTimeout(400); // let the colour change on the button finish before the picture
    await shot(page, "tutor-message-write");
    await noOverflow(page, "write a message");
    await page.goto(`${BASE}/tutor/messages?show=notices`);
    await page.getByRole("heading", { name: "Prepare notices for parents" }).waitFor();
    await noOverflow(page, "lesson notices");
    if (label === "desktop") await messagesWalkthrough(browser, page, shot);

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
    await page.getByText(nextLessonPattern).waitFor();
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
    // Messages: both sample messages, each marked as new, and nothing written for another family.
    await page.getByRole("button", { name: /Christmas break/ }).waitFor();
    await page.getByRole("button", { name: /Bring your times tables sheet.*for Ash and Willow/s }).waitFor();
    assert.ok(!(await page.locator("body").innerText()).includes("Only for Rowan"), "Jasper must not see a message for Rowan");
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

const asTutor = async () => {
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  await supabase.auth.signInWithPassword({ email: "tutor@sample.example", password: env.DEMO_PASSWORD });
  return supabase;
};

/**
 * Messages as the tutor would use them: write one, choose who gets it, check the right family
 * sees it and nobody else does, see it recorded as opened, take it back. Then lesson notices.
 */
async function messagesWalkthrough(browser, page, shot) {
  const supabase = await asTutor();
  const subject = "Only for Rowan: mock test this Saturday";
  const tidy = async () => {
    await supabase.from("messages").delete().like("subject", "Only for Rowan %");
    await supabase.from("lesson_notices").delete().gte("lesson_day", "2000-01-01"); // sample data has none
  };
  await tidy();
  try {
    // Nobody ticked: a clear message, and what was typed stays.
    await page.goto(`${BASE}/tutor/messages/new`);
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Title").fill(subject);
    await page.getByLabel("Message", { exact: true }).fill("Please bring a pencil and a rubber.\nThe mock test starts at 10am and takes 50 minutes.");
    await page.getByRole("button", { name: "Send message" }).click();
    await page.locator("form [role=alert]").waitFor();
    assert.match(await page.locator("form [role=alert]").innerText(), /at least one student/);
    assert.equal(await page.getByLabel("Title").inputValue(), subject);

    // The shortcuts tick and untick; then pick one student by hand.
    await page.getByRole("button", { name: "Everyone" }).click();
    await page.getByRole("button", { name: "Send to 3 students" }).waitFor();
    await page.getByRole("button", { name: "Everyone" }).click();
    await page.getByText("Nobody ticked yet").waitFor();
    await page.getByLabel(/Rowan Oakley/).check();
    await page.getByRole("button", { name: "Send to 1 student" }).click();
    await page.getByText("Sent to 1 student. It is on their home screens now.").waitFor();
    await page.getByText("Not opened yet").filter({ visible: true }).first().waitFor();
    const messageUrl = page.url().split("?")[0];

    // Rowan's parent sees it marked as new and opens it. Another family never sees it.
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
      const visitor = await ctx.newPage();
      await signIn(visitor, "hazel.oakley@sample.example");
      await visitor.waitForURL(`${BASE}/home`);
      const row = visitor.getByRole("button", { name: new RegExp(subject) });
      await row.waitFor();
      assert.match(await row.innerText(), /New/);
      await shot(visitor, "parent-home-messages");
      await row.click();
      await visitor.getByText("Please bring a pencil and a rubber.").waitFor();
      const over = await visitor.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 0, `an open message must fit a phone screen (overflow ${over}px)`);
      await shot(visitor, "parent-home-message-open");
      await visitor.waitForLoadState("networkidle");
      await ctx.close();
    }
    {
      const ctx = await browser.newContext();
      const visitor = await ctx.newPage();
      await signIn(visitor, "jasper.birch@sample.example");
      await visitor.waitForURL(`${BASE}/home`);
      await visitor.getByRole("button", { name: /Christmas break/ }).waitFor();
      assert.ok(!(await visitor.locator("body").innerText()).includes(subject), "another family must not see it");
      await ctx.close();
    }

    // The tutor now sees who opened it, and it is on the student's page.
    await page.goto(messageUrl);
    await page.getByText(/Opened by Hazel Oakley, /).waitFor();
    await shot(page, "tutor-message-detail");
    await page.goto(`${BASE}/tutor/messages`);
    await page.getByRole("heading", { name: subject }).waitFor();
    await shot(page, "tutor-messages");

    // Taking it back asks first, then removes it from the family's screen.
    await page.goto(messageUrl);
    await page.getByRole("button", { name: "Take this message back" }).click();
    await page.getByRole("button", { name: "Yes, remove it" }).click();
    await page.waitForURL(`${BASE}/tutor/messages`);
    await page.getByRole("heading", { name: "Christmas break" }).filter({ visible: true }).first().waitFor();
    const { data: gone } = await supabase.from("messages").select("id").eq("subject", subject);
    assert.deepEqual(gone, []);

    // Lesson notices: one per parent per lesson, never duplicated, and a record of what was sent.
    await page.goto(`${BASE}/tutor/messages?show=notices`);
    await page.waitForLoadState("networkidle"); // the date boxes must be live before typing in them
    await page.getByLabel("Lessons from").fill("2026-12-07");
    await page.getByLabel(/^To/).fill("2026-12-08");
    await page.getByRole("button", { name: "Prepare notices" }).click();
    await page.getByText("2 notices prepared.").waitFor();
    await page.getByText("Reminder from 11+ by Maithili: Rowan's lesson is on Monday 7 December at 5:00pm.").waitFor();
    await page.getByText("Reminder from 11+ by Maithili: Willow's lesson is on Tuesday 8 December at 4:00pm.").waitFor();
    assert.equal(await page.getByLabel("Lessons from").inputValue(), "2026-12-07");
    await page.getByRole("button", { name: "Prepare notices" }).click();
    await page.getByText(/Nothing new to prepare/).waitFor();
    assert.equal(await page.getByText("Waiting to send").count(), 2);
    const link = await page.getByRole("link", { name: "Open in WhatsApp" }).first().getAttribute("href");
    assert.match(link, /^https:\/\/wa\.me\/447700900\d{3}\?text=Reminder/);
    const mail = await page.getByRole("link", { name: "Open in email" }).first().getAttribute("href");
    assert.match(mail, /^mailto:[a-z.]+@sample\.example\?subject=Lesson%20reminder&body=Reminder/);
    await page.getByRole("button", { name: "I have sent this" }).first().click();
    await page.getByText(/^Sent \d/).waitFor();
    assert.equal(await page.getByText("Waiting to send").count(), 1);
    await shot(page, "tutor-lesson-notices");
    await page.getByRole("button", { name: /^Remove the notice/ }).first().click();
    await page.getByRole("button", { name: /^Remove the notice/ }).nth(1).waitFor({ state: "detached" });
    // Nothing is sent automatically: every switch is off and cannot be turned on from the tutor's login.
    await supabase.from("notice_channels").update({ enabled: true }).eq("channel", "text");
    const { data: channels } = await supabase.from("notice_channels").select("enabled");
    assert.ok(channels.every((channel) => channel.enabled === false), "sending stays off");
  } finally {
    await tidy();
  }
}

/** A small schedule sheet in her layout, for the import test: March 2031. */
async function writeScheduleSheet(path) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Sheet1");
  const column = (dayOfMonth) => dayOfMonth + 1; // 1 March is column B
  for (let d = 1; d <= 31; d++) {
    const date = new Date(Date.UTC(2031, 2, d));
    sheet.getCell(2, column(d)).value = date;
    sheet.getCell(3, column(d)).value = date.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  }
  const rows = { 16: 4, 17: 5, 18: 6, 19: 7, 20: 8, 9: 10, 10: 11, 11: 12, 12: 13 };
  for (const [hour, row] of Object.entries(rows)) sheet.getCell(row, 1).value = `${String(hour).padStart(2, "0")}:00:00 - ${String(Number(hour) + 1).padStart(2, "0")}:00:00`;
  sheet.getCell(14, 1).value = "Lunch Break";
  sheet.getCell(rows[10], column(15)).value = "Ash"; // Saturday 15 March, 10:00
  sheet.getCell(rows[16], column(19)).value = "Willow?"; // Wednesday 19 March, 16:00, not confirmed
  const struck = sheet.getCell(rows[17], column(20)); // Thursday 20 March, 17:00, crossed out
  struck.value = "Rowan";
  struck.font = { strike: true };
  sheet.getCell(rows[18], column(21)).value = "Nobody"; // not a student
  sheet.getCell(rows[17], column(3)).value = "Willow"; // Monday 3 March 17:00: already taken by Rowan in the test
  await workbook.xlsx.writeFile(path);
}

/** Everything the tutor does on the schedule, in an empty month far in the future (March 2031). */
async function scheduleWalkthrough(page, shot) {
  const supabase = await asTutor();
  const clear = async () => {
    await supabase.from("lessons").delete().gte("day", "2031-03-01").lte("day", "2031-03-31");
    await supabase.from("not_teaching_days").delete().gte("day", "2031-03-01").lte("day", "2031-03-31");
  };
  await clear();
  const slot = (text) => page.getByRole("button", { name: new RegExp(text) });
  const dialog = page.getByRole("dialog");
  try {
    await page.goto(`${BASE}/tutor/schedule?month=2031-03`);
    await page.getByRole("heading", { name: "March 2031" }).waitFor();

    // Add a lesson. A student must be chosen first.
    await slot("Monday 3 March, 5:00pm: empty").click();
    await dialog.getByRole("heading", { name: "Monday 3 March" }).waitFor();
    await dialog.getByRole("button", { name: "Add lesson" }).click();
    await dialog.getByRole("alert").waitFor();
    assert.match(await dialog.getByRole("alert").innerText(), /Choose a student/);
    await dialog.getByLabel("Rowan Oakley").check();
    await shot(page, "tutor-schedule-editor");
    await dialog.getByRole("button", { name: "Add lesson" }).click();
    await slot("Monday 3 March, 5:00pm: Rowan Oakley, going ahead").waitFor();

    // Not confirmed, then not happening, then going ahead again.
    await slot("Monday 3 March, 5:00pm: Rowan Oakley").click();
    await dialog.getByLabel(/Not confirmed/).check();
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await slot("Monday 3 March, 5:00pm: Rowan Oakley, not confirmed").waitFor();
    assert.equal((await slot("Monday 3 March, 5:00pm: Rowan Oakley").innerText()).trim(), "Rowan ?");

    await slot("Monday 3 March, 5:00pm: Rowan Oakley").click();
    await dialog.getByLabel(/Not happening/).check();
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await slot("Monday 3 March, 5:00pm: Rowan Oakley, not happening").waitFor();
    assert.match(await slot("Monday 3 March, 5:00pm: Rowan Oakley").getAttribute("class"), /line-through/);

    await slot("Monday 3 March, 5:00pm: Rowan Oakley").click();
    await dialog.getByLabel(/Going ahead/).check();
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await slot("Monday 3 March, 5:00pm: Rowan Oakley, going ahead").waitFor();

    await slot("Tuesday 4 March, 4:00pm: empty").click();
    await dialog.getByLabel("Willow Birch").check();
    await dialog.getByRole("button", { name: "Add lesson" }).click();
    await slot("Tuesday 4 March, 4:00pm: Willow Birch, going ahead").waitFor();

    // Copy the week into the next one. Copying again adds nothing, because the slots are filled.
    await page.getByRole("button", { name: "Copy a week" }).click();
    await page.getByLabel("Week to copy").selectOption("2031-03-03");
    await page.getByRole("button", { name: "Copy into the following week" }).click();
    await page.getByText("2 lessons copied into the following week.").waitFor();
    await slot("Monday 10 March, 5:00pm: Rowan Oakley, going ahead").waitFor();
    await slot("Tuesday 11 March, 4:00pm: Willow Birch, going ahead").waitFor();
    await page.getByRole("button", { name: "Copy into the following week" }).click();
    await page.getByText(/0 lessons copied.*2 left out/).waitFor();

    // Mark two dates as not teaching: their lessons are crossed out. Undo puts them back.
    await page.getByRole("button", { name: "Mark dates as not teaching" }).click();
    await page.getByLabel("First date").fill("2031-03-10");
    await page.getByLabel("Last date").fill("2031-03-11");
    await page.getByRole("button", { name: "Mark as not teaching" }).click();
    await page.getByText(/2 dates marked as not teaching. 2 lessons were crossed out/).waitFor();
    await slot("Monday 10 March, 5:00pm: Rowan Oakley, not happening").waitFor();
    assert.equal(await page.getByText("Not teaching", { exact: true }).count(), 2);
    await shot(page, "tutor-schedule-not-teaching");
    await page.getByRole("button", { name: "Teaching again" }).click();
    await page.getByText(/back to normal/).waitFor();
    await slot("Monday 10 March, 5:00pm: Rowan Oakley, going ahead").waitFor();
    assert.equal(await page.getByText("Not teaching", { exact: true }).count(), 0);

    // Bring in a spreadsheet laid out like hers.
    mkdirSync("tests/screens", { recursive: true });
    await writeScheduleSheet("tests/screens/schedule-fixture.xlsx");
    await page.getByRole("button", { name: "Bring in a spreadsheet" }).click();
    await page.getByLabel("Excel file").setInputFiles("tests/screens/schedule-fixture.xlsx");
    await page.getByRole("button", { name: "Add these lessons" }).click();
    await page.getByText("3 lessons added.").waitFor();
    await page.getByText(/1 left out because another student is already in that slot/).waitFor();
    await page.getByText("Nobody", { exact: true }).waitFor();
    await slot("Saturday 15 March, 10:00am: Ash Birch, going ahead").waitFor();
    await slot("Wednesday 19 March, 4:00pm: Willow Birch, not confirmed").waitFor();
    await slot("Thursday 20 March, 5:00pm: Rowan Oakley, not happening").waitFor();
    await slot("Monday 3 March, 5:00pm: Rowan Oakley, going ahead").waitFor();
    await shot(page, "tutor-schedule-import");

    // Remove a lesson.
    await slot("Tuesday 4 March, 4:00pm: Willow Birch").click();
    await dialog.getByRole("button", { name: "Remove from schedule" }).click();
    await slot("Tuesday 4 March, 4:00pm: empty").waitFor();

    // Moving between months.
    await page.getByRole("link", { name: /Next month, April 2031/ }).click();
    await page.getByRole("heading", { name: "April 2031" }).waitFor();
  } finally {
    await clear();
  }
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

let tutorClient;
try {
  await waitForServer();
  tutorClient = await asTutor();
  const { data: rowan } = await tutorClient.from("students").select("id").eq("full_name", "Rowan Oakley").single();
  await tutorClient.from("lessons").upsert({ student_id: rowan.id, day: tomorrow, start_hour: 9, status: "confirmed" }, { onConflict: "day,start_hour" });
  for (const [label, size] of Object.entries(sizes)) await run(label, size);
} finally {
  await tutorClient?.from("lessons").delete().eq("day", tomorrow).eq("start_hour", 9);
  stop();
}
